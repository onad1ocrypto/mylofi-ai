"use client";

import React, { useRef, useEffect, useState } from "react";
import {
  Brain,
  CheckCircle2,
  Database,
  Droplets,
  ExternalLink,
  Loader2,
  Lock,
  Send,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import type {
  ChatMessage,
  ChatQuotaInfo,
  LofiCompanionState,
  StarterArchetypeId,
  WalrusUploadResult,
} from "@/lib/types";
import { STARTER_CATALOG } from "@/lib/lofi-catalog";
import { UI_STRINGS, type AppLanguage } from "@/lib/i18n";
import { explorerTxUrl, walrusBlobUrl } from "@/lib/sui-config";
import { NightlyWalletButton } from "./NightlyWalletButton";

export type AccessStage = "visitor" | "verifying" | "needs-mint" | "unlocked";

interface ChatCompanionPanelProps {
  companion: LofiCompanionState;
  messages: ChatMessage[];
  diaryNotes: string[];
  quota: ChatQuotaInfo | null;
  sending: boolean;
  chatError: string | null;
  pinningWalrus: boolean;
  syncingChain: boolean;
  lastWalrus: WalrusUploadResult | null;
  lastSyncTx: string | null;
  accessStage: AccessStage;
  isAdmin: boolean;
  language: AppLanguage;
  hasMarketHub?: boolean;
  adoptNameInput: string;
  adopting: boolean;
  adoptError?: string | null;
  onChangeAdoptName: (name: string) => void;
  onSelectStarter: (arch: StarterArchetypeId) => void;
  onAdoptOnChain: () => void;
  onScrollToHub?: () => void;
  onClearChat?: () => void;
  onSendMessage: (text: string) => void;
  onReplayVoice?: (text: string) => void;
  onPinMemoryWalrus: () => void;
  onSyncMemoryOnChain: () => void;
}

export function ChatCompanionPanel({
  companion,
  messages,
  diaryNotes,
  quota,
  sending,
  chatError,
  pinningWalrus,
  syncingChain,
  lastWalrus,
  lastSyncTx,
  accessStage,
  isAdmin,
  language,
  hasMarketHub,
  adoptNameInput,
  adopting,
  adoptError,
  onChangeAdoptName,
  onSelectStarter,
  onAdoptOnChain,
  onScrollToHub,
  onClearChat,
  onSendMessage,
  onReplayVoice,
  onPinMemoryWalrus,
  onSyncMemoryOnChain,
}: ChatCompanionPanelProps) {
  const [draft, setDraft] = useState("");
  const [thinkPhase, setThinkPhase] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const t = UI_STRINGS[language];

  useEffect(() => {
    if (!sending) {
      setThinkPhase(0);
      return;
    }
    const id = setInterval(() => {
      setThinkPhase((p) => (p + 1) % 3);
    }, 1500);
    return () => clearInterval(id);
  }, [sending]);

  const thinkingStages =
    language === "id"
      ? [
          `${companion.name} sedang menganalisis...`,
          "Membaca data live CoinMarketCap & Sui...",
          "Menyusun jawaban terbaik...",
        ]
      : [
          `${companion.name} is thinking...`,
          "Scanning live CoinMarketCap & Sui data...",
          "Crafting frosty reply...",
        ];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages.length, sending, accessStage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (accessStage !== "unlocked") return;
    const clean = draft.trim();
    if (!clean || sending) return;
    setDraft("");
    onSendMessage(clean);
  };

  const quotaPillText =
    accessStage === "visitor"
      ? t.stagePreviewBadge
      : accessStage === "needs-mint"
        ? "MINT NFT"
        : isAdmin || quota?.unlimited
          ? t.unlimitedQuotaLabel
          : quota
            ? `${quota.remaining}/${quota.dailyLimit} ${t.chatsQuotaSuffix}`
            : `60${t.perDaySuffix}`;

  return (
    <div className="flex flex-col gap-2 min-w-0 min-h-0 flex-1 h-full">
      {/* Slim Borderless Top Header Bar (Opsi A: Companion AI · LIVE — leaves more breathing room for Chat!) */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-1 pb-2 border-b border-sky-300/15">
        <div className="flex items-center gap-2 min-w-0">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-300 shadow-[0_0_8px_#38bdf8]" />
          </span>
          <Brain className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="font-display text-xs font-bold tracking-[0.1em] text-sky-100 uppercase truncate">
            {companion.name.toUpperCase()} AI
          </span>
          <span className="font-mono-tech text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 tracking-wider shrink-0">
            LIVE
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {hasMarketHub && onScrollToHub && (
            <button
              type="button"
              onClick={onScrollToHub}
              className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/45 text-sky-200 hover:bg-sky-500/25 transition-colors"
              title="Scroll down to live CoinMarketCap Market Status & Latest News"
            >
              ↓ MARKET HUB
            </button>
          )}
          <span
            className={`font-mono-tech text-[10px] px-2 py-0.5 rounded border ${
              isAdmin || quota?.unlimited
                ? "bg-emerald-950/60 border-emerald-400/50 text-emerald-200"
                : accessStage === "unlocked"
                  ? "bg-slate-900/90 border-slate-700 text-slate-300"
                  : "bg-amber-500/15 border-amber-400/45 text-amber-200"
            }`}
          >
            {quotaPillText}
          </span>
          {accessStage === "unlocked" && onClearChat && messages.length > 1 && (
            <button
              type="button"
              onClick={onClearChat}
              title="Clear chat history"
              aria-label="Clear chat history"
              className="p-1 rounded bg-slate-900/90 border border-slate-700 text-slate-400 hover:text-rose-300 hover:border-rose-400/60 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Live Conversation Stream — wider bubbles (92%) and cleaner breathing room */}
      <div
        ref={scrollRef}
        className={`console-well rounded-lg px-4 py-3.5 overflow-y-auto flex flex-col gap-3 ${
          accessStage === "unlocked"
            ? "h-[390px] lg:h-auto lg:flex-1 lg:min-h-[160px]"
            : "h-auto lg:flex-1 lg:min-h-[140px]"
        }`}
      >
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex flex-col max-w-[92%] ${
                isUser ? "self-end items-end" : "self-start items-start"
              }`}
            >
              <div className="font-mono-tech text-[9px] text-slate-400 mb-0.5 px-1 flex items-center gap-1.5">
                <span>{isUser ? "YOU" : companion.name.toUpperCase()}</span>
                {!isUser && msg.mood && (
                  <span className="text-orange-300">· {msg.mood}</span>
                )}
                {!isUser && onReplayVoice && (
                  <button
                    type="button"
                    onClick={() => onReplayVoice(msg.text)}
                    title="Play voice"
                    aria-label="Play voice"
                    className="ml-0.5 text-sky-300/80 hover:text-sky-200 transition-colors"
                  >
                    <Volume2 className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div
                className={`rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                  isUser
                    ? "bg-sky-600/25 border border-sky-400/50 text-slate-50"
                    : "bg-slate-900/95 border border-slate-700/90 text-slate-100"
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="self-start flex flex-col items-start max-w-[88%] w-[290px] sm:w-[340px]">
            <div className="font-mono-tech text-[9px] text-sky-300/90 mb-0.5 px-1 flex items-center gap-1.5">
              <span>{companion.name.toUpperCase()}</span>
              <span className="text-orange-300">· ANALYZING</span>
            </div>
            <div className="yeti-thinking-bubble w-full rounded-xl pl-3.5 pr-3.5 py-2.5 flex flex-col gap-2">
              {/* Glowing Vertical Left Glacier Pulse Bar */}
              <span className="pointer-events-none absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-gradient-to-b from-sky-400 via-cyan-200 to-orange-400 shadow-[0_0_10px_rgba(56,189,248,0.65)]" />

              {/* Harmonic Crystal Wave Equalizer + Dynamic Stage Label */}
              <div className="flex items-center gap-2.5 relative z-10">
                <div
                  className="flex items-end gap-[3px] h-4 shrink-0"
                  aria-hidden="true"
                >
                  <span
                    className="yeti-wave-bar bg-gradient-to-t from-sky-500 to-cyan-200"
                    style={{ animationDelay: "0ms" }}
                  />
                  <span
                    className="yeti-wave-bar bg-gradient-to-t from-sky-400 to-white"
                    style={{ animationDelay: "140ms" }}
                  />
                  <span
                    className="yeti-wave-bar bg-gradient-to-t from-orange-400 to-amber-200"
                    style={{ animationDelay: "280ms" }}
                  />
                  <span
                    className="yeti-wave-bar bg-gradient-to-t from-sky-500 to-cyan-300"
                    style={{ animationDelay: "420ms" }}
                  />
                </div>
                <span className="font-mono-tech text-[11px] text-sky-100 truncate">
                  {thinkingStages[thinkPhase]}
                </span>
              </div>

              {/* Smooth Crystalline Shimmer Lines */}
              <div className="flex flex-col gap-1.5 relative z-10 pl-0.5">
                <div className="yeti-skeleton-line w-[88%]" />
                <div
                  className="yeti-skeleton-line w-[62%]"
                  style={{ animationDelay: "250ms" }}
                />
              </div>
            </div>
          </div>
        )}

        {/* STAGE 1: Visitor (Not Connected) — Frosted 2-Step Onboarding Card */}
        {accessStage === "visitor" && (
          <div className="mt-auto rounded-xl bg-slate-950/75 border border-sky-400/35 p-4 flex flex-col gap-3 shadow-[0_12px_32px_rgba(2,8,20,0.45)]">
            <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px]">
              <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/70 text-sky-100 font-bold">
                {t.stageStep1Label}
              </span>
              <span className="text-slate-500">→</span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-400">
                {t.stageStep2Label}
              </span>
              <span className="text-slate-500">→</span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-400">
                {t.stageStep3Label}
              </span>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-sky-500/15 border border-sky-400/45 flex items-center justify-center shrink-0 mt-0.5">
                <Lock className="w-4 h-4 text-sky-300" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase text-slate-50">
                  {t.lockedVisitorTitle}
                </h3>
                <p className="text-xs text-slate-300/90 mt-1 leading-relaxed">
                  {t.lockedVisitorBody}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-slate-800/80">
              <NightlyWalletButton
                connectLabel={t.connectNightly}
                language={language}
              />
              <a
                href="https://faucet.sui.io/"
                target="_blank"
                rel="noreferrer"
                className="font-mono-tech text-[10px] text-sky-300 hover:text-sky-200 underline flex items-center gap-1"
              >
                <Droplets className="w-3 h-3 text-cyan-400" />
                {t.faucetLinkLabel}
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>
        )}

        {/* VERIFYING ON-CHAIN NFT OWNERSHIP */}
        {accessStage === "verifying" && (
          <div className="mt-auto rounded-xl bg-slate-950/75 border border-sky-400/35 p-4 flex items-center gap-3 font-mono-tech text-xs text-sky-200">
            <Loader2 className="w-4 h-4 animate-spin text-sky-400 shrink-0" />
            <span>{t.verifyingNftText}</span>
          </div>
        )}

        {/* STAGE 2: Nightly Connected, No Yeti NFT Yet — Inline Pick 3D Starter + Mint Card */}
        {accessStage === "needs-mint" && (
          <div className="mt-auto rounded-xl bg-slate-950/78 border border-orange-400/45 p-4 flex flex-col gap-3 shadow-[0_12px_32px_rgba(2,8,20,0.45)]">
            <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px]">
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {t.stageStep1Label}
              </span>
              <span className="text-slate-500">→</span>
              <span className="px-2 py-0.5 rounded bg-orange-500/20 border border-orange-400/75 text-orange-100 font-bold">
                {t.stageStep2Label}
              </span>
              <span className="text-slate-500">→</span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-400">
                {t.stageStep3Label}
              </span>
            </div>

            <div>
              <h3 className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase text-slate-50">
                {t.lockedMintTitle}
              </h3>
              <p className="text-xs text-slate-300/90 mt-1 leading-relaxed">
                {t.lockedMintBody}
              </p>
            </div>

            {/* 3 Clickable Starters synced live with the 3D Yeti right beside it */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {STARTER_CATALOG.map((st) => {
                const selected = companion.archetype === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSelectStarter(st.id)}
                    className={`keycap-btn rounded-lg p-2 text-left border transition-colors ${
                      selected
                        ? "bg-sky-500/22 border-sky-300 text-white"
                        : "bg-slate-900/80 border-slate-700/80 text-slate-300 hover:border-sky-400/60"
                    }`}
                  >
                    <div className="font-display text-[11px] font-bold leading-tight">
                      {st.name}
                    </div>
                    <div className="font-mono-tech text-[9px] text-orange-300 mt-0.5">
                      {st.specialty}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Name + Mint Button */}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                maxLength={24}
                value={adoptNameInput}
                onChange={(e) => onChangeAdoptName(e.target.value)}
                placeholder={t.namePlaceholder}
                className="flex-1 min-w-0 console-well rounded-lg px-3 py-2 font-mono-tech text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <button
                type="button"
                disabled={adopting}
                onClick={onAdoptOnChain}
                className="keycap-btn keycap-orange rounded-lg px-4 py-2 font-display text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
              >
                {adopting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {t.mintAdoptBtn}
              </button>
            </div>

            {/* 1-Click Sui Testnet Faucet Helper */}
            <div className="flex items-center justify-between flex-wrap gap-2 font-mono-tech text-[10px] text-slate-400 pt-1 border-t border-slate-800/80">
              <span>{t.faucetHint}</span>
              <a
                href="https://faucet.sui.io/"
                target="_blank"
                rel="noreferrer"
                className="text-sky-300 hover:text-sky-200 underline flex items-center gap-1 font-bold"
              >
                <Droplets className="w-3 h-3 text-cyan-400" />
                {t.faucetLinkLabel}
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>

            {adoptError && (
              <div className="rounded-lg px-3 py-2 bg-rose-950/70 border border-rose-400/55 font-mono-tech text-[11px] text-rose-100 leading-relaxed">
                {adoptError}
              </div>
            )}
          </div>
        )}
      </div>

      {/* STAGE 3 (UNLOCKED): Quick Prompts, Input Composer & Walrus Backup Bar */}
      {accessStage === "unlocked" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 shrink-0">
            {t.quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => onSendMessage(q)}
                title={q}
                className="font-mono-tech text-[10px] px-2.5 py-1 rounded bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:border-sky-400/70 hover:text-sky-200 transition-colors disabled:opacity-50 text-left truncate"
              >
                {q}
              </button>
            ))}
          </div>

          {chatError && (
            <div className="rounded-lg px-3 py-1.5 bg-rose-950/60 border border-rose-500/50 font-mono-tech text-xs text-rose-200 shrink-0">
              {chatError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex gap-2 shrink-0">
            <input
              type="text"
              value={draft}
              maxLength={400}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t.chatPlaceholder(companion.name)}
              className="flex-1 min-w-0 console-well rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="keycap-btn keycap-cyan rounded-lg px-4 py-2 font-display text-xs font-bold tracking-wider uppercase flex items-center gap-1.5 disabled:opacity-50 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              {t.sendBtn}
            </button>
          </form>

          {/* Compact Walrus Decentralized AI Memory Bar */}
          <div className="console-well shrink-0 rounded-lg px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-sky-500/25">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-sky-200 uppercase shrink-0">
                <Database className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>
                  {t.walrusTitle} ({diaryNotes.length})
                </span>
              </div>
              {(lastWalrus || companion.walrusMemoryBlobId) && (
                <div className="flex items-center gap-2 min-w-0 font-mono-tech text-[10px] pl-2 border-l border-slate-700/80">
                  <span className="text-emerald-300 truncate max-w-[140px] sm:max-w-[200px]">
                    {lastWalrus?.blobId || companion.walrusMemoryBlobId}
                  </span>
                  <a
                    href={walrusBlobUrl(
                      lastWalrus?.blobId || companion.walrusMemoryBlobId
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-300 hover:text-sky-200 underline flex items-center gap-0.5 shrink-0"
                  >
                    JSON <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  {lastSyncTx && (
                    <a
                      href={explorerTxUrl(lastSyncTx)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-orange-300 hover:text-orange-200 underline flex items-center gap-0.5 shrink-0"
                    >
                      TX <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={pinningWalrus}
                onClick={onPinMemoryWalrus}
                className="keycap-btn keycap-orange rounded-md px-2.5 py-1 font-display text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 disabled:opacity-50"
              >
                {pinningWalrus ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {pinningWalrus ? t.pinningBtn : t.pinWalrusBtn}
              </button>

              {companion.source === "onchain" &&
                companion.objectId &&
                (lastWalrus?.blobId || companion.walrusMemoryBlobId) && (
                  <button
                    type="button"
                    disabled={syncingChain}
                    onClick={onSyncMemoryOnChain}
                    className="keycap-btn keycap-cyan rounded-md px-2.5 py-1 font-display text-[10px] font-bold tracking-wider uppercase flex items-center gap-1 disabled:opacity-50"
                  >
                    {syncingChain ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                    SYNC (+15 XP)
                  </button>
                )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
