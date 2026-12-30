"use client";

import React from "react";
import { Cpu, Menu, ShieldCheck, SlidersHorizontal } from "lucide-react";
import type { AiMeta } from "@/lib/types";
import { UI_STRINGS, type AppLanguage } from "@/lib/i18n";
import { NightlyWalletButton } from "./NightlyWalletButton";

interface HeaderConsoleProps {
  lastAiMeta: AiMeta | null;
  configuredProvidersCount: number;
  quotaAlertsCount?: number;
  contractLive: boolean;
  isAdmin: boolean;
  language: AppLanguage;
  availableQuestsCount: number;
  onOpenDrawer: () => void;
  onOpenAiSettings: () => void;
}

export function HeaderConsole({
  lastAiMeta,
  configuredProvidersCount,
  quotaAlertsCount = 0,
  contractLive,
  isAdmin,
  language,
  availableQuestsCount,
  onOpenDrawer,
  onOpenAiSettings,
}: HeaderConsoleProps) {
  const t = UI_STRINGS[language];

  const activeProviderLabel = lastAiMeta
    ? `${lastAiMeta.provider.toUpperCase()} (${lastAiMeta.latencyMs}ms)`
    : configuredProvidersCount > 0
      ? `${configuredProvidersCount} AI READY`
      : "AI FAILOVER";

  return (
    <header className="console-module fixed top-0 left-0 right-0 z-30 h-[60px] border-x-0 border-t-0 px-3 sm:px-4 flex items-center">
      <div className="max-w-[1360px] w-full mx-auto flex items-center justify-between gap-2">
        {/* Left: Hamburger Side Menu Button + Sculpted Emblem + MyLofi AI Brand */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenDrawer}
            aria-label="Open Menu, Language, Quests & Leaderboard"
            title={t.drawerTitle}
            className="keycap-btn relative flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-lg bg-slate-900 border border-slate-600/90 text-sky-200 hover:border-sky-400 hover:text-white transition-colors shrink-0"
          >
            <Menu className="w-4 h-4 text-sky-300" />
            <span className="hidden sm:inline font-display text-[11px] font-bold tracking-wider uppercase">
              {t.menuBtn}
            </span>
            {availableQuestsCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-orange-500 text-slate-950 font-mono-tech text-[9px] font-bold">
                {availableQuestsCount}
              </span>
            )}
          </button>

          <div className="relative h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg bg-gradient-to-br from-[#233757] to-[#0a1220] border border-sky-400/50 p-1 shadow-[0_4px_12px_rgba(0,0,0,0.5)] overflow-hidden flex items-center justify-center">
            <img
              src="/logo.png"
              alt="MyLofi AI"
              className="w-full h-full object-cover rounded"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base sm:text-xl font-bold tracking-[0.08em] sm:tracking-[0.1em] text-slate-50 leading-none whitespace-nowrap">
                MY<span className="text-sky-400">LOFI</span>
                <span className="text-orange-400 ml-1">AI</span>
              </h1>
              <span className="hidden sm:inline-block font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded bg-orange-500/15 border border-orange-400/40 text-orange-300 tracking-wider shrink-0">
                CLAY HACKATHON III
              </span>
            </div>
            <p className="font-mono-tech text-[10px] text-slate-400 mt-0.5 tracking-wide truncate hidden md:block">
              {t.headerSubtitle}
            </p>
          </div>
        </div>

        {/* Right: Network Pill + Owner AI Failover Router + Sui Wallet (Language moved into Menu Drawer) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 font-mono-tech text-[11px] px-2.5 py-1.5 rounded-md console-well text-slate-300">
            <ShieldCheck
              className={`w-3.5 h-3.5 ${
                contractLive ? "text-emerald-400" : "text-sky-400"
              }`}
            />
            <span>SUI TESTNET</span>
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                contractLive ? "bg-emerald-400" : "bg-sky-400"
              }`}
            />
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAiSettings}
              className={`keycap-btn relative flex items-center gap-2 font-mono-tech text-[11px] px-3 py-1.5 rounded-md bg-slate-900 border text-sky-200 hover:border-sky-400 ${
                quotaAlertsCount > 0
                  ? "border-rose-400/85 shadow-[0_0_12px_rgba(251,113,133,0.35)]"
                  : "border-orange-400/60"
              }`}
              title={
                quotaAlertsCount > 0
                  ? `Owner Alert: ${quotaAlertsCount} AI provider(s) hit quota/limit!`
                  : "Owner Only: Configure Multi-Provider AI Failover & Live Diagnostics"
              }
            >
              <Cpu
                className={`w-3.5 h-3.5 ${
                  quotaAlertsCount > 0 ? "text-rose-400" : "text-orange-400"
                }`}
              />
              <span>{activeProviderLabel}</span>
              {quotaAlertsCount > 0 ? (
                <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white font-mono-tech text-[9px] font-bold animate-pulse">
                  {quotaAlertsCount}
                </span>
              ) : (
                <SlidersHorizontal className="w-3 h-3 text-slate-400" />
              )}
            </button>
          )}

          <div className="flex items-center gap-2">
            <NightlyWalletButton
              connectLabel={t.connectNightly}
              language={language}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
