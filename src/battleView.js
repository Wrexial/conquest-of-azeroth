// Canvas presentation for a battle. Reads state from callbacks every frame and
// reports pointer input back to the app. No game rules live here.

import { TYPES, MAP_W, MAP_H, initialOf, STATUS_LABELS, THEMES } from './data.js';
import { portraitImage } from './portraits.js';

export const TILE = 64;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Small deterministic helpers
// ---------------------------------------------------------------------------
function hash(x, y, s = 0) {
  let h = (Math.imul(x + 17, 374761393) + Math.imul(y + 31, 668265263) + Math.imul(s + 7, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const target = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  r = Math.round(r + (target - r) * p);
  g = Math.round(g + (target - g) * p);
  b = Math.round(b + (target - b) * p);
  return `rgb(${r},${g},${b})`;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function shieldOf(u) {
  return u.statuses.reduce((n, s) => (s.kind === 'shield' ? n + s.amount : n), 0);
}

function themeFor(state) {
  return (state.stage && state.stage.theme && THEMES[state.stage.theme]) || THEMES.arena;
}

// Tiny elemental sigils drawn inside the type badge on each unit medallion.
export function drawTypeGlyph(ctx, type, cx, cy, r, color, bg = '#15100c') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.28);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (type === 'fire') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.05);
    ctx.bezierCurveTo(cx + r * 1.1, cy - r * 0.15, cx + r * 0.75, cy + r, cx, cy + r);
    ctx.bezierCurveTo(cx - r * 0.75, cy + r, cx - r * 1.1, cy - r * 0.15, cx, cy - r * 1.05);
    ctx.fill();
  } else if (type === 'frost') {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
  } else if (type === 'storm') {
    const p = [[0.25, -1.05], [-0.55, 0.12], [-0.05, 0.12], [-0.28, 1.05], [0.6, -0.2], [0.08, -0.2]];
    ctx.beginPath();
    p.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(cx + px * r, cy + py * r) : ctx.lineTo(cx + px * r, cy + py * r)));
    ctx.closePath();
    ctx.fill();
  } else if (type === 'iron') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (type === 'fel') {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * r * 0.6 - r * 0.25, cy - r * 0.95);
      ctx.lineTo(cx + i * r * 0.6 + r * 0.2, cy + r * 0.95);
      ctx.stroke();
    }
  } else if (type === 'shadow') {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx + r * 0.48, cy - r * 0.22, r * 0.86, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// BattleView
// ---------------------------------------------------------------------------
export class BattleView {
  constructor(canvas, { getState, getUi, onTileClick, onHover, onCancel }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.getState = getState;
    this.getUi = getUi;
    this.onTileClick = onTileClick;
    this.onHover = onHover;
    this.onCancel = onCancel;

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = MAP_W;
    this.h = MAP_H;
    this.resizeCanvas(this.getState());

    this.floaties = [];
    this.particles = [];
    this.trails = [];
    this.skillFx = [];
    this.deaths = [];
    this.lunges = new Map();
    this.visPos = new Map();
    this.lastFrame = 0;
    this.flashes = new Map();
    this.shakeUntil = 0;
    this.shakeMag = 0;
    this.running = false;
    this.raf = 0;
    this.lastHover = null;

    this.loop = this.loop.bind(this);
    this._onMove = (e) => {
      const t = this.tileFromEvent(e);
      const same = (!t && !this.lastHover)
        || (t && this.lastHover && t.x === this.lastHover.x && t.y === this.lastHover.y);
      if (same) return;
      this.lastHover = t;
      this.onHover(t);
    };
    this._onLeave = () => { this.lastHover = null; this.onHover(null); };
    this._onClick = (e) => {
      const t = this.tileFromEvent(e);
      if (t) this.onTileClick(t);
    };
    this._onContext = (e) => { e.preventDefault(); this.onCancel(); };
    this._onKey = (e) => { if (e.key === 'Escape') this.onCancel(); };

    canvas.addEventListener('mousemove', this._onMove);
    canvas.addEventListener('mouseleave', this._onLeave);
    canvas.addEventListener('click', this._onClick);
    canvas.addEventListener('contextmenu', this._onContext);
  }

  resizeCanvas(state) {
    const w = (state && state.w) || MAP_W;
    const h = (state && state.h) || MAP_H;
    if (this.w === w && this.h === h && this.canvas.width === w * TILE * this.dpr && this.canvas.height === h * TILE * this.dpr) return;
    this.w = w;
    this.h = h;
    this.canvas.width = w * TILE * this.dpr;
    this.canvas.height = h * TILE * this.dpr;
  }

  tileFromEvent(e) {
    const st = this.getState();
    const w = (st && st.w) || this.w;
    const h = (st && st.h) || this.h;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * w);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * h);
    if (x < 0 || x >= w || y < 0 || y >= h) return null;
    return { x, y };
  }

  start() {
    if (this.running) return;
    this.running = true;
    window.addEventListener('keydown', this._onKey);
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this._onKey);
  }

  destroy() {
    this.stop();
    this.canvas.removeEventListener('mousemove', this._onMove);
    this.canvas.removeEventListener('mouseleave', this._onLeave);
    this.canvas.removeEventListener('click', this._onClick);
    this.canvas.removeEventListener('contextmenu', this._onContext);
  }

  flash(uid) {
    if (!uid) return;
    this.flashes.set(uid, performance.now());
  }

  addEvents(events) {
    const now = performance.now();
    let n = 0;
    const burst = (cx, cy, color, count, speed = 55) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.8);
        this.particles.push({
          cx, cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18,
          life: 360 + Math.random() * 220, t0: now, size: 1.6 + Math.random() * 2.4, color,
        });
      }
    };
    const shake = (mag, ms = 160) => {
      this.shakeUntil = now + ms;
      this.shakeMag = Math.max(this.shakeMag || 0, mag);
    };
    for (const e of events) {
      if (typeof e.x !== 'number' || typeof e.y !== 'number') continue;
      const cx = (e.x + 0.5) * TILE + (n % 2 === 0 ? -6 : 6);
      const cy = (e.y + 0.5) * TILE;
      n += 1;
      if (e.type === 'skillfx') {
        this.skillFx.push({
          tiles: e.tiles || [],
          color: e.unitType && TYPES[e.unitType] ? TYPES[e.unitType].color : '#ffe9c2',
          t0: now,
        });
        continue;
      }
      if (e.type === 'damage') {
        burst(cx, cy, e.mult > 1 ? '255,190,90' : '255,230,200', e.mult > 1 ? 10 : 5);
        if (typeof e.toHp === 'number' && typeof e.amount === 'number' && e.amount > e.toHp) {
          burst(cx, cy, '143,227,255', 5, 45);
        }
        if (e.fromUid && typeof e.fromX === 'number' && typeof e.fromY === 'number') {
          const sx = Math.sign(e.x - e.fromX), sy = Math.sign(e.y - e.fromY);
          if (sx !== 0 || sy !== 0) this.lunges.set(e.fromUid, { dx: sx, dy: sy, t0: now });
        }
        if (e.mult > 1) shake(2.4, 150);
        if (e.fromUid && typeof e.fromX === 'number' && typeof e.fromY === 'number' && e.fromType) {
          this.trails.push({
            x1: (e.fromX + 0.5) * TILE, y1: (e.fromY + 0.5) * TILE - 3,
            x2: (e.x + 0.5) * TILE, y2: (e.y + 0.5) * TILE - 3,
            color: TYPES[e.fromType] ? TYPES[e.fromType].color : '#ffe9c2',
            strong: e.mult > 1, t0: now,
          });
        }
      } else if (e.type === 'heal') {
        burst(cx, cy, '143,224,143', 7, 38);
      } else if (e.type === 'kill') {
        burst(cx, cy, '255,130,110', 12, 75);
        this.deaths.push({
          bossId: e.bossId, x: e.x, y: e.y,
          color: e.unitType && TYPES[e.unitType] ? TYPES[e.unitType].color : '#ffe9c2',
          t0: now,
        });
        shake(2.2, 180);
      } else if (e.type === 'phase') {
        burst(cx, cy, '255,120,80', 22, 95);
        shake(4.2, 280);
      } else if (e.type === 'break' || e.type === 'crack') {
        burst(cx, cy, '216,199,168', 8, 50);
      } else if (e.type === 'revive') {
        burst(cx, cy, '255,226,138', 14, 60);
      } else if (e.type === 'recruit') {
        burst(cx, cy, '143,227,192', 12, 55);
      } else if (e.type === 'status' || e.type === 'slow' || e.type === 'burn' || e.type === 'hazard') {
        burst(cx, cy, '200,170,255', 4, 30);
      }
      const add = (text, color, size, dy = 0) => this.floaties.push({
        cx, cy: cy - 18 + dy, text, color, size, t0: now,
      });
      if (e.type === 'damage') {
        const color = e.mult > 1 ? '#ffb347' : e.mult < 1 ? '#a9c2d6' : '#ffe9c2';
        add(`-${e.amount}`, color, e.mult > 1 ? 25 : 20);
        if (e.amount > e.toHp) add(`shield ${e.amount - e.toHp}`, '#8fe3ff', 12, -18);
        this.flash(e.uid);
      } else if (e.type === 'heal') {
        add(`+${e.amount}`, '#8fe08f', 20);
        this.flash(e.uid);
      } else if (e.type === 'hazard') {
        add(`-${e.amount} lava`, '#ff8a3d', 16);
        this.flash(e.uid);
      } else if (e.type === 'slow') {
        add('SLOW', '#7fd8ff', 13, 16);
      } else if (e.type === 'burn') {
        add(`-${e.amount} burn`, '#ff8a3d', 17);
        this.flash(e.uid);
      } else if (e.type === 'status') {
        const colors = { burn: '#ff9a6a', silence: '#d9d2ff', vulnerable: '#ff8fa6', root: '#9be07a' };
        const label = (STATUS_LABELS[e.kind] || e.kind).toUpperCase();
        add(label, colors[e.kind] || '#f0d68a', 12, 18);
      } else if (e.type === 'push') {
        add('THROWN', '#cfe0ff', 12, -4);
      } else if (e.type === 'pull') {
        add('DRAGGED', '#cfe0ff', 12, -4);
      } else if (e.type === 'crack') {
        add(`-${e.amount} wall`, '#d8c7a8', 14, -2);
      } else if (e.type === 'break') {
        add('WALL BROKEN', '#ffd98a', 14, -2);
      } else if (e.type === 'recruit') {
        add('RECRUIT', '#8fe3c0', 13, 18);
      } else if (e.type === 'revive') {
        add(`+${e.amount} REVIVE`, '#ffe28a', 14, 12);
      } else if (e.type === 'phase') {
        add('PHASE 2', '#ff8a6a', 16, -4);
      } else if (e.type === 'cleanse') {
        add('CLEANSED', '#b6f2c4', 12, 14);
      } else if (e.type === 'buff') {
        add(e.text || 'BUFF', '#f0d68a', 14, -4);
        this.flash(e.uid);
      } else if (e.type === 'kill') {
        add('DOWN', '#ff6b5e', 15, 26);
      }
    }
  }

  // -------------------------------------------------------------------------
  loop(now) {
    if (!this.running) return;
    const state = this.getState();
    if (state) this.render(state, this.getUi() || {}, now);
    this.raf = requestAnimationFrame(this.loop);
  }

  render(state, ui, now) {
    const ctx = this.ctx;
    this.resizeCanvas(state);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, state.w * TILE, state.h * TILE);
    if (this.shakeUntil > now) {
      const k = Math.min(1, (this.shakeUntil - now) / 160);
      const m = (this.shakeMag || 0) * k;
      ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
    } else {
      this.shakeMag = 0;
    }

    this.updateVisualPositions(state, now);
    this.drawTerrain(state, now);
    this.drawAmbient(state, now);
    this.drawObjectives(state, now);
    this.drawHighlights(state, ui, now);
    this.drawSkillFx(now);
    this.drawUnits(state, ui, now);
    this.drawDeaths(now);
    this.drawTrails(now);
    this.drawParticles(now);
    this.drawFloaties(now);
    this.drawCursor(ui);
  }

  // Element-coloured flash over the tiles a Boss Skill covered.
  drawSkillFx(now) {
    if (!this.skillFx.length) return;
    const ctx = this.ctx;
    const alive = [];
    for (const fx of this.skillFx) {
      const age = now - fx.t0;
      const dur = 420;
      if (age >= dur) continue;
      alive.push(fx);
      const t = age / dur;
      ctx.save();
      for (const tile of fx.tiles || []) {
        const px = tile.x * TILE, py = tile.y * TILE;
        const inset = 2 + t * 7;
        ctx.fillStyle = `rgba(255,255,255,${(1 - t) * 0.10})`;
        roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 6);
        ctx.fill();
        ctx.globalAlpha = (1 - t) * 0.7;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2.2;
        roundRect(ctx, px + inset, py + inset, TILE - inset * 2, TILE - inset * 2, 6);
        ctx.stroke();
      }
      ctx.restore();
    }
    this.skillFx = alive;
  }

  // Fading portrait ghosts left behind by defeated units.
  drawDeaths(now) {
    if (!this.deaths.length) return;
    const ctx = this.ctx;
    const alive = [];
    for (const d of this.deaths) {
      const age = now - d.t0;
      const dur = 640;
      if (age >= dur) continue;
      alive.push(d);
      const t = age / dur;
      const cx = (d.x + 0.5) * TILE;
      const cy = (d.y + 0.5) * TILE - 3 - t * 16;
      const r = 18.8 * (1 - 0.35 * t);
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.78;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r + 7);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,.5)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 7, 0, TAU);
      ctx.fill();
      const img = d.bossId ? portraitImage(d.bossId) : null;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, TAU);
        ctx.clip();
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.7, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = d.color;
      ctx.globalAlpha *= 0.6;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 1.5, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    this.deaths = alive;
  }

  // Smoothly interpolate unit positions between tiles so moves, pushes, pulls
  // and summons glide instead of teleporting.
  updateVisualPositions(state, now) {
    const dt = Math.min(60, Math.max(0, now - (this.lastFrame || now)));
    this.lastFrame = now;
    const k = 1 - Math.exp(-dt / 55);
    for (const u of state.units) {
      if (!u.alive) { this.visPos.delete(u.uid); continue; }
      const tx = (u.x + 0.5) * TILE;
      const ty = (u.y + 0.5) * TILE - 3;
      let p = this.visPos.get(u.uid);
      if (!p) { p = { x: tx, y: ty }; this.visPos.set(u.uid, p); continue; }
      p.x += (tx - p.x) * k;
      p.y += (ty - p.y) * k;
      if (Math.abs(tx - p.x) < 0.25) p.x = tx;
      if (Math.abs(ty - p.y) < 0.25) p.y = ty;
    }
  }

  drawTrails(now) {
    if (!this.trails.length) return;
    const ctx = this.ctx;
    const alive = [];
    for (const tr of this.trails) {
      const age = now - tr.t0;
      const dur = tr.strong ? 300 : 230;
      if (age >= dur) continue;
      alive.push(tr);
      const t = age / dur;
      const px = tr.x1 + (tr.x2 - tr.x1) * Math.min(1, t * 1.15);
      const py = tr.y1 + (tr.y2 - tr.y1) * Math.min(1, t * 1.15);
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = tr.strong ? 3 : 2;
      ctx.setLineDash([6, 7]);
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1 - t * 0.7;
      ctx.fillStyle = tr.color;
      ctx.beginPath();
      ctx.arc(px, py, tr.strong ? 5 : 3.6, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = (1 - t) * 0.28;
      ctx.beginPath();
      ctx.arc(px, py, tr.strong ? 11 : 8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    this.trails = alive;
  }

  // Per-region ambient particles drawn over the terrain and under the units.
  drawAmbient(state, now) {
    const theme = themeFor(state);
    if (!theme || !theme.ambient) return;
    const ctx = this.ctx;
    const Wp = state.w * TILE, Hp = state.h * TILE;
    ctx.save();
    for (let i = 0; i < 20; i++) {
      const hx = hash(i + 3, 11, 5), hy = hash(i + 5, 17, 9), sp = 0.6 + hash(i, 23, 13) * 0.8;
      let x = 0, y = 0, alpha = 0.35, r = 1.6;
      if (theme.ambient === 'snow') {
        x = (hx * Wp + Math.sin(now / 2400 + i) * 26 + Wp) % Wp;
        y = (hy * Hp + now * 0.018 * 40 * sp) % Hp;
        r = 1.4 + sp; alpha = 0.45;
      } else if (theme.ambient === 'embers') {
        x = (hx * Wp + Math.sin(now / 800 + i * 2) * 18 + Wp) % Wp;
        y = (Hp - ((hy * Hp + now * 0.028 * 40 * sp) % Hp));
        r = 1.2 + sp * 0.7; alpha = 0.35 + 0.25 * Math.sin(now / 300 + i);
      } else if (theme.ambient === 'sand') {
        x = (hx * Wp + now * 0.035 * 40 * sp) % Wp;
        y = (hy * Hp + Math.sin(now / 1300 + i) * 14 + Hp) % Hp;
        alpha = 0.28;
      } else if (theme.ambient === 'wind') {
        x = (hx * Wp + now * 0.05 * 40 * sp) % Wp;
        y = (hy * Hp + Math.sin(now / 900 + i * 2) * 22 + Hp) % Hp;
        alpha = 0.3;
        ctx.strokeStyle = `rgba(${theme.accent},${alpha})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 16 * sp, y + Math.sin(now / 400 + i) * 3);
        ctx.stroke();
        continue;
      } else if (theme.ambient === 'stars') {
        x = hx * Wp; y = hy * Hp;
        alpha = 0.15 + 0.5 * Math.abs(Math.sin(now / 900 + i * 1.7));
        r = 0.9 + sp * 0.9;
      } else if (theme.ambient === 'fel') {
        x = (hx * Wp + Math.sin(now / 1100 + i) * 20 + Wp) % Wp;
        y = (Hp - ((hy * Hp + now * 0.012 * 40 * sp) % Hp));
        r = 1 + sp; alpha = 0.28 + 0.18 * Math.sin(now / 520 + i);
      } else { // motes / ash
        x = (hx * Wp + Math.sin(now / 1500 + i) * 28 + Wp) % Wp;
        y = (hy * Hp + Math.cos(now / 1900 + i) * 20 + Hp) % Hp;
        alpha = 0.2 + 0.2 * Math.sin(now / 700 + i);
        r = 1 + sp;
      }
      ctx.fillStyle = `rgba(${theme.accent},${Math.max(0.08, alpha)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawParticles(now) {
    if (!this.particles.length) return;
    const ctx = this.ctx;
    const alive = [];
    for (const p of this.particles) {
      const age = now - p.t0;
      if (age >= p.life) continue;
      alive.push(p);
      const t = age / p.life;
      const x = p.cx + p.vx * t;
      const y = p.cy + p.vy * t + 46 * t * t;
      const alpha = (1 - t) * 0.9;
      ctx.fillStyle = `rgba(${p.color},${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.6, p.size * (1 - t * 0.5)), 0, TAU);
      ctx.fill();
    }
    this.particles = alive;
  }

  // Rune tiles for capture objectives: glowing sigils that light up in the
  // controlling team's colour (blue = player, red = enemy, dim = neutral).
  drawObjectives(state, now) {
    const hasRunes = !!(state.runes && state.runes.length);
    const hasGates = !!(state.gates && state.gates.length);
    const hasFlag = !!(state.flagPos && state.flagHome);
    const hasHill = !!(state.hillTiles && state.hillTiles.length);
    const hasZones = !!(state.zones && state.zones.length);
    if (!hasRunes && !hasGates && !hasFlag && !hasHill && !hasZones) return;
    const ctx = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(now / 380);
    if (hasHill) {
      const occ = state.units.filter(u => u.alive && state.hillTiles.some(t => t.x === u.x && t.y === u.y));
      const p = occ.some(u => u.team === 'player');
      const e = occ.some(u => u.team === 'enemy');
      const col = p && !e ? '120,196,255' : e && !p ? '255,110,96' : p && e ? '240,200,110' : '255,215,120';
      for (const tile of state.hillTiles) {
        const cx = (tile.x + 0.5) * TILE, cy = (tile.y + 0.5) * TILE;
        ctx.save();
        ctx.fillStyle = `rgba(${col},${0.12 + 0.08 * pulse})`;
        roundRect(ctx, tile.x * TILE + 3, tile.y * TILE + 3, TILE - 6, TILE - 6, 5);
        ctx.fill();
        ctx.strokeStyle = `rgba(${col},${0.6 + 0.28 * pulse})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        roundRect(ctx, tile.x * TILE + 4, tile.y * TILE + 4, TILE - 8, TILE - 8, 5);
        ctx.stroke();
        ctx.setLineDash([]);
        // central crown crest on the zone
        if ((tile.x === state.hillTiles[0].x && tile.y === state.hillTiles[0].y)
          || (Math.abs(tile.x - state.hillTiles[0].x) + Math.abs(tile.y - state.hillTiles[0].y)) === 0) {
          ctx.fillStyle = `rgba(${col},${0.45 + 0.25 * pulse})`;
          ctx.beginPath();
          ctx.moveTo(cx - 10, cy + 5);
          ctx.lineTo(cx - 10, cy - 5);
          ctx.lineTo(cx - 4, cy);
          ctx.lineTo(cx, cy - 7);
          ctx.lineTo(cx + 4, cy);
          ctx.lineTo(cx + 10, cy - 5);
          ctx.lineTo(cx + 10, cy + 5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }
    if (hasZones) {
      for (const zone of state.zones) {
        const occ = state.units.filter(u => u.alive && u.x === zone.x && u.y === zone.y);
        const p = occ.some(u => u.team === 'player');
        const e = occ.some(u => u.team === 'enemy');
        const col = p && !e ? '120,196,255' : e && !p ? '255,110,96' : p && e ? '240,200,110' : '255,215,120';
        const cx = (zone.x + 0.5) * TILE, cy = (zone.y + 0.5) * TILE;
        ctx.save();
        ctx.fillStyle = `rgba(${col},${0.12 + 0.08 * pulse})`;
        roundRect(ctx, zone.x * TILE + 3, zone.y * TILE + 3, TILE - 6, TILE - 6, 5);
        ctx.fill();
        ctx.strokeStyle = `rgba(${col},${0.55 + 0.25 * pulse})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 4]);
        roundRect(ctx, zone.x * TILE + 4, zone.y * TILE + 4, TILE - 8, TILE - 8, 5);
        ctx.stroke();
        ctx.setLineDash([]);
        // shrine obelisk/diamond crest
        ctx.fillStyle = `rgba(${col},${0.45 + 0.25 * pulse})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx + 7, cy - 1);
        ctx.lineTo(cx, cy + 10);
        ctx.lineTo(cx - 7, cy - 1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    if (hasFlag) {
      const carrier = state.flagCarrier ? state.units.find(u => u.uid === state.flagCarrier && u.alive) : null;
      const fp = carrier ? { x: carrier.x, y: carrier.y } : state.flagPos;
      // Home camp tile (blue ring with a small pennant)
      {
        const hx = (state.flagHome.x + 0.5) * TILE, hy = (state.flagHome.y + 0.5) * TILE;
        ctx.save();
        ctx.fillStyle = `rgba(120,196,255,${0.12 + 0.06 * pulse})`;
        roundRect(ctx, state.flagHome.x * TILE + 3, state.flagHome.y * TILE + 3, TILE - 6, TILE - 6, 5);
        ctx.fill();
        ctx.strokeStyle = `rgba(120,196,255,${0.65 + 0.25 * pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hx, hy, 18 + pulse * 1.5, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(220,245,255,.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hx - 5, hy + 8);
        ctx.lineTo(hx - 5, hy - 9);
        ctx.stroke();
        ctx.fillStyle = 'rgba(120,196,255,.85)';
        ctx.beginPath();
        ctx.moveTo(hx - 5, hy - 9);
        ctx.lineTo(hx + 7, hy - 5);
        ctx.lineTo(hx - 5, hy - 1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Enemy banner at stand or carried
      if (fp) {
        const fx = (fp.x + 0.5) * TILE, fy = (fp.y + 0.5) * TILE;
        ctx.save();
        ctx.fillStyle = `rgba(255,190,90,${0.14 + 0.08 * pulse})`;
        roundRect(ctx, fp.x * TILE + 3, fp.y * TILE + 3, TILE - 6, TILE - 6, 5);
        ctx.fill();
        ctx.strokeStyle = `rgba(255,190,90,${0.65 + 0.3 * pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fx, fy, 16 + pulse * 1.5, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = '#ffe9b0';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(fx - 7, fy + 10);
        ctx.lineTo(fx - 7, fy - 9);
        ctx.stroke();
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.moveTo(fx - 7, fy - 9);
        ctx.lineTo(fx + 9, fy - 4);
        ctx.lineTo(fx - 7, fy + 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,233,176,.7)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }
    if (hasRunes) {
      for (const rune of state.runes) {
        const occ = state.units.filter(u => u.alive && u.x === rune.x && u.y === rune.y);
        const p = occ.some(u => u.team === 'player');
        const e = occ.some(u => u.team === 'enemy');
        const holder = p && !e ? 'player' : e && !p ? 'enemy' : p && e ? 'contested' : 'neutral';
        const col = holder === 'player' ? '120,196,255' : holder === 'enemy' ? '255,110,96' : holder === 'contested' ? '240,200,110' : '180,140,240';
        const cx = (rune.x + 0.5) * TILE, cy = (rune.y + 0.5) * TILE;
        ctx.save();
        ctx.fillStyle = `rgba(${col},${0.12 + 0.08 * pulse})`;
        roundRect(ctx, rune.x * TILE + 3, rune.y * TILE + 3, TILE - 6, TILE - 6, 5);
        ctx.fill();
        ctx.strokeStyle = `rgba(${col},${0.65 + 0.3 * pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 19 + pulse * 1.5, 0, TAU);
        ctx.stroke();
        // diamond sigil
        ctx.fillStyle = `rgba(${col},${0.35 + 0.25 * pulse})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 12);
        ctx.lineTo(cx + 12, cy);
        ctx.lineTo(cx, cy + 12);
        ctx.lineTo(cx - 12, cy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }
    if (hasGates) {
      for (const gate of state.gates) {
        const occ = state.units.some(u => u.alive && u.team === 'player' && u.x === gate.x && u.y === gate.y);
        const col = occ ? '130,240,180' : '120,200,255';
        const cx = (gate.x + 0.5) * TILE, cy = (gate.y + 0.5) * TILE;
        ctx.save();
        ctx.fillStyle = `rgba(${col},${0.14 + 0.08 * pulse})`;
        roundRect(ctx, gate.x * TILE + 3, gate.y * TILE + 3, TILE - 6, TILE - 6, 5);
        ctx.fill();
        ctx.strokeStyle = `rgba(${col},${0.68 + 0.28 * pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 18 + pulse * 1.5, 0, TAU);
        ctx.stroke();
        // swirling portal arcs
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, now / 500, now / 500 + Math.PI * 1.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 5, -now / 420, -now / 420 + Math.PI * 1.25);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // -------------------------------------------------------------------------
  drawTerrain(state, now) {
    const ctx = this.ctx;
    const theme = themeFor(state);
    for (let y = 0; y < state.h; y++) {
      for (let x = 0; x < state.w; x++) {
        const t = state.terrain[y][x];
        const px = x * TILE, py = y * TILE;

        if (t === 'wall') {
          ctx.fillStyle = '#0d0a08';
          ctx.fillRect(px, py, TILE, TILE);
          const g = ctx.createLinearGradient(px, py, px, py + TILE);
          g.addColorStop(0, theme.wallTop);
          g.addColorStop(0.45, theme.wallMid);
          g.addColorStop(1, theme.wallLow);
          ctx.fillStyle = g;
          roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 5);
          ctx.fill();
          // top bevel
          ctx.strokeStyle = 'rgba(255,228,180,.16)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px + 7, py + 5.5);
          ctx.lineTo(px + TILE - 7, py + 5.5);
          ctx.stroke();
          // cracks
          ctx.strokeStyle = 'rgba(0,0,0,.35)';
          ctx.lineWidth = 1;
          const h = hash(x, y, 3);
          ctx.beginPath();
          ctx.moveTo(px + 10 + h * 20, py + 14 + h * 14);
          ctx.lineTo(px + TILE - 12 - h * 16, py + TILE - 16 - h * 10);
          ctx.stroke();
          continue;
        }

        if (t === 'lava') {
          const pulse = 0.5 + 0.5 * Math.sin(now / 480 + x * 1.7 + y * 2.1);
          const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
          g.addColorStop(0, '#ff8b2b');
          g.addColorStop(0.5 + 0.2 * pulse, '#e2481a');
          g.addColorStop(1, '#9c1e08');
          ctx.fillStyle = g;
          ctx.fillRect(px, py, TILE, TILE);
          // dark cooling crust
          ctx.fillStyle = 'rgba(60,12,4,.55)';
          for (let i = 0; i < 3; i++) {
            const hx = px + 10 + hash(x, y, 10 + i) * (TILE - 20);
            const hy = py + 10 + hash(x, y, 20 + i) * (TILE - 20);
            ctx.beginPath();
            ctx.ellipse(hx, hy, 5 + hash(x, y, 30 + i) * 7, 3 + hash(x, y, 40 + i) * 4, hash(x, y, 50 + i) * 3, 0, TAU);
            ctx.fill();
          }
          // bright bubbles
          ctx.fillStyle = `rgba(255,224,150,${0.35 + 0.4 * pulse})`;
          const bx = px + 12 + hash(x, y, 60) * 40;
          const by = py + 12 + hash(x, y, 61) * 40;
          ctx.beginPath();
          ctx.arc(bx, by, 2 + pulse * 2, 0, TAU);
          ctx.fill();
          // hot rim
          ctx.strokeStyle = `rgba(255,214,120,${0.35 + 0.3 * pulse})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
          continue;
        }

        if (t === 'water') {
          const pulse = 0.5 + 0.5 * Math.sin(now / 620 + x * 1.3 + y * 1.9);
          const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
          g.addColorStop(0, '#16344d');
          g.addColorStop(0.5, '#1d4a68');
          g.addColorStop(1, '#102a3f');
          ctx.fillStyle = g;
          ctx.fillRect(px, py, TILE, TILE);
          ctx.strokeStyle = `rgba(150,215,255,${0.22 + 0.18 * pulse})`;
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 3; i++) {
            const wy = py + 16 + i * 15 + Math.sin(now / 520 + i + x) * 2;
            ctx.beginPath();
            ctx.moveTo(px + 8, wy);
            ctx.bezierCurveTo(px + 20, wy - 5, px + 40, wy + 5, px + TILE - 8, wy);
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(0,0,0,.35)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
          continue;
        }

        if (t === 'cracked') {
          // Cracked pillar: stone block with visible fissures and an HP bar.
          ctx.fillStyle = '#0d0a08';
          ctx.fillRect(px, py, TILE, TILE);
          const g = ctx.createLinearGradient(px, py, px, py + TILE);
          g.addColorStop(0, '#5b4a37');
          g.addColorStop(0.5, '#44372a');
          g.addColorStop(1, '#2b221a');
          ctx.fillStyle = g;
          roundRect(ctx, px + 5, py + 5, TILE - 10, TILE - 10, 5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(240,205,110,.22)';
          ctx.lineWidth = 1.4;
          roundRect(ctx, px + 5.5, py + 5.5, TILE - 11, TILE - 11, 5);
          ctx.stroke();
          // fissures
          ctx.strokeStyle = 'rgba(12,8,5,.75)';
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px + 18, py + 12);
          ctx.lineTo(px + 27, py + 26);
          ctx.lineTo(px + 22, py + 34);
          ctx.lineTo(px + 32, py + 46);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(px + 42, py + 14);
          ctx.lineTo(px + 37, py + 25);
          ctx.lineTo(px + 45, py + 32);
          ctx.stroke();
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(240,205,110,.12)';
          ctx.beginPath();
          ctx.moveTo(px + 26, py + 25);
          ctx.lineTo(px + 30, py + 16);
          ctx.stroke();
          // HP bar
          const hp = (state.obstacles && typeof state.obstacles[`${x},${y}`] === 'number') ? state.obstacles[`${x},${y}`] : 20;
          const bw = 38, bh = 4;
          const bx0 = px + (TILE - bw) / 2, by0 = py + TILE - 12;
          ctx.fillStyle = 'rgba(0,0,0,.65)';
          ctx.fillRect(bx0 - 1.5, by0 - 1.5, bw + 3, bh + 3);
          ctx.fillStyle = '#c9a86a';
          ctx.fillRect(bx0, by0, Math.max(1, Math.round(bw * Math.max(0, hp) / 20)), bh);
          ctx.strokeStyle = 'rgba(0,0,0,.32)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
          continue;
        }

        if (t === 'ice') {
          const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
          g.addColorStop(0, '#bfe9ff');
          g.addColorStop(0.55, '#6fb2d8');
          g.addColorStop(1, '#376b94');
          ctx.fillStyle = g;
          ctx.fillRect(px, py, TILE, TILE);
          // fish-scale/diagonal hatch so ice is distinguishable without colour alone.
          ctx.strokeStyle = 'rgba(235,250,255,.42)';
          ctx.lineWidth = 1.3;
          for (let d = -TILE; d < TILE; d += 13) {
            ctx.beginPath();
            ctx.moveTo(px + d, py + TILE);
            ctx.lineTo(px + d + TILE, py);
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(20,50,80,.35)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
          continue;
        }
        if (t === 'holy') {
          const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
          g.addColorStop(0, '#fff0b8');
          g.addColorStop(0.55, '#d8b85a');
          g.addColorStop(1, '#8f6a2c');
          ctx.fillStyle = g;
          ctx.fillRect(px, py, TILE, TILE);
          // consecrated cross + radiant rays
          ctx.strokeStyle = 'rgba(255,252,230,.8)';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px + 32, py + 15);
          ctx.lineTo(px + 32, py + 49);
          ctx.moveTo(px + 15, py + 32);
          ctx.lineTo(px + 49, py + 32);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,240,170,.4)';
          ctx.lineWidth = 1.2;
          for (let i = 0; i < 4; i++) {
            const a = Math.PI / 4 + i * Math.PI / 2;
            ctx.beginPath();
            ctx.moveTo(px + 32 + Math.cos(a) * 16, py + 32 + Math.sin(a) * 16);
            ctx.lineTo(px + 32 + Math.cos(a) * 26, py + 32 + Math.sin(a) * 26);
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(60,40,10,.32)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
          continue;
        }

        if (t === 'high') {
          // Raised dais: brighter stone platform with a gold rim and chevron.
          const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
          g.addColorStop(0, '#6b583d');
          g.addColorStop(0.55, '#4d3e2b');
          g.addColorStop(1, '#33281b');
          ctx.fillStyle = g;
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(0,0,0,.30)';
          ctx.fillRect(px, py + TILE - 8, TILE, 8);
          ctx.fillRect(px + TILE - 8, py, 8, TILE);
          ctx.strokeStyle = 'rgba(240,205,110,.55)';
          ctx.lineWidth = 2;
          roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 4);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(240,205,110,.55)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(px + 22, py + 35);
          ctx.lineTo(px + 32, py + 25);
          ctx.lineTo(px + 42, py + 35);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(240,205,110,.28)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(px + 22, py + 43);
          ctx.lineTo(px + 32, py + 33);
          ctx.lineTo(px + 42, py + 43);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(0,0,0,.32)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
          continue;
        }

        // floor / rough
        const n = hash(x, y, 1);
        const base = t === 'rough' ? theme.rough : theme.floor;
        const v = Math.round((n - 0.5) * 12);
        ctx.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`;
        ctx.fillRect(px, py, TILE, TILE);
        if (t === 'rough') {
          ctx.fillStyle = 'rgba(0,0,0,.28)';
          ctx.beginPath();
          ctx.arc(px + 32, py + 34, 24, 0, TAU);
          ctx.fill();
          for (let i = 0; i < 5; i++) {
            const hx = px + 10 + hash(x, y, 70 + i) * (TILE - 20);
            const hy = py + 10 + hash(x, y, 80 + i) * (TILE - 20);
            const rr = 2 + hash(x, y, 90 + i) * 3.5;
            ctx.fillStyle = 'rgba(0,0,0,.35)';
            ctx.beginPath();
            ctx.arc(hx + 1.5, hy + 2, rr, 0, TAU);
            ctx.fill();
            ctx.fillStyle = '#4a3d2f';
            ctx.beginPath();
            ctx.arc(hx, hy, rr, 0, TAU);
            ctx.fill();
          }
        }
        // grid seam
        ctx.strokeStyle = 'rgba(0,0,0,.32)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
        // faint top-left sheen
        ctx.fillStyle = 'rgba(255,240,210,.025)';
        ctx.fillRect(px + 1, py + 1, TILE - 2, 2);
      }
    }
  }

  drawHighlights(state, ui, now) {
    const ctx = this.ctx;
    const hl = ui.hl;
    if (!hl) return;
    const pulse = 0.5 + 0.5 * Math.sin(now / 320);

    // Inspected-unit range preview (allies blue, enemies orange).
    for (const k in hl.inspect || {}) {
      const [x, y] = k.split(',').map(Number);
      const px = x * TILE, py = y * TILE;
      const ally = hl.inspect[k] === 'ally';
      const rgb = ally ? '120,200,255' : '255,170,110';
      ctx.fillStyle = `rgba(${rgb},.10)`;
      roundRect(ctx, px + 4, py + 4, TILE - 8, TILE - 8, 5);
      ctx.fill();
      ctx.strokeStyle = `rgba(${rgb},.42)`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      roundRect(ctx, px + 4.5, py + 4.5, TILE - 9, TILE - 9, 5);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Threat overlay (optional): every tile an enemy could hit next turn.
    for (const k in hl.threat || {}) {
      const [x, y] = k.split(',').map(Number);
      const px = x * TILE, py = y * TILE;
      ctx.fillStyle = 'rgba(226,88,74,.10)';
      roundRect(ctx, px + 4, py + 4, TILE - 8, TILE - 8, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226,88,74,.38)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      roundRect(ctx, px + 4.5, py + 4.5, TILE - 9, TILE - 9, 5);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (const k in hl.move || {}) {
      const [x, y] = k.split(',').map(Number);
      const px = x * TILE, py = y * TILE;
      ctx.fillStyle = `rgba(86,166,255,${0.15 + 0.07 * pulse})`;
      roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 5);
      ctx.fill();
      ctx.strokeStyle = `rgba(130,196,255,${0.5 + 0.25 * pulse})`;
      ctx.lineWidth = 1.5;
      roundRect(ctx, px + 3.5, py + 3.5, TILE - 7, TILE - 7, 5);
      ctx.stroke();
    }
    for (const t of ui.aoe || []) {
      const px = t.x * TILE, py = t.y * TILE;
      ctx.fillStyle = 'rgba(255,168,72,.24)';
      roundRect(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,196,104,.85)';
      ctx.lineWidth = 2;
      roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 5);
      ctx.stroke();
    }
    for (const k in hl.targets || {}) {
      const [x, y] = k.split(',').map(Number);
      const px = x * TILE, py = y * TILE;
      ctx.fillStyle = `rgba(255,84,72,${0.2 + 0.1 * pulse})`;
      roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 5);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,124,104,${0.75 + 0.2 * pulse})`;
      ctx.lineWidth = 2;
      roundRect(ctx, px + 3.5, py + 3.5, TILE - 7, TILE - 7, 5);
      ctx.stroke();
    }
  }

  drawUnits(state, ui, now) {
    const ctx = this.ctx;
    for (const u of state.units) {
      if (!u.alive) continue;
      const vp = this.visPos.get(u.uid) || { x: (u.x + 0.5) * TILE, y: (u.y + 0.5) * TILE - 3 };
      const phase = [...u.uid].reduce((a, c) => a + c.charCodeAt(0), 0);
      const bob = Math.sin(now / 520 + phase) * 1.2;
      let ox = 0, oy = 0;
      const lunge = this.lunges.get(u.uid);
      if (lunge) {
        const age = now - lunge.t0;
        if (age < 170) {
          const k = 1 - age / 170;
          ox += lunge.dx * 4.6 * k;
          oy += lunge.dy * 4.6 * k;
        } else {
          this.lunges.delete(u.uid);
        }
      }
      const flashAt = this.flashes.get(u.uid);
      if (flashAt) {
        const age = now - flashAt;
        if (age < 230) ox += Math.sin(age / 22) * 1.6 * (1 - age / 230);
      }
      const cx = vp.x + ox;
      const cy = vp.y + bob + oy;
      const shadowY = vp.y + 22;
      const tc = TYPES[u.type].color;
      const isActive = state.activeUid === u.uid;
      const isEnemy = u.team === 'enemy';

      ctx.save();
      // ground shadow (stays on the tile while the token bobs)
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.beginPath();
      ctx.ellipse(cx, shadowY, 18, 6.5, 0, 0, TAU);
      ctx.fill();

      // active marker
      if (isActive) {
        ctx.strokeStyle = `rgba(240,205,110,${0.55 + 0.35 * Math.sin(now / 260)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 28.5, 0, TAU);
        ctx.stroke();
        // little pointer
        ctx.fillStyle = 'rgba(240,205,110,.95)';
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy - 40);
        ctx.lineTo(cx + 7, cy - 40);
        ctx.lineTo(cx, cy - 30);
        ctx.closePath();
        ctx.fill();
      }

      // second-phase boss aura
      if (u.phase > 1) {
        ctx.strokeStyle = 'rgba(255,120,80,.82)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy, 28, 0, TAU);
        ctx.stroke();
      }

      // recruit target marker
      if (u.recruitTarget) {
        ctx.strokeStyle = 'rgba(143,227,192,.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, 26.5, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#8fe3c0';
        ctx.beginPath();
        ctx.arc(cx - 16, cy - 16, 7.5, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(8,6,4,.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 19.5, cy - 16); ctx.lineTo(cx - 12.5, cy - 16);
        ctx.moveTo(cx - 16, cy - 19.5); ctx.lineTo(cx - 16, cy - 12.5);
        ctx.stroke();
      }

      // protected ally marker
      if (u.protected) {
        ctx.strokeStyle = `rgba(120,220,255,${0.55 + 0.3 * Math.sin(now / 300)})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, 27, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(120,220,255,.95)';
        ctx.font = "700 11px Georgia, 'Times New Roman', serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ALLY', cx, cy + 33);
      }

      // spent units fade back
      ctx.globalAlpha = u.acted ? 0.55 : u.moved ? 0.85 : 1;

      // ascended / evolved halo
      if (u.ascended) {
        ctx.strokeStyle = 'rgba(255,226,138,.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 25.4, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = '#ffe28a';
        ctx.font = "700 13px Georgia, 'Times New Roman', serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', cx - 15, cy - 15);
      } else if (u.evolved) {
        ctx.strokeStyle = 'rgba(159,230,255,.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 25.2, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = '#bfefff';
        ctx.font = "700 12px Georgia, 'Times New Roman', serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✦', cx - 15, cy - 15);
      }

      // body backing (element-colour rim visible around the portrait)
      const g = ctx.createLinearGradient(cx - 18, cy - 22, cx + 18, cy + 22);
      g.addColorStop(0, shade(tc, 0.28));
      g.addColorStop(1, shade(tc, -0.55));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 22.6, 0, TAU);
      ctx.fill();

      // portrait, clipped to the medallion face
      const img = portraitImage(u.bossId);
      const R_PORTRAIT = 18.8;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R_PORTRAIT, 0, TAU);
      ctx.clip();
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, cx - R_PORTRAIT, cy - R_PORTRAIT, R_PORTRAIT * 2, R_PORTRAIT * 2);
      } else {
        // Fallback while the SVG is loading (or if it failed): dark disc + initial.
        ctx.fillStyle = shade(tc, -0.62);
        ctx.fillRect(cx - R_PORTRAIT, cy - R_PORTRAIT, R_PORTRAIT * 2, R_PORTRAIT * 2);
        ctx.fillStyle = '#f6eedc';
        ctx.font = "700 22px Georgia, 'Times New Roman', serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(initialOf(u.name), cx, cy + 1.5);
      }
      ctx.restore();

      // dark bezel around the portrait
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#0d0a08';
      ctx.beginPath();
      ctx.arc(cx, cy, R_PORTRAIT + 0.4, 0, TAU);
      ctx.stroke();

      // team ring
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = isEnemy ? '#e2584a' : '#5aa9e6';
      ctx.beginPath();
      ctx.arc(cx, cy, 21.2, 0, TAU);
      ctx.stroke();

      // type badge
      const bx = cx + 15.5, by = cy - 15.5;
      ctx.fillStyle = '#120e0b';
      ctx.beginPath();
      ctx.arc(bx, by, 9.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = tc;
      ctx.beginPath();
      ctx.arc(bx, by, 7.6, 0, TAU);
      ctx.fill();
      drawTypeGlyph(ctx, u.type, bx, by, 4.6, '#1b1410');

      ctx.globalAlpha = 1;

      // hp bar
      const bw = 44, bh = 6;
      const bx0 = cx - bw / 2, by0 = cy + 23;
      ctx.fillStyle = 'rgba(0,0,0,.72)';
      ctx.fillRect(bx0 - 1.5, by0 - 1.5, bw + 3, bh + 3);
      const pct = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = pct > 0.5 ? '#63c463' : pct > 0.25 ? '#e0b040' : '#e2584a';
      const fillW = Math.max(1, Math.round(bw * pct));
      ctx.fillRect(bx0, by0, fillW, bh);
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.fillRect(bx0, by0, fillW, 2);

      // shield bubble
      if (shieldOf(u) > 0) {
        ctx.strokeStyle = 'rgba(143,227,255,.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 26, 0, TAU);
        ctx.stroke();
      }

      // status pips above the bar
      let pipX = bx0 + 3;
      const pip = (color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(pipX, by0 - 5, 3.2, 0, TAU);
        ctx.fill();
        pipX += 9;
      };
      const PIP_COLORS = [
        ['slow', '#7fd8ff'], ['root', '#9be07a'], ['burn', '#ff6a3a'], ['silence', '#d9d2ff'], ['vulnerable', '#ff5f8a'],
        ['atkUp', '#ff9a5a'], ['haste', '#f2d24c'],
      ];
      for (const [kind, color] of PIP_COLORS) {
        if (u.statuses.some(s => s.kind === kind)) pip(color);
      }

      // boss crown
      if (u.isBoss) {
        ctx.fillStyle = '#f0c860';
        ctx.strokeStyle = 'rgba(0,0,0,.6)';
        ctx.lineWidth = 1;
        const cy0 = cy - 38;
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy0 + 7);
        ctx.lineTo(cx - 10, cy0 - 2);
        ctx.lineTo(cx - 4.5, cy0 + 2.5);
        ctx.lineTo(cx, cy0 - 5);
        ctx.lineTo(cx + 4.5, cy0 + 2.5);
        ctx.lineTo(cx + 10, cy0 - 2);
        ctx.lineTo(cx + 9, cy0 + 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // hit flash
      const f = this.flashes.get(u.uid);
      if (f && now - f < 220) {
        const k = 1 - (now - f) / 220;
        ctx.fillStyle = `rgba(255,255,255,${0.7 * k})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, TAU);
        ctx.fill();
      }

      // inspected unit outline
      if (ui && ui.inspectUid === u.uid) {
        ctx.strokeStyle = 'rgba(255,255,255,.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 25, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawFloaties(now) {
    const ctx = this.ctx;
    const alive = [];
    for (const f of this.floaties) {
      const age = now - f.t0;
      if (age > 1150) continue;
      alive.push(f);
      const t = age / 1150;
      const ease = 1 - (1 - t) * (1 - t);
      const y = f.cy - 34 * ease - 6;
      const alpha = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${f.size}px Georgia, 'Times New Roman', serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(8,6,4,.85)';
      ctx.strokeText(f.text, f.cx, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.cx, y);
      ctx.restore();
    }
    this.floaties = alive;
  }

  drawCursor(ui) {
    const ctx = this.ctx;
    const hov = ui.hover;
    if (hov) {
      const px = hov.x * TILE, py = hov.y * TILE;
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 2;
      roundRect(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 6);
      ctx.stroke();
    }
    // pointer cursor when hovering something clickable
    const hl = ui.hl;
    if (ui.cursor) {
      const cpx = ui.cursor.x * TILE, cpy = ui.cursor.y * TILE;
      ctx.strokeStyle = 'rgba(240,205,110,.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      roundRect(ctx, cpx + 4, cpy + 4, TILE - 8, TILE - 8, 5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    let cursor = 'default';
    if (hov && hl) {
      const k = `${hov.x},${hov.y}`;
      if ((hl.move && hl.move[k]) || (hl.targets && hl.targets[k])) cursor = 'pointer';
    }
    if (this.canvas.style.cursor !== cursor) this.canvas.style.cursor = cursor;
  }
}
