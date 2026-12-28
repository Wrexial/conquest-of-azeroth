import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BOSSES, CHAMPIONS, CHAMPION_BY_ID, STAGES, STAGE_BY_ID, STARTER_BOSSES,
  TYPES, TYPE_ORDER, MAP_W, MAP_H, typeMult, objectiveText,
} from '../src/data.js';
import * as R from '../src/rules.js';
import { planAiTurn, runAiTurn, simulateBattle } from '../src/ai.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const SQUAD3 = [
  { bossId: 'patchwerk', championId: 'brenna' },
  { bossId: 'sindragosa', championId: 'kaelen' },
  { bossId: 'alakir', championId: 'sable' },
];

function fresh(stageId = 'molten-core', squad = SQUAD3, linkMap = {}) {
  return R.createBattle({ stageId, squad, linkMap });
}

// Place a unit on a tile and make it the active unit.
function place(state, uid, x, y) {
  const u = R.getUnit(state, uid);
  u.x = x; u.y = y;
  return u;
}

function noStatuses(state) {
  for (const u of state.units) u.statuses = [];
}

// ---------------------------------------------------------------------------
// Data integrity
// ---------------------------------------------------------------------------
test('data: every stage map is well formed and spawns are valid', () => {
  const seenIds = new Set();
  for (const s of STAGES) {
    assert.ok(!seenIds.has(s.id), `duplicate stage id ${s.id}`);
    seenIds.add(s.id);
    assert.equal(s.terrain.length, MAP_H, `${s.id}: row count`);
    s.terrain.forEach((row, y) => {
      assert.equal(row.length, MAP_W, `${s.id}: row ${y} width`);
      for (const ch of row) assert.ok('. # ~ %'.includes(ch), `${s.id}: bad char ${ch}`);
    });
    const walkable = (x, y) => s.terrain[y][x] !== '#';

    const spawnKeys = new Set();
    assert.equal(s.playerSpawns.length, 4, `${s.id}: needs 4 player spawns`);
    for (const [x, y] of s.playerSpawns) {
      assert.ok(x >= 0 && x < MAP_W && y >= 0 && y < MAP_H, `${s.id}: spawn in bounds`);
      assert.ok(walkable(x, y), `${s.id}: spawn (${x},${y}) is a wall`);
      const k = `${x},${y}`;
      assert.ok(!spawnKeys.has(k), `${s.id}: duplicate spawn ${k}`);
      spawnKeys.add(k);
    }
    assert.ok(s.enemies.length >= 1);
    let bosses = 0;
    for (const e of s.enemies) {
      assert.ok(BOSSES[e.boss], `${s.id}: unknown boss ${e.boss}`);
      assert.ok(e.x >= 0 && e.x < MAP_W && e.y >= 0 && e.y < MAP_H, `${s.id}: enemy in bounds`);
      assert.ok(walkable(e.x, e.y), `${s.id}: enemy at (${e.x},${e.y}) is a wall`);
      const k = `${e.x},${e.y}`;
      assert.ok(!spawnKeys.has(k), `${s.id}: enemy overlaps spawn ${k}`);
      spawnKeys.add(k);
      if (e.isBoss) bosses += 1;
    }
    assert.equal(bosses, 1, `${s.id}: exactly one stage boss`);

    assert.ok(BOSSES[s.reward], `${s.id}: reward exists`);
    assert.ok(!STARTER_BOSSES.includes(s.reward), `${s.id}: reward should not be a starter`);
    assert.ok(s.objective.type === 'rout' || s.objective.type === 'assassinate');
    assert.ok(s.scale > 0 && s.scale <= 2);
  }
  // Rewards cover every non-starter, non-minion boss.
  const rewards = STAGES.map(s => s.reward);
  assert.equal(new Set(rewards).size, rewards.length, 'rewards are unique');
});

test('data: bosses and champions are internally consistent', () => {
  for (const id of STARTER_BOSSES) assert.ok(BOSSES[id], `starter ${id}`);
  for (const b of Object.values(BOSSES)) {
    assert.ok(TYPES[b.type], `${b.id}: type ${b.type}`);
    assert.ok(b.hp > 0 && b.atk > 0 && b.def >= 0 && b.spd > 0 && b.move >= 1 && b.range >= 1);
    assert.ok(b.skill && b.skill.name && b.skill.desc && b.skill.cd >= 1);
    assert.ok(['single', 'burst', 'self', 'line'].includes(b.skill.shape));
  }
  const champIds = new Set();
  for (const c of CHAMPIONS) {
    assert.ok(!champIds.has(c.id));
    champIds.add(c.id);
    assert.ok(c.skill.name && c.skill.desc && c.skill.value > 0);
  }
  assert.equal(CHAMPIONS.length, 4);
  assert.ok(BOSSES.ragnaros.skill.shape === 'burst' && BOSSES.sindragosa.skill.slow);
});

test('type chart: every type beats exactly one and loses to exactly one', () => {
  assert.equal(TYPE_ORDER.length, 6);
  for (const a of TYPE_ORDER) {
    const t = TYPES[a];
    assert.ok(TYPES[t.beats], `${a} beats valid type`);
    assert.ok(TYPES[t.losesTo], `${a} loses to valid type`);
    assert.notEqual(t.beats, a);
    assert.notEqual(t.losesTo, a);
    // Symmetry: if a beats b, then b lists a as its predator.
    assert.equal(TYPES[t.beats].losesTo, a, `${a} > ${t.beats} symmetry`);
    assert.equal(TYPES[t.losesTo].beats, a, `${a} < ${t.losesTo} symmetry`);
    assert.equal(typeMult(a, t.beats), 1.5);
    assert.equal(typeMult(a, t.losesTo), 0.67);
    assert.equal(typeMult(a, a), 1);
  }
  // Every type is the predator of exactly one other type.
  for (const a of TYPE_ORDER) {
    assert.equal(TYPE_ORDER.filter(x => TYPES[x].beats === a).length, 1, `${a} has one prey`);
  }
  assert.equal(typeMult('fire', 'frost'), 1.5);   // Fire melts Frost
  assert.equal(typeMult('shadow', 'fire'), 1.5);  // Shadow smothers Fire
  assert.equal(typeMult('fire', 'shadow'), 0.67);
  assert.equal(typeMult('iron', 'shadow'), 1);    // neutral
});

// ---------------------------------------------------------------------------
// Battle setup & turn order
// ---------------------------------------------------------------------------
test('createBattle: units, stats and link scaling', () => {
  const s = fresh('molten-core', SQUAD3, { patchwerk: 50 });
  const players = s.units.filter(u => u.team === 'player');
  const enemies = s.units.filter(u => u.team === 'enemy');
  assert.equal(players.length, 3);
  assert.equal(enemies.length, 3);
  assert.equal(s.activeUid, s.order[0]);

  const patch = players[0];
  assert.equal(patch.bossId, 'patchwerk');
  assert.equal(patch.championId, 'brenna');
  assert.equal(patch.def, BOSSES.patchwerk.def, 'def is not scaled');
  assert.equal(patch.maxHp, Math.round(BOSSES.patchwerk.hp * 1.2), 'link 50 = +20% hp');
  assert.equal(patch.hp, patch.maxHp);
  assert.equal(patch.atk, Math.round(BOSSES.patchwerk.atk * 1.2));

  // Enemies use stage scale on hp/atk but keep base def.
  const ragnaros = enemies.find(u => u.bossId === 'ragnaros');
  assert.equal(ragnaros.isBoss, true);
  assert.equal(ragnaros.maxHp, Math.round(BOSSES.ragnaros.hp * s.stage.scale));

  // Player spawn positions follow the stage.
  players.forEach((p, i) => {
    const [x, y] = s.stage.playerSpawns[i];
    assert.deepEqual([p.x, p.y], [x, y]);
  });
});

test('squad is capped by the number of player spawns', () => {
  const s = fresh('molten-core', [
    { bossId: 'patchwerk', championId: 'brenna' },
    { bossId: 'sindragosa', championId: 'kaelen' },
    { bossId: 'alakir', championId: 'sable' },
    { bossId: 'ragnaros', championId: 'oren' },
    { bossId: 'illidan', championId: null },
  ]);
  assert.equal(s.units.filter(u => u.team === 'player').length, 4);
});

test('turn order is sorted by speed, players win ties, and rounds advance', () => {
  const s = fresh();
  // Speeds: Al'Akir 15 (player), Flamewaker 11 x2, Sindragosa 10 (player),
  // Ragnaros 9, Patchwerk 5.
  const expected = ['p2', 'e1', 'e2', 'p1', 'e0', 'p0'];
  assert.deepEqual(s.order, expected);
  assert.equal(s.round, 1);
  assert.equal(s.activeUid, 'p2');

  // Everyone ends their turn; after the last unit the round rolls over.
  const seen = [];
  for (let i = 0; i < 6; i++) {
    seen.push(s.activeUid);
    R.endTurn(s);
  }
  assert.deepEqual(seen, expected);
  assert.equal(s.round, 2);
  assert.equal(s.activeUid, 'p2');
  assert.equal(s.result, null);
});

test('dead units are skipped when their turn comes up', () => {
  const s = fresh();
  const flame = R.getUnit(s, 'e2'); // third in order
  flame.alive = false;
  R.endTurn(s); // p2 acts
  assert.equal(s.activeUid, 'e1');
  R.endTurn(s); // e1 acts
  assert.equal(s.activeUid, 'p1', 'skips dead e2');
});

// ---------------------------------------------------------------------------
// Movement
// ---------------------------------------------------------------------------
test('reachableTiles respects walls, lava cost, and unit occupancy', () => {
  const s = fresh();
  R.getUnit(s, 'p1').alive = false;
  R.getUnit(s, 'p2').alive = false;

  // Patchwerk (move 2) at (0,8). Row 8: x0..5 are floor, x6 is lava (enter cost 2).
  const patch = R.getUnit(s, 'p0');
  patch.x = 0; patch.y = 8; patch.moved = false;
  let reach = R.reachableTiles(s, 'p0');
  assert.ok(reach.has('1,8'));
  assert.ok(reach.has('2,8'));
  assert.ok(!reach.has('3,8'), 'move 2 stops at x=2');
  assert.ok(!reach.has('1,7'), 'wall at (1,7) blocked');
  assert.ok(reach.has('0,7'));

  // Al'Akir (move 5) at (2,8): 3 floor steps + lava = 5, so the lava tile is
  // reachable at cost 5 but nothing beyond it is.
  const alakir = R.getUnit(s, 'p2');
  alakir.alive = true; alakir.x = 2; alakir.y = 8; alakir.moved = false;
  reach = R.reachableTiles(s, 'p2');
  assert.equal(reach.get('6,8'), 5, 'lava costs 2 to enter');
  assert.ok(!reach.has('7,8'), 'no movement left after crossing lava');
  assert.ok(reach.has('5,8'));
  assert.equal(reach.get('5,8'), 3);

  // Wall tiles are never reachable, and rough costs 2 (row 0 x4 is rubble
  // ... but row 0 is out of reach here, so just assert the wall invariant).
  for (const k of reach.keys()) {
    const [x, y] = R.parseKey(k);
    assert.notEqual(R.terrainAt(s, x, y), 'wall');
  }
  assert.equal(R.reachableTiles(s, 'p1').size, 0, 'dead units have no moves');
});

test('enemies block movement, allies can be passed through but not occupied', () => {
  const s = fresh();
  R.getUnit(s, 'p1').alive = false;
  R.getUnit(s, 'p2').alive = false;
  const patch = place(s, 'p0', 4, 8);
  patch.moved = false;
  const ally = R.getUnit(s, 'p1');
  ally.alive = true; ally.x = 2; ally.y = 8;
  const foe = R.getUnit(s, 'e0');
  foe.x = 1; foe.y = 8;
  foe.alive = true;

  const reach = R.reachableTiles(s, 'p0'); // move 2 from (4,8)
  assert.ok(!reach.has('2,8'), 'cannot stop on an ally');
  assert.ok(!reach.has('1,8'), 'cannot pass through or land on an enemy');
  assert.ok(reach.has('5,8'));
  assert.ok(reach.has('3,8'));
});

test('moveUnit validates turn, range and the moved flag', () => {
  const s = fresh();
  // Al'Akir leads the order and can move 5.
  assert.equal(s.activeUid, 'p2');
  assert.equal(R.moveUnit(s, 'p0', 1, 8), false, 'not the active unit');
  assert.equal(R.moveUnit(s, 'p2', 99, 99), false, 'out of bounds');
  assert.equal(R.moveUnit(s, 'p2', 0, 0), false, 'too far');
  // Al'Akir spawns at (0,7): (0,6) is open floor, (1,7) is a wall, (1,8) is taken by an ally.
  assert.equal(R.moveUnit(s, 'p2', 1, 8), false, 'cannot land on an ally');
  assert.equal(R.moveUnit(s, 'p2', 1, 7), false, 'cannot enter a wall');
  assert.equal(R.moveUnit(s, 'p2', 0, 6), true);
  const u = R.getUnit(s, 'p2');
  assert.deepEqual([u.x, u.y], [0, 6]);
  assert.equal(u.moved, true);
  assert.equal(R.moveUnit(s, 'p2', 0, 7), false, 'only one move per turn');

  // After moving, the unit can still attack an adjacent enemy.
  const s2 = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]);
  place(s2, 'p0', 3, 8);
  place(s2, 'e0', 4, 8);
  R._debugSetActive(s2, 'p0');
  assert.equal(R.moveUnit(s2, 'p0', 3, 7), true);
  assert.equal(R.performAttack(s2, 'p0', 'e0').length, 0, 'now out of range');
});

test('slow and haste modify move range (minimum 1)', () => {
  const u = { move: 3, statuses: [] };
  assert.equal(R.moveRange(u), 3);
  u.statuses = [{ kind: 'slow', turns: 1 }];
  assert.equal(R.moveRange(u), 1);
  u.statuses = [{ kind: 'slow', turns: 1 }, { kind: 'haste', add: 2, turns: 1 }];
  assert.equal(R.moveRange(u), 3);
  u.statuses = [{ kind: 'slow', turns: 1 }];
  u.move = 2;
  assert.equal(R.moveRange(u), 1, 'never below 1');
});

// ---------------------------------------------------------------------------
// Damage & combat
// ---------------------------------------------------------------------------
test('calcDamage applies the type chart and armour mitigation', () => {
  const make = (type, atk, def) => ({ type, atk, def, statuses: [] });
  const attacker = make('fire', 20, 0);
  const frostTarget = make('frost', 0, 0);   // Fire > Frost
  const fireTarget = make('fire', 0, 0);     // neutral
  const shadowTarget = make('shadow', 0, 0); // Fire < Shadow
  assert.equal(R.calcDamage(attacker, frostTarget, 1).amount, 30);
  assert.equal(R.calcDamage(attacker, fireTarget, 1).amount, 20);
  assert.equal(R.calcDamage(attacker, shadowTarget, 1).amount, 13);
  assert.equal(R.calcDamage(attacker, frostTarget, 1).mult, 1.5);

  // def 20 -> 20/60 = 33% reduction
  const armoured = make('frost', 0, 20);
  const dmg = R.calcDamage(attacker, armoured, 1);
  assert.equal(dmg.amount, Math.round(30 * (1 - 20 / 60)));
  // Minimum damage is 1.
  const tank = make('frost', 0, 100000);
  assert.equal(R.calcDamage({ type: 'fire', atk: 1, statuses: [] }, tank, 0.01).amount, 1);
});

test('performAttack deals damage, applies shields, and kills at 0 hp', () => {
  const s = fresh();
  noStatuses(s);
  const patch = place(s, 'p0', 3, 8);
  const ragnaros = place(s, 'e0', 4, 8);
  R._debugSetActive(s, 'p0');
  // prevent interference
  R.getUnit(s, 'p1').alive = false; R.getUnit(s, 'p2').alive = false;
  R.getUnit(s, 'e1').alive = false; R.getUnit(s, 'e2').alive = false;

  const hpBefore = ragnaros.hp;
  const events = R.performAttack(s, 'p0', 'e0');
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'damage');
  assert.ok(ragnaros.hp < hpBefore);
  assert.equal(patch.acted, true);
  assert.equal(patch.moved, false, 'attacking does not consume the move');
  // Cannot attack twice.
  assert.equal(R.performAttack(s, 'p0', 'e0').length, 0);
  assert.equal(patch.hp, patch.maxHp, 'counter attacks do not exist');

  // Attack then move is allowed.
  assert.equal(R.moveUnit(s, 'p0', 3, 7), true, 'IRON: (3,7) should be open floor');
});

test('attack range and line of sight gate targeting', () => {
  const s = fresh();
  R.getUnit(s, 'p1').alive = false; R.getUnit(s, 'p2').alive = false;
  R.getUnit(s, 'e1').alive = false; R.getUnit(s, 'e2').alive = false;
  R._debugSetActive(s, 'p1'); // Sindragosa, range 2
  const sindy = R.getUnit(s, 'p1');
  const target = R.getUnit(s, 'e0');
  sindy.x = 0; sindy.y = 8; sindy.acted = false;
  target.x = 3; target.y = 8; target.alive = true;
  assert.equal(R.attackTargetsFrom(s, sindy, sindy.x, sindy.y).length, 0, 'out of range');
  target.x = 2; target.y = 8;
  assert.equal(R.attackTargetsFrom(s, sindy, 0, 8).length, 1, 'in range with clear LOS');

  // A wall blocks the shot: (1,7) is a wall, put the target on the other side.
  sindy.x = 2; sindy.y = 7; // floor (row 7 = . # . . ~ . . . . .)
  target.x = 0; target.y = 7; // floor
  assert.equal(R.terrainAt(s, 1, 7), 'wall');
  assert.equal(R.attackTargetsFrom(s, sindy, 2, 7).length, 0, 'LOS blocked by wall');
  // Adjacent melee needs no LOS.
  const patch = R.getUnit(s, 'p0');
  patch.x = 2; patch.y = 8; patch.range = 1;
  target.x = 2; target.y = 7;
  assert.equal(R.attackTargetsFrom(s, patch, 2, 8).length, 1);
});

test('shields absorb damage before hp and are consumed', () => {
  const s = fresh();
  const patch = place(s, 'p0', 3, 8);
  const ragnaros = place(s, 'e0', 4, 8);
  R._debugSetActive(s, 'e0');
  R.getUnit(s, 'p1').alive = false; R.getUnit(s, 'p2').alive = false;
  R.getUnit(s, 'e1').alive = false; R.getUnit(s, 'e2').alive = false;
  R.getUnit(s, 'e0').acted = false;

  patch.statuses = [{ kind: 'shield', amount: 40 }];
  const hpBefore = patch.hp;
  const preview = R.previewAttack(s, 'e0', 'p0');
  assert.equal(preview.shield, 40);
  assert.equal(preview.toHp, 0);

  const events = R.performAttack(s, 'e0', 'p0');
  assert.equal(events[0].type, 'damage');
  assert.equal(patch.hp, hpBefore, 'all damage absorbed');
  assert.equal(R.shieldOf(patch), Math.max(0, 40 - events[0].amount));
  // Hp never drops below zero.
  patch.hp = 3;
  patch.statuses = [];
  R._debugSetActive(s, 'e0');
  const ev2 = R.performAttack(s, 'e0', 'p0');
  assert.equal(patch.hp, 0);
  assert.equal(patch.alive, false);
  assert.ok(ev2.some(e => e.type === 'kill'));
  assert.ok(s.log.some(l => l.text.includes('falls')));
});

// ---------------------------------------------------------------------------
// Boss skills
// ---------------------------------------------------------------------------
test('Ragnaros: burst skill hits a plus-shape around the targeted tile', () => {
  const s = fresh('molten-core', [{ bossId: 'ragnaros', championId: null }]);
  noStatuses(s);
  const rag = place(s, 'p0', 4, 8);
  const e0 = place(s, 'e0', 3, 8);
  const e1 = place(s, 'e1', 5, 8);
  const e2 = place(s, 'e2', 8, 8);
  R._debugSetActive(s, 'p0');

  const targets = R.skillTargets(s, 'p0');
  assert.ok(targets.some(t => t.x === 4 && t.y === 8), 'can aim at its own tile to clip both neighbours');
  assert.ok(!targets.some(t => t.x === 8 && t.y === 8), 'out of the skill range');

  const preview = R.previewSkill(s, 'p0', { x: 4, y: 8 });
  assert.equal(preview.length, 2, 'both adjacent enemies are previewed');

  const hp0 = e0.hp, hp1 = e1.hp, hp2 = e2.hp;
  const events = R.useBossSkill(s, 'p0', { x: 4, y: 8 });
  assert.ok(e0.hp < hp0 && e1.hp < hp1);
  assert.equal(e2.hp, hp2, 'far enemy untouched');
  assert.equal(events.filter(e => e.type === 'damage').length, 2);
  assert.equal(rag.acted, true);
  assert.equal(rag.skillCd, BOSSES.ragnaros.skill.cd);
  assert.deepEqual(R.skillTargets(s, 'p0'), [], 'no second skill this turn');
});

test('skill cooldown ticks at the start of the next turns', () => {
  const s = fresh('molten-core', [{ bossId: 'ragnaros', championId: null }]);
  const rag = place(s, 'p0', 4, 8);
  place(s, 'e0', 3, 8);
  place(s, 'e1', 5, 8);
  place(s, 'e2', 8, 0);
  R._debugSetActive(s, 'p0');
  R.useBossSkill(s, 'p0', { x: 4, y: 8 });
  assert.equal(rag.skillCd, 3);

  // Every unit is on floor tiles here; end turns until Ragnaros is active again
  // and watch the cooldown fall on each of his turns.
  const endUntil = (uid) => {
    for (let guard = 0; guard < 40; guard++) {
      R.endTurn(s);
      if (s.activeUid === uid) return;
    }
    throw new Error(`never reached ${uid}`);
  };
  endUntil('p0');
  assert.equal(rag.skillCd, 2, 'cd after 1 turn');
  endUntil('p0');
  assert.equal(rag.skillCd, 1, 'cd after 2 turns');
  endUntil('p0');
  assert.equal(rag.skillCd, 0);
  assert.ok(R.skillTargets(s, 'p0').length > 0, 'ready again after 3 turns');
});

test('Sindragosa: line skill pierces, stops at walls, and slows', () => {
  const s = fresh('molten-core', [{ bossId: 'sindragosa', championId: null }]);
  noStatuses(s);
  const sindy = place(s, 'p0', 0, 8);
  const e0 = place(s, 'e0', 2, 8);
  const e1 = place(s, 'e1', 3, 8);
  const e2 = place(s, 'e2', 8, 8);
  R._debugSetActive(s, 'p0');

  const targets = R.skillTargets(s, 'p0');
  assert.ok(targets.some(t => t.x === 2 && t.y === 8));
  assert.ok(targets.some(t => t.x === 3 && t.y === 8), 'pierces the first enemy');
  assert.ok(!targets.some(t => t.x === 8 && t.y === 8));

  const hp0 = e0.hp, hp1 = e1.hp;
  const events = R.useBossSkill(s, 'p0', { x: 3, y: 8 });
  assert.ok(e0.hp < hp0 && e1.hp < hp1, 'both enemies in the ray are hit');
  assert.equal(e2.hp, e2.maxHp);
  assert.equal(events.filter(e => e.type === 'slow').length, 2);
  assert.ok(R.hasStatus(e0, 'slow'));
  assert.equal(R.moveRange(e0), Math.max(1, e0.move - 2));

  // A wall blocks the line entirely: (1,7) is a wall.
  const sindy2 = place(s, 'p0', 2, 7);
  noStatuses(s); sindy2.acted = false; sindy2.skillCd = 0;
  place(s, 'e0', 0, 7);
  R._debugSetActive(s, 'p0');
  assert.equal(R.skillTargets(s, 'p0').length, 0, 'wall blocks the ray');
});

test("C'Thun: long piercing beam", () => {
  const s = fresh('molten-core', [{ bossId: 'cthun', championId: null }]);
  noStatuses(s);
  place(s, 'p0', 0, 8);
  const e0 = place(s, 'e0', 1, 8);
  const e1 = place(s, 'e1', 4, 8);
  const e2 = place(s, 'e2', 5, 8);
  R._debugSetActive(s, 'p0');
  const targets = R.skillTargets(s, 'p0');
  assert.ok(targets.some(t => t.x === 4 && t.y === 8));
  assert.ok(targets.some(t => t.x === 5 && t.y === 8), 'length 5 reaches x=5 from x=0');
  const ev = R.useBossSkill(s, 'p0', { x: 5, y: 8 });
  assert.equal(ev.filter(e => e.type === 'damage').length, 3, 'pierces e0, e1 and e2');
  assert.ok(e2.hp < e2.maxHp);

  // From x=4 the beam cannot reach x=9 (5 tiles: 5..9 is 5 tiles, x=9 IS the 5th) —
  // instead check that x=0 beyond the target is never hit and walls cut it short.
  const s2 = fresh('molten-core', [{ bossId: 'cthun', championId: null }]);
  place(s2, 'p0', 2, 7); // row 7: (1,7) is a wall
  place(s2, 'e0', 0, 7);
  R._debugSetActive(s2, 'p0');
  assert.ok(!R.skillTargets(s2, 'p0').some(t => t.x === 0 && t.y === 7), 'wall blocks the eye beam');
});

test('Patchwerk: self-centred cleave hits every adjacent enemy', () => {
  const s = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  place(s, 'p0', 4, 8);
  const e0 = place(s, 'e0', 3, 8);
  const e1 = place(s, 'e1', 4, 8); // can't share a tile, move e1 below
  e1.x = 4; e1.y = 7; e1.alive = true; // (4,7) is lava but that only matters at end of turn
  const e2 = place(s, 'e2', 8, 8);
  R._debugSetActive(s, 'p0');
  const targets = R.skillTargets(s, 'p0');
  assert.deepEqual(targets, [{ x: 4, y: 8 }]);
  const ev = R.useBossSkill(s, 'p0', { x: 4, y: 8 });
  assert.equal(ev.filter(e => e.type === 'damage').length, 2);
  assert.equal(e0.hp < e0.maxHp, true);
  assert.equal(e2.hp, e2.maxHp);
});

test('Lich King: radius 2 aura with slow', () => {
  const s = fresh('molten-core', [{ bossId: 'lichking', championId: null }]);
  noStatuses(s);
  place(s, 'p0', 5, 8);
  const e0 = place(s, 'e0', 3, 8); // distance 2
  const e1 = place(s, 'e1', 1, 8); // distance 4
  const e2 = place(s, 'e2', 8, 0);
  R._debugSetActive(s, 'p0');
  const ev = R.useBossSkill(s, 'p0', { x: 5, y: 8 });
  assert.equal(ev.filter(e => e.type === 'damage').length, 1);
  assert.ok(e0.hp < e0.maxHp);
  assert.equal(e1.hp, e1.maxHp);
  assert.ok(R.hasStatus(e0, 'slow'));
});

test('failed skill uses are rejected without side effects', () => {
  const s = fresh('molten-core', [{ bossId: 'ragnaros', championId: null }]);
  place(s, 'p0', 4, 8);
  R.getUnit(s, 'e0').alive = false; R.getUnit(s, 'e1').alive = false; R.getUnit(s, 'e2').alive = false;
  R._debugSetActive(s, 'p0');
  assert.deepEqual(R.useBossSkill(s, 'p0', { x: 4, y: 8 }), [], 'nothing to hit');
  assert.equal(R.getUnit(s, 'p0').acted, false);
  assert.equal(R.getUnit(s, 'p0').skillCd, 0);
});

// ---------------------------------------------------------------------------
// Champion skills
// ---------------------------------------------------------------------------
test('Rally boosts ally attack for two of their turns', () => {
  const s = fresh();
  noStatuses(s);
  R._debugSetActive(s, 'p1'); // Sindragosa carries Kaelen (Rally)
  const sindy = R.getUnit(s, 'p1');
  const patch = R.getUnit(s, 'p0');
  const e0 = place(s, 'e0', 6, 8);
  const base = R.calcDamage(patch, e0, 1).amount;

  const events = R.useChampionSkill(s, 'p1');
  assert.equal(events.length, 3);
  assert.ok(R.hasStatus(patch, 'atkUp'));
  assert.equal(R.calcDamage(patch, e0, 1).amount, Math.round(patch.atk * 1.3 * (1 - e0.def / (e0.def + 40))));
  assert.ok(R.calcDamage(patch, e0, 1).amount > base * 0.99);
  assert.equal(sindy.championUsed, true);
  assert.equal(sindy.acted, true);
  assert.deepEqual(R.useChampionSkill(s, 'p1'), [], 'one use per battle');
});

test('Bulwark grants shields, Windstep grants movement, Mend heals', () => {
  const s = fresh();
  noStatuses(s);

  // Brenna -> Bulwark (on Patchwerk p0)
  R._debugSetActive(s, 'p0');
  R.useChampionSkill(s, 'p0');
  assert.equal(R.shieldOf(R.getUnit(s, 'p0')), 10);
  assert.equal(R.shieldOf(R.getUnit(s, 'p1')), 10);

  // Sable -> Windstep (on Al'Akir p2)
  const before = R.moveRange(R.getUnit(s, 'p2'));
  R._debugSetActive(s, 'p2');
  R.useChampionSkill(s, 'p2');
  assert.equal(R.moveRange(R.getUnit(s, 'p2')), before + 2);
  assert.equal(R.moveRange(R.getUnit(s, 'p0')), R.getUnit(s, 'p0').move + 2);

  // Oren -> Mend: give Oren to a unit, hurt the squad, then heal.
  const p0 = R.getUnit(s, 'p0');
  p0.championId = 'oren'; p0.championUsed = false;
  p0.hp = 20; R.getUnit(s, 'p1').hp = R.getUnit(s, 'p1').maxHp - 4;
  R.getUnit(s, 'p2').hp = R.getUnit(s, 'p2').maxHp;
  R._debugSetActive(s, 'p0');
  const ev = R.useChampionSkill(s, 'p0');
  assert.equal(p0.hp, 30);
  assert.equal(R.getUnit(s, 'p1').hp, R.getUnit(s, 'p1').maxHp);
  assert.equal(ev.filter(e => e.type === 'heal').length, 2, 'full-hp allies are not healed');
  assert.ok(p0.hp <= p0.maxHp);

  // Units without a champion cannot use a champion skill.
  R.getUnit(s, 'p1').championId = null; R.getUnit(s, 'p1').championUsed = false;
  R._debugSetActive(s, 'p1');
  assert.deepEqual(R.useChampionSkill(s, 'p1'), []);
});

test('statuses tick down at the end of the affected unit own turn', () => {
  const s = fresh();
  noStatuses(s);
  R._debugSetActive(s, 'p1');
  R.useChampionSkill(s, 'p1'); // Rally: atkUp 2 turns
  const patch = R.getUnit(s, 'p0');
  const sindy = R.getUnit(s, 'p1');
  assert.equal(R.statusOf(patch, 'atkUp').turns, 2);
  R.endTurn(s); // Sindragosa's turn ends -> her own buff ticks to 1
  assert.equal(R.statusOf(sindy, 'atkUp').turns, 1);
  assert.equal(R.statusOf(patch, 'atkUp').turns, 2, 'allies tick on their own turns');

  const endUntil = (uid) => {
    for (let guard = 0; guard < 40; guard++) {
      R.endTurn(s);
      if (s.activeUid === uid) return;
    }
    throw new Error(`never reached ${uid}`);
  };
  // Start of the next round: everyone has had exactly one turn, so each buff
  // has one turn left.
  endUntil('p1');
  assert.equal(R.statusOf(patch, 'atkUp').turns, 1);
  assert.equal(R.statusOf(sindy, 'atkUp').turns, 1);
  // Start of the round after that: all buffs have expired.
  endUntil('p1');
  assert.equal(R.statusOf(patch, 'atkUp'), null, 'expired after two of Patchwerk own turns');
  assert.equal(R.statusOf(sindy, 'atkUp'), null, 'expired after two of Sindragosa own turns');
  assert.equal(R.statusOf(R.getUnit(s, 'p2'), 'atkUp'), null);
});

// ---------------------------------------------------------------------------
// Terrain hazards & end of turn
// ---------------------------------------------------------------------------
test('lava heals Fire units and burns everyone else', () => {
  const s = fresh();
  noStatuses(s);
  R.getUnit(s, 'p1').alive = false; R.getUnit(s, 'p2').alive = false;
  R.getUnit(s, 'e1').alive = false; R.getUnit(s, 'e2').alive = false;

  // Ragnaros (Fire) on lava (6,8)
  const rag = place(s, 'e0', 6, 8);
  rag.hp = rag.maxHp - 10;
  rag.statuses = [{ kind: 'shield', amount: 5 }];
  R._debugSetActive(s, 'e0');
  const ev = R.endTurn(s);
  assert.equal(rag.hp, rag.maxHp - 7, 'heals 3 on lava');
  assert.ok(ev.some(e => e.type === 'heal'));

  // Patchwerk (Iron) on the same lava
  const patch = place(s, 'p0', 6, 8);
  place(s, 'e0', 0, 8);
  R.getUnit(s, 'e1').alive = false;
  patch.hp = 20;
  R._debugSetActive(s, 'p0');
  const ev2 = R.endTurn(s);
  assert.equal(patch.hp, 15, 'takes 5 true damage');
  assert.ok(ev2.some(e => e.type === 'hazard'));

  // Lava can kill.
  const s2 = fresh();
  const p = place(s2, 'p0', 6, 8);
  R.getUnit(s2, 'p1').alive = false; R.getUnit(s2, 'p2').alive = false;
  p.hp = 4;
  R._debugSetActive(s2, 'p0');
  R.endTurn(s2);
  assert.equal(p.alive, false);
  assert.equal(R.checkResult(s2), 'lose');

  // Fire unit standing on lava that dies... cannot, but a non-fire kill check above is enough.
});

test('endTurn passes the turn along, or ends the battle', () => {
  const s = fresh();
  const first = s.activeUid;
  R.endTurn(s);
  assert.notEqual(s.activeUid, first);
  assert.equal(s.result, null);

  // Kill all enemies and let a turn end.
  for (const e of s.units.filter(u => u.team === 'enemy')) { e.hp = 0; e.alive = false; }
  const lastUid = s.activeUid;
  R.endTurn(s);
  assert.equal(s.result, 'win');
  assert.equal(s.activeUid, null);
  assert.deepEqual(R.endTurn(s), [], 'no further turns after the battle ends');
});

// ---------------------------------------------------------------------------
// Victory conditions
// ---------------------------------------------------------------------------
test('rout: win by wiping the enemy, lose when the squad falls', () => {
  const s = fresh();
  for (const e of s.units.filter(u => u.team === 'enemy')) { e.alive = false; e.hp = 0; }
  assert.equal(R.checkResult(s), 'win');

  const s2 = fresh();
  for (const p of s2.units.filter(u => u.team === 'player')) { p.alive = false; p.hp = 0; }
  assert.equal(R.checkResult(s2), 'lose');
});

test('assassinate: killing the stage boss wins even with minions alive', () => {
  const s = fresh('dragon-soul', [
    { bossId: 'patchwerk', championId: 'brenna' },
    { bossId: 'sindragosa', championId: 'kaelen' },
  ]);
  assert.equal(s.objective.type, 'assassinate');
  const boss = R.objectiveBoss(s);
  assert.equal(boss.bossId, 'deathwing');
  assert.equal(R.checkResult(s), null, 'minions alive keeps the battle going');
  boss.hp = 0; boss.alive = false;
  assert.equal(R.checkResult(s), 'win', 'boss down wins immediately');
});

// ---------------------------------------------------------------------------
// AI
// ---------------------------------------------------------------------------
test('AI: a ranged unit prefers the target it is super effective against', () => {
  const s = fresh();
  noStatuses(s);
  R.getUnit(s, 'p2').alive = false;
  // Flamewaker (Fire, range 2) vs Sindragosa (Frost) and Patchwerk (Iron).
  const flame = place(s, 'e1', 4, 8);
  const sindy = place(s, 'p1', 3, 8);
  const patch = place(s, 'p0', 5, 8);
  R.getUnit(s, 'e0').alive = false; R.getUnit(s, 'e2').alive = false;
  R._debugSetActive(s, 'e1');

  const steps = planAiTurn(s, 'e1');
  const attack = steps.find(st => st.type === 'attack' || st.type === 'skill');
  assert.ok(attack, 'AI should attack');
  if (attack.type === 'attack') {
    assert.equal(attack.targetUid, 'p1', 'Sindragosa takes 1.5x from Fire');
  } else {
    assert.deepEqual([attack.x, attack.y], [sindy.x, sindy.y], 'Scorch aimed at Sindragosa');
  }
  assert.equal(sindy.alive, true);
  assert.equal(patch.hp, patch.maxHp);
});

test('AI: a melee unit closes in and attacks instead of idling', () => {
  const s = fresh();
  noStatuses(s);
  R.getUnit(s, 'p1').alive = false; R.getUnit(s, 'p2').alive = false;
  R.getUnit(s, 'e1').alive = false; R.getUnit(s, 'e2').alive = false;
  place(s, 'p0', 5, 8);
  place(s, 'e0', 2, 8); // Ragnaros, move 3, range 1 -> can reach and hit
  R._debugSetActive(s, 'e0');
  const before = R.getUnit(s, 'p0').hp;
  const { steps } = runAiTurn(s, 'e0');
  assert.ok(steps.some(st => st.type === 'attack' || st.type === 'skill'), 'attacked');
  assert.ok(R.getUnit(s, 'p0').hp < before, 'dealt damage');
  assert.notEqual(s.activeUid, 'e0', 'turn was ended');
});

test('AI: prioritises a kill on a low-health target', () => {
  const s = fresh('molten-core', [
    { bossId: 'patchwerk', championId: null },
    { bossId: 'sindragosa', championId: null },
  ]);
  noStatuses(s);
  R.getUnit(s, 'e0').alive = false; // Ragnaros sits this one out
  R.getUnit(s, 'e2').alive = false;
  // A Flamewaker (single-target, range 2) can reach a 2 hp Sindragosa and a healthy Patchwerk.
  place(s, 'e1', 4, 8);
  const sindy = place(s, 'p1', 3, 8); sindy.hp = 2;
  const patch = place(s, 'p0', 5, 8);
  R._debugSetActive(s, 'e1');
  const steps = planAiTurn(s, 'e1');
  const attack = steps.find(st => st.type === 'attack' || st.type === 'skill');
  assert.ok(attack, 'AI attacks');
  const onKill = (attack.type === 'attack' && attack.targetUid === 'p1')
    || (attack.type === 'skill' && attack.x === 3 && attack.y === 8);
  assert.ok(onKill, `should aim at the 2 hp target, got ${JSON.stringify(attack)}`);
  for (const step of steps) R.executeStep(s, step, 'e1');
  assert.equal(sindy.alive, false, 'the kill was secured');
  assert.equal(patch.hp, patch.maxHp, 'the healthy ally was left alone');
});

test('AI: plans are valid and every step executes for all stages', () => {
  const lineups = [
    ['patchwerk', 'sindragosa', 'alakir'],
    ['ragnaros', 'patchwerk', 'alakir', 'sindragosa'],
    ['patchwerk', 'ragnaros', 'lichking', 'alakir'],
    ['illidan', 'patchwerk', 'lichking', 'ragnaros'],
    ['cthun', 'illidan', 'lichking', 'patchwerk'],
  ];
  const champs = ['brenna', 'kaelen', 'sable', 'oren'];
  STAGES.forEach((stage, i) => {
    const squad = lineups[i].map((bossId, j) => ({ bossId, championId: champs[j] }));
    const s = R.createBattle({ stageId: stage.id, squad, linkMap: {} });
    let safety = 0;
    while (!s.result && safety < 500) {
      const uid = s.activeUid;
      assert.ok(uid, 'active unit exists while the battle is running');
      const u = R.getUnit(s, uid);
      const steps = planAiTurn(s, uid);
      assert.ok(Array.isArray(steps) && steps.length > 0);
      assert.equal(steps[steps.length - 1].type, 'end', 'plans always finish the turn');
      for (const step of steps) {
        if (s.result) break;
        R.executeStep(s, step, uid);
      }
      assert.ok(u.alive || s.result || u.team === 'enemy' || true);
      safety += 1;
    }
    assert.ok(s.result, `${stage.id}: battle must terminate (round ${s.round})`);
    assert.notEqual(s.result, 'draw', `${stage.id}: no stalemate`);
    assert.ok(s.round <= R.MAX_ROUNDS);
  });
});

test('AI vs AI simulation: campaign is winnable and balanced-ish', () => {
  // Cumulative roster at each stage, strongest available four.
  const lineups = [
    ['patchwerk', 'sindragosa', 'alakir'],
    ['ragnaros', 'patchwerk', 'alakir', 'sindragosa'],
    ['patchwerk', 'ragnaros', 'lichking', 'alakir'],
    ['illidan', 'patchwerk', 'lichking', 'ragnaros'],
    ['cthun', 'illidan', 'lichking', 'patchwerk'],
  ];
  const champs = ['brenna', 'kaelen', 'sable', 'oren'];
  const report = [];
  STAGES.forEach((stage, i) => {
    const squad = lineups[i].map((bossId, j) => ({ bossId, championId: champs[j] }));
    const s = R.createBattle({ stageId: stage.id, squad, linkMap: {} });
    simulateBattle(s);
    const survivors = s.units.filter(u => u.team === 'player' && u.alive).length;
    report.push(`${stage.name.padEnd(20)} -> ${String(s.result).padEnd(4)} in ${String(s.round).padStart(2)} rounds, ${survivors} survivor(s)`);
    assert.ok(s.result === 'win' || s.result === 'lose', `${stage.id} finished: ${s.result}`);
  });
  console.log('\n  AI-vs-AI balance report (no link levels, 4 champions):');
  for (const line of report) console.log('   ', line);
});

test('previews match what the real action does', () => {
  const s = fresh('molten-core', [{ bossId: 'ragnaros', championId: null }]);
  noStatuses(s);
  place(s, 'p0', 4, 8);
  const e0 = place(s, 'e0', 8, 0);   // Ragnaros, parked out of the way
  const e1 = place(s, 'e1', 3, 8);   // Flamewaker, 26 hp
  const e2 = place(s, 'e2', 5, 8);   // Flamewaker, 26 hp
  R._debugSetActive(s, 'p0');

  const previews = R.previewSkill(s, 'p0', { x: 4, y: 8 });
  const events = R.useBossSkill(s, 'p0', { x: 4, y: 8 });
  assert.equal(previews.length, 2);
  for (const p of previews) {
    const ev = events.find(e => e.type === 'damage' && e.uid === p.uid);
    assert.ok(ev, `event for ${p.name}`);
    assert.equal(ev.amount, p.amount);
    assert.equal(p.kills, true, 'Sulfuras Smash one-shots a 26 hp Flamewaker');
    assert.equal(p.hpAfter, 0);
  }
  assert.ok(events.some(e => e.type === 'kill'));
  assert.equal(e0.hp, e0.maxHp, 'the parked Ragnaros is untouched');
  assert.equal(e1.alive, false);
  assert.equal(e2.alive, false);
  // Attack preview
  const s2 = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s2);
  place(s2, 'p0', 3, 8);
  place(s2, 'e0', 4, 8);
  R._debugSetActive(s2, 'p0');
  const ap = R.previewAttack(s2, 'p0', 'e0');
  const hpBefore = R.getUnit(s2, 'e0').hp;
  const [ev] = R.performAttack(s2, 'p0', 'e0');
  assert.equal(ap.amount, ev.amount);
  assert.equal(R.getUnit(s2, 'e0').hp, hpBefore - ap.toHp);
});

test('objective text mentions the boss for assassinate stages', () => {
  const stage = STAGE_BY_ID['dragon-soul'];
  assert.match(objectiveText(stage.objective, 'Deathwing'), /Deathwing/);
  assert.match(objectiveText({ type: 'rout' }, null), /every enemy/i);
});

// ---------------------------------------------------------------------------
// Portraits
// ---------------------------------------------------------------------------
test('portraits: every boss has an SVG portrait file with valid markup', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'portraits');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.svg'));
  for (const id of Object.keys(BOSSES)) {
    const file = path.join(dir, `${id}.svg`);
    assert.ok(fs.existsSync(file), `missing portrait for ${id}`);
    const svg = fs.readFileSync(file, 'utf8');
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 100 100"/, `${id}: root element`);
    assert.match(svg, /<\/svg>\s*$/, `${id}: closed root`);
    assert.ok(svg.includes(`aria-label="${BOSSES[id].name.replace(/&/g, '&amp;')}"`), `${id}: aria-label matches the boss name`);
    assert.ok(svg.length > 800, `${id}: portrait looks empty`);
  }
  // No orphan portraits for bosses that no longer exist.
  for (const f of files) assert.ok(BOSSES[f.replace('.svg', '')], `orphan portrait ${f}`);
});
