export type AiProviderId =
  | "gemini"
  | "groq"
  | "freeai"
  | "xai"
  | "custom"
  | "custom2"
  | "powertokens"
  | "local-fallback";

export type StarterArchetypeId = 0 | 1 | 2;
export type StarterSlug = "streetwear" | "explorer" | "mystic";
export type CosmeticId = 0 | 1 | 2 | 3 | 4;
export type QuestId = 0 | 1 | 2 | 3;

export type LofiMood = "CHILL" | "HYPED" | "FOCUSED" | "RADIANT";
export type LofiAnimationClip = "idle" | "wave_goodbye_01" | "dance_01" | "jump";
export type CameraAnglePreset =
  | "hero-front"
  | "closeup-face"
  | "low-hero"
  | "three-quarter";
export type StageBackdropTheme =
  | "glacier-night"
  | "aurora-peak"
  | "sui-vault"
  | "cryo-sunset";

export interface ByokOverrides {
  providerOrder?: Exclude<AiProviderId, "local-fallback">[];
  geminiApiKey?: string;
  geminiModel?: string;
  groqApiKey?: string;
  groqModel?: string;
  freeaiApiKey?: string;
  freeaiBaseUrl?: string;
  freeaiModel?: string;
  xaiApiKey?: string;
  xaiModel?: string;
  customApiKey?: string;
  customBaseUrl?: string;
  customModel?: string;
  custom2ApiKey?: string;
  custom2BaseUrl?: string;
  custom2Model?: string;
  powertokensApiKey?: string;
  powertokensBaseUrl?: string;
  powertokensModel?: string;
}

export interface AiAttemptLog {
  provider: AiProviderId;
  model: string;
  status: "ok" | "skipped" | "failed";
  latencyMs: number;
  reason?: string;
}

export interface ProviderQuotaAlert {
  provider: Exclude<AiProviderId, "local-fallback">;
  model: string;
  statusCode: number;
  reason: string;
  hitAtMs: number;
  cooldownSec: number;
}

export interface AiMeta {
  provider: AiProviderId;
  model: string;
  latencyMs: number;
  attempts: AiAttemptLog[];
  quotaAlerts?: ProviderQuotaAlert[];
}

export interface LofiCompanionState {
  objectId?: string;
  owner: string;
  name: string;
  archetype: StarterArchetypeId;
  level: number;
  xp: number;
  stamina: number; // 0..999 tenths (displayed 0.0..99.9)
  speed: number; // 0..999 tenths
  intelligence: number; // 0..999 tenths
  mood: LofiMood;
  streakDays: number;
  lastDailyMs: number;
  questLastClaimedMs: [number, number, number, number];
  equippedCosmetic: CosmeticId;
  cleanWaterDrops: number;
  walrusMemoryBlobId: string;
  createdAtMs: number;
  updatedAtMs: number;
  source: "onchain" | "guest-local";
}

export interface ChatMessage {
  id: string;
  role: "user" | "lofi";
  text: string;
  timestamp: number;
  mood?: LofiMood;
  animation?: LofiAnimationClip;
  provider?: AiProviderId;
  model?: string;
}

export interface ChatQuotaInfo {
  tier: "guest" | "wallet" | "byok" | "admin";
  usedToday: number;
  dailyLimit: number;
  remaining: number;
  cooldownSec: number;
  paidApiProtected: boolean;
  unlimited?: boolean;
}

export interface ChatApiResponse {
  reply: string;
  mood: LofiMood;
  suggestedAnimation: LofiAnimationClip;
  iqResonanceDelta: number;
  diaryNote: string;
  meta: AiMeta;
  quota: ChatQuotaInfo;
}

export interface LeaderboardEntry {
  companionId: string;
  owner: string;
  name: string;
  archetype: StarterArchetypeId;
  level: number;
  score: number;
  streakDays: number;
  equippedCosmetic: CosmeticId;
  updatedAtMs: number;
}

export interface RegistryStats {
  totalAdopted: number;
  totalQuestsCompleted: number;
  totalMemoriesPinned: number;
  totalWaterDrops: number;
  source: "onchain" | "preview";
}

export interface WalrusUploadResult {
  blobId: string;
  aggregatorUrl: string;
  publisherUsed: string;
  suiObjectId?: string;
  sizeBytes: number;
  epochs: number;
}

export type CompanionTxAction =
  | { kind: "adopt"; name: string; archetype: StarterArchetypeId }
  | { kind: "claim_quest"; companionId: string; questId: QuestId }
  | { kind: "equip_cosmetic"; companionId: string; cosmeticId: CosmeticId }
  | {
      kind: "sync_walrus";
      companionId: string;
      walrusBlobId: string;
      mood: LofiMood;
      iqBonus: number;
    };

export interface DryRunSummary {
  ok: boolean;
  network: "testnet";
  senderUsed: string;
  isGuestSimulation: boolean;
  modeLabel: string;
  computationCostMist: string;
  storageCostMist: string;
  storageRebateMist: string;
  netGasSui: string;
  effectsStatus: "success" | "failed" | "rpc_error";
  createdObjectsCount: number;
  mutatedObjectsCount: number;
  eventsCount: number;
  errorMessage?: string;
}
