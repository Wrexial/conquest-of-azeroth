// Application shell: hash-routed screens (war map -> warband picker -> battle),
// DOM rendering for the sidebar/action bar, and glue between the pure rules
// engine, the AI and the canvas presentation layer.

import {
  STAGES, STAGE_BY_ID, BOSSES, CHAMPIONS, CHAMPION_BY_ID, TYPES, TYPE_ORDER, typeMult,
  SQUAD_CAP, objectiveText, objectiveShort, effectivenessLabel, STATUS_LABELS, STATUS_INFO,
  DIFFICULTIES, difficultyDef, RELIC_BY_ID, ASCENSION, LINK_MAX, BUILDINGS, STARTER_BOSSES,
  TRIALS, TRIAL_BY_ID, TRIAL_REWARDS,
  MAX_LEVEL, LEVEL_STATS, FARM_PLOTS_MAX, PRODUCE_PER_PLOT, PRODUCE_BUY_COST, TRAIN_COST, TRAIN_XP,
  EVOLUTION, PERFECT_LINK, ITEMS, ITEM_BY_ID, MINION_RECRUIT_LINK, MINION_RECRUITS,
  ENERGY_MAX, ENERGY_BATTLE_COST, REST_COST, REST_AMOUNT,
  REALM_FACILITIES, PREFIGHT_BY_ID, prefightsForAct,
  NG_PLUS_AFFIXES, NG_PLUS_AFFIX_BY_ID, HP_MULT, GAME_VERSION,
} from './data.js';
import * as R from './rules.js';
import * as AI from './ai.js';
import { BattleView } from './battleView.js';
import { portraitUrl, preloadPortraits } from './portraits.js';
import * as Save from './save.js';
import { dailyChallenge, todayKey } from './daily.js';
import { GAUNTLET_ID, GAUNTLET_STAGE, GAUNTLET_UNLOCK_STAGE, gauntletWave } from './gauntlet.js';
import { BOSSRUSH_ID, BOSSRUSH_STAGE, BOSSRUSH_UNLOCK_STAGE, BOSSRUSH_TOTAL } from './bossrush.js';
import { WORLDBOSS_ID, WORLDBOSS_STAGE, WORLDBOSS_UNLOCK_STAGE } from './worldboss.js';
import { playSfx, setSoundEnabled } from './audio.js';

// ---------------------------------------------------------------------------
// Tiny helpers
// ---------------------------------------------------------------------------
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const typeChip = (t) => `<span class="chip" style="--tc:${TYPES[t].color}"><i></i>${TYPES[t].name}</span>`;
// Circular unit token: the boss's portrait inside a ring tinted by its element.
const medallion = (bossId, cls = '', ascended = false) => {
  const b = BOSSES[bossId];
  return `<span class="medallion ${cls}${ascended ? ' ascended' : ''}" style="--tc:${TYPES[b.type].color}"><img src="${portraitUrl(bossId)}" alt="" draggable="false" decoding="async"></span>`;
};

// ---------------------------------------------------------------------------
// App state
// ---------------------------------------------------------------------------
const app = {
  save: Save.loadSave(),
  stageId: null,
  squadStageId: null,
  squad: [],          // [{ bossId, championId }] in deployment order
  battle: null,
  ui: null,
  view: null,
  battleEls: null,
  teardown: null,
  challengesTab: 'daily',
  townBuilding: null,
};

// ---------------------------------------------------------------------------
// Modal (help)
// ---------------------------------------------------------------------------
function closeModal() {
  const modal = $('#modal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.innerHTML = '';
}

// Training Grounds and Champions Hall are dedicated town pages.
function trainRowsHtml(save) {
  return Save.rosterIds(save).map((id) => {
    const b = BOSSES[id];
    const info = Save.xpInfo(save, id);
    const canTrain = (save.produce || 0) >= TRAIN_COST && !info.maxed;
    const bonus = `+${(info.level - 1) * LEVEL_STATS.hp} HP / +${(info.level - 1) * LEVEL_STATS.atk} ATK from levels`;
    const energy = Save.energyOf(save, id);
    const canRest = energy < ENERGY_MAX && (save.gold || 0) >= REST_COST;
    return `<li class="train-row" style="--tc:${TYPES[b.type].color}">
      ${medallion(id, 'sm')}
      <div class="train-body">
        <b>${esc(b.name)}</b> <span class="lvl-tag">Lv ${info.level}</span> <span class="energy-tag${energy <= 0 ? ' empty' : ''}">⚡ ${energy}/${ENERGY_MAX}</span>
        ${xpBar(info)}
        <span class="muted small">${info.maxed ? 'Max level' : `XP ${info.xp} / ${info.next}`} · ${bonus}</span>
      </div>
      <div class="train-actions">
        <button class="btn small" type="button" data-train="${id}"${canTrain ? '' : ' disabled'}>Train · ${TRAIN_COST} Produce (+${TRAIN_XP} XP)</button>
        <button class="btn small" type="button" data-rest="${id}"${canRest ? '' : ' disabled'}>Rest · ${REST_COST} Gold (+${REST_AMOUNT} Energy)</button>
      </div>
    </li>`;
  }).join('');
}

function championRowsHtml(save) {
  return CHAMPIONS.map((c) => {
    const info = Save.championRankInfo(save, c.id);
    return `<li class="champ-rank-row" style="--tc:${TYPES[c.type].color}">
      <span class="champ-mark">✦</span>
      <div class="train-body">
        <b>${esc(c.name)}</b> <span class="lvl-tag">Rank ${info.rank}</span>
        ${xpBar({ xp: info.xp, pct: info.pct, next: info.next })}
        <span class="muted small">${info.maxed ? 'Max rank' : `XP ${info.xp} / ${info.next}`} · ${esc(c.skill.name)} · +${info.bonusPct}% HP/ATK to paired boss</span>
      </div>
      <span class="muted small">${esc(TYPES[c.type].name)} affinity</span>
    </li>`;
  }).join('');
}

function showTraining(preserveScroll = false) {
  const screen = $('#screen');
  if (!screen) return null;
  const prevY = window.scrollY;
  const save = app.save;
  const rosterIds = Save.rosterIds(save);
  screen.innerHTML = `
  <section class="screen page-screen training-page">
    <div class="page-head">
      <div>
        <p class="kicker">Town building</p>
        <h1>Training Grounds</h1>
        <p class="lede">Spend Produce to train bosses (+${TRAIN_XP} XP each; +${LEVEL_STATS.hp} HP / +${LEVEL_STATS.atk} ATK per level, max Lv ${MAX_LEVEL}) and Gold to rest for +${REST_AMOUNT} Energy.</p>
      </div>
      <a class="btn ghost small" href="#/town">← Town</a>
    </div>
    <div class="market-res warband-res">
      <span class="gold-tag">Gold ${save.gold || 0}</span>
      <span class="produce-tag">Produce ${save.produce || 0}</span>
      <span class="muted small">Train costs ${TRAIN_COST} Produce · Rest costs ${REST_COST} Gold</span>
    </div>
    <div class="page-card warband-section">
      <h3>Boss conditioning <span class="muted small">— ${rosterIds.length} bosses in your warband</span></h3>
      <ul class="train-list">${trainRowsHtml(save)}</ul>
    </div>
  </section>`;
  window.scrollTo(0, preserveScroll ? prevY : 0);
  const root = screen.querySelector('.training-page');
  if (root) {
    root.querySelectorAll('[data-train]').forEach((btn) => {
      btn.addEventListener('click', () => { if (Save.trainBoss(app.save, btn.dataset.train)) showTraining(true); });
    });
    root.querySelectorAll('[data-rest]').forEach((btn) => {
      btn.addEventListener('click', () => { if (Save.restBoss(app.save, btn.dataset.rest)) showTraining(true); });
    });
  }
  return null;
}

function showChampions() {
  const screen = $('#screen');
  if (!screen) return null;
  const save = app.save;
  screen.innerHTML = `
  <section class="screen page-screen champions-page">
    <div class="page-head">
      <div>
        <p class="kicker">Town building</p>
        <h1>Champions Hall</h1>
        <p class="lede">${CHAMPIONS.length} champions cover all seven elements. Battle XP raises ranks 1–5; each rank above 1 gives their paired boss +2% HP/ATK, and a same-element pairing forms a Perfect Link.</p>
      </div>
      <a class="btn ghost small" href="#/town">← Town</a>
    </div>
    <div class="page-card warband-section">
      <h3>Champion roster <span class="muted small">— ranks, XP bars and element affinities</span></h3>
      <ul class="champ-rank-list">${championRowsHtml(save)}</ul>
    </div>
  </section>`;
  window.scrollTo(0, 0);
  return null;
}

function showMarket() {
  const screen = $('#screen');
  if (!screen) return null;
  const prevY = window.scrollY;
  const save = app.save;
  const plots = save.farm || 0;
  const cost = Save.farmCost(save);
  const canFarm = cost !== null && (save.gold || 0) >= cost;
  const canProduce = (save.gold || 0) >= PRODUCE_BUY_COST;
  const pips = Array.from({ length: FARM_PLOTS_MAX }, (_, i) => `<span class="pip ${i < plots ? 'on' : ''}"></span>`).join('');
  const recruitRows = Save.minionRecruitInfo(save).map((r) => {
    const b = BOSSES[r.id];
    const stageName = STAGE_BY_ID[r.unlockedBy] ? STAGE_BY_ID[r.unlockedBy].name : r.unlockedBy;
    const label = r.owned ? 'Bound' : !r.unlocked ? `Clear ${esc(stageName)}` : `Recruit · ${r.cost} Gold`;
    const disabled = r.owned || !r.unlocked || !r.affordable;
    return `<li class="recruit-row" style="--tc:${TYPES[b.type].color}">
      ${medallion(r.id, 'sm')}
      <div class="recruit-body">
        <b>${esc(b.name)}</b> <span class="muted small">${esc(b.epithet)}</span>
        <div class="row-gap">${typeChip(b.type)}<span class="muted small">Link ${MINION_RECRUIT_LINK}% if hired</span></div>
        <span class="muted small">${esc(b.skill.name)} — ${esc(b.skill.desc)}</span>
      </div>
      <button class="btn small" type="button" data-recruit="${r.id}"${disabled ? ' disabled' : ''}>${label}</button>
    </li>`;
  }).join('');
  const itemRows = ITEMS.map((it) => {
    const stock = Save.itemStock(save, it.id);
    const afford = (save.gold || 0) >= it.cost;
    return `<li class="shop-row">
      <div class="shop-body"><b>${esc(it.name)}</b> <span class="muted small">×${stock} owned</span><p class="muted small">${esc(it.desc)}</p></div>
      <button class="btn small" type="button" data-buy-item="${it.id}"${afford ? '' : ' disabled'}>Buy · ${it.cost} Gold</button>
    </li>`;
  }).join('');
  screen.innerHTML = `
  <section class="screen page-screen market-page">
    <div class="page-head">
      <div>
        <p class="kicker">Your realm</p>
        <h1>Market</h1>
        <p class="lede">Spend Gold on farm plots, held items and minion contracts. Train and rest your bosses at the Training Grounds.</p>
      </div>
      <div class="page-head-actions">
        <a class="btn ghost small" href="#/town">← Town</a>
      </div>
    </div>
    <div class="page-card market-card">
    <div class="market-res">
      <span class="gold-tag">Gold ${save.gold || 0}</span>
      <span class="produce-tag">Produce ${save.produce || 0}</span>
      <span class="b-pips" aria-label="Farm plots ${plots} of ${FARM_PLOTS_MAX}">${pips}</span>
    </div>
    <h3>Farmstead</h3>
    <p class="muted small">Every farm plot grows ${PRODUCE_PER_PLOT} Produce after each campaign or trial victory. Expand with Gold, or buy Produce directly.</p>
    <div class="market-actions">
      <button class="btn small" type="button" data-buy-farm${canFarm ? '' : ' disabled'}>${cost === null ? 'Farm fully built' : `Buy farm plot · ${cost} Gold`}</button>
      <button class="btn small" type="button" data-buy-produce${canProduce ? '' : ' disabled'}>Buy 1 Produce · ${PRODUCE_BUY_COST} Gold</button>
      <span class="muted small">${plots} plot${plots === 1 ? '' : 's'} · +${plots * PRODUCE_PER_PLOT} Produce per win</span>
    </div>
    <h3>Items <span class="muted small">— held items, equipped per boss on the warband picker, consumed when a battle starts</span></h3>
    <ul class="shop-list">${itemRows}</ul>
    <h3>Recruit minions <span class="muted small">— clear the act they appear in, then hire them with Gold</span></h3>
    <ul class="recruit-list">${recruitRows}</ul>
    <div class="help-footer"><span class="muted small">Battles also grant XP and Gold to every boss and champion that fought. Manage training at the Training Grounds and Champion Ranks at the Champions Hall.</span></div>

    </div>
  </section>`;
  window.scrollTo(0, prevY);
  const root = screen.querySelector('.market-page');
  if (!root) return null;
  const rerender = () => showMarket();
  const farmBtn = $('[data-buy-farm]', root);
  if (farmBtn) farmBtn.addEventListener('click', () => { if (Save.buyFarmPlot(app.save)) rerender(); });
  const produceBtn = $('[data-buy-produce]', root);
  if (produceBtn) produceBtn.addEventListener('click', () => { if (Save.buyProduce(app.save)) rerender(); });
  root.querySelectorAll('[data-buy-item]').forEach((btn) => {
    btn.addEventListener('click', () => { if (Save.buyItem(app.save, btn.dataset.buyItem)) rerender(); });
  });
  root.querySelectorAll('[data-recruit]').forEach((btn) => {
    btn.addEventListener('click', () => { if (Save.recruitMinion(app.save, btn.dataset.recruit)) rerender(); });
  });
  return null;
}

function helpBodyHtml() {
  const save = app.save;
  const rows = TYPE_ORDER.map((t) => {
    const tt = TYPES[t];
    return `<tr><td>${typeChip(t)}</td><td>beats ${typeChip(tt.beats)} <span class="eff-up">+35%</span></td><td>weak to ${typeChip(tt.losesTo)} <span class="eff-down">−25%</span></td></tr>`;
  }).join('');
  const activeSlot = Save.activeSlot();
  const slotButtons = Array.from({ length: Save.SAVE_SLOTS }, (_, i) => {
    const info = Save.slotInfo(i);
    const detail = info.started ? `${info.cleared}/${STAGES.length} acts · ${info.renown} Renown` : 'empty';
    return `<button type="button" class="seg-btn ${i === activeSlot ? 'active' : ''}" data-slot="${i}" aria-pressed="${i === activeSlot}"${i === activeSlot ? ' disabled' : ''}>Slot ${i + 1} <span class="slot-detail">${esc(detail)}</span></button>`;
  }).join('');
  return `
    <ol class="help-steps">
      <li><b>Start in Town.</b> The town map is your home base: the big central <b>War Table</b> continues your current mission, and every other building opens a system — upgrades, shop, farm, warband, challenges, codex, chronicle and medals.</li>
      <li><b>Pick a warband.</b> Choose up to ${SQUAD_CAP} bosses and pair each with a champion. A champion can only ride one boss per battle.</li>
      <li><b>Read the matchups.</b> Every element beats one other (+35% damage) and is weak to one (−25%). Hover an enemy on the field to inspect it.</li>
      <li><b>Take your turn.</b> Units act in Speed order. On its turn each unit may <b>move once and act once</b>, in either order: a basic attack, its Boss Skill (on a cooldown), or its champion's one-use skill. Changed your mind about a move? <b>↩ Undo</b> takes it back any time before you act.</li>
      <li><b>Win the fight.</b> Every act has two <b>pre-fight skirmishes</b> against new commanders before its act boss — clear both to unlock the boss battle. Most acts are won by routing every enemy; the finale is won by slaying Deathwing — but the Destroyer rises once more as the <b>Worldbreaker</b> when first defeated, with renewed strength and two summoned Flamewakers. Finish both phases to win. Some acts ask you to <b>survive</b> a set number of rounds or <b>charge binding runes</b> — each rune a player unit holds at the end of a round adds 1 charge, and an enemy standing on it blocks it. Side <b>Trials</b> add six special objectives: <b>capture the flag</b> (seize the enemy banner and carry it home — if the carrier falls, the banner returns), <b>king of the hill</b> (hold the central dais at round end; first side to 6 points wins), <b>survive</b> (hold out against waves), <b>escape</b> (get every surviving boss onto a gate tile), <b>protect</b> (keep the marked AI ally alive for the required rounds) and <b>bind runes</b> (hold rune tiles until enough charge is stored). If your whole warband falls, the act is lost.</li>
      <li><b>Grow stronger.</b> Each victory raises the Link of every boss that fought (+${Save.LINK_PER_WIN}%, up to 100%). More Link means more HP and ATK; at <b>Link 100</b> a boss <b>ascends</b> (+10% HP/ATK, +15% Boss Skill power, −1 Boss Skill cooldown) and gains a gold medallion. Defeated bosses join your roster.</li>
      <li><b>Equip relics.</b> Clearing an act unlocks its relic on the warband picker. Equip one relic per boss (each relic can ride only one boss at a time) — relics add stats, cut a Boss Skill cooldown or add a passive effect.</li>
      <li><b>Farm &amp; train.</b> Victories also pay <b>Gold</b> and grant <b>XP</b> to every boss that fought; each level (max ${MAX_LEVEL}) adds +${LEVEL_STATS.hp} HP and +${LEVEL_STATS.atk} ATK. Open the <b>Training Grounds</b> from Town to spend Produce on boss XP or Gold to Rest for Energy; open the <b>Bazaar</b> (Market) from Town to buy farm plots with Gold (each plot yields ${PRODUCE_PER_PLOT} Produce after every campaign or trial victory), buy Produce directly, and buy held items (Potion, Guard Charm, Omni Booster — equip one per boss on the warband picker; consumed when a battle starts).</li>
      <li><b>Evolution &amp; Perfect Link.</b> At <b>Link 50</b> a boss <b>evolves</b> (+8% HP/ATK) until it ascends at Link 100. Pairing a champion with a boss of the <b>same element</b> forms a <b>Perfect Link</b>, granting +${PERFECT_LINK.linkBonus} extra Link per victory. Each champion also has a <b>perfect boss</b> (Kaelen→Ragnaros, Brenna→Patchwerk, Sable→Al'Akir, Oren→Sindragosa, Mira→Xavius, Vexis→Illidan): pairing them at Link 100 evolves the champion's skill too. Champions earn battle XP and grow from <b>Rank 1 to 5</b> (0/20/50/90/140 XP) in the <b>Champions Hall</b>; every rank above 1 gives their paired boss +2% HP and ATK. Cleared acts also let you <b>recruit their lesser minions</b> (Flamewaker, Ghoul, Cultist, Stormcaller, Blackwing Whelp, Scarlet Crusader, Nerubian Ambusher, Mana Wyrm, Abomination, Frost Wyrm, Val'kyr, Felguard) in Market for Gold — or for free by defeating a minion marked <b>RECRUIT</b> in its act.</li>
      <li><b>Upgrade the realm.</b> Victories also earn <b>Renown</b> (more for a first clear and on Heroic). Spend it on your town map's upgrades (Town in the top bar): the <b>Forge</b> (+1 ATK/level to all your bosses), the <b>Bastion</b> (+4 max HP/level) and the <b>Shrine</b> (+2 Link per victory/level). Each cleared act also lets you commission one <b>Kingdom facility</b> in the town's Realm Courtyard: <b>Bank</b> (+3 Gold per victory), <b>Granary</b> (+1 Produce), <b>Dojo</b> (+2 XP per participating boss) or <b>Shrine</b> (+1 Link per participating boss).</li>
      <li><b>Daily Trial.</b> Every day the war map offers a fresh deterministic challenge: a fixed map, four bosses at Link 80 and a fixed champion pair-up. The first daily win each day awards +2 Renown. Your relics and realm upgrades still apply.</li>
      <li><b>Endless Gauntlet.</b> After clearing Act 3, enter the Maelstrom Arena to fight endless escalating waves. Each cleared wave pays Gold and XP (plus Produce from farm plots); beating your best wave record adds +2 Renown. The run ends when your warband falls.</li>
      <li><b>Boss Rush.</b> After clearing The Dragon Soul, enter the Boss Rush: every act master returns one after another in a single battle with no healing between bosses. Each defeated boss pays Gold and XP; clearing all ${BOSSRUSH_TOTAL} awards +5 Renown.</li>
      <li><b>World Boss.</b> After clearing The Emerald Nightmare, the <b>Fel Reaver</b> — a single towering colossus with no escort — stalks the Challenges page. It has enormous HP and a fiery aura that burns everything nearby; bring Storm counters and a warband built for a long solo duel. First kill pays +6 Renown, a replay pays a smaller reward, and your fastest clear is recorded.</li>
      <li><b>Energy.</b> Every boss has ${ENERGY_MAX} Energy and spends ${ENERGY_BATTLE_COST} to deploy in a campaign, trial or gauntlet battle. Benched bosses recover 1 Energy after a victory; bosses at 0 cannot be deployed until they rest — Rest at the Training Grounds costs ${REST_COST} Gold for +${REST_AMOUNT} Energy.</li>
      <li><b>Set the difficulty.</b> On the war map you can switch between <b>Normal</b> and <b>Heroic</b> (enemies +15% HP and ATK). The choice is remembered in your save. Some acts also have battlefield events: lava eruptions reshape the ground, and Yogg-Saron's whispers can silence everyone for a round. Once all ${STAGES.length} acts are cleared you can begin <b>New Game+</b>: the acts lock again, enemies gain +15% power per NG+ level, and you keep every boss, Link, level, relic, upgrade and resource. NG+ also unlocks enemy affixes: <b>NG+1 Swift</b> (+1 Move), <b>NG+2 Warded</b> (+3 DEF), <b>NG+3 Vampiric</b> (15% attack lifesteal) and <b>NG+5 Frenzied</b> (+10% ATK).</li>
    </ol>
    <h3>The element cycle</h3>
    <table class="type-table"><thead><tr><th>Element</th><th>Strong against</th><th>Weak against</th></tr></thead><tbody>${rows}</tbody></table>
    <h3>Terrain</h3>
    <ul class="help-list">
      <li><b>Lava</b> — costs 2 movement to enter. Ends your turn at 5 damage… unless you are Fire, which heals 3 instead. Fire bosses love it here.</li>
      <li><b>Water</b> — impassable to units and knockback, but ranged attacks, beams, blasts and cones fly straight across it.</li>
      <li><b>High ground</b> — a raised dais. Units standing on it deal <b>+25%</b> damage (previews include it).</li>
      <li><b>Cracked walls</b> — destructible pillars (20 HP). They block movement and line of sight until you break them with a basic attack or a skill blast.</li>
      <li><b>Rubble</b> — costs 2 movement to enter.</li>
      <li><b>Walls</b> — block movement and line of sight for ranged attacks, beams and blasts.</li>
    </ul>
    <h3>Boss Skill shapes</h3>
    <ul class="help-list">
      <li><b>Single / Burst</b> — one enemy, or a plus-shaped blast centred on any tile in range.</li>
      <li><b>Line / Cone</b> — a piercing beam, or a fan one tile wide that widens to three tiles. Walls stop both.</li>
      <li><b>Self</b> — an aura around the caster. Some skills also <b>knock enemies back</b> or <b>drag them closer</b>, and <b>drain</b> part of the damage dealt as healing.</li>
    </ul>
    <h3>Statuses</h3>
    <ul class="help-list">
      <li><b>Slowed</b> — −2 movement on the unit's next turn.</li>
      <li><b>Burning</b> — takes damage at the end of each of its own turns. Fire bosses cannot burn.</li>
      <li><b>Silenced</b> — cannot use Boss Skills or Champion Skills.</li>
      <li><b>Rooted</b> — cannot move on its next turn (still acts normally).</li>
      <li><b>Vulnerable</b> — takes +25% damage from everything.</li>
      <li><b>Shield</b> — absorbs damage before HP. Lasts until broken.</li>
      <li><b>Rally / Windstep</b> — +30% ATK for two turns / +2 movement for one turn. <b>Mend</b> heals and cleanses Slowed, Burning, Silenced and Vulnerable.</li>
    </ul>
    <p class="muted small">Enemy elites can carry champions too — later acts and skirmishes field foes with Rally, Bulwark, Mend, Void Pull or Fel Brand. Silence them (or kill them first) to stop it. Some acts also send <b>reinforcement waves</b> at the start of later rounds.</p>
    <h3>Controls</h3>
    <ul class="help-list">
      <li>Click a blue tile to move, click an enemy in range to attack, or use the action bar under the board. In Attack mode, cracked walls in range are also valid targets.</li>
      <li><b>Keyboard:</b> arrow keys move a gold cursor (and inspect/preview on that tile), <b>Enter</b> confirms, <b>A</b> attack, <b>S</b> Boss Skill, <b>C</b> champion skill, <b>U</b> undo move, <b>E</b> end turn, <b>T</b> toggles the enemy Threat overlay.</li>
      <li><b>Esc</b> or right-click cancels targeting. Hover any unit to inspect it; the sidebar shows turn order and the battle log.</li>
      <li><b>Speed</b> (top right of the battle) makes enemy turns and animations 2.5× faster. Your preference is remembered. <b>Threat</b> (next to it) overlays every tile the enemy could hit next turn. <b>Sound</b> toggles original synthesized battle effects (off by default, remembered in the save).</li>
    </ul>
    <h3>Save data</h3>
    <div class="slot-row">
      <span class="muted small">Save slot</span>
      <div class="seg slot-seg" role="group" aria-label="Save slots">${slotButtons}</div>
    </div>
    <div class="save-io">
      <div class="save-io-actions">
        <button class="btn small" type="button" id="help-export">Export progress</button>
        <button class="btn small" type="button" id="help-import">Import progress</button>
      </div>
      <textarea id="save-io-text" rows="3" spellcheck="false" placeholder="Press Export to copy your save here, or paste a save and press Import."></textarea>
      <p class="muted small" id="save-io-msg"></p>
    </div>
    <div class="help-footer">
      <button class="btn danger" type="button" id="help-reset">Erase this slot</button>
      <span class="muted small">Progress is stored in this browser only. Each slot has its own bosses, Link, Renown, relics and upgrades. For testing, open the console and run <b>__conquestReset()</b> (active slot) or <b>__conquestResetAll()</b>. Medals on the war map track permanent milestones and survive New Game+.</span>
    </div>`;
}

function bindHelpActions(root) {
  const saveIoText = $('#save-io-text', root);
  const saveIoMsg = $('#save-io-msg', root);
  const exportBtn = $('#help-export', root);
  const importBtn = $('#help-import', root);
  const leaveHelp = () => {
    closeModal();
    app.squad = [];
    app.squadStageId = null;
    app.battle = null;
    navigate('#/map');
  };
  root.querySelectorAll('[data-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = Number(btn.dataset.slot);
      if (slot === Save.activeSlot() || !Save.setActiveSlot(slot)) return;
      app.save = Save.loadSave(slot);
      leaveHelp();
    });
  });
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      if (saveIoText) {
        saveIoText.value = Save.exportSaveText(app.save);
        saveIoText.focus();
        saveIoText.select();
      }
      if (saveIoMsg) saveIoMsg.textContent = 'Save text ready — copy it somewhere safe.';
    });
  }
  if (importBtn) {
    importBtn.addEventListener('click', () => {
      const next = Save.importSaveText(saveIoText ? saveIoText.value : '');
      if (!next) {
        if (saveIoMsg) saveIoMsg.textContent = 'That text is not a valid conquest save.';
        return;
      }
      app.save = next;
      Save.persistSave(app.save);
      leaveHelp();
    });
  }
  const resetBtn = $('#help-reset', root);
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (!window.confirm(`Erase progress in Save Slot ${Save.activeSlot() + 1} and start over?`)) return;
      Save.resetSave();
      app.save = Save.freshSave();
      leaveHelp();
    });
  }
}

// Battle auto-help still uses the modal so it overlays the fight without losing it.
function openHelp() {
  const modal = $('#modal');
  if (!modal) return;
  modal.innerHTML = `
  <div class="modal-card help-modal-card" role="dialog" aria-modal="true" aria-label="How to play">
    <button class="modal-x" type="button" data-close-modal aria-label="Close">✕</button>
    <h2>How to play</h2>
    ${helpBodyHtml()}
  </div>`;
  modal.classList.add('open');
  bindHelpActions(modal);
}

function showHelp() {
  const screen = $('#screen');
  if (!screen) return null;
  screen.innerHTML = `
  <section class="screen page-screen help-page">
    <div class="page-head">
      <div>
        <p class="kicker">Field manual</p>
        <h1>How to play</h1>
        <p class="lede">Everything you need to know about battles, growth, the realm and your save.</p>
      </div>
      <a class="btn ghost small" href="#/town">← Town</a>
    </div>
    <div class="help-card">${helpBodyHtml()}</div>
  </section>`;
  window.scrollTo(0, 0);
  bindHelpActions(screen.querySelector('.help-page'));
  return null;
}

// ---------------------------------------------------------------------------
// Story prologues & Chronicle
// ---------------------------------------------------------------------------
function storyLinesHtml(stage) {
  return (stage.story || []).map((line) => {
    const sp = line.speaker ? BOSSES[line.speaker] : null;
    return `<div class="story-line${sp ? '' : ' narr'}">
      ${sp ? medallion(line.speaker, 'sm') : '<span class="story-mark">✦</span>'}
      <div class="story-body"><b>${sp ? esc(sp.name) : 'Chronicle'}</b><p>${esc(line.text)}</p></div>
    </div>`;
  }).join('');
}

function showChronicle() {
  const screen = $('#screen');
  if (!screen) return null;
  const save = app.save;
  const cards = STAGES.map((stage) => {
    const unlocked = Save.isActUnlocked(save, stage.id) || Save.isStageCleared(save, stage.id);
    const cleared = Save.isStageCleared(save, stage.id);
    const prev = STAGES[stage.index - 2];
    const status = cleared
      ? '<span class="badge done">Cleared</span>'
      : unlocked ? '<span class="badge open">Open</span>' : '<span class="badge locked">Locked</span>';
    return `<article class="chapter-card ${unlocked ? '' : 'locked'} ${cleared ? 'cleared' : ''}">
      <div class="chapter-top"><span class="kicker">Chapter ${stage.index} · ${esc(stage.region)}</span>${status}</div>
      <h3>${esc(stage.name)}</h3>
      ${unlocked
        ? `${storyLinesHtml(stage)}${cleared ? `<p class="chapter-outcome">${esc(stage.rewardLine)}</p>` : ''}`
        : `<p class="muted small">Clear ${esc(prev ? prev.name : 'the previous act')} to reveal this chapter.</p>`}
    </article>`;
  }).join('');
  screen.innerHTML = `
  <section class="screen page-screen chronicle-page">
    <div class="page-head">
      <div>
        <p class="kicker">Lore</p>
        <h1>Chronicle of the Realms</h1>
        <p class="lede">${save.cleared.length} of ${STAGES.length} chapters completed · read every act's story here.</p>
      </div>
      <a class="btn ghost small" href="#/town">← Town</a>
    </div>
    <div class="chronicle-grid">${cards}</div>
  </section>`;
  window.scrollTo(0, 0);
  return null;
}

// ---------------------------------------------------------------------------
// Modal: medals / achievements
// ---------------------------------------------------------------------------
function showMedals() {
  const screen = $('#screen');
  if (!screen) return null;
  const status = Save.medalStatus(app.save);
  const earned = status.filter((m) => m.earned).length;
  const cards = status.map((m) => {
    const pct = Math.min(100, Math.round((Math.min(m.current, m.threshold) / m.threshold) * 100));
    const booleanMetric = m.metric === 'bossRushCleared' || m.metric === 'dailyCleared';
    const prog = booleanMetric ? (m.earned ? 'Done' : 'Not yet') : `${Math.min(m.current, m.threshold)} / ${m.threshold}`;
    return `<article class="medal-card ${m.earned ? 'earned' : ''}">
      <div class="medal-icon" aria-hidden="true">${m.earned ? '🏅' : '🔒'}</div>
      <div class="medal-body">
        <div class="medal-head"><b>${esc(m.name)}</b><span class="medal-state">${m.earned ? 'Earned' : esc(prog)}</span></div>
        <p class="muted small">${esc(m.desc)}</p>
        <div class="medal-bar"><span style="width:${pct}%"></span></div>
      </div>
    </article>`;
  }).join('');
  screen.innerHTML = `
  <section class="screen page-screen medals-page">
    <div class="page-head">
      <div>
        <p class="kicker">Achievements</p>
        <h1>Medals</h1>
        <p class="lede">${earned} of ${status.length} earned · permanent milestones across all runs and New Game+.</p>
      </div>
      <a class="btn ghost small" href="#/town">← Town</a>
    </div>
    <div class="medal-grid">${cards}</div>
  </section>`;
  window.scrollTo(0, 0);
  return null;
}

// ---------------------------------------------------------------------------
// Modal: boss codex
// ---------------------------------------------------------------------------
function showCodex() {
  const screen = $('#screen');
  if (!screen) return null;
  const save = app.save;
  const ownedCount = Save.rosterIds(save).length;
  const total = BOSSES_COUNT_TOTAL();
  const cards = Object.values(BOSSES).map((b) => {
    const owned = b.id in save.roster;
    const link = Save.linkOf(save, b.id);
    const ascended = owned && link >= LINK_MAX;
    const evolved = owned && link >= EVOLUTION.link && link < LINK_MAX;
    const lvl = owned ? Save.levelOf(save, b.id) : 1;
    const st = owned ? R.playerStats(b.id, link, save.buildings, lvl) : {
      hp: Math.round(b.hp * HP_MULT.boss), atk: b.atk, def: b.def, spd: b.spd, move: b.move, range: b.range,
    };
    const rewardStage = STAGES.find((s) => s.reward === b.id);
    let status;
    if (owned) {
      status = `<span class="codex-status bound">${ascended ? `★ Ascended · Link 100% · Lv ${lvl}` : evolved ? `✦ Evolved · Link ${link}% · Lv ${lvl}` : `Bound · Link ${link}% · Lv ${lvl}`}</span>`;
    } else if (STARTER_BOSSES.includes(b.id)) {
      status = '<span class="codex-status">Starter</span>';
    } else if (rewardStage) {
      status = `<span class="codex-status locked">Claim in ${esc(rewardStage.name)}</span>`;
    } else if (b.worldBoss) {
      status = '<span class="codex-status locked">World boss — solo duel</span>';
    } else if (b.enemyOnly) {
      status = '<span class="codex-status locked">Enemy commander</span>';
    } else {
      status = '<span class="codex-status locked">Enemy minion</span>';
    }
    const relicId = owned ? Save.equippedRelic(save, b.id) : null;
    const relic = relicId ? RELIC_BY_ID[relicId] : null;
    return `<article class="codex-card ${owned ? 'owned' : ''}" style="--tc:${TYPES[b.type].color}">
      <div class="codex-head">
        ${medallion(b.id, `md${evolved ? ' evolved' : ''}`, ascended)}
        <div class="codex-title">
          <div class="codex-name">${esc(b.name)}</div>
          <div class="muted small">${esc(b.epithet)}</div>
          <div class="row-gap">${typeChip(b.type)}${status}</div>
        </div>
      </div>
      <div class="codex-stats">HP ${st.hp} · ATK ${st.atk} · DEF ${st.def} · SPD ${b.spd} · MV ${b.move} · RNG ${b.range}</div>
      <div class="codex-skill"><b>${esc(b.skill.name)}</b> <span class="muted small">(CD ${b.skill.cd})</span><br>${esc(b.skill.desc)}</div>
      <p class="codex-blurb">${esc(b.blurb)}</p>
      ${relic ? `<div class="codex-relic">Relic: <b>${esc(relic.name)}</b></div>` : ''}
      ${rewardStage ? `<div class="codex-reward">Act ${rewardStage.index} reward · ${esc(rewardStage.region)}</div>` : ''}
    </article>`;
  }).join('');
  screen.innerHTML = `
  <section class="screen page-screen codex-page">
    <div class="page-head">
      <div>
        <p class="kicker">Bestiary</p>
        <h1>Boss Codex</h1>
        <p class="lede">${ownedCount} of ${total} bosses bound · ${Save.unlockedRelics(save).length} relics unlocked · ${Object.keys(BOSSES).length} entries · stats include Link, Ascension and realm upgrades for bound bosses.</p>
      </div>
      <a class="btn ghost small" href="#/town">← Town</a>
    </div>
    <div class="codex-grid">${cards}</div>
  </section>`;
  window.scrollTo(0, 0);
  return null;
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [route, arg] = raw.split('/');
  return { route: route || 'town', arg: arg || null };
}

function navigate(hash) {
  if (window.location.hash === hash) router();
  else window.location.hash = hash;
}

function markNav(route) {
  const active = route === 'help' ? 'help' : (route === 'town' || route === 'realm') ? 'town' : '';
  document.querySelectorAll('.top-nav .top-link').forEach((a) => {
    const is = a.dataset.nav === active;
    a.classList.toggle('active', is);
    if (is) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function router() {
  if (app.teardown) {
    try { app.teardown(); } catch (err) { console.error(err); }
    app.teardown = null;
  }
  closeModal();
  const { route, arg } = parseHash();
  markNav(route);

  if (route === 'squad' && (STAGE_BY_ID[arg] || TRIAL_BY_ID[arg] || PREFIGHT_BY_ID[arg] || arg === GAUNTLET_ID || arg === BOSSRUSH_ID || arg === WORLDBOSS_ID)) {
    let unlocked;
    if (STAGE_BY_ID[arg]) unlocked = Save.isStageUnlocked(app.save, arg);
    else if (PREFIGHT_BY_ID[arg]) unlocked = Save.isPrefightUnlocked(app.save, arg);
    else if (TRIAL_BY_ID[arg]) unlocked = Save.isTrialUnlocked(app.save, arg);
    else if (arg === BOSSRUSH_ID) unlocked = Save.isBossRushUnlocked(app.save);
    else if (arg === WORLDBOSS_ID) unlocked = Save.isWorldBossUnlocked(app.save);
    else unlocked = Save.isGauntletUnlocked(app.save);
    if (!unlocked) {
      if (arg === WORLDBOSS_ID) navigate('#/challenges/worldboss');
      else if (arg === BOSSRUSH_ID || arg === GAUNTLET_ID) navigate('#/challenges/endless');
      else if (TRIAL_BY_ID[arg]) navigate('#/challenges/trials');
      else navigate('#/map');
      return;
    }
    app.teardown = showSquad(arg);
    return;
  }
  if (route === 'battle' && arg && app.battle && app.battle.stageId === arg) {
    app.teardown = showBattle();
    return;
  }
  if (route === 'battle' && STAGE_BY_ID[arg]) {
    // Reloaded mid-battle: the fight is not saved, go back to the warband picker.
    navigate(`#/squad/${arg}`);
    return;
  }
  const pageRoutes = { market: showMarket, training: showTraining, champions: showChampions, codex: showCodex, chronicle: showChronicle, medals: showMedals, help: showHelp };
  if (pageRoutes[route]) {
    app.teardown = pageRoutes[route]();
    return;
  }
  if (route === 'challenges') {
    if (CHALLENGE_TABS.includes(arg)) app.challengesTab = arg;
    app.teardown = showMap('challenges');
    return;
  }
  if (route === 'town' || route === 'realm') {
    app.townBuilding = null;
    app.teardown = showMap('realm');
    return;
  }
  const mapRoutes = { map: 'campaign', warband: 'warband' };
  app.teardown = showMap(mapRoutes[route] || 'realm');
}

// ---------------------------------------------------------------------------
// Shared fragments
// ---------------------------------------------------------------------------
function linkBar(link) {
  return `<div class="linkbar" title="Link ${link}%"><span style="width:${link}%"></span></div>`;
}

function mapRosterCard(bossId) {
  const b = BOSSES[bossId];
  const link = Save.linkOf(app.save, bossId);
  const lvl = Save.levelOf(app.save, bossId);
  const st = R.playerStats(bossId, link, app.save.buildings, lvl);
  const xp = Save.xpInfo(app.save, bossId);
  const relicId = Save.equippedRelic(app.save, bossId);
  const relic = relicId ? RELIC_BY_ID[relicId] : null;
  const ascended = link >= LINK_MAX;
  const evolved = link >= EVOLUTION.link && link < LINK_MAX;
  const energy = Save.energyOf(app.save, bossId);
  return `
  <article class="roster-card static" style="--tc:${TYPES[b.type].color}">
    ${medallion(bossId, `lg${evolved ? ' evolved' : ''}`, ascended)}
    <div class="rc-body">
      <div class="rc-name">${esc(b.name)}</div>
      <div class="rc-meta">${typeChip(b.type)} <span class="link-tag">Link ${link}%</span> <span class="lvl-tag">Lv ${lvl}</span><span class="energy-tag${energy <= 0 ? ' empty' : ''}">⚡ ${energy}/${ENERGY_MAX}</span>${ascended ? ` <span class="ascend-tag">★ Ascended</span>` : evolved ? ' <span class="evolve-tag">✦ Evolved</span>' : ''}${relic ? ` <span class="relic-tag">${esc(relic.name)}</span>` : ''}</div>
      ${linkBar(link)}
      ${xpBar(xp)}
      <div class="rc-stats">HP ${st.hp} · ATK ${st.atk} · DEF ${st.def} · SPD ${st.spd} · MV ${st.move} · RNG ${st.range}</div>
    </div>
  </article>`;
}

// ---------------------------------------------------------------------------
// Screen: war map
// ---------------------------------------------------------------------------
function stageCard(stage) {
  const save = app.save;
  const actUnlocked = Save.isActUnlocked(save, stage.id);
  const cleared = Save.isStageCleared(save, stage.id);
  const bossEntry = stage.enemies.find((e) => e.isBoss);
  const bossDef = BOSSES[bossEntry.boss];
  const reward = BOSSES[stage.reward];
  const tc = TYPES[bossDef.type].color;
  const pfs = prefightsForAct(stage.id);
  const doneCount = pfs.filter((p) => Save.isPrefightCleared(save, p.id)).length;
  const allDone = pfs.length > 0 && doneCount === pfs.length;
  const nextPf = pfs.find((p) => !Save.isPrefightCleared(save, p.id));
  const status = cleared
    ? '<span class="badge done">Cleared</span>'
    : !actUnlocked
      ? '<span class="badge locked">Locked</span>'
      : allDone ? '<span class="badge open">Boss ready</span>' : `<span class="badge open">Skirmish ${doneCount}/${pfs.length}</span>`;
  const obj = objectiveShort(stage.objective);
  const pfHtml = pfs.map((pf) => {
    const done = Save.isPrefightCleared(save, pf.id);
    const unlocked = Save.isPrefightUnlocked(save, pf.id);
    const cls = done ? 'done' : unlocked ? 'open' : 'locked';
    const boss = pf.enemies.find((e) => e.isBoss);
    const title = `${pf.name} · ${boss ? BOSSES[boss.boss].name : ''}`;
    const label = `${done ? '✓' : pf.order + '.'} ${esc(pf.name)}`;
    return unlocked
      ? `<a class="pf-pill ${cls}" href="#/squad/${pf.id}" title="${esc(title)}">${label}</a>`
      : `<span class="pf-pill ${cls}" title="${esc(title)}">${label}</span>`;
  }).join('');
  let cta;
  if (!actUnlocked) cta = `<span class="locked-note">Clear Act ${stage.index - 1} to unlock</span>`;
  else if (cleared) cta = `<a class="btn primary stretch" href="#/squad/${stage.id}">Battle again</a>`;
  else if (allDone) cta = `<a class="btn primary stretch" href="#/squad/${stage.id}">Challenge ${esc(bossDef.name)} →</a>`;
  else cta = `<a class="btn primary stretch" href="#/squad/${nextPf ? nextPf.id : stage.id}">Skirmish ${nextPf ? nextPf.order : ''}: ${esc(nextPf ? nextPf.name : bossDef.name)} →</a>`;
  return `
  <article class="stage-card ${actUnlocked ? '' : 'locked'} ${cleared ? 'cleared' : ''}" style="--tc:${tc}">
    <div class="stage-top"><span class="stage-num">Act ${stage.index}</span>${status}</div>
    <h3>${esc(stage.name)}</h3>
    <p class="region">${esc(stage.region)}</p>
    <div class="stage-boss">
      ${medallion(bossDef.id)}
      <div>
        <div class="sb-name">${esc(bossDef.name)}</div>
        <div class="sb-sub">${esc(bossDef.epithet)}</div>
        <div class="row-gap">${typeChip(bossDef.type)}<span class="muted small">${stage.enemies.length} enemies</span></div>
      </div>
    </div>
    <div class="stage-prefights">${pfHtml}<span class="pf-pill boss">${cleared ? '✓' : ''}Boss</span></div>
    <div class="stage-facts">
      <span><b>Objective</b> ${obj}</span>
      <span><b>Reward</b> ${esc(reward.name)}</span>
    </div>
    ${cta}
  </article>`;
}

// ---------------------------------------------------------------------------
// War map section builders (shared by the map and its modal hubs)
// ---------------------------------------------------------------------------
function dailyBannerHtml(save) {
  const daily = dailyChallenge(todayKey());
  const dailyStage = STAGE_BY_ID[daily.stageId];
  const dailyCleared = !!(save.daily && save.daily.date === daily.dateKey && save.daily.cleared);
  return `<section class="daily-banner">
      <div class="daily-info">
        <p class="kicker">Daily Trial · ${esc(daily.dateKey)}</p>
        <h3>${esc(dailyStage.name)} <span class="muted small">· ${esc(objectiveShort(dailyStage.objective))} · Link ${daily.link}</span></h3>
        <div class="daily-squad">${daily.squad.map((p) => `<span class="daily-unit">${medallion(p.bossId, 'sm')}<span>${esc(BOSSES[p.bossId].name)}<em>${esc(CHAMPION_BY_ID[p.championId].name)} · ${esc(CHAMPION_BY_ID[p.championId].skill.name)}</em></span></span>`).join('')}</div>
      </div>
      <div class="daily-action">
        ${dailyCleared ? `<span class="badge done">Cleared today${save.daily.rounds ? ` · ${save.daily.rounds} rounds` : ''}</span>` : '<span class="badge open">Fresh challenge</span>'}
        <button class="btn ${dailyCleared ? '' : 'primary'}" type="button" data-daily>${dailyCleared ? 'Replay daily' : 'Start daily trial →'}</button>
        <p class="muted small">${dailyCleared ? 'Renown already claimed today.' : 'First clear today awards +2 Renown.'}</p>
      </div>
    </section>`;
}

function trialsGridHtml(save) {
  return `<div class="trial-grid">${TRIALS.map((t) => {
    const unlocked = Save.isTrialUnlocked(save, t.id);
    const cleared = Save.isTrialCleared(save, t.id);
    const bossEntry = t.enemies.find((e) => e.isBoss) || t.enemies[0];
    const tc = TYPES[BOSSES[bossEntry.boss].type].color;
    return `<article class="trial-card ${unlocked ? '' : 'locked'} ${cleared ? 'cleared' : ''}" style="--tc:${tc}">
        <div class="trial-top"><span class="stage-num">Trial</span>${cleared ? '<span class="badge done">Cleared</span>' : unlocked ? '<span class="badge open">Open</span>' : '<span class="badge locked">Locked</span>'}</div>
        <h3>${esc(t.name)}</h3>
        <p class="region">${esc(t.region)}</p>
        <div class="trial-facts"><span><b>Objective</b> ${esc(objectiveShort(t.objective))}</span><span><b>Reward</b> +${TRIAL_REWARDS.firstClear} Renown</span></div>
        ${unlocked
          ? `<a class="btn small ${cleared ? '' : 'primary'}" href="#/squad/${t.id}">${cleared ? 'Run again' : 'Take the trial →'}</a>`
          : `<span class="locked-note">Clear ${esc(STAGE_BY_ID[t.unlockedBy].name)} to unlock</span>`}
      </article>`;
  }).join('')}</div>`;
}

function gauntletBannerHtml(save) {
  const unlocked = Save.isGauntletUnlocked(save);
  const best = save.gauntletBest || 0;
  return `<section class="daily-banner gauntlet-banner">
      <div class="daily-info">
        <p class="kicker">Endless Gauntlet</p>
        <h3>The Maelstrom Arena <span class="muted small">· Best: ${best} wave${best === 1 ? '' : 's'} cleared</span></h3>
        <p class="muted small">Survive escalating deterministic waves — each cleared wave pays Gold and XP; a new best adds +2 Renown. The run ends when your warband falls.</p>
      </div>
      <div class="daily-action">
        ${unlocked
          ? `<a class="btn primary" href="#/squad/${GAUNTLET_ID}">Enter the gauntlet →</a>`
          : `<span class="locked-note">Clear ${esc(STAGE_BY_ID[GAUNTLET_UNLOCK_STAGE].name)} to unlock</span>`}
      </div>
    </section>`;
}

function bossrushBannerHtml(save) {
  const unlocked = Save.isBossRushUnlocked(save);
  const best = save.bossRushBest || 0;
  const cleared = !!save.bossRushCleared;
  return `<section class="daily-banner bossrush-banner">
      <div class="daily-info">
        <p class="kicker">Boss Rush</p>
        <h3>The Maelstrom Arena <span class="muted small">· Best: ${best} / ${BOSSRUSH_TOTAL} bosses${cleared ? ' · Cleared' : ''}</span></h3>
        <p class="muted small">Every act master returns back-to-back in one battle with no healing between bosses. Each boss defeated pays Gold and XP; clearing the whole rush awards +5 Renown.</p>
      </div>
      <div class="daily-action">
        ${unlocked
          ? `<a class="btn primary" href="#/squad/${BOSSRUSH_ID}">Enter Boss Rush →</a>`
          : `<span class="locked-note">Clear ${esc(STAGE_BY_ID[BOSSRUSH_UNLOCK_STAGE].name)} to unlock</span>`}
      </div>
    </section>`;
}

function worldBossBannerHtml(save) {
  const unlocked = Save.isWorldBossUnlocked(save);
  const cleared = !!save.worldBossCleared;
  const best = save.worldBossBestRounds;
  const boss = BOSSES[WORLDBOSS_STAGE.enemies[0].boss];
  return `<section class="daily-banner worldboss-banner">
      <div class="daily-info">
        <p class="kicker">World Boss · Solo Duel</p>
        <h3>${esc(WORLDBOSS_STAGE.name)} <span class="muted small">· ${esc(boss.epithet)} · ${esc(TYPES[boss.type].name)}${cleared ? ` · Cleared${best ? ` · Best ${best} round${best === 1 ? '' : 's'}` : ''}` : ''}</span></h3>
        <p class="muted small">One massive foe with no escort. ${esc(boss.skill.name)} hits everything around it — bring your strongest warband and your best counters.</p>
      </div>
      <div class="daily-action">
        ${unlocked
          ? `<a class="btn primary" href="#/squad/${WORLDBOSS_ID}">${cleared ? 'Fight it again' : 'Challenge the world boss'} →</a>`
          : `<span class="locked-note">Clear ${esc(STAGE_BY_ID[WORLDBOSS_UNLOCK_STAGE].name)} to unlock</span>`}
      </div>
    </section>`;
}

function realmFacilitiesHtml(save) {
  const clearedStages = STAGES.filter((st) => save.cleared.includes(st.id));
  const realmTotals = Save.realmFacilityTotals(save);
  if (!clearedStages.length) {
    return '<p class="muted small">No acts cleared yet — clear an act to commission your first kingdom facility.</p>';
  }
  const lockedCount = STAGES.length - clearedStages.length;
  return `<p class="muted small realm-summary">Active bonuses: +${realmTotals.gold} Gold · +${realmTotals.produce} Produce · +${realmTotals.xp} XP · +${realmTotals.link} Link per relevant victory.</p>
    <div class="realm-grid">${clearedStages.map((st) => {
      const current = (save.realmFacilities && save.realmFacilities[st.id]) || '';
      const options = [`<option value="">— no facility —</option>`, ...REALM_FACILITIES.map((f) => `<option value="${f.id}"${current === f.id ? ' selected' : ''}>${esc(f.name)} — ${esc(f.desc)}</option>`)].join('');
      return `<article class="realm-card">
        <div class="realm-head"><b>${esc(st.name)}</b><span class="badge done">Cleared</span></div>
        <select data-realm-facility="${st.id}" aria-label="Kingdom facility for ${esc(st.name)}">${options}</select>
      </article>`;
    }).join('')}</div>
    ${lockedCount ? `<p class="muted small">${lockedCount} more act${lockedCount === 1 ? '' : 's'} will unlock additional commissions.</p>` : ''}`;
}

function townPanelHtml(save, key = null) {
  if (!key) {
    return `<div class="town-panel-hint muted small">
      <span><b>Town map first.</b> Click any building to manage it — the central War Table starts your current mission.</span>
      <a class="town-hint-link" href="#/map">Browse all ${STAGES.length} acts on the campaign map →</a>
    </div>`;
  }
  if (key === 'facilities') {
    return `<section class="town-panel" data-town-panel="facilities">
      <div class="town-panel-head">
        <div><p class="kicker">Realm Courtyard</p><h2>Kingdom facilities</h2></div>
        <button class="town-panel-close" type="button" data-town-close aria-label="Close building panel">✕</button>
      </div>
      <p class="muted small">Each cleared act commissions one facility — choose a bonus for every realm you have conquered.</p>
      ${realmFacilitiesHtml(save)}
    </section>`;
  }
  const def = BUILDINGS.find((b) => b.id === key);
  if (!def) return '';
  const lvl = Save.buildingLevel(save, key);
  const cost = Save.buildingCost(save, key);
  const affordable = cost !== null && (save.renown || 0) >= cost;
  const pips = Array.from({ length: def.maxLevel }, (_, i) => `<span class="pip ${i < lvl ? 'on' : ''}"></span>`).join('');
  const now = lvl > 0 ? `+${lvl * def.per} ${def.stat}` : 'No bonus yet';
  return `<section class="town-panel" data-town-panel="${def.id}">
    <div class="town-panel-head">
      <div><p class="kicker">Town upgrade</p><h2>${esc(def.name)}</h2></div>
      <button class="town-panel-close" type="button" data-town-close aria-label="Close building panel">✕</button>
    </div>
    <div class="town-panel-body">
      <div class="b-head"><span class="b-now">Level ${lvl} of ${def.maxLevel}</span><div class="b-pips" aria-label="Level ${lvl} of ${def.maxLevel}">${pips}</div></div>
      <p class="muted small">${esc(def.desc)}</p>
      <div class="b-foot">
        <span class="b-now">${now}</span>
        ${cost === null
          ? '<span class="badge done">Max level</span>'
          : `<button class="btn small" type="button" data-upgrade="${def.id}"${affordable ? '' : ' disabled'} title="Costs ${cost} Renown">Upgrade · ${cost} Renown</button>`}
      </div>
    </div>
  </section>`;
}

function townMapHtml(save, selectedKey = null, mission = {}) {
  const lvlOf = (id) => Save.buildingLevel(save, id);
  const buildingNode = (id, posClass, icon, tone) => {
    const def = BUILDINGS.find((b) => b.id === id);
    if (!def) return '';
    const lvl = lvlOf(id);
    const cost = Save.buildingCost(save, id);
    const meta = cost === null
      ? `Maxed · +${lvl * def.per} ${def.stat}`
      : lvl > 0 ? `+${lvl * def.per} ${def.stat} · next ${cost} Renown` : `Upgrade · ${cost} Renown`;
    return `<button type="button" class="town-node town-node-${posClass} town-tone-${tone}${selectedKey === id ? ' selected' : ''}" data-town-focus="${id}">
      <span class="town-node-icon" aria-hidden="true">${icon}</span>
      <span class="town-node-body"><b>${esc(def.name)}</b><em>Lv ${lvl} / ${def.maxLevel}</em><small>${esc(meta)}</small></span>
    </button>`;
  };
  const rosterCount = Save.rosterIds(save).length;
  const boundMinions = MINION_RECRUITS.filter((m) => m.id in save.roster).length;
  const facilityCount = STAGES.filter((st) => save.cleared.includes(st.id) && save.realmFacilities && save.realmFacilities[st.id]).length;
  const plots = save.farm || 0;
  const trialsCleared = TRIALS.filter((t) => Save.isTrialCleared(save, t.id)).length;
  const medals = Save.medalStatus(save);
  const earnedMedals = medals.filter((m) => m.earned).length;
  const missionHref = mission.href || null;
  const canNgPlus = !!mission.canNgPlus;
  const missionTag = missionHref || !canNgPlus ? 'a' : 'button';
  const missionAttrs = missionHref ? `href="${missionHref}"` : (canNgPlus ? 'type="button" data-ngplus' : 'href="#/map"');
  const missionNode = `<${missionTag} class="town-node town-node-primary town-tone-gold" ${missionAttrs} aria-label="${esc(mission.aria || mission.title || 'Continue campaign')}">
      <span class="town-node-icon" aria-hidden="true">⚔</span>
      <span class="town-node-body">
        <span class="town-node-kicker">Current mission</span>
        <b>${esc(mission.title || 'The campaign')}</b>
        <em>${esc(mission.cta || 'Open campaign')} →</em>
        <small>${esc(mission.detail || '')}</small>
        ${Array.isArray(mission.steps) && mission.steps.length ? `<span class="mission-steps" aria-hidden="true">${mission.steps.map((st) => `<i class="${st.state}" title="${esc(st.label)}"></i>`).join('')}</span>` : ''}
      </span>
    </${missionTag}>`;
  const nodes = [
    missionNode,
    `<a class="town-node town-node-secondary town-node-arena town-tone-storm" href="#/challenges" aria-label="Open Challenges">
      <span class="town-node-icon" aria-hidden="true">🏟</span>
      <span class="town-node-body"><b>Challenges</b><em>${trialsCleared} / ${TRIALS.length} trials · daily</em><small>Side trials · Endless · Boss Rush · World Boss</small></span>
    </a>`,
    `<a class="town-node town-node-secondary town-node-barracks town-tone-gold" href="#/warband" aria-label="Open Warband">
      <span class="town-node-icon" aria-hidden="true">🪖</span>
      <span class="town-node-body"><b>Warband</b><em>${rosterCount} / ${BOSSES_COUNT_TOTAL()} bound</em><small>Roster · Energy · bound bosses</small></span>
    </a>`,
    buildingNode('forge', 'forge', '⚒', 'fire'),
    buildingNode('bastion', 'bastion', '🛡', 'iron'),
    buildingNode('shrine', 'shrine', '✦', 'holy'),
    `<a class="town-node town-node-library town-tone-iron" href="#/codex" aria-label="Open the Boss Codex in the Library">
      <span class="town-node-icon" aria-hidden="true">📖</span>
      <span class="town-node-body"><b>Library</b><em>${Object.keys(BOSSES).length} codex entries</em><small>Stats · skills · relics · lore</small></span>
    </a>`,
    `<a class="town-node town-node-bazaar town-tone-gold" href="#/market" aria-label="Open the Market at the Bazaar">
      <span class="town-node-icon" aria-hidden="true">🛒</span>
      <span class="town-node-body"><b>Bazaar</b><em>${ITEMS.length} items · ${MINION_RECRUITS.length} contracts</em><small>${boundMinions} minions bound · shop</small></span>
    </a>`,
    `<a class="town-node town-node-training town-tone-storm" href="#/training" aria-label="Open Training Grounds">
      <span class="town-node-icon" aria-hidden="true">🎯</span>
      <span class="town-node-body"><b>Training Grounds</b><em>${rosterCount} bosses</em><small>Train with Produce · Rest for Energy</small></span>
    </a>`,
    `<a class="town-node town-node-champions town-tone-gold" href="#/champions" aria-label="Open Champions Hall">
      <span class="town-node-icon" aria-hidden="true">★</span>
      <span class="town-node-body"><b>Champions Hall</b><em>${CHAMPIONS.length} champions</em><small>Ranks 1–5 · perfect links</small></span>
    </a>`,
    `<a class="town-node town-node-farmstead town-tone-green" href="#/market" aria-label="Open the Farmstead in the Market">
      <span class="town-node-icon" aria-hidden="true">🌾</span>
      <span class="town-node-body"><b>Farmstead</b><em>${plots} / ${FARM_PLOTS_MAX} plots</em><small>+${plots * PRODUCE_PER_PLOT} Produce per win</small></span>
    </a>`,
    `<button type="button" class="town-node town-node-courtyard town-tone-fel${selectedKey === 'facilities' ? ' selected' : ''}" data-town-focus="facilities">
      <span class="town-node-icon" aria-hidden="true">🏰</span>
      <span class="town-node-body"><b>Realm Courtyard</b><em>${save.cleared.length} / ${STAGES.length} acts</em><small>${facilityCount} facilit${facilityCount === 1 ? 'y' : 'ies'} commissioned</small></span>
    </button>`,
    `<a class="town-node town-node-medals town-tone-holy" href="#/medals" aria-label="Open the Hall of Medals">
      <span class="town-node-icon" aria-hidden="true">🏅</span>
      <span class="town-node-body"><b>Hall of Medals</b><em>${earnedMedals} / ${medals.length} earned</em><small>Permanent achievements</small></span>
    </a>`,
    `<a class="town-node town-node-chronicler town-tone-holy" href="#/chronicle" aria-label="Open the Chronicler">
      <span class="town-node-icon" aria-hidden="true">📜</span>
      <span class="town-node-body"><b>Chronicler</b><em>${save.cleared.length} / ${STAGES.length} chapters</em><small>Story prologues & outcomes</small></span>
    </a>`,
  ].join('');
  return `<div class="town-map-wrap">
    <div class="town-map-head">
      <span class="kicker">Town map</span>
      <span class="muted small">Your War Table holds the current mission — every other building opens a system.</span>
    </div>
    <div class="town-map" role="group" aria-label="Town map of your realm">
      <svg class="town-map-art" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="townGround" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#16241c"/>
            <stop offset=".55" stop-color="#1d2a1c"/>
            <stop offset="1" stop-color="#14180f"/>
          </linearGradient>
          <linearGradient id="townRiver" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#3f86a8"/>
            <stop offset="1" stop-color="#1c4a68"/>
          </linearGradient>
          <radialGradient id="townPlaza" cx="50%" cy="50%" r="50%">
            <stop offset="0" stop-color="#f0c866" stop-opacity=".24"/>
            <stop offset="1" stop-color="#f0c866" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="townForgeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0" stop-color="#ff7a2a" stop-opacity=".34"/>
            <stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="townShrineGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0" stop-color="#ffe9a8" stop-opacity=".26"/>
            <stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="townCourtGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0" stop-color="#62d96b" stop-opacity=".24"/>
            <stop offset="1" stop-color="#62d96b" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1000" height="560" fill="url(#townGround)"/>
        <!-- distant mountains -->
        <path d="M0 158 L 112 74 L 214 138 L 322 52 L 438 146 L 548 86 L 670 156 L 792 62 L 908 134 L 1000 92 L 1000 238 L 0 238 Z" fill="#101c18" opacity=".85"/>
        <path d="M112 74 L 132 118 L 112 112 L 94 120 Z M 322 52 L 346 104 L 322 96 L 300 106 Z M 792 62 L 814 110 L 792 102 L 770 112 Z" fill="#2a3a34" opacity=".8"/>
        <!-- drifting clouds -->
        <g class="town-clouds" fill="#cfe8ff" opacity=".12">
          <ellipse cx="210" cy="54" rx="82" ry="15"/>
          <ellipse cx="262" cy="66" rx="58" ry="12"/>
          <ellipse cx="760" cy="44" rx="92" ry="14"/>
          <ellipse cx="812" cy="58" rx="58" ry="11"/>
        </g>
        <!-- river -->
        <path d="M706 0 C 664 96 782 174 724 276 C 682 348 762 438 742 560 L 806 560 C 828 448 736 360 796 278 C 844 198 724 102 764 0 Z" fill="url(#townRiver)" opacity=".72"/>
        <path d="M736 28 C 706 104 792 172 750 270 C 716 342 776 434 762 540" fill="none" stroke="#9fe4ff" stroke-width="2" opacity=".3"/>
        <path class="river-shimmer" d="M742 20 C 706 100 776 170 740 260 C 700 340 770 430 758 540" fill="none" stroke="#d8f6ff" stroke-width="3" stroke-linecap="round" stroke-dasharray="18 120" opacity=".45"/>
        <!-- fields -->
        <g transform="translate(680 350)" opacity=".5">
          <rect width="200" height="118" rx="12" fill="#3c5a2a"/>
          <path d="M14 22 H186 M14 48 H186 M14 74 H186 M14 100 H186" stroke="#8aa852" stroke-width="4" opacity=".65"/>
        </g>
        <!-- forests -->
        <g fill="#1c3a28" opacity=".85">
          <circle cx="46" cy="470" r="24"/><circle cx="82" cy="486" r="18"/><circle cx="28" cy="506" r="16"/>
          <circle cx="560" cy="492" r="20"/><circle cx="596" cy="508" r="15"/>
          <circle cx="930" cy="468" r="22"/><circle cx="958" cy="494" r="16"/>
        </g>
        <g fill="#2e5c3a" opacity=".7">
          <circle cx="46" cy="458" r="14"/><circle cx="82" cy="474" r="10"/><circle cx="930" cy="456" r="12"/>
        </g>
        <!-- roads converging on the central War Table -->
        <g stroke="#d8b878" stroke-width="12" opacity=".14" fill="none" stroke-linecap="round">
          <path d="M140 90 Q 300 170 500 248"/>
          <path d="M420 70 Q 470 150 500 248"/>
          <path d="M650 70 Q 580 160 500 248"/>
          <path d="M860 90 Q 700 170 500 248"/>
          <path d="M150 280 Q 310 280 470 280"/>
          <path d="M850 280 Q 690 280 530 280"/>
          <path d="M120 430 Q 300 380 470 310"/>
          <path d="M350 430 Q 420 370 500 320"/>
          <path d="M620 430 Q 560 370 510 320"/>
          <path d="M870 430 Q 690 380 530 310"/>
          <path d="M500 320 L 500 470"/>
        </g>
        <!-- central plaza / war table district -->
        <ellipse cx="500" cy="250" rx="250" ry="110" fill="url(#townPlaza)"/>
        <ellipse cx="500" cy="250" rx="210" ry="88" fill="none" stroke="#d8b878" stroke-width="2" stroke-dasharray="7 9" opacity=".3"/>
        <!-- district glows -->
        <circle cx="120" cy="85" r="86" fill="url(#townForgeGlow)"/>
        <circle cx="650" cy="75" r="86" fill="url(#townShrineGlow)"/>
        <circle cx="500" cy="510" r="86" fill="url(#townCourtGlow)"/>
        <!-- town wall -->
        <path d="M0 508 H1000 V560 H0 Z" fill="#1a1611"/>
        <path d="M0 508 H1000" stroke="#6a5a3a" stroke-width="4"/>
        <g fill="#1a1611">
          <rect x="18" y="488" width="52" height="30"/><rect x="118" y="488" width="52" height="30"/>
          <rect x="218" y="488" width="52" height="30"/><rect x="318" y="488" width="52" height="30"/>
          <rect x="418" y="488" width="52" height="30"/><rect x="518" y="488" width="52" height="30"/>
          <rect x="618" y="488" width="52" height="30"/><rect x="718" y="488" width="52" height="30"/>
          <rect x="818" y="488" width="52" height="30"/><rect x="918" y="488" width="52" height="30"/>
        </g>
        <path d="M444 508 H556 V548 H444 Z" fill="#241d14" stroke="#d8b878" stroke-width="2" opacity=".8"/>
        <path d="M470 548 V520 Q500 500 530 520 V548 Z" fill="#0c0a07" opacity=".8"/>
        <!-- fireflies & forge sparks -->
        <g class="town-motes" fill="#ffe08a">
          <circle cx="90" cy="200" r="2"/><circle cx="300" cy="130" r="1.6"/><circle cx="705" cy="210" r="2"/><circle cx="880" cy="310" r="1.7"/>
          <circle cx="530" cy="420" r="2"/><circle cx="255" cy="390" r="1.5"/><circle cx="665" cy="500" r="1.8"/><circle cx="410" cy="95" r="1.5"/>
        </g>
        <g class="town-sparks" fill="#ffb86a">
          <circle cx="92" cy="82" r="2"/><circle cx="112" cy="66" r="1.5"/><circle cx="138" cy="78" r="1.8"/>
          <circle cx="650" cy="60" r="1.6"/><circle cx="686" cy="76" r="2"/>
        </g>
        <!-- compass rose -->
        <g transform="translate(928 60)" opacity=".55" stroke="#f0d68a" stroke-width="1.5" fill="none">
          <circle r="24"/><path d="M0 -30 L 6 -6 L 0 0 L -6 -6 Z" fill="#f0d68a"/>
          <path d="M0 30 L 6 6 L 0 0 L -6 6 Z"/><path d="M30 0 L 6 6 L 0 0 L 6 -6 Z"/><path d="M-30 0 L -6 6 L 0 0 L -6 -6 Z"/>
          <text x="-4" y="-32" fill="#f0d68a" stroke="none" font-size="11" font-family="Georgia, serif">N</text>
        </g>
      </svg>
      ${nodes}
    </div>
  </div>`;
}

const CHALLENGE_TABS = ['daily', 'trials', 'endless', 'worldboss'];

function showMap(section = app.mapSection || 'realm', preserveScroll = false) {
  const validSections = ['campaign', 'warband', 'challenges', 'realm'];
  if (!validSections.includes(section)) section = 'realm';
  app.mapSection = section;
  const challengeTab = CHALLENGE_TABS.includes(app.challengesTab) ? app.challengesTab : 'daily';
  if (section === 'challenges') app.challengesTab = challengeTab;
  const save = app.save;
  const clearedCount = save.cleared.length;
  const nextStage = STAGES.find((s) => Save.isActUnlocked(save, s.id) && !Save.isStageCleared(save, s.id));
  const complete = Save.isCampaignComplete(save);
  let nextHref = null;
  let nextLabel = null;
  let nextPfInfo = null;
  let nextBossInfo = null;
  if (nextStage) {
    const pfs = prefightsForAct(nextStage.id);
    const nextPf = pfs.find((p) => !Save.isPrefightCleared(save, p.id));
    const nextBoss = BOSSES[nextStage.enemies.find((e) => e.isBoss).boss];
    if (nextPf) {
      nextHref = `#/squad/${nextPf.id}`;
      nextLabel = `${clearedCount === 0 ? 'Begin' : 'Continue'} Act ${nextStage.index} · Skirmish ${nextPf.order}`;
      nextPfInfo = nextPf;
    } else {
      nextHref = `#/squad/${nextStage.id}`;
      nextLabel = `Challenge ${nextBoss.name}`;
      nextBossInfo = nextBoss;
    }
  }
  const rosterIds = Save.rosterIds(save);
  const diff = difficultyDef(save.difficulty);
  const daily = dailyChallenge(todayKey());
  const dailyStage = STAGE_BY_ID[daily.stageId];
  const dailyCleared = !!(save.daily && save.daily.date === daily.dateKey && save.daily.cleared);
  const ngPlus = save.ngPlus || 0;
  const gauntletUnlocked = Save.isGauntletUnlocked(save);
  const gauntletBest = save.gauntletBest || 0;
  const bossrushUnlocked = Save.isBossRushUnlocked(save);
  const bossrushBest = save.bossRushBest || 0;
  const bossrushCleared = !!save.bossRushCleared;
  const trialsClearedCount = TRIALS.filter((t) => Save.isTrialCleared(save, t.id)).length;
  const canNgPlus = Save.canBeginNewGamePlus(save);
  const missionSteps = nextStage
    ? [
        ...prefightsForAct(nextStage.id).map((p) => {
          const done = Save.isPrefightCleared(save, p.id);
          return { label: `Skirmish ${p.order}`, state: done ? 'done' : (nextPfInfo && nextPfInfo.id === p.id ? 'now' : 'todo') };
        }),
        { label: 'Boss', state: nextPfInfo ? 'todo' : 'now' },
      ]
    : [];
  const mission = nextStage
    ? {
        title: `Act ${nextStage.index} · ${nextStage.name}`,
        cta: nextPfInfo ? `${clearedCount === 0 ? 'Begin' : 'Continue'} · Skirmish ${nextPfInfo.order}` : `Challenge ${nextBossInfo.name}`,
        detail: nextPfInfo ? `${nextPfInfo.name} · ${objectiveShort(nextStage.objective)}` : `Boss fight · ${objectiveShort(nextStage.objective)}`,
        href: nextHref,
        aria: nextLabel ? `${nextLabel} →` : 'Continue campaign',
        steps: missionSteps,
      }
    : complete
      ? {
          title: ngPlus > 0 ? `All realms cleared · NG+${ngPlus}` : 'All realms are yours',
          cta: canNgPlus ? `Begin New Game+ ${ngPlus + 1}` : 'View campaign map',
          detail: canNgPlus ? 'Keep every boss and upgrade — enemies grow stronger' : `NG+${ngPlus} campaign complete`,
          canNgPlus,
        }
      : { title: 'The campaign', cta: 'Open campaign', detail: 'Choose an act', href: '#/map' };
  const diffButtons = Object.values(DIFFICULTIES).map((d) =>
    `<button type="button" class="seg-btn ${d.id === diff.id ? 'active' : ''}" data-diff="${d.id}" title="${esc(d.desc)}" aria-pressed="${d.id === diff.id}">${esc(d.name)}</button>`).join('');

  let body = '';
  if (section === 'campaign') {
    body = `
    <div class="tab-toolbar">
      <h2 class="section-title">The campaign</h2>
      <div class="difficulty-row compact">
        <span class="muted small">Difficulty</span>
        <div class="seg" role="group" aria-label="Difficulty">${diffButtons}</div>
        <span class="muted small">${esc(diff.desc)}</span>
      </div>
    </div>
    <div class="stage-grid">${STAGES.map(stageCard).join('')}</div>`;
  } else if (section === 'warband') {
    body = `
    <div class="market-res warband-res">
      <span class="gold-tag">Gold ${save.gold || 0}</span>
      <span class="produce-tag">Produce ${save.produce || 0}</span>
      <span class="muted small">Spend Produce to train bosses and Gold to restore Energy.</span>
    </div>
    <div class="roster-strip">${rosterIds.map(mapRosterCard).join('')}</div>
    ${rosterIds.length < BOSSES_COUNT_TOTAL()
      ? `<p class="hint muted small">Defeat an act's master, hire minions in Market, or defeat RECRUIT targets in battle to bind more. ${rosterIds.length} of ${BOSSES_COUNT_TOTAL()} bosses bound so far.</p>`
      : '<p class="hint muted small">Every recruitable boss is bound to your banner.</p>'}
    <div class="warband-links">
      <a class="hub-link-card" href="#/training">
        <span class="hub-link-icon" aria-hidden="true">🎯</span>
        <span class="hub-link-body">
          <b>Training Grounds</b>
          <em>${rosterIds.length} bosses · Lv up to ${MAX_LEVEL}</em>
          <small>Spend Produce to train bosses and Gold to restore Energy.</small>
        </span>
        <span class="hub-link-go" aria-hidden="true">→</span>
      </a>
      <a class="hub-link-card" href="#/champions">
        <span class="hub-link-icon" aria-hidden="true">★</span>
        <span class="hub-link-body">
          <b>Champions Hall</b>
          <em>${CHAMPIONS.length} champions · Ranks 1–5</em>
          <small>View champion ranks, XP bars, affinities and Perfect Links.</small>
        </span>
        <span class="hub-link-go" aria-hidden="true">→</span>
      </a>
    </div>`;
  } else if (section === 'challenges') {
    const tabLink = (id, label, badge = '') => `<a class="map-tab ${challengeTab === id ? 'active' : ''}" href="#/challenges/${id}"${challengeTab === id ? ' aria-current="page"' : ''}>${label}${badge}</a>`;
    const tabsHtml = `<nav class="map-tabs challenge-tabs" aria-label="Challenge modes">
      ${tabLink('daily', 'Daily', dailyCleared ? '<span class="tab-check" title="Cleared today">✓</span>' : '')}
      ${tabLink('trials', 'Side trials', `<span class="tab-count">${trialsClearedCount}/${TRIALS.length}</span>`)}
      ${tabLink('endless', 'Endless')}
      ${tabLink('worldboss', 'World Boss', save.worldBossCleared ? '<span class="tab-check" title="Cleared">✓</span>' : '')}
    </nav>`;
    const panels = {
      daily: `${dailyBannerHtml(save)}`,
      trials: `<p class="muted small challenge-tab-lede">${trialsClearedCount} of ${TRIALS.length} cleared · special objectives unlocked by campaign acts.</p>${trialsGridHtml(save)}`,
      endless: `${gauntletBannerHtml(save)}${bossrushBannerHtml(save)}`,
      worldboss: `${worldBossBannerHtml(save)}`,
    };
    body = `${tabsHtml}<div class="challenge-tab-panel" role="tabpanel">${panels[challengeTab]}</div>`;
  } else if (section === 'realm') {
    body = `${townMapHtml(save, app.townBuilding, mission)}
    <div id="town-panel-host">${townPanelHtml(save, app.townBuilding)}</div>`;
  }
  const sectionHead = {
    warband: {
      kicker: 'Conquest of Azeroth',
      title: 'Your warband',
      lede: `${rosterIds.length} of ${BOSSES_COUNT_TOTAL()} bosses bound · Link rises each time a boss wins a battle.`,
    },
    challenges: {
      kicker: 'Conquest of Azeroth',
      title: 'Challenges',
      lede: 'Optional modes, separate from the campaign acts — daily trials, side trials, the World Boss solo duel, the Endless Gauntlet and Boss Rush.',
    },
    realm: {
      kicker: 'Realm management',
      title: 'Town',
      lede: 'A living map of your realm — click any building to manage upgrades, shop, farming, training, champions and kingdom facilities.',
    },
  }[section];
  const baseHead = section === 'campaign'
    ? `<div class="hero map-hero">
      <div class="map-hero-main">
        <div class="map-hero-title">
          <p class="kicker">A tactical boss-battler</p>
          <h1>Conquest of Azeroth</h1>
        </div>
        <div class="map-hero-actions">
          <a class="btn ghost small" href="#/town">← Town</a>
          ${nextStage
            ? `<a class="btn primary" href="${nextHref}">${esc(nextLabel)} →</a>`
            : (Save.canBeginNewGamePlus(save)
              ? `<button class="btn primary" type="button" data-ngplus>Begin New Game+ ${ngPlus + 1} →</button><span class="complete-pill">All ${STAGES.length} acts cleared</span>`
              : `<span class="complete-pill">All ${STAGES.length} acts cleared · NG+${ngPlus} max</span>`)}
        </div>
      </div>
      <p class="progress-line">${clearedCount} / ${STAGES.length} acts cleared${ngPlus > 0 ? ` · <span class="ng-tag">NG+${ngPlus}</span>` : ''} · ${rosterIds.length} bosses bound · <span class="renown-tag">Renown ${save.renown || 0}</span> · <span class="gold-tag">Gold ${save.gold || 0}</span> · <span class="produce-tag">Produce ${save.produce || 0}</span> · <span class="slot-note">Slot ${Save.activeSlot() + 1}</span>${complete && ngPlus === 0 ? ' · the realms are yours' : ''}</p>
    </div>`
    : section === 'realm'
      ? `<div class="town-page-head">
        <div class="town-page-title">
          <p class="kicker">Your realm</p>
          <h1>Town</h1>
          <p class="town-welcome">${clearedCount} of ${STAGES.length} acts cleared · ${rosterIds.length} of ${BOSSES_COUNT_TOTAL()} bosses bound${dailyCleared ? ' · Daily trial cleared' : ''}</p>
        </div>
        <div class="town-head-side">
          <div class="town-resources">
            <span class="renown-tag">Renown ${save.renown || 0}</span>
            <span class="gold-tag">Gold ${save.gold || 0}</span>
            <span class="produce-tag">Produce ${save.produce || 0}</span>
          </div>
          <div class="town-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${STAGES.length}" aria-valuenow="${clearedCount}" aria-label="Campaign progress"><span style="width:${Math.round((clearedCount / STAGES.length) * 100)}%"></span></div>
        </div>
      </div>`
      : `<div class="page-head">
        <div>
          <p class="kicker">${esc(sectionHead.kicker)}</p>
          <h1>${esc(sectionHead.title)}</h1>
          <p class="lede">${esc(sectionHead.lede)}</p>
        </div>
        <a class="btn ghost small" href="#/town">← Town</a>
      </div>`;

  $('#screen').innerHTML = `
  <section class="screen map-screen ${section === 'campaign' ? '' : 'page-screen '}map-${section}">
    ${baseHead}
    <div class="map-body">${body}</div>
  </section>`;
  if (!preserveScroll) window.scrollTo(0, 0);
  const screen = $('.map-screen');
  if (screen) {
    screen.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.diff;
        if (!(id in DIFFICULTIES) || app.save.difficulty === id) return;
        app.save.difficulty = id;
        Save.persistSave(app.save);
        showMap('campaign', true);
      });
    });
    screen.querySelectorAll('[data-town-focus]').forEach((btn) => {
      btn.addEventListener('click', () => {
        app.townBuilding = btn.dataset.townFocus;
        showMap('realm', true);
        const panel = $('#town-panel-host .town-panel');
        if (panel) {
          const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          panel.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
        }
      });
    });
    screen.querySelectorAll('[data-town-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        app.townBuilding = null;
        showMap('realm', true);
      });
    });
    screen.querySelectorAll('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => { if (Save.upgradeBuilding(app.save, btn.dataset.upgrade)) showMap('realm', true); });
    });
    const dailyBtn = screen.querySelector('[data-daily]');
    if (dailyBtn) dailyBtn.addEventListener('click', () => startDailyBattle(daily));
    screen.querySelectorAll('[data-realm-facility]').forEach((sel) => {
      sel.addEventListener('change', () => { if (Save.setRealmFacility(app.save, sel.dataset.realmFacility, sel.value)) showMap('realm', true); });
    });
    const ngBtn = screen.querySelector('[data-ngplus]');
    if (ngBtn) ngBtn.addEventListener('click', () => {
      const next = ngPlus + 1;
      if (!window.confirm(`Begin New Game+ ${next}? Enemy power rises by +15% per NG+ level, NG+ affixes activate, and the acts lock again, but you keep every boss, Link, level, relic, upgrade and resource.`)) return;
      if (Save.beginNewGamePlus(app.save)) {
        app.squad = [];
        app.squadStageId = null;
        app.battle = null;
        navigate('#/town');
      }
    });
  }
  return null;
}

const BOSSES_COUNT_TOTAL = () => STARTER_BOSSES.length + STAGES.length + MINION_RECRUITS.length;

// Challenge modes return to their own Challenges sub-tab instead of the campaign.
function challengeReturnTarget(stageId, isDaily = false) {
  if (isDaily) return { href: '#/challenges/daily', returnLabel: 'Return to Daily Trial', backLabel: '← Daily Trial' };
  if (TRIAL_BY_ID[stageId]) return { href: '#/challenges/trials', returnLabel: 'Return to Side trials', backLabel: '← Side trials' };
  if (stageId === GAUNTLET_ID || stageId === BOSSRUSH_ID) return { href: '#/challenges/endless', returnLabel: 'Return to Endless', backLabel: '← Endless' };
  if (stageId === WORLDBOSS_ID) return { href: '#/challenges/worldboss', returnLabel: 'Return to World Boss', backLabel: '← World Boss' };
  return { href: '#/map', returnLabel: 'Return to the war map', backLabel: '← War map' };
}
const stageFor = (id) => STAGE_BY_ID[id] || TRIAL_BY_ID[id] || PREFIGHT_BY_ID[id] || (id === GAUNTLET_ID ? GAUNTLET_STAGE : null) || (id === BOSSRUSH_ID ? BOSSRUSH_STAGE : null) || (id === WORLDBOSS_ID ? WORLDBOSS_STAGE : null);
const levelMapFor = () => {
  const out = {};
  for (const id of Save.rosterIds(app.save)) out[id] = Save.levelOf(app.save, id);
  return out;
};
const championRankMap = () => {
  const out = {};
  for (const c of CHAMPIONS) out[c.id] = Save.championRankOf(app.save, c.id);
  return out;
};
const xpBar = (info) => `<div class="xpbar" title="XP ${info.xp}${info.next ? ` / ${info.next}` : ' (max)'}"><span style="width:${info.pct}%"></span></div>`;

// ---------------------------------------------------------------------------
// Screen: warband picker
// ---------------------------------------------------------------------------
function enemyList(stage, scale = stage.scale) {
  return stage.enemies.map((e) => {
    const b = BOSSES[e.boss];
    const hp = Math.round(b.hp * scale);
    const atk = Math.round(b.atk * scale);
    const champ = e.championId ? CHAMPION_BY_ID[e.championId] : null;
    return `
    <li style="--tc:${TYPES[b.type].color}">
      ${medallion(b.id, 'sm')}
      <div class="el-body">
        <div class="el-name">${esc(b.name)}${e.isBoss ? ' <span class="boss-tag">BOSS</span>' : ''}${BOSSES[e.boss].phase2 ? ' <span class="phase-tag">2-PHASE</span>' : ''}${e.recruit ? ' <span class="recruit-tag">RECRUIT</span>' : ''}${champ ? ` <span class="champ-tag">${esc(champ.name)} · ${esc(champ.skill.name)}</span>` : ''}</div>
        <div class="muted small">${typeChip(b.type)} HP ${hp} · ATK ${atk} · DEF ${b.def} · SPD ${b.spd} · MV ${b.move} · RNG ${b.range}</div>
        <div class="muted small"><b>${esc(b.skill.name)}</b> — ${esc(b.skill.desc)}</div>
        ${champ ? `<div class="muted small"><b>Champion: ${esc(champ.skill.name)}</b> — ${esc(champ.skill.desc)}</div>` : ''}
      </div>
    </li>`;
  }).join('');
}

function pickerCard(bossId) {
  const b = BOSSES[bossId];
  const link = Save.linkOf(app.save, bossId);
  const lvl = Save.levelOf(app.save, bossId);
  const xp = Save.xpInfo(app.save, bossId);
  const st = R.playerStats(bossId, link, app.save.buildings, lvl);
  const idx = app.squad.findIndex((p) => p.bossId === bossId);
  const selected = idx >= 0;
  const energy = Save.energyOf(app.save, bossId);
  const resting = energy <= 0 && !selected;
  const full = app.squad.length >= SQUAD_CAP && !selected;
  const pick = selected ? app.squad[idx] : null;
  const ascended = link >= LINK_MAX;
  const evolved = link >= EVOLUTION.link && link < LINK_MAX;
  const ownedRelics = Save.unlockedRelics(app.save);
  const equipped = Save.equippedRelic(app.save, bossId);
  const equippedItem = Save.equippedItem(app.save, bossId);
  const hasItems = ITEMS.some((it) => Save.itemStock(app.save, it.id) > 0);
  const pickChamp = pick && pick.championId ? CHAMPION_BY_ID[pick.championId] : null;
  const perfect = !!(pickChamp && pickChamp.type === b.type);
  const options = CHAMPIONS.map((c) => {
    const usedByOther = app.squad.some((p) => p.bossId !== bossId && p.championId === c.id);
    const sel = pick && pick.championId === c.id ? ' selected' : '';
    const rank = Save.championRankOf(app.save, c.id);
    return `<option value="${c.id}"${sel}${usedByOther ? ' disabled' : ''}>${esc(c.name)} · ${esc(c.skill.name)} (${esc(TYPES[c.type] ? TYPES[c.type].name : '')}) · Rank ${rank}${usedByOther ? ' (taken)' : ''}</option>`;
  }).join('');
  const pickChampRank = pick && pick.championId ? Save.championRankInfo(app.save, pick.championId) : null;
  const itemOptions = ITEMS.map((it) => {
    const avail = Save.availableItemCount(app.save, it.id, bossId);
    const sel = equippedItem === it.id ? ' selected' : '';
    return `<option value="${it.id}"${sel}${avail < 1 && equippedItem !== it.id ? ' disabled' : ''}>${esc(it.name)} ×${avail} — ${esc(it.desc)}</option>`;
  }).join('');
  const relicOptions = ownedRelics.map((r) => {
    const usedByOther = app.save.equipment && Object.entries(app.save.equipment).some(([bid, rid]) => bid !== bossId && rid === r.id);
    const sel = equipped === r.id ? ' selected' : '';
    return `<option value="${r.id}"${sel}${usedByOther ? ' disabled' : ''}>${esc(r.name)} — ${esc(r.desc)}${usedByOther ? ' (equipped)' : ''}</option>`;
  }).join('');
  return `
  <div class="roster-card pick ${selected ? 'selected' : ''} ${full ? 'dim' : ''} ${resting ? 'resting' : ''}" data-boss="${bossId}" role="button" tabindex="0" aria-pressed="${selected}" style="--tc:${TYPES[b.type].color}">
    <div class="rc-head">
      ${medallion(bossId, `lg${evolved ? ' evolved' : ''}`, ascended)}
      <div class="rc-body">
        <div class="rc-name">${esc(b.name)} <em>${esc(b.epithet)}</em></div>
        <div class="rc-meta">${typeChip(b.type)} <span class="link-tag">Link ${link}%</span> <span class="lvl-tag">Lv ${lvl}</span><span class="energy-tag${energy <= 0 ? ' empty' : ''}">⚡ ${energy}/${ENERGY_MAX}</span>${ascended ? ' <span class="ascend-tag">★ Ascended</span>' : evolved ? ' <span class="evolve-tag">✦ Evolved</span>' : ''}${perfect ? ' <span class="perfect-tag">★ Perfect Link</span>' : ''}</div>
        ${resting ? '<div class="rest-note">Resting — restore Energy in Market &amp; Training.</div>' : ''}
        ${linkBar(link)}
        ${xpBar(xp)}
      </div>
      <span class="pick-badge">${selected ? idx + 1 : '+'}</span>
    </div>
    <div class="rc-stats">HP ${st.hp} · ATK ${st.atk} · DEF ${st.def} · SPD ${st.spd} · MV ${st.move} · RNG ${st.range}</div>
    <div class="rc-skill"><b>${esc(b.skill.name)}</b> <span class="muted">(CD ${Math.max(1, b.skill.cd - (ascended ? ASCENSION.cdReduction : 0))}${ascended ? ' · ascended' : ''})</span><br>${esc(b.skill.desc)}</div>
    ${ascended ? `<div class="ascend-note">★ ${esc(ASCENSION.desc)}</div>` : ''}
    ${selected ? `<label class="champ-row" data-stop="1"><span>Champion</span><select data-champ="${bossId}" aria-label="Champion for ${esc(b.name)}">${options}</select></label>` : ''}
    ${selected && pickChampRank ? `<div class="champ-rank"><b>${esc(pickChamp.name)}</b> <span class="lvl-tag">Rank ${pickChampRank.rank}</span> <span class="muted small">${pickChampRank.maxed ? 'max rank' : `XP ${pickChampRank.xp} / ${pickChampRank.next}`} · +${pickChampRank.bonusPct}% HP/ATK to ${esc(b.name)}</span></div>` : ''}
    ${selected ? `<div class="perfect-note${perfect ? ' on' : ''}">${perfect ? `★ Perfect Link — ${esc(pickChamp.name)} matches ${esc(b.name)}'s element (+${PERFECT_LINK.linkBonus} Link per win).${pickChamp.perfectBoss === bossId ? ' Pairing them at Link 100 also evolves the champion skill.' : ''}` : `Pair a ${esc(TYPES[b.type].name)} champion for Perfect Link (+${PERFECT_LINK.linkBonus} Link per win).`}</div>` : ''}
    ${selected && (hasItems || equippedItem) ? `<label class="champ-row relic-row" data-stop="1"><span>Item</span><select data-item="${bossId}" aria-label="Held item for ${esc(b.name)}"><option value="">None</option>${itemOptions}</select></label>` : ''}
    ${selected && ownedRelics.length ? `<label class="champ-row relic-row" data-stop="1"><span>Relic</span><select data-relic="${bossId}" aria-label="Relic for ${esc(b.name)}"><option value="">None</option>${relicOptions}</select></label>` : ''}
  </div>`;
}

function renderSquadPickers() {
  const grid = $('#roster-grid');
  if (!grid) return;
  const ids = Save.rosterIds(app.save);
  grid.innerHTML = ids.map(pickerCard).join('');

  const list = $('#warband-list');
  if (list) {
    list.innerHTML = app.squad.length === 0
      ? '<li class="empty muted">Nobody picked yet. Choose at least one boss.</li>'
      : app.squad.map((p, i) => {
        const b = BOSSES[p.bossId];
        const c = CHAMPION_BY_ID[p.championId];
        const relId = Save.equippedRelic(app.save, p.bossId);
        const rel = relId ? RELIC_BY_ID[relId] : null;
        const pLink = Save.linkOf(app.save, p.bossId);
        const ascended = pLink >= LINK_MAX;
        const evolved = pLink >= EVOLUTION.link && pLink < LINK_MAX;
        const lvl = Save.levelOf(app.save, p.bossId);
        const itemId = Save.equippedItem(app.save, p.bossId);
        const item = itemId ? ITEM_BY_ID[itemId] : null;
        const perfect = c && c.type === b.type;
        return `<li style="--tc:${TYPES[b.type].color}">
          ${medallion(p.bossId, `sm${evolved ? ' evolved' : ''}`, ascended)}
          <div class="wb-body"><b>${esc(b.name)}${ascended ? ' ★' : ''}</b><span class="muted small">${esc(c.name)}${perfect ? ' ★' : ''} · ${esc(c.skill.name)}${rel ? ` · ${esc(rel.name)}` : ''}${item ? ` · ${esc(item.name)}` : ''} · Lv ${lvl}</span></div>
          <span class="order-num">${i + 1}</span>
        </li>`;
      }).join('');
  }
  const count = $('#warband-count');
  if (count) count.textContent = `${app.squad.length} / ${SQUAD_CAP} chosen`;
  const btn = $('#begin-btn');
  if (btn) {
    btn.disabled = app.squad.length === 0;
    btn.textContent = app.squad.length === 0
      ? 'Pick at least one boss'
      : `Begin battle · ${app.squad.length} boss${app.squad.length === 1 ? '' : 'es'}`;
  }
}

function freeChampion() {
  const used = new Set(app.squad.map((p) => p.championId));
  const c = CHAMPIONS.find((ch) => !used.has(ch.id));
  return (c || CHAMPIONS[0]).id;
}

function setItem(bossId, itemId) {
  if (!app.save.itemEquip) app.save.itemEquip = {};
  if (!itemId) { delete app.save.itemEquip[bossId]; Save.persistSave(app.save); renderSquadPickers(); return; }
  Save.setEquippedItem(app.save, bossId, itemId);
  renderSquadPickers();
}

function setRelic(bossId, relicId) {
  if (!app.save.equipment) app.save.equipment = {};
  if (!relicId) delete app.save.equipment[bossId];
  else app.save.equipment[bossId] = relicId;
  Save.persistSave(app.save);
  renderSquadPickers();
}

function togglePick(bossId) {
  const i = app.squad.findIndex((p) => p.bossId === bossId);
  if (i >= 0) app.squad.splice(i, 1);
  else {
    if (Save.energyOf(app.save, bossId) <= 0) return;
    if (app.squad.length >= SQUAD_CAP) return;
    app.squad.push({ bossId, championId: freeChampion() });
  }
  renderSquadPickers();
}

function showSquad(stageId) {
  app.stageId = stageId;
  if (app.squadStageId !== stageId) {
    app.squad = [];
    app.squadStageId = stageId;
  }
  // Drop picks for bosses no longer owned or out of Energy, and heal champion collisions.
  app.squad = app.squad.filter((p) => (p.bossId in app.save.roster) && Save.energyOf(app.save, p.bossId) > 0).slice(0, SQUAD_CAP);
  {
    const used = new Set();
    for (const p of app.squad) {
      if (!p.championId || used.has(p.championId)) p.championId = CHAMPIONS.find((c) => !used.has(c.id)).id;
      used.add(p.championId);
    }
  }
  // Fresh visit: pre-select the strongest available warband so one click starts the fight.
  if (app.squad.length === 0) {
    const ready = Save.rosterIds(app.save).filter((id) => Save.energyOf(app.save, id) > 0);
    app.squad = ready.slice(0, SQUAD_CAP)
      .map((bossId, i) => ({ bossId, championId: CHAMPIONS[i % CHAMPIONS.length].id }));
  }

  const stage = stageFor(stageId);
  const back = challengeReturnTarget(stageId);
  const bossEntry = stage.enemies.find((e) => e.isBoss);
  const bossDef = bossEntry ? BOSSES[bossEntry.boss] : null;
  const diff = difficultyDef(app.save.difficulty);
  const ngPlus = app.save.ngPlus || 0;
  const ngAffixList = NG_PLUS_AFFIXES.filter((a) => ngPlus >= a.minLevel);
  const scale = stage.scale * diff.mult * Save.ngPlusMult(app.save) * (stage.gauntlet ? gauntletWave(1).scale : 1);
  const modeLabel = stage.worldboss ? 'World Boss'
    : stage.bossrush ? 'Boss Rush'
      : stage.gauntlet ? 'Endless Gauntlet'
        : stage.prefight ? `Act ${STAGE_BY_ID[stage.actId].index} · Skirmish ${stage.order}`
          : stage.index ? `Act ${stage.index}` : 'Side Trial';

  // Only advertise element advantages the player can actually field right now.
  const enemyTypes = [...new Set(stage.enemies.map((e) => BOSSES[e.boss].type))];
  const counters = [...new Set(enemyTypes.map((t) => TYPES[t].losesTo))];
  const rosterTypes = new Set(Save.rosterIds(app.save).map((id) => BOSSES[id].type));
  const haveCounters = counters.filter((t) => rosterTypes.has(t));
  const missingCounters = counters.filter((t) => !rosterTypes.has(t));
  const vulnerable = [...new Set(enemyTypes.map((t) => TYPES[t].beats))].filter((t) => rosterTypes.has(t));
  const exploitHtml = `
    <p class="weak-line"><b>Exploit</b> ${haveCounters.length
      ? `${haveCounters.map(typeChip).join(' ')} <span class="muted small">— these deal +35% to this host</span>`
      : '<span class="muted small">no hard counter in your roster yet</span>'}${missingCounters.length
      ? `<span class="muted small"> · their weakness is ${missingCounters.map((t) => TYPES[t].name).join(' / ')} (not yet bound)</span>` : ''}</p>
    ${vulnerable.length
      ? `<p class="weak-line care-line"><b>Careful</b> <span class="small">this host deals +35% damage to your ${vulnerable.map(typeChip).join(' ')} bosses</span></p>`
      : ''}`;

  $('#screen').innerHTML = `
  <section class="screen squad-screen">
    <a class="back" href="${back.href}">${esc(back.backLabel)}</a>
    <div class="stage-head">
      <div class="stage-head-main">
        <p class="kicker">${modeLabel} · ${esc(stage.region)}${diff.id !== 'normal' ? ` · ${esc(diff.name)}` : ''}${ngPlus > 0 ? ` · NG+${ngPlus}` : ''}</p>
        <h1>${esc(stage.name)}</h1>
        <p class="lede">${esc(stage.intro)}</p>
        <p class="objective-line"><b>Objective</b> ${esc(objectiveText(stage.objective, bossDef ? bossDef.name : ''))}</p>
        ${stage.story && stage.story.length ? `<details class="story-box" open><summary>Story prologue</summary>${storyLinesHtml(stage)}</details>` : ''}
        ${exploitHtml}
      </div>
      <div class="enemy-panel">
        <h3>Enemy host <span class="muted small">${stage.enemies.length} units · power ${Math.round(scale * 100)}%</span></h3>
        ${ngAffixList.length ? `<div class="affix-row">NG+${ngPlus} affixes: ${ngAffixList.map((a) => `<span class="affix-tag" title="${esc(a.desc)}">${esc(a.name)}</span>`).join(' ')}</div>` : ''}
        <ul class="enemy-list">${enemyList(stage, scale)}</ul>
        ${stage.waves && stage.waves.length ? `<p class="wave-note muted small"><b>Reinforcements</b> ${stage.waves.map((w) => `round ${w.round}: ${w.enemies.map((e) => esc(BOSSES[e.boss].name)).join(', ')}`).join(' · ')}</p>` : ''}
      </div>
    </div>

    <div class="squad-layout">
      <div class="squad-pick">
        <h2 class="section-title">Choose your warband <span class="muted">— click a boss to add or remove it</span></h2>
        <div id="roster-grid" class="roster-grid"></div>
      </div>
      <aside class="warband-panel">
        <h2 class="section-title">Warband <span class="muted" id="warband-count"></span></h2>
        <ol id="warband-list" class="warband-list"></ol>
        <p class="hint muted small">Deployment order matches the order you pick. Each champion can only ride one boss per battle.</p>
        <button id="begin-btn" class="btn primary big stretch" type="button">Begin battle</button>
      </aside>
    </div>
  </section>`;

  const grid = $('#roster-grid');
  grid.addEventListener('click', (e) => {
    if (e.target.closest('[data-stop]') || e.target.closest('select')) return;
    const card = e.target.closest('[data-boss]');
    if (card) togglePick(card.dataset.boss);
  });
  grid.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('[data-stop]')) return;
    const card = e.target.closest('[data-boss]');
    if (card) { e.preventDefault(); togglePick(card.dataset.boss); }
  });
  grid.addEventListener('change', (e) => {
    const itemSel = e.target.closest('select[data-item]');
    if (itemSel) { setItem(itemSel.dataset.item, itemSel.value); return; }
    const relicSel = e.target.closest('select[data-relic]');
    if (relicSel) { setRelic(relicSel.dataset.relic, relicSel.value); return; }
    const sel = e.target.closest('select[data-champ]');
    if (!sel) return;
    const pick = app.squad.find((p) => p.bossId === sel.dataset.champ);
    if (pick) { pick.championId = sel.value; renderSquadPickers(); }
  });
  $('#begin-btn').addEventListener('click', () => {
    if (app.squad.length === 0) return;
    startBattle(stageId);
  });

  renderSquadPickers();
  window.scrollTo(0, 0);
  return null;
}

function startDailyBattle(challenge) {
  const linkMap = {};
  for (const pick of challenge.squad) linkMap[pick.bossId] = challenge.link;
  const squad = challenge.squad.map((p) => ({
    ...p,
    relicId: Save.equippedRelic(app.save, p.bossId),
  }));
  app.battle = R.createBattle({
    stageId: challenge.stageId, squad, linkMap,
    difficulty: challenge.difficulty,
    upgrades: app.save.buildings,
    levels: levelMapFor(),
    championRanks: championRankMap(),
  });
  app.battle.isDaily = true;
  app.battle.dailyDate = challenge.dateKey;
  app.ui = null;
  navigate(`#/battle/${challenge.stageId}`);
}

function startBattle(stageId) {
  if (app.squad.length === 0) return;
  if (app.squad.some((p) => Save.energyOf(app.save, p.bossId) < ENERGY_BATTLE_COST)) return;
  const squad = app.squad.map((p) => {
    Save.spendEnergy(app.save, p.bossId, ENERGY_BATTLE_COST);
    return {
      ...p,
      relicId: Save.equippedRelic(app.save, p.bossId),
      itemId: Save.consumeItemForBattle(app.save, p.bossId),
    };
  });
  Save.persistSave(app.save);
  app.battle = R.createBattle({
    stageId, squad, linkMap: app.save.roster,
    difficulty: app.save.difficulty,
    upgrades: app.save.buildings,
    levels: levelMapFor(),
    ngPlus: app.save.ngPlus || 0,
    championRanks: championRankMap(),
  });
  if (TRIAL_BY_ID[stageId]) {
    app.battle.isTrial = true;
    app.battle.trialId = stageId;
  }
  if (PREFIGHT_BY_ID[stageId]) {
    app.battle.isPrefight = true;
    app.battle.prefightId = stageId;
  }
  if (stageId === GAUNTLET_ID) app.battle.isGauntlet = true;
  if (stageId === BOSSRUSH_ID) app.battle.isBossRush = true;
  if (stageId === WORLDBOSS_ID) app.battle.isWorldBoss = true;
  app.ui = null;
  navigate(`#/battle/${stageId}`);
}

// ---------------------------------------------------------------------------
// Screen: battle
// ---------------------------------------------------------------------------
function battleHtml(stage, difficultyName, isDaily = false, ngPlus = 0) {
  const back = challengeReturnTarget(stage && stage.id, isDaily);
  const bossEntry = stage.enemies.find((e) => e.isBoss);
  const objective = stage.objective.type === 'assassinate'
    ? `Slay ${esc(BOSSES[bossEntry.boss].name)}`
    : objectiveShort(stage.objective);
  const diffTag = difficultyName && difficultyName !== 'Normal'
    ? `<span class="diff-tag">${esc(difficultyName)}</span>` : '';
  const dailyTag = isDaily ? '<span class="diff-tag daily-tag">Daily Trial</span>' : '';
  const ngTag = ngPlus > 0 ? `<span class="diff-tag ng-tag">NG+${ngPlus}</span>` : '';
  return `
  <section class="screen battle-screen">
    <div class="battle-top">
      <a class="back" href="${back.href}" title="Abandon this battle">← Retreat</a>
      <div class="battle-title">
        <h1>${esc(stage.name)}</h1>
        <span class="obj-tag">${objective}</span>
        ${diffTag}${ngTag}${dailyTag}
        <span id="obj-progress" class="obj-progress"></span>
      </div>
      <div class="round-badge">Round <strong id="round-num">1</strong></div>
      <button id="threat-btn" class="btn ghost small speed-btn" type="button" title="Show tiles enemies can attack next turn (T)" aria-pressed="false">Threat</button>
      <button id="speed-btn" class="btn ghost small speed-btn" type="button" title="Toggle faster enemy turns">Speed 1×</button>
      <button id="sound-btn" class="btn ghost small speed-btn" type="button" title="Toggle sound effects" aria-pressed="false">Sound OFF</button>
    </div>
    <div class="battle-layout">
      <div class="board-col">
        <div class="board-wrap">
          <canvas id="board" width="640" height="576" aria-label="Battlefield"></canvas>
          <div id="banner" class="banner" role="status" aria-live="polite"></div>
          <div id="result" class="result hidden" role="region" aria-label="Battle result" aria-live="polite"></div>
        </div>
        <div class="action-bar">
          <div id="preview" class="preview-line"></div>
          <div class="actions">
            <button id="btn-attack" class="btn action" type="button">Attack</button>
            <button id="btn-skill" class="btn action" type="button">Boss Skill</button>
            <button id="btn-champion" class="btn action" type="button">Champion Skill</button>
            <button id="btn-undo" class="btn action ghost" type="button">↩ Undo</button>
            <button id="btn-end" class="btn action ghost" type="button">End Turn</button>
          </div>
        </div>
      </div>
      <aside class="battle-side">
        <div id="active-card" class="card active-card"></div>
        <div id="inspect-card" class="card inspect-card"></div>
        <div id="queue-card" class="card queue-card"></div>
        <div id="log-card" class="card log-card"><h3>Battle log</h3><ul id="log-list"></ul></div>
      </aside>
    </div>
  </section>`;
}

function later(fn, ms) {
  const ui = app.ui;
  if (!ui) return 0;
  // "Speed" just shortens every battle-flow timer (enemy turns, floaties' pacing, auto-end).
  const wait = ui.fast ? Math.round(ms * 0.4) : ms;
  const id = window.setTimeout(() => {
    if (app.ui === ui) {
      const i = ui.timers.indexOf(id);
      if (i >= 0) ui.timers.splice(i, 1);
    }
    fn();
  }, wait);
  ui.timers.push(id);
  return id;
}

function updateSpeedButton() {
  const el = app.battleEls && app.battleEls.speedBtn;
  const ui = app.ui;
  if (!el || !ui) return;
  const label = ui.fast ? 'Speed 2.5×' : 'Speed 1×';
  if (el.dataset.label !== label) {
    el.textContent = label;
    el.dataset.label = label;
  }
  el.classList.toggle('active', !!ui.fast);
  el.setAttribute('aria-pressed', ui.fast ? 'true' : 'false');
}

function toggleSpeed() {
  const ui = app.ui;
  if (!ui) return;
  ui.fast = !ui.fast;
  app.save.fast = ui.fast;
  Save.persistSave(app.save);
  updateSpeedButton();
}

function updateThreatButton() {
  const el = app.battleEls && app.battleEls.threatBtn;
  const ui = app.ui;
  if (!el || !ui) return;
  el.classList.toggle('active', !!ui.showThreat);
  el.setAttribute('aria-pressed', ui.showThreat ? 'true' : 'false');
  const label = ui.showThreat ? 'Threat ON' : 'Threat';
  if (el.dataset.label !== label) {
    el.textContent = label;
    el.dataset.label = label;
  }
}

function toggleThreat() {
  const ui = app.ui;
  if (!ui) return;
  ui.showThreat = !ui.showThreat;
  refresh();
}

function updateSoundButton() {
  const el = app.battleEls && app.battleEls.soundBtn;
  if (!el) return;
  const on = !!app.save.sound;
  el.classList.toggle('active', on);
  el.setAttribute('aria-pressed', on ? 'true' : 'false');
  const label = on ? 'Sound ON' : 'Sound OFF';
  if (el.dataset.label !== label) {
    el.textContent = label;
    el.dataset.label = label;
  }
}

function toggleSound() {
  const on = !app.save.sound;
  app.save.sound = on;
  setSoundEnabled(on);
  Save.persistSave(app.save);
  if (on) playSfx('click');
  updateSoundButton();
}

// Map battle events to one sound per category so AoE hits don't stack into noise.
function playEventSounds(events) {
  if (!events || events.length === 0) return;
  const sounds = new Set();
  for (const e of events) {
    if (e.type === 'damage') sounds.add(e.mult > 1 ? 'strong' : 'hit');
    else if (e.type === 'heal') sounds.add('heal');
    else if (e.type === 'buff' || e.type === 'cleanse') sounds.add('buff');
    else if (e.type === 'slow' || e.type === 'status' || e.type === 'burn' || e.type === 'hazard') sounds.add('debuff');
    else if (e.type === 'kill') sounds.add('kill');
    else if (e.type === 'phase') sounds.add('phase');
    else if (e.type === 'break' || e.type === 'crack') sounds.add('break');
    else if (e.type === 'recruit') sounds.add('recruit');
    else if (e.type === 'revive') sounds.add('revive');
    else if (e.type === 'push' || e.type === 'pull') sounds.add('move');
  }
  for (const name of sounds) playSfx(name);
}

function setBanner(text, kind) {
  const el = app.battleEls && app.battleEls.banner;
  if (!el) return;
  el.textContent = text;
  el.className = `banner show ${kind || ''}`;
  window.clearTimeout(el._hideTimer);
  el._hideTimer = window.setTimeout(() => el.classList.remove('show'), 1400);
}

// --- sidebar fragments -----------------------------------------------------
function hpClass(pct) {
  return pct > 50 ? '' : pct > 25 ? 'warn' : 'crit';
}

function statusTagsHtml(u) {
  const out = [];
  const left = (s) => (typeof s.turns === 'number' ? ` · ${s.turns}` : '');
  const get = (kind) => R.statusOf(u, kind);
  const tag = (cls, kind, label) => `<span class="stag ${cls}" title="${esc(STATUS_INFO[kind] || '')}">${label}</span>`;
  const slow = get('slow');
  if (slow) out.push(tag('slow', 'slow', `${STATUS_LABELS.slow}${left(slow)}`));
  const root = get('root');
  if (root) out.push(tag('root', 'root', `${STATUS_LABELS.root}${left(root)}`));
  const burn = get('burn');
  if (burn) out.push(tag('burn', 'burn', `${STATUS_LABELS.burn} ${burn.dmg}${left(burn)}`));
  const silence = get('silence');
  if (silence) out.push(tag('silence', 'silence', `${STATUS_LABELS.silence}${left(silence)}`));
  const vuln = get('vulnerable');
  if (vuln) out.push(tag('vuln', 'vulnerable', `${STATUS_LABELS.vulnerable} +${vuln.pct}%${left(vuln)}`));
  const atkUp = get('atkUp');
  if (atkUp) out.push(tag('buff', 'atkUp', `+${atkUp.pct}% ATK${left(atkUp)}`));
  const haste = get('haste');
  if (haste) out.push(tag('buff', 'haste', `+${haste.add} Move${left(haste)}`));
  if (R.shieldOf(u) > 0) out.push(tag('shield', 'shield', `Shield ${R.shieldOf(u)}`));
  return out;
}

function statusNotesHtml(u) {
  const kinds = [];
  for (const s of u.statuses) if (!kinds.includes(s.kind)) kinds.push(s.kind);
  if (kinds.length === 0) return '';
  const lines = kinds.map((kind) => {
    const label = STATUS_LABELS[kind] || kind;
    const info = STATUS_INFO[kind];
    return info ? `<li><b>${esc(label)}</b> — ${esc(info)}</li>` : '';
  }).join('');
  return `<ul class="status-notes">${lines}</ul>`;
}

function skillShapeText(skill) {
  if (skill.shape === 'single') return `Single target · range ${skill.range}`;
  if (skill.shape === 'burst') return `Plus blast · range ${skill.range}, radius ${skill.radius}`;
  if (skill.shape === 'self') return `Self aura · radius ${skill.radius}`;
  if (skill.shape === 'line') return `Piercing line · length ${skill.length}`;
  if (skill.shape === 'cone') return `Cone · length ${skill.length}`;
  return String(skill.shape);
}

function tileInfoHtml(st, u) {
  if (!st) return '';
  const t = R.terrainAt(st, u.x, u.y);
  const info = {
    floor: { label: 'Open floor', desc: 'No special effect.', cls: '' },
    high: { label: 'High ground', desc: '+25% damage dealt while standing here.', cls: 'good' },
    lava: {
      label: 'Lava',
      desc: u.type === 'fire' ? 'Fire unit: heals 3 HP at the end of its turn.' : '5 damage at the end of its turn (costs 2 movement to enter).',
      cls: u.type === 'fire' ? 'good' : 'bad',
    },
    rough: { label: 'Rubble', desc: 'Costs 2 movement to enter.', cls: '' },
    water: { label: 'Water', desc: 'Impassable; line of sight passes over it.', cls: '' },
    wall: { label: 'Wall', desc: 'Blocks movement and line of sight.', cls: '' },
    cracked: { label: 'Cracked wall', desc: 'Blocks movement and line of sight until shattered.', cls: '' },
  }[t] || { label: t, desc: '', cls: '' };
  return `<div class="tile-info ${info.cls}"><b>${esc(info.label)}</b> · tile (${u.x + 1}, ${u.y + 1}) — ${esc(info.desc)}</div>`;
}

function matchupHtml(st, u) {
  const tt = TYPES[u.type];
  const beats = TYPES[tt.beats];
  const loses = TYPES[tt.losesTo];
  let vs = '';
  const active = st ? R.activeUnit(st) : null;
  if (st && active && active.uid !== u.uid && active.team !== u.team) {
    const out = typeMult(active.type, u.type);
    const inc = typeMult(u.type, active.type);
    const fmt = (m) => (m > 1 ? `+${Math.round((m - 1) * 100)}%` : m < 1 ? `−${Math.round((1 - m) * 100)}%` : 'neutral');
    const cls = (m) => (m > 1 ? 'eff-up' : m < 1 ? 'eff-down' : '');
    vs = `<div class="matchup-vs"><b>Vs ${esc(active.name)}:</b> ${esc(active.name)} deals <span class="${cls(out)}">${fmt(out)}</span> to ${esc(u.name)} · ${esc(u.name)} deals <span class="${cls(inc)}">${fmt(inc)}</span> back.</div>`;
  }
  return `<div class="matchup-box">
    <div class="matchup-row"><span>Strong vs ${typeChip(tt.beats)} <em class="eff-up">+35%</em></span><span>Weak to ${typeChip(tt.losesTo)} <em class="eff-down">−25%</em></span></div>
    ${vs}
  </div>`;
}

function unitCardHtml(u, st = null) {
  const b = BOSSES[u.bossId];
  const champ = u.championId ? CHAMPION_BY_ID[u.championId] : null;
  const skill = b.skill;
  const cdText = u.skillCd > 0 ? `Cooling down · ${u.skillCd} turn${u.skillCd > 1 ? 's' : ''}` : 'Ready';
  const statusTags = statusTagsHtml(u);
  const statusNotes = statusNotesHtml(u);
  const pct = Math.max(0, Math.round((u.hp / u.maxHp) * 100));
  const shield = R.shieldOf(u);
  const relic = u.relicId ? RELIC_BY_ID[u.relicId] : null;
  const item = u.itemId ? ITEM_BY_ID[u.itemId] : null;
  const champEff = R.championSkillFor(u);
  const isPlayer = u.team === 'player';
  const energy = isPlayer && !u.npc ? Save.energyOf(app.save, u.bossId) : null;
  const champInfo = isPlayer && u.championId ? Save.championRankInfo(app.save, u.championId) : null;
  const high = st ? R.terrainDamageMult(st, u) > 1 : false;
  const rooted = R.hasStatus(u, 'root');
  const phase2 = BOSSES[u.bossId].phase2;
  return `
  <div class="card-head" style="--tc:${TYPES[b.type].color}">
    ${medallion(u.bossId, `md${u.evolved ? ' evolved' : ''}`, !!u.ascended)}
    <div class="card-title">
      <div class="ct-name">${esc(b.name)}${u.ascended ? ' <span class="ascend-tag">★ Ascended</span>' : u.evolved ? ' <span class="evolve-tag">✦ Evolved</span>' : ''}${u.perfectLink ? ' <span class="perfect-tag">★ Perfect Link</span>' : ''}${u.championEvolved ? ' <span class="perfect-tag">★ Evolved Champion</span>' : ''}${u.phase > 1 ? ' <span class="phase-tag">PHASE 2</span>' : ''}${u.protected ? ' <span class="protect-tag">PROTECT</span>' : u.npc ? ' <span class="ally-tag">ALLY</span>' : ''}${u.recruitTarget ? ' <span class="recruit-tag">RECRUIT</span>' : ''}${u.isBoss ? ' <span class="boss-tag">BOSS</span>' : ''}</div>
      <div class="ct-sub">${esc(u.phase > 1 && u.phaseName ? u.phaseName : b.epithet)}</div>
      <div class="ct-tags">${typeChip(b.type)}<span class="${isPlayer ? 't-player' : 't-enemy'}">${isPlayer ? 'Your warband' : 'Enemy'}</span>${(u.affixes || []).map((id) => { const a = NG_PLUS_AFFIX_BY_ID[id]; return a ? `<span class="affix-tag" title="${esc(a.desc)}">${esc(a.name)}</span>` : ''; }).join('')}</div>
    </div>
  </div>
  <div class="unit-meta">
    ${isPlayer ? `<span class="link-tag">Link ${u.link || 0}%</span>` : '<span class="muted small">Enemy commander</span>'}
    ${isPlayer ? `<span class="lvl-tag">Lv ${u.level || 1}</span>` : ''}
    ${energy !== null ? `<span class="energy-tag${energy <= 0 ? ' empty' : ''}">⚡ ${energy}/${ENERGY_MAX}</span>` : ''}
    <span class="muted small">ATK ${Math.round(u.atk)}${high ? ' (+25% high ground)' : ''}</span>
  </div>
  <div class="hpbar ${hpClass(pct)}"><span style="width:${pct}%"></span><b>${u.hp} / ${u.maxHp} HP${shield > 0 ? ` · Shield ${shield}` : ''}</b></div>
  ${statusTags.length ? `<div class="status-row">${statusTags.join('')}</div>${statusNotes}` : ''}
  <div class="stat-row">
    <span title="Effective ATK including buffs">ATK <b>${Math.round(R.effAtk(u))}</b>${high ? ' ▲' : ''}</span>
    <span>DEF <b>${u.def}</b></span>
    <span>SPD <b>${u.spd}</b></span>
    <span>MOVE <b>${R.moveRange(u)}</b>${rooted ? ' (rooted)' : ''}</span>
    <span>RNG <b>${u.range}</b></span>
  </div>
  ${tileInfoHtml(st, u)}
  ${matchupHtml(st, u)}
  <div class="skill-block">
    <div class="sk-head"><b>${esc(skill.name)}</b><span class="cd ${u.skillCd > 0 ? 'cool' : 'ready'}">${cdText}</span></div>
    <div class="skill-meta">${esc(skillShapeText(skill))} · ${Math.round(skill.power * 100)}% ATK${u.ascended ? ' (×1.15)' : ''} · CD ${u.skillCdMax || skill.cd}${skillEffectsText(skill)}</div>
    <p>${esc(skill.desc)}</p>
  </div>
  ${phase2 && u.team === 'enemy' ? `<div class="phase-note${u.phase > 1 ? ' active' : ''}">${u.phase > 1 ? `Phase 2: ${esc(u.phaseName)} — powered up and brood summoned.` : `Two-phase boss — rises once as ${esc(phase2.name)} with a summoned brood.`}</div>` : ''}
  ${u.recruitTarget ? `<div class="recruit-note">Defeat this unit during a victorious battle to recruit ${esc(b.name)} for free.</div>` : ''}
  ${u.protected ? `<div class="protect-note">Protect this ally — if they fall, the trial is lost.</div>` : ''}
  ${relic ? `<div class="relic-block"><b>${esc(relic.name)}</b> — ${esc(relic.desc)}</div>` : ''}
  ${item ? `<div class="item-block"><b>${esc(item.name)}${u.itemUsed ? ' (used)' : ''}</b> — ${esc(item.desc)}</div>` : ''}
  ${u.perfectLink ? `<div class="perfect-block"><b>★ Perfect Link</b> — champion matches element (+${PERFECT_LINK.linkBonus} Link per victory).</div>` : ''}
  ${u.ascended ? `<div class="ascend-block"><b>★ Ascended</b> — +10% HP/ATK, +15% Boss Skill power, −1 cooldown.</div>` : u.evolved ? `<div class="ascend-block"><b>✦ Evolved</b> — +8% HP/ATK at Link 50.</div>` : ''}
  ${champ ? `<div class="skill-block champ">
    <div class="sk-head"><b>${esc(champ.name)} · ${esc(champ.skill.name)}${u.championEvolved ? ' ★' : ''}${(u.championRank || 1) > 1 ? ` · Rank ${u.championRank}` : ''}</b><span class="cd ${u.championUsed ? 'used' : 'ready'}">${u.championUsed ? 'Used' : u.championEvolved ? 'Evolved · once per battle' : 'Once per battle'}</span></div>
    <p>${esc(champEff ? champEff.desc : champ.skill.desc)}${(u.championRank || 1) > 1 ? ` <span class="muted small">Champion Rank ${u.championRank} (+${Math.round(((u.championRank || 1) - 1) * 2)}% HP/ATK).</span>` : ''}</p>
    ${champInfo ? `<div class="champ-xp-line">${xpBar(champInfo)}<span class="muted small">${champInfo.maxed ? 'Max rank' : `Champion XP ${champInfo.xp} / ${champInfo.next}`} · ${esc(TYPES[champ.type].name)} affinity${champ.perfectBoss === u.bossId ? ' · perfect boss' : ''}</span></div>` : ''}
  </div>` : ''}`;
}

function queueHtml(st) {
  const rows = [];
  for (let i = st.turnIdx; i < st.order.length; i++) {
    const u = R.getUnit(st, st.order[i]);
    if (!u || !u.alive) continue;
    const b = BOSSES[u.bossId];
    const active = st.activeUid === u.uid;
    const pct = Math.max(0, Math.round((u.hp / u.maxHp) * 100));
    rows.push(`
      <li class="tq-row ${active ? 'now' : ''} ${u.team === 'enemy' ? 'foe' : ''}" style="--tc:${TYPES[b.type].color}">
        ${medallion(u.bossId, `xs${u.evolved ? ' evolved' : ''}`, !!u.ascended)}
        <span class="tq-name">${esc(b.name)}</span>
        <span class="tq-hp"><i style="width:${pct}%"></i></span>
        <span class="tq-spd">${u.spd}</span>
      </li>`);
  }
  return `<h3>Turn order <span class="muted small">round ${st.round} · by Speed</span></h3>
    <ul class="turn-queue">${rows.length ? rows.join('') : '<li class="muted small">No units left this round.</li>'}</ul>`;
}

function logHtml(st) {
  const lines = st.log.slice(-9).reverse();
  return `<h3>Battle log</h3><ul class="log-list">${lines.map((l) => `<li><span class="log-round">R${l.round}</span>${esc(l.text)}</li>`).join('')}</ul>`;
}

// --- previews ---------------------------------------------------------------
function previewChip(p) {
  const cls = p.mult > 1 ? 'eff-up' : p.mult < 1 ? 'eff-down' : '';
  const arrow = p.mult > 1 ? ' ▲' : p.mult < 1 ? ' ▼' : '';
  let out = `<span class="pv ${cls}"><b>${esc(p.name)}</b> −${p.amount}${arrow}`;
  if (p.highGround) out += ' <span class="pv-note">high ground</span>';
  if (p.shield > 0) out += ` <span class="pv-note">(shield ${Math.min(p.amount, p.shield)})</span>`;
  if (p.kills) out += ' <span class="pv-kill">DOWN</span>';
  else out += ` <span class="pv-note">→ ${p.hpAfter} HP</span>`;
  return out + '</span>';
}

function skillEffectsText(skill) {
  const bits = [];
  if (skill.slow) bits.push('Slowed');
  if (skill.burn) bits.push(`Burning ${skill.burn.dmg}/turn`);
  if (skill.silence) bits.push(`Silenced ${skill.silence} turn${skill.silence > 1 ? 's' : ''}`);
  if (skill.vulnerable) bits.push(`Vulnerable +${skill.vulnerable.pct}%`);
  if (skill.root) bits.push(`Rooted ${skill.root}`);
  if (skill.push) bits.push(`knockback ${skill.push}`);
  if (skill.pull) bits.push(`pull ${skill.pull}`);
  if (skill.drain) bits.push(`drain ${Math.round(skill.drain * 100)}%`);
  return bits.length ? ` <span class="pv-note">· ${bits.join(', ')}</span>` : '';
}

function previewHtml(st, ui, u) {
  if (!u) return '';
  if (u.team !== 'player') return `<span class="dim">Enemy turn — ${esc(u.name)} is acting…</span>`;
  if (ui.busy) return '';
  const k = ui.hover ? `${ui.hover.x},${ui.hover.y}` : null;
  const onTarget = k && ui.hl.targets && ui.hl.targets[k];

  if (ui.mode === 'attack') {
    if (onTarget) {
      const target = R.unitAt(st, ui.hover.x, ui.hover.y);
      if (target) {
        const p = R.previewAttack(st, u.uid, target.uid);
        const label = effectivenessLabel(p.mult);
        return `<span class="pv-lead">Attack →</span> ${previewChip(p)} <span class="dim">${label}</span>`;
      }
      if (R.terrainAt(st, ui.hover.x, ui.hover.y) === 'cracked') {
        const po = R.previewObstacle(st, u.uid, ui.hover.x, ui.hover.y);
        if (po) {
          const tail = po.breaks
            ? '<span class="pv-kill">BREAK</span>'
            : `<span class="pv-note">→ ${po.hpAfter}/${R.CRACKED_WALL_HP} HP</span>`;
          return `<span class="pv-lead">Attack →</span> <span class="pv"><b>Cracked wall</b> −${po.amount} ${tail}</span>`;
        }
      }
    }
    return 'Choose a target in range. <span class="dim">Esc or right-click cancels.</span>';
  }
  if (ui.mode === 'skill') {
    const skill = BOSSES[u.bossId].skill;
    if (onTarget) {
      const ps = R.previewSkill(st, u.uid, ui.hover);
      if (ps.length) return `<span class="pv-lead">${esc(skill.name)} →</span> ${ps.map(previewChip).join(' ')}${skillEffectsText(skill)}`;
    }
    return `Choose where to aim <b>${esc(skill.name)}</b>. <span class="dim">Esc or right-click cancels.</span>`;
  }
  if (u.moved && u.acted) return 'Turn complete…';
  if (!u.moved && !u.acted) return '<span class="dim">Click a blue tile to move, click an enemy in range to attack, or pick an action below.</span>';
  if (u.moved && !u.acted) return '<span class="dim">Moved. Now attack, use a skill, or end your turn.</span>';
  return '<span class="dim">Acted. You may still move, or end your turn.</span>';
}

// --- enemy intent -----------------------------------------------------------
// Deterministic preview of what an inspected enemy would do on its next turn
// (same planner the AI uses), shown in the Inspecting card.
function intentHtml(st, u) {
  let steps;
  try { steps = AI.predictAiIntent(st, u.uid); } catch { return ''; }
  if (!steps || steps.length === 0) return '';
  const pos = { x: u.x, y: u.y };
  const parts = [];
  for (const step of steps) {
    if (step.type === 'move') {
      pos.x = step.x; pos.y = step.y;
      parts.push('advance');
    } else if (step.type === 'champion') {
      const c = u.championId ? CHAMPION_BY_ID[u.championId] : null;
      parts.push(`invoke ${c ? esc(c.skill.name) : 'champion skill'}`);
    } else if (step.type === 'attack') {
      const t = R.getUnit(st, step.targetUid);
      if (t) {
        const fake = { ...u, x: pos.x, y: pos.y };
        const dmg = R.calcDamage(fake, t, 1, R.terrainDamageMult(st, pos)).amount;
        parts.push(`attack ${esc(t.name)} (~${dmg})`);
      }
    } else if (step.type === 'skill') {
      const skill = BOSSES[u.bossId].skill;
      const fake = { ...u, x: pos.x, y: pos.y };
      const hits = R.skillHitsFrom(st, fake, pos.x, pos.y, step.x, step.y);
      const names = [...new Set(hits.map((h) => h.name))];
      parts.push(`use ${esc(skill.name)}${names.length ? ' → ' + names.map(esc).join(', ') : ''}`);
    }
  }
  const summary = parts.length ? parts.join(', then ') : 'hold position';
  return `<div class="intent-line"><b>Next turn</b> ${summary}</div>`;
}

// --- highlights -------------------------------------------------------------
function plusTiles(center, radius, st) {
  const out = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > radius) continue;
      const x = center.x + dx, y = center.y + dy;
      if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue;
      out.push({ x, y });
    }
  }
  return out;
}

function aoeTiles(st, u, tile) {
  const s = BOSSES[u.bossId].skill;
  if (s.shape === 'single') return [tile];
  if (s.shape === 'burst') return plusTiles(tile, s.radius, st);
  if (s.shape === 'self') return plusTiles({ x: u.x, y: u.y }, s.radius, st);
  if (s.shape === 'cone') return R.coneTilesFor(st, u.x, u.y, tile, s.length);
  if (s.shape === 'line') {
    const dx = Math.sign(tile.x - u.x), dy = Math.sign(tile.y - u.y);
    if (dx !== 0 && dy !== 0) return [];
    const out = [];
    for (let i = 1; i <= s.length; i++) {
      const x = u.x + dx * i, y = u.y + dy * i;
      if (x < 0 || y < 0 || x >= st.w || y >= st.h) break;
      if (st.terrain[y][x] === 'wall') break;
      out.push({ x, y });
      if (x === tile.x && y === tile.y) break;
    }
    return out;
  }
  return [];
}

function computeHighlights() {
  const st = app.battle, ui = app.ui;
  if (!st || !ui) return;
  const u = R.activeUnit(st);
  const hl = { move: {}, targets: {}, threat: {}, inspect: {} };
  const ins = ui.inspectUid ? R.getUnit(st, ui.inspectUid) : null;
  if (ins && ins.alive && !st.result && (!u || ins.uid !== u.uid)) {
    for (const k of R.threatTiles(st, ins)) hl.inspect[k] = ins.team === 'player' ? 'ally' : 'foe';
  }
  if (ui.showThreat && !st.result) {
    for (const e of R.aliveUnits(st, 'enemy')) {
      for (const k of R.threatTiles(st, e)) hl.threat[k] = true;
    }
  }
  if (u && u.team === 'player' && !st.result && !ui.busy) {
    if (!u.moved) {
      for (const k of R.reachableTiles(st, u.uid).keys()) hl.move[k] = true;
    }
    if (ui.mode === 'attack') {
      for (const e of R.attackTargets(st, u.uid)) hl.targets[`${e.x},${e.y}`] = true;
      for (const o of R.obstacleTargetsFrom(st, u, u.x, u.y)) hl.targets[`${o.x},${o.y}`] = true;
    } else if (ui.mode === 'skill') {
      for (const t of R.skillTargets(st, u.uid)) hl.targets[`${t.x},${t.y}`] = true;
    }
  }
  ui.hl = hl;
  ui.aoe = [];
  if (u && ui.mode === 'skill' && ui.hover && hl.targets[`${ui.hover.x},${ui.hover.y}`]) {
    ui.aoe = aoeTiles(st, u, ui.hover);
  }
}

// --- DOM refresh --------------------------------------------------------------
function setActionButton(btn, enabled, html, active) {
  if (!btn) return;
  btn.disabled = !enabled;
  btn.classList.toggle('active', !!active);
  if (btn.dataset.html !== html) {
    btn.innerHTML = html;
    btn.dataset.html = html;
  }
}

function refresh() {
  const st = app.battle, ui = app.ui, el = app.battleEls;
  if (!st || !ui || !el) return;
  computeHighlights();

  const u = R.activeUnit(st);
  el.roundNum.textContent = String(st.round);
  if (el.objProgress) {
    let prog = '';
    if (st.objective.type === 'survive') {
      prog = st.result === 'win' ? 'Survived' : `Round ${Math.min(st.round, st.objective.rounds)} / ${st.objective.rounds}`;
    } else if (st.objective.type === 'protect') {
      prog = st.result === 'win' ? 'Ally saved' : `Hold ${Math.min(st.round, st.objective.rounds)} / ${st.objective.rounds}`;
    } else if (st.objective.type === 'capture') {
      prog = `Runes ${Math.min(st.progress || 0, st.objective.need)} / ${st.objective.need}`;
    } else if (st.objective.type === 'flag') {
      const carrier = st.flagCarrier ? R.getUnit(st, st.flagCarrier) : null;
      prog = st.result === 'win' ? 'Banner captured' : carrier ? `Carrying banner · ${carrier.name}` : 'Banner at enemy stand';
    } else if (st.objective.type === 'hill') {
      prog = `Hill ${Math.min(st.progress || 0, st.objective.need)} / ${st.objective.need} · Enemy ${Math.min(st.enemyProgress || 0, st.objective.need)} / ${st.objective.need}`;
    } else if (st.objective.type === 'escape') {
      const players = R.aliveUnits(st, 'player');
      const atGates = players.filter((p) => R.isGateTile(st, p.x, p.y)).length;
      prog = `Gate ${atGates} / ${players.length}`;
    } else if (st.objective.type === 'gauntlet') {
      prog = st.result ? `Cleared ${st.gauntletCleared || 0} wave${(st.gauntletCleared || 0) === 1 ? '' : 's'}` : `Wave ${st.gauntletWave || 1} · ${st.gauntletCleared || 0} cleared`;
    } else if (st.objective.type === 'bossrush') {
      const total = st.bossrushTotal || BOSSRUSH_TOTAL;
      const cur = Math.min((st.bossrushIndex || 0) + 1, total);
      prog = st.result === 'win' ? `Defeated ${total} / ${total}` : `Boss ${cur} / ${total} · ${st.bossrushIndex || 0} defeated`;
    }
    if (el.objProgress.textContent !== prog) el.objProgress.textContent = prog;
  }

  el.activeCard.innerHTML = u ? unitCardHtml(u, st) : '';
  el.activeCard.classList.toggle('enemy', !!(u && u.team === 'enemy'));
  el.activeCard.classList.toggle('hidden', !u);

  const inspEl = el.inspectCard;
  const scrollBody = inspEl.querySelector('.inspect-body');
  const prevInsp = scrollBody && inspEl.dataset.uid
    ? { uid: inspEl.dataset.uid, top: scrollBody.scrollTop }
    : ui.inspectScroll;
  const ins = ui.inspectUid ? R.getUnit(st, ui.inspectUid) : null;
  if (ins && ins.alive && (!u || ins.uid !== u.uid)) {
    const intent = ins.team === 'enemy' && !ui.busy && !st.result ? intentHtml(st, ins) : '';
    const uidKey = String(ins.uid);
    const kind = ins.team === 'player' ? 'player' : 'enemy';
    inspEl.dataset.uid = uidKey;
    inspEl.innerHTML = `<div class="inspect-head">
      <h3 class="card-h">Inspecting</h3>
      <span class="inspect-kind ${kind}">${kind === 'player' ? 'Ally' : 'Enemy'}</span>
      <button class="inspect-close" type="button" data-clear-inspect title="Clear inspected unit (Esc)" aria-label="Clear inspected unit">✕</button>
    </div>
    <div class="inspect-body">
      ${unitCardHtml(ins, st)}${intent}
      <div class="inspect-hint">Range overlay shows every tile this unit can hit next turn. Stays open while you scroll.</div>
    </div>`;
    inspEl.classList.add('has-unit');
    const nextBody = inspEl.querySelector('.inspect-body');
    if (nextBody) {
      const keep = prevInsp && prevInsp.uid === uidKey ? prevInsp.top : 0;
      nextBody.scrollTop = keep;
      ui.inspectScroll = keep ? { uid: uidKey, top: keep } : null;
    }
  } else {
    if (ui.inspectUid && (!ins || !ins.alive)) ui.inspectUid = null;
    inspEl.dataset.uid = '';
    inspEl.innerHTML = `<div class="inspect-head"><h3 class="card-h">Inspecting</h3></div>
      <div class="inspect-body inspect-empty"><p class="muted small">Hover a unit on the field to inspect it. It stays open while you read or scroll — click ✕ or press Esc to clear.</p></div>`;
    inspEl.classList.remove('has-unit');
    ui.inspectScroll = null;
  }

  el.queueCard.innerHTML = queueHtml(st);
  el.logCard.innerHTML = logHtml(st);

  const isPlayerTurn = !!u && u.team === 'player' && !u.npc && !st.result && !ui.busy;
  const canAct = isPlayerTurn && !u.acted;
  const skill = u ? BOSSES[u.bossId].skill : null;
  const attackOk = canAct && (R.attackTargets(st, u.uid).length > 0 || R.obstacleTargetsFrom(st, u, u.x, u.y).length > 0);
  const skillOk = canAct && R.skillTargets(st, u.uid).length > 0;
  const champ = u && u.championId ? CHAMPION_BY_ID[u.championId] : null;
  const silenced = !!u && R.hasStatus(u, 'silence');
  const champOk = canAct && !!champ && !u.championUsed && !silenced;

  setActionButton(el.btnAttack,
    attackOk || ui.mode === 'attack',
    ui.mode === 'attack' ? 'Cancel attack' : 'Attack',
    ui.mode === 'attack');

  const cdLabel = !u ? '' : silenced ? 'Silenced' : u.skillCd > 0 ? `CD ${u.skillCd}` : 'Ready';
  setActionButton(el.btnSkill,
    skillOk || ui.mode === 'skill',
    `Boss Skill<span class="btn-sub">${esc(skill ? skill.name : '')}${cdLabel ? ' · ' + cdLabel : ''}</span>`,
    ui.mode === 'skill');

  setActionButton(el.btnChampion,
    champOk,
    champ
      ? `Champion Skill<span class="btn-sub">${esc(champ.name)} · ${esc(champ.skill.name)}${u.championUsed ? ' · used' : ''}</span>`
      : 'Champion Skill<span class="btn-sub">no champion</span>',
    false);

  const undoOk = isPlayerTurn && R.canUndoMove(st, u.uid);
  setActionButton(el.btnUndo, undoOk, '↩ Undo<span class="btn-sub">Undo move</span>', false);
  setActionButton(el.btnEnd, isPlayerTurn, 'End Turn', false);

  el.preview.innerHTML = previewHtml(st, ui, u);
  updateSpeedButton();
  updateThreatButton();
  updateSoundButton();
}

// --- battle flow ---------------------------------------------------------------
function afterTurnStart() {
  const st = app.battle, ui = app.ui;
  if (!st || !ui) return;
  if (st.result) { finishLater(500); return; }
  const u = R.activeUnit(st);
  if (!u) { finishLater(500); return; }

  ui.mode = 'idle';
  ui.hover = null;
  ui.aoe = [];

  if (u.team === 'enemy' || u.npc) {
    ui.busy = true;
    setBanner(`${u.team === 'enemy' ? 'Enemy' : 'Ally'} turn · ${u.name}`, u.team === 'enemy' ? 'enemy' : 'player');
    refresh();
    later(() => runEnemyTurn(u.uid), 480);
  } else {
    ui.busy = false;
    ui.cursor = { x: u.x, y: u.y };
    setBanner(`Your turn · ${u.name}`, 'player');
    refresh();
  }
}

function runEnemyTurn(uid) {
  const st = app.battle, ui = app.ui;
  if (!st || !ui) return;
  if (st.result) { finishLater(450); return; }
  const unit = R.getUnit(st, uid);
  if (!unit || !unit.alive || st.activeUid !== uid) { afterTurnStart(); return; }

  const steps = AI.planAiTurn(st, uid);
  let i = 0;

  const next = () => {
    if (app.battle !== st || app.ui !== ui) return;
    if (st.result) { finishLater(450); return; }
    if (i >= steps.length) { afterTurnStart(); return; }
    const step = steps[i++];
    const actor = R.getUnit(st, uid);
    if (!actor) { afterTurnStart(); return; }

    if (step.type === 'move') {
      R.executeStep(st, step, uid);
      playSfx('move');
      refresh();
      later(next, 280);
      return;
    }
    if (step.type === 'end') {
      const events = R.executeStep(st, step, uid);
      playEventSounds(events);
      if (app.view) app.view.addEvents(events);
      if (st.result) { finishLater(450); return; }
      afterTurnStart();
      return;
    }
    // attack / skill: flash the victims, then apply
    if (step.type === 'attack') {
      const target = R.getUnit(st, step.targetUid);
      if (target && app.view) app.view.flash(target.uid);
    }
    if (step.type === 'skill') playSfx('skill');
    const events = R.executeStep(st, step, uid);
    playEventSounds(events);
    for (const e of events) if (e.uid) app.view && app.view.flash(e.uid);
    if (app.view) app.view.addEvents(events);
    refresh();
    if (st.result) { finishLater(650); return; }
    later(next, 560);
  };
  next();
}

function performPlayerAction(fn) {
  const st = app.battle, ui = app.ui;
  if (!st || !ui || ui.busy || st.result) return;
  const events = fn();
  ui.mode = 'idle';
  if (!events || events.length === 0) { refresh(); return; }
  playEventSounds(events);
  if (app.view) app.view.addEvents(events);
  refresh();
  if (st.result) { finishLater(650); return; }
  autoEndIfDone();
}

function autoEndIfDone() {
  const st = app.battle, ui = app.ui;
  if (!st || !ui || ui.busy || st.result) return false;
  const u = R.activeUnit(st);
  if (!u || u.team !== 'player' || !(u.moved && u.acted)) return false;
  ui.busy = true;
  ui.mode = 'idle';
  refresh();
  later(() => {
    const events = R.endTurn(st);
    playEventSounds(events);
    if (app.view) app.view.addEvents(events);
    afterTurnStart();
  }, 420);
  return true;
}

function finishLater(ms = 550) {
  const st = app.battle, ui = app.ui;
  if (!st || !ui || ui.resultShown || ui.finishing) return;
  ui.finishing = true;
  ui.busy = true;
  ui.mode = 'idle';
  refresh();
  later(() => { ui.finishing = false; finishBattle(); }, ms);
}

function finishBattle() {
  const st = app.battle, ui = app.ui;
  if (!st || !ui || ui.resultShown) return;
  ui.resultShown = true;
  ui.finishing = false;
  ui.busy = true;
  ui.mode = 'idle';
  const result = st.result || 'draw';
  playSfx(result === 'win' ? 'victory' : 'defeat');
  let summary = null;
  if (st.isDaily) {
    summary = Save.recordDaily(app.save, st.dailyDate, {
      won: result === 'win',
      rounds: st.round,
      survivors: st.units.filter((u) => u.team === 'player' && u.alive).length,
    });
  } else if (st.isBossRush) {
    const total = st.bossrushTotal || BOSSRUSH_TOTAL;
    const defeated = result === 'win' ? total : (st.bossrushIndex || 0);
    summary = Save.applyBossRushResult(app.save, {
      defeated, total, squad: app.squad,
      difficulty: st.difficulty || app.save.difficulty,
      cleared: result === 'win',
    });
  } else if (st.isGauntlet) {
    summary = Save.applyGauntletResult(app.save, {
      cleared: st.gauntletCleared || 0,
      wave: st.gauntletWave || 1,
      squad: app.squad,
      difficulty: st.difficulty || app.save.difficulty,
    });
  } else if (st.isWorldBoss) {
    if (result === 'win') summary = Save.applyWorldBossVictory(app.save, app.squad, { difficulty: st.difficulty || app.save.difficulty, rounds: st.round });
  } else if (st.isPrefight) {
    if (result === 'win') summary = Save.applyPrefightVictory(app.save, st.prefightId, app.squad, { difficulty: st.difficulty || app.save.difficulty });
  } else if (st.isTrial) {
    if (result === 'win') summary = Save.applyTrialVictory(app.save, st.trialId, app.squad, { difficulty: st.difficulty || app.save.difficulty });
  } else if (result === 'win') {
    const recruited = [...new Set(st.units.filter((u) => u.recruitTarget && !u.alive).map((u) => u.bossId))];
    summary = Save.applyVictory(app.save, st.stageId, app.squad, {
      difficulty: st.difficulty || app.save.difficulty,
      recruited,
    });
  }
  if (app.view) app.view.stop();
  const el = app.battleEls.banner;
  if (el) el.classList.remove('show');
  computeHighlights();
  renderResult(result, summary, st);
  refresh();
}

function championGainHtml(summary) {
  const ups = summary && Array.isArray(summary.championXpGains)
    ? summary.championXpGains.filter((c) => c.rankAfter > c.rankBefore) : [];
  if (!ups.length) return '';
  return `<p class="renown-note champion-up">Champion growth: ${ups.map((u) => `${esc(CHAMPION_BY_ID[u.championId].name)} Rank ${u.rankBefore} → ${u.rankAfter}`).join(', ')}</p>`;
}

function linkGainHtml(g, summary) {
  const b = BOSSES[g.bossId];
  const justAscended = g.before < LINK_MAX && g.after >= LINK_MAX;
  const justEvolved = g.before < EVOLUTION.link && g.after >= EVOLUTION.link && g.after < LINK_MAX;
  const up = justAscended ? 'ASCENDED ★' : justEvolved ? 'EVOLVED ✦' : g.after > g.before ? `+${g.after - g.before}` : 'max';
  const xg = summary && summary.xpGains ? summary.xpGains.find((x) => x.bossId === g.bossId) : null;
  const lvUp = xg && xg.levelAfter > xg.levelBefore ? ` <em class="gain">Lv ${xg.levelBefore} → ${xg.levelAfter}</em>` : '';
  const evolved = g.after >= EVOLUTION.link && g.after < LINK_MAX;
  const pl = g.perfect ? ' <em class="gain">PERFECT LINK</em>' : '';
  return `<li style="--tc:${TYPES[b.type].color}">${medallion(g.bossId, `sm${evolved ? ' evolved' : ''}`, g.after >= LINK_MAX)}<span><b>${esc(b.name)}</b> Link ${g.before}% → ${g.after}% <em class="gain">${up}</em>${lvUp}${pl}</span></li>`;
}

function renderResultInner(result, summary, st) {
  const el = app.battleEls.result;
  if (!el) return;
  const stage = st.stage;
  const dailyRun = !!(summary && summary.daily);
  const trialDef = st.isTrial ? TRIAL_BY_ID[st.trialId] : null;
  const prefightDef = st.isPrefight ? PREFIGHT_BY_ID[st.prefightId] : null;
  const ret = challengeReturnTarget(stage && stage.id, dailyRun || !!st.isDaily);
  el.classList.remove('hidden');
  if (result === 'win' && dailyRun) {
    el.innerHTML = `
      <div class="result-inner win">
        <p class="kicker">Daily Trial · ${esc(summary.dateKey)}</p>
        <h2>Victory</h2>
        <p class="result-line">${esc(stage.name)} cleared with the daily warband${summary.rounds ? ` in ${summary.rounds} rounds` : ''}.</p>
        ${summary.renownGain > 0
          ? `<p class="renown-note">+${summary.renownGain} Renown <span class="muted small">— first daily clear today</span></p>`
          : '<p class="muted small">Today\'s daily Renown was already claimed.</p>'}
        <div class="result-actions">
          <a class="btn primary" href="${ret.href}">${esc(ret.returnLabel)}</a>
        </div>
      </div>`;
    return;
  }
  if (result === 'win' && st.isBossRush) {
    const s = summary || {};
    const gains = (s.linkGains ? [] : []);
    el.innerHTML = `
      <div class="result-inner win">
        <p class="kicker">Boss Rush · All ${s.total || BOSSRUSH_TOTAL} masters defeated</p>
        <h2>Victory</h2>
        <p class="result-line">Every act master has fallen in a single relentless run. The arena falls silent.</p>
        ${gains}
        <p class="renown-note">+${s.goldGain || 0} Gold · +${s.produceGain || 0} Produce · +${s.renownGain || 0} Renown <span class="muted small">${s.firstClear ? '— first full clear bonus' : ''}</span></p>
        ${championGainHtml(s)}
        <div class="result-actions">
          <a class="btn primary" href="${ret.href}">${esc(ret.returnLabel)}</a>
          <a class="btn" href="#/squad/${BOSSRUSH_ID}">Run Boss Rush again</a>
        </div>
      </div>`;
    return;
  }
  if (result === 'win' && st.isWorldBoss) {
    const s = summary || {};
    const gains = (s.linkGains ? s.linkGains : []).map((g) => linkGainHtml(g, s)).join('');
    el.innerHTML = `
      <div class="result-inner win">
        <p class="kicker">World Boss · ${esc(stage.name)} defeated</p>
        <h2>Victory</h2>
        <p class="result-line">The lone colossus crashes into the dust${s.firstClear ? ' — the Hellfire wastes are quiet at last.' : '.'}</p>
        ${gains ? `<ul class="gain-list">${gains}</ul>` : ''}
        ${s.bestRounds ? `<p class="muted small">Fastest solo clear: ${s.bestRounds} round${s.bestRounds === 1 ? '' : 's'}.</p>` : ''}
        ${summary ? `<p class="renown-note">+${summary.goldGain || 0} Gold · +${summary.produceGain || 0} Produce · +${summary.renownGain || 0} Renown <span class="muted small">${summary.firstClear ? '— first world boss kill' : '— replay reward'}</span></p>` : ''}
        ${championGainHtml(s)}
        <div class="result-actions">
          <a class="btn primary" href="${ret.href}">${esc(ret.returnLabel)}</a>
          <a class="btn" href="#/squad/${WORLDBOSS_ID}">Fight the Fel Reaver again</a>
        </div>
      </div>`;
    return;
  }
  if (result === 'win' && prefightDef) {
    const gains = (summary && summary.linkGains ? summary.linkGains : []).map((g) => linkGainHtml(g, summary)).join('');
    el.innerHTML = `
      <div class="result-inner win">
        <p class="kicker">Act ${STAGE_BY_ID[prefightDef.actId].index} · Skirmish ${prefightDef.order} cleared</p>
        <h2>Victory</h2>
        <p class="result-line">${esc(prefightDef.name)} is taken. The way deeper into ${esc(STAGE_BY_ID[prefightDef.actId].name)} is open.</p>
        ${gains ? `<ul class="gain-list">${gains}</ul>` : ''}
        ${summary ? `<p class="renown-note">+${summary.goldGain || 0} Gold · +${summary.produceGain || 0} Produce · +${summary.renownGain || 0} Renown <span class="muted small">${summary.firstClear ? '— first clear bonus' : '— replay reward'}</span></p>` : ''}
        ${championGainHtml(summary)}
        <div class="result-actions">
          <a class="btn primary" href="${ret.href}">${esc(ret.returnLabel)}</a>
          <a class="btn" href="#/squad/${prefightDef.id}">Replay skirmish</a>
        </div>
      </div>`;
    return;
  }
  if (result === 'win' && trialDef) {
    const gains = (summary && summary.linkGains ? summary.linkGains : []).map((g) => linkGainHtml(g, summary)).join('');
    el.innerHTML = `
      <div class="result-inner win">
        <p class="kicker">Side Trial cleared</p>
        <h2>Victory</h2>
        <p class="result-line">${esc(trialDef.name)} is complete.</p>
        ${gains ? `<ul class="gain-list">${gains}</ul>` : ''}
        ${summary ? `<p class="renown-note">+${summary.goldGain || 0} Gold · +${summary.produceGain || 0} Produce · +${summary.renownGain || 0} Renown <span class="muted small">${summary.firstClear ? '— first clear bonus' : '— replay reward'}</span></p>` : ''}
        ${championGainHtml(summary)}
        <div class="result-actions">
          <a class="btn primary" href="${ret.href}">${esc(ret.returnLabel)}</a>
          <a class="btn" href="#/squad/${trialDef.id}">Run the trial again</a>
        </div>
      </div>`;
    return;
  }
  if (result === 'win') {
    const complete = Save.isCampaignComplete(app.save);
    const gains = (summary ? summary.linkGains : []).map((g) => linkGainHtml(g, summary)).join('');
    const newBoss = summary && summary.newBoss ? BOSSES[summary.newBoss] : null;
    el.innerHTML = `
      <div class="result-inner win">
        <p class="kicker">Act ${stage.index} cleared</p>
        <h2>Victory</h2>
        <p class="result-line">${esc(stage.rewardLine)}</p>
        ${newBoss ? `<div class="unlock-card" style="--tc:${TYPES[newBoss.type].color}">
          ${medallion(newBoss.id, 'lg')}
          <div>
            <div class="unlock-kicker">New boss bound</div>
            <div class="unlock-name">${esc(newBoss.name)} <em>${esc(newBoss.epithet)}</em></div>
            <div class="row-gap">${typeChip(newBoss.type)}<span class="muted small">joins at Link ${Save.NEW_BOSS_LINK}%</span></div>
            <p class="small muted">${esc(newBoss.blurb)}</p>
          </div>
        </div>` : ''}
        ${summary && summary.recruited && summary.recruited.length ? `<div class="field-recruits">${summary.recruited.map((id) => `<span class="field-recruit">${medallion(id, 'sm')}<span><b>${esc(BOSSES[id].name)}</b> joined from the field at Link ${MINION_RECRUIT_LINK}%</span></span>`).join('')}</div>` : ''}
        ${gains ? `<ul class="gain-list">${gains}</ul>` : ''}
        ${summary ? `<p class="renown-note">+${summary.goldGain || 0} Gold · +${summary.produceGain || 0} Produce · +${summary.renownGain || 0} Renown <span class="muted small">— spend them on upgrades, farm plots and training</span></p>` : ''}
        ${championGainHtml(summary)}
        ${complete ? `<p class="complete-note">All ${STAGES.length} realms are yours. Replay any act with a stronger warband — or begin New Game+ from the war map to face +15% enemy power per lap while keeping everything you have built.</p>` : ''}
        <div class="result-actions">
          <a class="btn primary" href="${ret.href}">${esc(ret.returnLabel)}</a>
          <a class="btn" href="#/squad/${stage.id}">Battle again</a>
        </div>
      </div>`;
  } else {
    const stalemate = result === 'draw';
    if (st.isGauntlet) {
      const s = summary || {};
      const cleared = s.cleared || 0;
      const rewardBits = [];
      if (s.goldGain) rewardBits.push(`+${s.goldGain} Gold`);
      if (s.produceGain) rewardBits.push(`+${s.produceGain} Produce`);
      if (s.renownGain) rewardBits.push(`+${s.renownGain} Renown`);
      el.innerHTML = `
        <div class="result-inner lose">
          <p class="kicker">Endless Gauntlet · Best ${app.save.gauntletBest || 0} wave${(app.save.gauntletBest || 0) === 1 ? '' : 's'}</p>
          <h2>${stalemate ? 'The gauntlet stalls' : 'The gauntlet ends'}</h2>
          <p class="result-line">You reached wave ${s.reached || st.gauntletWave || 1} and cleared ${cleared} wave${cleared === 1 ? '' : 's'}${s.newBest ? ' — a new best!' : ''}.</p>
          ${rewardBits.length ? `<p class="renown-note">${rewardBits.join(' · ')}</p>` : '<p class="muted small">Clear at least one wave to earn rewards.</p>'}
          ${championGainHtml(summary)}
          <div class="result-actions">
            <a class="btn primary" href="${ret.href}">${esc(ret.returnLabel)}</a>
            <a class="btn" href="#/squad/${GAUNTLET_ID}">Enter the gauntlet again</a>
          </div>
        </div>`;
      return;
    }
    if (st.isBossRush) {
      const s = summary || {};
      const bits = [];
      if (s.goldGain) bits.push(`+${s.goldGain} Gold`);
      if (s.produceGain) bits.push(`+${s.produceGain} Produce`);
      if (s.renownGain) bits.push(`+${s.renownGain} Renown`);
      el.innerHTML = `
        <div class="result-inner lose">
          <p class="kicker">Boss Rush · Best ${app.save.bossRushBest || 0} / ${BOSSRUSH_TOTAL} bosses</p>
          <h2>${stalemate ? 'The rush stalls' : 'The rush ends'}</h2>
          <p class="result-line">You defeated ${s.defeated || 0} of ${s.total || BOSSRUSH_TOTAL} act masters${s.newBest ? ' — a new best!' : ''}.</p>
          ${bits.length ? `<p class="renown-note">${bits.join(' · ')}</p>` : '<p class="muted small">Defeat at least one act master to earn rewards.</p>'}
          ${championGainHtml(s)}
          <div class="result-actions">
            <a class="btn primary" href="${ret.href}">${esc(ret.returnLabel)}</a>
            <a class="btn" href="#/squad/${BOSSRUSH_ID}">Try Boss Rush again</a>
          </div>
        </div>`;
      return;
    }
    if (st.isWorldBoss) {
      el.innerHTML = `
        <div class="result-inner lose">
          <p class="kicker">World Boss · ${esc(stage.name)}</p>
          <h2>${stalemate ? 'The duel stalls' : 'The colossus endures'}</h2>
          <p class="result-line">The lone Fel Reaver still stalks the wastes. Bring more Link, better counters and a plan for its Fel Inferno.</p>
          <div class="result-actions">
            <a class="btn primary" href="#/squad/${WORLDBOSS_ID}">Reform the warband</a>
            <a class="btn" href="${ret.href}">${esc(ret.returnLabel)}</a>
          </div>
        </div>`;
      return;
    }
    if (prefightDef) {
      el.innerHTML = `
        <div class="result-inner lose">
          <p class="kicker">Act ${STAGE_BY_ID[prefightDef.actId].index} · Skirmish ${prefightDef.order} failed</p>
          <h2>${stalemate ? 'The skirmish stalls' : 'The skirmish is lost'}</h2>
          <p class="result-line">${esc(prefightDef.name)} still bars the way. Reform the warband and try again.</p>
          <div class="result-actions">
            <a class="btn primary" href="#/squad/${prefightDef.id}">Reform the warband</a>
            <a class="btn" href="${ret.href}">${esc(ret.returnLabel)}</a>
          </div>
        </div>`;
      return;
    }
    if (dailyRun) {
      el.innerHTML = `
        <div class="result-inner lose">
          <p class="kicker">Daily Trial · ${esc(summary.dateKey)}</p>
          <h2>${stalemate ? 'The trial stalls' : 'The trial slips away'}</h2>
          <p class="result-line">Try again — the daily warband and map are fixed for the whole day.</p>
          <div class="result-actions">
            <a class="btn primary" href="${ret.href}">${esc(ret.returnLabel)}</a>
          </div>
        </div>`;
      return;
    }
    if (trialDef) {
      el.innerHTML = `
        <div class="result-inner lose">
          <p class="kicker">Side Trial failed</p>
          <h2>${stalemate ? 'The trial stalls' : 'The trial is lost'}</h2>
          <p class="result-line">${esc(trialDef.name)} remains open. Reform the warband and try again.</p>
          <div class="result-actions">
            <a class="btn primary" href="#/squad/${trialDef.id}">Reform the warband</a>
            <a class="btn" href="${ret.href}">${esc(ret.returnLabel)}</a>
          </div>
        </div>`;
      return;
    }
    el.innerHTML = `
      <div class="result-inner lose">
        <p class="kicker">${stalemate ? 'Stalemate' : 'Defeat'}</p>
        <h2>${stalemate ? 'The battle stalls' : 'Your warband falls'}</h2>
        <p class="result-line">${stalemate
          ? 'Neither side could break the other. Regroup and try a different approach.'
          : `The enemy still holds ${esc(stage.name)}. Regroup, fix your matchups, and march again.`}</p>
        <div class="result-actions">
          <a class="btn primary" href="#/squad/${stage.id}">Reform the warband</a>
          <a class="btn" href="${ret.href}">${esc(ret.returnLabel)}</a>
        </div>
      </div>`;
  }
}

// --- result sharing ---------------------------------------------------------------
function shareResultText() {
  const r = app.lastResult || {};
  const stage = r.stage || {};
  const lines = [];
  lines.push(`Conquest of Azeroth — ${stage.name || 'Battle'}${r.rounds ? ` · ${r.rounds} round${r.rounds === 1 ? '' : 's'}` : ''}`);
  lines.push(r.result === 'win' ? 'Victory! The realms bend to my banner.' : 'Defeat — the battle continues.');
  if (app.squad && app.squad.length) {
    lines.push(`Warband: ${app.squad.map((p) => BOSSES[p.bossId] ? BOSSES[p.bossId].name : p.bossId).join(', ')}`);
  }
  lines.push(`${location.origin}${location.pathname}#/map`);
  return lines.join('\n');
}

async function shareResult(btn) {
  const text = btn.dataset.shareText || shareResultText();
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Conquest of Azeroth', text });
      btn.textContent = 'Shared!';
      return;
    } catch { /* fall through to clipboard */ }
  }
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch { /* fall through */ }
  if (!copied) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand('copy');
      ta.remove();
    } catch { /* ignore */ }
  }
  btn.textContent = copied ? 'Copied!' : 'Result ready';
  if (!copied) btn.title = text;
}

function renderResult(result, summary, st) {
  app.lastResult = {
    result,
    stage: st.stage,
    rounds: st.round,
    isDaily: !!st.isDaily,
    isTrial: !!st.isTrial,
    isPrefight: !!st.isPrefight,
    isBossRush: !!st.isBossRush,
    isGauntlet: !!st.isGauntlet,
    isWorldBoss: !!st.isWorldBoss,
  };
  renderResultInner(result, summary, st);
  const el = app.battleEls && app.battleEls.result;
  if (!el) return;
  const inner = el.querySelector('.result-inner');
  const actions = inner ? inner.querySelector('.result-actions') : null;
  if (!actions) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn small ghost';
  btn.dataset.shareResult = '';
  btn.dataset.shareText = shareResultText();
  btn.textContent = 'Share result';
  actions.appendChild(btn);
}

// --- pointer handling ---------------------------------------------------------------
function handleHover(tile) {
  const st = app.battle, ui = app.ui;
  if (!st || !ui) return;
  ui.hover = tile;
  const occ = tile ? R.unitAt(st, tile.x, tile.y) : null;
  // Hovering a unit switches inspection; leaving the canvas or crossing empty
  // tiles keeps the last inspected unit open so its details can be scrolled.
  if (occ) {
    if (ui.inspectUid !== occ.uid) ui.inspectScroll = null;
    ui.inspectUid = occ.uid;
  }
  refresh();
}

function handleCancel() {
  const ui = app.ui;
  if (!ui) return;
  if (ui.mode !== 'idle') { ui.mode = 'idle'; refresh(); return; }
  if (ui.inspectUid) {
    ui.inspectUid = null;
    ui.inspectScroll = null;
    ui.hover = null;
    refresh();
  }
}

function handleTileClick(tile) {
  const st = app.battle, ui = app.ui;
  if (!st || !ui || ui.busy || st.result || ui.resultShown) return;
  const u = R.activeUnit(st);
  if (!u || u.team !== 'player') return;

  if (ui.mode === 'attack') {
    const target = R.attackTargets(st, u.uid).find((e) => e.x === tile.x && e.y === tile.y);
    if (target) { performPlayerAction(() => R.performAttack(st, u.uid, target.uid)); return; }
    const wall = R.obstacleTargetsFrom(st, u, u.x, u.y).find((o) => o.x === tile.x && o.y === tile.y);
    if (wall) { performPlayerAction(() => R.attackObstacle(st, u.uid, tile.x, tile.y)); return; }
    ui.mode = 'idle'; refresh(); return;
  }
  if (ui.mode === 'skill') {
    const ok = R.skillTargets(st, u.uid).some((t) => t.x === tile.x && t.y === tile.y);
    if (ok) { performPlayerAction(() => R.useBossSkill(st, u.uid, tile)); return; }
    ui.mode = 'idle'; refresh(); return;
  }

  // Idle: move if the tile is reachable.
  if (!u.moved && R.reachableTiles(st, u.uid).has(`${tile.x},${tile.y}`)) {
    R.moveUnit(st, u.uid, tile.x, tile.y);
    playSfx('move');
    refresh();
    autoEndIfDone();
    return;
  }
  // Idle: clicking an enemy in range attacks it directly.
  if (!u.acted) {
    const target = R.attackTargets(st, u.uid).find((e) => e.x === tile.x && e.y === tile.y);
    if (target) { performPlayerAction(() => R.performAttack(st, u.uid, target.uid)); return; }
    const wall = R.obstacleTargetsFrom(st, u, u.x, u.y).find((o) => o.x === tile.x && o.y === tile.y);
    if (wall) { performPlayerAction(() => R.attackObstacle(st, u.uid, tile.x, tile.y)); return; }
  }
  // Idle click on any unit keeps it selected in the Inspecting card.
  const occ = R.unitAt(st, tile.x, tile.y);
  if (occ) { ui.inspectUid = occ.uid; refresh(); }
}

// --- keyboard controls ---------------------------------------------------------
function moveCursor(dx, dy) {
  const st = app.battle, ui = app.ui;
  if (!st || !ui) return;
  const u = R.activeUnit(st);
  const cur = ui.cursor || (u ? { x: u.x, y: u.y } : { x: 0, y: 0 });
  ui.cursor = {
    x: Math.max(0, Math.min(st.w - 1, cur.x + dx)),
    y: Math.max(0, Math.min(st.h - 1, cur.y + dy)),
  };
  handleHover({ ...ui.cursor });
}

function handleBattleKey(e) {
  const st = app.battle, ui = app.ui;
  if (!st || !ui) return;
  const modal = $('#modal');
  if (modal && modal.classList.contains('open')) return;
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'A') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const u = R.activeUnit(st);
  const arrows = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  if (arrows[e.key]) {
    if (!u || u.team !== 'player' || ui.busy || st.result) return;
    e.preventDefault();
    moveCursor(arrows[e.key][0], arrows[e.key][1]);
    return;
  }
  if (e.key.toLowerCase() === 't') {
    e.preventDefault();
    toggleThreat();
    return;
  }
  if (ui.busy || st.result || ui.resultShown || !u || u.team !== 'player') return;
  if (e.key === 'Enter' || e.key === ' ') {
    if (tag === 'BUTTON') return; // let focused buttons activate natively
    e.preventDefault();
    handleTileClick(ui.cursor || { x: u.x, y: u.y });
    return;
  }
  const k = e.key.toLowerCase();
  if (k === 'a') { e.preventDefault(); toggleAttackMode(); }
  else if (k === 's') { e.preventDefault(); toggleSkillMode(); }
  else if (k === 'c') { e.preventDefault(); useChampionNow(); }
  else if (k === 'u' || k === 'z') { e.preventDefault(); undoMoveNow(); }
  else if (k === 'e') { e.preventDefault(); endTurnNow(); }
}

// --- battle button handlers ---------------------------------------------------------
function toggleAttackMode() {
  const st = app.battle, ui = app.ui;
  if (!st || !ui || ui.busy || st.result) return;
  const u = R.activeUnit(st);
  if (!u || u.team !== 'player' || u.acted) return;
  if (ui.mode === 'attack') ui.mode = 'idle';
  else if (R.attackTargets(st, u.uid).length > 0 || R.obstacleTargetsFrom(st, u, u.x, u.y).length > 0) ui.mode = 'attack';
  refresh();
}

function toggleSkillMode() {
  const st = app.battle, ui = app.ui;
  if (!st || !ui || ui.busy || st.result) return;
  const u = R.activeUnit(st);
  if (!u || u.team !== 'player' || u.acted) return;
  const skill = BOSSES[u.bossId].skill;
  if (ui.mode === 'skill') { ui.mode = 'idle'; refresh(); return; }
  if (R.skillTargets(st, u.uid).length === 0) return;
  if (skill.shape === 'self') {
    // No aiming needed: fire immediately from the unit's tile.
    performPlayerAction(() => R.useBossSkill(st, u.uid, { x: u.x, y: u.y }));
    return;
  }
  ui.mode = 'skill';
  refresh();
}

function useChampionNow() {
  const st = app.battle, ui = app.ui;
  if (!st || !ui || ui.busy || st.result) return;
  const u = R.activeUnit(st);
  if (!u || u.team !== 'player' || u.acted || !u.championId || u.championUsed) return;
  if (R.hasStatus(u, 'silence')) return;
  performPlayerAction(() => R.useChampionSkill(st, u.uid));
}

function undoMoveNow() {
  const st = app.battle, ui = app.ui;
  if (!st || !ui || ui.busy || st.result) return;
  const u = R.activeUnit(st);
  if (!u || u.team !== 'player') return;
  if (R.undoMove(st, u.uid)) {
    ui.mode = 'idle';
    refresh();
  }
}

function endTurnNow() {
  const st = app.battle, ui = app.ui;
  if (!st || !ui || ui.busy || st.result) return;
  const u = R.activeUnit(st);
  if (!u || u.team !== 'player') return;
  ui.busy = true;
  ui.mode = 'idle';
  refresh();
  later(() => {
    const events = R.endTurn(st);
    playEventSounds(events);
    if (app.view) app.view.addEvents(events);
    afterTurnStart();
  }, 200);
}

// --- mount battle ---------------------------------------------------------------------
function showBattle() {
  const st = app.battle;
  if (!st) return null;
  const ui = {
    mode: 'idle',
    hover: null,
    inspectUid: null,
    inspectScroll: null,
    hl: { move: {}, targets: {} },
    aoe: [],
    busy: true,
    finishing: false,
    fast: !!app.save.fast,
    showThreat: false,
    timers: [],
    resultShown: false,
    cursor: null,
  };
  app.ui = ui;
  $('#screen').innerHTML = battleHtml(st.stage, difficultyDef(st.difficulty || app.save.difficulty).name, !!st.isDaily, st.ngPlus || 0);

  const el = {
    roundNum: $('#round-num'),
    objProgress: $('#obj-progress'),
    banner: $('#banner'),
    result: $('#result'),
    preview: $('#preview'),
    btnAttack: $('#btn-attack'),
    btnSkill: $('#btn-skill'),
    btnChampion: $('#btn-champion'),
    btnUndo: $('#btn-undo'),
    btnEnd: $('#btn-end'),
    speedBtn: $('#speed-btn'),
    threatBtn: $('#threat-btn'),
    soundBtn: $('#sound-btn'),
    activeCard: $('#active-card'),
    inspectCard: $('#inspect-card'),
    queueCard: $('#queue-card'),
    logCard: $('#log-card'),
  };
  app.battleEls = el;

  const view = new BattleView($('#board'), {
    getState: () => app.battle,
    getUi: () => app.ui,
    onTileClick: handleTileClick,
    onHover: handleHover,
    onCancel: handleCancel,
  });
  app.view = view;
  view.start();

  el.btnAttack.addEventListener('click', toggleAttackMode);
  el.btnSkill.addEventListener('click', toggleSkillMode);
  el.btnChampion.addEventListener('click', useChampionNow);
  el.btnUndo.addEventListener('click', undoMoveNow);
  el.btnEnd.addEventListener('click', endTurnNow);
  el.speedBtn.addEventListener('click', toggleSpeed);
  el.threatBtn.addEventListener('click', toggleThreat);
  el.soundBtn.addEventListener('click', toggleSound);
  el.result.addEventListener('click', (e) => {
    const shareBtn = e.target.closest('[data-share-result]');
    if (shareBtn) shareResult(shareBtn);
  });
  el.inspectCard.addEventListener('scroll', (e) => {
    const body = e.target && e.target.closest ? e.target.closest('.inspect-body') : null;
    if (body && el.inspectCard.dataset.uid) {
      ui.inspectScroll = { uid: el.inspectCard.dataset.uid, top: body.scrollTop };
    }
  }, true);
  el.inspectCard.addEventListener('click', (e) => {
    if (e.target.closest('[data-clear-inspect]')) {
      ui.inspectUid = null;
      ui.inspectScroll = null;
      ui.hover = null;
      refresh();
    }
  });
  window.addEventListener('keydown', handleBattleKey);
  const beforeUnload = (e) => {
    if (app.battle && app.ui === ui && !app.battle.result && !ui.resultShown) {
      e.preventDefault();
      e.returnValue = '';
    }
  };
  window.addEventListener('beforeunload', beforeUnload);

  window.scrollTo(0, 0);
  if (!app.save.helpSeen) {
    app.save.helpSeen = true;
    Save.persistSave(app.save);
    openHelp();
  }
  afterTurnStart();

  return () => {
    window.removeEventListener('keydown', handleBattleKey);
    window.removeEventListener('beforeunload', beforeUnload);
    for (const id of ui.timers) window.clearTimeout(id);
    ui.timers = [];
    if (el.banner) window.clearTimeout(el.banner._hideTimer);
    if (app.view === view) { view.destroy(); app.view = null; }
    app.battle = null;
    app.ui = null;
    app.battleEls = null;
  };
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
export function initApp() {
  app.save = Save.loadSave();
  setSoundEnabled(app.save.sound);
  preloadPortraits();
  const versionEl = $('#app-version');
  if (versionEl) versionEl.textContent = `v${GAME_VERSION}`;
  window.addEventListener('hashchange', router);

  // Guard navbar navigation during a fight so a stray click cannot abandon it.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('.topbar a[href^="#/"]');
    if (!link) return;
    if (app.battle && !app.battle.result) {
      const ok = window.confirm('Retreat from this battle? Progress in the current fight will be lost.');
      if (!ok) e.preventDefault();
    }
  }, true);

  const modal = $('#modal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-close-modal]')) closeModal();
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && modal.classList.contains('open')) closeModal();
  });

  router();
}

// Testing helper exposed on the console: wipes the active save slot (or all
// slots with { all: true }) and returns to a fresh war map.
export function resetSaveForTesting(opts = {}) {
  if (opts && opts.all) {
    for (let i = 0; i < Save.SAVE_SLOTS; i++) Save.resetSave(i);
    Save.setActiveSlot(0);
  } else {
    Save.resetSave();
  }
  if (app.teardown) {
    try { app.teardown(); } catch { /* ignore */ }
    app.teardown = null;
  }
  closeModal();
  app.save = Save.loadSave();
  Save.persistSave(app.save);
  app.squad = [];
  app.squadStageId = null;
  app.battle = null;
  app.ui = null;
  app.battleEls = null;
  setSoundEnabled(app.save.sound);
  if (window.location.hash === '#/town' || window.location.hash === '#/realm' || !window.location.hash) { markNav('town'); showMap('realm'); }
  else navigate('#/town');
  return { slot: Save.activeSlot(), save: app.save };
}

// Handles used by the automated browser smoke test (scripts/smoke.mjs).
export function getApp() {
  return app;
}
export function getDebugApi() {
  return { app, rules: R, ai: AI, resetProgress: resetSaveForTesting, version: GAME_VERSION };
}
