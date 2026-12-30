import { NextResponse } from "next/server";
import { isAdminWallet } from "@/lib/sui-config";

export const dynamic = "force-dynamic";

const PROBE_ENDPOINTS: Array<{ id: string; label: string; path: string }> = [
  { id: "key_info", label: "Key & Plan Quota Info", path: "/v1/key/info" },
  {
    id: "listings_top10",
    label: "Top Listings (Market Cap)",
    path: "/v1/cryptocurrency/listings/latest?start=1&limit=5&convert=USD",
  },
  {
    id: "listings_gainers",
    label: "Listings Sorted 24h Gainers",
    path: "/v1/cryptocurrency/listings/latest?start=1&limit=5&sort=percent_change_24h&sort_dir=desc&convert=USD",
  },
  {
    id: "global_metrics",
    label: "Global Market Metrics",
    path: "/v1/global-metrics/quotes/latest?convert=USD",
  },
  {
    id: "fear_greed_latest",
    label: "Fear & Greed Latest",
    path: "/v3/fear-and-greed/latest",
  },
  {
    id: "fear_greed_hist",
    label: "Fear & Greed Historical (7d)",
    path: "/v3/fear-and-greed/historical?limit=7",
  },
  {
    id: "content_news",
    label: "CMC News & Alexandria Content",
    path: "/v1/content/latest?limit=5",
  },
  {
    id: "content_posts_top",
    label: "CMC Community Top Posts (BTC)",
    path: "/v1/content/posts/top?symbol=BTC",
  },
  {
    id: "content_posts_latest",
    label: "CMC Community Latest Posts (BTC)",
    path: "/v1/content/posts/latest?symbol=BTC",
  },
  {
    id: "cmc100_index",
    label: "CMC100 Index Latest",
    path: "/v3/index/cmc100-latest",
  },
  {
    id: "cmc20_index",
    label: "CMC20 Index Latest",
    path: "/v3/index/cmc20-latest",
  },
  {
    id: "price_conversion",
    label: "Price Conversion Tool",
    path: "/v2/tools/price-conversion?amount=1&symbol=BTC&convert=USD",
  },
  {
    id: "trending_latest",
    label: "Trending Coins (Latest)",
    path: "/v1/cryptocurrency/trending/latest?limit=5",
  },
  {
    id: "trending_gainers",
    label: "Trending Gainers & Losers",
    path: "/v1/cryptocurrency/trending/gainers-losers?limit=5",
  },
  {
    id: "trending_visited",
    label: "Most Visited Coins",
    path: "/v1/cryptocurrency/trending/most-visited?limit=5",
  },
  {
    id: "community_tokens",
    label: "Community Trending Tokens",
    path: "/v1/community/trending/token?limit=5",
  },
  {
    id: "community_topics",
    label: "Community Trending Topics",
    path: "/v1/community/trending/topic?limit=5",
  },
  {
    id: "categories",
    label: "Crypto Sectors / Categories",
    path: "/v1/cryptocurrency/categories?limit=5",
  },
  {
    id: "token_info",
    label: "Token Metadata & Logos (SUI/LOFI)",
    path: "/v2/cryptocurrency/info?symbol=SUI,LOFI",
  },
];

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      walletAddress?: string;
    };

    if (!isAdminWallet(body.walletAddress)) {
      return NextResponse.json(
        { error: "Owner wallet authorization required." },
        { status: 403 }
      );
    }

    const apiKey = (
      process.env.COINMARKETCAP_API_KEY ||
      process.env.CMC_API_KEY ||
      ""
    ).trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "COINMARKETCAP_API_KEY is not configured." },
        { status: 400 }
      );
    }

    const baseUrl = (
      process.env.COINMARKETCAP_BASE_URL || "https://pro-api.coinmarketcap.com"
    ).replace(/\/+$/, "");

    const results = await Promise.all(
      PROBE_ENDPOINTS.map(async (ep) => {
        const started = Date.now();
        try {
          const res = await fetch(`${baseUrl}${ep.path}`, {
            headers: {
              "X-CMC_PRO_API_KEY": apiKey,
              Accept: "application/json",
            },
            cache: "no-store",
          });
          const json = (await res.json().catch(() => ({}))) as {
            status?: { error_code?: number; error_message?: string; credit_count?: number };
            data?: unknown;
          };
          const ok = res.ok && (json.status?.error_code ?? 0) === 0;
          let summary: unknown = undefined;
          if (ok && ep.id === "key_info" && json.data && typeof json.data === "object") {
            const d = json.data as {
              plan?: {
                credit_limit_monthly?: number;
                credit_limit_daily?: number;
                rate_limit_minute?: number;
              };
              usage?: {
                current_day?: { credits_used?: number; credits_left?: number };
                current_month?: { credits_used?: number; credits_left?: number };
              };
            };
            summary = {
              creditLimitMonthly: d.plan?.credit_limit_monthly,
              creditLimitDaily: d.plan?.credit_limit_daily,
              rateLimitMinute: d.plan?.rate_limit_minute,
              monthUsed: d.usage?.current_month?.credits_used,
              monthLeft: d.usage?.current_month?.credits_left,
              dayUsed: d.usage?.current_day?.credits_used,
              dayLeft: d.usage?.current_day?.credits_left,
            };
          } else if (ok && Array.isArray(json.data)) {
            summary = { itemCount: json.data.length };
          } else if (ok && json.data && typeof json.data === "object") {
            summary = { keys: Object.keys(json.data as Record<string, unknown>).slice(0, 6) };
          }

          return {
            id: ep.id,
            label: ep.label,
            path: ep.path.split("?")[0],
            httpStatus: res.status,
            ok,
            creditCost: json.status?.credit_count ?? 0,
            latencyMs: Date.now() - started,
            error: ok ? undefined : json.status?.error_message || `HTTP ${res.status}`,
            summary,
          };
        } catch (err) {
          return {
            id: ep.id,
            label: ep.label,
            path: ep.path.split("?")[0],
            httpStatus: 0,
            ok: false,
            creditCost: 0,
            latencyMs: Date.now() - started,
            error: err instanceof Error ? err.message : "Network error",
          };
        }
      })
    );

    return NextResponse.json({
      checkedAt: new Date().toISOString(),
      unlockedCount: results.filter((r) => r.ok).length,
      totalProbed: results.length,
      results,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Probe failed" },
      { status: 500 }
    );
  }
}
