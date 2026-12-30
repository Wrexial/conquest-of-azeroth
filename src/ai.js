// Enemy AI. Pure decision-making: planAiTurn() returns a list of engine steps
// (move / attack / skill / end) which the UI plays back with delays and tests
// execute synchronously with runAiTurn().

import { BOSSES } from './data.js';
import {
  DIRS, key, inBounds, terrainAt, blocksMovement, reachableTiles, attackTargetsFrom,
  skillTargetsFrom, skillHitsFrom, calcDamage, shieldOf, moveRange,
  enemiesOf, getUnit, objectiveBoss, executeStep, dist, alliesOf, hasStatus,
  terrainDamageMult, skillPowerOf, championSkillFor, flagPosition,
} from './rules.js';

function effectiveHp(u) {
  return u.hp + shieldOf(u);
}

// How much is hitting `target` with an attack/skill of `power` worth?
export function hitValue(attacker, target, power, skill, state = null) {
  const bonus = state ? terrainDamageMult(state, attacker) : 1;
  const { amount } = calcDamage(attacker, target, power, bonus);
  const ehp = effectiveHp(target);
  let v = Math.min(amount, ehp);
  if (amount >= ehp) v += 12; // killing blow
  if (target.isBoss) v += 3;
  if (target.sideGoal && target.weak) v += 14; // rescue targets are deliberately vulnerable
  if (target.weak) v += 4;
  if (skill) {
    const has = (kind) => target.statuses.some(s => s.kind === kind);
    if (skill.slow && !has('slow')) v += 3;
    if (skill.silence && !has('silence') && (target.skillCd === 0 || target.championId)) v += 2.5;
    if (skill.vulnerable && !has('vulnerable')) v += 2;
    if (skill.burn && !has('burn') && target.type !== 'fire') v += skill.burn.dmg * skill.burn.turns * 0.55;
    if (skill.push) v += 1.2;
    if (skill.pull) v += 0.8;
    if (skill.drain) v += Math.min(Math.round(amount * skill.drain), Math.max(0, attacker.maxHp - attacker.hp)) * 0.35;
  }
  return v;
}

// Crude estimate of how much damage the enemy team could deal to `unit` if it
// stood on `tile` next turn. Uses Manhattan reach (move + range).
export function threatAt(state, unit, tile, enemies) {
  const ehp = effectiveHp(unit);
  let threat = 0;
  for (const e of enemies) {
    const reach = moveRange(e) + e.range;
    if (Math.abs(e.x - tile.x) + Math.abs(e.y - tile.y) > reach) continue;
    const { amount } = calcDamage(e, unit, 1, terrainDamageMult(state, e));
    threat += Math.min(amount, ehp) * 0.5;
  }
  return threat;
}

// BFS distance to the nearest goal tile, respecting walls. 99 if unreachable.
export function distanceField(state, goals) {
  const field = new Map();
  const queue = [];
  for (const g of goals) {
    if (!inBounds(state, g.x, g.y) || blocksMovement(state, g.x, g.y)) continue;
    const k = key(g.x, g.y);
    if (field.has(k)) continue;
    field.set(k, 0);
    queue.push({ x: g.x, y: g.y });
  }
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    const d = field.get(key(cur.x, cur.y));
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(state, nx, ny)) continue;
      if (blocksMovement(state, nx, ny)) continue;
      const k = key(nx, ny);
      if (field.has(k)) continue;
      field.set(k, d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return field;
}

export function planAiTurn(state, uid) {
  const u = getUnit(state, uid);
  if (!u || !u.alive || state.activeUid !== uid || state.result) return [{ type: 'end' }];
  if (u.acted && u.moved) return [{ type: 'end' }];

  const enemies = enemiesOf(state, u);
  const objectiveType = (state.objective || {}).type;
  if (enemies.length === 0) {
    // With the enemy host gone, only map-control objectives still need the AI
    // to act (grab runes/flag/daïs/shrines/gates). Pure survival/protect/rout
    // objectives just pass turns until the round counter resolves them.
    const mapObjective = ['capture', 'flag', 'hill', 'domination', 'escape'].includes(objectiveType);
    const shouldActOnMap = u.team === 'player' && !u.npc && !u.protected && !u.sideGoal;
    if (!mapObjective || !shouldActOnMap) return [{ type: 'end' }];
  }
  const rescueTargets = u.team === 'enemy' ? enemies.filter((e) => e.sideGoal && e.weak && e.alive) : [];

  // A champion skill costs the unit's action, so it replaces the attack phase.
  if (!u.acted && suggestChampionUse(state, u)) return [{ type: 'champion' }, { type: 'end' }];

  const skill = BOSSES[u.bossId].skill;
  const skillReady = u.skillCd === 0 && !u.acted && !hasStatus(u, 'silence');
  const objective = state.objective || { type: 'rout' };
  const objectiveMode = objective.type === 'assassinate';
  const boss = objectiveMode ? objectiveBoss(state) : null;
  let goals;
  if (rescueTargets.length) {
    goals = rescueTargets.map((e) => ({ x: e.x, y: e.y }));
  } else if (u.protected || u.sideGoal) {
    goals = [{ x: u.turnX, y: u.turnY }];
  } else if (objective.type === 'flag' && state.flagPos && state.flagHome) {
    if (u.team === 'player') {
      if (state.flagCarrier === u.uid) goals = [{ x: state.flagHome.x, y: state.flagHome.y }];
      else if (!state.flagCarrier) {
        const fp = flagPosition(state);
        goals = [{ x: fp.x, y: fp.y }];
      } else {
        const carrier = getUnit(state, state.flagCarrier);
        goals = carrier && carrier.alive ? [{ x: carrier.x, y: carrier.y }] : enemies.map(e => ({ x: e.x, y: e.y }));
      }
    } else {
      goals = enemies.map(e => ({ x: e.x, y: e.y }));
    }
  } else if (objective.type === 'hill' && (state.hillTiles || []).length) {
    goals = state.hillTiles.map(t => ({ x: t.x, y: t.y }));
  } else if (objective.type === 'escape' && (state.gates || []).length) {
    if (u.team === 'player') {
      const free = state.gates.filter(g => !state.units.some(a =>
        a.alive && a.team === u.team && a.uid !== u.uid && a.x === g.x && a.y === g.y));
      goals = (free.length ? free : state.gates).map(g => ({ x: g.x, y: g.y }));
    } else {
      goals = enemies.map(e => ({ x: e.x, y: e.y }));
    }
  } else if (objective.type === 'domination' && (state.zones || []).length) {
    const free = state.zones.filter(z => !state.units.some(a =>
      a.alive && a.team === u.team && a.uid !== u.uid && a.x === z.x && a.y === z.y));
    goals = (free.length ? free : state.zones).map(z => ({ x: z.x, y: z.y }));
  } else if (objective.type === 'capture' && (state.runes || []).length) {
    // Spread across runes: prefer runes no living teammate is already standing on.
    const free = state.runes.filter(r => !state.units.some(a =>
      a.alive && a.team === u.team && a.uid !== u.uid && a.x === r.x && a.y === r.y));
    goals = (free.length ? free : state.runes).map(r => ({ x: r.x, y: r.y }));
  } else if (objectiveMode && boss) {
    goals = [{ x: boss.x, y: boss.y }];
  } else {
    goals = enemies.map(e => ({ x: e.x, y: e.y }));
  }
  const field = distanceField(state, goals);

  // Possible destinations: stay put, or any reachable tile.
  const tiles = [{ x: u.x, y: u.y, stay: true }];
  if (!u.moved) {
    for (const k of reachableTiles(state, uid).keys()) {
      const [x, y] = k.split(',').map(Number);
      tiles.push({ x, y });
    }
  }
  tiles.sort((a, b) => (a.y - b.y) || (a.x - b.x));

  // Phase 1: find the best offensive option available from any reachable tile.
  // Score = damage value (kills and bosses weighted up) minus the risk of
  // ending the turn on that tile (threat) and any terrain cost.
  let bestAttack = null;
  const consider = (score, tile, step) => {
    if (!bestAttack || score > bestAttack.score + 1e-9) bestAttack = { score, tile, step };
  };

  for (const tile of tiles) {
    const threat = threatAt(state, u, tile, enemies);
    const isLava = terrainAt(state, tile.x, tile.y) === 'lava';
    const lavaPenalty = isLava ? (u.type === 'fire' ? -0.5 : 2.2) : 0;
    const stayBonus = tile.stay ? 0.05 : 0;
    const penalty = threat * 0.45 + lavaPenalty - stayBonus;

    if (u.acted) continue;
    for (const e of attackTargetsFrom(state, u, tile.x, tile.y)) {
      consider(hitValue(u, e, 1, null, state) - penalty, tile, { type: 'attack', targetUid: e.uid });
    }
    if (skillReady) {
      for (const t of skillTargetsFrom(state, u, tile.x, tile.y)) {
        const hits = skillHitsFrom(state, u, tile.x, tile.y, t.x, t.y);
        if (hits.length === 0) continue;
        let value = 0;
        const spower = skillPowerOf(u);
        for (const h of hits) value += hitValue(u, h, spower, skill, state);
        // Slight discount: a cooldown skill should be clearly better than a basic attack.
        consider(value * 0.94 - penalty, tile, { type: 'skill', x: t.x, y: t.y });
      }
    }
  }

  if (bestAttack) {
    const steps = [];
    const { tile, step } = bestAttack;
    if (!u.moved && (tile.x !== u.x || tile.y !== u.y)) steps.push({ type: 'move', x: tile.x, y: tile.y });
    steps.push(step);
    steps.push({ type: 'end' });
    return steps;
  }

  // Phase 2: nothing to hit this turn -> advance along the path field. The tile
  // with the smallest path distance wins outright; ties are broken by safety
  // (threat, lava, straight-line distance). Because progress beats safety here,
  // units never freeze on the edge of an enemy's range or a lava moat.
  const options = tiles.map(tile => {
    const threat = threatAt(state, u, tile, enemies);
    const isLava = terrainAt(state, tile.x, tile.y) === 'lava';
    const lavaPenalty = isLava && u.type !== 'fire' ? 2.2 : 0;
    const straight = Math.min(...goals.map(g => Math.abs(g.x - tile.x) + Math.abs(g.y - tile.y)));
    const fieldDist = field.has(key(tile.x, tile.y)) ? field.get(key(tile.x, tile.y)) : 99;
    const safety = threat * 0.35 + lavaPenalty + straight * 0.04;
    return { tile, fieldDist, safety };
  });
  options.sort((a, b) => (a.fieldDist - b.fieldDist) || (a.safety - b.safety));
  const best = options[0];
  const steps = [];
  if (!u.moved && best && (best.tile.x !== u.x || best.tile.y !== u.y)) {
    steps.push({ type: 'move', x: best.tile.x, y: best.tile.y });
  }
  steps.push({ type: 'end' });
  return steps;
}

// Predicts what `uid` would do on its next turn without mutating `state`,
// even when it is not currently that unit's turn (used for the inspect panel).
export function predictAiIntent(state, uid) {
  const u = getUnit(state, uid);
  if (!u || !u.alive || state.result) return [];
  const copy = {
    ...state,
    units: state.units.map(x => (x.uid === uid
      ? { ...x, moved: false, acted: false, turnX: x.x, turnY: x.y,
        skillCd: Math.max(0, x.skillCd - 1),
        statuses: x.statuses.map(s => ({ ...s })) }
      : x)),
  };
  copy.activeUid = uid;
  return planAiTurn(copy, uid);
}

export function runAiTurn(state, uid) {
  const steps = planAiTurn(state, uid);
  const events = [];
  for (const step of steps) events.push(...executeStep(state, step, uid));
  return { steps, events };
}

// Plays a whole battle with the AI driving both sides (used by tests and the
// balance report in scripts/simulate.mjs).
export function simulateBattle(state) {
  let guard = 0;
  while (!state.result && guard < 400) {
    const uid = state.activeUid;
    if (!uid) break;
    const u = getUnit(state, uid);
    if (!u || !u.alive) break;
    const champ = u.championId ? suggestChampionUse(state, u) : null;
    if (champ) { executeStep(state, { type: 'champion' }, uid); }
    runAiTurn(state, uid);
    guard += 1;
  }
  return state;
}

// Simple champion-skill policy used by autoplay and the smoke test: use buffs once
// most of the squad is in contact with the enemy, and Mend when someone is hurt.
export function suggestChampionUse(state, u) {
  if (u.championUsed || u.acted || !u.championId || hasStatus(u, 'silence')) return null;
  const allies = alliesOf(state, u);
  const enemies = enemiesOf(state, u);
  const nearEnemies = allies.filter(a => enemies.some(e => dist(a, e) <= e.range + e.move)).length;
  if (u.championId === 'oren') return allies.some(a => a.hp <= a.maxHp - 10) ? true : null;
  if (u.championId === 'vexis') {
    const eff = championSkillFor(u);
    return eff && enemies.some(e => dist(e, u) <= eff.value) ? true : null;
  }
  if (u.championId === 'aurelia') {
    const eff = championSkillFor(u);
    return (eff && enemies.some(e => dist(e, u) <= (eff.radius || 2))) || allies.some(a => a.hp <= a.maxHp - 6) ? true : null;
  }
  if (nearEnemies >= Math.max(2, Math.ceil(allies.length / 2))) return true;
  return null;
}
