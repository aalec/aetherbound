import { ELEMENTS } from '../../../src/data/elements.js';
import {
  GOLD, GOLD_LT, INK, finishSprite, flameD, gemD, glow, light, makeCanvas, pixelScale, rgba, starD,
} from '../../../src/engine/artkit.js';
import { FOES, FOE_PAL } from '../../../src/engine/foeArt.js';
import { HERO_ART } from '../../../src/engine/heroArt.js';
import {
  drawD1Foe, drawD1FoeBust, drawD1Hero, drawD1Portrait, hasD1Foe, hasD1Hero, registerD1HeroPack,
} from './d1Art.js';
import { ACT1_HERO_PACK } from './d1HeroesAct1.js';
import { ACT2A_HERO_PACK } from './d1HeroesAct2a.js';
import { ACT2B_HERO_PACK } from './d1HeroesAct2b.js';

registerD1HeroPack(ACT1_HERO_PACK);
registerD1HeroPack(ACT2A_HERO_PACK);
registerD1HeroPack(ACT2B_HERO_PACK);

/**
 * Sprite pipeline
 *   1. heroArt / foeArt paint one inked, cel-shaded pose into an offscreen frame.
 *   2. finishSprite() adds the contour line, rim light and ground occlusion.
 *   3. Emissive passes (eyes, orbs, flames) are laid on top of the contour.
 * Frames are cached per unit look, loop frame and pixel density, so the main loop
 * only issues one drawImage per character plus a few live aura strokes.
 */
const SHAPE_DEFAULT_HERO = {
  bulwark: 'bram',
  mystic: 'nori',
  flame: 'pyra',
  winged: 'sora',
  lancer: 'kael',
  aether: 'lyra',
  prism: 'vex',
};

const ELEMENT_ACCENTS = {
  water: { bright: '#a8e8ff', mid: '#38bdf8', deep: '#0369a1' },
  fire: { bright: '#ffd36b', mid: '#ff7a2a', deep: '#b3261e' },
  wind: { bright: '#c6ffe2', mid: '#34d399', deep: '#047857' },
  earth: { bright: '#ffe09a', mid: '#f59e0b', deep: '#92400e' },
  aether: { bright: '#ffffff', mid: '#b9c8ff', deep: '#4a5690' },
  prism: { bright: '#ffe9a0', mid: '#e879f9', deep: '#86198f' },
};

const TAU = Math.PI * 2;
const IDLE_FRAMES = 20;
const IDLE_PERIOD = 2.6;
const WALK_FRAMES = 12;

// ---------------------------------------------------------------------------
// Enemy archetypes
// ---------------------------------------------------------------------------
/**
 * A follower's last word says what it is and its first only whom it serves ("Hydra Caller",
 * "Phoenix Knight"), so creatures match on the last word. These few names don't end that way.
 */
const EPITHET = /salamander beast|\bmaw of\b|lantern leviathan|talon alpha|star conduit|owl oracle|mirrorwing duelist/;
/** Creatures met in packs, drawn smaller than the guardians and bosses that share their shape. */
const LESSER = /\b(crab|beetle|eel|leech|falcon|raven|shrike|kite|dustwing|fledgling|broodling|skitterer|magma drake|undertow serpent|ledge siren|aether sovereign)$/;

/** Tall silhouettes are drawn a touch smaller so crowns and horns stay clear of the unit's HP plate. */
const STATURE = { boss: 1, drake: 1, avian: 0.94, sovereign: 0.92, serpent: 0.87 };

/** First matching style wins; each list runs from the specific to the general. */
const pickStyle = (n, table) => table.find(([re]) => re.test(n))?.[1];
const AVIAN_STYLE = [
  [/phoenix/, 'phoenix'], [/seraph/, 'seraph'], [/wyvern/, 'wyvern'], [/gryphon|griffin/, 'gryphon'], [/\bowl\b/, 'owl'],
  [/mirrorwing/, 'mirror'], [/matriarch|storm(drinker|lord)/, 'storm'], [/sovereign/, 'regent'], [/talon/, 'talon'],
  [/rimefeather/, 'frost'], [/hawk|falcon|kite/, 'hawk'], [/raven|shrike|dustwing/, 'raven'], [/./, 'roc'],
];
const SOVEREIGN_STYLE = [
  [/warlord/, 'warlord'], [/monarch/, 'monarch'], [/arbiter/, 'arbiter'], [/paragon/, 'paragon'], [/queen/, 'queen'], [/siren/, 'siren'],
  [/matriarch|matron/, 'matron'], [/refraction/, 'mirror'], [/conduit|star\b|aether sovereign/, 'star'], [/shattered|apex|convergence/, 'crystal'],
];
const DRAKE_STYLE = [
  [/salamander/, 'salamander'], [/basilisk/, 'basilisk'], [/manticore/, 'manticore'], [/sphinx/, 'sphinx'], [/chimera/, 'chimera'],
  [/thornback/, 'thornback'], [/tortoise/, 'tortoise'], [/crab|beetle|skitterer/, 'crab'], [/./, 'drake'],
];
const TITAN_STYLE = [
  [/obsidian|monolith/, 'obsidian'], [/moss/, 'moss'], [/grave/, 'grave'], [/tyrant|ashrift/, 'magma'], [/fourfold/, 'fourfold'], [/deepdelve/, 'deep'],
];

/** Named monsters: bosses, chest guardians and the creatures that roam with them. */
function classifyMonster(unit, n, last) {
  const rank = unit.isBoss ? 1 : LESSER.test(n) ? 0.66 : 0.8;
  const as = (kind, look) => ({ kind, size: rank * STATURE[kind], ...look });
  const named = unit.isBoss || EPITHET.test(n) ? n : last;
  const is = (re) => re.test(named);

  if (/moss-crowned|gravewarden behemoth|fourfold sentinel/.test(n) || is(/behemoth|monolith$|tyrant|earthshaker/)) return as('boss', { style: pickStyle(n, TITAN_STYLE) });
  if (is(/leviathan|kraken|hydra|worldserpent|\bserpent|\beel\b|leech|\bmaw of\b|broodling/)) {
    return as('serpent', {
      isKraken: n.includes('kraken'),
      isHydra: n.includes('hydra'),
      isMaw: /\bmaw of\b/.test(n),
      isCosmic: n.includes('worldserpent'),
      isLantern: n.includes('lantern'),
      isStill: n.includes('stillwater'),
      isScylla: n.includes('scylla'),
      isUmbra: /umbra|broodling/.test(n),
      isEel: /\beel\b|leech|broodling/.test(n),
    });
  }
  const windborne = unit.element === 'wind' && is(/matriarch|sovereign/);
  if (windborne || is(/mirrorwing|\bowl\b|\broc\b|phoenix|seraph|\bhawk\b|\bfalcon\b|gryphon|griffin|wyvern|\braven\b|shrike|\bkite\b|dustwing|talon alpha/)) {
    return as('avian', { style: pickStyle(n, AVIAN_STYLE), isBoss: !!unit.isBoss });
  }
  if (is(/warlord|sovereign|arbiter|monarch|\bqueen\b|paragon|siren|refraction|convergence|matriarch|matron|star conduit/)) {
    const style = pickStyle(n, SOVEREIGN_STYLE) || (unit.element === 'prism' ? 'crystal' : 'arbiter');
    return as('sovereign', { style, isApex: n.includes('apex') });
  }
  if (is(/drake|salamander|basilisk|manticore|sphinx|chimera|thornback|tortoise|\bcrab\b|beetle|skitterer/)) {
    return as('drake', { style: pickStyle(n, DRAKE_STYLE), isBeetle: /beetle|skitterer/.test(n), isRime: n.includes('rime') });
  }
  return null;
}

/** Rank-and-file archetypes. `w` is the text to match; flags always read the whole name. */
function classifyRank(w, n, unit) {
  if (/juggernaut/.test(w)) return { kind: 'golem', isMagma: true, hasHorns: true };
  if (/reaver|corsair|raider|duelist|vanguard/.test(w)) return { kind: 'knight' };
  if (/assassin|shade|phantom|wraith/.test(w)) return { kind: 'spirit', isWraith: true };
  if (/fox|hound|wolf|howler|stalker|beast|crawler|boar/.test(w)) {
    return {
      kind: 'beast',
      isFox: n.includes('fox'),
      isHound: /hound|wolf|howler|stalker/.test(n),
      isPrism: n.includes('prism') || unit.element === 'prism',
    };
  }
  if (/imp\b|sprite|harpy|harrier|skywing|wisp|scout|gale|zephyr/.test(w)) {
    return {
      kind: 'spirit',
      isBird: /harrier|skywing|harpy/.test(w),
      isImp: /imp\b/.test(w),
      isWraith: /scout|wisp/.test(w),
      isDust: n.includes('dust'),
    };
  }
  if (/golem|colossus|hulk|wall|craghorn|bruiser|titan|bulwark|bastion|guard|sentinel|guardian|fortress|crusher|driller/.test(w)) {
    return {
      kind: 'golem',
      hasMoss: n.includes('moss'),
      hasHorns: /craghorn|titan|bulwark|guardian/.test(w),
      isMonolith: /obsidian|aether/.test(n) || /wall|bastion|sentinel|fortress/.test(w),
    };
  }
  if (/knight|lancer|blade|striker|champion|halberdier|headsman|skirmisher|cutpurse/.test(w)) {
    return {
      kind: 'knight',
      isLancer: /lancer|halberdier/.test(w),
    };
  }
  if (/weaver|acolyte|mender|adept|caller|herald|slinger|priest|oracle|scribe|chanter|arcanist|sage|archon|sovereign|warden|binder|mystic/.test(w)) {
    return {
      kind: 'archon',
      isGrand: /archon|sovereign|oracle|sage|warden/.test(w),
      isMender: /mender|priest|adept/.test(w),
    };
  }
  return null;
}

export function classifyEnemy(unit) {
  const n = (unit.name || '').toLowerCase().trim();
  const last = n.split(/\s+/).pop();
  const monster = classifyMonster(unit, n, last);
  if (monster) return monster;
  if (unit.isBoss) {
    return { kind: 'boss', size: 1, style: pickStyle(n, TITAN_STYLE), isPrism: unit.element === 'prism' || n.includes('prism'), isApex: n.includes('conduit') };
  }
  const rank = classifyRank(last, n, unit) || classifyRank(n, n, unit);
  if (rank) return rank;
  // Fallback by shape if no name was supplied
  if (unit.shape === 'bulwark') return { kind: 'golem', hasMoss: false, hasHorns: true, isMonolith: false };
  if (unit.shape === 'winged') return { kind: 'spirit', isBird: true };
  if (unit.shape === 'prism') return { kind: 'archon', isGrand: true };
  if (unit.shape === 'flame') return { kind: 'beast', isFox: true };
  return { kind: 'archon', isGrand: false };
}

function resolveHeroKey(unit) {
  if (unit.charId && HERO_ART[unit.charId]) return unit.charId;
  if (unit.id && HERO_ART[unit.id]) return unit.id;
  const key = (unit.name || '').toLowerCase().trim();
  if (HERO_ART[key]) return key;
  return SHAPE_DEFAULT_HERO[unit.shape] || 'lyra';
}

// ---------------------------------------------------------------------------
// Frame cache
// ---------------------------------------------------------------------------
const FRAME_BUDGET_PX = 26e6; // ~100 MB of RGBA across all cached poses
const frameCache = new Map();
let framePx = 0;

const BOX = { l: 48, t: 58, r: 48, b: 30 };
const BOX_BOSS = { l: 66, t: 84, r: 66, b: 38 };

function paintFrame(look, frame, moving, ppu, flash, noGlow) {
  const size = look.info?.size || 0;
  const box = size > 0.8 ? BOX_BOSS : BOX;
  const canvas = makeCanvas((box.l + box.r) * ppu, (box.t + box.b) * ppu);
  const c = canvas.getContext('2d');
  c.setTransform(ppu, 0, 0, ppu, box.l * ppu, box.t * ppu);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  const p = (frame / (moving ? WALK_FRAMES : IDLE_FRAMES)) * TAU;
  const lights = [];
  const rig = {
    p,
    w: Math.sin(p),
    w2: Math.cos(p),
    step: moving ? Math.sin(p) : 0,
    lift1: moving ? Math.max(0, Math.cos(p)) * 2.6 : 0,
    lift2: moving ? Math.max(0, -Math.cos(p)) * 2.6 : 0,
    moving,
    tier: look.tier,
    el: look.el,
    acc: ELEMENT_ACCENTS[look.el],
    trim: look.tier >= 3 ? GOLD : look.tier === 2 ? '#e4ebf6' : '#c79a52',
    pal: FOE_PAL[look.el],
    info: look.info,
    charging: look.charging,
    glow: { push: (fn) => lights.push([c.getTransform(), fn]) },
  };
  if (size && size !== 1) {
    // Boss-scale art worn by a smaller unit: shrink about the feet
    c.translate(0, 20 * (1 - size));
    c.scale(size, size);
  }
  (look.hero ? HERO_ART[look.hero] : FOES[look.kind])(c, rig);
  finishSprite(canvas, ppu, box.t, look.hero ? light(rig.acc.bright, 0.35) : light(rig.pal.core, 0.45));
  if (!noGlow) {
    for (const [m, fn] of lights) {
      c.setTransform(m);
      fn(c);
    }
  }
  if (flash) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(255,250,235,.86)';
    c.fillRect(0, 0, canvas.width, canvas.height);
  }
  return { canvas, box };
}

function getFrame(look, frame, moving, ppu, flash, noGlow) {
  const key = `${look.key}|${moving ? 'w' : 'i'}${frame}|${ppu}|${flash ? 1 : 0}${noGlow ? 1 : 0}`;
  let f = frameCache.get(key);
  if (f) {
    // Refresh recency only when the cache is under pressure
    if (framePx > FRAME_BUDGET_PX * 0.7) {
      frameCache.delete(key);
      frameCache.set(key, f);
    }
    return f;
  }
  f = paintFrame(look, frame, moving, ppu, flash, noGlow);
  frameCache.set(key, f);
  framePx += f.canvas.width * f.canvas.height;
  for (const [k, old] of frameCache) {
    if (framePx <= FRAME_BUDGET_PX || k === key) break;
    framePx -= old.canvas.width * old.canvas.height;
    frameCache.delete(k);
  }
  return f;
}

// ---------------------------------------------------------------------------
// Tier 3-5 ascension auras (live, one motif per element)
// ---------------------------------------------------------------------------
const FEATHER = 'M0 0C7 -9 17 -14 27 -13C23 -8 14 -2 0 2Z';
const PLUME = 'M0 2C9 0 18 -8 22 -20C25 -10 21 0 12 5C8 7 3 6 0 2Z';
const SHARD = 'M0 0L9 -6L27 -11L12 2Z';
const WAVE = 'M0 1C9 -3 15 -12 26 -13C30 -13 32 -9 29 -7C27 -10 23 -8 21 -4C17 3 8 6 0 4Z';
const ROCK = 'M-3.4 -2L-1 -4.4L3 -3L4 1.4L0.6 4L-3.4 2.4Z';
const ROCK_LIT = 'M-3 -1.8L-1 -4L2.6 -2.8L0 -1Z';
const paths = new Map();
function P(d) {
  let q = paths.get(d);
  if (!q) {
    q = new Path2D(d);
    paths.set(d, q);
  }
  return q;
}

function drawTierBack(ctx, tier, el, time) {
  if (tier < 3) return;
  const a = ELEMENT_ACCENTS[el];
  const pulse = 0.9 + Math.sin(time * 2.6) * 0.1;
  glow(ctx, 0, -6, (tier >= 5 ? 42 : tier >= 4 ? 37 : 31) * pulse, a.mid, tier >= 5 ? 0.46 : 0.34);
  if (tier < 4) return;

  // Rune halo
  ctx.save();
  ctx.translate(0, -17);
  ctx.rotate(time * 0.35);
  const hr = tier >= 5 ? 20 : 17.5;
  const hc = tier >= 5 ? GOLD_LT : a.bright;
  ctx.strokeStyle = rgba(hc, 0.85);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, hr, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba(hc, 0.4);
  ctx.lineWidth = 3;
  ctx.setLineDash([2.2, hr * TAU / 12 - 2.2]);
  ctx.beginPath();
  ctx.arc(0, 0, hr - 2.6, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = hc;
  const pts = tier >= 5 ? 8 : 4;
  for (let i = 0; i < pts; i++) {
    ctx.rotate(TAU / pts);
    ctx.fill(P(gemD(0, -hr, 1.4, i % 2 ? 2.2 : 3.4)));
  }
  ctx.restore();

  // Elemental pinions
  const beat = Math.sin(time * 2.8) * 0.07;
  const d = el === 'water' ? WAVE : el === 'fire' ? PLUME : el === 'prism' || el === 'aether' ? SHARD : FEATHER;
  const n = tier >= 5 ? 3 : 2;
  if (el !== 'earth') {
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        ctx.save();
        ctx.translate(s * 5, -5 + i * 3);
        ctx.scale(s * (1 - i * 0.18), 1 - i * 0.18);
        ctx.rotate(-0.42 + i * 0.5 - beat * (n - i));
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = el === 'prism' ? ['#7be3ff', '#ff8bea', '#ffe07a'][i] : i === 0 ? a.mid : a.bright;
        ctx.fill(P(d));
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = tier >= 5 ? GOLD_LT : '#ffffff';
        ctx.lineWidth = 0.7;
        ctx.stroke(P(d));
        ctx.restore();
      }
    }
  } else {
    for (let i = 0; i < n * 2 + 1; i++) {
      const t = time * 0.7 + (i * TAU) / (n * 2 + 1);
      ctx.save();
      ctx.translate(Math.cos(t) * 27, -12 + Math.sin(t) * 13);
      ctx.rotate(t * 1.4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke(P(ROCK));
      ctx.fillStyle = '#8a6238';
      ctx.fill(P(ROCK));
      ctx.fillStyle = a.bright;
      ctx.fill(P(ROCK_LIT));
      ctx.restore();
    }
  }
  if (tier >= 5) drawOrbitMotes(ctx, a, time, true);
}

function drawOrbitMotes(ctx, a, time, behind) {
  for (let i = 0; i < 5; i++) {
    const t = time * 1.8 + (i * TAU) / 5;
    if (Math.sin(t) < 0 !== behind) continue;
    ctx.save();
    ctx.translate(Math.cos(t) * 28, Math.sin(t) * 8 + 4);
    const s = (i % 2 ? 0.8 : 1.1) * (behind ? 0.8 : 1.1);
    ctx.scale(s, s);
    ctx.fillStyle = i % 2 ? a.bright : GOLD_LT;
    ctx.fill(P(starD(0, 0, 3.6, 0.24)));
    ctx.restore();
  }
}

function drawTierFront(ctx, tier, el, time) {
  if (tier < 5) return;
  const a = ELEMENT_ACCENTS[el];
  drawOrbitMotes(ctx, a, time, false);
  for (let i = 0; i < 5; i++) {
    const p = (time * 0.55 + i * 0.2) % 1;
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
    ctx.fillStyle = i % 2 ? GOLD_LT : a.bright;
    ctx.beginPath();
    ctx.arc(Math.sin(i * 2.7 + time) * 18, 16 - p * 48, 1.1, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// Combat state overlays (charging, shield, prime, taunt)
// ---------------------------------------------------------------------------
function drawChargingOverlay(ctx, time, isBoss) {
  const r = isBoss ? 40 : 28;
  ctx.save();
  ctx.translate(0, -5);
  glow(ctx, 0, 0, r * 1.35, '#ff3d5a', 0.42 + Math.sin(time * 12) * 0.12);
  // Inward-spiralling vortex
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const p = (time * 0.9 + i / 7) % 1;
    const a = i * 2.4 + time * 2.6 + p * 2.4;
    const q = r * (1.35 - p);
    ctx.strokeStyle = rgba(i % 2 ? '#ffd36b' : '#ff6a8a', Math.sin(p * Math.PI) * 0.9);
    ctx.lineWidth = 1 + p * 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, q), a, a + 0.95);
    ctx.stroke();
  }
  // Lightning, re-rolled ~14x a second
  const seed = Math.floor(time * 14);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 3; i++) {
    let a = ((seed * 37 + i * 131) % 628) / 100;
    let q = r * 0.55;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * q, Math.sin(a) * q);
    for (let k = 1; k < 5; k++) {
      a += (((seed * 13 + i * 29 + k * 71) % 10) / 10 - 0.5) * 0.6;
      q += r * 0.17;
      ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawShieldDome(ctx, time, dir, isBoss) {
  const R = isBoss ? 38 : 28;
  ctx.save();
  ctx.translate(0, -5);
  ctx.scale(dir, 1);
  const g = ctx.createRadialGradient(0, 0, R * 0.55, 0, 0, R);
  g.addColorStop(0, 'rgba(56,189,248,0)');
  g.addColorStop(0.8, 'rgba(56,189,248,.13)');
  g.addColorStop(1, 'rgba(150,230,255,.42)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125,215,255,.62)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // Hex lattice catching a travelling sheen on the leading face
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 9; i++) {
    const hx = R * (0.62 + (i % 3) * 0.13);
    const a = -0.95 + Math.floor(i / 3) * 0.95 + (i % 3) * 0.16;
    const sheen = 0.2 + Math.max(0, Math.sin(time * 2.4 - i * 0.7)) * 0.55;
    ctx.strokeStyle = `rgba(205,244,255,${sheen})`;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const x = Math.cos(a) * hx + Math.cos((k * Math.PI) / 3) * 3.4;
      const y = Math.sin(a) * hx + Math.sin((k * Math.PI) / 3) * 3.9;
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.strokeStyle = '#e4f9ff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, R, -0.75, 0.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R - 2.6, -2.5, -2.05);
  ctx.stroke();
  ctx.restore();
}

const PRIME_LOOK = {
  soaked: ['#38bdf8', 'M0 -3.6C2.4 -0.6 2.8 0.6 2.8 1.4A2.8 2.8 0 0 1 -2.8 1.4C-2.8 0.6 -2.4 -0.6 0 -3.6Z'],
  scorched: ['#ff7a2a', flameD(0, 3, 2.6, 7, 0)],
  gale: ['#34d399', 'M-3 1.6C-1 -3 3 -3.4 3.4 -1.4C1.6 -1.6 0 -0.2 -3 1.6Z'],
  earthed: ['#f59e0b', ROCK],
};

function drawStatusOverlays(ctx, unit, time, dir) {
  if (unit.shield > 0) drawShieldDome(ctx, time, dir, !!unit.isBoss);
  if (unit.prime) {
    const [col, d] = PRIME_LOOK[unit.prime] || ['#e879f9', gemD(0, 0, 2.4, 3.4)];
    for (let i = 0; i < 3; i++) {
      const a = time * 2.6 + (i * TAU) / 3;
      ctx.save();
      ctx.translate(Math.cos(a) * 21, Math.sin(a) * 6 + 7);
      ctx.fillStyle = col;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke(P(d));
      ctx.fill(P(d));
      ctx.restore();
    }
  }
  if (unit.tauntT > 0) {
    ctx.strokeStyle = `rgba(255,176,46,${0.65 + Math.sin(time * 7) * 0.3})`;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 3]);
    ctx.lineDashOffset = -time * 14;
    ctx.beginPath();
    ctx.ellipse(0, 20, 23, 7.4, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// ---------------------------------------------------------------------------
// Public Export 1: drawCharacterBody
// ---------------------------------------------------------------------------
export function drawCharacterBody(ctx, x, y, unit = {}, scale = 1, facingRight = true, time = 0, opts = {}) {
  const el = unit.element && ELEMENTS[unit.element] ? unit.element : 'aether';
  const tier = Math.max(1, Math.min(5, unit.tier || 1));
  const dir = facingRight ? 1 : -1;
  const flash = (unit.hitFlash || 0) > 0.25;
  const moving = !!opts.moving;
  const walkPhase = opts.walkPhase ?? time * 10;
  const isPortrait = !!opts.isPortrait;
  const phase = (unit.slot || 0) * 1.45;
  const isEnemy = unit.side === 'enemy' || !!unit.isBoss;

  const look = { el, tier: isEnemy ? 1 : tier, charging: !!unit.charging };
  if (isEnemy) {
    look.info = classifyEnemy(unit);
    look.kind = look.info.kind;
    look.key = `f|${(unit.name || unit.shape || '').toLowerCase()}|${el}|${unit.isBoss ? 1 : 0}${look.kind === 'sovereign' && look.charging ? 1 : 0}`;
  } else {
    look.hero = resolveHeroKey(unit);
    look.key = `h|${look.hero}|${el}|${tier}`;
  }
  const size = look.info?.size || 0;
  const isBossLook = !!unit.isBoss;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Contact shadow, cast down-right by the shared key light
  if (!isPortrait) {
    const sw = size ? 31 * size : 19;
    ctx.fillStyle = 'rgba(16,8,30,.24)';
    ctx.beginPath();
    ctx.ellipse(3, 20.6, sw * 1.12, 6.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(16,8,30,.42)';
    ctx.beginPath();
    ctx.ellipse(1, 20.4, sw * 0.7, 4, 0, 0, TAU);
    ctx.fill();
  }
  if (unit.charging && !opts.silhouette) drawChargingOverlay(ctx, time, isBossLook);

  const bobY = isPortrait ? 0 : moving ? -Math.abs(Math.sin(walkPhase)) * 2.6 : 0;
  const breath = isPortrait ? 0 : Math.sin(time * 2.4 + phase);
  if (!isEnemy && !opts.silhouette) drawTierBack(ctx, tier, el, time + phase);

  const inBattle = !!opts.inBattle;
  const useD1Hero = !isEnemy && !opts.silhouette && !isPortrait && hasD1Hero(look.hero);
  const useD1Foe = isEnemy && !opts.silhouette && !isPortrait && hasD1Foe(unit);

  if (useD1Hero) {
    const px = Math.min(3, Math.max(1.25, pixelScale(ctx)));
    const figScale = inBattle ? 0.78 : 0.6;
    const attackPose = opts.attackPose ?? (unit.lunge && unit.lunge > 0.05 ? Math.min(1, unit.lunge * 1.4) : 0);
    ctx.save();
    if (flash) ctx.filter = 'brightness(2.3) saturate(0.2)';
    drawD1Hero(ctx, look.hero, 0, 20 + bobY, figScale, time, {
      facing: dir,
      phase: moving ? walkPhase : null,
      attack: attackPose,
      slot: inBattle ? `b_${unit.uid || unit.slot || 0}` : `m_${unit.uid || look.hero}`,
      px,
    });
    ctx.restore();
  } else if (useD1Foe) {
    const px = Math.min(3, Math.max(1.25, pixelScale(ctx)));
    const foeScale = inBattle ? 1.28 : 1.04;
    ctx.save();
    if (flash) ctx.filter = 'brightness(2.3) saturate(0.2)';
    drawD1Foe(ctx, unit, 0, 20 + bobY, foeScale, time + phase * 0.5, {
      facing: dir,
      hurt: unit.hitFlash || 0,
      slot: inBattle ? `bf_${unit.uid || unit.slot || 0}` : `mf_${unit.name || 'foe'}`,
      px,
    });
    ctx.restore();
  } else {
    const n = moving ? WALK_FRAMES : IDLE_FRAMES;
    const turn = moving ? walkPhase / TAU : isPortrait ? 0.1 : time / IDLE_PERIOD + phase * 0.37;
    const frame = ((Math.floor((turn - Math.floor(turn)) * n) % n) + n) % n;
    const ppu = Math.min(6, Math.max(0.75, Math.ceil(pixelScale(ctx) * 4 - 0.05) / 4));
    const { canvas, box } = getFrame(look, frame, moving, ppu, flash, !!opts.silhouette);
    const boost = inBattle && !isPortrait ? (isEnemy ? (isBossLook ? 1.08 : 1.18) : 1.22) : 1;

    ctx.save();
    // Breathe and lean about the feet so soles stay planted
    ctx.translate(0, 20 + bobY);
    ctx.scale(dir * boost * (1 - breath * 0.006), boost * (1 + breath * 0.014));
    if (moving) ctx.rotate(0.05);
    ctx.drawImage(canvas, -box.l, -box.t - 20, canvas.width / ppu, canvas.height / ppu);
    ctx.restore();
  }

  if (!isEnemy && !opts.silhouette) drawTierFront(ctx, tier, el, time + phase);
  if (!isPortrait && !flash) drawStatusOverlays(ctx, unit, time, dir);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Public Exports 2 & 3: renderCharacterAvatarCanvas & renderCharacterAvatarDataUrl
// ---------------------------------------------------------------------------
const avatarCanvasCache = new Map();
const avatarDataUrlCache = new Map();

function resolveAvatarMeta(charDef, tier = 1, size = 64, opts = {}) {
  const safeOpts = opts && typeof opts === 'object' ? opts : {};
  const silhouette = !!safeOpts.silhouette;
  const elKey = charDef.element && ELEMENTS[charDef.element] ? charDef.element : 'aether';
  const clampedTier = Math.max(1, Math.min(5, tier || 1));
  const isBoss = !!charDef.isBoss;

  const lookupHeroKey = (charDef.charId || charDef.id || charDef.name || '').toLowerCase().trim();
  const isKnownHero = Boolean(HERO_ART[lookupHeroKey]);
  const side =
    charDef.side ||
    (isBoss ? 'enemy' : !charDef.id && !charDef.charId && charDef.name && !isKnownHero ? 'enemy' : 'ally');
  const isEnemy = side === 'enemy' || isBoss;

  const charId = isEnemy ? null : (charDef.charId || charDef.id || null);
  const name = charDef.name || '';
  const shape = charDef.shape || 'mystic';

  const key = `${side}|${isBoss ? 1 : 0}|${charId || ''}|${name}|${elKey}|${shape}|${clampedTier}|${size}|${silhouette ? 1 : 0}`;
  return {
    key,
    elKey,
    clampedTier,
    side,
    isEnemy,
    isBoss,
    charId,
    name,
    shape,
    silhouette,
  };
}

/** Bust framing: `cx, cy` is the sprite-space point centred in the frame, `span` the units shown. */
const PORTRAIT = {
  boss: { cx: 3, cy: -20, span: 62 },
  golem: { cx: 4, cy: -11, span: 50 },
  beast: { cx: 9, cy: -10, span: 48 },
  spirit: { cx: 2, cy: -12, span: 50 },
  knight: { cx: 3, cy: -14, span: 42 },
  archon: { cx: 4, cy: -15, span: 45 },
  serpent: { cx: 9, cy: -28, span: 66 },
  avian: { cx: 9, cy: -27, span: 52 },
  sovereign: { cx: 3, cy: -25, span: 54 },
  drake: { cx: 21, cy: -16, span: 60 },
  hero: { cx: 1.4, cy: -15, span: 35 },
};
const HERO_FRAME = {
  bram: { cy: -16.5, span: 39 },
  mira: { cx: 2, cy: -17.5, span: 38 },
  vex: { cy: -17.5, span: 37 },
  pyra: { cx: 0, cy: -17, span: 37 },
  zeph: { cy: -16.5, span: 36 },
  nori: { cx: 2, cy: -17, span: 37 },
  veyra: { cx: 1.8, cy: -17.5, span: 38 },
  kestrel: { cx: 1.2, cy: -16.8, span: 36 },
  doran: { cx: 1.4, cy: -17.5, span: 40 },
  corvus: { cx: 1.6, cy: -18, span: 39 },
  ashara: { cx: 1.2, cy: -16.8, span: 36 },
  zephyra: { cx: 1.4, cy: -16.5, span: 37 },
  nyx: { cx: 1.2, cy: -17.5, span: 39 },
};

export function renderCharacterAvatarCanvas(charDef, tier = 1, size = 48, opts = {}) {
  if (typeof document === 'undefined' || !charDef) return null;
  const meta = resolveAvatarMeta(charDef, tier, size, opts);
  if (avatarCanvasCache.has(meta.key)) return avatarCanvasCache.get(meta.key);

  const dpr = size <= 128 ? 2 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(dpr, dpr);

  const acc = ELEMENT_ACCENTS[meta.elKey];
  const lit = !meta.silhouette;

  // 1. Painted backdrop: elemental light pooled behind the head, sunburst for bosses and high tiers
  const bg = ctx.createRadialGradient(size * 0.42, size * 0.34, size * 0.04, size * 0.5, size * 0.5, size * 0.78);
  bg.addColorStop(0, lit ? light(acc.deep, meta.isEnemy ? 0.1 : 0.34) : '#2b2a55');
  bg.addColorStop(0.55, lit ? acc.deep : '#15162f');
  bg.addColorStop(1, meta.isEnemy && lit ? '#1a0a18' : '#0b0d1e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  if (lit && meta.isEnemy) {
    ctx.fillStyle = 'rgba(24,8,26,.46)';
    ctx.fillRect(0, 0, size, size);
  }
  if (lit && (meta.isBoss || (!meta.isEnemy && meta.clampedTier >= 3))) {
    ctx.save();
    ctx.translate(size * 0.5, size * 0.42);
    ctx.fillStyle = rgba(meta.isBoss || meta.clampedTier >= 5 ? GOLD_LT : acc.bright, 0.17);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(size, -size * 0.11);
      ctx.lineTo(size, size * 0.11);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.strokeStyle = rgba(lit ? acc.bright : acc.mid, lit ? 0.3 : 0.22);
  ctx.lineWidth = Math.max(0.8, size * 0.014);
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.45, size * 0.4, 0, TAU);
  ctx.stroke();

  // 2. Character bust
  const unitProxy = {
    charId: meta.charId,
    name: meta.name,
    element: meta.elKey,
    shape: meta.shape,
    tier: meta.silhouette ? 1 : meta.clampedTier,
    side: meta.side,
    isBoss: meta.isBoss,
    slot: 0,
    hitFlash: 0,
  };
  const info = meta.isEnemy ? classifyEnemy(unitProxy) : null;
  const fr = { ...PORTRAIT[info ? info.kind : 'hero'], ...(info ? null : HERO_FRAME[resolveHeroKey(unitProxy)]) };
  if (info?.size) {
    // The same crop, following art that was shrunk about its feet
    fr.cx *= info.size;
    fr.cy = 20 + (fr.cy - 20) * info.size;
    fr.span *= info.size;
  }
  if (!meta.isEnemy && unitProxy.tier >= 5) { fr.cy -= 2.6; fr.span += 5; }
  if (meta.silhouette) Object.assign(fr, { cx: 0, cy: -7, span: 62 }); // whole figure, so the outline reads
  const s = size / fr.span;
  const face = meta.isEnemy ? -1 : 1;
  const ax = size * 0.5 - fr.cx * s * face;
  const ay = size * 0.5 - fr.cy * s;

  const heroKey = !meta.isEnemy ? resolveHeroKey(unitProxy) : null;
  if (!meta.silhouette && heroKey && hasD1Hero(heroKey)) {
    drawD1Portrait(ctx, heroKey, 0, 0, size, size, 0.35, [15, 10, 96]);
  } else if (!meta.silhouette && meta.isEnemy && hasD1Foe(unitProxy)) {
    drawD1FoeBust(ctx, unitProxy, size);
  } else if (meta.silhouette) {
    const cut = makeCanvas(size * dpr, size * dpr);
    const sctx = cut.getContext('2d');
    sctx.scale(dpr, dpr);
    drawCharacterBody(sctx, ax, ay, unitProxy, s, face > 0, 0.7, { isPortrait: true, silhouette: true });
    sctx.globalCompositeOperation = 'source-atop';
    const sg = sctx.createLinearGradient(0, 0, size, size);
    sg.addColorStop(0, '#39406e');
    sg.addColorStop(1, '#161a38');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.shadowColor = acc.mid;
    ctx.shadowBlur = Math.max(4, size * 0.13) * dpr;
    ctx.drawImage(cut, 0, 0, size, size);
    ctx.restore();
  } else {
    drawCharacterBody(ctx, ax, ay, unitProxy, s, face > 0, 0.7, { isPortrait: true });
  }

  // 3. Vignette, and an ascension star at Tier 4+
  const vig = ctx.createRadialGradient(size * 0.5, size * 0.44, size * 0.36, size * 0.5, size * 0.5, size * 0.76);
  vig.addColorStop(0, 'rgba(10,5,24,0)');
  vig.addColorStop(1, 'rgba(10,5,24,.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);
  if (lit && !meta.isEnemy && meta.clampedTier >= 4) {
    const star = new Path2D(starD(size * 0.86, size * 0.14, size * 0.1, 0.32));
    ctx.fillStyle = meta.clampedTier >= 5 ? GOLD_LT : acc.bright;
    ctx.strokeStyle = INK;
    ctx.lineWidth = size * 0.03;
    ctx.stroke(star);
    ctx.fill(star);
  }

  avatarCanvasCache.set(meta.key, canvas);
  return canvas;
}

export function renderCharacterAvatarDataUrl(charDef, tier = 1, size = 64, opts = {}) {
  if (typeof document === 'undefined' || !charDef) return '';
  const meta = resolveAvatarMeta(charDef, tier, size, opts);
  if (avatarDataUrlCache.has(meta.key)) return avatarDataUrlCache.get(meta.key);

  const canvas = renderCharacterAvatarCanvas(charDef, tier, size, opts);
  if (!canvas) return '';

  const url = canvas.toDataURL('image/png');
  avatarDataUrlCache.set(meta.key, url);
  return url;
}

export const HERO_IDS = Object.keys(HERO_ART);
export const drawCharacterSprite = drawCharacterBody;
export const renderAvatar = renderCharacterAvatarCanvas;

