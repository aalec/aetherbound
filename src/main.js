import { CHAR_BY_ID } from './data/characters.js';
import { ELEMENTS } from './data/elements.js';
import { MATERIALS } from './data/items.js';
import { QUESTS } from './data/quests.js';
import { SKILLS } from './data/skills.js';
import { getMap } from './data/world.js';
import { BattleEngine } from './engine/battle.js';
import { BattleRenderer } from './engine/battleRenderer.js';
import { sfx } from './engine/sfx.js';
import { renderCharacterAvatarDataUrl } from './engine/sprites.js';
import {
  addEquipmentToInventory,
  computeGlobalBonuses,
  getActivePartyIds,
  getHighestUnlockedMapIndex,
  getMapExploration,
  getPartyAvgLevel,
  getQuestProgress,
  isMapStoryComplete,
  loadState,
  saveState,
  travelToMap,
} from './engine/state.js';
import { WorldRenderer } from './engine/worldRenderer.js';
import { ModalManager } from './ui/modals.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const hudTop = document.getElementById('topBar');
const battleHud = document.getElementById('battleHud');
const worldControls = document.getElementById('worldControls');
const modalRoot = document.getElementById('modalRoot');
const toastEl = document.getElementById('toastBox');

let state = loadState();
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
const lastUsedSkillByChar = {}; // charId -> last manually cast skillId

const worldRenderer = new WorldRenderer();
const battleRenderer = new BattleRenderer();

// === INPUT, MOVEMENT & WORLD STATE ===
const keys = {};
let moveTarget = null;
let moveQueue = [];
let pendingWorldInteract = null; // { type: 'town' | 'enemy', ref? }
let curVx = 0;
let curVy = 0;
let walkPhase = 0;
let stepAccum = 0.22;
let blockedTimer = 0;

let isPointerDragging = false;
let activePointerId = null;
let dragStartScreenX = 0;
let dragStartScreenY = 0;
let dragScreenX = 0;
let dragScreenY = 0;
let dragMoved = false;
let lastCanvasW = 800;
let lastCanvasH = 500;

let nearbyAction = null; // { type: 'town' | 'enemy', ref, label }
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

// === PER-MAP COLLISION & PATHING HELPERS ===
const PLAYER_RADIUS = 13;
let cachedMapMetaId = null;
let cachedMapMeta = null;

function getActiveMapMeta() {
  const map = getMap(state.currentMapId);
  if (cachedMapMeta && cachedMapMetaId === map.id) return cachedMapMeta;
  const props = map.props || [];
  const river = props.find(p => p.type === 'river') || null;
  const bridges = props.filter(p => p.type === 'bridge');
  const solidCircles = props
    .filter(p =>
      p.type === 'rock' ||
      p.type === 'tree' ||
      p.type === 'pillar' ||
      p.type === 'lava_pool' ||
      p.type === 'crystal' ||
      p.type === 'wind_spire'
    )
    .map(p => ({
      x: p.x,
      y: p.y,
      type: p.type,
      r: (p.r || 24) * (p.type === 'lava_pool' ? 0.85 : (p.type === 'crystal' || p.type === 'wind_spire') ? 0.68 : 0.72),
    }));

  cachedMapMetaId = map.id;
  cachedMapMeta = {
    map,
    width: map.width || 1800,
    height: map.height || 1300,
    town: map.town,
    spawn: map.spawn || { x: map.town.x + 140, y: map.town.y },
    river,
    bridges,
    solidCircles,
  };
  return cachedMapMeta;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function isOnBridge(meta, x, y, yPad = 8) {
  return meta.bridges.some(b => x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y + yPad && y <= b.y + b.h - yPad);
}

function isBlockedByBoundsOrRiver(meta, x, y) {
  if (x < 24 || x > meta.width - 24 || y < 24 || y > meta.height - 24) return true;
  const r = meta.river;
  if (r && x >= r.x - 10 && x <= r.x + r.w + 10) {
    if (!isOnBridge(meta, x, y, 8)) return true;
  }
  return false;
}

function canStandAt(meta, x, y) {
  if (isBlockedByBoundsOrRiver(meta, x, y)) return false;
  for (const c of meta.solidCircles) {
    const minD = c.r + PLAYER_RADIUS;
    const dx = x - c.x;
    const dy = y - c.y;
    if (dx * dx + dy * dy < minD * minD) return false;
  }
  return true;
}

/**
 * Resolves player movement with riverbank sliding + smooth circular obstacle sliding.
 */
function resolveWorldMove(prevX, prevY, nextX, nextY) {
  const meta = getActiveMapMeta();
  let x = prevX;
  let y = prevY;

  const clampedX = Math.max(24, Math.min(meta.width - 24, nextX));
  if (!isBlockedByBoundsOrRiver(meta, clampedX, y)) {
    x = clampedX;
  }

  const clampedY = Math.max(24, Math.min(meta.height - 24, nextY));
  if (!isBlockedByBoundsOrRiver(meta, x, clampedY)) {
    y = clampedY;
  }

  // Smooth circular obstacle sliding via iterative normal push-out
  for (let iter = 0; iter < 2; iter++) {
    for (const c of meta.solidCircles) {
      const dx = x - c.x;
      const dy = y - c.y;
      const minD = c.r + PLAYER_RADIUS;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const nx = d > 0.001 ? dx / d : 1;
        const ny = d > 0.001 ? dy / d : 0;
        const push = minD - d;
        x += nx * push;
        y += ny * push;
      }
    }
  }

  x = Math.max(24, Math.min(meta.width - 24, x));
  y = Math.max(24, Math.min(meta.height - 24, y));

  if (isBlockedByBoundsOrRiver(meta, x, y)) {
    return { x: prevX, y: prevY };
  }
  return { x, y };
}

/**
 * Builds a clean waypoint path, routing across the nearest bridge when tapping across a river.
 */
function buildMovePath(fromX, fromY, rawToX, rawToY) {
  const meta = getActiveMapMeta();
  let tx = Math.max(24, Math.min(meta.width - 24, rawToX));
  let ty = Math.max(24, Math.min(meta.height - 24, rawToY));

  for (const c of meta.solidCircles) {
    const dx = tx - c.x;
    const dy = ty - c.y;
    const minD = c.r + PLAYER_RADIUS + 4;
    const d = Math.hypot(dx, dy);
    if (d < minD) {
      const ux = d > 0.001 ? dx / d : (fromX >= c.x ? 1 : -1);
      const uy = d > 0.001 ? dy / d : (fromY >= c.y ? 1 : -1);
      tx = Math.max(24, Math.min(meta.width - 24, c.x + ux * minD));
      ty = Math.max(24, Math.min(meta.height - 24, c.y + uy * minD));
    }
  }

  const river = meta.river;
  const bridges = meta.bridges;
  if (!river || bridges.length === 0) {
    return [{ x: tx, y: ty }];
  }

  const riverMinX = river.x - 10;
  const riverMaxX = river.x + river.w + 10;
  const riverMidX = river.x + river.w * 0.5;

  if (tx >= riverMinX && tx <= riverMaxX && !isOnBridge(meta, tx, ty, 10)) {
    tx = tx < riverMidX ? riverMinX - 10 : riverMaxX + 10;
  }

  const fromLeft = fromX < riverMinX;
  const fromRight = fromX > riverMaxX;
  const toLeft = tx < riverMinX;
  const toRight = tx > riverMaxX;

  if ((fromLeft && toRight) || (fromRight && toLeft)) {
    const dx = tx - fromX;
    if (Math.abs(dx) > 1) {
      const yAtLeft = fromY + (ty - fromY) * ((riverMinX - fromX) / dx);
      const yAtRight = fromY + (ty - fromY) * ((riverMaxX - fromX) / dx);
      const clearStraight = bridges.some(
        b => yAtLeft >= b.y + 14 && yAtLeft <= b.y + b.h - 14 && yAtRight >= b.y + 14 && yAtRight <= b.y + b.h - 14
      );
      if (clearStraight) {
        return [{ x: tx, y: ty }];
      }
    }

    let bestBridge = bridges[0];
    let bestScore = Infinity;
    for (const b of bridges) {
      const by = b.y + b.h * 0.5;
      const entryX = fromLeft ? b.x - 14 : b.x + b.w + 14;
      const exitX = fromLeft ? b.x + b.w + 14 : b.x - 14;
      const score = dist(fromX, fromY, entryX, by) + dist(exitX, by, tx, ty);
      if (score < bestScore) {
        bestScore = score;
        bestBridge = b;
      }
    }

    const by = bestBridge.y + bestBridge.h * 0.5;
    const entryX = fromLeft ? bestBridge.x - 14 : bestBridge.x + bestBridge.w + 14;
    const exitX = fromLeft ? bestBridge.x + bestBridge.w + 14 : bestBridge.x - 14;
    const path = [];
    if (dist(fromX, fromY, entryX, by) > 22) {
      path.push({ x: entryX, y: by });
    }
    path.push({ x: exitX, y: by });
    path.push({ x: tx, y: ty });
    return path;
  }

  if (!fromLeft && !fromRight && (toLeft || toRight)) {
    const curBridge = bridges.find(b => fromY >= b.y && fromY <= b.y + b.h);
    if (curBridge) {
      const by = curBridge.y + curBridge.h * 0.5;
      const exitX = toLeft ? curBridge.x - 14 : curBridge.x + curBridge.w + 14;
      if (Math.abs(ty - by) > curBridge.h * 0.45) {
        return [{ x: exitX, y: by }, { x: tx, y: ty }];
      }
    }
  }

  return [{ x: tx, y: ty }];
}

function setSmartMoveDestination(wx, wy) {
  const path = buildMovePath(state.player.x, state.player.y, wx, wy);
  moveTarget = path.shift() || null;
  moveQueue = path;
  blockedTimer = 0;
}

/**
 * Gently nudges the player outside `minDist` px from an enemy squad so Encounter Preview never softlocks.
 */
function nudgePlayerAwayFromSquad(sq, minDist = 48) {
  if (!sq) return;
  const meta = getActiveMapMeta();
  const dx = state.player.x - sq.x;
  const dy = state.player.y - sq.y;
  const d = Math.hypot(dx, dy);
  if (d >= minDist) return;

  const baseAngle = d > 0.01 ? Math.atan2(dy, dx) : Math.PI;
  const offsets = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, Math.PI];
  for (const off of offsets) {
    const a = baseAngle + off;
    const nx = Math.max(24, Math.min(meta.width - 24, sq.x + Math.cos(a) * minDist));
    const ny = Math.max(24, Math.min(meta.height - 24, sq.y + Math.sin(a) * minDist));
    if (canStandAt(meta, nx, ny)) {
      state.player.x = nx;
      state.player.y = ny;
      return;
    }
  }
}

function openEncounterForSquad(sq, fromBump = false) {
  if (!sq) return;
  clearMovementState();
  clearAllKeys();
  encounterCooldowns[sq.id] = 2.0;
  lastEncounterPreviewSquad = sq;
  if (fromBump) {
    nudgePlayerAwayFromSquad(sq, 48);
  }
  modals.openEncounterPreview(sq, (chosen) => {
    lastEncounterPreviewSquad = null;
    startBattle(chosen);
  });
}

function handleTravelMap(mapId) {
  const res = travelToMap(state, mapId);
  if (!res.ok) {
    showToast(res.reason || 'Cannot travel to this map yet.', '#f59e0b');
    return false;
  }
  clearMovementState();
  clearAllKeys();
  cachedMapMetaId = null;
  cachedMapMeta = null;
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
  state = newState;
  saveState(state);
  clearMovementState();
  clearAllKeys();
  cachedMapMetaId = null;
  cachedMapMeta = null;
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
      nudgePlayerAwayFromSquad(sq, 48);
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
  if (mode !== 'battle' || !battle || battle.phase === 'victory' || battle.phase === 'defeat') return;
  autoBattle = !autoBattle;
  autoTurnDelay = 0;
  lastAutoTurnKey = '';
  renderTopBar();
  lastBattleHudKey = '';
  renderBattleHud();
}

function toggleBattleSpeed() {
  battleSpeed = battleSpeed === 1 ? 2 : 1;
  savePrefs();
  if (battle) battle.speedMult = battleSpeed;
  renderTopBar();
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

function startBattle(squadDef) {
  if (summaryTimeoutId) {
    clearTimeout(summaryTimeoutId);
    summaryTimeoutId = null;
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

  const currentBattle = new BattleEngine(state, squadDef, (summary) => {
    renderTopBar();
    lastBattleHudKey = '';
    renderBattleHud();
    if (summaryTimeoutId) clearTimeout(summaryTimeoutId);
    summaryTimeoutId = setTimeout(() => {
      summaryTimeoutId = null;
      if (mode !== 'battle' || battle !== currentBattle) return;
      modals.openBattleSummary(summary, () => {
        if (!summary.won) {
          const meta = getActiveMapMeta();
          state.player.x = meta.spawn.x;
          state.player.y = meta.spawn.y;
          state.player.facing = meta.spawn.x > meta.town.x ? -1 : 1;
          saveState(state);
        }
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
      });
    }, Math.round(450 / battleSpeed));
  });

  currentBattle.speedMult = battleSpeed;
  battle = currentBattle;
  applySmartDefaultSkill();
  renderTopBar();
  renderBattleHud();
}

function openTownWithFastTravel() {
  const meta = getActiveMapMeta();
  const readyQ = countReadyQuests();
  if (dist(state.player.x, state.player.y, meta.town.x, meta.town.y) > meta.town.radius + 90) {
    state.player.x = meta.spawn.x;
    state.player.y = meta.spawn.y;
    state.player.facing = meta.spawn.x > meta.town.x ? -1 : 1;
    clearMovementState();
    saveState(state);
    showToast(`Fast-traveled to ${meta.town.name}!`, '#38bdf8');
    renderTopBar();
  }
  modals.openTown(readyQ > 0 ? 'quests' : 'inn');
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
    showToast(`100% ${map.name} Explored! Claim your bonus in the Atlas!`, '#facc15');
  }
}

function renderTopBar() {
  const map = getMap(state.currentMapId);
  const biome = worldRenderer.getBiomeAt(state.player.x, state.player.y, map);
  lastBiomeId = biome.id;
  const readyQ = countReadyQuests();
  const atlasAlerts = countAtlasAlerts();
  const g = computeGlobalBonuses(state);
  const avgLv = getPartyAvgLevel(state);
  const battleActive = mode === 'battle' && battle && battle.phase !== 'victory' && battle.phase !== 'defeat';

  hudTop.innerHTML = `
    <div class="top-left">
      <span class="brand">Aetherbound</span>
      <span class="zone-pill">${mode === 'battle' ? (battle?.squadDef.name || 'Battle') : `M${map.index} · ${map.name}`}</span>
      <span class="wallet-pill" title="Silver: Battles, Caches &amp; Gear · Gold: Quests, Bounties, Guardians &amp; Bosses">
        <span class="cur-val cur-silver"><span class="cur-dot"></span>${state.silver || 0}S</span>
        <span class="cur-val cur-gold"><span class="cur-dot"></span>${state.gold || 0}G</span>
      </span>
      <span class="lv-pill">Lv.${avgLv}</span>
    </div>
    <div class="top-right">
      ${mode === 'world' ? `
        <button class="nav-btn" id="btnSquad" title="Squad &amp; Builds (P)">Squad</button>
        <button class="nav-btn ${readyQ > 0 ? 'is-active' : ''}" id="btnTown" title="Town, Quests &amp; Bounties (T)">Town${readyQ > 0 ? ` (${readyQ})` : ''}</button>
        <button class="nav-btn ${atlasAlerts > 0 ? 'is-active' : ''}" id="btnAtlas" title="World Atlas (M)">Atlas${atlasAlerts > 0 ? ` (${atlasAlerts})` : ''}</button>
        <button class="nav-btn" id="btnGlobals" title="Global Bonuses &amp; Resonance (G)">Globals (${g.sources.length})</button>
      ` : `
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
  bind('btnSquad', () => modals.openSquad());
  bind('btnTown', () => openTownWithFastTravel());
  bind('btnAtlas', () => modals.openAtlas());
  bind('btnGlobals', () => modals.openGlobals());
  bind('btnAuto', () => toggleAutoBattle());
  bind('btnSpeed', () => toggleBattleSpeed());
  bind('btnGuide', () => modals.openGuide());
  bind('btnMute', () => {
    sfx.muted = !sfx.muted;
    renderTopBar();
  });
  bind('btnRetreat', () => {
    if (mode !== 'battle' || !battle || battle.phase === 'victory' || battle.phase === 'defeat') return;
    if (summaryTimeoutId) {
      clearTimeout(summaryTimeoutId);
      summaryTimeoutId = null;
    }
    const meta = getActiveMapMeta();
    mode = 'world';
    battle = null;
    battleRenderer.hoveredUid = null;
    battleRenderer.previewUid = null;
    lastBattleHudKey = '';
    autoTurnDelay = 0;
    lastAutoTurnKey = '';
    lastSmartSelectTurnKey = '';
    clearMovementState();
    state.player.x = meta.spawn.x;
    state.player.y = meta.spawn.y;
    state.player.facing = meta.spawn.x > meta.town.x ? -1 : 1;
    battleHud.classList.add('hidden');
    worldControls.classList.remove('hidden');
    showToast(`Retreated to ${meta.town.name}.`, '#f59e0b');
    renderTopBar();
    renderWorldControls();
  });
}

function renderWorldControls() {
  const activeIds = getActivePartyIds(state);
  worldControls.innerHTML = `
    <div class="world-strip">
      <div class="squad-mini-row">
        ${activeIds.map(id => {
          const def = CHAR_BY_ID[id];
          const inst = state.roster[id];
          if (!def || !inst) return '';
          const el = ELEMENTS[def.element] || ELEMENTS.aether;
          const isFront = state.party.front.includes(id);
          const hpRatio = Math.max(0, Math.min(1, inst.hpPct ?? 1));
          const hpPct = Math.round(hpRatio * 100);
          const hpColor = hpRatio > 0.55 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444';
          const avatarUrl = getAvatarUrl(def, inst.tier, 44);
          return `<button class="mini-card" data-open-char="${id}">
            <div style="display:flex;align-items:center;gap:7px;width:100%">
              ${avatarUrl
                ? `<img class="avatar-thumb avatar-sm" src="${avatarUrl}" alt="${def.name}" style="border-color:${el.color}88" />`
                : `<span class="avatar-thumb avatar-sm" style="display:inline-flex;align-items:center;justify-content:center;background:${el.bg};border-color:${el.color}88;color:${el.color};font-weight:800;font-size:12px">${def.name[0]}</span>`}
              <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:4px">
                  <strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px">${def.name}</strong>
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
          : `<span class="xs muted">Tap map or WASD · P Squad · T Town · M Atlas · G Globals</span>`}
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
    modals.openTown(countReadyQuests() > 0 ? 'quests' : 'inn');
  } else if (nearbyAction.type === 'enemy') {
    openEncounterForSquad(nearbyAction.ref, false);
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
  const isPlayerTurn = battle.phase === 'player_pick' && actor && actor.side === 'ally';
  const selSk = battle.selectedSkillId ? SKILLS[battle.selectedSkillId] : null;
  const canUseSelected = isPlayerTurn && !autoBattle && canActorUseSkill(actor, battle.selectedSkillId);

  const skillsSig = actor?.skills?.join(',') || '';
  const cooldownSig = JSON.stringify(actor?.skillCooldowns || {});
  const key = `${battle.phase}|${autoBattle ? 1 : 0}|${actor?.uid || ''}|${skillsSig}|${cooldownSig}|${battle.selectedSkillId || ''}|${battle.focus}|${battle.turnCount}|${battle.log[0] || ''}`;
  if (key === lastBattleHudKey) return;
  lastBattleHudKey = key;

  const affordableSkills = isPlayerTurn
    ? actor.skills.filter(sid => canActorUseSkill(actor, sid))
    : [];
  const hasZeroAffordable = isPlayerTurn && !autoBattle && affordableSkills.length === 0;
  const autoCastable = isPlayerTurn && !autoBattle && !hasZeroAffordable && isAutoCastSkill(selSk) && canUseSelected;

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
  if (autoBattle && battle.phase !== 'victory' && battle.phase !== 'defeat') {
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

  const showSkills = isPlayerTurn && !autoBattle && !hasZeroAffordable;
  const skillCols = showSkills ? Math.max(1, actor.skills.length) : 4;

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
      const costClass = cd > 0 ? 'cost-tag cd-tag' : (sk.cost === 0 ? 'cost-tag free' : 'cost-tag');
      const costLabel = cd > 0 ? `CD ${cd}t` : (sk.cost === 0 ? '+1 FOC' : `${sk.cost} FOC`);
      const costStyle = cd > 0 ? '' : ` style="border-color:${el.color}66;color:${el.color}"`;
      return `
        <button class="bskill-btn ${selected ? 'selected' : ''}" data-bskill="${sid}" ${canUse ? '' : 'disabled'}>
          <div class="bskill-head">
            <span class="bskill-name">${idx + 1}. ${sk.name}</span>
            <div class="bskill-tags">
              ${isAffinity ? '<span class="affinity-tag" title="Element Affinity +15%">+15%</span>' : ''}
              <span class="${costClass}"${costStyle}>${costLabel}</span>
            </div>
          </div>
          <div class="bskill-desc">${sk.desc}</div>
        </button>
      `;
    }).join('');
  } else if (hasZeroAffordable) {
    gridHtml = `<div class="bhud-waiting"><button class="btn-primary" id="btnFallbackFocus">Focus Surge (+1 FOC &amp; Brace)</button></div>`;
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
        <div class="focus-bar">
          <span class="xs muted">Focus</span>
          ${[0, 1, 2, 3, 4].map(i => `<span class="f-pip ${i < battle.focus ? 'on' : ''}"></span>`).join('')}
          <strong class="xs">${battle.focus}/5</strong>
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
      if (autoBattle) return;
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
      if (autoBattle) return;
      executeManualSkill(battle?.selectedSkillId, battle?.activeUnit);
    };
  }

  const btnFallbackFocus = document.getElementById('btnFallbackFocus');
  if (btnFallbackFocus) {
    btnFallbackFocus.onclick = () => {
      if (autoBattle) return;
      triggerFallbackFocus();
    };
  }
}

// === WORLD UPDATE ===
let lastNearbyKey = '';
function updateWorld(dt) {
  const meta = getActiveMapMeta();
  const map = meta.map;
  const town = meta.town;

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
      const dx = moveTarget.x - state.player.x;
      const dy = moveTarget.y - state.player.y;
      const d = Math.hypot(dx, dy);
      const arriveRadius = moveQueue.length > 0 ? 15 : 7;
      if (d < arriveRadius) {
        if (moveQueue.length > 0) {
          moveTarget = moveQueue.shift();
          const ndx = moveTarget.x - state.player.x;
          const ndy = moveTarget.y - state.player.y;
          const nd = Math.hypot(ndx, ndy);
          if (nd > 1) {
            targetVx = (ndx / nd) * speed;
            targetVy = (ndy / nd) * speed;
            isAutoWalking = true;
          }
        } else {
          moveTarget = null;
          blockedTimer = 0;
        }
      } else {
        const approachFactor = moveQueue.length === 0 && d < 28 ? Math.max(0.32, d / 28) : 1;
        targetVx = (dx / d) * speed * approachFactor;
        targetVy = (dy / d) * speed * approachFactor;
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
    const resolved = resolveWorldMove(prevX, prevY, prevX + curVx * dt, prevY + curVy * dt);
    state.player.x = resolved.x;
    state.player.y = resolved.y;
  }

  const movedDist = Math.hypot(state.player.x - prevX, state.player.y - prevY);
  const actualSpeed = dt > 0 ? movedDist / dt : 0;

  if (isAutoWalking && moveTarget) {
    if (movedDist < speed * dt * 0.16) {
      blockedTimer += dt;
      if (blockedTimer > 0.25) {
        moveTarget = null;
        moveQueue = [];
        pendingWorldInteract = null;
        blockedTimer = 0;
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
        modals.openTown(countReadyQuests() > 0 ? 'quests' : 'inn');
        return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
      }
    } else if (pendingWorldInteract.type === 'enemy') {
      const sq = pendingWorldInteract.ref;
      if (!sq || state.defeatedEnemies?.[sq.id]) {
        pendingWorldInteract = null;
      } else if (dist(state.player.x, state.player.y, sq.x, sq.y) < 76) {
        pendingWorldInteract = null;
        openEncounterForSquad(sq, false);
        return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
      }
    }
  }

  // Check proximity to Town or active Enemy Squads
  let found = null;
  if (dist(state.player.x, state.player.y, town.x, town.y) < town.radius + 28) {
    found = { type: 'town', ref: town, label: `Enter ${town.name} [Space]` };
  } else {
    for (const sq of map.enemySquads || []) {
      if (state.defeatedEnemies?.[sq.id]) continue;
      const d = dist(state.player.x, state.player.y, sq.x, sq.y);
      if (d < 36 && !(encounterCooldowns[sq.id] > 0)) {
        openEncounterForSquad(sq, true);
        return { isMoving: false, vx: 0, vy: 0, walkPhase, dt };
      }
      if (d < 86) {
        found = { type: 'enemy', ref: sq, label: `Inspect / Fight ${sq.name} (T${sq.tier} Lv.${sq.level})` };
        break;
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
    const meta = getActiveMapMeta();
    const map = meta.map;
    const town = meta.town;
    const wp = worldRenderer.screenToWorld(cx, cy, w, h);

    // Tap on Town
    if (dist(wp.x, wp.y, town.x, town.y) < town.radius + 16) {
      if (dist(state.player.x, state.player.y, town.x, town.y) < town.radius + 95) {
        sfx.tap();
        clearMovementState();
        modals.openTown(countReadyQuests() > 0 ? 'quests' : 'inn');
        return;
      }
      pendingWorldInteract = { type: 'town' };
      setSmartMoveDestination(meta.spawn.x, meta.spawn.y);
      return;
    }

    // Tap on an active enemy squad
    for (const sq of map.enemySquads || []) {
      if (state.defeatedEnemies?.[sq.id]) continue;
      if (dist(wp.x, wp.y, sq.x, sq.y) < 52) {
        if (dist(state.player.x, state.player.y, sq.x, sq.y) < 140) {
          sfx.tap();
          openEncounterForSquad(sq, false);
          return;
        }
        pendingWorldInteract = { type: 'enemy', ref: sq };
        setSmartMoveDestination(sq.x, sq.y);
        return;
      }
    }

    // Tap on an uncollected node, silver cache, or unopened chest: snap straight onto it
    let destX = wp.x;
    let destY = wp.y;
    pendingWorldInteract = null;
    for (const node of map.materialNodes || []) {
      if (state.collectedNodes?.[node.id]) continue;
      if (dist(wp.x, wp.y, node.x, node.y) < 38) {
        destX = node.x;
        destY = node.y;
        break;
      }
    }
    for (const cache of map.silverCaches || []) {
      if (state.collectedSilver?.[cache.id]) continue;
      if (dist(wp.x, wp.y, cache.x, cache.y) < 36) {
        destX = cache.x;
        destY = cache.y;
        break;
      }
    }
    for (const ch of map.chests || []) {
      if (state.openedChests?.[ch.id]) continue;
      if (dist(wp.x, wp.y, ch.x, ch.y) < 42) {
        destX = ch.x;
        destY = ch.y;
        break;
      }
    }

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
    setSmartMoveDestination(destX, destY);
  } else if (mode === 'battle' && battle && battle.phase === 'player_pick' && !autoBattle) {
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
    battleRenderer.hoveredUid = battleRenderer.hitTest(cx, cy);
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
  if (mode === 'battle') {
    battleRenderer.hoveredUid = null;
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
    if (modals.isOpen()) {
      modals.close();
      return;
    }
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

    if (battle.phase !== 'player_pick' || autoBattle) return;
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
    battle.speedMult = battleSpeed;
    battle.update(dt);

    if (battle.phase === 'player_pick' && battle.activeUnit && battle.activeUnit.side === 'ally') {
      applySmartDefaultSkill();
      if (autoBattle) {
        const turnKey = `${battle.turnCount}|${battle.activeUnit.uid}`;
        if (turnKey !== lastAutoTurnKey) {
          lastAutoTurnKey = turnKey;
          autoTurnDelay = 0.22 / battleSpeed;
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

// Initial boot
renderTopBar();
renderWorldControls();
requestAnimationFrame(frame);
