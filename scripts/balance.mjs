// Balance report: plays AI-vs-AI battles across the campaign and prints the
// result, length and survivors. Not a proof of human difficulty, but it catches
// unwinnable stages, stalemates and power spikes quickly.
//
// Usage: node scripts/balance.mjs [stageId] [--log]

import { STAGES, BOSSES, CHAMPIONS, STARTER_BOSSES, STAGE_BY_ID, PREFIGHTS, PREFIGHT_BY_ID, TYPES, RELICS } from '../src/data.js';
import { createBattle } from '../src/rules.js';
import { simulateBattle } from '../src/ai.js';

const args = process.argv.slice(2);
const onlyStage = args.find((a) => !a.startsWith('--'));
const showLog = args.includes('--log');

// A sensible warband for each act, in deployment order, using bosses the player
// can own by then. Unknown bosses are skipped and the lineup is topped up with
// the highest-Link bosses available.
const PROGRESSION = {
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

const W = (s, n) => String(s).padEnd(n);
const linkSummary = (links) => Object.entries(links).sort((a, b) => b[1] - a[1]).map(([id, v]) => `${BOSSES[id].name} ${v}`).join(', ');

// Sequential campaign: the AI plays both sides; Link and recruits accumulate
// exactly as they do for a human player (+12 Link per win, reward at Link 10).
function runCampaign() {
  const roster = {};
  for (const id of STARTER_BOSSES) roster[id] = 0;
  const rows = [];
  for (const stage of STAGES) {
    const owned = Object.keys(roster);
    const ids = PROGRESSION[stage.id].filter((id) => owned.includes(id)).slice(0, 4);
    const backups = owned.filter((id) => !ids.includes(id)).sort((a, b) => roster[b] - roster[a]);
    while (ids.length < Math.min(4, owned.length) && backups.length) ids.push(backups.shift());
    const squad = ids.map((bossId, i) => ({ bossId, championId: CHAMPIONS[i % CHAMPIONS.length].id }));
    const state = createBattle({ stageId: stage.id, squad, linkMap: { ...roster } });
    simulateBattle(state);
    const survivors = state.units.filter((u) => u.team === 'player' && u.alive).length;
    rows.push({ stage, ids, result: state.result, rounds: state.round, survivors, state, linksBefore: { ...roster } });
    if (state.result === 'win') {
      for (const id of ids) roster[id] = Math.min(100, roster[id] + 12);
      if (!(stage.reward in roster)) roster[stage.reward] = 10;
    }
  }
  return { rows, roster };
}

console.log('\nSequential campaign — AI plays both sides, Link and recruits accumulate');
console.log('-'.repeat(96));
const camp = runCampaign();
for (const r of camp.rows) {
  console.log(`Act ${r.stage.index}  ${W(r.stage.name, 26)} ${W(r.result, 5)} ${W(r.rounds + 'r', 4)} ${r.survivors} survivor(s)   [${r.ids.join(', ')}]`);
  if (showLog && (!onlyStage || r.stage.id === onlyStage)) {
    const prefix = new Set(r.ids.map((_, i) => `p${i}`));
    for (const l of r.state.log) console.log(`        R${l.round}: ${l.text}`);
  }
}
const wins = camp.rows.filter((r) => r.result === 'win').length;
console.log('-'.repeat(96));
console.log(`${wins}/${STAGES.length} acts won. Roster after the run: ${linkSummary(camp.roster)}`);
const wonRows = camp.rows.filter((r) => r.result === 'win');
const avgRounds = wonRows.length ? (wonRows.reduce((n, r) => n + r.rounds, 0) / wonRows.length).toFixed(1) : '0';
const stomps = wonRows.filter((r) => r.rounds <= 3 && r.survivors >= 4);
const grinds = wonRows.filter((r) => r.rounds >= 12);
console.log(`Pacing: average ${avgRounds} rounds per won act · ${stomps.length} quick stomp${stomps.length === 1 ? '' : 's'} (<=3r, 4+ survivors)${stomps.length ? ` [${stomps.map((r) => `Act ${r.stage.index}`).join(', ')}]` : ''} · ${grinds.length} long grind${grinds.length === 1 ? '' : 's'} (>=12r)${grinds.length ? ` [${grinds.map((r) => `Act ${r.stage.index}`).join(', ')}]` : ''}`);

// Pre-fight skirmish report with the roster / Link expected before each act boss.
console.log('\nPre-fight skirmishes — every skirmish must be winnable with intended progression');
console.log('-'.repeat(96));
let pfWins = 0;
const pfFails = [];
for (const pf of PREFIGHTS) {
  const actRow = camp.rows.find((r) => r.stage.id === pf.actId);
  const owned = actRow ? Object.keys(actRow.linksBefore) : [...STARTER_BOSSES];
  const roster = actRow ? { ...actRow.linksBefore } : Object.fromEntries(STARTER_BOSSES.map((id) => [id, 0]));
  const prog = PROGRESSION[pf.actId] || [];
  const ids = prog.filter((id) => owned.includes(id)).slice(0, 4);
  const backups = owned.filter((id) => !ids.includes(id)).sort((a, b) => roster[b] - roster[a]);
  while (ids.length < Math.min(4, owned.length) && backups.length) ids.push(backups.shift());
  const squad = ids.map((bossId, i) => ({ bossId, championId: CHAMPIONS[i % CHAMPIONS.length].id }));
  const state = createBattle({ stageId: pf.id, squad, linkMap: { ...roster } });
  simulateBattle(state);
  const ok = state.result === 'win';
  if (ok) pfWins++;
  else pfFails.push({ pf, state });
  if (!ok || showLog) {
    const survivors = state.units.filter((u) => u.team === 'player' && u.alive).length;
    console.log(`${W(pf.id, 26)} ${W(state.result, 5)} ${W(state.round + 'r', 4)} ${survivors} survivor(s)  [${ids.join(', ')}]`);
  }
}
console.log('-'.repeat(96));
console.log(`${pfWins}/${PREFIGHTS.length} skirmishes won.${pfFails.length ? ` FAILED: ${pfFails.map((f) => f.pf.id).join(', ')}` : ' All pre-fight skirmishes are winnable.'}`);

// Fresh-roster probe: the same acts, but every act starts from Link 0 with no
// prior recruits (the previous act's reward is available). Shows how much Link matters.
console.log('\nEach act with a fresh roster (no Link levels, only bosses owned by then)');
console.log('-'.repeat(96));
for (const stage of STAGES) {
  const r = camp.rows.find((x) => x.stage.id === stage.id);
  const ids = PROGRESSION[stage.id];
  const squad = ids.map((bossId, i) => ({ bossId, championId: CHAMPIONS[i % CHAMPIONS.length].id }));
  const state = createBattle({ stageId: stage.id, squad, linkMap: {} });
  simulateBattle(state);
  const survivors = state.units.filter((u) => u.team === 'player' && u.alive).length;
  console.log(`Act ${stage.index}  ${W(stage.name, 26)} ${W(state.result, 5)} ${W(state.round + 'r', 4)} ${survivors} survivor(s)   [${ids.join(', ')}]`);
  void r;
}

// Sensitivity probe for a single act: try several boss orderings and champion rotations.
const probeStage = STAGE_BY_ID[onlyStage || 'molten-core'] || STAGES[0];
console.log(`\nProbe: ${probeStage.name} (champion rotations × squad orderings, fresh links)`);
{
  const base = PROGRESSION[probeStage.id];
  const variants = [base, [...base].reverse()];
  const owned = [...STARTER_BOSSES];
  for (const s of STAGES) { if (PROGRESSION[s.id]) for (const id of PROGRESSION[s.id]) if (!owned.includes(id)) owned.push(id); if (!owned.includes(s.reward)) owned.push(s.reward); }
  const extra = owned.filter((id) => !base.includes(id)).slice(0, 3);
  if (extra.length) variants.push([...base.slice(0, Math.max(1, 4 - extra.length)), ...extra.slice(0, 4 - 1)].slice(0, 4));
  for (const ids of variants) {
    const outcomes = [];
    for (let off = 0; off < CHAMPIONS.length; off++) {
      const squad = ids.map((bossId, i) => ({ bossId, championId: CHAMPIONS[(i + off) % CHAMPIONS.length].id }));
      const state = createBattle({ stageId: probeStage.id, squad, linkMap: {} });
      simulateBattle(state);
      outcomes.push(`${state.result}/${state.round}r/${state.units.filter((u) => u.team === 'player' && u.alive).length}s`);
    }
    console.log(`  ${W(ids.join(','), 50)} ${outcomes.filter((o) => o.startsWith('win')).length}/${CHAMPIONS.length} wins  [${outcomes.join(' ')}]`);
  }
}

// Gear-aware probe: endgame warband with full relics, held items, upgrades and ranks.
console.log('\nGear-aware probe — endgame loadout (full relics, items, Lv 10, upgrades 3/3/3)');
console.log('-'.repeat(96));
{
  const relicIds = RELICS.map((r) => r.id);
  const itemIds = ['guard', 'potion', 'lifedew', 'revive'];
  const probeActs = [STAGES[0], STAGES[7], STAGES[13], STAGES[20], STAGES[STAGES.length - 1]];
  let gearWins = 0;
  for (const stage of probeActs) {
    const base = PROGRESSION[stage.id];
    const linkMap = Object.fromEntries(base.map((id) => [id, 100]));
    const levels = Object.fromEntries(base.map((id) => [id, 10]));
    const championRanks = Object.fromEntries(CHAMPIONS.map((c) => [c.id, 3]));
    const squad = base.map((bossId, i) => ({
      bossId, championId: CHAMPIONS[i % CHAMPIONS.length].id,
      relicId: relicIds[(i + (stage.index || 0)) % relicIds.length],
      itemId: itemIds[i % itemIds.length],
    }));
    const state = createBattle({
      stageId: stage.id, squad, linkMap, levels, championRanks,
      upgrades: { forge: 3, bastion: 3, shrine: 3 },
    });
    simulateBattle(state);
    const survivors = state.units.filter((u) => u.team === 'player' && u.alive).length;
    if (state.result === 'win') gearWins++;
    console.log(`Act ${String(stage.index).padStart(2)}  ${W(stage.name, 26)} ${W(state.result, 5)} ${W(state.round + 'r', 4)} ${survivors} survivor(s)`);
  }
  console.log(`Gear-aware probe: ${gearWins}/${probeActs.length} probed acts won.`);
}

// Sanity: every element should appear somewhere on the enemy side of the campaign.
const enemyTypes = new Set(STAGES.flatMap((s) => s.enemies.map((e) => BOSSES[e.boss].type)));
console.log(`\nEnemy elements used: ${[...enemyTypes].map((t) => TYPES[t].name).join(', ')}`);
