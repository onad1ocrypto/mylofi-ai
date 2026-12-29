import type {
  CosmeticId,
  LofiAnimationClip,
  LofiCompanionState,
  LofiMood,
  QuestId,
  StarterArchetypeId,
  StarterSlug,
} from "./types";

export interface StarterDef {
  id: StarterArchetypeId;
  slug: StarterSlug;
  name: string;
  subtitle: string;
  specialty: string;
  glbPath: string;
  accentHex: string;
  baseStats: { stamina: number; speed: number; intelligence: number };
  lore: string;
  greeting: string;
}

export const STARTER_CATALOG: StarterDef[] = [
  {
    id: 0,
    slug: "streetwear",
    name: "STREETWEAR CHILL",
    subtitle: "Balanced Lo-Fi Beatmaker",
    specialty: "BALANCED · +SPEED",
    glbPath: "/models/lofi_streetwear.glb",
    accentHex: "#f97316",
    baseStats: { stamina: 320, speed: 340, intelligence: 320 },
    lore: "Solid matte headphones locked in, burgundy hoodie warmed up, riding low-latency Sui beats all winter.",
    greeting:
      "Yo! Headphones on, frost steady. Ready to chat about anything or crush today's Sui quests?",
  },
  {
    id: 1,
    slug: "explorer",
    name: "ARCTIC EXPLORER",
    subtitle: "Glacier Ridge Trailblazer",
    specialty: "TANK · +STAMINA",
    glbPath: "/models/lofi_explorer.glb",
    accentHex: "#fb923c",
    baseStats: { stamina: 420, speed: 290, intelligence: 270 },
    lore: "Satin-orange insulated puffer, knit glacier beanie, built to endure blizzards and keep long daily streaks alive.",
    greeting:
      "Basecamp online! My puffer's zipped and stamina's maxed. What adventure or topic are we tackling today?",
  },
  {
    id: 2,
    slug: "mystic",
    name: "MYSTIC SAGE",
    subtitle: "Sui & Walrus Lorekeeper",
    specialty: "BRAIN · +INTELLIGENCE",
    glbPath: "/models/lofi_mystic.glb",
    accentHex: "#eab308",
    baseStats: { stamina: 280, speed: 280, intelligence: 420 },
    lore: "Clad in navy and Champagne Gold arctic armor, archiving memories across Walrus nodes with calm wisdom.",
    greeting:
      "Greetings, builder. Ask me anything—code, life, crypto, or wild ideas—and let's archive our wisdom on Walrus.",
  },
];

export interface DailyQuestDef {
  id: QuestId;
  code: string;
  title: string;
  description: string;
  xpReward: number;
  staminaDelta: number;
  speedDelta: number;
  intelligenceDelta: number;
  waterDrops: number;
  moodResult: LofiMood;
  animation: LofiAnimationClip;
  lofiLine: string;
}

export const DAILY_QUESTS: DailyQuestDef[] = [
  {
    id: 0,
    code: "Q-01",
    title: "Glacier Hydration",
    description: "Refill Lofi's pure glacier spring flask and boost clean-water drops.",
    xpReward: 35,
    staminaDelta: 45,
    speedDelta: 10,
    intelligenceDelta: 10,
    waterDrops: 15,
    moodResult: "CHILL",
    animation: "wave_goodbye_01",
    lofiLine: "Crisp glacier water hits different! Stamina up and clean water drops logged.",
  },
  {
    id: 1,
    code: "Q-02",
    title: "Sui Sub-Second Sprint",
    description: "Warm up with an arctic dash calibrated to Sui's sub-second finality.",
    xpReward: 35,
    staminaDelta: 10,
    speedDelta: 45,
    intelligenceDelta: 10,
    waterDrops: 10,
    moodResult: "HYPED",
    animation: "jump",
    lofiLine: "Sub-second agility! Felt lighter than a fresh Sui checkpoint.",
  },
  {
    id: 2,
    code: "Q-03",
    title: "Brain Freeze Study",
    description: "Sharpen your Yeti's mind with a quick knowledge & AI calibration session.",
    xpReward: 35,
    staminaDelta: 10,
    speedDelta: 10,
    intelligenceDelta: 45,
    waterDrops: 10,
    moodResult: "FOCUSED",
    animation: "idle",
    lofiLine: "Neural frost calibrated. Intelligence climbed — bring on the deep questions!",
  },
  {
    id: 3,
    code: "Q-04",
    title: "Flurry Beat Jam",
    description: "Drop a celebration dance for the Flurry community across every stat.",
    xpReward: 40,
    staminaDelta: 25,
    speedDelta: 25,
    intelligenceDelta: 25,
    waterDrops: 20,
    moodResult: "RADIANT",
    animation: "dance_01",
    lofiLine: "That's the Flurry groove! All stats boosted — Code Like A Yeti!",
  },
];

export interface CosmeticDef {
  id: CosmeticId;
  slug: "none" | "cyber-visor" | "glacier-flask" | "mystic-halo" | "sui-crystal";
  name: string;
  slot: "BASE" | "HEAD" | "HAND" | "AURA" | "ORBIT";
  requiredLevel: number;
  description: string;
  accentHex: string;
}

export const COSMETIC_CATALOG: CosmeticDef[] = [
  {
    id: 0,
    slug: "none",
    name: "Original Outfit",
    slot: "BASE",
    requiredLevel: 1,
    description: "Pure starter collectible look with Official 3D Sui chest emblem.",
    accentHex: "#94a3b8",
  },
  {
    id: 1,
    slug: "cyber-visor",
    name: "Cyber Ice Visor",
    slot: "HEAD",
    requiredLevel: 2,
    description: "Frosted translucent cyan optical visor with titanium side frames.",
    accentHex: "#38bdf8",
  },
  {
    id: 2,
    slug: "glacier-flask",
    name: "Glacier Water Flask",
    slot: "HAND",
    requiredLevel: 3,
    description: "Brushed-steel Lofi clean-water canteen carried in Lofi's hand.",
    accentHex: "#22d3ee",
  },
  {
    id: 3,
    slug: "mystic-halo",
    name: "Champagne Gold Halo",
    slot: "AURA",
    requiredLevel: 4,
    description: "Levitating brushed Champagne Gold ring with 4 arctic crystal nodes.",
    accentHex: "#eab308",
  },
  {
    id: 4,
    slug: "sui-crystal",
    name: "Orbiting Sui Prism",
    slot: "ORBIT",
    requiredLevel: 5,
    description: "Faceted Sui glacier crystal spinning inside a brushed-steel gimbal.",
    accentHex: "#60a5fa",
  },
];

export const QUEST_COOLDOWN_MS = 86_400_000; // 24 hours (matches Move contract)

export function getStarterById(id: StarterArchetypeId): StarterDef {
  return STARTER_CATALOG[id] || STARTER_CATALOG[0];
}

export function getCosmeticById(id: CosmeticId): CosmeticDef {
  return COSMETIC_CATALOG[id] || COSMETIC_CATALOG[0];
}

export function formatStatTenths(rawTenths: number): string {
  const clamped = Math.max(0, Math.min(999, Math.round(rawTenths)));
  return (clamped / 10).toFixed(1);
}

export function computeLevelFromXp(xp: number): number {
  return Math.min(99, 1 + Math.floor(Math.max(0, xp) / 100));
}

export function xpProgressInCurrentLevel(xp: number): { current: number; needed: number; pct: number } {
  const current = Math.max(0, xp) % 100;
  return { current, needed: 100, pct: current };
}

export function computeCompanionScore(c: Pick<LofiCompanionState, "stamina" | "speed" | "intelligence" | "streakDays">): number {
  return c.stamina + c.speed + c.intelligence + c.streakDays * 15;
}

export function createGuestCompanion(
  name: string,
  archetype: StarterArchetypeId
): LofiCompanionState {
  const starter = getStarterById(archetype);
  const now = Date.now();
  return {
    owner: "guest-demo",
    name: name.trim().slice(0, 24) || "Frosty",
    archetype,
    level: 1,
    xp: 0,
    stamina: starter.baseStats.stamina,
    speed: starter.baseStats.speed,
    intelligence: starter.baseStats.intelligence,
    mood: "CHILL",
    streakDays: 1,
    lastDailyMs: now,
    questLastClaimedMs: [0, 0, 0, 0],
    equippedCosmetic: 0,
    cleanWaterDrops: 10,
    walrusMemoryBlobId: "",
    createdAtMs: now,
    updatedAtMs: now,
    source: "guest-local",
  };
}
