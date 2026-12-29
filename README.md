# MyLofi AI — Living 3D AI Yeti Companion on Sui & Walrus

Built for **CLAY Hackathon III (Code Like A Yeti)** by Lofi Foundation on **Sui Network**.

**MyLofi AI** turns Lofi the Yeti into a living, interactive 3D PBR AI companion backed by **Sui Move 2024 Dynamic NFTs** and **Walrus decentralized memory storage**.

---

## Core Features

1. **3 Tactile 3D PBR Starter Archetypes (Tripo `H3.5 Detailed` + `PBR` + `Rig v1.0` + 4 Animations):**
   - **Streetwear Chill** (`Balanced / +Speed`) — Solid matte headphones, burgundy hoodie, official 3D Sui chest emblem.
   - **Arctic Explorer** (`Tank / +Stamina`) — Satin PBR orange puffer jacket, ribbed knit beanie, official 3D Sui chest emblem.
   - **Mystic Sage** (`Brain / +Intelligence`) — Navy & Champagne Gold arctic parka, official 3D Sui chest emblem.
2. **Real-Time 3D Facial Rigging & Official 3D Sui Emblem:**
   - Per-model calibrated **eye blinking**, **cursor-following pupil gaze tracking**, and **zero-melt SDF clay lip-sync** + optional browser TTS voice.
   - Sculpted 3D extruded **Official Sui Foundation wave-droplet enamel emblem** mounted directly to each character's `Spine02` chest bone.
3. **Open-Topic AI Companion + Multi-Provider Auto-Failover & Anti-Spam:**
   - Chat naturally about **any topic** in English or Indonesian (coding, daily life, advice, Sui/Walrus, fun).
   - Automatic server-side failover cascade: **Gemini Free → Groq Free → xAI Grok → Custom OpenAI-Compatible (`openai/gpt-6-luna`) → Built-in Local Companion Engine**.
   - **Paid API Protection (`PROTECT_PAID_API=true`)** guarantees unauthenticated Guest users never consume the operator's paid API keys, paired with daily caps & cooldowns (`Guest: 6/day`, `Wallet: 25/day`, `BYOK: 100/day`).
4. **CLAY III Stats, 4 Clock-Verified Daily Quests & 3D Wardrobe:**
   - Live `STAMINA`, `SPEED`, and `INTELLIGENCE` meters (`0.0 → 99.9`), `LEVEL / XP`, `Daily Streak`, and Lofi `Clean Water Drops`.
   - 4 Daily Quests with **24-hour per-quest cooldown enforced on-chain via Sui `Clock` (`0x6`)**.
   - **5 Physical 3D Cosmetics** (*Original*, *Cyber Ice Visor* [Lv.2], *Glacier Water Flask* [Lv.3], *Champagne Gold Halo* [Lv.4], *Orbiting Sui Prism* [Lv.5]) — **free live 3D Try-On**, permanent Equip validated on-chain by Level.
5. **100% Decentralized Storage (Sui Move 2024 + Walrus Testnet):**
   - `LofiCompanion` owned Dynamic NFT stores live stats, streak, equipped 3D gear, and `walrus_memory_blob_id`.
   - `LofiRegistry` shared Sui object stores the live **Top 50 On-Chain Yeti Leaderboard** (no centralized SQL database!).
   - **Walrus Testnet** stores permanent JSON AI Memory Diaries verifiable via Walrus Aggregator.
6. **Configurable Launch Wallet Gate:**
   - Set `NEXT_PUBLIC_REQUIRE_WALLET_GATE=false` for instant hackathon judging / guest demo mode, or `true` for public launch anti-spam protection.

---

## On-Chain Sui Testnet Deployment (`mylofi::companion` — Move 2024)

- **Package ID:** `0xcb840596ebda44223c7f7609af00e99b5c31a3830da636d7f45c40071ba1f9e3` ([Suiscan](https://suiscan.xyz/testnet/object/0xcb840596ebda44223c7f7609af00e99b5c31a3830da636d7f45c40071ba1f9e3))
- **Shared `LofiRegistry` (Top 50 Leaderboard):** `0x65ad018abac394f3b3c5a916facb38d06c9e58ed9a07b7232821946e10fbaab6` ([Suiscan](https://suiscan.xyz/testnet/object/0x65ad018abac394f3b3c5a916facb38d06c9e58ed9a07b7232821946e10fbaab6))
- **Publish Tx Digest:** `H8nt4VaJptTcj7JrffSNBG6zxfVeCdWU3Bpa8phFt64e` ([Suiscan](https://suiscan.xyz/testnet/tx/H8nt4VaJptTcj7JrffSNBG6zxfVeCdWU3Bpa8phFt64e))

---

## Architecture

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Three.js (`GLTFLoader`, `SVGLoader`, `RoomEnvironment` IBL, custom calibrated GLSL facial SDF rig).
- **Sui Integration:** `@mysten/dapp-kit`, `@mysten/sui/grpc` (`SuiGrpcClient` for `getObject` and `simulateTransaction`), Sui Testnet GraphQL (`https://graphql.testnet.sui.io/graphql`), Move 2024 contract (`move/mylofi/sources/companion.move`).
- **Decentralized Storage:** Multi-publisher Walrus Testnet proxy (`/api/walrus/memory`).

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
