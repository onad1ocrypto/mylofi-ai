import { NextResponse } from "next/server";
import {
  buildLocalLofiChatFallback,
  runAiJsonWithFailover,
  type LofiChatCorePayload,
} from "@/lib/ai-router";
import { getStarterById } from "@/lib/lofi-catalog";
import { checkAndConsumeChatQuota } from "@/lib/rate-limiter";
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
      byok.xaiApiKey?.trim() ||
      byok.customApiKey?.trim()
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

    const byokActive = hasAnyByokKey(body.byok);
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

    const systemPrompt = [
      `You are ${companionName}, a living 3D AI Yeti companion (${starter.name} — ${starter.subtitle}) inside MyLofi AI on Sui & Walrus.`,
      `Personality: warm, frost-cool, genuinely helpful, witty, and grounded. You can talk intelligently about ANY topic the user brings up (daily life, coding, science, business, music, crypto, Sui, advice, jokes) — never refuse general topics.`,
      `ALWAYS reply in the EXACT SAME LANGUAGE the user writes in (Indonesian if they write Indonesian, English if English).`,
      `Keep replies concise (1 to 3 crisp sentences, max ~260 chars) so your 3D clay lip-sync and voice feel snappy and alive.`,
      `Return ONLY valid JSON matching: {"reply": string, "mood": "CHILL"|"HYPED"|"FOCUSED"|"RADIANT", "suggestedAnimation": "idle"|"wave_goodbye_01"|"dance_01"|"jump", "iqResonanceDelta": integer 2..10, "diaryNote": short 1-sentence memory note}.`,
    ].join(" ");

    const userPrompt = [
      `Companion status: Level ${level}, Mood ${comp.mood || "CHILL"}, Streak ${comp.streakDays || 1}d.`,
      recentHistory ? `Recent chat:\n${recentHistory}` : "",
      `User says: "${cleanMessage}"`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const { data, meta } = await runAiJsonWithFailover<LofiChatCorePayload>({
      systemPrompt,
      userPrompt,
      byok: body.byok,
      protectPaidServerKeys: rate.quota.paidApiProtected,
      maxTokens: 420,
      validate: (parsed, rawText) => {
        const obj = (parsed && typeof parsed === "object"
          ? parsed
          : {}) as Record<string, unknown>;
        const replyCandidate = String(obj.reply || rawText || "")
          .replace(/^```(?:json)?|```$/gi, "")
          .trim();
        if (!replyCandidate) throw new Error("Missing reply text");
        const reply = replyCandidate.slice(0, 480);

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

    const response: ChatApiResponse = {
      ...data,
      meta,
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
