"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Loader2,
  Shield,
  X,
  XCircle,
} from "lucide-react";
import type {
  AiMeta,
  ByokOverrides,
  ProviderQuotaAlert,
} from "@/lib/types";

interface ServerProviderInfo {
  id: string;
  model: string;
  configured: boolean;
  baseUrl: string;
  cooldownSec?: number;
}

interface ProviderTestResult {
  id: string;
  model: string;
  baseUrl: string;
  configured: boolean;
  source: "byok" | "server" | "none";
  status: "ok" | "unconfigured" | "quota_exhausted" | "auth_error" | "failed";
  latencyMs: number;
  sampleReply?: string;
  error?: string;
}

interface AiSettingsModalProps {
  open: boolean;
  onClose: () => void;
  serverProviders: ServerProviderInfo[];
  quotaAlerts?: ProviderQuotaAlert[];
  onQuotaAlertsUpdate?: (alerts: ProviderQuotaAlert[]) => void;
  byok: ByokOverrides;
  onChangeByok: (next: ByokOverrides) => void;
  lastMeta: AiMeta | null;
  walletAddress?: string;
}

export function AiSettingsModal({
  open,
  onClose,
  serverProviders,
  quotaAlerts = [],
  onQuotaAlertsUpdate,
  byok,
  onChangeByok,
  lastMeta,
  walletAddress,
}: AiSettingsModalProps) {
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<ProviderTestResult[] | null>(
    null
  );

  if (!open) return null;

  const handleRunDiagnostics = async () => {
    setTesting(true);
    setTestError(null);
    try {
      const res = await fetch("/api/ai/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ byok, walletAddress }),
      });
      const data = (await res.json()) as {
        results?: ProviderTestResult[];
        quotaAlerts?: ProviderQuotaAlert[];
        error?: string;
      };
      if (!res.ok || !data.results) {
        setTestError(data.error || "Live test failed.");
      } else {
        setTestResults(data.results);
        if (Array.isArray(data.quotaAlerts) && onQuotaAlertsUpdate) {
          onQuotaAlertsUpdate(data.quotaAlerts);
        }
      }
    } catch (err) {
      setTestError(err instanceof Error ? err.message : "Network error");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="console-module rounded-xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-slate-700/70 pb-3">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-orange-400" />
            <div>
              <h2 className="font-display text-base font-bold tracking-wider uppercase text-slate-50">
                MULTI-PROVIDER AI AUTO-FAILOVER ROUTER
              </h2>
              <p className="font-mono-tech text-[11px] text-slate-400">
                Cascade: Gemini Free → Groq Free → FreeAI (auto/chat:free) → xAI → Vikey #1/#2 → PowerTokens → Local Engine
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Owner-Only Active Provider Quota / Limit Exhausted Alerts */}
        {quotaAlerts.length > 0 && (
          <div className="rounded-lg bg-rose-950/55 border border-rose-400/65 p-3 flex flex-col gap-1.5">
            <div className="font-display text-xs font-bold tracking-wider uppercase text-rose-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              OWNER ALERT: API LIMIT / QUOTA HABIS ({quotaAlerts.length})
            </div>
            <div className="space-y-1">
              {quotaAlerts.map((al) => (
                <div
                  key={`${al.provider}-${al.hitAtMs}`}
                  className="font-mono-tech text-[10px] text-rose-100/95 bg-slate-950/70 border border-rose-500/35 rounded px-2.5 py-1 flex flex-wrap items-center justify-between gap-2"
                >
                  <span>
                    <strong className="uppercase text-amber-300">
                      {al.provider}
                    </strong>{" "}
                    ({al.model}) · HTTP {al.statusCode}
                  </span>
                  <span className="text-rose-200/80 truncate max-w-[320px]">
                    {al.reason}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Failover Chain Visual + Live Diagnostic Trigger */}
        <div className="console-well rounded-lg p-3 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-tech text-[10px] text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              AUTO-FAILOVER + 60S QUOTA CIRCUIT BREAKER + PAID API GUARD
            </div>
            <button
              type="button"
              disabled={testing}
              onClick={handleRunDiagnostics}
              className="keycap-btn keycap-orange rounded px-2.5 py-1 font-display text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Activity className="w-3 h-3" />
              )}
              {testing ? "PINGING APIS..." : "TEST LIVE APIS"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {serverProviders.map((p, idx) => {
              const hasLocalByok =
                (p.id === "gemini" && Boolean(byok.geminiApiKey)) ||
                (p.id === "groq" && Boolean(byok.groqApiKey)) ||
                (p.id === "freeai" && Boolean(byok.freeaiApiKey)) ||
                (p.id === "xai" && Boolean(byok.xaiApiKey)) ||
                (p.id === "custom" && Boolean(byok.customApiKey)) ||
                (p.id === "custom2" && Boolean(byok.custom2ApiKey)) ||
                (p.id === "powertokens" && Boolean(byok.powertokensApiKey));
              const active = p.configured || hasLocalByok;
              return (
                <React.Fragment key={p.id}>
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded border font-mono-tech text-[11px] ${
                      active
                        ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-200"
                        : "bg-slate-900 border-slate-700 text-slate-400"
                    }`}
                  >
                    {active ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-3 h-3 text-slate-500" />
                    )}
                    <span className="uppercase font-bold">{p.id}</span>
                    <span className="text-[10px] opacity-75">({p.model})</span>
                  </div>
                  {idx < serverProviders.length - 1 && (
                    <ArrowRight className="w-3 h-3 text-slate-500" />
                  )}
                </React.Fragment>
              );
            })}
            <ArrowRight className="w-3 h-3 text-slate-500" />
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded border bg-sky-500/10 border-sky-400/40 text-sky-200 font-mono-tech text-[11px]">
              <CheckCircle2 className="w-3 h-3 text-sky-400" />
              <span className="font-bold">LOCAL ENGINE</span>
            </div>
          </div>

          {testError && (
            <div className="font-mono-tech text-[11px] text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded px-2.5 py-1.5">
              {testError}
            </div>
          )}

          {testResults && (
            <div className="space-y-1.5 pt-1 border-t border-slate-800">
              {testResults.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[10px] bg-slate-950/80 px-2.5 py-1.5 rounded border border-slate-800"
                >
                  <div className="flex items-center gap-1.5">
                    {r.status === "ok" ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : r.status === "unconfigured" ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                    <span className="uppercase font-bold text-slate-100">
                      {r.id}
                    </span>
                    <span className="text-slate-400">
                      ({r.model} · {r.source.toUpperCase()})
                    </span>
                  </div>
                  <div
                    className={
                      r.status === "ok"
                        ? "text-emerald-300"
                        : r.status === "unconfigured"
                          ? "text-slate-500"
                          : r.status === "quota_exhausted"
                            ? "text-amber-300"
                            : "text-rose-300"
                    }
                  >
                    {r.status === "ok"
                      ? `OK (${r.latencyMs}ms) — "${r.sampleReply || "pong"}"`
                      : r.status === "unconfigured"
                        ? "NOT CONFIGURED"
                        : `${r.status.toUpperCase()} — ${r.error || "failed"}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Last Execution Failover Telemetry */}
        {lastMeta && (
          <div className="console-well rounded-lg p-3">
            <div className="font-mono-tech text-[10px] text-orange-300 uppercase tracking-wider mb-2">
              LAST CHAT CALL — SERVED BY {lastMeta.provider.toUpperCase()} ({lastMeta.model}) IN {lastMeta.latencyMs}ms
            </div>
            <div className="space-y-1">
              {lastMeta.attempts.map((a, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between font-mono-tech text-[11px] bg-slate-900/80 px-2.5 py-1 rounded border border-slate-800"
                >
                  <span className="text-slate-200">
                    {i + 1}. {a.provider.toUpperCase()}{" "}
                    <span className="text-slate-500">({a.model})</span>
                  </span>
                  <span
                    className={
                      a.status === "ok"
                        ? "text-emerald-400"
                        : a.status === "failed"
                          ? "text-rose-400"
                          : "text-slate-500"
                    }
                  >
                    {a.status.toUpperCase()}
                    {a.reason
                      ? ` — ${a.reason.slice(0, 48)}`
                      : ` (${a.latencyMs}ms)`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Session-Only BYOK Overrides */}
        <div className="space-y-3">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase tracking-wider">
            OPTIONAL SESSION BYOK OVERRIDES (MEMORY ONLY — NEVER COMMITTED)
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                1. GEMINI API KEY (FREE TIER)
              </label>
              <input
                type="password"
                value={byok.geminiApiKey || ""}
                onChange={(e) =>
                  onChangeByok({ ...byok, geminiApiKey: e.target.value })
                }
                placeholder="AIza... (uses server .env if empty)"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                2. GROQ API KEY (FREE TIER)
              </label>
              <input
                type="password"
                value={byok.groqApiKey || ""}
                onChange={(e) =>
                  onChangeByok({ ...byok, groqApiKey: e.target.value })
                }
                placeholder="gsk_... (uses server .env if empty)"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                3. FREEAI.COM API KEY (FREE AUTO-ROUTE)
              </label>
              <input
                type="password"
                value={byok.freeaiApiKey || ""}
                onChange={(e) =>
                  onChangeByok({ ...byok, freeaiApiKey: e.target.value })
                }
                placeholder="FreeAI token (auto/chat:free)"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                4. XAI GROK API KEY
              </label>
              <input
                type="password"
                value={byok.xaiApiKey || ""}
                onChange={(e) =>
                  onChangeByok({ ...byok, xaiApiKey: e.target.value })
                }
                placeholder="xai-... (optional)"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                4. VIKEY / CUSTOM API KEY #1
              </label>
              <input
                type="password"
                value={byok.customApiKey || ""}
                onChange={(e) =>
                  onChangeByok({ ...byok, customApiKey: e.target.value })
                }
                placeholder="sk-... (Vikey #1 · openai/gpt-6-luna)"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                5. VIKEY / CUSTOM API KEY #2 (FAILOVER)
              </label>
              <input
                type="password"
                value={byok.custom2ApiKey || ""}
                onChange={(e) =>
                  onChangeByok({ ...byok, custom2ApiKey: e.target.value })
                }
                placeholder="sk-... (Vikey #2 · inherits same URL/model)"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                6. POWERTOKENS API KEY (DEEPSEEK V4.1 FLASH)
              </label>
              <input
                type="password"
                value={byok.powertokensApiKey || ""}
                onChange={(e) =>
                  onChangeByok({ ...byok, powertokensApiKey: e.target.value })
                }
                placeholder="sk-... (https://api.powertokens.ai/v1)"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                CUSTOM BASE URL
              </label>
              <input
                type="text"
                value={byok.customBaseUrl || ""}
                onChange={(e) =>
                  onChangeByok({ ...byok, customBaseUrl: e.target.value })
                }
                placeholder="https://api.vikey.ai/v1"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                CUSTOM MODEL ID
              </label>
              <input
                type="text"
                value={byok.customModel || ""}
                onChange={(e) =>
                  onChangeByok({ ...byok, customModel: e.target.value })
                }
                placeholder="openai/gpt-6-luna"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-700/70">
          <button
            type="button"
            onClick={() => {
              onChangeByok({});
              setTestResults(null);
            }}
            className="font-mono-tech text-xs px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
          >
            CLEAR OVERRIDES
          </button>
          <button
            type="button"
            onClick={onClose}
            className="keycap-btn keycap-cyan font-display text-xs font-bold px-4 py-1.5 rounded uppercase tracking-wider"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
