"use client";

import React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import type { CryptoQuoteItem, MarketSnapshot } from "@/lib/coinmarketcap";
import { formatCryptoPrice } from "@/lib/format-price";
import type { AppLanguage } from "@/lib/i18n";

interface CmcTickerRibbonProps {
  market: MarketSnapshot | null;
  companionName: string;
  sending: boolean;
  language?: AppLanguage;
  onAskCoin: (prompt: string) => void;
}

function buildTickerAskPrompt(symbol: string, price: string, lang: AppLanguage): string {
  switch (lang) {
    case "id":
      return `Analisis tren & prospek live CoinMarketCap untuk ${symbol} (${price}) hari ini!`;
    case "zh":
      return `分析 CoinMarketCap 上 ${symbol} (${price}) 今日实时行情与走势！`;
    case "vi":
      return `Phân tích xu hướng trực tiếp từ CoinMarketCap cho ${symbol} (${price}) hôm nay!`;
    case "th":
      return `วิเคราะห์แนวโน้มสดจาก CoinMarketCap ของ ${symbol} (${price}) วันนี้!`;
    case "ru":
      return `Проанализируй текущий тренд ${symbol} (${price}) по данным CoinMarketCap!`;
    case "es":
      return `Analiza la tendencia en vivo de CoinMarketCap para ${symbol} (${price}) hoy!`;
    default:
      return `Analyze ${symbol} (${price}) live CoinMarketCap trend & outlook!`;
  }
}

export function CmcTickerRibbon({
  market,
  companionName,
  sending,
  language = "en",
  onAskCoin,
}: CmcTickerRibbonProps) {
  if (!market || market.quotes.length === 0) return null;

  const firstSuiIndex = market.quotes.findIndex((q) => q.group === "sui");

  const renderSequence = (copyKey: string) => (
    <div key={copyKey} className="flex items-center gap-2 shrink-0 pr-2">
      {market.quotes.map((q: CryptoQuoteItem, idx: number) => {
        const up = q.change24hPct >= 0;
        const isSuiDivider = idx === firstSuiIndex && firstSuiIndex > 0;
        const isSuiGroup = q.group === "sui";
        const priceLabel = formatCryptoPrice(q.priceUsd, true);

        return (
          <React.Fragment key={`${copyKey}-${q.symbol}`}>
            {isSuiDivider && (
              <span className="font-mono-tech text-[9px] font-bold px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 tracking-wider uppercase shrink-0">
                SUI &amp; MEMES
              </span>
            )}
            <button
              type="button"
              disabled={sending}
              onClick={() =>
                onAskCoin(buildTickerAskPrompt(q.symbol, priceLabel, language))
              }
              title={`Ask ${companionName} about ${q.name} (${q.symbol})`}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded font-mono-tech text-[10px] transition-colors shrink-0 border ${
                isSuiGroup
                  ? "bg-sky-950/65 border-sky-500/35 hover:border-sky-300/80"
                  : "bg-slate-950/70 border-slate-700/75 hover:border-sky-400/70"
              }`}
            >
              {!isSuiGroup && q.cmcRank > 0 && q.cmcRank <= 10 && (
                <span className="text-[9px] text-slate-400">#{q.cmcRank}</span>
              )}
              <span className="font-bold text-slate-100">{q.symbol}</span>
              <span className="text-sky-200">{priceLabel}</span>
              <span
                className={`flex items-center gap-0.5 ${
                  up ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {up ? (
                  <TrendingUp className="w-2.5 h-2.5" />
                ) : (
                  <TrendingDown className="w-2.5 h-2.5" />
                )}
                {up ? "+" : ""}
                {q.change24hPct.toFixed(1)}%
              </span>
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );

  return (
    <div
      className="fixed top-[60px] left-0 right-0 z-20 h-[34px] border-b border-sky-300/18 bg-[#0b1526]/82 backdrop-blur-md shadow-[0_6px_18px_rgba(2,8,20,0.32)]"
      aria-label="CoinMarketCap Live Market Ticker"
    >
      <div className="max-w-[1360px] h-full mx-auto px-4 flex items-center gap-2.5">
        {/* Pinned Left Status Badges */}
        <div className="flex items-center gap-1.5 shrink-0 pr-2 border-r border-slate-700/70">
          <span className="font-mono-tech text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/45 text-sky-200 tracking-wider">
            CMC LIVE
          </span>
          {market.global?.fearGreedValue !== undefined && (
            <span className="hidden sm:inline-block font-mono-tech text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200">
              F&amp;G: {market.global.fearGreedValue}{" "}
              {market.global.fearGreedLabel?.toUpperCase()}
            </span>
          )}
        </div>

        {/* Continuous Left-Scrolling Marquee (Pauses Immediately on Hover) */}
        <div className="cmc-marquee-viewport flex-1 min-w-0 overflow-hidden h-full flex items-center">
          <div className="cmc-marquee-track flex items-center w-max">
            {renderSequence("a")}
            {renderSequence("b")}
          </div>
        </div>
      </div>
    </div>
  );
}
