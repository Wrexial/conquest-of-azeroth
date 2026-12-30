// Pure rules engine. No DOM, no randomness: every function here can be unit
// tested headlessly (see tests/engine.test.mjs).

import {
  BOSSES, CHAMPION_BY_ID, STAGES, STAGE_BY_ID, TYPES, HP_MULT,
  typeMult, MAP_W, MAP_H, difficultyDef, RELIC_BY_ID, ASCENSION, LINK_MAX, BUILDING_BY_ID,
  TRIAL_BY_ID, LEVEL_STATS, MAX_LEVEL, NEW_GAME_PLUS,
  EVOLUTION, PERFECT_LINK, ITEM_BY_ID, POTION_HEAL, FULL_RESTORE_HEAL, REVIVE_HP_PCT,
  GUARD_SHIELD, BOOSTER_ATK, BOOSTER_DEF, HORN_MINION, PREFIGHT_BY_ID,
  CLEANSE_SHIELD, HIGHLAND_CHARM_BONUS,
  CHAMPION_MAX_RANK, CHAMPION_RANK_BONUS,
  NG_PLUS_AFFIX_BY_ID, affixesForNgPlus,
} from './data.js';
import { GAUNTLET_STAGE, GAUNTLET_ID, gauntletWave } from './gauntlet.js';
import { BOSSRUSH_STAGE, BOSSRUSH_ID, BOSSRUSH_TOTAL, bossrushEncounter } from './bossrush.js';
import { WORLDBOSS_BY_ID, WORLDBOSS_STAGE } from './worldboss.js';

export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const MAX_ROUNDS = 80;

const TERRAIN_CHARS = { '.': 'floor', '#': 'wall', '~': 'lava', '%': 'rough', 'w': 'water', '^': 'high', 'x': 'cracked', 'i': 'ice', 'h': 'holy' };
const TERRAIN_COST = { floor: 1, rough: 2, lava: 2, high: 1, ice: 2, holy: 1 };
// Cracked walls are destructible: they block movement and line of sight like
// walls, have 20 HP, and can be broken by basic attacks or skill blasts.
export const CRACKED_WALL_HP = 20;

export const key = (x, y) => `${x},${y}`;
export const parseKey = (k) => k.split(',').map(Number);
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// ---------------------------------------------------------------------------
// Small queries
// ---------------------------------------------------------------------------
export const getUnit = (state, uid) => state.units.find(u => u.uid === uid) || null;
export const activeUnit = (state) => (state.activeUid ? getUnit(state, state.activeUid) : null);
export const aliveUnits = (state, team) => state.units.filter(u => u.alive && u.team === team);
export const enemiesOf = (state, unit) => state.units.filter(u => u.alive && u.team !== unit.team);
export const alliesOf = (state, unit) => state.units.filter(u => u.alive && u.team === unit.team);
export const inBounds = (state, x, y) => x >= 0 && y >= 0 && x < state.w && y < state.h;
export const terrainAt = (state, x, y) => (inBounds(state, x, y) ? state.terrain[y][x] : 'wall');
// Water is impassable like a wall, but (unlike a wall) it does not block line of sight.
export const blocksMovement = (state, x, y) => {
  const t = terrainAt(state, x, y);
  return t === 'wall' || t === 'water' || t === 'cracked';
};
// Walls and intact cracked walls block line of sight and beams; water does not.
export const blocksLos = (state, x, y) => {
  const t = terrainAt(state, x, y);
  return t === 'wall' || t === 'cracked';
};
export function obstacleHp(state, x, y) {
  const hp = state.obstacles ? state.obstacles[key(x, y)] : undefined;
  return typeof hp === 'number' ? hp : 0;
}
export function terrainMoveCost(u, kind) {
  if (u.itemId === 'terrainboots' && (kind === 'rough' || kind === 'lava')) return 1;
  return TERRAIN_COST[kind];
}

// Units standing on high ground deal +25% damage. This multiplies the whole
// attack (melee or skill), so previews and AI scores include it automatically.
export const HIGH_GROUND_BONUS = 1.25;
export const terrainDamageMult = (state, u) => {
  if (terrainAt(state, u.x, u.y) !== 'high') return 1;
  let bonus = HIGH_GROUND_BONUS;
  const relic = u.team === 'player' && u.relicId ? RELIC_BY_ID[u.relicId] : null;
  if (relic && relic.highGround) bonus += relic.highGround;
  if (u.team === 'player' && u.itemId === 'highcharm') bonus += HIGHLAND_CHARM_BONUS;
  return bonus;
};
export const unitAt = (state, x, y) => state.units.find(u => u.alive && u.x === x && u.y === y) || null;
export const objectiveBoss = (state) => state.units.find(u => u.team === 'enemy' && u.isBoss) || null;
export const isGateTile = (state, x, y) => (state.gates || []).some(g => g.x === x && g.y === y);
export const protectedAlly = (state) => state.units.find(u => u.team === 'player' && u.protected) || null;

export function hasStatus(u, kind) {
  return u.statuses.some(s => s.kind === kind);
}
export function statusOf(u, kind) {
  return u.statuses.find(s => s.kind === kind) || null;
}
export function shieldOf(u) {
  return u.statuses.reduce((n, s) => (s.kind === 'shield' ? n + s.amount : n), 0);
}
export function effAtk(u) {
  const boost = statusOf(u, 'atkUp');
  return boost ? u.atk * (1 + boost.pct / 100) : u.atk;
}
export function moveRange(u) {
  if (hasStatus(u, 'root')) return 0;
  let m = u.move;
  if (hasStatus(u, 'slow')) m -= 2;
  const haste = statusOf(u, 'haste');
  if (haste) m += haste.add;
  return Math.max(1, m);
}

const REFRESHING = new Set(['slow', 'haste', 'silence', 'vulnerable', 'burn', 'root']);

function unitImmune(u, kind) {
  if (kind === 'burn' && u.type === 'fire') return true;
  if (u.team === 'player' && u.itemId === 'wardstone' && (kind === 'silence' || kind === 'vulnerable')) return true;
  const relic = u.team === 'player' && u.relicId ? RELIC_BY_ID[u.relicId] : null;
  return !!(relic && Array.isArray(relic.immune) && relic.immune.includes(kind));
}

function addStatus(u, status) {
  if (unitImmune(u, status.kind)) return false;
  if (REFRESHING.has(status.kind)) {
    // A fresh application replaces the old one, so these statuses never stack.
    u.statuses = u.statuses.filter(s => s.kind !== status.kind);
    u.statuses.push({ ...status });
  } else if (status.kind === 'atkUp') {
    const existing = statusOf(u, 'atkUp');
    if (existing) existing.turns = Math.max(existing.turns, status.turns);
    else u.statuses.push({ ...status });
  } else {
    u.statuses.push({ ...status });
  }
  return true;
}

function tickStatuses(u) {
  for (const s of u.statuses) {
    if (typeof s.turns === 'number') s.turns -= 1;
  }
  u.statuses = u.statuses.filter(s => typeof s.turns !== 'number' || s.turns > 0);
}

// ---------------------------------------------------------------------------
// Battle construction
// ---------------------------------------------------------------------------
// Stats a boss will have in battle. Link (0-100) adds up to +40% HP and ATK for
// player units; stage `scale` does the same for enemies. DEF/SPD are fixed.
// At Link 100 the boss is Ascended: another +10% HP/ATK and an upgraded skill.
// Realm upgrades (Forge/Bastion) add flat ATK/HP to every player unit.
export function playerStats(bossId, link = 0, upgrades = null, level = 1) {
  const b = BOSSES[bossId];
  const mul = 1 + (link / 100) * 0.4;
  let hp = Math.round(b.hp * HP_MULT.boss * mul);
  let atk = Math.round(b.atk * mul);
  if (link >= LINK_MAX) {
    hp = Math.round(hp * ASCENSION.hpAtkMult);
    atk = Math.round(atk * ASCENSION.hpAtkMult);
  } else if (link >= EVOLUTION.link) {
    hp = Math.round(hp * EVOLUTION.hpAtkMult);
    atk = Math.round(atk * EVOLUTION.hpAtkMult);
  }
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
  hp += (lv - 1) * LEVEL_STATS.hp;
  atk += (lv - 1) * LEVEL_STATS.atk;
  if (upgrades) {
    hp += Math.max(0, upgrades.bastion | 0) * BUILDING_BY_ID.bastion.per;
    atk += Math.max(0, upgrades.forge | 0) * BUILDING_BY_ID.forge.per;
  }
  return { hp, atk, def: b.def, spd: b.spd, move: b.move, range: b.range };
}

// Effective Boss Skill power for a unit (Ascended units hit 15% harder).
export function skillPowerOf(u) {
  const skill = BOSSES[u.bossId].skill;
  return skill.power * (u.ascended ? ASCENSION.powerMult : 1);
}

export function makeUnit({ uid, bossId, championId = null, relicId = null, itemId = null, team, x, y, link = 0, scale = 1, isBoss = false, elite = false, upgrades = null, level = 1, recruitTarget = false, championRank = 1, affixes = null, sideGoal = false }) {
  const b = BOSSES[bossId];
  if (!b) throw new Error(`Unknown boss: ${bossId}`);
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
  const stats = team === 'player'
    ? playerStats(bossId, link, upgrades, lv)
    : {
      hp: Math.round(b.hp * (isBoss ? HP_MULT.boss : HP_MULT.creature) * scale),
      atk: Math.round(b.atk * scale),
      def: b.def, spd: b.spd, move: b.move, range: b.range,
    };
  // Perfect Link: a champion paired with a boss of their own element.
  const champ = team === 'player' && championId ? CHAMPION_BY_ID[championId] : null;
  const perfectLink = !!(champ && champ.type === b.type);
  const champRank = champ ? Math.max(1, Math.min(CHAMPION_MAX_RANK, Math.floor(Number(championRank) || 1))) : 1;
  if (champ && champRank > 1) {
    const rankMult = 1 + (champRank - 1) * CHAMPION_RANK_BONUS;
    stats.hp = Math.round(stats.hp * rankMult);
    stats.atk = Math.round(stats.atk * rankMult);
  }
  // New Game+ enemy affixes (Swift/Warded/Frenzied modify stats; Vampiric handled on hit).
  const enemyAffixes = team === 'enemy' && Array.isArray(affixes)
    ? affixes.filter(id => NG_PLUS_AFFIX_BY_ID[id]) : [];
  for (const id of enemyAffixes) {
    const a = NG_PLUS_AFFIX_BY_ID[id];
    if (a.move) stats.move += a.move;
    if (a.def) stats.def += a.def;
    if (a.atkPct) stats.atk = Math.round(stats.atk * (1 + a.atkPct / 100));
  }
  // Champion/Warlord evolution: paired with their perfect boss at Link 100.
  const championEvolved = !!(champ && link >= LINK_MAX && champ.perfectBoss === bossId);
  // Relics are player-only loadout items applied on top of Link stats.
  const relic = team === 'player' && relicId ? RELIC_BY_ID[relicId] : null;
  // Held consumable items (bought in the Market; consumed at battle start).
  const item = team === 'player' && itemId ? ITEM_BY_ID[itemId] : null;
  if (item && item.id === 'booster') {
    stats.atk += BOOSTER_ATK;
    stats.def += BOOSTER_DEF;
  }
  const ascended = team === 'player' && link >= LINK_MAX;
  const evolved = team === 'player' && link >= EVOLUTION.link && link < LINK_MAX;
  let skillCdMax = b.skill.cd - (ascended ? ASCENSION.cdReduction : 0);
  if (relic) {
    if (relic.hp) stats.hp += relic.hp;
    if (relic.atk) stats.atk += relic.atk;
    if (relic.def) stats.def += relic.def;
    if (relic.move) stats.move += relic.move;
    if (relic.range) stats.range += relic.range;
    if (relic.cd) skillCdMax -= relic.cd;
  }
  skillCdMax = Math.max(1, skillCdMax);
  const unit = {
    uid, bossId, name: b.name, epithet: b.epithet, type: b.type,
    championId, relicId: relic ? relic.id : null, itemId: item ? item.id : null,
    team, x, y,
    ascended, evolved, level: team === 'player' ? lv : 1,
    perfectLink, championEvolved, championRank: champ ? champRank : 1,
    affixes: enemyAffixes,
    hp: stats.hp, maxHp: stats.hp,
    atk: stats.atk, def: stats.def, spd: stats.spd,
    move: stats.move, range: stats.range,
    link, scale, isBoss,
    moved: false, acted: false,
    phase: 1,
    recruitTarget: team === 'enemy' && !!recruitTarget,
    turnX: x, turnY: y, // where this turn started (for undo move)
    skillCd: 0, skillCdMax,
    championUsed: false,
    itemUsed: false,
    npc: false, protected: false, elite: !!elite, sideGoal: !!sideGoal,
    statuses: [],
    alive: true,
  };
  if (item && item.id === 'guard') unit.statuses.push({ kind: 'shield', amount: GUARD_SHIELD });
  if (item && item.id === 'wardstone') unit.statuses.push({ kind: 'shield', amount: 6 });
  if (relic && relic.startShield) unit.statuses.push({ kind: 'shield', amount: relic.startShield });
  return unit;
}

export function createBattle({ stageId, squad, linkMap = {}, difficulty = 'normal', upgrades = null, levels = null, ngPlus = 0, championRanks = null, extraAffixes = [] }) {
  const stage = STAGE_BY_ID[stageId] || TRIAL_BY_ID[stageId] || PREFIGHT_BY_ID[stageId]
    || (stageId === GAUNTLET_ID ? GAUNTLET_STAGE : null)
    || (stageId === BOSSRUSH_ID ? BOSSRUSH_STAGE : null)
    || (WORLDBOSS_BY_ID[stageId] || null);
  if (!stage) throw new Error(`Unknown stage: ${stageId}`);
  const terrain = stage.terrain.map(row => row.split('').map(ch => TERRAIN_CHARS[ch] || 'floor'));
  const mapW = terrain[0].length, mapH = terrain.length;
  const diff = difficultyDef(difficulty);
  const ng = Math.max(0, Math.min(NEW_GAME_PLUS.maxLevel, Math.floor(Number(ngPlus) || 0)));
  const baseScale = stage.scale * diff.mult * (1 + ng * NEW_GAME_PLUS.scalePerLevel);
  const firstWave = stage.objective.type === 'gauntlet' ? gauntletWave(1) : null;
  const firstBossrush = stage.objective.type === 'bossrush' ? bossrushEncounter(0) : null;
  const scale = baseScale * (firstWave ? firstWave.scale : firstBossrush ? firstBossrush.scale : 1);
  const ngAffixes = [...new Set([...affixesForNgPlus(ng), ...(Array.isArray(extraAffixes) ? extraAffixes : [])])].filter((id) => NG_PLUS_AFFIX_BY_ID[id]);
  const obstacles = {};
  for (let y = 0; y < mapH; y++) {
    for (let x = 0; x < mapW; x++) {
      if (terrain[y][x] === 'cracked') obstacles[key(x, y)] = CRACKED_WALL_HP;
    }
  }

  const units = [];
  squad.slice(0, Math.min(squad.length, stage.playerSpawns.length)).forEach((pick, i) => {
    const [x, y] = stage.playerSpawns[i];
    units.push(makeUnit({
      uid: `p${i}`, bossId: pick.bossId, championId: pick.championId || null,
      relicId: pick.relicId || null, itemId: pick.itemId || null, upgrades,
      level: (levels && levels[pick.bossId]) || 1,
      championRank: (championRanks && pick.championId && championRanks[pick.championId]) || 1,
      team: 'player', x, y, link: linkMap[pick.bossId] || 0,
    }));
  });
  stage.enemies.forEach((e, i) => {
    units.push(makeUnit({
      uid: `e${i}`, bossId: e.boss, team: 'enemy', x: e.x, y: e.y,
      scale, isBoss: !!e.isBoss, elite: !!e.elite, championId: e.championId || null,
      recruitTarget: !!e.recruit, affixes: ngAffixes,
    }));
  });

  // NPC allies (protect objectives): player-team units auto-played by the AI.
  (stage.allies || []).forEach((a, i) => {
    const ally = makeUnit({
      uid: `a${i}`, bossId: a.boss, team: 'player', x: a.x, y: a.y, link: a.link || 0,
    });
    if (a.hpBonus) { ally.maxHp += a.hpBonus; ally.hp += a.hpBonus; }
    if (a.atkBonus) ally.atk += a.atkBonus;
    if (a.weak) {
      ally.maxHp = Math.max(10, Math.round(ally.maxHp * 0.55));
      ally.hp = ally.maxHp;
      ally.atk = Math.max(6, Math.round(ally.atk * 0.6));
      ally.weak = true;
    }
    ally.npc = true;
    ally.protected = !!a.protected;
    ally.sideGoal = !!a.sideGoal;
    units.push(ally);
  });

  const state = {
    stageId, stage, w: mapW, h: mapH, terrain, units,
    round: 1, order: [], turnIdx: 0, activeUid: null,
    objective: stage.objective, result: null, log: [],
    runes: (stage.runes || []).map(([x, y]) => ({ x, y })),
    gates: (stage.gates || []).map(([x, y]) => ({ x, y })),
    flagPos: stage.flag ? { x: stage.flag[0], y: stage.flag[1] } : null,
    flagSpawn: stage.flag ? { x: stage.flag[0], y: stage.flag[1] } : null,
    flagHome: stage.flagHome ? { x: stage.flagHome[0], y: stage.flagHome[1] } : null,
    flagCarrier: null,
    hillTiles: (stage.hill || []).map(([x, y]) => ({ x, y })),
    zones: (stage.zones || []).map(([x, y]) => ({ x, y })),
    progress: 0,
    enemyProgress: 0,
    obstacles,
    waves: (stage.waves || []).map(w => ({ ...w, spawned: false })),
    events: (stage.events || []).map(e => ({ ...e, spawned: false })),
    scale, baseScale, difficulty: diff.id, ngPlus: ng, ngAffixes,
    gauntletWave: stage.objective.type === 'gauntlet' ? 1 : 0,
    gauntletCleared: 0,
    gauntletPending: false,
    bossrushIndex: 0,
    bossrushTotal: stage.objective.type === 'bossrush' ? BOSSRUSH_TOTAL : 0,
    bossrushPending: false,
    worldBoss: !!stage.worldboss,
  };
  // Calling Horn: each held horn summons a loyal Ghoul (AI-controlled ally).
  const hornCount = squad.slice(0, Math.min(squad.length, stage.playerSpawns.length)).filter(p => p.itemId === 'horn').length;
  for (let i = 0; i < hornCount; i++) {
    const spawn = stage.playerSpawns[Math.min(i, stage.playerSpawns.length - 1)];
    const tile = freeTileNear(state, spawn[0], spawn[1]);
    if (!tile) continue;
    const summoned = makeUnit({
      uid: `h${i}`, bossId: HORN_MINION, team: 'player', x: tile.x, y: tile.y, link: 0,
    });
    summoned.npc = true;
    summoned.summoned = true;
    state.units.push(summoned);
    log(state, `A loyal ${BOSSES[HORN_MINION] ? BOSSES[HORN_MINION].name : 'ally'} answers the Calling Horn!`);
  }
  startRound(state);
  return state;
}

function log(state, text) {
  state.log.push({ round: state.round, text });
  if (state.log.length > 100) state.log.shift();
}

// ---------------------------------------------------------------------------
// Turn flow
// ---------------------------------------------------------------------------
// Nearest walkable, unoccupied tile to (x,y) — used to place wave spawns when
// their preferred tile is blocked or already occupied.
function freeTileNear(state, x, y) {
  for (let radius = 0; radius < Math.max(state.w, state.h); radius++) {
    const cands = [];
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.abs(dx) + Math.abs(dy) !== radius) continue;
        const nx = x + dx, ny = y + dy;
        if (!inBounds(state, nx, ny)) continue;
        if (blocksMovement(state, nx, ny)) continue;
        if (unitAt(state, nx, ny)) continue;
        cands.push({ x: nx, y: ny });
      }
    }
    if (cands.length) {
      cands.sort((a, b) => a.y - b.y || a.x - b.x);
      return cands[0];
    }
  }
  return null;
}

// Spawns any reinforcement waves scheduled for the current round.
function spawnWavesForRound(state) {
  for (const wave of state.waves) {
    if (wave.spawned || wave.round > state.round) continue;
    wave.spawned = true;
    const spawned = [];
    for (const e of wave.enemies) {
      const tile = freeTileNear(state, e.x, e.y);
      if (!tile) continue;
      const uid = `e${state.units.filter(u => u.team === 'enemy').length}`;
      state.units.push(makeUnit({
        uid, bossId: e.boss, team: 'enemy', x: tile.x, y: tile.y,
        scale: state.scale, isBoss: !!e.isBoss, championId: e.championId || null,
        affixes: state.ngAffixes || [],
      }));
      spawned.push(BOSSES[e.boss].name);
    }
    if (spawned.length) log(state, `Reinforcements arrive: ${spawned.join(', ')}.`);
  }
}

// Applies any battlefield events scheduled for the start of the current round
// (terrain changes such as lava eruptions, or status pulses such as whispers).
function resolveRoundStart(state) {
  for (const ev of state.events) {
    if (ev.spawned || ev.round !== state.round) continue;
    ev.spawned = true;
    if (ev.type === 'terrain') {
      for (const [x, y] of ev.tiles || []) {
        if (!inBounds(state, x, y)) continue;
        if (terrainAt(state, x, y) === 'cracked' && state.obstacles) delete state.obstacles[key(x, y)];
        state.terrain[y][x] = ev.to;
      }
      log(state, ev.text || 'The battlefield shifts.');
    } else if (ev.type === 'status') {
      const sides = ev.side === 'all' ? ['player', 'enemy'] : [ev.side || 'player'];
      let status = null;
      if (ev.effect === 'silence') status = { kind: 'silence', turns: ev.turns || 1 };
      else if (ev.effect === 'vulnerable') status = { kind: 'vulnerable', pct: ev.pct || 25, turns: ev.turns || 2 };
      else if (ev.effect === 'burn') status = { kind: 'burn', dmg: ev.dmg || 6, turns: ev.turns || 2 };
      else if (ev.effect === 'slow') status = { kind: 'slow', turns: ev.turns || 1 };
      if (status) {
        for (const side of sides) {
          for (const u of aliveUnits(state, side)) {
            if (status.kind === 'burn' && u.type === 'fire') continue;
            addStatus(u, status);
          }
        }
      }
      log(state, ev.text || 'A dark omen washes over the field.');
    }
  }
}

function spawnNextGauntletWave(state) {
  const nextWave = (state.gauntletWave || 1) + 1;
  const info = gauntletWave(nextWave);
  state.gauntletWave = nextWave;
  state.gauntletCleared = (state.gauntletCleared || 0) + 1;
  state.gauntletPending = false;
  const spawned = [];
  for (const e of info.enemies) {
    const tile = freeTileNear(state, e.x, e.y);
    if (!tile) continue;
    const uid = `e${state.units.filter(u => u.team === 'enemy').length}`;
    state.units.push(makeUnit({
      uid, bossId: e.boss, team: 'enemy', x: tile.x, y: tile.y,
      scale: (state.baseScale || state.scale) * info.scale,
      isBoss: !!e.isBoss, affixes: state.ngAffixes || [],
    }));
    spawned.push(BOSSES[e.boss] ? BOSSES[e.boss].name : e.boss);
  }
  log(state, `Gauntlet wave ${nextWave} arrives — ${spawned.join(', ')}.`);
}

function spawnNextBossrushBoss(state) {
  const idx = (state.bossrushIndex || 0) + 1;
  const enc = bossrushEncounter(idx);
  if (!enc) { state.result = 'win'; state.activeUid = null; return; }
  state.bossrushIndex = idx;
  state.bossrushPending = false;
  const spots = [[8, 4], [9, 4], [8, 3], [9, 3], [8, 5], [9, 5]];
  const list = [{ boss: enc.boss, isBoss: true }];
  if (enc.minion) list.push({ boss: enc.minion, isBoss: false });
  const names = [];
  list.forEach((e, i) => {
    const anchor = spots[i % spots.length];
    const tile = freeTileNear(state, anchor[0], anchor[1]);
    if (!tile) return;
    const uid = `e${state.units.filter(u => u.team === 'enemy').length}`;
    state.units.push(makeUnit({
      uid, bossId: e.boss, team: 'enemy', x: tile.x, y: tile.y,
      scale: (state.baseScale || state.scale) * enc.scale, isBoss: e.isBoss,
      affixes: state.ngAffixes || [],
    }));
    names.push(BOSSES[e.boss] ? BOSSES[e.boss].name : e.boss);
  });
  log(state, `Boss Rush ${idx + 1}/${state.bossrushTotal}: ${names.join(' & ')} enter the arena!`);
}

function startRound(state) {
  if (state.objective.type === 'gauntlet' && state.gauntletPending) spawnNextGauntletWave(state);
  if (state.objective.type === 'bossrush' && state.bossrushPending) spawnNextBossrushBoss(state);
  resolveRoundStart(state);
  spawnWavesForRound(state);
  state.order = state.units
    .filter(u => u.alive)
    .sort((a, b) => (b.spd - a.spd)
      || ((a.team === 'player' ? 0 : 1) - (b.team === 'player' ? 0 : 1))
      || a.uid.localeCompare(b.uid))
    .map(u => u.uid);
  state.turnIdx = 0;
  beginTurn(state);
}

function beginTurn(state) {
  const u = state.order[state.turnIdx] ? getUnit(state, state.order[state.turnIdx]) : null;
  if (!u || !u.alive) { advanceTurn(state); return; }
  state.activeUid = u.uid;
  u.moved = false;
  u.acted = false;
  u.turnX = u.x;
  u.turnY = u.y;
  if (u.skillCd > 0) u.skillCd -= 1;
}

function advanceTurn(state) {
  state.turnIdx += 1;
  while (state.turnIdx < state.order.length && !getUnit(state, state.order[state.turnIdx]).alive) {
    state.turnIdx += 1;
  }
  if (state.turnIdx >= state.order.length) {
    state.round += 1;
    resolveRoundEnd(state);
    if (state.result) { state.activeUid = null; return; }
    if (state.round > MAX_ROUNDS) { state.result = 'draw'; state.activeUid = null; return; }
    startRound(state);
  } else {
    beginTurn(state);
  }
}

// Which side (if any) controls a rune tile right now. An enemy on the tile
// contests it, so both sides together count as contested (for the player).
export function runeHolder(state, rune) {
  const occ = state.units.filter(u => u.alive && u.x === rune.x && u.y === rune.y);
  const p = occ.some(u => u.team === 'player');
  const e = occ.some(u => u.team === 'enemy');
  if (p && !e) return 'player';
  if (e && !p) return 'enemy';
  if (p && e) return 'contested';
  return 'neutral';
}

export function controlledRunes(state, team = 'player') {
  return (state.runes || []).filter(r => runeHolder(state, r) === team);
}

// Capture the Flag: the banner is carried by a living unit or rests at its stand.
export function flagPosition(state) {
  if (!state.flagPos) return null;
  if (state.flagCarrier) {
    const carrier = getUnit(state, state.flagCarrier);
    if (carrier && carrier.alive) return { x: carrier.x, y: carrier.y };
  }
  return { x: state.flagPos.x, y: state.flagPos.y };
}

// King of the Hill: who (if anyone) controls the central zone right now.
export function hillHolder(state) {
  const tiles = state.hillTiles || [];
  if (!tiles.length) return 'neutral';
  const occ = state.units.filter(u => u.alive && tiles.some(t => t.x === u.x && t.y === u.y));
  const p = occ.some(u => u.team === 'player');
  const e = occ.some(u => u.team === 'enemy');
  if (p && !e) return 'player';
  if (e && !p) return 'enemy';
  if (p && e) return 'contested';
  return 'neutral';
}

// Domination: count how many shrines each side holds exclusively.
export function zoneControl(state) {
  const zones = state.zones || [];
  let player = 0, enemy = 0;
  for (const z of zones) {
    const occ = state.units.filter(u => u.alive && u.x === z.x && u.y === z.y);
    const p = occ.some(u => u.team === 'player');
    const e = occ.some(u => u.team === 'enemy');
    if (p && !e) player += 1;
    else if (e && !p) enemy += 1;
  }
  return { player, enemy, total: zones.length };
}

// Scoring that happens as a round closes, before the next round begins.
function resolveRoundEnd(state) {
  if (state.result) return;
  const obj = state.objective;
  if (obj.type === 'capture') {
    const held = controlledRunes(state, 'player').length;
    if (held > 0) {
      state.progress = (state.progress || 0) + held;
      log(state, `Runes bound: ${Math.min(state.progress, obj.need)}/${obj.need} (+${held}).`);
    }
  } else if (obj.type === 'hill') {
    const holder = hillHolder(state);
    if (holder === 'player') {
      state.progress = (state.progress || 0) + 1;
      log(state, `Hill held: ${Math.min(state.progress, obj.need)}/${obj.need}.`);
    } else if (holder === 'enemy') {
      state.enemyProgress = (state.enemyProgress || 0) + 1;
      log(state, `Enemy holds the hill: ${Math.min(state.enemyProgress, obj.need)}/${obj.need}.`);
    } else if (holder === 'contested') {
      log(state, 'The hill is contested — no point scored.');
    }
  } else if (obj.type === 'domination') {
    const zc = zoneControl(state);
    if (zc.player > zc.enemy) {
      state.progress = (state.progress || 0) + 1;
      log(state, `Shrines held ${zc.player}/${zc.total}: ${Math.min(state.progress, obj.need)}/${obj.need}.`);
    } else if (zc.enemy > zc.player) {
      state.enemyProgress = (state.enemyProgress || 0) + 1;
      log(state, `Enemy holds ${zc.enemy}/${zc.total} shrines: ${Math.min(state.enemyProgress, obj.need)}/${obj.need}.`);
    } else {
      log(state, `Shrines contested (${zc.player} each) — no point scored.`);
    }
  }
  checkResult(state);
}

export function checkResult(state) {
  if (state.result) return state.result;
  const players = aliveUnits(state, 'player');
  const enemies = aliveUnits(state, 'enemy');
  if (players.length === 0) state.result = 'lose';
  else if (state.objective.type === 'protect') {
    const ward = protectedAlly(state);
    if (!ward || !ward.alive) state.result = 'lose';
    else if (state.round > state.objective.rounds) state.result = 'win';
  }
  else if (state.objective.type === 'gauntlet') {
    if (enemies.length === 0) state.gauntletPending = true; // next wave spawns at round start
  }
  else if (state.objective.type === 'bossrush') {
    if (enemies.length === 0) {
      if ((state.bossrushIndex || 0) + 1 >= (state.bossrushTotal || 1)) state.result = 'win';
      else state.bossrushPending = true; // next boss spawns at round start
    }
  }
  else if (state.objective.type === 'rout') {
    if (enemies.length === 0) state.result = 'win';
  }
  else if (state.objective.type === 'assassinate') {
    const boss = objectiveBoss(state);
    if (!boss || !boss.alive) state.result = 'win';
  } else if (state.objective.type === 'survive') {
    if (state.round > state.objective.rounds) state.result = 'win';
  } else if (state.objective.type === 'capture') {
    if ((state.progress || 0) >= state.objective.need) state.result = 'win';
  } else if (state.objective.type === 'escape') {
    if (players.length > 0 && players.every(u => isGateTile(state, u.x, u.y))) state.result = 'win';
  } else if (state.objective.type === 'flag') {
    const carrier = state.flagCarrier ? getUnit(state, state.flagCarrier) : null;
    if (carrier && carrier.alive && state.flagHome
      && carrier.x === state.flagHome.x && carrier.y === state.flagHome.y) state.result = 'win';
  } else if (state.objective.type === 'hill') {
    if ((state.progress || 0) >= state.objective.need) state.result = 'win';
    else if ((state.enemyProgress || 0) >= state.objective.need) state.result = 'lose';
  } else if (state.objective.type === 'domination') {
    if ((state.progress || 0) >= state.objective.need) state.result = 'win';
    else if ((state.enemyProgress || 0) >= state.objective.need) state.result = 'lose';
  }
  return state.result;
}

// ---------------------------------------------------------------------------
// Movement
// ---------------------------------------------------------------------------
export function reachableTiles(state, uid) {
  const u = getUnit(state, uid);
  const out = new Map();
  if (!u || !u.alive || u.moved) return out;
  const max = moveRange(u);
  const best = new Map([[key(u.x, u.y), 0]]);
  const frontier = [{ x: u.x, y: u.y, cost: 0 }];

  while (frontier.length) {
    let bi = 0;
    for (let i = 1; i < frontier.length; i++) if (frontier[i].cost < frontier[bi].cost) bi = i;
    const cur = frontier.splice(bi, 1)[0];
    if (cur.cost > best.get(key(cur.x, cur.y))) continue;

    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(state, nx, ny)) continue;
      if (blocksMovement(state, nx, ny)) continue;
      const t = terrainAt(state, nx, ny);
      const occ = unitAt(state, nx, ny);
      if (occ && occ.team !== u.team) continue; // enemies block movement
      const nc = cur.cost + terrainMoveCost(u, t);
      if (nc > max) continue;
      if (nc < (best.get(key(nx, ny)) ?? Infinity)) {
        best.set(key(nx, ny), nc);
        frontier.push({ x: nx, y: ny, cost: nc });
      }
    }
  }
  for (const [k, cost] of best) {
    if (k === key(u.x, u.y)) continue;
    const [x, y] = parseKey(k);
    if (unitAt(state, x, y)) continue; // may pass through allies, cannot stop on them
    out.set(k, cost);
  }
  return out;
}

export function moveUnit(state, uid, x, y) {
  const u = getUnit(state, uid);
  if (!u || !u.alive || state.activeUid !== uid) return false;
  if (u.moved) return false;
  if (!reachableTiles(state, uid).has(key(x, y))) return false;
  u.x = x; u.y = y; u.moved = true;
  if (state.objective.type === 'flag' && state.flagPos && !state.flagCarrier
    && u.team === 'player' && u.x === state.flagPos.x && u.y === state.flagPos.y) {
    state.flagCarrier = u.uid;
    log(state, `${u.name} seizes the enemy banner!`);
  }
  checkResult(state);
  return true;
}

export function canUndoMove(state, uid) {
  const u = getUnit(state, uid);
  if (!u || !u.alive || state.result || state.activeUid !== uid) return false;
  if (!u.moved || u.acted) return false;
  if (u.x === u.turnX && u.y === u.turnY) return false;
  if (unitAt(state, u.turnX, u.turnY)) return false;
  return true;
}

// Takes back the move made this turn. Only possible before the unit acts.
export function undoMove(state, uid) {
  if (!canUndoMove(state, uid)) return false;
  const u = getUnit(state, uid);
  u.x = u.turnX;
  u.y = u.turnY;
  u.moved = false;
  return true;
}

// ---------------------------------------------------------------------------
// Line of sight & targeting
// ---------------------------------------------------------------------------
export function hasLos(state, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const steps = Math.max(Math.abs(dx), Math.abs(dy)) * 4;
  if (steps === 0) return true;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.round(x1 + dx * t);
    const y = Math.round(y1 + dy * t);
    if ((x === x1 && y === y1) || (x === x2 && y === y2)) continue;
    if (blocksLos(state, x, y)) return false;
  }
  return true;
}

export function attackTargetsFrom(state, u, ox, oy) {
  return enemiesOf(state, u).filter(e => {
    const d = Math.abs(e.x - ox) + Math.abs(e.y - oy);
    if (d > u.range) return false;
    return u.range === 1 || hasLos(state, ox, oy, e.x, e.y);
  });
}

export function attackTargets(state, uid) {
  const u = getUnit(state, uid);
  if (!u || !u.alive || u.acted) return [];
  return attackTargetsFrom(state, u, u.x, u.y);
}

// ---------------------------------------------------------------------------
// Destructible cracked walls
// ---------------------------------------------------------------------------
export function obstacleTargetsFrom(state, u, ox, oy) {
  const out = [];
  for (let y = 0; y < state.h; y++) {
    for (let x = 0; x < state.w; x++) {
      if (terrainAt(state, x, y) !== 'cracked') continue;
      const d = Math.abs(x - ox) + Math.abs(y - oy);
      if (d === 0 || d > u.range) continue;
      if (u.range > 1 && !hasLos(state, ox, oy, x, y)) continue;
      out.push({ x, y });
    }
  }
  return out;
}

function damageObstacle(state, x, y, amount, events) {
  if (terrainAt(state, x, y) !== 'cracked') return false;
  const k = key(x, y);
  const before = obstacleHp(state, x, y) || CRACKED_WALL_HP;
  const hp = before - amount;
  if (hp <= 0) {
    if (state.obstacles) delete state.obstacles[k];
    state.terrain[y][x] = 'floor';
    events.push({ type: 'break', x, y });
    log(state, 'A cracked wall shatters.');
    return true;
  }
  if (state.obstacles) state.obstacles[k] = hp;
  events.push({ type: 'crack', x, y, amount, hp, maxHp: CRACKED_WALL_HP });
  return false;
}

// Basic attack against a cracked wall tile. Consumes the unit's action.
export function attackObstacle(state, uid, x, y) {
  const u = validateTurn(state, uid);
  if (!u) return [];
  if (!obstacleTargetsFrom(state, u, u.x, u.y).some(t => t.x === x && t.y === y)) return [];
  const events = [];
  const amount = Math.max(1, Math.round(effAtk(u) * terrainDamageMult(state, u)));
  damageObstacle(state, x, y, amount, events);
  log(state, `${u.name} strikes the cracked wall for ${amount}.`);
  u.acted = true;
  return events;
}

export function previewObstacle(state, uid, x, y) {
  const u = getUnit(state, uid);
  if (!u) return null;
  const amount = Math.max(1, Math.round(effAtk(u) * terrainDamageMult(state, u)));
  const hp = obstacleHp(state, x, y);
  return { x, y, amount, hp, hpAfter: Math.max(0, hp - amount), breaks: amount >= hp };
}

// Every board tile a skill's area covers (used to damage cracked walls in the
// blast; enemy hits are still computed by skillHitsFrom).
export function skillAreaTilesFrom(state, u, ox, oy, tx, ty) {
  const s = BOSSES[u.bossId].skill;
  const out = [];
  const seen = new Set();
  const push = (x, y) => {
    if (!inBounds(state, x, y)) return;
    const k = key(x, y);
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ x, y });
  };
  if (s.shape === 'single') {
    push(tx, ty);
  } else if (s.shape === 'burst' || s.shape === 'self') {
    const cx = s.shape === 'burst' ? tx : ox;
    const cy = s.shape === 'burst' ? ty : oy;
    for (let dy = -s.radius; dy <= s.radius; dy++) {
      for (let dx = -s.radius; dx <= s.radius; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > s.radius) continue;
        push(cx + dx, cy + dy);
      }
    }
  } else if (s.shape === 'line') {
    const dx = Math.sign(tx - ox), dy = Math.sign(ty - oy);
    if ((dx !== 0 && dy !== 0) || (dx === 0 && dy === 0)) return out;
    for (let i = 1; i <= s.length; i++) {
      const x = ox + dx * i, y = oy + dy * i;
      if (!inBounds(state, x, y)) break;
      const t = terrainAt(state, x, y);
      if (t === 'wall') break;
      push(x, y);
      if (t === 'cracked') break;
      if (x === tx && y === ty) break;
    }
  } else if (s.shape === 'cone') {
    const dx = Math.sign(tx - ox), dy = Math.sign(ty - oy);
    if ((dx !== 0 && dy !== 0) || (dx === 0 && dy === 0)) return out;
    const reach = Math.min(s.length, Math.abs(tx - ox) + Math.abs(ty - oy));
    for (const t of coneTilesFrom(state, ox, oy, dx, dy, reach)) push(t.x, t.y);
  }
  return out;
}

// All tiles `unit` could hit next turn with a basic attack: every tile it can
// move to (ignoring its current moved flag) plus its attack range from there.
// Used by the optional Threat overlay so players can see enemy reach.
export function threatTiles(state, unit) {
  if (!unit || !unit.alive) return [];
  const max = moveRange(unit);
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    let bi = 0;
    for (let i = 1; i < frontier.length; i++) if (frontier[i].cost < frontier[bi].cost) bi = i;
    const cur = frontier.splice(bi, 1)[0];
    if (cur.cost > best.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(state, nx, ny) || blocksMovement(state, nx, ny)) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.team !== unit.team) continue; // enemies block movement
      const nc = cur.cost + terrainMoveCost(unit, terrainAt(state, nx, ny));
      if (nc > max) continue;
      if (nc < (best.get(key(nx, ny)) ?? Infinity)) {
        best.set(key(nx, ny), nc);
        frontier.push({ x: nx, y: ny, cost: nc });
      }
    }
  }
  const positions = [];
  for (const [k] of best) {
    const [x, y] = parseKey(k);
    const occ = unitAt(state, x, y);
    if (occ && occ.uid !== unit.uid) continue; // cannot stop on another unit
    positions.push({ x, y });
  }
  const out = new Set();
  for (const p of positions) {
    for (let y = 0; y < state.h; y++) {
      for (let x = 0; x < state.w; x++) {
        const d = Math.abs(x - p.x) + Math.abs(y - p.y);
        if (d === 0 || d > unit.range) continue;
        if (unit.range > 1 && !hasLos(state, p.x, p.y, x, y)) continue;
        out.add(key(x, y));
      }
    }
  }
  return [...out];
}

// Tiles of a cone aimed along one cardinal direction: 1 tile wide at distance 1,
// then 3 tiles wide (perpendicular offset -1, 0, +1) up to `length` tiles away.
// Each of the three sub-rays stops at walls (and walls never get added).
export function coneTilesFrom(state, ox, oy, dx, dy, length) {
  const px = -dy, py = dx; // perpendicular unit vector
  const tiles = [];
  const seen = new Set();
  for (const p of [-1, 0, 1]) {
    for (let a = (p === 0 ? 1 : 2); a <= length; a++) {
      const x = ox + dx * a + px * p;
      const y = oy + dy * a + py * p;
      if (!inBounds(state, x, y)) break;
      const t = terrainAt(state, x, y);
      if (t === 'wall') break;
      const k = key(x, y);
      if (!seen.has(k)) { seen.add(k); tiles.push({ x, y }); }
      if (t === 'cracked') break;
    }
  }
  return tiles;
}

// UI helper: the cone tiles for an aim tile (direction = origin -> aim).
export function coneTilesFor(state, ox, oy, tile, length) {
  const dx = Math.sign(tile.x - ox), dy = Math.sign(tile.y - oy);
  if ((dx !== 0 && dy !== 0) || (dx === 0 && dy === 0)) return [];
  const reach = Math.min(length, Math.abs(tile.x - ox) + Math.abs(tile.y - oy));
  return coneTilesFrom(state, ox, oy, dx, dy, reach);
}

export function skillTargetsFrom(state, u, ox, oy) {
  const s = BOSSES[u.bossId].skill;
  const enemies = enemiesOf(state, u);
  const out = [];
  const origin = { x: ox, y: oy };

  if (s.shape === 'single') {
    for (const e of enemies) {
      const d = Math.abs(e.x - ox) + Math.abs(e.y - oy);
      if (d <= s.range && (s.range === 1 || hasLos(state, ox, oy, e.x, e.y))) out.push({ x: e.x, y: e.y });
    }
  } else if (s.shape === 'burst') {
    for (let y = 0; y < state.h; y++) {
      for (let x = 0; x < state.w; x++) {
        const d = Math.abs(x - ox) + Math.abs(y - oy);
        if (d > s.range) continue;
        if (!s.ignoreLos && !hasLos(state, ox, oy, x, y)) continue;
        if (enemies.some(e => Math.abs(e.x - x) + Math.abs(e.y - y) <= s.radius)) out.push({ x, y });
      }
    }
  } else if (s.shape === 'self') {
    if (enemies.some(e => dist(e, origin) <= s.radius)) out.push({ x: ox, y: oy });
  } else if (s.shape === 'line') {
    for (const [dx, dy] of DIRS) {
      for (let i = 1; i <= s.length; i++) {
        const x = ox + dx * i, y = oy + dy * i;
        if (!inBounds(state, x, y)) break;
        if (blocksLos(state, x, y)) break;
        if (enemies.some(e => e.x === x && e.y === y)) out.push({ x, y });
      }
    }
  } else if (s.shape === 'cone') {
    // One aim tile per direction: the furthest open tile along the centre ray,
    // offered only if the cone would hit at least one enemy.
    for (const [dx, dy] of DIRS) {
      let reach = 0;
      for (let i = 1; i <= s.length; i++) {
        const x = ox + dx * i, y = oy + dy * i;
        if (!inBounds(state, x, y) || blocksLos(state, x, y)) break;
        reach = i;
      }
      if (reach === 0) continue;
      const tiles = coneTilesFrom(state, ox, oy, dx, dy, reach);
      if (tiles.some(t => enemies.some(e => e.x === t.x && e.y === t.y))) {
        out.push({ x: ox + dx * reach, y: oy + dy * reach });
      }
    }
  }
  return out;
}

export function skillTargets(state, uid) {
  const u = getUnit(state, uid);
  if (!u || !u.alive || u.acted || u.skillCd > 0 || hasStatus(u, 'silence')) return [];
  return skillTargetsFrom(state, u, u.x, u.y);
}

export function skillHitsFrom(state, u, ox, oy, tx, ty) {
  const s = BOSSES[u.bossId].skill;
  const enemies = enemiesOf(state, u);

  if (s.shape === 'single') {
    return enemies.filter(e => e.x === tx && e.y === ty);
  }
  if (s.shape === 'burst') {
    return enemies.filter(e => Math.abs(e.x - tx) + Math.abs(e.y - ty) <= s.radius);
  }
  if (s.shape === 'self') {
    return enemies.filter(e => Math.abs(e.x - ox) + Math.abs(e.y - oy) <= s.radius);
  }
  if (s.shape === 'line') {
    const dx = Math.sign(tx - ox), dy = Math.sign(ty - oy);
    if ((dx !== 0 && dy !== 0) || (dx === 0 && dy === 0)) return [];
    const hits = [];
    for (let i = 1; i <= s.length; i++) {
      const x = ox + dx * i, y = oy + dy * i;
      if (!inBounds(state, x, y)) break;
      if (terrainAt(state, x, y) === 'wall') break;
      if (blocksLos(state, x, y)) break;
      for (const e of enemies) if (e.x === x && e.y === y) hits.push(e);
      if (x === tx && y === ty) break;
    }
    return hits;
  }
  if (s.shape === 'cone') {
    const dx = Math.sign(tx - ox), dy = Math.sign(ty - oy);
    if ((dx !== 0 && dy !== 0) || (dx === 0 && dy === 0)) return [];
    const reach = Math.min(s.length, Math.abs(tx - ox) + Math.abs(ty - oy));
    const tiles = coneTilesFrom(state, ox, oy, dx, dy, reach);
    return enemies.filter(e => tiles.some(t => t.x === e.x && t.y === e.y));
  }
  return [];
}

// ---------------------------------------------------------------------------
// Damage & effects
// ---------------------------------------------------------------------------
export function calcDamage(attacker, target, power = 1, bonus = 1) {
  const mult = typeMult(attacker.type, target.type);
  const vuln = statusOf(target, 'vulnerable');
  const vulnMul = vuln ? 1 + vuln.pct / 100 : 1;
  const relic = attacker.team === 'player' && attacker.relicId ? RELIC_BY_ID[attacker.relicId] : null;
  const exec = relic && relic.execute && target.maxHp > 0 && target.hp / target.maxHp <= 0.35 ? 1 + relic.execute : 1;
  const raw = effAtk(attacker) * power * mult * (1 - target.def / (target.def + 40)) * vulnMul * bonus * exec;
  return { amount: Math.max(1, Math.round(raw)), mult };
}

function absorbShield(u, incoming) {
  let rest = incoming;
  for (const s of u.statuses) {
    if (s.kind !== 'shield' || rest <= 0) continue;
    const a = Math.min(s.amount, rest);
    s.amount -= a;
    rest -= a;
  }
  u.statuses = u.statuses.filter(s => s.kind !== 'shield' || s.amount > 0);
  return rest;
}

// Handles a unit reaching 0 HP (revive item may save them; recruit targets
// announce their defeat for field recruitment).
function handleDeath(state, target, events) {
  if (target.hp > 0 || !target.alive) return false;
  if (target.itemId === 'revive' && !target.itemUsed) {
    target.itemUsed = true;
    target.hp = Math.max(1, Math.round(target.maxHp * REVIVE_HP_PCT));
    events.push({ type: 'revive', uid: target.uid, x: target.x, y: target.y, amount: target.hp });
    log(state, `${target.name}'s Revive Sigil flares — back on their feet!`);
    return false;
  }
  // Capture the Flag: if the carrier falls, the banner returns to its stand.
  if (state.objective.type === 'flag' && state.flagCarrier === target.uid) {
    state.flagCarrier = null;
    if (state.flagSpawn) state.flagPos = { ...state.flagSpawn };
    log(state, `${target.name} falls and the banner returns to its stand.`);
  }
  // Two-phase bosses (Deathwing): rise once as their second phase with adds.
  const bossDef = BOSSES[target.bossId];
  if (target.team === 'enemy' && bossDef && bossDef.phase2 && (target.phase || 1) === 1) {
    const cfg = bossDef.phase2;
    target.phase = 2;
    target.phaseName = cfg.name;
    target.hp = Math.max(1, Math.round(target.maxHp * (cfg.hpPct || 0.5)));
    if (cfg.atkMult) target.atk = Math.round(target.atk * cfg.atkMult);
    target.skillCd = 0;
    events.push({ type: 'phase', uid: target.uid, x: target.x, y: target.y, name: cfg.name });
    log(state, `${target.name} falls — and rises as ${cfg.name}!`);
    for (const addBoss of cfg.adds || []) {
      const tile = freeTileNear(state, 9, 0);
      if (!tile) continue;
      const uid = `e${state.units.filter(u => u.team === 'enemy').length}`;
      const add = makeUnit({
        uid, bossId: addBoss, team: 'enemy', x: tile.x, y: tile.y, scale: target.scale,
        affixes: state.ngAffixes || [],
      });
      state.units.push(add);
    }
    if (cfg.adds && cfg.adds.length) log(state, `${cfg.name} calls his brood to the field!`);
    return false;
  }
  target.alive = false;
  events.push({
    type: 'kill', uid: target.uid, x: target.x, y: target.y,
    bossId: target.bossId, unitType: target.type, team: target.team,
  });
  if (target.recruitTarget) events.push({ type: 'recruit', uid: target.uid, x: target.x, y: target.y });
  return true;
}

function damageUnit(state, attacker, target, power, events) {
  const { amount, mult } = calcDamage(attacker, target, power, terrainDamageMult(state, attacker));
  const toHp = absorbShield(target, amount);
  target.hp = Math.max(0, target.hp - toHp);
  events.push({
    type: 'damage', uid: target.uid, x: target.x, y: target.y, amount, toHp, mult,
    high: terrainDamageMult(state, attacker) > 1,
    fromUid: attacker.uid, fromType: attacker.type, fromX: attacker.x, fromY: attacker.y,
  });
  // Held utility items: auto-trigger once when the holder falls to half HP or below.
  const autoItem = target.itemId === 'potion' || target.itemId === 'fullheal' || target.itemId === 'cleanse';
  if (target.hp > 0 && target.alive && !target.itemUsed && autoItem && target.hp <= target.maxHp * 0.5) {
    if (target.itemId === 'cleanse') {
      target.itemUsed = true;
      const beforeCount = target.statuses.length;
      target.statuses = target.statuses.filter(s => !['slow', 'burn', 'silence', 'vulnerable', 'root'].includes(s.kind));
      if (target.statuses.length !== beforeCount) {
        events.push({ type: 'cleanse', uid: target.uid, x: target.x, y: target.y });
      }
      target.statuses.push({ kind: 'shield', amount: CLEANSE_SHIELD });
      events.push({ type: 'buff', uid: target.uid, x: target.x, y: target.y, text: `Shield ${CLEANSE_SHIELD}` });
      log(state, `${target.name}'s Cleansing Tonic purges afflictions and raises a ${CLEANSE_SHIELD}-point ward.`);
    } else {
      const healing = target.itemId === 'fullheal' ? FULL_RESTORE_HEAL : POTION_HEAL;
      const before = target.hp;
      target.hp = Math.min(target.maxHp, target.hp + healing);
      target.itemUsed = true;
      const healed = target.hp - before;
      if (target.itemId === 'fullheal') {
        const beforeCount = target.statuses.length;
        target.statuses = target.statuses.filter(s => !['slow', 'burn', 'silence', 'vulnerable', 'root'].includes(s.kind));
        if (target.statuses.length !== beforeCount) {
          events.push({ type: 'cleanse', uid: target.uid, x: target.x, y: target.y });
        }
      }
      if (healed > 0) {
        events.push({ type: 'heal', uid: target.uid, x: target.x, y: target.y, amount: healed });
        log(state, `${target.name}'s ${target.itemId === 'fullheal' ? 'Full Restore' : 'Potion'} restores ${healed} HP.`);
      }
    }
  }
  const killed = target.hp === 0 && target.alive ? handleDeath(state, target, events) : false;
  return { amount, mult, toHp, killed };
}

function validateTurn(state, uid) {
  const u = getUnit(state, uid);
  if (!u || !u.alive) return null;
  if (state.result) return null;
  if (state.activeUid !== uid) return null;
  if (u.acted) return null;
  return u;
}

// ---------------------------------------------------------------------------
// Actions (all return an array of events for the UI to animate)
// ---------------------------------------------------------------------------
export function performAttack(state, uid, targetUid) {
  const u = validateTurn(state, uid);
  if (!u) return [];
  const target = getUnit(state, targetUid);
  if (!target || !target.alive || target.team === u.team) return [];
  if (!attackTargetsFrom(state, u, u.x, u.y).some(e => e.uid === targetUid)) return [];

  const events = [];
  const res = damageUnit(state, u, target, 1, events);
  const tag = res.mult > 1 ? ' — super effective!' : res.mult < 1 ? ' — resisted.' : '';
  log(state, `${u.name} hits ${target.name} for ${res.amount}${tag}`);
  if (res.killed) log(state, `${target.name} falls.`);
  const relic = u.relicId ? RELIC_BY_ID[u.relicId] : null;
  let lifesteal = relic && relic.lifesteal ? relic.lifesteal : 0;
  for (const id of (u.affixes || [])) {
    const a = NG_PLUS_AFFIX_BY_ID[id];
    if (a && a.lifesteal) lifesteal += a.lifesteal;
  }
  if (lifesteal > 0 && res.amount > 0) {
    const before = u.hp;
    u.hp = Math.min(u.maxHp, u.hp + Math.round(res.amount * lifesteal));
    const healed = u.hp - before;
    if (healed > 0) {
      events.push({ type: 'heal', uid: u.uid, x: u.x, y: u.y, amount: healed });
      log(state, `${u.name} leeches ${healed} HP.`);
    }
  }
  if (target.alive && relic) {
    if (relic.onHitSlow && addStatus(target, { kind: 'slow', turns: 1 })) {
      events.push({ type: 'slow', uid: target.uid, x: target.x, y: target.y });
      log(state, `${target.name} is chilled by ${u.name}'s Frostbrand Rune.`);
    }
    if (relic.onHitBurn && addStatus(target, { kind: 'burn', dmg: relic.onHitBurn.dmg, turns: relic.onHitBurn.turns })) {
      events.push({ type: 'status', kind: 'burn', uid: target.uid, x: target.x, y: target.y });
      log(state, `${target.name} is set alight by ${u.name}'s Inferno Core.`);
    }
  }
  u.acted = true;
  checkResult(state);
  return events;
}

// Extra effects a boss skill applies to everything it hits.
function skillStatuses(skill) {
  const out = [];
  if (skill.slow) out.push({ kind: 'slow', turns: 1 });
  if (skill.silence) out.push({ kind: 'silence', turns: skill.silence });
  if (skill.vulnerable) out.push({ kind: 'vulnerable', pct: skill.vulnerable.pct, turns: skill.vulnerable.turns });
  if (skill.burn) out.push({ kind: 'burn', dmg: skill.burn.dmg, turns: skill.burn.turns });
  if (skill.root) out.push({ kind: 'root', turns: skill.root });
  return out;
}

// Knocks a unit `steps` tiles directly away from `origin` (the larger axis wins).
// Stops early if anything blocks the way. Returns true if the unit moved at all.
function pushUnit(state, target, origin, steps, events) {
  const dx = target.x - origin.x, dy = target.y - origin.y;
  if (dx === 0 && dy === 0) return false;
  let sx = 0, sy = 0;
  if (Math.abs(dx) >= Math.abs(dy)) sx = Math.sign(dx); else sy = Math.sign(dy);
  const fromX = target.x, fromY = target.y;
  let moved = 0;
  for (let i = 0; i < steps; i++) {
    const nx = target.x + sx, ny = target.y + sy;
    if (!inBounds(state, nx, ny)) break;
    if (blocksMovement(state, nx, ny)) break;
    if (unitAt(state, nx, ny)) break;
    target.x = nx; target.y = ny; moved += 1;
  }
  if (moved === 0) return false;
  events.push({ type: 'push', uid: target.uid, x: target.x, y: target.y, fromX, fromY });
  return true;
}

// Drags a unit `steps` tiles toward `origin` (the larger axis wins). Stops
// early if anything blocks the way. Returns true if the unit moved at all.
function pullUnit(state, target, origin, steps, events) {
  const dx = origin.x - target.x, dy = origin.y - target.y;
  if (dx === 0 && dy === 0) return false;
  let sx = 0, sy = 0;
  if (Math.abs(dx) >= Math.abs(dy)) sx = Math.sign(dx); else sy = Math.sign(dy);
  const fromX = target.x, fromY = target.y;
  let moved = 0;
  for (let i = 0; i < steps; i++) {
    const nx = target.x + sx, ny = target.y + sy;
    if (!inBounds(state, nx, ny)) break;
    if (blocksMovement(state, nx, ny)) break;
    if (unitAt(state, nx, ny)) break;
    target.x = nx; target.y = ny; moved += 1;
  }
  if (moved === 0) return false;
  events.push({ type: 'pull', uid: target.uid, x: target.x, y: target.y, fromX, fromY });
  return true;
}

export function useBossSkill(state, uid, tile) {
  const u = validateTurn(state, uid);
  if (!u || u.skillCd > 0 || hasStatus(u, 'silence')) return [];
  const skill = BOSSES[u.bossId].skill;
  const valid = skillTargetsFrom(state, u, u.x, u.y).some(t => t.x === tile.x && t.y === tile.y);
  if (!valid) return [];
  const targets = skillHitsFrom(state, u, u.x, u.y, tile.x, tile.y);
  if (targets.length === 0) return [];

  const events = [];
  const origin = { x: u.x, y: u.y };
  const statuses = skillStatuses(skill);
  let drained = 0;
  const power = skillPowerOf(u);
  const areaTiles = skillAreaTilesFrom(state, u, u.x, u.y, tile.x, tile.y);
  events.push({ type: 'skillfx', uid: u.uid, x: u.x, y: u.y, unitType: u.type, tiles: areaTiles });
  for (const t of targets) {
    const res = damageUnit(state, u, t, power, events);
    if (res.killed) log(state, `${t.name} falls.`);
    if (skill.drain && res.amount > 0) {
      const before = u.hp;
      u.hp = Math.min(u.maxHp, u.hp + Math.round(res.amount * skill.drain));
      drained += u.hp - before;
    }
    if (!t.alive) continue;
    if (skill.push && pushUnit(state, t, origin, skill.push, events)) {
      log(state, `${t.name} is thrown back.`);
    }
    if (skill.pull && pullUnit(state, t, origin, skill.pull, events)) {
      log(state, `${t.name} is dragged closer.`);
    }
    for (const st of statuses) {
      if (st.kind === 'burn' && t.type === 'fire') continue; // Fire bosses cannot burn
      if (st.kind === 'slow' && hasStatus(t, 'slow')) continue;
      if (!addStatus(t, st)) continue;
      events.push(st.kind === 'slow'
        ? { type: 'slow', uid: t.uid, x: t.x, y: t.y }
        : { type: 'status', kind: st.kind, uid: t.uid, x: t.x, y: t.y });
    }
  }
  if (drained > 0) {
    events.push({ type: 'heal', uid: u.uid, x: u.x, y: u.y, amount: drained });
    log(state, `${u.name} drains ${drained} HP.`);
  }
  // Blast/skill areas also chip cracked walls they cover.
  const wallDmg = Math.max(1, Math.round(effAtk(u) * power * terrainDamageMult(state, u)));
  for (const wt of areaTiles) {
    if (terrainAt(state, wt.x, wt.y) === 'cracked') damageObstacle(state, wt.x, wt.y, wallDmg, events);
  }
  // New skill riders: summoned minions, ally shields and battlefield terrain.
  if (Array.isArray(skill.summon)) {
    for (const addId of skill.summon) {
      if (!BOSSES[addId]) continue;
      const tile = freeTileNear(state, u.x, u.y);
      if (!tile) continue;
      const count = state.units.filter((x) => x.team === u.team).length;
      const uid = `${u.team === 'enemy' ? 'e' : 'p'}s${count}`;
      const add = makeUnit({
        uid, bossId: addId, team: u.team, x: tile.x, y: tile.y,
        scale: u.team === 'enemy' ? (u.scale || 1) : 1,
        link: u.team === 'player' ? (u.link || 0) : 0,
      });
      add.npc = true;
      add.summoned = true;
      state.units.push(add);
      state.order.push(uid);
      log(state, `${u.name} calls a ${BOSSES[addId].name} to the fight!`);
    }
  }
  if (skill.shieldAllies) {
    for (const ally of alliesOf(state, u)) {
      addStatus(ally, { kind: 'shield', amount: skill.shieldAllies });
      events.push({ type: 'buff', uid: ally.uid, x: ally.x, y: ally.y, text: `Shield ${skill.shieldAllies}` });
    }
    log(state, `${u.name}'s ${skill.name} shields the warband.`);
  }
  if (skill.terrain && ['lava', 'ice', 'holy', 'floor'].includes(skill.terrain)) {
    let changed = 0;
    for (const wt of areaTiles) {
      const t = terrainAt(state, wt.x, wt.y);
      if (['wall', 'water', 'cracked'].includes(t)) continue;
      if (state.terrain[wt.y][wt.x] !== skill.terrain) {
        state.terrain[wt.y][wt.x] = skill.terrain;
        changed += 1;
      }
    }
    if (changed > 0) log(state, `${u.name}'s ${skill.name} leaves ${changed} tile${changed === 1 ? '' : 's'} of ${skill.terrain}.`);
  }
  log(state, `${u.name} uses ${skill.name} — ${targets.length} target${targets.length > 1 ? 's' : ''} hit.`);
  u.acted = true;
  u.skillCd = u.skillCdMax || skill.cd;
  checkResult(state);
  return events;
}

// Effective champion skill for a unit (evolved champions use their upgraded values).
export function championSkillFor(u) {
  if (!u || !u.championId) return null;
  const champ = CHAMPION_BY_ID[u.championId];
  if (!champ) return null;
  const base = u.championEvolved && champ.evolve
    ? { ...champ.skill, value: champ.evolve.value, desc: champ.evolve.desc, evolved: true }
    : { ...champ.skill };
  const rank = Math.max(1, Math.min(5, Number(u.championRank) || 1));
  if (rank >= 5) {
    base.value = Math.round(base.value * 1.25);
    base.rank5 = true;
    base.desc = `${base.desc} (Rank 5: +25% effect)`;
  }
  return base;
}

export function championSkillEffect(state, uid) {
  const u = getUnit(state, uid);
  return championSkillFor(u);
}

export function useChampionSkill(state, uid) {
  const u = validateTurn(state, uid);
  if (!u || !u.championId || u.championUsed || hasStatus(u, 'silence')) return [];
  const champ = CHAMPION_BY_ID[u.championId];
  if (!champ) return [];
  const eff = championSkillFor(u);
  if (!eff) return [];
  const events = [];

  if (eff.effect === 'voidpull') {
    for (const enemy of enemiesOf(state, u)) {
      if (dist(enemy, u) > eff.value) continue;
      if (pullUnit(state, enemy, u, 1, events)) {
        log(state, `${enemy.name} is dragged toward ${u.name}.`);
      }
    }
    log(state, `${champ.name} invokes ${eff.name}.`);
    u.acted = true;
    u.championUsed = true;
    return events;
  }

  if (eff.effect === 'felbrand') {
    for (const enemy of enemiesOf(state, u)) {
      if (dist(enemy, u) > eff.value) continue;
      if (!addStatus(enemy, { kind: 'vulnerable', pct: eff.pct || 25, turns: eff.turns || 2 })) continue;
      events.push({ type: 'status', kind: 'vulnerable', uid: enemy.uid, x: enemy.x, y: enemy.y });
    }
    log(state, `${champ.name} invokes ${eff.name}.`);
    u.acted = true;
    u.championUsed = true;
    return events;
  }

  if (eff.effect === 'radiance') {
    for (const ally of alliesOf(state, u)) {
      const before = ally.hp;
      ally.hp = Math.min(ally.maxHp, ally.hp + eff.value);
      if (ally.hp > before) events.push({ type: 'heal', uid: ally.uid, x: ally.x, y: ally.y, amount: ally.hp - before });
    }
    for (const enemy of enemiesOf(state, u)) {
      if (dist(enemy, u) > (eff.radius || 2)) continue;
      if (!addStatus(enemy, { kind: 'silence', turns: eff.silence || 1 })) continue;
      events.push({ type: 'status', kind: 'silence', uid: enemy.uid, x: enemy.x, y: enemy.y });
    }
    log(state, `${champ.name} invokes ${eff.name}.`);
    u.acted = true;
    u.championUsed = true;
    return events;
  }

  for (const ally of alliesOf(state, u)) {
    if (eff.effect === 'rally') {
      addStatus(ally, { kind: 'atkUp', pct: eff.value, turns: 2 });
      events.push({ type: 'buff', uid: ally.uid, x: ally.x, y: ally.y, text: `+${eff.value}% ATK` });
    } else if (eff.effect === 'bulwark') {
      addStatus(ally, { kind: 'shield', amount: eff.value });
      events.push({ type: 'buff', uid: ally.uid, x: ally.x, y: ally.y, text: `Shield ${eff.value}` });
    } else if (eff.effect === 'windstep') {
      addStatus(ally, { kind: 'haste', add: eff.value, turns: 1 });
      events.push({ type: 'buff', uid: ally.uid, x: ally.x, y: ally.y, text: `+${eff.value} Move` });
    } else if (eff.effect === 'mend') {
      const before = ally.hp;
      ally.hp = Math.min(ally.maxHp, ally.hp + eff.value);
      if (ally.hp > before) events.push({ type: 'heal', uid: ally.uid, x: ally.x, y: ally.y, amount: ally.hp - before });
      if (eff.cleanse) {
        const beforeCount = ally.statuses.length;
        ally.statuses = ally.statuses.filter(s => !['slow', 'burn', 'silence', 'vulnerable', 'root'].includes(s.kind));
        if (ally.statuses.length !== beforeCount) events.push({ type: 'cleanse', uid: ally.uid, x: ally.x, y: ally.y });
      }
    }
  }
  log(state, `${champ.name} invokes ${eff.name}.`);
  u.acted = true;
  u.championUsed = true;
  checkResult(state);
  return events;
}

// ---------------------------------------------------------------------------
// End of turn
// ---------------------------------------------------------------------------
export function endTurn(state) {
  const u = activeUnit(state);
  const events = [];
  if (!u || state.result) return events;

  // Damage over time: Burning hurts at the end of the burned unit's own turn.
  // (Fire units are immune, so a Fire boss never carries the status.)
  if (u.alive && u.type !== 'fire') {
    const burn = statusOf(u, 'burn');
    if (burn) {
      u.hp = Math.max(0, u.hp - burn.dmg);
      events.push({ type: 'burn', uid: u.uid, x: u.x, y: u.y, amount: burn.dmg });
      log(state, `${u.name} burns for ${burn.dmg}.`);
      if (u.hp === 0 && u.alive) {
        if (handleDeath(state, u, events)) log(state, `${u.name} falls.`);
      }
    }
  }

  // Terrain hazard: lava burns non-Fire units, heals Fire units.
  // (An active unit that was slain earlier in the round simply skips this.)
  if (u.alive && terrainAt(state, u.x, u.y) === 'lava') {
    if (u.type === 'fire') {
      const before = u.hp;
      u.hp = Math.min(u.maxHp, u.hp + 3);
      if (u.hp > before) events.push({ type: 'heal', uid: u.uid, x: u.x, y: u.y, amount: u.hp - before });
    } else if (u.itemId !== 'terrainboots') {
      u.hp = Math.max(0, u.hp - 5);
      events.push({ type: 'hazard', uid: u.uid, x: u.x, y: u.y, amount: 5 });
      log(state, `${u.name} is seared by lava.`);
      if (u.hp === 0 && u.alive) {
        if (handleDeath(state, u, events)) log(state, `${u.name} falls.`);
      }
    }
  }

  // Consecrated ground heals; ice slows non-Frost units on their next turn.
  if (u.alive && terrainAt(state, u.x, u.y) === 'holy' && u.hp < u.maxHp) {
    const heal = Math.min(3, u.maxHp - u.hp);
    u.hp += heal;
    if (heal > 0) events.push({ type: 'heal', uid: u.uid, x: u.x, y: u.y, amount: heal });
  }
  const iceSlowed = u.alive && terrainAt(state, u.x, u.y) === 'ice' && u.type !== 'frost' && !hasStatus(u, 'slow');
  if (u.alive) tickStatuses(u);
  if (iceSlowed && u.alive) {
    addStatus(u, { kind: 'slow', turns: 1 });
    events.push({ type: 'slow', uid: u.uid, x: u.x, y: u.y });
    log(state, `${u.name} slips on the ice — Slowed next turn.`);
  }
  if (u.alive) {
    let regen = 0;
    const relic = u.relicId ? RELIC_BY_ID[u.relicId] : null;
    if (relic && relic.regen) regen += relic.regen;
    if (u.itemId === 'lifedew') regen += 4;
    if (regen > 0 && u.hp < u.maxHp) {
      const healed = Math.min(regen, u.maxHp - u.hp);
      u.hp += healed;
      events.push({ type: 'heal', uid: u.uid, x: u.x, y: u.y, amount: healed });
    }
  }
  checkResult(state);
  if (state.result) { state.activeUid = null; return events; }
  advanceTurn(state);
  return events;
}

// Execute a planned AI step. Used by both the UI (with delays) and tests.
export function executeStep(state, step, uid) {
  switch (step.type) {
    case 'move': return moveUnit(state, uid, step.x, step.y) ? [] : [];
    case 'attack': return performAttack(state, uid, step.targetUid);
    case 'skill': return useBossSkill(state, uid, { x: step.x, y: step.y });
    case 'champion': return useChampionSkill(state, uid);
    case 'end': return endTurn(state);
    default: return [];
  }
}

// ---------------------------------------------------------------------------
// Previews (used by the UI to show predicted damage before committing)
// ---------------------------------------------------------------------------
function makePreview(state, attacker, target, power) {
  const bonus = terrainDamageMult(state, attacker);
  const { amount, mult } = calcDamage(attacker, target, power, bonus);
  const shield = shieldOf(target);
  const toHp = Math.max(0, amount - shield);
  return {
    uid: target.uid, name: target.name, type: target.type,
    amount, toHp, mult, shield,
    highGround: bonus > 1,
    kills: toHp >= target.hp,
    hpAfter: Math.max(0, target.hp - toHp),
  };
}

export function previewAttack(state, uid, targetUid) {
  const u = getUnit(state, uid);
  const t = getUnit(state, targetUid);
  if (!u || !t) return null;
  return makePreview(state, u, t, 1);
}

export function previewSkill(state, uid, tile) {
  const u = getUnit(state, uid);
  if (!u) return [];
  const power = skillPowerOf(u);
  return skillHitsFrom(state, u, u.x, u.y, tile.x, tile.y)
    .map(t => makePreview(state, u, t, power));
}

export function previewChampionSkill(state, uid) {
  const u = getUnit(state, uid);
  const eff = championSkillEffect(state, uid);
  if (!u || !eff) return [];
  if (eff.effect === 'voidpull' || eff.effect === 'felbrand') {
    return enemiesOf(state, u).filter((e) => dist(e, u) <= eff.value).map((e) => ({ uid: e.uid, name: e.name }));
  }
  const allies = alliesOf(state, u);
  if (eff.effect === 'mend' || eff.effect === 'radiance') {
    return allies.filter(a => a.hp < a.maxHp).map(a => ({
      uid: a.uid, name: a.name, heal: Math.min(eff.value, a.maxHp - a.hp),
    }));
  }
  return allies.map(a => ({ uid: a.uid, name: a.name }));
}

// Helpers for tests / tooling: rebuild initiative and force whose turn it is.
export function _debugSetActive(state, uid) {
  state.order = state.units
    .filter(u => u.alive)
    .sort((a, b) => (b.spd - a.spd)
      || ((a.team === 'player' ? 0 : 1) - (b.team === 'player' ? 0 : 1))
      || a.uid.localeCompare(b.uid))
    .map(u => u.uid);
  const idx = state.order.indexOf(uid);
  if (idx === -1) {
    state.turnIdx = 0;
    state.activeUid = state.order[0] || null;
    return;
  }
  state.turnIdx = idx;
  state.activeUid = uid;
  const u = getUnit(state, uid);
  if (u) { u.moved = false; u.acted = false; u.turnX = u.x; u.turnY = u.y; }
}
