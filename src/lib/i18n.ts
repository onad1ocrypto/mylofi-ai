import type { StarterArchetypeId } from "./types";

export type AppLanguage = "en" | "id" | "zh" | "vi" | "th" | "ru" | "es";

export interface LanguageOption {
  code: AppLanguage;
  short: string;
  label: string;
  aiName: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: "en", short: "EN", label: "English", aiName: "English" },
  { code: "id", short: "ID", label: "Bahasa Indonesia", aiName: "Indonesian" },
  { code: "zh", short: "中文", label: "中文 (Chinese)", aiName: "Simplified Chinese" },
  { code: "vi", short: "VI", label: "Tiếng Việt", aiName: "Vietnamese" },
  { code: "th", short: "ไทย", label: "ภาษาไทย", aiName: "Thai" },
  { code: "ru", short: "RU", label: "Русский", aiName: "Russian" },
  { code: "es", short: "ES", label: "Español", aiName: "Spanish" },
];

export const DEFAULT_LANGUAGE: AppLanguage = "en";

export interface UiStrings {
  headerSubtitle: string;
  menuBtn: string;
  drawerTitle: string;
  connectNightly: string;
  tabChat: string;
  tabQuests: string;
  tabLeaderboard: string;
  chatHeaderBadge: string;
  chatPlaceholder: (name: string) => string;
  sendBtn: string;
  thinkingText: (name: string) => string;
  walrusTitle: string;
  walrusDesc: string;
  pinWalrusBtn: string;
  pinningBtn: string;
  chooseStarterTitle: string;
  namePlaceholder: string;
  mintAdoptBtn: string;
  setNameBtn: string;
  sayHiBtn: string;
  speakingBtn: string;
  voiceOn: string;
  voiceOff: string;
  nightlyNoticeTitle: string;
  nightlyNoticeBody: string;
  nightlyMissingTitle: string;
  nightlyMissingBody: string;
  installNightlyBtn: string;
  // Wallet modal & account menu strings
  walletModalTitle: string;
  walletModalSub: string;
  walletConnectedLabel: string;
  walletCopyAddress: string;
  walletCopied: string;
  walletDisconnect: string;
  walletConnectBtn: string;
  walletConnectingBtn: string;
  walletDetectedHint: string;
  walletOtherDisabled: string;
  walletUseNightlyOnly: string;
  // 3-Stage Onboarding & Quota strings
  stagePreviewBadge: string;
  stageStep1Label: string;
  stageStep2Label: string;
  stageStep3Label: string;
  lockedVisitorTitle: string;
  lockedVisitorBody: string;
  lockedMintTitle: string;
  lockedMintBody: string;
  faucetHint: string;
  faucetLinkLabel: string;
  questsLockedNotice: string;
  verifyingNftText: string;
  unlimitedQuotaLabel: string;
  chatsQuotaSuffix: string;
  perDaySuffix: string;
  previewMenuTag: string;
  readyToMintTag: string;
  lockedToastHint: string;
  quickPrompts: [string, string, string, string];
  starterGreetings: Record<StarterArchetypeId, string>;
}

export const UI_STRINGS: Record<AppLanguage, UiStrings> = {
  en: {
    headerSubtitle:
      "LIVING 3D AI YETI COMPANION · DYNAMIC NFT ON SUI · WALRUS MEMORY DIARY",
    menuBtn: "MENU",
    drawerTitle: "QUESTS, 3D GEAR & LEADERBOARD",
    connectNightly: "CONNECT NIGHTLY",
    tabChat: "AI CHAT & WALRUS",
    tabQuests: "QUESTS & 3D GEAR",
    tabLeaderboard: "SUI LEADERBOARD",
    chatHeaderBadge: "SUI & CRYPTO MARKET AI · COINMARKETCAP · MEMECOINS · DEFI",
    chatPlaceholder: (name) =>
      `Ask ${name} about Sui, $LOFI, memecoins, DeFi, or live CoinMarketCap crypto prices...`,
    sendBtn: "SEND",
    thinkingText: (name) => `${name} is thinking...`,
    walrusTitle: "WALRUS AI MEMORY DIARY",
    walrusDesc:
      "Archive your companion's chat memories permanently on Walrus Testnet JSON storage & bind the blob ID on Sui.",
    pinWalrusBtn: "PIN TO WALRUS",
    pinningBtn: "PINNING...",
    chooseStarterTitle: "CHOOSE 3D STARTER ARCHETYPE",
    namePlaceholder: "Name your Yeti...",
    mintAdoptBtn: "MINT YETI NFT",
    setNameBtn: "SET NAME",
    sayHiBtn: "SAY HI",
    speakingBtn: "SPEAKING...",
    voiceOn: "VOICE ON",
    voiceOff: "VOICE OFF",
    nightlyNoticeTitle: "NIGHTLY WALLET ONLY (VERCEL HOSTING)",
    nightlyNoticeBody:
      "Wallet login on .vercel.app currently supports Nightly Wallet only (Sui Testnet). Other Sui wallets are not supported on Vercel domains.",
    nightlyMissingTitle: "NIGHTLY WALLET NOT DETECTED",
    nightlyMissingBody:
      "Install the Nightly Wallet browser extension and switch to Sui Testnet to mint your Dynamic NFT and claim on-chain quests.",
    installNightlyBtn: "INSTALL NIGHTLY WALLET",
    walletModalTitle: "CONNECT SUI WALLET",
    walletModalSub: "SUI TESTNET · NIGHTLY WALLET REQUIRED",
    walletConnectedLabel: "CONNECTED",
    walletCopyAddress: "COPY ADDRESS",
    walletCopied: "ADDRESS COPIED!",
    walletDisconnect: "DISCONNECT WALLET",
    walletConnectBtn: "CONNECT",
    walletConnectingBtn: "CONNECTING NIGHTLY...",
    walletDetectedHint: "DETECTED · READY FOR SUI TESTNET",
    walletOtherDisabled: "OTHER DETECTED WALLETS (DISABLED ON .VERCEL.APP)",
    walletUseNightlyOnly: "USE NIGHTLY ONLY",
    stagePreviewBadge: "PREVIEW MODE",
    stageStep1Label: "① Connect Nightly",
    stageStep2Label: "② Mint Yeti NFT",
    stageStep3Label: "③ Full Access",
    lockedVisitorTitle: "CONNECT NIGHTLY WALLET TO UNLOCK AI & QUESTS",
    lockedVisitorBody:
      "Explore the 3D Yeti showcase, live CoinMarketCap ticker, crypto news, and leaderboard freely. To unlock AI Chat (60 chats/day), Daily Quests, 3D Gear, and Walrus Memory backup, connect Nightly Wallet (Sui Testnet) and mint your Yeti NFT.",
    lockedMintTitle: "PICK YOUR 3D STARTER & MINT YETI NFT",
    lockedMintBody:
      "Nightly Wallet connected! Choose 1 of 3 starter Yetis, name your companion, and mint your Dynamic NFT on Sui Testnet to unlock AI Chat (60/day), Daily Quests, 3D Gear, and Walrus Memory.",
    faucetHint: "Need free Sui Testnet gas?",
    faucetLinkLabel: "Get SUI from Faucet",
    questsLockedNotice:
      "Connect Nightly Wallet and mint your Yeti NFT on Sui Testnet to claim Daily Quests and equip 3D Gear permanently. Live 3D Try-On preview is free!",
    verifyingNftText: "Checking your Yeti NFT ownership on Sui Testnet...",
    unlimitedQuotaLabel: "OWNER · UNLIMITED",
    chatsQuotaSuffix: "CHATS",
    perDaySuffix: "/DAY",
    previewMenuTag: "PREVIEW · CONNECT NIGHTLY TO MINT",
    readyToMintTag: "WALLET CONNECTED · READY TO MINT",
    lockedToastHint:
      "Connect Nightly Wallet & mint your Yeti NFT first to chat with Frosty AI!",
    quickPrompts: [
      "What makes $LOFI & the Lofi Foundation mission special on Sui?",
      "Check live SUI, BTC, and ETH market vibes from CoinMarketCap!",
      "Break down top Sui memecoins like LOFI, BLUB, FUD, and HIPPO!",
      "Which Sui DeFi & Walrus projects should builders watch right now?",
    ],
    starterGreetings: {
      0: "Yo! Headphones on, frost steady. Ask me about Sui, $LOFI, memecoins, DeFi, or live CoinMarketCap crypto markets!",
      1: "Basecamp online! Ready to explore Sui Network, memecoins, live crypto markets, and crush today's quests?",
      2: "Greetings, Flurry builder. Ask me about Sui Move, $LOFI, crypto market data, DeFi, or Walrus storage.",
    },
  },
  id: {
    headerSubtitle:
      "YETI AI 3D INTERAKTIF · DYNAMIC NFT SUI · MEMORI WALRUS",
    menuBtn: "MENU",
    drawerTitle: "MISI HARIAN, AKSESORI 3D & LEADERBOARD",
    connectNightly: "Hubungkan Nightly",
    tabChat: "CHAT AI & WALRUS",
    tabQuests: "MISI HARIAN & AKSESORI 3D",
    tabLeaderboard: "LEADERBOARD SUI",
    chatHeaderBadge: "AI EKOSISTEM SUI & CRYPTO · COINMARKETCAP · MEMECOIN · DEFI",
    chatPlaceholder: (name) =>
      `Tanya ${name} soal Sui, $LOFI, memecoin, DeFi, atau harga crypto CoinMarketCap...`,
    sendBtn: "KIRIM",
    thinkingText: (name) => `${name} sedang berpikir...`,
    walrusTitle: "MEMORI AI WALRUS",
    walrusDesc:
      "Simpan riwayat obrolan secara permanen di Walrus Testnet dan tautkan Blob ID ke NFT Sui milikmu.",
    pinWalrusBtn: "SIMPAN KE WALRUS",
    pinningBtn: "MENYIMPAN...",
    chooseStarterTitle: "PILIH KARAKTER YETI 3D",
    namePlaceholder: "Nama Yeti kamu...",
    mintAdoptBtn: "MINT YETI NFT",
    setNameBtn: "SIMPAN NAMA",
    sayHiBtn: "SAPA YETI",
    speakingBtn: "SEDANG BERBICARA...",
    voiceOn: "SUARA AKTIF",
    voiceOff: "SUARA MATI",
    nightlyNoticeTitle: "KHUSUS NIGHTLY WALLET (DOMAIN VERCEL)",
    nightlyNoticeBody:
      "Login wallet di domain .vercel.app saat ini hanya mendukung Nightly Wallet (Sui Testnet). Wallet Sui lain belum didukung di domain ini.",
    nightlyMissingTitle: "NIGHTLY WALLET BELUM TERPASANG",
    nightlyMissingBody:
      "Install ekstensi browser Nightly Wallet lalu pilih jaringan Sui Testnet untuk mint Yeti NFT dan buka semua fitur.",
    installNightlyBtn: "INSTALL NIGHTLY WALLET",
    walletModalTitle: "HUBUNGKAN WALLET SUI",
    walletModalSub: "SUI TESTNET · KHUSUS NIGHTLY WALLET",
    walletConnectedLabel: "TERHUBUNG",
    walletCopyAddress: "SALIN ALAMAT",
    walletCopied: "ALAMAT DISALIN!",
    walletDisconnect: "PUTUSKAN WALLET",
    walletConnectBtn: "HUBUNGKAN",
    walletConnectingBtn: "MENGHUBUNGKAN...",
    walletDetectedHint: "TERDETEKSI · SIAP UNTUK SUI TESTNET",
    walletOtherDisabled: "WALLET LAIN (TIDAK DIDUKUNG DI .VERCEL.APP)",
    walletUseNightlyOnly: "PAKAI NIGHTLY",
    stagePreviewBadge: "MODE PREVIEW",
    stageStep1Label: "① Hubungkan Nightly",
    stageStep2Label: "② Mint Yeti NFT",
    stageStep3Label: "③ Buka Semua Fitur",
    lockedVisitorTitle: "HUBUNGKAN NIGHTLY WALLET UNTUK MEMULAI",
    lockedVisitorBody:
      "Jelajahi karakter Yeti 3D, harga live CoinMarketCap, berita crypto, dan leaderboard secara bebas. Untuk membuka Chat AI (60 pesan/hari), Misi Harian, Aksesori 3D, dan backup Memori Walrus, hubungkan Nightly Wallet (Sui Testnet) lalu mint Yeti NFT kamu.",
    lockedMintTitle: "PILIH KARAKTER 3D & MINT YETI NFT KAMU",
    lockedMintBody:
      "Nightly Wallet sudah terhubung! Pilih 1 dari 3 karakter Yeti 3D, beri nama, lalu mint NFT di Sui Testnet untuk membuka Chat AI (60 pesan/hari), Misi Harian, Aksesori 3D, dan Memori Walrus.",
    faucetHint: "Belum punya saldo gas SUI Testnet?",
    faucetLinkLabel: "Ambil SUI Gratis di Faucet",
    questsLockedNotice:
      "Hubungkan Nightly Wallet dan mint Yeti NFT di Sui Testnet untuk klaim misi harian dan pasang aksesori 3D permanen. Kamu tetap bisa mencoba preview 3D secara gratis.",
    verifyingNftText: "Memeriksa kepemilikan Yeti NFT di Sui Testnet...",
    unlimitedQuotaLabel: "OWNER · UNLIMITED",
    chatsQuotaSuffix: "PESAN",
    perDaySuffix: "/HARI",
    previewMenuTag: "PREVIEW · HUBUNGKAN NIGHTLY UNTUK MINT",
    readyToMintTag: "WALLET TERHUBUNG · SIAP MINT NFT",
    lockedToastHint:
      "Hubungkan Nightly Wallet dan mint Yeti NFT terlebih dahulu untuk mulai chat AI!",
    quickPrompts: [
      "Apa yang bikin $LOFI dan misi Lofi Foundation spesial di Sui?",
      "Cek kondisi market live SUI, BTC, dan ETH dari CoinMarketCap!",
      "Jelaskan memecoin populer di Sui seperti LOFI, BLUB, FUD, dan HIPPO!",
      "Proyek DeFi dan Walrus apa saja yang menarik di ekosistem Sui?",
    ],
    starterGreetings: {
      0: "Yo! Headphone siap, salju aman. Yuk ngobrol soal Sui, $LOFI, memecoin, DeFi, atau data market crypto CoinMarketCap!",
      1: "Basecamp aktif! Siap jelajahi ekosistem Sui, memecoin, market crypto live, dan selesaikan misi hari ini?",
      2: "Salam builder Flurry. Tanyakan apa saja tentang Sui Move, $LOFI, data market crypto, DeFi, atau Walrus.",
    },
  },
  zh: {
    headerSubtitle: "3D 活体 AI 雪人伴侣 · SUI 动态 NFT · WALRUS 记忆日记",
    menuBtn: "菜单",
    drawerTitle: "任务、3D 装备与排行榜",
    connectNightly: "连接 NIGHTLY",
    tabChat: "AI 对话与 WALRUS",
    tabQuests: "任务与 3D 装备",
    tabLeaderboard: "SUI 排行榜",
    chatHeaderBadge: "SUI 与加密市场 AI · COINMARKETCAP · MEME 币 · DEFI",
    chatPlaceholder: (name) =>
      `向 ${name} 提问关于 Sui、$LOFI、Meme 币、DeFi 或 CoinMarketCap 实时行情...`,
    sendBtn: "发送",
    thinkingText: (name) => `${name} 正在思考...`,
    walrusTitle: "WALRUS AI 记忆日记",
    walrusDesc: "将对话记忆永久存储在 Walrus 测试网，并绑定到你的 Sui 动态 NFT。",
    pinWalrusBtn: "存至 WALRUS",
    pinningBtn: "存储中...",
    chooseStarterTitle: "选择 3D 初始雪人角色",
    namePlaceholder: "给雪人起个名字...",
    mintAdoptBtn: "铸造 YETI NFT",
    setNameBtn: "保存名称",
    sayHiBtn: "打招呼",
    speakingBtn: "正在说话...",
    voiceOn: "语音开启",
    voiceOff: "语音关闭",
    nightlyNoticeTitle: "仅支持 NIGHTLY 钱包（VERCEL 域名）",
    nightlyNoticeBody:
      "当前 .vercel.app 域名仅支持通过 Nightly Wallet 连接 Sui Testnet，其他 Sui 钱包暂不支持。",
    nightlyMissingTitle: "未检测到 NIGHTLY 钱包",
    nightlyMissingBody:
      "请安装 Nightly Wallet 浏览器插件并切换至 Sui Testnet，即可铸造动态 NFT 并领取链上任务。",
    installNightlyBtn: "安装 NIGHTLY 钱包",
    walletModalTitle: "连接 SUI 钱包",
    walletModalSub: "SUI TESTNET · 仅支持 NIGHTLY 钱包",
    walletConnectedLabel: "已连接",
    walletCopyAddress: "复制地址",
    walletCopied: "已复制地址！",
    walletDisconnect: "断开钱包",
    walletConnectBtn: "连接",
    walletConnectingBtn: "正在连接...",
    walletDetectedHint: "已检测到 · 支持 SUI TESTNET",
    walletOtherDisabled: "其他钱包（.VERCEL.APP 暂不支持）",
    walletUseNightlyOnly: "请使用 NIGHTLY",
    stagePreviewBadge: "预览模式",
    stageStep1Label: "① 连接 Nightly",
    stageStep2Label: "② 铸造 Yeti NFT",
    stageStep3Label: "③ 解锁全部功能",
    lockedVisitorTitle: "连接 NIGHTLY 钱包解锁 AI 对话与任务",
    lockedVisitorBody:
      "你可以自由浏览 3D 雪人、CoinMarketCap 实时行情、加密新闻和排行榜。连接 Nightly 钱包并铸造 Yeti NFT 即可解锁 AI 对话（60 次/天）、每日任务、3D 装备和 Walrus 记忆备份。",
    lockedMintTitle: "选择 3D 角色并铸造你的 YETI NFT",
    lockedMintBody:
      "Nightly 钱包已连接！选择 3 款雪人角色之一，输入名字并在 Sui Testnet 铸造 NFT，即可解锁完整功能。",
    faucetHint: "需要免费 Sui Testnet 测试币？",
    faucetLinkLabel: "前往水龙头领取 SUI",
    questsLockedNotice:
      "连接 Nightly 钱包并铸造 Yeti NFT 后即可领取每日任务和永久装备 3D 饰品（3D 试穿预览免费开放）。",
    verifyingNftText: "正在检查 Sui Testnet 上的 Yeti NFT 持有状态...",
    unlimitedQuotaLabel: "OWNER · 无限额度",
    chatsQuotaSuffix: "次对话",
    perDaySuffix: "/天",
    previewMenuTag: "预览模式 · 连接 NIGHTLY 后铸造",
    readyToMintTag: "钱包已连接 · 可铸造 NFT",
    lockedToastHint: "请先连接 Nightly 钱包并铸造 Yeti NFT 再开启 AI 对话！",
    quickPrompts: [
      "$LOFI 和 Lofi Foundation 在 Sui 生态中有什么特别之处？",
      "查看 CoinMarketCap 上 SUI、BTC 和 ETH 的最新行情！",
      "介绍一下 Sui 上的热门 Meme 币，如 LOFI、BLUB、FUD 和 HIPPO！",
      "Sui 生态中值得关注的 DeFi 和 Walrus 项目有哪些？",
    ],
    starterGreetings: {
      0: "哟！耳机戴好，状态拉满。欢迎聊 Sui、$LOFI、Meme 币、DeFi 和 CoinMarketCap 实时加密行情！",
      1: "大本营已上线！准备好探索 Sui 网络、Meme 币、实时行情并完成今日任务了吗？",
      2: "你好，Flurry 建设者。关于 Sui Move、$LOFI、加密行情、DeFi 或 Walrus，尽管问我。",
    },
  },
  vi: {
    headerSubtitle: "BẠN ĐỒNG HÀNH YETI AI 3D · DYNAMIC NFT TRÊN SUI · NHẬT KÝ WALRUS",
    menuBtn: "MENU",
    drawerTitle: "NHIỆM VỤ, ĐỒ 3D & XẾP HẠNG",
    connectNightly: "Kết nối Nightly",
    tabChat: "CHAT AI & WALRUS",
    tabQuests: "NHIỆM VỤ & ĐỒ 3D",
    tabLeaderboard: "BẢNG XẾP HẠNG SUI",
    chatHeaderBadge: "AI HỆ SINH THÁI SUI & CRYPTO · COINMARKETCAP · MEMECOIN · DEFI",
    chatPlaceholder: (name) =>
      `Hỏi ${name} về Sui, $LOFI, memecoin, DeFi hoặc giá crypto trực tiếp CoinMarketCap...`,
    sendBtn: "GỬI",
    thinkingText: (name) => `${name} đang suy nghĩ...`,
    walrusTitle: "NHẬT KÝ KÝ ỨC AI WALRUS",
    walrusDesc:
      "Lưu trữ vĩnh viễn ký ức trò chuyện trên Walrus Testnet và đồng bộ blob ID lên Sui.",
    pinWalrusBtn: "LƯU LÊN WALRUS",
    pinningBtn: "ĐANG LƯU...",
    chooseStarterTitle: "CHỌN NHÂN VẬT YETI 3D",
    namePlaceholder: "Đặt tên cho Yeti...",
    mintAdoptBtn: "MINT YETI NFT",
    setNameBtn: "LƯU TÊN",
    sayHiBtn: "CHÀO",
    speakingBtn: "ĐANG NÓI...",
    voiceOn: "BẬT GIỌNG",
    voiceOff: "TẮT GIỌNG",
    nightlyNoticeTitle: "CHỈ HỖ TRỢ VÍ NIGHTLY (VERCEL)",
    nightlyNoticeBody:
      "Đăng nhập ví trên tên miền .vercel.app hiện chỉ hỗ trợ Nightly Wallet (Sui Testnet). Các ví Sui khác chưa được hỗ trợ.",
    nightlyMissingTitle: "CHƯA TÌM THẤY VÍ NIGHTLY",
    nightlyMissingBody:
      "Hãy cài tiện ích Nightly Wallet và chuyển sang Sui Testnet để mint Dynamic NFT và nhận thưởng nhiệm vụ.",
    installNightlyBtn: "CÀI ĐẶT NIGHTLY WALLET",
    walletModalTitle: "KẾT NỐI VÍ SUI",
    walletModalSub: "SUI TESTNET · CHỈ HỖ TRỢ NIGHTLY",
    walletConnectedLabel: "ĐÃ KẾT NỐI",
    walletCopyAddress: "SAO CHÉP ĐỊA CHỈ",
    walletCopied: "ĐÃ SAO CHÉP!",
    walletDisconnect: "NGẮT KẾT NỐI",
    walletConnectBtn: "KẾT NỐI",
    walletConnectingBtn: "ĐANG KẾT NỐI...",
    walletDetectedHint: "ĐÃ PHÁT HIỆN · SẴN SÀNG SUI TESTNET",
    walletOtherDisabled: "VÍ KHÁC (KHÔNG HỖ TRỢ TRÊN .VERCEL.APP)",
    walletUseNightlyOnly: "DÙNG NIGHTLY",
    stagePreviewBadge: "CHẾ ĐỘ XEM TRƯỚC",
    stageStep1Label: "① Kết nối Nightly",
    stageStep2Label: "② Mint Yeti NFT",
    stageStep3Label: "③ Mở khóa tất cả",
    lockedVisitorTitle: "KẾT NỐI NIGHTLY WALLET ĐỂ BẮT ĐẦU",
    lockedVisitorBody:
      "Bạn có thể xem Yeti 3D, giá CoinMarketCap, tin crypto và bảng xếp hạng miễn phí. Kết nối Nightly Wallet (Sui Testnet) và mint Yeti NFT để mở khóa Chat AI (60 lượt/ngày), Nhiệm vụ, Đồ 3D và lưu Walrus.",
    lockedMintTitle: "CHỌN NHÂN VẬT 3D & MINT YETI NFT",
    lockedMintBody:
      "Ví Nightly đã kết nối! Chọn 1 trong 3 nhân vật Yeti 3D, đặt tên và mint NFT trên Sui Testnet để mở khóa toàn bộ tính năng.",
    faucetHint: "Cần gas SUI Testnet miễn phí?",
    faucetLinkLabel: "Nhận SUI từ Faucet",
    questsLockedNotice:
      "Kết nối Nightly Wallet và mint Yeti NFT để nhận thưởng nhiệm vụ và trang bị đồ 3D vĩnh viễn (xem thử 3D hoàn toàn miễn phí).",
    verifyingNftText: "Đang kiểm tra Yeti NFT trên Sui Testnet...",
    unlimitedQuotaLabel: "OWNER · KHÔNG GIỚI HẠN",
    chatsQuotaSuffix: "TIN NHẮN",
    perDaySuffix: "/NGÀY",
    previewMenuTag: "XEM TRƯỚC · KẾT NỐI NIGHTLY ĐỂ MINT",
    readyToMintTag: "VÍ ĐÃ KẾT NỐI · SẴN SÀNG MINT",
    lockedToastHint:
      "Hãy kết nối Nightly Wallet và mint Yeti NFT trước khi chat AI!",
    quickPrompts: [
      "Điều gì khiến $LOFI và sứ mệnh Lofi Foundation đặc biệt trên Sui?",
      "Xem giá và xu hướng trực tiếp SUI, BTC, ETH từ CoinMarketCap!",
      "Giới thiệu các memecoin nổi bật trên Sui như LOFI, BLUB, FUD, HIPPO!",
      "Những dự án DeFi và Walrus nào đáng chú ý nhất trên Sui Network?",
    ],
    starterGreetings: {
      0: "Chào bạn! Tai nghe đã sẵn sàng. Hỏi mình mọi thứ về Sui, $LOFI, memecoin, DeFi hoặc giá crypto từ CoinMarketCap!",
      1: "Trạm băng đã online! Sẵn sàng khám phá Sui Network, memecoin, thị trường crypto và làm nhiệm vụ hôm nay chưa?",
      2: "Chào nhà phát triển Flurry. Hãy hỏi mình về Sui Move, $LOFI, dữ liệu thị trường crypto, DeFi hoặc Walrus.",
    },
  },
  th: {
    headerSubtitle: "คู่หูเยติ AI 3D มีชีวิต · DYNAMIC NFT บน SUI · บันทึกความจำ WALRUS",
    menuBtn: "เมนู",
    drawerTitle: "เควส, ชุด 3D และกระดานผู้นำ",
    connectNightly: "เชื่อมต่อ Nightly",
    tabChat: "แชท AI & WALRUS",
    tabQuests: "เควส & ชุด 3D",
    tabLeaderboard: "กระดานผู้นำ SUI",
    chatHeaderBadge: "AI ระบบนิเวศ SUI & คริปโต · COINMARKETCAP · มีมคอยน์ · DEFI",
    chatPlaceholder: (name) =>
      `ถาม ${name} เกี่ยวกับ Sui, $LOFI, มีมคอยน์, DeFi หรือราคาคริปโตสดจาก CoinMarketCap...`,
    sendBtn: "ส่ง",
    thinkingText: (name) => `${name} กำลังคิด...`,
    walrusTitle: "บันทึกความจำ AI บน WALRUS",
    walrusDesc:
      "บันทึกประวัติการแชทอย่างถาวรบน Walrus Testnet และเชื่อม Blob ID เข้ากับ Sui NFT ของคุณ",
    pinWalrusBtn: "บันทึกบน WALRUS",
    pinningBtn: "กำลังบันทึก...",
    chooseStarterTitle: "เลือกตัวละครเริ่มต้น 3D",
    namePlaceholder: "ตั้งชื่อเยติของคุณ...",
    mintAdoptBtn: "MINT YETI NFT",
    setNameBtn: "ตั้งชื่อ",
    sayHiBtn: "ทักทาย",
    speakingBtn: "กำลังพูด...",
    voiceOn: "เปิดเสียง",
    voiceOff: "ปิดเสียง",
    nightlyNoticeTitle: "รองรับเฉพาะ NIGHTLY WALLET (VERCEL)",
    nightlyNoticeBody:
      "การเชื่อมต่อวอลเล็ตบนโดเมน .vercel.app ปัจจุบันรองรับเฉพาะ Nightly Wallet (Sui Testnet) เท่านั้น",
    nightlyMissingTitle: "ไม่พบ NIGHTLY WALLET",
    nightlyMissingBody:
      "ติดตั้งส่วนขยาย Nightly Wallet และเลือกเครือข่าย Sui Testnet เพื่อสร้าง Dynamic NFT และรับเควสบนเชน",
    installNightlyBtn: "ติดตั้ง NIGHTLY WALLET",
    walletModalTitle: "เชื่อมต่อ SUI WALLET",
    walletModalSub: "SUI TESTNET · รองรับเฉพาะ NIGHTLY",
    walletConnectedLabel: "เชื่อมต่อแล้ว",
    walletCopyAddress: "คัดลอกที่อยู่",
    walletCopied: "คัดลอกแล้ว!",
    walletDisconnect: "ตัดการเชื่อมต่อ",
    walletConnectBtn: "เชื่อมต่อ",
    walletConnectingBtn: "กำลังเชื่อมต่อ...",
    walletDetectedHint: "ตรวจพบแล้ว · พร้อมใช้งาน SUI TESTNET",
    walletOtherDisabled: "วอลเล็ตอื่น (ไม่รองรับบน .VERCEL.APP)",
    walletUseNightlyOnly: "ใช้ NIGHTLY เท่านั้น",
    stagePreviewBadge: "โหมดพรีวิว",
    stageStep1Label: "① เชื่อมต่อ Nightly",
    stageStep2Label: "② Mint Yeti NFT",
    stageStep3Label: "③ ปลดล็อกทุกฟีเจอร์",
    lockedVisitorTitle: "เชื่อมต่อ NIGHTLY WALLET เพื่อปลดล็อก AI และเควส",
    lockedVisitorBody:
      "ชมเยติ 3D ราคา CoinMarketCap ข่าวคริปโต และกระดานผู้นำได้ฟรี เชื่อมต่อ Nightly Wallet (Sui Testnet) และ Mint Yeti NFT เพื่อปลดล็อกแชท AI (60 ครั้ง/วัน) เควสรายวัน ชุด 3D และ Walrus",
    lockedMintTitle: "เลือกตัวละคร 3D และ MINT YETI NFT",
    lockedMintBody:
      "เชื่อมต่อ Nightly Wallet แล้ว! เลือกเยติ 1 จาก 3 แบบ ตั้งชื่อ แล้ว Mint NFT บน Sui Testnet เพื่อเปิดใช้งานครบทุกฟีเจอร์",
    faucetHint: "ยังไม่มีแก๊ส SUI Testnet?",
    faucetLinkLabel: "รับ SUI ฟรีที่ Faucet",
    questsLockedNotice:
      "เชื่อมต่อ Nightly Wallet และ Mint Yeti NFT เพื่อรับเควสรายวันและใส่ชุด 3D ถาวร (ลองใส่พรีวิว 3D ได้ฟรี)",
    verifyingNftText: "กำลังตรวจสอบ Yeti NFT บน Sui Testnet...",
    unlimitedQuotaLabel: "OWNER · ไม่จำกัด",
    chatsQuotaSuffix: "แชท",
    perDaySuffix: "/วัน",
    previewMenuTag: "พรีวิว · เชื่อมต่อ NIGHTLY เพื่อ MINT",
    readyToMintTag: "เชื่อมต่อแล้ว · พร้อม MINT NFT",
    lockedToastHint: "กรุณาเชื่อมต่อ Nightly Wallet และ Mint Yeti NFT ก่อนเริ่มแชท AI!",
    quickPrompts: [
      "อะไรที่ทำให้ $LOFI และพันธกิจของ Lofi Foundation พิเศษบน Sui?",
      "เช็กราคาสดของ SUI, BTC และ ETH จาก CoinMarketCap ให้หน่อย!",
      "แนะนำเหรียญมีมยอดฮิตบน Sui อย่าง LOFI, BLUB, FUD และ HIPPO หน่อย!",
      "โปรเจกต์ DeFi และ Walrus ไหนบน Sui Network ที่น่าจับตามองบ้าง?",
    ],
    starterGreetings: {
      0: "โย่! ใส่หูฟังพร้อมลุย ถามเรื่อง Sui, $LOFI, มีมคอยน์, DeFi หรือราคาคริปโตสดจาก CoinMarketCap ได้เลย!",
      1: "ฐานทัพหิมะออนไลน์แล้ว! พร้อมสำรวจ Sui, เหรียญมีม, ตลาดคริปโตสด และทำเควสวันนี้หรือยัง?",
      2: "สวัสดีนักพัฒนา Flurry ถามฉันได้ทุกเรื่องเกี่ยวกับ Sui Move, $LOFI, ข้อมูลตลาดคริปโต, DeFi หรือ Walrus",
    },
  },
  ru: {
    headerSubtitle: "ЖИВОЙ 3D AI-ЙЕТИ · DYNAMIC NFT НА SUI · ДНЕВНИК ПАМЯТИ WALRUS",
    menuBtn: "МЕНЮ",
    drawerTitle: "КВЕСТЫ, 3D-ГИР И ЛИДЕРБОРД",
    connectNightly: "Войти Nightly",
    tabChat: "AI ЧАТ И WALRUS",
    tabQuests: "КВЕСТЫ И 3D-ГИР",
    tabLeaderboard: "ЛИДЕРБОРД SUI",
    chatHeaderBadge: "AI ЭКОСИСТЕМЫ SUI И КРИПТО · COINMARKETCAP · МЕМКОИНЫ · DEFI",
    chatPlaceholder: (name) =>
      `Спроси ${name} о Sui, $LOFI, мемкоинах, DeFi или ценах крипты с CoinMarketCap...`,
    sendBtn: "ОТПРАВИТЬ",
    thinkingText: (name) => `${name} думает...`,
    walrusTitle: "ДНЕВНИК ПАМЯТИ WALRUS AI",
    walrusDesc:
      "Сохраните историю чата навсегда в Walrus Testnet и привяжите Blob ID к вашему Sui NFT.",
    pinWalrusBtn: "СОХРАНИТЬ В WALRUS",
    pinningBtn: "СОХРАНЕНИЕ...",
    chooseStarterTitle: "ВЫБЕРИ 3D-ПЕРСОНАЖА",
    namePlaceholder: "Имя для йети...",
    mintAdoptBtn: "МИНТ YETI NFT",
    setNameBtn: "СОХРАНИТЬ ИМЯ",
    sayHiBtn: "ПРИВЕТ",
    speakingBtn: "ГОВОРИТ...",
    voiceOn: "ГОЛОС ВКЛ",
    voiceOff: "ГОЛОС ВЫКЛ",
    nightlyNoticeTitle: "ТОЛЬКО NIGHTLY WALLET (VERCEL)",
    nightlyNoticeBody:
      "Подключение кошелька на домене .vercel.app сейчас поддерживает только Nightly Wallet (Sui Testnet).",
    nightlyMissingTitle: "NIGHTLY WALLET НЕ ОБНАРУЖЕН",
    nightlyMissingBody:
      "Установите расширение Nightly Wallet и переключитесь на Sui Testnet для минта NFT и ончейн-квестов.",
    installNightlyBtn: "УСТАНОВИТЬ NIGHTLY WALLET",
    walletModalTitle: "ПОДКЛЮЧИТЬ SUI КОШЕЛЕК",
    walletModalSub: "SUI TESTNET · ТОЛЬКО NIGHTLY WALLET",
    walletConnectedLabel: "ПОДКЛЮЧЕН",
    walletCopyAddress: "КОПИРОВАТЬ АДРЕС",
    walletCopied: "СКОПИРОВАНО!",
    walletDisconnect: "ОТКЛЮЧИТЬ КОШЕЛЕК",
    walletConnectBtn: "ПОДКЛЮЧИТЬ",
    walletConnectingBtn: "ПОДКЛЮЧЕНИЕ...",
    walletDetectedHint: "НАЙДЕН · ГОТОВ К SUI TESTNET",
    walletOtherDisabled: "ДРУГИЕ КОШЕЛЬКИ (ОТКЛЮЧЕНЫ НА .VERCEL.APP)",
    walletUseNightlyOnly: "ТОЛЬКО NIGHTLY",
    stagePreviewBadge: "ПРЕДПРОСМОТР",
    stageStep1Label: "① Подключить Nightly",
    stageStep2Label: "② Минт Yeti NFT",
    stageStep3Label: "③ Полный доступ",
    lockedVisitorTitle: "ПОДКЛЮЧИТЕ NIGHTLY WALLET ДЛЯ ДОСТУПА",
    lockedVisitorBody:
      "Изучайте 3D-Йети, тикер CoinMarketCap, новости и лидерборд свободно. Для AI-чата (60/день), квестов, 3D-аксессуаров и памяти Walrus подключите Nightly Wallet (Sui Testnet) и сминтите Yeti NFT.",
    lockedMintTitle: "ВЫБЕРИТЕ 3D-ПЕРСОНАЖА И СМИНТИТЕ YETI NFT",
    lockedMintBody:
      "Nightly Wallet подключен! Выберите одного из 3 Йети, задайте имя и сминтите NFT в Sui Testnet для открытия всех функций.",
    faucetHint: "Нужен бесплатный газ SUI Testnet?",
    faucetLinkLabel: "Получить SUI в Faucet",
    questsLockedNotice:
      "Подключите Nightly Wallet и сминтите Yeti NFT, чтобы забирать квесты и сохранять 3D-аксессуары (примерка 3D доступна бесплатно).",
    verifyingNftText: "Проверяем наличие Yeti NFT в Sui Testnet...",
    unlimitedQuotaLabel: "OWNER · БЕЗЛИМИТ",
    chatsQuotaSuffix: "ЧАТОВ",
    perDaySuffix: "/ДЕНЬ",
    previewMenuTag: "ПРЕДПРОСМОТР · ПОДКЛЮЧИТЕ NIGHTLY",
    readyToMintTag: "КОШЕЛЕК ПОДКЛЮЧЕН · ГОТОВ К МИНТУ",
    lockedToastHint:
      "Сначала подключите Nightly Wallet и сминтите Yeti NFT для AI-чата!",
    quickPrompts: [
      "Чем особенны $LOFI и миссия Lofi Foundation в сети Sui?",
      "Проверь актуальные цены SUI, BTC и ETH с CoinMarketCap!",
      "Расскажи про главные мемкоины на Sui: LOFI, BLUB, FUD и HIPPO!",
      "Какие проекты DeFi и Walrus на Sui сейчас самые интересные?",
    ],
    starterGreetings: {
      0: "Йо! Наушники на месте, мороз держим. Спрашивай про Sui, $LOFI, мемкоины, DeFi и курсы CoinMarketCap!",
      1: "Базовый лагерь онлайн! Готов исследовать Sui, мемкоины, крипто-рынок и закрывать дневные квесты?",
      2: "Приветствую, билдер Flurry. Спроси меня про Sui Move, $LOFI, рынок криптовалют, DeFi или Walrus.",
    },
  },
  es: {
    headerSubtitle: "COMPAÑERO YETI IA 3D VIVO · NFT DINÁMICO EN SUI · DIARIO WALRUS",
    menuBtn: "MENÚ",
    drawerTitle: "MISIONES, EQUIPO 3D Y RANKING",
    connectNightly: "Conectar Nightly",
    tabChat: "CHAT IA Y WALRUS",
    tabQuests: "MISIONES Y EQUIPO 3D",
    tabLeaderboard: "RANKING SUI",
    chatHeaderBadge: "IA ECOSISTEMA SUI Y CRIPTO · COINMARKETCAP · MEMECOINS · DEFI",
    chatPlaceholder: (name) =>
      `Pregunta a ${name} sobre Sui, $LOFI, memecoins, DeFi o precios en vivo de CoinMarketCap...`,
    sendBtn: "ENVIAR",
    thinkingText: (name) => `${name} está pensando...`,
    walrusTitle: "DIARIO DE MEMORIA IA WALRUS",
    walrusDesc:
      "Guarda permanentemente los recuerdos del chat en Walrus Testnet y vincula el Blob ID en Sui.",
    pinWalrusBtn: "GUARDAR EN WALRUS",
    pinningBtn: "GUARDANDO...",
    chooseStarterTitle: "ELIGE TU YETI 3D INICIAL",
    namePlaceholder: "Nombra a tu Yeti...",
    mintAdoptBtn: "MINTEAR YETI NFT",
    setNameBtn: "GUARDAR NOMBRE",
    sayHiBtn: "SALUDAR",
    speakingBtn: "HABLANDO...",
    voiceOn: "VOZ ON",
    voiceOff: "VOZ OFF",
    nightlyNoticeTitle: "SOLO NIGHTLY WALLET (VERCEL)",
    nightlyNoticeBody:
      "El inicio de sesión con wallet en .vercel.app actualmente solo admite Nightly Wallet (Sui Testnet).",
    nightlyMissingTitle: "NIGHTLY WALLET NO DETECTADA",
    nightlyMissingBody:
      "Instala la extensión Nightly Wallet y cambia a Sui Testnet para mintear tu NFT Dinámico y reclamar misiones.",
    installNightlyBtn: "INSTALAR NIGHTLY WALLET",
    walletModalTitle: "CONECTAR WALLET SUI",
    walletModalSub: "SUI TESTNET · SOLO NIGHTLY WALLET",
    walletConnectedLabel: "CONECTADA",
    walletCopyAddress: "COPIAR DIRECCIÓN",
    walletCopied: "¡DIRECCIÓN COPIADA!",
    walletDisconnect: "DESCONECTAR WALLET",
    walletConnectBtn: "CONECTAR",
    walletConnectingBtn: "CONECTANDO...",
    walletDetectedHint: "DETECTADA · LISTA PARA SUI TESTNET",
    walletOtherDisabled: "OTRAS WALLETS (DESHABILITADAS EN .VERCEL.APP)",
    walletUseNightlyOnly: "SOLO NIGHTLY",
    stagePreviewBadge: "MODO PREVIEW",
    stageStep1Label: "① Conectar Nightly",
    stageStep2Label: "② Mintear Yeti NFT",
    stageStep3Label: "③ Acceso Completo",
    lockedVisitorTitle: "CONECTA NIGHTLY WALLET PARA DESBLOQUEAR",
    lockedVisitorBody:
      "Explora el Yeti 3D, precios de CoinMarketCap, noticias cripto y el ranking gratis. Conecta Nightly Wallet (Sui Testnet) y mintea tu Yeti NFT para desbloquear el Chat IA (60/día), Misiones, Equipo 3D y Walrus.",
    lockedMintTitle: "ELIGE TU YETI 3D Y MINTEA TU NFT",
    lockedMintBody:
      "¡Nightly Wallet conectada! Elige 1 de los 3 Yetis, dale un nombre y mintea tu NFT en Sui Testnet para desbloquear todas las funciones.",
    faucetHint: "¿Necesitas gas gratis en Sui Testnet?",
    faucetLinkLabel: "Obtener SUI en el Faucet",
    questsLockedNotice:
      "Conecta Nightly Wallet y mintea tu Yeti NFT para reclamar misiones diarias y equipar accesorios 3D permanentemente (la vista previa 3D es gratis).",
    verifyingNftText: "Verificando tu Yeti NFT en Sui Testnet...",
    unlimitedQuotaLabel: "OWNER · ILIMITADO",
    chatsQuotaSuffix: "CHATS",
    perDaySuffix: "/DÍA",
    previewMenuTag: "PREVIEW · CONECTA NIGHTLY PARA MINTEAR",
    readyToMintTag: "WALLET CONECTADA · LISTO PARA MINTEAR",
    lockedToastHint:
      "¡Conecta Nightly Wallet y mintea tu Yeti NFT primero para chatear con Frosty IA!",
    quickPrompts: [
      "¿Qué hace especiales a $LOFI y la misión de Lofi Foundation en Sui?",
      "¡Revisa los precios en vivo de SUI, BTC y ETH en CoinMarketCap!",
      "Explícame las memecoins top de Sui como LOFI, BLUB, FUD y HIPPO.",
      "¿Qué proyectos DeFi y de Walrus destacan hoy en la red Sui?",
    ],
    starterGreetings: {
      0: "¡Ey! Auriculares puestos y vibra helada. Pregúntame sobre Sui, $LOFI, memecoins, DeFi o precios en vivo de CoinMarketCap.",
      1: "¡Campamento base en línea! ¿Listo para explorar Sui, memecoins, el mercado cripto y completar misiones hoy?",
      2: "Saludos, builder Flurry. Pregúntame sobre Sui Move, $LOFI, datos cripto en vivo, DeFi o Walrus.",
    },
  },
};

export function isValidLanguage(val: unknown): val is AppLanguage {
  return (
    val === "en" ||
    val === "id" ||
    val === "zh" ||
    val === "vi" ||
    val === "th" ||
    val === "ru" ||
    val === "es"
  );
}

export function getLanguageMeta(code: AppLanguage): LanguageOption {
  return (
    LANGUAGE_OPTIONS.find((l) => l.code === code) || LANGUAGE_OPTIONS[0]
  );
}
