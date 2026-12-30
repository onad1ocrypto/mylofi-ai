"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  useConnectWallet,
  useCurrentAccount,
  useCurrentWallet,
  useDisconnectWallet,
  useWallets,
} from "@mysten/dapp-kit";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  LogOut,
  Wallet,
  X,
} from "lucide-react";
import { shortAddr } from "@/lib/sui-config";
import { DEFAULT_LANGUAGE, UI_STRINGS, type AppLanguage } from "@/lib/i18n";

interface NightlyWalletButtonProps {
  connectLabel?: string;
  language?: AppLanguage;
}

export function NightlyWalletButton({
  connectLabel = "CONNECT NIGHTLY",
  language = DEFAULT_LANGUAGE,
}: NightlyWalletButtonProps) {
  const t = UI_STRINGS[language];
  const account = useCurrentAccount();
  const { currentWallet } = useCurrentWallet();
  const wallets = useWallets();
  const { mutate: connectWallet, isPending: connecting } = useConnectWallet();
  const { mutate: disconnectWallet } = useDisconnectWallet();

  const [modalOpen, setModalOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const nightlyWallet = wallets.find((w) => /nightly/i.test(w.name));
  const otherWallets = wallets.filter((w) => !/nightly/i.test(w.name));

  const handleConnectNightly = () => {
    if (!nightlyWallet) return;
    setConnectError(null);
    connectWallet(
      { wallet: nightlyWallet },
      {
        onSuccess: () => {
          setModalOpen(false);
        },
        onError: (err) => {
          setConnectError(
            err instanceof Error
              ? err.message
              : "Failed to connect Nightly Wallet."
          );
        },
      }
    );
  };

  const handleCopyAddress = () => {
    if (!account?.address) return;
    navigator.clipboard?.writeText(account.address).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  // Connected state
  if (account) {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setAccountMenuOpen((v) => !v)}
          className="keycap-btn flex items-center gap-2 font-mono-tech text-[11px] font-bold px-3 py-1.5 rounded-md bg-emerald-950/70 border border-emerald-400/60 text-emerald-200 hover:border-emerald-300"
        >
          {currentWallet?.icon ? (
            <img
              src={currentWallet.icon}
              alt={currentWallet.name}
              className="w-4 h-4 rounded-sm"
            />
          ) : (
            <Wallet className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span>{shortAddr(account.address, 6, 4)}</span>
        </button>

        {accountMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setAccountMenuOpen(false)}
            />
            <div className="absolute right-0 mt-2 z-50 w-60 console-module rounded-lg p-2.5 shadow-2xl flex flex-col gap-2">
              <div className="px-2 py-1.5 rounded bg-slate-950/80 border border-slate-800">
                <div className="font-mono-tech text-[9px] text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  {t.walletConnectedLabel} · {currentWallet?.name || "NIGHTLY"}
                </div>
                <div className="font-mono-tech text-[11px] text-slate-200 mt-0.5 truncate">
                  {shortAddr(account.address, 10, 6)}
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyAddress}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 hover:border-sky-400/60 font-mono-tech text-[11px] text-slate-200"
              >
                <Copy className="w-3.5 h-3.5 text-sky-400" />
                {copied ? t.walletCopied : t.walletCopyAddress}
              </button>

              <button
                type="button"
                onClick={() => {
                  disconnectWallet();
                  setAccountMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded bg-rose-950/50 border border-rose-500/40 hover:border-rose-400 font-mono-tech text-[11px] text-rose-200"
              >
                <LogOut className="w-3.5 h-3.5 text-rose-400" />
                {t.walletDisconnect}
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  // Disconnected state + Nightly-only Connect Modal
  const modalNode =
    modalOpen && mounted
      ? createPortal(
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="console-module rounded-xl max-w-md w-full p-5 flex flex-col gap-4 shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-700/70 pb-3">
                <div className="flex items-center gap-2.5">
                  <Wallet className="w-5 h-5 text-sky-400" />
                  <div>
                    <h2 className="font-display text-sm font-bold tracking-wider uppercase text-slate-50">
                      {t.walletModalTitle}
                    </h2>
                    <p className="font-mono-tech text-[10px] text-slate-400">
                      {t.walletModalSub}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Mandatory Nightly-Only Notice Banner */}
              <div className="rounded-lg bg-amber-500/12 border border-amber-400/55 p-3 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-amber-100">
                  <div className="font-display font-bold tracking-wider uppercase text-amber-300 text-[11px]">
                    {t.nightlyNoticeTitle}
                  </div>
                  <p className="mt-1 text-amber-100/90">{t.nightlyNoticeBody}</p>
                </div>
              </div>

              {/* Nightly Wallet Connect Action */}
              {nightlyWallet ? (
                <button
                  type="button"
                  disabled={connecting}
                  onClick={handleConnectNightly}
                  className="keycap-btn keycap-cyan rounded-lg p-3 flex items-center justify-between gap-3 w-full disabled:opacity-60"
                >
                  <div className="flex items-center gap-3">
                    {nightlyWallet.icon ? (
                      <img
                        src={nightlyWallet.icon}
                        alt="Nightly Wallet"
                        className="w-7 h-7 rounded-md bg-slate-950/60 p-0.5"
                      />
                    ) : (
                      <Wallet className="w-6 h-6" />
                    )}
                    <div className="text-left">
                      <div className="font-display text-sm font-bold tracking-wider uppercase">
                        {connecting ? t.walletConnectingBtn : nightlyWallet.name}
                      </div>
                      <div className="font-mono-tech text-[10px] opacity-85">
                        {t.walletDetectedHint}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded bg-slate-950/40 border border-sky-200/40">
                    {t.walletConnectBtn}
                  </span>
                </button>
              ) : (
                <div className="console-well rounded-lg p-3.5 flex flex-col gap-2.5">
                  <div className="font-display text-xs font-bold text-slate-100 tracking-wider uppercase">
                    {t.nightlyMissingTitle}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {t.nightlyMissingBody}
                  </p>
                  <a
                    href="https://nightly.app/download"
                    target="_blank"
                    rel="noreferrer"
                    className="keycap-btn keycap-orange rounded-md px-3.5 py-2 font-display text-xs font-bold tracking-wider uppercase inline-flex items-center justify-center gap-1.5"
                  >
                    {t.installNightlyBtn}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              {/* Other detected wallets explicitly marked unsupported on Vercel */}
              {otherWallets.length > 0 && (
                <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-800">
                  <div className="font-mono-tech text-[9px] text-slate-500 uppercase tracking-wider">
                    {t.walletOtherDisabled}
                  </div>
                  {otherWallets.map((w) => (
                    <div
                      key={w.name}
                      className="rounded-md px-3 py-2 bg-slate-950/60 border border-slate-800/80 opacity-55 flex items-center justify-between gap-2 cursor-not-allowed"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {w.icon && (
                          <img
                            src={w.icon}
                            alt={w.name}
                            className="w-5 h-5 rounded-sm grayscale"
                          />
                        )}
                        <span className="font-mono-tech text-xs text-slate-400 truncate">
                          {w.name}
                        </span>
                      </div>
                      <span className="font-mono-tech text-[9px] text-amber-400/90 shrink-0">
                        {t.walletUseNightlyOnly}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {connectError && (
                <div className="rounded-md px-3 py-2 bg-rose-950/50 border border-rose-500/50 font-mono-tech text-[11px] text-rose-200">
                  {connectError}
                </div>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setConnectError(null);
          setModalOpen(true);
        }}
        className="keycap-btn keycap-cyan flex items-center gap-1.5 font-display text-[11px] sm:text-xs font-bold tracking-wider uppercase px-2.5 sm:px-3.5 py-1.5 rounded-md whitespace-nowrap"
        title="Connect Sui Testnet via Nightly Wallet"
      >
        <Wallet className="w-3.5 h-3.5 shrink-0" />
        <span className="sm:hidden">NIGHTLY</span>
        <span className="hidden sm:inline">{connectLabel}</span>
      </button>
      {modalNode}
    </>
  );
}
