import { ELEMENTS, getElementMultiplier, resolveReaction } from '../data/elements.js';
import { SKILLS } from '../data/skills.js';

const BIOME_PALETTES = {
  meadow: { skyTop: '#131d38', skyBot: '#294366', gTop: '#2a5440', gBot: '#19352c' },
  quarry: { skyTop: '#1f1b19', skyBot: '#473c33', gTop: '#564c40', gBot: '#332d26' },
  gale:   { skyTop: '#0f2532', skyBot: '#21545c', gTop: '#26524c', gBot: '#173330' },
  river:  { skyTop: '#10203a', skyBot: '#1d496e', gTop: '#225263', gBot: '#143340' },
  ember:  { skyTop: '#241115', skyBot: '#57241e', gTop: '#4e2922', gBot: '#2c1512' },
  ruins:  { skyTop: '#151029', skyBot: '#312357', gTop: '#2f274a', gBot: '#1a152e' },
};

/**
 * Draws an elemental character silhouette with visual evolution across Tiers 1..5!
 */
export function drawCharacterBody(ctx, x, y, unit, scale, facingRight, time) {
  const el = ELEMENTS[unit.element] || ELEMENTS.aether;
  const tier = unit.tier || 1;
  const dir = facingRight ? 1 : -1;
  const bob = Math.sin(time * 3.2 + (unit.slot || 0) * 1.4) * 2.2 * scale;

  ctx.save();
  ctx.translate(x, y + bob);

  // Tier 3+ radiant aura
  if (tier >= 3) {
    const rad = (30 + tier * 4) * scale;
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, rad);
    g.addColorStop(0, el.bg.replace('0.18', '0.42').replace('0.22', '0.48'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tier 4+ floating mantle wings / crescent behind body
  if (tier >= 4) {
    ctx.strokeStyle = el.color;
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.arc(0, -4 * scale, 25 * scale, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
  }

  // Tier 5 orbiting elemental motes
  if (tier >= 5) {
    for (let i = 0; i < 3; i++) {
      const a = time * 2.6 + (i * Math.PI * 2) / 3;
      const mx = Math.cos(a) * 29 * scale;
      const my = Math.sin(a) * 14 * scale - 6 * scale;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(mx, my, 3.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hit flash override
  ctx.fillStyle = unit.hitFlash > 0.25 ? '#ffffff' : el.dark;
  ctx.strokeStyle = unit.hitFlash > 0.25 ? '#ffffff' : el.color;
  ctx.lineWidth = (2.2 + (tier - 1) * 0.3) * scale;

  const shape = unit.shape || 'mystic';
  if (shape === 'bulwark') {
    ctx.beginPath();
    ctx.roundRect(-16 * scale, -14 * scale, 32 * scale, 32 * scale, 8 * scale);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = el.color;
    ctx.beginPath();
    ctx.roundRect(dir * 9 * scale - 5 * scale, -7 * scale, 11 * scale, 22 * scale, 4 * scale);
    ctx.fill();
  } else if (shape === 'flame') {
    ctx.beginPath();
    ctx.moveTo(0, -29 * scale);
    ctx.lineTo(14 * scale, -6 * scale);
    ctx.lineTo(11 * scale, 18 * scale);
    ctx.lineTo(-11 * scale, 18 * scale);
    ctx.lineTo(-14 * scale, -6 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -3 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'winged') {
    ctx.beginPath();
    ctx.moveTo(-22 * scale * dir, -12 * scale);
    ctx.lineTo(0, -24 * scale);
    ctx.lineTo(16 * scale * dir, 0);
    ctx.lineTo(7 * scale * dir, 18 * scale);
    ctx.lineTo(-10 * scale * dir, 15 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (shape === 'lancer') {
    ctx.beginPath();
    ctx.moveTo(0, -24 * scale);
    ctx.lineTo(14 * scale, 2 * scale);
    ctx.lineTo(9 * scale, 19 * scale);
    ctx.lineTo(-9 * scale, 19 * scale);
    ctx.lineTo(-14 * scale, 2 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Spear line
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.moveTo(-14 * scale * dir, 8 * scale);
    ctx.lineTo(22 * scale * dir, -12 * scale);
    ctx.stroke();
  } else if (shape === 'prism') {
    // Faceted prism diamond
    ctx.beginPath();
    ctx.moveTo(0, -29 * scale);
    ctx.lineTo(17 * scale, -2 * scale);
    ctx.lineTo(0, 21 * scale);
    ctx.lineTo(-17 * scale, -2 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.moveTo(0, -24 * scale);
    ctx.lineTo(0, 16 * scale);
    ctx.moveTo(-12 * scale, -2 * scale);
    ctx.lineTo(12 * scale, -2 * scale);
    ctx.stroke();
  } else if (shape === 'aether') {
    // Haloed symmetrical orb/monk
    ctx.beginPath();
    ctx.arc(0, -4 * scale, 15 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.ellipse(0, -4 * scale, 22 * scale, 7 * scale, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Mystic cloak + orb
    ctx.beginPath();
    ctx.arc(0, -11 * scale, 11 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12 * scale, 0);
    ctx.lineTo(12 * scale, 0);
    ctx.lineTo(15 * scale, 19 * scale);
    ctx.lineTo(-15 * scale, 19 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Eyes
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(dir * 3.5 * scale, -11 * scale, 4.2 * scale, 3 * scale);

  // Tier 2+ Shoulder / Crown Crest
  if (tier >= 2) {
    ctx.fillStyle = tier >= 5 ? '#facc15' : el.color;
    ctx.beginPath();
    ctx.moveTo(0, -33 * scale);
    ctx.lineTo(5 * scale, -26 * scale);
    ctx.lineTo(-5 * scale, -26 * scale);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export class BattleRenderer {
  constructor() {
    this.unitRects = {}; // uid -> { x, y, r } in logical 1120x580 space for hit-testing
    this.hoveredUid = null;
  }

  getUnitPositions(battle, W, H) {
    const pos = {};
    const backY = [196, 336, 476];
    const backXOff = [0, 34, 0];

    battle.allies.forEach(u => {
      const lungeX = u.lunge * 28;
      if (u.row === 'front') {
        pos[u.uid] = { x: 392 + lungeX, y: 266 + u.slot * 144 };
      } else {
        pos[u.uid] = { x: 152 + backXOff[u.slot] + lungeX, y: backY[u.slot] };
      }
    });

    battle.enemies.forEach(u => {
      const lungeX = -u.lunge * 28;
      if (u.row === 'front') {
        pos[u.uid] = { x: W - 392 + lungeX, y: 266 + u.slot * 144 };
      } else {
        pos[u.uid] = { x: W - 152 - backXOff[u.slot] + lungeX, y: backY[u.slot] };
      }
    });

    return pos;
  }

  hitTest(logicalX, logicalY) {
    for (const [uid, rect] of Object.entries(this.unitRects)) {
      const dx = logicalX - rect.x;
      const dy = logicalY - rect.y;
      if (dx * dx + dy * dy <= rect.r * rect.r) return uid;
    }
    return null;
  }

  render(ctx, battle, W, H, time) {
    const pal = BIOME_PALETTES[battle.squadDef.biome] || BIOME_PALETTES.meadow;
    ctx.save();

    // Screen shake
    if (battle.shake > 0) {
      const amp = battle.shake * 14;
      ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
    }

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.42);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Distant ridge silhouette
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.36);
    ctx.lineTo(170, H * 0.19);
    ctx.lineTo(360, H * 0.33);
    ctx.lineTo(590, H * 0.17);
    ctx.lineTo(840, H * 0.32);
    ctx.lineTo(1010, H * 0.21);
    ctx.lineTo(W, H * 0.34);
    ctx.lineTo(W, H * 0.44);
    ctx.lineTo(0, H * 0.44);
    ctx.closePath();
    ctx.fill();

    // Ground arena
    const ground = ctx.createLinearGradient(0, H * 0.34, 0, H);
    ground.addColorStop(0, pal.gTop);
    ground.addColorStop(1, pal.gBot);
    ctx.fillStyle = ground;
    ctx.fillRect(0, H * 0.34, W, H * 0.66);

    // Front / Back lane dividers
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.setLineDash([7, 7]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(286, H * 0.36); ctx.lineTo(286, H * 0.94); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W / 2, H * 0.35); ctx.lineTo(W / 2, H * 0.95); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - 286, H * 0.36); ctx.lineTo(W - 286, H * 0.94); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(226,232,240,0.45)';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ALLY BACK (3)', 160, H - 12);
    ctx.fillText('ALLY FRONT (2)', 395, H - 12);
    ctx.fillText('ENEMY FRONT (2)', W - 395, H - 12);
    ctx.fillText('ENEMY BACK (3)', W - 160, H - 12);

    const pos = this.getUnitPositions(battle, W, H);
    this.unitRects = {};

    // Valid target & hover preview calculation
    const isPicking = battle.phase === 'player_pick' && battle.activeUnit && battle.selectedSkillId;
    const validTargets = isPicking ? battle.getValidTargets(battle.activeUnit, battle.selectedSkillId) : [];
    const validSet = new Set(validTargets.map(u => u.uid));
    const sk = isPicking ? SKILLS[battle.selectedSkillId] : null;

    let previewSet = new Set();
    if (isPicking && sk) {
      let primary = null;
      if (sk.targetType === 'self' || sk.targetType === 'ally_all') primary = battle.activeUnit;
      else if (sk.targetType === 'enemy_all') primary = validTargets[0];
      else if (this.hoveredUid && validSet.has(this.hoveredUid)) {
        primary = battle.allUnits.find(u => u.uid === this.hoveredUid);
      }
      if (primary) {
        battle.resolveAffectedTargets(battle.activeUnit, battle.selectedSkillId, primary)
          .forEach(u => previewSet.add(u.uid));
      }
    }

    // Draw aiming arcs when previewing targets
    if (isPicking && previewSet.size > 0) {
      const src = pos[battle.activeUnit.uid];
      const arcColor = ELEMENTS[sk.element]?.color || '#facc15';
      for (const uid of previewSet) {
        const dst = pos[uid];
        if (!src || !dst || uid === battle.activeUnit.uid) continue;
        ctx.save();
        ctx.strokeStyle = arcColor;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(src.x, src.y - 8);
        ctx.quadraticCurveTo((src.x + dst.x) / 2, Math.min(src.y, dst.y) - 65, dst.x, dst.y - 8);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Draw all living units (and subtle fallen markers)
    for (const u of battle.allUnits) {
      const p = pos[u.uid];
      if (!p) continue;
      if (u.hp <= 0) {
        ctx.fillStyle = 'rgba(15,23,42,0.45)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 18, 20, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(148,163,184,0.45)';
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('KO', p.x, p.y + 21);
        continue;
      }

      const scale = u.isBoss ? 1.24 : 1.0;
      this.unitRects[u.uid] = { x: p.x, y: p.y, r: 46 * scale };

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.44)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 22 * scale, 22 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Active / Targetable / Preview Ring
      const isActive = battle.activeUnit?.uid === u.uid;
      const isValid = validSet.has(u.uid);
      const isPreview = previewSet.has(u.uid);
      if (isPreview) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 22 * scale, 32 * scale, 12 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isValid) {
        const pulse = 0.55 + Math.sin(time * 6) * 0.35;
        ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 22 * scale, 29 * scale, 10.5 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isActive) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 22 * scale, 28 * scale, 10 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      drawCharacterBody(ctx, p.x, p.y, u, scale, u.side === 'ally', time);

      // Nameplate + HP + Shield bar
      const bw = 74;
      const bx = p.x - bw / 2;
      const by = p.y - 44 * scale;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(bx - 5, by - 14, bw + 10, 25, 5);
      ctx.fill();

      // Element dot + Name + Tier
      const elColor = ELEMENTS[u.element]?.color || '#cbd5e1';
      ctx.fillStyle = elColor;
      ctx.beginPath();
      ctx.arc(bx + 1, by - 6, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 10.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      const title = u.tier > 1 ? `${u.name} T${u.tier}` : u.name;
      ctx.fillText(title.slice(0, 12), bx + 8, by - 2);

      // HP Track
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(bx, by + 2, bw, 5.5, 2.5);
      ctx.fill();
      const hpRatio = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = hpRatio > 0.45 ? '#22c55e' : hpRatio > 0.22 ? '#f59e0b' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(bx, by + 2, bw * hpRatio, 5.5, 2.5);
      ctx.fill();

      // Shield overlay bar
      if (u.shield > 0) {
        const shRatio = Math.min(1, u.shield / u.maxHp);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.roundRect(bx, by + 2, bw * shRatio, 2.5, 1.5);
        ctx.fill();
      }

      // Matchup hint badge when player is picking an attack skill
      if (isPicking && isValid && sk && u.side === 'enemy' && sk.power > 0) {
        const mult = getElementMultiplier(sk.element, u.element);
        const rx = resolveReaction(u.prime, sk.element);
        let hint = null;
        let hintCol = '#facc15';
        if (rx) { hint = rx.name; hintCol = rx.color; }
        else if (mult > 1.0) { hint = 'WEAK 1.5×'; hintCol = '#facc15'; }
        else if (mult < 1.0) { hint = 'RES 0.75×'; hintCol = '#94a3b8'; }
        if (hint) {
          ctx.fillStyle = 'rgba(15,23,42,0.92)';
          ctx.beginPath();
          ctx.roundRect(p.x - 36, by - 31, 72, 15, 4);
          ctx.fill();
          ctx.strokeStyle = hintCol;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = hintCol;
          ctx.font = '800 9px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(hint, p.x, by - 20.5);
        }
      }

      // Status tags below unit (Prime, Charging, Taunt, Burn)
      const tags = [];
      if (u.charging) tags.push({ txt: 'CHARGING!', col: '#ef4444' });
      if (u.prime) tags.push({ txt: u.prime.toUpperCase(), col: ELEMENTS[Object.keys(ELEMENTS).find(k => ELEMENTS[k].prime === u.prime)]?.color || '#38bdf8' });
      if (u.tauntT > 0) tags.push({ txt: 'TAUNT', col: '#f59e0b' });
      if (u.debuffs.burnT > 0) tags.push({ txt: 'BURN', col: '#fb923c' });
      if (u.debuffs.defT > 0) tags.push({ txt: '-DEF', col: '#d97706' });
      if (u.debuffs.spdT > 0) tags.push({ txt: '-SPD', col: '#2dd4bf' });
      if (u.buffs.atkT > 0) tags.push({ txt: '+ATK', col: '#38bdf8' });

      if (tags.length) {
        const shown = tags.slice(0, 2);
        const totalW = shown.length * 52 + (shown.length - 1) * 4;
        shown.forEach((tg, ti) => {
          const tx = p.x - totalW / 2 + ti * 56;
          const ty = p.y + 28 * scale;
          ctx.fillStyle = tg.col;
          ctx.beginPath();
          ctx.roundRect(tx, ty, 52, 14, 4);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.font = '800 8.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(tg.txt, tx + 26, ty + 10);
        });
      }
    }

    // Projectiles
    for (const fx of battle.fx) {
      if (fx.type !== 'projectile') continue;
      const a = pos[fx.fromUid];
      const b = pos[fx.toUid];
      if (!a || !b) continue;
      const k = Math.min(1, fx.t / fx.dur);
      const px = a.x + (b.x - a.x) * k;
      const py = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 38;
      ctx.fillStyle = fx.color;
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating numbers
    for (const fx of battle.fx) {
      if (fx.type !== 'floater') continue;
      const p = pos[fx.uid];
      if (!p) continue;
      const k = fx.t / fx.dur;
      const fy = p.y - 54 - k * 42;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.pow(k, 2));
      ctx.font = fx.big ? '900 16px system-ui, sans-serif' : '800 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(fx.text, p.x + fx.ox + 1.5, fy + 1.5);
      ctx.fillStyle = fx.color;
      ctx.fillText(fx.text, p.x + fx.ox, fy);
      ctx.restore();
    }

    // Top Turn Order Timeline
    this.drawTimeline(ctx, battle, W);

    // Event Banner
    if (battle.banner) {
      const b = battle.banner;
      ctx.save();
      ctx.font = '800 13px system-ui, sans-serif';
      const tw = ctx.measureText(b.text).width;
      const bw = Math.min(W - 40, tw + 30);
      const bx = (W - bw) / 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      ctx.roundRect(bx, 58, bw, 28, 999);
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = b.color;
      ctx.textAlign = 'center';
      ctx.fillText(b.text, W / 2, 76);
      ctx.restore();
    }

    ctx.restore();
  }

  drawTimeline(ctx, battle, W) {
    const queue = [battle.activeUnit, ...battle.getTurnPreview(6)].filter(Boolean).slice(0, 7);
    const barW = 550;
    const startX = (W - barW) / 2;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.beginPath();
    ctx.roundRect(startX, 12, barW, 38, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TURN ORDER', startX + 12, 35);

    queue.forEach((u, i) => {
      const px = startX + 98 + i * 63;
      const elColor = ELEMENTS[u.element]?.color || '#cbd5e1';
      ctx.fillStyle = i === 0 ? elColor : 'rgba(30,41,59,0.95)';
      ctx.beginPath();
      ctx.roundRect(px, 18, 56, 26, 6);
      ctx.fill();
      ctx.strokeStyle = u.side === 'ally' ? '#38bdf8' : '#f43f5e';
      ctx.lineWidth = i === 0 ? 2.2 : 1.2;
      ctx.stroke();

      ctx.fillStyle = i === 0 ? '#0f172a' : '#e2e8f0';
      ctx.font = '800 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(u.name.slice(0, 6).toUpperCase(), px + 28, 34);
    });
  }
}
