"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ConnectButton,
  useCurrentAccount,
  useSignAndExecuteTransaction,
} from "@mysten/dapp-kit";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  MessageSquare,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { HeaderConsole } from "./HeaderConsole";
import { LofiStage3D, type LofiStageHandle } from "./LofiStage3D";
import { ChatCompanionPanel } from "./ChatCompanionPanel";
import { QuestsWardrobePanel } from "./QuestsWardrobePanel";
import { LeaderboardPanel } from "./LeaderboardPanel";
import { AiSettingsModal } from "./AiSettingsModal";
import {
  DAILY_QUESTS,
  STARTER_CATALOG,
  computeLevelFromXp,
  createGuestCompanion,
  getCosmeticById,
  getStarterById,
} from "@/lib/lofi-catalog";
import { buildCompanionTransaction } from "@/lib/companion-tx";
import {
  REQUIRE_WALLET_GATE,
  explorerObjectUrl,
  explorerTxUrl,
  isMyLofiContractConfigured,
  shortAddr,
} from "@/lib/sui-config";
import type {
  AiMeta,
  ByokOverrides,
  ChatApiResponse,
  ChatMessage,
  ChatQuotaInfo,
  CosmeticId,
  DryRunSummary,
  LeaderboardEntry,
  LofiAnimationClip,
  LofiCompanionState,
  QuestId,
  RegistryStats,
  StarterArchetypeId,
  WalrusUploadResult,
} from "@/lib/types";

const STORAGE_KEY_COMPANION = "mylofi_ai_guest_companion_v1";
const STORAGE_KEY_DIARY = "mylofi_ai_diary_notes_v1";

type ConsoleTab = "chat" | "quests" | "leaderboard";

interface ServerProviderInfo {
  id: string;
  model: string;
  configured: boolean;
  baseUrl: string;
}

export function MyLofiApp() {
  const account = useCurrentAccount();
  const { mutateAsync: signAndExecute } = useSignAndExecuteTransaction();
  const stageRef = useRef<LofiStageHandle | null>(null);

  const [activeTab, setActiveTab] = useState<ConsoleTab>("chat");
  const [activeAnimation, setActiveAnimation] =
    useState<LofiAnimationClip>("idle");

  // Companion state (Guest local OR real owned Sui Dynamic NFT)
  const [companion, setCompanion] = useState<LofiCompanionState>(() =>
    createGuestCompanion("Frosty", 0)
  );
  const [adoptNameInput, setAdoptNameInput] = useState("Frosty");
  const [previewCosmetic, setPreviewCosmetic] = useState<CosmeticId>(0);
  const [ownedCompanions, setOwnedCompanions] = useState<LofiCompanionState[]>(
    []
  );

  // Chat & Walrus Diary state
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const s = getStarterById(0);
    return [
      {
        id: "welcome-0",
        role: "lofi",
        text: s.greeting,
        timestamp: Date.now(),
        mood: "CHILL",
        animation: "wave_goodbye_01",
      },
    ];
  });
  const [diaryNotes, setDiaryNotes] = useState<string[]>([
    "Awoke inside the MyLofi AI glacier console on Sui & Walrus.",
  ]);
  const [quota, setQuota] = useState<ChatQuotaInfo | null>(null);
  const [sendingChat, setSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [pinningWalrus, setPinningWalrus] = useState(false);
  const [syncingChain, setSyncingChain] = useState(false);
  const [lastWalrus, setLastWalrus] = useState<WalrusUploadResult | null>(null);
  const [lastTxDigest, setLastTxDigest] = useState<string | null>(null);

  // Quests, Cosmetics, Adopt & On-Chain Leaderboard state
  const [busyQuestId, setBusyQuestId] = useState<QuestId | null>(null);
  const [busyCosmeticId, setBusyCosmeticId] = useState<CosmeticId | null>(null);
  const [adopting, setAdopting] = useState(false);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  const [registryStats, setRegistryStats] = useState<RegistryStats>({
    totalAdopted: 0,
    totalQuestsCompleted: 0,
    totalMemoriesPinned: 0,
    totalWaterDrops: 0,
    source: "preview",
  });
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [simulatingDryRun, setSimulatingDryRun] = useState(false);
  const [dryRun, setDryRun] = useState<DryRunSummary | null>(null);

  // Multi-provider AI Failover Router settings
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [serverProviders, setServerProviders] = useState<ServerProviderInfo[]>(
    []
  );
  const [byok, setByok] = useState<ByokOverrides>({});
  const [lastAiMeta, setLastAiMeta] = useState<AiMeta | null>(null);

  const contractLive = isMyLofiContractConfigured();
  const walletLocked = REQUIRE_WALLET_GATE && !account;

  const showToast = useCallback((msg: string) => {
    setToastBanner(msg);
    setTimeout(() => {
      setToastBanner((prev) => (prev === msg ? null : prev));
    }, 4800);
  }, []);

  // Load saved Guest companion from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_COMPANION);
      if (saved) {
        const parsed = JSON.parse(saved) as LofiCompanionState;
        if (parsed && typeof parsed.name === "string") {
          setCompanion(parsed);
          setAdoptNameInput(parsed.name);
          setPreviewCosmetic(parsed.equippedCosmetic || 0);
        }
      }
      const savedDiary = localStorage.getItem(STORAGE_KEY_DIARY);
      if (savedDiary) {
        const notes = JSON.parse(savedDiary) as string[];
        if (Array.isArray(notes) && notes.length > 0) setDiaryNotes(notes);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Persist Guest companion locally whenever updated
  useEffect(() => {
    if (companion.source !== "guest-local") return;
    try {
      localStorage.setItem(STORAGE_KEY_COMPANION, JSON.stringify(companion));
    } catch {
      // ignore
    }
  }, [companion]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DIARY, JSON.stringify(diaryNotes.slice(-20)));
    } catch {
      // ignore
    }
  }, [diaryNotes]);

  // Fetch AI failover provider status
  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((data: { providers?: ServerProviderInfo[] }) => {
        if (Array.isArray(data.providers)) setServerProviders(data.providers);
      })
      .catch(() => {});
  }, []);

  // Fetch live Sui Testnet Leaderboard + owned LofiCompanion Dynamic NFTs
  const fetchOnChainState = useCallback(async () => {
    setLoadingBoard(true);
    try {
      const qs = account?.address
        ? `?owner=${encodeURIComponent(account.address)}`
        : "";
      const res = await fetch(`/api/sui/leaderboard${qs}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        stats?: RegistryStats;
        leaderboard?: LeaderboardEntry[];
        ownedCompanions?: LofiCompanionState[];
      };
      if (data.stats) setRegistryStats(data.stats);
      if (Array.isArray(data.leaderboard)) setLeaderboard(data.leaderboard);
      if (Array.isArray(data.ownedCompanions)) {
        setOwnedCompanions(data.ownedCompanions);
        if (data.ownedCompanions.length > 0) {
          const top = data.ownedCompanions[0];
          setCompanion(top);
          setAdoptNameInput(top.name);
          setPreviewCosmetic(top.equippedCosmetic);
        }
      }
    } catch {
      // keep existing state
    } finally {
      setLoadingBoard(false);
    }
  }, [account?.address]);

  useEffect(() => {
    fetchOnChainState();
  }, [fetchOnChainState]);

  // Switch Starter Archetype (allowed freely in Guest Demo or before Adopting)
  const handleSelectStarter = (arch: StarterArchetypeId) => {
    const starter = getStarterById(arch);
    setCompanion((prev) => ({
      ...prev,
      archetype: arch,
      ...(prev.source === "guest-local" && prev.xp === 0
        ? {
            stamina: starter.baseStats.stamina,
            speed: starter.baseStats.speed,
            intelligence: starter.baseStats.intelligence,
          }
        : {}),
    }));
    stageRef.current?.playAnimation("wave_goodbye_01", false);
    stageRef.current?.speak(starter.greeting);
  };

  // Adopt real LofiCompanion Dynamic NFT on Sui Testnet
  const handleAdoptOnChain = async () => {
    const cleanName = adoptNameInput.trim().slice(0, 24) || "Frosty";
    if (!account) {
      setCompanion((prev) => ({ ...prev, name: cleanName }));
      showToast(
        `Renamed local companion to "${cleanName}". Connect a Sui Wallet to mint as a real Dynamic NFT!`
      );
      return;
    }
    if (!contractLive) {
      showToast("Move package ID not configured yet.");
      return;
    }

    setAdopting(true);
    try {
      const { tx } = buildCompanionTransaction({
        kind: "adopt",
        name: cleanName,
        archetype: companion.archetype,
      });
      const result = await signAndExecute({ transaction: tx });
      setLastTxDigest(result.digest);
      stageRef.current?.triggerCelebration(
        `I'm officially alive on Sui Testnet as ${cleanName}! Let's climb the leaderboard!`
      );
      showToast(`Adopted ${cleanName} on Sui Testnet! Tx: ${result.digest.slice(0, 12)}...`);
      setTimeout(() => fetchOnChainState(), 2200);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Adopt transaction rejected."
      );
    } finally {
      setAdopting(false);
    }
  };

  // Open-topic AI Chat with real-time 3D lip-sync + anti-spam quota
  const handleSendMessage = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setSendingChat(true);
    setChatError(null);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          companion: {
            name: companion.name,
            archetype: companion.archetype,
            level: companion.level,
            mood: companion.mood,
            stamina: companion.stamina,
            speed: companion.speed,
            intelligence: companion.intelligence,
            streakDays: companion.streakDays,
          },
          walletAddress: account?.address,
          byok,
        }),
      });

      const data = (await res.json()) as Partial<ChatApiResponse> & {
        error?: string;
      };
      if (data.quota) setQuota(data.quota);

      if (!res.ok || !data.reply) {
        setChatError(data.error || "Failed to reach AI companion.");
        return;
      }

      const lofiMsg: ChatMessage = {
        id: `l-${Date.now()}`,
        role: "lofi",
        text: data.reply,
        timestamp: Date.now(),
        mood: data.mood,
        animation: data.suggestedAnimation,
        provider: data.meta?.provider,
        model: data.meta?.model,
      };
      setMessages((prev) => [...prev, lofiMsg]);
      if (data.meta) setLastAiMeta(data.meta);
      if (data.diaryNote) {
        setDiaryNotes((prev) => [...prev.slice(-19), data.diaryNote!]);
      }

      // Live 3D response: mood update + subtle IQ boost in guest mode + lip-sync + animation!
      setCompanion((prev) => ({
        ...prev,
        mood: data.mood || prev.mood,
        intelligence:
          prev.source === "guest-local"
            ? Math.min(999, prev.intelligence + (data.iqResonanceDelta || 3))
            : prev.intelligence,
      }));

      if (data.suggestedAnimation) {
        stageRef.current?.playAnimation(
          data.suggestedAnimation,
          data.suggestedAnimation === "dance_01"
        );
      }
      stageRef.current?.speak(data.reply);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Network error");
    } finally {
      setSendingChat(false);
    }
  };

  // Pin AI Memory Diary JSON permanently on Walrus Testnet
  const handlePinMemoryWalrus = async () => {
    setPinningWalrus(true);
    try {
      const res = await fetch("/api/walrus/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companionName: companion.name,
          archetype: companion.archetype,
          level: companion.level,
          mood: companion.mood,
          stats: {
            stamina: companion.stamina,
            speed: companion.speed,
            intelligence: companion.intelligence,
          },
          messages,
          diaryNotes,
        }),
      });
      const data = (await res.json()) as WalrusUploadResult & { error?: string };
      if (!res.ok || !data.blobId) {
        throw new Error(data.error || "Walrus upload failed");
      }
      setLastWalrus(data);
      setCompanion((prev) => ({
        ...prev,
        walrusMemoryBlobId: data.blobId,
        xp: prev.source === "guest-local" ? prev.xp + 15 : prev.xp,
        level:
          prev.source === "guest-local"
            ? computeLevelFromXp(prev.xp + 15)
            : prev.level,
      }));
      stageRef.current?.playAnimation("jump", true);
      stageRef.current?.speak(
        "Memory diary pinned permanently on Walrus Testnet! I'll never forget this chat."
      );
      showToast(`Pinned memory diary to Walrus! Blob: ${data.blobId.slice(0, 14)}...`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Walrus upload failed");
    } finally {
      setPinningWalrus(false);
    }
  };

  // Sync Walrus Memory Blob ID onto Sui Dynamic NFT
  const handleSyncMemoryOnChain = async () => {
    const blobId = lastWalrus?.blobId || companion.walrusMemoryBlobId;
    if (!account || !companion.objectId || !blobId) return;
    setSyncingChain(true);
    try {
      const { tx } = buildCompanionTransaction({
        kind: "sync_walrus",
        companionId: companion.objectId,
        walrusBlobId: blobId,
        mood: companion.mood,
        iqBonus: 10,
      });
      const result = await signAndExecute({ transaction: tx });
      setLastTxDigest(result.digest);
      stageRef.current?.triggerCelebration(
        "Walrus memory synced right onto my Sui Dynamic NFT! +15 XP!"
      );
      showToast(`Synced Walrus memory on-chain! Tx: ${result.digest.slice(0, 12)}...`);
      setTimeout(() => fetchOnChainState(), 2200);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncingChain(false);
    }
  };

  // Claim one of the 4 Daily Quests (On-Chain when NFT owned, or Local Guest Simulation)
  const handleClaimQuest = async (questId: QuestId) => {
    const q = DAILY_QUESTS[questId];
    if (!q) return;
    setBusyQuestId(questId);

    try {
      if (account && companion.source === "onchain" && companion.objectId && contractLive) {
        const { tx } = buildCompanionTransaction({
          kind: "claim_quest",
          companionId: companion.objectId,
          questId,
        });
        const result = await signAndExecute({ transaction: tx });
        setLastTxDigest(result.digest);
        stageRef.current?.playAnimation(q.animation, true);
        stageRef.current?.speak(q.lofiLine);
        showToast(`${q.code} verified on Sui! Tx: ${result.digest.slice(0, 12)}...`);
        setTimeout(() => fetchOnChainState(), 2200);
      } else {
        // Guest Demo Mode (mirrors Move 2024 math 1-to-1)
        const now = Date.now();
        setCompanion((prev) => {
          const nextTimes: [number, number, number, number] = [
            ...prev.questLastClaimedMs,
          ];
          nextTimes[questId] = now;
          const nextXp = prev.xp + q.xpReward;
          const nextLevel = computeLevelFromXp(nextXp);
          const leveledUp = nextLevel > prev.level;
          if (leveledUp) {
            showToast(
              `LEVEL UP! ${prev.name} reached Level ${nextLevel} — check 3D Wardrobe for newly unlocked gear!`
            );
          } else {
            showToast(`${q.code} ${q.title} claimed (+${q.xpReward} XP)!`);
          }
          return {
            ...prev,
            xp: nextXp,
            level: nextLevel,
            stamina: Math.min(999, prev.stamina + q.staminaDelta),
            speed: Math.min(999, prev.speed + q.speedDelta),
            intelligence: Math.min(999, prev.intelligence + q.intelligenceDelta),
            cleanWaterDrops: prev.cleanWaterDrops + q.waterDrops,
            mood: q.moodResult,
            questLastClaimedMs: nextTimes,
            updatedAtMs: now,
          };
        });
        stageRef.current?.playAnimation(q.animation, true);
        stageRef.current?.speak(q.lofiLine);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Quest claim failed");
    } finally {
      setBusyQuestId(null);
    }
  };

  // Equip unlocked 3D cosmetic permanently
  const handleEquipCosmetic = async (cosmeticId: CosmeticId) => {
    const item = getCosmeticById(cosmeticId);
    if (companion.level < item.requiredLevel) return;
    setPreviewCosmetic(cosmeticId);
    setBusyCosmeticId(cosmeticId);

    try {
      if (account && companion.source === "onchain" && companion.objectId && contractLive) {
        const { tx } = buildCompanionTransaction({
          kind: "equip_cosmetic",
          companionId: companion.objectId,
          cosmeticId,
        });
        const result = await signAndExecute({ transaction: tx });
        setLastTxDigest(result.digest);
        stageRef.current?.triggerCelebration(
          `Equipped ${item.name} permanently on Sui! Looking sharp!`
        );
        showToast(`Equipped ${item.name} on-chain! Tx: ${result.digest.slice(0, 12)}...`);
        setTimeout(() => fetchOnChainState(), 2200);
      } else {
        setCompanion((prev) => ({
          ...prev,
          equippedCosmetic: cosmeticId,
          updatedAtMs: Date.now(),
        }));
        stageRef.current?.playAnimation("dance_01", true);
        stageRef.current?.speak(`Equipped ${item.name}! Fresh glacier drip!`);
        showToast(`Equipped ${item.name}!`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Equip failed");
    } finally {
      setBusyCosmeticId(null);
    }
  };

  // Live Sui Testnet gRPC Dry-Run of adopt_lofi (works even without a wallet!)
  const handleSimulateAdopt = async () => {
    setSimulatingDryRun(true);
    try {
      const res = await fetch("/api/sui/dry-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: {
            kind: "adopt",
            name: adoptNameInput.trim().slice(0, 24) || "Frosty",
            archetype: companion.archetype,
          },
          connectedAddress: account?.address,
        }),
      });
      const data = (await res.json()) as DryRunSummary;
      setDryRun(data);
      if (data.ok) {
        stageRef.current?.playAnimation("jump", true);
        showToast(`Sui Testnet Dry-Run PASSED! Net Gas: ${data.netGasSui} SUI`);
      }
    } catch {
      // ignore
    } finally {
      setSimulatingDryRun(false);
    }
  };

  const configuredProvidersCount = serverProviders.filter((p) => p.configured).length;
  const previewCosmeticDef = getCosmeticById(previewCosmetic);
  const isPreviewingLocked = companion.level < previewCosmeticDef.requiredLevel;

  return (
    <div className="min-h-screen flex flex-col">
      <HeaderConsole
        lastAiMeta={lastAiMeta}
        configuredProvidersCount={configuredProvidersCount}
        contractLive={contractLive}
        onOpenAiSettings={() => setAiModalOpen(true)}
      />

      {/* Live Toast Feedback Bar */}
      {toastBanner && (
        <div className="max-w-[1440px] w-full mx-auto px-4 pt-3">
          <div className="rounded-lg bg-sky-950/90 border border-sky-400/60 px-3.5 py-2 flex items-center justify-between gap-2 font-mono-tech text-xs text-sky-100 shadow-lg">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              {toastBanner}
            </span>
            {lastTxDigest && (
              <a
                href={explorerTxUrl(lastTxDigest)}
                target="_blank"
                rel="noreferrer"
                className="text-orange-300 underline flex items-center gap-1 shrink-0"
              >
                SUISCAN <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Optional Launch Wallet Gate (toggled via NEXT_PUBLIC_REQUIRE_WALLET_GATE=true) */}
      {walletLocked ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="console-module rounded-xl max-w-md w-full p-6 text-center flex flex-col items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-sky-500/15 border border-sky-400/50 flex items-center justify-center">
              <Lock className="w-6 h-6 text-sky-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-50 tracking-wider uppercase">
                CONNECT SUI WALLET TO ENTER MYLOFI AI
              </h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Public launch anti-spam gate is active. Connect your Sui wallet to adopt your living 3D Lofi Dynamic NFT, chat with AI, and rank on the on-chain leaderboard.
              </p>
            </div>
            <ConnectButton connectText="CONNECT SUI WALLET" />
          </div>
        </main>
      ) : (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 py-4 grid lg:grid-cols-[440px_1fr] xl:grid-cols-[480px_1fr] gap-4 items-start">
          {/* LEFT COLUMN: Living 3D PBR Lofi Stage + 3-Starter Selector & On-Chain Adopt */}
          <div className="flex flex-col gap-3 lg:sticky lg:top-[74px]">
            <LofiStage3D
              ref={stageRef}
              archetype={companion.archetype}
              previewCosmetic={previewCosmetic}
              isPreviewingLocked={isPreviewingLocked}
              activeAnimation={activeAnimation}
              onSelectAnimation={setActiveAnimation}
              companionName={companion.name}
              level={companion.level}
              stamina={companion.stamina}
              speed={companion.speed}
              intelligence={companion.intelligence}
              mood={companion.mood}
              walrusReady={Boolean(lastWalrus || companion.walrusMemoryBlobId)}
              suiReady={contractLive}
            />

            {/* 3-Starter Archetype Switcher & Adopt Bar */}
            <div className="console-module rounded-xl p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
                  CHOOSE 3D STARTER ARCHETYPE
                </span>
                <span className="font-mono-tech text-[10px] text-slate-400">
                  {companion.source === "onchain" && companion.objectId ? (
                    <a
                      href={explorerObjectUrl(companion.objectId)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-300 underline"
                    >
                      NFT {shortAddr(companion.objectId, 6, 4)}
                    </a>
                  ) : (
                    "GUEST DEMO · FREE PREVIEW"
                  )}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {STARTER_CATALOG.map((st) => {
                  const selected = companion.archetype === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleSelectStarter(st.id)}
                      className={`keycap-btn rounded-md p-2 text-left border transition-colors ${
                        selected
                          ? "bg-sky-500/20 border-sky-400 text-sky-100"
                          : "bg-slate-900/90 border-slate-700/80 text-slate-300 hover:border-sky-500/50"
                      }`}
                    >
                      <div className="font-display text-[11px] font-bold leading-tight truncate">
                        {st.name}
                      </div>
                      <div className="font-mono-tech text-[9px] text-orange-300 mt-0.5 truncate">
                        {st.specialty}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Name & Adopt Dynamic NFT Row */}
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={24}
                  value={adoptNameInput}
                  onChange={(e) => setAdoptNameInput(e.target.value)}
                  placeholder="Name your Yeti..."
                  className="flex-1 console-well rounded-md px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  disabled={adopting}
                  onClick={handleAdoptOnChain}
                  className="keycap-btn keycap-orange rounded-md px-3 py-1.5 font-display text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                >
                  {adopting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {account ? "MINT / ADOPT NFT" : "SET NAME"}
                </button>
              </div>

              {ownedCompanions.length > 1 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-800">
                  <span className="font-mono-tech text-[9px] text-slate-400">
                    YOUR NFTS:
                  </span>
                  {ownedCompanions.map((oc) => (
                    <button
                      key={oc.objectId}
                      type="button"
                      onClick={() => {
                        setCompanion(oc);
                        setAdoptNameInput(oc.name);
                        setPreviewCosmetic(oc.equippedCosmetic);
                      }}
                      className={`font-mono-tech text-[10px] px-2 py-0.5 rounded border ${
                        companion.objectId === oc.objectId
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                          : "bg-slate-900 border-slate-700 text-slate-400"
                      }`}
                    >
                      {oc.name} (Lv.{oc.level})
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Tactile 3-Module Companion Cockpit */}
          <div className="console-module rounded-xl p-3.5 flex flex-col gap-3.5">
            {/* Primary Hardware Module Tabs */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: "chat",
                    code: "01",
                    label: "AI CHAT & WALRUS",
                    icon: MessageSquare,
                  },
                  {
                    id: "quests",
                    code: "02",
                    label: "QUESTS & 3D GEAR",
                    icon: Zap,
                  },
                  {
                    id: "leaderboard",
                    code: "03",
                    label: "SUI LEADERBOARD",
                    icon: Trophy,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`keycap-btn rounded-lg py-2.5 px-3 text-left border transition-colors flex items-center gap-2.5 ${
                      active
                        ? "keycap-cyan"
                        : "bg-slate-900/95 border-slate-700/90 text-slate-200 hover:border-sky-400/70"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-mono-tech text-[9px] opacity-75 leading-none">
                        MODULE {tab.code}
                      </div>
                      <div className="font-display text-xs font-bold tracking-wider truncate mt-0.5">
                        {tab.label}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Module Body */}
            {activeTab === "chat" && (
              <ChatCompanionPanel
                companion={companion}
                messages={messages}
                diaryNotes={diaryNotes}
                quota={quota}
                sending={sendingChat}
                chatError={chatError}
                pinningWalrus={pinningWalrus}
                syncingChain={syncingChain}
                lastWalrus={lastWalrus}
                lastSyncTx={lastTxDigest}
                walletConnected={Boolean(account)}
                onSendMessage={handleSendMessage}
                onPinMemoryWalrus={handlePinMemoryWalrus}
                onSyncMemoryOnChain={handleSyncMemoryOnChain}
              />
            )}

            {activeTab === "quests" && (
              <QuestsWardrobePanel
                companion={companion}
                previewCosmetic={previewCosmetic}
                busyQuestId={busyQuestId}
                busyCosmeticId={busyCosmeticId}
                onClaimQuest={handleClaimQuest}
                onPreviewCosmetic={(cid) => {
                  setPreviewCosmetic(cid);
                  const item = getCosmeticById(cid);
                  if (cid === 1 || cid === 3) {
                    stageRef.current?.setCameraPreset("closeup-face");
                  } else {
                    stageRef.current?.setCameraPreset("hero-front");
                  }
                  stageRef.current?.speak(
                    `Trying on ${item.name}! ${
                      companion.level >= item.requiredLevel
                        ? "Unlocked and ready to equip!"
                        : `Reach Level ${item.requiredLevel} via Daily Quests to unlock!`
                    }`
                  );
                }}
                onEquipCosmetic={handleEquipCosmetic}
              />
            )}

            {activeTab === "leaderboard" && (
              <LeaderboardPanel
                stats={registryStats}
                leaderboard={leaderboard}
                companion={companion}
                loading={loadingBoard}
                simulating={simulatingDryRun}
                dryRun={dryRun}
                onRefresh={fetchOnChainState}
                onSimulateAdopt={handleSimulateAdopt}
              />
            )}
          </div>
        </main>
      )}

      <AiSettingsModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        serverProviders={serverProviders}
        byok={byok}
        onChangeByok={setByok}
        lastMeta={lastAiMeta}
      />
    </div>
  );
}
