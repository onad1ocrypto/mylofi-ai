"use client";

import React, { useRef, useEffect, useState } from "react";
import {
  Brain,
  CheckCircle2,
  Database,
  ExternalLink,
  Loader2,
  Send,
  Shield,
  Sparkles,
} from "lucide-react";
import type {
  ChatMessage,
  ChatQuotaInfo,
  LofiCompanionState,
  WalrusUploadResult,
} from "@/lib/types";
import { explorerTxUrl, walrusBlobUrl } from "@/lib/sui-config";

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
  walletConnected: boolean;
  onSendMessage: (text: string) => void;
  onPinMemoryWalrus: () => void;
  onSyncMemoryOnChain: () => void;
}

const QUICK_PROMPTS = [
  "Kasih aku 3 ide kegiatan produktif buat besok!",
  "Explain Sui Move objects simply in 2 sentences",
  "Aku lagi capek ngoding, kasih semangat ala Yeti!",
  "What's a fun midnight snack idea while building?",
];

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
  walletConnected,
  onSendMessage,
  onPinMemoryWalrus,
  onSyncMemoryOnChain,
}: ChatCompanionPanelProps) {
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, sending]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || sending) return;
    setDraft("");
    onSendMessage(clean);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Top Status & Anti-Spam Quota Strip */}
      <div className="console-well rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono-tech text-[11px] text-sky-200">
          <Brain className="w-3.5 h-3.5 text-sky-400" />
          <span>OPEN-TOPIC AI CHAT · ANY LANGUAGE · 3D LIP-SYNC</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
            {quota
              ? `${quota.tier.toUpperCase()} QUOTA: ${quota.remaining}/${quota.dailyLimit} LEFT`
              : walletConnected
                ? "WALLET TIER: 25/DAY"
                : "GUEST TIER: 6/DAY"}
          </span>
          {(!walletConnected || quota?.paidApiProtected) && (
            <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 flex items-center gap-1">
              <Shield className="w-3 h-3" />
              PAID API PROTECTED
            </span>
          )}
        </div>
      </div>

      {/* Live Conversation Stream */}
      <div
        ref={scrollRef}
        className="console-well rounded-lg p-3 h-[320px] overflow-y-auto flex flex-col gap-2.5"
      >
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex flex-col max-w-[88%] ${
                isUser ? "self-end items-end" : "self-start items-start"
              }`}
            >
              <div className="font-mono-tech text-[9px] text-slate-400 mb-0.5 px-1 flex items-center gap-1.5">
                <span>
                  {isUser ? "YOU" : companion.name.toUpperCase()}
                </span>
                {!isUser && msg.mood && (
                  <span className="text-orange-300">· {msg.mood}</span>
                )}
                {!isUser && msg.provider && (
                  <span className="text-sky-400/80">
                    · {msg.provider.toUpperCase()}
                  </span>
                )}
              </div>
              <div
                className={`rounded-lg px-3 py-2 text-sm leading-relaxed ${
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
          <div className="self-start flex items-center gap-2 font-mono-tech text-xs text-sky-300 bg-slate-900/90 border border-slate-700 px-3 py-2 rounded-lg">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-400" />
            <span>{companion.name} is thinking...</span>
          </div>
        )}
      </div>

      {/* Quick General-Topic Starters */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={sending}
            onClick={() => onSendMessage(q)}
            className="font-mono-tech text-[10px] px-2.5 py-1 rounded bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:border-sky-400/70 hover:text-sky-200 transition-colors disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {chatError && (
        <div className="rounded-lg px-3 py-2 bg-rose-950/60 border border-rose-500/50 font-mono-tech text-xs text-rose-200">
          {chatError}
        </div>
      )}

      {/* Input Composer */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={draft}
          maxLength={400}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Chat with ${companion.name} about anything (ID / EN)...`}
          className="flex-1 console-well rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="keycap-btn keycap-cyan rounded-lg px-4 py-2.5 font-display text-xs font-bold tracking-wider uppercase flex items-center gap-1.5 disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          SEND
        </button>
      </form>

      {/* Walrus Decentralized AI Memory Diary Module */}
      <div className="console-well rounded-lg p-3 flex flex-col gap-2.5 border-sky-500/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
              <Database className="w-3.5 h-3.5 text-sky-400" />
              WALRUS AI MEMORY DIARY ({diaryNotes.length} NOTES)
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Archive your companion&apos;s chat memories permanently on Walrus Testnet JSON storage &amp; bind the blob ID on Sui.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pinningWalrus}
              onClick={onPinMemoryWalrus}
              className="keycap-btn keycap-orange rounded-md px-3 py-1.5 font-display text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 disabled:opacity-50"
            >
              {pinningWalrus ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {pinningWalrus ? "PINNING..." : "PIN TO WALRUS"}
            </button>

            {companion.source === "onchain" &&
              companion.objectId &&
              (lastWalrus?.blobId || companion.walrusMemoryBlobId) && (
                <button
                  type="button"
                  disabled={syncingChain}
                  onClick={onSyncMemoryOnChain}
                  className="keycap-btn keycap-cyan rounded-md px-3 py-1.5 font-display text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 disabled:opacity-50"
                >
                  {syncingChain ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  SYNC ON-CHAIN (+15 XP)
                </button>
              )}
          </div>
        </div>

        {(lastWalrus || companion.walrusMemoryBlobId) && (
          <div className="rounded bg-emerald-950/40 border border-emerald-500/40 px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[10px]">
            <div className="text-emerald-200 truncate max-w-full">
              <span className="text-emerald-400 font-bold">WALRUS BLOB:</span>{" "}
              {lastWalrus?.blobId || companion.walrusMemoryBlobId}
            </div>
            <div className="flex items-center gap-2">
              <a
                href={walrusBlobUrl(
                  lastWalrus?.blobId || companion.walrusMemoryBlobId
                )}
                target="_blank"
                rel="noreferrer"
                className="text-sky-300 hover:text-sky-200 underline flex items-center gap-1"
              >
                VIEW JSON <ExternalLink className="w-3 h-3" />
              </a>
              {lastSyncTx && (
                <a
                  href={explorerTxUrl(lastSyncTx)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-orange-300 hover:text-orange-200 underline flex items-center gap-1"
                >
                  SUI TX <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
