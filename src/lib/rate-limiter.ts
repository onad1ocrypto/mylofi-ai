import { isAdminWallet } from "./sui-config";
import type { ChatQuotaInfo } from "./types";

interface BucketState {
  dayKey: string;
  count: number;
  lastMessageAt: number;
}

const chatBuckets = new Map<string, BucketState>();
const walrusBuckets = new Map<string, BucketState>();

export const WALLET_DAILY_LIMIT = Number(
  process.env.CHAT_WALLET_DAILY_LIMIT || 60
);
const BYOK_DAILY_LIMIT = Number(process.env.CHAT_BYOK_DAILY_LIMIT || 120);
export const WALRUS_DAILY_LIMIT = Number(process.env.WALRUS_DAILY_LIMIT || 10);

const WALLET_COOLDOWN_MS = Number(process.env.CHAT_WALLET_COOLDOWN_MS || 3000);
const BYOK_COOLDOWN_MS = Number(process.env.CHAT_BYOK_COOLDOWN_MS || 1500);
const ADMIN_COOLDOWN_MS = 1000;
const WALRUS_COOLDOWN_MS = 5000;

function utcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isPaidApiProtected(): boolean {
  // Paid server failover keys (Vikey #1/#2, PowerTokens) are allowed for verified NFT holders & owner
  return (process.env.PROTECT_PAID_API ?? "false").toLowerCase() === "true";
}

export function resolveClientKey(
  request: Request,
  walletAddress?: string
): { key: string; tier: "guest" | "wallet" | "admin" } {
  const cleanWallet = walletAddress?.trim().toLowerCase();
  if (cleanWallet && cleanWallet.startsWith("0x") && cleanWallet.length >= 16) {
    if (isAdminWallet(cleanWallet)) {
      return { key: `admin:${cleanWallet}`, tier: "admin" };
    }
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
}): {
  allowed: boolean;
  error?: string;
  retryAfterSec?: number;
  quota: ChatQuotaInfo;
} {
  const resolved = resolveClientKey(params.request, params.walletAddress);
  const isAdmin = resolved.tier === "admin";
  const tier: ChatQuotaInfo["tier"] = isAdmin
    ? "admin"
    : params.hasByokKey
      ? "byok"
      : resolved.tier;

  const dailyLimit = isAdmin
    ? 999999
    : tier === "byok"
      ? BYOK_DAILY_LIMIT
      : WALLET_DAILY_LIMIT;
  const cooldownMs = isAdmin
    ? ADMIN_COOLDOWN_MS
    : tier === "byok"
      ? BYOK_COOLDOWN_MS
      : WALLET_COOLDOWN_MS;

  const today = utcDayKey();
  const now = Date.now();
  const existing = chatBuckets.get(resolved.key);
  const bucket: BucketState =
    existing && existing.dayKey === today
      ? existing
      : { dayKey: today, count: 0, lastMessageAt: 0 };

  const paidApiProtected = false;

  // Check burst cooldown first
  const elapsed = now - bucket.lastMessageAt;
  if (bucket.lastMessageAt > 0 && elapsed < cooldownMs) {
    const retryAfterSec = Math.max(1, Math.ceil((cooldownMs - elapsed) / 1000));
    return {
      allowed: false,
      retryAfterSec,
      error: `Hold up! Frosty is catching a breath — wait ${retryAfterSec}s before sending the next message.`,
      quota: {
        tier,
        usedToday: bucket.count,
        dailyLimit,
        remaining: isAdmin ? 999999 : Math.max(0, dailyLimit - bucket.count),
        cooldownSec: Math.ceil(cooldownMs / 1000),
        paidApiProtected,
        unlimited: isAdmin,
      },
    };
  }

  // Check daily cap (Owner wallet is unlimited)
  if (!isAdmin && bucket.count >= dailyLimit) {
    return {
      allowed: false,
      error: `Daily chat limit reached (${dailyLimit}/day). Quota resets automatically at 00:00 UTC.`,
      quota: {
        tier,
        usedToday: bucket.count,
        dailyLimit,
        remaining: 0,
        cooldownSec: Math.ceil(cooldownMs / 1000),
        paidApiProtected,
        unlimited: false,
      },
    };
  }

  bucket.count += 1;
  bucket.lastMessageAt = now;
  chatBuckets.set(resolved.key, bucket);

  if (chatBuckets.size > 2000) {
    for (const [k, v] of chatBuckets.entries()) {
      if (v.dayKey !== today) chatBuckets.delete(k);
    }
  }

  return {
    allowed: true,
    quota: {
      tier,
      usedToday: bucket.count,
      dailyLimit,
      remaining: isAdmin ? 999999 : Math.max(0, dailyLimit - bucket.count),
      cooldownSec: Math.ceil(cooldownMs / 1000),
      paidApiProtected,
      unlimited: isAdmin,
    },
  };
}

export function checkAndConsumeWalrusQuota(params: {
  request: Request;
  walletAddress?: string;
}): { allowed: boolean; error?: string; remaining: number; dailyLimit: number } {
  const resolved = resolveClientKey(params.request, params.walletAddress);
  const isAdmin = resolved.tier === "admin";
  if (isAdmin) {
    return { allowed: true, remaining: 999999, dailyLimit: 999999 };
  }

  const today = utcDayKey();
  const now = Date.now();
  const existing = walrusBuckets.get(resolved.key);
  const bucket: BucketState =
    existing && existing.dayKey === today
      ? existing
      : { dayKey: today, count: 0, lastMessageAt: 0 };

  const elapsed = now - bucket.lastMessageAt;
  if (bucket.lastMessageAt > 0 && elapsed < WALRUS_COOLDOWN_MS) {
    const waitSec = Math.max(1, Math.ceil((WALRUS_COOLDOWN_MS - elapsed) / 1000));
    return {
      allowed: false,
      error: `Please wait ${waitSec}s before saving another memory snapshot to Walrus.`,
      remaining: Math.max(0, WALRUS_DAILY_LIMIT - bucket.count),
      dailyLimit: WALRUS_DAILY_LIMIT,
    };
  }

  if (bucket.count >= WALRUS_DAILY_LIMIT) {
    return {
      allowed: false,
      error: `Daily Walrus memory backup limit reached (${WALRUS_DAILY_LIMIT}/day). Resets at 00:00 UTC.`,
      remaining: 0,
      dailyLimit: WALRUS_DAILY_LIMIT,
    };
  }

  bucket.count += 1;
  bucket.lastMessageAt = now;
  walrusBuckets.set(resolved.key, bucket);

  if (walrusBuckets.size > 2000) {
    for (const [k, v] of walrusBuckets.entries()) {
      if (v.dayKey !== today) walrusBuckets.delete(k);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, WALRUS_DAILY_LIMIT - bucket.count),
    dailyLimit: WALRUS_DAILY_LIMIT,
  };
}
