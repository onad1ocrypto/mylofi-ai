import type { ChatQuotaInfo } from "./types";

interface BucketState {
  dayKey: string;
  count: number;
  lastMessageAt: number;
}

const buckets = new Map<string, BucketState>();

const GUEST_DAILY_LIMIT = Number(process.env.CHAT_GUEST_DAILY_LIMIT || 6);
const WALLET_DAILY_LIMIT = Number(process.env.CHAT_WALLET_DAILY_LIMIT || 25);
const BYOK_DAILY_LIMIT = Number(process.env.CHAT_BYOK_DAILY_LIMIT || 100);

const GUEST_COOLDOWN_MS = Number(process.env.CHAT_GUEST_COOLDOWN_MS || 4000);
const WALLET_COOLDOWN_MS = Number(process.env.CHAT_WALLET_COOLDOWN_MS || 3000);
const BYOK_COOLDOWN_MS = Number(process.env.CHAT_BYOK_COOLDOWN_MS || 1500);

function utcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isPaidApiProtected(): boolean {
  return (process.env.PROTECT_PAID_API ?? "true").toLowerCase() !== "false";
}

export function resolveClientKey(
  request: Request,
  walletAddress?: string
): { key: string; tier: "guest" | "wallet" } {
  const cleanWallet = walletAddress?.trim().toLowerCase();
  if (cleanWallet && cleanWallet.startsWith("0x") && cleanWallet.length >= 16) {
    return { key: `wallet:${cleanWallet}`, tier: "wallet" };
  }
  const xff = request.headers.get("x-forwarded-for") || "";
  const ip =
    xff.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "local-guest";
  return { key: `guest:${ip}`, tier: "guest" };
}

export function checkAndConsumeChatQuota(params: {
  request: Request;
  walletAddress?: string;
  hasByokKey: boolean;
}): { allowed: boolean; error?: string; retryAfterSec?: number; quota: ChatQuotaInfo } {
  const resolved = resolveClientKey(params.request, params.walletAddress);
  const tier: ChatQuotaInfo["tier"] = params.hasByokKey ? "byok" : resolved.tier;
  const dailyLimit =
    tier === "byok"
      ? BYOK_DAILY_LIMIT
      : tier === "wallet"
        ? WALLET_DAILY_LIMIT
        : GUEST_DAILY_LIMIT;
  const cooldownMs =
    tier === "byok"
      ? BYOK_COOLDOWN_MS
      : tier === "wallet"
        ? WALLET_COOLDOWN_MS
        : GUEST_COOLDOWN_MS;

  const today = utcDayKey();
  const now = Date.now();
  const existing = buckets.get(resolved.key);
  const bucket: BucketState =
    existing && existing.dayKey === today
      ? existing
      : { dayKey: today, count: 0, lastMessageAt: 0 };

  const paidApiProtected = isPaidApiProtected() && tier === "guest";

  // Check burst cooldown first
  const elapsed = now - bucket.lastMessageAt;
  if (bucket.lastMessageAt > 0 && elapsed < cooldownMs) {
    const retryAfterSec = Math.max(1, Math.ceil((cooldownMs - elapsed) / 1000));
    return {
      allowed: false,
      retryAfterSec,
      error: `Hold up! Lofi is catching a frosty breath — wait ${retryAfterSec}s before sending the next message.`,
      quota: {
        tier,
        usedToday: bucket.count,
        dailyLimit,
        remaining: Math.max(0, dailyLimit - bucket.count),
        cooldownSec: Math.ceil(cooldownMs / 1000),
        paidApiProtected,
      },
    };
  }

  // Check daily cap
  if (bucket.count >= dailyLimit) {
    return {
      allowed: false,
      error:
        tier === "guest"
          ? `Guest chat limit reached (${dailyLimit}/day). Connect a Sui Wallet for ${WALLET_DAILY_LIMIT}/day, or add your own API key in AI Settings!`
          : `Daily chat limit reached (${dailyLimit}/day). Resets at 00:00 UTC, or add a BYOK key in AI Settings.`,
      quota: {
        tier,
        usedToday: bucket.count,
        dailyLimit,
        remaining: 0,
        cooldownSec: Math.ceil(cooldownMs / 1000),
        paidApiProtected,
      },
    };
  }

  bucket.count += 1;
  bucket.lastMessageAt = now;
  buckets.set(resolved.key, bucket);

  // Prevent unbounded memory growth across days
  if (buckets.size > 2000) {
    for (const [k, v] of buckets.entries()) {
      if (v.dayKey !== today) buckets.delete(k);
    }
  }

  return {
    allowed: true,
    quota: {
      tier,
      usedToday: bucket.count,
      dailyLimit,
      remaining: Math.max(0, dailyLimit - bucket.count),
      cooldownSec: Math.ceil(cooldownMs / 1000),
      paidApiProtected,
    },
  };
}
