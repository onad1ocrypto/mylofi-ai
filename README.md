# MyLofi AI — Living 3D AI Yeti Companion on Sui & Walrus

Built for **CLAY Hackathon III (Code Like A Yeti)** — **AI Product** Track on **Sui Network**.

**Live App:** [https://ai.lofiescape.fun](https://ai.lofiescape.fun)  
**Demo Video (YouTube):** [https://youtu.be/ShiYe57u9BY](https://youtu.be/ShiYe57u9BY)

**MyLofi AI** brings Lofi the Yeti to life as an interactive 3D PBR AI companion backed by **Sui Move 2024 Dynamic NFTs**, **Walrus decentralized memory storage**, and real-time **CoinMarketCap & Sui crypto market intelligence** across **7 languages**.

---

## Core Features

1. **3 Custom 3D PBR Starter Archetypes + Distinct Clear-Lens Eyewear:**
   - **Streetwear Chill** (`Balanced · +Speed`) — Graphite Wayfarer clear-lens glasses, burgundy streetwear hoodie, headphones, sculpted 3D Sui chest emblem.
   - **Arctic Explorer** (`Tank · +Stamina`) — Titanium Aviator clear-lens glasses, orange puffer jacket, ribbed knit beanie, sculpted 3D Sui chest emblem.
   - **Mystic Sage** (`Brain · +Intelligence`) — Champagne Gold Round clear-lens glasses, navy & gold arctic parka, sculpted 3D Sui chest emblem.
   - Full 360° interactive Three.js stage with 3 arctic habitats (`Glacier`, `Aurora`, `Sunset`), camera presets (`Front`, `Face`, `Hero`, `3/4`), animations (`Idle`, `Wave`, `Dance`, `Jump`), eye tracking, and conversational gestures.
2. **Real-Time Sui & Crypto Market AI Companion (7 Languages):**
   - Ask **Frosty AI** about live crypto prices, Sui DeFi, `$LOFI` & Sui memecoins, macro sentiment, and breaking headlines — grounded in live **CoinMarketCap** data and official RSS crypto/Sui news feeds.
   - Available in **English, Indonesian, Chinese, Vietnamese, Thai, Russian, and Spanish**, with localized UI and suggested prompts.
   - **Multi-Provider Auto-Failover AI Router:** Automatic server-side failover across **Gemini, FreeAI, Groq, xAI Grok, PowerTokens, and Vikey** with owner-only quota exhaustion alerts and **60 chats/day** for verified NFT holders.
3. **Live CoinMarketCap Market Hub & Official Crypto/Sui News Feed:**
   - Smooth horizontal **CMC Live Ticker Ribbon** (Top 10 crypto + Sui ecosystem & memecoins, pauses on hover).
   - **Market Status** (Fear & Greed gauge, Global Market Cap, CMC20 index, Altcoin Season, BTC/ETH ETF flows), **Trending / Gainers / Losers / Most Visited**, **Latest Crypto & Sui News** (CoinDesk, Cointelegraph, Decrypt, The Block, Sui Blog), **Sui Ecosystem & Memecoins**, and **Crypto Sectors**.
4. **3-Stage Web3 Onboarding (Slush & Sui Wallets + On-Chain Sui NFT Gate):**
   - **Visitor Mode:** Preview the 3D Yeti stage, switch starters/habitats, browse live CoinMarketCap & news feeds, and view the on-chain leaderboard freely.
   - **Connected (0 NFTs):** Pick a starter Yeti and mint your own `LofiCompanion` Dynamic NFT on Sui Testnet directly inline via Sui gRPC (with 1-click Sui Testnet Faucet link).
   - **Verified Holder:** Unlocks 60 AI chats/day, 10 Walrus memory pins/day, 4 daily on-chain quests, and permanent 3D gear equipping — strictly scoped per wallet address.
5. **CLAY III Stats, 4 Clock-Verified Daily Quests & 3D Wardrobe:**
   - Live `STAMINA`, `SPEED`, and `INTELLIGENCE` meters (`0.0 → 99.9`), `LEVEL / XP`, `Daily Streak`, and Lofi `Clean Water Drops`.
   - 4 Daily Quests with **24-hour per-quest cooldown enforced on-chain via Sui `Clock` (`0x6`)**.
   - **5 Custom-Sculpted 3D Cosmetics** (*Original*, *Cyber Ice Visor* [Lv.2], *Glacier Water Flask* [Lv.3], *Champagne Gold Halo* [Lv.4], *Orbiting Sui Prism* [Lv.5]) with strict **View-Only Try-On** inside the Wardrobe and on-chain Level-gated permanent Equip.
6. **100% Decentralized Storage (Sui Move 2024 + Walrus Testnet):**
   - `LofiCompanion` owned Dynamic NFT stores live stats, streak, equipped 3D gear, and `walrus_memory_blob_id`.
   - `LofiRegistry` shared Sui object stores the live **Top 50 On-Chain Yeti Leaderboard** (zero centralized SQL database).
   - **Walrus Testnet** stores permanent JSON AI Memory Diaries verifiable via Walrus Aggregator (`VIEW JSON`).
7. **Lofi Ecosystem Integration:**
   - Features a dedicated showcase card linking to our companion Sui arcade mini-game **[LOFI ICE ESCAPE](https://lofiescape.fun/)** (playable on Mobile & PC).

---

## On-Chain Sui Testnet Deployment (`mylofi::companion` — Move 2024)

- **Package ID:** `0xcb840596ebda44223c7f7609af00e99b5c31a3830da636d7f45c40071ba1f9e3` ([Suiscan](https://suiscan.xyz/testnet/object/0xcb840596ebda44223c7f7609af00e99b5c31a3830da636d7f45c40071ba1f9e3))
- **Shared `LofiRegistry` (Top 50 Leaderboard):** `0x65ad018abac394f3b3c5a916facb38d06c9e58ed9a07b7232821946e10fbaab6` ([Suiscan](https://suiscan.xyz/testnet/object/0x65ad018abac394f3b3c5a916facb38d06c9e58ed9a07b7232821946e10fbaab6))
- **Publish Tx Digest:** `H8nt4VaJptTcj7JrffSNBG6zxfVeCdWU3Bpa8phFt64e` ([Suiscan](https://suiscan.xyz/testnet/tx/H8nt4VaJptTcj7JrffSNBG6zxfVeCdWU3Bpa8phFt64e))

---

## Architecture

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Three.js (`GLTFLoader`, `SVGLoader`, `RoomEnvironment` IBL, custom procedural PBR 3D accessories & eyewear).
- **Sui Integration:** `@mysten/dapp-kit` (Slush & Sui Wallet Standard), `@mysten/sui/grpc` (`SuiGrpcClient` for `getObject`, `listCoins`, `simulateTransaction`, and `executeTransaction`), Sui Testnet GraphQL (`https://graphql.testnet.sui.io/graphql`), Move 2024 contract (`move/mylofi/sources/companion.move`).
- **Decentralized Storage:** Multi-publisher Walrus Testnet proxy (`/api/walrus/memory`).
- **Market Data & News:** Cached CoinMarketCap API integration (`/api/crypto/market`, `/api/crypto/hub`) + multi-source official RSS aggregator (`/api/crypto/news`).

---

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### Move 2024 Unit Tests

```bash
sui move test --path move/mylofi
```
