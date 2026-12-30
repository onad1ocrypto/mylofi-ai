import { NextResponse } from "next/server";
import type { ByokOverrides, StarterArchetypeId } from "@/lib/types";
import { UI_STRINGS, isValidLanguage, type AppLanguage } from "@/lib/i18n";
import { isAdminWallet } from "@/lib/sui-config";
import { isValidSuiAddress, verifyOwnedLofiNft } from "@/lib/sui-nft-verify";

// Server-side LRU cache for repeated greetings/phrases so playback is instant & saves quota
const ttsCache = new Map<
  string,
  { bytes: Uint8Array; contentType: string; provider: string; voice: string }
>();
const MAX_CACHE_ENTRIES = 64;

// Lightweight per-wallet daily TTS limiter (30 custom voices/day for NFT holders; Owner unlimited)
const DAILY_TTS_LIMIT = 30;
const ttsDailyUsage = new Map<string, { day: string; count: number }>();

function getUtcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function consumeDailyTtsQuota(walletKey: string): { allowed: boolean; remaining: number } {
  const day = getUtcDayKey();
  const prev = ttsDailyUsage.get(walletKey);
  if (!prev || prev.day !== day) {
    ttsDailyUsage.set(walletKey, { day, count: 1 });
    return { allowed: true, remaining: DAILY_TTS_LIMIT - 1 };
  }
  if (prev.count >= DAILY_TTS_LIMIT) {
    return { allowed: false, remaining: 0 };
  }
  prev.count += 1;
  return { allowed: true, remaining: Math.max(0, DAILY_TTS_LIMIT - prev.count) };
}

function setCache(
  key: string,
  val: { bytes: Uint8Array; contentType: string; provider: string; voice: string }
) {
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = ttsCache.keys().next().value;
    if (oldest) ttsCache.delete(oldest);
  }
  ttsCache.set(key, val);
}

/**
 * Wraps raw 16-bit signed little-endian mono PCM bytes (default 24kHz from Gemini TTS)
 * into a standard RIFF/WAVE container playable natively by every browser.
 */
function wrapPcm16AsWav(pcm: Uint8Array, sampleRate = 24000, channels = 1): Uint8Array {
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;
  const wav = new Uint8Array(44 + pcm.length);
  const view = new DataView(wav.buffer);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) wav[off + i] = s.charCodeAt(i);
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcm.length, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // BitsPerSample
  writeStr(36, "data");
  view.setUint32(40, pcm.length, true);
  wav.set(pcm, 44);
  return wav;
}

function parseSampleRateFromMime(mime: string): number {
  const m = /rate=(\d+)/i.exec(mime);
  if (m) {
    const r = Number(m[1]);
    if (r >= 8000 && r <= 96000) return r;
  }
  return 24000;
}

function sanitizeSpeechText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[*_`~#<>]/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

// Built-in localized starter greetings (cached & safe for instant visitor/judge HI preview)
const BUILTIN_GREETING_SET: Set<string> = (() => {
  const s = new Set<string>();
  for (const langStrings of Object.values(UI_STRINGS)) {
    for (const line of Object.values(langStrings.starterGreetings)) {
      s.add(sanitizeSpeechText(line).toLowerCase());
    }
  }
  return s;
})();

function pickVoices(_archetype: StarterArchetypeId): {
  geminiVoice: string;
  xaiVoice: string;
  groqVoice: string;
} {
  // User-approved primary voice #1: Puck (chill, warm, natural across EN/ID/multilingual)
  // xAI Grok TTS failover: leo (warm, relaxed male voice across 20+ languages)
  return {
    geminiVoice: process.env.GEMINI_TTS_VOICE?.trim() || "Puck",
    xaiVoice: process.env.XAI_TTS_VOICE?.trim() || "leo",
    groqVoice: "troy",
  };
}

async function synthesizeWithGeminiTts(params: {
  apiKey: string;
  text: string;
  voiceName: string;
}): Promise<{ bytes: Uint8Array; contentType: string; model: string }> {
  const candidateModels = [
    process.env.GEMINI_TTS_MODEL?.trim(),
    "gemini-3.8-flash-lite-tts",
    "gemini-3.8-flash-tts",
    "gemini-3.1-flash-tts-preview",
    "gemini-2.5-flash-preview-tts",
  ].filter((m): m is string => Boolean(m));

  const uniqueModels = Array.from(new Set(candidateModels));
  let lastErr = "Gemini TTS failed";

  for (const modelId of uniqueModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelId
    )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: params.text }],
            },
          ],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: params.voiceName,
                },
              },
            },
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        lastErr = `Gemini ${modelId} HTTP ${res.status}: ${errText.slice(0, 140)}`;
        if (res.status === 404 || res.status === 400 || res.status === 503) {
          continue;
        }
        throw new Error(lastErr);
      }

      const json = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              inlineData?: { mimeType?: string; data?: string };
              inline_data?: { mime_type?: string; data?: string };
            }>;
          };
        }>;
      };

      const parts = json.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find(
        (p) => p.inlineData?.data || p.inline_data?.data
      );
      const b64 = audioPart?.inlineData?.data || audioPart?.inline_data?.data;
      const mime =
        audioPart?.inlineData?.mimeType ||
        audioPart?.inline_data?.mime_type ||
        "audio/L16;rate=24000";

      if (!b64) {
        lastErr = `Gemini ${modelId} returned no inline audio data`;
        continue;
      }

      const raw = new Uint8Array(Buffer.from(b64, "base64"));
      if (raw.length < 100) {
        lastErr = `Gemini ${modelId} returned empty audio buffer`;
        continue;
      }

      const isPcm = /pcm|l16/i.test(mime) && !/wav/i.test(mime);
      if (isPcm) {
        const sr = parseSampleRateFromMime(mime);
        return {
          bytes: wrapPcm16AsWav(raw, sr, 1),
          contentType: "audio/wav",
          model: modelId,
        };
      }

      return {
        bytes: raw,
        contentType: mime.split(";")[0] || "audio/wav",
        model: modelId,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(lastErr);
}

/**
 * xAI Grok TTS (/v1/tts) — $15 / 1M chars, 20+ languages (EN, ID, ZH, VI, TH, RU, ES).
 * Used as automatic failover whenever Gemini Free TTS is rate-limited or unavailable.
 */
async function synthesizeWithXaiGrokTts(params: {
  apiKey: string;
  text: string;
  voiceId: string;
  language: AppLanguage;
}): Promise<{ bytes: Uint8Array; contentType: string; model: string }> {
  const configuredBase = (process.env.XAI_BASE_URL || "https://api.x.ai/v1").replace(
    /\/+$/,
    ""
  );
  const endpoints = Array.from(
    new Set([`${configuredBase}/tts`, "https://api.x.ai/v1/tts"])
  );

  let lastErr = "xAI Grok TTS failed";
  for (const url of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${params.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          text: params.text,
          voice_id: params.voiceId,
          language: params.language,
          output_format: {
            codec: "mp3",
            sample_rate: 24000,
            bit_rate: 128000,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        lastErr = `xAI TTS HTTP ${res.status}: ${errText.slice(0, 140)}`;
        continue;
      }

      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.length < 100) {
        lastErr = "Empty xAI Grok TTS audio buffer";
        continue;
      }
      return {
        bytes: buf,
        contentType: res.headers.get("content-type") || "audio/mpeg",
        model: "grok-tts",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(lastErr);
}

async function synthesizeWithGroqOrpheus(params: {
  apiKey: string;
  text: string;
  voice: string;
}): Promise<{ bytes: Uint8Array; contentType: string; model: string }> {
  const base = (process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1").replace(
    /\/+$/,
    ""
  );
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const model = process.env.GROQ_TTS_MODEL?.trim() || "canopylabs/orpheus-v1-english";
    const res = await fetch(`${base}/audio/speech`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        voice: params.voice,
        input: `[cheerful] ${params.text.slice(0, 195)}`,
        response_format: "wav",
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Groq TTS HTTP ${res.status}: ${errText.slice(0, 140)}`);
    }

    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length < 100) throw new Error("Empty Groq audio buffer");
    return {
      bytes: buf,
      contentType: res.headers.get("content-type") || "audio/wav",
      model,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function synthesizeWithElevenLabs(params: {
  apiKey: string;
  text: string;
}): Promise<{ bytes: Uint8Array; contentType: string; model: string }> {
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || "TX3LPaxmHKxFdv7VOQHJ";
  const modelId = process.env.ELEVENLABS_MODEL?.trim() || "eleven_flash_v2_5";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": params.apiKey,
          Accept: "audio/mpeg",
        },
        signal: controller.signal,
        body: JSON.stringify({
          text: params.text,
          model_id: modelId,
          voice_settings: { stability: 0.52, similarity_boost: 0.78 },
        }),
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`ElevenLabs HTTP ${res.status}: ${errText.slice(0, 140)}`);
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length < 100) throw new Error("Empty ElevenLabs audio buffer");
    return { bytes: buf, contentType: "audio/mpeg", model: modelId };
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      archetype?: StarterArchetypeId;
      walletAddress?: string;
      language?: string;
      byok?: ByokOverrides;
    };

    const text = sanitizeSpeechText(body.text || "");
    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const archetype: StarterArchetypeId =
      body.archetype === 1 || body.archetype === 2 ? body.archetype : 0;
    const language: AppLanguage = isValidLanguage(body.language)
      ? body.language
      : "en";
    const { geminiVoice, xaiVoice, groqVoice } = pickVoices(archetype);

    const isBuiltinGreeting = BUILTIN_GREETING_SET.has(text.toLowerCase());
    const wallet = body.walletAddress?.trim() || "";
    const isAdmin = isAdminWallet(wallet);

    // Protect server TTS quota: built-in starter greetings are cached & open for instant HI preview,
    // while arbitrary custom text requires an Owner wallet or verified Sui Yeti NFT holder (30/day).
    if (!isBuiltinGreeting && !isAdmin) {
      if (!isValidSuiAddress(wallet)) {
        return NextResponse.json(
          { error: "Connect your Sui Wallet and mint a Yeti NFT to use custom AI voice." },
          { status: 403 }
        );
      }
      const nftCheck = await verifyOwnedLofiNft(wallet);
      if (!nftCheck.ok) {
        return NextResponse.json(
          { error: "Mint your Yeti NFT on Sui Testnet to unlock custom AI voice." },
          { status: 403 }
        );
      }
    }

    const cacheKey = `${language}:${geminiVoice}:${text.toLowerCase()}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      return new NextResponse(Buffer.from(cached.bytes), {
        status: 200,
        headers: {
          "Content-Type": cached.contentType,
          "Cache-Control": "public, max-age=3600",
          "X-TTS-Provider": cached.provider,
          "X-TTS-Voice": cached.voice,
          "X-TTS-Cache": "HIT",
        },
      });
    }

    // Apply 30/day TTS budget only on cache misses for non-owner custom replies
    if (!isBuiltinGreeting && !isAdmin) {
      const q = consumeDailyTtsQuota(wallet.toLowerCase());
      if (!q.allowed) {
        return NextResponse.json(
          { error: "Daily voice limit reached (30/day). Text chat remains available!" },
          { status: 429 }
        );
      }
    }

    const errors: string[] = [];

    // 1. Optional ElevenLabs if explicitly configured
    const elevenKey = (process.env.ELEVENLABS_API_KEY || "").trim();
    if (elevenKey) {
      try {
        const out = await synthesizeWithElevenLabs({ apiKey: elevenKey, text });
        setCache(cacheKey, {
          bytes: out.bytes,
          contentType: out.contentType,
          provider: `elevenlabs:${out.model}`,
          voice: "elevenlabs",
        });
        return new NextResponse(Buffer.from(out.bytes), {
          status: 200,
          headers: {
            "Content-Type": out.contentType,
            "X-TTS-Provider": `elevenlabs:${out.model}`,
            "X-TTS-Voice": "elevenlabs",
          },
        });
      } catch (e) {
        errors.push(e instanceof Error ? e.message : "ElevenLabs failed");
      }
    }

    // 2. Primary FREE Neural Multilingual TTS ($0): Google Gemini TTS (Puck)
    const geminiKey = (
      body.byok?.geminiApiKey ||
      process.env.GEMINI_API_KEY ||
      ""
    ).trim();
    if (geminiKey) {
      try {
        const out = await synthesizeWithGeminiTts({
          apiKey: geminiKey,
          text,
          voiceName: geminiVoice,
        });
        setCache(cacheKey, {
          bytes: out.bytes,
          contentType: out.contentType,
          provider: `gemini:${out.model}`,
          voice: geminiVoice,
        });
        return new NextResponse(Buffer.from(out.bytes), {
          status: 200,
          headers: {
            "Content-Type": out.contentType,
            "X-TTS-Provider": `gemini:${out.model}`,
            "X-TTS-Voice": geminiVoice,
          },
        });
      } catch (e) {
        errors.push(e instanceof Error ? e.message : "Gemini TTS failed");
      }
    }

    // 3. Low-Cost Multilingual Failover ($15 / 1M chars, 20+ languages): xAI Grok TTS (leo)
    const xaiKey = (
      body.byok?.xaiApiKey ||
      process.env.XAI_API_KEY ||
      ""
    ).trim();
    if (xaiKey) {
      try {
        const out = await synthesizeWithXaiGrokTts({
          apiKey: xaiKey,
          text,
          voiceId: xaiVoice,
          language,
        });
        setCache(cacheKey, {
          bytes: out.bytes,
          contentType: out.contentType,
          provider: `xai:${out.model}`,
          voice: xaiVoice,
        });
        return new NextResponse(Buffer.from(out.bytes), {
          status: 200,
          headers: {
            "Content-Type": out.contentType,
            "X-TTS-Provider": `xai:${out.model}`,
            "X-TTS-Voice": xaiVoice,
          },
        });
      } catch (e) {
        errors.push(e instanceof Error ? e.message : "xAI Grok TTS failed");
      }
    }

    // 4. Final Fallback (English): Groq Canopy Labs Orpheus
    const groqKey = (
      body.byok?.groqApiKey ||
      process.env.GROQ_API_KEY ||
      ""
    ).trim();
    if (groqKey && language === "en") {
      try {
        const out = await synthesizeWithGroqOrpheus({
          apiKey: groqKey,
          text,
          voice: groqVoice,
        });
        setCache(cacheKey, {
          bytes: out.bytes,
          contentType: out.contentType,
          provider: `groq:${out.model}`,
          voice: groqVoice,
        });
        return new NextResponse(Buffer.from(out.bytes), {
          status: 200,
          headers: {
            "Content-Type": out.contentType,
            "X-TTS-Provider": `groq:${out.model}`,
            "X-TTS-Voice": groqVoice,
          },
        });
      } catch (e) {
        errors.push(e instanceof Error ? e.message : "Groq TTS failed");
      }
    }

    return NextResponse.json(
      {
        error: "No neural TTS provider succeeded",
        details: errors,
      },
      { status: 503 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "TTS error" },
      { status: 500 }
    );
  }
}
