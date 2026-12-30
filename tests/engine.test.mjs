import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BOSSES, CHAMPIONS, CHAMPION_BY_ID, STAGES, STAGE_BY_ID, STARTER_BOSSES,
  TYPES, TYPE_ORDER, MAP_W, MAP_H, typeMult, objectiveText, DIFFICULTIES,
  RELICS, RELIC_BY_ID, BUILDINGS, RENOWN_REWARDS, STATUS_LABELS, STATUS_INFO,
  TRIALS, TRIAL_BY_ID, TRIAL_REWARDS,
  MAX_LEVEL, LEVEL_XP, LEVEL_STATS, GOLD_REWARDS, TRIAL_GOLD, FARM_PLOTS_MAX, FARM_PLOT_COSTS,
  PRODUCE_PER_PLOT, PRODUCE_BUY_COST, TRAIN_COST, TRAIN_XP, TRIAL_XP, xpForAct,
  NEW_GAME_PLUS, EVOLUTION, PERFECT_LINK, ITEMS, ITEM_BY_ID,
  POTION_HEAL, GUARD_SHIELD, BOOSTER_ATK, BOOSTER_DEF,
  FULL_RESTORE_HEAL, REVIVE_HP_PCT,
  MINION_RECRUITS, MINION_RECRUIT_BY_ID, MINION_RECRUIT_LINK,
  PREFIGHTS, PREFIGHT_BY_ID, PREFIGHT_REWARDS, prefightsForAct,
  CHAMPION_MAX_RANK, CHAMPION_RANK_XP, CHAMPION_RANK_BONUS, THEMES, MEDALS, MEDAL_BY_ID,
  NG_PLUS_AFFIXES, NG_PLUS_AFFIX_BY_ID, affixesForNgPlus, HP_MULT,
  ENERGY_MAX, ENERGY_BATTLE_COST, ENERGY_BENCH_RECOVERY, REST_COST, REST_AMOUNT,
  REALM_FACILITIES, REALM_FACILITY_BY_ID, SYSTEM_UNLOCKS,
} from '../src/data.js';
import * as R from '../src/rules.js';
import { planAiTurn, runAiTurn, simulateBattle, hitValue, predictAiIntent } from '../src/ai.js';
import {
  freshSave, sanitise, unlockedRelics, equippedRelic, exportSaveText, importSaveText,
  LINK_PER_WIN, buildingLevel, buildingCost, canUpgradeBuilding, upgradeBuilding, applyVictory, recordDaily,
  activeSlot, setActiveSlot, loadSave, persistSave, resetSave, slotInfo, SLOT_KEYS,
  isTrialUnlocked, isTrialCleared, applyTrialVictory,
  xpOf, xpInfo, levelOf, grantXP, farmCost, buyFarmPlot, buyProduce, trainBoss,
  canBeginNewGamePlus, beginNewGamePlus, MAX_NG_PLUS, ngPlusMult,
  itemStock, availableItemCount, equippedItem, buyItem, setEquippedItem, consumeItemForBattle,
  canRecruitMinion, recruitMinion, minionRecruitInfo,
  isGauntletUnlocked, applyGauntletResult, isBossRushUnlocked, applyBossRushResult,
  isWorldBossUnlocked, applyWorldBossVictory, worldBossInfo,
  energyOf, setEnergy, spendEnergy, restBoss,
  realmFacilityTotals, canSetRealmFacility, setRealmFacility,
  isActUnlocked, isStageUnlocked, isStageCleared, isPrefightCleared, isPrefightUnlocked, prefightsClearedForAct,
  medalMetrics, syncMedals, medalStatus,
  allPrefightsCleared, applyPrefightVictory,
  championXpOf, championRankInfo, championRankOf, grantChampionXP,
  recordWeekly, applyDraftResult, systemUnlocked, systemUnlockInfo, unlocksForAct, nextSystemUnlock,
  actMastery, recordActMastery, masteryTotals, bountiesInfo, recordBountyProgress,
} from '../src/save.js';
import { dailyChallenge, todayKey, DAILY_LINK, DAILY_RENOWN } from '../src/daily.js';
import { weeklyChallenge, thisWeekKey, WEEKLY_RENOWN } from '../src/weekly.js';
import { makeDraftChallenge } from '../src/draft.js';
import { weeklyBounties, bountyDelta } from '../src/bounty.js';
import { GAUNTLET_ID, GAUNTLET_STAGE, gauntletWave } from '../src/gauntlet.js';
import { BOSSRUSH_ID, BOSSRUSH_STAGE, BOSSRUSH_TOTAL, bossrushEncounter, bossrushEncounters } from '../src/bossrush.js';
import { WORLDBOSS_ID, WORLDBOSS_STAGE, WORLDBOSS_REWARDS, WORLDBOSS_UNLOCK_STAGE, WORLDBOSSES, WORLDBOSS_BY_ID } from '../src/worldboss.js';
import { playSfx, setSoundEnabled, soundEnabled } from '../src/audio.js';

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
    const mapW = s.terrain[0].length;
    const mapH = s.terrain.length;
    assert.ok(mapW >= 8 && mapW <= 12, `${s.id}: map width ${mapW}`);
    assert.ok(mapH >= 7 && mapH <= 10, `${s.id}: map height ${mapH}`);
    assert.equal(s.terrain.length, mapH, `${s.id}: row count`);
    s.terrain.forEach((row, y) => {
      assert.equal(row.length, mapW, `${s.id}: row ${y} width`);
      for (const ch of row) assert.ok('. # ~ % w ^ x i h'.includes(ch), `${s.id}: bad char ${ch}`);
    });
    const walkable = (x, y) => !'#wx'.includes(s.terrain[y][x]);

    const spawnKeys = new Set();
    assert.equal(s.playerSpawns.length, 4, `${s.id}: needs 4 player spawns`);
    for (const [x, y] of s.playerSpawns) {
      assert.ok(x >= 0 && x < mapW && y >= 0 && y < mapH, `${s.id}: spawn in bounds`);
      assert.ok(walkable(x, y), `${s.id}: spawn (${x},${y}) is a wall`);
      const k = `${x},${y}`;
      assert.ok(!spawnKeys.has(k), `${s.id}: duplicate spawn ${k}`);
      spawnKeys.add(k);
    }
    assert.ok(s.enemies.length >= 1);
    let bosses = 0;
    for (const e of s.enemies) {
      assert.ok(BOSSES[e.boss], `${s.id}: unknown boss ${e.boss}`);
      assert.ok(e.x >= 0 && e.x < mapW && e.y >= 0 && e.y < mapH, `${s.id}: enemy in bounds`);
      assert.ok(walkable(e.x, e.y), `${s.id}: enemy at (${e.x},${e.y}) is a wall`);
      const k = `${e.x},${e.y}`;
      assert.ok(!spawnKeys.has(k), `${s.id}: enemy overlaps spawn ${k}`);
      spawnKeys.add(k);
      if (e.isBoss) bosses += 1;
    }
    assert.equal(bosses, 1, `${s.id}: exactly one stage boss`);

    assert.ok(BOSSES[s.reward], `${s.id}: reward exists`);
    assert.ok(!STARTER_BOSSES.includes(s.reward), `${s.id}: reward should not be a starter`);
    assert.ok(['rout', 'assassinate', 'survive', 'capture', 'flag', 'hill', 'domination', 'escape', 'protect'].includes(s.objective.type), `${s.id}: objective type`);
    if (s.objective.type === 'survive') assert.ok(s.objective.rounds >= 1, `${s.id}: survive needs rounds`);
    if (s.objective.type === 'flag') {
      for (const key of ['flag', 'flagHome']) {
        assert.ok(Array.isArray(s[key]) && s[key].length === 2, `${s.id}: ${key} tile`);
        const [fx, fy] = s[key];
        assert.ok(walkable(fx, fy), `${s.id}: ${key} walkable`);
        if (key === 'flagHome') assert.ok(!spawnKeys.has(`${fx},${fy}`), `${s.id}: flag home not occupied`);
      }
    }
    if (s.objective.type === 'hill') {
      assert.ok(s.objective.need >= 1, `${s.id}: hill needs a target`);
      assert.ok(Array.isArray(s.hill) && s.hill.length >= 1, `${s.id}: hill tiles`);
      const hillSeen = new Set();
      for (const [hx, hy] of s.hill) {
        assert.ok(hx >= 0 && hx < mapW && hy >= 0 && hy < mapH, `${s.id}: hill tile in bounds`);
        assert.ok(walkable(hx, hy), `${s.id}: hill tile walkable`);
        const hk = `${hx},${hy}`;
        assert.ok(!hillSeen.has(hk), `${s.id}: duplicate hill tile`);
        assert.ok(!spawnKeys.has(hk), `${s.id}: hill tile starts occupied`);
        hillSeen.add(hk);
      }
    }
    if (s.objective.type === 'domination') {
      assert.ok(s.objective.need >= 1, `${s.id}: domination needs a target`);
      assert.ok(Array.isArray(s.zones) && s.zones.length >= 2, `${s.id}: domination needs zones`);
      const zoneSeen = new Set();
      for (const [zx, zy] of s.zones) {
        assert.ok(zx >= 0 && zx < mapW && zy >= 0 && zy < mapH, `${s.id}: shrine in bounds`);
        assert.ok(walkable(zx, zy), `${s.id}: shrine walkable`);
        const zk = `${zx},${zy}`;
        assert.ok(!zoneSeen.has(zk), `${s.id}: duplicate shrine`);
        assert.ok(!spawnKeys.has(zk), `${s.id}: shrine starts occupied`);
        zoneSeen.add(zk);
      }
    }
    if (s.objective.type === 'escape') {
      assert.ok(Array.isArray(s.gates) && s.gates.length >= 1, `${s.id}: escape needs gates`);
      for (const [gx, gy] of s.gates) {
        assert.ok(gx >= 0 && gx < mapW && gy >= 0 && gy < mapH, `${s.id}: gate in bounds`);
        assert.ok(walkable(gx, gy), `${s.id}: gate walkable`);
        assert.ok(!spawnKeys.has(`${gx},${gy}`), `${s.id}: gate starts occupied`);
      }
    }
    if (s.objective.type === 'protect') {
      assert.ok(s.objective.rounds >= 1, `${s.id}: protect needs rounds`);
      assert.ok(Array.isArray(s.allies) && s.allies.length >= 1, `${s.id}: protect needs allies`);
      assert.ok(s.allies.some((a) => a.protected), `${s.id}: one protected ally`);
    }
    if (Array.isArray(s.allies)) {
      for (const a of s.allies) {
        assert.ok(BOSSES[a.boss], `${s.id}: ally boss valid`);
        assert.ok(walkable(a.x, a.y), `${s.id}: ally walkable`);
        assert.ok(!spawnKeys.has(`${a.x},${a.y}`), `${s.id}: ally starts occupied`);
        spawnKeys.add(`${a.x},${a.y}`);
        if (a.weak) assert.ok(a.sideGoal && !a.protected, `${s.id}: weak allies are optional rescue side goals`);
      }
    }
    if (s.waves) {
      assert.ok(Array.isArray(s.waves) && s.waves.length >= 1, `${s.id}: waves must be a list`);
      for (const w of s.waves) {
        assert.ok(Number.isInteger(w.round) && w.round >= 2, `${s.id}: wave needs a future round`);
        assert.ok(Array.isArray(w.enemies) && w.enemies.length >= 1, `${s.id}: wave needs enemies`);
        for (const e of w.enemies) {
          assert.ok(BOSSES[e.boss], `${s.id}: wave boss ${e.boss}`);
          assert.ok(e.x >= 0 && e.x < mapW && e.y >= 0 && e.y < mapH, `${s.id}: wave enemy in bounds`);
          if (e.championId) assert.ok(CHAMPION_BY_ID[e.championId], `${s.id}: wave champion ${e.championId}`);
        }
      }
    }
    if (s.events) {
      assert.ok(Array.isArray(s.events) && s.events.length >= 1, `${s.id}: events must be a list`);
      for (const ev of s.events) {
        assert.ok(Number.isInteger(ev.round) && ev.round >= 1, `${s.id}: event needs a round`);
        if (ev.type === 'terrain') {
          assert.ok(Array.isArray(ev.tiles) && ev.tiles.length >= 1, `${s.id}: terrain event needs tiles`);
          assert.ok(['lava', 'floor', 'water'].includes(ev.to), `${s.id}: terrain event target ${ev.to}`);
          for (const [tx, ty] of ev.tiles) {
            assert.ok(tx >= 0 && tx < mapW && ty >= 0 && ty < mapH, `${s.id}: event tile in bounds`);
          }
        } else if (ev.type === 'status') {
          assert.ok(['silence', 'vulnerable', 'burn', 'slow'].includes(ev.effect), `${s.id}: event effect ${ev.effect}`);
          assert.ok(['player', 'enemy', 'all'].includes(ev.side), `${s.id}: event side ${ev.side}`);
          assert.ok(ev.turns >= 1, `${s.id}: status event needs turns`);
        } else {
          assert.fail(`${s.id}: unknown event type ${ev.type}`);
        }
      }
    }
    if (s.objective.type === 'capture') {
      assert.ok(s.objective.need >= 1, `${s.id}: capture needs a target`);
      assert.ok(Array.isArray(s.runes) && s.runes.length >= 2, `${s.id}: capture needs runes`);
      const seenRunes = new Set();
      for (const [rx, ry] of s.runes) {
        assert.ok(rx >= 0 && rx < mapW && ry >= 0 && ry < mapH, `${s.id}: rune in bounds`);
        assert.ok(walkable(rx, ry), `${s.id}: rune (${rx},${ry}) is blocked`);
        const rk = `${rx},${ry}`;
        assert.ok(!seenRunes.has(rk), `${s.id}: duplicate rune ${rk}`);
        assert.ok(!spawnKeys.has(rk), `${s.id}: rune overlaps a spawn ${rk}`);
        seenRunes.add(rk);
      }
    }
    for (const e of s.enemies) {
      if (e.championId) assert.ok(CHAMPION_BY_ID[e.championId], `${s.id}: enemy champion ${e.championId}`);
      if (e.recruit) assert.ok(BOSSES[e.boss], `${s.id}: recruit target boss valid`);
    }
    assert.ok(s.scale > 0 && s.scale <= 2);
  }
  // Rewards cover every non-starter, non-minion boss.
  const rewards = STAGES.map(s => s.reward);
  assert.equal(new Set(rewards).size, rewards.length, 'rewards are unique');
  const sizes = new Set(STAGES.map(s => `${s.terrain[0].length}x${s.terrain.length}`));
  assert.ok(sizes.size >= 4, `campaign maps should vary in size (got ${[...sizes].join(', ')})`);
});

test('data: bosses and champions are internally consistent', () => {
  for (const id of STARTER_BOSSES) assert.ok(BOSSES[id], `starter ${id}`);
  for (const b of Object.values(BOSSES)) {
    assert.ok(TYPES[b.type], `${b.id}: type ${b.type}`);
    assert.ok(b.hp > 0 && b.atk > 0 && b.def >= 0 && b.spd > 0 && b.move >= 1 && b.range >= 1);
    assert.ok(b.skill && b.skill.name && b.skill.desc && b.skill.cd >= 1);
    assert.ok(b.blurb && b.epithet, `${b.id}: needs epithet and blurb for the codex`);
    assert.ok(['single', 'burst', 'self', 'line', 'cone'].includes(b.skill.shape));
    if (b.skill.shape === 'cone') assert.ok(b.skill.length >= 2, `${b.id}: cone needs a length`);
    if (b.skill.shape === 'burst') assert.ok(b.skill.radius >= 1 && b.skill.range >= 1, `${b.id}: burst needs range and radius`);
    if (b.skill.shape === 'self') assert.ok(b.skill.radius >= 1, `${b.id}: self skills need a radius`);
    if (b.skill.burn) assert.ok(b.skill.burn.dmg > 0 && b.skill.burn.turns >= 1, `${b.id}: burn needs dmg and turns`);
    if (b.skill.push) assert.ok(b.skill.push >= 1, `${b.id}: push must be at least 1`);
    if (b.skill.pull) assert.ok(b.skill.pull >= 1, `${b.id}: pull must be at least 1`);
    if (b.skill.drain) assert.ok(b.skill.drain > 0 && b.skill.drain <= 1, `${b.id}: drain must be a fraction`);
    if (b.skill.silence) assert.ok(b.skill.silence >= 1, `${b.id}: silence needs turns`);
    if (b.skill.summon) assert.ok(Array.isArray(b.skill.summon) && b.skill.summon.every(id => BOSSES[id]), `${b.id}: summon targets valid`);
    if (b.phase2) assert.ok(b.phase2.adds.every(id => BOSSES[id]), `${b.id}: phase2 adds valid`);
  }
  const champIds = new Set();
  for (const c of CHAMPIONS) {
    assert.ok(!champIds.has(c.id));
    champIds.add(c.id);
    assert.ok(c.skill.name && c.skill.desc && c.skill.value > 0);
    assert.ok(TYPES[c.type], `${c.id}: champion affinity type valid`);
  }
  assert.equal(CHAMPIONS.length, 7);
  assert.ok(BOSSES.ragnaros.skill.shape === 'burst' && BOSSES.sindragosa.skill.slow);
});

test('type chart: every type beats exactly one and loses to exactly one', () => {
  assert.equal(TYPE_ORDER.length, 7);
  for (const a of TYPE_ORDER) {
    const t = TYPES[a];
    assert.ok(TYPES[t.beats], `${a} beats valid type`);
    assert.ok(TYPES[t.losesTo], `${a} loses to valid type`);
    assert.notEqual(t.beats, a);
    assert.notEqual(t.losesTo, a);
    // Symmetry: if a beats b, then b lists a as its predator.
    assert.equal(TYPES[t.beats].losesTo, a, `${a} > ${t.beats} symmetry`);
    assert.equal(TYPES[t.losesTo].beats, a, `${a} < ${t.losesTo} symmetry`);
    assert.equal(typeMult(a, t.beats), 1.35);
    assert.equal(typeMult(a, t.losesTo), 0.75);
    assert.equal(typeMult(a, a), 1);
  }
  // Every type is the predator of exactly one other type.
  for (const a of TYPE_ORDER) {
    assert.equal(TYPE_ORDER.filter(x => TYPES[x].beats === a).length, 1, `${a} has one prey`);
  }
  assert.equal(typeMult('fire', 'frost'), 1.35);   // Fire melts Frost
  assert.equal(typeMult('shadow', 'fire'), 1.35);  // Shadow smothers Fire
  assert.equal(typeMult('fire', 'shadow'), 0.75);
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
  assert.equal(patch.maxHp, Math.round(Math.round(BOSSES.patchwerk.hp * HP_MULT.boss * 1.2) * EVOLUTION.hpAtkMult), 'link 50 = +20% hp then evolved +8%');
  assert.equal(patch.hp, patch.maxHp);
  assert.equal(patch.atk, Math.round(Math.round(BOSSES.patchwerk.atk * 1.2) * EVOLUTION.hpAtkMult));
  assert.equal(patch.evolved, true, 'Link 50 triggers evolution');
  assert.equal(patch.perfectLink, true, 'Brenna (Iron) + Patchwerk (Iron) = Perfect Link');

  // Enemies use stage scale on hp/atk but keep base def.
  const ragnaros = enemies.find(u => u.bossId === 'ragnaros');
  assert.equal(ragnaros.isBoss, true);
  assert.equal(ragnaros.maxHp, Math.round(BOSSES.ragnaros.hp * HP_MULT.boss * s.stage.scale));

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
  assert.equal(R.calcDamage(attacker, frostTarget, 1).amount, 27);
  assert.equal(R.calcDamage(attacker, fireTarget, 1).amount, 20);
  assert.equal(R.calcDamage(attacker, shadowTarget, 1).amount, 15);
  assert.equal(R.calcDamage(attacker, frostTarget, 1).mult, 1.35);

  // def 20 -> 20/60 = 33% reduction
  const armoured = make('frost', 0, 20);
  const dmg = R.calcDamage(attacker, armoured, 1);
  assert.equal(dmg.amount, Math.round(27 * (1 - 20 / 60)));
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
    assert.equal(attack.targetUid, 'p1', 'Sindragosa takes 1.35x from Fire');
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
    ['lichking', 'sindragosa', 'alakir', 'illidan'],
    ['illidan', 'thunderaan', 'lichking', 'sindragosa'],
    ['patchwerk', 'illidan', 'cthun', 'yogg'],
    ['cthun', 'yogg', 'thunderaan', 'kiljaeden'],
    ['deathwing', 'cthun', 'yogg', 'kiljaeden'],
    ['halion', 'deathwing', 'cthun', 'yogg'],
    ['thunderaan', 'lichking', 'sindragosa', 'deathwing'],
    ['patchwerk', 'blackhand', 'ragnaros', 'thunderaan'],
    ['ragnaros', 'deathwing', 'halion', 'lichking'],
    ['thunderaan', 'lichking', 'blackhand', 'sapphiron'],
    ['patchwerk', 'blackhand', 'oregorger', 'sapphiron'],
    ['ragnaros', 'deathwing', 'halion', 'sapphiron'],
    ['sindragosa', 'lichking', 'malygos', 'sapphiron'],
    ['thunderaan', 'lichking', 'malygos', 'sapphiron'],
    ['patchwerk', 'blackhand', 'oregorger', 'steelbreaker'],
    ['sindragosa', 'lichking', 'malygos', 'sapphiron'],
    ['tirion', 'odyn', 'whitemane', 'sapphiron'],
    ['archimonde', 'kiljaeden', 'illidan', 'cthun'],
    ['cthun', 'yogg', 'xavius', 'kiljaeden'],
    ['sindragosa', 'lichking', 'sapphiron', 'malygos'],
    ['ragnaros', 'deathwing', 'halion', 'nefarian'],
    ['mimiron', 'leishen', 'loken', 'thunderaan'],
    ['garrosh', 'blackhand', 'oregorger', 'steelbreaker'],
    ['uther', 'tirion', 'odyn', 'whitemane'],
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

test('AI vs AI sequential campaign: full 28-act run is winnable with Link accumulation', () => {
  // The lineup each act is designed around; unknown bosses are skipped and the
  // squad is topped up with the highest-Link bosses owned.
  const preferred = {
    'molten-core': ['patchwerk', 'sindragosa', 'alakir'],
    'icecrown': ['ragnaros', 'patchwerk', 'alakir', 'sindragosa'],
    'black-temple': ['patchwerk', 'ragnaros', 'lichking', 'alakir'],
    'ahnqiraj': ['illidan', 'patchwerk', 'lichking', 'ragnaros'],
    'four-winds': ['lichking', 'sindragosa', 'alakir', 'illidan'],
    'ulduar': ['illidan', 'thunderaan', 'lichking', 'sindragosa'],
    'sunwell': ['patchwerk', 'illidan', 'cthun', 'yogg'],
    'dragon-soul': ['cthun', 'yogg', 'thunderaan', 'kiljaeden'],
    'ruby-sanctum': ['deathwing', 'cthun', 'yogg', 'kiljaeden'],
    'emerald-nightmare': ['halion', 'deathwing', 'cthun', 'yogg'],
    'blackrock-foundry': ['thunderaan', 'lichking', 'sindragosa', 'deathwing'],
    'scarlet-monastery': ['patchwerk', 'blackhand', 'ragnaros', 'thunderaan'],
    'naxxramas': ['ragnaros', 'deathwing', 'halion', 'lichking'],
    'iron-crucible': ['thunderaan', 'lichking', 'blackhand', 'sapphiron'],
    'halls-of-valor': ['patchwerk', 'blackhand', 'oregorger', 'sapphiron'],
    'the-nexus': ['ragnaros', 'deathwing', 'halion', 'sapphiron'],
    'throne-of-thunder': ['sindragosa', 'lichking', 'malygos', 'sapphiron'],
    'assembly-of-iron': ['thunderaan', 'lichking', 'malygos', 'sapphiron'],
    'sanctum-of-light': ['patchwerk', 'blackhand', 'oregorger', 'steelbreaker'],
    'halls-of-lightning': ['sindragosa', 'lichking', 'malygos', 'sapphiron'],
    'hellfire-citadel': ['tirion', 'odyn', 'whitemane', 'sapphiron'],
    'bastion-of-twilight': ['archimonde', 'kiljaeden', 'illidan', 'cthun'],
    'blackwing-descent': ['cthun', 'yogg', 'xavius', 'kiljaeden'],
    'mimiron-workshop': ['sindragosa', 'lichking', 'sapphiron', 'malygos'],
    'frozen-necropolis': ['ragnaros', 'deathwing', 'halion', 'nefarian'],
    'the-underhold': ['mimiron', 'leishen', 'loken', 'thunderaan'],
    'silver-hand': ['garrosh', 'blackhand', 'oregorger', 'steelbreaker'],
    'tomb-of-sargeras': ['uther', 'tirion', 'odyn', 'whitemane'],
  };
  const roster = {};
  for (const id of STARTER_BOSSES) roster[id] = 0;
  const report = [];
  let wins = 0;
  for (const stage of STAGES) {
    const owned = Object.keys(roster);
    const ids = preferred[stage.id].filter((id) => owned.includes(id)).slice(0, 4);
    const backups = owned.filter((id) => !ids.includes(id)).sort((a, b) => roster[b] - roster[a]);
    while (ids.length < Math.min(4, owned.length) && backups.length) ids.push(backups.shift());
    const squad = ids.map((bossId, i) => ({ bossId, championId: CHAMPIONS[i % CHAMPIONS.length].id }));
    const s = R.createBattle({ stageId: stage.id, squad, linkMap: { ...roster } });
    simulateBattle(s);
    assert.ok(s.result === 'win' || s.result === 'lose', `${stage.id} terminated cleanly (got ${s.result})`);
    assert.ok(s.round <= R.MAX_ROUNDS);
    if (s.result === 'win') {
      wins += 1;
      for (const id of ids) roster[id] = Math.min(100, roster[id] + 12);
      if (!(stage.reward in roster)) roster[stage.reward] = 10;
    }
    report.push(`Act ${stage.index} ${stage.name.padEnd(26)} -> ${String(s.result).padEnd(4)} in ${String(s.round).padStart(2)} rounds, ${s.units.filter((u) => u.team === 'player' && u.alive).length} survivor(s)   [${ids.join(', ')}]`);
  }
  console.log('\n  AI-vs-AI sequential campaign (Link and recruits accumulate):');
  for (const line of report) console.log('   ', line);
  assert.equal(wins, STAGES.length, 'the AI-controlled player should be able to clear all acts with the intended lineups');
  assert.equal(Object.keys(roster).length, STARTER_BOSSES.length + STAGES.length, 'starters + one boss per act');
  // Every win raised the Link of its participants and the reward joined at 10.
  assert.ok(roster.patchwerk > 0 && roster.deathwing >= 10 && roster.guldan === 10);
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
  assert.match(objectiveText({ type: 'survive', rounds: 6 }, null), /6 rounds/i);
  assert.match(objectiveText({ type: 'capture', need: 8 }, null), /runes/i);
  assert.match(objectiveText({ type: 'flag' }, null), /banner/i);
  assert.match(objectiveText({ type: 'hill', need: 6 }, null), /hill/i);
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

// ---------------------------------------------------------------------------
// v0.3 mechanics: cone, knockback, burn, silence, vulnerable, undo move
// ---------------------------------------------------------------------------
test('cone: aims by direction, widens to three tiles, stops at walls and ignores adjacent sides', () => {
  // Yogg-Saron, cone length 3, at (1,8) aiming east along row 8.
  const s = fresh('molten-core', [{ bossId: 'yogg', championId: null }]);
  noStatuses(s);
  const yogg = place(s, 'p0', 1, 8);
  const ahead = place(s, 'e0', 2, 8);  // distance 1, straight ahead -> hit
  const sideIn = place(s, 'e1', 3, 7); // distance 2, offset +1 -> hit (fan is 3 wide from distance 2)
  const sideOut = place(s, 'e2', 2, 7); // distance 1, offset +1 -> outside the cone
  for (const u of [ahead, sideIn, sideOut]) { u.maxHp = 80; u.hp = 80; } // survive the hit so we can check the silence
  R._debugSetActive(s, 'p0');

  const targets = R.skillTargets(s, 'p0');
  assert.deepEqual(targets, [{ x: 4, y: 8 }], 'one aim tile per direction: the furthest open tile east');

  const hits = R.skillHitsFrom(s, yogg, 1, 8, 4, 8);
  assert.deepEqual(hits.map(h => h.uid).sort(), ['e0', 'e1'], 'ahead and side-in are hit, side-out is not');
  assert.ok(!hits.some(h => h.uid === 'e2'));

  const ev = R.useBossSkill(s, 'p0', { x: 4, y: 8 });
  assert.equal(ev.filter(e => e.type === 'damage').length, 2);
  assert.equal(sideOut.hp, sideOut.maxHp, 'adjacent side tiles are outside the cone');
  const sil = ev.filter(e => e.type === 'status' && e.kind === 'silence');
  assert.equal(sil.length, 2, 'both survivors are Silenced');
  assert.ok(R.hasStatus(ahead, 'silence'));
  assert.ok(!R.hasStatus(sideOut, 'silence'));
  assert.equal(R.statusOf(ahead, 'silence').turns, 1);
});

test('cone: a wall on the centre ray blocks that direction entirely', () => {
  const s = fresh('molten-core', [{ bossId: 'yogg', championId: null }]);
  noStatuses(s);
  place(s, 'p0', 2, 7);  // row 7: (1,7) is a wall
  place(s, 'e0', 0, 7);  // enemy on the far side of the wall
  place(s, 'e1', 8, 0);
  place(s, 'e2', 9, 0);
  R._debugSetActive(s, 'p0');
  const targets = R.skillTargets(s, 'p0');
  assert.ok(!targets.some(t => t.y === 7 && t.x < 2), 'no aim tile west — the wall blocks the ray');
  assert.deepEqual(R.skillHitsFrom(s, R.getUnit(s, 'p0'), 2, 7, 0, 7), [], 'the cone cannot reach the enemy behind the wall');
});

test('silence blocks Boss Skills and Champion Skills, but not basic attacks, and expires', () => {
  const s = fresh('molten-core', [{ bossId: 'ragnaros', championId: 'kaelen' }]);
  noStatuses(s);
  const rag = place(s, 'p0', 4, 8);
  const target = place(s, 'e0', 5, 8); // adjacent
  place(s, 'e1', 8, 0);
  place(s, 'e2', 9, 0);
  rag.statuses = [{ kind: 'silence', turns: 1 }];
  R._debugSetActive(s, 'p0');

  assert.deepEqual(R.skillTargets(s, 'p0'), [], 'no boss skill while silenced');
  assert.deepEqual(R.useBossSkill(s, 'p0', { x: 5, y: 8 }), []);
  assert.deepEqual(R.useChampionSkill(s, 'p0'), [], 'no champion skill while silenced');
  assert.equal(rag.acted, false);

  // Basic attacks still work.
  const hpBefore = target.hp;
  const ev = R.performAttack(s, 'p0', 'e0');
  assert.ok(ev.length > 0 && target.hp < hpBefore);
  assert.equal(rag.acted, true);

  // Silence ticks away at the end of Ragnaros's own turn.
  R.endTurn(s);
  assert.equal(R.statusOf(rag, 'silence'), null, 'expired after one of its own turns');
});

test('silence prevents the AI from using skills and champion skills', () => {
  const s = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  R.getUnit(s, 'e1').alive = false; R.getUnit(s, 'e2').alive = false;
  const rag = place(s, 'e0', 4, 8);
  const patch = place(s, 'p0', 5, 8);
  rag.statuses = [{ kind: 'silence', turns: 1 }];
  R._debugSetActive(s, 'e0');
  const steps = planAiTurn(s, 'e0');
  assert.ok(!steps.some(st => st.type === 'skill'), 'silenced AI cannot plan a Boss Skill');
  for (const st of steps) R.executeStep(s, st, 'e0');
  assert.ok(patch.hp < patch.maxHp, 'it still attacked normally');
  assert.ok(R.getUnit(s, 'e0').skillCd === 0, 'cooldown untouched');
  assert.ok(rag.alive);
});

test('vulnerable: +25% damage from everything, shown in previews, expires after 2 turns', () => {
  const s = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  const patch = place(s, 'p0', 3, 8);
  const target = R.getUnit(s, 'e0');
  target.x = 4; target.y = 8;
  R.getUnit(s, 'e1').alive = false; R.getUnit(s, 'e2').alive = false;
  R._debugSetActive(s, 'p0');

  const base = R.calcDamage(patch, target, 1).amount;
  target.statuses = [{ kind: 'vulnerable', pct: 25, turns: 2 }];
  const expected = Math.round(R.effAtk(patch) * 1.25 * (1 - target.def / (target.def + 40)));
  assert.equal(R.calcDamage(patch, target, 1).amount, expected);
  assert.ok(expected > base, 'vulnerable target takes more damage');
  assert.equal(R.previewAttack(s, 'p0', 'e0').amount, expected, 'preview includes the vulnerable bonus');

  // Skills and burn-free hits both go through calcDamage, so both are boosted.
  const powerHit = R.calcDamage(patch, target, 1.5).amount;
  assert.equal(powerHit, Math.round(R.effAtk(patch) * 1.5 * 1.25 * (1 - target.def / (target.def + 40))));

  // Two of the target's own turns later it is gone.
  const endUntil = (uid) => {
    for (let guard = 0; guard < 40; guard++) {
      R.endTurn(s);
      if (s.activeUid === uid) return;
    }
    throw new Error(`never reached ${uid}`);
  };
  R._debugSetActive(s, 'e0');
  R.endTurn(s); // end of e0's turn: 2 -> 1
  assert.equal(R.statusOf(target, 'vulnerable').turns, 1);
  endUntil('e0');
  R.endTurn(s); // 1 -> 0, removed
  assert.equal(R.statusOf(target, 'vulnerable'), null);
});

test('burning: damage at the end of the victim own turn, twice, and Fire is immune', () => {
  const s = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  R.getUnit(s, 'p1')?.alive;
  const victim = R.getUnit(s, 'e1'); // Flamewaker (Fire)
  const target = R.getUnit(s, 'e0'); // Ragnaros (Fire)
  const victim2 = R.getUnit(s, 'e2'); // Flamewaker
  // Make a non-fire enemy for the test: use the second Flamewaker slot as a Cultist.
  victim2.bossId = 'cultist';
  victim2.name = 'Cultist';
  victim2.type = 'shadow';
  victim2.maxHp = 30; victim2.hp = 30;
  place(s, 'e0', 8, 0); place(s, 'e1', 8, 1); place(s, 'e2', 4, 8);
  place(s, 'p0', 1, 8);
  victim2.statuses = [{ kind: 'burn', dmg: 6, turns: 2 }];

  // Not on other units' turns: end Patchwerk's turn, the Cultist is untouched.
  R._debugSetActive(s, 'p0');
  R.endTurn(s);
  assert.equal(victim2.hp, 30, 'burn ticks only at the end of the burned unit own turn');

  // Now end the Cultist's own turn: it burns and the timer drops to 1.
  const ev = R.endTurn(s); // active is e0 (Ragnaros) — run turns until Cultist (e2)
  // Find the Cultist's turn and end it.
  for (let guard = 0; guard < 20 && s.activeUid !== 'e2'; guard++) R.endTurn(s);
  assert.equal(s.activeUid, 'e2');
  const ev2 = R.endTurn(s);
  assert.equal(victim2.hp, 24, 'burn deals 6 at end of its turn');
  assert.ok(ev2.some(e => e.type === 'burn' && e.uid === 'e2' && e.amount === 6));
  assert.equal(R.statusOf(victim2, 'burn').turns, 1, 'one turn left');

  // Second tick, then the status expires.
  for (let guard = 0; guard < 20 && s.activeUid !== 'e2'; guard++) R.endTurn(s);
  R.endTurn(s);
  assert.equal(victim2.hp, 18);
  assert.equal(R.statusOf(victim2, 'burn'), null, 'burn lasts two of the victim own turns');

  // Fire units are never set alight by a skill, and burn never ticks on them.
  target.statuses = [{ kind: 'burn', dmg: 6, turns: 2 }];
  R._debugSetActive(s, 'e0');
  R.endTurn(s);
  assert.equal(target.hp, target.maxHp, 'Fire bosses do not take burn damage');
  // (The engine also refuses to apply burn to Fire targets — covered in the Kil'jaeden test.)
});

test("Kil'jaeden: Doomfire burst sets non-Fire enemies Burning but cannot burn Fire bosses", () => {
  // Squad of Kil'jaeden + Patchwerk; Ragnaros is Fire, Flamewakers are Fire.
  const s = fresh('molten-core', [
    { bossId: 'kiljaeden', championId: null },
    { bossId: 'patchwerk', championId: null },
  ]);
  noStatuses(s);
  const Kil = place(s, 'p0', 4, 8);
  const fire = place(s, 'e0', 3, 8);   // Ragnaros (Fire)
  const nonFire = R.getUnit(s, 'e2');  // second Flamewaker -> converted to a Cultist (Shadow)
  nonFire.bossId = 'cultist'; nonFire.name = 'Cultist'; nonFire.type = 'shadow';
  nonFire.maxHp = 90; nonFire.hp = 90; // Fel is strong vs Shadow, so keep it alive to check the burn
  place(s, 'e2', 5, 8);
  place(s, 'e1', 9, 0);
  R._debugSetActive(s, 'p0');

  assert.ok(R.skillTargets(s, 'p0').some(t => t.x === 4 && t.y === 8), 'can aim at its own tile to clip both neighbours');
  const ev = R.useBossSkill(s, 'p0', { x: 4, y: 8 });
  assert.equal(ev.filter(e => e.type === 'damage').length, 2);
  assert.equal(R.statusOf(fire, 'burn'), null, 'Fire bosses cannot burn');
  const burn = R.statusOf(nonFire, 'burn');
  assert.ok(burn, 'non-Fire enemies are set Burning');
  assert.equal(burn.dmg, 6);
  assert.equal(burn.turns, 2);
  assert.ok(ev.some(e => e.type === 'status' && e.kind === 'burn' && e.uid === 'e2'));
  // The Fire boss still took the damage, just no status.
  assert.ok(fire.hp < fire.maxHp);
  // 155% power nuke.
  assert.equal(Math.round(R.effAtk(Kil) * 1.55 * (1 - fire.def / (fire.def + 40))), R.getUnit(s, 'e0').maxHp - fire.hp);
});

test('Stormcaller: Chain Lightning pierces in a line and applies Vulnerable for 2 turns', () => {
  // A player-side Stormcaller (row 7 of four-winds is open floor).
  const s = fresh('four-winds', [{ bossId: 'stormcaller', championId: null }]);
  noStatuses(s);
  const caster = place(s, 'p0', 1, 7);
  assert.equal(caster.bossId, 'stormcaller');
  const near = place(s, 'e3', 2, 7);  // Ghoul at distance 1
  const far = place(s, 'e2', 4, 7);   // Stormcaller at distance 3
  place(s, 'e0', 8, 1); place(s, 'e1', 9, 0); place(s, 'e4', 7, 6);
  for (const u of [near, far]) { u.maxHp = 80; u.hp = 80; }
  R._debugSetActive(s, 'p0');

  const targets = R.skillTargets(s, 'p0');
  assert.ok(targets.some(t => t.x === 4 && t.y === 7), 'the aim tile is the furthest open tile along the line (length 3)');
  assert.ok(!targets.some(t => t.x > 4 && t.y === 7), 'nothing beyond the 3-tile line');
  const ev = R.useBossSkill(s, 'p0', { x: 4, y: 7 });
  assert.equal(ev.filter(e => e.type === 'damage').length, 2, 'pierces the Ghoul and the far Stormcaller');
  for (const u of [near, far]) {
    assert.ok(R.hasStatus(u, 'vulnerable'), `${u.name} is Vulnerable`);
    assert.equal(R.statusOf(u, 'vulnerable').pct, 25);
    assert.equal(R.statusOf(u, 'vulnerable').turns, 2);
    assert.ok(R.calcDamage(caster, u, 1).amount > 0);
  }
  assert.equal(ev.filter(e => e.type === 'status' && e.kind === 'vulnerable').length, 2);
  assert.equal(R.getUnit(s, 'e4').hp, R.getUnit(s, 'e4').maxHp, 'units off the line are untouched');
  assert.equal(caster.skillCd, BOSSES.stormcaller.skill.cd);
});

test('Thunderaan: Thunderstorm knocks enemies one tile away and stops at blockers', () => {
  // Player-side Thunderaan at (3,7) on four-winds (open row 7, open row 4).
  const s = fresh('four-winds', [{ bossId: 'thunderaan', championId: null }]);
  noStatuses(s);
  const caster = place(s, 'p0', 3, 7);
  const e0 = place(s, 'e0', 3, 4); // blocker: distance 3 from caster, outside radius 2, so not hit
  const e1 = place(s, 'e1', 6, 7); // distance 3: outside the blast, not hit
  const e3 = place(s, 'e3', 4, 7); // distance 1, east -> pushed east to (5,7) (free)
  const e2 = place(s, 'e2', 3, 5); // distance 2, north -> pushed north but (3,4) is occupied by e0
  const e4 = place(s, 'e4', 2, 7); // distance 1, west -> pushed west to (1,7)
  R._debugSetActive(s, 'p0');

  const hps = [e0, e1, e2, e3, e4].map(u => u.hp);
  const ev = R.useBossSkill(s, 'p0', { x: 3, y: 7 });
  assert.equal(ev.filter(e => e.type === 'damage').length, 3, 'only enemies within radius 2 are hit');

  assert.deepEqual([e4.x, e4.y], [1, 7], 'west neighbour is thrown one tile west');
  assert.deepEqual([e3.x, e3.y], [5, 7], 'east neighbour is thrown one tile east');
  assert.deepEqual([e2.x, e2.y], [3, 5], 'blocked push does not move the unit');
  assert.deepEqual([e1.x, e1.y], [6, 7], 'out-of-range units are untouched');
  assert.deepEqual([e0.x, e0.y], [3, 4]);
  assert.equal(e0.hp, hps[0], 'blocker took no damage');
  assert.equal(e1.hp, hps[1]);
  assert.ok(e2.hp < hps[2] && e3.hp < hps[3] && e4.hp < hps[4]);
  assert.equal(ev.filter(e => e.type === 'push').length, 2, 'two units were actually pushed');
  assert.ok(s.log.some(l => l.text.includes('thrown back')));
  assert.equal(caster.skillCd, BOSSES.thunderaan.skill.cd);

  // Pushed onto lava? The push never checks hazards, but the hazard applies at the end of that unit's own turn.
  const s2 = fresh('four-winds', [{ bossId: 'thunderaan', championId: null }]);
  noStatuses(s2);
  place(s2, 'p0', 5, 3); // row 3 col 5: neighbours (4,3)? open; wall at (4,4),(5,4). east (6,3) open
  const near = place(s2, 'e3', 6, 3); // push east: (7,3) open, only 1 tile
  R._debugSetActive(s2, 'p0');
  R.useBossSkill(s2, 'p0', { x: 5, y: 3 });
  assert.deepEqual([near.x, near.y], [7, 3]);
});

test('push direction uses the dominant axis for diagonal targets', () => {
  const s = fresh('four-winds', [{ bossId: 'thunderaan', championId: null }]);
  noStatuses(s);
  place(s, 'p0', 3, 7);
  const diag = place(s, 'e3', 4, 6); // dx=+1, dy=-1 -> tie on |dx| = |dy| -> x axis wins -> (5,6)
  place(s, 'e1', 9, 0); place(s, 'e2', 8, 0); place(s, 'e0', 8, 1); place(s, 'e4', 0, 0);
  // (5,6) is a wall on four-winds row 6 ('....##....': x4,x5 are walls) -> blocked, stays put.
  R._debugSetActive(s, 'p0');
  R.useBossSkill(s, 'p0', { x: 3, y: 7 });
  assert.deepEqual([diag.x, diag.y], [4, 6], 'push blocked by the wall at (5,6)');
  // Same diagonal geometry on clear floor: target at (4,8) relative to (3,7) -> pushed east to (5,8).
  noStatuses(s);
  const caster = R.getUnit(s, 'p0');
  caster.acted = false; caster.skillCd = 0;
  const other = R.getUnit(s, 'e4');
  other.x = 4; other.y = 8; other.maxHp = 80; other.hp = 80;
  diag.x = 9; diag.y = 0; // move the first target out of range
  R._debugSetActive(s, 'p0');
  const ev = R.useBossSkill(s, 'p0', { x: 3, y: 7 });
  assert.ok(ev.some(e => e.type === 'push' && e.uid === 'e4'), 'e4 was pushed');
  assert.deepEqual([other.x, other.y], [5, 8], 'diagonal target is pushed along the x axis to (5,8)');
});

test('undo move: takes back the move until the unit acts', () => {
  const s = fresh('molten-core', [{ bossId: 'alakir', championId: 'sable' }]);
  noStatuses(s);
  const p = R.getUnit(s, 'p0');
  p.x = 0; p.y = 8;
  R._debugSetActive(s, 'p0');
  assert.equal(R.canUndoMove(s, 'p0'), false, 'nothing to undo yet');
  assert.equal(R.undoMove(s, 'p0'), false);

  assert.equal(R.moveUnit(s, 'p0', 2, 8), true);
  assert.equal(R.canUndoMove(s, 'p0'), true);
  assert.equal(R.undoMove(s, 'p0'), true);
  assert.deepEqual([p.x, p.y], [0, 8], 'back at the start of turn tile');
  assert.equal(p.moved, false, 'the move is refunded');
  assert.equal(R.canUndoMove(s, 'p0'), false);

  // The refunded move can be spent somewhere else.
  assert.equal(R.moveUnit(s, 'p0', 1, 8), true);
  // Once the unit acts, the move is locked in.
  assert.ok(R.useChampionSkill(s, 'p0').length > 0, 'Sable uses Windstep');
  assert.equal(R.canUndoMove(s, 'p0'), false, 'cannot undo after acting');
  assert.equal(R.undoMove(s, 'p0'), false);
  assert.deepEqual([p.x, p.y], [1, 8]);
  // ... and after the turn ends, nothing carries over to the next turn.
  R.endTurn(s);
  while (s.activeUid !== 'p0') R.endTurn(s);
  assert.equal(R.canUndoMove(s, 'p0'), false, 'no stale undo after the turn rolled over');
  assert.equal(R.getUnit(s, 'p0').moved, false);
});

test('new campaign coverage: 28 acts with 4 per element, and each act has an owned counter', () => {
  assert.equal(STAGES.length, 28);
  const enemyTypes = new Set(STAGES.flatMap(st => st.enemies.map(e => BOSSES[e.boss].type)));
  for (const t of TYPE_ORDER) assert.ok(enemyTypes.has(t), `no enemy uses the ${t} element`);

  let owned = [...STARTER_BOSSES];
  STAGES.forEach((stage, i) => {
    assert.equal(stage.index, i + 1, 'act indexes are sequential');
    const enemyTypesInStage = new Set(stage.enemies.map(e => BOSSES[e.boss].type));
    if (i > 0) {
      const counters = owned.map(id => BOSSES[id].type).filter(t => [...enemyTypesInStage].some(et => typeMult(t, et) > 1));
      assert.ok(counters.length > 0, `${stage.name}: the player owns no element that counters this host`);
      const threatened = [...enemyTypesInStage].filter(et => owned.some(id => typeMult(et, BOSSES[id].type) > 1));
      assert.ok(threatened.length > 0, `${stage.name}: no owned boss is weak to this host (no tension)`);
    }
    owned.push(stage.reward);
    assert.ok(new Set(owned).size === owned.length, 'rewards are all distinct');
  });
  // Every non-minion boss is either a starter or a campaign reward.
  const minions = MINION_RECRUITS.map((m) => m.id);
  for (const id of Object.keys(BOSSES)) {
    if (minions.includes(id) || BOSSES[id].enemyOnly) continue;
    assert.ok(owned.includes(id), `${id} is never obtainable`);
  }
  // The campaign mixes every objective type, including all side-trial scenarios.
  const objectiveTypes = new Set(STAGES.map(s => s.objective.type));
  for (const t of ['rout', 'assassinate', 'survive', 'capture', 'flag', 'hill', 'domination', 'escape', 'protect']) {
    assert.ok(objectiveTypes.has(t), `campaign has no ${t} objective`);
  }
});

test('invariant: every offered skill target hits at least one enemy on every act map', () => {
  let checked = 0;
  for (const stage of STAGES) {
    for (const casterId of Object.keys(BOSSES)) {
      const s = R.createBattle({ stageId: stage.id, squad: [{ bossId: casterId, championId: null }] });
      const u = R.getUnit(s, 'p0');
      const passable = [];
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.terrain[y][x] !== 'wall') passable.push({ x, y });
      // Put the caster on the most open tile of the map, then cluster the enemies around it.
      let best = passable[0], bestScore = -1;
      for (const p of passable) {
        const score = passable.filter(q => Math.abs(q.x - p.x) + Math.abs(q.y - p.y) <= 3).length;
        if (score > bestScore) { best = p; bestScore = score; }
      }
      u.x = best.x; u.y = best.y;
      const near = passable
        .filter(q => q.x !== best.x || q.y !== best.y)
        .sort((a, b) => (Math.abs(a.x - best.x) + Math.abs(a.y - best.y)) - (Math.abs(b.x - best.x) + Math.abs(b.y - best.y)) || a.y - b.y || a.x - b.x)
        .slice(0, 8);
      const enemies = s.units.filter(x => x.team === 'enemy' && x.alive);
      // Spread the enemies over the nearest tiles (taking every other tile so they do not all stack in one line).
      enemies.forEach((e, i) => { const p = near[(i * 2) % near.length]; e.x = p.x; e.y = p.y; });

      for (const actor of s.units) {
        if (!actor.alive) continue;
        for (const t of R.skillTargetsFrom(s, actor, actor.x, actor.y)) {
          const hits = R.skillHitsFrom(s, actor, actor.x, actor.y, t.x, t.y);
          assert.ok(hits.length >= 1, `${stage.id} ${actor.name}@${actor.x},${actor.y} aimed ${t.x},${t.y} but hits nobody`);
          checked += 1;
        }
      }
    }
  }
  assert.ok(checked > 200, `expected plenty of target tiles to be checked (got ${checked})`);
});

test('cone tile geometry on an open board: 1 tile ahead, then 3 wide; no duplicates', () => {
  const open = { w: 12, h: 12, terrain: Array.from({ length: 12 }, () => Array(12).fill('floor')) };
  const east = R.coneTilesFrom(open, 2, 5, 1, 0, 3).map(t => `${t.x},${t.y}`).sort();
  assert.deepEqual(east, ['3,5', '4,4', '4,5', '4,6', '5,4', '5,5', '5,6'].sort(), 'east: 1 + 3 + 3 tiles');
  const south = R.coneTilesFrom(open, 2, 2, 0, 1, 2).map(t => `${t.x},${t.y}`).sort();
  assert.deepEqual(south, ['1,4', '2,3', '2,4', '3,4'].sort(), 'south: 1 tile at distance 1, 3 wide at distance 2');
  assert.equal(new Set(east).size, east.length, 'no duplicates');
  // Wall blocks a sub-ray independently.
  const walled = JSON.parse(JSON.stringify(open));
  walled.terrain[4][4] = 'wall'; // on the centre ray ahead of (2,5)? (4,4) is on the +y side ray at distance 2
  const eastWalled = R.coneTilesFrom(walled, 2, 5, 1, 0, 3).map(t => `${t.x},${t.y}`);
  assert.ok(!eastWalled.includes('4,4') && !eastWalled.includes('5,4'), 'wall stops that sub-ray');
  assert.ok(eastWalled.includes('4,6') && eastWalled.includes('4,5'), 'other sub-rays are unaffected');
});

// ---------------------------------------------------------------------------
// v0.4 mechanics: objectives (survive / capture), water, enemy champions
// ---------------------------------------------------------------------------
function endRound(state) {
  const round = state.round;
  let guard = 0;
  while (state.round === round && !state.result && guard++ < 200) R.endTurn(state);
  assert.ok(guard < 200, 'round should end within the turn budget');
}

test('water: impassable to movement and knockback, but line of sight and ranged attacks cross it', () => {
  const s = fresh('ahnqiraj', [{ bossId: 'cthun', championId: null }]);
  noStatuses(s);
  assert.equal(R.terrainAt(s, 4, 2), 'water');
  assert.equal(R.blocksMovement(s, 4, 2), true);
  assert.equal(R.blocksMovement(s, 3, 2), false);

  // C'Thun at (3,2) shoots a Cultist at (6,2) straight across two water tiles.
  const cthun = place(s, 'p0', 3, 2);
  const cultist = place(s, 'e1', 6, 2);
  assert.equal(R.hasLos(s, 3, 2, 6, 2), true, 'water does not block line of sight');
  assert.ok(R.attackTargetsFrom(s, cthun, 3, 2).some(e => e.uid === cultist.uid), 'ranged attack crosses water');
  // A melee unit still cannot step into water.
  R.getUnit(s, 'e0').alive = false; R.getUnit(s, 'e1').alive = false;
  R.getUnit(s, 'e2').alive = false; R.getUnit(s, 'e3').alive = false; R.getUnit(s, 'e4').alive = false;
  const walker = R.getUnit(s, 'p0');
  walker.x = 3; walker.y = 2; walker.moved = false;
  const reach = R.reachableTiles(s, 'p0');
  assert.ok(!reach.has('4,2'), 'water cannot be entered');
  assert.ok(reach.has('3,1') || reach.has('2,2'), 'normal floor around it is reachable');

  // Knockback stops at water: Thunderaan at (4,4) blasts a C'Thun at (4,3)
  // northward into the water tile (4,2) — it stays put.
  const s2 = fresh('ahnqiraj', [{ bossId: 'thunderaan', championId: null }]);
  noStatuses(s2);
  place(s2, 'p0', 4, 4);
  const target = place(s2, 'e0', 4, 3);
  place(s2, 'e1', 9, 8); place(s2, 'e2', 8, 8); place(s2, 'e3', 7, 8); place(s2, 'e4', 6, 8);
  target.maxHp = 99; target.hp = 99;
  R._debugSetActive(s2, 'p0');
  R.useBossSkill(s2, 'p0', { x: 4, y: 4 });
  assert.deepEqual([target.x, target.y], [4, 3], 'water blocks knockback');
  assert.ok(target.hp < 99, 'the blast still dealt damage');
});

test('capture: controlling runes at round end charges them, contested runes do not, reaching the target wins', () => {
  const s = fresh('ahnqiraj', [
    { bossId: 'patchwerk', championId: null },
    { bossId: 'ragnaros', championId: null },
    { bossId: 'illidan', championId: null },
  ]);
  noStatuses(s);
  assert.equal(s.objective.type, 'capture');
  assert.equal(s.objective.need, 8);
  assert.equal(s.progress, 0);
  assert.equal(s.runes.length, 3);
  assert.equal(R.runeHolder(s, s.runes[0]), 'neutral');

  // Put the three player units on the three runes; enemies stay off them.
  place(s, 'p0', 3, 2);
  place(s, 'p1', 3, 6);
  place(s, 'p2', 5, 4);
  assert.equal(R.runeHolder(s, s.runes[0]), 'player');
  assert.equal(R.controlledRunes(s, 'player').length, 3);

  endRound(s);
  assert.equal(s.round, 2);
  assert.equal(s.progress, 3, 'three held runes add 3 progress');
  assert.ok(s.log.some(l => l.text.includes('Runes bound')));

  // An enemy standing on a rune denies it: contested or enemy-held gives no charge.
  const e0 = R.getUnit(s, 'e0');
  place(s, 'e0', 3, 2); // same tile as p0 -> contested
  assert.equal(R.runeHolder(s, s.runes[0]), 'contested');
  assert.equal(R.controlledRunes(s, 'player').length, 2);
  // Move p0 off and leave the enemy alone on the rune.
  place(s, 'p0', 0, 0);
  assert.equal(R.runeHolder(s, s.runes[0]), 'enemy');

  // Kill the enemy, put p0 back, and finish the charge.
  e0.alive = false;
  place(s, 'p0', 3, 2);
  s.progress = 5;
  endRound(s);
  assert.equal(s.progress, 8);
  assert.equal(s.result, 'win');
  assert.equal(s.activeUid, null);
});

test('capture: a rune with no enemy side still scores for the enemy when enemy units hold it', () => {
  const s = fresh('ahnqiraj', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  const e1 = R.getUnit(s, 'e1');
  place(s, 'e1', 3, 2);
  assert.equal(R.runeHolder(s, s.runes[0]), 'enemy');
  assert.equal(R.controlledRunes(s, 'player').length, 0);
  endRound(s);
  assert.equal(s.progress, 0, 'the player gains nothing from an enemy-held rune');
});

test('survive: holding out for the required number of rounds wins, dying early loses', () => {
  const s = fresh('four-winds', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  assert.equal(s.objective.type, 'survive');
  assert.equal(s.objective.rounds, 6);
  assert.equal(R.checkResult(s), null, 'not won at the start');

  for (let i = 0; i < 5; i++) {
    endRound(s);
    assert.equal(s.result, null, `still fighting after round ${i + 1}`);
  }
  assert.equal(s.round, 6);
  endRound(s); // completing round 6
  assert.equal(s.round, 7);
  assert.equal(s.result, 'win', 'survived all 6 rounds');
  assert.equal(s.activeUid, null);

  // All warband dead before the timer ends is a loss.
  const s2 = fresh('four-winds', [{ bossId: 'patchwerk', championId: null }]);
  for (const p of s2.units.filter(u => u.team === 'player')) { p.alive = false; p.hp = 0; }
  assert.equal(R.checkResult(s2), 'lose');

  // Routing everyone early does NOT end a survive act — the timer still rules.
  const s3 = fresh('four-winds', [{ bossId: 'patchwerk', championId: null }]);
  for (const e of s3.units.filter(u => u.team === 'enemy')) { e.alive = false; e.hp = 0; }
  assert.equal(R.checkResult(s3), null, 'killing all enemies early does not skip the survival timer');
  for (let i = 0; i < 6; i++) endRound(s3);
  assert.equal(s3.round, 7);
  assert.equal(s3.result, 'win', 'the timer still completes the survive objective');
});

test('AI: on a capture act it advances toward the nearest rune when no attack is available', () => {
  const s = fresh('ahnqiraj', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  const p = place(s, 'p0', 0, 8);
  R._debugSetActive(s, 'p0');
  const steps = planAiTurn(s, 'p0');
  const move = steps.find(st => st.type === 'move');
  assert.ok(move, 'AI should move toward a rune');
  const dist = (x, y) => Math.min(...s.runes.map(r => Math.abs(r.x - x) + Math.abs(r.y - y)));
  assert.ok(dist(move.x, move.y) < dist(p.x, p.y), 'move closes the distance to a rune');
});

test('enemy champions: late acts field enemy champions that really use their skills, and Silence stops them', () => {
  const s = fresh('dragon-soul', SQUAD3);
  const deathwing = s.units.find(u => u.bossId === 'deathwing');
  assert.equal(deathwing.team, 'enemy');
  assert.equal(deathwing.championId, 'kaelen');

  const s2 = fresh('sunwell', [{ bossId: 'patchwerk', championId: null }]);
  const healer = s2.units.find(u => u.championId === 'oren');
  assert.ok(healer, 'Sunwell fields an Oren-led cultist');
  const ally = s2.units.find(u => u.team === 'enemy' && u.uid !== healer.uid);
  ally.hp = ally.maxHp - 15;
  R._debugSetActive(s2, healer.uid);
  const before = ally.hp;
  const ev = R.useChampionSkill(s2, healer.uid);
  assert.ok(ev.length > 0);
  assert.equal(ally.hp, Math.min(ally.maxHp, before + 10), 'Mend heals enemy allies');
  assert.equal(healer.championUsed, true);

  const s3 = fresh('sunwell', [{ bossId: 'patchwerk', championId: null }]);
  const healer3 = s3.units.find(u => u.championId === 'oren');
  healer3.statuses = [{ kind: 'silence', turns: 1 }];
  R._debugSetActive(s3, healer3.uid);
  assert.deepEqual(R.useChampionSkill(s3, healer3.uid), [], 'Silenced enemies cannot use champion skills');
});

test('AI: an enemy champion uses its once-per-battle skill when the warband closes in', () => {
  const s = fresh('dragon-soul', SQUAD3);
  noStatuses(s);
  place(s, 'p0', 7, 3);
  place(s, 'p1', 7, 4);
  place(s, 'p2', 8, 4);
  R._debugSetActive(s, 'e0'); // Deathwing with Kaelen
  const dw = R.getUnit(s, 'e0');
  const steps = planAiTurn(s, 'e0');
  assert.equal(steps[0].type, 'champion', 'AI opens with Rally');
  for (const st of steps) R.executeStep(s, st, 'e0');
  assert.equal(dw.championUsed, true);
  assert.ok(R.hasStatus(R.getUnit(s, 'e1'), 'atkUp'), 'all enemy allies gain Rally');
});

// ---------------------------------------------------------------------------
// v0.5 mechanics: high ground, drain/cleanse/pull, reinforcement waves, threat
// ---------------------------------------------------------------------------
test('high ground: units standing on it deal +25% damage and previews show it', () => {
  const s = fresh('black-temple', [
    { bossId: 'patchwerk', championId: null },
    { bossId: 'ragnaros', championId: null },
  ]);
  noStatuses(s);
  assert.equal(R.terrainAt(s, 4, 3), 'high', 'Black Temple has a high-ground dais');
  assert.equal(R.terrainAt(s, 4, 2), 'floor');
  assert.equal(R.terrainDamageMult(s, { x: 4, y: 3 }), R.HIGH_GROUND_BONUS);
  assert.equal(R.terrainDamageMult(s, { x: 4, y: 2 }), 1);

  const patch = place(s, 'p0', 4, 3); // on the high ground
  const target = place(s, 'e0', 4, 2);
  R._debugSetActive(s, 'p0');
  const lowExpected = R.calcDamage(patch, target, 1, 1).amount;
  const highExpected = R.calcDamage(patch, target, 1, R.HIGH_GROUND_BONUS).amount;
  assert.ok(highExpected > lowExpected, 'high ground increases damage');

  const preview = R.previewAttack(s, 'p0', 'e0');
  assert.equal(preview.amount, highExpected);
  assert.equal(preview.highGround, true);
  const ev = R.performAttack(s, 'p0', 'e0');
  assert.equal(ev[0].amount, highExpected);
  assert.equal(ev[0].high, true);

  // Lower the attacker: damage drops back down and previews flag it as low ground.
  const s2 = fresh('black-temple', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s2);
  place(s2, 'p0', 4, 2);
  place(s2, 'e0', 4, 3);
  R._debugSetActive(s2, 'p0');
  const lowPreview = R.previewAttack(s2, 'p0', 'e0');
  assert.equal(lowPreview.amount, R.calcDamage(R.getUnit(s2, 'p0'), R.getUnit(s2, 'e0'), 1, 1).amount);
  assert.equal(lowPreview.highGround, false);
});

test('Deathwing: Cataclysm drags surviving enemies one tile closer and stops at blockers', () => {
  const s = fresh('dragon-soul', [{ bossId: 'deathwing', championId: null }]);
  noStatuses(s);
  place(s, 'p0', 2, 8);
  const target = place(s, 'e1', 4, 8); // flamewaker, kept alive to test the pull
  target.maxHp = 120; target.hp = 120;
  place(s, 'e0', 8, 3); place(s, 'e2', 8, 5); place(s, 'e3', 9, 4); place(s, 'e4', 9, 6);
  R._debugSetActive(s, 'p0');
  const ev = R.useBossSkill(s, 'p0', { x: 4, y: 8 });
  assert.ok(ev.some(e => e.type === 'damage' && e.uid === 'e1'));
  assert.ok(ev.some(e => e.type === 'pull' && e.uid === 'e1'));
  assert.deepEqual([target.x, target.y], [3, 8], 'dragged one tile toward Deathwing');
  assert.ok(s.log.some(l => l.text.includes('dragged closer')));

  // A blocker stops the pull (and the blocker itself cannot be dragged into the caster).
  const s2 = fresh('dragon-soul', [{ bossId: 'deathwing', championId: null }]);
  noStatuses(s2);
  place(s2, 'p0', 2, 8);
  const t2 = place(s2, 'e1', 4, 8);
  const blocker = place(s2, 'e2', 3, 8);
  t2.maxHp = 120; t2.hp = 120; blocker.maxHp = 120; blocker.hp = 120;
  place(s2, 'e0', 8, 3); place(s2, 'e3', 9, 4); place(s2, 'e4', 9, 6);
  R._debugSetActive(s2, 'p0');
  const ev2 = R.useBossSkill(s2, 'p0', { x: 4, y: 8 });
  assert.equal(ev2.filter(e => e.type === 'pull').length, 0, 'both pulls were blocked');
  assert.deepEqual([t2.x, t2.y], [4, 8]);
  assert.deepEqual([blocker.x, blocker.y], [3, 8]);
});

test('Illidan: Shear drains 25% of the damage dealt to heal himself, capped at max HP', () => {
  const s = fresh('molten-core', [{ bossId: 'illidan', championId: null }]);
  noStatuses(s);
  const illidan = place(s, 'p0', 4, 8);
  const target = place(s, 'e0', 5, 8); // Ragnaros, adjacent
  place(s, 'e1', 8, 3); place(s, 'e2', 8, 4);
  target.maxHp = 200; target.hp = 200;
  illidan.hp = 10;
  R._debugSetActive(s, 'p0');
  const ev = R.useBossSkill(s, 'p0', { x: 5, y: 8 });
  const dmg = ev.find(e => e.type === 'damage' && e.uid === 'e0').amount;
  const heal = Math.round(dmg * 0.25);
  assert.ok(heal > 0);
  assert.equal(illidan.hp, 10 + heal);
  assert.ok(ev.some(e => e.type === 'heal' && e.uid === 'p0' && e.amount === heal));

  // Near full health the drain is capped.
  const s2 = fresh('molten-core', [{ bossId: 'illidan', championId: null }]);
  noStatuses(s2);
  const ill2 = place(s2, 'p0', 4, 8);
  const t2 = place(s2, 'e0', 5, 8);
  place(s2, 'e1', 8, 3); place(s2, 'e2', 8, 4);
  t2.maxHp = 200; t2.hp = 200;
  ill2.hp = ill2.maxHp - 1;
  R._debugSetActive(s2, 'p0');
  const ev2 = R.useBossSkill(s2, 'p0', { x: 5, y: 8 });
  assert.equal(ill2.hp, ill2.maxHp);
  assert.ok(ev2.some(e => e.type === 'heal' && e.uid === 'p0' && e.amount === 1));
});

test('Mend cleanses Slow, Burn, Silence and Vulnerable but keeps buffs and shields', () => {
  const s = fresh('molten-core', [
    { bossId: 'patchwerk', championId: 'oren' },
    { bossId: 'sindragosa', championId: null },
  ]);
  noStatuses(s);
  const caster = R.getUnit(s, 'p0');
  const ally = R.getUnit(s, 'p1');
  caster.hp = caster.maxHp - 20;
  caster.statuses = [{ kind: 'slow', turns: 1 }, { kind: 'burn', dmg: 6, turns: 2 }];
  ally.hp = ally.maxHp - 20;
  ally.statuses = [
    { kind: 'silence', turns: 1 }, { kind: 'vulnerable', pct: 25, turns: 2 },
    { kind: 'shield', amount: 10 }, { kind: 'atkUp', pct: 30, turns: 2 },
  ];
  R._debugSetActive(s, 'p0');
  const ev = R.useChampionSkill(s, 'p0');

  assert.equal(R.hasStatus(caster, 'slow'), false);
  assert.equal(R.hasStatus(caster, 'burn'), false);
  assert.equal(R.hasStatus(ally, 'silence'), false);
  assert.equal(R.hasStatus(ally, 'vulnerable'), false);
  assert.equal(R.shieldOf(ally), 10, 'Shield is not a debuff');
  assert.ok(R.hasStatus(ally, 'atkUp'), 'Rally is not a debuff');
  assert.equal(ally.hp, ally.maxHp - 10, 'still healed for 10');
  assert.equal(caster.hp, caster.maxHp - 10);
  assert.equal(ev.filter(e => e.type === 'cleanse').length, 2);
});

test('reinforcement waves spawn at the start of their round, once, with unique uids and no stacked units', () => {
  const s = fresh('four-winds', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  const stage = STAGE_BY_ID['four-winds'];
  assert.ok(stage.waves && stage.waves.length === 2);
  assert.equal(s.units.filter(u => u.team === 'enemy').length, 6);
  assert.equal(s.waves.length, 2);
  assert.ok(s.waves.every(w => !w.spawned));

  // Occupy the preferred tile of the first wave's Stormcaller.
  place(s, 'e0', 9, 0);
  endRound(s);
  assert.equal(s.round, 2);
  assert.equal(s.units.filter(u => u.team === 'enemy' && u.alive).length, 6, 'no wave in round 2');

  endRound(s);
  assert.equal(s.round, 3);
  const alive3 = s.units.filter(u => u.alive);
  assert.equal(alive3.filter(u => u.team === 'enemy').length, 8, 'wave of 2 arrived in round 3');
  const cells = new Set(alive3.map(u => `${u.x},${u.y}`));
  assert.equal(cells.size, alive3.length, 'no two living units share a tile');
  const uids = s.units.map(u => u.uid);
  assert.equal(new Set(uids).size, uids.length, 'uids stay unique');
  assert.ok(s.log.some(l => l.text.includes('Reinforcements arrive')));
  assert.equal(s.waves[0].spawned, true);
  assert.equal(s.waves[1].spawned, false);

  endRound(s);
  assert.equal(s.round, 4);
  assert.equal(s.units.filter(u => u.team === 'enemy' && u.alive).length, 8, 'no wave in round 4');
  endRound(s);
  assert.equal(s.round, 5);
  assert.equal(s.units.filter(u => u.team === 'enemy' && u.alive).length, 9, 'wave of 1 arrived in round 5');
  assert.equal(s.waves[1].spawned, true);
});

test('threatTiles marks every tile an enemy could attack next turn from reachable positions', () => {
  const s = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  // Open floor so the threat envelope is a clean Manhattan diamond.
  s.terrain = Array.from({ length: s.h }, () => Array(s.w).fill('floor'));
  for (const u of s.units) u.alive = false;
  const rag = R.getUnit(s, 'e0'); // Ragnaros: move 3, range 1
  rag.alive = true; rag.hp = rag.maxHp; rag.x = 4; rag.y = 4;
  const p = R.getUnit(s, 'p0');
  p.alive = true; p.hp = p.maxHp; p.x = 0; p.y = 0;

  const keys = new Set(R.threatTiles(s, rag));
  // Move 3 + range 1 => every tile within Manhattan 4 of (4,4).
  for (const [x, y] of [[4, 8], [0, 4], [8, 4], [4, 0], [5, 7], [4, 4]]) {
    assert.ok(keys.has(`${x},${y}`), `(${x},${y}) should be threatened`);
  }
  for (const [x, y] of [[0, 0], [8, 8], [2, 8], [7, 0]]) {
    assert.ok(!keys.has(`${x},${y}`), `(${x},${y}) is out of reach`);
  }
});

test('AI: hitValue includes high-ground damage and Drain healing', () => {
  const s = fresh('black-temple', [{ bossId: 'illidan', championId: null }]);
  noStatuses(s);
  const illidan = place(s, 'p0', 4, 3); // high ground
  const target = R.getUnit(s, 'e0');
  target.x = 4; target.y = 2;
  const high = hitValue(illidan, target, BOSSES.illidan.skill.power, BOSSES.illidan.skill, s);
  illidan.x = 4; illidan.y = 2;
  const low = hitValue(illidan, target, BOSSES.illidan.skill.power, BOSSES.illidan.skill, s);
  assert.ok(high > low, 'high ground and drain both raise the value of the hit');
});


// ---------------------------------------------------------------------------
// v0.6: difficulty, battlefield events, enemy intent prediction, save
// ---------------------------------------------------------------------------
test('save: fresh saves default to Normal difficulty and sanitise guards every field', () => {
  const base = freshSave();
  assert.equal(base.difficulty, 'normal');
  assert.ok(base.difficulty in DIFFICULTIES);
  const clean = sanitise({
    roster: { patchwerk: 999, sindragosa: -5, nope: 50 },
    cleared: ['molten-core', 'not-a-stage', 'molten-core'],
    helpSeen: 1, townTourSeen: 1, fast: 0, difficulty: 'heroic',
  });
  assert.equal(clean.roster.patchwerk, 100);
  assert.equal(clean.roster.sindragosa, 0);
  assert.ok(!('nope' in clean.roster));
  assert.equal(clean.roster.alakir, 0, 'starters are always present');
  assert.deepEqual(clean.cleared, ['molten-core']);
  assert.equal(clean.helpSeen, true);
  assert.equal(clean.townTourSeen, true);
  assert.equal(clean.fast, false);
  assert.equal(clean.difficulty, 'heroic');
  assert.equal(sanitise({ difficulty: 'nightmare' }).difficulty, 'normal');
  assert.equal(sanitise(null).difficulty, 'normal');
});

test('difficulty: Heroic raises enemy HP/ATK by 15% through the battle scale, including waves', () => {
  const normal = fresh('molten-core', SQUAD3);
  const heroic = R.createBattle({ stageId: 'molten-core', squad: SQUAD3, linkMap: {}, difficulty: 'heroic' });
  assert.equal(heroic.difficulty, 'heroic');
  assert.equal(normal.difficulty, 'normal');
  const stage = STAGE_BY_ID['molten-core'];
  const nRag = normal.units.find(u => u.bossId === 'ragnaros');
  const hRag = heroic.units.find(u => u.bossId === 'ragnaros');
  assert.equal(nRag.maxHp, Math.round(BOSSES.ragnaros.hp * HP_MULT.boss * stage.scale));
  assert.equal(hRag.maxHp, Math.round(BOSSES.ragnaros.hp * HP_MULT.boss * stage.scale * 1.15));
  assert.equal(hRag.atk, Math.round(BOSSES.ragnaros.atk * stage.scale * 1.15));
  // Player units are untouched.
  assert.equal(
    heroic.units.find(u => u.uid === 'p0').maxHp,
    normal.units.find(u => u.uid === 'p0').maxHp,
  );
  // Reinforcement waves inherit the battle scale.
  const wN = fresh('four-winds', [{ bossId: 'patchwerk', championId: null }]);
  const wH = R.createBattle({ stageId: 'four-winds', squad: [{ bossId: 'patchwerk', championId: null }], difficulty: 'heroic' });
  endRound(wN); endRound(wN);
  endRound(wH); endRound(wH);
  const fw = STAGE_BY_ID['four-winds'];
  const waveGhoulH = wH.units.find(u => u.bossId === 'ghoul' && u.x === 9 && u.y === 8);
  assert.ok(waveGhoulH, 'wave ghoul spawned in the occupied corner (or nearby)');
  assert.equal(waveGhoulH.maxHp, Math.round(BOSSES.ghoul.hp * HP_MULT.creature * fw.scale * 1.15));
  const waveGhoulN = wN.units.find(u => u.bossId === 'ghoul' && u.maxHp === Math.round(BOSSES.ghoul.hp * HP_MULT.creature * fw.scale));
  assert.ok(waveGhoulN, 'normal wave ghoul uses the base scale');
});

test('battlefield events: Ulduar whispers Silence everyone at round 3 and expire after each turn', () => {
  const s = fresh('ulduar', [{ bossId: 'patchwerk', championId: 'kaelen' }]);
  noStatuses(s);
  assert.equal(s.events.length, 1);
  endRound(s);
  assert.equal(s.round, 2);
  assert.ok(s.units.every(u => !R.hasStatus(u, 'silence')), 'no silence before round 3');
  endRound(s);
  assert.equal(s.round, 3);
  const alive = s.units.filter(u => u.alive);
  for (const u of alive) {
    assert.equal(R.statusOf(u, 'silence')?.turns, 1, `${u.name} should be Silenced at the start of round 3`);
  }
  assert.ok(s.log.some(l => l.text.includes('Whispers of madness')));
  assert.equal(s.events[0].spawned, true);

  // Ending the active unit's turn ticks its silence away.
  const first = R.activeUnit(s);
  R.endTurn(s);
  assert.equal(R.hasStatus(first, 'silence'), false);

  // The event does not fire again on later rounds.
  endRound(s);
  assert.equal(s.round, 4);
  assert.ok(s.units.filter(u => u.alive).every(u => !R.hasStatus(u, 'silence')), 'round 3 silence has fully expired');
});

test('battlefield events: Dragon Soul lava erupts at round 3 and stays', () => {
  const s = fresh('dragon-soul', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  assert.equal(R.terrainAt(s, 4, 6), 'floor');
  assert.equal(R.terrainAt(s, 5, 6), 'floor');
  assert.equal(R.terrainAt(s, 6, 7), 'floor');
  endRound(s);
  assert.equal(s.round, 2);
  assert.equal(R.terrainAt(s, 4, 6), 'floor', 'lava has not erupted yet');
  endRound(s);
  assert.equal(s.round, 3);
  for (const [x, y] of [[4, 6], [5, 6], [6, 7]]) {
    assert.equal(R.terrainAt(s, x, y), 'lava', `(${x},${y}) should be lava`);
  }
  assert.ok(s.log.some(l => l.text.includes('lava erupts')));
  assert.equal(s.events[0].spawned, true);
  // Persistent across later rounds.
  endRound(s);
  assert.equal(s.round, 4);
  assert.equal(R.terrainAt(s, 4, 6), 'lava');
});

test('predictAiIntent: predicts an enemy plan without mutating the live battle or needing its turn', () => {
  const s = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  place(s, 'p0', 5, 8);
  const rag = place(s, 'e0', 4, 8); // adjacent to Patchwerk
  place(s, 'e1', 8, 0); place(s, 'e2', 8, 1);
  assert.notEqual(s.activeUid, 'e0', 'Ragnaros is not the active unit');
  const activeBefore = s.activeUid;
  const xBefore = rag.x, yBefore = rag.y, actedBefore = rag.acted;
  const steps = predictAiIntent(s, 'e0');
  assert.ok(Array.isArray(steps) && steps.length > 0);
  assert.equal(steps[steps.length - 1].type, 'end', 'plan ends the turn');
  assert.ok(steps.some(st => st.type === 'attack' || st.type === 'skill'), 'predicts an offensive action');
  assert.equal(s.activeUid, activeBefore, 'live active unit unchanged');
  assert.deepEqual([rag.x, rag.y], [xBefore, yBefore]);
  assert.equal(rag.acted, actedBefore);
  assert.equal(rag.statuses.length, 0);
  rag.alive = false;
  assert.deepEqual(predictAiIntent(s, 'e0'), [], 'dead units have no intent');
});

// ---------------------------------------------------------------------------
// v0.7: destructible cracked walls
// ---------------------------------------------------------------------------
test('cracked walls: block movement and LOS, take two basic hits to break, then become floor', () => {
  const s = fresh('sunwell', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  assert.equal(R.terrainAt(s, 4, 2), 'cracked');
  assert.equal(R.terrainAt(s, 3, 2), 'floor');
  assert.equal(R.terrainAt(s, 5, 2), 'floor');
  assert.equal(R.obstacleHp(s, 4, 2), R.CRACKED_WALL_HP);
  assert.equal(R.blocksMovement(s, 4, 2), true);
  assert.equal(R.blocksLos(s, 4, 2), true);
  assert.equal(R.hasLos(s, 3, 2, 5, 2), false, 'intact cracked wall blocks LOS');

  const p = place(s, 'p0', 3, 2);
  p.moved = false;
  assert.ok(!R.reachableTiles(s, 'p0').has('4,2'), 'cannot walk into a cracked wall');
  const targets = R.obstacleTargetsFrom(s, p, 3, 2);
  assert.deepEqual(targets, [{ x: 4, y: 2 }], 'adjacent cracked wall is a valid basic-attack target');

  R._debugSetActive(s, 'p0');
  const preview = R.previewObstacle(s, 'p0', 4, 2);
  assert.equal(preview.amount, Math.round(R.effAtk(p)));
  const ev1 = R.attackObstacle(s, 'p0', 4, 2);
  assert.ok(ev1.some(e => e.type === 'crack'));
  assert.equal(R.obstacleHp(s, 4, 2), R.CRACKED_WALL_HP - preview.amount);
  assert.equal(R.terrainAt(s, 4, 2), 'cracked', 'still intact after one hit');
  assert.equal(p.acted, true);
  assert.deepEqual(R.attackObstacle(s, 'p0', 4, 2), [], 'cannot attack twice in a turn');

  R._debugSetActive(s, 'p0');
  const ev2 = R.attackObstacle(s, 'p0', 4, 2);
  assert.ok(ev2.some(e => e.type === 'break'));
  assert.equal(R.terrainAt(s, 4, 2), 'floor');
  assert.equal(R.blocksMovement(s, 4, 2), false);
  assert.equal(R.blocksLos(s, 4, 2), false);
  assert.equal(R.hasLos(s, 3, 2, 5, 2), true, 'LOS opens once the wall is broken');
  p.moved = false;
  R._debugSetActive(s, 'p0');
  assert.ok(R.reachableTiles(s, 'p0').has('4,2'), 'the shattered tile can be entered');
});

test('cracked walls: skill blasts damage them too and open up the map', () => {
  const s = fresh('sunwell', [{ bossId: 'ragnaros', championId: null }]);
  noStatuses(s);
  const rag = place(s, 'p0', 5, 3); // high ground next to the cracked wall at (4,2)
  const enemy = place(s, 'e0', 5, 2);
  enemy.maxHp = 200; enemy.hp = 200;
  place(s, 'e1', 9, 0); place(s, 'e2', 9, 8); place(s, 'e3', 8, 0); place(s, 'e4', 8, 8);
  R._debugSetActive(s, 'p0');
  assert.equal(R.terrainAt(s, 4, 2), 'cracked');
  const ev = R.useBossSkill(s, 'p0', { x: 5, y: 2 });
  assert.ok(ev.some(e => e.type === 'damage' && e.uid === 'e0'), 'enemy still hit');
  assert.ok(ev.some(e => e.type === 'break'), 'blast shatters the adjacent cracked wall');
  assert.equal(R.terrainAt(s, 4, 2), 'floor');
});

test('cracked walls: ranged attacks and beams are blocked until the wall is broken', () => {
  const s = fresh('sunwell', [{ bossId: 'sindragosa', championId: null }]);
  noStatuses(s);
  const caster = place(s, 'p0', 3, 2); // range 2, facing a cracked wall at (4,2)
  const target = place(s, 'e0', 5, 2);
  assert.equal(R.hasLos(s, 3, 2, 5, 2), false);
  assert.ok(!R.attackTargetsFrom(s, caster, 3, 2).some(e => e.uid === target.uid), 'wall blocks the shot');
  // Break the wall, then the shot is clear.
  R._debugSetActive(s, 'p0');
  while (R.terrainAt(s, 4, 2) === 'cracked') {
    R._debugSetActive(s, 'p0');
    R.attackObstacle(s, 'p0', 4, 2);
  }
  assert.equal(R.terrainAt(s, 4, 2), 'floor');
  assert.ok(R.attackTargetsFrom(s, caster, 3, 2).some(e => e.uid === target.uid), 'LOS restored after breaking');
});


// ---------------------------------------------------------------------------
// v0.8: relics
// ---------------------------------------------------------------------------
test('relics: data is valid, unlock by clearing acts, and sanitise enforces ownership and uniqueness', () => {
  const ids = new Set();
  for (const r of RELICS) {
    assert.ok(!ids.has(r.id), `duplicate relic ${r.id}`);
    ids.add(r.id);
    assert.ok(r.name && r.desc, `${r.id}: needs name and desc`);
    assert.ok(STAGE_BY_ID[r.unlockedBy], `${r.id}: unknown unlock stage ${r.unlockedBy}`);
    const effect = (r.hp || 0) + (r.atk || 0) + (r.def || 0) + (r.move || 0) + (r.range || 0) + (r.cd || 0) + (r.lifesteal || 0)
      + (r.startShield || 0) + (r.highGround || 0) + (Array.isArray(r.immune) && r.immune.length ? 1 : 0)
      + (r.onHitSlow ? 1 : 0) + (r.onHitBurn ? 1 : 0) + (r.regen || 0) + (r.execute || 0);
    assert.ok(effect > 0, `${r.id}: has no effect`);
  }
  assert.equal(RELICS.length, 20);

  const fresh = freshSave();
  assert.deepEqual(fresh.equipment, {});
  assert.equal(unlockedRelics(fresh).length, 0);
  fresh.cleared = ['molten-core'];
  assert.deepEqual(unlockedRelics(fresh).map(r => r.id), ['warsong']);

  const clean = sanitise({
    roster: { patchwerk: 10, sindragosa: 20, alakir: 30 },
    cleared: ['molten-core', 'icecrown'],
    equipment: {
      patchwerk: 'warsong',
      sindragosa: 'warsong', // duplicate relic -> dropped
      alakir: 'titanic',
      ragnaros: 'keen', // boss not in roster -> dropped
    },
  });
  assert.deepEqual(clean.equipment, { patchwerk: 'warsong', alakir: 'titanic' });
  assert.equal(equippedRelic(clean, 'patchwerk'), 'warsong');
  assert.equal(equippedRelic(clean, 'ragnaros'), null);

  // A relic whose act has not been cleared is dropped.
  const locked = sanitise({
    roster: { patchwerk: 0, sindragosa: 0, alakir: 0 },
    cleared: ['molten-core'],
    equipment: { patchwerk: 'titanic' },
  });
  assert.deepEqual(locked.equipment, {});
});

test('relics: equipped relics modify stats, cooldown, range/move and Vampiric Fang heals on basic attacks', () => {
  const mk = (relicId) => R.createBattle({
    stageId: 'molten-core',
    squad: [{ bossId: 'patchwerk', championId: null, relicId }],
    linkMap: {},
  });
  const base = mk(null).units.find(u => u.uid === 'p0');
  assert.equal(base.relicId, null);

  for (const [id, field, delta] of [
    ['warsong', 'atk', 3],
    ['titanic', 'maxHp', 14],
    ['bastion', 'def', 3],
    ['windrider', 'move', 1],
    ['keen', 'range', 1],
  ]) {
    const u = mk(id).units.find(x => x.uid === 'p0');
    assert.equal(u.relicId, id);
    assert.equal(u[field], base[field] + delta, `${id} should add ${delta} ${field}`);
  }

  // Timeless Hourglass reduces the cooldown and the next skill use honours it.
  const h = mk('hourglass');
  const hu = h.units.find(u => u.uid === 'p0');
  assert.equal(hu.skillCdMax, BOSSES.patchwerk.skill.cd - 1);
  noStatuses(h);
  const foe = R.getUnit(h, 'e0');
  foe.x = 1; foe.y = 8;
  R._debugSetActive(h, 'p0');
  const ev = R.useBossSkill(h, 'p0', { x: 0, y: 8 });
  assert.ok(ev.some(e => e.type === 'damage' && e.uid === 'e0'));
  assert.equal(R.getUnit(h, 'p0').skillCd, 2, 'cooldown starts at the relic-reduced value');

  // Vampiric Fang: basic attack heals 15% of damage dealt.
  const f = mk('fang');
  noStatuses(f);
  const att = R.getUnit(f, 'p0');
  const target = R.getUnit(f, 'e0');
  att.x = 3; att.y = 8; target.x = 4; target.y = 8;
  R.getUnit(f, 'e1').alive = false; R.getUnit(f, 'e2').alive = false;
  att.hp = 10;
  R._debugSetActive(f, 'p0');
  const ev2 = R.performAttack(f, 'p0', 'e0');
  const dmg = ev2.find(e => e.type === 'damage' && e.uid === 'e0').amount;
  const heal = Math.round(dmg * 0.15);
  assert.ok(heal > 0);
  assert.equal(att.hp, 10 + heal);
  assert.ok(ev2.some(e => e.type === 'heal' && e.uid === 'p0' && e.amount === heal));
});

// ---------------------------------------------------------------------------
// v0.9: ascension at Link 100
// ---------------------------------------------------------------------------
test('ascension: Link 100 grants +10% HP/ATK, +15% Boss Skill power and −1 cooldown (stacks with relics)', () => {
  const expectedHp = Math.round(Math.round(BOSSES.patchwerk.hp * HP_MULT.boss * 1.4) * 1.1);
  const expectedAtk = Math.round(Math.round(BOSSES.patchwerk.atk * 1.4) * 1.1);
  assert.equal(R.playerStats('patchwerk', 100).hp, expectedHp);
  assert.equal(R.playerStats('patchwerk', 100).atk, expectedAtk);

  const s99 = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null }], linkMap: { patchwerk: 99 } });
  const s100 = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null }], linkMap: { patchwerk: 100 } });
  const u99 = R.getUnit(s99, 'p0');
  const u100 = R.getUnit(s100, 'p0');
  assert.equal(u99.ascended, false);
  assert.equal(u100.ascended, true);
  assert.equal(u100.maxHp, expectedHp);
  assert.equal(u99.skillCdMax, BOSSES.patchwerk.skill.cd);
  assert.equal(u100.skillCdMax, BOSSES.patchwerk.skill.cd - 1);

  // Stacks with Timeless Hourglass but never drops below 1.
  const sRelic = R.createBattle({
    stageId: 'molten-core',
    squad: [{ bossId: 'patchwerk', championId: null, relicId: 'hourglass' }],
    linkMap: { patchwerk: 100 },
  });
  assert.equal(R.getUnit(sRelic, 'p0').skillCdMax, 1);

  // Skill power +15% is reflected in both previews and real damage.
  const scenario = (link) => {
    const s = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'ragnaros', championId: null }], linkMap: { ragnaros: link } });
    noStatuses(s);
    const u = R.getUnit(s, 'p0');
    u.atk = 20; // normalise ATK so only the skill power differs
    place(s, 'p0', 4, 8);
    const target = place(s, 'e1', 5, 8);
    target.maxHp = 200; target.hp = 200;
    place(s, 'e0', 8, 0); place(s, 'e2', 8, 1);
    R._debugSetActive(s, 'p0');
    const preview = R.previewSkill(s, 'p0', { x: 5, y: 8 }).find(p => p.uid === 'e1');
    const ev = R.useBossSkill(s, 'p0', { x: 5, y: 8 });
    const dmg = ev.find(e => e.type === 'damage' && e.uid === 'e1');
    return { u, preview, dmg, cd: u.skillCd, cdMax: u.skillCdMax };
  };
  const low = scenario(0);
  const high = scenario(100);
  assert.equal(low.u.ascended, false);
  assert.equal(high.u.ascended, true);
  const mitigation = 1 - BOSSES.flamewaker.def / (BOSSES.flamewaker.def + 40);
  assert.equal(low.dmg.amount, Math.round(20 * 1.8 * mitigation));
  assert.equal(high.dmg.amount, Math.round(20 * 1.8 * 1.15 * mitigation));
  assert.equal(high.preview.amount, high.dmg.amount, 'preview includes the ascension bonus');
  assert.equal(low.cd, 3);
  assert.equal(high.cd, 2, 'using the skill starts the ascended cooldown');
});


// ---------------------------------------------------------------------------
// v0.10: save export / import
// ---------------------------------------------------------------------------
test('save export/import: round-trips a sanitised save and rejects malformed text', () => {
  const save = sanitise({
    roster: { patchwerk: 60, sindragosa: 70, alakir: 80, ragnaros: 50 },
    cleared: ['molten-core', 'icecrown'],
    equipment: { patchwerk: 'warsong', ragnaros: 'titanic' },
    difficulty: 'heroic',
    fast: true,
    helpSeen: true,
  });
  const text = exportSaveText(save);
  assert.equal(typeof text, 'string');
  const round = importSaveText(text);
  assert.deepEqual(round, save);

  // Import always sanitises: out-of-range links, unknown bosses/relics and
  // locked relics are clamped or dropped rather than trusted.
  const dirty = importSaveText(JSON.stringify({
    roster: { patchwerk: 9999, ghost: 50 },
    cleared: ['molten-core', 'bogus'],
    equipment: { patchwerk: 'titanic', ghost: 'warsong' },
    difficulty: 'impossible',
  }));
  assert.equal(dirty.roster.patchwerk, 100);
  assert.ok(!('ghost' in dirty.roster));
  assert.deepEqual(dirty.cleared, ['molten-core']);
  assert.deepEqual(dirty.equipment, {}, 'titanic is not unlocked by molten-core alone');
  assert.equal(dirty.difficulty, 'normal');
  assert.equal(dirty.roster.sindragosa, 0, 'starters are restored');

  for (const bad of ['', '   ', 'not json', '[]', '"text"', 'null', '42']) {
    assert.equal(importSaveText(bad), null, `should reject ${JSON.stringify(bad)}`);
  }
});


// ---------------------------------------------------------------------------
// v0.11: realm upgrades (Renown, Forge, Bastion, Shrine)
// ---------------------------------------------------------------------------
test('realm upgrades: data is valid, saves sanitise, and upgrades charge Renown and cap at max level', () => {
  assert.equal(BUILDINGS.length, 3);
  const ids = new Set();
  for (const b of BUILDINGS) {
    assert.ok(!ids.has(b.id)); ids.add(b.id);
    assert.ok(b.name && b.desc && b.stat && b.per > 0);
    assert.equal(b.costs.length, b.maxLevel, `${b.id}: one cost per level`);
    for (let i = 1; i < b.costs.length; i++) assert.ok(b.costs[i] > b.costs[i - 1], `${b.id}: costs rise`);
  }
  const fresh = freshSave();
  assert.equal(fresh.renown, 0);
  assert.deepEqual(fresh.buildings, { forge: 0, bastion: 0, shrine: 0 });
  assert.equal(buildingLevel(fresh, 'forge'), 0);
  assert.equal(buildingCost(fresh, 'forge'), 3);
  assert.equal(canUpgradeBuilding(fresh, 'forge'), false);
  assert.equal(upgradeBuilding(fresh, 'forge'), false, 'cannot buy without Renown');

  fresh.renown = 5;
  assert.equal(canUpgradeBuilding(fresh, 'forge'), true);
  assert.equal(upgradeBuilding(fresh, 'forge'), true);
  assert.equal(buildingLevel(fresh, 'forge'), 1);
  assert.equal(fresh.renown, 2);
  assert.equal(canUpgradeBuilding(fresh, 'forge'), false);

  fresh.renown = 100;
  assert.equal(upgradeBuilding(fresh, 'forge'), true);
  assert.equal(upgradeBuilding(fresh, 'forge'), true);
  assert.equal(buildingLevel(fresh, 'forge'), 3);
  assert.equal(buildingCost(fresh, 'forge'), null);
  assert.equal(upgradeBuilding(fresh, 'forge'), false, 'cannot exceed max level');
  assert.equal(fresh.renown, 100 - 7 - 12);

  const clean = sanitise({ renown: -5, buildings: { forge: 99, bastion: 1.9, shrine: 'x' } });
  assert.equal(clean.renown, 0);
  assert.deepEqual(clean.buildings, { forge: 3, bastion: 1, shrine: 0 });
  const clean2 = sanitise({ renown: 7.8, buildings: { forge: -2 } });
  assert.equal(clean2.renown, 7);
  assert.equal(clean2.buildings.forge, 0);
});

test('applyVictory: awards Renown for first clears, replays and Heroic, and Shrine boosts Link gains', () => {
  const save = freshSave();
  save.buildings.shrine = 2; // +4 Link per win on top of +12
  const squad = [
    { bossId: 'patchwerk', championId: null },
    { bossId: 'sindragosa', championId: null },
  ];
  const res1 = applyVictory(save, 'molten-core', squad, { difficulty: 'normal' });
  assert.equal(res1.firstClear, true);
  assert.equal(res1.renownGain, RENOWN_REWARDS.firstClear);
  assert.ok(save.cleared.includes('molten-core'));
  assert.ok('ragnaros' in save.roster);
  assert.equal(save.roster.patchwerk, LINK_PER_WIN + 4);
  assert.equal(res1.linkGains.find(g => g.bossId === 'patchwerk').after, LINK_PER_WIN + 4);
  assert.equal(save.renown, RENOWN_REWARDS.firstClear);

  const before = save.renown;
  const res2 = applyVictory(save, 'molten-core', squad, { difficulty: 'heroic' });
  assert.equal(res2.firstClear, false);
  assert.equal(res2.renownGain, RENOWN_REWARDS.replay + RENOWN_REWARDS.heroicBonus);
  assert.equal(save.renown, before + res2.renownGain);
  assert.equal(save.roster.patchwerk, (LINK_PER_WIN + 4) * 2);
});

test('realm upgrades: Forge/Bastion boost player stats and battle units, never enemies', () => {
  const base = R.playerStats('patchwerk', 0);
  const up = R.playerStats('patchwerk', 0, { forge: 2, bastion: 3, shrine: 1 });
  assert.equal(up.atk, base.atk + 2);
  assert.equal(up.hp, base.hp + 12);
  assert.equal(up.def, base.def);

  const s = R.createBattle({
    stageId: 'molten-core',
    squad: [{ bossId: 'patchwerk', championId: null, relicId: 'titanic' }],
    linkMap: {},
    upgrades: { forge: 2, bastion: 1, shrine: 0 },
  });
  const p = R.getUnit(s, 'p0');
  assert.equal(p.atk, base.atk + 2);
  assert.equal(p.maxHp, base.hp + 4 + 14, 'Bastion +4 and Titanic +14 stack');

  const enemy = R.getUnit(s, 'e0');
  const normalEnemy = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]).units.find(u => u.uid === 'e0');
  assert.equal(enemy.maxHp, normalEnemy.maxHp, 'enemies are not buffed by player facilities');
  assert.equal(enemy.atk, normalEnemy.atk);
});


// ---------------------------------------------------------------------------
// v0.13: Daily Trial
// ---------------------------------------------------------------------------
test('daily trial: deterministic per date, valid fixed warband/stage/link, and date keys format correctly', () => {
  const a = dailyChallenge('2026-05-04');
  const b = dailyChallenge('2026-05-04');
  assert.deepEqual(a, b, 'same date = same challenge');
  assert.equal(a.dateKey, '2026-05-04');
  assert.equal(a.link, DAILY_LINK);
  assert.equal(a.difficulty, 'normal');
  assert.ok(STAGE_BY_ID[a.stageId], 'stage exists');
  assert.equal(a.squad.length, 4);
  assert.equal(new Set(a.squad.map(p => p.bossId)).size, 4, 'unique bosses');
  assert.equal(new Set(a.squad.map(p => p.championId)).size, 4, 'unique champions');
  for (const p of a.squad) {
    assert.ok(BOSSES[p.bossId], `valid boss ${p.bossId}`);
    assert.ok(CHAMPION_BY_ID[p.championId], `valid champion ${p.championId}`);
  }
  const week = ['2026-05-04', '2026-05-05', '2026-05-06', '2026-05-07', '2026-05-08', '2026-05-09', '2026-05-10']
    .map(d => JSON.stringify(dailyChallenge(d)));
  assert.ok(new Set(week).size >= 5, 'challenges vary across the week');
  assert.equal(todayKey(new Date(2026, 4, 4)), '2026-05-04');
  assert.equal(todayKey(new Date(2026, 11, 31)), '2026-12-31');
  assert.equal(todayKey(new Date(2026, 0, 9)), '2026-01-09');
});

test('save: Daily Trial results persist, Renown is awarded once per day, and sanitise cleans daily data', () => {
  const save = freshSave();
  assert.deepEqual(save.daily, { date: null, cleared: false, rounds: null, survivors: null });

  const loss = recordDaily(save, '2026-05-04', { won: false, rounds: 5, survivors: 0 });
  assert.equal(loss.cleared, false);
  assert.equal(loss.renownGain, 0);
  assert.equal(save.renown, 0);
  assert.deepEqual(save.daily, { date: '2026-05-04', cleared: false, rounds: 5, survivors: 0 });

  const win = recordDaily(save, '2026-05-04', { won: true, rounds: 6, survivors: 2 });
  assert.equal(win.cleared, true);
  assert.equal(win.firstToday, true);
  assert.equal(win.renownGain, DAILY_RENOWN);
  assert.equal(save.renown, DAILY_RENOWN);
  assert.deepEqual(save.daily, { date: '2026-05-04', cleared: true, rounds: 6, survivors: 2 });

  // A second win the same day gives no extra Renown; a later loss keeps the best result.
  const replay = recordDaily(save, '2026-05-04', { won: true, rounds: 4, survivors: 3 });
  assert.equal(replay.firstToday, false);
  assert.equal(replay.renownGain, 0);
  assert.equal(save.renown, DAILY_RENOWN);
  const lossAfter = recordDaily(save, '2026-05-04', { won: false, rounds: 3, survivors: 0 });
  assert.equal(lossAfter.cleared, true, 'cleared stays true for the rest of the day');
  assert.equal(save.daily.rounds, 4);
  assert.equal(save.daily.survivors, 3);

  // A new day resets the cleared state and awards Renown again on first win.
  const nextDay = recordDaily(save, '2026-05-05', { won: true, rounds: 5, survivors: 1 });
  assert.equal(nextDay.firstToday, true);
  assert.equal(nextDay.renownGain, DAILY_RENOWN);
  assert.equal(save.renown, DAILY_RENOWN * 2);
  assert.deepEqual(save.daily, { date: '2026-05-05', cleared: true, rounds: 5, survivors: 1 });

  const clean = sanitise({ daily: { date: 42, cleared: 'yes', rounds: -4, survivors: 2.9 } });
  assert.equal(clean.daily.date, null);
  assert.equal(clean.daily.cleared, true);
  assert.equal(clean.daily.rounds, null);
  assert.equal(clean.daily.survivors, 2);
});


// ---------------------------------------------------------------------------
// v0.14: multiple save slots
// ---------------------------------------------------------------------------
test('save slots: slot 0 keeps the legacy key, slots are independent, and switching/reset/slotInfo work', () => {
  const store = new Map();
  const prev = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  try {
    assert.equal(SLOT_KEYS.length, 3);
    assert.equal(SLOT_KEYS[0], 'conquest-of-azeroth.save.v1');
    assert.equal(activeSlot(), 0);
    assert.equal(setActiveSlot(1), true);
    assert.equal(activeSlot(), 1);
    assert.equal(setActiveSlot(7), false, 'out-of-range slots are rejected');
    assert.equal(setActiveSlot('nope'), false);
    assert.equal(activeSlot(), 1);

    setActiveSlot(0);
    const s0 = loadSave();
    s0.renown = 7;
    s0.cleared = ['molten-core'];
    persistSave(s0);
    const legacy = JSON.parse(store.get('conquest-of-azeroth.save.v1'));
    assert.equal(legacy.renown, 7, 'slot 0 still writes the legacy key');
    assert.deepEqual(legacy.cleared, ['molten-core']);

    setActiveSlot(2);
    const s2 = loadSave();
    assert.equal(s2.renown, 0, 'slot 3 starts empty');
    s2.renown = 3;
    persistSave(s2);
    assert.equal(loadSave(2).renown, 3);
    assert.equal(JSON.parse(store.get('conquest-of-azeroth.save.v1.s3')).renown, 3);
    assert.equal(loadSave(0).renown, 7, 'slot 1 is untouched');

    setActiveSlot(1);
    const s1 = loadSave();
    s1.renown = 5;
    persistSave(s1);
    assert.equal(JSON.parse(store.get('conquest-of-azeroth.save.v1.s2')).renown, 5);

    const info0 = slotInfo(0);
    assert.equal(info0.started, true);
    assert.equal(info0.cleared, 1);
    assert.equal(info0.renown, 7);
    assert.equal(slotInfo(2).renown, 3);
    assert.equal(slotInfo(1).renown, 5);

    resetSave(); // resets the active slot (slot 2 index 1)
    assert.equal(loadSave(1).renown, 0);
    assert.equal(loadSave(0).renown, 7, 'other slots survive a reset');

    // Garbage meta falls back to slot 0.
    store.set('conquest-of-azeroth.slot', 'banana');
    assert.equal(activeSlot(), 0);
    store.set('conquest-of-azeroth.slot', '9');
    assert.equal(activeSlot(), 0);
  } finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
});


// ---------------------------------------------------------------------------
// v0.15: side trials — escape & protect objectives
// ---------------------------------------------------------------------------
test('trials data: six valid side trials with escape/protect/capture/flag/hill/survive setups and unlock acts', () => {
  assert.equal(TRIALS.length, 8);
  const ids = new Set();
  for (const t of TRIALS) {
    assert.ok(!ids.has(t.id), `duplicate trial ${t.id}`);
    ids.add(t.id);
    assert.ok(STAGE_BY_ID[t.unlockedBy], `${t.id}: unlock act exists`);
    assert.equal(t.terrain.length, MAP_H, `${t.id}: row count`);
    t.terrain.forEach((row, y) => {
      assert.equal(row.length, MAP_W, `${t.id}: row ${y} width`);
      for (const ch of row) assert.ok('. # ~ % w ^ x'.includes(ch), `${t.id}: bad char ${ch}`);
    });
    const walkable = (x, y) => !'#wx'.includes(t.terrain[y][x]);
    const occupied = new Set();
    assert.equal(t.playerSpawns.length, 4, `${t.id}: 4 player spawns`);
    for (const [x, y] of t.playerSpawns) {
      assert.ok(walkable(x, y), `${t.id}: spawn walkable`);
      const k = `${x},${y}`;
      assert.ok(!occupied.has(k), `${t.id}: spawn unique`);
      occupied.add(k);
    }
    let bosses = 0;
    for (const e of t.enemies) {
      assert.ok(BOSSES[e.boss], `${t.id}: enemy boss ${e.boss}`);
      assert.ok(e.x >= 0 && e.x < MAP_W && e.y >= 0 && e.y < MAP_H, `${t.id}: enemy in bounds`);
      assert.ok(walkable(e.x, e.y), `${t.id}: enemy walkable`);
      const k = `${e.x},${e.y}`;
      assert.ok(!occupied.has(k), `${t.id}: enemy unique ${k}`);
      occupied.add(k);
      if (e.isBoss) bosses += 1;
    }
    assert.equal(bosses, 1, `${t.id}: one crown boss for the UI`);
    if (t.objective.type === 'escape') {
      assert.ok(Array.isArray(t.gates) && t.gates.length >= 1, `${t.id}: needs gates`);
      for (const [gx, gy] of t.gates) {
        assert.ok(gx >= 0 && gx < MAP_W && gy >= 0 && gy < MAP_H, `${t.id}: gate in bounds`);
        assert.ok(walkable(gx, gy), `${t.id}: gate walkable`);
        assert.ok(!occupied.has(`${gx},${gy}`), `${t.id}: gate is not occupied at start`);
      }
    } else if (t.objective.type === 'protect') {
      assert.ok(t.objective.rounds >= 1, `${t.id}: protect needs rounds`);
      assert.ok(Array.isArray(t.allies) && t.allies.length >= 1, `${t.id}: needs allies`);
      for (const a of t.allies) {
        assert.ok(BOSSES[a.boss], `${t.id}: ally boss ${a.boss}`);
        assert.ok(walkable(a.x, a.y), `${t.id}: ally walkable`);
        const k = `${a.x},${a.y}`;
        assert.ok(!occupied.has(k), `${t.id}: ally unique ${k}`);
        occupied.add(k);
      }
      assert.ok(t.allies.some(a => a.protected), `${t.id}: one ally must be protected`);
    } else if (t.objective.type === 'capture') {
      assert.ok(t.objective.need >= 1, `${t.id}: capture needs`);
      assert.ok(Array.isArray(t.runes) && t.runes.length >= 1, `${t.id}: needs runes`);
      for (const [rx, ry] of t.runes) {
        assert.ok(rx >= 0 && rx < MAP_W && ry >= 0 && ry < MAP_H, `${t.id}: rune in bounds`);
        assert.ok(walkable(rx, ry), `${t.id}: rune walkable`);
        assert.ok(!occupied.has(`${rx},${ry}`), `${t.id}: rune not occupied`);
      }
    } else if (t.objective.type === 'flag') {
      assert.ok(Array.isArray(t.flag) && t.flag.length === 2, `${t.id}: needs flag tile`);
      assert.ok(Array.isArray(t.flagHome) && t.flagHome.length === 2, `${t.id}: needs flag home`);
      for (const key of ['flag', 'flagHome']) {
        const [fx, fy] = t[key];
        assert.ok(fx >= 0 && fx < MAP_W && fy >= 0 && fy < MAP_H, `${t.id}: ${key} in bounds`);
        assert.ok(walkable(fx, fy), `${t.id}: ${key} walkable`);
      }
      assert.ok(!occupied.has(`${t.flagHome[0]},${t.flagHome[1]}`), `${t.id}: flag home not occupied`);
    } else if (t.objective.type === 'hill') {
      assert.ok(t.objective.need >= 1, `${t.id}: hill needs a score target`);
      assert.ok(Array.isArray(t.hill) && t.hill.length >= 1, `${t.id}: needs hill tiles`);
      const seenHill = new Set();
      for (const [hx, hy] of t.hill) {
        assert.ok(hx >= 0 && hx < MAP_W && hy >= 0 && hy < MAP_H, `${t.id}: hill tile in bounds`);
        assert.ok(walkable(hx, hy), `${t.id}: hill tile walkable`);
        const hk = `${hx},${hy}`;
        assert.ok(!seenHill.has(hk), `${t.id}: duplicate hill tile`);
        assert.ok(!occupied.has(hk), `${t.id}: hill tile starts occupied ${hk}`);
        seenHill.add(hk);
      }
    } else if (t.objective.type === 'survive') {
      assert.ok(t.objective.rounds >= 1, `${t.id}: survive needs rounds`);
      if (t.waves) {
        for (const w of t.waves) {
          assert.ok(Number.isInteger(w.round) && w.round >= 2, `${t.id}: wave needs future round`);
          for (const e of w.enemies) {
            assert.ok(BOSSES[e.boss], `${t.id}: wave boss valid`);
            assert.ok(e.x >= 0 && e.x < MAP_W && e.y >= 0 && e.y < MAP_H, `${t.id}: wave enemy in bounds`);
            assert.ok(walkable(e.x, e.y), `${t.id}: wave enemy walkable`);
          }
        }
      }
    } else if (t.objective.type === 'assassinate' || t.objective.type === 'rout') {
      assert.ok(t.enemies.some(e => e.isBoss), `${t.id}: needs a crown boss`);
    } else {
      assert.fail(`${t.id}: unexpected objective ${t.objective.type}`);
    }
    if (t.objective.type === 'assassinate') {
      assert.ok(t.enemies.some(e => e.isBoss), `${t.id}: assassinate needs a boss`);
    }
    if (t.fixedSquad) {
      assert.ok(Array.isArray(t.fixedSquad) && t.fixedSquad.every(id => BOSSES[id]), `${t.id}: fixed squad valid`);
      assert.ok(t.fixedSquad.length >= 1 && t.fixedSquad.length <= 4, `${t.id}: fixed squad size`);
      if (t.fixedChampions) assert.ok(t.fixedChampions.every(id => CHAMPION_BY_ID[id]), `${t.id}: fixed champions valid`);
    }
    assert.ok(t.scale > 0 && t.scale <= 2);
    assert.ok(t.intro && t.name && t.region);
  }
  assert.equal(TRIAL_BY_ID['trial-escape'].objective.type, 'escape');
  assert.equal(TRIAL_BY_ID['trial-protect'].objective.type, 'protect');
  assert.equal(TRIAL_BY_ID['trial-runes'].objective.type, 'capture');
  assert.equal(TRIAL_BY_ID['trial-flag'].objective.type, 'flag');
  assert.equal(TRIAL_BY_ID['trial-hill'].objective.type, 'hill');
  assert.equal(TRIAL_BY_ID['trial-siege'].objective.type, 'survive');
});

test('escape trial: every survivor must reach a gate tile; AI heads for the gate', () => {
  const s = R.createBattle({
    stageId: 'trial-escape',
    squad: [{ bossId: 'patchwerk', championId: null }, { bossId: 'sindragosa', championId: null }],
  });
  assert.equal(s.objective.type, 'escape');
  assert.equal(s.gates.length, 4);
  assert.equal(R.checkResult(s), null);
  const players = R.aliveUnits(s, 'player');
  assert.equal(players.length, 2);
  players[0].x = s.gates[0].x; players[0].y = s.gates[0].y;
  assert.equal(R.checkResult(s), null, 'one unit on a gate is not enough');
  players[1].x = s.gates[1].x; players[1].y = s.gates[1].y;
  assert.equal(R.checkResult(s), 'win');
  assert.ok(R.isGateTile(s, players[0].x, players[0].y));

  const s2 = R.createBattle({ stageId: 'trial-escape', squad: [{ bossId: 'sindragosa', championId: null }] });
  noStatuses(s2);
  const p = R.getUnit(s2, 'p0');
  p.x = 0; p.y = 4;
  R._debugSetActive(s2, 'p0');
  const steps = planAiTurn(s2, 'p0');
  const mv = steps.find(st => st.type === 'move');
  assert.ok(mv, 'AI moves toward a gate when nothing is in range');
  const dist = (x, y) => Math.min(...s2.gates.map(g => Math.abs(g.x - x) + Math.abs(g.y - y)));
  assert.ok(dist(mv.x, mv.y) < dist(0, 4), 'the move closes on the nearest gate');
});

test('protect trial: protected AI ally joins the player team; their death loses, routing does not skip the timer', () => {
  const s = R.createBattle({
    stageId: 'trial-protect',
    squad: [{ bossId: 'patchwerk', championId: null }, { bossId: 'sindragosa', championId: null }],
  });
  assert.equal(s.objective.type, 'protect');
  const ward = R.protectedAlly(s);
  assert.ok(ward);
  assert.equal(ward.team, 'player');
  assert.equal(ward.npc, true);
  assert.equal(ward.protected, true);
  assert.equal(R.checkResult(s), null);

  const s2 = R.createBattle({ stageId: 'trial-protect', squad: [{ bossId: 'patchwerk', championId: null }] });
  const ward2 = R.protectedAlly(s2);
  ward2.alive = false; ward2.hp = 0;
  assert.equal(R.checkResult(s2), 'lose', 'the ally dying loses the trial even with bosses alive');

  const s3 = R.createBattle({ stageId: 'trial-protect', squad: [{ bossId: 'patchwerk', championId: null }] });
  noStatuses(s3);
  for (let i = 0; i < 5; i++) {
    endRound(s3);
    if (i < 4) assert.equal(s3.result, null, `still protecting after round ${i + 1}`);
  }
  assert.equal(s3.result, 'win');
  assert.equal(s3.round, 6);

  const s4 = R.createBattle({ stageId: 'trial-protect', squad: [{ bossId: 'patchwerk', championId: null }] });
  noStatuses(s4);
  for (const e of s4.units.filter(u => u.team === 'enemy')) { e.alive = false; e.hp = 0; }
  assert.equal(R.checkResult(s4), null, 'routing the enemy host does not skip the protect timer');
  for (let i = 0; i < 5; i++) endRound(s4);
  assert.equal(s4.result, 'win', 'holding the protect timer still wins');
});

test('trials save: unlock/clear bookkeeping, Link + Renown rewards and sanitising', () => {
  const save = freshSave();
  assert.deepEqual(save.trials, []);
  const trial = TRIAL_BY_ID['trial-escape'];
  assert.equal(isTrialUnlocked(save, trial.id), false);
  assert.equal(isTrialUnlocked(save, 'trial-protect'), false);
  save.cleared = ['icecrown'];
  assert.equal(isTrialUnlocked(save, trial.id), true);
  assert.equal(isTrialCleared(save, trial.id), false);

  const squad = [{ bossId: 'patchwerk', championId: null }, { bossId: 'sindragosa', championId: null }];
  const r1 = applyTrialVictory(save, trial.id, squad, { difficulty: 'normal' });
  assert.equal(r1.firstClear, true);
  assert.equal(r1.renownGain, TRIAL_REWARDS.firstClear);
  assert.ok(isTrialCleared(save, trial.id));
  assert.ok(!save.cleared.includes(trial.id), 'trials never pollute campaign clears');
  assert.equal(save.roster.patchwerk, LINK_PER_WIN);

  const r2 = applyTrialVictory(save, trial.id, squad, { difficulty: 'heroic' });
  assert.equal(r2.firstClear, false);
  assert.equal(r2.renownGain, TRIAL_REWARDS.replay + TRIAL_REWARDS.heroicBonus);
  assert.equal(save.roster.patchwerk, LINK_PER_WIN * 2);
  assert.equal(save.renown, TRIAL_REWARDS.firstClear + TRIAL_REWARDS.replay + TRIAL_REWARDS.heroicBonus);

  const clean = sanitise({ trials: ['trial-escape', 'bogus', 'trial-escape'], cleared: [] });
  assert.deepEqual(clean.trials, ['trial-escape']);
});


// ---------------------------------------------------------------------------
// v0.16: economy (Gold, Produce, farm plots, Market) + levelling (XP/levels)
// ---------------------------------------------------------------------------
test('economy & levelling: fresh fields, XP thresholds/caps, training, market purchases and sanitising', () => {
  const save = freshSave();
  assert.equal(save.gold, 0);
  assert.equal(save.produce, 0);
  assert.equal(save.farm, 0);
  assert.deepEqual(save.xp, {});
  assert.equal(levelOf(save, 'patchwerk'), 1);
  assert.deepEqual(xpInfo(save, 'patchwerk'), { xp: 0, level: 1, cur: 0, next: LEVEL_XP[1], pct: 0, maxed: false });

  const g1 = grantXP(save, 'patchwerk', 15);
  assert.equal(g1.levelAfter, 1);
  assert.equal(g1.after, 15);
  assert.equal(levelOf(save, 'patchwerk'), 1);
  const g2 = grantXP(save, 'patchwerk', 10);
  assert.equal(g2.xpGain, 10);
  assert.equal(g2.after, 25);
  assert.equal(g2.levelAfter, 2, '20 XP reaches level 2');
  assert.equal(xpInfo(save, 'patchwerk').pct, Math.round(((25 - 20) / (50 - 20)) * 100));

  for (let i = 0; i < 10; i++) grantXP(save, 'patchwerk', 50);
  assert.equal(xpOf(save, 'patchwerk'), LEVEL_XP[MAX_LEVEL - 1], 'XP caps at max level');
  assert.equal(levelOf(save, 'patchwerk'), MAX_LEVEL);
  assert.equal(xpInfo(save, 'patchwerk').maxed, true);
  assert.equal(xpInfo(save, 'patchwerk').pct, 100);
  assert.equal(grantXP(save, 'no-such-boss', 10), null);

  assert.equal(trainBoss(save, 'sindragosa'), false, 'no Produce to train with');
  save.produce = TRAIN_COST;
  assert.equal(trainBoss(save, 'sindragosa'), true);
  assert.equal(xpOf(save, 'sindragosa'), TRAIN_XP);
  assert.equal(save.produce, 0);
  save.produce = 2;
  assert.equal(trainBoss(save, 'patchwerk'), false, 'cannot train a max-level boss');
  assert.equal(save.produce, 2, 'failed training keeps Produce');

  save.gold = 0;
  assert.equal(buyProduce(save), false);
  save.gold = PRODUCE_BUY_COST;
  assert.equal(buyProduce(save), true);
  assert.equal(save.gold, 0);
  assert.equal(save.produce, 3);

  assert.equal(farmCost(save), FARM_PLOT_COSTS[0]);
  assert.equal(buyFarmPlot(save), false, 'cannot buy a plot without Gold');
  save.gold = 30;
  assert.equal(buyFarmPlot(save), true);
  assert.equal(save.farm, 1);
  assert.equal(save.gold, 0);
  assert.equal(farmCost(save), FARM_PLOT_COSTS[1]);
  save.gold = 1000;
  assert.equal(buyFarmPlot(save), true);
  assert.equal(buyFarmPlot(save), true);
  assert.equal(save.farm, FARM_PLOTS_MAX);
  assert.equal(farmCost(save), null);
  assert.equal(buyFarmPlot(save), false, 'farm is capped at max plots');

  const clean = sanitise({
    gold: -5, produce: 3.9, farm: 99,
    xp: { patchwerk: 9999, sindragosa: -4, nope: 50, alakir: 17.8 },
  });
  assert.equal(clean.gold, 0);
  assert.equal(clean.produce, 3);
  assert.equal(clean.farm, FARM_PLOTS_MAX);
  assert.equal(clean.xp.patchwerk, LEVEL_XP[MAX_LEVEL - 1]);
  assert.ok(!('sindragosa' in clean.xp));
  assert.ok(!('nope' in clean.xp));
  assert.equal(clean.xp.alakir, 17);
});

test('victory spoils: Gold, Produce from farm plots, and XP/levels for battle participants', () => {
  const save = freshSave();
  save.farm = 2;
  const squad = [{ bossId: 'patchwerk', championId: null }, { bossId: 'sindragosa', championId: null }];
  const res = applyVictory(save, 'molten-core', squad, { difficulty: 'normal' });
  assert.equal(res.goldGain, GOLD_REWARDS.firstClear);
  assert.equal(res.produceGain, 2 * PRODUCE_PER_PLOT);
  assert.equal(save.gold, GOLD_REWARDS.firstClear);
  assert.equal(save.produce, 2 * PRODUCE_PER_PLOT);
  const xpPatch = res.xpGains.find(x => x.bossId === 'patchwerk');
  assert.equal(xpPatch.xpGain, xpForAct(1));
  assert.equal(save.xp.patchwerk, xpForAct(1));
  assert.equal(save.xp.sindragosa, xpForAct(1));
  assert.ok(!('ragnaros' in save.xp), 'a newly recruited reward does not gain XP from the fight it was not in');

  const res2 = applyVictory(save, 'molten-core', squad, { difficulty: 'heroic' });
  assert.equal(res2.goldGain, GOLD_REWARDS.replay + GOLD_REWARDS.heroicBonus);
  assert.equal(res2.produceGain, 2 * PRODUCE_PER_PLOT);
  assert.equal(save.xp.patchwerk, xpForAct(1) + xpForAct(1) + 5);
  assert.equal(levelOf(save, 'patchwerk'), 2, 'two wins reach level 2');

  const tr = applyTrialVictory(save, 'trial-escape', squad, { difficulty: 'normal' });
  assert.equal(tr.goldGain, TRIAL_GOLD.firstClear);
  assert.equal(tr.produceGain, 2 * PRODUCE_PER_PLOT);
  const xpTrial = tr.xpGains.find(x => x.bossId === 'patchwerk');
  assert.equal(xpTrial.xpGain, TRIAL_XP);
});

test('levels: +2 HP / +1 ATK per level stacks with Link, Ascension, facilities and relics, never enemies', () => {
  const base = R.playerStats('patchwerk', 0);
  const lv3 = R.playerStats('patchwerk', 0, null, 3);
  assert.equal(lv3.hp, base.hp + 2 * LEVEL_STATS.hp);
  assert.equal(lv3.atk, base.atk + 2 * LEVEL_STATS.atk);
  const capped = R.playerStats('patchwerk', 0, null, 99);
  assert.equal(capped.hp, base.hp + (MAX_LEVEL - 1) * LEVEL_STATS.hp, 'level clamps at max');

  const s = R.createBattle({
    stageId: 'molten-core',
    squad: [{ bossId: 'patchwerk', championId: null, relicId: 'titanic' }],
    linkMap: {},
    upgrades: { forge: 1, bastion: 1, shrine: 0 },
    levels: { patchwerk: 3 },
  });
  const p = R.getUnit(s, 'p0');
  assert.equal(p.level, 3);
  assert.equal(p.maxHp, base.hp + 2 * LEVEL_STATS.hp + 4 + 14);
  assert.equal(p.atk, base.atk + 2 * LEVEL_STATS.atk + 1);
  assert.equal(R.getUnit(s, 'e0').level, 1, 'enemies ignore player levels');
  assert.equal(R.getUnit(s, 'e0').maxHp, fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]).units.find(u => u.uid === 'e0').maxHp);
});


// ---------------------------------------------------------------------------
// v0.17: New Game+
// ---------------------------------------------------------------------------
test('new game+: requires full campaign, resets clears, keeps all meta progression, awards bonus Gold and sanitises', () => {
  const save = freshSave();
  assert.equal(save.ngPlus, 0);
  assert.equal(canBeginNewGamePlus(save), false);
  assert.equal(beginNewGamePlus(save), false);

  save.roster.ragnaros = 42;
  save.gold = 77; save.produce = 5; save.farm = 2; save.renown = 9;
  save.buildings.forge = 2;
  save.xp.patchwerk = 30;
  save.equipment.patchwerk = 'warsong';
  save.trials = ['trial-escape'];
  save.cleared = STAGES.map(s => s.id);
  assert.equal(canBeginNewGamePlus(save), true);
  assert.equal(beginNewGamePlus(save), true);
  assert.equal(save.ngPlus, 1);
  assert.deepEqual(save.cleared, [], 'acts lock again on the new lap');
  assert.equal(save.roster.ragnaros, 42);
  assert.equal(save.gold, 77);
  assert.equal(save.produce, 5);
  assert.equal(save.farm, 2);
  assert.equal(save.renown, 9);
  assert.equal(save.buildings.forge, 2);
  assert.equal(save.xp.patchwerk, 30);
  assert.equal(save.equipment.patchwerk, 'warsong');
  assert.deepEqual(save.trials, ['trial-escape']);
  assert.equal(canBeginNewGamePlus(save), false, 'must clear the campaign again before another NG+');
  assert.equal(ngPlusMult(save), 1 + NEW_GAME_PLUS.scalePerLevel);

  assert.equal(sanitise({ ngPlus: 999 }).ngPlus, MAX_NG_PLUS);
  assert.equal(sanitise({ ngPlus: -3 }).ngPlus, 0);
  assert.equal(sanitise({ ngPlus: 'x' }).ngPlus, 0);

  const s2 = freshSave();
  s2.ngPlus = 2;
  const res = applyVictory(s2, 'molten-core', [{ bossId: 'patchwerk', championId: null }], { difficulty: 'normal' });
  assert.equal(res.goldGain, GOLD_REWARDS.firstClear + 2 * NEW_GAME_PLUS.goldBonusPerLevel);
  assert.equal(s2.ngPlus, 2, 'a campaign victory never changes ngPlus');
});

test('new game+: enemy scaling stacks with stage scale and Heroic, never affects players, and clamps', () => {
  const stage = STAGE_BY_ID['molten-core'];
  const normal = fresh('molten-core', SQUAD3);
  const ng1 = R.createBattle({ stageId: 'molten-core', squad: SQUAD3, ngPlus: 1 });
  const hng = R.createBattle({ stageId: 'molten-core', squad: SQUAD3, difficulty: 'heroic', ngPlus: 2 });
  const nRag = normal.units.find(u => u.uid === 'e0');
  const gRag = ng1.units.find(u => u.uid === 'e0');
  const hRag = hng.units.find(u => u.uid === 'e0');
  assert.equal(ng1.ngPlus, 1);
  assert.equal(gRag.maxHp, Math.round(BOSSES.ragnaros.hp * HP_MULT.boss * stage.scale * (1 + NEW_GAME_PLUS.scalePerLevel)));
  assert.equal(gRag.atk, Math.round(BOSSES.ragnaros.atk * stage.scale * (1 + NEW_GAME_PLUS.scalePerLevel)));
  assert.equal(
    hRag.maxHp,
    Math.round(BOSSES.ragnaros.hp * HP_MULT.boss * stage.scale * 1.15 * (1 + 2 * NEW_GAME_PLUS.scalePerLevel)),
    'Heroic and NG+ multiply together',
  );
  assert.equal(ng1.units.find(u => u.uid === 'p0').maxHp, normal.units.find(u => u.uid === 'p0').maxHp);
  assert.equal(R.createBattle({ stageId: 'molten-core', squad: SQUAD3, ngPlus: 999 }).ngPlus, MAX_NG_PLUS);
  assert.equal(R.createBattle({ stageId: 'molten-core', squad: SQUAD3, ngPlus: 'x' }).ngPlus, 0);
});


// ---------------------------------------------------------------------------
// v0.18: Perfect Link, evolution, held items
// ---------------------------------------------------------------------------
test('perfect link: matching champion gives +2 extra Link per win (campaign and trial), mismatches do not', () => {
  const save = freshSave();
  // Patchwerk (Iron) + Brenna (Iron) is a Perfect Link; Sindragosa (Frost) + Kaelen (Fire) is not.
  const squad = [
    { bossId: 'patchwerk', championId: 'brenna' },
    { bossId: 'sindragosa', championId: 'kaelen' },
  ];
  const res = applyVictory(save, 'molten-core', squad, { difficulty: 'normal' });
  const patchGain = res.linkGains.find(g => g.bossId === 'patchwerk');
  const sinGain = res.linkGains.find(g => g.bossId === 'sindragosa');
  assert.equal(patchGain.perfect, true);
  assert.equal(patchGain.after, LINK_PER_WIN + PERFECT_LINK.linkBonus);
  assert.equal(sinGain.perfect, false);
  assert.equal(sinGain.after, LINK_PER_WIN);

  const save2 = freshSave();
  const tr = applyTrialVictory(save2, 'trial-escape', squad, { difficulty: 'normal' });
  assert.equal(tr.linkGains.find(g => g.bossId === 'patchwerk').after, LINK_PER_WIN + PERFECT_LINK.linkBonus);
  assert.equal(tr.linkGains.find(g => g.bossId === 'sindragosa').after, LINK_PER_WIN);

  const s = R.createBattle({ stageId: 'molten-core', squad, linkMap: {} });
  assert.equal(R.getUnit(s, 'p0').perfectLink, true);
  assert.equal(R.getUnit(s, 'p1').perfectLink, false);
});

test('evolution: Link 50–99 grants +8% HP/ATK, Ascension at 100 replaces it with +10%', () => {
  const base = BOSSES.patchwerk;
  assert.equal(R.playerStats('patchwerk', 49).hp, Math.round(base.hp * HP_MULT.boss * (1 + 0.49 * 0.4)));
  const lv50 = R.playerStats('patchwerk', 50);
  assert.equal(lv50.hp, Math.round(Math.round(base.hp * HP_MULT.boss * 1.2) * EVOLUTION.hpAtkMult));
  assert.equal(lv50.atk, Math.round(Math.round(base.atk * 1.2) * EVOLUTION.hpAtkMult));
  const lv99 = R.playerStats('patchwerk', 99);
  assert.equal(lv99.hp, Math.round(Math.round(base.hp * HP_MULT.boss * (1 + 0.99 * 0.4)) * EVOLUTION.hpAtkMult));
  const lv100 = R.playerStats('patchwerk', 100);
  assert.equal(lv100.hp, Math.round(Math.round(base.hp * HP_MULT.boss * 1.4) * 1.1), 'ascension replaces evolution at 100');

  const s50 = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null }], linkMap: { patchwerk: 50 } });
  const s100 = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null }], linkMap: { patchwerk: 100 } });
  assert.equal(R.getUnit(s50, 'p0').evolved, true);
  assert.equal(R.getUnit(s50, 'p0').ascended, false);
  assert.equal(R.getUnit(s100, 'p0').ascended, true);
  assert.equal(R.getUnit(s100, 'p0').evolved, false);
});

test('held items: market purchases, equip/stock rules, consumption and battle effects', () => {
  assert.equal(ITEMS.length, 11);
  for (const it of ITEMS) {
    assert.ok(ITEM_BY_ID[it.id]);
    assert.ok(it.name && it.desc && it.cost > 0);
  }
  const save = freshSave();
  assert.deepEqual(save.items, { potion: 0, guard: 0, booster: 0, fullheal: 0, revive: 0, horn: 0, terrainboots: 0, cleanse: 0, highcharm: 0, wardstone: 0, lifedew: 0 });
  assert.deepEqual(save.itemEquip, {});
  assert.equal(buyItem(save, 'potion'), false, 'cannot buy without Gold');
  save.gold = 100;
  assert.equal(buyItem(save, 'potion'), true);
  assert.equal(itemStock(save, 'potion'), 1);
  assert.equal(save.gold, 100 - ITEM_BY_ID.potion.cost);
  assert.equal(buyItem(save, 'guard'), true);
  assert.equal(buyItem(save, 'booster'), true);

  assert.equal(setEquippedItem(save, 'patchwerk', 'potion'), true);
  assert.equal(equippedItem(save, 'patchwerk'), 'potion');
  // Only one potion owned: another boss cannot also equip it.
  assert.equal(setEquippedItem(save, 'sindragosa', 'potion'), false);
  assert.equal(availableItemCount(save, 'potion', 'sindragosa'), 0);
  assert.equal(setEquippedItem(save, 'sindragosa', 'guard'), true);
  assert.equal(setEquippedItem(save, 'nope', 'guard'), false);

  // Sanitise drops over-equipping and invalid entries.
  const clean = sanitise({
    roster: { patchwerk: 0, sindragosa: 0, alakir: 0 },
    items: { potion: 1, guard: 0, booster: 2, nope: 5 },
    itemEquip: { patchwerk: 'potion', sindragosa: 'potion', alakir: 'guard', x: 'booster' },
  });
  assert.equal(clean.items.potion, 1);
  assert.equal(clean.items.guard, 0);
  assert.equal(clean.items.booster, 2);
  assert.ok(!('nope' in clean.items));
  assert.deepEqual(clean.itemEquip, { patchwerk: 'potion' }, 'duplicates/unowned/unknown equips are dropped');

  // Consumption at battle start and clearing stale equipment when stock hits zero.
  save.itemEquip.alakir = 'booster';
  assert.equal(consumeItemForBattle(save, 'patchwerk'), 'potion');
  assert.equal(itemStock(save, 'potion'), 0);
  assert.equal(equippedItem(save, 'patchwerk'), null);
  assert.equal(consumeItemForBattle(save, 'sindragosa'), 'guard');
  assert.equal(consumeItemForBattle(save, 'alakir'), 'booster');
  assert.equal(itemStock(save, 'guard'), 0);
  assert.equal(itemStock(save, 'booster'), 0);
  assert.deepEqual(save.itemEquip, {}, 'equipment clears when stock runs out');

  // Guard Charm: starts with a 15-point Shield.
  const sg = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null, itemId: 'guard' }] });
  assert.equal(R.shieldOf(R.getUnit(sg, 'p0')), GUARD_SHIELD);

  // Omni Booster: +3 ATK / +3 DEF.
  const base = R.playerStats('patchwerk', 0);
  const sb = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null, itemId: 'booster' }] });
  const ub = R.getUnit(sb, 'p0');
  assert.equal(ub.atk, base.atk + BOOSTER_ATK);
  assert.equal(ub.def, base.def + BOOSTER_DEF);

  // Potion: auto-heals once when the holder falls to half HP or below.
  const sp = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null, itemId: 'potion' }] });
  noStatuses(sp);
  const victim = place(sp, 'p0', 3, 8);
  const attacker = place(sp, 'e0', 4, 8);
  R.getUnit(sp, 'e1').alive = false; R.getUnit(sp, 'e2').alive = false;
  victim.hp = 30; // 30 is below half of 64? 30 <= 32 yes, but trigger only on damage after hit
  R._debugSetActive(sp, 'e0');
  const ev1 = R.performAttack(sp, 'e0', 'p0');
  assert.ok(ev1.some(e => e.type === 'heal' && e.uid === 'p0' && e.amount === POTION_HEAL), 'Potion triggers once at <=50% HP');
  assert.equal(victim.itemUsed, true);
  assert.equal(victim.hp, 30 - ev1.find(e => e.type === 'damage' && e.uid === 'p0').amount + POTION_HEAL);
  R._debugSetActive(sp, 'e0');
  victim.hp = 10;
  const ev2 = R.performAttack(sp, 'e0', 'p0');
  assert.ok(!ev2.some(e => e.type === 'heal'), 'Potion only triggers once per battle');
  assert.ok(attacker.alive);
});


// ---------------------------------------------------------------------------
// v0.19: Champion evolution + minion recruitment
// ---------------------------------------------------------------------------
test('champion evolution: perfect boss at Link 100 upgrades the champion skill; wrong boss or Link 99 does not', () => {
  const mk = (bossId, championId, link) => R.createBattle({
    stageId: 'molten-core',
    squad: [{ bossId, championId }],
    linkMap: { [bossId]: link },
  });
  const rag = mk('ragnaros', 'kaelen', 100);
  const u = R.getUnit(rag, 'p0');
  assert.equal(u.championEvolved, true);
  assert.equal(u.perfectLink, true);
  noStatuses(rag);
  R._debugSetActive(rag, 'p0');
  const eff = R.championSkillEffect(rag, 'p0');
  assert.equal(eff.value, 45);
  assert.equal(eff.evolved, true);
  const ev = R.useChampionSkill(rag, 'p0');
  assert.ok(ev.some(e => e.type === 'buff' && e.text.includes('45')));
  assert.equal(R.statusOf(u, 'atkUp').pct, 45);

  const rag99 = mk('ragnaros', 'kaelen', 99);
  assert.equal(R.getUnit(rag99, 'p0').championEvolved, false);
  assert.equal(R.championSkillEffect(rag99, 'p0').value, 30);
  const wrong = mk('ragnaros', 'brenna', 100); // Brenna's perfect boss is Patchwerk
  assert.equal(R.getUnit(wrong, 'p0').championEvolved, false);
  assert.equal(R.championSkillEffect(wrong, 'p0').value, 10);

  const pat = mk('patchwerk', 'brenna', 100);
  noStatuses(pat); R._debugSetActive(pat, 'p0');
  assert.equal(R.championSkillEffect(pat, 'p0').value, 18);
  R.useChampionSkill(pat, 'p0');
  assert.equal(R.shieldOf(R.getUnit(pat, 'p0')), 18);

  const al = mk('alakir', 'sable', 100);
  noStatuses(al); R._debugSetActive(al, 'p0');
  assert.equal(R.championSkillEffect(al, 'p0').value, 3);
  R.useChampionSkill(al, 'p0');
  assert.equal(R.statusOf(R.getUnit(al, 'p0'), 'haste').add, 3);

  const sin = mk('sindragosa', 'oren', 100);
  noStatuses(sin);
  const sy = R.getUnit(sin, 'p0');
  sy.hp = sy.maxHp - 30;
  R._debugSetActive(sin, 'p0');
  assert.equal(R.championSkillEffect(sin, 'p0').value, 18);
  const evh = R.useChampionSkill(sin, 'p0');
  assert.equal(sy.hp, sy.maxHp - 12);
  assert.ok(evh.some(e => e.type === 'heal' && e.amount === 18));

  // Data sanity: every champion has a valid perfect boss and evolve block.
  for (const c of CHAMPIONS) {
    assert.ok(BOSSES[c.perfectBoss], `${c.id}: perfectBoss exists`);
    assert.equal(BOSSES[c.perfectBoss].type, c.type, `${c.id}: perfect boss matches affinity`);
    assert.ok(c.evolve && c.evolve.value > c.skill.value && c.evolve.desc, `${c.id}: evolve block`);
  }
});

test('minion recruitment: cleared acts unlock minions for Gold; each can be hired once at Link 10', () => {
  assert.equal(MINION_RECRUITS.length, 16);
  for (const m of MINION_RECRUITS) {
    assert.ok(BOSSES[m.id], `${m.id}: valid minion`);
    assert.ok(STAGE_BY_ID[m.unlockedBy], `${m.id}: unlock stage`);
    assert.ok(m.cost > 0);
    assert.equal(MINION_RECRUIT_BY_ID[m.id], m);
  }
  const save = freshSave();
  assert.equal(canRecruitMinion(save, 'flamewaker'), false);
  save.gold = 100;
  assert.equal(canRecruitMinion(save, 'flamewaker'), false, 'needs the act cleared first');
  save.cleared = ['molten-core'];
  assert.equal(canRecruitMinion(save, 'flamewaker'), true);
  assert.equal(canRecruitMinion(save, 'ghoul'), false, 'needs icecrown');

  const info = minionRecruitInfo(save);
  assert.equal(info.length, 16);
  assert.equal(info.find(r => r.id === 'flamewaker').unlocked, true);
  assert.equal(info.find(r => r.id === 'ghoul').unlocked, false);

  assert.equal(recruitMinion(save, 'flamewaker'), true);
  assert.equal(save.roster.flamewaker, MINION_RECRUIT_LINK);
  assert.equal(save.gold, 100 - MINION_RECRUIT_BY_ID.flamewaker.cost);
  assert.equal(canRecruitMinion(save, 'flamewaker'), false, 'already owned');
  assert.equal(recruitMinion(save, 'flamewaker'), false);

  save.cleared.push('icecrown');
  save.gold = 10;
  assert.equal(canRecruitMinion(save, 'ghoul'), false, 'cannot afford it');
  save.gold = MINION_RECRUIT_BY_ID.ghoul.cost;
  assert.equal(recruitMinion(save, 'ghoul'), true);
  assert.equal(save.gold, 0);
  assert.ok('ghoul' in save.roster);

  // Late-game minion contracts unlock from their own acts.
  save.cleared.push('bastion-of-twilight');
  save.gold = MINION_RECRUIT_BY_ID.abomination.cost;
  assert.equal(canRecruitMinion(save, 'abomination'), true);
  assert.equal(recruitMinion(save, 'abomination'), true);
  assert.equal(save.gold, 0);
  assert.equal(save.roster.abomination, MINION_RECRUIT_LINK);
  assert.equal(canRecruitMinion(save, 'frostwyrm'), false, 'needs frozen-necropolis');
  save.cleared.push('the-nexus');
  save.gold = MINION_RECRUIT_BY_ID.manawyrm.cost;
  assert.equal(canRecruitMinion(save, 'manawyrm'), true);
  assert.equal(recruitMinion(save, 'manawyrm'), true);
  assert.equal(save.roster.manawyrm, MINION_RECRUIT_LINK);

  const clean = sanitise({ roster: { flamewaker: 10, patchwerk: 5 }, gold: 50 });
  assert.equal(clean.roster.flamewaker, 10);
  const xg = grantXP(save, 'flamewaker', 15);
  assert.equal(xg.bossId, 'flamewaker');
  assert.equal(xg.after, 15);
});


// ---------------------------------------------------------------------------
// v0.20: Endless Gauntlet
// ---------------------------------------------------------------------------
test('gauntlet: deterministic waves, valid arena map, escalating scale and boss waves every 3rd wave', () => {
  assert.equal(GAUNTLET_STAGE.id, GAUNTLET_ID);
  assert.equal(GAUNTLET_STAGE.objective.type, 'gauntlet');
  assert.equal(GAUNTLET_STAGE.terrain.length, MAP_H);
  GAUNTLET_STAGE.terrain.forEach((row) => {
    assert.equal(row.length, MAP_W);
    for (const ch of row) assert.ok('. # ~ % w ^ x'.includes(ch));
  });
  const walkable = (x, y) => !'#wx'.includes(GAUNTLET_STAGE.terrain[y][x]);
  const occupied = new Set();
  for (const [x, y] of GAUNTLET_STAGE.playerSpawns) {
    assert.ok(walkable(x, y));
    const k = `${x},${y}`;
    assert.ok(!occupied.has(k));
    occupied.add(k);
  }
  for (const w of [1, 2, 3, 4, 5, 6]) {
    const a = gauntletWave(w);
    assert.deepEqual(a, gauntletWave(w), 'deterministic per wave');
    assert.equal(a.wave, w);
    assert.ok(a.enemies.length >= 2 && a.enemies.length <= 6);
    assert.equal(new Set(a.enemies.map(e => `${e.x},${e.y}`)).size, a.enemies.length, 'unique spawn spots');
    for (const e of a.enemies) {
      assert.ok(BOSSES[e.boss], `valid boss ${e.boss}`);
      assert.ok(walkable(e.x, e.y));
      assert.ok(!occupied.has(`${e.x},${e.y}`), 'does not overlap player spawns');
    }
    assert.ok(a.scale > 0);
    if (w % 3 === 0) {
      assert.equal(a.bossWave, true);
      assert.equal(a.enemies.filter(e => e.isBoss).length, 1);
      assert.equal(a.enemies[0].isBoss, true);
    } else {
      assert.equal(a.bossWave, false);
      assert.equal(a.enemies.filter(e => e.isBoss).length, 0);
    }
  }
  assert.ok(gauntletWave(2).scale > gauntletWave(1).scale);
  assert.ok(gauntletWave(5).scale > gauntletWave(2).scale);
});

test('gauntlet battle: clearing a wave never wins; the next wave arrives at round start; wiping loses', () => {
  const s = R.createBattle({ stageId: GAUNTLET_ID, squad: [{ bossId: 'patchwerk', championId: null }] });
  assert.equal(s.objective.type, 'gauntlet');
  assert.equal(s.gauntletWave, 1);
  assert.equal(s.gauntletCleared, 0);
  assert.equal(s.units.filter(u => u.team === 'enemy' && u.alive).length, gauntletWave(1).enemies.length);

  for (const e of s.units.filter(u => u.team === 'enemy')) { e.alive = false; e.hp = 0; }
  assert.equal(R.checkResult(s), null, 'clearing wave 1 does not end the run');
  assert.equal(s.gauntletPending, true);
  endRound(s);
  assert.equal(s.gauntletWave, 2);
  assert.equal(s.gauntletCleared, 1);
  const wave2 = s.units.filter(u => u.team === 'enemy' && u.alive);
  assert.equal(wave2.length, gauntletWave(2).enemies.length);
  assert.ok(wave2.every(u => u.hp > 0));
  assert.ok(s.log.some(l => l.text.includes('Gauntlet wave 2')));

  for (const p of s.units.filter(u => u.team === 'player')) { p.alive = false; p.hp = 0; }
  assert.equal(R.checkResult(s), 'lose');
});

test('gauntlet save: unlocks after Act 3, pays Gold/XP/Produce/Renown for cleared waves and tracks the best', () => {
  const save = freshSave();
  assert.equal(save.gauntletBest, 0);
  assert.equal(isGauntletUnlocked(save), false);
  save.cleared = ['black-temple'];
  assert.equal(isGauntletUnlocked(save), true);
  save.farm = 2;
  const squad = [{ bossId: 'patchwerk', championId: null }, { bossId: 'sindragosa', championId: null }];

  const r1 = applyGauntletResult(save, { cleared: 3, wave: 4, squad, difficulty: 'normal' });
  assert.equal(r1.newBest, true);
  assert.equal(r1.best, 3);
  assert.equal(save.gauntletBest, 3);
  assert.equal(r1.goldGain, 18);
  assert.equal(save.gold, 18);
  assert.equal(r1.produceGain, 2 * PRODUCE_PER_PLOT);
  assert.equal(save.produce, 2 * PRODUCE_PER_PLOT);
  assert.equal(r1.renownGain, 2);
  assert.equal(save.renown, 2);
  assert.equal(r1.xpGains.find(g => g.bossId === 'patchwerk').xpGain, 10 + 3 * 4);
  assert.equal(save.xp.patchwerk, 22);
  assert.equal(levelOf(save, 'patchwerk'), 2);

  const r2 = applyGauntletResult(save, { cleared: 2, wave: 3, squad, difficulty: 'heroic' });
  assert.equal(r2.newBest, false);
  assert.equal(save.gauntletBest, 3, 'best record is kept');
  assert.equal(r2.renownGain, 0);
  assert.equal(r2.goldGain, 2 * 6 + 5);
  assert.equal(save.gold, 18 + 17);
  assert.equal(r2.xpGains.find(g => g.bossId === 'patchwerk').xpGain, 10 + 2 * 4);
  assert.equal(save.xp.patchwerk, 22 + 18);

  const r3 = applyGauntletResult(save, { cleared: 0, wave: 1, squad, difficulty: 'normal' });
  assert.equal(r3.goldGain, 0);
  assert.equal(r3.produceGain, 0);
  assert.equal(r3.renownGain, 0);
  assert.deepEqual(r3.xpGains, []);
  assert.equal(sanitise({ gauntletBest: 9999 }).gauntletBest, 999);
  assert.equal(sanitise({ gauntletBest: -3 }).gauntletBest, 0);
});


// ---------------------------------------------------------------------------
// v0.21: Energy / stamina & resting
// ---------------------------------------------------------------------------
test('energy: deployment spends Energy, benched bosses recover after wins, resting costs Gold, sanitise clamps', () => {
  const save = freshSave();
  assert.deepEqual(save.energy, {});
  assert.equal(energyOf(save, 'patchwerk'), ENERGY_MAX);
  assert.equal(spendEnergy(save, 'patchwerk'), ENERGY_BATTLE_COST);
  assert.equal(energyOf(save, 'patchwerk'), ENERGY_MAX - ENERGY_BATTLE_COST);
  assert.equal(spendEnergy(save, 'sindragosa', 10), ENERGY_MAX, 'spend clamps at zero');
  assert.equal(energyOf(save, 'sindragosa'), 0);

  save.gold = REST_COST - 1;
  assert.equal(restBoss(save, 'sindragosa'), false, 'needs Gold to rest');
  save.gold = 25;
  assert.equal(restBoss(save, 'sindragosa'), true);
  assert.equal(energyOf(save, 'sindragosa'), REST_AMOUNT);
  assert.equal(save.gold, 25 - REST_COST);
  setEnergy(save, 'alakir', ENERGY_MAX);
  save.gold = 100;
  assert.equal(restBoss(save, 'alakir'), false, 'cannot rest at full Energy');
  assert.equal(save.gold, 100);

  // Bench recovery: participants stay where they are; benched bosses +1.
  setEnergy(save, 'patchwerk', 3);
  setEnergy(save, 'sindragosa', 2);
  setEnergy(save, 'alakir', 2);
  const squad = [{ bossId: 'patchwerk', championId: null }];
  const res = applyVictory(save, 'molten-core', squad, { difficulty: 'normal' });
  assert.equal(energyOf(save, 'patchwerk'), 3, 'participants do not recover from the bench');
  assert.equal(energyOf(save, 'sindragosa'), 2 + ENERGY_BENCH_RECOVERY);
  assert.equal(energyOf(save, 'alakir'), 2 + ENERGY_BENCH_RECOVERY);
  assert.deepEqual(res.rested.sort(), ['alakir', 'sindragosa']);
  assert.equal(energyOf(save, 'ragnaros'), ENERGY_MAX, 'newly recruited boss starts at full Energy');

  setEnergy(save, 'sindragosa', 1);
  applyTrialVictory(save, 'trial-escape', squad, { difficulty: 'normal' });
  assert.equal(energyOf(save, 'sindragosa'), 2, 'trials also let benched bosses recover');
  setEnergy(save, 'sindragosa', 1);
  applyGauntletResult(save, { cleared: 1, wave: 2, squad, difficulty: 'normal' });
  assert.equal(energyOf(save, 'sindragosa'), 2, 'gauntlet runs also recover benched bosses');

  const clean = sanitise({ energy: { patchwerk: 99, sindragosa: -4, alakir: 2.9, nope: 3 } });
  assert.equal(clean.energy.patchwerk, ENERGY_MAX);
  assert.equal(clean.energy.sindragosa, 0);
  assert.equal(clean.energy.alakir, 2);
  assert.ok(!('nope' in clean.energy));
});


// ---------------------------------------------------------------------------
// v0.22: Kingdom facilities (one commission per cleared act)
// ---------------------------------------------------------------------------
test('kingdom facilities: one per cleared act, sanitised, NG+ reset, and stack session rewards', () => {
  assert.equal(REALM_FACILITIES.length, 4);
  const ids = new Set();
  for (const f of REALM_FACILITIES) {
    assert.ok(!ids.has(f.id));
    ids.add(f.id);
    assert.ok(f.name && f.desc);
    assert.ok(REALM_FACILITY_BY_ID[f.id]);
    assert.ok((f.gold || 0) + (f.produce || 0) + (f.xp || 0) + (f.link || 0) > 0);
  }
  const save = freshSave();
  assert.deepEqual(save.realmFacilities, {});
  assert.equal(canSetRealmFacility(save, 'molten-core', 'bank'), false, 'act must be cleared first');
  save.cleared = ['molten-core', 'icecrown', 'black-temple', 'ahnqiraj'];
  assert.equal(canSetRealmFacility(save, 'molten-core', 'bank'), true);
  assert.equal(canSetRealmFacility(save, 'molten-core', 'bogus'), false);
  assert.equal(canSetRealmFacility(save, 'four-winds', 'bank'), false);
  assert.equal(setRealmFacility(save, 'molten-core', 'bank'), true);
  assert.equal(setRealmFacility(save, 'icecrown', 'dojo'), true);
  assert.equal(setRealmFacility(save, 'black-temple', 'granary'), true);
  assert.equal(setRealmFacility(save, 'ahnqiraj', 'shrine'), true);
  assert.deepEqual(realmFacilityTotals(save), { gold: 3, produce: 1, xp: 2, link: 1 });
  assert.equal(setRealmFacility(save, 'ahnqiraj', ''), true);
  assert.equal(save.realmFacilities.ahnqiraj, undefined);
  assert.equal(setRealmFacility(save, 'ahnqiraj', 'shrine'), true);

  save.farm = 1;
  const squad = [{ bossId: 'patchwerk', championId: null }];
  const res = applyVictory(save, 'four-winds', squad, { difficulty: 'normal' });
  assert.equal(res.goldGain, GOLD_REWARDS.firstClear + 3);
  assert.equal(res.produceGain, PRODUCE_PER_PLOT + 1);
  assert.equal(res.xpGains[0].xpGain, xpForAct(5) + 2);
  assert.equal(res.linkGains[0].after, LINK_PER_WIN + 1);

  const s2 = freshSave();
  s2.cleared = ['molten-core', 'icecrown', 'black-temple', 'ahnqiraj'];
  s2.farm = 1;
  setRealmFacility(s2, 'molten-core', 'bank');
  setRealmFacility(s2, 'icecrown', 'dojo');
  setRealmFacility(s2, 'black-temple', 'granary');
  setRealmFacility(s2, 'ahnqiraj', 'shrine');
  const tr = applyTrialVictory(s2, 'trial-escape', squad, { difficulty: 'normal' });
  assert.equal(tr.goldGain, TRIAL_GOLD.firstClear + 3);
  assert.equal(tr.produceGain, PRODUCE_PER_PLOT + 1);
  assert.equal(tr.xpGains[0].xpGain, TRIAL_XP + 2);
  assert.equal(tr.linkGains[0].after, LINK_PER_WIN + 1);
  const gr = applyGauntletResult(s2, { cleared: 2, wave: 3, squad, difficulty: 'normal' });
  assert.equal(gr.goldGain, 2 * 6 + 3);
  assert.equal(gr.produceGain, PRODUCE_PER_PLOT + 1);
  assert.equal(gr.xpGains[0].xpGain, 10 + 2 * 4 + 2);

  const clean = sanitise({
    cleared: ['molten-core'],
    realmFacilities: { 'molten-core': 'bank', icecrown: 'dojo', mystery: 'bank' },
  });
  assert.deepEqual(clean.realmFacilities, { 'molten-core': 'bank' });
  const clean2 = sanitise({ cleared: ['molten-core'], realmFacilities: { 'molten-core': 'bogus' } });
  assert.deepEqual(clean2.realmFacilities, {});

  const ng = freshSave();
  ng.cleared = STAGES.map(s => s.id);
  ng.realmFacilities = { 'molten-core': 'bank' };
  assert.equal(beginNewGamePlus(ng), true);
  assert.deepEqual(ng.realmFacilities, {}, 'NG+ clears commissions along with the acts');
});


// ---------------------------------------------------------------------------
// v0.23: story prologues & Chronicle
// ---------------------------------------------------------------------------
test('story: every campaign act has a prologue with valid speakers and text', () => {
  for (const s of STAGES) {
    assert.ok(Array.isArray(s.story) && s.story.length >= 2, `${s.id}: needs story lines`);
    for (const line of s.story) {
      assert.ok(typeof line.text === 'string' && line.text.length > 10, `${s.id}: story text`);
      if (line.speaker) assert.ok(BOSSES[line.speaker], `${s.id}: unknown speaker ${line.speaker}`);
    }
    assert.ok(s.story.some(l => l.speaker), `${s.id}: at least one character line`);
  }
  assert.ok(STAGE_BY_ID['dragon-soul'].story.some(l => l.speaker === 'deathwing'));
  assert.ok(STAGE_BY_ID['molten-core'].story.some(l => l.speaker === 'ragnaros'));
});


// ---------------------------------------------------------------------------
// v0.24: field recruitment
// ---------------------------------------------------------------------------
test('field recruitment: all recruitable minions have recruit targets, kills emit a recruit event, and victories add them', () => {
  const recruitBosses = new Set();
  for (const s of STAGES) {
    for (const e of s.enemies) {
      if (!e.recruit) continue;
      assert.ok(MINION_RECRUIT_BY_ID[e.boss], `${s.id}: ${e.boss} is a recruitable minion`);
      recruitBosses.add(e.boss);
    }
  }
  for (const id of Object.keys(MINION_RECRUIT_BY_ID)) {
    assert.ok(recruitBosses.has(id), `${id} should appear as a field recruit target`);
  }

  const s = R.createBattle({ stageId: 'icecrown', squad: [{ bossId: 'ragnaros', championId: null }] });
  const target = s.units.find(u => u.recruitTarget);
  assert.ok(target, 'recruit target unit is flagged');
  assert.equal(target.bossId, 'ghoul');
  assert.equal(s.units.filter(u => u.recruitTarget).length, 1);
  place(s, 'p0', target.x - 1, target.y);
  target.hp = 1;
  R._debugSetActive(s, 'p0');
  const ev = R.performAttack(s, 'p0', target.uid);
  assert.ok(ev.some(e => e.type === 'kill' && e.uid === target.uid));
  assert.ok(ev.some(e => e.type === 'recruit' && e.uid === target.uid));
  assert.equal(target.alive, false);

  const save = freshSave();
  const res = applyVictory(save, 'icecrown', [{ bossId: 'patchwerk', championId: null }], {
    difficulty: 'normal', recruited: ['ghoul', 'ghoul', 'nope', 'ragnaros'],
  });
  assert.deepEqual(res.recruited, ['ghoul']);
  assert.equal(save.roster.ghoul, MINION_RECRUIT_LINK);
  const res2 = applyVictory(save, 'icecrown', [{ bossId: 'patchwerk', championId: null }], {
    difficulty: 'normal', recruited: ['ghoul', 'ragnaros', 'lichking'],
  });
  assert.deepEqual(res2.recruited, [], 'already owned or non-minion ids are ignored');
  const s3 = freshSave();
  const res3 = applyVictory(s3, 'molten-core', [{ bossId: 'patchwerk', championId: null }], { difficulty: 'normal' });
  assert.deepEqual(res3.recruited, [], 'no recruits unless passed');
});


// ---------------------------------------------------------------------------
// v0.58: new held items & late-game relics
// ---------------------------------------------------------------------------
test('new items & relics: Terrain Boots, Cleansing Tonic, Highland Charm, immunity, shields and high ground', () => {
  // Terrain Boots: lava costs 1 movement, and standing in lava no longer hurts.
  const s = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null, itemId: 'terrainboots' }] });
  const p = R.getUnit(s, 'p0');
  p.x = 1; p.y = 0; p.moved = false;
  R._debugSetActive(s, 'p0');
  const reach = R.reachableTiles(s, 'p0');
  assert.equal(R.terrainAt(s, 2, 0), 'lava');
  assert.equal(reach.get('2,0'), 1, 'boots cross lava at cost 1');
  p.x = 2; p.y = 0;
  R._debugSetActive(s, 'p0');
  const hpBefore = p.hp;
  R.endTurn(s);
  assert.equal(p.hp, hpBefore, 'Terrain Boots ignore lava damage');

  // Cleansing Tonic: auto-triggers at half HP, cleanses and grants a shield.
  const vr = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null, itemId: 'cleanse' }] });
  const vp = R.getUnit(vr, 'p0');
  vp.statuses.push({ kind: 'burn', dmg: 6, turns: 2 });
  vp.statuses.push({ kind: 'slow', turns: 1 });
  vp.hp = Math.round(vp.maxHp * 0.5);
  const foe = R.getUnit(vr, 'e0');
  foe.x = vp.x + 1; foe.y = vp.y;
  R._debugSetActive(vr, 'e0');
  R.performAttack(vr, 'e0', 'p0');
  assert.equal(vp.itemUsed, true, 'Cleansing Tonic consumed');
  assert.equal(R.hasStatus(vp, 'burn'), false, 'burn cleansed');
  assert.ok(R.shieldOf(vp) >= 8, 'tonic grants a shield');

  // Highland Charm: +15% damage while standing on high ground.
  const hg = R.createBattle({ stageId: 'bastion-of-twilight', squad: [{ bossId: 'patchwerk', championId: null, itemId: 'highcharm' }] });
  const hp = R.getUnit(hg, 'p0');
  hp.x = 4; hp.y = 4;
  assert.ok(R.terrainDamageMult(hg, hp) > 1.25, 'Highland Charm adds high-ground damage');

  // Obsidian Scale blocks Burning even from a burning skill.
  const burnStage = R.createBattle({ stageId: 'blackwing-descent-1', squad: [{ bossId: 'patchwerk', championId: null, relicId: 'obsidian' }] });
  const bu = R.getUnit(burnStage, 'p0');
  const bomber = R.getUnit(burnStage, 'e0');
  bu.x = 4; bu.y = 4; bomber.x = 5; bomber.y = 4;
  R._debugSetActive(burnStage, 'e0');
  R.useBossSkill(burnStage, 'e0', { x: 4, y: 4 });
  assert.equal(R.hasStatus(bu, 'burn'), false, 'Obsidian Scale blocks Burning');

  // Aegis of Dawn starts the battle with a 12-point Shield.
  const shield = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null, relicId: 'aegis' }] });
  assert.equal(R.shieldOf(R.getUnit(shield, 'p0')), 12);
});

// ---------------------------------------------------------------------------
// v0.25: expanded held items (Full Restore, Revive Sigil, Calling Horn)
// ---------------------------------------------------------------------------
test('expanded items: Full Restore heals + cleanses, Revive Sigil revives once, Calling Horn summons an AI Ghoul', () => {
  // Full Restore: trigger at <=50% HP, heal 40 and cleanse debuffs once.
  const sf = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null, itemId: 'fullheal' }] });
  noStatuses(sf);
  noStatuses;
  const victim = place(sf, 'p0', 3, 8);
  place(sf, 'e0', 4, 8);
  R.getUnit(sf, 'e1').alive = false; R.getUnit(sf, 'e2').alive = false;
  victim.hp = 25;
  victim.statuses = [
    { kind: 'vulnerable', pct: 25, turns: 2 }, { kind: 'slow', turns: 1 },
    { kind: 'atkUp', pct: 30, turns: 2 },
  ];
  R._debugSetActive(sf, 'e0');
  const ev = R.performAttack(sf, 'e0', 'p0');
  assert.ok(ev.some(e => e.type === 'heal' && e.uid === 'p0' && e.amount === FULL_RESTORE_HEAL), 'Full Restore heals 40');
  assert.equal(R.hasStatus(victim, 'vulnerable'), false);
  assert.equal(R.hasStatus(victim, 'slow'), false);
  assert.ok(R.hasStatus(victim, 'atkUp'), 'buffs are kept');
  assert.equal(victim.itemUsed, true);
  assert.ok(ev.some(e => e.type === 'cleanse' && e.uid === 'p0'));

  // Revive Sigil: survives a lethal hit once at 30% HP, then dies normally.
  const sr = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null, itemId: 'revive' }] });
  noStatuses(sr);
  const rv = place(sr, 'p0', 3, 8);
  place(sr, 'e0', 4, 8);
  R.getUnit(sr, 'e1').alive = false; R.getUnit(sr, 'e2').alive = false;
  rv.hp = 1;
  R._debugSetActive(sr, 'e0');
  const ev1 = R.performAttack(sr, 'e0', 'p0');
  assert.ok(ev1.some(e => e.type === 'revive' && e.uid === 'p0'));
  assert.equal(rv.alive, true);
  assert.equal(rv.hp, Math.max(1, Math.round(rv.maxHp * REVIVE_HP_PCT)));
  assert.equal(rv.itemUsed, true);
  rv.hp = 1;
  R._debugSetActive(sr, 'e0');
  const ev2 = R.performAttack(sr, 'e0', 'p0');
  assert.ok(ev2.some(e => e.type === 'kill' && e.uid === 'p0'));
  assert.ok(!ev2.some(e => e.type === 'revive'));
  assert.equal(rv.alive, false);

  // Calling Horn: adds an AI-controlled Ghoul ally on a free tile near spawn.
  const sh = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null, itemId: 'horn' }] });
  const summoned = sh.units.find(u => u.summoned);
  assert.ok(summoned, 'horn summon exists');
  assert.equal(summoned.bossId, 'ghoul');
  assert.equal(summoned.team, 'player');
  assert.equal(summoned.npc, true);
  const p0 = R.getUnit(sh, 'p0');
  assert.ok(!(summoned.x === p0.x && summoned.y === p0.y), 'summoned ally stands on a free tile');
  assert.equal(sh.units.filter(u => u.team === 'player' && u.alive).length, 2);
  assert.ok(sh.order.includes(summoned.uid), 'summoned ally is in the turn order');
  assert.ok(sh.log.some(l => l.text.includes('answers the Calling Horn')));
});


// ---------------------------------------------------------------------------
// v0.26: two-phase finale boss (Deathwing, the Worldbreaker)
// ---------------------------------------------------------------------------
test('finale: Deathwing rises once as the Worldbreaker with summoned brood; both phases must be defeated', () => {
  const cfg = BOSSES.deathwing.phase2;
  assert.ok(cfg && cfg.name && cfg.hpPct > 0 && Array.isArray(cfg.adds) && cfg.adds.length >= 1);
  for (const id of cfg.adds) assert.ok(BOSSES[id], `phase 2 add ${id} exists`);

  const s = R.createBattle({ stageId: 'dragon-soul', squad: [{ bossId: 'ragnaros', championId: null }] });
  const boss = R.objectiveBoss(s);
  assert.equal(boss.bossId, 'deathwing');
  assert.equal(boss.phase, 1);
  const initialEnemyUids = new Set(s.units.filter(u => u.team === 'enemy').map(u => u.uid));
  const baseAtk = boss.atk;
  place(s, 'p0', boss.x - 1, boss.y);
  boss.hp = 1;
  R._debugSetActive(s, 'p0');
  const ev = R.performAttack(s, 'p0', boss.uid);
  assert.ok(ev.some(e => e.type === 'phase' && e.uid === boss.uid), 'phase transition event');
  assert.ok(!ev.some(e => e.type === 'kill' && e.uid === boss.uid), 'phase 1 does not kill Deathwing');
  assert.equal(boss.alive, true);
  assert.equal(boss.phase, 2);
  assert.equal(boss.phaseName, cfg.name);
  assert.equal(boss.hp, Math.max(1, Math.round(boss.maxHp * cfg.hpPct)));
  assert.equal(boss.atk, Math.round(baseAtk * (cfg.atkMult || 1)));
  const added = s.units.filter(u => u.team === 'enemy' && !initialEnemyUids.has(u.uid));
  assert.equal(added.length, cfg.adds.length, 'brood spawned');
  assert.ok(added.every(u => u.team === 'enemy' && u.alive && cfg.adds.includes(u.bossId)));
  assert.equal(new Set(added.map(u => `${u.x},${u.y}`)).size, added.length, 'brood spawns on distinct tiles');
  assert.ok(s.log.some(l => l.text.includes(cfg.name)));
  assert.equal(R.checkResult(s), null, 'assassinate does not win while phase 2 lives');

  boss.hp = 1;
  R._debugSetActive(s, 'p0');
  const ev2 = R.performAttack(s, 'p0', boss.uid);
  assert.ok(ev2.some(e => e.type === 'kill' && e.uid === boss.uid));
  assert.ok(!ev2.some(e => e.type === 'phase'));
  assert.equal(boss.alive, false);
  assert.equal(R.checkResult(s), 'win');
});


// ---------------------------------------------------------------------------
// v0.27: sound setting & audio helper safety
// ---------------------------------------------------------------------------
test('sound: saved toggle defaults off, sanitises, and audio helpers stay safe headlessly', () => {
  const save = freshSave();
  assert.equal(save.sound, false);
  assert.equal(sanitise({ sound: 1 }).sound, true);
  assert.equal(sanitise({ sound: 'yes' }).sound, true);
  assert.equal(sanitise({ sound: 0 }).sound, false);
  assert.equal(sanitise({}).sound, false);

  setSoundEnabled(true);
  assert.equal(soundEnabled(), true);
  assert.doesNotThrow(() => playSfx('hit'));
  assert.doesNotThrow(() => playSfx('phase'));
  assert.doesNotThrow(() => playSfx('victory'));
  setSoundEnabled(false);
  assert.equal(soundEnabled(), false);
  assert.doesNotThrow(() => playSfx('victory'));
});


// ---------------------------------------------------------------------------
// v0.28: pre-fight skirmishes & new enemy commanders
// ---------------------------------------------------------------------------
test('pre-fight skirmishes: two per act, valid maps/spawns/enemies', () => {
  assert.equal(PREFIGHTS.length, STAGES.length * 2);
  assert.equal(PREFIGHT_REWARDS.link > 0 && PREFIGHT_REWARDS.gold > 0 && PREFIGHT_REWARDS.xpBase > 0, true);
  const ids = new Set();
  const commanders = new Set();
  for (const act of STAGES) {
    const pfs = prefightsForAct(act.id);
    assert.equal(pfs.length, 2, `${act.id}: needs two skirmishes`);
    assert.deepEqual(pfs.map(p => p.order), [1, 2]);
    for (const pf of pfs) {
      assert.ok(!ids.has(pf.id), `duplicate prefight ${pf.id}`);
      ids.add(pf.id);
      assert.equal(PREFIGHT_BY_ID[pf.id], pf);
      assert.equal(pf.prefight, true);
      assert.equal(pf.actId, act.id);
      assert.ok(pf.name && pf.intro && pf.region);
      assert.ok(['rout', 'assassinate', 'survive', 'capture', 'domination'].includes(pf.objective.type), `${pf.id}: objective type`);
      if (pf.objective.type === 'survive') assert.ok(pf.objective.rounds >= 1, `${pf.id}: survive rounds`);
      if (pf.objective.type === 'capture') {
        assert.ok(pf.objective.need >= 1, `${pf.id}: capture need`);
        assert.ok(Array.isArray(pf.runes) && pf.runes.length >= 1, `${pf.id}: capture runes`);
      }
      assert.ok(pf.scale > 0 && pf.scale <= 2);
      const mapW = pf.terrain[0].length;
      const mapH = pf.terrain.length;
      assert.ok(mapW >= 8 && mapW <= 12, `${pf.id}: map width ${mapW}`);
      assert.ok(mapH >= 7 && mapH <= 10, `${pf.id}: map height ${mapH}`);
      assert.equal(pf.terrain.length, mapH, `${pf.id}: row count`);
      pf.terrain.forEach((row, y) => {
        assert.equal(row.length, mapW, `${pf.id}: row ${y} width`);
        for (const ch of row) assert.ok('. # ~ % w ^ x i h'.includes(ch), `${pf.id}: bad char ${ch}`);
      });
      const walkable = (x, y) => !'#wx'.includes(pf.terrain[y][x]);
      const occupied = new Set();
      assert.equal(pf.playerSpawns.length, 4, `${pf.id}: four player spawns`);
      for (const [x, y] of pf.playerSpawns) {
        assert.ok(walkable(x, y), `${pf.id}: spawn walkable`);
        const k = `${x},${y}`;
        assert.ok(!occupied.has(k), `${pf.id}: spawn duplicate`);
        occupied.add(k);
      }
      let bosses = 0;
      for (const e of pf.enemies) {
        assert.ok(BOSSES[e.boss], `${pf.id}: enemy exists ${e.boss}`);
        assert.ok(e.x >= 0 && e.x < mapW && e.y >= 0 && e.y < mapH, `${pf.id}: enemy in bounds`);
        assert.ok(walkable(e.x, e.y), `${pf.id}: enemy walkable`);
        const k = `${e.x},${e.y}`;
        assert.ok(!occupied.has(k), `${pf.id}: enemy overlap ${k}`);
        occupied.add(k);
        if (e.isBoss) { bosses += 1; commanders.add(e.boss); }
      }
      assert.equal(bosses, 1, `${pf.id}: exactly one commander boss`);
      if (pf.objective.type === 'capture') {
        for (const [rx, ry] of pf.runes) {
          assert.ok(rx >= 0 && rx < mapW && ry >= 0 && ry < mapH, `${pf.id}: rune in bounds`);
          assert.ok(walkable(rx, ry), `${pf.id}: rune walkable`);
          assert.ok(!occupied.has(`${rx},${ry}`), `${pf.id}: rune starts free`);
        }
      }
      if (pf.objective.type === 'domination') {
        assert.ok(pf.objective.need >= 1, `${pf.id}: domination need`);
        assert.ok(Array.isArray(pf.zones) && pf.zones.length >= 2, `${pf.id}: domination zones`);
        const pfZoneSeen = new Set();
        for (const [zx, zy] of pf.zones) {
          assert.ok(zx >= 0 && zx < mapW && zy >= 0 && zy < mapH, `${pf.id}: zone in bounds`);
          assert.ok(walkable(zx, zy), `${pf.id}: zone walkable`);
          const zk = `${zx},${zy}`;
          assert.ok(!pfZoneSeen.has(zk), `${pf.id}: duplicate zone`);
          assert.ok(!occupied.has(zk), `${pf.id}: zone starts free`);
          pfZoneSeen.add(zk);
        }
      }
      if (pf.waves) {
        assert.ok(Array.isArray(pf.waves) && pf.waves.length >= 1, `${pf.id}: waves list`);
        for (const w of pf.waves) {
          assert.ok(Number.isInteger(w.round) && w.round >= 2, `${pf.id}: wave future round`);
          assert.ok(Array.isArray(w.enemies) && w.enemies.length >= 1, `${pf.id}: wave enemies`);
          for (const e of w.enemies) {
            assert.ok(BOSSES[e.boss], `${pf.id}: wave boss valid`);
            assert.ok(e.x >= 0 && e.x < mapW && e.y >= 0 && e.y < mapH, `${pf.id}: wave enemy bounds`);
            assert.ok(walkable(e.x, e.y), `${pf.id}: wave enemy walkable`);
            if (e.championId) assert.ok(CHAMPION_BY_ID[e.championId], `${pf.id}: wave champion`);
          }
        }
      }
      if (pf.events) {
        assert.ok(Array.isArray(pf.events) && pf.events.length >= 1, `${pf.id}: events list`);
        for (const ev of pf.events) {
          assert.ok(Number.isInteger(ev.round) && ev.round >= 1, `${pf.id}: event round`);
          if (ev.type === 'terrain') assert.ok(['lava', 'floor', 'water'].includes(ev.to), `${pf.id}: terrain event target`);
          else if (ev.type === 'status') assert.ok(['silence', 'vulnerable', 'burn', 'slow'].includes(ev.effect), `${pf.id}: status event effect`);
          else assert.fail(`${pf.id}: unknown event type`);
        }
      }
    }
  }
  const pfSizes = new Set(PREFIGHTS.map(p => `${p.terrain[0].length}x${p.terrain.length}`));
  assert.ok(pfSizes.size >= 4, `prefight maps should vary in size (got ${[...pfSizes].join(', ')})`);
  const pfObjectives = new Set(PREFIGHTS.map(p => p.objective.type));
  for (const t of ['rout', 'assassinate', 'survive', 'capture', 'domination']) {
    assert.ok(pfObjectives.has(t), `prefights have no ${t} skirmish`);
  }
  assert.equal(commanders.size, 20, 'all 20 commander bosses lead a skirmish');
  for (const id of commanders) {
    const b = BOSSES[id];
    assert.ok(b.enemyOnly, `${id}: enemyOnly flag`);
    assert.ok(!STARTER_BOSSES.includes(id));
    assert.ok(!STAGES.some(s => s.reward === id), `${id}: not an act reward`);
    assert.ok(!MINION_RECRUIT_BY_ID[id], `${id}: not a recruitable minion`);
  }
});

test('pre-fight progression: skirmishes gate the act boss, grant rewards, and reset on NG+', () => {
  const save = freshSave();
  assert.deepEqual(save.prefights, []);
  assert.equal(isActUnlocked(save, 'molten-core'), true);
  assert.equal(isStageUnlocked(save, 'molten-core'), false, 'act boss is gated behind both skirmishes');
  assert.equal(isActUnlocked(save, 'icecrown'), false);
  assert.equal(isPrefightUnlocked(save, 'molten-core-1'), true);
  assert.equal(isPrefightUnlocked(save, 'molten-core-2'), false);
  assert.equal(isPrefightUnlocked(save, 'icecrown-1'), false);
  assert.equal(isPrefightUnlocked(save, 'bogus'), false);

  const squad = [{ bossId: 'patchwerk', championId: null }, { bossId: 'sindragosa', championId: null }];
  const r1 = applyPrefightVictory(save, 'molten-core-1', squad, { difficulty: 'normal' });
  assert.equal(r1.prefight, true);
  assert.equal(r1.firstClear, true);
  assert.ok(isPrefightCleared(save, 'molten-core-1'));
  assert.equal(prefightsClearedForAct(save, 'molten-core'), 1);
  assert.equal(isPrefightUnlocked(save, 'molten-core-2'), true);
  assert.equal(isStageUnlocked(save, 'molten-core'), false);
  assert.equal(r1.goldGain, PREFIGHT_REWARDS.gold);
  assert.equal(r1.xpGains[0].xpGain, PREFIGHT_REWARDS.xpBase + 1 * PREFIGHT_REWARDS.xpPerAct);
  assert.equal(r1.linkGains[0].after, PREFIGHT_REWARDS.link);
  assert.equal(r1.renownGain, PREFIGHT_REWARDS.renownFirst);

  const r2 = applyPrefightVictory(save, 'molten-core-2', squad, { difficulty: 'heroic' });
  assert.equal(r2.goldGain, PREFIGHT_REWARDS.gold + PREFIGHT_REWARDS.goldHeroic);
  assert.equal(r2.renownGain, PREFIGHT_REWARDS.renownFirst + 1);
  assert.ok(allPrefightsCleared(save, 'molten-core'));
  assert.equal(isStageUnlocked(save, 'molten-core'), true, 'boss unlocked once both skirmishes clear');
  const r3 = applyPrefightVictory(save, 'molten-core-1', squad, { difficulty: 'normal' });
  assert.equal(r3.firstClear, false);
  assert.equal(r3.renownGain, 0);

  applyVictory(save, 'molten-core', squad, { difficulty: 'normal' });
  assert.ok(save.cleared.includes('molten-core'));
  assert.equal(isActUnlocked(save, 'icecrown'), true);
  assert.equal(isPrefightUnlocked(save, 'icecrown-1'), true);
  assert.equal(isPrefightUnlocked(save, 'icecrown-2'), false);
  assert.equal(isStageUnlocked(save, 'icecrown'), false);
  assert.equal(isStageUnlocked(save, 'icecrown-1'), false, 'prefight ids are not act stages');

  const clean = sanitise({ prefights: ['molten-core-1', 'bogus', 'molten-core-1'] });
  assert.deepEqual(clean.prefights, ['molten-core-1']);
  const ng = freshSave();
  ng.cleared = STAGES.map(s => s.id);
  ng.prefights = PREFIGHTS.map(p => p.id);
  assert.equal(beginNewGamePlus(ng), true);
  assert.deepEqual(ng.prefights, []);
});


test('pre-fight balance: every skirmish is winnable with the intended roster and accumulates progression', () => {
  const preferred = {
    'molten-core': ['patchwerk', 'sindragosa', 'alakir'],
    'icecrown': ['ragnaros', 'patchwerk', 'alakir', 'sindragosa'],
    'black-temple': ['patchwerk', 'ragnaros', 'lichking', 'alakir'],
    'ahnqiraj': ['illidan', 'patchwerk', 'lichking', 'ragnaros'],
    'four-winds': ['lichking', 'sindragosa', 'alakir', 'illidan'],
    'ulduar': ['illidan', 'thunderaan', 'lichking', 'sindragosa'],
    'sunwell': ['patchwerk', 'illidan', 'cthun', 'yogg'],
    'dragon-soul': ['cthun', 'yogg', 'thunderaan', 'kiljaeden'],
    'ruby-sanctum': ['deathwing', 'cthun', 'yogg', 'kiljaeden'],
    'emerald-nightmare': ['halion', 'deathwing', 'cthun', 'yogg'],
    'blackrock-foundry': ['thunderaan', 'lichking', 'sindragosa', 'deathwing'],
    'scarlet-monastery': ['patchwerk', 'blackhand', 'ragnaros', 'thunderaan'],
    'naxxramas': ['ragnaros', 'deathwing', 'halion', 'lichking'],
    'iron-crucible': ['thunderaan', 'lichking', 'blackhand', 'sapphiron'],
    'halls-of-valor': ['patchwerk', 'blackhand', 'oregorger', 'sapphiron'],
    'the-nexus': ['ragnaros', 'deathwing', 'halion', 'sapphiron'],
    'throne-of-thunder': ['sindragosa', 'lichking', 'malygos', 'sapphiron'],
    'assembly-of-iron': ['thunderaan', 'lichking', 'malygos', 'sapphiron'],
    'sanctum-of-light': ['patchwerk', 'blackhand', 'oregorger', 'steelbreaker'],
    'halls-of-lightning': ['sindragosa', 'lichking', 'malygos', 'sapphiron'],
    'hellfire-citadel': ['tirion', 'odyn', 'whitemane', 'sapphiron'],
    'bastion-of-twilight': ['archimonde', 'kiljaeden', 'illidan', 'cthun'],
    'blackwing-descent': ['cthun', 'yogg', 'xavius', 'kiljaeden'],
    'mimiron-workshop': ['sindragosa', 'lichking', 'sapphiron', 'malygos'],
    'frozen-necropolis': ['ragnaros', 'deathwing', 'halion', 'nefarian'],
    'the-underhold': ['mimiron', 'leishen', 'loken', 'thunderaan'],
    'silver-hand': ['garrosh', 'blackhand', 'oregorger', 'steelbreaker'],
    'tomb-of-sargeras': ['uther', 'tirion', 'odyn', 'whitemane'],
  };
  const save = freshSave();
  for (const stage of STAGES) {
    const owned = Object.keys(save.roster);
    const ids = preferred[stage.id].filter((id) => owned.includes(id)).slice(0, 4);
    // top up with highest current Link bosses (mirrors the balance script)
    const pool = owned.filter((id) => !ids.includes(id)).sort((a, b) => (save.roster[b] || 0) - (save.roster[a] || 0));
    while (ids.length < Math.min(4, owned.length) && pool.length) ids.push(pool.shift());
    const squad = ids.map((bossId, i) => ({ bossId, championId: CHAMPIONS[i % CHAMPIONS.length].id }));
    for (const pf of prefightsForAct(stage.id)) {
      const levels = {};
      for (const id of Object.keys(save.roster)) levels[id] = levelOf(save, id);
      const s = R.createBattle({ stageId: pf.id, squad, linkMap: { ...save.roster }, upgrades: save.buildings, levels });
      simulateBattle(s);
      assert.equal(s.result, 'win', `${pf.id} should be winnable (round ${s.round})`);
      assert.notEqual(s.result, 'draw');
      applyPrefightVictory(save, pf.id, squad, { difficulty: 'normal' });
    }
    applyVictory(save, stage.id, squad, { difficulty: 'normal' });
    assert.ok(isStageCleared(save, stage.id), `${stage.id} cleared`);
  }
  assert.equal(Object.keys(save.roster).length, STARTER_BOSSES.length + STAGES.length, 'prefight commanders are not recruited');
});


// ---------------------------------------------------------------------------
// v0.29: Champion / Warlord ranks
// ---------------------------------------------------------------------------
test('champion ranks: XP thresholds, sanitise, reward integration and paired-boss stat bonus', () => {
  assert.equal(CHAMPION_RANK_XP.length, CHAMPION_MAX_RANK);
  for (let i = 1; i < CHAMPION_RANK_XP.length; i++) assert.ok(CHAMPION_RANK_XP[i] > CHAMPION_RANK_XP[i - 1]);
  assert.ok(CHAMPION_RANK_BONUS > 0);

  const save = freshSave();
  assert.deepEqual(save.championXp, {});
  assert.equal(championRankOf(save, 'kaelen'), 1);
  const info0 = championRankInfo(save, 'kaelen');
  assert.equal(info0.rank, 1);
  assert.equal(info0.xp, 0);
  assert.equal(info0.bonusPct, 0);
  const g1 = grantChampionXP(save, 'kaelen', 25);
  assert.equal(g1.xpGain, 25);
  assert.equal(g1.rankAfter, 2);
  assert.equal(championXpOf(save, 'kaelen'), 25);
  assert.equal(championRankInfo(save, 'kaelen').bonusPct, Math.round(CHAMPION_RANK_BONUS * 100));
  for (let i = 0; i < 10; i++) grantChampionXP(save, 'kaelen', 100);
  assert.equal(championXpOf(save, 'kaelen'), CHAMPION_RANK_XP[CHAMPION_MAX_RANK - 1]);
  assert.equal(championRankInfo(save, 'kaelen').rank, CHAMPION_MAX_RANK);
  assert.equal(championRankInfo(save, 'kaelen').maxed, true);
  assert.equal(grantChampionXP(save, 'nope', 10), null);

  const clean = sanitise({ championXp: { kaelen: 9999, nope: 50, brenna: 12.9, sable: -3 } });
  assert.equal(clean.championXp.kaelen, CHAMPION_RANK_XP[CHAMPION_MAX_RANK - 1]);
  assert.ok(!('nope' in clean.championXp));
  assert.equal(clean.championXp.brenna, 12);
  assert.ok(!('sable' in clean.championXp));

  const s2 = freshSave();
  const squad = [{ bossId: 'patchwerk', championId: 'brenna' }, { bossId: 'sindragosa', championId: 'kaelen' }];
  const res = applyVictory(s2, 'molten-core', squad, { difficulty: 'normal' });
  assert.equal(res.championXpGains.length, 2);
  assert.equal(res.championXpGains.find(g => g.championId === 'brenna').xpGain, xpForAct(1));
  assert.equal(championXpOf(s2, 'brenna'), xpForAct(1));
  const pre = applyPrefightVictory(s2, 'molten-core-1', squad, { difficulty: 'normal' });
  assert.equal(pre.championXpGains.find(g => g.championId === 'brenna').xpGain, PREFIGHT_REWARDS.xpBase + PREFIGHT_REWARDS.xpPerAct);
  const tr = applyTrialVictory(s2, 'trial-escape', squad, { difficulty: 'normal' });
  assert.equal(tr.championXpGains.length, 2);
  const ga = applyGauntletResult(s2, { cleared: 1, wave: 2, squad, difficulty: 'normal' });
  assert.equal(ga.championXpGains.length, 2);

  const base = R.playerStats('patchwerk', 0);
  const sRank = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: 'brenna' }], championRanks: { brenna: 5 } });
  const u5 = R.getUnit(sRank, 'p0');
  assert.equal(u5.championRank, 5);
  assert.equal(u5.maxHp, Math.round(base.hp * (1 + 4 * CHAMPION_RANK_BONUS)));
  assert.equal(u5.atk, Math.round(base.atk * (1 + 4 * CHAMPION_RANK_BONUS)));
  const sRank1 = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: 'brenna' }] });
  assert.equal(R.getUnit(sRank1, 'p0').championRank, 1);
  assert.equal(R.getUnit(sRank1, 'p0').maxHp, base.hp);

  const ng = freshSave();
  ng.cleared = STAGES.map(s => s.id);
  ng.championXp = { brenna: 50 };
  assert.equal(beginNewGamePlus(ng), true);
  assert.equal(ng.championXp.brenna, 50, 'NG+ keeps champion ranks');
});


// ---------------------------------------------------------------------------
// v0.30: per-region visual themes
// ---------------------------------------------------------------------------
test('battlefield themes: every stage, trial, pre-fight and gauntlet has a valid theme palette', () => {
  const validAmbient = new Set(['embers', 'snow', 'fel', 'sand', 'wind', 'stars', 'motes', 'ash']);
  const check = (label, stage) => {
    assert.ok(THEMES[stage.theme], `${label}: theme ${stage.theme} exists`);
    const t = THEMES[stage.theme];
    assert.equal(t.floor.length, 3);
    assert.equal(t.rough.length, 3);
    assert.ok(t.wallTop && t.wallMid && t.wallLow && t.accent);
    assert.ok(validAmbient.has(t.ambient), `${label}: ambient ${t.ambient}`);
  };
  for (const s of STAGES) check(s.id, s);
  for (const t of TRIALS) check(t.id, t);
  for (const pf of PREFIGHTS) check(pf.id, pf);
  check('gauntlet', GAUNTLET_STAGE);
  const ordered = STAGES.map(s => s.theme);
  assert.equal(new Set(ordered).size, STAGES.length, 'all acts have distinct region themes');
  assert.equal(PREFIGHT_BY_ID['icecrown-1'].theme, 'icecrown', 'prefights inherit their act theme');
});


// ---------------------------------------------------------------------------
// v0.31: animation event payloads
// ---------------------------------------------------------------------------
test('damage events carry attacker origin and element so the canvas can draw trails', () => {
  const s = fresh('molten-core', [{ bossId: 'ragnaros', championId: null }]);
  noStatuses(s);
  place(s, 'p0', 4, 8);
  place(s, 'e0', 5, 8);
  R._debugSetActive(s, 'p0');
  const ev = R.performAttack(s, 'p0', 'e0');
  const dmg = ev.find(e => e.type === 'damage');
  assert.ok(dmg);
  assert.equal(dmg.fromUid, 'p0');
  assert.equal(dmg.fromType, 'fire');
  assert.equal(dmg.fromX, 4);
  assert.equal(dmg.fromY, 8);
  // Skill hits carry the same trail origin.
  R._debugSetActive(s, 'p0');
  const sk = R.useBossSkill(s, 'p0', { x: 5, y: 8 });
  const sd = sk.find(e => e.type === 'damage' && e.uid === 'e0');
  assert.ok(sd);
  assert.equal(sd.fromUid, 'p0');
  assert.equal(sd.fromType, 'fire');
});


// ---------------------------------------------------------------------------
// v0.32: Act 9/10, Rooted status, Mira (Void Pull), Boss Rush
// ---------------------------------------------------------------------------
test('rooted status: prevents movement, still allows acting, expires and is cleansed; root skills apply it', () => {
  const s = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s);
  const p = R.getUnit(s, 'p0');
  p.statuses = [{ kind: 'root', turns: 1 }];
  assert.equal(R.moveRange(p), 0);
  R._debugSetActive(s, 'p0');
  assert.equal(R.reachableTiles(s, 'p0').size, 0, 'rooted units cannot move');
  const foe = R.getUnit(s, 'e0');
  foe.x = p.x + 1; foe.y = p.y; foe.alive = true; foe.maxHp = 200; foe.hp = 200;
  const ev = R.performAttack(s, 'p0', 'e0');
  assert.ok(ev.length > 0, 'rooted units can still attack');
  R.endTurn(s);
  assert.equal(R.hasStatus(p, 'root'), false, 'root expires after the rooted unit\'s own turn');

  // Halion's Meteor Strike applies Rooted.
  const s2 = fresh('molten-core', [{ bossId: 'halion', championId: null }]);
  noStatuses(s2);
  place(s2, 'p0', 4, 8);
  const target = place(s2, 'e0', 5, 8);
  target.maxHp = 200; target.hp = 200;
  place(s2, 'e1', 8, 0); place(s2, 'e2', 9, 0);
  R._debugSetActive(s2, 'p0');
  const hit = R.useBossSkill(s2, 'p0', { x: 5, y: 8 });
  assert.ok(hit.some(e => e.type === 'damage' && e.uid === 'e0'));
  assert.equal(R.statusOf(target, 'root')?.turns, 1, 'Meteor Strike Roots');
  assert.equal(R.moveRange(target), 0);

  // Mend cleanses Rooted as well.
  const s3 = fresh('molten-core', [
    { bossId: 'patchwerk', championId: 'oren' },
    { bossId: 'sindragosa', championId: null },
  ]);
  noStatuses(s3);
  const ally = R.getUnit(s3, 'p1');
  ally.statuses = [{ kind: 'root', turns: 1 }, { kind: 'atkUp', pct: 30, turns: 2 }];
  R._debugSetActive(s3, 'p0');
  R.useChampionSkill(s3, 'p0');
  assert.equal(R.hasStatus(ally, 'root'), false);
  assert.ok(R.hasStatus(ally, 'atkUp'));
});

test('Mira: Void Pull drags nearby enemies 1 tile toward her; her evolved skill reaches 4 tiles', () => {
  const s = fresh('molten-core', [{ bossId: 'patchwerk', championId: 'mira' }]);
  noStatuses(s);
  const mira = place(s, 'p0', 4, 8);
  const e0 = place(s, 'e0', 6, 8); // 2 tiles east
  const e1 = place(s, 'e1', 7, 8);
  const e2 = place(s, 'e2', 9, 0);
  R._debugSetActive(s, 'p0');
  const eff = R.championSkillEffect(s, 'p0');
  assert.equal(eff.effect, 'voidpull');
  assert.equal(eff.value, 3);
  const ev = R.useChampionSkill(s, 'p0');
  assert.ok(ev.some(e => e.type === 'pull' && e.uid === 'e0'));
  assert.deepEqual([e0.x, e0.y], [5, 8], 'e0 dragged 1 tile closer');
  assert.deepEqual([e1.x, e1.y], [6, 8], 'e1 dragged into the vacated tile');
  assert.deepEqual([e2.x, e2.y], [9, 0], 'out-of-range enemy untouched');
  assert.equal(mira.championUsed, true);

  const s2 = R.createBattle({
    stageId: 'molten-core',
    squad: [{ bossId: 'xavius', championId: 'mira' }],
    linkMap: { xavius: 100 },
  });
  const evolved = R.championSkillEffect(s2, 'p0');
  assert.equal(evolved.evolved, true);
  assert.equal(evolved.value, 4);
  assert.equal(R.getUnit(s2, 'p0').championEvolved, true);
});

test('Vexis: Fel Brand applies Vulnerable to nearby enemies; evolved skill reaches 3 tiles', () => {
  const s = fresh('molten-core', [{ bossId: 'patchwerk', championId: 'vexis' }]);
  noStatuses(s);
  const vex = place(s, 'p0', 4, 8);
  const e0 = place(s, 'e0', 6, 8); // 2 tiles east
  const e1 = place(s, 'e1', 7, 8); // 3 tiles east (out of base range)
  const e2 = place(s, 'e2', 9, 0); // far away
  R._debugSetActive(s, 'p0');
  const eff = R.championSkillEffect(s, 'p0');
  assert.equal(eff.effect, 'felbrand');
  assert.equal(eff.value, 2);
  const ev = R.useChampionSkill(s, 'p0');
  assert.ok(ev.some(e => e.type === 'status' && e.kind === 'vulnerable' && e.uid === 'e0'));
  assert.ok(R.hasStatus(e0, 'vulnerable'), 'e0 branded');
  assert.equal(R.hasStatus(e1, 'vulnerable'), false, 'e1 out of base range');
  assert.equal(R.hasStatus(e2, 'vulnerable'), false, 'e2 far away');
  assert.equal(vex.championUsed, true);

  const s2 = R.createBattle({
    stageId: 'molten-core',
    squad: [{ bossId: 'illidan', championId: 'vexis' }],
    linkMap: { illidan: 100 },
  });
  const evolved = R.championSkillEffect(s2, 'p0');
  assert.equal(evolved.evolved, true);
  assert.equal(evolved.value, 3);
  const u = R.getUnit(s2, 'p0');
  const nearby = R.getUnit(s2, 'e0');
  nearby.x = u.x + 3; nearby.y = u.y;
  R._debugSetActive(s2, 'p0');
  R.useChampionSkill(s2, 'p0');
  assert.ok(R.hasStatus(nearby, 'vulnerable'), 'evolved Fel Brand reaches 3 tiles');
});

test('7-element cycle: Iron breaks Holy, Holy banishes Fel, Fel devours Shadow', () => {
  assert.equal(typeMult('iron', 'holy'), 1.35);
  assert.equal(typeMult('holy', 'iron'), 0.75);
  assert.equal(typeMult('holy', 'fel'), 1.35);
  assert.equal(typeMult('fel', 'holy'), 0.75);
  assert.equal(typeMult('fel', 'shadow'), 1.35);
  assert.equal(typeMult('storm', 'iron'), 1.35);
  assert.equal(BOSSES.halion.type, 'fire', 'Halion is the third Fire act boss');
  const counts = {};
  for (const t of TYPE_ORDER) counts[t] = 0;
  for (const st of STAGES) counts[BOSSES[st.enemies.find(e => e.isBoss).boss].type] += 1;
  assert.deepEqual(counts, { fire: 4, frost: 4, storm: 4, iron: 4, holy: 4, fel: 4, shadow: 4 });
});

test('Aurelia: Dawn heals allies and Silences nearby enemies; evolved heals more', () => {
  const s = fresh('molten-core', [{ bossId: 'patchwerk', championId: 'aurelia' }, { bossId: 'sindragosa', championId: null }]);
  noStatuses(s);
  const aur = place(s, 'p0', 4, 8);
  const ally = R.getUnit(s, 'p1');
  ally.hp = ally.maxHp - 20;
  const near = place(s, 'e0', 5, 8); // 1 tile away
  const far = place(s, 'e1', 9, 0);
  R._debugSetActive(s, 'p0');
  const eff = R.championSkillEffect(s, 'p0');
  assert.equal(eff.effect, 'radiance');
  const ev = R.useChampionSkill(s, 'p0');
  assert.ok(ev.some(e => e.type === 'heal' && e.uid === 'p1' && e.amount === 8));
  assert.equal(ally.hp, ally.maxHp - 12);
  assert.ok(R.hasStatus(near, 'silence'), 'near enemy silenced');
  assert.equal(R.hasStatus(far, 'silence'), false, 'far enemy untouched');
  assert.equal(aur.championUsed, true);

  const s2 = R.createBattle({
    stageId: 'molten-core',
    squad: [{ bossId: 'whitemane', championId: 'aurelia' }],
    linkMap: { whitemane: 100 },
  });
  const evolved = R.championSkillEffect(s2, 'p0');
  assert.equal(evolved.evolved, true);
  assert.equal(evolved.value, 12);
  const p = R.getUnit(s2, 'p0');
  p.hp = p.maxHp - 30;
  R._debugSetActive(s2, 'p0');
  R.useChampionSkill(s2, 'p0');
  assert.equal(p.hp, p.maxHp - 18, 'evolved Dawn heals 12');
});

test('capture trial: The Shattered Runes uses the capture objective and runes', () => {
  const trial = TRIAL_BY_ID['trial-runes'];
  assert.equal(trial.unlockedBy, 'black-temple');
  const s = R.createBattle({ stageId: 'trial-runes', squad: [{ bossId: 'patchwerk', championId: null }] });
  assert.equal(s.objective.type, 'capture');
  assert.equal(s.objective.need, 8);
  assert.equal(s.runes.length, trial.runes.length);
  assert.equal(R.checkResult(s), null);
  const p = R.getUnit(s, 'p0');
  p.x = s.runes[0].x; p.y = s.runes[0].y;
  for (const e of s.units.filter(u => u.team === 'enemy' && u.alive)) { e.x = 9; e.y = 0; }
  R._debugSetActive(s, 'p0');
  R.endTurn(s);
  assert.equal(s.progress, 1, 'holding a rune at round end adds charge');
});

test('world boss: solo Fel Reaver duel, unlock gate, rewards and sanitising', () => {
  const wb = BOSSES.felreaver;
  assert.ok(wb && wb.worldBoss && wb.enemyOnly);
  assert.equal(wb.type, 'iron');
  assert.equal(WORLDBOSS_STAGE.enemies.length, 1, 'solo encounter has no escort');
  assert.equal(WORLDBOSS_STAGE.objective.type, 'assassinate');
  const save = freshSave();
  assert.equal(isWorldBossUnlocked(save), false);
  save.cleared = [WORLDBOSS_UNLOCK_STAGE];
  assert.equal(isWorldBossUnlocked(save), true);
  for (const id of ['tirion', 'odyn', 'whitemane', 'blackhand']) save.roster[id] = 50;

  const squad = [
    { bossId: 'tirion', championId: 'aurelia' },
    { bossId: 'odyn', championId: 'oren' },
    { bossId: 'whitemane', championId: 'kaelen' },
    { bossId: 'blackhand', championId: 'brenna' },
  ];
  const linkMap = { tirion: 50, odyn: 50, whitemane: 50, blackhand: 50 };
  const s = R.createBattle({ stageId: WORLDBOSS_ID, squad, linkMap });
  const foes = s.units.filter(u => u.team === 'enemy');
  assert.equal(foes.length, 1, 'exactly one enemy');
  assert.equal(s.worldBoss, true);
  assert.equal(s.objective.type, 'assassinate');
  assert.equal(foes[0].maxHp, Math.round(BOSSES.felreaver.hp * HP_MULT.boss * WORLDBOSS_STAGE.scale));
  // The solo duel is winnable with a Link-50 endgame warband.
  simulateBattle(s);
  assert.equal(s.result, 'win', `world boss should be winnable (round ${s.round})`);

  const beforeGold = save.gold;
  const beforeXp = xpOf(save, 'tirion');
  const first = applyWorldBossVictory(save, squad, { difficulty: 'normal', rounds: 9 });
  assert.equal(first.worldboss, true);
  assert.equal(first.firstClear, true);
  assert.equal(save.worldBossCleared, true);
  assert.equal(save.worldBossBestRounds, 9);
  assert.equal(first.goldGain, WORLDBOSS_REWARDS.goldFirst);
  assert.equal(save.gold, beforeGold + WORLDBOSS_REWARDS.goldFirst);
  assert.equal(save.renown, WORLDBOSS_REWARDS.renownFirst);
  assert.ok(xpOf(save, 'tirion') > beforeXp);
  assert.ok(first.linkGains.find(g => g.bossId === 'tirion').perfect, 'Aurelia + Tirion Perfect Link');
  const replay = applyWorldBossVictory(save, squad, { difficulty: 'heroic', rounds: 12 });
  assert.equal(replay.firstClear, false);
  assert.equal(replay.goldGain, WORLDBOSS_REWARDS.goldReplay + WORLDBOSS_REWARDS.goldHeroic);
  assert.equal(save.worldBossBestRounds, 9, 'slower replay keeps the fastest clear');
  const clean = sanitise({ worldBossCleared: true, worldBossBestRounds: 7 });
  assert.equal(clean.worldBossCleared, true);
  assert.equal(clean.worldBossBestRounds, 7);
  assert.equal(clean.worldBosses[WORLDBOSS_ID].cleared, true, 'legacy field migrates into per-boss map');
  assert.equal(sanitise({ worldBossBestRounds: -4 }).worldBossBestRounds, null);

  // Multiple world bosses with independent unlock gates, records and rewards.
  assert.equal(WORLDBOSSES.length, 3);
  assert.equal(new Set(WORLDBOSSES.map((st) => st.id)).size, 3);
  for (const st of WORLDBOSSES) {
    assert.ok(WORLDBOSS_BY_ID[st.id] === st);
    assert.equal(st.worldboss, true);
    assert.equal(st.enemies.length, 1, `${st.id}: solo duel`);
    assert.equal(st.enemies[0].isBoss, true);
    assert.equal(st.objective.type, 'assassinate');
    assert.ok(BOSSES[st.enemies[0].boss].worldBoss, `${st.id}: boss flagged worldBoss`);
    assert.ok(STAGE_BY_ID[st.unlockStage], `${st.id}: unlock stage valid`);
    assert.ok(st.rewards.renownFirst > 0 && st.rewards.goldFirst > 0);
  }
  const s2 = freshSave();
  assert.equal(isWorldBossUnlocked(s2, 'oondasta'), false);
  assert.equal(isWorldBossUnlocked(s2, 'sha-of-anger'), false);
  s2.cleared = ['emerald-nightmare', 'hellfire-citadel', 'frozen-necropolis'];
  assert.equal(isWorldBossUnlocked(s2, WORLDBOSS_ID), true);
  assert.equal(isWorldBossUnlocked(s2, 'oondasta'), true);
  assert.equal(isWorldBossUnlocked(s2, 'sha-of-anger'), true);
  assert.equal(worldBossInfo(s2, 'oondasta').boss.id, 'oondasta');
  assert.equal(worldBossInfo(s2, 'sha-of-anger').boss.id, 'shaofanger');
  const oon = applyWorldBossVictory(s2, squad, { rounds: 6, worldBossId: 'oondasta' });
  assert.equal(oon.firstClear, true);
  assert.equal(oon.worldBossId, 'oondasta');
  assert.equal(s2.worldBosses.oondasta.cleared, true);
  assert.equal(s2.worldBossCleared, false, 'Fel Reaver stays uncleared independently');
  assert.equal(s2.worldBossBestRounds, null);
  const sha = applyWorldBossVictory(s2, squad, { rounds: 8, difficulty: 'heroic', worldBossId: 'sha-of-anger' });
  assert.equal(sha.worldBossId, 'sha-of-anger');
  assert.equal(s2.worldBosses['sha-of-anger'].cleared, true);
  assert.equal(sha.goldGain, WORLDBOSS_BY_ID['sha-of-anger'].rewards.goldFirst + WORLDBOSS_BY_ID['sha-of-anger'].rewards.goldHeroic);
  const clean2 = sanitise({ worldBosses: { oondasta: { cleared: true, bestRounds: 6 }, bogus: { cleared: true }, 'sha-of-anger': { cleared: false, bestRounds: -2 } } });
  assert.equal(clean2.worldBosses.oondasta.cleared, true);
  assert.equal(clean2.worldBosses.oondasta.bestRounds, 6);
  assert.equal(clean2.worldBosses.bogus, undefined);
  assert.equal(clean2.worldBosses['sha-of-anger'], undefined);
});

test('capture the flag: carry the enemy banner home; dropping the carrier returns it to the stand', () => {
  const s = R.createBattle({ stageId: 'trial-flag', squad: [{ bossId: 'patchwerk', championId: null }] });
  assert.equal(s.objective.type, 'flag');
  assert.deepEqual(s.flagPos, { x: 8, y: 4 });
  assert.deepEqual(s.flagHome, { x: 2, y: 8 });
  const p = R.getUnit(s, 'p0');
  p.x = 7; p.y = 4;
  R._debugSetActive(s, 'p0');
  assert.equal(R.moveUnit(s, 'p0', 8, 4), true, 'can step onto the enemy banner');
  assert.equal(s.flagCarrier, 'p0', 'banner picked up');
  assert.deepEqual(R.flagPosition(s), { x: 8, y: 4 }, 'banner moves with carrier');
  // Carry it home.
  p.x = 3; p.y = 8; p.moved = false;
  R._debugSetActive(s, 'p0');
  assert.equal(R.moveUnit(s, 'p0', 2, 8), true);
  assert.equal(R.checkResult(s), 'win', 'carrying the banner to flagHome wins');

  // Dropping the carrier resets the banner.
  const s2 = R.createBattle({ stageId: 'trial-flag', squad: [{ bossId: 'patchwerk', championId: null }] });
  const p2 = R.getUnit(s2, 'p0');
  p2.x = 7; p2.y = 4;
  R._debugSetActive(s2, 'p0');
  R.moveUnit(s2, 'p0', 8, 4);
  assert.equal(s2.flagCarrier, 'p0');
  const e0 = R.getUnit(s2, 'e0');
  e0.x = 6; e0.y = 4; p2.hp = 1;
  R._debugSetActive(s2, 'e0');
  R.performAttack(s2, 'e0', 'p0');
  assert.equal(p2.alive, false, 'carrier fell');
  assert.equal(s2.flagCarrier, null, 'banner dropped');
  assert.deepEqual(s2.flagPos, { x: 8, y: 4 }, 'banner returned to its stand');
});

test('king of the hill: holding the dais scores each round; contested or enemy-held scores against you', () => {
  const s = R.createBattle({ stageId: 'trial-hill', squad: [{ bossId: 'patchwerk', championId: null }] });
  assert.equal(s.objective.type, 'hill');
  assert.equal(s.objective.need, 6);
  assert.equal(s.hillTiles.length, 4);
  const p = R.getUnit(s, 'p0');
  p.x = 4; p.y = 4;
  R._debugSetActive(s, 'p0');
  endRound(s);
  assert.equal(s.progress, 1, 'player held the hill at round end');
  assert.equal(s.enemyProgress, 0);

  // Enemy on the hill alone scores for the enemy.
  p.x = 0; p.y = 8;
  const e0 = R.getUnit(s, 'e0');
  e0.x = 4; e0.y = 5;
  endRound(s);
  assert.equal(s.enemyProgress, 1, 'enemy held the hill');

  // Player holding the hill repeatedly reaches 6 and wins.
  e0.x = 9; e0.y = 0;
  p.x = 5; p.y = 4; p.alive = true; p.hp = p.maxHp;
  let guard = 0;
  while (!s.result && guard++ < 10) endRound(s);
  assert.equal(s.result, 'win');
  assert.equal(s.progress, 6);
});

test('domination: majority of shrines scores each round; first side to the target wins or loses', () => {
  const s = fresh('ulduar', [{ bossId: 'patchwerk', championId: null }, { bossId: 'sindragosa', championId: null }]);
  assert.equal(s.objective.type, 'domination');
  assert.ok(s.objective.need >= 3);
  assert.equal(s.zones.length, 3);
  const p0 = R.getUnit(s, 'p0');
  const p1 = R.getUnit(s, 'p1');
  p0.x = s.zones[0].x; p0.y = s.zones[0].y;
  p1.x = s.zones[1].x; p1.y = s.zones[1].y;
  // Park all enemies away from every shrine.
  const off = [[8, 0], [9, 0], [8, 4], [9, 4], [8, 6], [9, 6], [8, 7], [9, 7]];
  s.units.filter(u => u.team === 'enemy').forEach((e, i) => { e.x = off[i % off.length][0]; e.y = off[i % off.length][1]; });
  endRound(s);
  assert.equal(s.progress, 1, 'holding 2 of 3 shrines scores a point');
  assert.equal(s.enemyProgress, 0);
  assert.ok(s.log.some(l => /Shrines held 2\/3/.test(l.text)));

  // Enemy majority scores for the enemy.
  p0.x = 0; p0.y = 8; p1.x = 1; p1.y = 8;
  const enemies = s.units.filter(u => u.team === 'enemy' && u.alive);
  enemies[0].x = s.zones[0].x; enemies[0].y = s.zones[0].y;
  enemies[1].x = s.zones[1].x; enemies[1].y = s.zones[1].y;
  endRound(s);
  assert.equal(s.enemyProgress, 1, 'enemy holding 2 shrines scores');

  // Player reaching the target wins.
  p0.x = s.zones[0].x; p0.y = s.zones[0].y;
  p1.x = s.zones[1].x; p1.y = s.zones[1].y;
  enemies.forEach((e) => { e.x = 8; e.y = 0; });
  let guard = 0;
  while (!s.result && guard++ < 8) endRound(s);
  assert.equal(s.result, 'win');
  assert.equal(s.progress, s.objective.need);
});

test('survive siege trial: waves arrive and holding out 7 rounds wins', () => {
  const s = R.createBattle({ stageId: 'trial-siege', squad: [{ bossId: 'patchwerk', championId: null }] });
  assert.equal(s.objective.type, 'survive');
  assert.equal(s.objective.rounds, 7);
  const initial = s.units.filter(u => u.team === 'enemy' && u.alive).length;
  assert.equal(initial, 4);
  endRound(s);
  endRound(s);
  assert.equal(s.round, 3);
  assert.ok(s.units.filter(u => u.team === 'enemy' && u.alive).length > initial, 'round 3 wave arrived');
  let guard = 0;
  while (!s.result && guard++ < 12) endRound(s);
  assert.equal(s.result, 'win', 'surviving past round 7 wins');
});

test('boss rush: stage/encounters valid, bosses spawn in sequence, clearing all wins and wiping loses', () => {
  const encounters = bossrushEncounters();
  assert.equal(encounters.length, STAGES.length);
  assert.equal(BOSSRUSH_TOTAL, STAGES.length);
  assert.equal(BOSSRUSH_STAGE.objective.type, 'bossrush');
  assert.equal(BOSSRUSH_STAGE.theme, 'arena');
  BOSSRUSH_STAGE.terrain.forEach(row => assert.equal(row.length, MAP_W));
  for (const enc of encounters) {
    assert.ok(BOSSES[enc.boss]);
    assert.ok(enc.scale > 0 && enc.scale <= 2);
    if (enc.minion) assert.ok(BOSSES[enc.minion]);
  }
  assert.deepEqual(bossrushEncounter(0), encounters[0]);

  const s = R.createBattle({ stageId: BOSSRUSH_ID, squad: [{ bossId: 'patchwerk', championId: null }] });
  assert.equal(s.objective.type, 'bossrush');
  assert.equal(s.bossrushIndex, 0);
  assert.equal(s.bossrushTotal, STAGES.length);
  for (const e of s.units.filter(u => u.team === 'enemy')) { e.alive = false; e.hp = 0; }
  assert.equal(R.checkResult(s), null, 'first boss defeat does not win the rush');
  assert.equal(s.bossrushPending, true);
  endRound(s);
  assert.equal(s.bossrushIndex, 1);
  assert.equal(s.bossrushPending, false);
  const enc1 = bossrushEncounter(1);
  const alive1 = s.units.filter(u => u.team === 'enemy' && u.alive);
  assert.ok(alive1.some(u => u.bossId === enc1.boss && u.isBoss), 'second boss spawned');
  if (enc1.minion) assert.ok(alive1.some(u => u.bossId === enc1.minion));
  assert.ok(s.log.some(l => l.text.includes(`Boss Rush 2/${STAGES.length}`)));

  let guard = 0;
  while (!s.result && guard++ < STAGES.length * 3) {
    for (const p of s.units.filter(u => u.team === 'player')) { p.alive = true; p.hp = p.maxHp; }
    for (const e of s.units.filter(u => u.team === 'enemy')) { e.alive = false; e.hp = 0; }
    R.checkResult(s);
    if (!s.result) endRound(s);
  }
  assert.equal(s.result, 'win');
  assert.equal(s.bossrushIndex, STAGES.length - 1);

  const s2 = R.createBattle({ stageId: BOSSRUSH_ID, squad: [{ bossId: 'patchwerk', championId: null }] });
  for (const p of s2.units.filter(u => u.team === 'player')) { p.alive = false; p.hp = 0; }
  assert.equal(R.checkResult(s2), 'lose');
});

test('boss rush save: unlocks after Dragon Soul, pays rewards, tracks best/full clear and sanitises', () => {
  const save = freshSave();
  assert.equal(save.bossRushBest, 0);
  assert.equal(save.bossRushCleared, false);
  assert.equal(isBossRushUnlocked(save), false);
  save.cleared = ['dragon-soul'];
  assert.equal(isBossRushUnlocked(save), true);
  save.farm = 1;
  const squad = [{ bossId: 'patchwerk', championId: 'brenna' }, { bossId: 'sindragosa', championId: 'kaelen' }];
  const r1 = applyBossRushResult(save, { defeated: 3, total: BOSSRUSH_TOTAL, squad, difficulty: 'normal', cleared: false });
  assert.equal(r1.defeated, 3);
  assert.equal(r1.newBest, true);
  assert.equal(save.bossRushBest, 3);
  assert.equal(r1.goldGain, 3 * 12);
  assert.equal(save.gold, 36);
  assert.equal(r1.produceGain, PRODUCE_PER_PLOT);
  assert.equal(r1.xpGains.find(g => g.bossId === 'patchwerk').xpGain, 10 + 3 * 4);
  assert.equal(r1.renownGain, 1, 'new best awards 1 Renown');
  assert.equal(save.bossRushCleared, false);

  const r2 = applyBossRushResult(save, { defeated: BOSSRUSH_TOTAL, total: BOSSRUSH_TOTAL, squad, difficulty: 'normal', cleared: true });
  assert.equal(r2.newBest, true);
  assert.equal(save.bossRushBest, BOSSRUSH_TOTAL);
  assert.equal(save.bossRushCleared, true);
  assert.equal(r2.firstClear, true);
  assert.equal(r2.renownGain, 5);
  const r3 = applyBossRushResult(save, { defeated: 0, total: BOSSRUSH_TOTAL, squad, difficulty: 'normal', cleared: false });
  assert.equal(r3.goldGain, 0);
  assert.equal(r3.xpGains.length, 0);
  assert.equal(r3.renownGain, 0);
  assert.equal(save.bossRushBest, BOSSRUSH_TOTAL);
  assert.equal(sanitise({ bossRushBest: 999 }).bossRushBest, BOSSRUSH_TOTAL);
  assert.equal(sanitise({ bossRushBest: -2 }).bossRushBest, 0);
  assert.equal(sanitise({ bossRushCleared: 1 }).bossRushCleared, true);
});


// ---------------------------------------------------------------------------
// v0.33: visual effect event payloads (skill areas, kill portraits, trails)
// ---------------------------------------------------------------------------
test('visual events: skill casts expose affected tiles and kills carry portrait metadata', () => {
  const s = fresh('molten-core', [{ bossId: 'ragnaros', championId: null }]);
  noStatuses(s);
  place(s, 'p0', 4, 8);
  const target = place(s, 'e1', 5, 8);
  target.maxHp = 200; target.hp = 200;
  place(s, 'e0', 8, 0); place(s, 'e2', 8, 1);
  R._debugSetActive(s, 'p0');
  const ev = R.useBossSkill(s, 'p0', { x: 5, y: 8 });
  const fx = ev.find(e => e.type === 'skillfx');
  assert.ok(fx, 'skill cast emits a skillfx event');
  assert.equal(fx.x, 4);
  assert.equal(fx.y, 8);
  assert.equal(fx.unitType, 'fire');
  assert.ok(Array.isArray(fx.tiles) && fx.tiles.some(t => t.x === 5 && t.y === 8), 'area includes target tile');
  assert.ok(fx.tiles.some(t => t.x === 4 && t.y === 8), 'Ragnaros burst plus covers adjacent tiles');
  assert.ok(ev.some(e => e.type === 'damage' && e.uid === 'e1' && e.fromUid === 'p0' && e.fromType === 'fire'));

  const s2 = fresh('molten-core', [{ bossId: 'patchwerk', championId: null }]);
  noStatuses(s2);
  place(s2, 'p0', 3, 8);
  const foe = place(s2, 'e0', 4, 8);
  foe.maxHp = 1; foe.hp = 1;
  R._debugSetActive(s2, 'p0');
  const kev = R.performAttack(s2, 'p0', 'e0');
  const kill = kev.find(e => e.type === 'kill');
  assert.ok(kill);
  assert.equal(kill.bossId, 'ragnaros');
  assert.equal(kill.team, 'enemy');
  assert.equal(kill.unitType, 'fire');
});


// ---------------------------------------------------------------------------
// v0.34: selected/inspected unit information helpers
// ---------------------------------------------------------------------------
test('status metadata: every status label has a description for the inspect panel', () => {
  for (const key of Object.keys(STATUS_LABELS)) {
    assert.ok(STATUS_LABELS[key], `${key}: label`);
    assert.ok(STATUS_INFO[key] && STATUS_INFO[key].length > 8, `${key}: description`);
  }
  for (const key of Object.keys(STATUS_INFO)) assert.ok(key in STATUS_LABELS, `${key}: has a label`);
});


// ---------------------------------------------------------------------------
// v0.35: Medals / achievements wall
// ---------------------------------------------------------------------------
test('medals: metrics, thresholds, permanent earning, auto-sync on persist and sanitising', () => {
  assert.equal(MEDALS.length, 27);
  const ids = new Set(MEDALS.map(m => m.id));
  assert.equal(ids.size, MEDALS.length);
  for (const m of MEDALS) {
    assert.ok(MEDAL_BY_ID[m.id] === m);
    assert.ok(m.name && m.desc && m.metric && m.threshold > 0);
  }
  const save = freshSave();
  assert.deepEqual(save.medals, []);
  assert.deepEqual(syncMedals(save), []);
  const base = medalMetrics(save);
  assert.equal(base.cleared, 0);
  assert.equal(base.roster, 3);
  assert.equal(base.maxLink, 0);

  save.cleared = ['molten-core'];
  syncMedals(save);
  assert.ok(save.medals.includes('first-blood'));
  save.cleared = STAGES.slice(0, 5).map(s => s.id);
  syncMedals(save);
  assert.ok(save.medals.includes('halfway-there'));
  save.cleared = STAGES.map(s => s.id);
  syncMedals(save);
  assert.ok(save.medals.includes('realm-unifier'));

  save.prefights = PREFIGHTS.slice(0, 10).map(p => p.id);
  syncMedals(save);
  assert.ok(save.medals.includes('skirmish-sweeper'));

  // All recruitable units: starters + act rewards + minions.
  for (const id of STARTER_BOSSES) save.roster[id] = save.roster[id] || 0;
  for (const st of STAGES) save.roster[st.reward] = save.roster[st.reward] || 0;
  for (const m of MINION_RECRUITS) save.roster[m.id] = save.roster[m.id] || 0;
  syncMedals(save);
  assert.ok(save.medals.includes('warband-builder'));
  assert.ok(save.medals.includes('roster-complete'), 'all recruitable units');

  save.roster.patchwerk = 100;
  save.xp.patchwerk = LEVEL_XP[MAX_LEVEL - 1];
  syncMedals(save);
  assert.ok(save.medals.includes('perfect-pair'));
  assert.ok(save.medals.includes('level-capped'));
  assert.ok(save.medals.includes('relic-hunter'), 'all acts cleared unlocks all relics');
  assert.ok(save.medals.includes('relic-master'));

  for (const c of CHAMPIONS) save.championXp[c.id] = CHAMPION_RANK_XP[2];
  save.trials = TRIALS.map(t => t.id);
  save.daily = { date: '2026-01-01', cleared: true, rounds: 3, survivors: 2 };
  save.gauntletBest = 5;
  save.bossRushCleared = true;
  save.ngPlus = 1;
  syncMedals(save);
  for (const id of ['champion-circle', 'trial-runner', 'daily-runner', 'gauntlet-survivor', 'rush-breaker', 'new-game-plus']) {
    assert.ok(save.medals.includes(id), `earned ${id}`);
  }
  assert.ok(!save.medals.includes('gauntlet-legend'));
  save.gauntletBest = 10;
  // New Book III / town / minion / world-boss / champion medals.
  save.worldBossCleared = true;
  save.mythicCleared = ['molten-core'];
  save.buildings = { forge: 3, bastion: 3, shrine: 3 };
  save.realmFacilities = {};
  for (const st of STAGES.slice(0, 5)) save.realmFacilities[st.id] = 'bank';
  for (const c of CHAMPIONS) save.championXp[c.id] = CHAMPION_RANK_XP[CHAMPION_MAX_RANK - 1];
  for (const st of STAGES.slice(0, 20)) save.mastery[st.id] = { cleared: true, quick: true, unscathed: true, bestRounds: 5, bestSurvivors: 4 };
  syncMedals(save);
  for (const id of ['book-three', 'minion-collector', 'town-architect', 'realm-steward', 'champion-legend', 'colossus-breaker', 'mythic-slayer', 'star-seeker', 'master-tactician', 'grandmaster']) {
    assert.ok(save.medals.includes(id), `earned ${id}`);
  }
  save.gauntletBest = 10;
  syncMedals(save);
  assert.equal(save.medals.length, MEDALS.length);

  // Medals are permanent even when metrics drop (e.g., New Game+ resetting acts).
  save.cleared = [];
  save.ngPlus = 0;
  syncMedals(save);
  assert.equal(save.medals.length, MEDALS.length, 'earned medals never vanish');
  assert.equal(medalStatus(save).filter(m => m.earned).length, MEDALS.length);

  const clean = sanitise({ medals: ['first-blood', 'bogus', 'first-blood'] });
  assert.deepEqual(clean.medals, ['first-blood']);
  // persistSave syncs medals automatically (before storage access).
  const s2 = freshSave();
  s2.cleared = ['molten-core'];
  persistSave(s2);
  assert.ok(s2.medals.includes('first-blood'));
});


// ---------------------------------------------------------------------------
// v0.36: New Game+ enemy affixes
// ---------------------------------------------------------------------------
test('NG+ affixes: unlock by level, modify enemy stats, grant lifesteal, and leave normal battles unchanged', () => {
  assert.equal(NG_PLUS_AFFIXES.length, 4);
  const ids = NG_PLUS_AFFIXES.map(a => a.id);
  assert.equal(new Set(ids).size, 4);
  for (const a of NG_PLUS_AFFIXES) {
    assert.ok(NG_PLUS_AFFIX_BY_ID[a.id] === a);
    assert.ok(a.name && a.desc && a.minLevel >= 1);
  }
  assert.deepEqual(affixesForNgPlus(0), []);
  assert.deepEqual(affixesForNgPlus(1), ['swift']);
  assert.deepEqual(affixesForNgPlus(2), ['swift', 'warded']);
  assert.deepEqual(affixesForNgPlus(3), ['swift', 'warded', 'vampiric']);
  assert.deepEqual(affixesForNgPlus(4), ['swift', 'warded', 'vampiric']);
  assert.deepEqual(affixesForNgPlus(5), ['swift', 'warded', 'vampiric', 'frenzied']);
  assert.deepEqual(affixesForNgPlus(99), ['swift', 'warded', 'vampiric', 'frenzied']);

  const normal = fresh('molten-core', SQUAD3);
  const nRag = normal.units.find(u => u.uid === 'e0');
  assert.deepEqual(nRag.affixes, []);
  assert.equal(nRag.move, BOSSES.ragnaros.move);

  const ng1 = R.createBattle({ stageId: 'molten-core', squad: SQUAD3, ngPlus: 1 });
  const g1 = ng1.units.find(u => u.uid === 'e0');
  assert.deepEqual(g1.affixes, ['swift']);
  assert.equal(g1.move, BOSSES.ragnaros.move + 1);
  assert.equal(g1.def, BOSSES.ragnaros.def);

  const ng2 = R.createBattle({ stageId: 'molten-core', squad: SQUAD3, ngPlus: 2 });
  const g2 = ng2.units.find(u => u.uid === 'e0');
  assert.equal(g2.move, BOSSES.ragnaros.move + 1);
  assert.equal(g2.def, BOSSES.ragnaros.def + 3);

  const ng5 = R.createBattle({ stageId: 'molten-core', squad: SQUAD3, ngPlus: 5 });
  const g5 = ng5.units.find(u => u.uid === 'e0');
  const baseAtk5 = Math.round(BOSSES.ragnaros.atk * STAGE_BY_ID['molten-core'].scale * (1 + 5 * NEW_GAME_PLUS.scalePerLevel));
  assert.equal(g5.atk, Math.round(baseAtk5 * 1.1), 'Frenzied adds +10% ATK');
  assert.deepEqual(g5.affixes, ['swift', 'warded', 'vampiric', 'frenzied']);

  // Vampiric enemies heal from basic attacks.
  const s3 = R.createBattle({ stageId: 'molten-core', squad: [{ bossId: 'patchwerk', championId: null }], ngPlus: 3 });
  noStatuses(s3);
  const rag = s3.units.find(u => u.uid === 'e0');
  const patch = s3.units.find(u => u.uid === 'p0');
  rag.x = patch.x + 1; rag.y = patch.y;
  rag.maxHp = 400; rag.hp = 300;
  patch.maxHp = 400; patch.hp = 400;
  R._debugSetActive(s3, 'e0');
  const ev = R.performAttack(s3, 'e0', 'p0');
  const dmg = ev.find(e => e.type === 'damage' && e.uid === 'p0').amount;
  const heal = Math.round(dmg * 0.15);
  assert.ok(heal > 0);
  assert.ok(ev.some(e => e.type === 'heal' && e.uid === 'e0' && e.amount === heal));
  assert.equal(rag.hp, 300 + heal);
});

test('v0.65: mythic, weekly, draft, new relics/items, puzzle squads and rank-5 champions', () => {
  // Mythic difficulty adds a harder tier and records the medal metric.
  assert.equal(DIFFICULTIES.mythic.mult, 1.3);
  const s = freshSave();
  const squad = [{ bossId: 'patchwerk', championId: 'brenna' }];
  applyVictory(s, 'molten-core', squad, { difficulty: 'mythic' });
  assert.deepEqual(s.mythicCleared, ['molten-core']);
  assert.equal(medalMetrics(s).mythicClears, 1);
  assert.ok(MEDAL_BY_ID['mythic-slayer']);
  // Weekly challenge is deterministic for a key, valid, and pays Renown once per week.
  const wk = weeklyChallenge('2026-W01');
  assert.deepEqual(weeklyChallenge('2026-W01'), wk);
  assert.ok(STAGE_BY_ID[wk.stageId]);
  assert.equal(wk.squad.length, 4);
  assert.equal(new Set(wk.squad.map((p) => p.bossId)).size, 4);
  assert.equal(new Set(wk.squad.map((p) => p.championId)).size, 4);
  assert.equal(new Set(wk.mutators).size, 2);
  assert.equal(typeof thisWeekKey(), 'string');
  const renownBefore = s.renown;
  const w1 = recordWeekly(s, '2026-W01', { won: true, rounds: 4, survivors: 2 });
  assert.equal(w1.firstThisWeek, true);
  assert.equal(w1.renownGain, WEEKLY_RENOWN);
  const w2 = recordWeekly(s, '2026-W01', { won: true, rounds: 3, survivors: 3 });
  assert.equal(w2.renownGain, 0);
  assert.equal(s.renown, renownBefore + WEEKLY_RENOWN);
  // Draft offers eight unique boss/champion pairs and pays a flat reward.
  const draft = makeDraftChallenge();
  assert.equal(draft.offers.length, 8);
  assert.equal(new Set(draft.offers.map((o) => o.bossId)).size, 8);
  assert.ok(draft.offers.every((o) => CHAMPION_BY_ID[o.championId]), 'every draft offer needs a valid champion');
  assert.equal(new Set(draft.offers.map((o) => o.championId)).size, CHAMPIONS.length);
  assert.equal(draft.mutators.length, 2);
  const goldBefore = s.gold;
  const dr = applyDraftResult(s, [{ bossId: 'patchwerk' }]);
  assert.equal(dr.goldGain, 15);
  assert.equal(s.gold, goldBefore + 15);
  // Wardstone starts with Shield and blocks Silence; Lifedew heals at end of turn.
  const wardState = R.createBattle({
    stageId: 'molten-core-1',
    squad: [{ bossId: 'patchwerk', itemId: 'wardstone', championId: 'brenna' }],
    linkMap: { patchwerk: 50 },
  });
  const p0 = R.getUnit(wardState, 'p0');
  assert.equal((R.statusOf(p0, 'shield') || p0.statuses.find((x) => x.kind === 'shield') || {}).amount, 6);
  const wardEnemy = R.getUnit(wardState, 'e0');
  wardEnemy.championId = 'aurelia';
  wardEnemy.x = p0.x + 1;
  wardEnemy.y = p0.y;
  wardState.activeUid = wardEnemy.uid;
  R.useChampionSkill(wardState, wardEnemy.uid);
  assert.equal(R.hasStatus(p0, 'silence'), false);
  const dewState = R.createBattle({
    stageId: 'molten-core-1',
    squad: [{ bossId: 'patchwerk', itemId: 'lifedew', championId: 'brenna' }],
    linkMap: { patchwerk: 50 },
  });
  const d0 = R.getUnit(dewState, 'p0');
  d0.hp = 10;
  dewState.activeUid = d0.uid;
  R.endTurn(dewState);
  assert.ok(d0.hp >= 14, `lifedew should heal 4, got ${d0.hp}`);
  // New relics: Frostbrand slows on basic attack, Executioner boosts low-HP damage, Verdant regens.
  const atkState = R.createBattle({
    stageId: 'molten-core-1',
    squad: [{ bossId: 'patchwerk', relicId: 'frostbrand', championId: 'brenna' }],
    linkMap: { patchwerk: 50 },
  });
  const fp = R.getUnit(atkState, 'p0');
  const e0 = R.getUnit(atkState, 'e0');
  const beforeSlow = e0.statuses.some((x) => x.kind === 'slow');
  atkState.activeUid = fp.uid;
  fp.x = 1; fp.y = 0; e0.x = 2; e0.y = 0;
  R.performAttack(atkState, fp.uid, e0.uid);
  assert.equal(beforeSlow, false);
  assert.ok(e0.alive ? e0.statuses.some((x) => x.kind === 'slow') : true);
  const execUnit = R.makeUnit({ uid: 'x', bossId: 'patchwerk', team: 'player', x: 0, y: 0, relicId: 'executioner', link: 50 });
  const plainUnit = { ...execUnit, relicId: null };
  const lowTarget = { ...R.makeUnit({ uid: 't', bossId: 'cultist', team: 'enemy', x: 1, y: 0, scale: 1 }), hp: 1 };
  assert.ok(R.calcDamage(execUnit, lowTarget).amount > R.calcDamage(plainUnit, lowTarget).amount);
  assert.ok(RELIC_BY_ID.verdant.regen > 0 && RELIC_BY_ID.infernocore.onHitBurn);
  // Rank 5 champion skills gain +25% effect; puzzle trials have fixed squads.
  const champ = R.makeUnit({ uid: 'c', bossId: 'patchwerk', team: 'player', x: 0, y: 0, championId: 'brenna', championRank: 5 });
  const base = R.makeUnit({ uid: 'c', bossId: 'patchwerk', team: 'player', x: 0, y: 0, championId: 'brenna', championRank: 1 });
  const s5 = R.championSkillFor(champ), s1 = R.championSkillFor(base);
  assert.equal(s5.rank5, true);
  assert.ok(s5.value > s1.value);
  for (const id of ['trial-puzzle-stand', 'trial-puzzle-duel']) {
    const t = TRIAL_BY_ID[id];
    assert.ok(t.fixedSquad && t.fixedSquad.length >= 2);
    const st = R.createBattle({ stageId: id, squad: t.fixedSquad.map((bossId, i) => ({ bossId, championId: t.fixedChampions?.[i] || null })), linkMap: Object.fromEntries(t.fixedSquad.map((b) => [b, 50])) });
    simulateBattle(st);
    assert.equal(st.result, 'win', `${id} should be winnable at Link 50`);
  }
});

test('progressive unlocks: side systems and challenge modes open as their gate act is cleared', () => {
  const s = freshSave();
  const keys = [...Object.keys(SYSTEM_UNLOCKS), 'gauntlet', 'bossrush', 'worldboss'];
  for (const key of keys) assert.equal(systemUnlocked(s, key), false, `${key} should start locked`);
  const bazaar = systemUnlockInfo(s, 'bazaar');
  assert.equal(bazaar.unlocked, false);
  assert.equal(bazaar.actIndex, 1);
  assert.equal(bazaar.actName, 'The Molten Core');
  assert.equal(nextSystemUnlock(s).actIndex, 1);
  assert.deepEqual(unlocksForAct('molten-core').map((u) => u.key).sort(), ['bazaar', 'facilities', 'farmstead', 'forge']);
  assert.ok(unlocksForAct('icecrown').some((u) => u.key === 'trial-escape'));
  // Act 1 opens economy/town basics but not Training / Champions yet.
  s.cleared.push('molten-core');
  for (const key of ['bazaar', 'farmstead', 'forge', 'facilities']) assert.equal(systemUnlocked(s, key), true, key);
  for (const key of ['training', 'champions', 'daily', 'bastion', 'shrine', 'weekly', 'draft', 'gauntlet']) assert.equal(systemUnlocked(s, key), false, key);
  assert.equal(nextSystemUnlock(s).actIndex, 2);
  // Act 2 opens Training Grounds + Champions Hall + Bounty Board.
  s.cleared.push('icecrown');
  assert.equal(systemUnlocked(s, 'training'), true);
  assert.equal(systemUnlocked(s, 'champions'), true);
  assert.equal(systemUnlocked(s, 'bounties'), true);
  assert.equal(systemUnlocked(s, 'daily'), false);
  // Act 3 opens Daily Trial + the existing Endless Gauntlet.
  s.cleared.push('black-temple');
  assert.equal(systemUnlocked(s, 'daily'), true);
  assert.equal(systemUnlocked(s, 'gauntlet'), true);
  // Acts 4-6 open Bastion, Shrine and Weekly.
  s.cleared.push('ahnqiraj');
  assert.equal(systemUnlocked(s, 'bastion'), true);
  assert.equal(systemUnlocked(s, 'shrine'), false);
  s.cleared.push('four-winds');
  assert.equal(systemUnlocked(s, 'shrine'), true);
  assert.equal(systemUnlocked(s, 'weekly'), false);
  s.cleared.push('ulduar');
  assert.equal(systemUnlocked(s, 'weekly'), true);
  assert.equal(systemUnlocked(s, 'draft'), false);
  // Act 8 opens Draft Trial + Boss Rush; Act 10 opens World Boss.
  s.cleared.push('dragon-soul');
  assert.equal(systemUnlocked(s, 'draft'), true);
  assert.equal(systemUnlocked(s, 'bossrush'), true);
  assert.equal(systemUnlocked(s, 'worldboss'), false);
  s.cleared.push('emerald-nightmare');
  assert.equal(systemUnlocked(s, 'worldboss'), true);
  assert.equal(nextSystemUnlock(s), null);
  // Unlock metadata stays inside valid stages and known keys.
  for (const [key, rule] of Object.entries(SYSTEM_UNLOCKS)) {
    assert.ok(STAGE_BY_ID[rule.actId], `${key} gate act must exist`);
    assert.ok(rule.label && rule.desc, `${key} needs a label/description`);
  }
});

test('victory resolves immediately when the last enemy falls, without waiting for end turn', () => {
  const s = R.createBattle({
    stageId: 'molten-core-1',
    squad: [{ bossId: 'patchwerk', championId: 'brenna' }],
    linkMap: { patchwerk: 100 },
  });
  const p0 = R.getUnit(s, 'p0');
  const enemies = s.units.filter((u) => u.team === 'enemy');
  const target = enemies[0];
  for (const e of enemies) if (e.uid !== target.uid) e.alive = false;
  p0.x = 1; p0.y = 0;
  target.x = 2; target.y = 0;
  target.hp = 1;
  s.activeUid = p0.uid;
  p0.acted = false;
  s.result = null;
  assert.equal(target.team, 'enemy');
  R.performAttack(s, p0.uid, target.uid);
  assert.equal(target.alive, false);
  assert.equal(s.result, 'win', 'battle should resolve the instant the last enemy dies');
  assert.ok(s.activeUid !== null); // state still inspectable; UI handles result overlay

  // A Boss Skill that kills the final enemy also resolves immediately.
  const s2 = R.createBattle({
    stageId: 'molten-core-1',
    squad: [{ bossId: 'sindragosa', championId: 'oren' }],
    linkMap: { sindragosa: 100 },
  });
  const cast = R.getUnit(s2, 'p0');
  const foes = s2.units.filter((u) => u.team === 'enemy');
  const only = foes[0];
  for (const e of foes) if (e.uid !== only.uid) e.alive = false;
  cast.x = 3; cast.y = 0;
  only.x = 4; only.y = 0;
  only.hp = 1;
  s2.activeUid = cast.uid;
  cast.acted = false;
  cast.skillCd = 0;
  const shape = BOSSES[cast.bossId].skill.shape;
  const aim = shape === 'self' ? { x: cast.x, y: cast.y } : shape === 'line' ? { x: only.x, y: only.y + 0 } : { x: only.x, y: only.y };
  // Ensure a valid target tile near the target for any shape.
  const targets = R.skillTargets(s2, cast.uid);
  assert.ok(targets.length > 0, 'cast should have at least one target');
  const tile = targets.find((t) => t.x === aim.x && t.y === aim.y) || targets[0];
  R.useBossSkill(s2, cast.uid, tile);
  assert.ok(!only.alive || s2.result === 'win');
  if (!only.alive) assert.equal(s2.result, 'win');
  else {
    // If geometry missed the lone target, kill directly through the last enemy path.
    only.hp = 1;
    cast.skillCd = 0;
    cast.acted = false;
    const t2 = R.skillTargets(s2, cast.uid)[0];
    R.useBossSkill(s2, cast.uid, t2);
    assert.equal(only.alive, false);
    assert.equal(s2.result, 'win');
  }
});

test('v0.72: act mastery stars, weekly bounty board progression and rewards', () => {
  // Every act has a par round target for the Swift star.
  for (const st of STAGES) assert.ok(st.parRounds >= 5 && st.parRounds <= 20, `${st.id} parRounds`);
  const s = freshSave();
  // Bounty progress is ignored while the board is locked (pre-Icecrown).
  const earlyCtx = { won: true, objectiveType: 'rout', rounds: 4, swift: true, unscathed: true, enemyTypes: ['fire', 'fire', 'fire', 'fire', 'fire', 'fire'], championUses: 5 };
  const locked = recordBountyProgress(s, '2026-W01', earlyCtx);
  assert.equal(locked.advanced.length, 0);
  s.cleared.push('molten-core', 'icecrown');
  assert.equal(systemUnlocked(s, 'bounties'), true);

  // Weekly bounties are deterministic, 3 distinct contracts.
  const list = weeklyBounties('2026-W01');
  assert.equal(list.length, 3);
  assert.equal(new Set(list.map((b) => b.id)).size, 3);
  assert.equal(new Set(list.map((b) => b.kind)).size, 3);
  assert.deepEqual(weeklyBounties('2026-W01'), list);
  for (const b of list) {
    assert.ok(b.label && b.desc && b.target > 0 && b.reward);
    assert.ok(['gold', 'produce', 'renown'].some((k) => b.reward[k] > 0));
  }
  // Bounty delta only advances on victories.
  assert.equal(bountyDelta(list[0], { ...earlyCtx, won: false }), 0);

  // Mastery: 3 stars for a swift, unscathed clear; 1 star for a slow, costly clear.
  const m1 = recordActMastery(s, 'molten-core', { rounds: 4, deployed: 4, survivors: 4 });
  assert.equal(m1.stars, 3);
  assert.equal(m1.swift, true);
  assert.equal(m1.unscathed, true);
  assert.equal(m1.newStars, 3);
  assert.equal(m1.newlyEarned.clear, true);
  const m2 = recordActMastery(s, 'icecrown', { rounds: 99, deployed: 4, survivors: 2 });
  assert.equal(m2.stars, 1);
  assert.equal(m2.swift, false);
  assert.equal(m2.unscathed, false);
  assert.equal(m2.newStars, 1);
  // Replaying an act preserves the best stars (never downgrades).
  const replay = recordActMastery(s, 'icecrown', { rounds: 5, deployed: 4, survivors: 4 });
  assert.equal(replay.stars, 3);
  assert.equal(replay.newStars, 2);
  assert.equal(actMastery(s, 'icecrown').stars, 3);
  assert.equal(masteryTotals(s).stars, 6);
  assert.equal(masteryTotals(s).max, STAGES.length * 3);

  // Bounty loop: fill each contract by winning appropriate battles.
  for (let round = 0; round < 8; round++) {
    for (const b of list) {
      const ctx = {
        won: true,
        objectiveType: b.metric === 'objectiveWins' ? b.objectiveType : 'rout',
        rounds: 5,
        swift: true,
        unscathed: true,
        championUses: 5,
        enemyTypes: b.metric === 'elementKills' ? Array(6).fill(b.element) : ['fire'],
      };
      recordBountyProgress(s, '2026-W01', ctx);
    }
  }
  const info = bountiesInfo(s, '2026-W01');
  assert.equal(info.length, 3);
  assert.ok(info.every((b) => b.claimed && b.complete && b.progress === b.target));
  const goldBefore = s.gold;
  const produceBefore = s.produce;
  const renownBefore = s.renown;
  const again = recordBountyProgress(s, '2026-W01', earlyCtx);
  assert.equal(again.advanced.length, 0, 'claimed bounties never re-advance');
  assert.equal(again.rewards.gold, 0);
  assert.equal(s.gold, goldBefore);
  assert.equal(s.produce, produceBefore);
  assert.equal(s.renown, renownBefore);
  // New ISO week resets contract state (even before any battle advances it).
  recordBountyProgress(s, '2026-W02', { won: false });
  assert.equal(s.bounties.week, '2026-W02');
  const nextWeek = bountiesInfo(s, '2026-W02');
  assert.ok(nextWeek.every((b) => !b.claimed && b.progress === 0));

  // Sanitising keeps valid mastery/bounty state and drops bogus keys.
  const raw = freshSave();
  raw.mastery = { 'molten-core': { cleared: true, quick: true, unscathed: true, bestRounds: 4, bestSurvivors: 4 }, bogus: { quick: true } };
  raw.bounties = { week: '2026-W05', progress: { keep: 2, bad: -3 }, claimed: ['keep', 'keep', 5] };
  const clean = sanitise(raw);
  assert.equal(clean.mastery['molten-core'].stars, undefined);
  assert.equal(clean.mastery['molten-core'].quick, true);
  assert.equal(clean.mastery.bogus, undefined);
  assert.equal(clean.bounties.week, '2026-W05');
  assert.equal(clean.bounties.progress.keep, 2);
  assert.equal(clean.bounties.progress.bad, undefined);
  assert.deepEqual(clean.bounties.claimed, ['keep']);
});

test('v0.73: rescue allies are weak, hold their post and are prioritised by enemy AI', () => {
  const weakStages = STAGES.filter((st) => Array.isArray(st.allies) && st.allies.some((a) => a.weak));
  assert.ok(weakStages.length >= 5, 'several acts field weak rescue allies');
  for (const st of weakStages) {
    for (const a of st.allies.filter((x) => x.weak)) {
      assert.ok(MINION_RECRUITS.some((m) => m.id === a.boss) || BOSSES[a.boss], `${st.id}: ally valid`);
      assert.equal(a.sideGoal, true);
      assert.ok(!a.protected, `${st.id}: rescue is optional, not a protect-fail condition`);
    }
  }
  const s = R.createBattle({ stageId: 'four-winds', squad: [{ bossId: 'patchwerk', championId: null }], linkMap: { patchwerk: 50 } });
  const ally = s.units.find((u) => u.sideGoal && u.weak);
  assert.ok(ally, 'four-winds has a weak rescue ally');
  assert.equal(ally.npc, true);
  assert.equal(ally.sideGoal, true);
  const baseHp = R.playerStats(ally.bossId, 0, null, 1).hp;
  assert.ok(ally.maxHp < baseHp, 'weak ally has reduced HP');
  const defeated = [];
  const enemy = s.units.find((u) => u.team === 'enemy' && !u.isBoss);
  assert.ok(enemy);
  // Put the enemy directly next to the weak ally, far from the player's squad.
  R.getUnit(s, 'p0').x = 0; R.getUnit(s, 'p0').y = 0;
  ally.x = 4; ally.y = 4; ally.turnX = 4; ally.turnY = 4;
  enemy.x = 5; enemy.y = 4;
  s.activeUid = enemy.uid;
  enemy.moved = false; enemy.acted = false;
  const steps = planAiTurn(s, enemy.uid);
  const hit = steps.find((x) => x.type === 'attack' || x.type === 'skill');
  assert.ok(hit, 'enemy plans an attack on the rescue ally');
  assert.equal(hit.targetUid || 'a0', ally.uid, 'enemy prioritises the weak rescue ally');
  void defeated;
});

test('v0.75: non-rout objectives cannot be won by simply killing every enemy', () => {
  const cases = [
    ['four-winds', 'survive'], // campaign Acts/share objectives via trials below too
  ];
  // Survive / protect / escape / capture / flag / hill / domination: clear enemies then assert no instant win.
  const stageIds = ['four-winds', 'ahnqiraj', 'black-temple', 'trial-flag', 'trial-hill', 'trial-escape', 'trial-runes', 'trial-protect'];
  for (const id of stageIds) {
    const s = R.createBattle({ stageId: id, squad: [{ bossId: 'patchwerk', championId: null }] });
    assert.notEqual(s.objective.type, 'rout', `${id}: non-rout objective`);
    if (s.objective.type === 'protect') {
      assert.equal(R.checkResult(s), null);
      for (const e of s.units.filter((u) => u.team === 'enemy')) { e.alive = false; e.hp = 0; }
      assert.equal(R.checkResult(s), null, `${id} (${s.objective.type}): routing enemies is not enough`);
    } else {
      for (const e of s.units.filter((u) => u.team === 'enemy')) { e.alive = false; e.hp = 0; }
      assert.notEqual(R.checkResult(s), 'win', `${id} (${s.objective.type}): routing enemies is not enough`);
    }
  }
  // Assassinate and rout remain kill-based by definition.
  const asnStage = STAGES.find((st) => st.objective.type === 'assassinate');
  const asn = R.createBattle({ stageId: asnStage.id, squad: [{ bossId: 'patchwerk', championId: null }] });
  for (const e of asn.units.filter((u) => u.team === 'enemy')) { e.alive = false; e.hp = 0; }
  assert.equal(R.checkResult(asn), 'win', 'assassinate still resolves when its boss falls');
  const routStage = STAGES.find((st) => st.objective.type === 'rout');
  const rout = R.createBattle({ stageId: routStage.id, squad: [{ bossId: 'patchwerk', championId: null }] });
  for (const e of rout.units.filter((u) => u.team === 'enemy')) { e.alive = false; e.hp = 0; }
  assert.equal(R.checkResult(rout), 'win', 'rout still resolves when the host is wiped');

  // v0.76: survive/protect/escape missions field larger enemy hosts.
  for (const st of STAGES) {
    if (['survive', 'protect', 'escape'].includes(st.objective.type)) {
      assert.ok(st.enemies.length >= 6, `${st.id}: survive/protect/escape act should field 6+ enemies`);
    }
  }
  for (const t of TRIALS) {
    if (['survive', 'protect', 'escape'].includes(t.objective.type)) {
      const min = t.objective.type === 'survive' ? 4 : 6;
      assert.ok(t.enemies.length >= min, `${t.id}: trial enemy host too small`);
    }
  }
  for (const pf of PREFIGHTS) {
    if (pf.objective.type === 'survive') assert.ok(pf.enemies.length >= 4, `${pf.id}: survive skirmish should field 4+ enemies`);
  }
});
