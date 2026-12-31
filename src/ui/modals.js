import { CHARACTERS, CHAR_BY_ID, getTierUpgradeCost } from '../data/characters.js';
import { CORE_ELEMENTS, ELEMENTS, getElementMultiplier } from '../data/elements.js';
import {
  EQUIPMENT,
  GEAR_SETS,
  MATERIALS,
  MAX_GEAR_RANK,
  TOWN_UPGRADES,
  TOME_PRICES,
  formatEquipmentRef,
  getGearRankStats,
  getGearSellValue,
} from '../data/items.js';
import { QUESTS, getQuestsForMap } from '../data/quests.js';
import { TOME_SHOP_IDS } from '../data/skills.js';
import {
  ALL_SKILLS as SKILLS,
  DISCIPLINES,
  FOCUS_CAP_BONUS,
  HERO_CURATED_CONFIG,
  HERO_HYBRID_META,
  HYBRID_SKILLS,
  HYBRID_SKILL_SLOTS,
  getAllowedFlexPool,
  getHeroDiscipline,
  getHybridHeroDef,
  getTomeDiscipline,
  isLegalFlexSkill,
  resolveHybridEquippedSkills,
} from '../data/synergyHybrid.js';
import { TOWER_MAX_DESIGNED_FLOOR, getTowerFloorSquad } from '../data/tower.js';
import { MAPS, MAP_BY_ID, getMap } from '../data/world.js';
import { BATTLE_MODIFIERS } from '../engine/battle.js';
import { renderCharacterAvatarDataUrl } from '../engine/sprites.js';
import {
  AI_STANCES,
  CURRENCIES,
  CURRENCY_ORDER,
  FIXED_SKILL_SLOTS,
  applyLoadout,
  autoEquipHero,
  autoEquipSquad,
  buyEquipment,
  buyMaterial,
  buyTome,
  buyTownUpgrade,
  canAfford,
  canRankUp,
  claimBounty,
  claimMapExplorationBonus,
  claimQuest,
  computeCharacterStats,
  computeGlobalBonuses,
  computeTeamResonance,
  debugGrantCurrency,
  debugLevelUpHeroes,
  deleteLoadout,
  dismissLegacyPrompt,
  ensureBounties,
  ensureValidLeader,
  exportSaveString,
  formatBonusEffect,
  getActivePartyIds,
  getAvailableSkillsForChar,
  getCharacterSetBonuses,
  getEquipmentStats,
  getFixedSkillsForChar,
  getGearUpgradeCost,
  getHighestUnlockedMapIndex,
  getLeaderId,
  getMapExploration,
  getNextTownUpgradeLevel,
  getPartyAvgLevel,
  getQuestProgress,
  getShopCost,
  getTierLevelCap,
  getTownUpgradeLevel,
  getTownUpgradeTotalEffect,
  importSaveString,
  isMapStoryComplete,
  missingCostReason,
  normalizeEquippedSkills,
  performRankUp,
  resetState,
  resetToFreshStoryState,
  saveLoadout,
  saveState,
  sellEquipment,
  sellJunkEquipment,
  setLeader,
  upgradeEquipment,
  xpNeededForLevel,
} from '../engine/state.js';
import { sfx } from '../engine/sfx.js';
import { injectWorldMapStyles, mountWorldMap, renderWorldMapMarkup } from './worldMap.js';

const avatarCache = new Map();

const PARTY_MAX = { front: 2, back: 3 };
const LOADOUT_SLOTS = 5;

/** First map whose shops stock each rare material. buyMaterial() in state.js has the final say. */
const MATERIAL_SHOP_MAP = { aether_dust: 4, prism_core: 9, apex_sigil: 15 };

const GEAR_SLOTS = [
  { id: 'weapon', label: 'Weapon' },
  { id: 'armor', label: 'Armor' },
  { id: 'accessory', label: 'Accessory' },
];
const ROLES = [
  { id: 'tank', label: 'Tank' },
  { id: 'healer', label: 'Healer' },
  { id: 'carry', label: 'Carry' },
  { id: 'support', label: 'Support' },
];
const ROLE_LABEL = Object.fromEntries(ROLES.map(r => [r.id, r.label]));
const ALL = { id: 'all', label: 'All' };

/** Gear stats in display order. `ref` is one "good roll" at Tier 1, used to compare unlike stats. */
const GEAR_STATS = [
  { id: 'atk', label: 'ATK', ref: 12 },
  { id: 'hp', label: 'HP', ref: 45 },
  { id: 'def', label: 'DEF', ref: 12 },
  { id: 'spd', label: 'SPD', ref: 9 },
  { id: 'crit', label: 'Crit', ref: 0.08, pct: true },
  { id: 'healPct', label: 'Healing', ref: 0.2, pct: true },
  { id: 'shieldPct', label: 'Shields', ref: 0.2, pct: true },
  { id: 'reactionPct', label: 'Reaction', ref: 0.2, pct: true },
];
const ROLE_WEIGHTS = {
  tank: { hp: 1, def: 1.1, shieldPct: 0.8, atk: 0.35, spd: 0.2 },
  healer: { healPct: 1.3, hp: 0.6, shieldPct: 0.6, spd: 0.6, atk: 0.35, def: 0.4 },
  carry: { atk: 1.2, crit: 0.9, reactionPct: 0.7, spd: 0.5, hp: 0.25, def: 0.2 },
  support: { spd: 1.1, atk: 0.7, hp: 0.4, def: 0.4, crit: 0.4, healPct: 0.3, shieldPct: 0.4 },
};
const GEAR_SORTS = [
  { id: 'fit', label: 'Best fit' },
  { id: 'atk', label: 'ATK' },
  { id: 'hp', label: 'HP' },
  { id: 'def', label: 'DEF' },
  { id: 'spd', label: 'SPD' },
];

/**
 * What each enemy mechanic does and which skills answer it, best first. A squad's own name and tip
 * win over the text here; the skills back up whatever its tip already names.
 */
const MECHANICS = {
  stone_shell: {
    name: 'Stone Shell',
    effect: 'Raises a Shell every 2 turns that shrugs off normal hits',
    counter: 'shatter it with Crag Breaker (4×) or crack it with Wind (1.5×)',
    skills: ['crag_breaker', 'gale_slash', 'updraft_gust', 'cyclone_rend', 'sky_flurry', 'shatter_nova'],
  },
  tide_mend: {
    name: 'Tide Mend',
    effect: 'Heals its squad every 2 turns',
    counter: 'reach the back row and burst the healer first',
    skills: ['tide_lance', 'tidal_surge', 'cinder_pierce', 'riptide_pull', 'cyclone_rend'],
  },
  ember_thorns: {
    name: 'Ember Thorns',
    effect: 'Burns melee attackers and resists melee hits',
    counter: 'stay ranged (+20% damage) and keep heals ready',
    skills: ['tide_lance', 'aether_pulse', 'tidal_surge', 'flame_sweep'],
  },
  gale_tempo: {
    name: 'Gale Tempo',
    effect: 'Gains Speed every cycle',
    counter: 'Taunt, hit the whole row and push its turns back',
    skills: ['frost_shackle', 'quake_slam', 'updraft_gust', 'sky_flurry', 'bulwark_stance'],
  },
  prism_shift: {
    name: 'Prism Shift',
    effect: 'Changes element every 2 turns',
    counter: 'carry several elements and check its color before you swing',
    skills: ['tide_lance', 'ember_bolt', 'gale_slash', 'quake_slam'],
  },
  frost_lock: {
    name: 'Frost Lock',
    effect: 'Its hits drain 16% of a hero\'s Turn Gauge',
    counter: 'any Fire hit or Cleanse shatters the frost for 2 turns and gives +20% Turn Gauge',
    skills: ['flame_sweep', 'ember_bolt', 'cinder_pierce', 'spring_mend', 'soothing_rain', 'null_barrier'],
  },
  mirror_counter: {
    name: 'Mirror Counter',
    effect: 'Raises a Mirror every 2 turns that strikes back at single-target hits',
    counter: 'break it safely with row, all-enemy or Pierce skills, Crag Breaker or a Cleanse',
    skills: ['flame_sweep', 'tidal_surge', 'quake_slam', 'cinder_pierce', 'crag_breaker', 'spring_mend'],
  },
  linked_twins: {
    name: 'Linked Twins',
    effect: 'A fallen twin revives at 35% HP after 2 turns while the other still stands',
    counter: 'wear both down together with row and all-enemy skills, then finish them back to back',
    skills: ['flame_sweep', 'tidal_surge', 'quake_slam', 'inferno_nova', 'tidal_detonate'],
  },
  focus_siphon: {
    name: 'Focus Siphon',
    effect: 'Steals 1 Focus each turn and gains +12% ATK per stack, up to 3',
    counter: 'spend Focus before it acts, and push its turns back',
    skills: ['frost_shackle', 'updraft_gust', 'quake_slam', 'sky_flurry'],
  },
  telegraphed_overdrive: {
    name: 'Overdrive',
    effect: 'Charges every 3rd turn, then blasts your whole squad',
    counter: 'interrupt the charge with a Reaction, Pushback or Crag Breaker',
    skills: ['frost_shackle', 'quake_slam', 'updraft_gust', 'sky_flurry', 'crag_breaker'],
  },
};
const MAX_COUNTER_SKILLS = 4;

/** Dragging: pointer distance from the list edge that scrolls it, and speed in px per 60Hz frame. */
const EDGE_ZONE = 56;
const EDGE_SPEED = { min: 4, max: 12 };
const TOUCH_HOLD_MS = 170;

function svgIcon(body) {
  return `<svg class="ui-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const ICONS = {
  sword: svgIcon('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/>'),
  shield: svgIcon('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  scroll: svgIcon('<path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M10 8h6"/><path d="M10 12h6"/>'),
  bed: svgIcon('<path d="M2 18v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5"/><path d="M2 15h20"/><path d="M4 11V7a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v4"/><path d="M2 18v2"/><path d="M22 18v2"/>'),
  tome: svgIcon('<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>'),
  crystal: svgIcon('<polygon points="12 2 19 9 12 22 5 9 12 2"/><path d="M5 9h14"/>'),
  town: svgIcon('<path d="M3 21h18"/><path d="M5 21V9"/><path d="M19 21V9"/><path d="M9 21v-6h6v6"/><path d="M2 9l10-6 10 6z"/>'),
  target: svgIcon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>'),
  lock: svgIcon('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  heart: svgIcon('<path d="M19 14c1.5-1.5 3-3.4 3-5.6A5.4 5.4 0 0 0 16.5 3c-1.8 0-3.3.9-4.5 2.2C10.8 3.9 9.3 3 7.5 3A5.4 5.4 0 0 0 2 8.4c0 2.2 1.5 4.1 3 5.6l7 7z"/>'),
  close: svgIcon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  up: svgIcon('<path d="m6 15 6-6 6 6"/>'),
  users: svgIcon('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  sliders: svgIcon('<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/>'),
  grip: '<svg class="ui-icon grip-icon" width="12" height="14" viewBox="0 0 12 14" fill="currentColor" aria-hidden="true"><circle cx="3.5" cy="3" r="1.25"/><circle cx="8.5" cy="3" r="1.25"/><circle cx="3.5" cy="7" r="1.25"/><circle cx="8.5" cy="7" r="1.25"/><circle cx="3.5" cy="11" r="1.25"/><circle cx="8.5" cy="11" r="1.25"/></svg>',
  check: svgIcon('<path d="M20 6 9 17l-5-5"/>'),
  map: svgIcon('<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5"/><path d="M15 6.5V20"/>'),
  chest: svgIcon('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 12h18"/><path d="M12 10.5v4"/>'),
  book: svgIcon('<path d="M4 19.5V5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-1.5zm0 0A2 2 0 0 1 6 17h14"/>'),
  save: svgIcon('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>'),
};

const CLOSE_BUTTON = `<button class="btn-close" id="modalClose" aria-label="Close">${ICONS.close}</button>`;

function esc(text) {
  return String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** 9,850 in full, then 124.5k and 1.24M so chips keep their width late in the game. */
function num(val) {
  const n = Math.round(val || 0);
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e5) return `${(n / 1e3).toFixed(1)}k`;
  return n.toLocaleString('en-US');
}

function pct(val) {
  return `${Math.round((val || 0) * 100)}%`;
}

function barPct(part, whole) {
  return Math.max(0, Math.min(100, Math.round((part / Math.max(1, whole)) * 100)));
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function listNames(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function hpBarColor(p) {
  if (p > 0.5) return '#22c55e';
  if (p > 0.25) return '#f59e0b';
  return '#ef4444';
}

function hpFraction(inst) {
  return Math.max(0, Math.min(1, inst.hpPct ?? 1));
}

function hpPercent(inst) {
  return Math.round(hpFraction(inst) * 100);
}

function hpBar(inst) {
  return `<div class="mini-hp"><div style="width:${hpPercent(inst)}%;background:${hpBarColor(hpFraction(inst))}"></div></div>`;
}

function progBar(part, whole, cls = '') {
  return `<div class="prog-bar"><div class="prog-fill ${cls}" style="width:${barPct(part, whole)}%"></div></div>`;
}

function elBadge(elId) {
  const el = ELEMENTS[elId] || ELEMENTS.aether;
  return `<span class="el-badge" style="background:${el.bg};color:${el.color}">${el.name}</span>`;
}

function elDot(elId) {
  const el = ELEMENTS[elId] || ELEMENTS.aether;
  return `<span class="el-dot" style="background:${el.color}" title="${el.name}"></span>`;
}

function skillTags(sk, heroElement = null) {
  return `
    ${sk.element === heroElement ? '<span class="affinity-tag" title="Matches this hero\'s element">+15%</span>' : ''}
    ${sk.cooldown > 0 ? `<span class="cost-tag cd-tag">CD ${sk.cooldown}t</span>` : ''}
    <span class="cost-tag ${sk.cost === 0 ? 'free' : ''}">${sk.cost === 0 ? `+${sk.focusGain || 1} FOC` : `${sk.cost} FOC`}</span>
  `;
}

// === CURRENCY AND COSTS ===

function currencyChip(key, amount, opts = {}) {
  const c = CURRENCIES[key];
  if (!c) return '';
  const label = opts.full ? `${num(amount)} ${c.name}` : `${num(amount)}${c.short}`;
  return `<span class="cur-val cur-${key} ${opts.dim ? 'is-short' : ''}" title="${c.name}"><span class="cur-dot"></span>${label}</span>`;
}

function costKeys(cost) {
  return CURRENCY_ORDER.filter(k => (cost?.[k] || 0) > 0);
}

/** Currencies the player is short of are dimmed when `state` is passed. */
function costHtml(cost, state = null) {
  return costKeys(cost)
    .map(k => currencyChip(k, cost[k], { dim: state ? (state[k] || 0) < cost[k] : false }))
    .join('');
}

const MAT_SHORT = {
  stone_core: 'Stone',
  tide_pearl: 'Pearl',
  ember_shard: 'Ember',
  gale_plume: 'Plume',
  aether_dust: 'Dust',
  prism_core: 'Prism',
  apex_sigil: 'Sigil',
};

function matCostHtml(mats, state) {
  return Object.entries(mats || {}).map(([m, q]) => {
    const short = (state.materials[m] || 0) < q;
    const label = MAT_SHORT[m] || MATERIALS[m]?.name || m;
    return `<span class="mat-val ${short ? 'is-short' : ''}" title="${MATERIALS[m]?.name || m}"><span class="dot" style="background:${MATERIALS[m]?.color || '#fff'}"></span>${q} ${label}</span>`;
  }).join('');
}

function costAriaLabel(cost, mats = {}) {
  return [
    ...costKeys(cost).map(k => `${cost[k]} ${CURRENCIES[k].name}`),
    ...Object.entries(mats).map(([m, q]) => `${q} ${MATERIALS[m]?.name || m}`),
  ].join(', ');
}

function walletHtml(state) {
  return CURRENCY_ORDER.map(k => currencyChip(k, state[k] || 0)).join('');
}

function buyButton(state, attr, label, cost, extra = '') {
  const affordable = canAfford(state, cost);
  return `<button class="btn-buy btn-sm" ${attr} aria-label="${label} for ${costAriaLabel(cost)}" title="${affordable ? '' : missingCostReason(state, cost)}" ${affordable ? '' : 'disabled'}>${extra}${costHtml(cost, state)}</button>`;
}

function rewardChips(rewards = {}, mats = rewards?.mats) {
  const currencies = costKeys(rewards)
    .map(k => `<span class="reward">${currencyChip(k, rewards[k], { full: true })}</span>`)
    .join('');
  const materials = Object.entries(mats || {}).map(([m, q]) => `
    <span class="reward"><span class="dot" style="background:${MATERIALS[m]?.color || '#fff'}"></span>${q} ${MATERIALS[m]?.name || m}</span>
  `).join('');
  return `${currencies}${materials}`;
}

/** Everything a quest or chest can pay: hero, gear, tome, currencies and materials. */
function lootChips(r = {}) {
  const hero = CHAR_BY_ID[r.unlockChar];
  return `
    ${hero ? `<span class="reward">${renderAvatar(hero, 1, 26)}${hero.name} joins</span>` : ''}
    ${r.equip ? `<span class="reward">${ICONS.shield}${formatEquipmentRef(r.equip)}</span>` : ''}
    ${r.tome ? `<span class="reward">${ICONS.tome}${SKILLS[r.tome]?.name || r.tome}</span>` : ''}
    ${rewardChips(r)}
  `;
}

// === BATTLE RULES ===

/** Name, effect and color of a regional battle rule given as an id or a full object, or null. */
export function battleModifierInfo(mod) {
  if (!mod) return null;
  const own = typeof mod === 'string' ? { id: mod } : mod;
  const known = BATTLE_MODIFIERS[own.id] || {};
  const name = own.name || known.name;
  if (!name) return null;
  return { name, desc: own.desc || known.desc || '', color: own.color || known.color || '#94a3b8' };
}

const PRACTICE_TAG = '<span class="practice-pill">PRACTICE</span>';

// === GEAR ===

function gearOwner(state, uid) {
  return Object.values(state.roster).find(r => r.unlocked && GEAR_SLOTS.some(s => r.equip[s.id] === uid)) || null;
}

function formatStat(stat, val, signed = true) {
  const text = stat.pct ? `${Math.round(Math.abs(val) * 100)}%` : num(Math.abs(val));
  return `${val < 0 ? '−' : signed ? '+' : ''}${text} ${stat.label}`;
}

function gearStatsText(stats) {
  return GEAR_STATS.filter(s => stats[s.id]).map(s => formatStat(s, stats[s.id])).join(', ');
}

/** "+18 ATK −4 DEF": what changes if these stats replace the ones being worn. */
function gearDeltas(stats, worn) {
  const deltas = GEAR_STATS
    .map(s => ({ s, d: (stats[s.id] || 0) - (worn[s.id] || 0) }))
    .filter(({ s, d }) => Math.abs(d) >= (s.pct ? 0.005 : 0.5));
  if (!deltas.length) return '<span class="delta">Same stats</span>';
  return deltas.map(({ s, d }) => `<span class="delta ${d > 0 ? 'up' : 'down'}">${formatStat(s, d)}</span>`).join('');
}

function gearFit(stats, role) {
  const weights = ROLE_WEIGHTS[role] || ROLE_WEIGHTS.support;
  return GEAR_STATS.reduce((sum, s) => sum + ((stats[s.id] || 0) / s.ref) * (weights[s.id] || 0), 0);
}

function gearName(item) {
  const name = EQUIPMENT[item.equipId]?.name || item.equipId;
  const rank = Math.max(1, Math.min(MAX_GEAR_RANK, Number(item.rank) || 1));
  return `${name} <span class="temper-lv">R${rank}</span>`;
}

function gearRankPips(rank) {
  const r = Math.max(1, Math.min(MAX_GEAR_RANK, Number(rank) || 1));
  return `<span class="upg-pips" aria-label="Rank ${r} of ${MAX_GEAR_RANK}">${Array.from({ length: MAX_GEAR_RANK }, (_, i) => `<span class="upg-pip ${i < r ? 'on' : ''}"></span>`).join('')}</span>`;
}

function setTag(eq) {
  const set = GEAR_SETS[eq.setId];
  return set ? `<span class="set-tag" title="${set.name} set"><span class="dot" style="background:${set.color}"></span>${set.name}</span>` : '';
}

function gearTags(eq) {
  return `<span class="tier-mini">${ROLE_LABEL[eq.role] || ''}</span>${setTag(eq)}`;
}

function hasForge(state) {
  return !!state.unlockedSystems?.resonanceForge;
}

function isMapUnlocked(state, mapId) {
  return state.unlockedMaps.includes(mapId);
}

/** Rank 1 templates are cheap to recraft, so only upgraded (Rank 2+) pieces ask before selling. */
function sellNeedsConfirm(item) {
  return (Number(item.rank) || 1) > 1;
}

function sellPrice(item) {
  return getGearSellValue(item);
}

function pills(group, options, current, label) {
  return `
    <div class="pills" role="group" aria-label="${label}">
      ${options.map(o => `<button class="pill ${o.id === current ? 'on' : ''}" data-filter="${group}:${o.id}" aria-pressed="${o.id === current}">${o.label}</button>`).join('')}
    </div>
  `;
}

// === AVATARS ===

function inferShapeForElement(element) {
  if (element === 'earth') return 'bulwark';
  if (element === 'wind') return 'winged';
  if (element === 'fire') return 'flame';
  if (element === 'prism') return 'prism';
  if (element === 'aether') return 'aether';
  return 'mystic';
}

function getCachedAvatar(unitDef, tier = 1, size = 64, opts = null) {
  if (!unitDef) return '';
  const shape = unitDef.shape || inferShapeForElement(unitDef.element);
  const key = `${unitDef.id || unitDef.name}_${unitDef.side || 'ally'}_${unitDef.isBoss ? 'boss' : 'std'}_${unitDef.name || ''}_${unitDef.element}_${shape}_${tier}_${size}_${opts?.silhouette ? 'sil' : 'full'}`;
  if (avatarCache.has(key)) return avatarCache.get(key);
  let url = '';
  try {
    if (typeof renderCharacterAvatarDataUrl === 'function') {
      url = renderCharacterAvatarDataUrl({ ...unitDef, shape }, tier, size, opts || undefined) || '';
    }
  } catch {
    url = '';
  }
  if (url) avatarCache.set(key, url);
  return url;
}

const AVATAR_CLASS = { 26: 'avatar-xs', 32: 'avatar-32', 36: 'avatar-sm', 44: 'avatar-md', 56: 'avatar-lg' };

function renderAvatar(unitDef, tier = 1, size = 36, opts = null) {
  const el = ELEMENTS[unitDef?.element] || ELEMENTS.aether;
  const cls = AVATAR_CLASS[size] || 'avatar-sm';
  const url = getCachedAvatar(unitDef, tier, size * 2, opts);
  if (url) {
    return `<img class="avatar-thumb ${cls}" src="${url}" alt="" width="${size}" height="${size}" draggable="false" />`;
  }
  const initial = (unitDef?.name || '?').slice(0, 1).toUpperCase();
  return `<span class="avatar-thumb ${cls}" style="background:${el.bg};color:${el.color}">${initial}</span>`;
}

function unlockHint(c) {
  return `Map ${getMap(c.unlockMap).index}: ${c.unlockHint || 'Story quest'}`;
}

/** The one or two core elements that hit this squad hardest. */
function bestElementsAgainst(units = []) {
  return CORE_ELEMENTS.map(el => {
    let weak = 0;
    let resisted = 0;
    for (const u of units) {
      const m = getElementMultiplier(el, u.element);
      if (m > 1) weak += 1;
      else if (m < 1) resisted += 1;
    }
    return { el, weak, score: weak * 2 - resisted };
  }).filter(x => x.weak > 0)
    .sort((a, b) => b.score - a.score || b.weak - a.weak)
    .slice(0, 2)
    .map(x => x.el);
}

function hasZeroFocusSkill(skillIds) {
  return skillIds.some(id => id && SKILLS[id] && SKILLS[id].cost === 0 && !SKILLS[id].cooldown);
}

function hasUnseenSkills(inst) {
  return Array.isArray(inst?.unseenSkills) && inst.unseenSkills.length > 0;
}

function isSkillUnseen(inst, sk, extraSet = null) {
  if (!sk) return false;
  if (extraSet && (extraSet.has(sk.id) || extraSet.has(sk.name))) return true;
  if (!Array.isArray(inst?.unseenSkills) || !inst.unseenSkills.length) return false;
  return inst.unseenSkills.includes(sk.id) || inst.unseenSkills.includes(sk.name);
}

function findMentionedSkills(tip) {
  if (!tip) return [];
  const matches = [];
  for (const sk of Object.values(SKILLS)) {
    if (!sk?.name || sk.name.length < 4) continue;
    const escaped = sk.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(tip)) {
      matches.push(sk);
    }
  }
  return matches;
}

/** Heroes at their Tier's level cap earn no more XP until they Ascend. */
function atLevelCap(inst) {
  return inst.level >= getTierLevelCap(inst.tier);
}

function readyQuests(state) {
  return QUESTS.filter(q => isMapUnlocked(state, q.mapId) && getQuestProgress(state, q).ready);
}

function readyBounties(state) {
  return ensureBounties(state).filter(b => b.progress >= b.target).length;
}

function buttonSelector(el) {
  if (el.id) return `#${CSS.escape(el.id)}`;
  const attr = [...el.attributes].find(a => a.name.startsWith('data-'));
  return attr ? `[${attr.name}="${CSS.escape(attr.value)}"]` : null;
}

export class ModalManager {
  constructor(rootEl, getState, onStateChanged, toast, callbacks = {}) {
    this.root = rootEl;
    this.getState = getState;
    this.onStateChanged = onStateChanged;
    this.toast = toast;
    this.callbacks = callbacks || {};
    this.activeModal = null;
    this.mountedView = null;
    this.selectedCharId = 'lyra';
    this.squadTab = 'formation'; // 'formation' | 'build'
    this.townTab = 'quests'; // 'quests' | 'gear' | 'tomes' | 'mats' | 'upgrades'
    this.guideTab = 'guide'; // 'guide' | 'save' | 'playtest'
    this.playtestMult = 1; // 1 | 10 (temporary playtest tab multiplier)
    this.worldUi = {}; // World Map: { actTab, selectedMapId }
    this.previewPractice = false;
    this.legacyPrompt = null;
    this.loadoutSlot = 0;
    this.filters = {
      gearView: 'buy', gearRole: 'all', gearSlot: 'all', bagSlot: 'all',
      gearSort: 'fit', tomeElement: 'all', tomeDiscipline: 'all', matQty: '1',
    };
    this.otherQuestIds = null;
    this.pickingSkillSlot = null;
    this.pickingGearSlot = null;
    this.armedSell = null;
    this.onDismissCallback = null;
    this._dragCleanup = null;
    this._dragging = false;
    this._ignoreClickUntil = 0;
    this._lastTileTap = { id: null, at: 0 };
    this._viewedBuildCharId = null;
    this._pickerNewSkills = null;

    if (this.root) {
      this.root.addEventListener('click', (e) => {
        // Letting go of a dragged hero over the backdrop is not a click on it
        if (performance.now() < this._ignoreClickUntil) return;
        if (e.target === this.root && this.activeModal && !['summary', 'legacy'].includes(this.activeModal)) {
          sfx.tap();
          this.close();
        }
      });
      // iOS only lets a page stop native scrolling from a listener that existed before the touch
      this.root.addEventListener('touchmove', (e) => {
        if (this._dragging && e.cancelable) e.preventDefault();
      }, { passive: false });
      // Typing a loadout name or save code must not trigger game shortcuts
      this.root.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' && e.target.matches?.('input, textarea')) e.stopPropagation();
      });
      // Escape backs out of a picker before it closes the whole window
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.activeModal === 'squad' && this._isPicking()) {
          e.stopPropagation();
          this._stopPicking();
          this.render();
        }
      }, true);
    }
  }

  _isPicking() {
    return this.pickingSkillSlot !== null || this.pickingGearSlot !== null;
  }

  _stopPicking() {
    this.pickingSkillSlot = null;
    this.pickingGearSlot = null;
    this._pickerNewSkills = null;
  }

  _clearUnseenForChar(state, charId) {
    if (!state || !charId) return false;
    const inst = state.roster?.[charId];
    if (Array.isArray(inst?.unseenSkills) && inst.unseenSkills.length > 0) {
      inst.unseenSkills = [];
      saveState(state);
      return true;
    }
    return false;
  }

  _clearActiveDrag() {
    if (typeof this._dragCleanup === 'function') {
      this._dragCleanup();
      this._dragCleanup = null;
    }
  }

  close() {
    this._clearActiveDrag();
    if (this._viewedBuildCharId) {
      this._clearUnseenForChar(this.getState(), this._viewedBuildCharId);
      this._viewedBuildCharId = null;
    }
    const dismiss = this.onDismissCallback;
    this.activeModal = null;
    this.mountedView = null;
    this._stopPicking();
    this.onDismissCallback = null;
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
    if (typeof dismiss === 'function') dismiss();
    this.onStateChanged();
  }

  /** Escape: closes the window, except where leaving has to go through one of its buttons. */
  dismiss() {
    if (this.activeModal === 'legacy') return;
    if (this.activeModal === 'summary') this._leaveSummary(this.onSummaryContinue);
    else this.close();
  }

  isOpen() {
    return !!this.activeModal;
  }

  openSquad(charId, onDismiss = null) {
    if (charId) {
      this.selectedCharId = charId;
      this.squadTab = 'build';
    } else {
      this.squadTab = 'formation';
    }
    this.activeModal = 'squad';
    this._stopPicking();
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openTown(tab = 'quests', onDismiss = null) {
    this.townTab = ['quests', 'gear', 'tomes', 'mats', 'upgrades'].includes(tab) ? tab : 'quests';
    this.otherQuestIds = null;
    this.activeModal = 'town';
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openAtlas(onDismiss = null) {
    this.worldUi = {}; // opens on the player's own act and map
    this.activeModal = 'atlas';
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openGlobals(onDismiss = null) {
    this.activeModal = 'globals';
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openGuide(onDismiss = null) {
    this.guideTab = 'guide';
    this.activeModal = 'guide';
    this.onDismissCallback = onDismiss;
    this.render();
  }

  openEncounterPreview(squadDef, onFight, onDismiss = null, { practice = false, onAutoSpar = null } = {}) {
    this.activeModal = 'encounter';
    this.previewSquad = squadDef;
    this.previewPractice = practice;
    this.onFightCallback = onFight;
    this.onAutoSparCallback = onAutoSpar;
    this.onDismissCallback = onDismiss;
    this.render();
  }

  /**
   * `onRematch` runs Spar Again after a win and Try Again after a defeat. `onChangeLoadout` runs
   * Change Loadout after a defeat, and is expected to lead back to the same fight. `onAutoSpar`
   * launches repeating 3× Auto-Spar after a victory.
   */
  openBattleSummary(summary, onContinue, onRematch = null, onChangeLoadout = null, onAutoSpar = null) {
    this.activeModal = 'summary';
    this.battleSummary = summary;
    this.onSummaryContinue = onContinue;
    this.onRematch = onRematch;
    this.onChangeLoadout = onChangeLoadout;
    this.onSummaryAutoSpar = onAutoSpar;
    this.onDismissCallback = null;
    this.render();
  }

  /** One-time choice for saves made before the overhaul. It stays up until the player picks. */
  openLegacyPrompt() {
    this.legacyPrompt = { code: exportSaveString(this.getState()), copyFailed: false, busy: false };
    this.activeModal = 'legacy';
    this.onDismissCallback = null;
    this.render();
  }

  /** Opens the Aether Spire (Infinite Convergence Tower) modal on Map 20. */
  openTower(onStartFloor, floor = null, onDismiss = null) {
    const state = this.getState();
    const highest = Math.max(0, Number(state.tower?.highestFloor) || 0);
    const chosen = floor != null ? Math.max(1, Math.floor(Number(floor) || 1)) : Math.min(TOWER_MAX_DESIGNED_FLOOR, highest + 1);
    this.towerFloor = chosen;
    this.onStartTowerFloor = onStartFloor;
    this.onDismissCallback = onDismiss;
    this.activeModal = 'tower';
    this.render();
  }

  render({ armedSell = null } = {}) {
    this._clearActiveDrag();
    this.armedSell = armedSell;
    if (!this.activeModal) {
      this.mountedView = null;
      this.root.classList.add('hidden');
      this.root.innerHTML = '';
      return;
    }
    this.root.classList.remove('hidden');

    if (this.activeModal === 'squad') this.renderSquadModal();
    else if (this.activeModal === 'town') this.renderTownModal();
    else if (this.activeModal === 'atlas') this.renderAtlasModal();
    else if (this.activeModal === 'globals') this.renderGlobalsModal();
    else if (this.activeModal === 'guide') this.renderGuideModal();
    else if (this.activeModal === 'encounter') this.renderEncounterModal();
    else if (this.activeModal === 'tower') this.renderTowerModal();
    else if (this.activeModal === 'summary') this.renderSummaryModal();
    else if (this.activeModal === 'legacy') this.renderLegacyModal();
  }

  /**
   * Swaps in new markup. Re-rendering the same view keeps every [data-scroll]
   * position and the focused button, and skips the fade, so a click never makes
   * the window jump or flash.
   */
  mount(html) {
    this._clearActiveDrag();
    const sameView = this.mountedView === this.activeModal;
    const scroll = {};
    let focusSel = null;
    if (sameView) {
      this.root.querySelectorAll('[data-scroll]').forEach(el => {
        scroll[el.dataset.scroll] = [el.scrollTop, el.scrollLeft];
      });
      const active = document.activeElement;
      if (active?.tagName === 'BUTTON' && this.root.contains(active)) focusSel = buttonSelector(active);
    }

    this.root.classList.toggle('is-entering', !sameView);
    this.root.innerHTML = html;
    this.mountedView = this.activeModal;

    this.root.querySelectorAll('[data-scroll]').forEach(el => {
      const pos = scroll[el.dataset.scroll];
      if (pos) [el.scrollTop, el.scrollLeft] = pos;
    });
    if (!sameView) this.root.querySelector('.roster-item.selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (focusSel) this.root.querySelector(focusSel)?.focus({ preventScroll: true });

    this.on('#modalClose', () => this.close());
  }

  /** Binds a click handler to every match inside the modal. */
  /** Binds a click handler to every match inside the modal. */
  on(selector, handler) {
    this.root.querySelectorAll(selector).forEach(el => {
      el.onclick = () => handler(el);
    });
  }

  /** Shared [data-filter="group:value"] pills. */
  wireFilters() {
    this.on('[data-filter]', (el) => {
      const [group, value] = el.dataset.filter.split(':');
      if (this.filters[group] === value) return;
      sfx.tap();
      this.filters[group] = value;
      this.render();
    });
  }

  /** Refreshes the game bars and this window after an engine call, which has already saved. */
  _changed() {
    this.onStateChanged();
    this.render();
  }

  tabBar(tabs, current, attr) {
    return `
      <div class="tab-bar" role="tablist">
        ${tabs.map(t => `
          <button class="tab-btn ${current === t.id ? 'active' : ''}" role="tab" aria-selected="${current === t.id}" data-${attr}="${t.id}">
            <span class="tab-ico">${t.icon}</span>
            <span>${t.label}</span>
            ${t.badge > 0 ? `<span class="notif-dot">${t.badge}</span>` : ''}
          </button>
        `).join('')}
      </div>
    `;
  }

  // === WORLD MAP ===

  renderAtlasModal() {
    const state = this.getState();
    const open = MAPS.filter(m => isMapUnlocked(state, m.id)).length;
    injectWorldMapStyles();

    this.mount(`
      <div class="modal-card modal-worldmap" role="dialog" aria-modal="true" aria-label="World Map">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>World Map</span></h2>
            <div class="modal-sub">${open >= MAPS.length
              ? `All ${MAPS.length} maps open · Select any region to travel`
              : `${open} of ${MAPS.length} maps open · Complete Story quests to unlock the next`}</div>
          </div>
          <div class="modal-head-actions">
            <button class="btn-ghost btn-sm" id="btnAtlasHub" title="Return to Sanctuary Hub (H)">Sanctuary</button>
            ${CLOSE_BUTTON}
          </div>
        </div>
        <div class="modal-body wm-body" data-scroll="worldmap">${renderWorldMapMarkup(state, this.worldUi)}</div>
      </div>
    `);

    this.on('#btnAtlasHub', () => {
      sfx.tap();
      this.close();
      this.callbacks?.onOpenHub?.();
    });

    mountWorldMap(this.root.querySelector('.wm-body'), state, this.worldUi, {
      onTravel: (mapId) => {
        sfx.tap();
        // The game travels, closes this window and shows the toast
        this.callbacks?.onTravelMap?.(mapId);
      },
      onClaimExploration: (mapId) => this._claimExploration(state, mapId),
      onSelectMap: (mapId) => {
        sfx.tap();
        this.worldUi.selectedMapId = mapId;
      },
      onSwitchAct: (actNum) => {
        sfx.tap();
        this.worldUi.actTab = actNum;
      },
    });
  }

  _claimExploration(state, mapId) {
    const res = claimMapExplorationBonus(state, mapId);
    if (!res.ok) {
      this.toast(res.reason || 'Keep exploring this map first', '#f59e0b');
      return;
    }
    sfx.rankUp();
    this.toast(`${getMap(mapId).name} exploration bonus claimed`, '#f59e0b');
    this._changed();
  }

  // === SQUAD (TEAM SETUP + HERO BUILD) ===

  renderSquadModal() {
    const state = this.getState();
    const activeIds = getActivePartyIds(state);
    if (!state.roster[this.selectedCharId]?.unlocked) {
      this.selectedCharId = activeIds[0] || 'lyra';
    }
    const ch = CHAR_BY_ID[this.selectedCharId];
    const inst = state.roster[ch.id];
    const unlocked = CHARACTERS.filter(c => state.roster[c.id]?.unlocked);
    const readyAscendCount = unlocked.filter(c => canRankUp(state, c.id).ok).length;
    const unseenHeroCount = unlocked.filter(c => hasUnseenSkills(state.roster[c.id])).length;

    const tabs = [
      { id: 'formation', icon: ICONS.users, label: 'Team Setup' },
      { id: 'build', icon: ICONS.sliders, label: 'Hero Build', badge: readyAscendCount + unseenHeroCount },
    ];

    const bodyHtml = this.squadTab === 'formation'
      ? this.renderFormationBody(state, ch, inst, unlocked, activeIds)
      : this.renderBuildBody(state, ch, inst, unlocked, activeIds);

    this.mount(`
      <div class="modal-card wide tall" role="dialog" aria-modal="true" aria-label="Squad">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>Squad</span></h2>
            <div class="modal-sub">${activeIds.length}/5 active · ${unlocked.length}/${CHARACTERS.length} heroes</div>
          </div>
          <div class="wallet-inline">${walletHtml(state)}</div>
          ${CLOSE_BUTTON}
        </div>
        ${this.tabBar(tabs, this.squadTab, 'squad-tab')}
        ${bodyHtml}
      </div>
    `);

    this.on('[data-squad-tab]', (el) => {
      sfx.tap();
      if (this.squadTab === 'build' && el.dataset.squadTab !== 'build' && this._viewedBuildCharId) {
        this._clearUnseenForChar(state, this._viewedBuildCharId);
        this._viewedBuildCharId = null;
      }
      this.squadTab = el.dataset.squadTab;
      this._stopPicking();
      this.render();
    });

    if (this.squadTab === 'formation') {
      this.wireFormationModal(state, ch);
    } else {
      this.wireSquadModal(state, ch, inst);
    }
  }

  /** True when the squad, skills, gear and stances already equal this saved loadout. */
  _loadoutIsActive(state, slot) {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    if (!same(slot.party?.front, state.party.front) || !same(slot.party?.back, state.party.back)) return false;
    return getActivePartyIds(state).every(id => {
      const saved = slot.builds?.[id];
      const inst = state.roster[id];
      return !saved || (
        same(saved.equippedSkills, inst.equippedSkills)
        && GEAR_SLOTS.every(s => (saved.equip?.[s.id] || null) === (inst.equip[s.id] || null))
        && (saved.aiStance || 'balanced') === (inst.aiStance || 'balanced')
      );
    });
  }

  _applyLoadout(state, idx) {
    const res = applyLoadout(state, idx);
    if (!res.ok) {
      this.toast(res.reason || 'Could not apply that loadout', '#f59e0b');
      return;
    }
    sfx.pickup();
    this.toast(`${res.name || `Loadout ${idx + 1}`} applied`, '#38bdf8');
    this._changed();
  }

  loadoutBar(state) {
    const slots = Array.from({ length: LOADOUT_SLOTS }, (_, i) => state.loadouts?.[i] || null);
    const picked = slots[this.loadoutSlot];
    const pickedActive = picked && this._loadoutIsActive(state, picked);
    const defaultName = `Loadout ${this.loadoutSlot + 1}`;
    return `
      <div class="loadouts">
        <div class="loadout-slots" role="group" aria-label="Saved loadouts">
          ${slots.map((slot, i) => {
            const active = slot && this._loadoutIsActive(state, slot);
            return `
              <div class="loadout-cell ${i === this.loadoutSlot ? 'selected' : ''} ${slot ? '' : 'is-empty'} ${active ? 'is-active' : ''}">
                <button class="loadout-name" data-loadout-select="${i}" aria-pressed="${i === this.loadoutSlot}" aria-label="Loadout ${i + 1}${slot ? `, ${esc(slot.name)}` : ', empty'}">
                  <span class="loadout-num">${i + 1}</span><span class="loadout-label">${slot ? esc(slot.name) : 'Empty'}</span>
                </button>
                ${slot
                  ? `<button class="loadout-go" data-loadout-apply="${i}" ${active ? 'disabled' : ''}>${active ? 'Active' : 'Apply'}</button>`
                  : `<button class="loadout-go" data-loadout-save="${i}">Save</button>`}
              </div>
            `;
          }).join('')}
        </div>
        <div class="loadout-edit">
          <span class="section-note">Slot ${this.loadoutSlot + 1} keeps your team, skills, gear and stances.</span>
          <input id="loadoutName" type="text" maxlength="16" autocomplete="off" spellcheck="false" aria-label="Name for loadout ${this.loadoutSlot + 1}" placeholder="${defaultName}" value="${esc(picked?.name || '')}" />
          ${picked && !pickedActive ? `<button class="btn-ghost btn-sm loadout-mobile-apply" data-loadout-apply="${this.loadoutSlot}">Apply</button>` : ''}
          <button class="btn-ghost btn-sm" id="btnLoadoutSave" title="Stores your current team, skills, gear and stances in slot ${this.loadoutSlot + 1}"><span class="loadout-save-full">${picked ? 'Overwrite' : 'Save team'}</span><span class="loadout-save-short">Save</span></button>
          <button class="btn-ghost btn-sm" id="btnLoadoutClear" ${picked ? '' : 'disabled'}>Clear</button>
        </div>
      </div>
    `;
  }

  wireLoadouts(state) {
    const input = this.root.querySelector('#loadoutName');
    const save = (idx, name) => {
      const label = (name || '').trim() || state.loadouts?.[idx]?.name || `Loadout ${idx + 1}`;
      const res = saveLoadout(state, idx, label);
      if (!res.ok) {
        this.toast(res.reason || 'Could not save that loadout', '#f59e0b');
        return;
      }
      sfx.pickup();
      this.loadoutSlot = idx;
      this.toast(`Saved to slot ${idx + 1}: ${label}`, '#38bdf8');
      this._changed();
    };
    this.on('[data-loadout-select]', (el) => {
      sfx.tap();
      this.loadoutSlot = Number(el.dataset.loadoutSelect);
      this.render();
    });
    this.on('[data-loadout-apply]', (el) => {
      this.loadoutSlot = Number(el.dataset.loadoutApply);
      this._applyLoadout(state, this.loadoutSlot);
    });
    this.on('[data-loadout-save]', (el) => {
      const idx = Number(el.dataset.loadoutSave);
      save(idx, idx === this.loadoutSlot ? input?.value : '');
    });
    this.on('#btnLoadoutSave', () => save(this.loadoutSlot, input?.value));
    this.on('#btnLoadoutClear', () => {
      deleteLoadout(state, this.loadoutSlot);
      sfx.tap();
      this._changed();
    });
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') save(this.loadoutSlot, input.value);
    });
  }

  resonanceBanner(state) {
    const res = computeTeamResonance(state);
    if (!hasForge(state)) {
      return `
        <div class="resonance is-locked">
          ${ICONS.lock}
          <div><strong>Team Resonance</strong><p>Bonuses for matching or mixing elements. Finish Map 10's Story to unlock.</p></div>
        </div>
      `;
    }
    return `
      <div class="resonance">
        <div class="resonance-title"><strong>Team Resonance</strong></div>
        <div class="resonance-list">
          ${res.active.length
            ? res.active.map(r => `<span class="resonance-chip" title="${esc(r.desc)}"><strong>${r.name}</strong> ${r.desc}</span>`).join('')
            : '<span class="muted">None active. Try two Earth, Water, Fire or Wind heroes, or one of each.</span>'}
        </div>
      </div>
    `;
  }

  _leaderPerkText(ch) {
    return (ch?.globalLabel || '').replace(' per Rank-Up', '');
  }

  _selectSquadLeader(state, charId) {
    const res = setLeader(state, charId);
    if (!res.ok) {
      this.toast(res.reason || 'Only an active squad hero can be Leader', '#f59e0b');
      return;
    }
    if (!res.changed) return;
    const ch = CHAR_BY_ID[charId];
    sfx.rankUp();
    this.toast(`${ch?.name || charId} is now Squad Leader (+1 Tier: ${this._leaderPerkText(ch)})`, '#f59e0b');
    this._changed();
  }

  renderFormationBody(state, selectedCh, selectedInst, unlocked, activeIds) {
    const leaderId = getLeaderId(state);
    const leaderCh = CHAR_BY_ID[leaderId] || selectedCh;
    const leaderInst = state.roster[leaderCh.id] || selectedInst;
    const bench = unlocked.filter(c => !activeIds.includes(c.id));
    const activeElements = [...new Set(activeIds.map(id => CHAR_BY_ID[id]?.element).filter(Boolean))];

    const heroTile = (c, zone, slotIdx = -1) => {
      const ci = state.roster[c.id];
      const isSelected = c.id === selectedCh.id;
      const isActive = zone === 'front' || zone === 'back';
      const isLeader = isActive && c.id === leaderId;
      const canUp = canRankUp(state, c.id).ok;
      const perk = this._leaderPerkText(c);
      return `
        <div class="formation-tile ${isSelected ? 'selected' : ''} ${isLeader ? 'is-leader' : ''}"
             data-drag-char="${c.id}"
             data-src-zone="${zone}"
             data-src-idx="${slotIdx}"
             tabindex="0"
             role="button"
             aria-label="${c.name}, Lv.${ci.level}, Tier ${ci.tier}. Drag to reposition.">
          <span class="tile-grip" aria-hidden="true">${ICONS.grip}</span>
          ${renderAvatar(c, ci.tier, 36)}
          <div class="tile-info">
            <div class="tile-head">
              <strong>${c.name}</strong>${elDot(c.element)}
              ${isLeader
                ? `<span class="leader-tag" title="Squad Leader: walks in front and grants +1 Tier (${esc(perk)})">★ Lead</span>`
                : isActive
                  ? `<button type="button" class="btn-set-lead" data-set-leader="${c.id}" title="Make ${c.name} Leader (+1 Tier: ${esc(perk)})" aria-label="Make ${c.name} Squad Leader">★</button>`
                  : ''}
              ${hasUnseenSkills(ci) ? '<span class="new-badge" title="New skill learned">New</span>' : ''}
              ${canUp ? `<span class="ascend-mark" title="Ready to ascend">${ICONS.up}</span>` : ''}
              <button type="button" class="btn-tile-build" data-open-build="${c.id}" title="Edit ${c.name}'s gear &amp; skills" aria-label="Edit ${c.name}'s build">Build ›</button>
            </div>
            <div class="tile-meta">
              <span>Lv.${ci.level} · T${ci.tier} · ${ROLE_LABEL[c.role]}</span>
              <span>${hpPercent(ci)}% HP</span>
            </div>
            ${hpBar(ci)}
          </div>
        </div>
      `;
    };

    const renderRowSlots = (zone, maxSlots, title, hint) => {
      const ids = state.party[zone];
      const slots = [];
      for (let i = 0; i < maxSlots; i++) {
        const cid = ids[i];
        const c = cid ? CHAR_BY_ID[cid] : null;
        slots.push(`
          <div class="formation-slot ${c ? 'occupied' : 'empty'}" data-drop-zone="${zone}" data-slot-idx="${i}">
            ${c ? heroTile(c, zone, i) : `<div class="slot-placeholder">Drop hero here</div>`}
          </div>
        `);
      }
      return `
        <div class="formation-col formation-col-${zone}">
          <div class="formation-col-head">
            <strong>${title}</strong>
            <span class="xs muted">${hint} · ${ids.length}/${maxSlots}</span>
          </div>
          <div class="formation-slots">${slots.join('')}</div>
        </div>
      `;
    };

    const selInFront = state.party.front.includes(selectedCh.id);
    const selInBack = state.party.back.includes(selectedCh.id);
    const selPosLabel = selInFront ? 'Front Row' : selInBack ? 'Back Row' : 'Bench';

    return `
      <div class="modal-body formation-body" data-scroll="formation">
        ${this.loadoutBar(state)}

        <div class="formation-toolbar">
          <span class="drag-hint"><span class="for-mouse">Drag heroes between rows and bench, or pick Leader (★).</span><span class="for-touch">Hold a hero to drag, or tap ★ for Leader.</span></span>
          <span class="coverage-row" title="Active squad elements: ${activeElements.map(el => ELEMENTS[el]?.name || el).join(', ')}">
            <span class="coverage-label">Elements:</span>
            ${activeElements.map(el => elDot(el)).join('')}
          </span>
        </div>

        <div class="leader-banner">
          ${renderAvatar(leaderCh, leaderInst.tier, 32)}
          <div class="leader-banner-info">
            <div class="leader-banner-head">
              <span class="leader-tag">★ Leader Perk</span>
              <strong>${leaderCh.name}</strong>${elDot(leaderCh.element)}
              <span class="xs muted">+1 Tier Global Bonus</span>
            </div>
            <p class="leader-banner-desc">${this._leaderPerkText(leaderCh)} <span class="muted">· Tap ★ on any active hero to switch Leader</span></p>
          </div>
        </div>

        <div class="formation-board">
          ${renderRowSlots('front', PARTY_MAX.front, 'Front Row', 'Takes melee hits')}
          ${renderRowSlots('back', PARTY_MAX.back, 'Back Row', 'Protected')}
        </div>

        ${this.resonanceBanner(state)}

        <div class="bench-section" data-drop-zone="bench" data-slot-idx="-1">
          <div class="formation-col-head">
            <strong>Bench</strong>
            <span class="xs muted">${bench.length} ready · Drop here to bench</span>
          </div>
          ${bench.length ? `
            <div class="bench-grid">
              ${bench.map((c, idx) => heroTile(c, 'bench', idx)).join('')}
            </div>
          ` : `
            <div class="bench-empty">
              ${unlocked.length <= 5
                ? 'All unlocked heroes are active. Finish Story quests to recruit more, or drop a hero here to bench them.'
                : 'No heroes on the bench. Drop an active hero here to bench them.'}
            </div>
          `}
        </div>
      </div>

      <div class="modal-foot formation-foot">
        <div class="selected-bar">
          ${renderAvatar(selectedCh, selectedInst.tier, 36)}
          <div class="selected-bar-info">
            <div class="tile-head"><strong>${selectedCh.name}</strong>${elBadge(selectedCh.element)}<span class="xs muted">${selPosLabel}</span></div>
            <div class="xs muted">Lead +1: ${this._leaderPerkText(selectedCh)}</div>
          </div>
        </div>
        <div class="formation-foot-actions">
          <div class="seg" role="group" aria-label="Quick move ${selectedCh.name}">
            <button id="btnFormFront" class="${selInFront ? 'on' : ''}" aria-pressed="${selInFront}">Front</button>
            <button id="btnFormBack" class="${selInBack ? 'on' : ''}" aria-pressed="${selInBack}">Back</button>
            <button id="btnFormBench" class="${!selInFront && !selInBack ? 'on' : ''}" aria-pressed="${!selInFront && !selInBack}" ${activeIds.length <= 1 && (selInFront || selInBack) ? 'disabled' : ''}>Bench</button>
          </div>
          <button class="btn-primary btn-sm" id="btnEditSelectedBuild">Hero Build ›</button>
        </div>
      </div>
    `;
  }

  _applyFormationDrop(state, charId, targetZone, targetIdx) {
    if (!state.roster[charId]?.unlocked) return false;
    const fIdx = state.party.front.indexOf(charId);
    const bIdx = state.party.back.indexOf(charId);
    const srcZone = fIdx !== -1 ? 'front' : bIdx !== -1 ? 'back' : 'bench';
    const srcIdx = fIdx !== -1 ? fIdx : bIdx !== -1 ? bIdx : -1;

    if (targetZone === 'bench') {
      if (srcZone === 'bench') return false;
      const activeCount = state.party.front.length + state.party.back.length;
      if (activeCount <= 1) {
        this.toast('Keep at least 1 hero in your active squad', '#f59e0b');
        return false;
      }
      state.party[srcZone] = state.party[srcZone].filter(id => id !== charId);
    } else if (targetZone === 'front' || targetZone === 'back') {
      const targetRow = state.party[targetZone];
      const occupant = targetIdx >= 0 && targetIdx < targetRow.length ? targetRow[targetIdx] : null;
      if (occupant === charId) return false;

      if (srcZone === targetZone) {
        if (occupant) {
          targetRow[srcIdx] = occupant;
          targetRow[targetIdx] = charId;
        } else {
          // Move to end of same row
          targetRow.splice(srcIdx, 1);
          targetRow.push(charId);
        }
      } else if (srcZone === 'front' || srcZone === 'back') {
        if (occupant) {
          // Exact slot-for-slot swap across Front & Back
          targetRow[targetIdx] = charId;
          state.party[srcZone][srcIdx] = occupant;
        } else if (targetRow.length < PARTY_MAX[targetZone]) {
          state.party[srcZone].splice(srcIdx, 1);
          targetRow.push(charId);
        }
      } else {
        // Dragging from Bench into Front/Back
        if (occupant) {
          targetRow[targetIdx] = charId;
        } else if (targetRow.length < PARTY_MAX[targetZone]) {
          targetRow.push(charId);
        }
      }
    } else {
      return false;
    }

    ensureValidLeader(state);
    saveState(state);
    this.selectedCharId = charId;
    sfx.tap();
    this.onStateChanged();
    this.render();
    return true;
  }

  /** Moves a hero to a row, sending the last hero of a full row the other way. */
  _moveToRow(state, charId, targetRow) {
    if (state.party[targetRow].includes(charId)) return;
    const otherRow = targetRow === 'front' ? 'back' : 'front';
    state.party[otherRow] = state.party[otherRow].filter(id => id !== charId);
    if (state.party[targetRow].length >= PARTY_MAX[targetRow]) {
      const displaced = state.party[targetRow].pop();
      if (state.party[otherRow].length < PARTY_MAX[otherRow]) state.party[otherRow].push(displaced);
    }
    state.party[targetRow].push(charId);
    ensureValidLeader(state);
    saveState(state);
    sfx.tap();
    this._changed();
  }

  wireFormationModal(state, ch) {
    this.wireLoadouts(state);
    this.on('[data-set-leader]', (el) => {
      this._selectSquadLeader(state, el.dataset.setLeader);
    });
    this.on('[data-open-build]', (el) => {
      sfx.tap();
      this.selectedCharId = el.dataset.openBuild;
      this.squadTab = 'build';
      this._stopPicking();
      this.render();
    });
    this.on('#btnFormFront', () => this._moveToRow(state, ch.id, 'front'));
    this.on('#btnFormBack', () => this._moveToRow(state, ch.id, 'back'));
    this.on('#btnFormBench', () => this._applyFormationDrop(state, ch.id, 'bench', -1));
    this.on('#btnEditSelectedBuild', () => {
      sfx.tap();
      this.squadTab = 'build';
      this._stopPicking();
      this.render();
    });

    this.root.querySelectorAll('[data-drag-char]').forEach(tile => {
      tile.addEventListener('keydown', (e) => {
        if (e.target.closest('button')) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          sfx.tap();
          this.selectedCharId = tile.dataset.dragChar;
          this.render();
        }
      });
      tile.addEventListener('contextmenu', (e) => {
        if (this._dragCleanup) e.preventDefault();
      });
      tile.addEventListener('pointerdown', (e) => this._startTileDrag(e, tile, state));
    });
  }

  /**
   * Pointer-events drag and drop, shared by mouse and touch. Holding a hero near the top or
   * bottom of the list scrolls it, so all 19 heroes can reach any slot in one drag.
   *
   * Mouse drags start after 6px. On touch a quick vertical swipe still scrolls the list, so a
   * drag starts from the grip, from a sideways move, or after a short hold.
   */
  _startTileDrag(e, tile, state) {
    if (e.button !== 0 || !e.isPrimary) return;
    if (e.target.closest('button')) return;
    const charId = tile.dataset.dragChar;
    const { pointerId } = e;
    const start = { x: e.clientX, y: e.clientY };
    const pointer = { ...start };
    const rect = tile.getBoundingClientRect();
    const scroller = this.root.querySelector('.formation-body');
    const waitForHold = e.pointerType === 'touch' && !e.target.closest('.tile-grip');

    let dragging = false;
    let moved = false;
    let ghost = null;
    let hovered = null;
    let holdTimer = 0;
    let raf = 0;
    let lastFrame = 0;
    // Grabbing a hero that already sits near an edge must not scroll until it is moved that way
    const armed = { up: false, down: false };

    const findDropTarget = () => {
      const { x, y } = pointer;
      const inside = (r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      if (!inside(scroller.getBoundingClientRect())) return null;
      for (const el of scroller.querySelectorAll('.formation-slot[data-drop-zone]')) {
        if (inside(el.getBoundingClientRect())) return el;
      }
      const bench = scroller.querySelector('.bench-section');
      return bench && inside(bench.getBoundingClientRect()) ? bench : null;
    };

    const setHovered = (target) => {
      if (target === hovered) return;
      hovered?.classList.remove('is-drop-target');
      hovered = target;
      hovered?.classList.add('is-drop-target');
    };

    const placeGhost = () => {
      ghost.style.transform = `translate3d(${pointer.x - (start.x - rect.left)}px, ${pointer.y - (start.y - rect.top)}px, 0)`;
    };

    const edgeSpeed = () => {
      const r = scroller.getBoundingClientRect();
      const zone = Math.min(EDGE_ZONE, r.height / 3);
      const intoTop = r.top + zone - pointer.y;
      const intoBottom = pointer.y - (r.bottom - zone);
      if (intoTop <= 0 || start.y - pointer.y > 8) armed.up = true;
      if (intoBottom <= 0 || pointer.y - start.y > 8) armed.down = true;
      const speed = (depth) => EDGE_SPEED.min + (EDGE_SPEED.max - EDGE_SPEED.min) * Math.min(1, depth / zone);
      if (intoTop > 0 && armed.up) return -speed(intoTop);
      if (intoBottom > 0 && armed.down) return speed(intoBottom);
      return 0;
    };

    const tick = (now) => {
      if (!dragging) return;
      const frames = lastFrame ? Math.min(3, (now - lastFrame) / (1000 / 60)) : 1;
      lastFrame = now;
      const speed = edgeSpeed();
      if (speed) {
        const before = scroller.scrollTop;
        scroller.scrollTop = before + speed * frames;
        if (scroller.scrollTop !== before) setHovered(findDropTarget());
      }
      raf = requestAnimationFrame(tick);
    };

    const beginDrag = () => {
      clearTimeout(holdTimer);
      dragging = true;
      this._dragging = true;
      sfx.tap();
      ghost = tile.cloneNode(true);
      ghost.classList.add('drag-ghost');
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      placeGhost();
      document.body.appendChild(ghost);
      tile.classList.add('is-dragging');
      document.body.classList.add('is-dragging-hero');
      raf = requestAnimationFrame(tick);
    };

    const cleanup = () => {
      clearTimeout(holdTimer);
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      setHovered(null);
      dragging = false;
      this._dragging = false;
      tile.classList.remove('is-dragging');
      document.body.classList.remove('is-dragging-hero');
      ghost?.remove();
      ghost = null;
      if (this._dragCleanup === cleanup) this._dragCleanup = null;
    };

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      pointer.x = ev.clientX;
      pointer.y = ev.clientY;
      const dx = Math.abs(pointer.x - start.x);
      const dy = Math.abs(pointer.y - start.y);
      if (Math.hypot(dx, dy) > 6) moved = true;
      if (!dragging) {
        if (!moved) return;
        if (waitForHold && dy >= dx) {
          cleanup(); // a swipe: leave it to native scrolling
          return;
        }
        beginDrag();
      }
      ev.preventDefault();
      placeGhost();
      setHovered(findDropTarget());
    };

    const onUp = (ev) => {
      if (ev.pointerId !== pointerId) return;
      pointer.x = ev.clientX;
      pointer.y = ev.clientY;
      const dropped = dragging && moved;
      const target = dropped ? findDropTarget() : null;
      cleanup();
      if (dropped) {
        this._ignoreClickUntil = performance.now() + 80;
        if (target) this._applyFormationDrop(state, charId, target.dataset.dropZone, Number(target.dataset.slotIdx));
        return;
      }

      // Clean tap: select hero, or double-tap to jump straight into Hero Build
      const now = Date.now();
      const isDoubleTap = this._lastTileTap.id === charId && (now - this._lastTileTap.at) < 340;
      this._lastTileTap = { id: charId, at: now };
      sfx.tap();
      this.selectedCharId = charId;
      if (isDoubleTap) {
        this.squadTab = 'build';
        this._stopPicking();
      }
      this.render();
    };

    const onCancel = (ev) => {
      if (ev.pointerId === pointerId) cleanup();
    };

    this._clearActiveDrag();
    this._dragCleanup = cleanup;
    if (waitForHold) holdTimer = setTimeout(beginDrag, TOUCH_HOLD_MS);
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  renderBuildBody(state, ch, inst, unlocked, activeIds) {
    this._viewedBuildCharId = ch.id;
    const hch = getHybridHeroDef(ch.id) || ch;
    const stats = computeCharacterStats(state, ch.id);
    const cap = getTierLevelCap(inst.tier);
    const capped = atLevelCap(inst);
    const xpNext = xpNeededForLevel(inst.level, inst.tier);
    const inFront = state.party.front.includes(ch.id);
    const inBack = state.party.back.includes(ch.id);
    const isActive = inFront || inBack;
    const leaderId = getLeaderId(state);
    const isLeader = isActive && ch.id === leaderId;
    const disc = getHeroDiscipline(ch.id);

    // Stat bars compare against the best hero on the roster
    const caps = { maxHp: 180, atk: 42, def: 30, spd: 38 };
    for (const c of unlocked) {
      const s = computeCharacterStats(state, c.id);
      for (const k of Object.keys(caps)) caps[k] = Math.max(caps[k], s[k]);
    }
    const statBar = (label, key) => `
      <div>
        <div class="stat-head"><span>${label}</span><strong>${num(stats[key])}</strong></div>
        <div class="stat-track"><div style="width:${Math.round((stats[key] / caps[key]) * 100)}%"></div></div>
      </div>
    `;

    const rosterItem = (c) => {
      const ci = state.roster[c.id];
      return `
        <button class="roster-item ${c.id === ch.id ? 'selected' : ''}" data-select-char="${c.id}">
          ${renderAvatar(c, ci.tier, 36)}
          <div class="roster-info">
            <div class="roster-name">
              <strong>${c.name}</strong>${elDot(c.element)}
              ${c.id === leaderId ? '<span class="mini-lead-star" title="Squad Leader (+1 Tier Global Bonus)">★</span>' : ''}
              ${hasUnseenSkills(ci) ? '<span class="new-badge" title="New skill learned">New</span>' : ''}
              ${canRankUp(state, c.id).ok ? `<span class="ascend-mark" title="Ready to ascend">${ICONS.up}</span>` : ''}
              <span class="roster-sub">Lv.${ci.level}</span>
            </div>
            ${hpBar(ci)}
          </div>
        </button>
      `;
    };
    const rosterGroup = (label, count, chars) => chars.length ? `
      <div class="roster-group">
        <div class="roster-label"><span>${label}</span><span>${count}</span></div>
        <div class="roster-items">${chars.map(rosterItem).join('')}</div>
      </div>
    ` : '';
    const bench = unlocked.filter(c => !activeIds.includes(c.id));
    const posLabel = inFront ? 'Front Row' : inBack ? 'Back Row' : 'Bench';

    const normalizedSkills = resolveHybridEquippedSkills(ch.id, inst.equippedSkills, ch.startingSkills);
    const hybridMeta = HERO_HYBRID_META[ch.id] || null;
    const hybridCapBonus = FOCUS_CAP_BONUS[ch.id] || 0;
    const hybridSigSkill = hybridMeta ? HYBRID_SKILLS[hybridMeta.sigSkillId] : null;
    const skillSlot = (idx) => {
      const sk = SKILLS[normalizedSkills[idx]];
      const isFixed = idx < FIXED_SKILL_SLOTS;
      if (!sk) return `<div class="slot-wrap"><button class="skill-slot empty" data-slot-idx="${idx}">Pick Curated Flex</button></div>`;
      if (isFixed) {
        const isUlt = (sk.cost || 0) >= 5;
        const badgeLabel = idx === 1
          ? (isUlt ? `${sk.cost} FOC Ult` : 'Signature')
          : 'Basic';
        return `
          <div class="slot-wrap">
            <div class="skill-slot is-fixed ${isUlt ? 'is-ult-slot' : ''}" title="${esc(sk.desc)} — Core skill fixed to ${ch.name}">
              <div class="skill-line">${elDot(sk.element)}<strong>${sk.name}</strong><span class="core-badge ${isUlt ? 'is-ult' : ''}" title="${badgeLabel} fixed to ${ch.name}">${ICONS.lock}${badgeLabel}</span>${skillTags(sk, ch.element)}</div>
              <p>${sk.desc}</p>
            </div>
          </div>
        `;
      }
      const isNew = isSkillUnseen(inst, sk);
      const tomeDisc = getTomeDiscipline(sk.id);
      const originBadge = tomeDisc
        ? `<span class="flex-origin-pill is-tome" style="--disc-col:${tomeDisc.color}">Tome</span>`
        : '<span class="flex-origin-pill">Aspect</span>';
      return `
        <div class="slot-wrap">
          <button class="skill-slot" data-slot-idx="${idx}" title="${esc(sk.desc)} — Click to swap Curated Flex">
            <div class="skill-line">${elDot(sk.element)}<strong>${sk.name}</strong>${originBadge}${isNew ? '<span class="new-badge">New</span>' : ''}${skillTags(sk, ch.element)}</div>
            <p>${sk.desc}</p>
          </button>
        </div>
      `;
    };

    const sets = this.setBonusRow(state, ch.id);

    return `
      <div class="squad-layout">
        <div class="roster-list" data-scroll="roster">
          ${rosterGroup('Front', `${state.party.front.length}/${PARTY_MAX.front}`, state.party.front.map(id => CHAR_BY_ID[id]))}
          ${rosterGroup('Back', `${state.party.back.length}/${PARTY_MAX.back}`, state.party.back.map(id => CHAR_BY_ID[id]))}
          ${rosterGroup('Bench', bench.length, bench)}
        </div>

        <div class="detail-wrap">
          <div class="detail-col" data-scroll="detail">
            <div class="hero-head">
              ${renderAvatar(ch, inst.tier, 56)}
              <div class="hero-id">
                <div class="hero-name">
                  <strong>${ch.name}</strong>${elBadge(ch.element)}
                  ${disc ? `<span class="discipline-pill" style="--disc-col:${disc.color}" title="${esc(disc.identity)}">${esc(disc.name)}</span>` : ''}
                  <span class="pos-pill ${isActive ? 'is-active' : ''}" title="Change formation in Team Setup">${posLabel}</span>
                  ${isLeader ? '<span class="leader-tag" title="Squad Leader: walks in front and grants +1 Tier Global Bonus">★ Leader</span>' : ''}
                </div>
                <div class="hero-xp">
                  <span>Tier ${inst.tier} · Lv.${inst.level} / ${cap}</span>
                  ${capped ? progBar(1, 1, 'is-full') : progBar(inst.xp, xpNext)}
                  <span>${capped ? 'MAX' : `${num(inst.xp)}/${num(xpNext)} XP`}</span>
                </div>
              </div>
            </div>

            <div class="stat-row">
              ${statBar('HP', 'maxHp')}
              ${statBar('ATK', 'atk')}
              ${statBar('DEF', 'def')}
              ${statBar('SPD', 'spd')}
            </div>
            <div class="stat-extra">
              <span>Crit ${pct(stats.crit)}</span>
              <span>Healing +${pct(stats.healPct)}</span>
              <span>Shields +${pct(stats.shieldPct)}</span>
              <span>Reactions +${pct(stats.reactionPct)}</span>
            </div>

            <div class="trait-row">
              <div class="trait"><strong>${hch.passive.name}</strong><p>${hch.passive.desc}</p></div>
              <div class="trait ${isLeader ? 'is-leader-perk' : ''}">
                <strong>Global Bonus${isLeader ? ' <span class="leader-tag">Leader +1</span>' : ''}</strong>
                <p>${ch.globalLabel.replace(' per Rank-Up', ' per Tier')}${isLeader ? ' (active +1)' : ''}</p>
              </div>
            </div>

            ${hybridMeta ? `
              <div class="hybrid-aura-box">
                <div class="hybrid-aura-head">
                  <span class="hybrid-role-pill">${esc(hybridMeta.tag)}</span>
                  ${hybridCapBonus ? `<span class="hybrid-cap-pill">+${hybridCapBonus} Max FOC</span>` : ''}
                  ${hybridSigSkill?.surgeHint ? `<span class="xs muted">Surge: ${esc(hybridSigSkill.surgeHint)}</span>` : ''}
                </div>
                ${hybridMeta.aura ? `<p class="hybrid-aura-line"><strong>Synergy:</strong> ${esc(hybridMeta.aura)}</p>` : ''}
              </div>
            ` : ''}

            ${this.ascendRow(state, ch, inst)}

            <div class="section-lbl">Skills <span class="xs muted">· Basic + Signature + 1 ${disc ? `${disc.name} ` : ''}Flex</span>${hasUnseenSkills(inst) ? '<span class="new-badge">New</span>' : ''}</div>
            <div class="skill-slots">${[0, 1, 2].map(skillSlot).join('')}</div>

            <div class="section-lbl section-lbl-action">
              <span>Gear</span>
              <span class="section-actions">
                <button class="btn-ghost btn-sm" id="btnAutoEquipHero" title="Picks the best free gear for a ${ROLE_LABEL[hch.role] || ROLE_LABEL[ch.role]}">Auto-Equip</button>
                <button class="btn-ghost btn-sm" id="btnAutoEquipSquad" title="Gives each active hero the best gear for their role">Auto-Equip Squad</button>
              </span>
            </div>
            <div class="gear-row">${GEAR_SLOTS.map(slot => this.gearSlotCard(state, inst, slot)).join('')}</div>
            ${sets}
            ${this.stanceRow(state, inst)}
          </div>
          ${this.skillPicker(state, ch, inst)}
          ${this.gearPicker(state, ch, inst)}
        </div>
      </div>
    `;
  }

  ascendRow(state, ch, inst) {
    const cap = getTierLevelCap(inst.tier);
    if (inst.tier >= 5) {
      return `
        <div class="ascend-row">
          <div>
            <div class="ascend-title"><strong>Tier 5 · Max Tier</strong><span>Lv. ${inst.level} / ${cap}</span></div>
            <p class="ascend-note">Every Global Bonus from ${ch.name} is active.</p>
          </div>
        </div>
      `;
    }
    const check = canRankUp(state, ch.id);
    const nextTier = inst.tier + 1;
    const { minLevel, cost, mats } = getTierUpgradeCost(ch.id, nextTier);
    const req = (met, html) => `<span class="${met ? 'met' : ''}">${html}</span>`;
    const relevelingPeers = check.ok
      ? getActivePartyIds(state).filter(id => {
          if (id === ch.id) return false;
          const peer = state.roster[id];
          return peer && peer.tier >= 2 && peer.level <= 6;
        }).length
      : 0;
    const massAscendWarn = relevelingPeers >= 2;
    return `
      <div class="ascend-row ${check.ok ? 'ready' : ''}">
        <div>
          <div class="ascend-title"><strong>Ascend to Tier ${nextTier}</strong><span class="${inst.level >= minLevel ? 'met' : ''}">Lv. ${inst.level} / ${cap}</span></div>
          <p class="ascend-note">Resets to Lv.1 (Cap ${getTierLevelCap(nextTier)}) · Unlocks Global Bonus</p>
          <div class="reqs">
            ${costKeys(cost).map(k => {
              const met = (state[k] || 0) >= cost[k];
              return req(met, currencyChip(k, cost[k], { dim: !met }));
            }).join('')}
            ${Object.entries(mats).map(([m, q]) => {
              const have = state.materials[m] || 0;
              return req(have >= q, `${Math.min(have, q)}/${q} ${MATERIALS[m]?.name || m}`);
            }).join('')}
          </div>
          ${massAscendWarn ? '<p class="ascend-warn">2+ squadmates are still re-leveling — consider ascending 1–2 at a time or leveling on the previous map.</p>' : ''}
        </div>
        <button class="btn-primary" id="btnRankUp" ${check.ok ? '' : `disabled title="${check.reason || ''}"`}>Ascend</button>
      </div>
    `;
  }

  // === GEAR SLOTS, PICKER AND ITEM CARDS ===

  gearSlotCard(state, inst, { id, label }) {
    const worn = state.ownedEquipment.find(o => o.uid === inst.equip[id]);
    const eq = EQUIPMENT[worn?.equipId];
    if (!eq) {
      const free = state.ownedEquipment.filter(o => EQUIPMENT[o.equipId]?.slot === id && !gearOwner(state, o.uid)).length;
      return `
        <button class="gear-slot empty" data-gear-slot="${id}">
          <span class="gear-slot-label">${label}</span>
          <strong>Empty</strong>
          <span class="gear-stats">${free ? `${free} available` : 'Nothing free to equip'}</span>
        </button>
      `;
    }
    return `
      <button class="gear-slot" data-gear-slot="${id}" aria-label="${label}: ${eq.name}. Change">
        <span class="gear-slot-label">${label}${setTag(eq)}</span>
        <strong>${gearName(worn)}</strong>
        <span class="gear-stats">${gearStatsText(getEquipmentStats(worn))}</span>
      </button>
    `;
  }

  setBonusRow(state, charId) {
    if (!hasForge(state)) return '';
    const sets = getCharacterSetBonuses(state, charId).sets.filter(s => GEAR_SETS[s.setId]);
    return `
      <div class="set-row">
        ${sets.length ? sets.map(({ setId, count }) => {
          const set = GEAR_SETS[setId];
          return `
            <div class="set-line">
              <span class="set-count"><span class="dot" style="background:${set.color}"></span><strong>${count}/3 ${set.name}</strong></span>
              ${Object.entries(set.bonuses).map(([need, b]) => `<span class="${count >= Number(need) ? 'met' : ''}">${need}: ${b.desc}</span>`).join('')}
            </div>
          `;
        }).join('') : '<div class="set-line">No set bonus active. Wear two or three pieces of one set.</div>'}
      </div>
    `;
  }

  stanceRow(state, inst) {
    if (!hasForge(state)) return '';
    const current = AI_STANCES.find(s => s.id === inst.aiStance) || AI_STANCES[0];
    return `
      <div class="section-lbl stance-lbl">Auto-Battle Stance</div>
      <div class="seg seg-4" role="group" aria-label="Auto-Battle stance">
        ${AI_STANCES.map(s => `<button data-stance="${s.id}" class="${s === current ? 'on' : ''}" aria-pressed="${s === current}">${s.label}</button>`).join('')}
      </div>
      <p class="stance-desc">${current.desc}</p>
    `;
  }

  /** Upgrade (Rank 1..5) and Sell actions, shared by the Gear Picker and Town My Gear. */
  gearActions(state, item, owner) {
    const eq = EQUIPMENT[item.equipId];
    const rank = Math.max(1, Number(item.rank) || 1);
    let upgrade = '';
    const u = rank < MAX_GEAR_RANK ? getGearUpgradeCost(item) : null;
    if (!u?.ok) {
      upgrade = `<button class="btn-sm" disabled>Max R${MAX_GEAR_RANK}</button>`;
    } else {
      const matsShort = Object.entries(u.mats || {}).filter(([m, q]) => (state.materials[m] || 0) < q);
      const ok = canAfford(state, u.cost) && !matsShort.length;
      const reason = ok ? '' : matsShort.length ? `Needs ${matsShort.map(([m, q]) => `${q} ${MATERIALS[m]?.name || m}`).join(', ')}` : missingCostReason(state, u.cost);
      upgrade = `<button class="btn-buy btn-sm" data-upgrade-gear="${item.uid}" aria-label="Upgrade ${eq.name} to Rank ${u.nextRank} for ${costAriaLabel(u.cost, u.mats)}" title="${reason}" ${ok ? '' : 'disabled'}><span class="btn-word"><span class="long">Upgrade </span>→ R${u.nextRank}</span>${costHtml(u.cost, state)}${matCostHtml(u.mats, state)}</button>`;
    }
    const price = sellPrice(item);
    const armed = this.armedSell === item.uid;
    const sell = owner
      ? '<button class="btn-sm" disabled title="Unequip it first">Equipped</button>'
      : `<button class="btn-sm btn-sell ${armed ? 'is-armed' : ''}" data-sell="${item.uid}" aria-label="Sell ${eq.name} for ${costAriaLabel(price)}"><span class="btn-word">${armed ? 'Confirm' : 'Sell'}</span>${costHtml(price)}</button>`;
    return `<div class="gear-actions">${upgrade}${sell}</div>`;
  }

  wireGearActions(state) {
    this.on('[data-upgrade-gear]', (el) => {
      const res = upgradeEquipment(state, el.dataset.upgradeGear);
      if (!res.ok) {
        this.toast(res.reason || 'Could not upgrade that item', '#f59e0b');
        return;
      }
      sfx.rankUp();
      this.toast(`${res.name || 'Item'} upgraded to Rank ${res.rank}/${MAX_GEAR_RANK}`, '#38bdf8');
      this._changed();
    });
    this.on('[data-sell]', (el) => {
      const { sell: uid } = el.dataset;
      const item = state.ownedEquipment.find(o => o.uid === uid);
      if (!item) return;
      if (sellNeedsConfirm(item) && this.armedSell !== uid) {
        sfx.tap();
        this.render({ armedSell: uid });
        return;
      }
      const res = sellEquipment(state, uid);
      if (!res.ok) {
        this.toast(res.reason || 'Could not sell that item', '#f59e0b');
        return;
      }
      sfx.pickup();
      this.toast(`Sold ${res.name} for ${costAriaLabel(res)}`, '#38bdf8');
      this._changed();
    });
  }

  gearPicker(state, ch, inst) {
    if (this.pickingGearSlot === null) return '';
    const slot = GEAR_SLOTS.find(s => s.id === this.pickingGearSlot);
    const worn = state.ownedEquipment.find(o => o.uid === inst.equip[slot.id]);
    const wornStats = worn ? getEquipmentStats(worn) : {};
    const sort = this.filters.gearSort;
    const score = (stats) => (sort === 'fit' ? gearFit(stats, ch.role) : stats[sort] || 0);
    // The worn item stays first, so sorting never hides what everything is compared against
    const items = state.ownedEquipment
      .filter(o => EQUIPMENT[o.equipId]?.slot === slot.id)
      .map(item => ({ item, eq: EQUIPMENT[item.equipId], stats: getEquipmentStats(item), owner: gearOwner(state, item.uid) }))
      .sort((a, b) => (b.item === worn) - (a.item === worn) || score(b.stats) - score(a.stats) || (b.item.rank || 1) - (a.item.rank || 1));

    return `
      <div class="skill-picker gear-picker">
        <div class="picker-head">
          <strong>${ch.name}'s ${slot.label}</strong>
          ${worn ? '<button class="btn-ghost btn-sm" id="btnUnequipGear">Unequip</button>' : ''}
          <button class="btn-ghost btn-sm" id="closeGearPicker">Done</button>
        </div>
        <div class="picker-tools">
          <span class="xs muted">Sort</span>
          ${pills('gearSort', GEAR_SORTS.map(s => (s.id === 'fit' ? { id: 'fit', label: `Best ${ROLE_LABEL[ch.role]}` } : s)), sort, 'Sort gear')}
        </div>
        <div class="gear-list" data-scroll="gear-picker">
          ${items.length ? items.map(({ item, eq, stats, owner }) => {
            const isWorn = item === worn;
            const other = owner && owner.id !== ch.id ? CHAR_BY_ID[owner.id] : null;
            const rank = Math.max(1, Number(item.rank) || 1);
            const nextStats = rank < MAX_GEAR_RANK ? getGearRankStats(eq.id, rank + 1) : null;
            return `
              <div class="gear-item ${isWorn ? 'current' : ''}">
                <button class="gear-main" data-pick-gear="${item.uid}" ${isWorn ? 'aria-current="true"' : ''}>
                  <div class="gear-line"><strong>${gearName(item)}</strong>${gearRankPips(rank)}${gearTags(eq)}</div>
                  <div class="gear-stats">${gearStatsText(stats)}</div>
                  ${nextStats ? `<div class="gear-next">Next R${rank + 1}: ${gearStatsText(nextStats)}</div>` : ''}
                  <div class="gear-delta">${isWorn
                    ? '<span class="delta">Equipped now</span>'
                    : `${other ? `<span class="owner-tag">${renderAvatar(other, owner.tier, 26)}Equipped by ${other.name}</span>` : ''}${gearDeltas(stats, wornStats)}`}</div>
                </button>
                ${this.gearActions(state, item, owner)}
              </div>
            `;
          }).join('') : `<p class="empty-note">No ${slot.label.toLowerCase()} owned yet. Craft one in Town under Gear, or open chests on the map.</p>`}
        </div>
      </div>
    `;
  }

  /** Puts an item on a hero. If someone else wears it, the two heroes trade. */
  _equipGear(state, charId, slotId, uid) {
    const inst = state.roster[charId];
    const previous = inst.equip[slotId] || null;
    const owner = uid ? gearOwner(state, uid) : null;
    if (owner && owner.id !== charId) {
      owner.equip[slotId] = previous;
      this.toast(`${CHAR_BY_ID[charId].name} took it from ${CHAR_BY_ID[owner.id].name}${previous ? ', who got the old one' : ''}`, '#38bdf8');
    }
    inst.equip[slotId] = uid || null;
    saveState(state);
    sfx.tap();
    this._changed();
  }

  skillPicker(state, ch, inst) {
    if (this.pickingSkillSlot === null || this.pickingSkillSlot < FIXED_SKILL_SLOTS) return '';
    const disc = getHeroDiscipline(ch.id);
    const cfg = HERO_CURATED_CONFIG[ch.id];
    const aspectSet = new Set(cfg?.aspects || []);
    const ownedTomes = new Set(state.ownedTomes || []);
    const learnedSet = new Set(inst.learnedSkills || []);
    const normalized = resolveHybridEquippedSkills(ch.id, inst.equippedSkills, ch.startingSkills);
    const currentId = normalized[2];
    const current = SKILLS[currentId];
    const pool = getAllowedFlexPool(ch.id).filter(sid => SKILLS[sid]);

    const unlocked = [];
    const locked = [];
    for (const sid of pool) {
      const sk = SKILLS[sid];
      const isAspect = aspectSet.has(sid);
      const isAvailable = isAspect || ownedTomes.has(sid) || learnedSet.has(sid) || sid === currentId;
      if (isAvailable) unlocked.push({ sk, isAspect });
      else locked.push({ sk, isAspect });
    }

    const renderOption = ({ sk, isAspect }, isLocked) => {
      const isCurrent = sk.id === currentId;
      const tomeDisc = getTomeDiscipline(sk.id);
      const isNew = !isLocked && isSkillUnseen(inst, sk, this._pickerNewSkills);
      const originBadge = isAspect
        ? '<span class="flex-origin-pill">Hero Aspect</span>'
        : (tomeDisc
          ? `<span class="flex-origin-pill is-tome" style="--disc-col:${tomeDisc.color}">${esc(tomeDisc.name)} Tome</span>`
          : '');
      if (isLocked) {
        return `
          <div class="picker-item is-locked" title="Buy ${esc(sk.name)} in Town → Tomes to unlock">
            <div class="skill-line">
              ${elDot(sk.element)}<strong>${sk.name}</strong>
              ${originBadge}
              <span class="affinity-tag">Town Tome</span>
              ${skillTags(sk, ch.element)}
            </div>
            <p>${sk.desc}</p>
          </div>
        `;
      }
      return `
        <button class="picker-item ${isCurrent ? 'current' : ''}" data-pick-skill="${sk.id}">
          <div class="skill-line">
            ${elDot(sk.element)}<strong>${sk.name}</strong>
            ${originBadge}
            ${isNew ? '<span class="new-badge">New</span>' : ''}
            ${isCurrent ? '<span class="affinity-tag equipped-tag">Equipped</span>' : ''}
            ${skillTags(sk, isCurrent ? null : ch.element)}
          </div>
          <p>${sk.desc}</p>
        </button>
      `;
    };

    return `
      <div class="skill-picker">
        <div class="picker-head">
          <strong>${current ? `Swap Flex · ${current.name}` : 'Choose Curated Flex'}</strong>
          <button class="btn-ghost btn-sm" id="closeSkillPicker">Cancel</button>
        </div>
        ${disc ? `<p class="xs muted" style="margin:0 0 6px">${esc(disc.name)} Discipline (${esc(disc.identity)}) + ${esc(ch.name)}'s 2 Hero Aspects</p>` : ''}
        <div class="picker-list" data-scroll="picker">
          ${unlocked.map(o => renderOption(o, false)).join('')}
          ${locked.map(o => renderOption(o, true)).join('')}
        </div>
      </div>
    `;
  }

  wireSquadModal(state, ch, inst) {
    this.wireFilters();
    this.wireGearActions(state);
    this.on('[data-select-char]', (el) => {
      sfx.tap();
      if (this._viewedBuildCharId && this._viewedBuildCharId !== el.dataset.selectChar) {
        if (this._clearUnseenForChar(state, this._viewedBuildCharId)) this.onStateChanged();
      }
      this.selectedCharId = el.dataset.selectChar;
      this._stopPicking();
      this.render();
    });

    this.on('#btnRankUp', () => {
      const res = performRankUp(state, ch.id);
      if (!res.ok) {
        if (res.reason) this.toast(res.reason, '#f59e0b');
        return;
      }
      sfx.rankUp();
      this.toast(`${ch.name} reached Tier ${res.newTier}. New level cap: ${res.nextCap || getTierLevelCap(res.newTier)}`, '#f59e0b');
      this._changed();
    });

    this.on('#btnAutoEquipHero', () => {
      const res = autoEquipHero(state, ch.id);
      sfx.pickup();
      this.toast(res.changed ? `${ch.name} equipped their best free gear` : `${ch.name} already wears the best free gear`, '#38bdf8');
      this._changed();
    });
    this.on('#btnAutoEquipSquad', () => {
      const res = autoEquipSquad(state);
      sfx.pickup();
      this.toast(res.changed ? 'Best gear equipped across the squad' : 'Your squad already wears its best gear', '#38bdf8');
      this._changed();
    });

    this.on('[data-gear-slot]', (el) => {
      sfx.tap();
      this._stopPicking();
      this.pickingGearSlot = el.dataset.gearSlot;
      this.render();
    });
    this.on('#closeGearPicker', () => {
      sfx.tap();
      this._stopPicking();
      this.render();
    });
    this.on('#btnUnequipGear', () => this._equipGear(state, ch.id, this.pickingGearSlot, null));
    this.on('[data-pick-gear]', (el) => {
      if (inst.equip[this.pickingGearSlot] !== el.dataset.pickGear) {
        this._equipGear(state, ch.id, this.pickingGearSlot, el.dataset.pickGear);
      }
    });

    this.on('[data-stance]', (el) => {
      if (inst.aiStance === el.dataset.stance) return;
      inst.aiStance = el.dataset.stance;
      saveState(state);
      sfx.tap();
      this.render();
    });

    // Strong Hybrid 3-skill contract: [0: Bespoke Basic, 1: Exclusive Signature, 2: 1 Curated Flex]
    const setSkills = (next) => {
      sfx.tap();
      const resolved = resolveHybridEquippedSkills(ch.id, next, ch.startingSkills);
      inst.equippedSkills = resolved;
      saveState(state);
      this.pickingSkillSlot = null;
      this._pickerNewSkills = null;
      this.render();
    };

    this.on('[data-slot-idx]', (el) => {
      const idx = Number(el.dataset.slotIdx);
      if (idx < FIXED_SKILL_SLOTS || idx >= HYBRID_SKILL_SLOTS) return;
      sfx.tap();
      this._pickerNewSkills = hasUnseenSkills(inst) ? new Set(inst.unseenSkills) : null;
      if (this._clearUnseenForChar(state, ch.id)) this.onStateChanged();
      this.pickingSkillSlot = idx;
      this.render();
    });

    this.on('#closeSkillPicker', () => {
      sfx.tap();
      this.pickingSkillSlot = null;
      this._pickerNewSkills = null;
      this.render();
    });

    this.on('[data-pick-skill]', (el) => {
      const skId = el.dataset.pickSkill;
      const idx = this.pickingSkillSlot;
      if (idx === null || idx < FIXED_SKILL_SLOTS || idx >= HYBRID_SKILL_SLOTS) return;
      if (!isLegalFlexSkill(ch.id, skId)) return;
      const next = resolveHybridEquippedSkills(ch.id, inst.equippedSkills, ch.startingSkills);
      next[2] = skId;
      setSkills(next);
    });
  }

  // === TOWN ===

  renderTownModal() {
    const state = this.getState();
    const town = getMap(state.currentMapId).town;
    const discount = computeGlobalBonuses(state).shopDiscountPct;

    const tabs = [
      { id: 'quests', icon: ICONS.scroll, label: 'Quests', badge: readyQuests(state).length + readyBounties(state) },
      { id: 'gear', icon: ICONS.sword, label: 'Gear' },
      { id: 'tomes', icon: ICONS.tome, label: 'Tomes' },
      { id: 'mats', icon: ICONS.crystal, label: 'Materials' },
      { id: 'upgrades', icon: ICONS.town, label: 'Upgrades' },
    ];
    const tabBody = {
      quests: () => this.townQuests(state),
      gear: () => (this.filters.gearView === 'bag' ? this.townBag(state) : this.townGear(state)),
      tomes: () => this.townTomes(state),
      mats: () => this.townMaterials(state),
      upgrades: () => this.townUpgrades(state),
    }[this.townTab] || (() => this.townQuests(state));
    const scrollKey = this.townTab === 'gear' ? `town-gear-${this.filters.gearView}` : `town-${this.townTab}`;

    this.mount(`
      <div class="modal-card wide tall" role="dialog" aria-modal="true" aria-label="${town.name}">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>${town.name}</span></h2>
            <div class="modal-sub modal-sub-wallet">
              ${walletHtml(state)}
              ${discount > 0 ? `<span class="wallet-note">Shops ${pct(discount)} off</span>` : ''}
            </div>
          </div>
          ${CLOSE_BUTTON}
        </div>
        ${this.tabBar(tabs, this.townTab, 'town-tab')}
        <div class="modal-body stack" data-scroll="${scrollKey}">${tabBody ? tabBody() : ''}</div>
      </div>
    `);

    this.wireTownModal(state);
  }

  townQuests(state) {
    const map = getMap(state.currentMapId);
    const quests = getQuestsForMap(map.id);
    const story = quests.filter(q => q.kind === 'story');
    const optional = quests.filter(q => q.kind === 'optional');
    const allReady = readyQuests(state);
    const otherReady = allReady
      .filter(q => q.mapId !== map.id)
      .sort((a, b) => getMap(a.mapId).index - getMap(b.mapId).index);
    const otherReadyIds = new Set(otherReady.map(q => q.id));
    // Listed once per visit, so claiming a quest never shuffles the rows under the pointer
    if (!this.otherQuestIds) {
      const ready = (q) => (getQuestProgress(state, q).ready ? 0 : 1);
      this.otherQuestIds = QUESTS
        .filter(q => q.mapId !== map.id && isMapUnlocked(state, q.mapId) && !state.completedQuests[q.id])
        .sort((a, b) => ready(a) - ready(b) || getMap(b.mapId).index - getMap(a.mapId).index)
        .map(q => q.id);
    }
    const others = this.otherQuestIds
      .map(id => QUESTS.find(q => q.id === id))
      .filter(q => q && q.mapId !== map.id && !otherReadyIds.has(q.id));
    const next = MAP_BY_ID[map.unlocksNext];
    const storyDone = isMapStoryComplete(state, map.id);
    let storyNote = `Finish both to open Map ${next?.index}: ${next?.name}`;
    if (!next) storyNote = storyDone ? 'Campaign complete' : 'The final Story quests';
    else if (storyDone) storyNote = `Map ${next.index}: ${next.name} is open`;

    return `
      ${this.explorationCard(state, map)}

      <div class="section-lbl section-lbl-action">
        <span>Story Quests</span>
        <span class="section-note">${storyNote}</span>
        ${allReady.length
          ? `<button class="btn-gold btn-sm" id="btnClaimAll">Claim All (${allReady.length})</button>`
          : `<button class="btn-ghost btn-sm" id="btnOpenAtlas">${ICONS.map}World Map</button>`}
      </div>
      ${otherReady.length ? `
        <div class="other-ready-box">
          <div class="other-ready-head">
            <span>Ready on Other Maps</span>
            <span class="xs muted">${otherReady.length} ready</span>
          </div>
          <div class="row-list">
            ${otherReady.map(q => {
              const qMap = getMap(q.mapId);
              return `
                <div class="list-card ready compact-ready-card">
                  <div class="list-main">
                    <div class="quest-head">
                      <span class="kind-tag">M${qMap.index} · ${qMap.name}</span>
                      <strong>${q.title}</strong>
                    </div>
                    <div class="reward-row">${lootChips(q.rewards)}</div>
                  </div>
                  <div class="list-side quest-side">
                    <button class="btn-gold btn-sm" data-claim-quest="${q.id}" aria-label="Claim ${q.title}">Claim</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}
      <div class="row-list">${story.map(q => this.questCard(state, q)).join('')}</div>

      <div class="section-lbl">Optional Quests</div>
      <div class="row-list">${optional.map(q => this.questCard(state, q)).join('')}</div>

      <div class="section-lbl section-lbl-action">
        <span>Bounty Board</span>
        <span class="section-note">Auto-claimed on completion &amp; immediately refilled</span>
      </div>
      <p class="bounty-note">Bounties progress on both new battles and Practice spars — rewards pay out automatically the moment you finish one.</p>
      <div class="bounty-grid">${ensureBounties(state).map((b, i) => this.bountyCard(b, i)).join('')}</div>

      ${others.length ? `
        <div class="section-lbl">Open on Other Maps</div>
        <div class="row-list">${others.map(q => this.questCard(state, q, true)).join('')}</div>
      ` : ''}
    `;
  }

  explorationCard(state, map) {
    const x = getMapExploration(state, map.id);
    let side = `<span class="explore-pct-badge" aria-label="${barPct(x.found, x.total)}% explored">${barPct(x.found, x.total)}%</span>`;
    if (x.claimed) side = '<span class="xs done-text">Claimed</span>';
    else if (x.complete) side = '<button class="btn-gold btn-sm" id="btnClaimExploration" aria-label="Claim the 100% exploration bonus">Claim 100%</button>';
    return `
      <div class="explore-card ${x.complete && !x.claimed ? 'ready' : ''}">
        <div class="list-main">
          <div class="explore-head">
            <strong>${map.name}</strong>${elBadge(map.element)}
            <span class="xs muted">Map ${map.index} · Lv.${map.recLevel}</span>
          </div>
          <div class="explore-counts">Chests ${x.chestsFound}/${x.chestsTotal} · Materials ${x.nodesFound}/${x.nodesTotal} · Silver ${x.cachesFound}/${x.cachesTotal}</div>
          ${progBar(x.found, x.total, x.complete ? 'is-full' : '')}
          <div class="reward-row"><span class="muted">100% bonus</span>${rewardChips(map.explorationBonus)}</div>
          ${map.teachingTip ? `<p class="explore-tip">${map.teachingTip}</p>` : ''}
        </div>
        <div class="list-side">${side}</div>
      </div>
    `;
  }

  questCard(state, q, showMap = false) {
    const p = getQuestProgress(state, q);
    const isStory = q.kind === 'story';
    let side = `<span class="xs muted">${num(p.current)}/${num(p.target)}</span>${progBar(p.current, p.target)}`;
    if (p.completed) side = '<span class="xs done-text">Done</span>';
    else if (p.ready) side = `<button class="btn-gold btn-sm" data-claim-quest="${q.id}" aria-label="Claim ${q.title}">Claim</button>`;
    return `
      <div class="list-card ${p.completed ? 'done' : p.ready ? 'ready' : ''}">
        <div class="list-main">
          <div class="quest-head">
            <span class="kind-tag ${isStory ? 'is-story' : ''}">${isStory ? 'STORY' : 'OPTIONAL'}</span>
            <strong>${q.title}</strong>
            <span class="tier-mini">${showMap ? `Map ${getMap(q.mapId).index} · ` : ''}${q.tierHint}</span>
          </div>
          <p>${q.desc.replace(/^Optional: (.)/, (_, c) => c.toUpperCase())}</p>
          <div class="reward-row">${lootChips(q.rewards)}</div>
        </div>
        <div class="list-side quest-side">${side}</div>
      </div>
    `;
  }

  bountyCard(b, idx) {
    const ready = b.progress >= b.target;
    return `
      <div class="bounty-card ${ready ? 'ready' : ''}">
        <strong>${b.title}</strong>
        <p>${b.desc.replace('{n}', b.target)}${b.mapId && MAP_BY_ID[b.mapId] && !b.desc.includes(MAP_BY_ID[b.mapId].name) ? ` <span class="nowrap">(${MAP_BY_ID[b.mapId].name})</span>` : ''}</p>
        <div class="bounty-prog">${progBar(b.progress, b.target, ready ? 'is-full' : '')}<span>${Math.min(b.progress, b.target)}/${b.target}</span></div>
        <div class="bounty-foot">
          <span class="bounty-pay">${currencyChip('gold', b.rewardGold)}${currencyChip('silver', b.rewardSilver)}</span>
          ${ready
            ? `<button class="btn-gold btn-sm" data-claim-bounty="${idx}" aria-label="Claim ${b.title}">Claim</button>`
            : '<span class="xs muted">Auto-claims</span>'}
        </div>
      </div>
    `;
  }

  // === TOWN: GEAR SHOP AND BAG ===

  gearViewToggle(state) {
    const view = this.filters.gearView;
    return `
      <div class="seg seg-2" role="group" aria-label="Craft or upgrade gear">
        <button data-filter="gearView:buy" class="${view === 'buy' ? 'on' : ''}" aria-pressed="${view === 'buy'}">Craft Gear</button>
        <button data-filter="gearView:bag" class="${view === 'bag' ? 'on' : ''}" aria-pressed="${view === 'bag'}">My Gear &amp; Upgrade (${state.ownedEquipment.length})</button>
      </div>
    `;
  }

  townGear(state) {
    const { gearRole, gearSlot } = this.filters;
    const highest = getHighestUnlockedMapIndex(state);
    const all = Object.values(EQUIPMENT);
    const stock = all.filter(eq => (eq.minMap || 1) <= highest
      && (gearRole === 'all' || eq.role === gearRole)
      && (gearSlot === 'all' || eq.slot === gearSlot));
    const nextMap = Math.min(...all.map(eq => eq.minMap || 1).filter(m => m > highest));
    const note = Number.isFinite(nextMap)
      ? `Class Gear Templates (Rank 1–5) · Prismcore unlocks Map ${nextMap}`
      : 'All 5 Class Sets in stock (Rank 1–5)';

    return `
      <div class="gear-toolbar">
        ${this.gearViewToggle(state)}
        <span class="section-note">${note}</span>
      </div>
      <div class="filter-row">
        ${pills('gearSlot', [ALL, ...GEAR_SLOTS], gearSlot, 'Filter by slot')}
        ${pills('gearRole', [ALL, ...ROLES], gearRole, 'Filter by role')}
      </div>
      ${stock.length ? `
        <div class="shop-grid">
          ${stock.map(eq => {
            const ownedItems = state.ownedEquipment.filter(o => o.equipId === eq.id);
            const owned = ownedItems.length;
            const bestRank = owned ? Math.max(...ownedItems.map(o => Math.max(1, Number(o.rank) || 1))) : 0;
            const maxStats = getGearRankStats(eq.id, MAX_GEAR_RANK);
            return `
              <div class="shop-card">
                <strong class="shop-name">${eq.name}</strong>
                <div class="gear-line">${gearTags(eq)}</div>
                <p><strong>R1:</strong> ${gearStatsText(eq.stats)}</p>
                <div class="gear-next">R${MAX_GEAR_RANK} max: ${gearStatsText(maxStats)}</div>
                <div class="shop-foot">
                  <span>${owned ? `Owned ${owned} (Best R${bestRank})` : 'Upgrade R1 → R5'}</span>
                  ${buyButton(state, `data-buy-eq="${eq.id}"`, `Craft ${eq.name} (R1)`, getShopCost(state, eq.cost), '<span class="btn-word">Craft R1</span>')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : '<p class="empty-note">Nothing in stock matches both filters yet.</p>'}
    `;
  }

  townBag(state) {
    const { bagSlot } = this.filters;
    const items = state.ownedEquipment
      .map(item => ({ item, eq: EQUIPMENT[item.equipId], owner: gearOwner(state, item.uid) }))
      .filter(({ eq }) => eq && (bagSlot === 'all' || eq.slot === bagSlot))
      .sort((a, b) => (b.item.rank || 1) - (a.item.rank || 1) || a.eq.name.localeCompare(b.eq.name));
    return `
      <div class="gear-toolbar">
        ${this.gearViewToggle(state)}
        <button class="btn-ghost btn-sm" id="btnSellJunk" title="Sells unequipped Rank 1 duplicates when you own a higher-rank copy or 2+ spares. Equipped and Rank 2+ gear is kept.">Sell Lower-Rank Duplicates</button>
      </div>
      <div class="filter-row">${pills('bagSlot', [ALL, ...GEAR_SLOTS], bagSlot, 'Filter by slot')}</div>
      ${items.length ? `
        <div class="gear-list in-town">
          ${items.map(({ item, eq, owner }) => {
            const rank = Math.max(1, Number(item.rank) || 1);
            const nextStats = rank < MAX_GEAR_RANK ? getGearRankStats(eq.id, rank + 1) : null;
            return `
              <div class="gear-item">
                <div class="gear-main">
                  <div class="gear-line"><strong>${gearName(item)}</strong>${gearRankPips(rank)}${gearTags(eq)}</div>
                  <div class="gear-stats">${gearStatsText(getEquipmentStats(item))}</div>
                  ${nextStats ? `<div class="gear-next">Next R${rank + 1}: ${gearStatsText(nextStats)}</div>` : ''}
                  <div class="gear-delta">${owner
                    ? `<span class="owner-tag">${renderAvatar(CHAR_BY_ID[owner.id], owner.tier, 26)}Equipped by ${CHAR_BY_ID[owner.id].name}</span>`
                    : '<span class="delta">In bag</span>'}</div>
                </div>
                ${this.gearActions(state, item, owner)}
              </div>
            `;
          }).join('')}
        </div>
      ` : `<p class="empty-note">${state.ownedEquipment.length ? 'Nothing here for this slot.' : 'No gear yet. Craft a Class Gear Template above or open chests on the map.'}</p>`}
    `;
  }

  townTomes(state) {
    const stockedElements = new Set(TOME_SHOP_IDS.map(sid => SKILLS[sid]?.element).filter(Boolean));
    const tomeElement = stockedElements.has(this.filters.tomeElement) ? this.filters.tomeElement : 'all';
    const tomeDiscipline = DISCIPLINES[this.filters.tomeDiscipline] ? this.filters.tomeDiscipline : 'all';
    const elements = [ALL, ...Object.values(ELEMENTS).filter(e => stockedElements.has(e.id)).map(e => ({ id: e.id, label: e.name }))];
    const disciplines = [ALL, ...Object.values(DISCIPLINES).map(d => ({ id: d.id, label: d.name }))];
    const tomes = TOME_SHOP_IDS.filter(sid => {
      if (!SKILLS[sid] || !TOME_PRICES[sid]) return false;
      if (tomeElement !== 'all' && SKILLS[sid].element !== tomeElement) return false;
      if (tomeDiscipline !== 'all' && getTomeDiscipline(sid)?.id !== tomeDiscipline) return false;
      return true;
    });
    return `
      <div class="filter-row">
        ${pills('tomeDiscipline', disciplines, tomeDiscipline, 'Filter by discipline')}
        ${pills('tomeElement', elements, tomeElement, 'Filter by element')}
        <span class="section-note">Each Tome belongs to 1 of 4 Disciplines — equippable in the Flex slot of matching heroes</span>
      </div>
      <div class="shop-grid">
        ${tomes.map(sid => {
          const sk = SKILLS[sid];
          const disc = getTomeDiscipline(sid);
          return `
            <div class="shop-card">
              <div class="skill-line">${elDot(sk.element)}<strong>${sk.name}</strong>${skillTags(sk)}</div>
              <p>${sk.desc}</p>
              <div class="shop-foot">
                <span>${disc ? `<span class="discipline-pill" style="--disc-col:${disc.color}" title="${esc(disc.identity)}">${esc(disc.name)}</span>` : (ELEMENTS[sk.element]?.name || '')}</span>
                ${state.ownedTomes.includes(sid)
                  ? '<span class="done-text">Owned</span>'
                  : buyButton(state, `data-buy-tome="${sid}"`, `Buy ${sk.name}`, getShopCost(state, TOME_PRICES[sid]))}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  townMaterials(state) {
    const qty = Number(this.filters.matQty);
    return `
      <div class="filter-row">
        ${pills('matQty', [1, 5, 10].map(n => ({ id: String(n), label: `Buy ${n}` })), this.filters.matQty, 'Amount to buy')}
        <span class="section-note">Common materials cost Silver. Rare ones also cost Gold.</span>
      </div>
      <div class="shop-grid">
        ${Object.values(MATERIALS).map(m => {
          const total = Object.fromEntries(costKeys(m.cost).map(k => [k, getShopCost(state, m.cost)[k] * qty]));
          const firstMap = MATERIAL_SHOP_MAP[m.id] || 1;
          const stocked = getHighestUnlockedMapIndex(state) >= firstMap || (state.materials[m.id] || 0) > 0;
          return `
            <div class="shop-card">
              <strong class="shop-name"><span class="dot" style="background:${m.color}"></span>${m.name}</strong>
              <p>${m.desc}</p>
              <div class="shop-foot">
                <span>Have ${num(state.materials[m.id])}</span>
                ${stocked
                  ? buyButton(state, `data-buy-mat="${m.id}"`, `Buy ${qty} ${m.name}`, total)
                  : `<span class="lock-note">${ICONS.lock}<span>Map ${firstMap}</span></span>`}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  townUpgrades(state) {
    return `
      <div class="town-toolbar"><span>Permanent account-wide buildings (Lv.1–5). Higher levels cost sharply more for smaller gains.</span></div>
      <div class="row-list">
        ${TOWN_UPGRADES.map(u => {
          const maxLv = u.levels.length;
          const lv = getTownUpgradeLevel(state, u.id);
          const maxed = lv >= maxLv;
          const next = getNextTownUpgradeLevel(state, u.id);
          const totalDesc = lv > 0 ? formatBonusEffect(getTownUpgradeTotalEffect(u.id, lv)) : '';
          const pips = Array.from({ length: maxLv }, (_, i) =>
            `<span class="upg-pip ${i < lv ? 'on' : ''}"></span>`
          ).join('');
          const side = maxed
            ? '<span class="xs done-text">Max Level</span>'
            : buyButton(
                state,
                `data-buy-upg="${u.id}"`,
                `${lv > 0 ? 'Upgrade' : 'Build'} ${u.name} to Lv.${next.level}`,
                getShopCost(state, next.cost)
              );
          return `
            <div class="list-card ${maxed ? 'done' : ''}">
              <div class="list-main">
                <div class="upg-head">
                  <strong>${u.name}</strong>
                  <span class="upg-lvl">Lv.${lv}/${maxLv}</span>
                  <span class="upg-pips" aria-hidden="true">${pips}</span>
                </div>
                <p class="upg-meta">${totalDesc ? `Active: <strong>${totalDesc}</strong>` : u.summary}</p>
                ${next ? `<p class="upg-next">Next (Lv.${next.level}): ${next.desc}</p>` : ''}
              </div>
              <div class="list-side list-side-cost">${side}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  wireTownModal(state) {
    this.wireFilters();
    this.wireGearActions(state);
    this.on('[data-town-tab]', (el) => {
      sfx.tap();
      this.townTab = el.dataset.townTab;
      this.otherQuestIds = null;
      this.render();
    });

    this.on('#btnOpenAtlas', () => {
      sfx.tap();
      this.openAtlas();
    });

    this.on('#btnClaimExploration', () => this._claimExploration(state, state.currentMapId));

    this.on('[data-claim-bounty]', (el) => {
      const res = claimBounty(state, Number(el.dataset.claimBounty));
      if (!res.ok) {
        this.toast(res.reason || 'That bounty is not finished', '#f59e0b');
        return;
      }
      sfx.pickup();
      this.toast(`${res.title}: ${costAriaLabel(res)}`, '#f59e0b');
      this._changed();
    });

    const claim = (questIds) => {
      const claimed = questIds.map(id => claimQuest(state, id)).filter(res => res?.ok);
      if (!claimed.length) return;
      sfx.rankUp();
      const joined = claimed.map(r => CHAR_BY_ID[r.quest?.rewards?.unlockChar]?.name).filter(Boolean);
      const opened = claimed
        .map(r => r.newlyUnlockedMap && (MAP_BY_ID[r.newlyUnlockedMap.id || r.newlyUnlockedMap]?.name))
        .filter(Boolean);
      const parts = [claimed.length === 1 ? `${claimed[0].quest.title} complete` : `${claimed.length} quests complete`];
      if (joined.length) parts.push(`${listNames(joined)} joined`);
      if (opened.length) parts.push(`${listNames(opened)} opened on the World Map`);
      this.toast(parts.join('. '), '#f59e0b');
      this._changed();
    };
    this.on('[data-claim-quest]', (el) => claim([el.dataset.claimQuest]));
    this.on('#btnClaimAll', () => claim(readyQuests(state).map(q => q.id)));

    this.on('#btnSellJunk', () => {
      const res = sellJunkEquipment(state);
      if (!res.count) {
        this.toast('No lower-tier extras to sell', '#f59e0b');
        return;
      }
      sfx.pickup();
      this.toast(`Sold ${plural(res.count, 'item')} for ${costAriaLabel(res)}`, '#38bdf8');
      this._changed();
    });

    const purchase = (res, sound, message) => {
      if (!res.ok) {
        if (res.reason) this.toast(res.reason, '#f59e0b');
        return;
      }
      sound();
      if (message) this.toast(message, '#38bdf8');
      this._changed();
    };
    this.on('[data-buy-eq]', ({ dataset: { buyEq } }) =>
      purchase(buyEquipment(state, buyEq), () => sfx.pickup(), `Crafted ${EQUIPMENT[buyEq].name} (R1)`));
    this.on('[data-buy-tome]', ({ dataset: { buyTome: id } }) =>
      purchase(buyTome(state, id), () => sfx.pickup(), `Bought ${SKILLS[id].name}. Equip it in Squad`));
    this.on('[data-buy-mat]', ({ dataset: { buyMat } }) =>
      purchase(buyMaterial(state, buyMat, Number(this.filters.matQty)), () => sfx.pickup()));
    this.on('[data-buy-upg]', ({ dataset: { buyUpg } }) => {
      const res = buyTownUpgrade(state, buyUpg);
      purchase(res, () => sfx.rankUp(), res.ok ? `${res.name} upgraded to Lv.${res.newLevel}/${res.maxLevel}` : '');
    });
  }

  // === GLOBAL BONUSES AND RESONANCE ===

  renderGlobalsModal() {
    const state = this.getState();
    const g = computeGlobalBonuses(state);
    const bonuses = [
      ['HP', g.hpPct], ['ATK', g.atkPct], ['DEF', g.defPct],
      ['SPD', g.spdPct], ['Crit', g.critPct], ['Shields', g.shieldPct],
      ['Healing', g.healPct], ['Reactions', g.reactionPct], ['Weakness', g.weakPct],
      ['XP', g.xpPct], ['Drops', g.dropPct], ['Move Speed', g.moveSpeedPct],
      ['Shop Prices', g.shopDiscountPct, '−'],
    ];
    const focus = Math.round((g.startFocus || 0) * 100) / 100;
    this.mount(`
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="Global Bonuses">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>Global Bonuses</span></h2>
            <div class="modal-sub">From Tier Ascensions, Town Upgrades, and your Squad Leader (+1 Tier)</div>
          </div>
          ${CLOSE_BUTTON}
        </div>
        <div class="modal-body stack" data-scroll="globals">
          <div class="bonus-grid">
            ${bonuses.map(([label, val, sign = '+']) => `
              <div class="${val ? '' : 'zero'}"><span>${label}</span><strong>${val ? sign : ''}${pct(val)}</strong></div>
            `).join('')}
            <div class="${focus ? '' : 'zero'}"><span>Starting Focus</span><strong>${focus ? '+' : ''}${focus}</strong></div>
          </div>
          ${this.resonanceBanner(state)}
          <div class="section-lbl">Active Sources</div>
          ${g.sources.length ? `
            <div class="row-list">
              ${g.sources.map(s => {
                const heroDef = s.charId ? CHAR_BY_ID[s.charId] : null;
                const heroTier = heroDef ? (state.roster?.[s.charId]?.tier || 1) : 1;
                const badge = heroDef
                  ? renderAvatar(heroDef, heroTier, 36)
                  : `<span class="source-icon-badge" aria-hidden="true">${ICONS.town}</span>`;
                return `
                  <div class="list-card ${s.isLeader ? 'is-leader-source' : ''}">
                    ${badge}
                    <div class="list-main">
                      <strong>${s.name}${s.isLeader ? ' <span class="leader-tag">★ Leader +1</span>' : ''}</strong>
                      <p>${s.desc.replace(' per Rank-Up', ' per ascension')}${s.ranks > 1 ? ` · ${s.ranks} ascensions active` : (s.isLeader ? ' · 1 ascension active' : '')}</p>
                    </div>
                    ${elBadge(s.element)}
                  </div>
                `;
              }).join('')}
            </div>
          ` : '<p class="empty-note">Pick a Squad Leader, ascend a hero to Tier 2, or build a town upgrade to earn your first bonus.</p>'}
        </div>
      </div>
    `);
  }

  // === GUIDE AND SAVE DATA ===

  renderGuideModal() {
    const state = this.getState();
    const tabs = [
      { id: 'guide', icon: ICONS.book, label: 'Guide' },
      { id: 'save', icon: ICONS.save, label: 'Save Data' },
      { id: 'playtest', icon: ICONS.sliders, label: 'Playtest' },
    ];
    let body = this.guideBody();
    if (this.guideTab === 'save') body = this.saveDataBody();
    else if (this.guideTab === 'playtest') body = this.playtestBody(state);

    this.mount(`
      <div class="modal-card tall" role="dialog" aria-modal="true" aria-label="Guide">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>Guide &amp; Settings</span></h2>
            <div class="modal-sub">How things work, save backup, and temporary playtest tools</div>
          </div>
          ${CLOSE_BUTTON}
        </div>
        ${this.tabBar(tabs, this.guideTab, 'guide-tab')}
        <div class="modal-body" data-scroll="guide-${this.guideTab}">
          ${body}
        </div>
      </div>
    `);

    this.on('[data-guide-tab]', (el) => {
      sfx.tap();
      this.guideTab = el.dataset.guideTab;
      this.render();
    });
    if (this.guideTab === 'save') this.wireSaveData();
    else if (this.guideTab === 'playtest') this.wirePlaytest(state);
  }

  guideBody() {
    const caps = [1, 2, 3, 4, 5].map(getTierLevelCap).join(' / ');
    const entries = [
      ['Moving', 'Tap the map or use <kbd>WASD</kbd>. Walk over Silver caches, material nodes, and open chests to collect them. Each one is a one-time find.'],
      ['World Map', 'Finish both Story quests on a map to open the next. Travel is free, and older maps stay open for farming.'],
      ['Silver', 'Comes from every battle, ground caches, and selling gear. Patrols pay about 20% more on each new map, so farm the newest one you can clear safely.'],
      ['Gold', 'Comes from quests, bounties, Guardians, and bosses. For a steady loop, spar the boss and Guardian on your newest map with bounties active.'],
      ['Practice', 'Your squad heals to full HP after every overworld fight, and beaten squads stay cleared as spar camps. Tap a cleared camp (or press <kbd>E</kbd>) to Spar for ~50% XP, 40% Silver, ~45% material chance, Bounties, and full rematch Gold — or launch <strong>Auto-Spar (3×)</strong> to auto-repeat hands-free at 3× speed for ~50% XP, 25% Silver, ~20% material chance, and 50% rematch Gold (stops on Defeat or Tier cap).'],
      ['Leader', 'Pick any active hero (Front or Back row) as your Squad Leader in Team Setup. Your Leader walks in front on the map and grants +1 bonus Tier of their Global Bonus right away, even at Tier 1.'],
      ['Skills', 'Every hero has a focused 3-skill kit: a bespoke Basic attack, an exclusive Signature skill (with conditional ✦ SURGE bonuses), and 1 customizable Flex slot chosen from their 2 personal Aspects and 3 Discipline Tomes (Guardian, Conduit, Catalyst, or Executioner).'],
      ['Town Upgrades', 'Permanent account-wide buildings in Town can be upgraded from Lv.1 to Lv.5, with diminishing returns and sharply rising costs at higher levels.'],
      ['Tiers', `Level caps are ${caps}. At the cap a hero stops earning XP and can Ascend: back to Lv.1 of the next Tier, a higher cap, and a permanent Global Bonus. They start a little weaker and pass their old peak within 8 to 14 levels.`],
      ['Chest Guardians', 'Each map has a Guardian protecting its best chest. Every one has a mechanic, and the preview screen tells you what counters it.'],
      ['Loadouts', 'Save up to five teams with their skills, gear, and stances in Team Setup. Useful sets are one for farming, one for bosses, and one for leveling the bench.'],
      ['Gear', '5 Class Sets (Bulwark, Aetherweave, Wildfire, Tempo, and Prismcore at Map 9) × 3 slots. Craft Rank 1 pieces in Town or find higher-rank drops in chests, then upgrade any piece from Rank 1 to Rank 5 in My Gear or Hero Build.'],
      ['Resonance Forge', 'Opens after Map 10. Adds Team Resonance, 2- and 3-piece Class Gear Set bonuses, and Auto-Battle stances.'],
      ['Aether Spire', 'Accessible anytime from the Sanctuary Hub (or the Map 20 crown). Climb smoothly scaling endgame floors (F1–F100+, recommended Tier 5 Lv.100+) with first-clear rewards and hands-free Auto-Climb to test squads and Global Bonuses.'],
      ['Battle', 'Pick a skill, then tap a target. Melee skills must hit the front row while anyone there is standing.'],
      ['Focus', 'Basic skills build Focus (+1 or +2 FOC) for the whole team; stronger skills spend it. Base cap is 5 FOC — Lyra (+2), Zeph (+1), and Nori (+1) expand the bar up to 8 FOC to power 6–7 FOC Ultimates.'],
      ['Elements', 'Water beats Fire, Fire beats Wind, Wind beats Earth, Earth beats Water. Weakness hits deal 1.5× and resisted hits 0.75×. Aether is neutral. Prism deals and takes 1.5×. A skill matching its hero\'s element is 15% stronger.'],
      ['Reactions', 'Elemental hits can prime a target. Hit a primed target with a different element to set off a reaction.'],
      ['Bosses', 'Interrupt a charging boss with its weakness or a reaction. Prism bosses need a reaction.'],
      ['Shortcuts', '<kbd>H</kbd> Sanctuary Hub, <kbd>P</kbd> Squad, <kbd>T</kbd> Town, <kbd>M</kbd> World Map, <kbd>G</kbd> Global bonuses, <kbd>A</kbd> Auto-Battle, <kbd>S</kbd> Speed, <kbd>Esc</kbd> Close'],
    ];
    return `<dl class="guide-list">${entries.map(([term, text]) => `<dt>${term}</dt><dd>${text}</dd>`).join('')}</dl>`;
  }

  // TEMPORARY PLAYTEST TOOLS — remove before final release
  playtestBody(state) {
    const mult = this.playtestMult === 10 ? 10 : 1;
    const silverAmt = 500 * mult;
    const goldAmt = 50 * mult;
    const activeIds = getActivePartyIds(state);
    const activeSet = new Set(activeIds);
    const unlockedChars = CHARACTERS
      .filter(c => state.roster[c.id]?.unlocked)
      .sort((a, b) => Number(activeSet.has(b.id)) - Number(activeSet.has(a.id)));

    return `
      <div class="playtest-banner">
        <strong>Temporary Playtest Tools</strong>
        <p>Quick progression helpers for playtesting (to be removed before release). Level-ups stop at each hero's current Tier cap.</p>
      </div>

      <div class="playtest-toolbar">
        <span class="section-lbl">Step Multiplier</span>
        <div class="seg" role="group" aria-label="Playtest multiplier">
          <button class="pill ${mult === 1 ? 'on' : ''}" data-pt-mult="1" aria-pressed="${mult === 1}">1×</button>
          <button class="pill ${mult === 10 ? 'on' : ''}" data-pt-mult="10" aria-pressed="${mult === 10}">10×</button>
        </div>
      </div>

      <div class="section-lbl">Grant Currency</div>
      <div class="playtest-actions">
        <button class="btn-ghost btn-sm" id="btnPtSilver">+${num(silverAmt)} Silver</button>
        <button class="btn-ghost btn-sm" id="btnPtGold">+${num(goldAmt)} Gold</button>
        <button class="btn-primary btn-sm" id="btnPtBoth">+${num(silverAmt)} Silver &amp; +${num(goldAmt)} Gold</button>
      </div>

      <div class="section-lbl">Level Up Squad</div>
      <div class="playtest-actions">
        <button class="btn-primary btn-sm" id="btnPtLvlActive">+${mult} Lv · Active Squad (${activeIds.length})</button>
        <button class="btn-ghost btn-sm" id="btnPtLvlAll">+${mult} Lv · All Unlocked (${unlockedChars.length})</button>
      </div>

      <div class="section-lbl">Level Up Individual Hero</div>
      <div class="playtest-hero-grid">
        ${unlockedChars.map(c => {
          const inst = state.roster[c.id];
          const cap = getTierLevelCap(inst.tier || 1);
          const atCap = (inst.level || 1) >= cap;
          const isActive = activeSet.has(c.id);
          return `
            <div class="playtest-hero-row ${isActive ? 'is-active' : ''}">
              ${renderAvatar(c, inst.tier, 32)}
              <div class="playtest-hero-info">
                <strong>${c.name}${isActive ? ' <span class="xs muted">· Active</span>' : ''}</strong>
                <span class="xs muted">T${inst.tier} Lv.${inst.level}/${cap}</span>
              </div>
              <button class="btn-ghost btn-sm" data-pt-lvl-char="${c.id}" ${atCap ? 'disabled' : ''}>${atCap ? 'At Cap' : `+${mult} Lv`}</button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  wirePlaytest(state) {
    const mult = () => (this.playtestMult === 10 ? 10 : 1);

    this.on('[data-pt-mult]', (el) => {
      sfx.tap();
      this.playtestMult = Number(el.dataset.ptMult) === 10 ? 10 : 1;
      this.render();
    });

    this.on('#btnPtSilver', () => {
      const m = mult();
      const res = debugGrantCurrency(state, { silver: 500 * m });
      if (res.ok) {
        sfx.pickup();
        this.toast(`Playtest: +${num(res.silver)} Silver`, '#38bdf8');
        this._changed();
      }
    });

    this.on('#btnPtGold', () => {
      const m = mult();
      const res = debugGrantCurrency(state, { gold: 50 * m });
      if (res.ok) {
        sfx.pickup();
        this.toast(`Playtest: +${num(res.gold)} Gold`, '#f59e0b');
        this._changed();
      }
    });

    this.on('#btnPtBoth', () => {
      const m = mult();
      const res = debugGrantCurrency(state, { silver: 500 * m, gold: 50 * m });
      if (res.ok) {
        sfx.pickup();
        this.toast(`Playtest: +${num(res.silver)} Silver & +${num(res.gold)} Gold`, '#4ade80');
        this._changed();
      }
    });

    const runLevelUp = (ids, label) => {
      const m = mult();
      const res = debugLevelUpHeroes(state, ids, m);
      if (!res.ok) {
        this.toast(`${label}: already at current Tier level cap`, '#f59e0b');
        return;
      }
      sfx.rankUp();
      this.toast(`Playtest: ${label} +${m} Lv (${res.leveledCount} ${res.leveledCount === 1 ? 'hero' : 'heroes'} leveled)`, '#4ade80');
      this._changed();
    };

    this.on('#btnPtLvlActive', () => runLevelUp(getActivePartyIds(state), 'Active Squad'));
    this.on('#btnPtLvlAll', () => {
      const ids = CHARACTERS.filter(c => state.roster[c.id]?.unlocked).map(c => c.id);
      runLevelUp(ids, 'All Unlocked');
    });
    this.on('[data-pt-lvl-char]', (el) => {
      const id = el.dataset.ptLvlChar;
      runLevelUp([id], CHAR_BY_ID[id]?.name || id);
    });
  }

  saveDataBody() {
    return `
      <div class="save-section">
        <strong>Export</strong>
        <p>Your game saves in this browser. Copy a save code to back it up or move it to another device.</p>
        <button class="btn-primary btn-sm" id="btnCopySave">Copy Save Code</button>
      </div>
      <div class="save-section">
        <strong>Import</strong>
        <p>Paste a save code to replace the game in this browser.</p>
        <textarea id="saveCodeInput" rows="4" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Save code" placeholder="AB1:…"></textarea>
        <button class="btn-ghost btn-sm" id="btnLoadSave">Load Save Code</button>
      </div>
      <div class="save-section">
        <strong>Start Over</strong>
        <p>Erases all progress in this browser. Copy a save code first if you may want it back.</p>
        <button class="btn-danger btn-sm" id="btnResetSave">Reset Save</button>
      </div>
    `;
  }

  /** Hands a whole new state to the game, or reloads when nothing is listening for it. */
  _replaceState(newState, message) {
    this.onDismissCallback = null;
    if (!this.callbacks?.onReplaceState) {
      saveState(newState);
      location.reload();
      return;
    }
    this.callbacks.onReplaceState(newState);
    if (this.isOpen()) this.close();
    this.toast(message, '#4ade80');
  }

  /** Resolves to true only once the text really is on the clipboard. */
  async _copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // No clipboard API over plain http (a phone on the local network), so copy a selection instead
      const field = document.createElement('textarea');
      field.value = text;
      field.readOnly = true;
      field.className = 'copy-source';
      this.root.appendChild(field);
      field.select();
      field.setSelectionRange(0, text.length);
      const copied = document.execCommand('copy');
      field.remove();
      return copied;
    }
  }

  wireSaveData() {
    const input = this.root.querySelector('#saveCodeInput');

    this.on('#btnCopySave', async () => {
      const code = exportSaveString(this.getState());
      if (await this._copyText(code)) {
        sfx.pickup();
        this.toast('Save code copied', '#4ade80');
      } else if (input) {
        input.value = code;
        input.select();
        this.toast('Copy was blocked. The code is selected in the box below.', '#f59e0b');
      }
    });

    this.on('#btnLoadSave', () => {
      const code = input.value.trim();
      if (!code) {
        this.toast('Paste a save code first', '#f59e0b');
        return;
      }
      // importSaveString writes the save as soon as it decodes, so ask first
      if (!confirm('Replace your current game with this save code?')) return;
      const res = importSaveString(code);
      if (!res.ok || !res.state) {
        this.toast(res.reason || 'That save code could not be read', '#f59e0b');
        return;
      }
      this._replaceState(res.state, 'Save loaded');
    });

    this.on('#btnResetSave', () => {
      if (confirm('Erase all progress and start over?')) this._replaceState(resetState(), 'New game started');
    });
  }

  // === LEGACY SAVE PROMPT ===

  renderLegacyModal() {
    const { code, copyFailed } = this.legacyPrompt;
    this.mount(`
      <div class="modal-card legacy-card" role="dialog" aria-modal="true" aria-label="Aetherbound has been overhauled">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>Welcome back</span></h2>
            <div class="modal-sub">Choose how to continue. You will only be asked once.</div>
          </div>
        </div>
        <div class="modal-body" data-scroll="legacy">
          <p>Aetherbound has been overhauled with illustrated world regions, sculpted labyrinth maps, denser encounters, and new tactical mechanics. Starting a fresh Story Mode gives you the intended experience — your current save backup code will be copied automatically.</p>
          ${copyFailed ? `
            <p class="legacy-warn" role="alert">Your browser blocked the copy, so nothing has been changed yet. Copy the code below yourself, then start fresh.</p>
          ` : ''}
          <details class="legacy-backup" ${copyFailed ? 'open' : ''}>
            <summary>Backup code for your current save</summary>
            <textarea id="legacyCode" rows="3" readonly spellcheck="false" aria-label="Backup code"></textarea>
            <div class="legacy-backup-foot">
              <button class="btn-ghost btn-sm" id="btnLegacyCopy">Copy Backup</button>
              <span class="xs muted">Load it any time from ? → Save Data</span>
            </div>
          </details>
        </div>
        <div class="legacy-actions">
          <button class="btn-primary" id="btnLegacyFresh">${copyFailed ? 'I Saved My Code — Start Fresh' : 'Start Fresh Story Mode (Recommended)'}</button>
          <button class="btn-ghost" id="btnLegacyKeep">Keep Existing Roster</button>
        </div>
      </div>
    `);

    const field = this.root.querySelector('#legacyCode');
    field.value = code;
    field.onclick = () => field.select();

    this.on('#btnLegacyCopy', async () => {
      if (await this._copyText(code)) {
        sfx.pickup();
        this.toast('Backup code copied', '#4ade80');
      } else {
        field.select();
        this.toast('Copy was blocked. The code is selected, so copy it by hand.', '#f59e0b');
      }
    });

    this.on('#btnLegacyFresh', async () => {
      const prompt = this.legacyPrompt;
      if (prompt.busy) return;
      prompt.busy = true;
      sfx.tap();
      const copied = copyFailed || await this._copyText(code);
      prompt.busy = false;
      if (!copied) {
        // Never wipe a roster whose backup did not reach the clipboard without saying so
        prompt.copyFailed = true;
        this.render();
        return;
      }
      this._replaceState(
        resetToFreshStoryState(),
        copyFailed ? 'Starting Fresh Story Mode.' : 'Backup copied! Starting Fresh Story Mode.'
      );
    });

    this.on('#btnLegacyKeep', () => {
      sfx.tap();
      dismissLegacyPrompt(this.getState());
      this.close();
      this.toast('Keeping your existing roster', '#4ade80');
    });
  }

  // === ENCOUNTER ===

  encounterHint(units) {
    const boss = units.find(u => u.isBoss);
    const best = bestElementsAgainst(units);
    const parts = [best.length
      ? `<span>Weak to</span>${best.map(elBadge).join('')}`
      : '<span>No elemental weakness</span>'];
    if (boss) {
      parts.push(`<span class="muted">${['prism', 'aether'].includes(boss.element)
        ? 'Use a reaction to stop its charge'
        : 'Weakness hits and reactions stop its charge'}</span>`);
    }
    return parts.join('');
  }

  /** The gimmick a Guardian or Boss brings, and what to change before fighting it. */
  mechanicCard(state, sq) {
    const known = MECHANICS[sq.mechanic];
    if (!known && !sq.mechanicName && !sq.mechanicTip) return '';
    const [tipEffect, tipCounter] = (sq.mechanicTip || '').split(' — ');
    const effect = tipEffect || known?.effect || '';
    const counter = tipCounter || known?.counter || '';
    const chest = sq.guardsChest && getMap(state.currentMapId).chests.find(c => c.id === sq.guardsChest);
    const activeIds = getActivePartyIds(state);
    const mentioned = findMentionedSkills(sq.mechanicTip);
    const backups = (known?.skills || []).map(id => SKILLS[id]).filter(sk => sk && !mentioned.includes(sk));
    const counterActions = [];
    for (const sk of [...mentioned, ...backups]) {
      if (counterActions.length >= MAX_COUNTER_SKILLS) break;
      const equippedBy = activeIds.find(id => resolveHybridEquippedSkills(id, state.roster[id]?.equippedSkills, CHAR_BY_ID[id]?.startingSkills).includes(sk.id));
      if (equippedBy) {
        counterActions.push(`<span class="counter-pill is-equipped">✓ ${esc(sk.name)} equipped</span>`);
      } else {
        const canEquip = activeIds.some(id => {
          if (!isLegalFlexSkill(id, sk.id)) return false;
          const isAspect = (HERO_CURATED_CONFIG[id]?.aspects || []).includes(sk.id);
          return isAspect
            || (state.ownedTomes || []).includes(sk.id)
            || (state.roster[id]?.learnedSkills || []).includes(sk.id);
        });
        if (canEquip) {
          counterActions.push(`<button class="btn-ghost btn-sm counter-equip-btn" data-quick-equip-skill="${sk.id}">Equip ${esc(sk.name)}</button>`);
        }
      }
    }
    return `
      <div class="mechanic-card">
        <div class="mechanic-head">
          <span class="mechanic-badge">${sq.mechanicName || known?.name || 'Special mechanic'}</span>
          <span>${effect}</span>
        </div>
        ${counter ? `<p><strong>Counter</strong> ${counter.charAt(0).toUpperCase()}${counter.slice(1)}</p>` : ''}
        ${chest ? `<p><strong>Guards</strong> ${chest.label}${state.openedChests?.[chest.id] ? ' (opened)' : ''}</p>` : ''}
        ${counterActions.length ? `<div class="mechanic-actions">${counterActions.join('')}</div>` : ''}
      </div>
    `;
  }

  /** The regional rule both sides fight under here, if any. */
  modifierLine(state, sq) {
    const mod = battleModifierInfo(sq.battleModifier || getMap(state.currentMapId).battleModifier);
    if (!mod) return '';
    return `
      <div class="mod-line" style="--mod:${mod.color}">
        <span class="mod-pill"><span>${mod.name}</span></span>
        <span>${mod.desc}</span>
      </div>
    `;
  }

  /** What a spar pays. Mirrors the practice / auto-spar branches of BattleEngine.finishBattle(). */
  practicePayout(sq) {
    const rematch = Math.round(sq.rematchGold || 0);
    const stdSilver = Math.max(1, Math.round((sq.silver || 0) * 0.40));
    const autoSilver = Math.max(1, Math.round((sq.silver || 0) * 0.25));
    const autoGold = Math.round(rematch * 0.50);
    return `
      <p class="practice-note"><strong>Spar (1×–2×):</strong> ~50% XP · 40% Silver · ~45% Mats${rematch > 0 ? ` · +${num(rematch)}G` : ''} · Bounties</p>
      <div class="reward-row enc-rewards">${rewardChips({ silver: stdSilver, gold: rematch }, {})}</div>
      ${this.onAutoSparCallback ? `
        <p class="practice-note autospar-tradeoff"><strong>Auto-Spar (3× repeat):</strong> ~50% XP · 25% Silver (+${num(autoSilver)}S) · ~20% Mats${rematch > 0 ? ` · 50% Gold (+${num(autoGold)}G)` : ''} · Auto-stops on Defeat or Tier Cap</p>
      ` : ''}
    `;
  }

  _quickEquipCounterSkill(state, skillId) {
    const sk = SKILLS[skillId];
    if (!sk) return;
    const activeIds = getActivePartyIds(state);
    if (activeIds.some(id => resolveHybridEquippedSkills(id, state.roster[id]?.equippedSkills, CHAR_BY_ID[id]?.startingSkills).includes(skillId))) return;

    const eligible = activeIds.filter(id => {
      const inst = state.roster[id];
      if (!inst || !isLegalFlexSkill(id, skillId)) return false;
      if ((HERO_CURATED_CONFIG[id]?.aspects || []).includes(skillId)) return true;
      if ((state.ownedTomes || []).includes(skillId)) return true;
      return (inst.learnedSkills || []).includes(skillId);
    });
    if (!eligible.length) {
      this.toast(`No active hero's Discipline can equip ${sk.name}`, '#f59e0b');
      return;
    }

    const isSupportSkill = sk.targetType === 'self' || sk.targetType.startsWith('ally');
    const scoreHero = (id) => {
      const ch = getHybridHeroDef(id) || CHAR_BY_ID[id];
      const inst = state.roster[id];
      let score = 0;
      if (ch?.element === sk.element) score += 30;
      if ((HERO_CURATED_CONFIG[id]?.aspects || []).includes(skillId)) score += 25;
      if ((inst.learnedSkills || []).includes(skillId)) score += 15;
      if (isSupportSkill && ['support', 'healer'].includes(ch?.role)) score += 10;
      if (!isSupportSkill && ch?.role === 'carry') score += 10;
      return score;
    };

    eligible.sort((a, b) => scoreHero(b) - scoreHero(a));
    const bestId = eligible[0];
    const ch = CHAR_BY_ID[bestId];
    const inst = state.roster[bestId];
    const cur = resolveHybridEquippedSkills(bestId, inst.equippedSkills || [], ch?.startingSkills);
    const cand = [cur[0], cur[1], skillId];
    const next = resolveHybridEquippedSkills(bestId, cand, ch?.startingSkills);

    inst.equippedSkills = next;
    saveState(state);
    sfx.pickup();
    this.toast(`Equipped ${sk.name} in ${ch.name}'s Flex slot`, '#4ade80');
    this._changed();
  }

  /** First clear pays Gold plus the one-time bonus, every later spar pays the rematch amount (Bosses/Guardians). */
  goldPayout(state, sq) {
    const first = (sq.gold || 0) + (sq.firstGold || 0);
    const rematch = sq.rematchGold || 0;
    if (!first && !rematch) return '';
    const cleared = !!state.firstClearedEnemies?.[sq.id];
    return `
      <div class="payout">
        <span class="${cleared ? 'is-past' : 'is-next'}">First Clear: ${cleared ? 'claimed' : `<strong>+${num(first)}G</strong>`}</span>
        ${rematch > 0 ? `<span class="${cleared ? 'is-next' : ''}">Spar: <strong>+${num(rematch)}G</strong></span>` : ''}
      </div>
    `;
  }

  renderEncounterModal() {
    const state = this.getState();
    const sq = this.previewSquad;
    const practice = this.previewPractice;
    const canAutoSpar = practice && typeof this.onAutoSparCallback === 'function';
    const tag = sq.isBoss ? 'Map Boss' : sq.isGuardian ? 'Chest Guardian' : sq.isGatekeeper ? 'Gatekeeper' : sq.isElite ? 'Elite' : '';
    const saved = (state.loadouts || []).map((slot, i) => ({ slot, i })).filter(({ slot }) => slot);
    const activeIds = getActivePartyIds(state);
    const hasUnfilledGear = activeIds.some(id => {
      const eq = state.roster[id]?.equip || {};
      return GEAR_SLOTS.some(s =>
        !eq[s.id] && (state.ownedEquipment || []).some(o => EQUIPMENT[o.equipId]?.slot === s.id && !gearOwner(state, o.uid))
      );
    });
    const enemyCard = (u) => `
      <div class="enemy">
        ${renderAvatar({
          ...u,
          id: `enemy_${u.name}`,
          name: u.name,
          side: 'enemy',
          isBoss: !!u.isBoss,
          shape: u.shape || inferShapeForElement(u.element),
        }, sq.tier || 1, 36)}
        <div>
          <div class="row-between"><strong>${u.name}</strong>${elBadge(u.element)}</div>
          <div class="enemy-stats">HP ${num(u.hp)} · ATK ${num(u.atk)} · SPD ${num(u.spd)}</div>
        </div>
      </div>
    `;
    const row = (label, units) => `
      <div>
        <div class="section-lbl">${label}</div>
        ${units.length ? units.map(enemyCard).join('') : '<p class="empty-note">Empty</p>'}
      </div>
    `;

    this.mount(`
      <div class="modal-card mid" role="dialog" aria-modal="true" aria-label="${sq.name}">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span>${sq.name}</span>${tag ? `<span class="boss-tag">${tag}</span>` : ''}${practice ? '<span class="practice-pill">PRACTICE / SPAR</span>' : ''}</h2>
            <div class="modal-sub">Tier ${sq.tier} · Lv.${sq.level}${practice ? ' · Cleared camp' : ''}</div>
          </div>
          ${CLOSE_BUTTON}
        </div>
        <div class="modal-body" data-scroll="encounter">
          ${this.mechanicCard(state, sq)}
          ${this.modifierLine(state, sq)}
          <div class="enc-hint">${this.encounterHint(sq.units)}</div>
          <div class="enc-rows">
            ${row('Front Row', sq.units.filter(u => u.row === 'front'))}
            ${row('Back Row', sq.units.filter(u => u.row !== 'front'))}
          </div>
          <div class="section-lbl">Your Squad</div>
          <div class="enc-squad">
            ${(() => {
              const weakEls = new Set(bestElementsAgainst(sq.units));
              return activeIds.map(id => {
                const ch = CHAR_BY_ID[id];
                const inst = state.roster[id];
                const hitsWeak = weakEls.has(ch.element);
                return `
                  <div class="enc-ally ${hitsWeak ? 'is-weak-match' : ''}">
                    ${renderAvatar(ch, inst.tier, 36)}
                    <div>
                      <div class="enc-ally-name">
                        <span class="enc-ally-title">${elDot(ch.element)}<span>${ch.name}</span></span>
                        <span class="enc-ally-meta">${hitsWeak ? '<span class="enc-weak-tag" title="Exploits enemy elemental weakness">1.5×</span>' : ''}<span class="tier-mini">T${inst.tier} Lv.${inst.level}</span></span>
                      </div>
                      ${hpBar(inst)}
                    </div>
                  </div>
                `;
              }).join('');
            })()}
          </div>
          ${hasUnfilledGear ? `
            <div class="enc-callout">
              <span>Unfilled gear slots on your squad</span>
              <button class="btn-ghost btn-sm" id="btnEncAutoEquip">Auto-Equip Squad</button>
            </div>
          ` : ''}
          ${saved.length ? `
            <div class="enc-loadouts">
              <span class="xs muted">Loadouts</span>
              ${saved.map(({ slot, i }) => {
                const active = this._loadoutIsActive(state, slot);
                return `<button class="pill ${active ? 'on' : ''}" data-enc-loadout="${i}" aria-pressed="${active}">${esc(slot.name)}</button>`;
              }).join('')}
            </div>
          ` : ''}
          <div class="section-lbl">Rewards</div>
          ${practice ? this.practicePayout(sq) : `
            ${this.goldPayout(state, sq)}
            <div class="reward-row enc-rewards">${rewardChips({ silver: sq.silver }, sq.mats)}</div>
          `}
        </div>
        <div class="modal-foot ${canAutoSpar ? 'enc-spar-foot' : ''}">
          <button class="btn-ghost" id="btnSwapSquad">Loadouts &amp; Team</button>
          ${canAutoSpar ? '<button class="btn-autospar" id="btnAutoSpar">Auto-Spar (3×)</button>' : ''}
          <button class="btn-primary" id="btnStartBattle">${practice ? 'Start Spar' : 'Fight'}</button>
        </div>
      </div>
    `);

    this.on('[data-quick-equip-skill]', (el) => this._quickEquipCounterSkill(state, el.dataset.quickEquipSkill));
    this.on('#btnEncAutoEquip', () => {
      const res = autoEquipSquad(state);
      sfx.pickup();
      this.toast(res.changed ? 'Equipped best free gear on your squad' : 'Squad already wears the best free gear', '#38bdf8');
      this._changed();
    });
    this.on('[data-enc-loadout]', (el) => this._applyLoadout(state, Number(el.dataset.encLoadout)));
    this.on('#btnSwapSquad', () => {
      sfx.tap();
      // Closing the squad window returns here, ready to fight
      const { onFightCallback, onDismissCallback, onAutoSparCallback } = this;
      this.openSquad(null, () => this.openEncounterPreview(sq, onFightCallback, onDismissCallback, { practice, onAutoSpar: onAutoSparCallback }));
    });
    this.on('#btnAutoSpar', () => {
      sfx.tap();
      const fn = this.onAutoSparCallback;
      this.onDismissCallback = null;
      this.close();
      if (fn) fn(sq);
    });
    this.on('#btnStartBattle', () => {
      sfx.tap();
      const fn = this.onFightCallback;
      this.onDismissCallback = null;
      this.close();
      if (fn) fn(sq);
    });
  }

  // === BATTLE SUMMARY ===

  /** Where to get a counter skill, nearest first: the active squad, then the bench, then somewhere new. */
  counterSkillAdvice(state, activeIds, counters) {
    const strong = (sid) => `<strong>${SKILLS[sid].name}</strong>`;
    const knows = (id, sid) => getAvailableSkillsForChar(state, id).some(sk => sk.id === sid);

    const known = counters.find(sid => activeIds.some(id => knows(id, sid)));
    if (known) return `You already know ${strong(known)} — equip it via Change Loadout!`;

    const bench = CHARACTERS.filter(c => state.roster[c.id]?.unlocked && !activeIds.includes(c.id));
    for (const sid of counters) {
      const hero = bench.find(c => knows(c.id, sid));
      if (hero) return `<strong>${hero.name}</strong> already knows ${strong(sid)} — swap them in via Change Loadout!`;
    }

    const names = counters.slice(0, 3).map(strong);
    return `No counter-skill equipped yet. Look for ${names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : names[0]}.`;
  }

  /** One thing worth changing before a rematch: the enemy gimmick, then unspent power, then the matchup. */
  defeatAdvice(state, sq) {
    const activeIds = getActivePartyIds(state);
    const known = MECHANICS[sq.mechanic];
    if (known || sq.mechanicTip) {
      const counters = [...new Set([...findMentionedSkills(sq.mechanicTip).map(sk => sk.id), ...(known?.skills || [])])];
      const hasCounter = activeIds.some(id => (state.roster[id].equippedSkills || []).some(sid => counters.includes(sid)));
      return {
        badge: sq.mechanicName || known.name,
        text: sq.mechanicTip || `${known.effect} — ${known.counter}`,
        note: counters.length && !hasCounter ? this.counterSkillAdvice(state, activeIds, counters) : '',
      };
    }

    if ((state.silver || 0) >= 400) {
      const upgrade = TOWN_UPGRADES.find(u => {
        const next = getNextTownUpgradeLevel(state, u.id);
        return next && canAfford(state, getShopCost(state, next.cost));
      });
      const nextUpg = upgrade ? getNextTownUpgradeLevel(state, upgrade.id) : null;
      const emptySlots = activeIds.reduce((n, id) => n + GEAR_SLOTS.filter(s => !state.roster[id].equip?.[s.id]).length, 0);
      const fixes = [
        upgrade ? `${nextUpg.level > 1 ? 'upgrade' : 'build'} <strong>${upgrade.name} (Lv.${nextUpg.level})</strong> under Upgrades` : '',
        emptySlots ? `fill ${plural(emptySlots, 'empty gear slot')} under Gear` : '',
      ].filter(Boolean);
      if (fixes.length) {
        return {
          badge: 'Unspent Silver',
          text: `You have ${num(state.silver)} Silver. In Town, ${fixes.join(' and ')}.`,
          note: 'Then move your sturdiest heroes to the Front row and keep healers in the Back.',
        };
      }
    }

    const avgLevel = getPartyAvgLevel(state);
    const avgTier = activeIds.reduce((n, id) => n + state.roster[id].tier, 0) / Math.max(1, activeIds.length);
    const outTiered = avgTier < (sq.tier || 1) - 0.5;
    const best = bestElementsAgainst(sq.units);
    const matchup = best.length
      ? `This squad is weak to ${listNames(best.map(el => `<strong>${ELEMENTS[el].name}</strong>`))} skills (1.5× damage).`
      : 'This squad has no elemental weakness, so lean on Reactions and Shields.';
    if (outTiered || (avgTier < (sq.tier || 1) + 0.5 && avgLevel < sq.level)) {
      return {
        badge: outTiered ? 'Out-tiered' : 'Under-leveled',
        text: `Tier ${sq.tier} Lv.${sq.level} foes against your average Lv.${avgLevel}. Spar at cleared camps for XP${outTiered ? ' and Ascend a hero' : ''} first.`,
        note: matchup,
      };
    }
    return {
      badge: 'Matchup',
      text: matchup,
      note: 'Keep tanks in the Front row to draw hits, and healers and carries in the Back.',
    };
  }

  adviceCard(state, sq) {
    const { badge, text, note } = this.defeatAdvice(state, sq);
    return `
      <div class="mechanic-card advice-card">
        <div class="section-lbl">Tactical Advice</div>
        <div class="mechanic-head">
          <span class="mechanic-badge">${badge}</span>
          <span>${text}</span>
        </div>
        ${note ? `<p>${note}</p>` : ''}
      </div>
    `;
  }

  renderSummaryModal() {
    const state = this.getState();
    const s = this.battleSummary;
    const town = getMap(state.currentMapId).town.name;
    const autoSess = s.autoSparSession || null;
    const isTower = (s.towerFloor || 0) > 0;
    const title = !s.won
      ? (isTower ? `Spire Floor ${s.towerFloor} — Defeat` : 'Defeat')
      : isTower
        ? `Spire Floor ${s.towerFloor} Cleared!`
        : autoSess
          ? 'Auto-Spar Complete'
          : s.practice
            ? 'Practice Spar Complete'
            : 'Victory';
    const headerPill = isTower
      ? `<span class="autospar-pill">AETHER SPIRE · F${s.towerFloor}</span>`
      : autoSess
        ? `<span class="autospar-pill">AUTO-SPAR · ${autoSess.runs}×</span>`
        : s.practice
          ? PRACTICE_TAG
          : '';
    const subtitle = !s.won
      ? (isTower
        ? `Best Floor: F${state.tower?.highestFloor || 0} · Adjust your synergy loadout or retry Floor ${s.towerFloor}`
        : `Squad restored to full HP — retry here, adjust your loadout, or return to ${town}`)
      : autoSess
        ? `${s.squadName} · ${plural(autoSess.runs, 'run')} completed${autoSess.stopReason ? ` · ${autoSess.stopReason}` : ''}`
        : isTower
          ? `${s.squadName} · Best Floor: F${state.tower?.highestFloor || s.towerFloor}`
          : s.squadName;
    const canRematch = !!this.onRematch;
    const canAutoSpar = !isTower && !!s.won && typeof this.onSummaryAutoSpar === 'function';
    const readyId = s.xpReports.find(r => canRankUp(state, r.charId).ok)?.charId;
    const statChip = (icon, label, val) =>
      `<span class="${val > 0 ? '' : 'zero'}" title="${label}">${icon}<span class="word">${label}</span> ${num(val)}</span>`;

    this.mount(`
      <div class="modal-card mid" role="dialog" aria-modal="true" aria-label="${title}">
        <div class="modal-head">
          <div class="modal-title">
            <h2><span class="${s.won ? 'won-text' : 'lost-text'}">${title}</span>${headerPill}</h2>
            <div class="modal-sub${s.won && !autoSess ? '' : ' is-wrap'}">${subtitle}</div>
          </div>
        </div>
        <div class="modal-body" data-scroll="summary">
          ${s.won ? `
            <div class="reward-row summary-rewards">
              ${rewardChips({ silver: s.silverEarned }, {})}
              ${s.goldEarned > 0 ? `<span class="reward">${currencyChip('gold', s.goldEarned, { full: true })}${s.isFirstClear ? '<span class="first-tag">First Clear!</span>' : ''}</span>` : ''}
              ${rewardChips({}, s.matsEarned)}
            </div>
          ` : this.adviceCard(state, s.squadDef)}
          ${autoSess
            ? `<p class="practice-note autospar-tradeoff">Auto-Spar totals across ${plural(autoSess.runs, 'run')} at 3× speed (~50% XP, 25% Silver, ~20% material chance, 50% rematch Gold per run).</p>`
            : s.practice
              ? `<p class="practice-note">Practice Spar (~50% XP, 40% Silver, ~45% material chance${s.goldEarned > 0 ? `, +${num(s.goldEarned)}G` : ''}) — counts toward Bounties.</p>`
              : ''}
          ${s.bountiesCompleted?.length ? `
            <p class="quest-ready">Bounty Auto-Claimed: ${listNames(s.bountiesCompleted.map(b => `<strong>${b.title}</strong> (+${num(b.gold)}G, +${num(b.silver)}S)`))} — new contract posted!</p>
          ` : ''}
          ${s.newlyReadyQuests?.length ? `<p class="quest-ready">Ready to claim in Town: ${listNames(s.newlyReadyQuests.map(q => `<strong>${q.title}</strong>`))}</p>` : ''}
          ${!s.won && s.repeatDefeat ? '<p class="repeat-note">Repeat defeat against this squad pays 0 XP — adjust your loadout or spar at cleared camps to grow stronger.</p>' : ''}
          <div class="row-list">
            ${s.xpReports.map(r => {
              const def = CHAR_BY_ID[r.charId] || { id: r.charId, name: r.name, element: r.element };
              const inst = state.roster[r.charId];
              const capped = !!inst && atLevelCap(inst);
              const cap = inst ? getTierLevelCap(inst.tier) : 0;
              let xpBar = progBar(inst?.xp || 0, inst ? xpNeededForLevel(inst.level, inst.tier) : 1);
              if (capped) xpBar = progBar(1, 1, 'is-full');
              return `
                <div class="xp-card">
                  ${renderAvatar(def, inst?.tier || 1, 44)}
                  <div class="xp-main">
                    <div class="xp-line">
                      ${elDot(r.element)}<strong>${r.name}</strong>
                      <span class="xs muted">Lv.${r.newLevel}</span>
                      ${r.levelsGained > 0 ? `<span class="level-up">${r.levelsGained > 1 ? `+${r.levelsGained} Lv` : 'Level Up'}</span>` : ''}
                      <span class="xp-gain">+${num(r.xpGained)} XP</span>
                    </div>
                    ${xpBar}
                    <div class="xp-stats">
                      ${statChip(ICONS.sword, 'Damage', r.breakdown.dmg)}
                      ${statChip(ICONS.shield, 'Tanked', r.breakdown.tank)}
                      ${statChip(ICONS.heart, 'Healed', r.breakdown.heal)}
                      ${statChip(ICONS.target, 'Tactics', r.breakdown.tactics)}
                    </div>
                    ${r.newSkills.length ? `<div class="xp-note">Learned ${listNames(r.newSkills)}</div>` : ''}
                    ${capped ? `<div class="xp-note is-max">MAX Lv.${cap}${inst.tier < 5 ? ' — Ready to Ascend!' : ''}</div>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
        ${s.won ? `
          <div class="modal-foot summary-foot ${canAutoSpar ? 'has-autospar' : ''}">
            ${readyId ? '<button class="btn-ghost" id="btnSummarySquad">Ascend</button>' : ''}
            ${isTower
              ? `${canRematch ? `<button class="btn-primary" id="btnRematch">Next Floor (F${s.towerFloor + 1})</button>` : ''}<button class="btn-ghost" id="btnContinueWorld">Back to Spire</button>`
              : `${canRematch ? '<button class="btn-ghost" id="btnRematch">Spar Again</button>' : ''}${canAutoSpar ? `<button class="btn-autospar" id="btnSummaryAutoSpar">${autoSess ? 'Auto-Spar Again (3×)' : 'Auto-Spar (3×)'}</button>` : ''}<button class="btn-primary" id="btnContinueWorld">Continue</button>`}
          </div>
        ` : `
          <div class="modal-foot summary-foot is-defeat">
            <button class="btn-ghost" id="btnContinueWorld">${isTower ? 'Back to Spire' : 'Return to World'}</button>
            <button class="btn-ghost" id="btnChangeLoadout">Change Loadout</button>
            ${canRematch ? '<button class="btn-primary" id="btnRematch">Try Again</button>' : ''}
          </div>
        `}
      </div>
    `);

    this.on('#btnContinueWorld', () => this._leaveSummary(this.onSummaryContinue));
    this.on('#btnRematch', () => this._leaveSummary(this.onRematch));
    this.on('#btnSummaryAutoSpar', () => this._leaveSummary(this.onSummaryAutoSpar));
    this.on('#btnChangeLoadout', () => {
      if (this.onChangeLoadout) {
        this._leaveSummary(this.onChangeLoadout);
        return;
      }
      this._leaveSummary(this.onSummaryContinue);
      this.openSquad();
    });
    this.on('#btnSummarySquad', () => {
      this._leaveSummary(this.onSummaryContinue);
      this.openSquad(readyId);
    });
  }

  // === AETHER SPIRE (INFINITE CONVERGENCE TOWER) ===

  renderTowerModal() {
    const state = this.getState();
    const highest = Math.max(0, Number(state.tower?.highestFloor) || 0);
    const maxSelectable = Math.max(1, highest + 1);
    const floor = Math.max(1, Math.min(maxSelectable, Math.floor(Number(this.towerFloor) || 1)));
    this.towerFloor = floor;
    const sq = getTowerFloorSquad(floor);
    const mod = battleModifierInfo(sq.battleModifier);
    const front = sq.units.filter(u => u.row === 'front');
    const back = sq.units.filter(u => u.row !== 'front');
    const affixes = sq.towerAffixes || [];
    const activeIds = getActivePartyIds(state);

    const enemyChip = (u) => {
      const el = ELEMENTS[u.element] || ELEMENTS.aether;
      const tag = u.isBoss ? '<span class="boss-tag">Boss</span>' : u.isGuardian ? '<span class="boss-tag">Guard</span>' : '';
      return `
        <div class="enc-enemy">
          ${elDot(u.element)}
          <span>${esc(u.name)}</span>
          ${tag}
          <span class="xs muted">${el.name}</span>
        </div>
      `;
    };

    const setFloor = (nextF) => {
      this.towerFloor = Math.max(1, Math.min(maxSelectable, Math.floor(Number(nextF) || 1)));
      this.render();
    };

    this.mount(`
      <div class="modal-card mid" role="dialog" aria-modal="true" aria-label="The Aether Spire">
        <div class="modal-head">
          <div class="modal-title">
            <h2>The Aether Spire <span class="autospar-pill">BEST F${highest}</span></h2>
            <div class="modal-sub">Infinite Convergence Tower · ${esc(sq.name)}</div>
          </div>
          <button class="icon-btn" id="modalClose" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="modal-body" data-scroll="tower">
          <div class="tower-controls">
            <button class="btn-ghost btn-sm" id="btnTowerM10">-10</button>
            <button class="btn-ghost btn-sm" id="btnTowerM1">-1</button>
            <label class="tower-floor-input-wrap">
              <span class="xs muted">Floor</span>
              <input id="towerFloorInput" type="number" min="1" max="${maxSelectable}" value="${floor}" />
            </label>
            <button class="btn-ghost btn-sm" id="btnTowerP1">+1</button>
            <button class="btn-ghost btn-sm" id="btnTowerP10">+10</button>
            <button class="btn-ghost btn-sm" id="btnTowerNext">Next (F${Math.min(TOWER_MAX_DESIGNED_FLOOR, highest + 1)})</button>
            ${highest >= 99 ? '<button class="btn-ghost btn-sm" id="btnTower100">F100</button>' : ''}
          </div>

          ${affixes.length ? `
            <div class="tower-affix-row">
              ${affixes.map(a => `<span class="tower-affix-chip" title="${esc(a.desc)}"><strong>${esc(a.name)}</strong> · ${esc(a.desc)}</span>`).join('')}
            </div>
          ` : ''}

          <div class="mechanic-card">
            <div class="mechanic-head">
              <span class="mechanic-badge">${esc(sq.mechanicName || 'Spire Trial')}</span>
              ${mod ? `<span class="mod-chip" style="--mod:${mod.color}">${esc(mod.name)}</span>` : ''}
            </div>
            <p>${esc(sq.mechanicTip || '')}</p>
          </div>

          <div class="section-lbl">Floor ${floor} Opposition <span class="xs muted">· ${sq.units.length} foes</span></div>
          <div class="enc-rows">
            <div class="enc-row">
              <div class="xs muted">Front Row</div>
              ${front.map(enemyChip).join('')}
            </div>
            <div class="enc-row">
              <div class="xs muted">Back Row</div>
              ${back.map(enemyChip).join('')}
            </div>
          </div>

          <div class="section-lbl">Your Active Squad <span class="xs muted">· ${activeIds.length}/5 heroes</span></div>
          <div class="enc-squad">
            ${activeIds.map(id => {
              const c = CHAR_BY_ID[id];
              const ci = state.roster[id];
              if (!c || !ci) return '';
              const inFront = state.party.front.includes(id);
              return `
                <div class="enc-ally">
                  ${renderAvatar(c, ci.tier, 32)}
                  <div>
                    <div class="enc-ally-name"><strong>${c.name}</strong><span class="tier-mini">T${ci.tier}</span></div>
                    <div class="xs muted">${inFront ? 'Front' : 'Back'} · Lv.${ci.level}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
        <div class="modal-foot enc-spar-foot">
          <button class="btn-ghost" id="btnTowerSquad">Loadouts &amp; Team</button>
          <button class="btn-autospar" id="btnTowerAutoClimb">Auto-Climb</button>
          <button class="btn-primary" id="btnTowerFight">Challenge F${floor}</button>
        </div>
      </div>
    `);

    this.on('#btnTowerM10', () => { sfx.tap(); setFloor(floor - 10); });
    this.on('#btnTowerM1', () => { sfx.tap(); setFloor(floor - 1); });
    this.on('#btnTowerP1', () => { sfx.tap(); setFloor(floor + 1); });
    this.on('#btnTowerP10', () => { sfx.tap(); setFloor(floor + 10); });
    this.on('#btnTowerNext', () => { sfx.tap(); setFloor(Math.min(TOWER_MAX_DESIGNED_FLOOR, highest + 1)); });
    if (highest >= 99) this.on('#btnTower100', () => { sfx.tap(); setFloor(100); });
    const input = this.root.querySelector('#towerFloorInput');
    if (input) {
      input.onchange = () => setFloor(input.value);
    }
    this.on('#btnTowerSquad', () => {
      sfx.tap();
      const { onStartTowerFloor, onDismissCallback } = this;
      this.openSquad(null, () => this.openTower(onStartTowerFloor, this.towerFloor, onDismissCallback));
    });
    this.on('#btnTowerAutoClimb', () => {
      sfx.tap();
      const fn = this.onStartTowerFloor;
      this.onDismissCallback = null;
      this.close();
      if (fn) fn(this.towerFloor, { autoClimb: true });
    });
    this.on('#btnTowerFight', () => {
      sfx.tap();
      const fn = this.onStartTowerFloor;
      this.onDismissCallback = null;
      this.close();
      if (fn) fn(this.towerFloor, { autoClimb: false });
    });
  }

  _leaveSummary(next) {
    sfx.tap();
    this.close();
    if (next) next();
  }
}
