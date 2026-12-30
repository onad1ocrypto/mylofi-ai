"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Droplets,
  Eye,
  Flame,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  COSMETIC_CATALOG,
  DAILY_QUESTS,
  QUEST_COOLDOWN_MS,
  formatStatTenths,
  xpProgressInCurrentLevel,
} from "@/lib/lofi-catalog";
import type { CosmeticId, LofiCompanionState, QuestId } from "@/lib/types";
import { DEFAULT_LANGUAGE, UI_STRINGS, type AppLanguage } from "@/lib/i18n";

interface QuestsWardrobePanelProps {
  companion: LofiCompanionState;
  previewCosmetic: CosmeticId;
  busyQuestId: QuestId | null;
  busyCosmeticId: CosmeticId | null;
  accessLocked?: boolean;
  language?: AppLanguage;
  onClaimQuest: (questId: QuestId) => void;
  onPreviewCosmetic: (cosmeticId: CosmeticId) => void;
  onResetPreview?: () => void;
  onEquipCosmetic: (cosmeticId: CosmeticId) => void;
}

function formatCooldownRemaining(lastClaimedMs: number, nowMs: number): string | null {
  if (!lastClaimedMs) return null;
  const rem = lastClaimedMs + QUEST_COOLDOWN_MS - nowMs;
  if (rem <= 0) return null;
  const hrs = Math.floor(rem / 3_600_000);
  const mins = Math.floor((rem % 3_600_000) / 60_000);
  return `${hrs}h ${mins}m`;
}

export function QuestsWardrobePanel({
  companion,
  previewCosmetic,
  busyQuestId,
  busyCosmeticId,
  accessLocked = false,
  language = DEFAULT_LANGUAGE,
  onClaimQuest,
  onPreviewCosmetic,
  onResetPreview,
  onEquipCosmetic,
}: QuestsWardrobePanelProps) {
  const [subTab, setSubTab] = useState<"quests" | "wardrobe">("quests");
  const nowMs = Date.now();
  const xpBar = xpProgressInCurrentLevel(companion.xp);
  const t = UI_STRINGS[language];

  return (
    <div className="flex flex-col gap-3">
      {accessLocked && (
        <div className="rounded-lg bg-amber-500/12 border border-amber-400/50 px-3 py-2.5 flex items-start gap-2 text-xs text-amber-100 leading-relaxed">
          <Lock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>{t.questsLockedNotice}</span>
        </div>
      )}
      {/* CLAY III Live Companion Vital Gauges */}
      <div className="console-well rounded-lg p-3 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-bold text-slate-50 tracking-wider">
              LV.{companion.level}
            </span>
            <span className="font-mono-tech text-[11px] text-sky-300">
              {companion.xp} XP TOTAL
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono-tech text-[11px]">
            <span className="flex items-center gap-1 text-orange-300">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              {companion.streakDays}D STREAK
            </span>
            <span className="flex items-center gap-1 text-cyan-300">
              <Droplets className="w-3.5 h-3.5 text-sky-400" />
              {companion.cleanWaterDrops} DROPS
            </span>
          </div>
        </div>

        {/* XP Level Progress Bar */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between font-mono-tech text-[10px] text-slate-400">
            <span>PROGRESS TO LEVEL {companion.level + 1}</span>
            <span>
              {xpBar.current} / {xpBar.needed} XP
            </span>
          </div>
          <div className="h-2 rounded bg-slate-900 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-orange-400 transition-all duration-300"
              style={{ width: `${Math.max(4, xpBar.pct)}%` }}
            />
          </div>
        </div>

        {/* 3 CLAY III Stat Meters (0.0 -> 99.9) */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {[
            {
              label: "STAMINA",
              val: companion.stamina,
              bar: "from-orange-500 to-amber-400",
              text: "text-orange-300",
            },
            {
              label: "SPEED",
              val: companion.speed,
              bar: "from-sky-500 to-cyan-300",
              text: "text-sky-300",
            },
            {
              label: "INTELLIGENCE",
              val: companion.intelligence,
              bar: "from-emerald-500 to-teal-300",
              text: "text-emerald-300",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded bg-slate-950/80 border border-slate-800 px-2.5 py-2"
            >
              <div className="flex items-center justify-between font-mono-tech text-[10px]">
                <span className="text-slate-400">{stat.label}</span>
                <span className={`font-bold ${stat.text}`}>
                  {formatStatTenths(stat.val)}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded bg-slate-800 overflow-hidden">
                <div
                  className={`h-full bg-gradient-to-r ${stat.bar} transition-all duration-300`}
                  style={{ width: `${Math.min(100, (stat.val / 999) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sub-tab Switcher */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setSubTab("quests");
            if (previewCosmetic !== companion.equippedCosmetic) {
              onResetPreview?.();
            }
          }}
          className={`keycap-btn rounded-md py-2 px-3 font-display text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 ${
            subTab === "quests"
              ? "keycap-orange"
              : "bg-slate-900 border border-slate-700 text-slate-300 hover:border-sky-400/60"
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          DAILY QUESTS (4)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("wardrobe")}
          className={`keycap-btn rounded-md py-2 px-3 font-display text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 ${
            subTab === "wardrobe"
              ? "keycap-cyan"
              : "bg-slate-900 border border-slate-700 text-slate-300 hover:border-sky-400/60"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          3D WARDROBE ({COSMETIC_CATALOG.length})
        </button>
      </div>

      {/* === TAB A: 4 DAILY QUESTS (24h Sui Clock Cooldown) === */}
      {subTab === "quests" && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between font-mono-tech text-[10px] text-slate-400 px-1">
            <span>COMPLETE 3 QUESTS TODAY TO HIT LV.2 &amp; UNLOCK CYBER ICE VISOR!</span>
            <span className="text-sky-300">24H SUI CLOCK COOLDOWN</span>
          </div>

          {DAILY_QUESTS.map((q) => {
            const lastMs = companion.questLastClaimedMs[q.id] || 0;
            const cooldown = formatCooldownRemaining(lastMs, nowMs);
            const busy = busyQuestId === q.id;

            return (
              <div
                key={q.id}
                className="console-well rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 border-slate-700/80"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-300">
                      {q.code}
                    </span>
                    <span className="font-display text-sm font-bold text-slate-100">
                      {q.title}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{q.description}</p>
                  <div className="flex flex-wrap gap-2 mt-1.5 font-mono-tech text-[10px]">
                    <span className="text-amber-300">+{q.xpReward} XP</span>
                    <span className="text-orange-300">
                      +{(q.staminaDelta / 10).toFixed(1)} STA
                    </span>
                    <span className="text-sky-300">
                      +{(q.speedDelta / 10).toFixed(1)} SPD
                    </span>
                    <span className="text-emerald-300">
                      +{(q.intelligenceDelta / 10).toFixed(1)} IQ
                    </span>
                    <span className="text-cyan-300">+{q.waterDrops} DROPS</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={accessLocked || Boolean(cooldown) || busy}
                  onClick={() => onClaimQuest(q.id)}
                  className={`keycap-btn rounded-md px-3.5 py-2 font-display text-xs font-bold tracking-wider uppercase shrink-0 flex items-center gap-1.5 ${
                    accessLocked || cooldown
                      ? "bg-slate-900 border border-slate-700 text-slate-400 cursor-not-allowed"
                      : "keycap-orange"
                  }`}
                >
                  {accessLocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      NFT
                    </>
                  ) : cooldown ? (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      {cooldown}
                    </>
                  ) : busy ? (
                    "CLAIMING..."
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      CLAIM
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* === TAB B: 3D WARDROBE (Free Try-On + Level-Unlocked Equip) === */}
      {subTab === "wardrobe" && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 font-mono-tech text-[10px] text-slate-400 px-1 flex-wrap">
            <span>
              {language === "id"
                ? "PREVIEW 3D HANYA SAAT MENU TERBUKA · OTOMATIS KEMBALI SAAT DITUTUP"
                : "VIEW-ONLY 3D TRY-ON · AUTO-REVERTS WHEN MENU CLOSES"}
            </span>
            {previewCosmetic !== companion.equippedCosmetic ? (
              <button
                type="button"
                onClick={() => onResetPreview?.()}
                className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-200 hover:bg-amber-500/30 font-bold"
              >
                {language === "id" ? "BATAL PREVIEW" : "EXIT PREVIEW"}
              </button>
            ) : (
              <span className="text-amber-300">LV.{companion.level}</span>
            )}
          </div>

          {COSMETIC_CATALOG.map((item) => {
            const unlocked = companion.level >= item.requiredLevel;
            const equipped = companion.equippedCosmetic === item.id;
            const previewing = previewCosmetic === item.id;
            const busy = busyCosmeticId === item.id;

            return (
              <div
                key={item.id}
                className={`console-well rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                  previewing
                    ? "border-sky-400/80 bg-sky-950/20"
                    : "border-slate-700/80"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-tech text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-300">
                      {item.slot}
                    </span>
                    <span className="font-display text-sm font-bold text-slate-100">
                      {item.name}
                    </span>
                    {equipped && (
                      <span className="font-mono-tech text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-300">
                        EQUIPPED
                      </span>
                    )}
                    {!unlocked && (
                      <span className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300 flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" /> LV.{item.requiredLevel}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {item.description}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPreviewCosmetic(item.id)}
                    className={`keycap-btn rounded-md px-2.5 py-1.5 font-mono-tech text-[10px] font-bold uppercase flex items-center gap-1 border ${
                      previewing
                        ? "bg-sky-500/25 border-sky-400 text-sky-100"
                        : "bg-slate-900 border-slate-700 text-slate-300 hover:border-sky-400/60"
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    {previewing ? "VIEWING" : "TRY ON"}
                  </button>

                  <button
                    type="button"
                    disabled={accessLocked || !unlocked || equipped || busy}
                    onClick={() => onEquipCosmetic(item.id)}
                    className={`keycap-btn rounded-md px-3 py-1.5 font-display text-[11px] font-bold tracking-wider uppercase flex items-center gap-1 ${
                      equipped
                        ? "bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 cursor-default"
                        : !accessLocked && unlocked
                          ? "keycap-cyan"
                          : "bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed"
                    }`}
                  >
                    {equipped ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        SAVED
                      </>
                    ) : accessLocked ? (
                      <>
                        <Lock className="w-3 h-3" />
                        NFT
                      </>
                    ) : unlocked ? (
                      busy ? (
                        "SAVING..."
                      ) : (
                        "EQUIP"
                      )
                    ) : (
                      <>
                        <Lock className="w-3 h-3" />
                        LV.{item.requiredLevel}
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
