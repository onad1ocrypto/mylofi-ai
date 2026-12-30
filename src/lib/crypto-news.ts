// Official Crypto & Sui Media RSS Aggregator (Server-Only, 5-Min Fast Cache)
// Sources verified HTTP 200: CoinDesk, Cointelegraph, Decrypt, The Block, Official Sui Blog.

export interface CryptoNewsItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: "CoinDesk" | "Cointelegraph" | "Decrypt" | "The Block" | "Sui Blog";
  publishedAt: string;
  publishedMs: number;
  tags: string[];
}

export interface CryptoNewsPayload {
  fetchedAt: string;
  items: CryptoNewsItem[];
  suiItems: CryptoNewsItem[];
  sourcesActive: string[];
}

interface FeedDef {
  source: CryptoNewsItem["source"];
  url: string;
}

const VERIFIED_FEEDS: FeedDef[] = [
  { source: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/" },
  { source: "Cointelegraph", url: "https://cointelegraph.com/rss" },
  { source: "Decrypt", url: "https://decrypt.co/feed" },
  { source: "The Block", url: "https://www.theblock.co/rss.xml" },
  { source: "Sui Blog", url: "https://blog.sui.io/rss/" },
];

const NEWS_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let newsCache: { expiresAt: number; data: CryptoNewsPayload } | null = null;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#8217;|&#x2019;/g, "'")
    .replace(/&#8220;|&#8221;|&#x201C;|&#x201D;/g, '"')
    .replace(/&#8211;|&#8212;|&mdash;|&ndash;/g, "—")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCharCode(n) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const m = block.match(re);
  return m?.[1] ? decodeHtmlEntities(m[1]) : "";
}

function inferTags(title: string, summary: string, source: CryptoNewsItem["source"]): string[] {
  const hay = `${title} ${summary}`.toLowerCase();
  const tags: string[] = [];
  if (source === "Sui Blog" || /\b(sui|walrus|mysten|deepbook|cetus|lofi|move language)\b/i.test(hay)) {
    tags.push("SUI");
  }
  if (/\b(bitcoin|btc|satoshi|spot btc|etf)\b/i.test(hay)) tags.push("BTC");
  if (/\b(ethereum|eth|vitalik|layer 2|l2|rollup)\b/i.test(hay)) tags.push("ETH");
  if (/\b(solana|sol)\b/i.test(hay)) tags.push("SOL");
  if (/\b(meme|memecoin|doge|pepe|shib|lofi|blub|bonk|wif)\b/i.test(hay)) tags.push("MEME");
  if (/\b(defi|dex|lending|yield|stablecoin|usdt|usdc|tvl)\b/i.test(hay)) tags.push("DEFI");
  if (/\b(sec|fed|fomc|inflation|macro|regulation|trump|etf|treasury)\b/i.test(hay)) {
    tags.push("MACRO");
  }
  return tags.slice(0, 3);
}

async function fetchSingleFeed(feed: FeedDef): Promise<CryptoNewsItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(feed.url, {
      headers: {
        "User-Agent": "MyLofiAI/1.0 (+https://mylofi-ai.vercel.app)",
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
    const out: CryptoNewsItem[] = [];

    for (const raw of itemMatches.slice(0, 12)) {
      const title = extractTag(raw, "title");
      const link = extractTag(raw, "link");
      const desc = extractTag(raw, "description");
      const pubRaw =
        extractTag(raw, "pubDate") ||
        extractTag(raw, "dc:date") ||
        extractTag(raw, "published");

      if (!title || !link || !/^https?:\/\//i.test(link)) continue;
      const parsedMs = pubRaw ? Date.parse(pubRaw) : Date.now();
      const publishedMs = Number.isFinite(parsedMs) ? parsedMs : Date.now();
      const summary = desc.slice(0, 180);

      out.push({
        id: `${feed.source}-${Buffer.from(link).toString("base64").slice(0, 18)}`,
        title: title.slice(0, 140),
        summary,
        url: link,
        source: feed.source,
        publishedAt: new Date(publishedMs).toISOString(),
        publishedMs,
        tags: inferTags(title, summary, feed.source),
      });
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function getCryptoNewsPayload(): Promise<CryptoNewsPayload> {
  const now = Date.now();
  if (newsCache && newsCache.expiresAt > now) {
    return newsCache.data;
  }

  const settled = await Promise.allSettled(VERIFIED_FEEDS.map(fetchSingleFeed));
  const allItems: CryptoNewsItem[] = [];
  const activeSet = new Set<string>();

  settled.forEach((res, idx) => {
    if (res.status === "fulfilled" && res.value.length > 0) {
      activeSet.add(VERIFIED_FEEDS[idx].source);
      allItems.push(...res.value);
    }
  });

  // Sort newest first & deduplicate near-identical headlines
  allItems.sort((a, b) => b.publishedMs - a.publishedMs);
  const seenTitles = new Set<string>();
  const deduped: CryptoNewsItem[] = [];
  for (const item of allItems) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 48);
    if (!key || seenTitles.has(key)) continue;
    seenTitles.add(key);
    deduped.push(item);
  }

  const suiItems = deduped
    .filter((i) => i.tags.includes("SUI") || i.source === "Sui Blog")
    .slice(0, 8);

  // Balance general crypto headlines (mix media sources cleanly so 1 feed doesn't dominate)
  const generalItems = deduped
    .filter((i) => i.source !== "Sui Blog")
    .slice(0, 16);

  // Ensure at least 2 freshest Sui Blog highlights appear inside main feed too
  const merged = [...generalItems.slice(0, 14), ...suiItems.slice(0, 4)]
    .sort((a, b) => b.publishedMs - a.publishedMs)
    .slice(0, 18);

  const payload: CryptoNewsPayload = {
    fetchedAt: new Date().toISOString(),
    items: merged,
    suiItems,
    sourcesActive: Array.from(activeSet),
  };

  newsCache = { expiresAt: now + NEWS_CACHE_TTL_MS, data: payload };
  return payload;
}

function formatAgeShort(publishedMs: number): string {
  const diffMin = Math.max(1, Math.round((Date.now() - publishedMs) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

/**
 * Selects the 3-4 freshest relevant news headlines for Frosty's AI prompt context
 * whenever the user asks about crypto predictions, market news, BTC, ETH, SOL, SUI, etc.
 */
export async function buildCryptoNewsPromptContext(message: string): Promise<string> {
  const wantsNewsOrMarket =
    /\b(berita|news|headline|update|kabari|kabar|prediksi|predict|forecast|prospek|outlook|analisa|analisis|analyze|kenapa|why|turun|naik|pump|dump|market|pasar|btc|bitcoin|eth|ethereum|sol|solana|sui|lofi|crypto|kripto|etf|fed|sec|trend|trending)\b/i.test(
      message
    );
  if (!wantsNewsOrMarket) return "";

  const news = await getCryptoNewsPayload();
  const pool = [...news.items, ...news.suiItems];
  if (pool.length === 0) return "";

  const lower = message.toLowerCase();
  const keywords: string[] = [];
  if (/\b(btc|bitcoin)\b/.test(lower)) keywords.push("bitcoin", "btc");
  if (/\b(eth|ethereum)\b/.test(lower)) keywords.push("ethereum", "eth");
  if (/\b(sol|solana)\b/.test(lower)) keywords.push("solana", "sol");
  if (/\b(sui|lofi|walrus|move|deepbook|cetus)\b/.test(lower)) {
    keywords.push("sui", "walrus", "mysten", "lofi");
  }
  if (/\b(xrp|ripple)\b/.test(lower)) keywords.push("xrp", "ripple");
  if (/\b(doge|meme|memecoin|pepe)\b/.test(lower)) keywords.push("meme", "doge", "pepe");

  const matched: CryptoNewsItem[] = [];
  const seen = new Set<string>();

  if (keywords.length > 0) {
    for (const item of pool) {
      if (seen.has(item.id)) continue;
      const hay = `${item.title} ${item.summary}`.toLowerCase();
      if (keywords.some((kw) => hay.includes(kw))) {
        matched.push(item);
        seen.add(item.id);
        if (matched.length >= 4) break;
      }
    }
  }

  // Top up with freshest global crypto headlines so Frosty always has current market context
  for (const item of news.items) {
    if (seen.has(item.id)) continue;
    matched.push(item);
    seen.add(item.id);
    if (matched.length >= 4) break;
  }

  if (matched.length === 0) return "";

  const lines = matched.map(
    (n) => `- [${n.source}, ${formatAgeShort(n.publishedMs)}] "${n.title}"`
  );
  return `LATEST CRYPTO & SUI NEWS HEADLINES (cite source name naturally if relevant):\n${lines.join("\n")}`;
}
