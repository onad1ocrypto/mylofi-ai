import { NextResponse } from "next/server";
import {
  buildLocalLofiChatFallback,
  runAiJsonWithFailover,
  type LofiChatCorePayload,
} from "@/lib/ai-router";
import { buildCmcPromptContext } from "@/lib/coinmarketcap";
import { buildCryptoNewsPromptContext } from "@/lib/crypto-news";
import {
  DEFAULT_LANGUAGE,
  getLanguageMeta,
  isValidLanguage,
  type AppLanguage,
} from "@/lib/i18n";
import { getStarterById } from "@/lib/lofi-catalog";
import { checkAndConsumeChatQuota } from "@/lib/rate-limiter";
import { isValidSuiAddress, verifyOwnedLofiNft } from "@/lib/sui-nft-verify";
import type {
  ByokOverrides,
  ChatApiResponse,
  LofiAnimationClip,
  LofiMood,
  StarterArchetypeId,
} from "@/lib/types";

const VALID_MOODS: LofiMood[] = ["CHILL", "HYPED", "FOCUSED", "RADIANT"];
const VALID_ANIMS: LofiAnimationClip[] = [
  "idle",
  "wave_goodbye_01",
  "dance_01",
  "jump",
];

function hasAnyByokKey(byok?: ByokOverrides): boolean {
  if (!byok) return false;
  return Boolean(
    byok.geminiApiKey?.trim() ||
      byok.groqApiKey?.trim() ||
      byok.freeaiApiKey?.trim() ||
      byok.xaiApiKey?.trim() ||
      byok.customApiKey?.trim() ||
      byok.custom2ApiKey?.trim() ||
      byok.powertokensApiKey?.trim()
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      message?: string;
      history?: Array<{ role: "user" | "lofi"; text: string }>;
      companion?: {
        name?: string;
        archetype?: StarterArchetypeId;
        level?: number;
        mood?: LofiMood;
        stamina?: number;
        speed?: number;
        intelligence?: number;
        streakDays?: number;
      };
      walletAddress?: string;
      language?: AppLanguage;
      byok?: ByokOverrides;
    };

    const rawMessage = (body.message || "").trim();
    if (!rawMessage) {
      return NextResponse.json(
        { error: "Message cannot be empty." },
        { status: 400 }
      );
    }
    const cleanMessage = rawMessage.slice(0, 400);

    // Stage 1 Gate: Require connected Sui wallet (Nightly)
    if (!isValidSuiAddress(body.walletAddress)) {
      return NextResponse.json(
        {
          code: "WALLET_REQUIRED",
          error:
            "Connect your Nightly Wallet (Sui Testnet) to chat with Frosty AI.",
        },
        { status: 403 }
      );
    }

    // Stage 2 Gate: Verify wallet owns >= 1 on-chain LofiCompanion NFT (owner wallet bypasses)
    const nftCheck = await verifyOwnedLofiNft(body.walletAddress);
    if (!nftCheck.ok) {
      return NextResponse.json(
        {
          code: "NFT_REQUIRED",
          error:
            "Mint your 3D Yeti NFT on Sui Testnet first to unlock AI Chat (60 chats/day).",
        },
        { status: 403 }
      );
    }

    const byokActive = nftCheck.isAdmin && hasAnyByokKey(body.byok);
    const rate = checkAndConsumeChatQuota({
      request,
      walletAddress: body.walletAddress,
      hasByokKey: byokActive,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: rate.error,
          retryAfterSec: rate.retryAfterSec,
          quota: rate.quota,
        },
        { status: 429 }
      );
    }

    const comp = body.companion || {};
    const archetype: StarterArchetypeId =
      comp.archetype === 1 || comp.archetype === 2 ? comp.archetype : 0;
    const starter = getStarterById(archetype);
    const companionName = (comp.name || "Lofi").trim().slice(0, 24);
    const level = Math.max(1, Math.min(99, Number(comp.level || 1)));

    const recentHistory = (body.history || [])
      .slice(-6)
      .map(
        (m) =>
          `${m.role === "user" ? "User" : companionName}: ${m.text.slice(0, 180)}`
      )
      .join("\n");

    const selectedLang: AppLanguage = isValidLanguage(body.language)
      ? body.language
      : DEFAULT_LANGUAGE;
    const langMeta = getLanguageMeta(selectedLang);
    const [cmcContext, newsContext] = await Promise.all([
      buildCmcPromptContext(cleanMessage),
      buildCryptoNewsPromptContext(cleanMessage),
    ]);

    const systemPrompt = [
      `You are ${companionName}, a living 3D AI Yeti crypto & Sui companion (${starter.name} — ${starter.subtitle}) inside MyLofi AI on Sui & Walrus for CLAY Hackathon III.`,
      `Personality: warm, frost-cool, witty, sharp, analytical, and proud of the Sui & Flurry community.`,
      `TOPIC SCOPE — Answer ANY question related to Cryptocurrency, Live CoinMarketCap Market Data, Crypto News, Web3, & Sui:`,
      `1) ALL Cryptocurrency & Live CoinMarketCap Intelligence: BTC, ETH, SOL, XRP, BNB, ZEC, HYPE, altcoins, memecoins, stablecoins, prices, market cap, 24h/7d/30d momentum, Fear & Greed sentiment, BTC dominance, trending coins, top gainers/losers, crypto sectors, latest crypto/Sui news headlines, tokenomics, DeFi, and Web3.`,
      `2) Price Outlook, News & Prediction Questions (e.g., "prediksi BTC?", "berita crypto hari ini?", "prospek ETH?"): NEVER refuse! Give a sharp, data-driven scenario outlook (bullish catalyst vs bearish risk) grounded directly in the LIVE COINMARKETCAP numbers AND LATEST CRYPTO NEWS HEADLINES provided (cite CoinMarketCap + media source like CoinDesk/Cointelegraph/Decrypt/The Block/Sui Blog naturally). Include a short NFA / DYOR note. Never fabricate live numbers or headlines if missing.`,
      `3) Sui Network, $LOFI & Sui Ecosystem: Move 2024, object model, PTBs, zkLogin, Walrus storage, DeepBook, Nightly wallet, $LOFI clean-water mission, BLUB, FUD, HIPPO, CETUS, NAVI, Scallop, Bluefin, and Sui NFTs.`,
      `4) MyLofi AI companion features (quests, stats, 3D wardrobe, Walrus memory diary, on-chain leaderboard) and brief friendly greetings.`,
      `REFUSAL RULE FOR NON-CRYPTO OFF-TOPIC: Only deflect topics completely unrelated to Crypto, Finance/Web3, Sui, or MyLofi AI (e.g., cooking recipes, school homework, celebrity gossip) politely in 1–2 short sentences.`,
      `LANGUAGE RULE: Default UI language is ${langMeta.aiName}. Reply in the EXACT language the user wrote in (or ${langMeta.aiName} if ambiguous). Supported languages include English, Indonesian, Chinese, Vietnamese, Thai, Russian, and Spanish.`,
      `Keep replies crisp, high-signal, and easy to read (2 to 4 clear sentences, max ~460 chars) so your 3D lip-sync and analysis both feel sharp.`,
      `Return ONLY valid JSON matching: {"reply": string, "mood": "CHILL"|"HYPED"|"FOCUSED"|"RADIANT", "suggestedAnimation": "idle"|"wave_goodbye_01"|"dance_01"|"jump", "iqResonanceDelta": integer 2..10, "diaryNote": short 1-sentence memory note}.`,
    ].join(" ");

    const userPrompt = [
      `Companion status: Level ${level}, Mood ${comp.mood || "CHILL"}, Streak ${comp.streakDays || 1}d, Preferred UI language: ${langMeta.aiName}.`,
      cmcContext,
      newsContext,
      recentHistory ? `Recent chat:\n${recentHistory}` : "",
      `User says: "${cleanMessage}"`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const { data, meta } = await runAiJsonWithFailover<LofiChatCorePayload>({
      systemPrompt,
      userPrompt,
      byok: nftCheck.isAdmin ? body.byok : undefined,
      protectPaidServerKeys: false,
      maxTokens: 1400,
      validate: (parsed, rawText) => {
        const obj = (parsed && typeof parsed === "object"
          ? parsed
          : {}) as Record<string, unknown>;
        let replyCandidate = typeof obj.reply === "string" ? obj.reply.trim() : "";

        // Bulletproof recovery if an LLM truncates JSON mid-diaryNote: never leak raw {"reply":...} into chat!
        if (!replyCandidate && rawText) {
          const m = rawText.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)"/);
          if (m?.[1]) {
            try {
              replyCandidate = JSON.parse(`"${m[1]}"`);
            } catch {
              replyCandidate = m[1].replace(/\\n/g, " ").replace(/\\"/g, '"');
            }
          } else {
            replyCandidate = rawText
              .replace(/^```(?:json)?|```$/gi, "")
              .replace(/^\s*\{\s*"reply"\s*:\s*"?/i, "")
              .replace(/"\s*,\s*"mood"[\s\S]*$/i, "")
              .trim();
          }
        }
        if (!replyCandidate) throw new Error("Missing reply text");
        const reply = replyCandidate.slice(0, 620);

        const mood = VALID_MOODS.includes(obj.mood as LofiMood)
          ? (obj.mood as LofiMood)
          : "CHILL";
        const suggestedAnimation = VALID_ANIMS.includes(
          obj.suggestedAnimation as LofiAnimationClip
        )
          ? (obj.suggestedAnimation as LofiAnimationClip)
          : "wave_goodbye_01";
        const rawDelta = Number(obj.iqResonanceDelta ?? 5);
        const iqResonanceDelta = Number.isFinite(rawDelta)
          ? Math.max(2, Math.min(10, Math.round(rawDelta)))
          : 5;
        const diaryNote = String(
          obj.diaryNote || `Chatted about: ${cleanMessage.slice(0, 64)}`
        )
          .trim()
          .slice(0, 140);
        return { reply, mood, suggestedAnimation, iqResonanceDelta, diaryNote };
      },
      fallback: () =>
        buildLocalLofiChatFallback({
          message: cleanMessage,
          companionName,
          archetype,
          level,
        }),
    });

    // Strictly hide provider exhaustion alerts & internal attempts from non-owner wallets
    const safeMeta = nftCheck.isAdmin
      ? meta
      : {
          provider: meta.provider,
          model: meta.model,
          latencyMs: meta.latencyMs,
          attempts: [],
        };

    const response: ChatApiResponse = {
      ...data,
      meta: safeMeta,
      quota: rate.quota,
    };

    return NextResponse.json(response);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI chat error" },
      { status: 500 }
    );
  }
}
