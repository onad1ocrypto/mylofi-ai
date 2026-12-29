#[allow(lint(self_transfer))]
module mylofi::companion;

use std::string::{Self, String};
use sui::clock::Clock;
use sui::event;

// === Error Codes ===
const EInvalidArchetype: u64 = 1;
const EInvalidQuest: u64 = 2;
const EQuestCooldownActive: u64 = 3;
const EInvalidCosmetic: u64 = 4;
const ECosmeticLocked: u64 = 5;
const EEmptyName: u64 = 6;
const ENameTooLong: u64 = 7;
const EEmptyBlobId: u64 = 8;

// === Game Constants ===
const MAX_STAT: u64 = 999; // Represents 99.9 on the CLAY III stat display
const MAX_LEADERBOARD_ENTRIES: u64 = 50;
const QUEST_COOLDOWN_MS: u64 = 86_400_000; // 24 hours per quest slot
const MAX_CHAT_IQ_BONUS: u64 = 15; // Max +1.5 IQ per Walrus memory sync

// === Structs ===

public struct LeaderboardEntry has store, copy, drop {
    companion_id: ID,
    owner: address,
    name: String,
    archetype: u8,
    level: u64,
    score: u64,
    streak_days: u64,
    equipped_cosmetic: u8,
    updated_at_ms: u64,
}

/// Shared global registry storing Top 50 on-chain Leaderboard and adoption metrics.
public struct LofiRegistry has key {
    id: UID,
    total_adopted: u64,
    total_quests_completed: u64,
    total_memories_pinned: u64,
    total_water_drops: u64,
    leaderboard: vector<LeaderboardEntry>,
}

/// Owned Dynamic NFT representing a user's living 3D AI Lofi companion on Sui.
public struct LofiCompanion has key, store {
    id: UID,
    owner: address,
    name: String,
    archetype: u8,
    level: u64,
    xp: u64,
    stamina: u64,
    speed: u64,
    intelligence: u64,
    mood: String,
    streak_days: u64,
    last_daily_ms: u64,
    quest_last_claimed_ms: vector<u64>,
    equipped_cosmetic: u8,
    clean_water_drops: u64,
    walrus_memory_blob_id: String,
    created_at_ms: u64,
    updated_at_ms: u64,
}

// === Events ===

public struct CompanionAdopted has copy, drop {
    companion_id: ID,
    owner: address,
    name: String,
    archetype: u8,
    created_at_ms: u64,
}

public struct DailyQuestClaimed has copy, drop {
    companion_id: ID,
    owner: address,
    quest_id: u8,
    new_level: u64,
    new_xp: u64,
    score: u64,
    streak_days: u64,
    claimed_at_ms: u64,
}

public struct CosmeticEquipped has copy, drop {
    companion_id: ID,
    owner: address,
    cosmetic_id: u8,
    level: u64,
}

public struct WalrusMemorySynced has copy, drop {
    companion_id: ID,
    owner: address,
    walrus_memory_blob_id: String,
    mood: String,
    synced_at_ms: u64,
}

// === Init ===

fun init(ctx: &mut TxContext) {
    let registry = LofiRegistry {
        id: object::new(ctx),
        total_adopted: 0,
        total_quests_completed: 0,
        total_memories_pinned: 0,
        total_water_drops: 0,
        leaderboard: vector[],
    };
    transfer::share_object(registry);
}

// === Public Functions ===

/// Adopt a new living 3D Lofi Companion Dynamic NFT and register it on the global leaderboard.
public fun adopt_lofi(
    registry: &mut LofiRegistry,
    name: String,
    archetype: u8,
    clock: &Clock,
    ctx: &mut TxContext,
) {
    let name_len = string::length(&name);
    assert!(name_len > 0, EEmptyName);
    assert!(name_len <= 24, ENameTooLong);
    assert!(archetype <= 2, EInvalidArchetype);

    let now_ms = clock.timestamp_ms();
    let owner = ctx.sender();

    let (stamina, speed, intelligence) = starter_stats(archetype);
    let quest_times = vector[0, 0, 0, 0];

    let companion = LofiCompanion {
        id: object::new(ctx),
        owner,
        name,
        archetype,
        level: 1,
        xp: 0,
        stamina,
        speed,
        intelligence,
        mood: string::utf8(b"CHILL"),
        streak_days: 1,
        last_daily_ms: now_ms,
        quest_last_claimed_ms: quest_times,
        equipped_cosmetic: 0,
        clean_water_drops: 10,
        walrus_memory_blob_id: string::utf8(b""),
        created_at_ms: now_ms,
        updated_at_ms: now_ms,
    };

    let companion_id = object::id(&companion);
    registry.total_adopted = registry.total_adopted + 1;
    registry.total_water_drops = registry.total_water_drops + 10;

    upsert_leaderboard(registry, &companion);

    event::emit(CompanionAdopted {
        companion_id,
        owner,
        name: companion.name,
        archetype,
        created_at_ms: now_ms,
    });

    transfer::public_transfer(companion, owner);
}

/// Complete one of the 4 daily quests (24h cooldown per slot enforced via Sui Clock 0x6).
public fun claim_daily_quest(
    registry: &mut LofiRegistry,
    companion: &mut LofiCompanion,
    quest_id: u8,
    clock: &Clock,
    ctx: &TxContext,
) {
    assert!(quest_id <= 3, EInvalidQuest);
    let now_ms = clock.timestamp_ms();
    let slot_idx = (quest_id as u64);

    let last_claimed = *companion.quest_last_claimed_ms.borrow(slot_idx);
    if (last_claimed > 0) {
        assert!(now_ms >= last_claimed + QUEST_COOLDOWN_MS, EQuestCooldownActive);
    };

    *companion.quest_last_claimed_ms.borrow_mut(slot_idx) = now_ms;

    // Update daily streak if >= 20h since last daily tick, reset if > 48h gap
    if (now_ms >= companion.last_daily_ms + 72_000_000) {
        if (now_ms <= companion.last_daily_ms + 172_800_000) {
            companion.streak_days = companion.streak_days + 1;
        } else {
            companion.streak_days = 1;
        };
        companion.last_daily_ms = now_ms;
    };

    let (xp_gain, d_stam, d_spd, d_iq, drops, next_mood) = quest_rewards(quest_id);
    companion.xp = companion.xp + xp_gain;
    companion.level = compute_level(companion.xp);
    companion.stamina = cap_stat(companion.stamina + d_stam);
    companion.speed = cap_stat(companion.speed + d_spd);
    companion.intelligence = cap_stat(companion.intelligence + d_iq);
    companion.clean_water_drops = companion.clean_water_drops + drops;
    companion.mood = next_mood;
    companion.updated_at_ms = now_ms;

    registry.total_quests_completed = registry.total_quests_completed + 1;
    registry.total_water_drops = registry.total_water_drops + drops;

    upsert_leaderboard(registry, companion);

    event::emit(DailyQuestClaimed {
        companion_id: object::id(companion),
        owner: ctx.sender(),
        quest_id,
        new_level: companion.level,
        new_xp: companion.xp,
        score: companion_score(companion),
        streak_days: companion.streak_days,
        claimed_at_ms: now_ms,
    });
}

/// Equip an unlocked 3D cosmetic permanently on-chain (validated against companion.level).
public fun equip_cosmetic(
    registry: &mut LofiRegistry,
    companion: &mut LofiCompanion,
    cosmetic_id: u8,
    clock: &Clock,
    ctx: &TxContext,
) {
    assert!(cosmetic_id <= 4, EInvalidCosmetic);
    let req_level = required_level_for_cosmetic(cosmetic_id);
    assert!(companion.level >= req_level, ECosmeticLocked);

    companion.equipped_cosmetic = cosmetic_id;
    companion.updated_at_ms = clock.timestamp_ms();

    upsert_leaderboard(registry, companion);

    event::emit(CosmeticEquipped {
        companion_id: object::id(companion),
        owner: ctx.sender(),
        cosmetic_id,
        level: companion.level,
    });
}

/// Save a Walrus Testnet AI memory diary blob ID on-chain and record a bounded IQ resonance bonus.
public fun sync_walrus_memory(
    registry: &mut LofiRegistry,
    companion: &mut LofiCompanion,
    walrus_blob_id: String,
    mood: String,
    iq_bonus: u64,
    clock: &Clock,
    ctx: &TxContext,
) {
    assert!(string::length(&walrus_blob_id) > 0, EEmptyBlobId);
    let now_ms = clock.timestamp_ms();
    let bounded_iq = if (iq_bonus > MAX_CHAT_IQ_BONUS) { MAX_CHAT_IQ_BONUS } else { iq_bonus };

    companion.walrus_memory_blob_id = walrus_blob_id;
    if (string::length(&mood) > 0 && string::length(&mood) <= 20) {
        companion.mood = mood;
    };
    companion.intelligence = cap_stat(companion.intelligence + bounded_iq);
    companion.xp = companion.xp + 15;
    companion.level = compute_level(companion.xp);
    companion.updated_at_ms = now_ms;

    registry.total_memories_pinned = registry.total_memories_pinned + 1;

    upsert_leaderboard(registry, companion);

    event::emit(WalrusMemorySynced {
        companion_id: object::id(companion),
        owner: ctx.sender(),
        walrus_memory_blob_id: companion.walrus_memory_blob_id,
        mood: companion.mood,
        synced_at_ms: now_ms,
    });
}

// === Internal Helpers ===

fun starter_stats(archetype: u8): (u64, u64, u64) {
    if (archetype == 1) {
        // Arctic Explorer (+Stamina)
        (420, 290, 270)
    } else if (archetype == 2) {
        // Mystic Sage (+Intelligence)
        (280, 280, 420)
    } else {
        // Streetwear Chill (Balanced)
        (320, 340, 320)
    }
}

fun quest_rewards(quest_id: u8): (u64, u64, u64, u64, u64, String) {
    if (quest_id == 0) {
        (35, 45, 10, 10, 15, string::utf8(b"CHILL"))
    } else if (quest_id == 1) {
        (35, 10, 45, 10, 10, string::utf8(b"HYPED"))
    } else if (quest_id == 2) {
        (35, 10, 10, 45, 10, string::utf8(b"FOCUSED"))
    } else {
        (40, 25, 25, 25, 20, string::utf8(b"RADIANT"))
    }
}

fun required_level_for_cosmetic(cosmetic_id: u8): u64 {
    if (cosmetic_id == 0) {
        1
    } else if (cosmetic_id == 1) {
        2
    } else if (cosmetic_id == 2) {
        3
    } else if (cosmetic_id == 3) {
        4
    } else {
        5
    }
}

fun compute_level(xp: u64): u64 {
    let lv = 1 + (xp / 100);
    if (lv > 99) { 99 } else { lv }
}

fun cap_stat(val: u64): u64 {
    if (val > MAX_STAT) { MAX_STAT } else { val }
}

fun companion_score(c: &LofiCompanion): u64 {
    c.stamina + c.speed + c.intelligence + (c.streak_days * 15)
}

fun upsert_leaderboard(registry: &mut LofiRegistry, c: &LofiCompanion) {
    let entry = LeaderboardEntry {
        companion_id: object::id(c),
        owner: c.owner,
        name: c.name,
        archetype: c.archetype,
        level: c.level,
        score: companion_score(c),
        streak_days: c.streak_days,
        equipped_cosmetic: c.equipped_cosmetic,
        updated_at_ms: c.updated_at_ms,
    };

    let board = &mut registry.leaderboard;
    let len = board.length();
    let mut found_idx = len;
    let mut i = 0;
    while (i < len) {
        if (board.borrow(i).companion_id == entry.companion_id) {
            found_idx = i;
            break
        };
        i = i + 1;
    };

    if (found_idx < len) {
        board.remove(found_idx);
    };

    // Insert in descending score order
    let new_len = board.length();
    let mut insert_at = new_len;
    let mut j = 0;
    while (j < new_len) {
        if (entry.score > board.borrow(j).score) {
            insert_at = j;
            break
        };
        j = j + 1;
    };
    board.insert(entry, insert_at);

    if (board.length() > MAX_LEADERBOARD_ENTRIES) {
        board.pop_back();
    };
}

// === View Getters (for tests & PTB inspection) ===

public fun level(c: &LofiCompanion): u64 { c.level }
public fun xp(c: &LofiCompanion): u64 { c.xp }
public fun equipped_cosmetic(c: &LofiCompanion): u8 { c.equipped_cosmetic }
public fun leaderboard_len(r: &LofiRegistry): u64 { r.leaderboard.length() }

// === Unit Tests ===

#[test_only]
use sui::test_scenario;
#[test_only]
use sui::clock;

#[test]
#[allow(deprecated_usage)]
fun test_adopt_quests_levelup_cosmetic_and_walrus() {
    let admin = @0xA;
    let mut scenario = test_scenario::begin(admin);
    {
        init(scenario.ctx());
    };

    scenario.next_tx(admin);
    {
        let mut reg = scenario.take_shared<LofiRegistry>();
        let mut clk = clock::create_for_testing(scenario.ctx());
        clk.set_for_testing(1_700_000_000_000);

        adopt_lofi(&mut reg, string::utf8(b"FrostyOG"), 2, &clk, scenario.ctx());
        assert!(leaderboard_len(&reg) == 1);

        clk.destroy_for_testing();
        test_scenario::return_shared(reg);
    };

    scenario.next_tx(admin);
    {
        let mut reg = scenario.take_shared<LofiRegistry>();
        let mut pet = scenario.take_from_sender<LofiCompanion>();
        let mut clk = clock::create_for_testing(scenario.ctx());
        clk.set_for_testing(1_700_000_100_000);

        // Complete 3 daily quests -> 105 XP -> reaches Level 2!
        claim_daily_quest(&mut reg, &mut pet, 0, &clk, scenario.ctx());
        claim_daily_quest(&mut reg, &mut pet, 1, &clk, scenario.ctx());
        claim_daily_quest(&mut reg, &mut pet, 2, &clk, scenario.ctx());
        assert!(level(&pet) == 2);
        assert!(xp(&pet) == 105);

        // Unlock & equip Cyber Ice Visor (cosmetic 1, requires Level 2)
        equip_cosmetic(&mut reg, &mut pet, 1, &clk, scenario.ctx());
        assert!(equipped_cosmetic(&pet) == 1);

        // Sync Walrus memory diary blob
        sync_walrus_memory(
            &mut reg,
            &mut pet,
            string::utf8(b"walrus_blob_diary_001"),
            string::utf8(b"RADIANT"),
            10,
            &clk,
            scenario.ctx(),
        );
        assert!(xp(&pet) == 120);

        clk.destroy_for_testing();
        scenario.return_to_sender(pet);
        test_scenario::return_shared(reg);
    };
    scenario.end();
}

#[test]
#[allow(deprecated_usage)]
#[expected_failure(abort_code = EQuestCooldownActive)]
fun test_quest_cooldown_blocks_spam() {
    let admin = @0xA;
    let mut scenario = test_scenario::begin(admin);
    { init(scenario.ctx()); };
    scenario.next_tx(admin);
    {
        let mut reg = scenario.take_shared<LofiRegistry>();
        let mut clk = clock::create_for_testing(scenario.ctx());
        clk.set_for_testing(1_700_000_000_000);
        adopt_lofi(&mut reg, string::utf8(b"YetiOne"), 0, &clk, scenario.ctx());
        clk.destroy_for_testing();
        test_scenario::return_shared(reg);
    };
    scenario.next_tx(admin);
    {
        let mut reg = scenario.take_shared<LofiRegistry>();
        let mut pet = scenario.take_from_sender<LofiCompanion>();
        let mut clk = clock::create_for_testing(scenario.ctx());
        clk.set_for_testing(1_700_000_100_000);
        claim_daily_quest(&mut reg, &mut pet, 0, &clk, scenario.ctx());
        // Attempting same quest 1 hour later must abort with EQuestCooldownActive!
        clk.set_for_testing(1_700_003_700_000);
        claim_daily_quest(&mut reg, &mut pet, 0, &clk, scenario.ctx());
        clk.destroy_for_testing();
        scenario.return_to_sender(pet);
        test_scenario::return_shared(reg);
    };
    scenario.end();
}

#[test]
#[allow(deprecated_usage)]
#[expected_failure(abort_code = ECosmeticLocked)]
fun test_locked_cosmetic_reverts() {
    let admin = @0xA;
    let mut scenario = test_scenario::begin(admin);
    { init(scenario.ctx()); };
    scenario.next_tx(admin);
    {
        let mut reg = scenario.take_shared<LofiRegistry>();
        let mut clk = clock::create_for_testing(scenario.ctx());
        clk.set_for_testing(1_700_000_000_000);
        adopt_lofi(&mut reg, string::utf8(b"LowLevelYeti"), 1, &clk, scenario.ctx());
        clk.destroy_for_testing();
        test_scenario::return_shared(reg);
    };
    scenario.next_tx(admin);
    {
        let mut reg = scenario.take_shared<LofiRegistry>();
        let mut pet = scenario.take_from_sender<LofiCompanion>();
        let mut clk = clock::create_for_testing(scenario.ctx());
        clk.set_for_testing(1_700_000_100_000);
        // Level 1 cannot equip Cosmetic 3 (Mystic Gold Halo, requires Level 4)
        equip_cosmetic(&mut reg, &mut pet, 3, &clk, scenario.ctx());
        clk.destroy_for_testing();
        scenario.return_to_sender(pet);
        test_scenario::return_shared(reg);
    };
    scenario.end();
}
