import {
  CHARACTERS,
  CHAR_BY_ID,
  SHOP_DISCOUNT_CAP,
  TIER_LEVEL_CAPS,
  getTierPower,
  getTierUpgradeCost,
} from '../data/characters.js';
import { EQUIPMENT, GEAR_SETS, LEGACY_TOWN_UPGRADE_MAP, MATERIALS, TOWN_UPGRADES, TOME_PRICES } from '../data/items.js';
import { BOUNTY_TEMPLATES, QUESTS, getQuestsForMap } from '../data/quests.js';
import { SKILLS } from '../data/skills.js';
import { MAPS, MAP_BY_ID, getMap, silverScale } from '../data/world.js';

const SAVE_KEY = 'aetherbound_v2';
const LEGACY_SAVE_KEY = 'aetherbound_proto_v1';
export const SAVE_SCHEMA_VERSION = 2;

export const CURRENCY_ORDER = ['silver', 'gold'];

export const CURRENCIES = {
  silver: { id: 'silver', name: 'Silver', short: 'S', color: '#cbd5e1', source: 'Battles, Caches & Gear' },
  gold:   { id: 'gold',   name: 'Gold',   short: 'G', color: '#f59e0b', source: 'Quests, Bounties, Guardians & Bosses' },
};

export const AI_STANCES = [
  { id: 'balanced',   label: 'Balanced',   desc: 'Smart mix of skills, buffs, heals & focus.' },
  { id: 'aggressive', label: 'Aggressive', desc: 'Prioritizes highest damage & spending Focus.' },
  { id: 'conserve',   label: 'Conserve',   desc: 'Builds Focus with 0-cost skills unless lethal.' },
  { id: 'support',    label: 'Support',    desc: 'Prioritizes heals, shields, cleanses & buffs.' },
];

const AI_STANCE_IDS = new Set(AI_STANCES.map(s => s.id));
const MAX_TEMPER = 5;
const LOADOUT_SLOTS = 5;
export const FIXED_SKILL_SLOTS = 2;

export function getFixedSkillsForChar(charId) {
  const ch = CHAR_BY_ID[charId];
  return (ch?.startingSkills || []).filter(id => !!SKILLS[id]).slice(0, FIXED_SKILL_SLOTS);
}

/**
 * Enforces that every hero keeps their first 2 signature starting skills locked in slots 0–1,
 * followed by up to 2 unique customizable flex skills in slots 2–3.
 */
export function normalizeEquippedSkills(charId, rawEquipped) {
  const fixed = getFixedSkillsForChar(charId);
  const fixedSet = new Set(fixed);
  const flex = [];
  for (const id of Array.isArray(rawEquipped) ? rawEquipped : []) {
    if (!id || !SKILLS[id] || fixedSet.has(id) || flex.includes(id)) continue;
    flex.push(id);
    if (flex.length >= 4 - fixed.length) break;
  }
  return [...fixed, ...flex].slice(0, 4);
}

/**
 * Companions trail behind the lead hero's facing, so on arrival face them away from the
 * Town side: they line up in the open instead of behind the gatehouse.
 */
function spawnFacing(map) {
  return map.town && map.spawn.x > map.town.x ? -1 : 1;
}

export function getTierLevelCap(tier) {
  return TIER_LEVEL_CAPS[tier] || 20;
}

/**
 * XP required to advance from `level` -> `level + 1` inside `tier`.
 * battle.js pays XP as a fraction of this curve (see XP_BUDGET_FRAC there), so pacing is tuned in one place.
 */
export function xpNeededForLevel(level, tier = 1) {
  const lv = Math.max(1, Number(level) || 1);
  const t = Math.max(1, Math.min(5, Number(tier) || 1));
  const tierMult = [1, 1.35, 1.85, 2.5, 3.3][t - 1] || 1;
  return Math.round((48 + lv * 22 + lv * lv * 1.4) * tierMult);
}

function makeFreshHeroInstance(ch) {
  return {
    id: ch.id,
    unlocked: !!ch.starter,
    level: 1,
    xp: 0,
    tier: 1,
    hp: ch.base.hp,
    hpPct: 1.0,
    learnedSkills: [...ch.startingSkills],
    equippedSkills: normalizeEquippedSkills(ch.id, ch.startingSkills),
    unseenSkills: [], // skill ids learned on level-up and not yet viewed ("New" badge)
    equip: { weapon: null, armor: null, accessory: null },
    aiStance: 'balanced',
    lifetimeStats: { dmgDealt: 0, dmgTanked: 0, healed: 0, tactics: 0 },
  };
}

function learnEligibleSkills(inst, def, { markUnseen = false } = {}) {
  const newlyLearned = [];
  if (!inst || !def || !def.learnset) return newlyLearned;
  const maxReachedLevel = inst.tier > 1
    ? Math.max(inst.level, getTierLevelCap(inst.tier - 1))
    : inst.level;
  const entries = Object.entries(def.learnset).sort((a, b) => Number(a[0]) - Number(b[0]));
  for (const [lvStr, skId] of entries) {
    if (!SKILLS[skId]) continue;
    if (maxReachedLevel >= Number(lvStr)) {
      if (!inst.learnedSkills.includes(skId)) {
        inst.learnedSkills.push(skId);
        if (inst.equippedSkills.length < 4 && !inst.equippedSkills.includes(skId)) {
          inst.equippedSkills = normalizeEquippedSkills(def.id, [...inst.equippedSkills, skId]);
        }
        if (markUnseen) {
          if (!Array.isArray(inst.unseenSkills)) inst.unseenSkills = [];
          if (!inst.unseenSkills.includes(skId)) inst.unseenSkills.push(skId);
        }
        newlyLearned.push(SKILLS[skId]?.name || skId);
      }
    }
  }
  return newlyLearned;
}

export function createInitialState() {
  const map1 = getMap('map_1');
  const roster = {};
  for (const ch of CHARACTERS) {
    roster[ch.id] = makeFreshHeroInstance(ch);
  }

  const state = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    legacyPromptDismissed: false,
    pendingLegacyPrompt: false,
    currentMapId: map1.id,
    unlockedMaps: [map1.id],
    unlockedSystems: {
      resonanceForge: false,
      endgamePin: false,
    },
    player: {
      x: map1.spawn.x,
      y: map1.spawn.y,
      vx: 0,
      vy: 0,
      facing: 1,
    },
    // Active 5-unit squad: front (max 2), back (max 3). Solo Lyra stands ready on Map 1!
    party: {
      front: ['lyra'],
      back: [],
    },
    leaderId: 'lyra',
    roster,
    silver: 40,
    gold: 0,
    materials: {
      stone_core: 2,
      tide_pearl: 0,
      ember_shard: 0,
      gale_plume: 0,
      aether_dust: 0,
      prism_core: 0,
      apex_sigil: 0,
    },
    ownedEquipment: [], // [ { uid, equipId, temper: 0 } ]
    ownedTomes: [],
    townUpgrades: [],
    townUpgradeLevels: {},
    defeatedEnemies: {},     // cleared squads remain on the map as Practice/Spar camps
    firstClearedEnemies: {}, // PERMANENT
    defeatCounts: {},        // consecutive losses per squad (cleared on win)
    collectedNodes: {},      // PERMANENT
    collectedSilver: {},     // PERMANENT
    openedChests: {},        // PERMANENT
    claimedExploration: {},  // PERMANENT
    completedQuests: {},
    bounties: [],
    loadouts: Array.from({ length: LOADOUT_SLOTS }, () => null),
    stats: {
      battlesWon: 0,
      reactionsTriggered: 0,
      nodesGathered: 0,
      flawlessWins: 0,
      bossesDefeated: 0,
    },
    nextEquipUid: 1,
    nextBountyUid: 1,
  };

  ensureBounties(state);
  syncAllHeroMaxHp(state, true);
  return state;
}

function syncAllHeroMaxHp(state, fillFull = false) {
  for (const ch of CHARACTERS) {
    const inst = state.roster[ch.id];
    if (!inst) continue;
    const stats = computeCharacterStats(state, ch.id);
    if (fillFull) {
      inst.hpPct = 1.0;
      inst.hp = stats.maxHp;
    } else {
      const pct = Math.max(0.01, Math.min(1.0, inst.hpPct ?? 1.0));
      inst.hpPct = pct;
      inst.hp = Math.max(1, Math.min(stats.maxHp, Math.round(stats.maxHp * pct)));
    }
  }
}

function migrateState(parsed) {
  const fresh = createInitialState();
  if (!parsed || typeof parsed !== 'object') return fresh;

  // Fold any legacy bronze into silver (2-currency economy: Silver + Gold only)
  const legacyBronze = Math.max(0, Number(parsed.bronze) || 0);
  const silver = Math.max(0, Math.round((Number(parsed.silver) || 0) + legacyBronze));
  const gold = Math.max(0, Math.round(Number(parsed.gold) || 0));

  const validMapId = MAP_BY_ID[parsed.currentMapId] ? parsed.currentMapId : 'map_1';
  const unlockedSet = new Set(['map_1']);
  if (Array.isArray(parsed.unlockedMaps)) {
    for (const id of parsed.unlockedMaps) {
      if (MAP_BY_ID[id]) unlockedSet.add(id);
    }
  }
  unlockedSet.add(validMapId);

  const curMap = getMap(validMapId);
  const rawPlayer = parsed.player || {};
  const px = Number.isFinite(rawPlayer.x) ? Math.max(24, Math.min(curMap.width - 24, rawPlayer.x)) : curMap.spawn.x;
  const py = Number.isFinite(rawPlayer.y) ? Math.max(24, Math.min(curMap.height - 24, rawPlayer.y)) : curMap.spawn.y;

  // Equipment inventory migration (ensure temper field & valid equipId)
  const ownedEquipment = [];
  let maxUidNum = Math.max(1, Number(parsed.nextEquipUid) || 1);
  if (Array.isArray(parsed.ownedEquipment)) {
    const seenUids = new Set();
    for (const item of parsed.ownedEquipment) {
      if (!item || !item.uid || !EQUIPMENT[item.equipId] || seenUids.has(item.uid)) continue;
      seenUids.add(item.uid);
      const m = /^eq_(\d+)$/.exec(String(item.uid));
      if (m) maxUidNum = Math.max(maxUidNum, Number(m[1]) + 1);
      ownedEquipment.push({
        uid: String(item.uid),
        equipId: item.equipId,
        temper: Math.max(0, Math.min(MAX_TEMPER, Math.floor(Number(item.temper) || 0))),
      });
    }
  }
  const ownedUidSet = new Set(ownedEquipment.map(e => e.uid));

  // Roster migration (ensure all 19 heroes exist, Lyra is unlocked, skills/gear valid)
  const roster = {};
  for (const ch of CHARACTERS) {
    const base = makeFreshHeroInstance(ch);
    const saved = parsed.roster?.[ch.id];
    if (saved && typeof saved === 'object') {
      const tier = Math.max(1, Math.min(5, Math.floor(Number(saved.tier) || 1)));
      const cap = getTierLevelCap(tier);
      const level = Math.max(1, Math.min(cap, Math.floor(Number(saved.level) || 1)));
      const learned = Array.from(new Set([
        ...ch.startingSkills,
        ...(Array.isArray(saved.learnedSkills) ? saved.learnedSkills : []),
      ])).filter(id => !!SKILLS[id]);
      const equipped = normalizeEquippedSkills(
        ch.id,
        Array.isArray(saved.equippedSkills) ? saved.equippedSkills : ch.startingSkills
      );
      const equip = {
        weapon: ownedUidSet.has(saved.equip?.weapon) ? saved.equip.weapon : null,
        armor: ownedUidSet.has(saved.equip?.armor) ? saved.equip.armor : null,
        accessory: ownedUidSet.has(saved.equip?.accessory) ? saved.equip.accessory : null,
      };
      roster[ch.id] = {
        ...base,
        unlocked: ch.starter ? true : !!saved.unlocked,
        tier,
        level,
        xp: level >= cap ? 0 : Math.max(0, Math.floor(Number(saved.xp) || 0)),
        hpPct: 1.0,
        learnedSkills: learned,
        equippedSkills: equipped,
        unseenSkills: Array.isArray(saved.unseenSkills)
          ? Array.from(new Set(saved.unseenSkills)).filter(id => learned.includes(id))
          : [],
        equip,
        aiStance: AI_STANCE_IDS.has(saved.aiStance) ? saved.aiStance : 'balanced',
        lifetimeStats: {
          dmgDealt: Math.max(0, Number(saved.lifetimeStats?.dmgDealt) || 0),
          dmgTanked: Math.max(0, Number(saved.lifetimeStats?.dmgTanked) || 0),
          healed: Math.max(0, Number(saved.lifetimeStats?.healed) || 0),
          tactics: Math.max(0, Number(saved.lifetimeStats?.tactics) || 0),
        },
      };
      learnEligibleSkills(roster[ch.id], ch);
    } else {
      roster[ch.id] = base;
    }
  }
  roster.lyra.unlocked = true;

  // Party validation (unique unlocked heroes, <=2 front, <=3 back, fallback to Lyra)
  const usedParty = new Set();
  const cleanRow = (arr, max) => {
    const out = [];
    if (!Array.isArray(arr)) return out;
    for (const id of arr) {
      if (out.length >= max) break;
      if (roster[id]?.unlocked && !usedParty.has(id)) {
        usedParty.add(id);
        out.push(id);
      }
    }
    return out;
  };
  let front = cleanRow(parsed.party?.front, 2);
  let back = cleanRow(parsed.party?.back, 3);
  if (front.length === 0 && back.length === 0) {
    front = ['lyra'];
  }

  // Materials
  const materials = { ...fresh.materials };
  if (parsed.materials && typeof parsed.materials === 'object') {
    for (const key of Object.keys(materials)) {
      if (parsed.materials[key] !== undefined) {
        materials[key] = Math.max(0, Math.floor(Number(parsed.materials[key]) || 0));
      }
    }
  }

  // Tomes & multi-level town upgrades (also migrates legacy flat townUpgrades ids)
  const ownedTomes = Array.from(new Set(
    (Array.isArray(parsed.ownedTomes) ? parsed.ownedTomes : []).filter(id => !!SKILLS[id])
  ));
  const upgById = new Map(TOWN_UPGRADES.map(u => [u.id, u]));
  const townUpgradeLevels = {};
  if (parsed.townUpgradeLevels && typeof parsed.townUpgradeLevels === 'object') {
    for (const [id, lv] of Object.entries(parsed.townUpgradeLevels)) {
      const def = upgById.get(id);
      if (!def) continue;
      const clamped = Math.max(0, Math.min(def.levels.length, Math.floor(Number(lv) || 0)));
      if (clamped > 0) townUpgradeLevels[id] = clamped;
    }
  }
  if (Array.isArray(parsed.townUpgrades)) {
    for (const oldId of parsed.townUpgrades) {
      const mapped = LEGACY_TOWN_UPGRADE_MAP[oldId];
      if (mapped && upgById.has(mapped.id)) {
        const maxLv = upgById.get(mapped.id).levels.length;
        townUpgradeLevels[mapped.id] = Math.max(townUpgradeLevels[mapped.id] || 0, Math.min(maxLv, mapped.level));
      } else if (upgById.has(oldId)) {
        townUpgradeLevels[oldId] = Math.max(townUpgradeLevels[oldId] || 0, 1);
      }
    }
  }
  const townUpgrades = Object.keys(townUpgradeLevels).filter(id => townUpgradeLevels[id] > 0);

  // Permanent maps & stats
  const firstClearedEnemies = { ...(parsed.firstClearedEnemies || {}) };
  // Also preserve legacy defeatedEnemies into firstClearedEnemies if firstClearedEnemies was empty
  if (!parsed.firstClearedEnemies && parsed.defeatedEnemies) {
    for (const [eid, val] of Object.entries(parsed.defeatedEnemies)) {
      if (val) firstClearedEnemies[eid] = true;
    }
  }
  const defeatedEnemies = {};
  const rawDefeated = parsed.defeatedEnemies || parsed.cooldownEnemies || {};
  for (const [eid, val] of Object.entries(rawDefeated)) {
    if (val === true) defeatedEnemies[eid] = true;
  }

  const collectedNodes = { ...(parsed.collectedNodes || parsed.gatheredNodes || {}) };
  const collectedSilver = { ...(parsed.collectedSilver || {}) };
  const openedChests = { ...(parsed.openedChests || {}) };
  const claimedExploration = { ...(parsed.claimedExploration || {}) };
  const completedQuests = { ...(parsed.completedQuests || {}) };

  const loadouts = Array.from({ length: LOADOUT_SLOTS }, (_, i) => {
    const slot = Array.isArray(parsed.loadouts) ? parsed.loadouts[i] : null;
    if (!slot || typeof slot !== 'object' || !slot.party) return null;
    return slot;
  });

  const stats = {
    battlesWon: Math.max(0, Number(parsed.stats?.battlesWon ?? parsed.battlesWon) || 0),
    reactionsTriggered: Math.max(0, Number(parsed.stats?.reactionsTriggered) || 0),
    nodesGathered: Math.max(0, Number(parsed.stats?.nodesGathered ?? parsed.totalNodesGathered) || Object.keys(collectedNodes).length),
    flawlessWins: Math.max(0, Number(parsed.stats?.flawlessWins) || 0),
    bossesDefeated: Math.max(0, Number(parsed.stats?.bossesDefeated) || 0),
  };

  const isLegacySchema = !parsed.schemaVersion || Number(parsed.schemaVersion) < SAVE_SCHEMA_VERSION;
  const hasPriorProgress =
    (Number(parsed.bronze) > 0) ||
    (Number(parsed.stats?.battlesWon) > 0) ||
    Object.keys(parsed.firstClearedEnemies || parsed.defeatedEnemies || {}).length > 0 ||
    Object.values(parsed.roster || {}).some(r => r && ((Number(r.tier) || 1) > 1 || (Number(r.level) || 1) > 2));
  const legacyPromptDismissed = Boolean(parsed.legacyPromptDismissed);
  const pendingLegacyPrompt = Boolean(((isLegacySchema && hasPriorProgress) || parsed.pendingLegacyPrompt) && !legacyPromptDismissed);

  const merged = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    legacyPromptDismissed,
    pendingLegacyPrompt,
    currentMapId: validMapId,
    unlockedMaps: Array.from(unlockedSet),
    unlockedSystems: {
      resonanceForge: !!parsed.unlockedSystems?.resonanceForge,
      endgamePin: !!parsed.unlockedSystems?.endgamePin,
    },
    player: {
      x: px,
      y: py,
      vx: 0,
      vy: 0,
      facing: rawPlayer.facing === -1 ? -1 : 1,
    },
    party: { front, back },
    leaderId: (() => {
      const activeIds = [...front, ...back];
      if (parsed.leaderId && roster[parsed.leaderId]?.unlocked && activeIds.includes(parsed.leaderId)) {
        return parsed.leaderId;
      }
      return activeIds[0] || 'lyra';
    })(),
    roster,
    silver,
    gold,
    materials,
    ownedEquipment,
    ownedTomes,
    townUpgrades,
    townUpgradeLevels,
    defeatedEnemies,
    firstClearedEnemies,
    defeatCounts: Object.fromEntries(
      Object.entries(parsed.defeatCounts || {})
        .filter(([, v]) => Number.isFinite(Number(v)) && Number(v) > 0)
        .map(([k, v]) => [k, Math.floor(Number(v))])
    ),
    collectedNodes,
    collectedSilver,
    openedChests,
    claimedExploration,
    completedQuests,
    bounties: Array.isArray(parsed.bounties) ? parsed.bounties.slice(0, 3) : [],
    loadouts,
    stats,
    nextEquipUid: maxUidNum,
    nextBountyUid: Math.max(1, Number(parsed.nextBountyUid) || 1),
  };

  checkMapUnlocks(merged);
  ensureBounties(merged);
  autoClaimReadyBounties(merged);
  syncAllHeroMaxHp(merged, false);
  return merged;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_SAVE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    return migrateState(parsed);
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function resetState() {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(LEGACY_SAVE_KEY);
  } catch {
    // ignore storage errors
  }
  return createInitialState();
}

export function dismissLegacyPrompt(state) {
  if (!state) return;
  state.pendingLegacyPrompt = false;
  state.legacyPromptDismissed = true;
  saveState(state);
}

export function resetToFreshStoryState() {
  try {
    const prevRaw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_SAVE_KEY);
    if (prevRaw) localStorage.setItem('aetherbound_legacy_backup_v1', prevRaw);
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(LEGACY_SAVE_KEY);
  } catch {
    // ignore storage errors
  }
  const fresh = createInitialState();
  fresh.legacyPromptDismissed = true;
  fresh.pendingLegacyPrompt = false;
  saveState(fresh);
  return fresh;
}

// === PARTY & PROGRESSION HELPERS ===

export function getUnlockedChars(state) {
  return CHARACTERS.filter(ch => state.roster?.[ch.id]?.unlocked);
}

export function getActivePartyIds(state) {
  return [...(state.party?.front || []), ...(state.party?.back || [])];
}

export function getLeaderId(state) {
  const active = getActivePartyIds(state);
  if (state?.leaderId && state.roster?.[state.leaderId]?.unlocked && active.includes(state.leaderId)) {
    return state.leaderId;
  }
  return active[0] || 'lyra';
}

export function ensureValidLeader(state) {
  const prev = state.leaderId;
  const next = getLeaderId(state);
  if (prev !== next) {
    state.leaderId = next;
    syncAllHeroMaxHp(state, false);
  }
  return next;
}

export function setLeader(state, charId) {
  const active = getActivePartyIds(state);
  if (!charId || !state.roster?.[charId]?.unlocked || !active.includes(charId)) {
    return { ok: false, reason: 'Only an active squad hero can be Leader' };
  }
  if (state.leaderId === charId) {
    return { ok: true, changed: false, leaderId: charId };
  }
  state.leaderId = charId;
  syncAllHeroMaxHp(state, false);
  saveState(state);
  return { ok: true, changed: true, leaderId: charId };
}

export function getPartyAvgLevel(state) {
  const ids = getActivePartyIds(state);
  if (!ids.length) return 1;
  const sum = ids.reduce((s, id) => s + (state.roster?.[id]?.level || 1), 0);
  return Math.max(1, Math.round(sum / ids.length));
}

export function getHighestUnlockedMapIndex(state) {
  let highest = 1;
  for (const id of state.unlockedMaps || ['map_1']) {
    const m = MAP_BY_ID[id];
    if (m && m.index > highest) highest = m.index;
  }
  return highest;
}

// === GLOBAL BONUSES, RESONANCE, GEAR SETS & STATS ===

export function getTownUpgradeLevel(state, upgradeId) {
  const upg = TOWN_UPGRADES.find(u => u.id === upgradeId);
  if (!upg) return 0;
  const maxLv = upg.levels?.length || 0;
  let lv = Math.max(0, Math.min(maxLv, Math.floor(Number(state?.townUpgradeLevels?.[upgradeId]) || 0)));
  if (lv === 0 && Array.isArray(state?.townUpgrades)) {
    for (const oldId of state.townUpgrades) {
      if (oldId === upgradeId) lv = Math.max(lv, 1);
      const mapped = LEGACY_TOWN_UPGRADE_MAP[oldId];
      if (mapped && mapped.id === upgradeId) lv = Math.max(lv, Math.min(maxLv, mapped.level));
    }
  }
  return lv;
}

export function getNextTownUpgradeLevel(state, upgradeId) {
  const upg = TOWN_UPGRADES.find(u => u.id === upgradeId);
  if (!upg || !Array.isArray(upg.levels)) return null;
  const lv = getTownUpgradeLevel(state, upgradeId);
  return upg.levels[lv] || null;
}

export function getTownUpgradeTotalEffect(upgradeId, level) {
  const upg = TOWN_UPGRADES.find(u => u.id === upgradeId);
  const sum = {};
  if (!upg || !Array.isArray(upg.levels) || level <= 0) return sum;
  for (let i = 0; i < Math.min(level, upg.levels.length); i++) {
    for (const [k, v] of Object.entries(upg.levels[i].effect || {})) {
      sum[k] = (sum[k] || 0) + v;
    }
  }
  return sum;
}

const BONUS_LABELS = [
  ['atkPct', 'ATK'],
  ['defPct', 'DEF'],
  ['hpPct', 'Max HP'],
  ['spdPct', 'SPD'],
  ['critPct', 'Crit'],
  ['healPct', 'Healing'],
  ['shieldPct', 'Shields'],
  ['reactionPct', 'Reactions'],
  ['weakPct', 'Weakness'],
  ['xpPct', 'XP'],
  ['dropPct', 'Drops'],
  ['moveSpeedPct', 'Move Speed'],
];

export function formatBonusEffect(effect) {
  const parts = [];
  if (!effect) return '';
  for (const [k, label] of BONUS_LABELS) {
    const v = effect[k];
    if (v) parts.push(`+${Math.round(v * 100)}% ${label}`);
  }
  if (effect.shopDiscountPct) {
    parts.push(`-${Math.round(effect.shopDiscountPct * 100)}% Shop Prices`);
  }
  if (effect.startFocus) {
    const f = Math.round(effect.startFocus * 100) / 100;
    parts.push(`+${f} Focus`);
  }
  return parts.join(', ');
}

/**
 * Aggregates ALL Global Bonuses from:
 * 1) Every unlocked character's Tier Rank-Ups (Tier 2..5 = 1..4 ranks!)
 * 2) Active Squad Leader Perk (+1 bonus Tier of the Leader's Global Bonus!)
 * 3) Purchased Town Upgrades (multi-level Lv.1..5)
 */
export function computeGlobalBonuses(state) {
  const totals = {
    atkPct: 0,
    defPct: 0,
    hpPct: 0,
    spdPct: 0,
    critPct: 0,
    reactionPct: 0,
    healPct: 0,
    shieldPct: 0,
    weakPct: 0,
    xpPct: 0,
    dropPct: 0,
    shopDiscountPct: 0,
    moveSpeedPct: 0,
    startFocus: 0,
    sources: [],
  };

  const leaderId = getLeaderId(state);

  for (const ch of CHARACTERS) {
    const inst = state.roster?.[ch.id];
    if (!inst || !inst.unlocked) continue;
    const isLeader = ch.id === leaderId;
    const tierRanks = Math.max(0, (inst.tier || 1) - 1);
    const ranks = tierRanks + (isLeader ? 1 : 0);
    if (ranks <= 0) continue;
    for (const [k, v] of Object.entries(ch.globalPerRank || {})) {
      totals[k] = (totals[k] || 0) + v * ranks;
    }
    totals.sources.push({
      charId: ch.id,
      name: `${ch.name} (Tier ${inst.tier})`,
      element: ch.element,
      ranks,
      isLeader,
      desc: ch.globalLabel,
      perRank: ch.globalPerRank,
    });
  }

  for (const upg of TOWN_UPGRADES) {
    const lv = getTownUpgradeLevel(state, upg.id);
    if (lv <= 0) continue;
    const totalEff = getTownUpgradeTotalEffect(upg.id, lv);
    for (const [k, v] of Object.entries(totalEff)) {
      totals[k] = (totals[k] || 0) + v;
    }
    totals.sources.push({
      name: `${upg.name} (Lv.${lv}/${upg.levels.length})`,
      element: 'aether',
      ranks: 1,
      isLeader: false,
      isTownUpgrade: true,
      desc: formatBonusEffect(totalEff),
      perRank: totalEff,
    });
  }

  totals.shopDiscountPct = Math.min(SHOP_DISCOUNT_CAP, totals.shopDiscountPct);
  return totals;
}

/**
 * Map 10 System: Elemental Team Resonance across active party members.
 * Only active when `state.unlockedSystems.resonanceForge` is true.
 */
export function computeTeamResonance(state) {
  const totals = {
    atkPct: 0,
    defPct: 0,
    hpPct: 0,
    spdPct: 0,
    critPct: 0,
    reactionPct: 0,
    shieldPct: 0,
    healPct: 0,
    startFocus: 0,
  };
  const unlocked = !!state.unlockedSystems?.resonanceForge;
  if (!unlocked) {
    return { unlocked: false, active: [], totals };
  }

  const counts = { earth: 0, water: 0, fire: 0, wind: 0, prism: 0, aether: 0 };
  for (const id of getActivePartyIds(state)) {
    const el = CHAR_BY_ID[id]?.element;
    if (el && counts[el] !== undefined) counts[el] += 1;
  }

  const active = [];
  const addRes = (id, name, desc, stats) => {
    active.push({ id, name, desc, stats });
    for (const [k, v] of Object.entries(stats)) {
      totals[k] = (totals[k] || 0) + v;
    }
  };

  if (counts.earth >= 2) {
    addRes('res_earth', 'Bedrock Bastion (2+ Earth)', '+12% DEF & +15% Shields', { defPct: 0.12, shieldPct: 0.15 });
  }
  if (counts.water >= 2) {
    addRes('res_water', 'Tidal Flow (2+ Water)', '+10% Max HP & +18% Healing', { hpPct: 0.10, healPct: 0.18 });
  }
  if (counts.fire >= 2) {
    addRes('res_fire', 'Blazing Fury (2+ Fire)', '+12% ATK & +15% Reaction Damage', { atkPct: 0.12, reactionPct: 0.15 });
  }
  if (counts.wind >= 2) {
    addRes('res_wind', 'Gale Tempo (2+ Wind)', '+10% SPD & +8% Crit', { spdPct: 0.10, critPct: 0.08 });
  }
  if (counts.earth >= 1 && counts.water >= 1 && counts.fire >= 1 && counts.wind >= 1) {
    addRes(
      'res_concord',
      'Fourfold Concord (4 Core Elements)',
      '+10% All Stats & +20% Reaction Damage',
      { atkPct: 0.10, defPct: 0.10, hpPct: 0.10, spdPct: 0.10, reactionPct: 0.20 }
    );
  }
  if (counts.prism >= 1 && counts.aether >= 1) {
    addRes(
      'res_astral',
      'Astral Refraction (Prism + Aether)',
      '+1 Starting Focus & +10% Crit',
      { startFocus: 1, critPct: 0.10 }
    );
  }

  return { unlocked: true, active, totals };
}

/**
 * Computes effective stats for an owned equipment item, applying +14% per Temper level (+1..+5).
 */
export function getEquipmentStats(itemObj) {
  if (!itemObj) return {};
  const eqId = typeof itemObj === 'string' ? itemObj : itemObj.equipId;
  const eq = EQUIPMENT[eqId];
  if (!eq || !eq.stats) return {};
  const temper = typeof itemObj === 'object' ? Math.max(0, Math.min(MAX_TEMPER, itemObj.temper || 0)) : 0;
  const mult = 1 + temper * 0.14;
  const out = {};
  for (const [k, v] of Object.entries(eq.stats)) {
    if (k === 'threat') {
      out[k] = v;
    } else if (k === 'crit' || k.endsWith('Pct')) {
      out[k] = Number((v * mult).toFixed(4));
    } else {
      out[k] = Math.round(v * mult);
    }
  }
  return out;
}

/**
 * Computes active Gear Set bonuses for a character (unlocked with Map 10 Resonance Forge).
 */
export function getCharacterSetBonuses(state, charId) {
  const totals = {
    atkPct: 0,
    defPct: 0,
    hpPct: 0,
    spdPct: 0,
    critPct: 0,
    reactionPct: 0,
    shieldPct: 0,
    healPct: 0,
    weakPct: 0,
  };
  if (!state.unlockedSystems?.resonanceForge) {
    return { sets: [], totals };
  }
  const inst = state.roster?.[charId];
  if (!inst) return { sets: [], totals };

  const setCounts = {};
  for (const slot of ['weapon', 'armor', 'accessory']) {
    const uid = inst.equip?.[slot];
    if (!uid) continue;
    const itemObj = state.ownedEquipment.find(e => e.uid === uid);
    const eq = itemObj ? EQUIPMENT[itemObj.equipId] : null;
    if (eq?.setId && GEAR_SETS[eq.setId]) {
      setCounts[eq.setId] = (setCounts[eq.setId] || 0) + 1;
    }
  }

  const sets = [];
  for (const [setId, count] of Object.entries(setCounts)) {
    if (count < 2) continue;
    const setDef = GEAR_SETS[setId];
    if (!setDef) continue;
    const activeBonuses = [];
    for (const [reqStr, bonus] of Object.entries(setDef.bonuses || {})) {
      if (count >= Number(reqStr)) {
        activeBonuses.push({ pieces: Number(reqStr), desc: bonus.desc, stats: bonus.stats });
        for (const [k, v] of Object.entries(bonus.stats || {})) {
          totals[k] = (totals[k] || 0) + v;
        }
      }
    }
    if (activeBonuses.length) {
      sets.push({ setId, name: setDef.name, color: setDef.color, count, activeBonuses });
    }
  }

  return { sets, totals };
}

/**
 * Computes full combat stats for a character:
 * (Base + Level Growth) * getTierPower(tier, level) + Tempered Gear + Global Bonuses + Set Bonuses,
 * then Team Resonance for heroes in the active party. These are exactly the stats used in battle.
 */
export function computeCharacterStats(state, charId) {
  const def = CHAR_BY_ID[charId];
  const inst = state.roster?.[charId];
  if (!def || !inst) {
    return { maxHp: 100, atk: 20, def: 10, spd: 20, crit: 0.08, healPct: 0, shieldPct: 0, reactionPct: 0, weakPct: 0, threat: 0 };
  }
  const g = computeGlobalBonuses(state);
  const setRes = getCharacterSetBonuses(state, charId);
  const st = setRes.totals;

  // Match Wave 1A's exact Tier-Reset curve: Tier 1 grows 1..20; Tier 2+ scales from T1 Lv.20 peak via getTierPower
  const lv = (inst.tier > 1 ? 20 : Math.min(20, inst.level)) - 1;
  const power = getTierPower(inst.tier, inst.level);

  let hp = (def.base.hp + def.growth.hp * lv) * power;
  let atk = (def.base.atk + def.growth.atk * lv) * power;
  let defStat = (def.base.def + def.growth.def * lv) * power;
  let spd = (def.base.spd + def.growth.spd * lv) * power;

  let crit = 0.08 + (g.critPct || 0) + (st.critPct || 0);
  let healPct = (g.healPct || 0) + (st.healPct || 0);
  let shieldPct = (g.shieldPct || 0) + (st.shieldPct || 0);
  let reactionPct = (g.reactionPct || 0) + (st.reactionPct || 0);
  let weakPct = (g.weakPct || 0) + (st.weakPct || 0);
  let threat = 0;

  for (const slot of ['weapon', 'armor', 'accessory']) {
    const eqUid = inst.equip?.[slot];
    if (!eqUid) continue;
    const itemObj = state.ownedEquipment.find(e => e.uid === eqUid);
    if (!itemObj) continue;
    const eqStats = getEquipmentStats(itemObj);
    if (eqStats.hp) hp += eqStats.hp;
    if (eqStats.atk) atk += eqStats.atk;
    if (eqStats.def) defStat += eqStats.def;
    if (eqStats.spd) spd += eqStats.spd;
    if (eqStats.crit) crit += eqStats.crit;
    if (eqStats.healPct) healPct += eqStats.healPct;
    if (eqStats.shieldPct) shieldPct += eqStats.shieldPct;
    if (eqStats.reactionPct) reactionPct += eqStats.reactionPct;
    if (eqStats.threat) threat += eqStats.threat;
  }

  if (def.passive?.id === 'tailwind') {
    crit += (def.passive.value || 0.12) + (inst.tier - 1) * (def.passive.perTier || 0.03);
  }

  hp = Math.round(hp * (1 + (g.hpPct || 0) + (st.hpPct || 0)));
  atk = Math.round(atk * (1 + (g.atkPct || 0) + (st.atkPct || 0)));
  defStat = Math.round(defStat * (1 + (g.defPct || 0) + (st.defPct || 0)));
  spd = Math.round(spd * (1 + (g.spdPct || 0) + (st.spdPct || 0)));

  if (state.unlockedSystems?.resonanceForge && getActivePartyIds(state).includes(charId)) {
    const rt = computeTeamResonance(state).totals;
    hp = Math.round(hp * (1 + (rt.hpPct || 0)));
    atk = Math.round(atk * (1 + (rt.atkPct || 0)));
    defStat = Math.round(defStat * (1 + (rt.defPct || 0)));
    spd = Math.round(spd * (1 + (rt.spdPct || 0)));
    crit += rt.critPct || 0;
    healPct += rt.healPct || 0;
    shieldPct += rt.shieldPct || 0;
    reactionPct += rt.reactionPct || 0;
  }

  return {
    maxHp: hp,
    atk,
    def: defStat,
    spd,
    crit,
    healPct,
    shieldPct,
    reactionPct,
    weakPct,
    threat,
  };
}

// === CURRENCY & SHOP HELPERS ===

export function getShopCost(state, baseCost) {
  const g = computeGlobalBonuses(state);
  const mult = 1 - Math.min(SHOP_DISCOUNT_CAP, g.shopDiscountPct || 0);
  const out = {};
  for (const key of CURRENCY_ORDER) {
    const val = baseCost?.[key] || 0;
    if (val > 0) {
      out[key] = Math.max(1, Math.round(val * mult));
    }
  }
  return out;
}

export function canAfford(state, cost) {
  if (!cost) return true;
  for (const key of CURRENCY_ORDER) {
    const need = cost[key] || 0;
    if (need > 0 && (state[key] || 0) < need) return false;
  }
  return true;
}

export function missingCostReason(state, cost) {
  if (!cost) return '';
  const missing = [];
  for (const key of CURRENCY_ORDER) {
    const need = cost[key] || 0;
    if (need > 0 && (state[key] || 0) < need) {
      missing.push(`${need} ${CURRENCIES[key].name}`);
    }
  }
  return missing.length ? `Needs ${missing.join(', ')}` : '';
}

export function spendCost(state, cost) {
  if (!cost) return;
  for (const key of CURRENCY_ORDER) {
    const need = cost[key] || 0;
    if (need > 0) state[key] = Math.max(0, (state[key] || 0) - need);
  }
}

// === SKILLS, XP & TIER-RESET ASCENSION ===

export function getAvailableSkillsForChar(state, charId) {
  const inst = state.roster?.[charId];
  if (!inst) return [];
  const set = new Set([...(inst.learnedSkills || []), ...(state.ownedTomes || [])]);
  return Array.from(set).map(id => SKILLS[id]).filter(Boolean);
}

/** Clears a hero's "New" skill badges. Returns true if there was anything to clear. */
export function markHeroSkillsSeen(state, charId) {
  const inst = state.roster?.[charId];
  if (!inst) return false;
  const had = (inst.unseenSkills?.length || 0) > 0;
  inst.unseenSkills = [];
  if (had) saveState(state);
  return had;
}

/**
 * Grants Action XP with smooth Level-Gap Tapering (down to 25% when well over-leveled),
 * a +35% catch-up boost when carrying an under-leveled / freshly reset hero,
 * and a hard stop at the hero's current Tier Level Cap (20 / 40 / 60 / 80 / 100).
 */
export function grantActionXp(state, charId, xpAmount, breakdown, enemyLevel = null, enemyTier = null) {
  const inst = state.roster?.[charId];
  const def = CHAR_BY_ID[charId];
  if (!inst || !def) {
    return { levelsGained: 0, newSkills: [], capped: false, xpGranted: 0, finalXp: 0 };
  }

  if (breakdown) {
    inst.lifetimeStats.dmgDealt += Math.round(breakdown.dmgDealt || 0);
    inst.lifetimeStats.dmgTanked += Math.round(breakdown.dmgTanked || 0);
    inst.lifetimeStats.healed += Math.round(breakdown.healed || 0);
    inst.lifetimeStats.tactics += Math.round(breakdown.tactics || 0);
  }

  const cap = getTierLevelCap(inst.tier);
  if (inst.level >= cap) {
    inst.level = cap;
    inst.xp = 0;
    return { levelsGained: 0, newSkills: [], capped: true, xpGranted: 0, finalXp: 0 };
  }

  // Smooth Level-Gap XP Tapering & Tier-Reset Catch-Up Boost
  let gapMult = 1.0;
  if (enemyLevel !== null && enemyLevel !== undefined) {
    if (enemyTier === null || enemyTier === undefined || enemyTier === inst.tier) {
      const gap = inst.level - enemyLevel;
      if (gap > 4) {
        gapMult = Math.max(0.25, 1 - (gap - 4) * 0.09);
      } else if (gap <= -3) {
        gapMult = 1.35;
      } else if (gap < 0) {
        gapMult = 1 + Math.abs(gap) * 0.10;
      }
    } else {
      const heroPow = (inst.tier > 1 ? 20 : Math.min(20, inst.level)) * getTierPower(inst.tier, inst.level);
      const enemyPow = (enemyTier > 1 ? 20 : Math.min(20, enemyLevel)) * getTierPower(enemyTier, enemyLevel);
      const ratio = heroPow / Math.max(1, enemyPow);
      if (ratio <= 0.90) {
        gapMult = 1.35;
      } else if (ratio > 1.20) {
        gapMult = Math.max(0.25, 1 - (ratio - 1.20) * 0.55);
      }
    }
  }

  const g = computeGlobalBonuses(state);
  const xpGranted = Math.max(0, Math.round(xpAmount * gapMult * (1 + (g.xpPct || 0))));
  inst.xp += xpGranted;

  let levelsGained = 0;
  const newSkills = [];
  let capped = false;

  while (inst.level < cap) {
    const need = xpNeededForLevel(inst.level, inst.tier);
    if (inst.xp < need) break;
    inst.xp -= need;
    inst.level += 1;
    levelsGained += 1;
    inst.hpPct = 1.0;

    const learned = learnEligibleSkills(inst, def, { markUnseen: true });
    for (const skName of learned) newSkills.push(skName);
  }

  if (inst.level >= cap) {
    inst.level = cap;
    inst.xp = 0;
    capped = true;
  }

  const stats = computeCharacterStats(state, charId);
  inst.hp = Math.max(1, Math.round(stats.maxHp * (inst.hpPct ?? 1.0)));

  return { levelsGained, newSkills, capped, xpGranted, finalXp: xpGranted };
}

export function canRankUp(state, charId) {
  const inst = state.roster?.[charId];
  if (!inst || !inst.unlocked) {
    return { ok: false, reason: 'Hero not unlocked' };
  }
  if (inst.tier >= 5) {
    return { ok: false, reason: 'Already at Max Tier 5' };
  }
  const targetTier = inst.tier + 1;
  const req = getTierUpgradeCost(charId, targetTier);
  if (!req) return { ok: false, reason: 'Max Tier' };
  const currentCap = getTierLevelCap(inst.tier);
  const nextCap = getTierLevelCap(targetTier);

  if (inst.level < currentCap) {
    return {
      ok: false,
      req,
      cost: req,
      targetTier,
      nextCap,
      reason: `Needs Lv.${currentCap} (currently Lv.${inst.level})`,
    };
  }
  if (!canAfford(state, req.cost)) {
    return {
      ok: false,
      req,
      cost: req,
      targetTier,
      nextCap,
      reason: missingCostReason(state, req.cost),
    };
  }
  for (const [matId, qty] of Object.entries(req.mats || {})) {
    if ((state.materials[matId] || 0) < qty) {
      return {
        ok: false,
        req,
        cost: req,
        targetTier,
        nextCap,
        reason: `Needs ${qty} ${MATERIALS[matId]?.name || matId}`,
      };
    }
  }
  return { ok: true, req, cost: req, targetTier, nextCap };
}

export function performRankUp(state, charId) {
  const check = canRankUp(state, charId);
  if (!check.ok) return check;
  const inst = state.roster[charId];
  spendCost(state, check.req.cost);
  for (const [matId, qty] of Object.entries(check.req.mats || {})) {
    state.materials[matId] = Math.max(0, (state.materials[matId] || 0) - qty);
  }
  // Tier-Reset Ascension: increment tier, reset level = 1, xp = 0, heal to full at new maxHp!
  inst.tier = check.targetTier;
  inst.level = 1;
  inst.xp = 0;
  inst.hpPct = 1.0;
  const stats = computeCharacterStats(state, charId);
  inst.hp = stats.maxHp;

  saveState(state);
  return { ok: true, newTier: inst.tier, nextCap: getTierLevelCap(inst.tier) };
}

// === QUESTS, MAP UNLOCKS, EXPLORATION & TRAVEL ===

export function getQuestProgress(state, quest) {
  const target = quest?.objective?.target || 1;
  if (state.completedQuests?.[quest.id]) {
    return { current: target, target, done: true, completed: true, ready: false };
  }
  let current = 0;
  const obj = quest.objective;
  if (obj.type === 'defeat_enemy') {
    current = state.firstClearedEnemies?.[obj.enemyId] ? 1 : 0;
  } else if (obj.type === 'defeat_count_map') {
    const map = getMap(obj.mapId);
    current = (map.enemySquads || []).filter(sq => !!state.firstClearedEnemies?.[sq.id]).length;
  } else if (obj.type === 'gather_map_nodes') {
    const map = getMap(obj.mapId);
    current = (map.materialNodes || []).filter(n => !!state.collectedNodes?.[n.id]).length;
  } else if (obj.type === 'open_chest') {
    current = state.openedChests?.[obj.chestId] ? 1 : 0;
  } else if (obj.type === 'tier_count') {
    current = Object.values(state.roster || {}).filter(c => c.unlocked && c.tier >= obj.tier).length;
  } else if (obj.type === 'reaction_count') {
    current = state.stats?.reactionsTriggered || 0;
  }

  const clamped = Math.min(current, target);
  const done = clamped >= target;
  return { current: clamped, target, done, completed: false, ready: done };
}

export function isMapStoryComplete(state, mapId) {
  const storyQuests = getQuestsForMap(mapId).filter(q => q.kind === 'story');
  if (!storyQuests.length) return false;
  return storyQuests.every(q => !!state.completedQuests?.[q.id]);
}

export function canUnlockNextMap(state, mapId) {
  const map = getMap(mapId);
  if (!map || !map.unlocksNext) return false;
  return isMapStoryComplete(state, map.id);
}

export function checkMapUnlocks(state) {
  const newlyUnlocked = [];
  if (!Array.isArray(state.unlockedMaps)) state.unlockedMaps = ['map_1'];
  if (!state.unlockedSystems) state.unlockedSystems = { resonanceForge: false, endgamePin: false };

  for (const map of MAPS) {
    if (!state.unlockedMaps.includes(map.id)) continue;
    if (!isMapStoryComplete(state, map.id)) continue;

    if (map.unlocksNext && MAP_BY_ID[map.unlocksNext] && !state.unlockedMaps.includes(map.unlocksNext)) {
      state.unlockedMaps.push(map.unlocksNext);
      newlyUnlocked.push(map.unlocksNext);
    }
    if (map.unlockReward?.type === 'system') {
      if (map.unlockReward.system === 'resonance_forge') {
        state.unlockedSystems.resonanceForge = true;
      } else if (map.unlockReward.system === 'endgame_pin') {
        state.unlockedSystems.endgamePin = true;
      }
    }
  }
  return newlyUnlocked;
}

function autoSlotUnlockedHero(state, charId) {
  const active = getActivePartyIds(state);
  if (active.includes(charId) || active.length >= 5) return false;
  const def = CHAR_BY_ID[charId];
  if (!def) return false;

  if (def.role === 'tank') {
    // Special smooth onboarding: if solo non-tank (like Lyra) is in front and back is open, move them to back and slot the tank in front!
    if (state.party.front.length === 1 && state.party.back.length < 3) {
      const loneId = state.party.front[0];
      const loneRole = CHAR_BY_ID[loneId]?.role;
      if (loneRole && loneRole !== 'tank') {
        state.party.front = [charId];
        state.party.back.push(loneId);
        return true;
      }
    }
    if (state.party.front.length < 2) {
      state.party.front.push(charId);
      return true;
    }
    if (state.party.back.length < 3) {
      state.party.back.push(charId);
      return true;
    }
  } else {
    if (state.party.back.length < 3) {
      state.party.back.push(charId);
      return true;
    }
    if (state.party.front.length < 2) {
      // Back Row is full: step the sturdiest tank/support forward so a squishy recruit never has to hold the Front
      const sturdiness = (id) => {
        const st = computeCharacterStats(state, id);
        return st.maxHp + st.def * 4;
      };
      const pickBack = (role) => state.party.back
        .filter(id => CHAR_BY_ID[id]?.role === role)
        .sort((a, b) => sturdiness(b) - sturdiness(a))[0];
      const mover = def.role === 'support' ? pickBack('tank') : (pickBack('tank') || pickBack('support'));
      if (mover) {
        state.party.back[state.party.back.indexOf(mover)] = charId;
        state.party.front.push(mover);
      } else {
        state.party.front.push(charId);
      }
      return true;
    }
  }
  return false;
}

export function claimQuest(state, questId) {
  const quest = QUESTS.find(q => q.id === questId);
  if (!quest) return { ok: false, reason: 'Quest not found' };
  const prog = getQuestProgress(state, quest);
  if (prog.completed) return { ok: false, reason: 'Already claimed' };
  if (!prog.ready) return { ok: false, reason: 'Objective not yet complete' };

  state.completedQuests[quest.id] = true;
  const r = quest.rewards || {};
  if (r.silver) state.silver = (state.silver || 0) + r.silver;
  if (r.gold) state.gold = (state.gold || 0) + r.gold;
  if (r.mats) {
    for (const [m, q] of Object.entries(r.mats)) {
      state.materials[m] = (state.materials[m] || 0) + q;
    }
  }
  if (r.equip && EQUIPMENT[r.equip]) {
    addEquipmentToInventory(state, r.equip);
  }
  if (r.tome && SKILLS[r.tome] && !state.ownedTomes.includes(r.tome)) {
    state.ownedTomes.push(r.tome);
  }

  let unlockedChar = null;
  let autoSlotted = false;
  if (r.unlockChar && state.roster[r.unlockChar]) {
    const inst = state.roster[r.unlockChar];
    const def = CHAR_BY_ID[r.unlockChar];
    const wasLocked = !inst.unlocked;
    inst.unlocked = true;

    if (wasLocked) {
      const activeIds = getActivePartyIds(state);
      const avgTier = activeIds.length
        ? activeIds.reduce((s, id) => s + (state.roster[id]?.tier || 1), 0) / activeIds.length
        : 1;
      const avgLv = getPartyAvgLevel(state);
      const startLv = avgTier > 1.2 ? 15 : Math.max(1, Math.min(20, avgLv - 1));
      inst.level = Math.max(inst.level, startLv);
      learnEligibleSkills(inst, def);
      inst.hpPct = 1.0;
      inst.hp = computeCharacterStats(state, r.unlockChar).maxHp;
      autoSlotted = autoSlotUnlockedHero(state, r.unlockChar);
    }
    unlockedChar = def?.name || r.unlockChar;
  }

  const hadResonance = !!state.unlockedSystems?.resonanceForge;
  const hadEndgame = !!state.unlockedSystems?.endgamePin;
  const newlyUnlockedMaps = checkMapUnlocks(state);
  const newlyUnlockedMap = newlyUnlockedMaps[0] || null;
  let unlockedSystem = null;
  if (!hadResonance && state.unlockedSystems?.resonanceForge) unlockedSystem = 'resonance_forge';
  else if (!hadEndgame && state.unlockedSystems?.endgamePin) unlockedSystem = 'endgame_pin';

  saveState(state);
  return {
    ok: true,
    quest,
    unlockedChar,
    autoSlotted,
    newlyUnlockedMap,
    newlyUnlockedMaps,
    unlockedSystem,
  };
}

export function travelToMap(state, mapId) {
  const map = MAP_BY_ID[mapId];
  if (!map) return { ok: false, reason: 'Unknown map' };
  if (!(state.unlockedMaps || []).includes(mapId)) {
    return { ok: false, reason: 'Complete the previous map story quests first' };
  }
  state.currentMapId = map.id;
  state.player.x = map.spawn.x;
  state.player.y = map.spawn.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.facing = spawnFacing(map);
  saveState(state);
  return { ok: true, map };
}

export function getMapExploration(state, mapId) {
  const map = getMap(mapId);
  const caches = map.silverCaches || [];
  const nodes = map.materialNodes || [];
  const chests = map.chests || [];

  const cachesTotal = caches.length;
  const cachesFound = caches.filter(c => !!state.collectedSilver?.[c.id]).length;
  const nodesTotal = nodes.length;
  const nodesFound = nodes.filter(n => !!state.collectedNodes?.[n.id]).length;
  const chestsTotal = chests.length;
  const chestsFound = chests.filter(c => !!state.openedChests?.[c.id]).length;

  const found = cachesFound + nodesFound + chestsFound;
  const total = cachesTotal + nodesTotal + chestsTotal;
  const pct = total > 0 ? Math.round((found / total) * 100) : 100;
  const complete = total > 0 && found >= total;
  const claimed = !!state.claimedExploration?.[map.id];

  return {
    cachesFound,
    cachesTotal,
    nodesFound,
    nodesTotal,
    chestsFound,
    chestsTotal,
    found,
    done: found,
    total,
    pct,
    complete,
    claimed,
  };
}

export function claimMapExplorationBonus(state, mapId) {
  const map = getMap(mapId);
  const exp = getMapExploration(state, map.id);
  if (!exp.complete) return { ok: false, reason: `Explore 100% of ${map.name} first (${exp.found}/${exp.total})` };
  if (exp.claimed) return { ok: false, reason: 'Exploration bonus already claimed' };

  const bonus = map.explorationBonus || {};
  if (bonus.silver) state.silver = (state.silver || 0) + bonus.silver;
  if (bonus.gold) state.gold = (state.gold || 0) + bonus.gold;
  if (bonus.mats) {
    for (const [matId, qty] of Object.entries(bonus.mats)) {
      state.materials[matId] = (state.materials[matId] || 0) + qty;
    }
  }
  state.claimedExploration[map.id] = true;
  saveState(state);
  return { ok: true, bonus };
}

// === REPEATABLE TOWN BOUNTY BOARD ===

function createBountyFromTemplate(state, template) {
  const highest = getHighestUnlockedMapIndex(state);
  const rewardGold = template.gold.base + template.gold.perMap * highest;
  const rewardSilver = Math.round(template.silver.base * silverScale(highest));
  return {
    id: `bounty_${state.nextBountyUid++}`,
    templateId: template.id,
    event: template.event,
    title: template.title,
    desc: template.desc.replace('{n}', String(template.target)),
    target: template.target,
    progress: 0,
    onHighestMap: !!template.onHighestMap,
    mapId: template.onHighestMap ? `map_${highest}` : null,
    rewardGold,
    rewardSilver,
  };
}

export function ensureBounties(state) {
  if (!Array.isArray(state.bounties)) state.bounties = [];
  const validTemplateIds = new Set(BOUNTY_TEMPLATES.map(t => t.id));
  const seen = new Set();
  state.bounties = state.bounties.filter(b => {
    if (!b || !validTemplateIds.has(b.templateId) || seen.has(b.templateId)) return false;
    seen.add(b.templateId);
    return true;
  });

  while (state.bounties.length < 3) {
    const candidates = BOUNTY_TEMPLATES.filter(t => !seen.has(t.id));
    if (!candidates.length) break;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    seen.add(pick.id);
    state.bounties.push(createBountyFromTemplate(state, pick));
  }
  return state.bounties;
}

function _claimBountySlotNoSave(state, idx) {
  const b = state.bounties[idx];
  if (!b) return { ok: false, reason: 'Invalid bounty slot' };
  if ((b.progress || 0) < b.target) return { ok: false, reason: 'Bounty not yet complete' };

  const gold = b.rewardGold || 0;
  const silver = b.rewardSilver || 0;
  const title = b.title;
  state.gold = (state.gold || 0) + gold;
  state.silver = (state.silver || 0) + silver;

  const otherIds = new Set(
    state.bounties.filter((_, i) => i !== idx).map(x => x.templateId)
  );
  let candidates = BOUNTY_TEMPLATES.filter(t => !otherIds.has(t.id) && t.id !== b.templateId);
  if (!candidates.length) candidates = BOUNTY_TEMPLATES.filter(t => !otherIds.has(t.id));
  const nextTmpl = candidates[Math.floor(Math.random() * candidates.length)] || BOUNTY_TEMPLATES[0];
  const nextBounty = createBountyFromTemplate(state, nextTmpl);
  state.bounties[idx] = nextBounty;

  return { ok: true, gold, silver, title, nextTitle: nextBounty.title };
}

export function autoClaimReadyBounties(state) {
  ensureBounties(state);
  const completed = [];
  for (let i = 0; i < state.bounties.length; i++) {
    const b = state.bounties[i];
    if (b && (b.progress || 0) >= b.target) {
      const res = _claimBountySlotNoSave(state, i);
      if (res.ok) completed.push({ title: res.title, gold: res.gold, silver: res.silver, nextTitle: res.nextTitle });
    }
  }
  return completed;
}

export function recordBountyEvent(state, eventType, amount = 1, meta = {}) {
  if (!eventType || amount <= 0) return [];
  ensureBounties(state);
  const highestMapId = `map_${getHighestUnlockedMapIndex(state)}`;
  const activeMapId = meta?.mapId || state.currentMapId;
  const completed = [];

  for (let i = 0; i < state.bounties.length; i++) {
    const b = state.bounties[i];
    const tmpl = BOUNTY_TEMPLATES.find(t => t.id === b.templateId);
    const bEvent = b.event || tmpl?.event || b.templateId;
    if (bEvent !== eventType) continue;
    if ((b.progress || 0) >= b.target) continue;
    if (b.onHighestMap || tmpl?.onHighestMap) {
      if (activeMapId !== highestMapId) continue;
    }
    b.progress = Math.min(b.target, (b.progress || 0) + amount);
    if (b.progress >= b.target) {
      const res = _claimBountySlotNoSave(state, i);
      if (res.ok) completed.push({ title: res.title, gold: res.gold, silver: res.silver, nextTitle: res.nextTitle });
    }
  }
  return completed;
}

export function claimBounty(state, idx) {
  ensureBounties(state);
  const res = _claimBountySlotNoSave(state, idx);
  if (!res.ok) return res;
  saveState(state);
  return res;
}

// === INVENTORY, SHOPS, SELLING & TEMPERING ===

export function addEquipmentToInventory(state, equipId, temper = 0) {
  const uid = `eq_${state.nextEquipUid++}`;
  state.ownedEquipment.push({ uid, equipId, temper });
  return uid;
}

export function getEquippedOwner(state, eqUid) {
  for (const inst of Object.values(state.roster || {})) {
    if (!inst.unlocked) continue;
    for (const slot of ['weapon', 'armor', 'accessory']) {
      if (inst.equip?.[slot] === eqUid) return inst.id;
    }
  }
  return null;
}

export function equipItemOnChar(state, charId, slot, eqUid) {
  if (eqUid) {
    const prevOwner = getEquippedOwner(state, eqUid);
    if (prevOwner) {
      state.roster[prevOwner].equip[slot] = null;
    }
  }
  state.roster[charId].equip[slot] = eqUid || null;
  saveState(state);
}

export function isMaterialUnlockedInShop(state, matId) {
  const coreMats = new Set(['stone_core', 'tide_pearl', 'ember_shard', 'gale_plume']);
  if (coreMats.has(matId)) {
    return { unlocked: true, reason: '' };
  }
  const highest = getHighestUnlockedMapIndex(state);
  if (matId === 'aether_dust') {
    if (highest >= 4 || (state.materials?.aether_dust || 0) > 0) return { unlocked: true, reason: '' };
    return { unlocked: false, reason: 'Unlocks at Map 4 (Breezecrest Trail)' };
  }
  if (matId === 'prism_core') {
    if (highest >= 9 || (state.materials?.prism_core || 0) > 0) return { unlocked: true, reason: '' };
    return { unlocked: false, reason: 'Unlocks at Map 9 (Glasslight Fault)' };
  }
  if (matId === 'apex_sigil') {
    if (highest >= 15 || (state.materials?.apex_sigil || 0) > 0) return { unlocked: true, reason: '' };
    return { unlocked: false, reason: 'Unlocks at Map 15 (Obsidian Quarry)' };
  }
  return { unlocked: false, reason: 'Unknown material' };
}

export function buyEquipment(state, equipId) {
  const eq = EQUIPMENT[equipId];
  if (!eq) return { ok: false, reason: 'Invalid item' };
  const highest = getHighestUnlockedMapIndex(state);
  if (eq.minMap && highest < eq.minMap) {
    return { ok: false, reason: `Unlocks at Map ${eq.minMap}` };
  }
  const cost = getShopCost(state, eq.cost);
  if (!canAfford(state, cost)) return { ok: false, reason: missingCostReason(state, cost) };
  spendCost(state, cost);
  const uid = addEquipmentToInventory(state, equipId);
  saveState(state);
  return { ok: true, cost, uid };
}

export function buyTome(state, skillId) {
  const base = TOME_PRICES[skillId];
  if (!base || state.ownedTomes.includes(skillId)) return { ok: false, reason: 'Already owned' };
  const cost = getShopCost(state, base);
  if (!canAfford(state, cost)) return { ok: false, reason: missingCostReason(state, cost) };
  spendCost(state, cost);
  state.ownedTomes.push(skillId);
  saveState(state);
  return { ok: true, cost };
}

export function buyMaterial(state, matId, qty = 1) {
  const mat = MATERIALS[matId];
  if (!mat) return { ok: false, reason: 'Invalid material' };
  const lock = isMaterialUnlockedInShop(state, matId);
  if (!lock.unlocked) return { ok: false, reason: lock.reason };
  const count = Math.max(1, Math.floor(Number(qty) || 1));
  const unitCost = getShopCost(state, mat.cost);
  const totalCost = {};
  for (const key of CURRENCY_ORDER) {
    if (unitCost[key] > 0) totalCost[key] = unitCost[key] * count;
  }
  if (!canAfford(state, totalCost)) return { ok: false, reason: missingCostReason(state, totalCost) };
  spendCost(state, totalCost);
  state.materials[matId] = (state.materials[matId] || 0) + count;
  saveState(state);
  return { ok: true, cost: totalCost, qty: count };
}

export function buyTownUpgrade(state, upgradeId) {
  const upg = TOWN_UPGRADES.find(u => u.id === upgradeId);
  if (!upg) return { ok: false, reason: 'Invalid upgrade' };
  const curLv = getTownUpgradeLevel(state, upgradeId);
  const next = upg.levels?.[curLv];
  if (!next) return { ok: false, reason: 'Already at max level' };
  const cost = getShopCost(state, next.cost);
  if (!canAfford(state, cost)) return { ok: false, reason: missingCostReason(state, cost) };
  spendCost(state, cost);
  if (!state.townUpgradeLevels || typeof state.townUpgradeLevels !== 'object') {
    state.townUpgradeLevels = {};
  }
  const newLevel = curLv + 1;
  state.townUpgradeLevels[upgradeId] = newLevel;
  if (!Array.isArray(state.townUpgrades)) state.townUpgrades = [];
  if (!state.townUpgrades.includes(upgradeId)) state.townUpgrades.push(upgradeId);
  syncAllHeroMaxHp(state, false);
  saveState(state);
  return { ok: true, cost, newLevel, maxLevel: upg.levels.length, name: upg.name };
}

export function sellEquipment(state, uid) {
  const idx = state.ownedEquipment.findIndex(e => e.uid === uid);
  if (idx === -1) return { ok: false, reason: 'Item not found' };
  const owner = getEquippedOwner(state, uid);
  if (owner) {
    const ownerName = CHAR_BY_ID[owner]?.name || owner;
    return { ok: false, reason: `Equipped by ${ownerName} — unequip first` };
  }
  const item = state.ownedEquipment[idx];
  const eq = EQUIPMENT[item.equipId];
  if (!eq) return { ok: false, reason: 'Invalid item' };

  const temperMult = 1 + (item.temper || 0) * 0.20;
  const silver = Math.round((eq.sell?.silver || 0) * temperMult);
  const gold = Math.round((eq.sell?.gold || 0) * temperMult);
  state.ownedEquipment.splice(idx, 1);
  if (silver > 0) state.silver = (state.silver || 0) + silver;
  if (gold > 0) state.gold = (state.gold || 0) + gold;
  saveState(state);
  return { ok: true, silver, gold, name: eq.name };
}

/**
 * Sells unequipped, untempered gear that is strictly lower-tier obsolete or duplicate beyond 2 copies.
 * Never sells equipped items, tempered items, or highest-tier unique items.
 */
export function sellJunkEquipment(state) {
  const equippedSet = new Set();
  for (const inst of Object.values(state.roster || {})) {
    if (!inst.unlocked) continue;
    for (const slot of ['weapon', 'armor', 'accessory']) {
      if (inst.equip?.[slot]) equippedSet.add(inst.equip[slot]);
    }
  }

  // Track highest tier per slot and count of items at each tier per slot
  const highestTierBySlot = { weapon: 0, armor: 0, accessory: 0 };
  const slotTierCounts = { weapon: {}, armor: {}, accessory: {} };
  for (const item of state.ownedEquipment) {
    const eq = EQUIPMENT[item.equipId];
    if (!eq) continue;
    if (eq.tier > (highestTierBySlot[eq.slot] || 0)) highestTierBySlot[eq.slot] = eq.tier;
    slotTierCounts[eq.slot][eq.tier] = (slotTierCounts[eq.slot][eq.tier] || 0) + 1;
  }

  // Track copies per equipId (equipped copies count toward the 2 kept copies)
  const keptCopiesById = {};
  for (const item of state.ownedEquipment) {
    if (equippedSet.has(item.uid) || (item.temper || 0) > 0) {
      keptCopiesById[item.equipId] = (keptCopiesById[item.equipId] || 0) + 1;
    }
  }

  const toSellUids = new Set();
  let totalSilver = 0;
  let totalGold = 0;

  for (const item of state.ownedEquipment) {
    if (equippedSet.has(item.uid) || (item.temper || 0) > 0) continue;
    const eq = EQUIPMENT[item.equipId];
    if (!eq) continue;

    const copiesSoFar = keptCopiesById[item.equipId] || 0;
    const higherCount = Object.entries(slotTierCounts[eq.slot] || {})
      .filter(([t]) => Number(t) > eq.tier)
      .reduce((s, [, c]) => s + c, 0);

    const isExcessDuplicate = copiesSoFar >= 2;
    const isObsoleteTier = eq.tier <= (highestTierBySlot[eq.slot] || 1) - 2 || (eq.tier < (highestTierBySlot[eq.slot] || 1) && higherCount >= 5);

    if (isExcessDuplicate || isObsoleteTier) {
      toSellUids.add(item.uid);
      totalSilver += eq.sell?.silver || 0;
      totalGold += eq.sell?.gold || 0;
    } else {
      keptCopiesById[item.equipId] = copiesSoFar + 1;
    }
  }

  if (toSellUids.size === 0) {
    return { ok: true, count: 0, silver: 0, gold: 0 };
  }

  state.ownedEquipment = state.ownedEquipment.filter(e => !toSellUids.has(e.uid));
  if (totalSilver > 0) state.silver = (state.silver || 0) + totalSilver;
  if (totalGold > 0) state.gold = (state.gold || 0) + totalGold;
  saveState(state);
  return { ok: true, count: toSellUids.size, silver: totalSilver, gold: totalGold };
}

export function getTemperCost(itemObj) {
  if (!itemObj) return { ok: false, reason: 'Invalid item' };
  const eq = EQUIPMENT[itemObj.equipId];
  if (!eq) return { ok: false, reason: 'Invalid equipment' };
  const curTemper = Math.max(0, Math.floor(Number(itemObj.temper) || 0));
  if (curTemper >= MAX_TEMPER) {
    return { ok: false, reason: `Already at Max Temper (+${MAX_TEMPER})`, nextTemper: MAX_TEMPER };
  }
  const nextTemper = curTemper + 1;
  const silver = Math.round((80 + eq.tier * 90) * nextTemper);
  const gold = nextTemper >= 3 ? Math.round((10 + eq.tier * 12) * (nextTemper - 2)) : 0;
  const cost = gold > 0 ? { silver, gold } : { silver };
  const mats = { aether_dust: nextTemper };
  if (nextTemper >= 4) mats.prism_core = nextTemper - 3;
  if (nextTemper === 5 && eq.tier >= 4) mats.apex_sigil = 1;
  return { ok: true, cost, mats, nextTemper };
}

export function temperEquipment(state, uid) {
  if (!state.unlockedSystems?.resonanceForge) {
    return { ok: false, reason: 'Unlocks after Map 10 (Resonance Forge)' };
  }
  const itemObj = state.ownedEquipment.find(e => e.uid === uid);
  if (!itemObj) return { ok: false, reason: 'Item not found' };
  const check = getTemperCost(itemObj);
  if (!check.ok) return check;
  if (!canAfford(state, check.cost)) {
    return { ok: false, reason: missingCostReason(state, check.cost) };
  }
  for (const [matId, qty] of Object.entries(check.mats || {})) {
    if ((state.materials[matId] || 0) < qty) {
      return { ok: false, reason: `Needs ${qty} ${MATERIALS[matId]?.name || matId}` };
    }
  }
  spendCost(state, check.cost);
  for (const [matId, qty] of Object.entries(check.mats || {})) {
    state.materials[matId] = Math.max(0, (state.materials[matId] || 0) - qty);
  }
  itemObj.temper = check.nextTemper;
  saveState(state);
  return { ok: true, temper: itemObj.temper };
}

// === ROLE-AWARE AUTO-EQUIP ===

function scoreItemForHero(state, itemObj, def, activeSetIds) {
  const eq = EQUIPMENT[itemObj.equipId];
  if (!eq) return -1;
  const s = getEquipmentStats(itemObj);
  const role = def.role || 'support';

  let score = 0;
  if (role === 'tank') {
    score = (s.hp || 0) * 0.45 + (s.def || 0) * 3.2 + (s.shieldPct || 0) * 420 + (s.threat || 0) * 50 + (s.atk || 0) * 0.7 + (s.spd || 0) * 0.6;
  } else if (role === 'healer') {
    score = (s.healPct || 0) * 680 + (s.shieldPct || 0) * 280 + (s.hp || 0) * 0.35 + (s.spd || 0) * 1.8 + (s.atk || 0) * 1.0 + (s.def || 0) * 1.1;
  } else if (role === 'carry') {
    score = (s.atk || 0) * 3.0 + (s.crit || 0) * 460 + (s.reactionPct || 0) * 360 + (s.spd || 0) * 1.5 + (s.hp || 0) * 0.12 + (s.def || 0) * 0.4;
  } else {
    score = (s.spd || 0) * 2.8 + (s.atk || 0) * 1.6 + (s.hp || 0) * 0.30 + (s.def || 0) * 1.5 + (s.healPct || 0) * 260 + (s.shieldPct || 0) * 260 + (s.crit || 0) * 200 + (s.reactionPct || 0) * 200;
  }

  if (eq.role === role) score += 18;
  if (state.unlockedSystems?.resonanceForge && eq.setId && activeSetIds.has(eq.setId)) {
    score += 26;
  }
  return score;
}

export function autoEquipHero(state, charId) {
  const inst = state.roster?.[charId];
  const def = CHAR_BY_ID[charId];
  if (!inst || !def || !inst.unlocked) return { ok: false, changed: 0 };

  let changed = 0;
  const chosenSetIds = new Set();

  for (const slot of ['weapon', 'armor', 'accessory']) {
    const candidates = state.ownedEquipment.filter(item => {
      const eq = EQUIPMENT[item.equipId];
      if (!eq || eq.slot !== slot) return false;
      const owner = getEquippedOwner(state, item.uid);
      return !owner || owner === charId;
    });

    if (!candidates.length) continue;
    let best = null;
    let bestScore = -Infinity;
    for (const item of candidates) {
      const sc = scoreItemForHero(state, item, def, chosenSetIds);
      if (sc > bestScore) {
        bestScore = sc;
        best = item;
      }
    }
    if (best) {
      if (inst.equip[slot] !== best.uid) {
        inst.equip[slot] = best.uid;
        changed += 1;
      }
      const eq = EQUIPMENT[best.equipId];
      if (eq?.setId) chosenSetIds.add(eq.setId);
    }
  }

  if (changed > 0) saveState(state);
  return { ok: true, changed };
}

export function autoEquipSquad(state) {
  const partyIds = getActivePartyIds(state).filter(id => state.roster?.[id]?.unlocked);
  if (!partyIds.length) return { ok: false, changed: 0 };
  const partySet = new Set(partyIds);

  // Snapshot before state to count real changes
  const before = {};
  for (const id of partyIds) {
    before[id] = { ...state.roster[id].equip };
  }

  // Clear active party slots so the squad shares its collective gear pool optimally without stealing from benched heroes
  for (const id of partyIds) {
    state.roster[id].equip = { weapon: null, armor: null, accessory: null };
  }

  // Weapons go to damage dealers first, protection to whoever stands in front
  const SLOT_ROLE_ORDER = {
    weapon: ['carry', 'support', 'healer', 'tank'],
    armor: ['tank', 'healer', 'support', 'carry'],
    accessory: ['tank', 'healer', 'support', 'carry'],
  };

  const claimedUids = new Set();
  // Reserve items equipped on benched heroes
  for (const inst of Object.values(state.roster)) {
    if (!inst.unlocked || partySet.has(inst.id)) continue;
    for (const slot of ['weapon', 'armor', 'accessory']) {
      if (inst.equip?.[slot]) claimedUids.add(inst.equip[slot]);
    }
  }

  const chosenSetIds = Object.fromEntries(partyIds.map(id => [id, new Set()]));
  const roleOf = (id) => CHAR_BY_ID[id]?.role || 'support';

  for (const slot of ['weapon', 'armor', 'accessory']) {
    const order = SLOT_ROLE_ORDER[slot];
    const queue = [...partyIds].sort((a, b) => order.indexOf(roleOf(a)) - order.indexOf(roleOf(b)));

    const assignBest = (charId, allowed) => {
      let best = null;
      let bestScore = -Infinity;
      for (const item of state.ownedEquipment) {
        if (claimedUids.has(item.uid)) continue;
        const eq = EQUIPMENT[item.equipId];
        if (!eq || eq.slot !== slot || !allowed(eq)) continue;
        const sc = scoreItemForHero(state, item, CHAR_BY_ID[charId], chosenSetIds[charId]);
        if (sc > bestScore) {
          bestScore = sc;
          best = item;
        }
      }
      if (!best) return;
      state.roster[charId].equip[slot] = best.uid;
      claimedUids.add(best.uid);
      const setId = EQUIPMENT[best.equipId]?.setId;
      if (setId) chosenSetIds[charId].add(setId);
    };

    const freeCount = (role) => state.ownedEquipment.filter(item => {
      const eq = EQUIPMENT[item.equipId];
      return eq && eq.slot === slot && eq.role === role && !claimedUids.has(item.uid);
    }).length;

    // First pass leaves enough role-specific pieces for squadmates of that role further down the
    // queue (Lyra picks before Nori but must not take the only Tide Censer). Second pass fills gaps.
    queue.forEach((charId, i) => {
      const later = queue.slice(i + 1).map(roleOf);
      assignBest(charId, eq => eq.role === roleOf(charId)
        || freeCount(eq.role) > later.filter(r => r === eq.role).length);
    });
    for (const charId of queue) {
      if (!state.roster[charId].equip[slot]) assignBest(charId, () => true);
    }
  }

  let changed = 0;
  for (const id of partyIds) {
    for (const slot of ['weapon', 'armor', 'accessory']) {
      if (before[id][slot] !== state.roster[id].equip[slot]) changed += 1;
    }
  }

  if (changed > 0) saveState(state);
  return { ok: true, changed };
}

// === LOADOUTS (5 SLOTS) ===

export function saveLoadout(state, slotIdx, name) {
  if (slotIdx < 0 || slotIdx >= LOADOUT_SLOTS) return { ok: false, reason: 'Invalid loadout slot' };
  if (!Array.isArray(state.loadouts)) {
    state.loadouts = Array.from({ length: LOADOUT_SLOTS }, () => null);
  }
  const builds = {};
  for (const ch of CHARACTERS) {
    const inst = state.roster?.[ch.id];
    if (!inst || !inst.unlocked) continue;
    builds[ch.id] = {
      equippedSkills: [...(inst.equippedSkills || [])],
      equip: { ...(inst.equip || { weapon: null, armor: null, accessory: null }) },
      aiStance: inst.aiStance || 'balanced',
    };
  }
  const slot = {
    name: (String(name || '').trim() || `Loadout ${slotIdx + 1}`).slice(0, 28),
    party: {
      front: [...(state.party?.front || [])],
      back: [...(state.party?.back || [])],
    },
    leaderId: getLeaderId(state),
    builds,
  };
  state.loadouts[slotIdx] = slot;
  saveState(state);
  return { ok: true, slot };
}

export function applyLoadout(state, slotIdx) {
  const slot = state.loadouts?.[slotIdx];
  if (!slot) return { ok: false, reason: 'Loadout slot is empty' };

  const usedParty = new Set();
  const cleanRow = (arr, max) => {
    const out = [];
    for (const id of arr || []) {
      if (out.length >= max) break;
      if (state.roster?.[id]?.unlocked && !usedParty.has(id)) {
        usedParty.add(id);
        out.push(id);
      }
    }
    return out;
  };

  const front = cleanRow(slot.party?.front, 2);
  const back = cleanRow(slot.party?.back, 3);
  if (front.length === 0 && back.length === 0) {
    return { ok: false, reason: 'No unlocked heroes in this loadout' };
  }
  state.party.front = front;
  state.party.back = back;
  if (slot.leaderId && usedParty.has(slot.leaderId)) {
    state.leaderId = slot.leaderId;
  } else {
    state.leaderId = getLeaderId(state);
  }

  const ownedUidSet = new Set(state.ownedEquipment.map(e => e.uid));
  const assignedUids = new Set();

  // Clear equipment on heroes present in the loadout before re-assigning to avoid collisions
  for (const charId of Object.keys(slot.builds || {})) {
    const inst = state.roster?.[charId];
    if (!inst || !inst.unlocked) continue;
    inst.equip = { weapon: null, armor: null, accessory: null };
  }

  for (const [charId, build] of Object.entries(slot.builds || {})) {
    const inst = state.roster?.[charId];
    if (!inst || !inst.unlocked) continue;
    const availIds = new Set(getAvailableSkillsForChar(state, charId).map(s => s.id));
    const validSkills = normalizeEquippedSkills(
      charId,
      (build.equippedSkills || []).filter(sid => availIds.has(sid))
    );
    if (validSkills.length) inst.equippedSkills = validSkills;
    if (AI_STANCE_IDS.has(build.aiStance)) inst.aiStance = build.aiStance;

    for (const slotKey of ['weapon', 'armor', 'accessory']) {
      const uid = build.equip?.[slotKey];
      if (!uid || !ownedUidSet.has(uid) || assignedUids.has(uid)) continue;
      // Unequip from any hero outside this loadout who currently holds it
      const prevOwner = getEquippedOwner(state, uid);
      if (prevOwner && prevOwner !== charId) {
        state.roster[prevOwner].equip[slotKey] = null;
      }
      inst.equip[slotKey] = uid;
      assignedUids.add(uid);
    }
  }

  syncAllHeroMaxHp(state, false);
  saveState(state);
  return { ok: true, name: slot.name };
}

export function deleteLoadout(state, slotIdx) {
  if (slotIdx < 0 || slotIdx >= LOADOUT_SLOTS) return { ok: false, reason: 'Invalid loadout slot' };
  if (!Array.isArray(state.loadouts)) {
    state.loadouts = Array.from({ length: LOADOUT_SLOTS }, () => null);
  }
  state.loadouts[slotIdx] = null;
  saveState(state);
  return { ok: true };
}

// === SAVE EXPORT / IMPORT ===

export function exportSaveString(state) {
  try {
    const json = JSON.stringify(state);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return `AB1:${btoa(bin)}`;
  } catch {
    return '';
  }
}

export function importSaveString(str) {
  try {
    const trimmed = String(str || '').trim();
    if (!trimmed) return { ok: false, reason: 'Save code is empty' };

    let json = '';
    if (trimmed.startsWith('AB1:')) {
      const b64 = trimmed.slice(4).replace(/\s+/g, '');
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      json = new TextDecoder().decode(bytes);
    } else if (trimmed.startsWith('{')) {
      json = trimmed;
    } else {
      return { ok: false, reason: 'Invalid save code format (expected AB1:...)' };
    }

    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || (!parsed.roster && !parsed.party)) {
      return { ok: false, reason: 'Save data is missing roster or party information' };
    }

    const migrated = migrateState(parsed);
    saveState(migrated);
    return { ok: true, state: migrated };
  } catch {
    return { ok: false, reason: 'Could not decode save code — check for missing characters' };
  }
}

// === TEMPORARY PLAYTEST HELPERS (remove before final release) ===

export function debugLevelUpHeroes(state, charIds, deltaLevels = 1) {
  const steps = Math.max(1, Math.floor(Number(deltaLevels) || 1));
  let leveledCount = 0;
  let totalLevelsAdded = 0;
  const newlyLearned = [];

  for (const id of charIds || []) {
    const inst = state.roster?.[id];
    const def = CHAR_BY_ID[id];
    if (!inst || !def || !inst.unlocked) continue;
    const cap = getTierLevelCap(inst.tier || 1);
    const before = inst.level || 1;
    if (before >= cap) continue;
    const after = Math.min(cap, before + steps);
    inst.level = after;
    inst.xp = 0;
    const learned = learnEligibleSkills(inst, def, { markUnseen: true });
    if (learned.length) newlyLearned.push(...learned);
    leveledCount += 1;
    totalLevelsAdded += (after - before);
  }

  if (leveledCount > 0) {
    syncAllHeroMaxHp(state, true);
    saveState(state);
  }
  return { ok: leveledCount > 0, leveledCount, totalLevelsAdded, newlyLearned };
}

export function debugGrantCurrency(state, { silver = 0, gold = 0 } = {}) {
  const addS = Math.max(0, Math.floor(Number(silver) || 0));
  const addG = Math.max(0, Math.floor(Number(gold) || 0));
  if (addS <= 0 && addG <= 0) return { ok: false };
  state.silver = (state.silver || 0) + addS;
  state.gold = (state.gold || 0) + addG;
  saveState(state);
  return { ok: true, silver: addS, gold: addG };
}
