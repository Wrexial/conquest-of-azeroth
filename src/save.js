// Persistence via localStorage. Everything is defensive: a corrupt or partial
// save falls back to a fresh profile instead of crashing the game.

import {
  STAGES, STAGE_BY_ID, BOSSES, STARTER_BOSSES, DIFFICULTIES, DEFAULT_DIFFICULTY, RELICS, RELIC_BY_ID,
  BUILDING_BY_ID, BUILDINGS, RENOWN_REWARDS, LINK_MAX, TRIALS, TRIAL_BY_ID, TRIAL_REWARDS,
  MAX_LEVEL, LEVEL_XP, LEVEL_STATS, GOLD_REWARDS, TRIAL_GOLD, FARM_PLOTS_MAX, FARM_PLOT_COSTS,
  PRODUCE_PER_PLOT, PRODUCE_BUY_COST, TRAIN_COST, TRAIN_XP, TRIAL_XP, xpForAct,
  NEW_GAME_PLUS, CHAMPION_BY_ID, PERFECT_LINK, ITEMS, ITEM_BY_ID,
  MINION_RECRUITS, MINION_RECRUIT_BY_ID, MINION_RECRUIT_LINK,
  ENERGY_MAX, ENERGY_BATTLE_COST, ENERGY_BENCH_RECOVERY, REST_COST, REST_AMOUNT,
  REALM_FACILITIES, REALM_FACILITY_BY_ID,
  PREFIGHTS, PREFIGHT_BY_ID, PREFIGHT_REWARDS, prefightsForAct,
  CHAMPION_MAX_RANK, CHAMPION_RANK_XP, CHAMPION_RANK_BONUS, MEDALS, MEDAL_BY_ID, SYSTEM_UNLOCKS,
} from './data.js';
import { DAILY_RENOWN } from './daily.js';
import { WEEKLY_RENOWN } from './weekly.js';
import { weeklyBounties, bountyDelta } from './bounty.js';
import { GAUNTLET_UNLOCK_STAGE } from './gauntlet.js';
import { BOSSRUSH_UNLOCK_STAGE, BOSSRUSH_TOTAL } from './bossrush.js';
import { WORLDBOSSES, WORLDBOSS_BY_ID, WORLDBOSS_ID, WORLDBOSS_STAGE, WORLDBOSS_UNLOCK_STAGE, WORLDBOSS_REWARDS } from './worldboss.js';

const KEY = 'conquest-of-azeroth.save.v1';
export const SAVE_SLOTS = 3;
export const SLOT_KEYS = [KEY, `${KEY}.s2`, `${KEY}.s3`];
export const BATTLE_KEYS = [KEY + '.battle', `${KEY}.s2.battle`, `${KEY}.s3.battle`];
const SLOT_META_KEY = 'conquest-of-azeroth.slot';
export const LINK_PER_WIN = 12;
export const NEW_BOSS_LINK = 10;

// Which save slot is active (0-based). Slot 0 keeps the original key so old
// saves and existing links/tests keep working untouched.
export function activeSlot() {
  try {
    const raw = localStorage.getItem(SLOT_META_KEY);
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n < SAVE_SLOTS ? n : 0;
  } catch {
    return 0;
  }
}

export function setActiveSlot(slot) {
  const n = Number(slot);
  if (!Number.isInteger(n) || n < 0 || n >= SAVE_SLOTS) return false;
  try { localStorage.setItem(SLOT_META_KEY, String(n)); } catch { /* ignore */ }
  return true;
}

export function freshSave() {
  const roster = {};
  for (const id of STARTER_BOSSES) roster[id] = 0;
  return {
    roster, cleared: [], helpSeen: false, townTourSeen: false, fast: false, sound: false, difficulty: DEFAULT_DIFFICULTY,
    medals: [],
    equipment: {}, renown: 0, buildings: freshBuildings(),
    mythicCleared: [], autoRepeat: false,
    gold: 0, produce: 0, farm: 0, xp: {},
    championXp: {},
    prefights: [],
    items: freshItems(), itemEquip: {},
    energy: {},
    realmFacilities: {},
    gauntletBest: 0,
    bossRushBest: 0,
    bossRushCleared: false,
    worldBossCleared: false,
    worldBossBestRounds: null,
    worldBosses: {},
    ngPlus: 0,
    daily: freshDaily(), weekly: freshWeekly(), trials: [], mastery: {}, bounties: freshBounties(), version: 1,
  };
}

function freshBuildings() {
  const out = {};
  for (const b of BUILDINGS) out[b.id] = 0;
  return out;
}

function freshDaily() {
  return { date: null, cleared: false, rounds: null, survivors: null };
}
function freshWeekly() {
  return { week: null, cleared: false, rounds: null, survivors: null };
}
function freshBounties() {
  return { week: null, progress: {}, claimed: [] };
}

function freshItems() {
  const out = {};
  for (const it of ITEMS) out[it.id] = 0;
  return out;
}

export function sanitise(data) {
  const base = freshSave();
  if (!data || typeof data !== 'object') return base;
  const roster = {};
  if (data.roster && typeof data.roster === 'object') {
    for (const [id, link] of Object.entries(data.roster)) {
      if (!BOSSES[id]) continue;
      const n = Number(link);
      roster[id] = Math.max(0, Math.min(100, Number.isFinite(n) ? Math.round(n) : 0));
    }
  }
  for (const id of STARTER_BOSSES) if (!(id in roster)) roster[id] = 0;
  const cleared = Array.isArray(data.cleared)
    ? [...new Set(data.cleared.filter(id => STAGES.some(s => s.id === id)))]
    : [];
  const equipment = {};
  if (data.equipment && typeof data.equipment === 'object') {
    const used = new Set();
    for (const [bossId, relicId] of Object.entries(data.equipment)) {
      if (!(bossId in roster)) continue;
      const relic = RELIC_BY_ID[relicId];
      if (!relic) continue;
      if (!cleared.includes(relic.unlockedBy)) continue; // relic not unlocked yet
      if (used.has(relicId)) continue; // each relic rides one boss at a time
      equipment[bossId] = relicId;
      used.add(relicId);
    }
  }
  const buildings = freshBuildings();
  if (data.buildings && typeof data.buildings === 'object') {
    for (const b of BUILDINGS) {
      const raw = Number(data.buildings[b.id]);
      buildings[b.id] = Number.isFinite(raw) ? Math.max(0, Math.min(b.maxLevel, Math.floor(raw))) : 0;
    }
  }
  const rawRenown = Number(data.renown);
  const renown = Number.isFinite(rawRenown) ? Math.max(0, Math.floor(rawRenown)) : 0;
  const rawDaily = data.daily && typeof data.daily === 'object' ? data.daily : {};
  const toPosInt = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
  };
  const daily = {
    date: typeof rawDaily.date === 'string' ? rawDaily.date : null,
    cleared: !!rawDaily.cleared,
    rounds: toPosInt(rawDaily.rounds),
    survivors: toPosInt(rawDaily.survivors),
  };
  const rawWeekly = data.weekly && typeof data.weekly === 'object' ? data.weekly : {};
  const weekly = {
    week: typeof rawWeekly.week === 'string' ? rawWeekly.week : null,
    cleared: !!rawWeekly.cleared,
    rounds: toPosInt(rawWeekly.rounds),
    survivors: toPosInt(rawWeekly.survivors),
  };
  const toNonNegInt = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  };
  const gold = toNonNegInt(data.gold);
  const produce = toNonNegInt(data.produce);
  const farm = Math.min(FARM_PLOTS_MAX, toNonNegInt(data.farm));
  const ngPlus = Math.min(NEW_GAME_PLUS.maxLevel, toNonNegInt(data.ngPlus));
  const gauntletBest = Math.min(999, toNonNegInt(data.gauntletBest));
  const bossRushBest = Math.min(BOSSRUSH_TOTAL, toNonNegInt(data.bossRushBest));
  const bossRushCleared = !!data.bossRushCleared;
  const worldBossBestRounds = (() => {
    if (data.worldBossBestRounds === null || data.worldBossBestRounds === undefined || data.worldBossBestRounds === '') return null;
    const n = Number(data.worldBossBestRounds);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
  })();
  const worldBosses = {};
  const parseBestRounds = (raw) => {
    if (raw === null || raw === undefined || raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
  };
  if (data.worldBosses && typeof data.worldBosses === 'object') {
    for (const st of WORLDBOSSES) {
      const raw = data.worldBosses[st.id];
      if (!raw || typeof raw !== 'object') continue;
      const best = parseBestRounds(raw.bestRounds);
      if (raw.cleared || best) worldBosses[st.id] = { cleared: !!raw.cleared, bestRounds: best };
    }
  }
  if (data.worldBossCleared || worldBossBestRounds) {
    const prev = worldBosses[WORLDBOSS_ID] || { cleared: false, bestRounds: null };
    const best = prev.bestRounds === null ? worldBossBestRounds : (worldBossBestRounds === null ? prev.bestRounds : Math.min(prev.bestRounds, worldBossBestRounds));
    worldBosses[WORLDBOSS_ID] = { cleared: prev.cleared || !!data.worldBossCleared, bestRounds: best };
  }
  const worldBossCleared = !!(worldBosses[WORLDBOSS_ID] && worldBosses[WORLDBOSS_ID].cleared);
  const worldBossBestRoundsOut = worldBosses[WORLDBOSS_ID] ? worldBosses[WORLDBOSS_ID].bestRounds : null;
  const items = freshItems();
  if (data.items && typeof data.items === 'object') {
    for (const it of ITEMS) {
      if (it.id in data.items) items[it.id] = Math.min(99, toNonNegInt(data.items[it.id]));
    }
  }
  const realmFacilities = {};
  if (data.realmFacilities && typeof data.realmFacilities === 'object') {
    for (const [stageId, facilityId] of Object.entries(data.realmFacilities)) {
      if (!cleared.includes(stageId)) continue; // realm must be cleared
      const def = REALM_FACILITY_BY_ID[facilityId];
      if (!def) continue;
      realmFacilities[stageId] = facilityId;
    }
  }
  const prefights = Array.isArray(data.prefights)
    ? [...new Set(data.prefights.filter(id => PREFIGHT_BY_ID[id]))]
    : [];
  const championXp = {};
  if (data.championXp && typeof data.championXp === 'object') {
    for (const [champId, raw] of Object.entries(data.championXp)) {
      if (!CHAMPION_BY_ID[champId]) continue;
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) championXp[champId] = Math.min(CHAMPION_RANK_XP[CHAMPION_MAX_RANK - 1], Math.floor(n));
    }
  }
  const energy = {};
  if (data.energy && typeof data.energy === 'object') {
    for (const [bossId, raw] of Object.entries(data.energy)) {
      if (!BOSSES[bossId]) continue;
      const n = Number(raw);
      if (Number.isFinite(n)) energy[bossId] = Math.max(0, Math.min(ENERGY_MAX, Math.floor(n)));
    }
  }
  const itemEquip = {};
  if (data.itemEquip && typeof data.itemEquip === 'object') {
    const usedCount = {};
    for (const [bossId, itemId] of Object.entries(data.itemEquip)) {
      if (!(bossId in roster) || !ITEM_BY_ID[itemId]) continue;
      usedCount[itemId] = usedCount[itemId] || 0;
      if (usedCount[itemId] >= items[itemId]) continue; // cannot equip more copies than owned
      itemEquip[bossId] = itemId;
      usedCount[itemId] += 1;
    }
  }
  const xp = {};
  if (data.xp && typeof data.xp === 'object') {
    for (const [bossId, raw] of Object.entries(data.xp)) {
      if (!(bossId in roster)) continue;
      if (!BOSSES[bossId]) continue;
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) xp[bossId] = Math.min(LEVEL_XP[MAX_LEVEL - 1], Math.floor(n));
    }
  }
  const mastery = {};
  if (data.mastery && typeof data.mastery === 'object') {
    for (const st of STAGES) {
      const raw = data.mastery[st.id];
      if (!raw || typeof raw !== 'object') continue;
      mastery[st.id] = {
        cleared: !!raw.cleared || cleared.includes(st.id),
        quick: !!raw.quick,
        unscathed: !!raw.unscathed,
        bestRounds: toPosInt(raw.bestRounds),
        bestSurvivors: toPosInt(raw.bestSurvivors),
      };
    }
  }
  const rawBounties = data.bounties && typeof data.bounties === 'object' ? data.bounties : {};
  const bounties = {
    week: typeof rawBounties.week === 'string' ? rawBounties.week : null,
    progress: {},
    claimed: [],
  };
  if (rawBounties.progress && typeof rawBounties.progress === 'object') {
    for (const [id, raw] of Object.entries(rawBounties.progress)) {
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) bounties.progress[String(id)] = Math.min(999, Math.floor(n));
    }
  }
  if (Array.isArray(rawBounties.claimed)) {
    bounties.claimed = [...new Set(rawBounties.claimed.filter((id) => typeof id === 'string'))];
  }
  return {
    roster, cleared, helpSeen: !!data.helpSeen, townTourSeen: !!data.townTourSeen, fast: !!data.fast, sound: !!data.sound, autoRepeat: !!data.autoRepeat,
    difficulty: data.difficulty in DIFFICULTIES ? data.difficulty : DEFAULT_DIFFICULTY,
    equipment,
    renown,
    buildings,
    gold,
    produce,
    farm,
    xp,
    championXp,
    prefights,
    items,
    itemEquip,
    energy,
    realmFacilities,
    gauntletBest,
    bossRushBest,
    bossRushCleared,
    worldBossCleared,
    worldBossBestRounds: worldBossBestRoundsOut,
    worldBosses,
    ngPlus,
    daily,
    weekly,
    mythicCleared: Array.isArray(data.mythicCleared) ? [...new Set(data.mythicCleared.filter(id => STAGES.some(s => s.id === id)))] : [],
    medals: Array.isArray(data.medals) ? [...new Set(data.medals.filter(id => MEDAL_BY_ID[id]))] : [],
    trials: Array.isArray(data.trials) ? [...new Set(data.trials.filter(id => TRIAL_BY_ID[id]))] : [],
    mastery,
    bounties,
    version: 1,
  };
}

// Mid-battle snapshots: let a fight resume after a refresh, per save slot.
export function saveBattleSnapshot(data, slot = activeSlot()) {
  const key = BATTLE_KEYS[slot] || BATTLE_KEYS[0];
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch { return false; }
}

export function loadBattleSnapshot(slot = activeSlot()) {
  const key = BATTLE_KEYS[slot] || BATTLE_KEYS[0];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.state || !parsed.state.stageId || !parsed.state.stage || !parsed.state.units) return null;
    return parsed;
  } catch { return null; }
}

export function clearBattleSnapshot(slot = activeSlot()) {
  const key = BATTLE_KEYS[slot] || BATTLE_KEYS[0];
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}

export function loadSave(slot = activeSlot()) {
  try {
    const key = SLOT_KEYS[Math.max(0, Math.min(SAVE_SLOTS - 1, Number(slot) | 0))];
    const raw = localStorage.getItem(key);
    if (!raw) return freshSave();
    return sanitise(JSON.parse(raw));
  } catch {
    return freshSave();
  }
}

export function persistSave(save, slot = activeSlot()) {
  syncMedals(save);
  try {
    const key = SLOT_KEYS[Math.max(0, Math.min(SAVE_SLOTS - 1, Number(slot) | 0))];
    localStorage.setItem(key, JSON.stringify(save));
  } catch { /* private mode etc. */ }
}

export function resetSave(slot = activeSlot()) {
  try {
    const idx = Math.max(0, Math.min(SAVE_SLOTS - 1, Number(slot) | 0));
    localStorage.removeItem(SLOT_KEYS[idx]);
    localStorage.removeItem(BATTLE_KEYS[idx]);
  } catch { /* ignore */ }
}

// Human-readable summary of a slot, used by the save-slot switcher.
export function slotInfo(slot = activeSlot()) {
  const save = loadSave(slot);
  const started = save.cleared.length > 0
    || Object.values(save.roster).some(v => v > 0)
    || (save.renown || 0) > 0
    || Object.values(save.buildings || {}).some(v => v > 0);
  return {
    slot,
    started,
    cleared: save.cleared.length,
    renown: save.renown || 0,
    bosses: rosterIds(save).length,
  };
}

// ---------------------------------------------------------------------------
// Medals
// ---------------------------------------------------------------------------
export function medalMetrics(save) {
  const roster = rosterIds(save);
  const links = Object.values(save.roster || {}).map(Number);
  const levels = roster.map((id) => levelOf(save, id));
  const championRanks = Object.keys(CHAMPION_BY_ID).map((id) => championRankOf(save, id));
  const rosterSet = new Set(roster);
  const minions = MINION_RECRUITS.filter((m) => rosterSet.has(m.id)).length;
  const townLevels = BUILDINGS.reduce((n, b) => n + ((save.buildings && save.buildings[b.id]) || 0), 0);
  const clearedBookThree = (save.cleared || []).filter((id) => STAGE_BY_ID[id] && STAGE_BY_ID[id].index >= 22).length;
  return {
    cleared: (save.cleared || []).length,
    prefights: (save.prefights || []).length,
    roster: roster.length,
    maxLink: links.length ? Math.max(...links) : 0,
    maxLevel: levels.length ? Math.max(...levels) : 1,
    relics: unlockedRelics(save).length,
    minChampionRank: championRanks.length ? Math.min(...championRanks) : 1,
    trials: (save.trials || []).length,
    dailyCleared: save.daily && save.daily.cleared ? 1 : 0,
    gauntletBest: save.gauntletBest || 0,
    bossRushCleared: save.bossRushCleared ? 1 : 0,
    ngPlus: save.ngPlus || 0,
    clearedBookThree,
    minions,
    townLevels,
    facilities: Object.keys(save.realmFacilities || {}).length,
    worldBossCleared: WORLDBOSSES.filter((st) => worldBossInfo(save, st.id).cleared).length,
    mythicClears: (save.mythicCleared || []).length,
    masteryStars: masteryTotals(save).stars,
  };
}

export function syncMedals(save) {
  if (!Array.isArray(save.medals)) save.medals = [];
  const metrics = medalMetrics(save);
  const newly = [];
  for (const medal of MEDALS) {
    if (save.medals.includes(medal.id)) continue;
    if ((metrics[medal.metric] || 0) >= medal.threshold) {
      save.medals.push(medal.id);
      newly.push(medal);
    }
  }
  return newly;
}

export function medalStatus(save) {
  syncMedals(save);
  const metrics = medalMetrics(save);
  return MEDALS.map((medal) => ({
    ...medal,
    current: metrics[medal.metric] || 0,
    earned: save.medals.includes(medal.id),
  }));
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------
export function rosterIds(save) {
  // Starters first (in their canonical order), then earned bosses in stage order.
  const order = [...STARTER_BOSSES];
  for (const s of STAGES) if (!order.includes(s.reward)) order.push(s.reward);
  const owned = Object.keys(save.roster);
  return [
    ...order.filter(id => owned.includes(id)),
    ...owned.filter(id => !order.includes(id)),
  ];
}

export function linkOf(save, bossId) {
  return save.roster[bossId] || 0;
}

export function unlockedRelics(save) {
  return RELICS.filter(r => save.cleared.includes(r.unlockedBy));
}

export function equippedRelic(save, bossId) {
  const id = save.equipment ? save.equipment[bossId] : null;
  return id && RELIC_BY_ID[id] ? id : null;
}

// ---------------------------------------------------------------------------
// Realm upgrades
// ---------------------------------------------------------------------------
export function buildingLevel(save, id) {
  return (save.buildings && save.buildings[id]) || 0;
}

export function buildingCost(save, id) {
  const def = BUILDING_BY_ID[id];
  if (!def) return null;
  const level = buildingLevel(save, id);
  if (level >= def.maxLevel) return null;
  return def.costs[level];
}

export function canUpgradeBuilding(save, id) {
  const cost = buildingCost(save, id);
  return cost !== null && (save.renown || 0) >= cost;
}

export function upgradeBuilding(save, id) {
  if (!canUpgradeBuilding(save, id)) return false;
  const cost = buildingCost(save, id);
  if (!save.buildings) save.buildings = freshBuildings();
  save.renown = (save.renown || 0) - cost;
  save.buildings[id] = (save.buildings[id] || 0) + 1;
  persistSave(save);
  return true;
}

export function isActUnlocked(save, stageId) {
  const idx = STAGES.findIndex(s => s.id === stageId);
  if (idx < 0) return false;
  if (idx === 0) return true;
  return save.cleared.includes(STAGES[idx - 1].id);
}

export function isPrefightCleared(save, prefightId) {
  return Array.isArray(save.prefights) && save.prefights.includes(prefightId);
}

export function isPrefightUnlocked(save, prefightId) {
  const pf = PREFIGHT_BY_ID[prefightId];
  if (!pf) return false;
  if (!isActUnlocked(save, pf.actId)) return false;
  return prefightsForAct(pf.actId)
    .filter(p => p.order < pf.order)
    .every(p => isPrefightCleared(save, p.id));
}

export function prefightsClearedForAct(save, actId) {
  return prefightsForAct(actId).filter(p => isPrefightCleared(save, p.id)).length;
}

export function allPrefightsCleared(save, actId) {
  const pfs = prefightsForAct(actId);
  return pfs.length > 0 && pfs.every(p => isPrefightCleared(save, p.id));
}

// Boss battle unlocked when the act is unlocked and all its skirmishes are cleared.
export function isStageUnlocked(save, stageId) {
  const idx = STAGES.findIndex(s => s.id === stageId);
  if (idx < 0) return false;
  if (!isActUnlocked(save, stageId)) return false;
  return allPrefightsCleared(save, stageId);
}

export function isStageCleared(save, stageId) {
  return save.cleared.includes(stageId);
}

export function canRecruitMinion(save, minionId) {
  const def = MINION_RECRUIT_BY_ID[minionId];
  if (!def) return false;
  if (minionId in save.roster) return false;
  if (!save.cleared.includes(def.unlockedBy)) return false;
  return (save.gold || 0) >= def.cost;
}

export function recruitMinion(save, minionId) {
  if (!canRecruitMinion(save, minionId)) return false;
  const def = MINION_RECRUIT_BY_ID[minionId];
  save.gold = (save.gold || 0) - def.cost;
  save.roster[minionId] = MINION_RECRUIT_LINK;
  persistSave(save);
  return true;
}

export function minionRecruitInfo(save) {
  return MINION_RECRUITS.map((def) => ({
    ...def,
    name: BOSSES[def.id] ? BOSSES[def.id].name : def.id,
    owned: def.id in save.roster,
    unlocked: save.cleared.includes(def.unlockedBy),
    affordable: (save.gold || 0) >= def.cost,
  }));
}

export function isGauntletUnlocked(save) {
  return save.cleared.includes(GAUNTLET_UNLOCK_STAGE);
}

export function isBossRushUnlocked(save) {
  return save.cleared.includes(BOSSRUSH_UNLOCK_STAGE);
}

export function isWorldBossUnlocked(save, id = WORLDBOSS_ID) {
  const stage = WORLDBOSS_BY_ID[id] || WORLDBOSS_STAGE;
  return save.cleared.includes(stage.unlockStage || WORLDBOSS_UNLOCK_STAGE);
}

export function worldBossInfo(save, id = WORLDBOSS_ID) {
  const stage = WORLDBOSS_BY_ID[id] || WORLDBOSS_STAGE;
  const entry = (save.worldBosses && save.worldBosses[stage.id])
    || (stage.id === WORLDBOSS_ID && save.worldBossCleared
      ? { cleared: true, bestRounds: save.worldBossBestRounds } : null);
  const act = STAGE_BY_ID[stage.unlockStage] || STAGE_BY_ID[WORLDBOSS_UNLOCK_STAGE];
  return {
    id: stage.id,
    stage,
    boss: BOSSES[stage.enemies[0].boss],
    unlocked: isWorldBossUnlocked(save, stage.id),
    cleared: !!(entry && entry.cleared),
    bestRounds: entry && Number.isFinite(entry.bestRounds) ? entry.bestRounds : null,
    unlockStage: stage.unlockStage,
    unlockAct: act,
  };
}

// Progressive side-system unlocks: a system is unlocked once its gate act is cleared.
export function systemUnlocked(save, key) {
  if (key === 'gauntlet') return isGauntletUnlocked(save);
  if (key === 'bossrush') return isBossRushUnlocked(save);
  if (key === 'worldboss') return isWorldBossUnlocked(save);
  const rule = SYSTEM_UNLOCKS[key];
  if (!rule) return true;
  return Array.isArray(save.cleared) && save.cleared.includes(rule.actId);
}

export function systemUnlockInfo(save, key) {
  const rule = SYSTEM_UNLOCKS[key];
  const actId = key === 'gauntlet' ? GAUNTLET_UNLOCK_STAGE
    : key === 'bossrush' ? BOSSRUSH_UNLOCK_STAGE
      : key === 'worldboss' ? WORLDBOSS_UNLOCK_STAGE
        : rule ? rule.actId : null;
  const act = actId ? STAGES.find((st) => st.id === actId) : null;
  const fallbackLabel = key === 'gauntlet' ? 'Endless Gauntlet'
    : key === 'bossrush' ? 'Boss Rush'
      : key === 'worldboss' ? 'World Boss' : key;
  return {
    key,
    label: rule ? rule.label : fallbackLabel,
    desc: rule ? rule.desc : '',
    actId,
    actIndex: act ? act.index : 0,
    actName: act ? act.name : actId || '',
    unlocked: systemUnlocked(save, key),
  };
}

// Everything that unlocks the first time a given act is cleared (side systems,
// challenge modes and side trials), in display order.
export function unlocksForAct(actId) {
  const out = [];
  for (const [key, rule] of Object.entries(SYSTEM_UNLOCKS)) {
    if (rule.actId === actId) out.push({ key, label: rule.label, desc: rule.desc, kind: 'system' });
  }
  if (actId === GAUNTLET_UNLOCK_STAGE) out.push({ key: 'gauntlet', label: 'Endless Gauntlet', desc: 'Endless escalating waves in the Maelstrom Arena.', kind: 'challenge' });
  if (actId === BOSSRUSH_UNLOCK_STAGE) out.push({ key: 'bossrush', label: 'Boss Rush', desc: 'Every act master back-to-back with no healing.', kind: 'challenge' });
  for (const st of WORLDBOSSES) {
    if (st.unlockStage === actId) {
      out.push({ key: st.id, label: `World Boss: ${st.name}`, desc: `Solo duel against ${st.name}.`, kind: 'challenge' });
    }
  }
  for (const t of TRIALS) {
    if (t.unlockedBy === actId) out.push({ key: t.id, label: `Side Trial: ${t.name}`, desc: t.intro, kind: 'trial' });
  }
  return out;
}

// Next locked side system/challenge the player will reach, if any.
export function nextSystemUnlock(save) {
  const candidates = [];
  for (const key of [...Object.keys(SYSTEM_UNLOCKS), 'gauntlet', 'bossrush', 'worldboss']) {
    const info = systemUnlockInfo(save, key);
    if (!info.unlocked && info.actId) candidates.push(info);
  }
  candidates.sort((a, b) => a.actIndex - b.actIndex);
  return candidates[0] || null;
}

// ---------------------------------------------------------------------------
// Act mastery stars: Clear / Swift (within par rounds) / Unscathed (no boss lost)
// ---------------------------------------------------------------------------
export function actMastery(save, stageId) {
  const stage = STAGE_BY_ID[stageId];
  if (!stage) {
    return { stageId, cleared: false, quick: false, unscathed: false, stars: 0, parRounds: 0, bestRounds: null, bestSurvivors: null };
  }
  const entry = save.mastery && save.mastery[stageId] ? save.mastery[stageId] : null;
  const cleared = !!(entry && entry.cleared) || (Array.isArray(save.cleared) && save.cleared.includes(stageId));
  const quick = !!(entry && entry.quick);
  const unscathed = !!(entry && entry.unscathed);
  return {
    stageId,
    cleared,
    quick,
    unscathed,
    stars: (cleared ? 1 : 0) + (quick ? 1 : 0) + (unscathed ? 1 : 0),
    parRounds: stage.parRounds,
    bestRounds: entry && Number.isFinite(entry.bestRounds) ? entry.bestRounds : null,
    bestSurvivors: entry && Number.isFinite(entry.bestSurvivors) ? entry.bestSurvivors : null,
  };
}

export function recordActMastery(save, stageId, { rounds = null, deployed = 0, survivors = 0 } = {}) {
  const stage = STAGE_BY_ID[stageId];
  if (!stage) return null;
  if (!save.mastery || typeof save.mastery !== 'object') save.mastery = {};
  const entryBefore = save.mastery[stageId] || null;
  const prev = actMastery(save, stageId);
  const prevStars = entryBefore ? prev.stars : 0;
  const prevCleared = !!(entryBefore && entryBefore.cleared);
  const r = rounds === null || rounds === undefined ? null : Math.max(1, Math.floor(Number(rounds) || 0));
  const dep = Math.max(0, Math.floor(Number(deployed) || 0));
  const surv = Math.max(0, Math.floor(Number(survivors) || 0));
  const swift = r !== null && r <= stage.parRounds;
  const unscathed = dep > 0 && surv >= dep;
  const bestRounds = r === null ? prev.bestRounds : (prev.bestRounds === null ? r : Math.min(prev.bestRounds, r));
  const bestSurvivors = Math.max(prev.bestSurvivors === null ? 0 : prev.bestSurvivors, surv);
  save.mastery[stageId] = {
    cleared: true,
    quick: prev.quick || swift,
    unscathed: prev.unscathed || unscathed,
    bestRounds,
    bestSurvivors,
  };
  persistSave(save);
  const stars = 1 + (save.mastery[stageId].quick ? 1 : 0) + (save.mastery[stageId].unscathed ? 1 : 0);
  return {
    stageId,
    stageName: stage.name,
    parRounds: stage.parRounds,
    rounds: r,
    deployed: dep,
    survivors: surv,
    swift: save.mastery[stageId].quick,
    unscathed: save.mastery[stageId].unscathed,
    stars,
    previousStars: prevStars,
    newStars: Math.max(0, stars - prevStars),
    newlyEarned: {
      clear: !prevCleared,
      swift: swift && !prev.quick,
      unscathed: unscathed && !prev.unscathed,
    },
  };
}

export function masteryTotals(save) {
  let stars = 0, quick = 0, unscathed = 0, cleared = 0;
  for (const st of STAGES) {
    const m = actMastery(save, st.id);
    stars += m.stars;
    if (m.cleared) cleared += 1;
    if (m.quick) quick += 1;
    if (m.unscathed) unscathed += 1;
  }
  return { stars, max: STAGES.length * 3, quick, unscathed, cleared };
}

// ---------------------------------------------------------------------------
// Weekly Bounty Board
// ---------------------------------------------------------------------------
export function bountiesInfo(save, weekKey) {
  const key = String(weekKey || '');
  const state = save.bounties && save.bounties.week === key
    ? save.bounties : { week: key, progress: {}, claimed: [] };
  const claimed = new Set(Array.isArray(state.claimed) ? state.claimed : []);
  return weeklyBounties(key).map((b) => {
    const raw = state.progress && state.progress[b.id] ? Number(state.progress[b.id]) : 0;
    const progress = Math.max(0, Math.min(b.target, Math.floor(raw) || 0));
    const done = claimed.has(b.id);
    return { ...b, progress: done ? b.target : progress, claimed: done, complete: done || progress >= b.target };
  });
}

// Records one battle (only victories advance contracts) against this week's board.
// Newly completed contracts pay out immediately and are marked claimed once.
export function recordBountyProgress(save, weekKey, ctx = {}) {
  const key = String(weekKey || '');
  const empty = { weekKey: key, advanced: [], completed: [], rewards: { gold: 0, produce: 0, renown: 0 } };
  if (!systemUnlocked(save, 'bounties')) return empty;
  if (!save.bounties || typeof save.bounties !== 'object') save.bounties = freshBounties();
  let changed = false;
  if (save.bounties.week !== key) {
    save.bounties = { week: key, progress: {}, claimed: [] };
    changed = true;
  }
  if (!ctx || !ctx.won) {
    if (changed) persistSave(save);
    return empty;
  }
  const claimed = new Set(Array.isArray(save.bounties.claimed) ? save.bounties.claimed : []);
  for (const b of weeklyBounties(key)) {
    if (claimed.has(b.id)) continue;
    const delta = bountyDelta(b, ctx);
    if (!delta) continue;
    const prev = Math.max(0, Number(save.bounties.progress[b.id] || 0));
    const progress = Math.min(b.target, prev + delta);
    save.bounties.progress[b.id] = progress;
    const completed = progress >= b.target;
    const entry = { id: b.id, label: b.label, delta, progress, target: b.target, completed };
    empty.advanced.push(entry);
    changed = true;
    if (completed) {
      claimed.add(b.id);
      save.gold = (save.gold || 0) + (b.reward.gold || 0);
      save.produce = (save.produce || 0) + (b.reward.produce || 0);
      save.renown = (save.renown || 0) + (b.reward.renown || 0);
      empty.rewards.gold += b.reward.gold || 0;
      empty.rewards.produce += b.reward.produce || 0;
      empty.rewards.renown += b.reward.renown || 0;
      empty.completed.push(entry);
    }
  }
  if (changed) {
    save.bounties.claimed = [...claimed];
    persistSave(save);
  }
  return empty;
}

// World Boss victory: Link for the squad (Perfect Link and shrine/realm bonuses
// included), first-clear Renown/Gold/XP, and a best-rounds record.
export function applyWorldBossVictory(save, squad, opts = {}) {
  const id = opts && opts.worldBossId && WORLDBOSS_BY_ID[opts.worldBossId] ? opts.worldBossId : WORLDBOSS_ID;
  const stage = WORLDBOSS_BY_ID[id] || WORLDBOSS_STAGE;
  const rewards = stage.rewards || WORLDBOSS_REWARDS;
  const previous = (save.worldBosses && save.worldBosses[id]) || (id === WORLDBOSS_ID && save.worldBossCleared
    ? { cleared: true, bestRounds: save.worldBossBestRounds } : null);
  const firstClear = !(previous && previous.cleared);
  const heroic = opts.difficulty === 'heroic' || opts.difficulty === 'mythic';
  const realm = realmFacilityTotals(save);
  const linkGain = LINK_PER_WIN + buildingLevel(save, 'shrine') * BUILDING_BY_ID.shrine.per + realm.link;
  const linkGains = [];
  const seen = new Set();
  for (const pick of squad) {
    if (!pick || seen.has(pick.bossId)) continue;
    seen.add(pick.bossId);
    if (!(pick.bossId in save.roster)) continue;
    const champ = pick.championId ? CHAMPION_BY_ID[pick.championId] : null;
    const perfect = !!(champ && champ.type === BOSSES[pick.bossId].type);
    const gain = linkGain + (perfect ? PERFECT_LINK.linkBonus : 0);
    const before = save.roster[pick.bossId];
    const after = Math.min(LINK_MAX, before + gain);
    save.roster[pick.bossId] = after;
    linkGains.push({ bossId: pick.bossId, before, after, perfect });
  }
  const renownGain = (firstClear ? rewards.renownFirst : rewards.renownReplay)
    + (heroic ? rewards.renownHeroic : 0);
  save.renown = (save.renown || 0) + renownGain;
  const goldGain = (firstClear ? rewards.goldFirst : rewards.goldReplay)
    + (heroic ? rewards.goldHeroic : 0) + realm.gold;
  const xpGain = rewards.xp + (heroic ? rewards.xpHeroic : 0) + realm.xp;
  const spoils = awardSpoils(save, squad, { goldGain, xpGain });
  const rested = recoverBenchedEnergy(save, squad);
  if (!save.worldBosses || typeof save.worldBosses !== 'object') save.worldBosses = {};
  const rounds = Number.isFinite(opts.rounds) && opts.rounds > 0 ? Math.floor(opts.rounds) : null;
  const prevBest = previous && Number.isFinite(previous.bestRounds) ? previous.bestRounds : null;
  const bestRounds = rounds && (!prevBest || rounds < prevBest) ? rounds : prevBest;
  save.worldBosses[id] = { cleared: true, bestRounds };
  if (id === WORLDBOSS_ID) {
    save.worldBossCleared = true;
    save.worldBossBestRounds = bestRounds;
  }
  persistSave(save);
  return { worldboss: true, worldBossId: id, firstClear, renownGain, linkGains, rested, bestRounds, ...spoils };
}

// Boss Rush payout: per-boss Gold/XP/Produce, +5 Renown on the first full clear
// (and +1 for setting a new best on a failed run), records best/cleared flags.
export function applyBossRushResult(save, { defeated = 0, total = BOSSRUSH_TOTAL, squad = [], difficulty = 'normal', cleared = false } = {}) {
  const totalSafe = Math.max(1, Math.floor(Number(total) || BOSSRUSH_TOTAL));
  const safe = Math.max(0, Math.min(totalSafe, Math.floor(Number(defeated) || 0)));
  const firstClear = !!cleared && !save.bossRushCleared;
  const newBest = safe > (save.bossRushBest || 0);
  if (newBest) save.bossRushBest = safe;
  if (cleared) {
    save.bossRushCleared = true;
    if (safe > (save.bossRushBest || 0)) save.bossRushBest = safe;
  }
  const realm = safe > 0 ? realmFacilityTotals(save) : { gold: 0, produce: 0, xp: 0, link: 0 };
  const goldGain = safe > 0 ? safe * 12 + ((difficulty === 'heroic' || difficulty === 'mythic') ? 5 : 0) + realm.gold : 0;
  const xpGain = safe > 0 ? 10 + safe * 4 + realm.xp : 0;
  const spoils = safe > 0
    ? awardSpoils(save, squad, { goldGain, xpGain })
    : { goldGain: 0, produceGain: 0, xpGains: [], championXpGains: [] };
  const rested = safe > 0 ? recoverBenchedEnergy(save, squad) : [];
  const renownGain = firstClear ? 5 : (newBest && safe > 0 ? 1 : 0);
  if (renownGain) save.renown = (save.renown || 0) + renownGain;
  persistSave(save);
  return {
    bossrush: true, cleared: !!cleared, defeated: safe, total: totalSafe,
    newBest, best: save.bossRushBest, firstClear, goldGain: spoils.goldGain,
    produceGain: spoils.produceGain, xpGains: spoils.xpGains,
    championXpGains: spoils.championXpGains, renownGain, rested,
  };
}

// Endless Gauntlet payout: Gold/XP (and Produce from farm plots) per cleared
// wave, +2 Renown for setting a new best, and updates the saved best record.
export function applyGauntletResult(save, { cleared = 0, wave = 1, squad = [], difficulty = 'normal' } = {}) {
  const clearedSafe = Math.max(0, Math.floor(Number(cleared) || 0));
  const prevBest = save.gauntletBest || 0;
  const newBest = clearedSafe > prevBest;
  if (newBest) save.gauntletBest = clearedSafe;
  const realm = clearedSafe > 0 ? realmFacilityTotals(save) : { gold: 0, produce: 0, xp: 0, link: 0 };
  const goldGain = clearedSafe > 0 ? clearedSafe * 6 + ((difficulty === 'heroic' || difficulty === 'mythic') ? 5 : 0) + realm.gold : 0;
  const xpGain = clearedSafe > 0 ? 10 + clearedSafe * 4 + realm.xp : 0;
  const produceGain = clearedSafe > 0 ? (save.farm || 0) * PRODUCE_PER_PLOT + realm.produce : 0;
  if (goldGain) save.gold = (save.gold || 0) + goldGain;
  if (produceGain) save.produce = (save.produce || 0) + produceGain;
  const xpGains = [];
  const championXpGains = [];
  if (xpGain > 0) {
    const seen = new Set();
    for (const pick of squad) {
      if (!pick || seen.has(pick.bossId)) continue;
      seen.add(pick.bossId);
      if (!(pick.bossId in save.roster)) continue;
      const g = grantXP(save, pick.bossId, xpGain);
      if (g) xpGains.push(g);
    }
    const seenChamps = new Set();
    for (const pick of squad) {
      if (!pick || !pick.championId || seenChamps.has(pick.championId)) continue;
      seenChamps.add(pick.championId);
      const g = grantChampionXP(save, pick.championId, xpGain);
      if (g) championXpGains.push(g);
    }
  }
  const renownGain = newBest && clearedSafe > 0 ? 2 : 0;
  if (renownGain) save.renown = (save.renown || 0) + renownGain;
  const rested = clearedSafe > 0 ? recoverBenchedEnergy(save, squad) : [];
  persistSave(save);
  return {
    gauntlet: true, cleared: clearedSafe, reached: Math.max(1, Math.floor(Number(wave) || 1)),
    newBest, best: save.gauntletBest, goldGain, produceGain, renownGain, xpGains, championXpGains, rested,
  };
}

export function isTrialUnlocked(save, trialId) {
  const trial = TRIAL_BY_ID[trialId];
  return !!trial && save.cleared.includes(trial.unlockedBy);
}

export function isTrialCleared(save, trialId) {
  return Array.isArray(save.trials) && save.trials.includes(trialId);
}

export function isCampaignComplete(save) {
  return STAGES.every(s => save.cleared.includes(s.id));
}

export const MAX_NG_PLUS = NEW_GAME_PLUS.maxLevel;

export function ngPlusMult(save) {
  return 1 + (save.ngPlus || 0) * NEW_GAME_PLUS.scalePerLevel;
}

export function canBeginNewGamePlus(save) {
  return isCampaignComplete(save) && (save.ngPlus || 0) < MAX_NG_PLUS;
}

// Starts a fresh campaign lap: locks acts again (cleared = []), raises ngPlus
// and keeps all meta-progression intact.
export function beginNewGamePlus(save) {
  if (!canBeginNewGamePlus(save)) return false;
  save.ngPlus = (save.ngPlus || 0) + 1;
  save.cleared = [];
  save.prefights = [];
  save.realmFacilities = {};
  persistSave(save);
  return true;
}

// ---------------------------------------------------------------------------
// Mutation
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Economy, farming and levelling
// ---------------------------------------------------------------------------
export function xpOf(save, bossId) {
  return Math.max(0, Math.floor((save.xp && save.xp[bossId]) || 0));
}

export function xpInfo(save, bossId) {
  const xp = xpOf(save, bossId);
  let level = 1;
  for (let i = 1; i < LEVEL_XP.length; i++) {
    if (xp >= LEVEL_XP[i]) level = i + 1;
  }
  level = Math.min(MAX_LEVEL, level);
  const maxed = level >= MAX_LEVEL;
  const cur = LEVEL_XP[level - 1];
  const next = maxed ? null : LEVEL_XP[level];
  const pct = maxed ? 100 : Math.round(((xp - cur) / (next - cur)) * 100);
  return { xp, level, cur, next, pct, maxed };
}

export function levelOf(save, bossId) {
  return xpInfo(save, bossId).level;
}

export function grantXP(save, bossId, amount) {
  if (!(bossId in save.roster)) return null;
  if (!save.xp || typeof save.xp !== 'object') save.xp = {};
  const before = xpInfo(save, bossId);
  const cap = LEVEL_XP[MAX_LEVEL - 1];
  const afterXp = Math.min(cap, before.xp + Math.max(0, Math.floor(Number(amount) || 0)));
  save.xp[bossId] = afterXp;
  const after = xpInfo(save, bossId);
  return {
    bossId, xpGain: afterXp - before.xp, before: before.xp, after: afterXp,
    levelBefore: before.level, levelAfter: after.level,
  };
}

// ---------------------------------------------------------------------------
// Champion / Warlord ranks
// ---------------------------------------------------------------------------
export function championXpOf(save, champId) {
  return Math.max(0, Math.floor((save.championXp && save.championXp[champId]) || 0));
}

export function championRankInfo(save, champId) {
  const xp = championXpOf(save, champId);
  let rank = 1;
  for (let i = 1; i < CHAMPION_RANK_XP.length; i++) {
    if (xp >= CHAMPION_RANK_XP[i]) rank = i + 1;
  }
  rank = Math.min(CHAMPION_MAX_RANK, rank);
  const maxed = rank >= CHAMPION_MAX_RANK;
  const cur = CHAMPION_RANK_XP[rank - 1];
  const next = maxed ? null : CHAMPION_RANK_XP[rank];
  const pct = maxed ? 100 : Math.round(((xp - cur) / (next - cur)) * 100);
  return {
    xp, rank, cur, next, pct, maxed,
    bonusPct: Math.round((rank - 1) * CHAMPION_RANK_BONUS * 100),
  };
}

export function championRankOf(save, champId) {
  return championRankInfo(save, champId).rank;
}

export function grantChampionXP(save, champId, amount) {
  if (!CHAMPION_BY_ID[champId]) return null;
  if (!save.championXp || typeof save.championXp !== 'object') save.championXp = {};
  const before = championRankInfo(save, champId);
  const cap = CHAMPION_RANK_XP[CHAMPION_MAX_RANK - 1];
  const afterXp = Math.min(cap, before.xp + Math.max(0, Math.floor(Number(amount) || 0)));
  save.championXp[champId] = afterXp;
  const after = championRankInfo(save, champId);
  return {
    championId: champId, xpGain: afterXp - before.xp, before: before.xp, after: afterXp,
    rankBefore: before.rank, rankAfter: after.rank,
  };
}

function awardSpoils(save, squad, { goldGain, xpGain }) {
  const realm = realmFacilityTotals(save);
  const produceGain = (save.farm || 0) * PRODUCE_PER_PLOT + realm.produce;
  save.gold = (save.gold || 0) + goldGain;
  save.produce = (save.produce || 0) + produceGain;
  const xpGains = [];
  const seen = new Set();
  for (const pick of squad) {
    if (!pick || seen.has(pick.bossId)) continue;
    seen.add(pick.bossId);
    if (!(pick.bossId in save.roster)) continue;
    const g = grantXP(save, pick.bossId, xpGain);
    if (g) xpGains.push(g);
  }
  const championXpGains = [];
  const seenChamps = new Set();
  for (const pick of squad) {
    if (!pick || !pick.championId || seenChamps.has(pick.championId)) continue;
    seenChamps.add(pick.championId);
    const g = grantChampionXP(save, pick.championId, xpGain);
    if (g) championXpGains.push(g);
  }
  return { goldGain, produceGain, xpGains, championXpGains };
}

export function farmCost(save) {
  const plots = save.farm || 0;
  return plots >= FARM_PLOTS_MAX ? null : FARM_PLOT_COSTS[plots];
}

export function buyFarmPlot(save) {
  const cost = farmCost(save);
  if (cost === null || (save.gold || 0) < cost) return false;
  save.gold -= cost;
  save.farm = (save.farm || 0) + 1;
  persistSave(save);
  return true;
}

export function buyProduce(save) {
  if ((save.gold || 0) < PRODUCE_BUY_COST) return false;
  save.gold -= PRODUCE_BUY_COST;
  save.produce = (save.produce || 0) + 1;
  persistSave(save);
  return true;
}

export function itemStock(save, id) {
  return Math.max(0, Math.floor((save.items && save.items[id]) || 0));
}

export function availableItemCount(save, id, excludeBossId = null) {
  const used = Object.entries(save.itemEquip || {}).filter(([bid, rid]) => rid === id && bid !== excludeBossId).length;
  return Math.max(0, itemStock(save, id) - used);
}

export function equippedItem(save, bossId) {
  const id = save.itemEquip ? save.itemEquip[bossId] : null;
  if (!id || !ITEM_BY_ID[id]) return null;
  return availableItemCount(save, id, bossId) > 0 ? id : null;
}

export function buyItem(save, id) {
  const def = ITEM_BY_ID[id];
  if (!def) return false;
  if ((save.gold || 0) < def.cost) return false;
  save.gold -= def.cost;
  if (!save.items) save.items = freshItems();
  save.items[id] = (save.items[id] || 0) + 1;
  persistSave(save);
  return true;
}

export function setEquippedItem(save, bossId, itemId) {
  if (!(bossId in save.roster)) return false;
  if (!save.itemEquip) save.itemEquip = {};
  if (!itemId) {
    delete save.itemEquip[bossId];
    persistSave(save);
    return true;
  }
  if (!ITEM_BY_ID[itemId]) return false;
  if (availableItemCount(save, itemId, bossId) < 1) return false;
  save.itemEquip[bossId] = itemId;
  persistSave(save);
  return true;
}

// Consumes one copy of the boss's held item for an upcoming battle and returns
// its id. Equipment for an item is cleared when stock runs out.
export function consumeItemForBattle(save, bossId) {
  const id = save.itemEquip ? save.itemEquip[bossId] : null;
  if (!id || !ITEM_BY_ID[id]) return null;
  const stock = itemStock(save, id);
  if (stock <= 0) {
    delete save.itemEquip[bossId];
    return null;
  }
  if (!save.items) save.items = freshItems();
  save.items[id] = stock - 1;
  if (save.items[id] <= 0) {
    for (const [bid, rid] of Object.entries(save.itemEquip || {})) {
      if (rid === id) delete save.itemEquip[bid];
    }
  }
  return id;
}

// ---------------------------------------------------------------------------
// Energy / stamina
// ---------------------------------------------------------------------------
export function energyOf(save, bossId) {
  const raw = save.energy ? save.energy[bossId] : undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(0, Math.min(ENERGY_MAX, Math.floor(n))) : ENERGY_MAX;
}

export function setEnergy(save, bossId, value) {
  if (!save.energy || typeof save.energy !== 'object') save.energy = {};
  save.energy[bossId] = Math.max(0, Math.min(ENERGY_MAX, Math.floor(Number(value) || 0)));
}

export function spendEnergy(save, bossId, amount = ENERGY_BATTLE_COST) {
  const before = energyOf(save, bossId);
  const after = Math.max(0, before - Math.max(0, Math.floor(amount)));
  setEnergy(save, bossId, after);
  return before - after;
}

export function restBoss(save, bossId) {
  if (!(bossId in save.roster)) return false;
  const before = energyOf(save, bossId);
  if (before >= ENERGY_MAX) return false;
  if ((save.gold || 0) < REST_COST) return false;
  save.gold -= REST_COST;
  setEnergy(save, bossId, before + REST_AMOUNT);
  persistSave(save);
  return true;
}

// Benched bosses recover 1 Energy after a victory (participants do not).
function recoverBenchedEnergy(save, squad) {
  const fought = new Set(squad.map(p => p && p.bossId));
  const rested = [];
  for (const bossId of Object.keys(save.roster)) {
    if (fought.has(bossId)) continue;
    const before = energyOf(save, bossId);
    if (before >= ENERGY_MAX) continue;
    setEnergy(save, bossId, before + ENERGY_BENCH_RECOVERY);
    rested.push(bossId);
  }
  return rested;
}

// ---------------------------------------------------------------------------
// Kingdom facilities (one commission per cleared act)
// ---------------------------------------------------------------------------
export function realmFacilityTotals(save) {
  const totals = { gold: 0, produce: 0, xp: 0, link: 0 };
  if (!save.realmFacilities) return totals;
  for (const [stageId, facilityId] of Object.entries(save.realmFacilities)) {
    if (!save.cleared.includes(stageId)) continue;
    const def = REALM_FACILITY_BY_ID[facilityId];
    if (!def) continue;
    totals.gold += def.gold || 0;
    totals.produce += def.produce || 0;
    totals.xp += def.xp || 0;
    totals.link += def.link || 0;
  }
  return totals;
}

export function canSetRealmFacility(save, stageId, facilityId) {
  if (!STAGES.some(s => s.id === stageId)) return false;
  if (!save.cleared.includes(stageId)) return false;
  if (!facilityId) return true;
  return !!REALM_FACILITY_BY_ID[facilityId];
}

export function setRealmFacility(save, stageId, facilityId) {
  if (!canSetRealmFacility(save, stageId, facilityId)) return false;
  if (!save.realmFacilities || typeof save.realmFacilities !== 'object') save.realmFacilities = {};
  if (!facilityId) delete save.realmFacilities[stageId];
  else save.realmFacilities[stageId] = facilityId;
  persistSave(save);
  return true;
}

export function trainBoss(save, bossId) {
  if (!(bossId in save.roster)) return false;
  if ((save.produce || 0) < TRAIN_COST) return false;
  if (xpInfo(save, bossId).maxed) return false;
  save.produce -= TRAIN_COST;
  grantXP(save, bossId, TRAIN_XP);
  persistSave(save);
  return true;
}

// Applies victory rewards: clears the stage, raises the Link of every boss in
// the squad (plus the Shrine bonus), recruits the stage reward boss if it is
// new, and awards Renown (more for a first clear and on Heroic).
export function applyVictory(save, stageId, squad, opts = {}) {
  const stage = STAGES.find(s => s.id === stageId);
  if (!stage) return null;
  const firstClear = !save.cleared.includes(stageId);
  const realm = realmFacilityTotals(save);
  const linkGain = LINK_PER_WIN + buildingLevel(save, 'shrine') * BUILDING_BY_ID.shrine.per + realm.link;
  const linkGains = [];
  const seen = new Set();
  for (const pick of squad) {
    if (!pick || seen.has(pick.bossId)) continue;
    seen.add(pick.bossId);
    if (!(pick.bossId in save.roster)) continue;
    const champ = pick.championId ? CHAMPION_BY_ID[pick.championId] : null;
    const perfect = !!(champ && champ.type === BOSSES[pick.bossId].type);
    const gain = linkGain + (perfect ? PERFECT_LINK.linkBonus : 0);
    const before = save.roster[pick.bossId];
    const after = Math.min(LINK_MAX, before + gain);
    save.roster[pick.bossId] = after;
    linkGains.push({ bossId: pick.bossId, before, after, perfect });
  }
  let newBoss = null;
  if (stage.reward && !(stage.reward in save.roster)) {
    save.roster[stage.reward] = NEW_BOSS_LINK;
    newBoss = stage.reward;
  }
  const renownGain = (firstClear ? RENOWN_REWARDS.firstClear : RENOWN_REWARDS.replay)
    + ((opts.difficulty === 'heroic' || opts.difficulty === 'mythic') ? RENOWN_REWARDS.heroicBonus : 0);
  save.renown = (save.renown || 0) + renownGain;
  const goldGain = (firstClear ? GOLD_REWARDS.firstClear : GOLD_REWARDS.replay)
    + ((opts.difficulty === 'heroic' || opts.difficulty === 'mythic') ? GOLD_REWARDS.heroicBonus : 0)
    + (save.ngPlus || 0) * NEW_GAME_PLUS.goldBonusPerLevel
    + realm.gold;
  const xpGain = xpForAct(stage.index) + ((opts.difficulty === 'heroic' || opts.difficulty === 'mythic') ? 5 : 0) + realm.xp;
  const spoils = awardSpoils(save, squad, { goldGain, xpGain });
  const rested = recoverBenchedEnergy(save, squad);
  const recruited = [];
  if (Array.isArray(opts.recruited)) {
    for (const bossId of new Set(opts.recruited)) {
      if (!bossId || !(bossId in BOSSES)) continue;
      if (bossId in save.roster) continue;
      if (!MINION_RECRUIT_BY_ID[bossId]) continue; // only lesser minions can defect
      save.roster[bossId] = MINION_RECRUIT_LINK;
      recruited.push(bossId);
    }
  }
  if (!save.cleared.includes(stageId)) save.cleared.push(stageId);
  if (opts.difficulty === 'mythic') {
    if (!Array.isArray(save.mythicCleared)) save.mythicCleared = [];
    if (!save.mythicCleared.includes(stageId)) save.mythicCleared.push(stageId);
  }
  persistSave(save);
  return { linkGains, newBoss, stageId, renownGain, firstClear, rested, recruited, ...spoils };
}

export function markHelpSeen(save) {
  save.helpSeen = true;
  persistSave(save);
}

// Pre-fight skirmish rewards: Link, Gold, XP and Produce for the squad, plus a
// small Renown bonus on first clear. Marks the skirmish cleared (no act clear,
// no boss recruit).
export function applyPrefightVictory(save, prefightId, squad, opts = {}) {
  const pf = PREFIGHT_BY_ID[prefightId];
  if (!pf) return null;
  const act = STAGE_BY_ID[pf.actId];
  const firstClear = !isPrefightCleared(save, prefightId);
  const realm = realmFacilityTotals(save);
  const baseLink = PREFIGHT_REWARDS.link + buildingLevel(save, 'shrine') * BUILDING_BY_ID.shrine.per + realm.link;
  const linkGains = [];
  const seen = new Set();
  for (const pick of squad) {
    if (!pick || seen.has(pick.bossId)) continue;
    seen.add(pick.bossId);
    if (!(pick.bossId in save.roster)) continue;
    const champ = pick.championId ? CHAMPION_BY_ID[pick.championId] : null;
    const perfect = !!(champ && champ.type === BOSSES[pick.bossId].type);
    const gain = baseLink + (perfect ? PERFECT_LINK.linkBonus : 0);
    const before = save.roster[pick.bossId];
    const after = Math.min(LINK_MAX, before + gain);
    save.roster[pick.bossId] = after;
    linkGains.push({ bossId: pick.bossId, before, after, perfect });
  }
  const heroic = opts.difficulty === 'heroic' || opts.difficulty === 'mythic';
  const renownGain = firstClear ? PREFIGHT_REWARDS.renownFirst + (heroic ? 1 : 0) : 0;
  if (renownGain) save.renown = (save.renown || 0) + renownGain;
  const goldGain = PREFIGHT_REWARDS.gold + (heroic ? PREFIGHT_REWARDS.goldHeroic : 0) + realm.gold;
  const xpGain = PREFIGHT_REWARDS.xpBase + (act ? act.index : 1) * PREFIGHT_REWARDS.xpPerAct
    + (heroic ? PREFIGHT_REWARDS.xpHeroic : 0) + realm.xp;
  const spoils = awardSpoils(save, squad, { goldGain, xpGain });
  const rested = recoverBenchedEnergy(save, squad);
  if (!Array.isArray(save.prefights)) save.prefights = [];
  if (firstClear && !save.prefights.includes(prefightId)) save.prefights.push(prefightId);
  persistSave(save);
  return { prefight: true, prefightId, actId: pf.actId, firstClear, renownGain, linkGains, rested, ...spoils };
}

// Side-trial rewards: Link for the squad (including Shrine bonus), Renown for
// the first clear (less on replay, +bonus on Heroic) and a permanent clear mark.
// Trials never touch campaign act clears or recruit new bosses.
export function applyTrialVictory(save, trialId, squad, opts = {}) {
  const trial = TRIAL_BY_ID[trialId];
  if (!trial) return null;
  const firstClear = !isTrialCleared(save, trialId);
  const realm = realmFacilityTotals(save);
  const linkGain = LINK_PER_WIN + buildingLevel(save, 'shrine') * BUILDING_BY_ID.shrine.per + realm.link;
  const linkGains = [];
  const seen = new Set();
  for (const pick of squad) {
    if (!pick || seen.has(pick.bossId)) continue;
    seen.add(pick.bossId);
    if (!(pick.bossId in save.roster)) continue;
    const champ = pick.championId ? CHAMPION_BY_ID[pick.championId] : null;
    const perfect = !!(champ && champ.type === BOSSES[pick.bossId].type);
    const gain = linkGain + (perfect ? PERFECT_LINK.linkBonus : 0);
    const before = save.roster[pick.bossId];
    const after = Math.min(LINK_MAX, before + gain);
    save.roster[pick.bossId] = after;
    linkGains.push({ bossId: pick.bossId, before, after, perfect });
  }
  const renownGain = (firstClear ? TRIAL_REWARDS.firstClear : TRIAL_REWARDS.replay)
    + ((opts.difficulty === 'heroic' || opts.difficulty === 'mythic') ? TRIAL_REWARDS.heroicBonus : 0);
  save.renown = (save.renown || 0) + renownGain;
  const goldGain = (firstClear ? TRIAL_GOLD.firstClear : TRIAL_GOLD.replay)
    + ((opts.difficulty === 'heroic' || opts.difficulty === 'mythic') ? TRIAL_GOLD.heroicBonus : 0) + realm.gold;
  const xpGain = TRIAL_XP + ((opts.difficulty === 'heroic' || opts.difficulty === 'mythic') ? 5 : 0) + realm.xp;
  const spoils = awardSpoils(save, squad, { goldGain, xpGain });
  const rested = recoverBenchedEnergy(save, squad);
  if (!Array.isArray(save.trials)) save.trials = [];
  if (!save.trials.includes(trialId)) save.trials.push(trialId);
  persistSave(save);
  return { linkGains, renownGain, firstClear, trialId, rested, ...spoils };
}

// Records a Weekly Challenge attempt (first clear of the ISO week pays Renown).
export function recordWeekly(save, weekKey, { won = false, rounds = null, survivors = null } = {}) {
  const sameWeek = save.weekly && save.weekly.week === weekKey;
  const previouslyCleared = !!(sameWeek && save.weekly.cleared);
  const firstThisWeek = !!won && !previouslyCleared;
  if (!save.weekly || typeof save.weekly !== 'object') save.weekly = freshWeekly();
  save.weekly = {
    week: weekKey,
    cleared: !!won || previouslyCleared,
    rounds: rounds === null || rounds === undefined ? null : Math.max(1, Math.floor(Number(rounds) || 0)),
    survivors: survivors === null || survivors === undefined ? null : Math.max(0, Math.floor(Number(survivors) || 0)),
  };
  const renownGain = firstThisWeek ? WEEKLY_RENOWN : 0;
  if (renownGain) save.renown = (save.renown || 0) + renownGain;
  persistSave(save);
  return { weekly: true, weekKey, cleared: save.weekly.cleared, firstThisWeek, renownGain, rounds: save.weekly.rounds, survivors: save.weekly.survivors };
}

// Draft trial rewards: a small flat payout; Draft battles never touch campaign clears.
export function applyDraftResult(save, squad, opts = {}) {
  const goldGain = 15 + (opts.difficulty === 'mythic' ? 5 : 0);
  const xpGain = 20;
  const spoils = awardSpoils(save, squad, { goldGain, xpGain });
  persistSave(save);
  return { draft: true, goldGain, produceGain: 0, renownGain: 0, ...spoils };
}

// Records a Daily Trial attempt. The first win for `dateKey` awards Renown once;
// earlier results for the same day keep their best recorded rounds/survivors.
export function recordDaily(save, dateKey, { won = false, rounds = null, survivors = null } = {}) {
  const sameDay = save.daily && save.daily.date === dateKey;
  const previouslyCleared = !!(sameDay && save.daily.cleared);
  const cleared = !!won || previouslyCleared;
  const firstToday = !!won && !previouslyCleared;
  if (!save.daily || typeof save.daily !== 'object') save.daily = freshDaily();
  let recRounds = rounds === null || rounds === undefined ? null : Math.max(1, Math.floor(Number(rounds) || 0));
  let recSurv = survivors === null || survivors === undefined ? null : Math.max(0, Math.floor(Number(survivors) || 0));
  if (previouslyCleared && !won) {
    recRounds = save.daily.rounds;
    recSurv = save.daily.survivors;
  }
  save.daily = { date: dateKey, cleared, rounds: recRounds, survivors: recSurv };
  const renownGain = firstToday ? DAILY_RENOWN : 0;
  if (renownGain) save.renown = (save.renown || 0) + renownGain;
  persistSave(save);
  return {
    daily: true, dateKey, cleared, firstToday, renownGain,
    rounds: recRounds, survivors: recSurv,
  };
}

// Save export/import as plain JSON text. Imports are always sanitised, so a
// corrupt/quoted/partial paste either fails cleanly or comes back in range.
export function exportSaveText(save) {
  return JSON.stringify(save);
}

export function importSaveText(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  try {
    const parsed = JSON.parse(text.trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return sanitise(parsed);
  } catch {
    return null;
  }
}
