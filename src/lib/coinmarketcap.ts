// CoinMarketCap Live Market Data Client (Server-Only, 60s Fast Cache)
// Supports ALL cryptocurrencies listed on CoinMarketCap (by ticker symbol OR slug),
// plus Global Crypto Market Metrics & CMC Fear and Greed Index.

export interface CryptoQuoteItem {
  id?: number;
  logoUrl?: string;
  symbol: string;
  name: string;
  priceUsd: number;
  change1hPct?: number;
  change24hPct: number;
  change7dPct?: number;
  change30dPct?: number;
  marketCapUsd: number;
  volume24hUsd: number;
  cmcRank: number;
  lastUpdated: string;
  group?: "top10" | "sui";
}

export interface FearGreedPoint {
  value: number;
  label: string;
  timestamp: string;
}

export interface GlobalMarketPulse {
  totalMarketCapUsd: number;
  marketCapChange24hPct?: number;
  totalVolume24hUsd: number;
  volumeChange24hPct?: number;
  btcDominancePct: number;
  ethDominancePct: number;
  activeCryptocurrencies?: number;
  activeMarketPairs?: number;
  fearGreedValue?: number;
  fearGreedLabel?: string;
  fearGreedHistory?: FearGreedPoint[];
  cmcIndexName?: string;
  cmcIndexValue?: number;
  cmcIndexChange24hPct?: number;
}

export interface CmcCategoryItem {
  id: string;
  name: string;
  title: string;
  numTokens: number;
  avgPriceChange24h: number;
  marketCapUsd: number;
  marketCapChange24h: number;
  volumeUsd: number;
}

export interface CmcCommunityPost {
  title: string;
  text: string;
  author: string;
  postedAt: string;
  url?: string;
}

export interface MarketHubPayload {
  source: "coinmarketcap" | "unconfigured" | "unavailable";
  fetchedAt: string;
  global?: GlobalMarketPulse;
  trending: CryptoQuoteItem[];
  gainers: CryptoQuoteItem[];
  losers: CryptoQuoteItem[];
  mostVisited: CryptoQuoteItem[];
  suiEcosystem: CryptoQuoteItem[];
  categories: CmcCategoryItem[];
  error?: string;
}

export interface MarketSnapshot {
  source: "coinmarketcap" | "unconfigured" | "unavailable";
  fetchedAt: string;
  quotes: CryptoQuoteItem[];
  global?: GlobalMarketPulse;
  error?: string;
}

const FALLBACK_TOP10_SYMBOLS = [
  "BTC",
  "ETH",
  "USDT",
  "XRP",
  "BNB",
  "SOL",
  "USDC",
  "DOGE",
  "TRX",
  "ADA",
] as const;

const SUI_ECOSYSTEM_SYMBOLS = [
  "SUI",
  "LOFI",
  "BLUB",
  "FUD",
  "HIPPO",
  "CETUS",
  "DEEP",
  "WAL",
] as const;

const SUI_BOARD_SYMBOLS = [
  "SUI",
  "LOFI",
  "BLUB",
  "FUD",
  "HIPPO",
  "CETUS",
  "DEEP",
  "WAL",
  "NAVX",
  "SCA",
  "BLUE",
] as const;

const CACHE_TTL_MS = 60 * 1000; // 60s fast cache (optimal for 450K CMC credit tier)
const GLOBAL_CACHE_TTL_MS = 3 * 60 * 1000; // 3 min for global market & Fear/Greed
const HUB_CACHE_TTL_MS = 3 * 60 * 1000; // 3 min for Market Hub lists

let coreSnapshotCache: { expiresAt: number; data: MarketSnapshot } | null = null;
let globalPulseCache: { expiresAt: number; data: GlobalMarketPulse | undefined } | null = null;
let marketHubCache: { expiresAt: number; data: MarketHubPayload } | null = null;
const postsCache = new Map<string, { expiresAt: number; posts: CmcCommunityPost[] }>();
const quoteBySymbolCache = new Map<
  string,
  { expiresAt: number; item: CryptoQuoteItem | null }
>();
const quoteBySlugCache = new Map<
  string,
  { expiresAt: number; item: CryptoQuoteItem | null }
>();

const NAME_TO_SYMBOL: Array<[RegExp, string]> = [
  [/\b(bitcoin|btc)\b/i, "BTC"],
  [/\b(ethereum|ether|eth)\b/i, "ETH"],
  [/\b(solana|sol)\b/i, "SOL"],
  [/\b(sui)\b/i, "SUI"],
  [/\b(lofi)\b/i, "LOFI"],
  [/\b(blub)\b/i, "BLUB"],
  [/\b(fud)\b/i, "FUD"],
  [/\b(hippo|sudeng)\b/i, "HIPPO"],
  [/\b(cetus)\b/i, "CETUS"],
  [/\b(deepbook|deep)\b/i, "DEEP"],
  [/\b(walrus|wal)\b/i, "WAL"],
  [/\b(navi|navx)\b/i, "NAVX"],
  [/\b(scallop|sca)\b/i, "SCA"],
  [/\b(bluefin|blue)\b/i, "BLUE"],
  [/\b(turbos)\b/i, "TURBOS"],
  [/\b(bnb|binance)\b/i, "BNB"],
  [/\b(xrp|ripple)\b/i, "XRP"],
  [/\b(doge|dogecoin)\b/i, "DOGE"],
  [/\b(shiba|shib)\b/i, "SHIB"],
  [/\b(pepe)\b/i, "PEPE"],
  [/\b(bonk)\b/i, "BONK"],
  [/\b(wif|dogwifhat)\b/i, "WIF"],
  [/\b(ton|toncoin)\b/i, "TON"],
  [/\b(cardano|ada)\b/i, "ADA"],
  [/\b(avalanche|avax)\b/i, "AVAX"],
  [/\b(chainlink|link)\b/i, "LINK"],
  [/\b(hyperliquid|hype)\b/i, "HYPE"],
  [/\b(bittensor|tao)\b/i, "TAO"],
  [/\b(kaspa|kas)\b/i, "KAS"],
  [/\b(ondo)\b/i, "ONDO"],
  [/\b(aave)\b/i, "AAVE"],
  [/\b(uniswap|uni)\b/i, "UNI"],
  [/\b(aptos|apt)\b/i, "APT"],
  [/\b(arbitrum|arb)\b/i, "ARB"],
  [/\b(optimism)\b/i, "OP"],
  [/\b(polygon|matic|pol)\b/i, "POL"],
  [/\b(litecoin|ltc)\b/i, "LTC"],
  [/\b(tron|trx)\b/i, "TRX"],
  [/\b(near)\b/i, "NEAR"],
  [/\b(render|rndr)\b/i, "RENDER"],
  [/\b(injective|inj)\b/i, "INJ"],
  [/\b(jupiter|jup)\b/i, "JUP"],
  [/\b(pyth)\b/i, "PYTH"],
  [/\b(worldcoin|wld)\b/i, "WLD"],
  [/\b(usdc)\b/i, "USDC"],
  [/\b(usdt|tether)\b/i, "USDT"],
];

const IGNORE_UPPER_WORDS = new Set([
  "AI",
  "API",
  "CMC",
  "USD",
  "IDR",
  "EUR",
  "NFT",
  "DEFI",
  "DYOR",
  "NFA",
  "ATH",
  "ATL",
  "ROI",
  "APY",
  "APR",
  "TVL",
  "DEX",
  "CEX",
  "DAO",
  "WEB",
  "THE",
  "AND",
  "FOR",
  "YOU",
  "ARE",
  "HOW",
  "WHY",
  "WHO",
  "ALL",
  "NOW",
  "LIVE",
  "COIN",
  "YETI",
  "CLAY",
  "MOVE",
  "WHAT",
  "BEST",
  "TOP",
  "NEW",
  "BUY",
  "SELL",
  "PUMP",
  "DUMP",
  "BULL",
  "BEAR",
  "CHECK",
  "PRICE",
  "HARGA",
  "CEK",
  "KOIN",
  "DARI",
  "YANG",
  "APA",
]);

function getCmcApiKey(): string {
  return (
    process.env.COINMARKETCAP_API_KEY ||
    process.env.CMC_API_KEY ||
    ""
  ).trim();
}

function getCmcBaseUrl(): string {
  return (
    process.env.COINMARKETCAP_BASE_URL ||
    "https://pro-api.coinmarketcap.com"
  ).replace(/\/+$/, "");
}

interface CmcRawToken {
  id?: number;
  name?: string;
  symbol?: string;
  slug?: string;
  cmc_rank?: number;
  last_updated?: string;
  quote?: {
    USD?: {
      price?: number;
      percent_change_1h?: number;
      percent_change_24h?: number;
      percent_change_7d?: number;
      percent_change_30d?: number;
      market_cap?: number;
      volume_24h?: number;
      last_updated?: string;
    };
  };
}

function cmcLogoUrl(id?: number): string | undefined {
  return id && id > 0
    ? `https://s2.coinmarketcap.com/static/img/coins/64x64/${id}.png`
    : undefined;
}

function pickBestCmcEntry(
  fallbackSymbol: string,
  raw: CmcRawToken | CmcRawToken[]
): CryptoQuoteItem | null {
  const list = Array.isArray(raw) ? raw : [raw];
  const valid = list.filter((x) => typeof x?.quote?.USD?.price === "number");
  if (valid.length === 0) return null;

  // Prefer active higher-volume / ranked tokens when multiple projects share a ticker (e.g. LOFI)
  valid.sort((a, b) => {
    const volA = a.quote?.USD?.volume_24h || 0;
    const volB = b.quote?.USD?.volume_24h || 0;
    const capA = a.quote?.USD?.market_cap || 0;
    const capB = b.quote?.USD?.market_cap || 0;
    return volB + capB * 0.01 - (volA + capA * 0.01);
  });

  const best = valid[0];
  const usd = best.quote?.USD;
  if (!usd || typeof usd.price !== "number") return null;

  return {
    id: best.id,
    logoUrl: cmcLogoUrl(best.id),
    symbol: (best.symbol || fallbackSymbol).toUpperCase(),
    name: best.name || fallbackSymbol.toUpperCase(),
    priceUsd: usd.price,
    change1hPct:
      typeof usd.percent_change_1h === "number" ? usd.percent_change_1h : undefined,
    change24hPct: Number(usd.percent_change_24h || 0),
    change7dPct:
      typeof usd.percent_change_7d === "number" ? usd.percent_change_7d : undefined,
    change30dPct:
      typeof usd.percent_change_30d === "number" ? usd.percent_change_30d : undefined,
    marketCapUsd: Number(usd.market_cap || 0),
    volume24hUsd: Number(usd.volume_24h || 0),
    cmcRank: Number(best.cmc_rank || 0),
    lastUpdated: usd.last_updated || best.last_updated || new Date().toISOString(),
  };
}

async function fetchCmcQuotesBySymbol(symbols: string[]): Promise<CryptoQuoteItem[]> {
  const apiKey = getCmcApiKey();
  if (!apiKey || symbols.length === 0) return [];

  const unique = Array.from(
    new Set(symbols.map((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, "")))
  )
    .filter((s) => s.length >= 2 && s.length <= 10)
    .slice(0, 14);

  if (unique.length === 0) return [];

  const url = `${getCmcBaseUrl()}/v2/cryptocurrency/quotes/latest?symbol=${encodeURIComponent(
    unique.join(",")
  )}&convert=USD`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const res = await fetch(url, {
      headers: {
        "X-CMC_PRO_API_KEY": apiKey,
        Accept: "application/json",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`CoinMarketCap HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      data?: Record<string, CmcRawToken | CmcRawToken[]>;
    };
    const data = json.data || {};
    const out: CryptoQuoteItem[] = [];
    const now = Date.now();

    for (const sym of unique) {
      const entry = data[sym];
      const parsed = entry ? pickBestCmcEntry(sym, entry) : null;
      quoteBySymbolCache.set(sym, { expiresAt: now + CACHE_TTL_MS, item: parsed });
      if (parsed) out.push(parsed);
    }

    return out;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCmcQuoteBySlug(slug: string): Promise<CryptoQuoteItem | null> {
  const apiKey = getCmcApiKey();
  const clean = slug.toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (!apiKey || clean.length < 2) return null;

  const now = Date.now();
  const cached = quoteBySlugCache.get(clean);
  if (cached && cached.expiresAt > now) return cached.item;

  const url = `${getCmcBaseUrl()}/v2/cryptocurrency/quotes/latest?slug=${encodeURIComponent(
    clean
  )}&convert=USD`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      headers: {
        "X-CMC_PRO_API_KEY": apiKey,
        Accept: "application/json",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      quoteBySlugCache.set(clean, { expiresAt: now + CACHE_TTL_MS, item: null });
      return null;
    }
    const json = (await res.json()) as {
      data?: Record<string, CmcRawToken>;
    };
    const first = Object.values(json.data || {})[0];
    const parsed = first ? pickBestCmcEntry(first.symbol || clean, first) : null;
    quoteBySlugCache.set(clean, { expiresAt: now + CACHE_TTL_MS, item: parsed });
    if (parsed) {
      quoteBySymbolCache.set(parsed.symbol, {
        expiresAt: now + CACHE_TTL_MS,
        item: parsed,
      });
    }
    return parsed;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGlobalPulse(): Promise<GlobalMarketPulse | undefined> {
  const apiKey = getCmcApiKey();
  if (!apiKey) return undefined;

  const now = Date.now();
  if (globalPulseCache && globalPulseCache.expiresAt > now) {
    return globalPulseCache.data;
  }

  const headers = {
    "X-CMC_PRO_API_KEY": apiKey,
    Accept: "application/json",
  };

  let pulse: GlobalMarketPulse | undefined;
  try {
    const [gRes, fgRes, fgHistRes, idxRes] = await Promise.allSettled([
      fetch(`${getCmcBaseUrl()}/v1/global-metrics/quotes/latest?convert=USD`, {
        headers,
        cache: "no-store",
      }),
      fetch(`${getCmcBaseUrl()}/v3/fear-and-greed/latest`, {
        headers,
        cache: "no-store",
      }),
      fetch(`${getCmcBaseUrl()}/v3/fear-and-greed/historical?limit=7`, {
        headers,
        cache: "no-store",
      }),
      fetch(`${getCmcBaseUrl()}/v3/index/cmc20-latest`, {
        headers,
        cache: "no-store",
      }),
    ]);

    if (gRes.status === "fulfilled" && gRes.value.ok) {
      const gJson = (await gRes.value.json()) as {
        data?: {
          btc_dominance?: number;
          eth_dominance?: number;
          active_cryptocurrencies?: number;
          active_market_pairs?: number;
          quote?: {
            USD?: {
              total_market_cap?: number;
              total_market_cap_yesterday_percentage_change?: number;
              total_volume_24h?: number;
              total_volume_24h_yesterday_percentage_change?: number;
            };
          };
        };
      };
      const d = gJson.data;
      if (d?.quote?.USD?.total_market_cap) {
        pulse = {
          totalMarketCapUsd: d.quote.USD.total_market_cap,
          marketCapChange24hPct: Number(
            d.quote.USD.total_market_cap_yesterday_percentage_change || 0
          ),
          totalVolume24hUsd: d.quote.USD.total_volume_24h || 0,
          volumeChange24hPct: Number(
            d.quote.USD.total_volume_24h_yesterday_percentage_change || 0
          ),
          btcDominancePct: Number(d.btc_dominance || 0),
          ethDominancePct: Number(d.eth_dominance || 0),
          activeCryptocurrencies: d.active_cryptocurrencies,
          activeMarketPairs: d.active_market_pairs,
        };
      }
    }

    if (fgRes.status === "fulfilled" && fgRes.value.ok) {
      const fgJson = (await fgRes.value.json()) as {
        data?: { value?: number | string; value_classification?: string };
      };
      const val = Number(fgJson.data?.value);
      const label = fgJson.data?.value_classification;
      if (Number.isFinite(val) && label) {
        pulse = {
          ...(pulse || {
            totalMarketCapUsd: 0,
            totalVolume24hUsd: 0,
            btcDominancePct: 0,
            ethDominancePct: 0,
          }),
          fearGreedValue: val,
          fearGreedLabel: label,
        };
      }
    }

    if (fgHistRes.status === "fulfilled" && fgHistRes.value.ok) {
      const hJson = (await fgHistRes.value.json()) as {
        data?: Array<{
          value?: number | string;
          value_classification?: string;
          timestamp?: string;
        }>;
      };
      const hist: FearGreedPoint[] = (hJson.data || [])
        .map((pt) => ({
          value: Number(pt.value),
          label: pt.value_classification || "",
          timestamp: pt.timestamp || "",
        }))
        .filter((pt) => Number.isFinite(pt.value));
      if (hist.length > 0 && pulse) {
        pulse.fearGreedHistory = hist;
      }
    }

    if (idxRes.status === "fulfilled" && idxRes.value.ok) {
      const iJson = (await idxRes.value.json()) as {
        data?: {
          value?: number;
          value_24h_percentage_change?: number;
        };
      };
      if (typeof iJson.data?.value === "number" && pulse) {
        pulse.cmcIndexName = "CMC20";
        pulse.cmcIndexValue = iJson.data.value;
        pulse.cmcIndexChange24hPct = Number(
          iJson.data.value_24h_percentage_change || 0
        );
      }
    }
  } catch {
    // graceful skip
  }

  globalPulseCache = { expiresAt: now + GLOBAL_CACHE_TTL_MS, data: pulse };
  return pulse;
}

async function fetchCmcTokenList(path: string): Promise<CryptoQuoteItem[]> {
  const apiKey = getCmcApiKey();
  if (!apiKey) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const res = await fetch(`${getCmcBaseUrl()}${path}`, {
      headers: { "X-CMC_PRO_API_KEY": apiKey, Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: CmcRawToken[] };
    const list = Array.isArray(json.data) ? json.data : [];
    const out: CryptoQuoteItem[] = [];
    for (const raw of list) {
      const parsed = pickBestCmcEntry(raw.symbol || "", raw);
      if (parsed) out.push(parsed);
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCmcCategories(limit = 12): Promise<CmcCategoryItem[]> {
  const apiKey = getCmcApiKey();
  if (!apiKey) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const res = await fetch(
      `${getCmcBaseUrl()}/v1/cryptocurrency/categories?limit=${limit}`,
      {
        headers: { "X-CMC_PRO_API_KEY": apiKey, Accept: "application/json" },
        signal: controller.signal,
        cache: "no-store",
      }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: Array<{
        id?: string;
        name?: string;
        title?: string;
        num_tokens?: number;
        avg_price_change?: number;
        market_cap?: number;
        market_cap_change?: number;
        volume?: number;
      }>;
    };
    return (json.data || [])
      .filter((c) => c.name && (c.market_cap || 0) > 0)
      .map((c) => ({
        id: c.id || c.name || "",
        name: c.name || "",
        title: c.title || c.name || "",
        numTokens: Number(c.num_tokens || 0),
        avgPriceChange24h: Number(c.avg_price_change || 0),
        marketCapUsd: Number(c.market_cap || 0),
        marketCapChange24h: Number(c.market_cap_change || 0),
        volumeUsd: Number(c.volume || 0),
      }));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCmcCommunityPosts(symbol: string): Promise<CmcCommunityPost[]> {
  const apiKey = getCmcApiKey();
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!apiKey || !clean) return [];

  const now = Date.now();
  const cached = postsCache.get(clean);
  if (cached && cached.expiresAt > now) return cached.posts;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `${getCmcBaseUrl()}/v1/content/posts/top?symbol=${encodeURIComponent(clean)}`,
      {
        headers: { "X-CMC_PRO_API_KEY": apiKey, Accept: "application/json" },
        signal: controller.signal,
        cache: "no-store",
      }
    );
    if (!res.ok) {
      postsCache.set(clean, { expiresAt: now + 5 * 60 * 1000, posts: [] });
      return [];
    }
    const json = (await res.json()) as {
      data?: {
        list?: Array<{
          owner?: { nickname?: string; handle?: string };
          text_content?: string;
          post_time?: string;
          post_url?: string;
        }>;
      };
    };
    const posts: CmcCommunityPost[] = (json.data?.list || [])
      .filter((p) => p.text_content && p.text_content.trim().length > 15)
      .slice(0, 3)
      .map((p) => ({
        title: p.owner?.nickname || p.owner?.handle || "CMC Community",
        text: (p.text_content || "").replace(/\s+/g, " ").trim().slice(0, 180),
        author: p.owner?.nickname || "CMC",
        postedAt: p.post_time || "",
        url: p.post_url,
      }));
    postsCache.set(clean, { expiresAt: now + 5 * 60 * 1000, posts });
    return posts;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function getMarketHubPayload(): Promise<MarketHubPayload> {
  const apiKey = getCmcApiKey();
  if (!apiKey) {
    return {
      source: "unconfigured",
      fetchedAt: new Date().toISOString(),
      trending: [],
      gainers: [],
      losers: [],
      mostVisited: [],
      suiEcosystem: [],
      categories: [],
    };
  }

  const now = Date.now();
  if (marketHubCache && marketHubCache.expiresAt > now) {
    return marketHubCache.data;
  }

  try {
    const [global, trending, gainers, losers, mostVisited, suiEcosystem, categories] =
      await Promise.all([
        fetchGlobalPulse(),
        fetchCmcTokenList("/v1/cryptocurrency/trending/latest?limit=10&convert=USD"),
        fetchCmcTokenList(
          "/v1/cryptocurrency/trending/gainers-losers?limit=10&sort_dir=desc&convert=USD"
        ),
        fetchCmcTokenList(
          "/v1/cryptocurrency/trending/gainers-losers?limit=10&sort_dir=asc&convert=USD"
        ),
        fetchCmcTokenList(
          "/v1/cryptocurrency/trending/most-visited?limit=10&convert=USD"
        ),
        fetchCmcQuotesBySymbol([...SUI_BOARD_SYMBOLS]),
        fetchCmcCategories(12),
      ]);

    const payload: MarketHubPayload = {
      source: "coinmarketcap",
      fetchedAt: new Date().toISOString(),
      global,
      trending,
      gainers,
      losers,
      mostVisited,
      suiEcosystem: suiEcosystem.map((q) => ({ ...q, group: "sui" as const })),
      categories,
    };
    marketHubCache = { expiresAt: now + HUB_CACHE_TTL_MS, data: payload };
    return payload;
  } catch (err) {
    return {
      source: "unavailable",
      fetchedAt: new Date().toISOString(),
      global: marketHubCache?.data.global,
      trending: marketHubCache?.data.trending || [],
      gainers: marketHubCache?.data.gainers || [],
      losers: marketHubCache?.data.losers || [],
      mostVisited: marketHubCache?.data.mostVisited || [],
      suiEcosystem: marketHubCache?.data.suiEcosystem || [],
      categories: marketHubCache?.data.categories || [],
      error: err instanceof Error ? err.message : "CMC hub fetch failed",
    };
  }
}

async function fetchTop10CmcListings(): Promise<CryptoQuoteItem[]> {
  const apiKey = getCmcApiKey();
  if (!apiKey) return [];

  const url = `${getCmcBaseUrl()}/v1/cryptocurrency/listings/latest?start=1&limit=10&convert=USD`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const res = await fetch(url, {
      headers: {
        "X-CMC_PRO_API_KEY": apiKey,
        Accept: "application/json",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`CoinMarketCap listings HTTP ${res.status}`);
    }

    const json = (await res.json()) as { data?: CmcRawToken[] };
    const list = Array.isArray(json.data) ? json.data : [];
    const now = Date.now();
    const out: CryptoQuoteItem[] = [];

    for (const raw of list) {
      const parsed = pickBestCmcEntry(raw.symbol || "", raw);
      if (parsed) {
        parsed.group = "top10";
        quoteBySymbolCache.set(parsed.symbol, {
          expiresAt: now + CACHE_TTL_MS,
          item: parsed,
        });
        out.push(parsed);
      }
    }
    return out;
  } catch {
    const fallback = await fetchCmcQuotesBySymbol([...FALLBACK_TOP10_SYMBOLS]);
    return fallback.map((q) => ({ ...q, group: "top10" as const }));
  } finally {
    clearTimeout(timer);
  }
}

export async function getCoreMarketSnapshot(): Promise<MarketSnapshot> {
  const apiKey = getCmcApiKey();
  if (!apiKey) {
    return {
      source: "unconfigured",
      fetchedAt: new Date().toISOString(),
      quotes: [],
    };
  }

  const now = Date.now();
  if (coreSnapshotCache && coreSnapshotCache.expiresAt > now) {
    return coreSnapshotCache.data;
  }

  try {
    const [top10, suiRaw, global] = await Promise.all([
      fetchTop10CmcListings(),
      fetchCmcQuotesBySymbol([...SUI_ECOSYSTEM_SYMBOLS]),
      fetchGlobalPulse(),
    ]);

    const seen = new Set<string>();
    const quotes: CryptoQuoteItem[] = [];

    // 1. Top 10 Crypto on CoinMarketCap (by live market cap rank)
    for (const item of top10) {
      if (seen.has(item.symbol)) continue;
      seen.add(item.symbol);
      quotes.push({ ...item, group: "top10" });
    }

    // 2. Sui & Sui Memecoins / Ecosystem right after Top 10
    for (const item of suiRaw) {
      if (seen.has(item.symbol)) continue;
      seen.add(item.symbol);
      quotes.push({ ...item, group: "sui" });
    }

    const snap: MarketSnapshot = {
      source: "coinmarketcap",
      fetchedAt: new Date().toISOString(),
      quotes,
      global,
    };
    coreSnapshotCache = { expiresAt: now + CACHE_TTL_MS, data: snap };
    return snap;
  } catch (err) {
    return {
      source: "unavailable",
      fetchedAt: new Date().toISOString(),
      quotes: coreSnapshotCache?.data.quotes || [],
      global: coreSnapshotCache?.data.global,
      error: err instanceof Error ? err.message : "CMC fetch failed",
    };
  }
}

export function extractMentionedSymbolsAndSlugs(message: string): {
  symbols: string[];
  slugs: string[];
} {
  const symbols = new Set<string>();
  const slugs = new Set<string>();

  for (const [re, sym] of NAME_TO_SYMBOL) {
    if (re.test(message)) symbols.add(sym);
  }

  // 1. Explicit $TICKER notation (e.g. $HYPE, $BGB, $KAS, $PEPE)
  const dollarMatches = message.match(/\$([A-Za-z][A-Za-z0-9]{1,9})\b/g) || [];
  for (const raw of dollarMatches) {
    symbols.add(raw.slice(1).toUpperCase());
  }

  // 2. Uppercase tickers anywhere in sentence (e.g. "cek harga PENGU dan SUI")
  const upperMatches = message.match(/\b([A-Z]{2,8})\b/g) || [];
  for (const tok of upperMatches) {
    if (!IGNORE_UPPER_WORDS.has(tok)) {
      symbols.add(tok);
    }
  }

  // 3. Natural phrasing like "harga kaspa", "price of monero", "coin ripple", "token pendle"
  const phraseMatches =
    message.matchAll(
      /\b(?:price(?:\s+of)?|harga|cek|check|coin|koin|token|crypto|kripto|about|tentang)\s+([a-zA-Z0-9-]{2,18})\b/gi
    ) || [];
  for (const m of phraseMatches) {
    const word = (m[1] || "").trim();
    const upper = word.toUpperCase();
    if (!word || IGNORE_UPPER_WORDS.has(upper)) continue;
    if (word.length <= 6) {
      symbols.add(upper);
    }
    slugs.add(word.toLowerCase());
  }

  return {
    symbols: Array.from(symbols).slice(0, 6),
    slugs: Array.from(slugs).slice(0, 3),
  };
}

/**
 * Fetches live CoinMarketCap quotes for ANY coin mentioned in chat + Global Market Pulse
 * so Lofi AI answers with accurate real-time CoinMarketCap data across all listed cryptos!
 */
export async function buildCmcPromptContext(message: string): Promise<string> {
  if (!getCmcApiKey()) return "";

  const { symbols, slugs } = extractMentionedSymbolsAndSlugs(message);
  const wantsPredictionOrOutlook =
    /\b(prediksi|predict|forecast|prospek|outlook|analisis|analisa|analyze|analysis|target|naik|turun|bullish|bearish|beli|jual|buy|sell|rekomendasi|berita|news|sentimen|sentiment|trending|gainer|loser|sektor|sector|kategori|category)\b/i.test(
      message
    );
  const wantsMarket =
    symbols.length > 0 ||
    slugs.length > 0 ||
    wantsPredictionOrOutlook ||
    /\b(price|harga|market|pasar|pump|dump|cap|volume|chart|coinmarketcap|cmc|crypto|kripto|coin|token|bull|bear|tren|trend|fear|greed|dominance|行情|价格|giá|ราคา|цена|precio)\b/i.test(
      message
    );

  if (!wantsMarket) return "";

  const [core, hub] = await Promise.all([
    getCoreMarketSnapshot(),
    wantsPredictionOrOutlook ? getMarketHubPayload() : Promise.resolve(null),
  ]);
  const quoteMap = new Map<string, CryptoQuoteItem>();
  for (const q of core.quotes) quoteMap.set(q.symbol, q);
  if (hub) {
    for (const q of [...hub.trending, ...hub.gainers, ...hub.losers, ...hub.suiEcosystem]) {
      if (!quoteMap.has(q.symbol)) quoteMap.set(q.symbol, q);
    }
  }

  const now = Date.now();
  const missingSymbols: string[] = [];
  for (const sym of symbols) {
    if (quoteMap.has(sym)) continue;
    const cached = quoteBySymbolCache.get(sym);
    if (cached && cached.expiresAt > now) {
      if (cached.item) quoteMap.set(sym, cached.item);
    } else {
      missingSymbols.push(sym);
    }
  }

  if (missingSymbols.length > 0) {
    try {
      const extra = await fetchCmcQuotesBySymbol(missingSymbols);
      for (const q of extra) quoteMap.set(q.symbol, q);
    } catch {
      // continue to slug lookup
    }
  }

  // Fallback by slug for full coin names (e.g. "monero", "polkadot", "celestia", "pendle")
  for (const slug of slugs) {
    const alreadyMatched = Array.from(quoteMap.values()).some(
      (q) =>
        q.symbol.toLowerCase() === slug ||
        q.name.toLowerCase().replace(/\s+/g, "-") === slug
    );
    if (!alreadyMatched) {
      const bySlug = await fetchCmcQuoteBySlug(slug);
      if (bySlug) quoteMap.set(bySlug.symbol, bySlug);
    }
  }

  const prioritized: CryptoQuoteItem[] = [];
  for (const sym of symbols) {
    const found = quoteMap.get(sym);
    if (found && !prioritized.some((p) => p.symbol === found.symbol)) {
      prioritized.push(found);
    }
  }
  for (const q of quoteMap.values()) {
    if (!prioritized.some((p) => p.symbol === q.symbol) && prioritized.length < 7) {
      prioritized.push(q);
    }
  }

  // Include top CMC sector leaders when asking predictions/market outlook (skipping 403 Standard-plan posts)
  const topSectors =
    hub && hub.categories.length > 0 && wantsPredictionOrOutlook
      ? hub.categories.slice(0, 4)
      : [];

  const fmtPrice = (p: number) =>
    p >= 100
      ? `$${p.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
      : p >= 1
        ? `$${p.toFixed(3)}`
        : p >= 0.01
          ? `$${p.toFixed(4)}`
          : `$${p.toFixed(6)}`;

  const fmtCap = (c: number) =>
    c >= 1e12
      ? `$${(c / 1e12).toFixed(2)}T`
      : c >= 1e9
        ? `$${(c / 1e9).toFixed(2)}B`
        : c >= 1e6
          ? `$${(c / 1e6).toFixed(2)}M`
          : c > 0
            ? `$${Math.round(c).toLocaleString("en-US")}`
            : "N/A";

  const fmtPct = (n?: number) => {
    if (typeof n !== "number" || !Number.isFinite(n)) return null;
    return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
  };

  const lines = prioritized.map((q) => {
    const p1h = fmtPct(q.change1hPct);
    const p24 = fmtPct(q.change24hPct);
    const p7d = fmtPct(q.change7dPct);
    const p30 = fmtPct(q.change30dPct);
    const perf = [
      p1h ? `1h ${p1h}` : null,
      p24 ? `24h ${p24}` : null,
      p7d ? `7d ${p7d}` : null,
      p30 ? `30d ${p30}` : null,
    ]
      .filter(Boolean)
      .join(", ");
    return `${q.symbol} (${q.name}): ${fmtPrice(q.priceUsd)} (${perf}, MCap ${fmtCap(q.marketCapUsd)}, Vol24h ${fmtCap(q.volume24hUsd)}${q.cmcRank ? `, Rank #${q.cmcRank}` : ""})`;
  });

  const parts: string[] = [];
  const g = hub?.global || core.global;
  if (g && g.totalMarketCapUsd > 0) {
    const histLine =
      g.fearGreedHistory && g.fearGreedHistory.length > 1
        ? ` | 7d F&G trend: ${g.fearGreedHistory
            .slice(0, 5)
            .map((h) => h.value)
            .join(" -> ")}`
        : "";
    parts.push(
      `GLOBAL CRYPTO MARKET (CoinMarketCap): Total MCap ${fmtCap(g.totalMarketCapUsd)} (${fmtPct(g.marketCapChange24hPct) || "0%"} 24h), 24h Vol ${fmtCap(g.totalVolume24hUsd)}, BTC Dom ${g.btcDominancePct.toFixed(1)}%, ETH Dom ${g.ethDominancePct.toFixed(1)}%${
        g.fearGreedValue !== undefined
          ? `, Fear & Greed: ${g.fearGreedValue} (${g.fearGreedLabel})${histLine}`
          : ""
      }`
    );
  }
  if (lines.length > 0) {
    parts.push(
      `LIVE COINMARKETCAP QUOTES (cite exact numbers naturally & keep DYOR/NFA):\n${lines.join(" | ")}`
    );
  }
  if (hub && hub.trending.length > 0) {
    parts.push(
      `CMC TRENDING NOW: ${hub.trending
        .slice(0, 5)
        .map((t) => `${t.symbol} ${fmtPrice(t.priceUsd)} (${fmtPct(t.change24hPct)})`)
        .join(", ")}`
    );
  }
  if (hub && hub.gainers.length > 0) {
    parts.push(
      `CMC TOP GAINERS 24H: ${hub.gainers
        .slice(0, 4)
        .map((t) => `${t.symbol} (${fmtPct(t.change24hPct)})`)
        .join(", ")}`
    );
  }
  if (topSectors.length > 0) {
    parts.push(
      `CMC TOP SECTORS 24H: ${topSectors
        .map((c) => `${c.name} (${fmtPct(c.avgPriceChange24h)})`)
        .join(", ")}`
    );
  }

  return parts.join("\n");
}
