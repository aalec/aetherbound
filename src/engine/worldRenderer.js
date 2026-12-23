import { CHAR_BY_ID } from '../data/characters.js';
import { ELEMENTS } from '../data/elements.js';
import { MATERIALS } from '../data/items.js';
import { BIOMES, CHESTS, ENEMY_SQUADS, MATERIAL_NODES, PROPS, TOWN, WORLD_H, WORLD_W } from '../data/world.js';
import { drawCharacterBody } from './battleRenderer.js';

export class WorldRenderer {
  constructor() {
    this.camX = 0;
    this.camY = 0;
  }

  getBiomeAt(x, y) {
    for (let i = BIOMES.length - 1; i >= 0; i--) {
      const b = BIOMES[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return BIOMES[0];
  }

  screenToWorld(sx, sy, viewW, viewH) {
    return {
      x: sx + this.camX,
      y: sy + this.camY,
    };
  }

  render(ctx, state, viewW, viewH, time, moveTarget, nearbyPrompt) {
    // Smooth camera centered on player, clamped to world bounds
    const targetCamX = Math.max(0, Math.min(WORLD_W - viewW, state.player.x - viewW / 2));
    const targetCamY = Math.max(0, Math.min(WORLD_H - viewH, state.player.y - viewH / 2));
    this.camX = targetCamX;
    this.camY = targetCamY;

    ctx.save();
    ctx.translate(-this.camX, -this.camY);

    // Base fill
    ctx.fillStyle = '#1e3529';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Biomes
    for (const b of BIOMES) {
      ctx.fillStyle = b.ground;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      // Subtle textured patches
      ctx.fillStyle = b.accent;
      for (let gx = b.x + 40; gx < b.x + b.w - 40; gx += 180) {
        for (let gy = b.y + 40; gy < b.y + b.h - 40; gy += 160) {
          ctx.beginPath();
          ctx.ellipse(gx + ((gy * 17) % 60), gy, 42, 18, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Subtle biome label watermark
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(b.name.toUpperCase(), b.x + 28, b.y + 42);
    }

    // Roads, rivers, bridges
    for (const p of PROPS) {
      if (p.type === 'road') {
        ctx.fillStyle = '#a78a5b';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 12);
        ctx.fill();
      }
    }
    for (const p of PROPS) {
      if (p.type === 'river') {
        ctx.fillStyle = '#1d6fa5';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
        const off = (time * 34) % 72;
        for (let ry = -72; ry < p.h; ry += 72) {
          ctx.fillRect(p.x + 20, ry + off, 36, 5);
          ctx.fillRect(p.x + 56, ry + off + 30, 32, 4);
        }
      }
    }
    for (const p of PROPS) {
      if (p.type === 'bridge') {
        ctx.fillStyle = '#7c4a26';
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.strokeStyle = '#4a2b14';
        ctx.lineWidth = 3;
        for (let bx = p.x + 12; bx < p.x + p.w - 8; bx += 18) {
          ctx.beginPath();
          ctx.moveTo(bx, p.y);
          ctx.lineTo(bx, p.y + p.h);
          ctx.stroke();
        }
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      }
    }

    // Hearthhaven Town Hub
    this.drawTown(ctx, time);

    // Decorative props
    for (const p of PROPS) {
      if (p.type === 'tree') {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 18, p.r, p.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#183f2a';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#266140';
        ctx.beginPath(); ctx.arc(p.x - 5, p.y - 6, p.r * 0.72, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'rock') {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, p.r, p.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6c6359';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8b8175';
        ctx.beginPath(); ctx.arc(p.x - 6, p.y - 6, p.r * 0.65, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'lava_pool') {
        const pulse = 1 + Math.sin(time * 2.5 + p.x) * 0.04;
        ctx.fillStyle = '#ea580c';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * pulse, p.r * 0.68 * pulse, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.ellipse(p.x - 8, p.y - 4, p.r * 0.48, p.r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'pillar') {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(p.x + 8, p.y + 14, p.r, p.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#524975';
        ctx.beginPath(); ctx.roundRect(p.x - 14, p.y - 34, 28, 48, 5); ctx.fill();
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Gatherable Material Nodes
    for (const node of MATERIAL_NODES) {
      if (state.gatheredNodes[node.id]) continue;
      const mat = MATERIALS[node.mat];
      const pulse = 0.82 + Math.sin(time * 4 + node.x) * 0.18;
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath(); ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = mat.color;
      ctx.globalAlpha = 0.24 * pulse;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      // Crystal cluster
      ctx.fillStyle = mat.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(11, 2);
      ctx.lineTo(0, 11);
      ctx.lineTo(-11, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(mat.name, 0, 25);
      ctx.restore();
    }

    // Treasure Chests
    for (const ch of CHESTS) {
      const opened = !!state.openedChests[ch.id];
      ctx.save();
      ctx.translate(ch.x, ch.y);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.ellipse(0, 12, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = opened ? '#475569' : '#b45309';
      ctx.beginPath(); ctx.roundRect(-15, -10, 30, 22, 4); ctx.fill();
      ctx.strokeStyle = opened ? '#94a3b8' : '#facc15';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = opened ? '#94a3b8' : '#fde047';
      ctx.fillRect(-3, -2, 6, 6);
      if (!opened) {
        ctx.fillStyle = '#fef08a';
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CHEST', 0, -16);
      }
      ctx.restore();
    }

    // Visible Enemy Squads (NO tall grass!)
    for (const sq of ENEMY_SQUADS) {
      const cooling = !!state.cooldownEnemies[sq.id];
      if (cooling) {
        // Defeated marker (respawns on Town Rest!)
        ctx.fillStyle = 'rgba(15,23,42,0.45)';
        ctx.beginPath(); ctx.arc(sq.x, sq.y, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(148,163,184,0.65)';
        ctx.font = '700 9.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CLEARED', sq.x, sq.y + 3);
        continue;
      }

      const lead = sq.units.find(u => u.isBoss) || sq.units[0];
      const scale = sq.boss ? 1.15 : sq.elite ? 1.0 : 0.85;
      const el = ELEMENTS[lead.element] || ELEMENTS.aether;

      // Danger aura ring
      ctx.strokeStyle = sq.boss ? '#e879f9' : '#f43f5e';
      ctx.lineWidth = sq.boss ? 2.8 : 2;
      ctx.beginPath();
      ctx.ellipse(sq.x, sq.y + 18 * scale, 28 * scale, 10 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawCharacterBody(ctx, sq.x, sq.y, {
        element: lead.element,
        shape: lead.element === 'earth' ? 'bulwark' : lead.element === 'fire' ? 'flame' : lead.element === 'wind' ? 'winged' : lead.element === 'prism' ? 'prism' : 'mystic',
        tier: sq.tier,
        slot: 1,
        hitFlash: 0,
      }, scale, false, time);

      // Squad overhead badge (Name + Tier + Level + Element dots)
      const badgeW = 132;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(sq.x - badgeW / 2, sq.y - 54 * scale, badgeW, 30, 6);
      ctx.fill();
      ctx.strokeStyle = sq.boss ? '#e879f9' : el.color;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = sq.boss ? '#f5d0fe' : '#f8fafc';
      ctx.font = '800 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sq.name.slice(0, 19), sq.x, sq.y - 40 * scale);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 9.5px system-ui, sans-serif';
      ctx.fillText(`Tier ${sq.tier} · Lv.${sq.level} · ${sq.units.length}v5`, sq.x, sq.y - 28 * scale);
    }

    // Tap/Click waypoint target
    if (moveTarget) {
      const r = 10 + Math.sin(time * 8) * 3;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(moveTarget.x, moveTarget.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player + trailing lead character sprite!
    const leadId = state.party.front[0] || state.party.back[0] || 'bram';
    const leadDef = CHAR_BY_ID[leadId];
    const leadInst = state.roster[leadId];
    const px = state.player.x;
    const py = state.player.y;

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(px, py + 18, 18, 7, 0, 0, Math.PI * 2); ctx.fill();

    // Subtle player indicator ring
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(px, py + 18, 24, 9, 0, 0, Math.PI * 2); ctx.stroke();

    drawCharacterBody(ctx, px, py - 2, {
      element: leadDef.element,
      shape: leadDef.shape,
      tier: leadInst.tier,
      slot: 0,
      hitFlash: 0,
    }, 0.9, state.player.facing >= 0, time);

    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.beginPath(); ctx.roundRect(px - 28, py - 46, 56, 16, 4); ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SQUAD', px, py - 34.5);

    ctx.restore();

    // Mini-map (top-right inside canvas)
    this.drawMinimap(ctx, state, viewW, viewH);

    // Contextual action pill near bottom of canvas
    if (nearbyPrompt) {
      ctx.save();
      ctx.font = '800 12.5px system-ui, sans-serif';
      const tw = ctx.measureText(nearbyPrompt).width;
      const bw = tw + 30;
      const bx = (viewW - bw) / 2;
      const by = viewH - 46;
      ctx.fillStyle = 'rgba(15,23,42,0.92)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, 32, 999); ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.fillText(nearbyPrompt, viewW / 2, by + 20);
      ctx.restore();
    }
  }

  drawTown(ctx, time) {
    const { x, y, radius } = TOWN;
    // Cobblestone plaza
    ctx.fillStyle = '#475569';
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner warm plaza ring
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(x, y, radius * 0.72, 0, Math.PI * 2); ctx.fill();

    // Cozy town roofs (Inn, Market, Quest Hall)
    const buildings = [
      { dx: -56, dy: -46, w: 54, h: 40, roof: '#b45309', label: 'INN' },
      { dx: 12,  dy: -54, w: 58, h: 42, roof: '#0284c7', label: 'SHOP' },
      { dx: -44, dy: 24,  w: 64, h: 42, roof: '#7c3aed', label: 'QUESTS' },
    ];
    for (const b of buildings) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.roundRect(x + b.dx, y + b.dy + 12, b.w, b.h - 10, 4); ctx.fill();
      ctx.fillStyle = b.roof;
      ctx.beginPath(); ctx.roundRect(x + b.dx - 4, y + b.dy, b.w + 8, 22, 6); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, x + b.dx + b.w / 2, y + b.dy + 14);
    }

    // Glowing town fountain in center
    const glow = ctx.createRadialGradient(x + 26, y + 28, 3, x + 26, y + 28, 26);
    glow.addColorStop(0, 'rgba(56,189,248,0.85)');
    glow.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x + 26, y + 28, 26, 0, Math.PI * 2); ctx.fill();

    // Town banner
    const bob = Math.sin(time * 2.5) * 2;
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.beginPath(); ctx.roundRect(x - 86, y - radius - 26 + bob, 172, 24, 999); ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HEARTHHAVEN TOWN', x, y - radius - 10 + bob);
  }

  drawMinimap(ctx, state, viewW, viewH) {
    const mw = Math.min(138, viewW * 0.24);
    const mh = mw * (WORLD_H / WORLD_W);
    const mx = viewW - mw - 12;
    const my = 12;
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath(); ctx.roundRect(mx - 4, my - 4, mw + 8, mh + 8, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    for (const b of BIOMES) {
      ctx.fillStyle = b.ground;
      ctx.fillRect(mx + b.x * sx, my + b.y * sy, b.w * sx, b.h * sy);
    }

    // Town dot
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(mx + TOWN.x * sx, my + TOWN.y * sy, 4, 0, Math.PI * 2); ctx.fill();

    // Enemy dots
    for (const sq of ENEMY_SQUADS) {
      if (state.cooldownEnemies[sq.id]) continue;
      ctx.fillStyle = sq.boss ? '#e879f9' : '#f43f5e';
      ctx.beginPath(); ctx.arc(mx + sq.x * sx, my + sq.y * sy, sq.boss ? 3.5 : 2.3, 0, Math.PI * 2); ctx.fill();
    }

    // Player dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(mx + state.player.x * sx, my + state.player.y * sy, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
