/**
 * Campaign quests, two Story quests per map plus one or two Optional ones.
 *
 *  - Story quests gate the next map. The second one is always the Map Boss, and on
 *    Maps 2-9 and 11-19 it also unlocks that map's hero. Map 1 unlocks Bram on the FIRST
 *    story quest so the player learns Front/Back Row before meeting the boss.
 *  - Optional quests never block progress; they pay Gold, Tomes and Set Gear.
 *
 * objective types:
 *  - defeat_enemy        { enemyId, target }
 *  - defeat_count_map    { mapId, target }   different squads beaten on that map
 *  - gather_map_nodes    { mapId, target }   material nodes collected on that map
 *  - open_chest          { chestId, target }
 *  - tier_count          { tier, target }    unlocked heroes at or above that Tier
 *  - reaction_count      { target }          lifetime Reactions triggered by the squad
 */
import { CHAR_BY_ID } from './characters.js';
import { EQUIPMENT, MATERIALS } from './items.js';
import { SKILLS } from './skills.js';

const beat = (enemyId) => ({ type: 'defeat_enemy', enemyId, target: 1 });
const beatOnMap = (map, target) => ({ type: 'defeat_count_map', mapId: `map_${map}`, target });
const gather = (map, target) => ({ type: 'gather_map_nodes', mapId: `map_${map}`, target });
const open = (chestId) => ({ type: 'open_chest', chestId, target: 1 });
const ascend = (tier, target) => ({ type: 'tier_count', tier, target });
const react = (target) => ({ type: 'reaction_count', target });

const ELEMENT_NAMES = { earth: 'Earth', water: 'Water', fire: 'Fire', wind: 'Wind', aether: 'Aether', prism: 'Prism' };

/** Reward line is generated from the actual rewards so the two always agree. */
function describeRewards(r) {
  const parts = [];
  if (r.unlockChar) parts.push(`Unlocks ${CHAR_BY_ID[r.unlockChar].name} (${ELEMENT_NAMES[CHAR_BY_ID[r.unlockChar].element]})`);
  if (r.equip) parts.push(EQUIPMENT[r.equip].name);
  if (r.tome) parts.push(`${SKILLS[r.tome].name} Tome`);
  for (const [id, qty] of Object.entries(r.mats || {})) parts.push(`${qty} ${MATERIALS[id].name}`);
  if (r.gold) parts.push(`${r.gold} Gold`);
  if (r.silver) parts.push(`${r.silver} Silver`);
  return parts.join(' + ');
}

const quest = (kind, tag) => (map, title, desc, tierHint, objective, rewards) => ({
  id: `q${map}_${tag}`,
  mapId: `map_${map}`,
  kind,
  title,
  desc,
  tierHint,
  objective,
  rewards,
  rewardText: describeRewards(rewards),
});

const story = quest('story', 'story');
const bossStory = quest('story', 'boss');
const guardianQuest = quest('optional', 'guardian');
const side = quest('optional', 'side');

export const QUESTS = [
  // === MAP 1 · MOSSVEIN HOLLOW ===
  story(1, 'Trouble at Camp', 'Clear the Moss Crawlers on the road outside Mossvein Camp.', 'Lv.1',
    beat('m1_patrol_1'), { silver: 60, gold: 17, unlockChar: 'bram', tome: 'crag_breaker' }),
  bossStory(1, 'The Hollow Earthshaker', 'Put Bram in the Front Row and defeat the Hollow Earthshaker in the northeast.', 'Lv.10',
    beat('m1_boss_1'), { silver: 90, gold: 38, mats: { stone_core: 4 } }),
  guardianQuest(1, 'Crack the Shell', 'Optional: shatter the Moss-Crowned Golem\'s Stone Shell with Crag Breaker and claim its Strongbox.', 'Lv.8',
    beat('m1_guardian_1'), { gold: 30, tome: 'earthen_aegis' }),
  side(1, 'Forager\'s Eye', 'Gather 4 material nodes in Mossvein Hollow.', 'Lv.1',
    gather(1, 4), { gold: 17, equip: 'leather_coat' }),

  // === MAP 2 · DEWDROP COVE ===
  story(2, 'Low Tide Patrol', 'Defeat 2 different squads around Dewdrop Cove.', 'Lv.8',
    beatOnMap(2, 2), { silver: 80, gold: 21, mats: { tide_pearl: 3 } }),
  bossStory(2, 'Brinemaw Rising', 'Cross the inlet and defeat the Brinemaw Leviathan.', 'Lv.14',
    beat('m2_boss_1'), { silver: 110, gold: 51, unlockChar: 'nori' }),
  guardianQuest(2, 'The Matriarch\'s Pearls', 'Optional: defeat the Tidepool Matriarch before her healing outlasts you.', 'Lv.13',
    beat('m2_guardian_1'), { gold: 38, equip: 'tide_censer' }),
  side(2, 'Mud in Their Eyes', 'Trigger 6 Elemental Reactions. Soak with a Water Tome, then hit with Earth for Mire Bind.', 'Lv.8',
    react(6), { gold: 26, tome: 'soothing_rain' }),

  // === MAP 3 · KINDLE STEPPE ===
  story(3, 'Fuel for the Fire', 'Trigger 6 Elemental Reactions in total: Prime a foe with one element, then hit it with another. The Flame Sweep Tome near town makes it easy.', 'Lv.12',
    react(6), { silver: 100, gold: 27, mats: { ember_shard: 4 } }),
  bossStory(3, 'The Kindlemane Warlord', 'Defeat the Kindlemane Warlord at Cindermouth.', 'Lv.17',
    beat('m3_boss_1'), { silver: 140, gold: 64, unlockChar: 'pyra' }),
  guardianQuest(3, 'Drake Hunter', 'Optional: bring down the Cinderback Drake without letting it burn your front line.', 'Lv.16',
    beat('m3_guardian_1'), { gold: 47, tome: 'cinder_pierce' }),
  side(3, 'Embers for the Forge', 'Gather 4 material nodes on Kindle Steppe.', 'Lv.12',
    gather(3, 4), { gold: 30, mats: { aether_dust: 1, stone_core: 3 } }),

  // === MAP 4 · BREEZECREST TRAIL ===
  story(4, 'Clear the Trail', 'Defeat 3 different squads along Breezecrest Trail.', 'Lv.15',
    beatOnMap(4, 3), { silver: 130, gold: 34, mats: { gale_plume: 4 } }),
  bossStory(4, 'Storm Over the Crest', 'Defeat the Stormcrest Roc and complete your five-hero squad.', 'Lv.20',
    beat('m4_boss_1'), { silver: 180, gold: 77, unlockChar: 'sora' }),
  guardianQuest(4, 'Clip Its Wings', 'Optional: out-tempo the Gale Talon Alpha. Taunt and Pushback help.', 'Lv.19',
    beat('m4_guardian_1'), { gold: 55, equip: 'gale_daggers' }),
  side(4, 'First Ascension', 'Ascend any hero to Tier 2 (needs Lv.20).', 'Lv.20',
    ascend(2, 1), { gold: 51, mats: { aether_dust: 3 } }),

  // === MAP 5 · DEEPDELVE CAVERNS ===
  story(5, 'Lights in the Deep', 'Gather 4 material nodes in Deepdelve Caverns.', 'Tier 1–2',
    gather(5, 4), { silver: 170, gold: 43, mats: { stone_core: 5 } }),
  bossStory(5, 'The Deepdelve Colossus', 'Defeat the Deepdelve Colossus at the end of the lower gallery.', 'Tier 2',
    beat('m5_boss_1'), { silver: 230, gold: 94, unlockChar: 'tessa' }),
  guardianQuest(5, 'Geode Cracker', 'Optional: defeat the Geode Tortoise and open its vault.', 'Tier 2',
    beat('m5_guardian_1'), { gold: 68, tome: 'cyclone_rend' }),
  side(5, 'Stronger Bench', 'Ascend 3 heroes to Tier 2. Every one adds a permanent Global Bonus.', 'Tier 2',
    ascend(2, 3), { gold: 77, mats: { stone_core: 4, tide_pearl: 4, ember_shard: 4, gale_plume: 4 } }),

  // === MAP 6 · SALTGLASS SHOALS ===
  story(6, 'Smugglers of the Mirror Coast', 'Defeat 3 different squads in Saltglass Shoals.', 'Tier 2',
    beatOnMap(6, 3), { silver: 210, gold: 58, mats: { tide_pearl: 5 } }),
  bossStory(6, 'Song of the Siren', 'Silence the Saltglass Siren on the Drowned Shelf.', 'Tier 2',
    beat('m6_boss_1'), { silver: 280, gold: 130, unlockChar: 'kael' }),
  guardianQuest(6, 'Pearl Diver', 'Optional: burst down the Pearlback Matron.', 'Tier 2',
    beat('m6_guardian_1'), { gold: 95, tome: 'riptide_pull' }),
  side(6, 'Chain Reaction', 'Trigger 60 Elemental Reactions in total.', 'Tier 2',
    react(60), { gold: 85, equip: 'catalyst_ring' }),

  // === MAP 7 · ASHRIFT RIDGE ===
  story(7, 'Break the Vanguard', 'Defeat the Ashen Vanguard holding the upper shelf.', 'Tier 2',
    beat('m7_patrol_4'), { silver: 250, gold: 68, mats: { ember_shard: 6 } }),
  bossStory(7, 'Fall of the Tyrant', 'Defeat the Ashrift Tyrant on the caldera rim.', 'Tier 2',
    beat('m7_boss_1'), { silver: 340, gold: 150, unlockChar: 'ignis' }),
  guardianQuest(7, 'Too Hot to Touch', 'Optional: defeat the Magmahide Salamander from range.', 'Tier 2',
    beat('m7_guardian_1'), { gold: 110, tome: 'inferno_nova' }),

  // === MAP 8 · WINDSPIRE CRAGS ===
  story(8, 'Ledge by Ledge', 'Defeat 4 different squads on the climb.', 'Tier 2',
    beatOnMap(8, 4), { silver: 310, gold: 78, mats: { gale_plume: 6 } }),
  bossStory(8, 'The Windspire Sovereign', 'Defeat the Windspire Sovereign at the old observatory.', 'Tier 2',
    beat('m8_boss_1'), { silver: 410, gold: 170, unlockChar: 'zeph' }),
  guardianQuest(8, 'Hawk Watch', 'Optional: ground the Cloudreaver Hawk.', 'Tier 2',
    beat('m8_guardian_1'), { gold: 125, equip: 'chrono_compass' }),
  side(8, 'Five Strong', 'Ascend 5 heroes to Tier 2.', 'Tier 2',
    ascend(2, 5), { gold: 140, mats: { aether_dust: 6 } }),

  // === MAP 9 · GLASSLIGHT FAULT ===
  story(9, 'Survey the Fault', 'Gather 5 material nodes along the Glasslight Fault.', 'Tier 2',
    gather(9, 5), { silver: 370, gold: 88, mats: { aether_dust: 4 } }),
  bossStory(9, 'The Shattered Sovereign', 'Interrupt its charge with Reactions and defeat the Shattered Sovereign.', 'Tier 2',
    beat('m9_boss_1'), { silver: 500, gold: 195, mats: { prism_core: 4 }, unlockChar: 'vex' }),
  guardianQuest(9, 'Every Color at Once', 'Optional: defeat the Kaleidoscope Chimera.', 'Tier 2',
    beat('m9_guardian_1'), { gold: 140, mats: { prism_core: 3 } }),
  side(9, 'Reaction Scholar', 'Trigger 150 Elemental Reactions in total.', 'Tier 2',
    react(150), { gold: 130, tome: 'null_barrier' }),

  // === MAP 10 · THE CONCORD GATE ===
  story(10, 'Four Vigils', 'Defeat 4 different squads guarding the Concord Gate.', 'Tier 2 Lv.40',
    beatOnMap(10, 4), { silver: 450, gold: 100, mats: { aether_dust: 6 } }),
  bossStory(10, 'The Concord Arbiter', 'Pass judgment at the gate. Victory opens the Resonance Forge.', 'Tier 2 Lv.40',
    beat('m10_boss_1'), { silver: 650, gold: 240, mats: { aether_dust: 8, prism_core: 3 } }),
  guardianQuest(10, 'Fourfold Answer', 'Optional: defeat the Fourfold Sentinel in the Gate of Fire.', 'Tier 2 Lv.40',
    beat('m10_guardian_1'), { gold: 160, equip: 'glasslight_rod' }),
  side(10, 'Into the Third Tier', 'Ascend any hero to Tier 3 (needs Tier 2 Lv.40).', 'Tier 3',
    ascend(3, 1), { gold: 180, mats: { aether_dust: 6 } }),

  // === MAP 11 · BASALT CATACOMBS ===
  story(11, 'Beneath the Kingdom', 'Defeat 3 different squads in the Basalt Catacombs.', 'Tier 3',
    beatOnMap(11, 3), { silver: 540, gold: 112, mats: { stone_core: 8 } }),
  bossStory(11, 'Crown of Dust', 'Defeat the Catacomb Monarch in the royal crypts.', 'Tier 3',
    beat('m11_boss_1'), { silver: 740, gold: 245, unlockChar: 'mira' }),
  guardianQuest(11, 'Unearth the Behemoth', 'Optional: defeat the Gravewarden Behemoth.', 'Tier 3',
    beat('m11_guardian_1'), { gold: 175, tome: 'aether_aegis' }),

  // === MAP 12 · ABYSSAL TRENCH ===
  story(12, 'Cold Harvest', 'Gather 5 material nodes on the seafloor.', 'Tier 3',
    gather(12, 5), { silver: 660, gold: 125, mats: { tide_pearl: 9 } }),
  bossStory(12, 'Audience with the Queen', 'Defeat the Abyssal Hadal Queen on her sunken throne.', 'Tier 3',
    beat('m12_boss_1'), { silver: 900, gold: 275, unlockChar: 'veyra' }),
  guardianQuest(12, 'Into the Maw', 'Optional: defeat the Maw of the Deep.', 'Tier 3',
    beat('m12_guardian_1'), { gold: 195, tome: 'glacier_wall' }),
  side(12, 'Deep Roster', 'Ascend 3 heroes to Tier 3.', 'Tier 3',
    ascend(3, 3), { gold: 210, mats: { aether_dust: 8 } }),

  // === MAP 13 · CINDERFALL CALDERA ===
  story(13, 'Walk the Ring', 'Defeat 4 different squads around the caldera.', 'Tier 3',
    beatOnMap(13, 4), { silver: 800, gold: 138, mats: { ember_shard: 10 } }),
  bossStory(13, 'Ashes of the Phoenix', 'Defeat the Caldera Phoenix on its slopes.', 'Tier 3',
    beat('m13_boss_1'), { silver: 1100, gold: 305, unlockChar: 'cinder' }),
  guardianQuest(13, 'Eyes of the Basilisk', 'Optional: defeat the Pyreclaw Basilisk.', 'Tier 3',
    beat('m13_guardian_1'), { gold: 215, equip: 'cinder_mantle' }),

  // === MAP 14 · TEMPEST ROOST ===
  story(14, 'Quiet the Choir', 'Defeat the Eyewall Choir below the Thunder Crown.', 'Tier 3',
    beat('m14_patrol_4'), { silver: 970, gold: 150, mats: { gale_plume: 11 } }),
  bossStory(14, 'Matriarch of Storms', 'Defeat the Tempest Matriarch.', 'Tier 3',
    beat('m14_boss_1'), { silver: 1300, gold: 340, unlockChar: 'kestrel' }),
  guardianQuest(14, 'Lightning Rider', 'Optional: defeat the Thunderplume Gryphon.', 'Tier 3',
    beat('m14_guardian_1'), { gold: 235, tome: 'gale_counter' }),
  side(14, 'Wide Foundations', 'Ascend 6 heroes to Tier 3. Act II is built around bench Global Bonuses.', 'Tier 3',
    ascend(3, 6), { gold: 280, mats: { prism_core: 5 } }),

  // === MAP 15 · OBSIDIAN QUARRY ===
  story(15, 'Down the Terraces', 'Gather 6 material nodes in the Obsidian Quarry.', 'Tier 3–4',
    gather(15, 6), { silver: 1150, gold: 165, mats: { stone_core: 12, prism_core: 2 } }),
  bossStory(15, 'The Obsidian Monolith', 'Shatter the Obsidian Monolith among the glass kilns.', 'Tier 4',
    beat('m15_boss_1'), { silver: 1600, gold: 380, unlockChar: 'doran' }),
  guardianQuest(15, 'Glass Jaw', 'Optional: defeat the Obsidian Thornback.', 'Tier 4',
    beat('m15_guardian_1'), { gold: 260, mats: { prism_core: 4, apex_sigil: 1 } }),

  // === MAP 16 · MAELSTROM ATOLL ===
  story(16, 'Break the Blockade', 'Defeat 4 different squads around the atoll.', 'Tier 4',
    beatOnMap(16, 4), { silver: 1400, gold: 180, mats: { tide_pearl: 13 } }),
  bossStory(16, 'Release the Kraken', 'Defeat the Maelstrom Kraken on the eastern reef.', 'Tier 4',
    beat('m16_boss_1'), { silver: 1900, gold: 420, unlockChar: 'corvus' }),
  guardianQuest(16, 'Heart of the Whirlpool', 'Optional: defeat the Whirlpool Hydra at the center of the atoll.', 'Tier 4',
    beat('m16_guardian_1'), { gold: 285, equip: 'prism_scepter' }),
  side(16, 'Reaction Master', 'Trigger 500 Elemental Reactions in total.', 'Tier 4',
    react(500), { gold: 300, mats: { prism_core: 6 } }),

  // === MAP 17 · SUNFORGE BASTION ===
  story(17, 'Lay the Siege', 'Defeat the Sunblade Templars at the keep gate.', 'Tier 4',
    beat('m17_patrol_4'), { silver: 1700, gold: 195, mats: { ember_shard: 14 } }),
  bossStory(17, 'The Sunforge Paragon', 'Defeat the Sunforge Paragon inside the keep.', 'Tier 4',
    beat('m17_boss_1'), { silver: 2300, gold: 465, unlockChar: 'ashara' }),
  guardianQuest(17, 'Pull the Quills', 'Optional: defeat the Forgefire Manticore.', 'Tier 4',
    beat('m17_guardian_1'), { gold: 310, mats: { prism_core: 5, apex_sigil: 1 } }),

  // === MAP 18 · SKYBREAK SPIRE ===
  story(18, 'Up Through the Clouds', 'Gather 6 material nodes on the Skybreak Steps.', 'Tier 4',
    gather(18, 6), { silver: 2050, gold: 210, mats: { gale_plume: 15 } }),
  bossStory(18, 'The Skybreak Seraph', 'Defeat the Skybreak Seraph at the summit.', 'Tier 4',
    beat('m18_boss_1'), { silver: 2800, gold: 510, mats: { apex_sigil: 3 }, unlockChar: 'zephyra' }),
  guardianQuest(18, 'Wyvern\'s Fall', 'Optional: defeat the Skybreak Wyvern.', 'Tier 4',
    beat('m18_guardian_1'), { gold: 340, tome: 'prism_amplify' }),
  side(18, 'Legends in Waiting', 'Ascend 5 heroes to Tier 4.', 'Tier 4',
    ascend(4, 5), { gold: 420, mats: { apex_sigil: 4 } }),

  // === MAP 19 · REFRACTION VAULT ===
  story(19, 'Custodians of the Core', 'Defeat the Core Custodians in the upper hall.', 'Tier 4–5',
    beat('m19_patrol_4'), { silver: 2500, gold: 230, mats: { apex_sigil: 3 } }),
  bossStory(19, 'The Infinite Refraction', 'Break the Infinite Refraction in the vault core.', 'Tier 5',
    beat('m19_boss_1'), { silver: 3400, gold: 570, mats: { prism_core: 8 }, unlockChar: 'nyx' }),
  guardianQuest(19, 'Answer the Sphinx', 'Optional: defeat the Prismatic Sphinx.', 'Tier 5',
    beat('m19_guardian_1'), { gold: 370, equip: 'prismweave_robe' }),
  side(19, 'The Fifth Tier', 'Ascend any hero to Tier 5 (needs Tier 4 Lv.80).', 'Tier 5',
    ascend(5, 1), { gold: 450, mats: { apex_sigil: 5 } }),

  // === MAP 20 · SHATTERED CONVERGENCE ===
  story(20, 'Four Remnants', 'Defeat 4 different squads across the Convergence.', 'Tier 5',
    beatOnMap(20, 4), { silver: 3200, gold: 260, mats: { apex_sigil: 5 } }),
  bossStory(20, 'Apex Convergence', 'Defeat the Apex Convergence and claim the Grand Convergence Crown.', 'Tier 5 Lv.100',
    beat('m20_boss_1'), { silver: 5000, gold: 900, equip: 'convergence_edge', mats: { apex_sigil: 10 } }),
  guardianQuest(20, 'Coils of the World', 'Optional: defeat the Sixfold Worldserpent.', 'Tier 5 Lv.95',
    beat('m20_guardian_1'), { gold: 480, mats: { apex_sigil: 5, prism_core: 10 } }),
  side(20, 'Crown of Six Elements', 'Ascend 5 heroes to Tier 5.', 'Tier 5',
    ascend(5, 5), { gold: 650, equip: 'refraction_crown' }),
];

export function getQuestsForMap(mapId) {
  return QUESTS.filter(q => q.mapId === mapId);
}

/**
 * Repeatable Town Bounty contracts. `highest` is the index of the furthest unlocked map:
 *   rewardGold   = gold.base   + gold.perMap   * highest
 *   rewardSilver = silver.base * 1.21 ^ (highest - 1)     (tracks patrol Silver)
 *
 * `event` is the bounty event that advances it. {n} is replaced by the target.
 * With `onHighestMap`, only progress on the furthest unlocked map counts.
 */
export const BOUNTY_TEMPLATES = [
  { id: 'win_battles',       event: 'win_battles',       title: 'Patrol Duty',     desc: 'Win {n} battles on your newest map.', target: 5,  onHighestMap: true,  gold: { base: 14, perMap: 4 }, silver: { base: 50 } },
  { id: 'trigger_reactions', event: 'trigger_reactions', title: 'Volatile Mix',    desc: 'Trigger {n} Elemental Reactions.',    target: 15, onHighestMap: false, gold: { base: 12, perMap: 4 }, silver: { base: 40 } },
  { id: 'defeat_boss',       event: 'defeat_boss',       title: 'Big Game',        desc: 'Defeat {n} Map Boss.',                target: 1,  onHighestMap: false, gold: { base: 18, perMap: 6 }, silver: { base: 55 } },
  { id: 'flawless_win',      event: 'flawless_win',      title: 'Not a Scratch',   desc: 'Win {n} battles with no hero defeated.', target: 3, onHighestMap: false, gold: { base: 14, perMap: 5 }, silver: { base: 45 } },
  { id: 'defeat_guardian',   event: 'defeat_guardian',   title: 'Guardian Hunter', desc: 'Defeat {n} Chest Guardians.',          target: 2,  onHighestMap: false, gold: { base: 16, perMap: 5 }, silver: { base: 50 } },
];
