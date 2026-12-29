import { NextResponse } from "next/server";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import {
  MYLOFI_PACKAGE_ID,
  MYLOFI_REGISTRY_ID,
  SUI_RPC_URL,
  SUI_TESTNET_GRAPHQL_URL,
  isMyLofiContractConfigured,
} from "@/lib/sui-config";
import type {
  CosmeticId,
  LeaderboardEntry,
  LofiCompanionState,
  LofiMood,
  RegistryStats,
  StarterArchetypeId,
} from "@/lib/types";

const VALID_MOODS: LofiMood[] = ["CHILL", "HYPED", "FOCUSED", "RADIANT"];

function clampArchetype(v: unknown): StarterArchetypeId {
  const n = Number(v);
  return n === 1 || n === 2 ? n : 0;
}

function clampCosmetic(v: unknown): CosmeticId {
  const n = Number(v);
  return n >= 0 && n <= 4 ? (n as CosmeticId) : 0;
}

function normalizeMood(v: unknown): LofiMood {
  const s = String(v || "CHILL").toUpperCase() as LofiMood;
  return VALID_MOODS.includes(s) ? s : "CHILL";
}

interface GraphQlOwnedObjectsRes {
  data?: {
    objects?: {
      nodes?: Array<{
        address?: string;
        asMoveObject?: {
          contents?: {
            json?: Record<string, unknown>;
          };
        };
      }>;
    };
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const owner = searchParams.get("owner")?.trim() || "";

  if (!isMyLofiContractConfigured()) {
    return NextResponse.json({
      stats: {
        totalAdopted: 0,
        totalQuestsCompleted: 0,
        totalMemoriesPinned: 0,
        totalWaterDrops: 0,
        source: "preview",
      } satisfies RegistryStats,
      leaderboard: [] satisfies LeaderboardEntry[],
      ownedCompanions: [] satisfies LofiCompanionState[],
    });
  }

  try {
    const client = new SuiGrpcClient({
      network: "testnet",
      baseUrl: SUI_RPC_URL,
    });

    const regPromise = client.getObject({
      objectId: MYLOFI_REGISTRY_ID,
      include: { json: true },
    });

    const ownedPromise: Promise<LofiCompanionState[]> =
      owner && owner.startsWith("0x")
        ? fetch(SUI_TESTNET_GRAPHQL_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              query: `{
                objects(
                  filter: {
                    owner: "${owner}",
                    type: "${MYLOFI_PACKAGE_ID}::companion::LofiCompanion"
                  },
                  first: 10
                ) {
                  nodes {
                    address
                    asMoveObject {
                      contents { json }
                    }
                  }
                }
              }`,
            }),
            cache: "no-store",
          })
            .then(async (res) => {
              if (!res.ok) return [];
              const data = (await res.json()) as GraphQlOwnedObjectsRes;
              const nodes = data.data?.objects?.nodes ?? [];
              return nodes
                .map((node): LofiCompanionState | null => {
                  const j = node.asMoveObject?.contents?.json;
                  if (!j) return null;
                  const rawTimes = Array.isArray(j.quest_last_claimed_ms)
                    ? j.quest_last_claimed_ms.map((x) => Number(x || 0))
                    : [0, 0, 0, 0];
                  const questTimes: [number, number, number, number] = [
                    rawTimes[0] || 0,
                    rawTimes[1] || 0,
                    rawTimes[2] || 0,
                    rawTimes[3] || 0,
                  ];
                  return {
                    objectId: String(node.address || j.id || ""),
                    owner: String(j.owner || owner),
                    name: String(j.name || "Lofi"),
                    archetype: clampArchetype(j.archetype),
                    level: Math.max(1, Number(j.level || 1)),
                    xp: Number(j.xp || 0),
                    stamina: Number(j.stamina || 320),
                    speed: Number(j.speed || 320),
                    intelligence: Number(j.intelligence || 320),
                    mood: normalizeMood(j.mood),
                    streakDays: Math.max(1, Number(j.streak_days || 1)),
                    lastDailyMs: Number(j.last_daily_ms || Date.now()),
                    questLastClaimedMs: questTimes,
                    equippedCosmetic: clampCosmetic(j.equipped_cosmetic),
                    cleanWaterDrops: Number(j.clean_water_drops || 10),
                    walrusMemoryBlobId: String(j.walrus_memory_blob_id || ""),
                    createdAtMs: Number(j.created_at_ms || Date.now()),
                    updatedAtMs: Number(j.updated_at_ms || Date.now()),
                    source: "onchain",
                  };
                })
                .filter((x): x is LofiCompanionState => x !== null)
                .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
            })
            .catch(() => [])
        : Promise.resolve([]);

    const [regRes, ownedCompanions] = await Promise.all([regPromise, ownedPromise]);
    const regJson = (regRes.object?.json ?? null) as Record<string, unknown> | null;

    const stats: RegistryStats = regJson
      ? {
          totalAdopted: Number(regJson.total_adopted || 0),
          totalQuestsCompleted: Number(regJson.total_quests_completed || 0),
          totalMemoriesPinned: Number(regJson.total_memories_pinned || 0),
          totalWaterDrops: Number(regJson.total_water_drops || 0),
          source: "onchain",
        }
      : {
          totalAdopted: 0,
          totalQuestsCompleted: 0,
          totalMemoriesPinned: 0,
          totalWaterDrops: 0,
          source: "preview",
        };

    const rawBoard = Array.isArray(regJson?.leaderboard)
      ? (regJson.leaderboard as Array<Record<string, unknown>>)
      : [];

    const leaderboard: LeaderboardEntry[] = rawBoard.map((item) => ({
      companionId: String(item.companion_id || ""),
      owner: String(item.owner || ""),
      name: String(item.name || "Lofi"),
      archetype: clampArchetype(item.archetype),
      level: Math.max(1, Number(item.level || 1)),
      score: Number(item.score || 0),
      streakDays: Math.max(1, Number(item.streak_days || 1)),
      equippedCosmetic: clampCosmetic(item.equipped_cosmetic),
      updatedAtMs: Number(item.updated_at_ms || 0),
    }));

    return NextResponse.json({
      stats,
      leaderboard,
      ownedCompanions,
    });
  } catch (err) {
    return NextResponse.json(
      {
        stats: {
          totalAdopted: 0,
          totalQuestsCompleted: 0,
          totalMemoriesPinned: 0,
          totalWaterDrops: 0,
          source: "preview",
        },
        leaderboard: [],
        ownedCompanions: [],
        error: err instanceof Error ? err.message : "Failed to query Sui Testnet",
      },
      { status: 200 }
    );
  }
}
