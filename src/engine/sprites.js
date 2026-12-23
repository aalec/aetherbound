import { ELEMENTS } from '../data/elements.js';

const INK = '#0f172a';
const INK_SOFT = '#1e293b';

// ---------------------------------------------------------------------------
// 12 Handcrafted Hero Visual Profiles (distinct palettes, hair, headgear, gear)
// ---------------------------------------------------------------------------
const HERO_STYLES = {
  bram: {
    shape: 'bulwark',
    skin: '#e7b993',
    skinShade: '#c89268',
    hair: '#5c3a21',
    hairDark: '#3b2312',
    cloak: '#7c2d12',
    cloakDark: '#451a03',
    armor: '#92400e',
    armorLight: '#d97706',
    metal: '#94a3b8',
    metalLight: '#e2e8f0',
    trim: '#f59e0b',
    eye: '#fde047',
    weaponTint: '#fbbf24',
    headgear: 'horned_helm',
    weapon: 'hammer_shield',
    shieldShape: 'tower',
    hairStyle: 'short',
    beard: true,
  },
  tessa: {
    shape: 'bulwark',
    skin: '#d99e73',
    skinShade: '#b5784f',
    hair: '#9a3412',
    hairDark: '#6c220a',
    cloak: '#14532d',
    cloakDark: '#052e16',
    armor: '#78716c',
    armorLight: '#a8a29e',
    metal: '#b45309',
    metalLight: '#fcd34d',
    trim: '#34d399',
    eye: '#fbbf24',
    weaponTint: '#f59e0b',
    headgear: 'valkyrie_band',
    weapon: 'maul_shield',
    shieldShape: 'kite',
    hairStyle: 'ponytail',
    beard: false,
  },
  nori: {
    shape: 'mystic',
    skin: '#f3d2bc',
    skinShade: '#d8ae93',
    hair: '#bae6fd',
    hairDark: '#38bdf8',
    cloak: '#0369a1',
    cloakDark: '#0c4a6e',
    armor: '#0e7490',
    armorLight: '#22d3ee',
    metal: '#cbd5e1',
    metalLight: '#f8fafc',
    trim: '#7dd3fc',
    eye: '#38bdf8',
    weaponTint: '#67e8f9',
    headgear: 'crescent_veil',
    weapon: 'lantern_staff',
    hairStyle: 'bob',
  },
  mira: {
    shape: 'mystic',
    skin: '#ecc2a0',
    skinShade: '#cc9b76',
    hair: '#92400e',
    hairDark: '#5b2607',
    cloak: '#3f6212',
    cloakDark: '#1a2e05',
    armor: '#854d0e',
    armorLight: '#ca8a04',
    metal: '#d97706',
    metalLight: '#fde68a',
    trim: '#fbbf24',
    eye: '#facc15',
    weaponTint: '#f59e0b',
    headgear: 'scholar_hood',
    weapon: 'censer_staff',
    hairStyle: 'long_wave',
  },
  pyra: {
    shape: 'flame',
    skin: '#f4ceb5',
    skinShade: '#d9a788',
    hair: '#ea580c',
    hairDark: '#9a3412',
    cloak: '#991b1b',
    cloakDark: '#450a0a',
    armor: '#b91c1c',
    armorLight: '#f97316',
    metal: '#f59e0b',
    metalLight: '#fef08a',
    trim: '#fb923c',
    eye: '#fde047',
    weaponTint: '#fb923c',
    headgear: 'flame_hairpin',
    weapon: 'ember_grimoire',
    hairStyle: 'flame_spikes',
  },
  ignis: {
    shape: 'flame',
    skin: '#dfae8c',
    skinShade: '#bc8561',
    hair: '#f8fafc',
    hairDark: '#cbd5e1',
    cloak: '#1e1b2e',
    cloakDark: '#09090b',
    armor: '#27272a',
    armorLight: '#52525b',
    metal: '#ea580c',
    metalLight: '#fdba74',
    trim: '#ef4444',
    eye: '#fb923c',
    weaponTint: '#ef4444',
    headgear: 'ember_band',
    weapon: 'solar_scepter',
    hairStyle: 'wild_spikes',
  },
  sora: {
    shape: 'winged',
    skin: '#f2ccb2',
    skinShade: '#d4a688',
    hair: '#5eead4',
    hairDark: '#0d9488',
    cloak: '#047857',
    cloakDark: '#064e3b',
    armor: '#0f766e',
    armorLight: '#2dd4bf',
    metal: '#e2e8f0',
    metalLight: '#ffffff',
    trim: '#ecfdf5',
    eye: '#34d399',
    weaponTint: '#6ee7b7',
    headgear: 'feather_clips',
    weapon: 'twin_daggers',
    scarfColor: '#f0fdfa',
    hairStyle: 'swept',
  },
  zeph: {
    shape: 'winged',
    skin: '#e6be9c',
    skinShade: '#c69974',
    hair: '#d9f99d',
    hairDark: '#65a30d',
    cloak: '#14532d',
    cloakDark: '#052e16',
    armor: '#1e3a34',
    armorLight: '#10b981',
    metal: '#eab308',
    metalLight: '#fef08a',
    trim: '#a3e635',
    eye: '#2dd4bf',
    weaponTint: '#a3e635',
    headgear: 'wind_goggles',
    weapon: 'gale_sickles',
    scarfColor: '#bef264',
    hairStyle: 'tousled',
  },
  kael: {
    shape: 'lancer',
    skin: '#e8bf9c',
    skinShade: '#c69872',
    hair: '#1e3a8a',
    hairDark: '#172554',
    cloak: '#1d4ed8',
    cloakDark: '#1e1b4b',
    armor: '#1e40af',
    armorLight: '#38bdf8',
    metal: '#cbd5e1',
    metalLight: '#f8fafc',
    trim: '#38bdf8',
    eye: '#7dd3fc',
    weaponTint: '#38bdf8',
    headgear: 'wave_circlet',
    weapon: 'hydro_trident',
    hairStyle: 'messy',
  },
  cinder: {
    shape: 'lancer',
    skin: '#d49d79',
    skinShade: '#b07855',
    hair: '#292524',
    hairDark: '#0c0a09',
    cloak: '#7f1d1d',
    cloakDark: '#450a0a',
    armor: '#44403c',
    armorLight: '#78716c',
    metal: '#dc2626',
    metalLight: '#fb923c',
    trim: '#f97316',
    eye: '#fb923c',
    weaponTint: '#f97316',
    headgear: 'ember_mask',
    weapon: 'magma_halberd',
    hairStyle: 'ember_streaks',
  },
  lyra: {
    shape: 'aether',
    skin: '#f6d8c8',
    skinShade: '#dcb4a0',
    hair: '#e2e8f0',
    hairDark: '#94a3b8',
    cloak: '#334155',
    cloakDark: '#0f172a',
    armor: '#e2e8f0',
    armorLight: '#ffffff',
    metal: '#cbd5e1',
    metalLight: '#fef9c3',
    trim: '#fef08a',
    eye: '#e0f2fe',
    weaponTint: '#f8fafc',
    headgear: 'moon_diadem',
    weapon: 'astro_staff',
    hairStyle: 'celestial_long',
  },
  vex: {
    shape: 'prism',
    skin: '#efe0eb',
    skinShade: '#cbb5c7',
    hair: '#d8b4fe',
    hairDark: '#7e22ce',
    cloak: '#86198f',
    cloakDark: '#3b0764',
    cloakAlt: '#0891b2',
    armor: '#581c87',
    armorLight: '#e879f9',
    metal: '#e879f9',
    metalLight: '#fef08a',
    trim: '#38bdf8',
    eye: '#f0abfc',
    weaponTint: '#e879f9',
    headgear: 'prism_crown',
    weapon: 'prism_lance',
    hairStyle: 'sharp_bob',
  },
};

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
  water: { bright: '#7dd3fc', mid: '#38bdf8', deep: '#0369a1', glow: 'rgba(56, 189, 248, 0.45)' },
  fire: { bright: '#fde047', mid: '#fb923c', deep: '#c2410c', glow: 'rgba(251, 146, 60, 0.48)' },
  wind: { bright: '#a7f3d0', mid: '#34d399', deep: '#047857', glow: 'rgba(52, 211, 153, 0.45)' },
  earth: { bright: '#fde68a', mid: '#f59e0b', deep: '#92400e', glow: 'rgba(245, 158, 11, 0.45)' },
  aether: { bright: '#ffffff', mid: '#cbd5e1', deep: '#475569', glow: 'rgba(226, 232, 240, 0.45)' },
  prism: { bright: '#fef08a', mid: '#e879f9', deep: '#86198f', glow: 'rgba(232, 121, 249, 0.52)' },
};

// ---------------------------------------------------------------------------
// Utility Drawing Helpers
// ---------------------------------------------------------------------------
function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, rad);
  } else {
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}

function drawFourPointStar(ctx, x, y, r, innerR = r * 0.38) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : innerR;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawDiamond(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.moveTo(x, y - ry);
  ctx.lineTo(x + rx, y);
  ctx.lineTo(x, y + ry);
  ctx.lineTo(x - rx, y);
  ctx.closePath();
}

function getPrismHue(time, offset = 0) {
  const h = (time * 95 + offset) % 360;
  return `hsl(${h.toFixed(0)}, 92%, 72%)`;
}

function makeColorPicker(flash) {
  return (normal, flashCol = '#ffffff') => (flash ? flashCol : normal);
}

// ---------------------------------------------------------------------------
// Tier 1 -> 5 Ascension Visuals (Back & Front Passes)
// ---------------------------------------------------------------------------
function drawBackTierEffects(ctx, tier, elKey, time, flash) {
  if (tier < 3) return;
  const acc = ELEMENT_ACCENTS[elKey] || ELEMENT_ACCENTS.aether;
  const pulse = 0.88 + Math.sin(time * 3.4) * 0.12;

  // Tier 3+: Radiant elemental aura bloom behind character
  const rad = (tier >= 5 ? 42 : tier >= 4 ? 36 : 31) * pulse;
  const g = ctx.createRadialGradient(0, -4, 3, 0, -4, rad);
  if (flash) {
    g.addColorStop(0, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
  } else {
    g.addColorStop(0, acc.glow);
    g.addColorStop(0.55, elKey === 'prism' ? 'rgba(56, 189, 248, 0.18)' : 'rgba(255, 255, 255, 0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -4, rad, 0, Math.PI * 2);
  ctx.fill();

  // Tier 5: Dual-layered golden-elemental apex inner bloom
  if (tier >= 5 && !flash) {
    const g2 = ctx.createRadialGradient(0, -8, 2, 0, -8, 28 * pulse);
    g2.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
    g2.addColorStop(0.6, acc.glow.replace('0.45', '0.22').replace('0.48', '0.24'));
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(0, -8, 28 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tier 4+: Ethereal elemental wings / crescent arc + rotating rune halo
  if (tier >= 4) {
    const wingBeat = Math.sin(time * 3.2) * 2.2;
    const wingCol = flash ? '#ffffff' : elKey === 'prism' ? getPrismHue(time, 40) : acc.mid;
    const wingBright = flash ? '#ffffff' : acc.bright;

    // Luminous Rune Halo behind head
    ctx.save();
    ctx.translate(0, -17);
    ctx.rotate(time * 0.55);
    ctx.strokeStyle = flash ? '#ffffff' : tier >= 5 ? '#fde047' : wingBright;
    ctx.lineWidth = tier >= 5 ? 1.8 : 1.4;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.arc(0, 0, tier >= 5 ? 19.5 : 17.5, 0, Math.PI * 2);
    ctx.stroke();

    // Small rune notches around halo
    const notches = tier >= 5 ? 8 : 6;
    for (let i = 0; i < notches; i++) {
      const a = (i * Math.PI * 2) / notches;
      const r1 = tier >= 5 ? 17.5 : 15.8;
      const r2 = tier >= 5 ? 21.5 : 19.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();

    // Ethereal swept energy wings behind shoulders
    ctx.save();
    ctx.globalAlpha = flash ? 0.9 : tier >= 5 ? 0.8 : 0.62;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      // Upper ethereal wing feather/arc
      ctx.fillStyle = wingCol;
      ctx.beginPath();
      ctx.moveTo(6, -4);
      ctx.quadraticCurveTo(20, -18 - wingBeat, 30, -14 - wingBeat);
      ctx.quadraticCurveTo(23, -4 - wingBeat * 0.5, 11, 2);
      ctx.closePath();
      ctx.fill();

      // Secondary lower wing plume
      ctx.fillStyle = wingBright;
      ctx.beginPath();
      ctx.moveTo(7, 1);
      ctx.quadraticCurveTo(18, -4 - wingBeat * 0.6, 25, 3 - wingBeat * 0.4);
      ctx.quadraticCurveTo(16, 6, 8, 6);
      ctx.closePath();
      ctx.fill();

      if (tier >= 5) {
        // Golden apex wing-tip feather
        ctx.strokeStyle = flash ? '#ffffff' : '#fef08a';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(9, -6);
        ctx.quadraticCurveTo(21, -20 - wingBeat, 33, -17 - wingBeat);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Tier 5: Back-pass orbiting star motes (sin(a) < 0 goes behind character)
  if (tier >= 5) {
    drawApexOrbitMotes(ctx, time, elKey, flash, true);
  }
}

function drawApexOrbitMotes(ctx, time, elKey, flash, behindPass) {
  const acc = ELEMENT_ACCENTS[elKey] || ELEMENT_ACCENTS.aether;
  const count = 4;
  for (let i = 0; i < count; i++) {
    const a = time * 2.3 + (i * Math.PI * 2) / count;
    const isBehind = Math.sin(a) < 0;
    if (isBehind !== behindPass) continue;
    const mx = Math.cos(a) * 28;
    const my = Math.sin(a) * 9 - 5 + Math.cos(time * 3 + i) * 2;
    const r = (i % 2 === 0 ? 3.8 : 2.8) * (isBehind ? 0.82 : 1.08);
    ctx.save();
    ctx.fillStyle = flash ? '#ffffff' : i % 2 === 0 ? '#fef08a' : acc.bright;
    ctx.globalAlpha = isBehind ? 0.7 : 0.96;
    drawFourPointStar(ctx, mx, my, r, r * 0.36);
    ctx.fill();
    ctx.restore();
  }
}

function drawFrontTierEffects(ctx, tier, elKey, time, flash) {
  if (tier < 5) return;
  drawApexOrbitMotes(ctx, time, elKey, flash, false);

  // Subtle rising starlight sparks
  if (!flash) {
    const acc = ELEMENT_ACCENTS[elKey] || ELEMENT_ACCENTS.aether;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const p = (time * 0.85 + i * 0.33) % 1;
      const sx = Math.sin(i * 2.7 + time * 1.5) * 16;
      const sy = 14 - p * 44;
      const alpha = Math.sin(p * Math.PI) * 0.85;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i === 1 ? '#fef08a' : acc.bright;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Hero Layered Character Rendering
// ---------------------------------------------------------------------------
function resolveHeroStyle(unit) {
  const byId = unit.charId && HERO_STYLES[unit.charId];
  if (byId) return byId;
  if (unit.name) {
    const key = unit.name.toLowerCase().trim();
    if (HERO_STYLES[key]) return HERO_STYLES[key];
  }
  const fallbackKey = SHAPE_DEFAULT_HERO[unit.shape] || 'nori';
  const base = HERO_STYLES[fallbackKey];
  const el = ELEMENTS[unit.element];
  if (!el || unit.element === (fallbackKey === 'bram' ? 'earth' : fallbackKey === 'nori' ? 'water' : fallbackKey === 'pyra' ? 'fire' : fallbackKey === 'sora' ? 'wind' : fallbackKey === 'kael' ? 'water' : fallbackKey === 'lyra' ? 'aether' : 'prism')) {
    return base;
  }
  return {
    ...base,
    cloak: el.dark,
    armor: el.dark,
    armorLight: el.color,
    trim: el.color,
    eye: el.color,
    weaponTint: el.color,
  };
}

function drawHeroBackLayer(ctx, style, tier, elKey, time, sway, moving, walkPhase, flash) {
  const col = makeColorPicker(flash);
  const billow = Math.sin(time * 4.2 + sway) * 2.4 + (moving ? 3.5 + Math.sin(walkPhase * 2) * 1.6 : 0);

  // Lyra's floating celestial astrolabe ring behind shoulders
  if (style.shape === 'aether') {
    ctx.save();
    ctx.translate(-1, -11);
    ctx.rotate(time * 0.65);
    ctx.strokeStyle = col('#e2e8f0');
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0.2, Math.PI * 1.85);
    ctx.stroke();

    ctx.strokeStyle = col('#fef08a');
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 7.5, -0.45, 0, Math.PI * 2);
    ctx.stroke();

    // Small starlight beads on astrolabe
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.fillStyle = col('#fef08a');
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 17, Math.sin(a) * 17, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Vex's floating iridescent diamond shards behind shoulders
  if (style.shape === 'prism') {
    const shards = [
      { x: -16, y: -15, rx: 3.4, ry: 6.5, rot: -0.35, off: 0 },
      { x: 15, y: -17, rx: 2.8, ry: 5.5, rot: 0.4, off: 110 },
      { x: -18, y: -2, rx: 2.6, ry: 5.0, rot: -0.6, off: 220 },
    ];
    for (const s of shards) {
      const hover = Math.sin(time * 3.8 + s.off) * 2.1;
      ctx.save();
      ctx.translate(s.x, s.y + hover);
      ctx.rotate(s.rot);
      ctx.fillStyle = col(getPrismHue(time, s.off));
      ctx.strokeStyle = col(INK);
      ctx.lineWidth = 1.2;
      drawDiamond(ctx, 0, 0, s.rx, s.ry);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        drawDiamond(ctx, -0.7, -1.2, s.rx * 0.4, s.ry * 0.45);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Winged scout's twin wind-scarf & feathered wing-mantle
  if (style.shape === 'winged') {
    const scarfCol = col(style.scarfColor || '#ecfdf5');
    ctx.save();
    ctx.fillStyle = scarfCol;
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.5;

    // Upper billowing wind-scarf ribbon
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.quadraticCurveTo(-15 - billow * 0.7, -9 - billow * 0.4, -25 - billow, -4 + Math.sin(time * 6) * 2);
    ctx.quadraticCurveTo(-17 - billow * 0.5, -1, -5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lower trailing wind-scarf ribbon
    ctx.fillStyle = col(style.armorLight);
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(-14 - billow * 0.6, 4, -22 - billow * 0.8, 9 + Math.cos(time * 5.5) * 2);
    ctx.quadraticCurveTo(-13 - billow * 0.4, 8, -4, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stylized back feather wing-fin
    ctx.fillStyle = col(style.cloak);
    ctx.beginPath();
    ctx.moveTo(-5, -4);
    ctx.quadraticCurveTo(-18, -14, -14, -2);
    ctx.quadraticCurveTo(-19, 3, -11, 6);
    ctx.lineTo(-4, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    // Billowing Cape / Cloak behind torso
    ctx.save();
    const capeW = style.shape === 'bulwark' ? 14 : style.shape === 'mystic' || style.shape === 'aether' ? 13 : 12;
    const capeLen = style.shape === 'mystic' || style.shape === 'aether' ? 18 : 16;

    const grad = ctx.createLinearGradient(-capeW, -6, 6, capeLen);
    grad.addColorStop(0, col(style.cloak));
    grad.addColorStop(1, col(style.cloakDark));
    ctx.fillStyle = grad;
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.quadraticCurveTo(-capeW - billow * 0.7, 4, -capeW - 3 - billow, capeLen);
    ctx.quadraticCurveTo(-4 - billow * 0.3, capeLen + 3, 9, capeLen - 1);
    ctx.lineTo(7, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vex split chromatic cloak panel
    if (style.cloakAlt && !flash) {
      ctx.fillStyle = style.cloakAlt;
      ctx.beginPath();
      ctx.moveTo(-1, -5);
      ctx.lineTo(7, -5);
      ctx.lineTo(9, capeLen - 1);
      ctx.quadraticCurveTo(2, capeLen + 1, -2, capeLen - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Tier 2+ Ornate Elemental Cloak Hem / Tier 3+ Royal Gold Trim
    if (tier >= 2) {
      ctx.strokeStyle = col(tier >= 3 ? '#facc15' : style.trim);
      ctx.lineWidth = tier >= 3 ? 2.0 : 1.4;
      ctx.beginPath();
      ctx.moveTo(-capeW - 1.5 - billow * 0.9, capeLen - 1.5);
      ctx.quadraticCurveTo(-4 - billow * 0.3, capeLen + 1.5, 7.5, capeLen - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Long back hair layer (drawn behind torso/head for long-haired heroes)
  if (style.hairStyle === 'ponytail') {
    ctx.save();
    ctx.fillStyle = col(style.hair);
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8, -19);
    ctx.quadraticCurveTo(-18 - billow * 0.4, -15, -16 - billow * 0.6, -2);
    ctx.quadraticCurveTo(-11 - billow * 0.3, -4, -9, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (style.hairStyle === 'celestial_long' || style.hairStyle === 'long_wave') {
    ctx.save();
    ctx.fillStyle = col(style.hairDark);
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, -18);
    ctx.quadraticCurveTo(-14 - billow * 0.3, -6, -12 - billow * 0.5, 6);
    ctx.quadraticCurveTo(-5, 8, 5, 4);
    ctx.lineTo(8, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawHeroLegs(ctx, style, moving, walkPhase, flash) {
  const col = makeColorPicker(flash);
  const stride = moving ? Math.sin(walkPhase) * 4.5 : 0;
  const liftL = moving ? Math.max(0, -Math.cos(walkPhase)) * 2.5 : 0;
  const liftR = moving ? Math.max(0, Math.cos(walkPhase)) * 2.5 : 0;
  const wide = style.shape === 'bulwark' ? 1.5 : 0;

  // Mystic & Aether have flowing robe skirts with subtle peeking boots
  if (style.shape === 'mystic' || style.shape === 'aether') {
    // Peeking boots
    ctx.fillStyle = col(style.cloakDark);
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-4 - stride * 0.5, 18.5 - liftL, 3.6, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(4.5 + stride * 0.5, 18.5 - liftR, 3.8, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return;
  }

  // Back leg & boot
  ctx.save();
  ctx.fillStyle = col(style.cloakDark);
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, -6.5 - wide - stride * 0.6, 9 - liftL, 5.2, 10.5, 2.4);
  ctx.fill();
  ctx.stroke();

  // Boot cuff on back leg
  ctx.fillStyle = col(style.metal);
  roundRectPath(ctx, -7 - wide - stride * 0.6, 15.5 - liftL, 6.4, 4.4, 2);
  ctx.fill();
  ctx.stroke();

  // Front leg & boot
  ctx.fillStyle = col(style.armor);
  roundRectPath(ctx, 1.5 + wide + stride * 0.6, 9 - liftR, 5.4, 10.5, 2.4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = col(style.metalLight);
  roundRectPath(ctx, 1.2 + wide + stride * 0.6, 15.5 - liftR, 6.8, 4.5, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHeroTorso(ctx, style, tier, time, flash) {
  const col = makeColorPicker(flash);
  const isBulwark = style.shape === 'bulwark';
  const isRobe = style.shape === 'mystic' || style.shape === 'aether';
  const isFlame = style.shape === 'flame';

  ctx.save();
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.65;

  if (isRobe) {
    // Flowing layered elemental robe
    const g = ctx.createLinearGradient(0, -6, 0, 18);
    g.addColorStop(0, col(style.armor));
    g.addColorStop(1, col(style.cloakDark));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-7.5, -6);
    ctx.lineTo(7.5, -6);
    ctx.quadraticCurveTo(10, 4, 11.5, 17);
    ctx.quadraticCurveTo(0, 19.5, -11.5, 17);
    ctx.quadraticCurveTo(-10, 4, -7.5, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner vertical stole / tabard
    ctx.fillStyle = col(style.armorLight);
    ctx.beginPath();
    ctx.moveTo(-3.2, -5);
    ctx.lineTo(3.5, -5);
    ctx.lineTo(4.5, 17);
    ctx.lineTo(-4.2, 17);
    ctx.closePath();
    ctx.fill();
    if (!flash) {
      ctx.strokeStyle = col(style.trim);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else {
    // Armored / Tunic Torso
    const tw = isBulwark ? 10.5 : 8.2;
    const g = ctx.createLinearGradient(-tw, -6, tw, 12);
    g.addColorStop(0, col(style.armorLight));
    g.addColorStop(0.55, col(style.armor));
    g.addColorStop(1, col(style.cloakDark));
    ctx.fillStyle = g;

    ctx.beginPath();
    ctx.moveTo(-tw, -6);
    ctx.lineTo(tw, -6);
    ctx.lineTo(tw - 1.5, 10.5);
    ctx.quadraticCurveTo(0, 12.5, -(tw - 1.5), 10.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flared coat tails for flame mages & prism spellblade
    if (isFlame || style.shape === 'prism') {
      ctx.fillStyle = col(style.cloak);
      ctx.beginPath();
      ctx.moveTo(-8, 7);
      ctx.lineTo(-11, 15.5);
      ctx.lineTo(-3, 13.5);
      ctx.lineTo(3, 13.5);
      ctx.lineTo(10, 15.5);
      ctx.lineTo(8, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Lancer diagonal battle sash
    if (style.shape === 'lancer') {
      ctx.fillStyle = col(style.trim);
      ctx.beginPath();
      ctx.moveTo(-7.5, -5);
      ctx.lineTo(-3.5, -5);
      ctx.lineTo(7.5, 8);
      ctx.lineTo(3.8, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Belt / Waist Sash with elemental clasp
  ctx.fillStyle = col(style.cloakDark);
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, -(isBulwark ? 9.5 : 7.8), 6.2, isBulwark ? 19 : 15.6, 3.4, 1.4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = col(tier >= 3 ? '#facc15' : style.trim);
  drawDiamond(ctx, 1.2, 7.9, 2.5, 2.5);
  ctx.fill();
  ctx.stroke();

  // High blazing collar for Flame mages / Regal mantle for Tier 3+
  if (isFlame) {
    ctx.fillStyle = col(style.trim);
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.lineTo(-11.5, -11.5);
    ctx.lineTo(-5, -7.5);
    ctx.lineTo(5, -7.5);
    ctx.lineTo(11, -11);
    ctx.lineTo(8.5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Chest Elemental Emblem / Core
  ctx.fillStyle = col(tier >= 3 ? '#fef08a' : style.trim);
  drawDiamond(ctx, 1.5, 0.5, isBulwark ? 3.2 : 2.3, isBulwark ? 3.6 : 2.8);
  ctx.fill();

  // Shoulder Pauldrons (bigger for Bulwark, Asymmetric for Lancer, Upgraded Gold at Tier 3+)
  const drawPauldron = (px, py, rx, ry, spiked = false) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.fillStyle = col(tier >= 3 ? '#f59e0b' : style.metal);
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(rx, 2.2);
    ctx.quadraticCurveTo(0, 4, -rx, 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!flash) {
      ctx.fillStyle = tier >= 3 ? '#fef08a' : style.metalLight;
      ctx.beginPath();
      ctx.ellipse(-rx * 0.2, -ry * 0.35, rx * 0.45, ry * 0.3, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (spiked) {
      ctx.fillStyle = col(style.trim);
      ctx.beginPath();
      ctx.moveTo(-1, -ry + 0.5);
      ctx.lineTo(-4.5, -ry - 4.5);
      ctx.lineTo(2.5, -ry + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  if (isBulwark) {
    drawPauldron(-10.5, -4.5, 5.8, 5.2, style.headgear === 'valkyrie_band');
    drawPauldron(9.5, -4.5, 5.4, 4.8, style.headgear === 'valkyrie_band');
  } else if (style.shape === 'lancer') {
    // Prominent asymmetric shoulder guard on back shoulder
    drawPauldron(-9, -4.5, 5.6, 5.0, style.headgear === 'ember_mask');
    if (tier >= 2) drawPauldron(8, -4, 3.8, 3.4, false);
  } else if (tier >= 3) {
    // Tier 3+ upgraded golden shoulder mantle clasps for casters/scouts
    drawPauldron(-8.5, -4.5, 4.2, 3.5, false);
    drawPauldron(8.0, -4.5, 4.0, 3.3, false);
  }

  // Tier 2+ metallic collar trim
  if (tier >= 2 && !flash) {
    ctx.strokeStyle = tier >= 3 ? '#fde047' : style.metalLight;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, -5.5);
    ctx.quadraticCurveTo(0, -2.5, 6, -5.5);
    ctx.stroke();
  }

  ctx.restore();
}

function drawHeroHead(ctx, style, tier, time, flash) {
  const col = makeColorPicker(flash);

  ctx.save();
  ctx.translate(0, -16.5);

  // Base head shape (soft illustrated chibi head)
  const skinGrad = ctx.createRadialGradient(2, -2, 1.5, 0, 0, 11);
  skinGrad.addColorStop(0, col(style.skin));
  skinGrad.addColorStop(1, col(style.skinShade));
  ctx.fillStyle = skinGrad;
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 9.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm cheek blush (subtle, adds illustrated charm)
  if (!flash && style.headgear !== 'horned_helm' && style.headgear !== 'ember_mask') {
    ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-0.5, 3.5, 2.0, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(6.8, 3.5, 1.7, 1.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bram's rugged beard trim
  if (style.beard) {
    ctx.fillStyle = col(style.hair);
    ctx.beginPath();
    ctx.arc(0.5, 2.5, 7.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.closePath();
    ctx.fill();
  }

  // Cinder's lower-face ember half-mask scarf
  if (style.headgear === 'ember_mask') {
    ctx.fillStyle = col(style.cloak);
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-8.5, 2.5);
    ctx.quadraticCurveTo(2, 4.5, 9.2, 2);
    ctx.arc(0, 0, 9.5, 0.22, Math.PI - 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Expressive Stylized Eyes (facing right: left eye at x=+0.8, right eye at x=+5.8)
  if (style.headgear !== 'horned_helm') {
    const drawEye = (ex, ey, rx, ry) => {
      // Dark eye base
      ctx.fillStyle = col(INK);
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glowing elemental iris
      ctx.fillStyle = col(style.eye);
      ctx.beginPath();
      ctx.ellipse(ex + 0.35, ey + 0.25, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp white specular catchlight
      if (!flash) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 0.3, ey - 0.65, 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawEye(0.8, 0.8, 1.85, 2.3);
    drawEye(6.0, 0.8, 1.65, 2.25);

    // Subtle determined brow
    if (!flash) {
      ctx.strokeStyle = style.hairDark;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-1.0, -2.2);
      ctx.lineTo(2.4, -1.7);
      ctx.moveTo(4.6, -1.7);
      ctx.lineTo(7.4, -2.2);
      ctx.stroke();
    }
  }

  // Hair Crown & Front Bangs (distinct per style!)
  ctx.fillStyle = col(style.hair);
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.45;

  if (style.headgear === 'horned_helm') {
    // Bram's Iconic Bronze-Steel Horned Knight Helm with glowing visor eyes!
    const hg = ctx.createLinearGradient(-10, -11, 10, 6);
    hg.addColorStop(0, col(style.metalLight));
    hg.addColorStop(0.5, col(style.armorLight));
    hg.addColorStop(1, col(style.armor));
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(0, -1, 10.4, Math.PI * 0.88, Math.PI * 2.12);
    ctx.lineTo(9.5, 4.5);
    ctx.lineTo(3, 6.5);
    ctx.lineTo(-9.5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark visor slit
    ctx.fillStyle = col('#090d16');
    roundRectPath(ctx, -2.5, -1.6, 11.5, 4.2, 1.4);
    ctx.fill();

    // Glowing amber eyes inside helm visor
    ctx.fillStyle = col(style.eye);
    ctx.beginPath();
    ctx.ellipse(1.2, 0.5, 1.6, 1.1, 0, 0, Math.PI * 2);
    ctx.ellipse(6.2, 0.5, 1.5, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Swept bronze/gold helm horns
    ctx.fillStyle = col(style.trim);
    ctx.beginPath();
    ctx.moveTo(-7, -6);
    ctx.quadraticCurveTo(-15, -11, -12.5, -17.5);
    ctx.quadraticCurveTo(-9, -12, -3.5, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(6, -7);
    ctx.quadraticCurveTo(13, -11, 11.5, -17);
    ctx.quadraticCurveTo(8.5, -11.5, 3, -9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Hair silhouette over top of head
    ctx.beginPath();
    ctx.arc(0, -1.2, 10.3, Math.PI * 0.85, Math.PI * 2.05);
    // Custom front fringe spikes
    if (style.hairStyle === 'flame_spikes' || style.hairStyle === 'wild_spikes') {
      ctx.lineTo(12, -5.5);
      ctx.lineTo(8.5, -1.5);
      ctx.lineTo(5, -5.5);
      ctx.lineTo(2, -1);
      ctx.lineTo(-2, -5);
      ctx.lineTo(-6, 1.5);
      ctx.lineTo(-10.5, 1);
    } else if (style.hairStyle === 'swept' || style.hairStyle === 'tousled') {
      ctx.lineTo(11, -3);
      ctx.lineTo(6.5, -2.2);
      ctx.lineTo(3, -5);
      ctx.lineTo(-1.5, -1.5);
      ctx.lineTo(-7, 2);
      ctx.lineTo(-11, -1);
    } else {
      ctx.lineTo(9.2, -1.5);
      ctx.lineTo(5.5, -4.5);
      ctx.lineTo(2.5, -1.2);
      ctx.lineTo(-1.5, -4.5);
      ctx.lineTo(-5.5, 0.5);
      ctx.lineTo(-9.8, 2.5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Extra fiery crown tufts for Pyra / Ignis
    if (style.hairStyle === 'flame_spikes' || style.hairStyle === 'wild_spikes') {
      ctx.fillStyle = col(style.hairStyle === 'wild_spikes' ? style.trim : style.hair);
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(-1, -16.5);
      ctx.lineTo(3, -10.5);
      ctx.lineTo(7, -15);
      ctx.lineTo(7.5, -8.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Ember streaks for Cinder
    if (style.hairStyle === 'ember_streaks' && !flash) {
      ctx.strokeStyle = style.trim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(1, -9);
      ctx.lineTo(4.5, -3.5);
      ctx.moveTo(-4, -8);
      ctx.lineTo(-2, -3);
      ctx.stroke();
    }

    // Character-Specific Headgear
    if (style.headgear === 'valkyrie_band') {
      // Tessa's crowned ochre-gold Valkyrie browband with side wings
      ctx.fillStyle = col(style.metalLight);
      ctx.beginPath();
      ctx.moveTo(-9.5, -4);
      ctx.quadraticCurveTo(1, -8, 10, -4);
      ctx.lineTo(9.2, -2);
      ctx.quadraticCurveTo(1, -5, -9, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col(style.trim);
      drawDiamond(ctx, 2.5, -5.5, 2.2, 2.6);
      ctx.fill();
    } else if (style.headgear === 'crescent_veil') {
      // Nori's crescent wave hairpin + translucent water hood-veil
      ctx.fillStyle = col(style.cloak);
      ctx.beginPath();
      ctx.arc(-1, -2, 11.4, Math.PI * 0.78, Math.PI * 1.9);
      ctx.quadraticCurveTo(-8, -11, -10.5, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col('#fef08a');
      ctx.beginPath();
      ctx.arc(3, -8.5, 3.2, 0.3, Math.PI * 1.6);
      ctx.fill();
    } else if (style.headgear === 'scholar_hood') {
      // Mira's peaked forest-sage hood/beret with brass compass brooch
      ctx.fillStyle = col(style.cloak);
      ctx.beginPath();
      ctx.moveTo(-11, -2);
      ctx.quadraticCurveTo(-13, -13, 1, -14.5);
      ctx.quadraticCurveTo(10, -12, 10.5, -4.5);
      ctx.quadraticCurveTo(0, -7, -11, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col('#fbbf24');
      ctx.beginPath();
      ctx.arc(4, -7.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (style.headgear === 'flame_hairpin') {
      // Pyra's glowing ember jewel crest
      ctx.fillStyle = col('#fde047');
      drawDiamond(ctx, -4, -6.5, 2.4, 3.6);
      ctx.fill();
      ctx.stroke();
    } else if (style.headgear === 'ember_band') {
      // Ignis's obsidian headband with glowing ruby gem
      ctx.fillStyle = col('#18181b');
      roundRectPath(ctx, -9.5, -6.8, 19, 3.2, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col('#ef4444');
      drawDiamond(ctx, 3, -5.2, 2.2, 2.2);
      ctx.fill();
    } else if (style.headgear === 'feather_clips') {
      // Sora's twin swept white-emerald wind feathers
      ctx.fillStyle = col('#ecfdf5');
      ctx.beginPath();
      ctx.moveTo(-5, -6);
      ctx.quadraticCurveTo(-14, -12, -16, -5);
      ctx.quadraticCurveTo(-10, -3, -5, -4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (style.headgear === 'wind_goggles') {
      // Zeph's sleek aviator wind-goggles resting on forehead
      ctx.fillStyle = col('#365314');
      roundRectPath(ctx, -9, -7.5, 18.5, 3.2, 1.2);
      ctx.fill();
      ctx.fillStyle = col('#fef08a');
      ctx.beginPath();
      ctx.ellipse(0.5, -6, 3.2, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(6.2, -6, 2.8, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (style.headgear === 'wave_circlet') {
      // Kael's silver wave circlet
      ctx.strokeStyle = col('#e2e8f0');
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-8.5, -4.5);
      ctx.quadraticCurveTo(2, -7.8, 9.5, -4.5);
      ctx.stroke();
      ctx.fillStyle = col('#38bdf8');
      drawDiamond(ctx, 2.8, -6.4, 2.0, 2.5);
      ctx.fill();
    } else if (style.headgear === 'moon_diadem') {
      // Lyra's luminous silver-gold crescent moon diadem
      ctx.fillStyle = col('#fef08a');
      ctx.strokeStyle = col(INK);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(2.5, -10.5, 4.2, 0.25 * Math.PI, 1.75 * Math.PI);
      ctx.arc(3.8, -10.5, 3.1, 1.65 * Math.PI, 0.35 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (style.headgear === 'prism_crown') {
      // Vex's hovering crystalline prismatic shard halo
      const hover = Math.sin(time * 4) * 1.1;
      ctx.fillStyle = col(getPrismHue(time, 0));
      drawDiamond(ctx, 1.5, -13.5 + hover, 2.4, 4.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col(getPrismHue(time, 120));
      drawDiamond(ctx, -4.5, -11.5 - hover * 0.6, 1.7, 3.0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col(getPrismHue(time, 240));
      drawDiamond(ctx, 7.2, -11.5 - hover * 0.6, 1.7, 3.0);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Tier 2+: Silver/Gold Ascension Crest (if not already Tier 5 crowned)
  if (tier >= 2 && tier < 5) {
    const hover = Math.sin(time * 3.6) * 0.9;
    ctx.fillStyle = col(tier >= 3 ? '#facc15' : '#e2e8f0');
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.1;
    drawDiamond(ctx, 0.5, -14.2 + hover, 2.6, 3.8);
    ctx.fill();
    ctx.stroke();
  }

  // Tier 5: Crowned Apex Ascension floating radiant crown
  if (tier >= 5) {
    const hover = Math.sin(time * 3.5) * 1.2;
    ctx.save();
    ctx.translate(0.5, -14.5 + hover);
    ctx.fillStyle = col('#facc15');
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.lineTo(-8.5, -4);
    ctx.lineTo(-3.5, -1);
    ctx.lineTo(0, -6.5);
    ctx.lineTo(3.5, -1);
    ctx.lineTo(8.5, -4);
    ctx.lineTo(7, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!flash) {
      ctx.fillStyle = '#ffffff';
      drawFourPointStar(ctx, 0, -2.5, 2.2, 0.8);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawHeroWeapons(ctx, style, tier, elKey, time, flash) {
  const col = makeColorPicker(flash);
  const acc = ELEMENT_ACCENTS[elKey] || ELEMENT_ACCENTS.aether;
  const edgeGlow = tier >= 2;
  const apexShimmer = tier >= 5;
  const weaponBob = Math.sin(time * 3.1 + 0.9) * 1.1;

  ctx.save();
  ctx.translate(0, weaponBob);
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.5;

  if (style.weapon === 'hammer_shield' || style.weapon === 'maul_shield') {
    // BACK HAND: Heavy Warhammer (Bram) or Spiked Seismic Maul (Tessa) raised behind
    ctx.save();
    ctx.translate(-12, -2);
    ctx.rotate(-0.42);
    // Haft
    ctx.fillStyle = col('#78350f');
    roundRectPath(ctx, -1.8, -14, 3.6, 26, 1.5);
    ctx.fill();
    ctx.stroke();
    // Hammer Head
    ctx.fillStyle = col(style.metal);
    if (style.weapon === 'maul_shield') {
      // Jagged seismic maul
      ctx.beginPath();
      ctx.moveTo(-7.5, -17);
      ctx.lineTo(7.5, -17);
      ctx.lineTo(9.5, -12.5);
      ctx.lineTo(7.5, -8.5);
      ctx.lineTo(-7.5, -8.5);
      ctx.lineTo(-9.5, -12.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      roundRectPath(ctx, -7, -17, 14, 8.5, 2.2);
      ctx.fill();
      ctx.stroke();
    }
    if (edgeGlow && !flash) {
      ctx.fillStyle = apexShimmer ? '#fef08a' : style.weaponTint;
      ctx.fillRect(-5, -14.2, 10, 2.8);
    }
    ctx.restore();

    // FRONT HAND: Iconic Heavy Tower / Kite Shield with glowing Earth runes
    ctx.save();
    ctx.translate(12.5, 3);
    const shGrad = ctx.createLinearGradient(-6, -12, 8, 13);
    shGrad.addColorStop(0, col(style.armorLight));
    shGrad.addColorStop(0.55, col(style.armor));
    shGrad.addColorStop(1, col(style.cloakDark));
    ctx.fillStyle = shGrad;

    if (style.shieldShape === 'kite') {
      ctx.beginPath();
      ctx.moveTo(-6.5, -11);
      ctx.lineTo(6.5, -11);
      ctx.lineTo(7.5, 2);
      ctx.lineTo(0.5, 13.5);
      ctx.lineTo(-6.5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      roundRectPath(ctx, -6.5, -12, 13.5, 24.5, 3.8);
      ctx.fill();
      ctx.stroke();
    }

    // Metallic rim & glowing earth rune diamond
    ctx.strokeStyle = col(tier >= 3 ? '#facc15' : style.metalLight);
    ctx.lineWidth = 1.6;
    if (style.shieldShape === 'kite') {
      ctx.beginPath();
      ctx.moveTo(-4.5, -8.8);
      ctx.lineTo(4.5, -8.8);
      ctx.lineTo(5.2, 1.5);
      ctx.lineTo(0.5, 10.5);
      ctx.lineTo(-4.5, 1.5);
      ctx.closePath();
      ctx.stroke();
    } else {
      roundRectPath(ctx, -4.5, -9.8, 9.5, 20, 2.5);
      ctx.stroke();
    }

    // Glowing rune core on shield
    ctx.fillStyle = col(edgeGlow ? '#fef08a' : style.trim);
    drawDiamond(ctx, 0.3, -0.5, 3.2, 5.2);
    ctx.fill();
    ctx.restore();
  } else if (style.weapon === 'lantern_staff' || style.weapon === 'censer_staff') {
    // Mystic Floating Lantern / Censer Staff
    ctx.save();
    ctx.translate(13.5, 0);
    ctx.rotate(0.14);
    // Staff shaft
    ctx.fillStyle = col(style.weapon === 'censer_staff' ? '#78350f' : '#334155');
    roundRectPath(ctx, -1.6, -18, 3.2, 37, 1.5);
    ctx.fill();
    ctx.stroke();

    // Crook / Crescent Lantern cradle at top
    ctx.strokeStyle = col(tier >= 3 ? '#facc15' : style.metalLight);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(1, -21, 6.2, -Math.PI * 0.85, Math.PI * 0.65);
    ctx.stroke();

    // Glowing floating elemental orb inside lantern
    const orbPulse = 1 + Math.sin(time * 5) * 0.12;
    if (!flash) {
      const og = ctx.createRadialGradient(1, -21, 1, 1, -21, 9 * orbPulse);
      og.addColorStop(0, acc.bright);
      og.addColorStop(0.5, acc.glow);
      og.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(1, -21, 9 * orbPulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = col(style.weaponTint);
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(1, -21, 3.6 * orbPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!flash) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -22.2, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (style.weapon === 'ember_grimoire' || style.weapon === 'solar_scepter') {
    // Pyra: Floating Ember Grimoire + Flickering Flame Staff | Ignis: Solar Flame-Scepter
    if (style.weapon === 'ember_grimoire') {
      // Floating open ember grimoire near off-hand
      const bHover = Math.sin(time * 4.5) * 1.8;
      ctx.save();
      ctx.translate(-14, 1 + bHover);
      ctx.rotate(-0.2);
      ctx.fillStyle = col('#7f1d1d');
      roundRectPath(ctx, -5.5, -4, 11, 8.5, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col('#fef3c7');
      ctx.fillRect(-4, -2.5, 3.6, 5.5);
      ctx.fillRect(0.4, -2.5, 3.6, 5.5);
      if (!flash) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(0, -6.5, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Flame Staff / Solar Scepter in front hand
    ctx.save();
    ctx.translate(14, -1);
    ctx.rotate(0.18);
    ctx.fillStyle = col('#292524');
    roundRectPath(ctx, -1.6, -17, 3.2, 34, 1.4);
    ctx.fill();
    ctx.stroke();

    // Pronged metallic finial
    ctx.fillStyle = col(tier >= 3 ? '#facc15' : style.metalLight);
    ctx.beginPath();
    ctx.moveTo(-4.5, -16);
    ctx.lineTo(0, -21);
    ctx.lineTo(4.5, -16);
    ctx.lineTo(2.2, -13.5);
    ctx.lineTo(-2.2, -13.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flickering animated flame tip!
    const flicker = Math.sin(time * 12) * 1.8;
    const fSize = edgeGlow ? 1.22 : 1.0;
    ctx.fillStyle = col(style.weaponTint);
    ctx.beginPath();
    ctx.moveTo(0, -29 * fSize - flicker * 0.4);
    ctx.quadraticCurveTo(6.5 * fSize, -22, 3.8 * fSize, -17);
    ctx.quadraticCurveTo(0, -15, -3.8 * fSize, -17);
    ctx.quadraticCurveTo(-6.5 * fSize, -22, 0, -29 * fSize - flicker * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(0, -25.5 * fSize - flicker * 0.3);
      ctx.quadraticCurveTo(3, -20.5, 0, -17.5);
      ctx.quadraticCurveTo(-3, -20.5, 0, -25.5 * fSize - flicker * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (style.weapon === 'twin_daggers' || style.weapon === 'gale_sickles') {
    // Sleek Twin Wind-Blades (Sora curved daggers / Zeph glowing gale-sickles)
    const drawBlade = (bx, by, rot, flipY) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rot);
      if (flipY) ctx.scale(1, -1);

      // Hilt
      ctx.fillStyle = col('#1e293b');
      roundRectPath(ctx, -4, -1.5, 5.5, 3, 1);
      ctx.fill();
      ctx.stroke();

      // Blade
      ctx.fillStyle = col(edgeGlow ? style.weaponTint : '#e2e8f0');
      if (style.weapon === 'gale_sickles') {
        ctx.beginPath();
        ctx.moveTo(1, -2);
        ctx.quadraticCurveTo(10, -6.5, 13.5, 2.5);
        ctx.quadraticCurveTo(8, 0, 1, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(1, -2.2);
        ctx.quadraticCurveTo(9, -3.5, 15.5, 0.5);
        ctx.quadraticCurveTo(8, 2.6, 1, 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      if (!flash && edgeGlow) {
        ctx.strokeStyle = apexShimmer ? '#fef08a' : '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(2, -1);
        ctx.quadraticCurveTo(9, -2, 13.5, 0.3);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawBlade(-10, 4, 2.55, true);
    drawBlade(11, 2.5, -0.35, false);
  } else if (style.weapon === 'hydro_trident' || style.weapon === 'magma_halberd') {
    // Long Diagonal Elemental Polearm / Trident / Halberd
    ctx.save();
    ctx.translate(4, 2);
    ctx.rotate(-0.62);
    // Pole shaft
    ctx.fillStyle = col('#334155');
    roundRectPath(ctx, -20, -1.5, 42, 3, 1.4);
    ctx.fill();
    ctx.stroke();

    // Glowing blade head
    ctx.fillStyle = col(edgeGlow ? style.weaponTint : style.metalLight);
    if (style.weapon === 'hydro_trident') {
      // Three-pronged hydro trident
      ctx.beginPath();
      ctx.moveTo(18, -1.5);
      ctx.lineTo(31, 0);
      ctx.lineTo(18, 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(18, -1.5);
      ctx.quadraticCurveTo(21, -7, 27, -5.5);
      ctx.lineTo(22, -2);
      ctx.moveTo(18, 1.5);
      ctx.quadraticCurveTo(21, 7, 27, 5.5);
      ctx.lineTo(22, 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Heavy volcanic halberd / partisan blade
      ctx.beginPath();
      ctx.moveTo(17, -2);
      ctx.lineTo(31, 0);
      ctx.lineTo(17, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Axe crescent lug
      ctx.fillStyle = col(style.trim);
      ctx.beginPath();
      ctx.moveTo(16, 1.5);
      ctx.quadraticCurveTo(22, 8.5, 26, 6);
      ctx.lineTo(23, 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (apexShimmer && !flash) {
      ctx.fillStyle = '#fef08a';
      drawFourPointStar(ctx, 27, 0, 4.5, 1.5);
      ctx.fill();
    }
    ctx.restore();
  } else if (style.weapon === 'astro_staff') {
    // Lyra's Celestial Orb Staff with orbiting ring
    ctx.save();
    ctx.translate(14, 0);
    ctx.rotate(0.1);
    ctx.fillStyle = col('#cbd5e1');
    roundRectPath(ctx, -1.5, -18, 3, 37, 1.4);
    ctx.fill();
    ctx.stroke();

    // Golden crescent cradle
    ctx.fillStyle = col('#fef08a');
    ctx.beginPath();
    ctx.arc(0, -21, 5.8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineTo(0, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing neutral starlight orb
    ctx.fillStyle = col('#ffffff');
    ctx.beginPath();
    ctx.arc(0, -22, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Orbiting mini-ring
    ctx.strokeStyle = col('#fef08a');
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -22, 7.5, 2.5, -0.4 + Math.sin(time * 2) * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (style.weapon === 'prism_lance') {
    // Vex's Radiant Iridescent Prism Lance
    ctx.save();
    ctx.translate(5, 1);
    ctx.rotate(-0.55);
    ctx.fillStyle = col('#3b0764');
    roundRectPath(ctx, -17, -1.5, 34, 3, 1.4);
    ctx.fill();
    ctx.stroke();

    // Faceted prismatic crystal lance head
    ctx.fillStyle = col(getPrismHue(time, 30));
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(20, -5);
    ctx.lineTo(34, 0);
    ctx.lineTo(20, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(21, -2.2);
      ctx.lineTo(31, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Front gloved hand anchor
  ctx.fillStyle = col(style.metalLight);
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(8.5, 3.5, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Enemy & Boss Monster Classifier + Handcrafted Monster Drawers
// ---------------------------------------------------------------------------
function classifyEnemy(unit) {
  const n = (unit.name || '').toLowerCase();
  if (unit.isBoss) {
    return {
      kind: 'boss',
      isPrism: unit.element === 'prism' || n.includes('prism') || n.includes('sovereign'),
      isColossus: n.includes('colossus') || n.includes('monolith') || unit.element === 'earth' || unit.element === 'water',
    };
  }
  if (/fox|hound|wolf|stalker|beast/.test(n)) {
    return {
      kind: 'beast',
      isFox: n.includes('fox'),
      isHound: n.includes('hound') || n.includes('wolf'),
      isPrism: n.includes('prism') || unit.element === 'prism',
    };
  }
  if (/imp|sprite|harpy|harrier|skywing|wisp|scout/.test(n)) {
    return {
      kind: 'spirit',
      isBird: /harrier|skywing|harpy/.test(n),
    };
  }
  if (/golem|colossus|hulk|wall|craghorn|bruiser|titan|bulwark|bastion|guard|sentinel/.test(n)) {
    return {
      kind: 'golem',
      hasMoss: n.includes('moss'),
      hasHorns: n.includes('craghorn') || n.includes('titan') || n.includes('bulwark'),
      isMonolith: n.includes('obsidian') || n.includes('aether') || n.includes('wall') || n.includes('bastion') || n.includes('sentinel'),
    };
  }
  if (/knight|lancer/.test(n)) {
    return {
      kind: 'knight',
      isLancer: n.includes('lancer'),
    };
  }
  if (/weaver|acolyte|mender|adept|caller|herald|slinger|priest|oracle|scribe|chanter|arcanist|sage|archon|sovereign|warden/.test(n)) {
    return {
      kind: 'archon',
      isGrand: /archon|sovereign|oracle|sage|warden/.test(n),
    };
  }
  // Fallback by shape if no name was supplied
  if (unit.shape === 'bulwark') return { kind: 'golem', hasMoss: false, hasHorns: true, isMonolith: false };
  if (unit.shape === 'winged') return { kind: 'spirit', isBird: true };
  if (unit.shape === 'prism') return { kind: 'archon', isGrand: true };
  if (unit.shape === 'flame') return { kind: 'beast', isFox: true };
  return { kind: 'archon', isGrand: false };
}

function drawGolemMonster(ctx, el, acc, info, time, flash) {
  const col = makeColorPicker(flash);
  const floatFist = Math.sin(time * 3.4) * 2.5;
  const rockMain = info.isMonolith ? '#334155' : el.dark;
  const rockLight = info.isMonolith ? '#64748b' : el.color;

  ctx.save();
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.8;

  // Heavy stubby stone legs
  ctx.fillStyle = col(rockMain);
  roundRectPath(ctx, -12, 10, 8, 10, 2.5);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 4, 10, 8, 10, 2.5);
  ctx.fill();
  ctx.stroke();

  // Craggy Broad Faceted Torso
  const tg = ctx.createLinearGradient(-16, -14, 16, 14);
  tg.addColorStop(0, col(rockLight));
  tg.addColorStop(0.55, col(rockMain));
  tg.addColorStop(1, col('#1e293b'));
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.lineTo(-5, -18);
  ctx.lineTo(8, -17);
  ctx.lineTo(16, -9);
  ctx.lineTo(13, 10);
  ctx.lineTo(4, 14);
  ctx.lineTo(-7, 13);
  ctx.lineTo(-16, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Moss patches for Moss Golem
  if (info.hasMoss && !flash) {
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(-8, -13, 4.5, 0, Math.PI * 2);
    ctx.arc(-3, -15, 3.8, 0, Math.PI * 2);
    ctx.arc(9, -12, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Craggy Horns for Craghorn / Titans
  if (info.hasHorns) {
    ctx.fillStyle = col(acc.bright);
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(-18, -25);
    ctx.lineTo(-4, -17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -15);
    ctx.lineTo(17, -24);
    ctx.lineTo(13, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Glowing Elemental Chest Core & Energy Fissures
  ctx.fillStyle = col(acc.bright);
  drawDiamond(ctx, 2, 1, 5.2, 6.2);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.strokeStyle = acc.mid;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2, -5);
    ctx.lineTo(-6, -9);
    ctx.moveTo(2, 7);
    ctx.lineTo(9, 10);
    ctx.stroke();
  }

  // Recessed Head Visor & Fierce Glowing Core Eyes
  ctx.fillStyle = col('#090d16');
  roundRectPath(ctx, -3, -13.5, 13.5, 5.5, 2);
  ctx.fill();
  ctx.fillStyle = col(acc.bright);
  ctx.beginPath();
  ctx.moveTo(0, -11.5);
  ctx.lineTo(3.5, -10.2);
  ctx.lineTo(0.2, -9.2);
  ctx.closePath();
  ctx.moveTo(9, -11.5);
  ctx.lineTo(5.8, -10.2);
  ctx.lineTo(8.8, -9.2);
  ctx.closePath();
  ctx.fill();

  // Floating Elemental Stone Fists (back & front)
  const drawFist = (fx, fy, sz) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.fillStyle = col(rockLight);
    ctx.strokeStyle = col(INK);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-sz, -sz * 0.7);
    ctx.lineTo(sz * 0.6, -sz);
    ctx.lineTo(sz, sz * 0.4);
    ctx.lineTo(0, sz);
    ctx.lineTo(-sz, sz * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col(acc.bright);
    ctx.beginPath();
    ctx.arc(0, 0, sz * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawFist(-20, 1 + floatFist, 6.2);
  drawFist(20, 4 - floatFist, 7.0);

  ctx.restore();
}

function drawBeastMonster(ctx, el, acc, info, time, flash) {
  const col = makeColorPicker(flash);
  const wag = Math.sin(time * 6.5) * 3.5;

  ctx.save();
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.6;

  // Dynamic billowing elemental tail
  ctx.fillStyle = col(info.isPrism ? getPrismHue(time, 60) : acc.mid);
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.quadraticCurveTo(-22, -4 + wag, -26, -15 + wag);
  ctx.quadraticCurveTo(-18, -10 + wag * 0.6, -15, 2);
  ctx.quadraticCurveTo(-12, 8, -8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = acc.bright;
    ctx.beginPath();
    ctx.moveTo(-17, -4 + wag * 0.5);
    ctx.quadraticCurveTo(-23, -10 + wag, -25, -14 + wag);
    ctx.quadraticCurveTo(-19, -8 + wag * 0.5, -17, -4 + wag * 0.5);
    ctx.fill();
  }

  // Four nimble crouched legs
  ctx.fillStyle = col(el.dark);
  roundRectPath(ctx, -13, 8, 5, 11, 2);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, -6, 9, 4.5, 10, 2);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 4, 8, 5, 11, 2);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 11, 7, 4.5, 12, 2);
  ctx.fill();
  ctx.stroke();

  // Sleek arched beast torso
  const bg = ctx.createLinearGradient(-14, -4, 14, 12);
  bg.addColorStop(0, col(el.color));
  bg.addColorStop(1, col(el.dark));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-13, 3);
  ctx.quadraticCurveTo(-4, -9, 11, -6);
  ctx.quadraticCurveTo(16, 2, 11, 10);
  ctx.quadraticCurveTo(-2, 12, -13, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Elemental mane / dorsal crest
  ctx.fillStyle = col(acc.bright);
  ctx.beginPath();
  ctx.moveTo(-6, -5);
  ctx.lineTo(-2, -13);
  ctx.lineTo(3, -8);
  ctx.lineTo(8, -14);
  ctx.lineTo(11, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Beast Head + Pointed Ears + Snout + Fangs
  ctx.save();
  ctx.translate(12, -7);
  // Pointed ears
  ctx.fillStyle = col(el.dark);
  ctx.beginPath();
  ctx.moveTo(-5, -4);
  ctx.lineTo(-9, -15);
  ctx.lineTo(0, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(3, -15);
  ctx.lineTo(6, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Snout / Head
  ctx.fillStyle = col(el.color);
  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.quadraticCurveTo(-2, -9, 6, -5);
  ctx.lineTo(13, 0);
  ctx.lineTo(9, 4.5);
  ctx.quadraticCurveTo(0, 6.5, -7, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp Fangs
  ctx.fillStyle = col('#ffffff');
  ctx.beginPath();
  ctx.moveTo(7, 3.5);
  ctx.lineTo(8.3, 6.8);
  ctx.lineTo(9.8, 3.2);
  ctx.closePath();
  ctx.fill();

  // Fierce Slit Eye
  ctx.fillStyle = col(INK);
  ctx.beginPath();
  ctx.ellipse(3.5, -1.5, 2.8, 1.8, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = col('#fef08a');
  ctx.beginPath();
  ctx.ellipse(3.8, -1.5, 1.5, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawSpiritMonster(ctx, el, acc, info, time, flash) {
  const col = makeColorPicker(flash);
  const flap = Math.sin(time * 11) * 0.35;
  const hover = Math.sin(time * 4.5) * 3;

  ctx.save();
  ctx.translate(0, -4 + hover);
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.5;

  // Back & Front Fluttering Elemental Wings
  for (const [wx, wy, dirW, alpha] of [[-5, -4, -1, 0.88], [3, -6, 1, 0.72]]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(dirW * (0.45 + flap));
    ctx.globalAlpha = flash ? 1 : alpha;
    ctx.fillStyle = col(acc.bright);
    if (info.isBird) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dirW * 12, -14, dirW * 20, -6);
      ctx.lineTo(dirW * 15, 0);
      ctx.lineTo(dirW * 18, 4);
      ctx.quadraticCurveTo(dirW * 8, 7, 0, 4);
      ctx.closePath();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dirW * 14, -15, dirW * 17, -4);
      ctx.quadraticCurveTo(dirW * 12, 4, 0, 4);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Wispy Floating Spirit Body
  const sg = ctx.createRadialGradient(2, -4, 2, 0, 0, 15);
  sg.addColorStop(0, col(acc.bright));
  sg.addColorStop(0.55, col(el.color));
  sg.addColorStop(1, col(el.dark));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, -4, 10.5, Math.PI * 0.9, Math.PI * 2.1);
  ctx.quadraticCurveTo(10, 8, 0, 18);
  ctx.quadraticCurveTo(-4, 12, -10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Imp Horns or Sprite Crest
  ctx.fillStyle = col(el.dark);
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.lineTo(-10, -21);
  ctx.lineTo(-1, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(3, -13);
  ctx.lineTo(8, -21);
  ctx.lineTo(8, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mischievous Glowing Eyes
  ctx.fillStyle = col('#0f172a');
  ctx.beginPath();
  ctx.ellipse(0.5, -4, 2.3, 2.8, -0.2, 0, Math.PI * 2);
  ctx.ellipse(6.5, -4, 2.1, 2.7, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = col('#fef08a');
  ctx.beginPath();
  ctx.arc(0.8, -4.2, 1.3, 0, Math.PI * 2);
  ctx.arc(6.6, -4.2, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Orbiting Elemental Spark
  ctx.fillStyle = col(acc.bright);
  drawFourPointStar(ctx, 14, 3 + Math.cos(time * 6) * 2, 4.2, 1.5);
  ctx.fill();

  ctx.restore();
}

function drawKnightMonster(ctx, el, acc, info, time, flash) {
  const col = makeColorPicker(flash);
  const billow = Math.sin(time * 4.5) * 2.4;

  ctx.save();
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.65;

  // Tattered dark elemental cape
  ctx.fillStyle = col('#1e1b2e');
  ctx.beginPath();
  ctx.moveTo(-6, -8);
  ctx.lineTo(-18 - billow, 16);
  ctx.lineTo(-11 - billow * 0.5, 13);
  ctx.lineTo(-6, 18);
  ctx.lineTo(4, 14);
  ctx.lineTo(7, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armored Greaves
  ctx.fillStyle = col('#1e293b');
  roundRectPath(ctx, -7, 9, 5.5, 11, 2);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 2, 9, 5.5, 11, 2);
  ctx.fill();
  ctx.stroke();

  // Dark Spiked Breastplate
  const kg = ctx.createLinearGradient(-10, -8, 10, 12);
  kg.addColorStop(0, col('#475569'));
  kg.addColorStop(0.55, col('#1e293b'));
  kg.addColorStop(1, col(el.dark));
  ctx.fillStyle = kg;
  ctx.beginPath();
  ctx.moveTo(-10, -8);
  ctx.lineTo(10, -8);
  ctx.lineTo(8, 10);
  ctx.lineTo(0, 13);
  ctx.lineTo(-8, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing chest emblem
  ctx.fillStyle = col(acc.mid);
  drawDiamond(ctx, 1, 1, 3.2, 4.5);
  ctx.fill();

  // Jagged Shoulder Pauldrons
  ctx.fillStyle = col(el.dark);
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.lineTo(-10, -12);
  ctx.lineTo(-4, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Menacing Horned Dark Helm
  ctx.fillStyle = col('#334155');
  ctx.beginPath();
  ctx.arc(0, -16, 9.5, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(8.5, -10);
  ctx.lineTo(0, -8);
  ctx.lineTo(-8.5, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Swept horns
  ctx.fillStyle = col(acc.mid);
  ctx.beginPath();
  ctx.moveTo(-6, -21);
  ctx.lineTo(-14, -30);
  ctx.lineTo(-2, -23);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(5, -21);
  ctx.lineTo(13, -29);
  ctx.lineTo(8, -19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing visor eye-slit
  ctx.fillStyle = col('#090d16');
  roundRectPath(ctx, -2, -17.5, 11, 3.6, 1.2);
  ctx.fill();
  ctx.fillStyle = col(acc.bright);
  ctx.fillRect(0.5, -16.5, 7.5, 1.8);

  // Dark Elemental Lance / Greatsword
  ctx.save();
  ctx.translate(7, 2);
  ctx.rotate(info.isLancer ? -0.58 : -0.32);
  ctx.fillStyle = col('#0f172a');
  roundRectPath(ctx, -16, -1.5, 34, 3, 1.2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = col(acc.mid);
  ctx.beginPath();
  ctx.moveTo(15, -3.5);
  ctx.lineTo(31, 0);
  ctx.lineTo(15, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawArchonMonster(ctx, el, acc, info, time, flash) {
  const col = makeColorPicker(flash);
  const hover = Math.sin(time * 3.4) * 2.6;

  ctx.save();
  ctx.translate(0, hover - 2);
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.6;

  // Grand Archon Halo behind hood
  if (info.isGrand) {
    ctx.save();
    ctx.translate(0, -15);
    ctx.rotate(-time * 0.8);
    ctx.strokeStyle = col(el.id === 'prism' ? getPrismHue(time, 0) : acc.mid);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Hovering Ragged Cultist / Archon Robes
  const rg = ctx.createLinearGradient(0, -10, 0, 19);
  rg.addColorStop(0, col(el.dark));
  rg.addColorStop(0.65, col('#1e1b2e'));
  rg.addColorStop(1, col('#090d16'));
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(8, -8);
  ctx.lineTo(14, 15);
  ctx.lineTo(7, 11);
  ctx.lineTo(2, 18);
  ctx.lineTo(-4, 12);
  ctx.lineTo(-11, 17);
  ctx.lineTo(-13, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Elemental Stole & Sigil
  ctx.fillStyle = col(acc.mid);
  ctx.beginPath();
  ctx.moveTo(-3.5, -6);
  ctx.lineTo(4.5, -6);
  ctx.lineTo(2.5, 11);
  ctx.lineTo(-2, 11);
  ctx.closePath();
  ctx.fill();

  // Deep Shadowed Hood with Twin Glowing Eyes
  ctx.fillStyle = col(el.dark);
  ctx.beginPath();
  ctx.moveTo(-10, -7);
  ctx.quadraticCurveTo(-12, -23, 0, -27);
  ctx.quadraticCurveTo(12, -23, 10, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark hood recess
  ctx.fillStyle = col('#020617');
  ctx.beginPath();
  ctx.ellipse(2, -15, 6.2, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing spectral eyes
  ctx.fillStyle = col(acc.bright);
  ctx.beginPath();
  ctx.ellipse(0.5, -15.5, 1.8, 1.2, 0.2, 0, Math.PI * 2);
  ctx.ellipse(5.5, -15.5, 1.7, 1.2, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Floating Elemental Catalyst Staff / Orbiting Shard
  const orbY = -12 + Math.cos(time * 4.2) * 2.2;
  ctx.fillStyle = col(el.id === 'prism' ? getPrismHue(time, 90) : acc.mid);
  drawDiamond(ctx, 16, orbY, 4.2, 6.5);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = '#ffffff';
    drawDiamond(ctx, 15.2, orbY - 1, 1.6, 2.8);
    ctx.fill();
  }

  ctx.restore();
}

function drawBossMonster(ctx, unit, el, acc, info, time, flash) {
  const col = makeColorPicker(flash);
  const pulse = 0.9 + Math.sin(time * 3.8) * 0.1;
  const wingFlap = Math.sin(time * 2.8) * 3.5;
  const hover = Math.sin(time * 2.4) * 2.5;
  const mainCol = info.isPrism ? getPrismHue(time, 0) : el.color;
  const secCol = info.isPrism ? getPrismHue(time, 140) : acc.bright;

  ctx.save();
  ctx.translate(0, hover - 3);

  // Imposing Pulsing Boss Aura
  if (!flash) {
    const ag = ctx.createRadialGradient(0, -4, 4, 0, -4, 42 * pulse);
    ag.addColorStop(0, acc.glow);
    ag.addColorStop(0.5, info.isPrism ? 'rgba(56, 189, 248, 0.24)' : 'rgba(244, 63, 94, 0.16)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, -4, 42 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rotating Sovereign Arcane Ring behind Boss
  ctx.save();
  ctx.translate(0, -10);
  ctx.rotate(time * 0.7);
  ctx.strokeStyle = col(secCol);
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    ctx.fillStyle = col(i % 2 === 0 ? '#fef08a' : mainCol);
    drawDiamond(ctx, Math.cos(a) * 26, Math.sin(a) * 26, 2.8, 2.8);
    ctx.fill();
  }
  ctx.restore();

  // Floating Crystalline Sovereign Wings (2 pairs!)
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    // Upper massive crystalline wing blade
    ctx.fillStyle = col(mainCol);
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.lineTo(26, -24 - wingFlap);
    ctx.lineTo(35, -14 - wingFlap);
    ctx.lineTo(22, -2 - wingFlap * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lower floating shard wing
    ctx.fillStyle = col(secCol);
    ctx.beginPath();
    ctx.moveTo(11, 2);
    ctx.lineTo(29, -3 - wingFlap * 0.6);
    ctx.lineTo(24, 9 - wingFlap * 0.3);
    ctx.lineTo(12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Sovereign Armored Carapace / Monolith Body
  const bg = ctx.createLinearGradient(-15, -18, 15, 20);
  bg.addColorStop(0, col('#334155'));
  bg.addColorStop(0.45, col(el.dark));
  bg.addColorStop(1, col('#090d16'));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-13, -12);
  ctx.lineTo(0, -21);
  ctx.lineTo(13, -12);
  ctx.lineTo(16, 4);
  ctx.lineTo(8, 20);
  ctx.lineTo(0, 15);
  ctx.lineTo(-8, 20);
  ctx.lineTo(-16, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Blazing Elemental Core in chest
  ctx.fillStyle = col('#ffffff');
  drawDiamond(ctx, 1, 0, 5.5 * pulse, 8.2 * pulse);
  ctx.fill();
  ctx.strokeStyle = col(mainCol);
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Sovereign Visage / Armored Crest Head
  ctx.fillStyle = col('#1e293b');
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-9, -15);
  ctx.lineTo(0, -25);
  ctx.lineTo(9, -15);
  ctx.lineTo(7, -8);
  ctx.lineTo(-7, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Piercing Sovereign Eyes
  ctx.fillStyle = col(unit.charging ? '#facc15' : secCol);
  ctx.beginPath();
  ctx.moveTo(-3.5, -16);
  ctx.lineTo(0.8, -14.5);
  ctx.lineTo(-3, -13.5);
  ctx.closePath();
  ctx.moveTo(6.8, -16);
  ctx.lineTo(2.8, -14.5);
  ctx.lineTo(6.5, -13.5);
  ctx.closePath();
  ctx.fill();

  // Imposing Floating Sovereign Crown above head
  const crownHover = Math.sin(time * 4.2) * 1.6;
  ctx.save();
  ctx.translate(0, -29 + crownHover);
  ctx.fillStyle = col('#facc15');
  ctx.strokeStyle = col(INK);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, 2);
  ctx.lineTo(-12, -6);
  ctx.lineTo(-5, -1.5);
  ctx.lineTo(0, -9.5);
  ctx.lineTo(5, -1.5);
  ctx.lineTo(12, -6);
  ctx.lineTo(10, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = mainCol;
    drawDiamond(ctx, 0, -3.5, 2.4, 3.2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Combat Visual Feedback Overlays (Charging, Shield, Taunt, Prime)
// ---------------------------------------------------------------------------
function drawChargingOverlay(ctx, time, isBoss) {
  const r = isBoss ? 34 : 27;
  const pulse = 0.85 + Math.sin(time * 16) * 0.15;

  ctx.save();
  // Dramatic golden-violet crackling energy glow
  const g = ctx.createRadialGradient(0, -4, 4, 0, -4, r * 1.25 * pulse);
  g.addColorStop(0, 'rgba(250, 204, 21, 0.35)');
  g.addColorStop(0.55, 'rgba(192, 132, 252, 0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -4, r * 1.25 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Outer rotating violet-gold crackling ring
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -4, r * pulse, 0, Math.PI * 2);
  ctx.stroke();

  // Jagged lightning arcs snapping around unit
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const a = time * 5.2 + (i * Math.PI * 2) / 6;
    const x1 = Math.cos(a) * (r * 0.72);
    const y1 = -4 + Math.sin(a) * (r * 0.72);
    const xm = Math.cos(a + 0.18) * (r * 1.15);
    const ym = -4 + Math.sin(a + 0.18) * (r * 1.15);
    const x2 = Math.cos(a + 0.38) * (r * 0.88);
    const y2 = -4 + Math.sin(a + 0.38) * (r * 0.88);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(xm, ym);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStatusOverlays(ctx, unit, time, flash, dir = 1) {
  if (flash) return;

  // Translucent defensive shield arc when shielded (glowing cyan/ice-blue matching Shield bar)
  if (unit.shield > 0) {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.30)';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(0, -2, 24, -Math.PI * 0.36, Math.PI * 0.36);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.82)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, -2, 24, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = '#bae6fd';
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -2, 22.8, -Math.PI * 0.28, Math.PI * 0.28);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle orbiting prime droplets/sparks when primed
  if (unit.prime) {
    const primeCol =
      unit.prime === 'soaked' ? '#38bdf8' :
      unit.prime === 'scorched' ? '#fb923c' :
      unit.prime === 'gale' ? '#34d399' :
      unit.prime === 'earthed' ? '#f59e0b' : '#e879f9';
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const a = time * 4.4 + i * Math.PI;
      const px = Math.cos(a) * 19;
      const py = Math.sin(a) * 6 + 6;
      ctx.fillStyle = primeCol;
      ctx.beginPath();
      ctx.arc(px, py, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Subtle golden Taunt beacon above shoulder
  if (unit.tauntT > 0) {
    const p = 0.65 + Math.sin(time * 7) * 0.35;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 19, 21, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Public Export 1: drawCharacterBody
// ---------------------------------------------------------------------------
export function drawCharacterBody(ctx, x, y, unit = {}, scale = 1, facingRight = true, time = 0, opts = {}) {
  const elKey = unit.element && ELEMENTS[unit.element] ? unit.element : 'aether';
  const el = ELEMENTS[elKey];
  const acc = ELEMENT_ACCENTS[elKey] || ELEMENT_ACCENTS.aether;
  const tier = Math.max(1, Math.min(5, unit.tier || 1));
  const dir = facingRight ? 1 : -1;
  const flash = (unit.hitFlash || 0) > 0.25;
  const moving = !!opts.moving;
  const walkPhase = opts.walkPhase ?? time * 10;
  const isPortrait = !!opts.isPortrait;
  const phaseOffset = (unit.slot || 0) * 1.45;
  const isEnemy = unit.side === 'enemy' || !!unit.isBoss;

  const idleBob = isPortrait ? 0 : Math.sin(time * 3.1 + phaseOffset) * 1.7;
  const walkBob = moving ? -Math.abs(Math.sin(walkPhase)) * 3.2 : 0;
  const breathScaleY = isPortrait ? 1 : 1 + Math.sin(time * 3.1 + phaseOffset) * 0.018;
  const lean = moving ? 0.06 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Grounded contact shadow ellipse underneath (omitted in portrait mode)
  if (!isPortrait) {
    const shadowW = (unit.isBoss ? 27 : 20) * (moving ? 0.94 : 1);
    const sg = ctx.createRadialGradient(0, 21, 2, 0, 21, shadowW);
    sg.addColorStop(0, 'rgba(2, 6, 23, 0.52)');
    sg.addColorStop(0.7, 'rgba(2, 6, 23, 0.25)');
    sg.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 21, shadowW, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Charging crackling energy aura (behind body)
  if (unit.charging) {
    drawChargingOverlay(ctx, time, !!unit.isBoss);
  }

  // Apply gentle idle/stride motion
  ctx.translate(0, idleBob + walkBob);

  if (isEnemy) {
    const info = classifyEnemy(unit);
    ctx.save();
    ctx.scale(dir, breathScaleY);
    if (info.kind === 'boss') {
      drawBossMonster(ctx, unit, el, acc, info, time, flash);
    } else if (info.kind === 'golem') {
      drawGolemMonster(ctx, el, acc, info, time, flash);
    } else if (info.kind === 'beast') {
      drawBeastMonster(ctx, el, acc, info, time, flash);
    } else if (info.kind === 'spirit') {
      drawSpiritMonster(ctx, el, acc, info, time, flash);
    } else if (info.kind === 'knight') {
      drawKnightMonster(ctx, el, acc, info, time, flash);
    } else {
      drawArchonMonster(ctx, el, acc, info, time, flash);
    }
    ctx.restore();
  } else {
    const style = resolveHeroStyle(unit);

    // Back-layer Tier 3-5 Aura, Wings, Halo & Back-half Apex Motes
    drawBackTierEffects(ctx, tier, elKey, time, flash);

    // Directional Hero Body
    ctx.save();
    ctx.scale(dir, breathScaleY);
    if (lean) ctx.rotate(lean);

    drawHeroBackLayer(ctx, style, tier, elKey, time, phaseOffset, moving, walkPhase, flash);
    drawHeroLegs(ctx, style, moving, walkPhase, flash);
    drawHeroTorso(ctx, style, tier, time, flash);
    drawHeroHead(ctx, style, tier, time, flash);
    drawHeroWeapons(ctx, style, tier, elKey, time, flash);
    ctx.restore();

    // Front-layer Tier 5 Orbiting Star Motes & Sparkles
    drawFrontTierEffects(ctx, tier, elKey, time, flash);
  }

  // Status feedback (Shield, Prime, Taunt)
  if (!isPortrait) {
    drawStatusOverlays(ctx, unit, time, flash, dir);
  }

  // Crisp flash gleam ring on hitFlash
  if (flash) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, -4, 24, 0, Math.PI * 2);
    ctx.stroke();
  }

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
  const isKnownHero = Boolean(HERO_STYLES[lookupHeroKey]);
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

function computePortraitFraming(unitProxy, size, isEnemy, clampedTier) {
  if (!isEnemy) {
    // Generous top headroom so tall helms, horns, and Tier 4-5 halos never clip
    const tierMul = clampedTier >= 5 ? 0.88 : clampedTier >= 4 ? 0.91 : 0.94;
    return {
      anchorX: size * 0.48,
      anchorY: size * 0.75,
      spriteScale: (size / 54) * tierMul,
      facingRight: true,
    };
  }

  const info = classifyEnemy(unitProxy);
  if (info.kind === 'boss') {
    return {
      anchorX: size * 0.50,
      anchorY: size * 0.62,
      spriteScale: size / 76,
      facingRight: false,
    };
  }
  if (info.kind === 'golem') {
    return {
      anchorX: size * 0.50,
      anchorY: size * 0.56,
      spriteScale: size / 62,
      facingRight: false,
    };
  }
  if (info.kind === 'beast') {
    return {
      anchorX: size * 0.50,
      anchorY: size * 0.56,
      spriteScale: size / 58,
      facingRight: false,
    };
  }
  if (info.kind === 'spirit') {
    return {
      anchorX: size * 0.50,
      anchorY: size * 0.60,
      spriteScale: size / 56,
      facingRight: false,
    };
  }
  if (info.kind === 'knight') {
    return {
      anchorX: size * 0.55,
      anchorY: size * 0.61,
      spriteScale: size / 64,
      facingRight: false,
    };
  }
  // Archon / caster foes
  return {
    anchorX: size * 0.52,
    anchorY: size * 0.64,
    spriteScale: size / 58,
    facingRight: false,
  };
}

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

  ctx.save();
  ctx.scale(dpr, dpr);

  const el = ELEMENTS[meta.elKey];
  const acc = ELEMENT_ACCENTS[meta.elKey] || ELEMENT_ACCENTS.aether;

  // 1. Portrait Backdrop
  if (meta.silhouette) {
    // Sleek dark midnight-indigo gradient backdrop for locked roster heroes
    const bg = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.05, size * 0.5, size * 0.52, size * 0.72);
    bg.addColorStop(0, '#1e1b4b');
    bg.addColorStop(0.55, '#0f172a');
    bg.addColorStop(1, '#060913');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle muted arcane watermark ring
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = acc.mid;
    ctx.lineWidth = Math.max(0.9, size * 0.015);
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.48, size * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else {
    // Radial elemental portrait backdrop
    const bg = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.06, size * 0.5, size * 0.5, size * 0.68);
    bg.addColorStop(0, el.dark);
    bg.addColorStop(0.6, meta.isBoss ? '#22142c' : '#172036');
    bg.addColorStop(1, '#0b1120');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle arcane geometric ring watermark
    ctx.strokeStyle = meta.isBoss ? 'rgba(250, 204, 21, 0.46)' : acc.glow;
    ctx.lineWidth = Math.max(1, size * 0.018);
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.46, size * 0.36, 0, Math.PI * 2);
    ctx.stroke();

    if (meta.isBoss) {
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.36)';
      ctx.lineWidth = Math.max(0.9, size * 0.014);
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.46, size * 0.43, 0, Math.PI * 2);
      ctx.stroke();
    } else if (!meta.isEnemy && meta.clampedTier >= 3) {
      ctx.strokeStyle = meta.clampedTier >= 5 ? 'rgba(250, 204, 21, 0.48)' : 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = Math.max(0.8, size * 0.014);
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.46, size * 0.42, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 2. Character / Enemy / Boss Proxy & Framing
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
  const framing = computePortraitFraming(unitProxy, size, meta.isEnemy, unitProxy.tier);

  if (meta.silhouette) {
    // Render sprite onto isolated offscreen canvas so source-atop silhouettes ONLY the hero
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = size * dpr;
    spriteCanvas.height = size * dpr;
    const sctx = spriteCanvas.getContext('2d');
    if (sctx) {
      sctx.save();
      sctx.scale(dpr, dpr);
      drawCharacterBody(
        sctx,
        framing.anchorX,
        framing.anchorY,
        unitProxy,
        framing.spriteScale,
        framing.facingRight,
        0.7,
        { isPortrait: true, moving: false }
      );
      sctx.globalCompositeOperation = 'source-atop';
      sctx.fillStyle = '#1e293b';
      sctx.fillRect(0, 0, size, size);
      sctx.restore();

      // Composite silhouette with subtle elemental rim glow onto main portrait canvas
      ctx.save();
      ctx.shadowColor = acc.mid;
      ctx.shadowBlur = Math.max(4, size * 0.12);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.drawImage(spriteCanvas, 0, 0, size, size);
      ctx.shadowBlur = 0;
      ctx.drawImage(spriteCanvas, 0, 0, size, size);
      ctx.restore();
    }
  } else {
    drawCharacterBody(
      ctx,
      framing.anchorX,
      framing.anchorY,
      unitProxy,
      framing.spriteScale,
      framing.facingRight,
      0.7,
      { isPortrait: true, moving: false }
    );
  }

  // 3. Subtle inner vignette & tier accent corner glow
  const vig = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.34, size * 0.5, size * 0.5, size * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, meta.silhouette ? 'rgba(2, 6, 23, 0.65)' : 'rgba(2, 6, 23, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);

  if (!meta.silhouette && !meta.isEnemy && meta.clampedTier >= 4) {
    ctx.fillStyle = meta.clampedTier >= 5 ? '#fef08a' : acc.bright;
    drawFourPointStar(ctx, size * 0.85, size * 0.15, size * 0.075, size * 0.028);
    ctx.fill();
  }

  ctx.restore();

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
