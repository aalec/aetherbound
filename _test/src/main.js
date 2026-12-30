import { CHARACTERS, CHAR_BY_ID } from '../../src/data/characters.js';
import { ELEMENTS } from '../../src/data/elements.js';
import { EQUIPMENT, MATERIALS, TOME_PRICES } from '../../src/data/items.js';
import { QUESTS } from '../../src/data/quests.js';
import {
  ALL_SKILLS as SKILLS,
  HERO_CURATED_CONFIG,
  computeHybridCharacterStats,
  getActiveRowAuras,
  resolveHybridEquippedSkills,
} from './data/synergyHybrid.js';
import { TOWER_PORTAL, getTowerFloorSquad } from './data/tower.js';
import { getMap } from '../../src/data/world.js';
import { AUTO_SPAR_RATES, BattleEngine } from './engine/battle.js';
import { BattleRenderer } from './engine/battleRenderer.js';
import {
  findNearestWalkable,
  findPath,
  getMapNav,
  hasLineOfSight,
  isPointWalkable,
  measurePathDistance,
  resolveWorldMove,
} from '../../src/engine/mapNav.js';
import { sfx } from '../../src/engine/sfx.js';
import { renderCharacterAvatarDataUrl } from './engine/sprites.js';
import {
  addEquipmentToInventory,
  computeCharacterStats,
  computeGlobalBonuses,
  createInitialState,
  dismissLegacyPrompt,
  getActivePartyIds,
  getHighestUnlockedMapIndex,
  getLeaderId,
  getMapExploration,
  getPartyAvgLevel,
  getQuestProgress,
  getTierLevelCap,
  isMapStoryComplete,
  loadState,
  saveState,
  travelToMap,
} from '../../src/engine/state.js';
import { WorldRenderer } from './engine/worldRenderer.js';
import { ModalManager, battleModifierInfo } from './ui/modals.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const hudTop = document.getElementById('topBar');
const battleHud = document.getElementById('battleHud');
const worldControls = document.getElementById('worldControls');
const modalRoot = document.getElementById('modalRoot');
const toastEl = document.getElementById('toastBox');

const TOWER_SAVE_KEY = 'aetherbound_test_tower_v1';
function hydrateTowerProgress(st) {
  let highest = Math.max(0, Number(st?.tower?.highestFloor) || 0);
  try {
    const raw = localStorage.getItem(TOWER_SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      highest = Math.max(highest, Number(parsed?.highestFloor) || 0);
    }
  } catch {
    // Ignore storage errors
  }
  for (const key of Object.keys(st?.firstClearedEnemies || {})) {
    const m = /^tower_f(\d+)$/.exec(key);
    if (m) highest = Math.max(highest, Number(m[1]) || 0);
  }
  st.tower = { ...(st.tower || {}), highestFloor: highest };
  return st;
}

let state = hydrateTowerProgress(loadState());
let mode = 'world'; // 'world' | 'battle'
let battle = null;
let summaryTimeoutId = null;

// === BATTLE PREFERENCES & AUTO-BATTLE STATE ===
const PREFS_KEY = 'aetherbound_prefs_v1';
function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && (parsed.battleSpeed === 1 || parsed.battleSpeed === 2)) {
        return { battleSpeed: parsed.battleSpeed };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { battleSpeed: 1 };
}

function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ battleSpeed }));
  } catch {
    // Ignore storage errors
  }
}

let autoBattle = false; // Remembered across battles during session
let battleSpeed = loadPrefs().battleSpeed; // 1 | 2, persisted in localStorage
let autoTurnDelay = 0;
let lastAutoTurnKey = '';
let lastSmartSelectTurnKey = '';
let autoSparSession = null; // Active repeating Auto-Spar (3×) session accumulator
let towerClimbActive = false; // Auto-climb session inside The Aether Spire
const lastUsedSkillByChar = {}; // charId -> last manually cast skillId

const worldRenderer = new WorldRenderer();
const battleRenderer = new BattleRenderer();

// === INPUT, MOVEMENT & WORLD STATE ===
const keys = {};
let moveTarget = null;
let moveQueue = [];
let pendingWorldInteract = null; // { type: 'town' | 'enemy' | 'spar', ref? }
let curVx = 0;
let curVy = 0;
let walkPhase = 0;
let stepAccum = 0.22;
let blockedTimer = 0;
let repathsLeft = 0;

let isPointerDragging = false;
let activePointerId = null;
let dragStartScreenX = 0;
let dragStartScreenY = 0;
let dragScreenX = 0;
let dragScreenY = 0;
let dragMoved = false;
let lastCanvasW = 800;
let lastCanvasH = 500;

let nearbyAction = null; // { type: 'town' | 'enemy' | 'spar', ref, label }
let lastBiomeId = '';
let lastTime = performance.now();
let animTime = 0;
let toastTimer = 0;

const encounterCooldowns = {}; // squadId -> seconds remaining
const wardToastCooldowns = {}; // chestId -> seconds remaining
let lastEncounterPreviewSquad = null;

// === AVATAR CACHE ===
const avatarCache = new Map();
function getAvatarUrl(unitDef, tier = 1, size = 44) {
  if (!unitDef) return '';
  const key = `${unitDef.id || ''}|${unitDef.side || 'ally'}_${unitDef.isBoss ? 'boss' : 'unit'}_${unitDef.name || ''}|${tier}|${size}`;
  if (avatarCache.has(key)) return avatarCache.get(key);
  let url = '';
  try {
    if (typeof renderCharacterAvatarDataUrl === 'function') {
      url = renderCharacterAvatarDataUrl(unitDef, tier, size) || '';
    }
  } catch {
    url = '';
  }
  avatarCache.set(key, url);
  return url;
}

function showToast(msg, color = '#38bdf8') {
  toastEl.textContent = msg;
  toastEl.style.borderColor = color;
  toastEl.style.color = color;
  toastEl.classList.remove('hidden');
  toastTimer = 3.2;
}

function clearMovementState() {
  moveTarget = null;
  moveQueue = [];
  pendingWorldInteract = null;
  curVx = 0;
  curVy = 0;
  blockedTimer = 0;
  isPointerDragging = false;
  activePointerId = null;
  dragMoved = false;
}

function clearAllKeys() {
  for (const k of Object.keys(keys)) keys[k] = false;
}

// === MAP POSITION & PATHING HELPERS (geometry lives in engine/mapNav.js) ===

/** Reach of each interaction, in world px. */
const FIGHT_BUMP_R = 36;     // walking into a live squad starts its encounter
const FIGHT_PROMPT_R = 86;
const SPAR_PROMPT_R = 70;    // cleared camps only ever offer a prompt
const SPAR_TAP_R = 46;
const ARRIVE_R = 76;         // a tapped squad opens once the player is this close
const SQUAD_SAFE_R = 48;     // where closing a preview leaves the player, just clear of the bump

/**
 * Gatekeepers hold their whole bridge or doorway. The widest one (Maps 19 and 20) is only sealed
 * from 76px up, so anything smaller lets the player hug a wall and slip past.
 */
const GATEKEEPER_ENGAGE_R = 80;
const GATEKEEPER_SAFE_R = GATEKEEPER_ENGAGE_R + 12;
const GATEKEEPER_PROMPT_R = GATEKEEPER_SAFE_R + 16; // still offers the fight after backing off

/** Waypoint following: turn early when the next leg is in sight, otherwise walk right up to it. */
const TURN_EARLY_R = 15;
const TURN_EXACT_R = 4;
const MAX_REPATHS = 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function movePlayerToSpawn() {
  const map = getMap(state.currentMapId);
  const { spawn } = getMapNav(map);
  const p = findNearestWalkable(map, spawn.x, spawn.y) || spawn;
  state.player.x = p.x;
  state.player.y = p.y;
  state.player.facing = p.x > map.town.x ? -1 : 1;
}

/**
 * Guarantees the player stands on open ground that connects to Town. Saves made before a map was
 * resculpted can otherwise load inside a cliff, in deep water, or in a sealed pocket.
 */
function ensureSafePlayerPosition() {
  const map = getMap(state.currentMapId);
  const { spawn } = getMapNav(map); // also bakes the grid now instead of on the first tap
  const { x, y } = state.player;
  const p = isPointWalkable(map, x, y) ? { x, y } : findNearestWalkable(map, x, y, 260);
  if (!p || !measurePathDistance(map, spawn.x, spawn.y, p.x, p.y).reachable) {
    movePlayerToSpawn();
  } else if (p.x !== x || p.y !== y) {
    state.player.x = p.x;
    state.player.y = p.y;
  } else {
    return;
  }
  saveState(state);
}

/** Half again the bump radius, so a detour never brushes into the squad it is avoiding. */
const AVOID_SQUAD_R = 56;

/**
 * What a walk to (wx, wy) should bend around: live patrols, optional Guardians and Town's buildings.
 * Whatever the player tapped, or already stands in, is left out. So are Gatekeepers: they are there
 * to be fought, so a route never plans a way around one.
 */
function getAvoidCircles(map, wx, wy) {
  const { x, y } = state.player;
  const targetSquadId = pendingWorldInteract?.type === 'enemy' ? pendingWorldInteract.ref.id : null;
  const circles = (map.enemySquads || [])
    .filter(sq => !sq.isGatekeeper && !state.defeatedEnemies?.[sq.id] && sq.id !== targetSquadId && dist(x, y, sq.x, sq.y) >= AVOID_SQUAD_R)
    .map(sq => ({ x: sq.x, y: sq.y, r: AVOID_SQUAD_R, penalty: 500 }));

  const { town } = map;
  const r = Math.max(85, (town.radius || 150) * 0.72);
  if (pendingWorldInteract?.type !== 'town' && dist(x, y, town.x, town.y) >= r && dist(wx, wy, town.x, town.y) >= r) {
    circles.push({ x: town.x, y: town.y, r, penalty: 320 });
  }
  return circles;
}

function setSmartMoveDestination(wx, wy, repaths = MAX_REPATHS) {
  const map = getMap(state.currentMapId);
  const path = findPath(map, state.player.x, state.player.y, wx, wy, { avoidCircles: getAvoidCircles(map, wx, wy) });
  moveTarget = path.shift() || null;
  moveQueue = path;
  blockedTimer = 0;
  repathsLeft = repaths;
}

function stopWalking() {
  moveTarget = null;
  moveQueue = [];
  blockedTimer = 0;
}

/** Close enough to interact, and not through a wall. Squads can stand on a prop, so arriving also counts. */
function canReachSquad(sq, range) {
  const { x, y } = state.player;
  if (dist(x, y, sq.x, sq.y) >= range) return false;
  return !moveTarget || hasLineOfSight(getMap(state.currentMapId), x, y, sq.x, sq.y);
}

/**
 * Has the player just run into this live squad? Gatekeepers reach across their whole corridor, but
 * never through a wall. The cooldown after closing a preview is no free pass either: a step closer
 * to a Gatekeeper starts the encounter again, and only backing away or standing still does not.
 */
function squadEngagesPlayer(map, sq, prevX, prevY) {
  const { x, y } = state.player;
  const d = dist(x, y, sq.x, sq.y);
  const cooling = encounterCooldowns[sq.id] > 0;
  if (!sq.isGatekeeper) return d < FIGHT_BUMP_R && !cooling;
  if (d >= GATEKEEPER_ENGAGE_R) return false;
  if (cooling && d >= dist(prevX, prevY, sq.x, sq.y)) return false;
  return hasLineOfSight(map, x, y, sq.x, sq.y);
}

/**
 * Gently nudges the player outside a squad's reach so Encounter Preview never softlocks. The nudge
 * goes back the way they came. Beside a Gatekeeper it never swings round to the far side.
 */
function nudgePlayerAwayFromSquad(sq, minDist = sq?.isGatekeeper ? GATEKEEPER_SAFE_R : SQUAD_SAFE_R) {
  if (!sq) return;
  const map = getMap(state.currentMapId);
  const { x, y } = state.player;
  const d = dist(x, y, sq.x, sq.y);
  if (d >= minDist) return;

  const baseAngle = d > 0.01 ? Math.atan2(y - sq.y, x - sq.x) : Math.PI;
  const turns = sq.isGatekeeper
    ? [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1.0, -1.0]
    : [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, Math.PI];
  const spots = turns
    .map(off => ({ x: sq.x + Math.cos(baseAngle + off) * minDist, y: sq.y + Math.sin(baseAngle + off) * minDist }))
    .filter(p => isPointWalkable(map, p.x, p.y));
  // Prefer a spot in plain sight, so the nudge never hops over a thin wall
  const spot = spots.find(p => hasLineOfSight(map, x, y, p.x, p.y)) || (sq.isGatekeeper ? null : spots[0]);
  if (!spot) return;
  state.player.x = spot.x;
  state.player.y = spot.y;
}

function openEncounterForSquad(sq, fromBump = false) {
  if (!sq) return;
  clearMovementState();
  clearAllKeys();
  encounterCooldowns[sq.id] = 2.0;
  lastEncounterPreviewSquad = sq;
  if (fromBump) {
    nudgePlayerAwayFromSquad(sq);
  }
  modals.openEncounterPreview(sq, (chosen) => {
    lastEncounterPreviewSquad = null;
    startBattle(chosen);
  });
}

/** Cleared camps never ambush: this only runs from an explicit tap, prompt button or key press. */
function openSparForSquad(sq) {
  if (!sq) return;
  clearMovementState();
  clearAllKeys();
  modals.openEncounterPreview(
    sq,
    (chosen) => startBattle(chosen, { practice: true }),
    null,
    { practice: true, onAutoSpar: (chosen) => startAutoSpar(chosen) }
  );
}

function handleTravelMap(mapId) {
  const res = travelToMap(state, mapId);
  if (!res.ok) {
    showToast(res.reason || 'Cannot travel to this map yet.', '#f59e0b');
    return false;
  }
  clearMovementState();
  clearAllKeys();
  ensureSafePlayerPosition();
  nearbyAction = null;
  lastNearbyKey = '';
  lastBiomeId = '';
  lastEncounterPreviewSquad = null;
  for (const k of Object.keys(encounterCooldowns)) delete encounterCooldowns[k];
  for (const k of Object.keys(wardToastCooldowns)) delete wardToastCooldowns[k];
  worldRenderer.camInitialized = false;
  modals.close();
  showToast(`Traveled to M${res.map.index} · ${res.map.name}!`, '#38bdf8');
  renderTopBar();
  renderWorldControls();
  return true;
}

function handleReplaceState(newState) {
  if (!newState || typeof newState !== 'object') return;
  if (summaryTimeoutId) {
    clearTimeout(summaryTimeoutId);
    summaryTimeoutId = null;
  }
  autoSparSession = null;
  state = newState;
  // Whoever loads a save code has already chosen it, so never ask them to start over on the next visit
  if (state.pendingLegacyPrompt) dismissLegacyPrompt(state);
  saveState(state);
  clearMovementState();
  clearAllKeys();
  ensureSafePlayerPosition();
  nearbyAction = null;
  lastNearbyKey = '';
  lastBiomeId = '';
  lastEncounterPreviewSquad = null;
  for (const k of Object.keys(encounterCooldowns)) delete encounterCooldowns[k];
  for (const k of Object.keys(wardToastCooldowns)) delete wardToastCooldowns[k];
  if (mode === 'battle') {
    mode = 'world';
    battle = null;
    battleRenderer.hoveredUid = null;
    battleRenderer.previewUid = null;
    battleHud.classList.add('hidden');
    worldControls.classList.remove('hidden');
  }
  worldRenderer._activeMapId = null;
  worldRenderer.camInitialized = false;
  renderTopBar();
  renderWorldControls();
}

const modals = new ModalManager(
  modalRoot,
  () => state,
  () => {
    if (mode === 'world' && !modals.isOpen() && lastEncounterPreviewSquad) {
      const sq = lastEncounterPreviewSquad;
      lastEncounterPreviewSquad = null;
      encounterCooldowns[sq.id] = 2.0;
      nudgePlayerAwayFromSquad(sq);
    }
    renderTopBar();
    renderWorldControls();
  },
  showToast,
  {
    onTravelMap: handleTravelMap,
    onReplaceState: handleReplaceState,
  }
);

function toggleAutoBattle() {
  if (mode !== 'battle' || !battle) return;
  if (battle.autoSpar) {
    stopAutoSpar();
    return;
  }
  if (battle.phase === 'victory' || battle.phase === 'defeat') return;
  autoBattle = !autoBattle;
  autoTurnDelay = 0;
  lastAutoTurnKey = '';
  renderTopBar();
  lastBattleHudKey = '';
  renderBattleHud();
}

function toggleBattleSpeed() {
  if (mode === 'battle' && battle?.autoSpar) return;
  battleSpeed = battleSpeed === 1 ? 2 : 1;
  savePrefs();
  if (battle) battle.speedMult = battleSpeed;
  renderTopBar();
}

// === AUTO-SPAR (3× REPEATING PRACTICE) HELPERS ===

function allActiveHeroesAtCap(st) {
  const activeIds = getActivePartyIds(st);
  if (!activeIds.length) return false;
  return activeIds.every(id => {
    const inst = st.roster?.[id];
    return inst && inst.level >= getTierLevelCap(inst.tier || 1);
  });
}

function createAutoSparSession(squadDef) {
  return {
    active: true,
    squadDef,
    startedAllAtCap: allActiveHeroesAtCap(state),
    runs: 0,
    silverEarned: 0,
    goldEarned: 0,
    matsEarned: {},
    bountiesCompleted: [],
    newlyReadyQuests: [],
    flawlessRuns: 0,
    reactionsTriggered: 0,
    battleModifier: null,
    xpMap: new Map(),
    stopReason: null,
  };
}

function mergeRunIntoAutoSparSession(session, summary) {
  session.runs += 1;
  session.silverEarned += summary.silverEarned || 0;
  session.goldEarned += summary.goldEarned || 0;
  session.reactionsTriggered += summary.reactionsTriggered || 0;
  if (summary.flawless) session.flawlessRuns += 1;
  session.battleModifier = summary.battleModifier || session.battleModifier;

  for (const [matId, qty] of Object.entries(summary.matsEarned || {})) {
    session.matsEarned[matId] = (session.matsEarned[matId] || 0) + qty;
  }
  for (const b of summary.bountiesCompleted || []) {
    session.bountiesCompleted.push(b);
  }
  const seenQuestIds = new Set(session.newlyReadyQuests.map(q => q.id));
  for (const q of summary.newlyReadyQuests || []) {
    if (!seenQuestIds.has(q.id)) {
      seenQuestIds.add(q.id);
      session.newlyReadyQuests.push(q);
    }
  }
  for (const r of summary.xpReport || []) {
    const prev = session.xpMap.get(r.charId);
    if (!prev) {
      session.xpMap.set(r.charId, {
        charId: r.charId,
        name: r.name,
        element: r.element,
        xpGained: r.xpGained || 0,
        levelsGained: r.levelsGained || 0,
        newLevel: r.newLevel,
        tier: r.tier,
        capped: r.capped,
        newSkills: [...(r.newSkills || [])],
        breakdown: {
          dmg: r.breakdown?.dmg || 0,
          tank: r.breakdown?.tank || 0,
          heal: r.breakdown?.heal || 0,
          tactics: r.breakdown?.tactics || 0,
        },
      });
    } else {
      prev.xpGained += r.xpGained || 0;
      prev.levelsGained += r.levelsGained || 0;
      prev.newLevel = r.newLevel;
      prev.tier = r.tier;
      prev.capped = r.capped;
      for (const sk of r.newSkills || []) {
        if (!prev.newSkills.includes(sk)) prev.newSkills.push(sk);
      }
      prev.breakdown.dmg += r.breakdown?.dmg || 0;
      prev.breakdown.tank += r.breakdown?.tank || 0;
      prev.breakdown.heal += r.breakdown?.heal || 0;
      prev.breakdown.tactics += r.breakdown?.tactics || 0;
    }
  }
}

function buildAutoSparSummary(session) {
  const xpReport = [...session.xpMap.values()];
  return {
    won: true,
    repeatDefeat: false,
    practice: true,
    autoSpar: true,
    autoSparSession: {
      runs: session.runs,
      flawlessRuns: session.flawlessRuns,
      stopReason: session.stopReason || null,
    },
    squadDef: session.squadDef,
    battleModifier: session.battleModifier,
    squadName: session.squadDef.name,
    silverEarned: session.silverEarned,
    goldEarned: session.goldEarned,
    isFirstClear: false,
    matsEarned: { ...session.matsEarned },
    xpReport,
    xpReports: xpReport,
    newlyReadyQuests: [...session.newlyReadyQuests],
    bountiesCompleted: [...session.bountiesCompleted],
    flawless: session.runs > 0 && session.flawlessRuns === session.runs,
    reactionsTriggered: session.reactionsTriggered,
  };
}

function leaveBattleState() {
  if (summaryTimeoutId) {
    clearTimeout(summaryTimeoutId);
    summaryTimeoutId = null;
  }
  autoSparSession = null;
  towerClimbActive = false;
  mode = 'world';
  battle = null;
  battleRenderer.hoveredUid = null;
  battleRenderer.previewUid = null;
  lastBattleHudKey = '';
  autoTurnDelay = 0;
  lastAutoTurnKey = '';
  lastSmartSelectTurnKey = '';
  battleHud.classList.add('hidden');
  worldControls.classList.remove('hidden');
  renderTopBar();
  renderWorldControls();
}

function isSpireUnlocked(st = state) {
  return Boolean(st?.tower?.sandbox || st?.unlockedSystems?.endgamePin || st?.firstClearedEnemies?.m20_boss_1 || (st?.tower?.highestFloor || 0) > 0);
}

function openTowerModal(floor = null) {
  clearMovementState();
  if (!isSpireUnlocked(state)) {
    showToast('Defeat the Map 20 Boss to unseal The Aether Spire.', '#f59e0b');
    return;
  }
  modals.openTower((selectedFloor, { autoClimb = false } = {}) => {
    startTowerFloor(selectedFloor, { autoClimb });
  }, floor);
}

function startTowerFloor(floor, { autoClimb = false } = {}) {
  const highest = Math.max(0, Number(state.tower?.highestFloor) || 0);
  const maxAllowed = state.tower?.sandbox ? 999 : Math.max(1, highest + 1);
  const f = Math.max(1, Math.min(maxAllowed, Math.floor(Number(floor) || 1)));
  const sq = getTowerFloorSquad(f);
  const alreadyCleared = Boolean(state.firstClearedEnemies?.[sq.id]);
  towerClimbActive = Boolean(autoClimb);
  if (autoClimb) autoBattle = true;
  startBattle(sq, { practice: alreadyCleared, autoSpar: false, keepTowerClimb: autoClimb });
}

function stopTowerClimb() {
  if (!towerClimbActive) return;
  towerClimbActive = false;
  renderTopBar();
  showToast('Auto-Climb paused — finishing current Spire floor.', '#38bdf8');
}

function openBattleSummaryModal(summary) {
  const isTower = (summary.towerFloor || 0) > 0;
  const backToWorld = () => {
    if (!summary.won && !isTower) {
      movePlayerToSpawn();
      saveState(state);
    }
    leaveBattleState();
    if (isTower) {
      openTowerModal(summary.won ? summary.towerFloor + 1 : summary.towerFloor);
    }
  };
  // Change Loadout stays beside the squad: closing the Party window lands on its preview, ready to Fight
  const changeLoadout = () => {
    const { squadDef, practice: wasPractice } = summary;
    leaveBattleState();
    if (isTower) {
      modals.openSquad(null, () => openTowerModal(summary.towerFloor));
      return;
    }
    clearMovementState();
    nudgePlayerAwayFromSquad(squadDef);
    saveState(state);
    modals.openSquad(null, () => (wasPractice ? openSparForSquad(squadDef) : openEncounterForSquad(squadDef)));
  };
  const rematch = () => {
    leaveBattleState();
    if (isTower) {
      startTowerFloor(summary.won ? summary.towerFloor + 1 : summary.towerFloor, { autoClimb: false });
      return;
    }
    startBattle(summary.squadDef, { practice: summary.won || Boolean(summary.practice) });
  };
  const onAutoSpar = (!isTower && summary.won) ? () => {
    leaveBattleState();
    startAutoSpar(summary.squadDef);
  } : null;

  modals.openBattleSummary(summary, backToWorld, rematch, changeLoadout, onAutoSpar);
}

function startAutoSpar(squadDef) {
  if (!squadDef) return;
  autoSparSession = createAutoSparSession(squadDef);
  startBattle(squadDef, { practice: true, autoSpar: true });
}

function stopAutoSpar() {
  if (!battle?.autoSpar && !autoSparSession) return;
  if (summaryTimeoutId) {
    clearTimeout(summaryTimeoutId);
    summaryTimeoutId = null;
  }
  const sess = autoSparSession;
  if (sess && sess.runs > 0) {
    sess.active = false;
    const finalSummary = buildAutoSparSummary(sess);
    autoSparSession = null;
    if (battle) {
      battle.onFinish = null;
      battle.autoSpar = false;
      battle.phase = 'victory';
    }
    renderTopBar();
    lastBattleHudKey = '';
    renderBattleHud();
    openBattleSummaryModal(finalSummary);
    return;
  }

  // Still on Run #1: cancel Auto-Spar cleanly and finish the fight as a normal Practice Spar
  autoSparSession = null;
  if (battle) {
    battle.autoSpar = false;
    battle.speedMult = battleSpeed;
  }
  autoTurnDelay = 0;
  lastAutoTurnKey = '';
  renderTopBar();
  lastBattleHudKey = '';
  renderBattleHud();
  showToast('Auto-Spar stopped — finishing fight as standard Spar.', '#38bdf8');
}

function applySmartDefaultSkill() {
  if (!battle || battle.phase !== 'player_pick' || !battle.activeUnit || battle.activeUnit.side !== 'ally') return;
  const actor = battle.activeUnit;
  const turnKey = `${battle.turnCount}|${actor.uid}`;
  if (turnKey === lastSmartSelectTurnKey) return;
  lastSmartSelectTurnKey = turnKey;

  const remembered = lastUsedSkillByChar[actor.charId];
  if (remembered && actor.skills.includes(remembered) && canActorUseSkill(actor, remembered)) {
    battle.selectedSkillId = remembered;
    return;
  }
  const freeBasic = actor.skills.find(sid => (SKILLS[sid]?.cost || 0) === 0 && canActorUseSkill(actor, sid));
  if (freeBasic) {
    battle.selectedSkillId = freeBasic;
    return;
  }
  battle.selectedSkillId = actor.skills.find(sid => canActorUseSkill(actor, sid)) || null;
}

function executeManualSkill(skillId, targetUnit) {
  if (!battle || battle.phase !== 'player_pick' || !battle.activeUnit) return false;
  const actor = battle.activeUnit;
  if (!skillId || !canActorUseSkill(actor, skillId)) return false;
  const ok = typeof battle.executeSkill === 'function'
    ? battle.executeSkill(skillId, targetUnit)
    : battle.executePlayerAction(targetUnit);
  if (ok) {
    if (actor.charId) lastUsedSkillByChar[actor.charId] = skillId;
    lastBattleHudKey = '';
    renderBattleHud();
  }
  return ok;
}

function startBattle(squadDef, { practice = false, autoSpar = false, keepTowerClimb = false } = {}) {
  if (summaryTimeoutId) {
    clearTimeout(summaryTimeoutId);
    summaryTimeoutId = null;
  }
  if (!autoSpar) {
    autoSparSession = null;
  }
  if (!keepTowerClimb) {
    towerClimbActive = false;
  }
  mode = 'battle';
  clearMovementState();
  clearAllKeys();
  lastBattleHudKey = '';
  autoTurnDelay = 0;
  lastAutoTurnKey = '';
  lastSmartSelectTurnKey = '';
  battleRenderer.hoveredUid = null;
  battleRenderer.previewUid = null;

  worldControls.classList.add('hidden');
  battleHud.classList.remove('hidden');

  const isPractice = Boolean(practice || autoSpar);
  const currentBattle = new BattleEngine(state, squadDef, (summary) => {
    renderTopBar();
    lastBattleHudKey = '';
    renderBattleHud();

    let toasted = false;
    if (summary.bountiesCompleted?.length) {
      const totalG = summary.bountiesCompleted.reduce((n, b) => n + (b.gold || 0), 0);
      const totalS = summary.bountiesCompleted.reduce((n, b) => n + (b.silver || 0), 0);
      const label = summary.bountiesCompleted.length === 1
        ? `Bounty complete: ${summary.bountiesCompleted[0].title}`
        : `${summary.bountiesCompleted.length} Bounties complete`;
      showToast(`${label} (+${totalG}G, +${totalS}S)`, '#f59e0b');
      toasted = true;
    }

    if (summaryTimeoutId) clearTimeout(summaryTimeoutId);

    // Aether Spire Auto-Climb continuation
    if (summary.towerFloor > 0 && towerClimbActive) {
      if (summary.won && summary.towerFloor < 100) {
        showToast(`Spire Floor ${summary.towerFloor} cleared! Ascending to F${summary.towerFloor + 1}…`, '#facc15');
        summaryTimeoutId = setTimeout(() => {
          summaryTimeoutId = null;
          if (mode !== 'battle' || battle !== currentBattle || !towerClimbActive) return;
          startTowerFloor(summary.towerFloor + 1, { autoClimb: true });
        }, 380);
        return;
      }
      towerClimbActive = false;
      if (!summary.won) {
        showToast(`Auto-Climb halted at Spire Floor ${summary.towerFloor}.`, '#f87171');
      } else {
        showToast(`Spire Floor ${summary.towerFloor} conquered!`, '#facc15');
      }
    }

    // Repeating Auto-Spar loop
    if (summary.autoSpar && autoSparSession?.active) {
      if (!summary.won) {
        const completed = autoSparSession.runs;
        autoSparSession = null;
        if (completed > 0) {
          showToast(`Auto-Spar stopped on defeat (${completed} prior ${completed === 1 ? 'run' : 'runs'} saved).`, '#f87171');
        }
        summaryTimeoutId = setTimeout(() => {
          summaryTimeoutId = null;
          if (mode !== 'battle' || battle !== currentBattle) return;
          openBattleSummaryModal(summary);
        }, 320);
        return;
      }

      mergeRunIntoAutoSparSession(autoSparSession, summary);
      renderTopBar();
      lastBattleHudKey = '';
      renderBattleHud();

      if (!toasted) {
        const leveled = (summary.xpReport || []).filter(r => r.levelsGained > 0);
        if (leveled.length) {
          const txt = leveled.map(r => `${r.name} Lv.${r.newLevel}`).join(', ');
          showToast(`Auto-Spar #${autoSparSession.runs}: Level up! ${txt}`, '#4ade80');
        }
      }

      if (!autoSparSession.startedAllAtCap && allActiveHeroesAtCap(state)) {
        autoSparSession.active = false;
        autoSparSession.stopReason = 'All active heroes reached their Tier level cap!';
        const finalSummary = buildAutoSparSummary(autoSparSession);
        autoSparSession = null;
        showToast('Auto-Spar complete — squad hit Tier level cap!', '#facc15');
        summaryTimeoutId = setTimeout(() => {
          summaryTimeoutId = null;
          if (mode !== 'battle' || battle !== currentBattle) return;
          openBattleSummaryModal(finalSummary);
        }, 320);
        return;
      }

      summaryTimeoutId = setTimeout(() => {
        summaryTimeoutId = null;
        if (mode !== 'battle' || battle !== currentBattle || !autoSparSession?.active) return;
        startBattle(squadDef, { practice: true, autoSpar: true });
      }, 300);
      return;
    }

    summaryTimeoutId = setTimeout(() => {
      summaryTimeoutId = null;
      if (mode !== 'battle' || battle !== currentBattle) return;
      openBattleSummaryModal(summary);
    }, Math.round(450 / battleSpeed));
  }, { practice: isPractice, autoSpar });

  currentBattle.speedMult = autoSpar ? AUTO_SPAR_RATES.speedMult : battleSpeed;
  battle = currentBattle;
  applySmartDefaultSkill();
  renderTopBar();
  renderBattleHud();
}

function openTownWithFastTravel() {
  const { town } = getMap(state.currentMapId);
  let onDismiss = null;
  if (dist(state.player.x, state.player.y, town.x, town.y) > town.radius + 90) {
    movePlayerToSpawn();
    clearMovementState();
    saveState(state);
    // Said once the Town window closes and the new spot is in view, instead of over its quest cards
    onDismiss = () => showToast(`Fast-traveled to ${town.name}!`, '#38bdf8');
    renderTopBar();
  }
  modals.openTown('quests', onDismiss);
}

// === BADGE COUNTS, TOP BAR & WORLD CONTROLS ===

function countUnclaimedExplorations() {
  let n = 0;
  for (const mapId of state.unlockedMaps || ['map_1']) {
    const exp = getMapExploration(state, mapId);
    if (exp.complete && !exp.claimed) n += 1;
  }
  return n;
}

function countReadyBounties() {
  return (state.bounties || []).filter(b => (b.progress || 0) >= b.target).length;
}

function countReadyQuests() {
  const readyStoryOrSide = QUESTS.filter(q => getQuestProgress(state, q).ready).length;
  return readyStoryOrSide + countReadyBounties() + countUnclaimedExplorations();
}

function countAtlasAlerts() {
  const map = getMap(state.currentMapId);
  const unclaimed = countUnclaimedExplorations();
  const highestIdx = getHighestUnlockedMapIndex(state);
  const nextReadyToVisit = isMapStoryComplete(state, map.id) && highestIdx > map.index ? 1 : 0;
  return unclaimed + nextReadyToVisit;
}

function checkExplorationCompletionToast(map) {
  const exp = getMapExploration(state, map.id);
  if (exp.complete && !exp.claimed) {
    showToast(`100% ${map.name} Explored! Claim your bonus on the World Map!`, '#facc15');
  }
}

/** Practice and regional-rule pills. The rule is a button so its effect can be read by touch too. */
function battlePillsHtml() {
  if (mode !== 'battle' || !battle) return '';
  const mod = battleModifierInfo(battle.battleModifier);
  const runNum = (autoSparSession?.runs || 0) + 1;
  return `
    ${battle.autoSpar
      ? `<span class="autospar-pill" title="Auto-Spar (${AUTO_SPAR_RATES.speedMult}×): Auto-repeats spar · ~50% XP, 25% Silver, ~20% Mats &amp; 50% Rematch Gold">AUTO-SPAR #${runNum} · ${AUTO_SPAR_RATES.speedMult}×</span>`
      : battle.practice
        ? '<span class="practice-pill" title="Practice Spar: ~50% XP, 40% Silver, materials, Bounty progress &amp; Boss/Guardian rematch Gold">PRACTICE</span>'
        : ''}
    ${mod ? `<button class="mod-pill" id="btnModifier" style="--mod:${mod.color}" title="${mod.name}: ${mod.desc}" aria-label="Regional rule. ${mod.name}: ${mod.desc}"><span>${mod.name}</span></button>` : ''}
  `;
}

function renderTopBar() {
  const map = getMap(state.currentMapId);
  const formatHudNum = (v) => Math.round(v || 0).toLocaleString('en-US');
  const shortMapName = (m) => {
    const raw = String(m?.name || '').trim();
    if (raw.length <= 12) return raw;
    const trimmed = raw.replace(/\s+(Hollow|Cove|Steppe|Trail|Caverns|Shoals|Ridge|Crags|Fault|Gate|Catacombs|Trench|Caldera|Roost|Quarry|Atoll|Bastion|Spire|Vault|Convergence)$/i, '').trim();
    return trimmed || raw.split(/\s+/)[0] || raw;
  };
  const biome = worldRenderer.getBiomeAt(state.player.x, state.player.y, map);
  lastBiomeId = biome.id;
  const readyQ = countReadyQuests();
  const atlasAlerts = countAtlasAlerts();
  const g = computeGlobalBonuses(state);
  const avgLv = getPartyAvgLevel(state);
  const battleActive = mode === 'battle' && battle && battle.phase !== 'victory' && battle.phase !== 'defeat';
  const isAutoSpar = mode === 'battle' && !!battle?.autoSpar;

  hudTop.innerHTML = `
    <div class="top-left ${mode === 'battle' ? 'in-battle' : ''}">
      <span class="brand">Aetherbound<span class="d1-test-badge">D1 TEST</span></span>
      <span class="zone-pill">${mode === 'battle'
        ? (battle?.squadDef.name || 'Battle')
        : `M${map.index} · <span class="zone-full">${map.name}</span><span class="zone-short">${shortMapName(map)}</span>`}</span>
      <span class="wallet-pill" title="Silver: Battles, Caches &amp; Gear · Gold: Quests, Bounties, Guardians &amp; Bosses">
        <span class="cur-val cur-silver"><span class="cur-dot"></span>${formatHudNum(state.silver || 0)}S</span>
        <span class="cur-val cur-gold"><span class="cur-dot"></span>${formatHudNum(state.gold || 0)}G</span>
      </span>
      <span class="lv-pill">Lv.${avgLv}</span>
      ${battlePillsHtml()}
    </div>
    <div class="top-right">
      ${mode === 'world' ? `
        ${state.currentMapId === 'map_20' && isSpireUnlocked(state) ? '<button class="nav-btn is-spire" id="btnSpire" title="The Aether Spire (Infinite Tower)">Spire</button>' : ''}
        <button class="nav-btn" id="btnSquad" title="Squad &amp; Builds (P)">Squad</button>
        <button class="nav-btn ${readyQ > 0 ? 'is-active' : ''}" id="btnTown" title="Town, Quests &amp; Bounties (T)">Town${readyQ > 0 ? ` (${readyQ})` : ''}</button>
        <button class="nav-btn ${atlasAlerts > 0 ? 'is-active' : ''}" id="btnAtlas" title="World Map (M)">Map${atlasAlerts > 0 ? ` (${atlasAlerts})` : ''}</button>
        <button class="nav-btn" id="btnGlobals" title="Global Bonuses &amp; Resonance (G)">Globals${g.sources.length ? ` <span class="nav-count">· ${g.sources.length}</span>` : ''}</button>
      ` : isAutoSpar ? `
        <button class="nav-btn btn-stop-autospar" id="btnStopAutoSpar" title="Stop Auto-Spar (A)">Stop Auto-Spar</button>
        <button class="nav-btn" id="btnRetreat" ${battleActive ? '' : 'disabled'}>Retreat</button>
      ` : `
        ${towerClimbActive ? '<button class="nav-btn btn-stop-autospar" id="btnStopClimb" title="Pause Auto-Climb">Stop Climb</button>' : ''}
        <button class="nav-btn ${autoBattle ? 'is-active' : ''}" id="btnAuto" title="Auto-Battle (A)" ${battleActive ? '' : 'disabled'}>Auto</button>
        <button class="nav-btn ${battleSpeed > 1 ? 'is-active' : ''}" id="btnSpeed" title="Battle Speed (S)">${battleSpeed}×</button>
        <button class="nav-btn" id="btnRetreat" ${battleActive ? '' : 'disabled'}>Retreat</button>
      `}
      <button class="nav-btn" id="btnGuide" title="Guide &amp; Save (?)">?</button>
      <button class="nav-btn" id="btnMute" title="${sfx.muted ? 'Unmute Audio' : 'Mute Audio'}" aria-label="${sfx.muted ? 'Unmute Audio' : 'Mute Audio'}">${sfx.muted
        ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>'
        : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'}</button>
    </div>
  `;

  const bind = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.onclick = () => { sfx.tap(); fn(); };
  };
  bind('btnSpire', () => openTowerModal());
  bind('btnSquad', () => modals.openSquad());
  bind('btnTown', () => openTownWithFastTravel());
  bind('btnAtlas', () => modals.openAtlas());
  bind('btnGlobals', () => modals.openGlobals());
  bind('btnAuto', () => toggleAutoBattle());
  bind('btnSpeed', () => toggleBattleSpeed());
  bind('btnStopAutoSpar', () => stopAutoSpar());
  bind('btnStopClimb', () => stopTowerClimb());
  bind('btnModifier', () => {
    const mod = battleModifierInfo(battle?.battleModifier);
    if (mod) showToast(`${mod.name}: ${mod.desc}`, mod.color);
  });
  bind('btnGuide', () => modals.openGuide());
  bind('btnMute', () => {
    sfx.muted = !sfx.muted;
    renderTopBar();
  });
  bind('btnRetreat', () => {
    if (mode !== 'battle' || !battle || battle.phase === 'victory' || battle.phase === 'defeat') return;
    const wasTower = (battle.squadDef?.towerFloor || 0) > 0;
    const prevFloor = battle.squadDef?.towerFloor || 1;
    clearMovementState();
    if (!wasTower) movePlayerToSpawn();
    leaveBattleState();
    if (wasTower) {
      openTowerModal(prevFloor);
      showToast(`Retreated from Spire Floor ${prevFloor}.`, '#f59e0b');
    } else {
      showToast(`Retreated to ${getMap(state.currentMapId).town.name}.`, '#f59e0b');
    }
  });
}

function renderWorldControls() {
  const activeIds = getActivePartyIds(state);
  const leaderId = getLeaderId(state);
  worldControls.innerHTML = `
    <div class="world-strip">
      <div class="squad-mini-row">
        ${activeIds.map(id => {
          const def = CHAR_BY_ID[id];
          const inst = state.roster[id];
          if (!def || !inst) return '';
          const el = ELEMENTS[def.element] || ELEMENTS.aether;
          const isFront = state.party.front.includes(id);
          const isLeader = id === leaderId;
          const hpRatio = Math.max(0, Math.min(1, inst.hpPct ?? 1));
          const hpPct = Math.round(hpRatio * 100);
          const hpColor = hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444';
          const avatarUrl = getAvatarUrl(def, inst.tier, 44);
          return `<button class="mini-card ${isLeader ? 'is-leader' : ''}" data-open-char="${id}" title="${isLeader ? `${def.name} · Squad Leader (+1 Tier: ${def.globalLabel.replace(' per Rank-Up', '')})` : def.name}">
            <div style="display:flex;align-items:center;gap:7px;width:100%">
              ${avatarUrl
                ? `<img class="avatar-thumb avatar-sm" src="${avatarUrl}" alt="${def.name}" style="border-color:${el.color}88" />`
                : `<span class="avatar-thumb avatar-sm" style="display:inline-flex;align-items:center;justify-content:center;background:${el.bg};border-color:${el.color}88;color:${el.color};font-weight:800;font-size:12px">${def.name[0]}</span>`}
              <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:4px">
                  <strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px">${isLeader ? '<span class="mini-lead-star" aria-label="Leader">★</span> ' : ''}${def.name}</strong>
                  <span class="xs muted">T${inst.tier}</span>
                </div>
                <div class="mini-hp"><div style="width:${hpPct}%;background:${hpColor}"></div></div>
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:10.5px" class="xs muted">
                  <span>${isFront ? 'Front' : 'Back'} · Lv.${inst.level}</span>
                  <span style="color:${el.color};font-weight:700">${el.name}</span>
                </div>
              </div>
            </div>
          </button>`;
        }).join('')}
      </div>
      <div class="world-action-slot">
        ${nearbyAction
          ? `<button class="btn-primary" id="btnContextAction">${nearbyAction.label}</button>`
          : `<span class="xs muted world-hint-desktop">Tap map or WASD · P Squad · T Town · M Map · G Globals</span><span class="xs muted world-hint-mobile">Tap map to move · Tap icons above</span>`}
      </div>
    </div>
  `;

  worldControls.querySelectorAll('[data-open-char]').forEach(btn => {
    btn.onclick = () => {
      sfx.tap();
      modals.openSquad(btn.dataset.openChar);
    };
  });
  const ctxBtn = document.getElementById('btnContextAction');
  if (ctxBtn && nearbyAction) {
    ctxBtn.onclick = () => triggerNearbyAction();
  }
}

function triggerNearbyAction() {
  if (!nearbyAction || modals.isOpen()) return;
  sfx.tap();
  if (nearbyAction.type === 'town') {
    modals.openTown('quests');
  } else if (nearbyAction.type === 'tower') {
    openTowerModal();
  } else if (nearbyAction.type === 'enemy') {
    openEncounterForSquad(nearbyAction.ref, false);
  } else if (nearbyAction.type === 'spar') {
    openSparForSquad(nearbyAction.ref);
  }
}

function isAutoCastSkill(sk) {
  return !!sk && (sk.targetType === 'self' || sk.targetType === 'ally_all' || sk.targetType === 'enemy_all');
}

function canActorUseSkill(actor, sid) {
  if (!battle || !actor || !sid) return false;
  const sk = SKILLS[sid];
  if (!sk) return false;
  return typeof battle.canUseSkill === 'function'
    ? battle.canUseSkill(actor, sid)
    : sk.cost <= battle.focus;
}

function triggerFallbackFocus() {
  if (!battle || battle.phase !== 'player_pick') return;
  if (typeof battle.executeFallbackFocus === 'function') {
    battle.executeFallbackFocus();
  } else {
    battle.focus = Math.min(battle.maxFocus || 5, battle.focus + 1);
    battle.addLog(`${battle.activeUnit?.name || 'Hero'} uses Focus Surge (+1 FOC)!`);
    sfx.shield();
  }
  lastBattleHudKey = '';
  renderBattleHud();
}

// === BATTLE HUD ===
let lastBattleHudKey = '';
function renderBattleHud() {
  if (mode !== 'battle' || !battle) return;
  const actor = battle.activeUnit;
  const isAutoSpar = !!battle.autoSpar;
  const effectiveAuto = autoBattle || isAutoSpar;
  const isPlayerTurn = battle.phase === 'player_pick' && actor && actor.side === 'ally';
  const selSk = battle.selectedSkillId ? SKILLS[battle.selectedSkillId] : null;
  const canUseSelected = isPlayerTurn && !effectiveAuto && canActorUseSkill(actor, battle.selectedSkillId);

  const hoverUid = battleRenderer.hoveredUid || battleRenderer.previewUid || '';
  const skillsSig = actor?.skills?.join(',') || '';
  const cooldownSig = JSON.stringify(actor?.skillCooldowns || {});
  const autoSparRuns = autoSparSession?.runs || 0;
  const maxFocus = battle.maxFocus || 5;
  const exposedT = battle.exposedBackRowT || 0;
  const key = `${battle.phase}|${effectiveAuto ? 1 : 0}|${isAutoSpar ? 1 : 0}|${autoSparRuns}|${actor?.uid || ''}|${hoverUid}|${skillsSig}|${cooldownSig}|${battle.selectedSkillId || ''}|${battle.focus}/${maxFocus}|${exposedT}|${battle.turnCount}|${battle.log[0] || ''}`;
  if (key === lastBattleHudKey) return;
  lastBattleHudKey = key;

  const affordableSkills = isPlayerTurn
    ? actor.skills.filter(sid => canActorUseSkill(actor, sid))
    : [];
  const hasZeroAffordable = isPlayerTurn && !effectiveAuto && affordableSkills.length === 0;
  const autoCastable = isPlayerTurn && !effectiveAuto && !hasZeroAffordable && isAutoCastSkill(selSk) && canUseSelected;

  const actorEl = actor ? (ELEMENTS[actor.element] || ELEMENTS.aether) : ELEMENTS.aether;
  let actorAvatar = '';
  if (actor) {
    if (actor.side === 'ally') {
      const actorDef = CHAR_BY_ID[actor.charId];
      actorAvatar = actorDef ? getAvatarUrl(actorDef, actor.tier, 48) : '';
    } else if (actor.side === 'enemy') {
      actorAvatar = getAvatarUrl(
        {
          id: actor.name,
          name: actor.name,
          element: actor.element,
          shape: actor.shape,
          side: 'enemy',
          isBoss: !!actor.isBoss,
        },
        actor.tier || 1,
        48
      );
    }
  }

  let actionSlotHtml = '';
  if (isAutoSpar) {
    const runNum = autoSparRuns + 1;
    const earnedParts = [];
    if (autoSparSession?.silverEarned) earnedParts.push(`+${autoSparSession.silverEarned}S`);
    if (autoSparSession?.goldEarned) earnedParts.push(`+${autoSparSession.goldEarned}G`);
    const tally = earnedParts.length ? ` · ${earnedParts.join(' ')}` : '';
    actionSlotHtml = `<span class="xs autospar-tally">Run #${runNum} · ${AUTO_SPAR_RATES.speedMult}×${tally}</span>`;
  } else if (autoBattle && battle.phase !== 'victory' && battle.phase !== 'defeat') {
    actionSlotHtml = `<span class="xs muted">Auto-Battle active</span>`;
  } else if (hasZeroAffordable) {
    actionSlotHtml = `<span class="xs muted">No skills ready — Space to Brace</span>`;
  } else if (autoCastable) {
    actionSlotHtml = `<button class="btn-primary" id="btnCastNow">Cast ${selSk.name}</button>`;
  } else if (canUseSelected && selSk) {
    actionSlotHtml = `<span class="xs muted">Tap ${selSk.targetType.startsWith('ally') ? 'an ally' : 'an enemy'} to cast</span>`;
  } else {
    actionSlotHtml = `<span class="xs muted">Turn ${battle.turnCount}</span>`;
  }

  const showSkills = isPlayerTurn && !effectiveAuto && !hasZeroAffordable;
  const skillCols = showSkills ? Math.max(1, actor.skills.length) : 3;
  const preferredTarget = hoverUid ? battle.allUnits.find(u => u.uid === hoverUid && u.hp > 0) : null;

  let gridHtml = '';
  if (showSkills) {
    gridHtml = actor.skills.map((sid, idx) => {
      const sk = SKILLS[sid];
      if (!sk) return '';
      const cd = actor.skillCooldowns?.[sid] || 0;
      const canUse = canActorUseSkill(actor, sid);
      const selected = battle.selectedSkillId === sid && canUse;
      const el = ELEMENTS[sk.element] || ELEMENTS.aether;
      const isAffinity = sk.element === actor.element;
      const isUlt = (sk.cost || 0) >= 5;
      const costClass = cd > 0 ? 'cost-tag cd-tag' : (sk.cost === 0 ? 'cost-tag free' : (isUlt ? 'cost-tag ult-tag' : 'cost-tag'));
      const costLabel = cd > 0 ? `CD ${cd}t` : (sk.cost === 0 ? `+${sk.focusGain || 1} FOC` : `${sk.cost} FOC`);
      const costStyle = (cd > 0 || isUlt) ? '' : ` style="border-color:${el.color}66;color:${el.color}"`;
      const est = typeof battle.estimateSkillPreview === 'function'
        ? battle.estimateSkillPreview(actor, sid, preferredTarget)
        : null;

      let cardStateClass = '';
      let statLeft = '';
      let tagRight = '';
      if (est) {
        if (est.kind === 'attack') {
          const scope = est.aoeLabel ? ` ${est.aoeLabel}` : '';
          statLeft = `<span class="bskill-est">≈${est.dmg}${scope}</span>`;
        } else if (est.kind === 'heal') {
          statLeft = `<span class="bskill-est is-heal">+${est.heal} HP${est.aoeLabel ? ' ALL' : ''}</span>`;
        } else if (est.kind === 'shield') {
          statLeft = `<span class="bskill-est is-shield">+${est.shield} SHD${est.aoeLabel ? ' ALL' : ''}</span>`;
        } else {
          statLeft = `<span class="bskill-est is-support">${est.aoeLabel || 'SUPPORT'}</span>`;
        }

        if (canUse && est.isSurged) {
          cardStateClass = 'is-surge';
          tagRight = `<span class="bskill-callout is-surge">✦ SURGE!</span>`;
        } else if (canUse && est.reaction) {
          cardStateClass = 'is-reaction';
          tagRight = `<span class="bskill-callout is-reaction" style="color:${est.reaction.color};border-color:${est.reaction.color}88">✦ ${est.reaction.name}</span>`;
        } else if (canUse && est.isBreak) {
          cardStateClass = 'is-break';
          tagRight = `<span class="bskill-callout is-break">BREAK!</span>`;
        } else if (canUse && est.isCountered) {
          cardStateClass = 'is-countered';
          tagRight = `<span class="bskill-callout is-countered">COUNTER!</span>`;
        } else if (est.didExecute) {
          tagRight = `<span class="bskill-callout is-exec">EXEC!</span>`;
        } else if (est.mult > 1.0) {
          cardStateClass = canUse ? 'is-weak' : '';
          tagRight = `<span class="bskill-callout is-weak">WEAK 1.5×</span>`;
        } else if (est.mult < 1.0) {
          tagRight = `<span class="bskill-callout is-res">RES 0.75×</span>`;
        }
      }

      return `
        <button class="bskill-btn ${selected ? 'selected' : ''} ${cardStateClass}" data-bskill="${sid}" style="--sk-col:${el.color}" ${canUse ? '' : 'disabled'}>
          <div class="bskill-head">
            <span class="bskill-name"><span class="hotkey-pill">${idx + 1}</span>${sk.name}</span>
            <div class="bskill-tags">
              ${isAffinity ? '<span class="affinity-tag" title="Element Affinity +15%">+15%</span>' : ''}
              <span class="${costClass}"${costStyle}>${costLabel}</span>
            </div>
          </div>
          <div class="bskill-desc">${sk.desc}</div>
          <div class="bskill-meta">
            ${statLeft}
            ${tagRight}
          </div>
        </button>
      `;
    }).join('');
  } else if (hasZeroAffordable) {
    gridHtml = `<div class="bhud-waiting"><button class="btn-primary" id="btnFallbackFocus">Focus Surge (+1 FOC &amp; Brace)</button></div>`;
  } else if (isAutoSpar && battle.phase !== 'defeat') {
    const runNum = autoSparRuns + 1;
    gridHtml = `<div class="bhud-waiting"><span>Auto-Spar active (Run #${runNum} · ${AUTO_SPAR_RATES.speedMult}×) — tap <strong>Stop Auto-Spar</strong> above to view totals</span></div>`;
  } else if (autoBattle && isPlayerTurn) {
    gridHtml = `<div class="bhud-waiting">Auto-Battle active — tap Auto to take control</div>`;
  } else if (battle.phase === 'victory') {
    gridHtml = `<div class="bhud-waiting">Victory</div>`;
  } else if (battle.phase === 'defeat') {
    gridHtml = `<div class="bhud-waiting">Defeat</div>`;
  } else if (actor && actor.side === 'enemy') {
    gridHtml = `<div class="bhud-waiting">Enemy turn — ${actor.name}</div>`;
  } else {
    gridHtml = `<div class="bhud-waiting">Resolving turn…</div>`;
  }

  const activeAuras = getActiveRowAuras(battle.allies || []);
  const focusPipsHtml = Array.from({ length: maxFocus }, (_, i) => {
    const on = i < battle.focus;
    const over = i >= 5;
    return `<span class="f-pip ${on ? 'on' : ''} ${over ? 'overcap' : ''}" title="${over ? 'Overcap Focus Slot' : 'Focus'}"></span>`;
  }).join('');

  battleHud.innerHTML = `
    <div class="bhud-top">
      <div class="bhud-actor">
        ${actor ? `
          ${actorAvatar
            ? `<img class="avatar-thumb avatar-sm" src="${actorAvatar}" alt="${actor.name}" style="border-color:${actorEl.color}" />`
            : `<span class="avatar-thumb avatar-sm" style="display:inline-flex;align-items:center;justify-content:center;background:${actorEl.bg};border-color:${actorEl.color};color:${actorEl.color};font-weight:800;font-size:12px">${actor.name[0]}</span>`}
          <strong>${actor.name}</strong>
          <span class="el-badge" style="background:${actorEl.bg};color:${actorEl.color};border-color:${actorEl.color}55">${actorEl.name}</span>
          <span class="xs muted">${actor.side === 'ally' ? `Lv.${actor.level} · T${actor.tier} · ${actor.row === 'front' ? 'Front' : 'Back'}` : (actor.isBoss ? 'Boss' : actor.isGuardian ? 'Guardian' : 'Enemy')}</span>
        ` : ''}
      </div>
      <div class="bhud-right">
        ${(activeAuras.length || exposedT > 0) ? `
          <div class="bhud-auras">
            ${activeAuras.map(a => `<span class="aura-pill" style="--aura-col:${a.color}" title="${a.desc}">${a.short}</span>`).join('')}
            ${exposedT > 0 ? `<span class="aura-pill is-exposed" title="Enemy Back Row Exposed (${exposedT}t) — Melee &amp; Pierce can reach Back Row!">Exposed ${exposedT}t</span>` : ''}
          </div>
        ` : ''}
        <div class="focus-bar">
          <span class="xs muted">Focus</span>
          ${focusPipsHtml}
          <strong class="xs ${battle.focus > 5 ? 'overcap-text' : ''}">${battle.focus}/${maxFocus}</strong>
        </div>
      </div>
    </div>

    <div class="bhud-log-row">
      <span class="bhud-log-text">${battle.log[0] || ''}</span>
      <div class="bhud-action-slot">${actionSlotHtml}</div>
    </div>

    <div class="battle-skill-grid" style="--skill-cols:${skillCols}">
      ${gridHtml}
    </div>
  `;

  battleHud.querySelectorAll('[data-bskill]').forEach(btn => {
    btn.onclick = () => {
      if (autoBattle || battle?.autoSpar) return;
      const sid = btn.dataset.bskill;
      const sk = SKILLS[sid];
      const curActor = battle?.activeUnit;
      if (!canActorUseSkill(curActor, sid)) {
        sfx.tap();
        return;
      }
      if (battle.selectedSkillId === sid && isAutoCastSkill(sk)) {
        executeManualSkill(sid, curActor);
      } else {
        battle.selectSkill(sid);
        lastBattleHudKey = '';
        renderBattleHud();
      }
    };
  });

  const btnCastNow = document.getElementById('btnCastNow');
  if (btnCastNow) {
    btnCastNow.onclick = () => {
      if (autoBattle || battle?.autoSpar) return;
      executeManualSkill(battle?.selectedSkillId, battle?.activeUnit);
    };
  }

  const btnFallbackFocus = document.getElementById('btnFallbackFocus');
  if (btnFallbackFocus) {
    btnFallbackFocus.onclick = () => {
      if (autoBattle || battle?.autoSpar) return;
      triggerFallbackFocus();
    };
  }
}

// === WORLD UPDATE ===
let lastNearbyKey = '';
function updateWorld(dt) {
  const map = getMap(state.currentMapId);
  const town = map.town;

  // Tick encounter & ward toast cooldowns
  for (const id of Object.keys(encounterCooldowns)) {
    encounterCooldowns[id] -= dt;
    if (encounterCooldowns[id] <= 0) delete encounterCooldowns[id];
  }
  for (const id of Object.keys(wardToastCooldowns)) {
    wardToastCooldowns[id] -= dt;
    if (wardToastCooldowns[id] <= 0) delete wardToastCooldowns[id];
  }

  if (modals.isOpen()) {
    curVx = 0;
    curVy = 0;
    blockedTimer = 0;
    isPointerDragging = false;
    return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
  }

  const g = computeGlobalBonuses(state);
  const speed = 230 * (1 + (g.moveSpeedPct || 0));

  let inputX = 0;
  let inputY = 0;
  if (keys['ArrowUp'] || keys['w'] || keys['W']) inputY -= 1;
  if (keys['ArrowDown'] || keys['s'] || keys['S']) inputY += 1;
  if (keys['ArrowLeft'] || keys['a'] || keys['A']) inputX -= 1;
  if (keys['ArrowRight'] || keys['d'] || keys['D']) inputX += 1;

  let targetVx = 0;
  let targetVy = 0;
  let isAutoWalking = false;

  if (inputX !== 0 || inputY !== 0) {
    moveTarget = null;
    moveQueue = [];
    pendingWorldInteract = null;
    blockedTimer = 0;
    isPointerDragging = false;
    const len = Math.hypot(inputX, inputY);
    targetVx = (inputX / len) * speed;
    targetVy = (inputY / len) * speed;
  } else if (isPointerDragging && dragMoved) {
    moveTarget = null;
    moveQueue = [];
    pendingWorldInteract = null;
    blockedTimer = 0;
    const wp = worldRenderer.screenToWorld(dragScreenX, dragScreenY, lastCanvasW, lastCanvasH);
    const dx = wp.x - state.player.x;
    const dy = wp.y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d > 10) {
      const ramp = Math.min(1, d / 42);
      targetVx = (dx / d) * speed * ramp;
      targetVy = (dy / d) * speed * ramp;
    }
  } else {
    if (!moveTarget && moveQueue.length > 0) {
      moveTarget = moveQueue.shift();
    }
    if (moveTarget) {
      const { player } = state;
      let d = dist(player.x, player.y, moveTarget.x, moveTarget.y);
      // Cut toward the next waypoint a little early, but only once the way there is really clear.
      // Until then keep to the current leg, so tight corners never catch the player.
      while (moveQueue.length > 0 && (d < TURN_EXACT_R || (
        d < TURN_EARLY_R && hasLineOfSight(map, player.x, player.y, moveQueue[0].x, moveQueue[0].y)
      ))) {
        moveTarget = moveQueue.shift();
        d = dist(player.x, player.y, moveTarget.x, moveTarget.y);
      }
      if (moveQueue.length === 0 && d < 7) {
        stopWalking();
      } else {
        const slowR = moveQueue.length === 0 ? 28 : TURN_EARLY_R;
        const v = speed * (d < slowR ? Math.max(0.32, d / slowR) : 1);
        targetVx = ((moveTarget.x - player.x) / d) * v;
        targetVy = ((moveTarget.y - player.y) / d) * v;
        isAutoWalking = true;
      }
    }
  }

  const hasTargetVel = targetVx !== 0 || targetVy !== 0;
  const smoothRate = hasTargetVel ? 16 : 18;
  const alpha = 1 - Math.exp(-smoothRate * dt);
  curVx += (targetVx - curVx) * alpha;
  curVy += (targetVy - curVy) * alpha;

  if (!hasTargetVel && Math.hypot(curVx, curVy) < 2.5) {
    curVx = 0;
    curVy = 0;
  }

  const prevX = state.player.x;
  const prevY = state.player.y;

  if (curVx !== 0 || curVy !== 0) {
    if (Math.abs(curVx) > 8) state.player.facing = curVx > 0 ? 1 : -1;
    const resolved = resolveWorldMove(map, prevX, prevY, prevX + curVx * dt, prevY + curVy * dt);
    state.player.x = resolved.x;
    state.player.y = resolved.y;
  }

  const movedDist = Math.hypot(state.player.x - prevX, state.player.y - prevY);
  const actualSpeed = dt > 0 ? movedDist / dt : 0;

  if (isAutoWalking && moveTarget) {
    if (movedDist < speed * dt * 0.16) {
      blockedTimer += dt;
      if (blockedTimer > 0.25) {
        // Snagged off the planned line: plan again from here before giving up
        const goal = moveQueue[moveQueue.length - 1] || moveTarget;
        if (repathsLeft > 0) setSmartMoveDestination(goal.x, goal.y, repathsLeft - 1);
        else stopWalking();
      }
    } else {
      blockedTimer = 0;
    }
  } else {
    blockedTimer = 0;
  }

  const isMoving = actualSpeed > 16;
  if (isMoving) {
    walkPhase += dt * (actualSpeed / 22);
    stepAccum += dt * (actualSpeed / 230);
    if (stepAccum >= 0.34) {
      stepAccum -= 0.34;
      sfx.step();
    }
  } else {
    stepAccum = 0.22;
  }

  const curBiome = worldRenderer.getBiomeAt(state.player.x, state.player.y, map);
  if (curBiome.id !== lastBiomeId) {
    renderTopBar();
  }

  // Permanent one-time Material Nodes
  for (const node of map.materialNodes || []) {
    if (state.collectedNodes?.[node.id]) continue;
    if (dist(state.player.x, state.player.y, node.x, node.y) < 38) {
      const qty = Math.max(1, Math.round(node.qty * (1 + (g.dropPct || 0))));
      if (!state.collectedNodes) state.collectedNodes = {};
      state.collectedNodes[node.id] = true;
      state.materials[node.mat] = (state.materials[node.mat] || 0) + qty;
      if (!state.stats) state.stats = { battlesWon: 0, reactionsTriggered: 0, nodesGathered: 0, flawlessWins: 0, bossesDefeated: 0 };
      state.stats.nodesGathered = (state.stats.nodesGathered || 0) + 1;
      saveState(state);
      sfx.pickup();
      const matDef = MATERIALS[node.mat];
      showToast(`Gathered +${qty} ${matDef?.name || node.mat}!`, matDef?.color || '#38bdf8');
      checkExplorationCompletionToast(map);
      renderTopBar();
      renderWorldControls();
    }
  }

  // Permanent one-time Silver Caches
  for (const cache of map.silverCaches || []) {
    if (state.collectedSilver?.[cache.id]) continue;
    if (dist(state.player.x, state.player.y, cache.x, cache.y) < 36) {
      const amt = Math.max(1, Math.round(cache.amount * (1 + (g.dropPct || 0))));
      if (!state.collectedSilver) state.collectedSilver = {};
      state.collectedSilver[cache.id] = true;
      state.silver = (state.silver || 0) + amt;
      saveState(state);
      sfx.pickup();
      showToast(`Collected +${amt} Silver!`, '#cbd5e1');
      checkExplorationCompletionToast(map);
      renderTopBar();
    }
  }

  // Permanent one-time Treasure Chests (respecting Guardian wards via firstClearedEnemies!)
  for (const ch of map.chests || []) {
    if (state.openedChests?.[ch.id]) continue;
    if (dist(state.player.x, state.player.y, ch.x, ch.y) < 42) {
      if (ch.guardedBy && !state.firstClearedEnemies?.[ch.guardedBy]) {
        if (!(wardToastCooldowns[ch.id] > 0)) {
          wardToastCooldowns[ch.id] = 2.6;
          const guardSq = (map.enemySquads || []).find(s => s.id === ch.guardedBy);
          sfx.tap();
          showToast(
            `Warded by ${guardSq?.name || 'the Guardian'} — defeat the Guardian to unlock this chest!`,
            '#c084fc'
          );
        }
        continue;
      }

      if (!state.openedChests) state.openedChests = {};
      state.openedChests[ch.id] = true;
      if (ch.silver) state.silver = (state.silver || 0) + ch.silver;
      if (ch.gold) state.gold = (state.gold || 0) + ch.gold;
      if (ch.equip) addEquipmentToInventory(state, ch.equip);
      if (ch.tome && !state.ownedTomes.includes(ch.tome)) state.ownedTomes.push(ch.tome);
      if (ch.mats) {
        for (const [m, q] of Object.entries(ch.mats)) {
          state.materials[m] = (state.materials[m] || 0) + q;
        }
      }
      saveState(state);
      sfx.rankUp();
      showToast(`${ch.label}: ${ch.desc}`, '#facc15');
      checkExplorationCompletionToast(map);
      renderTopBar();
      renderWorldControls();
    }
  }

  // Pending tap-to-walk destination interaction on arrival
  if (pendingWorldInteract) {
    if (pendingWorldInteract.type === 'town') {
      if (dist(state.player.x, state.player.y, town.x, town.y) < town.radius + 45) {
        clearMovementState();
        sfx.tap();
        modals.openTown('quests');
        return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
      }
    } else if (pendingWorldInteract.type === 'tower' && map.id === TOWER_PORTAL.mapId) {
      if (dist(state.player.x, state.player.y, TOWER_PORTAL.x, TOWER_PORTAL.y) < TOWER_PORTAL.radius + 40) {
        clearMovementState();
        sfx.tap();
        openTowerModal();
        return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
      }
    } else if (canReachSquad(pendingWorldInteract.ref, ARRIVE_R)) {
      const { type, ref } = pendingWorldInteract;
      if (type === 'enemy') {
        openEncounterForSquad(ref, false);
        return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
      }
      // Wait for the finger to lift, so a drag that starts on a cleared camp still steers
      if (!isPointerDragging) {
        sfx.tap();
        openSparForSquad(ref);
        return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
      }
    }
    // The walk ended somewhere else, so forget the tap instead of springing it on the player later
    if (!moveTarget && !isPointerDragging) pendingWorldInteract = null;
  }

  // Running into a live squad. Checked for all of them before any prompt, so none hides another.
  const engaged = (map.enemySquads || [])
    .find(sq => !state.defeatedEnemies?.[sq.id] && squadEngagesPlayer(map, sq, prevX, prevY));
  if (engaged) {
    openEncounterForSquad(engaged, true);
    return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
  }

  // Check proximity to Town, Aether Spire (Map 20), or active Enemy Squads
  let found = null;
  if (dist(state.player.x, state.player.y, town.x, town.y) < town.radius + 28) {
    found = { type: 'town', ref: town, label: `Enter ${town.name} [Space]` };
  } else if (map.id === TOWER_PORTAL.mapId && dist(state.player.x, state.player.y, TOWER_PORTAL.x, TOWER_PORTAL.y) < TOWER_PORTAL.radius + 26) {
    found = { type: 'tower', ref: { id: 'aether_spire' }, label: `Enter ${TOWER_PORTAL.name} [Space]` };
  } else {
    for (const sq of map.enemySquads || []) {
      if (state.defeatedEnemies?.[sq.id]) continue;
      const d = dist(state.player.x, state.player.y, sq.x, sq.y);
      if (d < (sq.isGatekeeper ? GATEKEEPER_PROMPT_R : FIGHT_PROMPT_R)) {
        found = { type: 'enemy', ref: sq, label: `Inspect / Fight ${sq.name} (T${sq.tier} Lv.${sq.level})` };
        break;
      }
    }
    // Live squads win the prompt. Cleared camps only ever offer it.
    if (!found) {
      let best = SPAR_PROMPT_R;
      for (const sq of map.enemySquads || []) {
        if (!state.defeatedEnemies?.[sq.id]) continue;
        const d = dist(state.player.x, state.player.y, sq.x, sq.y);
        if (d >= best) continue;
        best = d;
        found = { type: 'spar', ref: sq, label: `Spar: ${sq.name} [E]` };
      }
    }
  }

  nearbyAction = found;
  const nKey = found ? `${found.type}:${found.ref.id}` : 'none';
  if (nKey !== lastNearbyKey) {
    lastNearbyKey = nKey;
    renderWorldControls();
  }

  return { isMoving, vx: curVx, vy: curVy, walkPhase, dt };
}

// === CANVAS POINTER & KEYBOARD INPUT ===
function getCanvasLocalCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
  const cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
  lastCanvasW = rect.width || lastCanvasW;
  lastCanvasH = rect.height || lastCanvasH;
  return { cx, cy, w: rect.width, h: rect.height };
}

function handleCanvasTap(e) {
  if (modals.isOpen()) return;
  sfx.unlock();
  const { cx, cy, w, h } = getCanvasLocalCoords(e);

  if (mode === 'world') {
    const map = getMap(state.currentMapId);
    const town = map.town;
    const wp = worldRenderer.screenToWorld(cx, cy, w, h);

    // Tap on Town
    if (dist(wp.x, wp.y, town.x, town.y) < town.radius + 16) {
      if (dist(state.player.x, state.player.y, town.x, town.y) < town.radius + 95) {
        sfx.tap();
        clearMovementState();
        modals.openTown('quests');
        return;
      }
      pendingWorldInteract = { type: 'town' };
      const { spawn } = getMapNav(map);
      setSmartMoveDestination(spawn.x, spawn.y);
      return;
    }

    // Tap on Map 20 Aether Spire Portal
    if (map.id === TOWER_PORTAL.mapId && dist(wp.x, wp.y, TOWER_PORTAL.x, TOWER_PORTAL.y) < TOWER_PORTAL.radius + 16) {
      if (dist(state.player.x, state.player.y, TOWER_PORTAL.x, TOWER_PORTAL.y) < TOWER_PORTAL.radius + 95) {
        sfx.tap();
        openTowerModal();
        return;
      }
      pendingWorldInteract = { type: 'tower' };
      setSmartMoveDestination(TOWER_PORTAL.x, TOWER_PORTAL.y + 42);
      return;
    }

    // Tap on an active enemy squad
    for (const sq of map.enemySquads || []) {
      if (state.defeatedEnemies?.[sq.id]) continue;
      if (dist(wp.x, wp.y, sq.x, sq.y) < 52) {
        if (dist(state.player.x, state.player.y, sq.x, sq.y) < 140
          && hasLineOfSight(map, state.player.x, state.player.y, sq.x, sq.y)) {
          sfx.tap();
          openEncounterForSquad(sq, false);
          return;
        }
        pendingWorldInteract = { type: 'enemy', ref: sq };
        setSmartMoveDestination(sq.x, sq.y);
        return;
      }
    }

    // Tap on an uncollected node, silver cache, unopened chest or cleared camp: snap onto the nearest one
    let dest = wp;
    let nearest = Infinity;
    pendingWorldInteract = null;
    const snapTo = (list, taken, radius, interact = null) => {
      for (const item of list || []) {
        if (taken(item.id)) continue;
        const d = dist(wp.x, wp.y, item.x, item.y);
        if (d >= radius || d >= nearest) continue;
        nearest = d;
        dest = item;
        pendingWorldInteract = interact ? { type: interact, ref: item } : null;
      }
    };
    snapTo(map.materialNodes, id => state.collectedNodes?.[id], 38);
    snapTo(map.silverCaches, id => state.collectedSilver?.[id], 36);
    snapTo(map.chests, id => state.openedChests?.[id], 42);
    snapTo(map.enemySquads, id => !state.defeatedEnemies?.[id], SPAR_TAP_R, 'spar');

    isPointerDragging = true;
    activePointerId = e.pointerId;
    dragStartScreenX = cx;
    dragStartScreenY = cy;
    dragScreenX = cx;
    dragScreenY = cy;
    dragMoved = false;
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    setSmartMoveDestination(dest.x, dest.y);
  } else if (mode === 'battle' && battle && battle.phase === 'player_pick' && !autoBattle && !battle.autoSpar) {
    const actor = battle.activeUnit;
    const sk = SKILLS[battle.selectedSkillId];
    if (!actor || !sk || !canActorUseSkill(actor, battle.selectedSkillId)) return;

    if (isAutoCastSkill(sk)) {
      executeManualSkill(battle.selectedSkillId, actor);
      return;
    }

    const uid = battleRenderer.hitTest(cx, cy);
    if (!uid) return;

    const target = battle.allUnits.find(u => u.uid === uid && u.hp > 0);
    const validTargets = battle.getValidTargets(actor, battle.selectedSkillId);
    if (!target || !validTargets.includes(target)) {
      sfx.tap();
      return;
    }

    executeManualSkill(battle.selectedSkillId, target);
  }
}

canvas.addEventListener('pointerdown', (e) => {
  handleCanvasTap(e);
});

canvas.addEventListener('pointermove', (e) => {
  const { cx, cy } = getCanvasLocalCoords(e);

  if (mode === 'world') {
    if (isPointerDragging && (activePointerId === null || e.pointerId === activePointerId)) {
      dragScreenX = cx;
      dragScreenY = cy;
      if (!dragMoved && Math.hypot(cx - dragStartScreenX, cy - dragStartScreenY) > 10) {
        dragMoved = true;
        pendingWorldInteract = null;
      }
    }
    return;
  }

  if (mode === 'battle' && battle && e.pointerType !== 'touch') {
    const nextHover = battleRenderer.hitTest(cx, cy);
    if (nextHover !== battleRenderer.hoveredUid) {
      battleRenderer.hoveredUid = nextHover;
      renderBattleHud();
    }
  }
});

function handlePointerRelease(e) {
  if (!isPointerDragging) return;
  if (activePointerId !== null && e.pointerId !== activePointerId) return;
  try {
    canvas.releasePointerCapture?.(e.pointerId);
  } catch {
    // Ignore pointer capture errors
  }
  const wasDragging = dragMoved;
  isPointerDragging = false;
  activePointerId = null;
  dragMoved = false;
  if (wasDragging) {
    moveTarget = null;
    moveQueue = [];
  }
}

canvas.addEventListener('pointerup', handlePointerRelease);
canvas.addEventListener('pointercancel', handlePointerRelease);
canvas.addEventListener('pointerleave', () => {
  if (mode === 'battle' && battleRenderer.hoveredUid !== null) {
    battleRenderer.hoveredUid = null;
    renderBattleHud();
  }
});

window.addEventListener('blur', () => {
  clearAllKeys();
  isPointerDragging = false;
  activePointerId = null;
  dragMoved = false;
});

window.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  sfx.unlock();
  keys[e.key] = true;

  if (e.key === 'Escape') {
    if (modals.isOpen()) modals.dismiss();
    return;
  }

  if (modals.isOpen()) return;

  if (e.key === '?') {
    e.preventDefault();
    sfx.tap();
    modals.openGuide();
    return;
  }

  if (mode === 'world') {
    const low = e.key.toLowerCase();
    if (low === 'p') {
      e.preventDefault();
      sfx.tap();
      modals.openSquad();
      return;
    }
    if (low === 't') {
      e.preventDefault();
      sfx.tap();
      openTownWithFastTravel();
      return;
    }
    if (low === 'm') {
      e.preventDefault();
      sfx.tap();
      modals.openAtlas();
      return;
    }
    if (low === 'g') {
      e.preventDefault();
      sfx.tap();
      modals.openGlobals();
      return;
    }
    if (e.key === ' ' || e.key === 'Enter' || low === 'e') {
      if (nearbyAction) {
        e.preventDefault();
        triggerNearbyAction();
      }
    }
  } else if (mode === 'battle' && battle) {
    const low = e.key.toLowerCase();

    if (low === 'a') {
      e.preventDefault();
      sfx.tap();
      toggleAutoBattle();
      return;
    }
    if (low === 's') {
      e.preventDefault();
      sfx.tap();
      toggleBattleSpeed();
      return;
    }

    if (battle.phase !== 'player_pick' || autoBattle || battle.autoSpar) return;
    const actor = battle.activeUnit;
    if (!actor || actor.side !== 'ally') return;

    const idx = Number(e.key) - 1;
    if (e.key >= '1' && e.key <= '4' && idx >= 0 && idx < actor.skills.length) {
      e.preventDefault();
      const sid = actor.skills[idx];
      const sk = SKILLS[sid];
      if (!sk || !canActorUseSkill(actor, sid)) {
        sfx.tap();
        return;
      }
      if (battle.selectedSkillId === sid && isAutoCastSkill(sk)) {
        executeManualSkill(sid, actor);
      } else if (battle.selectSkill(sid)) {
        lastBattleHudKey = '';
        renderBattleHud();
      }
      return;
    }

    if (e.key === ' ' || e.key === 'Enter' || low === 'e') {
      const affordable = actor.skills.filter(sid => canActorUseSkill(actor, sid));
      if (affordable.length === 0) {
        e.preventDefault();
        triggerFallbackFocus();
        return;
      }
      const selSk = SKILLS[battle.selectedSkillId];
      if (isAutoCastSkill(selSk) && canActorUseSkill(actor, battle.selectedSkillId)) {
        e.preventDefault();
        executeManualSkill(battle.selectedSkillId, actor);
      }
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key] = false;
});

// === MAIN LOOP ===
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const cw = Math.max(300, Math.round(rect.width));
  const ch = Math.max(220, Math.round(rect.height));
  lastCanvasW = cw;
  lastCanvasH = ch;
  if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
  }
  return { cw, ch, dpr };
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  animTime += dt;

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastEl.classList.add('hidden');
  }

  const { cw, ch, dpr } = resizeCanvas();
  ctx.save();
  ctx.scale(dpr, dpr);

  if (mode === 'world') {
    const moveMeta = updateWorld(dt);
    const displayTarget = moveQueue.length ? moveQueue[moveQueue.length - 1] : moveTarget;
    const hasContextBtn = !!(!worldControls.classList.contains('hidden') && document.getElementById('btnContextAction'));
    const canvasPrompt = (modals.isOpen() || hasContextBtn) ? null : (nearbyAction?.label || null);
    worldRenderer.render(ctx, state, cw, ch, animTime, displayTarget, canvasPrompt, moveMeta);
  } else if (mode === 'battle' && battle) {
    const effectiveSpeed = battle.autoSpar ? AUTO_SPAR_RATES.speedMult : battleSpeed;
    const effectiveAuto = autoBattle || battle.autoSpar;
    battle.speedMult = effectiveSpeed;
    battle.update(dt);

    if (battle.phase === 'player_pick' && battle.activeUnit && battle.activeUnit.side === 'ally') {
      applySmartDefaultSkill();
      if (effectiveAuto) {
        const turnKey = `${battle.turnCount}|${battle.activeUnit.uid}`;
        if (turnKey !== lastAutoTurnKey) {
          lastAutoTurnKey = turnKey;
          autoTurnDelay = 0.22 / effectiveSpeed;
        } else {
          autoTurnDelay -= dt;
          if (autoTurnDelay <= 0) {
            const action = battle.chooseAutoAction(battle.activeUnit);
            if (action && !action.fallback && action.skillId) {
              if (!battle.executeSkill(action.skillId, action.target)) {
                battle.executeFallbackFocus();
              }
            } else {
              battle.executeFallbackFocus();
            }
            lastBattleHudKey = '';
          }
        }
      } else {
        autoTurnDelay = 0;
        lastAutoTurnKey = '';
      }
    } else {
      autoTurnDelay = 0;
      lastAutoTurnKey = '';
    }

    renderBattleHud();
    battleRenderer.render(ctx, battle, cw, ch, animTime);
  }

  ctx.restore();
  requestAnimationFrame(frame);
}

// Optional ?tower=1 sandbox shortcut: boots directly into Map 20 Aether Spire with a maxed T5 Lv.100 R5 roster
function createTowerTestState() {
  const st = createInitialState();
  st.currentMapId = 'map_20';
  st.unlockedMaps = Array.from({ length: 20 }, (_, i) => `map_${i + 1}`);
  st.unlockedSystems = { resonanceForge: true, endgamePin: true };
  st.townUpgradeLevels = { smithy: 5, apothecary: 5, wayfinder: 5, academy: 5, exchange: 5, sanctum: 5 };
  st.defeatedEnemies = { m20_boss_1: true };
  st.firstClearedEnemies = { m20_boss_1: true };
  st.tower = { highestFloor: 0, sandbox: true };
  st.silver = 500000;
  st.gold = 50000;
  const allTomes = Object.keys(TOME_PRICES);
  st.ownedTomes = [...allTomes];
  st.ownedEquipment = [];

  const bySet = {};
  for (const eq of Object.values(EQUIPMENT)) {
    if (!eq.setId) continue;
    if (!bySet[eq.setId]) bySet[eq.setId] = {};
    bySet[eq.setId][eq.slot] = eq.id;
  }
  const roleDefaultSet = { tank: 'bulwark', healer: 'aetherweave', support: 'tempo', striker: 'wildfire', carry: 'prismcore', breaker: 'wildfire' };
  const heroSetOverride = {
    bram: 'bulwark', doran: 'bulwark', cinder: 'bulwark',
    mira: 'aetherweave', nori: 'aetherweave', kael: 'aetherweave',
    lyra: 'tempo', zeph: 'tempo', zephyra: 'tempo', veyra: 'tempo',
    nyx: 'prismcore', vex: 'prismcore', sora: 'prismcore', ashara: 'prismcore',
  };

  let uidSeq = 1;
  for (const ch of CHARACTERS) {
    const setId = heroSetOverride[ch.id] || roleDefaultSet[ch.role] || 'wildfire';
    const slotMap = bySet[setId] || bySet.wildfire;
    const equip = {};
    for (const slot of ['weapon', 'armor', 'accessory']) {
      const uid = `eq_${uidSeq++}`;
      st.ownedEquipment.push({ uid, equipId: slotMap[slot], rank: 5 });
      equip[slot] = uid;
    }
    const baseSkills = [...(ch.startingSkills || [])];
    const learnsetSkills = Object.values(ch.learnset || {});
    const defaultFlex = HERO_CURATED_CONFIG[ch.id]?.defaultFlex;
    const hybridSkills = resolveHybridEquippedSkills(ch.id, [null, null, defaultFlex], baseSkills);
    Object.assign(st.roster[ch.id], {
      unlocked: true,
      level: 100,
      tier: 5,
      xp: 0,
      hpPct: 1.0,
      learnedSkills: [...new Set([...baseSkills, ...learnsetSkills, ...allTomes, ...hybridSkills])],
      equippedSkills: hybridSkills,
      equip,
    });
  }
  // Extra Rank 5 spare gear pieces (one full set of each of the 5 sets) so the player can experiment freely
  for (const setId of Object.keys(bySet)) {
    for (const slot of ['weapon', 'armor', 'accessory']) {
      st.ownedEquipment.push({ uid: `eq_${uidSeq++}`, equipId: bySet[setId][slot], rank: 5 });
    }
  }
  st.nextEquipUid = uidSeq;
  st.party = { front: ['bram', 'tessa'], back: ['lyra', 'nyx', 'vex'] };
  st.leaderId = 'lyra';
  st.player.x = TOWER_PORTAL.x;
  st.player.y = TOWER_PORTAL.y + 52;
  for (const ch of CHARACTERS) {
    const stats = computeHybridCharacterStats(st, ch.id);
    st.roster[ch.id].hp = stats.maxHp;
    st.roster[ch.id].hpPct = 1.0;
  }
  return st;
}

// Initial boot
const bootParams = new URLSearchParams(window.location.search);
if (bootParams.get('tower') === '1') {
  state = createTowerTestState();
  ensureSafePlayerPosition();
  renderTopBar();
  renderWorldControls();
  const bootFloor = Math.max(1, Math.floor(Number(bootParams.get('floor')) || 1));
  openTowerModal(bootFloor);
} else {
  ensureSafePlayerPosition();
  renderTopBar();
  renderWorldControls();
  if (state.pendingLegacyPrompt) modals.openLegacyPrompt();
}
requestAnimationFrame(frame);
