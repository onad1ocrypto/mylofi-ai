"use client";

import React, { useState } from "react";
import {
  Activity,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flame,
  Layers,
  Newspaper,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type {
  CmcCategoryItem,
  CryptoQuoteItem,
  MarketHubPayload,
} from "@/lib/coinmarketcap";
import type { CryptoNewsItem, CryptoNewsPayload } from "@/lib/crypto-news";
import { formatCryptoPrice } from "@/lib/format-price";
import type { AppLanguage } from "@/lib/i18n";

interface CmcMarketHubProps {
  hub: MarketHubPayload | null;
  news: CryptoNewsPayload | null;
  companionName: string;
  sending: boolean;
  language?: AppLanguage;
  onBackToChat?: () => void;
  onAskCoin: (prompt: string) => void;
}

type CoinListTab = "trending" | "gainers" | "losers" | "visited";
type BottomTab = "news" | "sui" | "sectors";
type NewsFilter = "all" | "btc_eth" | "sui";

interface HubCopy {
  marketStatus: string;
  backToChat: string;
  askPrefix: string;
  trending: string;
  gainers: string;
  losers: string;
  visited: string;
  latestNews: string;
  suiBoard: string;
  sectors: string;
  readSource: string;
  askStatus: (fg: string, mcap: string, btcDom: string) => string;
  askCoin: (sym: string, name: string, price: string, pct: string) => string;
  askNews: (source: string, title: string) => string;
  askSui: (sym: string, name: string, price: string, pct: string, mcap: string) => string;
  askSector: (name: string, pct: string, mcap: string) => string;
}

const HUB_COPY: Record<AppLanguage, HubCopy> = {
  en: {
    marketStatus: "Market Status",
    backToChat: "Chat",
    askPrefix: "Ask",
    trending: "Trending",
    gainers: "Gainers",
    losers: "Losers",
    visited: "Visited",
    latestNews: "Latest News",
    suiBoard: "Sui & Memecoins",
    sectors: "CMC Sectors",
    readSource: "READ SOURCE",
    askStatus: (fg, mcap, btcDom) =>
      `Analyze today's global crypto Market Status from CoinMarketCap (Fear & Greed ${fg}, Market Cap ${mcap}, BTC Dom ${btcDom}%) and give BTC/SUI outlook!`,
    askCoin: (sym, name, price, pct) =>
      `Analyze ${sym} (${name}, ${price}, ${pct} 24h) from CoinMarketCap—give key bullish & bearish outlook!`,
    askNews: (source, title) =>
      `Summarize and analyze the crypto market impact of this ${source} headline: "${title}"`,
    askSui: (sym, name, price, pct, mcap) =>
      `Analyze ${sym} (${name}) on Sui — live price ${price}, 24h ${pct}, MCap ${mcap}. What is the outlook?`,
    askSector: (name, pct, mcap) =>
      `Analyze the "${name}" crypto sector on CoinMarketCap (24h avg ${pct}, MCap ${mcap})!`,
  },
  id: {
    marketStatus: "Status Market",
    backToChat: "Chat",
    askPrefix: "Tanya",
    trending: "Trending",
    gainers: "Top Gainers",
    losers: "Top Losers",
    visited: "Paling Dicari",
    latestNews: "Berita Terbaru",
    suiBoard: "Sui & Memecoin",
    sectors: "Sektor Crypto",
    readSource: "BACA SUMBER",
    askStatus: (fg, mcap, btcDom) =>
      `Analisis Status Market crypto global CoinMarketCap hari ini (Fear & Greed ${fg}, Market Cap ${mcap}, Dominasi BTC ${btcDom}%) beserta prospek BTC & SUI!`,
    askCoin: (sym, name, price, pct) =>
      `Analisis ${sym} (${name}, ${price}, ${pct} 24j) dari CoinMarketCap—jelaskan skenario bullish & bearish-nya!`,
    askNews: (source, title) =>
      `Ringkas dan analisis dampak market dari berita ${source} ini: "${title}"`,
    askSui: (sym, name, price, pct, mcap) =>
      `Analisis ${sym} (${name}) di ekosistem Sui — harga live ${price}, 24j ${pct}, MCap ${mcap}. Bagaimana prospeknya?`,
    askSector: (name, pct, mcap) =>
      `Analisis sektor crypto "${name}" di CoinMarketCap (rata-rata 24j ${pct}, MCap ${mcap})!`,
  },
  zh: {
    marketStatus: "市场状态",
    backToChat: "对话",
    askPrefix: "问",
    trending: "热门",
    gainers: "涨幅榜",
    losers: "跌幅榜",
    visited: "最热访问",
    latestNews: "最新资讯",
    suiBoard: "Sui 生态与 Meme",
    sectors: "板块表现",
    readSource: "查看原文",
    askStatus: (fg, mcap, btcDom) =>
      `结合 CoinMarketCap 今日全球市场状态（恐慌贪婪 ${fg}，总市值 ${mcap}，BTC 市占率 ${btcDom}%）分析 BTC 与 SUI 走势！`,
    askCoin: (sym, name, price, pct) =>
      `基于 CoinMarketCap 数据分析 ${sym}（${name}，${price}，24h ${pct}）的看涨与看跌前景！`,
    askNews: (source, title) =>
      `总结并分析这条来自 ${source} 的新闻对加密市场的影响：“${title}”`,
    askSui: (sym, name, price, pct, mcap) =>
      `分析 Sui 生态的 ${sym}（${name}）— 实时价 ${price}，24h ${pct}，市值 ${mcap}，前景如何？`,
    askSector: (name, pct, mcap) =>
      `分析 CoinMarketCap 上「${name}」加密板块的表现（24h 均值 ${pct}，市值 ${mcap}）！`,
  },
  vi: {
    marketStatus: "Trạng Thái Thị Trường",
    backToChat: "Chat",
    askPrefix: "Hỏi",
    trending: "Xu Hướng",
    gainers: "Tăng Mạnh",
    losers: "Giảm Mạnh",
    visited: "Xem Nhiều",
    latestNews: "Tin Mới Nhất",
    suiBoard: "Sui & Memecoin",
    sectors: "Lĩnh Vực CMC",
    readSource: "ĐỌC NGUỒN",
    askStatus: (fg, mcap, btcDom) =>
      `Phân tích trạng thái thị trường crypto hôm nay từ CoinMarketCap (Fear & Greed ${fg}, Vốn hóa ${mcap}, BTC Dom ${btcDom}%) và triển vọng BTC/SUI!`,
    askCoin: (sym, name, price, pct) =>
      `Phân tích ${sym} (${name}, ${price}, ${pct} 24h) từ CoinMarketCap—nêu kịch bản tăng & giảm!`,
    askNews: (source, title) =>
      `Tóm tắt và phân tích tác động thị trường của tin từ ${source}: "${title}"`,
    askSui: (sym, name, price, pct, mcap) =>
      `Phân tích ${sym} (${name}) trên hệ Sui — giá ${price}, 24h ${pct}, vốn hóa ${mcap}!`,
    askSector: (name, pct, mcap) =>
      `Phân tích nhóm ngành crypto "${name}" trên CoinMarketCap (TB 24h ${pct}, vốn hóa ${mcap})!`,
  },
  th: {
    marketStatus: "สถานะตลาด",
    backToChat: "แชท",
    askPrefix: "ถาม",
    trending: "กำลังมาแรง",
    gainers: "พุ่งแรง",
    losers: "ร่วงแรง",
    visited: "ยอดนิยม",
    latestNews: "ข่าวล่าสุด",
    suiBoard: "Sui & มีมคอยน์",
    sectors: "กลุ่มเหรียญ CMC",
    readSource: "อ่านต้นฉบับ",
    askStatus: (fg, mcap, btcDom) =>
      `วิเคราะห์สถานะตลาดคริปโตวันนี้จาก CoinMarketCap (Fear & Greed ${fg}, มูลค่าตลาด ${mcap}, BTC Dom ${btcDom}%) พร้อมแนวโน้ม BTC/SUI!`,
    askCoin: (sym, name, price, pct) =>
      `วิเคราะห์ ${sym} (${name}, ${price}, ${pct} 24ชม.) จาก CoinMarketCap พร้อมมุมมองขาขึ้นและขาลง!`,
    askNews: (source, title) =>
      `สรุปและวิเคราะห์ผลกระทบต่อตลาดคริปโตจากข่าว ${source} นี้: "${title}"`,
    askSui: (sym, name, price, pct, mcap) =>
      `วิเคราะห์ ${sym} (${name}) บนเครือข่าย Sui — ราคา ${price}, 24ชม. ${pct}, มูลค่าตลาด ${mcap}!`,
    askSector: (name, pct, mcap) =>
      `วิเคราะห์กลุ่มคริปโต "${name}" บน CoinMarketCap (เฉลี่ย 24ชม. ${pct}, มูลค่าตลาด ${mcap})!`,
  },
  ru: {
    marketStatus: "Статус Рынка",
    backToChat: "Чат",
    askPrefix: "Спросить",
    trending: "Тренды",
    gainers: "Рост",
    losers: "Падение",
    visited: "Популярные",
    latestNews: "Новости",
    suiBoard: "Sui и Мемкоины",
    sectors: "Секторы CMC",
    readSource: "ИСТОЧНИК",
    askStatus: (fg, mcap, btcDom) =>
      `Проанализируй статус крипторынка сегодня по CoinMarketCap (Fear & Greed ${fg}, Капитализация ${mcap}, BTC Dom ${btcDom}%) и прогноз по BTC/SUI!`,
    askCoin: (sym, name, price, pct) =>
      `Проанализируй ${sym} (${name}, ${price}, ${pct} за 24ч) по данным CoinMarketCap — бычий и медвежий сценарии!`,
    askNews: (source, title) =>
      `Кратко резюмируй и оцени влияние этой новости от ${source} на рынок: "${title}"`,
    askSui: (sym, name, price, pct, mcap) =>
      `Проанализируй ${sym} (${name}) в экосистеме Sui — цена ${price}, 24ч ${pct}, MCap ${mcap}!`,
    askSector: (name, pct, mcap) =>
      `Проанализируй крипто-сектор "${name}" на CoinMarketCap (24ч ${pct}, MCap ${mcap})!`,
  },
  es: {
    marketStatus: "Estado del Mercado",
    backToChat: "Chat",
    askPrefix: "Preguntar",
    trending: "Tendencias",
    gainers: "Alzas",
    losers: "Bajas",
    visited: "Visitados",
    latestNews: "Últimas Noticias",
    suiBoard: "Sui y Memecoins",
    sectors: "Sectores CMC",
    readSource: "VER FUENTE",
    askStatus: (fg, mcap, btcDom) =>
      `Analiza el estado global del mercado cripto hoy en CoinMarketCap (Fear & Greed ${fg}, Cap ${mcap}, Dom BTC ${btcDom}%) y perspectiva de BTC/SUI!`,
    askCoin: (sym, name, price, pct) =>
      `Analiza ${sym} (${name}, ${price}, ${pct} 24h) en CoinMarketCap — escenario alcista y bajista!`,
    askNews: (source, title) =>
      `Resume y analiza el impacto en el mercado de esta noticia de ${source}: "${title}"`,
    askSui: (sym, name, price, pct, mcap) =>
      `Analiza ${sym} (${name}) en Sui — precio ${price}, 24h ${pct}, Cap ${mcap}. ¿Cuál es la perspectiva?`,
    askSector: (name, pct, mcap) =>
      `Analiza el sector cripto "${name}" en CoinMarketCap (prom 24h ${pct}, Cap ${mcap})!`,
  },
};

function getNewsSourceBadgeClass(source: string): string {
  switch (source) {
    case "CoinDesk":
      return "bg-amber-500/20 border border-amber-400/55 text-amber-200";
    case "Cointelegraph":
      return "bg-emerald-500/20 border border-emerald-400/55 text-emerald-200";
    case "Decrypt":
      return "bg-violet-500/20 border border-violet-400/55 text-violet-200";
    case "The Block":
      return "bg-blue-500/20 border border-blue-400/55 text-blue-200";
    case "Sui Blog":
      return "bg-sky-500/22 border border-sky-400/65 text-sky-200";
    default:
      return "bg-slate-800 border border-slate-700 text-slate-200";
  }
}

function fmtNewsAge(ms: number): string {
  const diffMin = Math.max(1, Math.round((Date.now() - ms) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

function fmtPrice(p: number): string {
  return formatCryptoPrice(p, false);
}

function fmtCompactUsd(v: number): string {
  if (v >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v > 0) return `$${Math.round(v).toLocaleString("en-US")}`;
  return "—";
}

function FearGreedGauge({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  // Semicircle from 180° (left) to 0° (right)
  const rad = ((180 - (clamped / 100) * 180) * Math.PI) / 180;
  const cx = 74;
  const cy = 68;
  const r = 52;
  const dotX = cx + r * Math.cos(rad);
  const dotY = cy - r * Math.sin(rad);

  const badgeTone =
    clamped <= 25
      ? "bg-rose-500/85 text-white"
      : clamped <= 45
        ? "bg-orange-500/85 text-slate-950"
        : clamped <= 55
          ? "bg-amber-400/90 text-slate-950"
          : "bg-emerald-500/85 text-slate-950";

  const arcPath = (startDeg: number, endDeg: number) => {
    const s = ((180 - startDeg) * Math.PI) / 180;
    const e = ((180 - endDeg) * Math.PI) / 180;
    const x1 = cx + r * Math.cos(s);
    const y1 = cy - r * Math.sin(s);
    const x2 = cx + r * Math.cos(e);
    const y2 = cy - r * Math.sin(e);
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  return (
    <div className="flex flex-col items-center justify-center pt-1">
      <div className="relative w-[148px] h-[84px]">
        <svg viewBox="0 0 148 84" className="w-full h-full overflow-visible">
          <path d={arcPath(0, 32)} fill="none" stroke="#ef4444" strokeWidth="7" strokeLinecap="round" />
          <path d={arcPath(38, 70)} fill="none" stroke="#f97316" strokeWidth="7" strokeLinecap="round" />
          <path d={arcPath(76, 104)} fill="none" stroke="#facc15" strokeWidth="7" strokeLinecap="round" />
          <path d={arcPath(110, 142)} fill="none" stroke="#84cc16" strokeWidth="7" strokeLinecap="round" />
          <path d={arcPath(148, 180)} fill="none" stroke="#10b981" strokeWidth="7" strokeLinecap="round" />
          <circle
            cx={dotX}
            cy={dotY}
            r="6.2"
            fill="#ffffff"
            stroke="#0b1526"
            strokeWidth="2.5"
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <span className="font-display text-2xl font-bold text-slate-50 leading-none">
            {Math.round(clamped)}
          </span>
          <span
            className={`mt-1.5 font-mono-tech text-[10px] font-bold px-2.5 py-0.5 rounded-full ${badgeTone}`}
          >
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}

function CoinLogo({ item }: { item: CryptoQuoteItem }) {
  const [imgErr, setImgErr] = useState(false);
  if (item.logoUrl && !imgErr) {
    return (
      <img
        src={item.logoUrl}
        alt={item.symbol}
        width={22}
        height={22}
        onError={() => setImgErr(true)}
        className="w-[22px] h-[22px] rounded-full shrink-0 bg-slate-900 border border-slate-700/70"
      />
    );
  }
  return (
    <span className="w-[22px] h-[22px] rounded-full shrink-0 bg-sky-500/20 border border-sky-400/40 flex items-center justify-center font-mono-tech text-[9px] font-bold text-sky-200">
      {item.symbol.slice(0, 2)}
    </span>
  );
}

export function CmcMarketHub({
  hub,
  news,
  companionName,
  sending,
  language = "en",
  onBackToChat,
  onAskCoin,
}: CmcMarketHubProps) {
  const copy = HUB_COPY[language] || HUB_COPY.en;
  const [coinTab, setCoinTab] = useState<CoinListTab>("trending");
  const [page, setPage] = useState<0 | 1>(0);
  const [bottomTab, setBottomTab] = useState<BottomTab>("news");
  const [newsFilter, setNewsFilter] = useState<NewsFilter>("all");

  if ((!hub || hub.source !== "coinmarketcap") && (!news || news.items.length === 0)) {
    return null;
  }

  const g = hub?.global;
  const activeList = !hub
    ? []
    : coinTab === "trending"
      ? hub.trending
      : coinTab === "gainers"
        ? hub.gainers
        : coinTab === "losers"
          ? hub.losers
          : hub.mostVisited;

  const filteredNews: CryptoNewsItem[] = (() => {
    if (!news) return [];
    if (newsFilter === "sui") return news.suiItems;
    if (newsFilter === "btc_eth") {
      return news.items.filter(
        (n) => n.tags.includes("BTC") || n.tags.includes("ETH") || n.tags.includes("MACRO")
      );
    }
    return news.items;
  })();

  const totalPages = activeList.length > 5 ? 2 : 1;
  const safePage = page >= totalPages ? 0 : page;
  const visibleCoins = activeList.slice(safePage * 5, safePage * 5 + 5);

  const mcapPct = g?.marketCapChange24hPct ?? 0;
  const volPct = g?.volumeChange24hPct ?? 0;
  const btcDom = g?.btcDominancePct ?? 55;
  // Altcoin Season proxy from BTC dominance (lower BTC dominance = stronger altcoin season)
  const altSeasonScore = Math.max(5, Math.min(95, Math.round((75 - btcDom) * 2.4)));

  // Opsi 1 — Arctic Accent Split dynamic surface for the Bottom Tab card
  const bottomCardSurface =
    bottomTab === "news"
      ? "bg-gradient-to-br from-[#261d28]/90 via-[#1b1824]/90 to-[#111524]/92 border-amber-400/38 shadow-[0_14px_36px_rgba(4,8,20,0.48),inset_0_1px_0_rgba(252,211,77,0.22)]"
      : bottomTab === "sui"
        ? "bg-gradient-to-br from-[#0c2444]/90 via-[#0b1c36]/90 to-[#091529]/92 border-sky-400/45 shadow-[0_14px_36px_rgba(4,8,20,0.48),inset_0_1px_0_rgba(56,189,248,0.24)]"
        : "bg-gradient-to-br from-[#0d262e]/90 via-[#0b1e28]/90 to-[#091523]/92 border-teal-400/40 shadow-[0_14px_36px_rgba(4,8,20,0.48),inset_0_1px_0_rgba(45,212,191,0.22)]";

  return (
    <section
      aria-label="CoinMarketCap Live Market Intelligence Hub"
      className="flex flex-col gap-3 pb-3"
    >
      {/* ROW 1: Market Status (Deep Indigo Ice) + Trending / Movers (Emerald Slate) */}
      {hub && hub.source === "coinmarketcap" && (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {/* LEFT CARD: Market Status — Deep Indigo / Violet Ice */}
        <div className="rounded-xl border backdrop-blur-md bg-gradient-to-br from-[#171b3e]/90 via-[#111834]/90 to-[#0b1327]/92 border-indigo-400/38 shadow-[0_14px_36px_rgba(4,8,20,0.48),inset_0_1px_0_rgba(165,180,252,0.24)] p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-300" />
              <h2 className="font-display text-sm font-bold tracking-wider text-indigo-50 uppercase">
                {copy.marketStatus}
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              {onBackToChat && (
                <button
                  type="button"
                  onClick={onBackToChat}
                  className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-indigo-950/75 border border-indigo-400/35 text-indigo-200 hover:border-indigo-300 hover:text-white transition-colors flex items-center gap-0.5"
                >
                  <ArrowUp className="w-3 h-3" />
                  {copy.backToChat}
                </button>
              )}
              <button
                type="button"
                disabled={sending}
                onClick={() =>
                  onAskCoin(
                    copy.askStatus(
                      String(g?.fearGreedValue ?? "?"),
                      fmtCompactUsd(g?.totalMarketCapUsd || 0),
                      btcDom.toFixed(1)
                    )
                  )
                }
                className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-300/50 text-indigo-100 hover:bg-indigo-500/30 transition-colors flex items-center gap-1 disabled:opacity-50"
              >
                <Sparkles className="w-3 h-3 text-amber-300" />
                {copy.askPrefix} {companionName}
              </button>
            </div>
          </div>

          {/* Top Grid: Fear & Greed Gauge (Left) + Market Cap & Volume/CMC100 (Right) */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-[#0d122b]/78 border border-indigo-400/22 p-2.5 flex flex-col justify-between">
              <div className="font-mono-tech text-[10px] text-indigo-200/75">
                Fear &amp; Greed
              </div>
              <FearGreedGauge
                value={g?.fearGreedValue ?? 50}
                label={g?.fearGreedLabel || "Neutral"}
              />
              {g?.fearGreedHistory && g.fearGreedHistory.length > 1 && (
                <div className="font-mono-tech text-[9px] text-indigo-200/65 text-center mt-1.5">
                  7d: {g.fearGreedHistory.slice(0, 5).map((h) => h.value).join(" · ")}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <div className="rounded-lg bg-[#0d122b]/78 border border-indigo-400/22 p-2.5 flex-1 flex flex-col justify-center">
                <div className="font-mono-tech text-[10px] text-indigo-200/75">
                  Market Cap
                </div>
                <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                  <span className="font-display text-base font-bold text-slate-50">
                    {fmtCompactUsd(g?.totalMarketCapUsd || 0)}
                  </span>
                  <span
                    className={`font-mono-tech text-[10px] font-bold flex items-center gap-0.5 ${
                      mcapPct >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {mcapPct >= 0 ? "▲" : "▼"} {Math.abs(mcapPct).toFixed(2)}%
                  </span>
                </div>
              </div>

              <div className="rounded-lg bg-[#0d122b]/78 border border-indigo-400/22 p-2.5 flex-1 flex flex-col justify-center">
                <div className="font-mono-tech text-[10px] text-indigo-200/75">
                  {g?.cmcIndexName ? g.cmcIndexName : "24h Volume"}
                </div>
                <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                  <span className="font-display text-base font-bold text-slate-50">
                    {g?.cmcIndexValue
                      ? `$${g.cmcIndexValue.toFixed(2)}`
                      : fmtCompactUsd(g?.totalVolume24hUsd || 0)}
                  </span>
                  <span
                    className={`font-mono-tech text-[10px] font-bold flex items-center gap-0.5 ${
                      (g?.cmcIndexChange24hPct ?? volPct) >= 0
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {(g?.cmcIndexChange24hPct ?? volPct) >= 0 ? "▲" : "▼"}{" "}
                    {Math.abs(g?.cmcIndexChange24hPct ?? volPct).toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Grid: BTC Dominance / Altcoin Bar + ETH Dom & Active Markets */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-[#0d122b]/78 border border-indigo-400/22 p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between font-mono-tech text-[10px] text-indigo-200/75">
                <span>Altcoin Pulse</span>
                <span className="text-indigo-200 font-bold">BTC {btcDom.toFixed(1)}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-bold text-slate-100">
                  {altSeasonScore}
                </span>
                <div className="relative flex-1 h-2 rounded-full bg-gradient-to-r from-orange-500 via-slate-300 to-indigo-400">
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-950 shadow"
                    style={{ left: `${altSeasonScore}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-[#0d122b]/78 border border-indigo-400/22 p-2.5 flex flex-col justify-between">
              <div className="font-mono-tech text-[10px] text-indigo-200/75">
                ETH Dom · Volume
              </div>
              <div className="flex items-baseline justify-between gap-1 mt-1">
                <span className="font-display text-sm font-bold text-indigo-200">
                  {(g?.ethDominancePct ?? 0).toFixed(1)}%
                </span>
                <span className="font-mono-tech text-[10px] text-emerald-300">
                  {fmtCompactUsd(g?.totalVolume24hUsd || 0)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT CARD: Trending Coins / Gainers / Losers / Most Visited — Emerald Slate */}
        <div className="rounded-xl border backdrop-blur-md bg-gradient-to-br from-[#0c262c]/90 via-[#0c1d27]/90 to-[#0a1522]/92 border-emerald-400/38 shadow-[0_14px_36px_rgba(4,8,20,0.48),inset_0_1px_0_rgba(110,231,183,0.22)] p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  ["trending", copy.trending],
                  ["gainers", copy.gainers],
                  ["losers", copy.losers],
                  ["visited", copy.visited],
                ] as Array<[CoinListTab, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setCoinTab(id);
                    setPage(0);
                  }}
                  className={`font-display text-[11px] font-bold tracking-wider uppercase px-2 py-0.5 rounded border transition-colors ${
                    coinTab === id
                      ? "bg-emerald-500/22 border-emerald-400/80 text-emerald-100"
                      : "bg-[#091a22]/75 border-emerald-400/20 text-slate-300/80 hover:text-emerald-100 hover:border-emerald-400/45"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1 font-mono-tech text-[10px] text-emerald-200/85 shrink-0">
                <button
                  type="button"
                  onClick={() => setPage((p) => (p === 0 ? 1 : 0))}
                  aria-label="Previous coins page"
                  className="p-0.5 rounded bg-[#091a22]/85 border border-emerald-400/25 hover:border-emerald-300"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span>
                  {safePage + 1}/{totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => (p === 0 ? 1 : 0))}
                  aria-label="Next coins page"
                  className="p-0.5 rounded bg-[#091a22]/85 border border-emerald-400/25 hover:border-emerald-300"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5 flex-1 justify-between">
            {visibleCoins.map((c, idx) => {
              const rank = safePage * 5 + idx + 1;
              const up = c.change24hPct >= 0;
              return (
                <button
                  key={`${coinTab}-${c.symbol}-${rank}`}
                  type="button"
                  disabled={sending}
                  onClick={() =>
                    onAskCoin(
                      copy.askCoin(
                        c.symbol,
                        c.name,
                        fmtPrice(c.priceUsd),
                        `${up ? "+" : ""}${c.change24hPct.toFixed(2)}%`
                      )
                    )
                  }
                  className="w-full rounded-lg bg-[#081a21]/80 border border-emerald-400/18 px-2.5 py-1.5 flex items-center justify-between gap-2 hover:border-emerald-300/65 hover:bg-emerald-950/35 transition-colors text-left disabled:opacity-50"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-tech text-[11px] text-emerald-300/75 w-4 text-right shrink-0">
                      {rank}
                    </span>
                    <CoinLogo item={c} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-xs font-bold text-slate-50 truncate">
                          {c.symbol}
                        </span>
                        <span className="font-mono-tech text-[9px] text-slate-400 truncate hidden sm:inline">
                          {c.name}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono-tech text-[11px]">
                    <span className="text-slate-100 font-semibold">
                      {fmtPrice(c.priceUsd)}
                    </span>
                    <span
                      className={`w-[62px] text-right font-bold flex items-center justify-end gap-0.5 ${
                        up ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {up ? (
                        <TrendingUp className="w-3 h-3 shrink-0" />
                      ) : (
                        <TrendingDown className="w-3 h-3 shrink-0" />
                      )}
                      {Math.abs(c.change24hPct).toFixed(1)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      )}

      {/* ROW 2: Warm Charcoal Amber (News) / Electric Sui Blue (Sui) / Frost Teal (Sectors) */}
      <div
        className={`rounded-xl border backdrop-blur-md p-3.5 flex flex-col gap-2.5 transition-colors duration-300 ${bottomCardSurface}`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setBottomTab("news")}
              className={`font-display text-xs font-bold tracking-wider uppercase px-2.5 py-1 rounded border flex items-center gap-1.5 transition-colors ${
                bottomTab === "news"
                  ? "bg-amber-500/22 border-amber-400/85 text-amber-100"
                  : "bg-slate-900/65 border-slate-700/80 text-slate-300/85 hover:text-amber-100 hover:border-amber-400/50"
              }`}
            >
              <Newspaper className="w-3.5 h-3.5 text-amber-300" />
              {copy.latestNews} ({news?.items.length ?? 0})
            </button>
            {hub && hub.suiEcosystem.length > 0 && (
              <button
                type="button"
                onClick={() => setBottomTab("sui")}
                className={`font-display text-xs font-bold tracking-wider uppercase px-2.5 py-1 rounded border flex items-center gap-1.5 transition-colors ${
                  bottomTab === "sui"
                    ? "bg-sky-500/25 border-sky-300/90 text-sky-50"
                    : "bg-slate-900/65 border-slate-700/80 text-slate-300/85 hover:text-sky-100 hover:border-sky-400/50"
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-sky-300" />
                {copy.suiBoard} ({hub.suiEcosystem.length})
              </button>
            )}
            {hub && hub.categories.length > 0 && (
              <button
                type="button"
                onClick={() => setBottomTab("sectors")}
                className={`font-display text-xs font-bold tracking-wider uppercase px-2.5 py-1 rounded border flex items-center gap-1.5 transition-colors ${
                  bottomTab === "sectors"
                    ? "bg-teal-500/25 border-teal-300/85 text-teal-50"
                    : "bg-slate-900/65 border-slate-700/80 text-slate-300/85 hover:text-teal-100 hover:border-teal-400/50"
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-teal-300" />
                {copy.sectors} ({hub.categories.length})
              </button>
            )}
          </div>

          {bottomTab === "news" ? (
            <div className="flex items-center gap-1">
              {(
                [
                  ["all", "ALL"],
                  ["btc_eth", "BTC / ETH"],
                  ["sui", "SUI"],
                ] as Array<[NewsFilter, string]>
              ).map(([fid, label]) => (
                <button
                  key={fid}
                  type="button"
                  onClick={() => setNewsFilter(fid)}
                  className={`font-mono-tech text-[9px] font-bold px-2 py-0.5 rounded border transition-colors ${
                    newsFilter === fid
                      ? "bg-amber-500/25 border-amber-400/80 text-amber-100"
                      : "bg-[#171420]/80 border-amber-400/22 text-slate-300/80 hover:text-amber-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <span className="font-mono-tech text-[9px] text-slate-300/75">
              {language === "id"
                ? `KLIK ITEM UNTUK ANALISIS BERSAMA ${companionName.toUpperCase()} · DATA COINMARKETCAP`
                : `CLICK ANY ITEM TO ANALYZE WITH ${companionName.toUpperCase()} · POWERED BY COINMARKETCAP`}
            </span>
          )}
        </div>

        {bottomTab === "news" ? (
          <div key="hub-tab-news" className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {filteredNews.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-[#181522]/84 border border-amber-400/20 p-2.5 flex flex-col justify-between gap-2 hover:border-amber-300/60 hover:bg-[#1f1a29]/90 transition-colors"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 font-mono-tech text-[9px]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold ${getNewsSourceBadgeClass(
                          item.source
                        )}`}
                      >
                        {item.source}
                      </span>
                      {item.tags.map((tg) => (
                        <span
                          key={tg}
                          className="px-1 py-0.5 rounded bg-slate-900/90 border border-slate-700/60 text-amber-200/90"
                        >
                          {tg}
                        </span>
                      ))}
                    </div>
                    <span className="text-slate-400 shrink-0">
                      {fmtNewsAge(item.publishedMs)}
                    </span>
                  </div>

                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-amber-50/95 hover:text-amber-300 leading-snug line-clamp-2 transition-colors"
                  >
                    {item.title}
                  </a>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-amber-400/15">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-tech text-[9px] text-amber-200/70 hover:text-amber-200 flex items-center gap-1"
                  >
                    {copy.readSource} <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => onAskCoin(copy.askNews(item.source, item.title))}
                    className="font-mono-tech text-[9px] font-bold px-2 py-0.5 rounded bg-amber-500/18 border border-amber-400/50 text-amber-100 hover:bg-amber-500/28 flex items-center gap-1 disabled:opacity-50"
                  >
                    <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                    {copy.askPrefix} {companionName}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : bottomTab === "sui" && hub ? (
          <div
            key="hub-tab-sui"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
          >
            {hub.suiEcosystem.map((q) => {
              const up = q.change24hPct >= 0;
              return (
                <button
                  key={q.symbol}
                  type="button"
                  disabled={sending}
                  onClick={() =>
                    onAskCoin(
                      copy.askSui(
                        q.symbol,
                        q.name,
                        fmtPrice(q.priceUsd),
                        `${up ? "+" : ""}${q.change24hPct.toFixed(2)}%`,
                        fmtCompactUsd(q.marketCapUsd)
                      )
                    )
                  }
                  className="rounded-lg bg-[#091b35]/82 border border-sky-400/24 px-2.5 py-2 flex items-center justify-between gap-2 hover:border-sky-300/75 hover:bg-sky-950/55 transition-colors text-left disabled:opacity-50"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CoinLogo item={q} />
                    <div className="min-w-0">
                      <div className="font-display text-xs font-bold text-sky-50 truncate">
                        {q.symbol}
                      </div>
                      <div className="font-mono-tech text-[9px] text-sky-200/65 truncate">
                        MCap {fmtCompactUsd(q.marketCapUsd)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono-tech shrink-0">
                    <div className="text-[11px] font-semibold text-slate-100">
                      {fmtPrice(q.priceUsd)}
                    </div>
                    <div
                      className={`text-[10px] font-bold ${
                        up ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {up ? "+" : ""}
                      {q.change24hPct.toFixed(2)}%
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : hub ? (
          <div
            key="hub-tab-sectors"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
          >
            {hub.categories.slice(0, 9).map((cat: CmcCategoryItem) => {
              const up = cat.avgPriceChange24h >= 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={sending}
                  onClick={() =>
                    onAskCoin(
                      copy.askSector(
                        cat.name,
                        `${up ? "+" : ""}${cat.avgPriceChange24h.toFixed(2)}%`,
                        fmtCompactUsd(cat.marketCapUsd)
                      )
                    )
                  }
                  className="rounded-lg bg-[#091c25]/82 border border-teal-400/24 px-2.5 py-2 flex items-center justify-between gap-2 hover:border-teal-300/70 hover:bg-teal-950/45 transition-colors text-left disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <div className="font-display text-xs font-bold text-teal-50 truncate">
                      {cat.name}
                    </div>
                    <div className="font-mono-tech text-[9px] text-teal-200/65">
                      {cat.numTokens} coins · {fmtCompactUsd(cat.marketCapUsd)}
                    </div>
                  </div>
                  <span
                    className={`font-mono-tech text-[11px] font-bold shrink-0 ${
                      up ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {up ? "+" : ""}
                    {cat.avgPriceChange24h.toFixed(1)}%
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}
