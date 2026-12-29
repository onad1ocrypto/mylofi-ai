"use client";

import React from "react";
import {
  CheckCircle2,
  Droplets,
  ExternalLink,
  Flame,
  Loader2,
  Play,
  RefreshCw,
  Trophy,
  Users,
} from "lucide-react";
import {
  MYLOFI_PACKAGE_ID,
  MYLOFI_REGISTRY_ID,
  explorerObjectUrl,
  explorerPackageUrl,
  shortAddr,
} from "@/lib/sui-config";
import { getCosmeticById, getStarterById } from "@/lib/lofi-catalog";
import type {
  DryRunSummary,
  LeaderboardEntry,
  LofiCompanionState,
  RegistryStats,
} from "@/lib/types";

interface LeaderboardPanelProps {
  stats: RegistryStats;
  leaderboard: LeaderboardEntry[];
  companion: LofiCompanionState;
  loading: boolean;
  simulating: boolean;
  dryRun: DryRunSummary | null;
  onRefresh: () => void;
  onSimulateAdopt: () => void;
}

export function LeaderboardPanel({
  stats,
  leaderboard,
  companion,
  loading,
  simulating,
  dryRun,
  onRefresh,
  onSimulateAdopt,
}: LeaderboardPanelProps) {
  return (
    <div className="flex flex-col gap-3">
      {/* Global On-Chain Registry Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          {
            label: "YETIS ADOPTED",
            value: String(stats.totalAdopted),
            color: "text-sky-300",
          },
          {
            label: "QUESTS VERIFIED",
            value: String(stats.totalQuestsCompleted),
            color: "text-orange-300",
          },
          {
            label: "WALRUS DIARIES",
            value: String(stats.totalMemoriesPinned),
            color: "text-emerald-300",
          },
          {
            label: "WATER DROPS",
            value: String(stats.totalWaterDrops),
            color: "text-cyan-300",
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="console-well rounded-lg px-3 py-2.5 flex flex-col"
          >
            <span className="font-mono-tech text-[9px] text-slate-400 tracking-wider">
              {metric.label}
            </span>
            <span className={`font-display text-xl font-bold mt-0.5 ${metric.color}`}>
              {metric.value}
            </span>
          </div>
        ))}
      </div>

      {/* Live Sui Testnet gRPC Dry-Run Verification Strip */}
      <div className="console-well rounded-lg p-3 flex flex-col gap-2 border-sky-500/35">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-display text-xs font-bold text-sky-200 tracking-wider uppercase flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              SUI MOVE 2024 VERIFIER (100% ON-CHAIN STORAGE)
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              No centralized SQL database — Top 50 Leaderboard lives inside shared Sui object{" "}
              <span className="font-mono-tech text-sky-300">LofiRegistry</span>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={simulating}
              onClick={onSimulateAdopt}
              className="keycap-btn keycap-cyan rounded-md px-3 py-1.5 font-display text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 disabled:opacity-50"
            >
              {simulating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              {simulating ? "SIMULATING..." : "DRY-RUN ADOPT ON SUI"}
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="keycap-btn rounded-md p-1.5 bg-slate-900 border border-slate-700 text-slate-300 hover:text-sky-300"
              title="Refresh On-Chain Leaderboard"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {MYLOFI_PACKAGE_ID && MYLOFI_REGISTRY_ID && (
          <div className="flex flex-wrap gap-3 font-mono-tech text-[10px] text-slate-400">
            <a
              href={explorerPackageUrl(MYLOFI_PACKAGE_ID)}
              target="_blank"
              rel="noreferrer"
              className="hover:text-sky-300 flex items-center gap-1 underline"
            >
              PACKAGE: {shortAddr(MYLOFI_PACKAGE_ID, 8, 6)}
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={explorerObjectUrl(MYLOFI_REGISTRY_ID)}
              target="_blank"
              rel="noreferrer"
              className="hover:text-sky-300 flex items-center gap-1 underline"
            >
              REGISTRY: {shortAddr(MYLOFI_REGISTRY_ID, 8, 6)}
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {dryRun && (
          <div
            className={`rounded px-3 py-2 font-mono-tech text-[10px] border ${
              dryRun.ok
                ? "bg-emerald-950/45 border-emerald-500/50 text-emerald-200"
                : "bg-rose-950/45 border-rose-500/50 text-rose-200"
            }`}
          >
            <div className="font-bold">
              LIVE SUI TESTNET SIMULATION: {dryRun.effectsStatus.toUpperCase()} ·{" "}
              {dryRun.modeLabel}
            </div>
            <div className="mt-0.5 text-slate-300">
              NET GAS: {dryRun.netGasSui} SUI · CREATED: {dryRun.createdObjectsCount} ·
              MUTATED: {dryRun.mutatedObjectsCount} · EVENTS: {dryRun.eventsCount}
            </div>
            {dryRun.errorMessage && (
              <div className="text-rose-300 mt-1">{dryRun.errorMessage}</div>
            )}
          </div>
        )}
      </div>

      {/* Top 50 On-Chain Yeti Leaderboard Table */}
      <div className="console-well rounded-lg overflow-hidden">
        <div className="px-3 py-2 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-display text-xs font-bold text-orange-300 tracking-wider uppercase">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            TOP 50 ON-CHAIN YETI LEADERBOARD
          </div>
          <span className="font-mono-tech text-[10px] text-slate-400 flex items-center gap-1">
            <Users className="w-3 h-3" />
            {leaderboard.length} RANKED ON SUI
          </span>
        </div>

        <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-800/80">
          {leaderboard.length === 0 ? (
            <div className="p-6 text-center font-mono-tech text-xs text-slate-400">
              {loading
                ? "Querying Sui Testnet LofiRegistry via gRPC..."
                : "No companions ranked yet — adopt yours on Sui Testnet to claim #1!"}
            </div>
          ) : (
            leaderboard.map((row, idx) => {
              const starter = getStarterById(row.archetype);
              const gear = getCosmeticById(row.equippedCosmetic);
              const isMine =
                companion.objectId && row.companionId === companion.objectId;

              return (
                <div
                  key={row.companionId}
                  className={`px-3 py-2.5 flex items-center justify-between gap-2 text-xs ${
                    isMine ? "bg-sky-950/35" : "hover:bg-slate-900/50"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`font-display font-bold w-6 text-center ${
                        idx === 0
                          ? "text-amber-400"
                          : idx === 1
                            ? "text-slate-200"
                            : idx === 2
                              ? "text-orange-400"
                              : "text-slate-500"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-display font-bold text-slate-100 truncate">
                          {row.name}
                        </span>
                        <span className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-300">
                          {starter.name}
                        </span>
                        {row.equippedCosmetic > 0 && (
                          <span className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300">
                            {gear.name}
                          </span>
                        )}
                        {isMine && (
                          <span className="font-mono-tech text-[9px] text-emerald-300 font-bold">
                            (YOU)
                          </span>
                        )}
                      </div>
                      <div className="font-mono-tech text-[10px] text-slate-400 mt-0.5 flex items-center gap-2">
                        <a
                          href={explorerObjectUrl(row.companionId)}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-sky-300 underline"
                        >
                          NFT {shortAddr(row.companionId, 6, 4)}
                        </a>
                        <span>· OWNER {shortAddr(row.owner, 5, 4)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 font-mono-tech">
                    <span className="text-[10px] text-orange-300 flex items-center gap-0.5">
                      <Flame className="w-3 h-3" />
                      {row.streakDays}d
                    </span>
                    <span className="text-[10px] text-sky-300">LV.{row.level}</span>
                    <div className="text-right">
                      <div className="font-display text-sm font-bold text-emerald-300">
                        {(row.score / 10).toFixed(1)}
                      </div>
                      <div className="text-[8px] text-slate-500 flex items-center justify-end gap-0.5">
                        <Droplets className="w-2.5 h-2.5" /> SCORE
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
