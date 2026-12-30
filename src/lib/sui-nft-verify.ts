import {
  MYLOFI_PACKAGE_ID,
  SUI_TESTNET_GRAPHQL_URL,
  isAdminWallet,
  isMyLofiContractConfigured,
} from "./sui-config";

interface NftCacheEntry {
  hasNft: boolean;
  count: number;
  expiresAt: number;
}

const nftOwnershipCache = new Map<string, NftCacheEntry>();

// Positive ownership cached for 2 minutes; negative cached only 8 seconds so newly minted NFTs unlock immediately!
const POSITIVE_TTL_MS = 2 * 60 * 1000;
const NEGATIVE_TTL_MS = 8 * 1000;

export function isValidSuiAddress(address?: string | null): boolean {
  if (!address) return false;
  const clean = address.trim().toLowerCase();
  return /^0x[0-9a-f]{16,64}$/.test(clean);
}

export function invalidateNftCache(walletAddress?: string | null) {
  if (!walletAddress) return;
  nftOwnershipCache.delete(walletAddress.trim().toLowerCase());
}

/**
 * Always queries real on-chain LofiCompanion NFT ownership count on Sui Testnet
 * WITHOUT admin bypass or cache — used strictly to enforce 1 NFT per wallet on mint.
 */
export async function countOwnedLofiNftsOnChain(
  walletAddress?: string | null
): Promise<{ count: number; checkedOk: boolean }> {
  if (!isValidSuiAddress(walletAddress) || !isMyLofiContractConfigured()) {
    return { count: 0, checkedOk: false };
  }

  const normalized = walletAddress!.trim().toLowerCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(SUI_TESTNET_GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      cache: "no-store",
      body: JSON.stringify({
        query: `{
          objects(
            filter: {
              owner: "${normalized}",
              type: "${MYLOFI_PACKAGE_ID}::companion::LofiCompanion"
            },
            first: 3
          ) {
            nodes {
              address
            }
          }
        }`,
      }),
    });

    if (!res.ok) {
      return { count: 0, checkedOk: false };
    }

    const json = (await res.json()) as {
      data?: { objects?: { nodes?: Array<{ address?: string }> } };
    };
    const count = json.data?.objects?.nodes?.length ?? 0;
    return { count, checkedOk: true };
  } catch {
    return { count: 0, checkedOk: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyOwnedLofiNft(
  walletAddress?: string | null,
  bypassCache = false
): Promise<{ ok: boolean; count: number; isAdmin: boolean; cached: boolean }> {
  if (!isValidSuiAddress(walletAddress)) {
    return { ok: false, count: 0, isAdmin: false, cached: false };
  }

  const normalized = walletAddress!.trim().toLowerCase();

  // Owner/admin wallet always passes for live testing & diagnostics
  if (isAdminWallet(normalized)) {
    return { ok: true, count: 1, isAdmin: true, cached: false };
  }

  if (!isMyLofiContractConfigured()) {
    return { ok: false, count: 0, isAdmin: false, cached: false };
  }

  const now = Date.now();
  if (!bypassCache) {
    const cached = nftOwnershipCache.get(normalized);
    if (cached && cached.expiresAt > now) {
      return {
        ok: cached.hasNft,
        count: cached.count,
        isAdmin: false,
        cached: true,
      };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(SUI_TESTNET_GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      cache: "no-store",
      body: JSON.stringify({
        query: `{
          objects(
            filter: {
              owner: "${normalized}",
              type: "${MYLOFI_PACKAGE_ID}::companion::LofiCompanion"
            },
            first: 3
          ) {
            nodes {
              address
            }
          }
        }`,
      }),
    });

    if (!res.ok) {
      // Fail closed if GraphQL cannot verify ownership
      return { ok: false, count: 0, isAdmin: false, cached: false };
    }

    const json = (await res.json()) as {
      data?: { objects?: { nodes?: Array<{ address?: string }> } };
    };
    const count = json.data?.objects?.nodes?.length ?? 0;
    const hasNft = count > 0;

    nftOwnershipCache.set(normalized, {
      hasNft,
      count,
      expiresAt: now + (hasNft ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS),
    });

    // Prevent unbounded cache growth
    if (nftOwnershipCache.size > 2000) {
      for (const [k, v] of nftOwnershipCache.entries()) {
        if (v.expiresAt <= now) nftOwnershipCache.delete(k);
      }
    }

    return { ok: hasNft, count, isAdmin: false, cached: false };
  } catch {
    return { ok: false, count: 0, isAdmin: false, cached: false };
  } finally {
    clearTimeout(timer);
  }
}
