"use client";

import React from "react";
import { ConnectButton, useCurrentAccount } from "@mysten/dapp-kit";
import { Cpu, ShieldCheck, SlidersHorizontal } from "lucide-react";
import type { AiMeta } from "@/lib/types";
import { shortAddr } from "@/lib/sui-config";

interface HeaderConsoleProps {
  lastAiMeta: AiMeta | null;
  configuredProvidersCount: number;
  contractLive: boolean;
  onOpenAiSettings: () => void;
}

export function HeaderConsole({
  lastAiMeta,
  configuredProvidersCount,
  contractLive,
  onOpenAiSettings,
}: HeaderConsoleProps) {
  const account = useCurrentAccount();

  const activeProviderLabel = lastAiMeta
    ? `${lastAiMeta.provider.toUpperCase()} (${lastAiMeta.latencyMs}ms)`
    : configuredProvidersCount > 0
      ? `${configuredProvidersCount} AI READY`
      : "AI FAILOVER";

  return (
    <header className="console-module sticky top-0 z-30 border-x-0 border-t-0 px-4 py-3">
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Left: Sculpted Emblem + MyLofi AI Brand */}
        <div className="flex items-center gap-3">
          <div className="relative h-11 w-11 rounded-lg bg-gradient-to-br from-[#233757] to-[#0a1220] border border-sky-400/50 p-1 shadow-[0_4px_12px_rgba(0,0,0,0.5)] overflow-hidden flex items-center justify-center">
            <img
              src="/logo.png"
              alt="MyLofi AI"
              className="w-full h-full object-cover rounded"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-[0.1em] text-slate-50 leading-none">
                MY<span className="text-sky-400">LOFI</span>
                <span className="text-orange-400 ml-1">AI</span>
              </h1>
              <span className="hidden sm:inline-block font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded bg-orange-500/15 border border-orange-400/40 text-orange-300 tracking-wider">
                CLAY HACKATHON III
              </span>
            </div>
            <p className="font-mono-tech text-[10px] text-slate-400 mt-1 tracking-wide">
              LIVING 3D AI YETI COMPANION · DYNAMIC NFT ON SUI · WALRUS MEMORY DIARY
            </p>
          </div>
        </div>

        {/* Right: Network Pill + AI Failover Router + Sui Wallet */}
        <div className="flex items-center gap-2.5 flex-wrap">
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

          <button
            type="button"
            onClick={onOpenAiSettings}
            className="keycap-btn flex items-center gap-2 font-mono-tech text-[11px] px-3 py-1.5 rounded-md bg-slate-900 border border-slate-600/90 text-sky-200 hover:border-sky-400"
            title="Configure Multi-Provider AI Failover & BYOK Keys"
          >
            <Cpu className="w-3.5 h-3.5 text-orange-400" />
            <span>{activeProviderLabel}</span>
            <SlidersHorizontal className="w-3 h-3 text-slate-400" />
          </button>

          <div className="flex items-center gap-2">
            {account && (
              <span className="hidden lg:inline-block font-mono-tech text-[11px] px-2 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                {shortAddr(account.address)}
              </span>
            )}
            <ConnectButton connectText="CONNECT SUI WALLET" />
          </div>
        </div>
      </div>
    </header>
  );
}
