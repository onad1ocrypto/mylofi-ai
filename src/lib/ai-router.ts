import type {
  AiAttemptLog,
  AiMeta,
  AiProviderId,
  ByokOverrides,
  LofiAnimationClip,
  LofiMood,
  StarterArchetypeId,
} from "./types";

export interface ProviderRuntime {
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

// In-memory cooldown circuit breaker for quota-exhausted (429 / 402) server providers
const COOLDOWN_MS = 60_000;
const providerCooldownUntil = new Map<string, { until: number; reason: string }>();

function cooldownKey(p: ProviderRuntime): string {
  return `${p.id}:${p.isUserSupplied ? "byok" : "server"}:${p.model}`;
}

function getActiveCooldown(p: ProviderRuntime): { remainingSec: number; reason: string } | null {
  const rec = providerCooldownUntil.get(cooldownKey(p));
  if (!rec) return null;
  const rem = rec.until - Date.now();
  if (rem <= 0) {
    providerCooldownUntil.delete(cooldownKey(p));
    return null;
  }
  return { remainingSec: Math.ceil(rem / 1000), reason: rec.reason };
}

function markCooldownIfExhausted(p: ProviderRuntime, statusCode: number, reason: string) {
  if (statusCode === 429 || statusCode === 402 || statusCode === 503) {
    providerCooldownUntil.set(cooldownKey(p), {
      until: Date.now() + COOLDOWN_MS,
      reason: `HTTP ${statusCode}: ${reason.slice(0, 90)}`,
    });
  }
}

export function clearProviderCooldowns() {
  providerCooldownUntil.clear();
}

// In-memory cache of auto-discovered live Groq model ID when default returns 404
let discoveredGroqModel: string | null = null;

async function discoverActiveGroqModel(provider: ProviderRuntime): Promise<string | null> {
  if (discoveredGroqModel) return discoveredGroqModel;
  const base = (provider.baseUrl || "https://api.groq.com/openai/v1").replace(/\/+$/, "");
  const res = await fetch(`${base}/models`, {
    headers: { Authorization: `Bearer ${provider.apiKey}` },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data?: Array<{ id?: string; active?: boolean }> };
  const ids = (json.data || [])
    .filter((m) => m.id && m.active !== false)
    .map((m) => m.id as string)
    .filter(
      (id) =>
        !/whisper|tts|guard|safeguard|embed|vision-only|orpheus|playai|allam/i.test(id)
    );
  const preferred = [
    /llama-4-maverick/i,
    /llama-4-scout/i,
    /llama-3\.3-70b/i,
    /gpt-oss-120b/i,
    /gpt-oss-20b/i,
    /qwen3-32b/i,
    /llama-3\.1-8b-instant/i,
    /llama/i,
  ];
  for (const re of preferred) {
    const match = ids.find((id) => re.test(id));
    if (match) {
      discoveredGroqModel = match;
      return match;
    }
  }
  if (ids.length > 0) {
    discoveredGroqModel = ids[0];
    return ids[0];
  }
  return null;
}

export function resolveProviders(byok?: ByokOverrides): ProviderRuntime[] {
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
          model: (byok?.geminiModel || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim(),
          isUserSupplied: Boolean(byok?.geminiApiKey?.trim()),
        };
      case "groq":
        return {
          id,
          apiKey: (byok?.groqApiKey || process.env.GROQ_API_KEY || "").trim(),
          baseUrl: (process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1").trim(),
          model: (
            byok?.groqModel ||
            process.env.GROQ_MODEL ||
            discoveredGroqModel ||
            "llama-3.1-8b-instant"
          ).trim(),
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
      const cd = getActiveCooldown(p);
      return {
        id: p.id,
        model: p.model,
        configured: Boolean(p.apiKey),
        baseUrl: origin,
        cooldownSec: cd?.remainingSec || 0,
      };
    }),
  };
}

class ProviderHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(`HTTP ${status}: ${message}`);
    this.status = status;
  }
}

export function extractJsonObject(raw: string): string {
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

function extractOpenAiContent(json: Record<string, unknown>): string {
  const choices = json.choices as
    | Array<{
        message?: {
          content?: string | Array<{ type?: string; text?: string }>;
        };
      }>
    | undefined;
  const content = choices?.[0]?.message?.content;
  if (typeof content === "string" && content.trim()) {
    return content;
  }
  if (Array.isArray(content)) {
    const joined = content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
    if (joined) return joined;
  }
  if (typeof json.output_text === "string" && json.output_text.trim()) {
    return json.output_text;
  }
  return "";
}

async function callGemini(
  provider: ProviderRuntime,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number
): Promise<string> {
  const runReq = async (modelId: string, useJsonMime: boolean) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelId
    )}:generateContent?key=${encodeURIComponent(provider.apiKey)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    try {
      const generationConfig: Record<string, unknown> = {
        temperature: 0.72,
        maxOutputTokens: maxTokens,
      };
      if (useJsonMime) {
        generationConfig.responseMimeType = "application/json";
      }

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig,
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new ProviderHttpError(res.status, errText.slice(0, 160));
      }

      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("")
        .trim();
      if (!text) throw new Error("Empty Gemini candidate text");
      return text;
    } finally {
      clearTimeout(timer);
    }
  };

  // If configured Gemini model returns 404 (deprecated for new keys), automatically probe active Free Tier Flash models
  const candidateModels = Array.from(
    new Set([
      provider.model,
      "gemini-3.5-flash-lite",
      "gemini-3.8-flash",
      "gemini-3-flash-preview",
      "gemini-2.5-flash-lite",
    ])
  );

  let lastErr: unknown;
  for (const modelId of candidateModels) {
    try {
      const out = await runReq(modelId, true);
      provider.model = modelId;
      return out;
    } catch (err) {
      if (err instanceof ProviderHttpError && err.status === 400) {
        const out = await runReq(modelId, false);
        provider.model = modelId;
        return out;
      }
      if (err instanceof ProviderHttpError && (err.status === 404 || err.status === 503)) {
        lastErr = err;
        continue;
      }
      throw err;
    }
  }
  throw lastErr || new Error("No available Gemini model responded");
}

async function callOpenAiCompatible(
  provider: ProviderRuntime,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number
): Promise<string> {
  const base = (provider.baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  const url = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;

  const runReq = async (opts: {
    useJsonMode: boolean;
    useCompletionTokens: boolean;
    includeTemp: boolean;
  }) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const payload: Record<string, unknown> = {
        model: provider.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      };
      if (opts.includeTemp) payload.temperature = 0.72;
      if (opts.useCompletionTokens) {
        payload.max_completion_tokens = maxTokens;
      } else {
        payload.max_tokens = maxTokens;
      }
      if (opts.useJsonMode) {
        payload.response_format = { type: "json_object" };
      }

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${provider.apiKey}`,
          "HTTP-Referer": "https://mylofi-ai.vercel.app",
          "X-Title": "MyLofi AI - CLAY Hackathon III",
        },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new ProviderHttpError(res.status, errText.slice(0, 180));
      }

      const json = (await res.json()) as Record<string, unknown>;
      const text = extractOpenAiContent(json);
      if (!text) throw new Error(`Empty ${provider.id} response`);
      return text;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await runReq({
      useJsonMode: true,
      useCompletionTokens: false,
      includeTemp: true,
    });
  } catch (err) {
    // If Groq model ID rotated (HTTP 404), auto-discover an active chat model from /v1/models
    if (err instanceof ProviderHttpError && err.status === 404 && provider.id === "groq") {
      discoveredGroqModel = null;
      const activeId = await discoverActiveGroqModel(provider);
      if (activeId && activeId !== provider.model) {
        provider.model = activeId;
        return await runReq({
          useJsonMode: true,
          useCompletionTokens: false,
          includeTemp: true,
        });
      }
    }
    // Compatibility fallback for newer/custom models (e.g. openai/gpt-6-luna, reasoning proxies)
    // that reject response_format, max_tokens, or temperature with HTTP 400/422
    if (err instanceof ProviderHttpError && (err.status === 400 || err.status === 422)) {
      const msg = err.message.toLowerCase();
      return await runReq({
        useJsonMode: false,
        useCompletionTokens:
          msg.includes("max_completion_tokens") || msg.includes("unsupported_parameter"),
        includeTemp: !msg.includes("temperature"),
      });
    }
    throw err;
  }
}

async function invokeProvider(
  provider: ProviderRuntime,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number
): Promise<string> {
  return provider.id === "gemini"
    ? await callGemini(provider, systemPrompt, userPrompt, maxTokens)
    : await callOpenAiCompatible(provider, systemPrompt, userPrompt, maxTokens);
}

export async function runAiJsonWithFailover<T>(options: {
  systemPrompt: string;
  userPrompt: string;
  byok?: ByokOverrides;
  protectPaidServerKeys?: boolean;
  maxTokens?: number;
  validate: (parsed: unknown, rawText: string) => T;
  fallback: () => T;
}): Promise<{ data: T; meta: AiMeta }> {
  const providers = resolveProviders(options.byok);
  const attempts: AiAttemptLog[] = [];
  const maxTokens = options.maxTokens ?? 420;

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

    // Skip temporarily exhausted provider (429/402 cooldown circuit breaker) for instant failover
    const activeCd = getActiveCooldown(provider);
    if (activeCd) {
      attempts.push({
        provider: provider.id,
        model: provider.model,
        status: "skipped",
        latencyMs: 0,
        reason: `Cooldown ${activeCd.remainingSec}s (${activeCd.reason})`,
      });
      continue;
    }

    const started = Date.now();
    try {
      const raw = await invokeProvider(
        provider,
        options.systemPrompt,
        options.userPrompt,
        maxTokens
      );

      let parsed: unknown = null;
      try {
        parsed = JSON.parse(extractJsonObject(raw));
      } catch {
        // Let validate() recover cleanly from plain-text LLM replies without wasting a valid response!
        parsed = { reply: raw.trim() };
      }

      const validated = options.validate(parsed, raw);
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
      const errMsg = err instanceof Error ? err.message : "Unknown error";
      if (err instanceof ProviderHttpError) {
        markCooldownIfExhausted(provider, err.status, errMsg);
      }
      attempts.push({
        provider: provider.id,
        model: provider.model,
        status: "failed",
        latencyMs,
        reason: errMsg.slice(0, 150),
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

export interface ProviderHealthCheck {
  id: Exclude<AiProviderId, "local-fallback">;
  model: string;
  baseUrl: string;
  configured: boolean;
  source: "byok" | "server" | "none";
  status: "ok" | "unconfigured" | "quota_exhausted" | "auth_error" | "failed";
  latencyMs: number;
  sampleReply?: string;
  error?: string;
}

/**
 * Live diagnostics: pings each configured provider individually with a tiny ~20-token test
 * and clears stale cooldowns on success. Never leaks API keys.
 */
export async function testAllConfiguredProviders(
  byok?: ByokOverrides
): Promise<ProviderHealthCheck[]> {
  clearProviderCooldowns();
  const providers = resolveProviders(byok);

  const checks = await Promise.all(
    providers.map(async (p): Promise<ProviderHealthCheck> => {
      const origin = p.baseUrl
        ? (() => {
            try {
              return new URL(p.baseUrl).origin;
            } catch {
              return p.baseUrl;
            }
          })()
        : "https://generativelanguage.googleapis.com";

      if (!p.apiKey) {
        return {
          id: p.id,
          model: p.model,
          baseUrl: origin,
          configured: false,
          source: "none",
          status: "unconfigured",
          latencyMs: 0,
        };
      }

      const started = Date.now();
      try {
        const raw = await invokeProvider(
          p,
          'Reply ONLY with JSON: {"reply":"Stay frosty!"}',
          "Ping check. Respond concisely.",
          64
        );
        const latencyMs = Date.now() - started;
        let sample = raw.trim().slice(0, 80);
        try {
          const obj = JSON.parse(extractJsonObject(raw)) as { reply?: string };
          if (obj.reply) sample = String(obj.reply).slice(0, 80);
        } catch {
          // keep trimmed text
        }
        return {
          id: p.id,
          model: p.model,
          baseUrl: origin,
          configured: true,
          source: p.isUserSupplied ? "byok" : "server",
          status: "ok",
          latencyMs,
          sampleReply: sample,
        };
      } catch (err) {
        const latencyMs = Date.now() - started;
        const msg = err instanceof Error ? err.message : "Unknown error";
        const statusCode = err instanceof ProviderHttpError ? err.status : 0;
        const status: ProviderHealthCheck["status"] =
          statusCode === 429 || statusCode === 402
            ? "quota_exhausted"
            : statusCode === 401 || statusCode === 403
              ? "auth_error"
              : "failed";
        return {
          id: p.id,
          model: p.model,
          baseUrl: origin,
          configured: true,
          source: p.isUserSupplied ? "byok" : "server",
          status,
          latencyMs,
          error: msg.slice(0, 140),
        };
      }
    })
  );

  return checks;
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
