"use client";

import React from "react";
import { X, Cpu, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import type { AiMeta, ByokOverrides } from "@/lib/types";

interface ServerProviderInfo {
  id: string;
  model: string;
  configured: boolean;
  baseUrl: string;
}

interface AiSettingsModalProps {
  open: boolean;
  onClose: () => void;
  serverProviders: ServerProviderInfo[];
  byok: ByokOverrides;
  onChangeByok: (next: ByokOverrides) => void;
  lastMeta: AiMeta | null;
}

export function AiSettingsModal({
  open,
  onClose,
  serverProviders,
  byok,
  onChangeByok,
  lastMeta,
}: AiSettingsModalProps) {
  if (!open) return null;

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
                Automatic cascade: Gemini Free → Groq Free → xAI Grok → Custom (openai/gpt-6-luna) → Local Engine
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

        {/* Failover Chain Visual */}
        <div className="console-well rounded-lg p-3">
          <div className="font-mono-tech text-[10px] text-sky-300 uppercase tracking-wider mb-2">
            ACTIVE FAILOVER CHAIN (SERVER ENV + OPTIONAL SESSION BYOK)
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {serverProviders.map((p, idx) => {
              const hasLocalByok =
                (p.id === "gemini" && Boolean(byok.geminiApiKey)) ||
                (p.id === "groq" && Boolean(byok.groqApiKey)) ||
                (p.id === "xai" && Boolean(byok.xaiApiKey)) ||
                (p.id === "custom" && Boolean(byok.customApiKey));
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
        </div>

        {/* Last Execution Failover Telemetry */}
        {lastMeta && (
          <div className="console-well rounded-lg p-3">
            <div className="font-mono-tech text-[10px] text-orange-300 uppercase tracking-wider mb-2">
              LAST AI CALL TRACE — RESPONDED BY {lastMeta.provider.toUpperCase()} ({lastMeta.model}) IN {lastMeta.latencyMs}ms
            </div>
            <div className="space-y-1">
              {lastMeta.attempts.map((a, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between font-mono-tech text-[11px] bg-slate-900/80 px-2.5 py-1 rounded border border-slate-800"
                >
                  <span className="text-slate-200">
                    {i + 1}. {a.provider.toUpperCase()} <span className="text-slate-500">({a.model})</span>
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
                    {a.reason ? ` — ${a.reason.slice(0, 42)}` : ` (${a.latencyMs}ms)`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Session-Only BYOK Overrides */}
        <div className="space-y-3">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase tracking-wider">
            OPTIONAL SESSION BYOK OVERRIDES (MEMORY ONLY — NEVER SAVED TO REPO)
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                1. GEMINI API KEY (FREE TIER)
              </label>
              <input
                type="password"
                value={byok.geminiApiKey || ""}
                onChange={(e) => onChangeByok({ ...byok, geminiApiKey: e.target.value })}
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
                onChange={(e) => onChangeByok({ ...byok, groqApiKey: e.target.value })}
                placeholder="gsk_... (uses server .env if empty)"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                3. XAI GROK API KEY
              </label>
              <input
                type="password"
                value={byok.xaiApiKey || ""}
                onChange={(e) => onChangeByok({ ...byok, xaiApiKey: e.target.value })}
                placeholder="xai-... (optional)"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] text-slate-300 mb-1">
                4. CUSTOM OPENAI-COMPATIBLE API KEY
              </label>
              <input
                type="password"
                value={byok.customApiKey || ""}
                onChange={(e) => onChangeByok({ ...byok, customApiKey: e.target.value })}
                placeholder="sk-... (for openai/gpt-6-luna)"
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
                onChange={(e) => onChangeByok({ ...byok, customBaseUrl: e.target.value })}
                placeholder="https://openrouter.ai/api/v1"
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
                onChange={(e) => onChangeByok({ ...byok, customModel: e.target.value })}
                placeholder="openai/gpt-6-luna"
                className="w-full console-well rounded px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-700/70">
          <button
            type="button"
            onClick={() => onChangeByok({})}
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
