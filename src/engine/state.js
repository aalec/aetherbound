import { CHARACTERS, CHAR_BY_ID, getTierUpgradeCost } from '../data/characters.js';
import { EQUIPMENT, MATERIALS, TOWN_UPGRADES, TOME_PRICES } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { SKILLS } from '../data/skills.js';
import { TOWN } from '../data/world.js';

const SAVE_KEY = 'aetherbound_proto_v1';

export function xpNeededForLevel(level) {
  return Math.round(55 + level * 32 + level * level * 4.5);
}

export const CURRENCY_ORDER = ['bronze', 'silver', 'gold'];

export const CURRENCIES = {
  bronze: { id: 'bronze', name: 'Bronze', short: 'B', color: '#d98a54', source: 'Map & Battles' },
  silver: { id: 'silver', name: 'Silver', short: 'S', color: '#cbd5e1', source: 'Battles' },
  gold:   { id: 'gold',   name: 'Gold',   short: 'G', color: '#eab308', source: 'Quests & Bosses' },
};

export function createInitialState() {
  const roster = {};
  for (const ch of CHARACTERS) {
    roster[ch.id] = {
      id: ch.id,
      unlocked: !!ch.starter,
      level: 1,
      xp: 0,
      tier: 1, // 1..5 (4 rank-ups!)
      hpPct: 1.0,
      learnedSkills: [...ch.startingSkills],
      equippedSkills: [...ch.startingSkills].slice(0, 4),
      equip: { weapon: null, armor: null, accessory: null },
      lifetimeStats: { dmgDealt: 0, dmgTanked: 0, healed: 0, tactics: 0 },
    };
  }

  return {
    player: { x: TOWN.gateX + 45, y: TOWN.gateY, facing: 1 },
    // Active 5-unit squad: front (max 2), back (max 3)
    party: {
      front: ['bram', 'kael'],
      back: ['pyra', 'sora', 'nori'],
    },
    roster,
    // Three strictly non-transferable currencies
    bronze: 40,
    silver: 0,
    gold: 0,
    materials: {
      stone_core: 1,
      tide_pearl: 1,
      ember_shard: 1,
      gale_plume: 1,
      aether_dust: 0,
      prism_core: 0,
      apex_sigil: 0,
    },
    ownedEquipment: [], // array of { uid, equipId }
    ownedTomes: ['bulwark_stance', 'spring_mend'], // reusable skill tomes anyone compatible can equip!
    townUpgrades: [],
    defeatedEnemies: {}, // enemyId -> defeat count
    cooldownEnemies: {}, // enemyId -> true until town rest (optional respawn)
    gatheredNodes: {},   // nodeId -> true until town rest
    collectedBronze: {}, // bronzeCacheId -> true until town rest
    openedChests: {},    // chestId -> true permanently
    totalNodesGathered: 0,
    completedQuests: {}, // questId -> true
    activeQuests: ['q_quarry', 'q_supply', 'q_ember', 'q_ridge', 'q_rankup', 'q_balance', 'q_story_climax', 'q_tier4_trial', 'q_tier5_apex'],
    battlesWon: 0,
    nextEquipUid: 1,
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const fresh = createInitialState();
    // Migrate legacy single-gold saves into the 3-currency wallet cleanly
    let migratedCurrencies = {};
    if (parsed.bronze === undefined && parsed.silver === undefined) {
      const legacyGold = Math.max(0, Number(parsed.gold) || 0);
      migratedCurrencies = {
        bronze: Math.max(40, Math.min(220, Math.round(legacyGold * 0.6))),
        silver: Math.min(120, Math.round(legacyGold * 0.35)),
        gold: Math.min(80, Math.round(legacyGold * 0.2)),
      };
    }
    // Ensure any newly added characters/materials exist cleanly
    const merged = {
      ...fresh,
      ...parsed,
      ...migratedCurrencies,
      materials: { ...fresh.materials, ...(parsed.materials || {}) },
      collectedBronze: { ...(parsed.collectedBronze || {}) },
      roster: { ...fresh.roster },
    };
    for (const ch of CHARACTERS) {
      if (parsed.roster && parsed.roster[ch.id]) {
        merged.roster[ch.id] = {
          ...fresh.roster[ch.id],
          ...parsed.roster[ch.id],
          equip: { ...fresh.roster[ch.id].equip, ...(parsed.roster[ch.id].equip || {}) },
        };
      }
    }
    return merged;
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
  localStorage.removeItem(SAVE_KEY);
  return createInitialState();
}

/**
 * Aggregates ALL permanent Global Bonuses from:
 * 1) Every unlocked character's Tier Rank-Ups (Tier 2..5 = 1..4 ranks!)
 * 2) Purchased Town Upgrades
 */
export function computeGlobalBonuses(state) {
  const totals = {
    hpPct: 0,
    atkPct: 0,
    defPct: 0,
    spdPct: 0,
    shieldPct: 0,
    healPct: 0,
    reactionPct: 0,
    weakPct: 0,
    xpPct: 0,
    dropPct: 0,
    moveSpeedPct: 0,
    shopDiscountPct: 0,
    startFocus: 0,
    sources: [],
  };

  for (const ch of CHARACTERS) {
    const inst = state.roster[ch.id];
    if (!inst || !inst.unlocked) continue;
    const ranks = Math.max(0, inst.tier - 1);
    if (ranks <= 0) continue;
    for (const [k, v] of Object.entries(ch.globalPerRank)) {
      totals[k] = (totals[k] || 0) + v * ranks;
    }
    totals.sources.push({
      name: `${ch.name} (Tier ${inst.tier})`,
      element: ch.element,
      ranks,
      desc: ch.globalLabel,
      perRank: ch.globalPerRank,
    });
  }

  for (const upgId of state.townUpgrades) {
    const upg = TOWN_UPGRADES.find(u => u.id === upgId);
    if (!upg) continue;
    for (const [k, v] of Object.entries(upg.effect)) {
      totals[k] = (totals[k] || 0) + v;
    }
    totals.sources.push({
      name: upg.name,
      element: 'aether',
      ranks: 1,
      desc: upg.desc,
      perRank: upg.effect,
    });
  }

  totals.shopDiscountPct = Math.min(0.45, totals.shopDiscountPct);
  return totals;
}

export function getShopCost(state, baseCost) {
  const g = computeGlobalBonuses(state);
  const mult = 1 - g.shopDiscountPct;
  const out = {};
  for (const key of CURRENCY_ORDER) {
    const val = baseCost?.[key] || 0;
    if (val > 0) {
      out[key] = Math.max(5, Math.round(val * mult));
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

/**
 * Computes full combat stats for a character:
 * (Base + Level Growth) * Tier Multiplier + Equipment + Global Bonuses
 */
export function computeCharacterStats(state, charId) {
  const def = CHAR_BY_ID[charId];
  const inst = state.roster[charId];
  const g = computeGlobalBonuses(state);

  const lv = inst.level - 1;
  const tierMult = 1 + (inst.tier - 1) * 0.16; // Tier 1: 1.0x, T2: 1.16x, T3: 1.32x, T4: 1.48x, T5: 1.64x

  let hp = (def.base.hp + def.growth.hp * lv) * tierMult;
  let atk = (def.base.atk + def.growth.atk * lv) * tierMult;
  let defStat = (def.base.def + def.growth.def * lv) * tierMult;
  let spd = (def.base.spd + def.growth.spd * lv) * (1 + (inst.tier - 1) * 0.06);

  let crit = 0.08;
  let healPct = g.healPct;
  let shieldPct = g.shieldPct;
  let reactionPct = g.reactionPct;
  let threat = 0;

  for (const slot of ['weapon', 'armor', 'accessory']) {
    const eqUid = inst.equip[slot];
    if (!eqUid) continue;
    const itemObj = state.ownedEquipment.find(e => e.uid === eqUid);
    if (!itemObj) continue;
    const eq = EQUIPMENT[itemObj.equipId];
    if (!eq) continue;
    if (eq.stats.hp) hp += eq.stats.hp;
    if (eq.stats.atk) atk += eq.stats.atk;
    if (eq.stats.def) defStat += eq.stats.def;
    if (eq.stats.spd) spd += eq.stats.spd;
    if (eq.stats.crit) crit += eq.stats.crit;
    if (eq.stats.healPct) healPct += eq.stats.healPct;
    if (eq.stats.shieldPct) shieldPct += eq.stats.shieldPct;
    if (eq.stats.reactionPct) reactionPct += eq.stats.reactionPct;
    if (eq.stats.threat) threat += eq.stats.threat;
  }

  if (def.passive.id === 'tailwind') {
    crit += 0.12 + (inst.tier - 1) * 0.03;
  }

  hp = Math.round(hp * (1 + g.hpPct));
  atk = Math.round(atk * (1 + g.atkPct));
  defStat = Math.round(defStat * (1 + g.defPct));
  spd = Math.round(spd * (1 + g.spdPct));

  return {
    maxHp: hp,
    atk,
    def: defStat,
    spd,
    crit,
    healPct,
    shieldPct,
    reactionPct,
    weakPct: g.weakPct,
    threat,
  };
}

/**
 * Returns every skill a character can currently equip into their 4 open slots:
 * their learned level-up skills + ALL owned Skill Tomes (true Option 2 build freedom!).
 */
export function getAvailableSkillsForChar(state, charId) {
  const inst = state.roster[charId];
  const set = new Set([...inst.learnedSkills, ...state.ownedTomes]);
  return Array.from(set).map(id => SKILLS[id]).filter(Boolean);
}

export function grantActionXp(state, charId, xpAmount, breakdown) {
  const inst = state.roster[charId];
  const def = CHAR_BY_ID[charId];
  if (!inst || !def) return { levelsGained: 0, newSkills: [] };

  const g = computeGlobalBonuses(state);
  const finalXp = Math.max(0, Math.round(xpAmount * (1 + g.xpPct)));
  inst.xp += finalXp;
  if (breakdown) {
    inst.lifetimeStats.dmgDealt += Math.round(breakdown.dmgDealt || 0);
    inst.lifetimeStats.dmgTanked += Math.round(breakdown.dmgTanked || 0);
    inst.lifetimeStats.healed += Math.round(breakdown.healed || 0);
    inst.lifetimeStats.tactics += Math.round(breakdown.tactics || 0);
  }

  let levelsGained = 0;
  const newSkills = [];
  while (inst.xp >= xpNeededForLevel(inst.level) && inst.level < 40) {
    inst.xp -= xpNeededForLevel(inst.level);
    inst.level += 1;
    levelsGained += 1;
    inst.hpPct = 1.0; // full heal on level up
    const learned = def.learnset[inst.level];
    if (learned && !inst.learnedSkills.includes(learned)) {
      inst.learnedSkills.push(learned);
      if (inst.equippedSkills.length < 4) {
        inst.equippedSkills.push(learned);
      }
      newSkills.push(SKILLS[learned]?.name || learned);
    }
  }
  return { finalXp, levelsGained, newSkills };
}

export function canRankUp(state, charId) {
  const inst = state.roster[charId];
  if (!inst || !inst.unlocked || inst.tier >= 5) {
    return { ok: false, reason: 'Already at Max Tier 5' };
  }
  const targetTier = inst.tier + 1;
  const req = getTierUpgradeCost(charId, targetTier);
  if (!req) return { ok: false, reason: 'Max Tier' };
  if (inst.level < req.minLevel) {
    return { ok: false, cost: req, targetTier, reason: `Needs Lv.${req.minLevel} (currently Lv.${inst.level})` };
  }
  if (!canAfford(state, req.cost)) {
    return { ok: false, cost: req, targetTier, reason: missingCostReason(state, req.cost) };
  }
  for (const [matId, qty] of Object.entries(req.mats)) {
    if ((state.materials[matId] || 0) < qty) {
      return { ok: false, cost: req, targetTier, reason: `Needs ${qty} ${MATERIALS[matId]?.name || matId}` };
    }
  }
  return { ok: true, cost: req, targetTier };
}

export function performRankUp(state, charId) {
  const check = canRankUp(state, charId);
  if (!check.ok) return check;
  const inst = state.roster[charId];
  spendCost(state, check.cost.cost);
  for (const [matId, qty] of Object.entries(check.cost.mats)) {
    state.materials[matId] -= qty;
  }
  inst.tier = check.targetTier;
  inst.hpPct = 1.0;
  saveState(state);
  return { ok: true, newTier: inst.tier };
}

export function addEquipmentToInventory(state, equipId) {
  const uid = `eq_${state.nextEquipUid++}`;
  state.ownedEquipment.push({ uid, equipId });
  return uid;
}

export function getEquippedOwner(state, eqUid) {
  for (const inst of Object.values(state.roster)) {
    if (!inst.unlocked) continue;
    for (const slot of ['weapon', 'armor', 'accessory']) {
      if (inst.equip[slot] === eqUid) return inst.id;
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

export function getQuestProgress(state, quest) {
  if (state.completedQuests[quest.id]) {
    return { current: quest.objective.target, target: quest.objective.target, ready: false, completed: true };
  }
  let current = 0;
  const obj = quest.objective;
  if (obj.type === 'defeat_enemy') {
    current = state.defeatedEnemies[obj.enemyId] || 0;
  } else if (obj.type === 'gather_nodes') {
    current = state.totalNodesGathered || 0;
  } else if (obj.type === 'tier_count') {
    current = Object.values(state.roster).filter(c => c.unlocked && c.tier >= obj.tier).length;
  }
  const clamped = Math.min(current, obj.target);
  return { current: clamped, target: obj.target, ready: clamped >= obj.target, completed: false };
}

export function claimQuest(state, questId) {
  const quest = QUESTS.find(q => q.id === questId);
  if (!quest) return null;
  const prog = getQuestProgress(state, quest);
  if (!prog.ready || prog.completed) return null;

  state.completedQuests[quest.id] = true;
  const r = quest.rewards;
  if (r.bronze) state.bronze = (state.bronze || 0) + r.bronze;
  if (r.silver) state.silver = (state.silver || 0) + r.silver;
  if (r.gold) state.gold = (state.gold || 0) + r.gold;
  if (r.mats) {
    for (const [m, q] of Object.entries(r.mats)) {
      state.materials[m] = (state.materials[m] || 0) + q;
    }
  }
  if (r.tome && !state.ownedTomes.includes(r.tome)) {
    state.ownedTomes.push(r.tome);
  }
  let unlockedChar = null;
  if (r.unlockChar && state.roster[r.unlockChar]) {
    const inst = state.roster[r.unlockChar];
    inst.unlocked = true;
    // Start newly unlocked characters near party average level - 1 so they're fun to rotate in!
    const activeIds = [...state.party.front, ...state.party.back];
    const avgLv = Math.max(1, Math.round(activeIds.reduce((s, id) => s + state.roster[id].level, 0) / activeIds.length) - 1);
    inst.level = Math.max(inst.level, avgLv);
    const def = CHAR_BY_ID[r.unlockChar];
    const learnEntries = Object.entries(def.learnset || {}).sort((a, b) => Number(a[0]) - Number(b[0]));
    for (const [lvStr, skId] of learnEntries) {
      if (inst.level >= Number(lvStr)) {
        if (!inst.learnedSkills.includes(skId)) {
          inst.learnedSkills.push(skId);
        }
        if (inst.equippedSkills.length < 4 && !inst.equippedSkills.includes(skId)) {
          inst.equippedSkills.push(skId);
        }
      }
    }
    unlockedChar = def.name;
  }
  saveState(state);
  return { quest, unlockedChar };
}

export function restAtTown(state) {
  for (const inst of Object.values(state.roster)) {
    inst.hpPct = 1.0;
  }
  state.gatheredNodes = {};
  state.collectedBronze = {};
  state.cooldownEnemies = {};
  saveState(state);
}

export function getActivePartyIds(state) {
  return [...state.party.front, ...state.party.back];
}

export function isMaterialUnlockedInShop(state, matId) {
  const coreMats = new Set(['stone_core', 'tide_pearl', 'ember_shard', 'gale_plume']);
  if (coreMats.has(matId)) {
    return { unlocked: true, reason: '' };
  }
  const done = state?.completedQuests || {};
  if (matId === 'aether_dust') {
    if (done.q_rankup || done.q_balance) return { unlocked: true, reason: '' };
    return { unlocked: false, reason: 'Complete Quest: First Awakening or Echoes of Balance' };
  }
  if (matId === 'prism_core') {
    if (done.q_story_climax) return { unlocked: true, reason: '' };
    return { unlocked: false, reason: 'Complete Quest: The Shattered Sovereign' };
  }
  if (matId === 'apex_sigil') {
    if (done.q_tier4_trial) return { unlocked: true, reason: '' };
    return { unlocked: false, reason: 'Complete Quest: Monolith Warden [T4]' };
  }
  return { unlocked: false, reason: 'Unknown material' };
}

export function buyEquipment(state, equipId) {
  const eq = EQUIPMENT[equipId];
  if (!eq) return { ok: false, reason: 'Invalid item' };
  const cost = getShopCost(state, eq.cost);
  if (!canAfford(state, cost)) return { ok: false, reason: missingCostReason(state, cost) };
  spendCost(state, cost);
  addEquipmentToInventory(state, equipId);
  saveState(state);
  return { ok: true, cost };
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

export function buyMaterial(state, matId) {
  const mat = MATERIALS[matId];
  if (!mat) return { ok: false, reason: 'Invalid material' };
  const lock = isMaterialUnlockedInShop(state, matId);
  if (!lock.unlocked) return { ok: false, reason: lock.reason };
  const cost = getShopCost(state, mat.cost);
  if (!canAfford(state, cost)) return { ok: false, reason: missingCostReason(state, cost) };
  spendCost(state, cost);
  state.materials[matId] = (state.materials[matId] || 0) + 1;
  saveState(state);
  return { ok: true, cost };
}

export function buyTownUpgrade(state, upgradeId) {
  const upg = TOWN_UPGRADES.find(u => u.id === upgradeId);
  if (!upg || state.townUpgrades.includes(upgradeId)) return { ok: false, reason: 'Already built' };
  if (upg.requires && !state.townUpgrades.includes(upg.requires)) return { ok: false, reason: 'Requires previous tier' };
  const cost = getShopCost(state, upg.cost);
  if (!canAfford(state, cost)) return { ok: false, reason: missingCostReason(state, cost) };
  spendCost(state, cost);
  state.townUpgrades.push(upgradeId);
  saveState(state);
  return { ok: true, cost };
}
