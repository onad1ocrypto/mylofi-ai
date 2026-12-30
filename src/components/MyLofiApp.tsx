"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  useCurrentAccount,
  useSignAndExecuteTransaction,
} from "@mysten/dapp-kit";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Sparkles,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { HeaderConsole } from "./HeaderConsole";
import { CmcTickerRibbon } from "./CmcTickerRibbon";
import { CmcMarketHub } from "./CmcMarketHub";
import { LofiGamePosterCard } from "./LofiGamePosterCard";
import { NightlyWalletButton } from "./NightlyWalletButton";
import { LofiStage3D, type LofiStageHandle } from "./LofiStage3D";
import { ChatCompanionPanel, type AccessStage } from "./ChatCompanionPanel";
import { QuestsWardrobePanel } from "./QuestsWardrobePanel";
import { LeaderboardPanel } from "./LeaderboardPanel";
import { AiSettingsModal } from "./AiSettingsModal";
import {
  DAILY_QUESTS,
  QUEST_COOLDOWN_MS,
  STARTER_CATALOG,
  computeLevelFromXp,
  createGuestCompanion,
  getCosmeticById,
  getStarterById,
} from "@/lib/lofi-catalog";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_OPTIONS,
  UI_STRINGS,
  isValidLanguage,
  type AppLanguage,
} from "@/lib/i18n";
import type { MarketHubPayload, MarketSnapshot } from "@/lib/coinmarketcap";
import type { CryptoNewsPayload } from "@/lib/crypto-news";
import {
  REQUIRE_WALLET_GATE,
  explorerObjectUrl,
  explorerTxUrl,
  isAdminWallet,
  isMyLofiContractConfigured,
  shortAddr,
} from "@/lib/sui-config";
import type {
  AiMeta,
  ByokOverrides,
  ChatApiResponse,
  ChatMessage,
  ChatQuotaInfo,
  CompanionTxAction,
  CosmeticId,
  DryRunSummary,
  LeaderboardEntry,
  LofiAnimationClip,
  LofiCompanionState,
  ProviderQuotaAlert,
  QuestId,
  RegistryStats,
  StarterArchetypeId,
  WalrusUploadResult,
} from "@/lib/types";

const LEGACY_STORAGE_KEY_COMPANION = "mylofi_ai_guest_companion_v1";
const STORAGE_KEY_DIARY_PREFIX = "mylofi_ai_diary_notes_v2:";
const STORAGE_KEY_LANG = "mylofi_ai_lang_v1";
const DEFAULT_DIARY_NOTE =
  "Awoke inside the MyLofi AI glacier console on Sui & Walrus.";

type DrawerTab = "quests" | "leaderboard";

interface ServerProviderInfo {
  id: string;
  model: string;
  configured: boolean;
  baseUrl: string;
}

export function MyLofiApp() {
  const account = useCurrentAccount();
  // Execute signed transactions via our Sui Testnet gRPC endpoint (/api/sui/execute)
  // because public Sui Testnet fullnodes have deprecated legacy JSON-RPC.
  const { mutateAsync: signAndExecute } = useSignAndExecuteTransaction({
    execute: async ({ bytes, signature }) => {
      const res = await fetch("/api/sui/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bytes, signature }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        digest?: string;
        effects?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.digest) {
        throw new Error(
          data.error || "Failed to execute transaction on Sui Testnet gRPC."
        );
      }
      return {
        digest: data.digest,
        effects: data.effects ? { bcs: data.effects } : undefined,
      };
    },
  });
  const stageRef = useRef<LofiStageHandle | null>(null);
  const leftColumnRef = useRef<HTMLDivElement | null>(null);
  const chatTopRef = useRef<HTMLDivElement | null>(null);
  const marketHubRef = useRef<HTMLDivElement | null>(null);
  const onChainFetchSeqRef = useRef(0);
  const languageRef = useRef<AppLanguage>(DEFAULT_LANGUAGE);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("quests");
  const [starterDrawerOpen, setStarterDrawerOpen] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>(DEFAULT_LANGUAGE);
  const [market, setMarket] = useState<MarketSnapshot | null>(null);
  const [marketHub, setMarketHub] = useState<MarketHubPayload | null>(null);
  const [cryptoNews, setCryptoNews] = useState<CryptoNewsPayload | null>(null);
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
  const [adoptError, setAdoptError] = useState<string | null>(null);
  const [mintedLockWallet, setMintedLockWallet] = useState<string | null>(null);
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
  const [boardCheckedWallet, setBoardCheckedWallet] = useState<string | null>(
    null
  );
  const [simulatingDryRun, setSimulatingDryRun] = useState(false);
  const [dryRun, setDryRun] = useState<DryRunSummary | null>(null);

  // Multi-provider AI Failover Router settings & Owner-only Quota Alerts
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [serverProviders, setServerProviders] = useState<ServerProviderInfo[]>(
    []
  );
  const [quotaAlerts, setQuotaAlerts] = useState<ProviderQuotaAlert[]>([]);
  const [dismissedAlertSig, setDismissedAlertSig] = useState<string | null>(
    null
  );
  const [byok, setByok] = useState<ByokOverrides>({});
  const [lastAiMeta, setLastAiMeta] = useState<AiMeta | null>(null);

  const contractLive = isMyLofiContractConfigured();
  const walletLocked = REQUIRE_WALLET_GATE && !account;
  const isAdmin = isAdminWallet(account?.address);

  // 3-Stage Web3 Access Model:
  // 1) "visitor": Preview Yeti 3D, CoinMarketCap live hub, News & Leaderboard freely
  // 2) "needs-mint": Connected Nightly Wallet with 0 Yeti NFTs -> inline Pick Starter & Mint
  // 3) "unlocked": Verified on-chain LofiCompanion NFT holder (or Owner wallet) -> Full AI Chat (60/day), Quests, Gear, Walrus
  const currentWalletNorm = account?.address?.trim().toLowerCase() || null;
  const hasMintedNft =
    ownedCompanions.length > 0 ||
    (Boolean(currentWalletNorm) && mintedLockWallet === currentWalletNorm);
  const accessStage: AccessStage = !account
    ? "visitor"
    : isAdmin || hasMintedNft
      ? "unlocked"
      : boardCheckedWallet !== currentWalletNorm
        ? "verifying"
        : "needs-mint";

  useEffect(() => {
    if (!isAdmin && aiModalOpen) {
      setAiModalOpen(false);
    }
  }, [isAdmin, aiModalOpen]);

  // Strict View-Only Guard: Try-On previews ONLY live while the 3D Wardrobe is open.
  // Closing the Menu drawer or leaving the Quests/Wardrobe tab immediately reverts to the actually equipped gear!
  useEffect(() => {
    if (!drawerOpen || drawerTab !== "quests") {
      setPreviewCosmetic((prev) =>
        prev !== companion.equippedCosmetic ? companion.equippedCosmetic : prev
      );
    }
  }, [drawerOpen, drawerTab, companion.equippedCosmetic]);

  // Close drawers with Escape key
  useEffect(() => {
    if (!drawerOpen && !starterDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        setStarterDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, starterDrawerOpen]);

  const showToast = useCallback((msg: string) => {
    setToastBanner(msg);
    setTimeout(() => {
      setToastBanner((prev) => (prev === msg ? null : prev));
    }, 4800);
  }, []);

  // Load saved language on mount and clear legacy unscoped guest progress key
  // so every new wallet / visitor session always starts cleanly at Level 1.
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY_COMPANION);
      const savedLang = localStorage.getItem(STORAGE_KEY_LANG);
      if (isValidLanguage(savedLang)) {
        setLanguage(savedLang);
        languageRef.current = savedLang;
        setMessages((prev) => {
          if (prev.length === 1 && prev[0].id === "welcome-0") {
            return [
              {
                ...prev[0],
                text: UI_STRINGS[savedLang].starterGreetings[0],
              },
            ];
          }
          return prev;
        });
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  // Reset companion, chat, Walrus, quota, and diary strictly per connected wallet.
  // Prevents previous wallet's Level/XP/Gear/History from leaking into a newly connected wallet.
  useEffect(() => {
    const fresh = createGuestCompanion("Frosty", 0);
    setOwnedCompanions([]);
    setCompanion(fresh);
    setAdoptNameInput(fresh.name);
    setPreviewCosmetic(0);
    setQuota(null);
    setChatError(null);
    setAdoptError(null);
    setLastWalrus(null);
    setLastTxDigest(null);
    setMessages([
      {
        id: "welcome-0",
        role: "lofi",
        text: UI_STRINGS[languageRef.current].starterGreetings[0],
        timestamp: Date.now(),
        mood: "CHILL",
        animation: "wave_goodbye_01",
      },
    ]);

    if (!currentWalletNorm) {
      setDiaryNotes([DEFAULT_DIARY_NOTE]);
      return;
    }

    try {
      const savedDiary = localStorage.getItem(
        `${STORAGE_KEY_DIARY_PREFIX}${currentWalletNorm}`
      );
      if (savedDiary) {
        const notes = JSON.parse(savedDiary) as string[];
        if (Array.isArray(notes) && notes.length > 0) {
          setDiaryNotes(notes);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    setDiaryNotes([DEFAULT_DIARY_NOTE]);
  }, [currentWalletNorm]);

  const handleChangeLanguage = (nextLang: AppLanguage) => {
    setLanguage(nextLang);
    try {
      localStorage.setItem(STORAGE_KEY_LANG, nextLang);
    } catch {
      // ignore
    }
    // Update the initial welcome bubble if the user hasn't chatted yet
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === "welcome-0") {
        return [
          {
            ...prev[0],
            text: UI_STRINGS[nextLang].starterGreetings[companion.archetype],
          },
        ];
      }
      return prev;
    });
  };

  // Fetch cached CoinMarketCap live market snapshot (60s) + Market Hub intelligence (3m)
  useEffect(() => {
    const loadMarket = () => {
      fetch("/api/crypto/market")
        .then((r) => r.json())
        .then((data: MarketSnapshot) => {
          if (data && Array.isArray(data.quotes)) setMarket(data);
        })
        .catch(() => {});
    };
    const loadHub = () => {
      fetch("/api/crypto/hub")
        .then((r) => r.json())
        .then((data: MarketHubPayload) => {
          if (data && data.source === "coinmarketcap") setMarketHub(data);
        })
        .catch(() => {});
    };
    const loadNews = () => {
      fetch("/api/crypto/news")
        .then((r) => r.json())
        .then((data: CryptoNewsPayload) => {
          if (data && Array.isArray(data.items)) setCryptoNews(data);
        })
        .catch(() => {});
    };
    loadMarket();
    loadHub();
    loadNews();
    const id1 = setInterval(loadMarket, 60 * 1000);
    const id2 = setInterval(loadHub, 3 * 60 * 1000);
    const id3 = setInterval(loadNews, 5 * 60 * 1000);
    return () => {
      clearInterval(id1);
      clearInterval(id2);
      clearInterval(id3);
    };
  }, []);

  // Persist diary notes strictly scoped to the active wallet address
  useEffect(() => {
    if (!currentWalletNorm) return;
    try {
      localStorage.setItem(
        `${STORAGE_KEY_DIARY_PREFIX}${currentWalletNorm}`,
        JSON.stringify(diaryNotes.slice(-20))
      );
    } catch {
      // ignore
    }
  }, [diaryNotes, currentWalletNorm]);

  // Fetch AI failover provider status (+ Owner-only API quota/limit exhaustion alerts every 60s)
  useEffect(() => {
    const loadAiStatus = () => {
      const qs =
        isAdmin && account?.address
          ? `?wallet=${encodeURIComponent(account.address)}`
          : "";
      fetch(`/api/ai/status${qs}`, { cache: "no-store" })
        .then((r) => r.json())
        .then(
          (data: {
            providers?: ServerProviderInfo[];
            quotaAlerts?: ProviderQuotaAlert[];
          }) => {
            if (Array.isArray(data.providers)) setServerProviders(data.providers);
            if (isAdmin && Array.isArray(data.quotaAlerts)) {
              setQuotaAlerts(data.quotaAlerts);
            } else if (!isAdmin) {
              setQuotaAlerts([]);
            }
          }
        )
        .catch(() => {});
    };

    loadAiStatus();
    if (!isAdmin) return;
    const id = setInterval(loadAiStatus, 60 * 1000);
    return () => clearInterval(id);
  }, [isAdmin, account?.address]);

  // Fetch live Sui Testnet Leaderboard + owned LofiCompanion Dynamic NFTs
  const fetchOnChainState = useCallback(async () => {
    const seq = ++onChainFetchSeqRef.current;
    const walletForFetch = account?.address?.trim().toLowerCase() || null;
    setLoadingBoard(true);
    try {
      const qs = account?.address
        ? `?owner=${encodeURIComponent(account.address)}`
        : "";
      const res = await fetch(`/api/sui/leaderboard${qs}`, { cache: "no-store" });
      if (!res.ok || seq !== onChainFetchSeqRef.current) return;
      const data = (await res.json()) as {
        stats?: RegistryStats;
        leaderboard?: LeaderboardEntry[];
        ownedCompanions?: LofiCompanionState[];
      };
      if (seq !== onChainFetchSeqRef.current) return;
      if (data.stats) setRegistryStats(data.stats);
      if (Array.isArray(data.leaderboard)) setLeaderboard(data.leaderboard);
      if (Array.isArray(data.ownedCompanions)) {
        setOwnedCompanions(data.ownedCompanions);
        if (data.ownedCompanions.length > 0) {
          const top = data.ownedCompanions[0];
          setCompanion(top);
          setAdoptNameInput(top.name);
          setPreviewCosmetic(top.equippedCosmetic);
        } else {
          setCompanion((prev) => {
            if (
              prev.source === "onchain" ||
              prev.xp > 0 ||
              prev.level > 1 ||
              prev.equippedCosmetic !== 0
            ) {
              return createGuestCompanion("Frosty", prev.archetype);
            }
            return prev;
          });
          setPreviewCosmetic(0);
        }
      }
    } catch {
      // keep existing state
    } finally {
      if (seq === onChainFetchSeqRef.current) {
        setBoardCheckedWallet(walletForFetch);
        setLoadingBoard(false);
      }
    }
  }, [account?.address]);

  useEffect(() => {
    fetchOnChainState();
  }, [fetchOnChainState]);

  // Switch Starter Archetype (allowed freely in Guest Demo or before minting your 1st NFT)
  const handleSelectStarter = (arch: StarterArchetypeId) => {
    if (account && hasMintedNft) {
      showToast(
        "Your wallet already minted a Yeti NFT — your starter archetype is permanently locked."
      );
      return;
    }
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
    stageRef.current?.speak(UI_STRINGS[language].starterGreetings[arch]);
  };

  // Prepare transaction via Sui Testnet gRPC (checks gas balance + resolves SharedObjects)
  // then sign with Nightly Wallet on sui:testnet and broadcast via gRPC /api/sui/execute.
  const executeCompanionTx = useCallback(
    async (action: CompanionTxAction) => {
      if (!account?.address) {
        throw new Error("Connect your Sui Wallet on Sui Testnet first.");
      }

      const prepRes = await fetch("/api/sui/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          sender: account.address,
        }),
      });
      const prep = (await prepRes.json()) as {
        ok?: boolean;
        txJson?: string;
        error?: string;
        code?: string;
      };

      if (!prepRes.ok || !prep.ok || !prep.txJson) {
        throw new Error(
          prep.error || "Failed to prepare transaction on Sui Testnet."
        );
      }

      return await signAndExecute({
        transaction: prep.txJson,
        chain: "sui:testnet",
      });
    },
    [account?.address, signAndExecute]
  );

  // Adopt real LofiCompanion Dynamic NFT on Sui Testnet
  const handleAdoptOnChain = async () => {
    const cleanName = adoptNameInput.trim().slice(0, 24) || "Frosty";
    setAdoptError(null);
    if (!account) {
      setCompanion((prev) => ({ ...prev, name: cleanName }));
      showToast(
        `Renamed local companion to "${cleanName}". Connect a Sui Wallet to mint as a real Dynamic NFT!`
      );
      return;
    }
    if (!contractLive) {
      const msg = "Move package ID not configured yet.";
      setAdoptError(msg);
      showToast(msg);
      return;
    }
    if (hasMintedNft) {
      const msg =
        "This wallet has already minted a Lofi Yeti NFT (limit: 1 NFT per wallet).";
      setAdoptError(msg);
      showToast(msg);
      return;
    }

    setAdopting(true);
    try {
      const result = await executeCompanionTx({
        kind: "adopt",
        name: cleanName,
        archetype: companion.archetype,
      });
      setLastTxDigest(result.digest);
      setMintedLockWallet(currentWalletNorm);
      setAdoptError(null);
      stageRef.current?.triggerCelebration(
        `I'm officially alive on Sui Testnet as ${cleanName}! Let's climb the leaderboard!`
      );
      showToast(`Adopted ${cleanName} on Sui Testnet! Tx: ${result.digest.slice(0, 12)}...`);
      setTimeout(() => fetchOnChainState(), 2200);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Adopt transaction rejected.";
      setAdoptError(msg);
      showToast(msg);
    } finally {
      setAdopting(false);
    }
  };

  // Open-topic Crypto & Sui AI Chat (Requires Nightly Wallet + Minted Yeti NFT, or Owner Wallet)
  const handleSendMessage = async (text: string) => {
    if (accessStage !== "unlocked") {
      showToast(UI_STRINGS[language].lockedToastHint);
      return;
    }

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
          language,
          byok: isAdmin ? byok : undefined,
        }),
      });

      const data = (await res.json()) as Partial<ChatApiResponse> & {
        error?: string;
      };
      if (data.quota) setQuota(data.quota);
      if (isAdmin && Array.isArray(data.meta?.quotaAlerts)) {
        setQuotaAlerts(data.meta.quotaAlerts);
      }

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

      // Keep Frosty in grounded idle so the dedicated conversational answering animation
      // (warm head nods, gentle tilts, and relaxed hand gestures synced to voice) plays cleanly on every reply.
      stageRef.current?.playAnimation("idle", false);
      stageRef.current?.speak(data.reply);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Network error");
    } finally {
      setSendingChat(false);
    }
  };

  // Pin AI Memory Diary JSON permanently on Walrus Testnet (Requires NFT or Owner)
  const handlePinMemoryWalrus = async () => {
    if (accessStage !== "unlocked") {
      showToast(UI_STRINGS[language].lockedToastHint);
      return;
    }
    setPinningWalrus(true);
    try {
      const res = await fetch("/api/walrus/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: account?.address,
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
      const result = await executeCompanionTx({
        kind: "sync_walrus",
        companionId: companion.objectId,
        walrusBlobId: blobId,
        mood: companion.mood,
        iqBonus: 10,
      });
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

  // Claim one of the 4 Daily Quests (Requires Nightly Wallet + Minted Yeti NFT, or Owner)
  const handleClaimQuest = async (questId: QuestId) => {
    if (accessStage !== "unlocked") {
      showToast(UI_STRINGS[language].lockedToastHint);
      return;
    }
    const q = DAILY_QUESTS[questId];
    if (!q) return;
    setBusyQuestId(questId);

    try {
      if (account && companion.source === "onchain" && companion.objectId && contractLive) {
        const result = await executeCompanionTx({
          kind: "claim_quest",
          companionId: companion.objectId,
          questId,
        });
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

  // Equip unlocked 3D cosmetic permanently (Requires Nightly Wallet + Minted Yeti NFT, or Owner)
  const handleEquipCosmetic = async (cosmeticId: CosmeticId) => {
    if (accessStage !== "unlocked") {
      showToast(UI_STRINGS[language].lockedToastHint);
      return;
    }
    const item = getCosmeticById(cosmeticId);
    if (companion.level < item.requiredLevel) return;
    setPreviewCosmetic(cosmeticId);
    setBusyCosmeticId(cosmeticId);

    try {
      if (account && companion.source === "onchain" && companion.objectId && contractLive) {
        const result = await executeCompanionTx({
          kind: "equip_cosmetic",
          companionId: companion.objectId,
          cosmeticId,
        });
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
  // Belt-and-suspenders invariant: locked Try-On cosmetics can NEVER remain rendered once the Wardrobe drawer closes!
  const effectiveDisplayedCosmetic: CosmeticId =
    drawerOpen && drawerTab === "quests"
      ? previewCosmetic
      : companion.equippedCosmetic;
  const previewCosmeticDef = getCosmeticById(effectiveDisplayedCosmetic);
  const isPreviewingLocked = companion.level < previewCosmeticDef.requiredLevel;
  const t = UI_STRINGS[language];

  const nowForBadge = Date.now();
  const availableQuestsCount = DAILY_QUESTS.filter((q) => {
    const lastMs = companion.questLastClaimedMs[q.id] || 0;
    return !lastMs || lastMs + QUEST_COOLDOWN_MS <= nowForBadge;
  }).length;

  const hasTicker = Boolean(market && market.quotes.length > 0);
  const activeAlertSig =
    isAdmin && quotaAlerts.length > 0
      ? quotaAlerts.map((a) => `${a.provider}:${a.statusCode}:${a.hitAtMs}`).join("|")
      : null;
  const showOwnerQuotaBanner = Boolean(
    isAdmin && activeAlertSig && dismissedAlertSig !== activeAlertSig
  );

  return (
    <div
      className={`desktop-locked-shell min-h-screen flex flex-col ${
        hasTicker ? "pt-[96px]" : "pt-[62px]"
      }`}
    >
      <HeaderConsole
        lastAiMeta={lastAiMeta}
        configuredProvidersCount={configuredProvidersCount}
        quotaAlertsCount={isAdmin ? quotaAlerts.length : 0}
        contractLive={contractLive}
        isAdmin={isAdmin}
        language={language}
        availableQuestsCount={availableQuestsCount}
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenAiSettings={() => {
          if (isAdmin) setAiModalOpen(true);
        }}
      />

      {/* Continuous Left-Scrolling CMC Top 10 + Sui & Memecoins Ticker right beneath Headline */}
      <CmcTickerRibbon
        market={market}
        companionName={companion.name}
        sending={sendingChat}
        language={language}
        onAskCoin={handleSendMessage}
      />

      {/* OWNER-ONLY API LIMIT / QUOTA EXHAUSTED ALERT BANNER (Invisible to regular users) */}
      {showOwnerQuotaBanner && (
        <div
          className={`fixed ${
            hasTicker ? "top-[102px]" : "top-[70px]"
          } left-1/2 -translate-x-1/2 z-40 max-w-3xl w-[calc(100%-2rem)]`}
        >
          <div className="rounded-lg bg-rose-950/94 backdrop-blur-md border border-rose-400/75 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-xs text-rose-100 shadow-2xl">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">
                <strong className="text-amber-200">OWNER API LIMIT ALERT:</strong>{" "}
                {quotaAlerts
                  .map((a) => `${a.provider.toUpperCase()} (HTTP ${a.statusCode})`)
                  .join(", ")}{" "}
                — limit/kuota habis, auto-failover aktif.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAiModalOpen(true)}
                className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/60 text-amber-200 hover:bg-amber-400/30 font-bold text-[10px] uppercase"
              >
                CEK AI ROUTER
              </button>
              <button
                type="button"
                onClick={() => setDismissedAlertSig(activeAlertSig)}
                aria-label="Dismiss API limit alert"
                className="p-0.5 rounded text-rose-200/80 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Live Toast Feedback Bar (never shifts header or 3D Yeti layout) */}
      {toastBanner && (
        <div
          className={`fixed ${
            hasTicker ? "top-[102px]" : "top-[70px]"
          } left-1/2 -translate-x-1/2 z-40 max-w-2xl w-[calc(100%-2rem)]`}
        >
          <div className="rounded-lg bg-sky-950/92 backdrop-blur-md border border-sky-400/60 px-3.5 py-2 flex items-center justify-between gap-2 font-mono-tech text-xs text-sky-100 shadow-2xl">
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
            <NightlyWalletButton connectLabel="CONNECT SUI WALLET" />
          </div>
        </main>
      ) : (
        <main className="flex-1 min-h-0 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-3 grid lg:grid-cols-[minmax(0,1fr)_355px] xl:grid-cols-[minmax(0,1fr)_380px] gap-4 items-stretch">
          {/* RIGHT ON PC (TOP ON MOBILE): Locked Stationary 3D Lofi Stage (never scrolls with chat!) */}
          <div className="order-1 lg:order-2 min-w-0 min-h-0 lg:h-full lg:overflow-hidden flex flex-col">
            <LofiStage3D
              ref={stageRef}
              archetype={companion.archetype}
              previewCosmetic={effectiveDisplayedCosmetic}
              isPreviewingLocked={isPreviewingLocked}
              activeAnimation={activeAnimation}
              onSelectAnimation={setActiveAnimation}
              companionName={companion.name}
              level={companion.level}
              stamina={companion.stamina}
              speed={companion.speed}
              intelligence={companion.intelligence}
              mood={companion.mood}
              isThinking={sendingChat}
              walrusReady={Boolean(lastWalrus || companion.walrusMemoryBlobId)}
              suiReady={contractLive}
              walletAddress={account?.address}
              language={language}
              starterMenuOpen={starterDrawerOpen}
              onToggleStarterMenu={() => setStarterDrawerOpen((v) => !v)}
            />
          </div>

          {/* LEFT ON PC (BOTTOM ON MOBILE): Independently Scrollable Feed (AI Chat on Top + CMC Market Hub Below!) */}
          <div
            ref={leftColumnRef}
            className="order-2 lg:order-1 min-w-0 min-h-0 lg:h-full lg:overflow-y-auto overscroll-contain lg:pr-1 flex flex-col gap-3.5"
          >
            <div
              ref={chatTopRef}
              className={`console-module chat-border-glint ${
                sendingChat ? "chat-border-glint-thinking" : ""
              } rounded-xl p-2.5 flex flex-col shrink-0 scroll-mt-[104px] ${
                hasTicker
                  ? "lg:h-[calc(100vh-124px)] lg:min-h-[460px]"
                  : "lg:h-[calc(100vh-90px)] lg:min-h-[460px]"
              }`}
            >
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
                accessStage={accessStage}
                isAdmin={isAdmin}
                language={language}
                hasMarketHub={Boolean(
                  (marketHub && marketHub.source === "coinmarketcap") ||
                    (cryptoNews && cryptoNews.items.length > 0)
                )}
                adoptNameInput={adoptNameInput}
                adopting={adopting}
                adoptError={adoptError}
                onChangeAdoptName={setAdoptNameInput}
                onSelectStarter={handleSelectStarter}
                onAdoptOnChain={handleAdoptOnChain}
                onScrollToHub={() => {
                  const isDesktop =
                    typeof window !== "undefined" && window.innerWidth >= 1024;
                  if (isDesktop && leftColumnRef.current && marketHubRef.current) {
                    leftColumnRef.current.scrollTo({
                      top: Math.max(0, marketHubRef.current.offsetTop - 6),
                      behavior: "smooth",
                    });
                  } else {
                    marketHubRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }
                }}
                onClearChat={() => {
                  setChatError(null);
                  setMessages([
                    {
                      id: `welcome-${Date.now()}`,
                      role: "lofi",
                      text: UI_STRINGS[language].starterGreetings[
                        companion.archetype
                      ],
                      timestamp: Date.now(),
                      mood: "CHILL",
                      animation: "idle",
                    },
                  ]);
                }}
                onSendMessage={handleSendMessage}
                onReplayVoice={(txt) => stageRef.current?.speak(txt, true)}
                onPinMemoryWalrus={handlePinMemoryWalrus}
                onSyncMemoryOnChain={handleSyncMemoryOnChain}
              />
            </div>

            {/* Scroll Down on Left Column -> Live CoinMarketCap Market Status, Trending Coins, News, Sui Board & Sectors */}
            <div ref={marketHubRef} className="scroll-mt-[104px]">
              <CmcMarketHub
                hub={marketHub}
                news={cryptoNews}
                companionName={companion.name}
                sending={sendingChat}
                language={language}
                onBackToChat={() => {
                  const isDesktop =
                    typeof window !== "undefined" && window.innerWidth >= 1024;
                  if (isDesktop && leftColumnRef.current) {
                    leftColumnRef.current.scrollTo({ top: 0, behavior: "smooth" });
                  } else {
                    chatTopRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }
                }}
                onAskCoin={(prompt) => {
                  const isDesktop =
                    typeof window !== "undefined" && window.innerWidth >= 1024;
                  if (isDesktop && leftColumnRef.current) {
                    leftColumnRef.current.scrollTo({ top: 0, behavior: "smooth" });
                  } else {
                    chatTopRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }
                  handleSendMessage(prompt);
                }}
              />
            </div>

            {/* Bottom of Left Scrollable Feed -> LOFI ICE ESCAPE 3D Game Poster & Link */}
            <LofiGamePosterCard language={language} variant="banner" />
          </div>
        </main>
      )}

      {/* LEFT SIDE HAMBURGER DRAWER: Quests, 3D Wardrobe & On-Chain Leaderboard
          Leaves the 3D Yeti visible on the right on PC so 3D Wardrobe Try-On updates live! */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 lg:bg-slate-950/35 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-full max-w-[540px] h-full console-module border-y-0 border-l-0 shadow-2xl flex flex-col">
            {/* Drawer Header */}
            <div className="px-4 py-3.5 border-b border-slate-700/70 flex items-center justify-between gap-2 shrink-0">
              <div>
                <div className="font-display text-sm font-bold tracking-wider text-slate-50 uppercase">
                  {t.drawerTitle}
                </div>
                <div className="font-mono-tech text-[10px] text-slate-400 mt-0.5">
                  LV.{companion.level} · {companion.xp} XP · {companion.name.toUpperCase()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu drawer"
                className="p-1.5 rounded-md bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:border-sky-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Language Switcher inside Menu Drawer (7 Languages, Default: English) */}
            <div className="px-4 pt-3 pb-2 border-b border-slate-800/80 shrink-0">
              <div className="flex items-center gap-1.5 font-mono-tech text-[10px] text-slate-400 uppercase tracking-wider mb-1.5">
                <Globe className="w-3.5 h-3.5 text-sky-400" />
                <span>LANGUAGE</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LANGUAGE_OPTIONS.map((opt) => {
                  const active = opt.code === language;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => handleChangeLanguage(opt.code)}
                      className={`px-2 py-1 rounded font-mono-tech text-[10px] border transition-colors ${
                        active
                          ? "bg-sky-500/25 border-sky-400 text-sky-100 font-bold"
                          : "bg-slate-900/90 border-slate-700/80 text-slate-300 hover:border-sky-400/60 hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2-Tab Switcher inside Side Drawer */}
            <div className="px-4 pt-3 pb-2 grid grid-cols-2 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerTab("quests")}
                className={`keycap-btn rounded-lg py-2 px-3 text-left border transition-colors flex items-center gap-2 ${
                  drawerTab === "quests"
                    ? "keycap-cyan"
                    : "bg-slate-900/95 border-slate-700/90 text-slate-200 hover:border-sky-400/70"
                }`}
              >
                <Zap className="w-4 h-4 shrink-0" />
                <div className="font-display text-xs font-bold tracking-wider truncate">
                  {t.tabQuests}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab("leaderboard")}
                className={`keycap-btn rounded-lg py-2 px-3 text-left border transition-colors flex items-center gap-2 ${
                  drawerTab === "leaderboard"
                    ? "keycap-cyan"
                    : "bg-slate-900/95 border-slate-700/90 text-slate-200 hover:border-sky-400/70"
                }`}
              >
                <Trophy className="w-4 h-4 shrink-0" />
                <div className="font-display text-xs font-bold tracking-wider truncate">
                  {t.tabLeaderboard}
                </div>
              </button>
            </div>

            {/* Scrollable Drawer Body */}
            <div className="flex-1 overflow-y-auto px-4 pb-5 pt-1">
              {drawerTab === "quests" && (
                <QuestsWardrobePanel
                  companion={companion}
                  previewCosmetic={previewCosmetic}
                  busyQuestId={busyQuestId}
                  busyCosmeticId={busyCosmeticId}
                  accessLocked={accessStage !== "unlocked"}
                  language={language}
                  onClaimQuest={handleClaimQuest}
                  onPreviewCosmetic={(cid) => {
                    // Clicking VIEWING again toggles preview cleanly back to equipped gear
                    if (
                      cid === previewCosmetic &&
                      cid !== companion.equippedCosmetic
                    ) {
                      setPreviewCosmetic(companion.equippedCosmetic);
                      stageRef.current?.setCameraPreset("hero-front");
                      return;
                    }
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
                  onResetPreview={() => {
                    setPreviewCosmetic(companion.equippedCosmetic);
                    stageRef.current?.setCameraPreset("hero-front");
                  }}
                  onEquipCosmetic={handleEquipCosmetic}
                />
              )}

              {drawerTab === "leaderboard" && (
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

            {/* Bottom of Side Menu Drawer -> Compact LOFI ICE ESCAPE Game Poster Shortcut */}
            <div className="px-4 py-3 border-t border-slate-700/70 bg-slate-950/55 shrink-0">
              <LofiGamePosterCard language={language} variant="compact" />
            </div>
          </aside>
        </div>
      )}

      {/* RIGHT-SIDE TRANSPARENT FROSTED GLASS STARTER MENU
          Floats neatly next to the 3D Yeti on PC so switching starters & eyewear previews LIVE without blocking Frosty! */}
      {starterDrawerOpen && (
        <div className="fixed inset-0 z-50 pointer-events-auto">
          <div
            className="fixed inset-0 bg-slate-950/35 lg:bg-transparent"
            onClick={() => setStarterDrawerOpen(false)}
          />
          <aside
            aria-label="Choose 3D Starter Menu"
            className={`fixed right-3 ${
              hasTicker ? "top-[104px]" : "top-[72px]"
            } lg:right-[396px] xl:right-[424px] z-10 w-[calc(100vw-1.5rem)] max-w-[330px] rounded-xl bg-[#0d192e]/72 backdrop-blur-xl border border-sky-200/28 shadow-[0_18px_46px_rgba(2,8,20,0.58)] p-4 flex flex-col gap-3`}
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-sky-200/15">
              <div>
                <div className="font-display text-xs font-bold tracking-wider text-sky-100 uppercase">
                  {t.chooseStarterTitle}
                </div>
                <div className="font-mono-tech text-[10px] text-slate-300/80 mt-0.5">
                  {companion.source === "onchain" && companion.objectId ? (
                    <a
                      href={explorerObjectUrl(companion.objectId)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-300 underline"
                    >
                      ON-CHAIN NFT {shortAddr(companion.objectId, 6, 4)}
                    </a>
                  ) : account ? (
                    t.readyToMintTag
                  ) : (
                    t.previewMenuTag
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStarterDrawerOpen(false)}
                aria-label="Close starter menu"
                className="p-1.5 rounded-md bg-slate-900/70 border border-slate-700/80 text-slate-300 hover:text-white hover:border-sky-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Starter Archetypes with Clear Eyewear Style Hints */}
            <div className="flex flex-col gap-2">
              {STARTER_CATALOG.map((st) => {
                const selected = companion.archetype === st.id;
                const lockedOther = Boolean(account && hasMintedNft && !selected);
                const glassesNote =
                  st.id === 0
                    ? "Graphite Wayfarer Clear"
                    : st.id === 1
                      ? "Titanium Aviator Clear"
                      : "Champagne Gold Round Clear";
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={lockedOther}
                    onClick={() => handleSelectStarter(st.id)}
                    className={`keycap-btn rounded-lg p-2.5 text-left border transition-colors ${
                      selected
                        ? hasMintedNft && account
                          ? "bg-emerald-500/20 border-emerald-400/85 text-white"
                          : "bg-sky-500/24 border-sky-300/85 text-white"
                        : lockedOther
                          ? "bg-slate-950/35 border-slate-800/70 text-slate-500 opacity-55 cursor-not-allowed"
                          : "bg-slate-950/55 border-slate-700/70 text-slate-200 hover:border-sky-400/60 hover:bg-slate-900/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold leading-tight">
                        {st.name}
                      </span>
                      {account && hasMintedNft ? (
                        selected ? (
                          <span className="font-mono-tech text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/60 text-emerald-200 shrink-0">
                            MINTED
                          </span>
                        ) : (
                          <span className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-400 shrink-0 flex items-center gap-0.5">
                            <Lock className="w-2.5 h-2.5" /> LOCKED
                          </span>
                        )
                      ) : (
                        <span className="font-mono-tech text-[9px] text-orange-300 shrink-0">
                          {st.specialty}
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tech text-[9px] text-sky-200/80 mt-1">
                      Eyewear: {glassesNote}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Name & Adopt Dynamic NFT Row (locked to 1 NFT per wallet once minted!) */}
            <div className="pt-2 border-t border-sky-200/15 flex flex-col gap-2">
              {account && hasMintedNft ? (
                <div className="rounded-lg bg-emerald-950/60 border border-emerald-400/50 p-2.5 flex flex-col gap-1">
                  <div className="font-mono-tech text-[10px] font-bold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>1/1 YETI NFT MINTED · LOCKED</span>
                  </div>
                  <div className="font-mono-tech text-[10px] text-slate-200">
                    Each wallet can only mint 1 character NFT based on your initial choice.
                  </div>
                  {companion.objectId && (
                    <a
                      href={explorerObjectUrl(companion.objectId)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono-tech text-[10px] text-sky-300 hover:text-sky-200 underline inline-flex items-center gap-1 mt-0.5"
                    >
                      View on Suiscan <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    maxLength={24}
                    value={adoptNameInput}
                    onChange={(e) => setAdoptNameInput(e.target.value)}
                    placeholder={t.namePlaceholder}
                    className="w-full min-w-0 console-well rounded-md px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    disabled={adopting}
                    onClick={handleAdoptOnChain}
                    className="w-full keycap-btn keycap-orange rounded-md px-3 py-2 font-display text-[11px] font-bold tracking-wider uppercase flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {adopting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {account ? t.mintAdoptBtn : t.setNameBtn}
                  </button>
                  {adoptError && (
                    <div className="rounded-md px-2.5 py-1.5 bg-rose-950/70 border border-rose-400/55 font-mono-tech text-[10px] text-rose-100 leading-relaxed">
                      {adoptError}
                    </div>
                  )}
                </>
              )}

              {ownedCompanions.length > 1 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-800/80">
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
          </aside>
        </div>
      )}

      {isAdmin && (
        <AiSettingsModal
          open={aiModalOpen}
          onClose={() => setAiModalOpen(false)}
          serverProviders={serverProviders}
          quotaAlerts={quotaAlerts}
          onQuotaAlertsUpdate={setQuotaAlerts}
          byok={byok}
          onChangeByok={setByok}
          lastMeta={lastAiMeta}
          walletAddress={account?.address}
        />
      )}
    </div>
  );
}
