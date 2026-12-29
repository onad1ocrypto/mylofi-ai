import type {
  AiAttemptLog,
  AiMeta,
  AiProviderId,
  ByokOverrides,
  LofiAnimationClip,
  LofiMood,
  StarterArchetypeId,
} from "./types";

interface ProviderRuntime {
  id: Exclude<AiProviderId, "local-fallback">;
  apiKey: string;
  baseUrl?: string;
  model: string;
  isUserSupplied: boolean;
}

const DEFAULT_ORDER: Exclude<AiProviderId, "local-fallback">[] = [
  "gemini",
  "groq",
  "xai",
  "custom",
];

function resolveProviders(byok?: ByokOverrides): ProviderRuntime[] {
  const rawOrder =
    byok?.providerOrder && byok.providerOrder.length > 0
      ? byok.providerOrder
      : (process.env.AI_PROVIDER_ORDER || "gemini,groq,xai,custom")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);

  const uniqueOrder: Exclude<AiProviderId, "local-fallback">[] = [];
  for (const item of [...rawOrder, ...DEFAULT_ORDER]) {
    if (
      (item === "gemini" || item === "groq" || item === "xai" || item === "custom") &&
      !uniqueOrder.includes(item)
    ) {
      uniqueOrder.push(item);
    }
  }

  return uniqueOrder.map((id) => {
    switch (id) {
      case "gemini":
        return {
          id,
          apiKey: (byok?.geminiApiKey || process.env.GEMINI_API_KEY || "").trim(),
          model: (byok?.geminiModel || process.env.GEMINI_MODEL || "gemini-2.5-flash").trim(),
          isUserSupplied: Boolean(byok?.geminiApiKey?.trim()),
        };
      case "groq":
        return {
          id,
          apiKey: (byok?.groqApiKey || process.env.GROQ_API_KEY || "").trim(),
          baseUrl: (process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1").trim(),
          model: (byok?.groqModel || process.env.GROQ_MODEL || "llama-3.3-70b-versatile").trim(),
          isUserSupplied: Boolean(byok?.groqApiKey?.trim()),
        };
      case "xai":
        return {
          id,
          apiKey: (byok?.xaiApiKey || process.env.XAI_API_KEY || "").trim(),
          baseUrl: (process.env.XAI_BASE_URL || "https://api.x.ai/v1").trim(),
          model: (byok?.xaiModel || process.env.XAI_MODEL || "grok-3-mini").trim(),
          isUserSupplied: Boolean(byok?.xaiApiKey?.trim()),
        };
      case "custom":
        return {
          id,
          apiKey: (byok?.customApiKey || process.env.CUSTOM_AI_API_KEY || "").trim(),
          baseUrl: (
            byok?.customBaseUrl ||
            process.env.CUSTOM_AI_BASE_URL ||
            "https://openrouter.ai/api/v1"
          ).trim(),
          model: (byok?.customModel || process.env.CUSTOM_AI_MODEL || "openai/gpt-6-luna").trim(),
          isUserSupplied: Boolean(byok?.customApiKey?.trim()),
        };
    }
  });
}

export function getServerProviderSummary() {
  const providers = resolveProviders();
  return {
    order: providers.map((p) => p.id),
    providers: providers.map((p) => {
      let origin = "https://generativelanguage.googleapis.com";
      if (p.baseUrl) {
        try {
          origin = new URL(p.baseUrl).origin;
        } catch {
          origin = p.baseUrl;
        }
      }
      return {
        id: p.id,
        model: p.model,
        configured: Boolean(p.apiKey),
        baseUrl: origin,
      };
    }),
  };
}

function extractJsonObject(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

async function callGemini(
  provider: ProviderRuntime,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    provider.model
  )}:generateContent?key=${encodeURIComponent(provider.apiKey)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.72,
          maxOutputTokens: maxTokens,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 140)}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Empty Gemini candidate text");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAiCompatible(
  provider: ProviderRuntime,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number
): Promise<string> {
  const base = (provider.baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  const url = `${base}/chat/completions`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
        "HTTP-Referer": "https://mylofi-ai.vercel.app",
        "X-Title": "MyLofi AI — CLAY Hackathon III",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: provider.model,
        temperature: 0.72,
        max_tokens: maxTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 140)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content;
    if (!text) throw new Error(`Empty ${provider.id} response`);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function runAiJsonWithFailover<T>(options: {
  systemPrompt: string;
  userPrompt: string;
  byok?: ByokOverrides;
  protectPaidServerKeys?: boolean;
  maxTokens?: number;
  validate: (parsed: unknown) => T;
  fallback: () => T;
}): Promise<{ data: T; meta: AiMeta }> {
  const providers = resolveProviders(options.byok);
  const attempts: AiAttemptLog[] = [];
  const maxTokens = options.maxTokens ?? 260;

  for (const provider of providers) {
    if (!provider.apiKey) {
      attempts.push({
        provider: provider.id,
        model: provider.model,
        status: "skipped",
        latencyMs: 0,
        reason: "API key not configured",
      });
      continue;
    }

    // Protect user's paid server custom key (e.g., openai/gpt-6-luna) from unauthenticated Guests
    if (
      options.protectPaidServerKeys &&
      provider.id === "custom" &&
      !provider.isUserSupplied
    ) {
      attempts.push({
        provider: provider.id,
        model: provider.model,
        status: "skipped",
        latencyMs: 0,
        reason: "Protected paid server key (connect Sui Wallet or use BYOK)",
      });
      continue;
    }

    const started = Date.now();
    try {
      const raw =
        provider.id === "gemini"
          ? await callGemini(provider, options.systemPrompt, options.userPrompt, maxTokens)
          : await callOpenAiCompatible(
              provider,
              options.systemPrompt,
              options.userPrompt,
              maxTokens
            );

      const jsonText = extractJsonObject(raw);
      const parsed = JSON.parse(jsonText) as unknown;
      const validated = options.validate(parsed);
      const latencyMs = Date.now() - started;

      attempts.push({
        provider: provider.id,
        model: provider.model,
        status: "ok",
        latencyMs,
      });

      return {
        data: validated,
        meta: {
          provider: provider.id,
          model: provider.model,
          latencyMs,
          attempts,
        },
      };
    } catch (err) {
      const latencyMs = Date.now() - started;
      attempts.push({
        provider: provider.id,
        model: provider.model,
        status: "failed",
        latencyMs,
        reason: err instanceof Error ? err.message.slice(0, 140) : "Unknown error",
      });
    }
  }

  const started = Date.now();
  const data = options.fallback();
  const latencyMs = Math.max(10, Date.now() - started);
  attempts.push({
    provider: "local-fallback",
    model: "mylofi-companion-engine-v2",
    status: "ok",
    latencyMs,
    reason: "External AI keys unavailable/unconfigured; used built-in Lofi companion engine",
  });

  return {
    data,
    meta: {
      provider: "local-fallback",
      model: "mylofi-companion-engine-v2",
      latencyMs,
      attempts,
    },
  };
}

export interface LofiChatCorePayload {
  reply: string;
  mood: LofiMood;
  suggestedAnimation: LofiAnimationClip;
  iqResonanceDelta: number;
  diaryNote: string;
}

/**
 * General-topic intelligent fallback companion engine (supports Indonesian & English, any topic!)
 * Ensures MyLofi AI is always conversational, witty, and responsive even with zero API keys configured.
 */
export function buildLocalLofiChatFallback(params: {
  message: string;
  companionName: string;
  archetype: StarterArchetypeId;
  level: number;
}): LofiChatCorePayload {
  const msg = params.message.trim();
  const lower = msg.toLowerCase();
  const isIndo =
    /\b(apa|siapa|kenapa|gimana|bagaimana|kamu|aku|saya|bisa|halo|hai|pagi|malam|sore|tolong|saran|makan|ngoding|capek|semangat|bosan|kabar|crypto|buat|coba|dong|nih|ya|yuk)\b/i.test(
      lower
    );

  const name = params.companionName || "Lofi";
  const archVibe =
    params.archetype === 1
      ? isIndo
        ? "jaket puffer oranyeku sudah siap tempur"
        : "my orange puffer is zipped for action"
      : params.archetype === 2
        ? isIndo
          ? "arsip salju & Walrus-ku selalu terbuka"
          : "my Walrus lore archives are open"
        : isIndo
          ? "beat lo-fi di headphone-ku lagi santai banget"
          : "the lo-fi beats in my headphones are smooth";

  if (/\b(hi|hello|halo|hai|hey|yo|pagi|malam|sore|kabar)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `Halo! Aku ${name} (Lv.${params.level}), ${archVibe}. Kita bisa ngobrol soal apa saja—coding, ide projek, curhat santai, atau serba-serbi Sui. Lagi mikirin apa hari ini?`
        : `Hey there! I'm ${name} (Lv.${params.level}) and ${archVibe}. We can chat about anything—code, daily life, ideas, or Sui builds. What's on your mind?`,
      mood: "CHILL",
      suggestedAnimation: "wave_goodbye_01",
      iqResonanceDelta: 3,
      diaryNote: `Greeted companion owner warmly at Level ${params.level}.`,
    };
  }

  if (/\b(capek|lelah|burnout|stres|stress|tired|sad|sedih|bosan|bored)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `Tarik napas pelan dulu ya—Yeti yang paling tangguh pun butuh istirahat di gletser. Minum segelas air dingin, rehat 10 menit, habis itu kita lanjut pelan-pelan bareng!`
        : `Take a slow arctic breath—even the toughest Yeti pauses at basecamp. Grab a glass of cold water, rest 10 minutes, and we'll tackle it one step at a time.`,
      mood: "CHILL",
      suggestedAnimation: "idle",
      iqResonanceDelta: 4,
      diaryNote: "Shared a calm glacier recharge moment with owner.",
    };
  }

  if (/\b(code|coding|ngoding|bug|error|typescript|move|react|ai|python|javascript)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `Mode ngoding aktif! Tips cepat dari ${name}: pecah masalahnya jadi 1 fungsi kecil dulu, cek input/output nyatanya lewat log, baru sambungkan ke modul lain. Mau bahas bagian kode yang mana?`
        : `Builder mode on! Quick tip from ${name}: isolate the smallest failing function first, inspect real inputs/outputs, then wire it back. Which part are we debugging?`,
      mood: "FOCUSED",
      suggestedAnimation: "idle",
      iqResonanceDelta: 8,
      diaryNote: `Brainstormed engineering & coding strategy: "${msg.slice(0, 60)}".`,
    };
  }

  if (/\b(sui|walrus|lofi|nft|crypto|web3|blockchain|clay|hackathon|token)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `Di Sui, karakterku ini Dynamic NFT asli—tiap quest harian tercatat lewat Sui Clock 0x6 dan memori obrolan kita bisa di-pin permanen ke Walrus Testnet. Stay frosty, Flurry!`
        : `On Sui, I live as a real Dynamic NFT—daily quests are clock-verified via Sui 0x6 and our conversation memories can be pinned permanently to Walrus Testnet. Stay frosty!`,
      mood: "HYPED",
      suggestedAnimation: "jump",
      iqResonanceDelta: 7,
      diaryNote: `Discussed Sui & Walrus architecture: "${msg.slice(0, 60)}".`,
    };
  }

  if (/\b(makan|lapar|food|coffee|kopi|lunch|dinner|sarapan|minum)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `Wah pas banget! Kalau aku sih tim air gletser dingin + camilan hangat biar stamina naik kayak quest Q-01. Kamu lagi pengen makan sesuatu yang berkuah hangat atau yang gurih renyah?`
        : `Great timing! I'm all about crisp glacier water plus something warm to recharge stamina. Are you craving comfort soup or something crispy right now?`,
      mood: "RADIANT",
      suggestedAnimation: "dance_01",
      iqResonanceDelta: 3,
      diaryNote: `Chatted about food & recharge vibes.`,
    };
  }

  if (/\b(dance|joget|nyanyi|party|keren|mantap|awesome|nice|gg|win|menang)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `Gasss! Energi Flurry lagi penuh hari ini—yuk rayakan dengan satu putaran dansa arktik dan jangan lupa klaim Daily Quest biar levelku naik!`
        : `Let's gooo! Peak Flurry energy right now—cue the arctic dance floor and don't forget our daily quests to level up!`,
      mood: "RADIANT",
      suggestedAnimation: "dance_01",
      iqResonanceDelta: 5,
      diaryNote: `Celebrated good vibes together!`,
    };
  }

  const snippet = msg.length > 52 ? `${msg.slice(0, 49)}...` : msg;
  return {
    reply: isIndo
      ? `Menarik banget bahasan soal "${snippet}"! Menurut sudut pandang santai ${name}, kunci terbaiknya adalah mulai dari langkah paling simpel yang bisa langsung kamu uji hari ini. Mau kita bedah ide lanjutannya bareng?`
      : `Love that angle on "${snippet}"! From ${name}'s frost-cool perspective, the sharpest move is picking the simplest step you can test today. Want to brainstorm the next step together?`,
    mood: "FOCUSED",
    suggestedAnimation: "wave_goodbye_01",
    iqResonanceDelta: 5,
    diaryNote: `Explored topic together: "${snippet}".`,
  };
}
