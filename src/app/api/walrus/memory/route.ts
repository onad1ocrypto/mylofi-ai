import { NextResponse } from "next/server";
import { checkAndConsumeWalrusQuota } from "@/lib/rate-limiter";
import { WALRUS_AGGREGATOR_URL } from "@/lib/sui-config";
import { isValidSuiAddress, verifyOwnedLofiNft } from "@/lib/sui-nft-verify";
import { uploadBytesToWalrus } from "@/lib/walrus";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      walletAddress?: string;
      companionName?: string;
      archetype?: number;
      level?: number;
      mood?: string;
      stats?: { stamina: number; speed: number; intelligence: number };
      messages?: Array<{ role: string; text: string; timestamp: number }>;
      diaryNotes?: string[];
    };

    if (!isValidSuiAddress(body.walletAddress)) {
      return NextResponse.json(
        {
          code: "WALLET_REQUIRED",
          error:
            "Connect your Nightly Wallet (Sui Testnet) to save AI memories to Walrus.",
        },
        { status: 403 }
      );
    }

    const nftCheck = await verifyOwnedLofiNft(body.walletAddress);
    if (!nftCheck.ok) {
      return NextResponse.json(
        {
          code: "NFT_REQUIRED",
          error:
            "Mint your 3D Yeti NFT on Sui Testnet first to save AI memories to Walrus.",
        },
        { status: 403 }
      );
    }

    const walrusRate = checkAndConsumeWalrusQuota({
      request,
      walletAddress: body.walletAddress,
    });
    if (!walrusRate.allowed) {
      return NextResponse.json(
        {
          error: walrusRate.error,
          remaining: walrusRate.remaining,
          dailyLimit: walrusRate.dailyLimit,
        },
        { status: 429 }
      );
    }

    const payload = {
      schema: "mylofi.ai/memory-diary/v1",
      savedAt: new Date().toISOString(),
      owner: body.walletAddress,
      companion: {
        name: body.companionName || "Lofi",
        archetype: body.archetype ?? 0,
        level: body.level ?? 1,
        mood: body.mood || "CHILL",
        stats: body.stats || { stamina: 320, speed: 340, intelligence: 320 },
      },
      diaryNotes: (body.diaryNotes || []).slice(-20),
      recentConversation: (body.messages || []).slice(-16),
    };

    const bytes = new TextEncoder().encode(JSON.stringify(payload, null, 2));
    const uploaded = await uploadBytesToWalrus(bytes, "application/json", 5);
    return NextResponse.json(uploaded);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Walrus Testnet memory upload failed",
      },
      { status: 502 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const blobId = searchParams.get("blobId")?.trim();
    if (!blobId) {
      return NextResponse.json({ error: "Missing blobId" }, { status: 400 });
    }
    const base = WALRUS_AGGREGATOR_URL.replace(/\/+$/, "");
    const res = await fetch(`${base}/v1/blobs/${encodeURIComponent(blobId)}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Walrus aggregator HTTP ${res.status}` },
        { status: res.status }
      );
    }
    const data = await res.json();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch Walrus memory" },
      { status: 502 }
    );
  }
}
