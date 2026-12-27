// Balance report: plays AI-vs-AI battles across the campaign and prints the
// result, length and survivors. Not a proof of human difficulty, but it catches
// unwinnable stages and stalemates quickly.
//
// Usage: node scripts/balance.mjs [stageId] [--log]

import { STAGES, BOSSES, CHAMPIONS, STAGE_BY_ID, TYPES } from '../src/data.js';
import { createBattle } from '../src/rules.js';
import { simulateBattle } from '../src/ai.js';

const args = process.argv.slice(2);
const onlyStage = args.find((a) => !a.startsWith('--'));
const showLog = args.includes('--log');

// Typical warband at each act: every boss the player could own by then, capped at 4,
// with champions spread across the squad.
const PROGRESSION = {
  'molten-core': ['patchwerk', 'sindragosa', 'alakir'],
  'icecrown': ['ragnaros', 'patchwerk', 'alakir', 'sindragosa'],
  'black-temple': ['patchwerk', 'ragnaros', 'lichking', 'alakir'],
  'ahnqiraj': ['illidan', 'patchwerk', 'lichking', 'ragnaros'],
  'dragon-soul': ['cthun', 'illidan', 'lichking', 'patchwerk'],
};

function run(stage, bossIds, championIds, links = {}) {
  const squad = bossIds.map((bossId, i) => ({ bossId, championId: championIds[i] || null }));
  const state = createBattle({ stageId: stage.id, squad, linkMap: links });
  simulateBattle(state);
  const survivors = state.units.filter((u) => u.team === 'player' && u.alive).length;
  return { state, result: state.result, rounds: state.round, survivors };
}

const W = (s, n) => String(s).padEnd(n);

console.log('\nCampaign progression (AI plays both sides)');
console.log('-'.repeat(78));
let wins = 0;
for (const stage of STAGES) {
  const ids = PROGRESSION[stage.id];
  const champs = ids.map((_, i) => CHAMPIONS[i % CHAMPIONS.length].id);
  const r = run(stage, ids, champs);
  if (r.result === 'win') wins += 1;
  console.log(`${W('Act ' + stage.index, 7)} ${W(stage.name, 22)} ${W(r.result, 5)} ${W(r.rounds + ' rounds', 10)} ${r.survivors} survivor(s)   [${ids.join(', ')}]`);
  if (showLog && (onlyStage ? stage.id === onlyStage : true)) {
    for (const l of r.state.log) console.log(`      R${l.round}: ${l.text}`);
  }
}
console.log('-'.repeat(78));
console.log(`${wins}/${STAGES.length} acts won by the AI-controlled player with a fresh roster (no Link levels).`);

// Sensitivity: try each ordering of champions for the requested (or first) stage,
// and a few roster variations, to see how much the outcome swings.
const probeStage = STAGE_BY_ID[onlyStage || 'molten-core'] || STAGES[0];
console.log(`\nProbe: ${probeStage.name}`);
if (probeStage.id === 'molten-core') {
  const variants = [
    ['patchwerk', 'sindragosa', 'alakir'],
    ['patchwerk', 'alakir', 'sindragosa'],
    ['alakir', 'sindragosa', 'patchwerk'],
    ['patchwerk', 'sindragosa'],
    ['patchwerk', 'alakir'],
  ];
  for (const ids of variants) {
    for (const champOffset of [0, 1, 2, 3]) {
      const champs = ids.map((_, i) => CHAMPIONS[(i + champOffset) % CHAMPIONS.length].id);
      const r = run(probeStage, ids, champs);
      console.log(`  ${W(ids.join(','), 34)} champs[${champOffset}] -> ${W(r.result, 5)} ${W(r.rounds + 'r', 4)} survivors ${r.survivors}`);
    }
  }
} else {
  const roster = Object.keys(BOSSES).filter((b) => !['flamewaker', 'cultist', 'ghoul'].includes(b));
  // Try the intended squad and a couple of alternatives.
  const ids = PROGRESSION[probeStage.id];
  for (const alt of [ids, [...ids].reverse(), roster.slice(0, 4), roster.slice(-4)]) {
    const champs = alt.map((_, i) => CHAMPIONS[i % CHAMPIONS.length].id);
    const r = run(probeStage, alt, champs);
    console.log(`  ${W(alt.join(','), 52)} -> ${W(r.result, 5)} ${W(r.rounds + 'r', 4)} survivors ${r.survivors}`);
  }
}

// Sanity: every element should appear somewhere on the enemy side of the campaign.
const enemyTypes = new Set(STAGES.flatMap((s) => s.enemies.map((e) => BOSSES[e.boss].type)));
console.log(`\nEnemy elements used: ${[...enemyTypes].map((t) => TYPES[t].name).join(', ')}`);
