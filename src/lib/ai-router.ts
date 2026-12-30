import type {
  AiAttemptLog,
  AiMeta,
  AiProviderId,
  ByokOverrides,
  LofiAnimationClip,
  LofiMood,
  ProviderQuotaAlert,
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
  "freeai",
  "xai",
  "custom",
  "custom2",
  "powertokens",
];

// In-memory cooldown circuit breaker + owner-only quota exhaustion tracker (429 / 402)
const COOLDOWN_MS = 60_000;
const ALERT_TTL_MS = 30 * 60 * 1000;
const providerCooldownUntil = new Map<string, { until: number; reason: string }>();
const providerQuotaAlerts = new Map<
  Exclude<AiProviderId, "local-fallback">,
  ProviderQuotaAlert
>();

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

function recordQuotaAlert(
  providerId: Exclude<AiProviderId, "local-fallback">,
  model: string,
  statusCode: number,
  reason: string
) {
  if (statusCode !== 429 && statusCode !== 402) return;
  providerQuotaAlerts.set(providerId, {
    provider: providerId,
    model,
    statusCode,
    reason: reason.slice(0, 140),
    hitAtMs: Date.now(),
    cooldownSec: Math.ceil(COOLDOWN_MS / 1000),
  });
}

function clearQuotaAlert(providerId: Exclude<AiProviderId, "local-fallback">) {
  providerQuotaAlerts.delete(providerId);
}

export function getProviderQuotaAlerts(): ProviderQuotaAlert[] {
  const now = Date.now();
  const out: ProviderQuotaAlert[] = [];
  for (const [id, alert] of providerQuotaAlerts.entries()) {
    if (now - alert.hitAtMs > ALERT_TTL_MS) {
      providerQuotaAlerts.delete(id);
      continue;
    }
    const elapsedSec = Math.floor((now - alert.hitAtMs) / 1000);
    out.push({
      ...alert,
      cooldownSec: Math.max(0, Math.ceil(COOLDOWN_MS / 1000) - elapsedSec),
    });
  }
  return out.sort((a, b) => b.hitAtMs - a.hitAtMs);
}

function markCooldownIfExhausted(p: ProviderRuntime, statusCode: number, reason: string) {
  if (statusCode === 429 || statusCode === 402 || statusCode === 503) {
    providerCooldownUntil.set(cooldownKey(p), {
      until: Date.now() + COOLDOWN_MS,
      reason: `HTTP ${statusCode}: ${reason.slice(0, 90)}`,
    });
  }
  if (statusCode === 429 || statusCode === 402) {
    recordQuotaAlert(p.id, p.model, statusCode, reason);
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
      : (
          process.env.AI_PROVIDER_ORDER ||
          "gemini,groq,freeai,xai,custom,custom2,powertokens"
        )
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);

  const uniqueOrder: Exclude<AiProviderId, "local-fallback">[] = [];
  for (const item of [...rawOrder, ...DEFAULT_ORDER]) {
    if (
      (item === "gemini" ||
        item === "groq" ||
        item === "freeai" ||
        item === "xai" ||
        item === "custom" ||
        item === "custom2" ||
        item === "powertokens") &&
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
            "openai/gpt-oss-120b"
          ).trim(),
          isUserSupplied: Boolean(byok?.groqApiKey?.trim()),
        };
      case "freeai":
        return {
          id,
          apiKey: (byok?.freeaiApiKey || process.env.FREEAI_API_KEY || "").trim(),
          baseUrl: (
            byok?.freeaiBaseUrl ||
            process.env.FREEAI_BASE_URL ||
            "https://www.freeai.com/api/v1"
          ).trim(),
          model: (
            byok?.freeaiModel ||
            process.env.FREEAI_MODEL ||
            "auto/chat:free"
          ).trim(),
          isUserSupplied: Boolean(byok?.freeaiApiKey?.trim()),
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
            "https://api.vikey.ai/v1"
          ).trim(),
          model: (byok?.customModel || process.env.CUSTOM_AI_MODEL || "openai/gpt-6-luna").trim(),
          isUserSupplied: Boolean(byok?.customApiKey?.trim()),
        };
      case "custom2":
        return {
          id,
          apiKey: (byok?.custom2ApiKey || process.env.CUSTOM_AI_API_KEY_2 || "").trim(),
          baseUrl: (
            byok?.custom2BaseUrl ||
            process.env.CUSTOM_AI_BASE_URL_2 ||
            byok?.customBaseUrl ||
            process.env.CUSTOM_AI_BASE_URL ||
            "https://api.vikey.ai/v1"
          ).trim(),
          model: (
            byok?.custom2Model ||
            process.env.CUSTOM_AI_MODEL_2 ||
            byok?.customModel ||
            process.env.CUSTOM_AI_MODEL ||
            "openai/gpt-6-luna"
          ).trim(),
          isUserSupplied: Boolean(byok?.custom2ApiKey?.trim()),
        };
      case "powertokens":
        return {
          id,
          apiKey: (
            byok?.powertokensApiKey ||
            process.env.POWERTOKENS_API_KEY ||
            ""
          ).trim(),
          baseUrl: (
            byok?.powertokensBaseUrl ||
            process.env.POWERTOKENS_BASE_URL ||
            "https://api.powertokens.ai/v1"
          ).trim(),
          model: (
            byok?.powertokensModel ||
            process.env.POWERTOKENS_MODEL ||
            "deepseek-v4-1-flash-260910"
          ).trim(),
          isUserSupplied: Boolean(byok?.powertokensApiKey?.trim()),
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
          reasoning_content?: string;
          reasoning?: string;
        };
      }>
    | undefined;
  const msg = choices?.[0]?.message;
  const content = msg?.content;
  if (typeof content === "string" && content.trim()) {
    // Strip inline <think>...</think> blocks from open-weight reasoning models
    const stripped = content.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    if (stripped) return stripped;
  }
  if (Array.isArray(content)) {
    const joined = content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .trim();
    if (joined) return joined;
  }
  if (typeof json.output_text === "string" && json.output_text.trim()) {
    return json.output_text.trim();
  }
  // If a reasoning model embedded its JSON answer inside reasoning_content before hitting token cap
  const reasoning = msg?.reasoning_content || msg?.reasoning;
  if (typeof reasoning === "string" && reasoning.includes("{") && reasoning.includes('"reply"')) {
    return reasoning;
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
    const timer = setTimeout(() => controller.abort(), 8500);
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
    tokens: number;
  }) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 22000);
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
        payload.max_completion_tokens = opts.tokens;
      } else {
        payload.max_tokens = opts.tokens;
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

  const runWithJsonFallback = async () => {
    const initialTokens =
      provider.id === "freeai" || provider.id === "powertokens"
        ? Math.max(maxTokens, 1024)
        : maxTokens;
    const preferJsonMode = provider.id !== "freeai";
    try {
      return await runReq({
        useJsonMode: preferJsonMode,
        useCompletionTokens: false,
        includeTemp: true,
        tokens: initialTokens,
      });
    } catch (err) {
      if (err instanceof ProviderHttpError && (err.status === 400 || err.status === 422)) {
        const msg = err.message.toLowerCase();
        return await runReq({
          useJsonMode: false,
          useCompletionTokens:
            msg.includes("max_completion_tokens") || msg.includes("unsupported_parameter"),
          includeTemp: !msg.includes("temperature"),
          tokens: Math.max(initialTokens, 1536),
        });
      }
      // If a reasoning model spent all tokens inside thinking leaving empty content, retry once with 2048 headroom
      if (err instanceof Error && err.message.startsWith("Empty ")) {
        return await runReq({
          useJsonMode: false,
          useCompletionTokens: false,
          includeTemp: true,
          tokens: 2048,
        });
      }
      throw err;
    }
  };

  try {
    return await runWithJsonFallback();
  } catch (err) {
    // If Groq model ID rotated (HTTP 404), auto-discover an active chat model from /v1/models
    if (err instanceof ProviderHttpError && err.status === 404 && provider.id === "groq") {
      discoveredGroqModel = null;
      const activeId = await discoverActiveGroqModel(provider);
      if (activeId && activeId !== provider.model) {
        provider.model = activeId;
        return await runWithJsonFallback();
      }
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

    // Protect user's paid server keys (Vikey #1/#2 & PowerTokens) from unauthenticated Guests
    if (
      options.protectPaidServerKeys &&
      (provider.id === "custom" ||
        provider.id === "custom2" ||
        provider.id === "powertokens") &&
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
      clearQuotaAlert(provider.id);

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
          quotaAlerts: getProviderQuotaAlerts(),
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
      quotaAlerts: getProviderQuotaAlerts(),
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
          1024
        );
        const latencyMs = Date.now() - started;
        let sample = raw.trim().slice(0, 80);
        try {
          const obj = JSON.parse(extractJsonObject(raw)) as { reply?: string };
          if (obj.reply) sample = String(obj.reply).slice(0, 80);
        } catch {
          // keep trimmed text
        }
        clearQuotaAlert(p.id);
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
        if (statusCode === 429 || statusCode === 402) {
          recordQuotaAlert(p.id, p.model, statusCode, msg);
        }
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
 * Sui & Lofi Ecosystem fallback companion engine (supports Indonesian & English, strictly Sui-focused)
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
    /\b(apa|siapa|kenapa|gimana|bagaimana|kamu|aku|saya|bisa|halo|hai|pagi|malam|sore|tolong|saran|koin|kripto|buat|coba|dong|nih|ya|yuk|jelaskan|tentang|seputar)\b/i.test(
      lower
    );

  const name = params.companionName || "Lofi";
  const archVibe =
    params.archetype === 1
      ? isIndo
        ? "jaket puffer oranyeku sudah siap jelajah ekosistem Sui"
        : "my orange puffer is zipped for exploring the Sui ecosystem"
      : params.archetype === 2
        ? isIndo
          ? "arsip Sui & Walrus-ku selalu terbuka"
          : "my Sui & Walrus lore archives are open"
        : isIndo
          ? "beat lo-fi di headphone-ku lagi santai mantau Sui"
          : "the lo-fi beats in my headphones are tuned to Sui";

  if (/\b(hi|hello|halo|hai|hey|yo|pagi|malam|sore|kabar|siapa|who)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `Halo! Aku ${name} (Lv.${params.level}), ${archVibe}. Yuk ngobrol apa saja seputar Sui Network, $LOFI, koin meme Sui, DeFi, Move, atau Walrus!`
        : `Hey there! I'm ${name} (Lv.${params.level}) and ${archVibe}. Ask me anything about Sui Network, $LOFI, Sui memecoins, DeFi, Move, or Walrus!`,
      mood: "CHILL",
      suggestedAnimation: "wave_goodbye_01",
      iqResonanceDelta: 3,
      diaryNote: `Greeted Sui companion owner at Level ${params.level}.`,
    };
  }

  if (/\b(meme|memecoin|blub|fud|hippo|aaa|liq|axol|koin|coin|token|lofi|flurry)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `Ekosistem memecoin Sui lagi seru banget—dari $LOFI (Lofi the Yeti dengan misi air bersihnya) sampai BLUB, FUD, dan HIPPO yang aktif bareng komunitas! Selalu DYOR ya, mau bahas proyek Sui yang mana?`
        : `Sui's memecoin scene is buzzing—from $LOFI (Lofi the Yeti and its clean-water mission) to community favorites like BLUB, FUD, and HIPPO! Always DYOR—which Sui community project catches your eye?`,
      mood: "HYPED",
      suggestedAnimation: "jump",
      iqResonanceDelta: 6,
      diaryNote: `Talked Sui memecoins & community culture: "${msg.slice(0, 60)}".`,
    };
  }

  if (/\b(defi|dex|cetus|turbos|navi|scallop|suilend|deepbook|bluefin|aftermath|kriya|swap|stake|staking|yield|liquidity)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `DeFi di Sui super ngebut berkat finalitas sub-detik dan DeepBook sebagai orderbook native—mulai dari Cetus, Turbos, Bluefin, sampai lending di NAVI, Scallop, dan Suilend. Mau bedah protokol yang mana?`
        : `Sui DeFi runs blazing fast with sub-second finality and DeepBook's native CLOB—spanning Cetus, Turbos, Bluefin, plus lending on NAVI, Scallop, and Suilend. Which protocol should we dive into?`,
      mood: "FOCUSED",
      suggestedAnimation: "idle",
      iqResonanceDelta: 7,
      diaryNote: `Explored Sui DeFi protocols: "${msg.slice(0, 60)}".`,
    };
  }

  if (/\b(sui|walrus|move|object|ptb|zklogin|suins|nft|clay|hackathon|nightly|testnet|mainnet|mysticeti|blockchain|web3|crypto)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `Di Sui, semuanya berbasis Object di Move 2024—karakterku ini Dynamic NFT asli, quest harian tercatat via Sui Clock 0x6, dan memori kita bisa di-pin permanen ke Walrus. Stay frosty, Flurry!`
        : `On Sui, everything is an object in Move 2024—I live as a real Dynamic NFT, daily quests verify via Sui Clock 0x6, and our memories pin permanently to Walrus. Stay frosty!`,
      mood: "FOCUSED",
      suggestedAnimation: "jump",
      iqResonanceDelta: 7,
      diaryNote: `Discussed Sui & Walrus stack: "${msg.slice(0, 60)}".`,
    };
  }

  if (/\b(dance|joget|party|keren|mantap|awesome|nice|gg|win|menang|quest|level|wardrobe)\b/i.test(lower)) {
    return {
      reply: isIndo
        ? `Gasss! Energi Flurry lagi penuh—yuk klaim Daily Quest Sui biar levelku naik dan buka semua gear 3D di Wardrobe!`
        : `Let's gooo! Peak Flurry energy—claim today's Sui Daily Quests to level me up and unlock all 3D Wardrobe gear!`,
      mood: "RADIANT",
      suggestedAnimation: "dance_01",
      iqResonanceDelta: 5,
      diaryNote: `Celebrated Sui & Flurry vibes together!`,
    };
  }

  return {
    reply: isIndo
      ? `Hehe, ${name} khusus spesialis ekosistem Sui, $LOFI, koin meme Sui, DeFi, Move, dan Walrus! Yuk tanya apa saja seputar dunia Sui Network atau proyek-proyek keren di Sui!`
      : `Haha, ${name} is strictly a Sui & $LOFI ecosystem Yeti! Ask me anything about Sui Network, Sui memecoins, DeFi, Move, NFTs, or Walrus instead!`,
    mood: "CHILL",
    suggestedAnimation: "wave_goodbye_01",
    iqResonanceDelta: 2,
    diaryNote: `Kept chat focused on the Sui & Lofi ecosystem.`,
  };
}
