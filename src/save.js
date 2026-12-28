// Persistence via localStorage. Everything is defensive: a corrupt or partial
// save falls back to a fresh profile instead of crashing the game.

import {
  STAGES, BOSSES, STARTER_BOSSES, DIFFICULTIES, DEFAULT_DIFFICULTY, RELICS, RELIC_BY_ID,
  BUILDING_BY_ID, BUILDINGS, RENOWN_REWARDS, LINK_MAX, TRIALS, TRIAL_BY_ID, TRIAL_REWARDS,
} from './data.js';
import { DAILY_RENOWN } from './daily.js';

const KEY = 'conquest-of-azeroth.save.v1';
export const SAVE_SLOTS = 3;
export const SLOT_KEYS = [KEY, `${KEY}.s2`, `${KEY}.s3`];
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
    roster, cleared: [], helpSeen: false, fast: false, difficulty: DEFAULT_DIFFICULTY,
    equipment: {}, renown: 0, buildings: freshBuildings(),
    daily: freshDaily(), trials: [], version: 1,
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
  return {
    roster, cleared, helpSeen: !!data.helpSeen, fast: !!data.fast,
    difficulty: data.difficulty in DIFFICULTIES ? data.difficulty : DEFAULT_DIFFICULTY,
    equipment,
    renown,
    buildings,
    daily,
    trials: Array.isArray(data.trials) ? [...new Set(data.trials.filter(id => TRIAL_BY_ID[id]))] : [],
    version: 1,
  };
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
  try {
    const key = SLOT_KEYS[Math.max(0, Math.min(SAVE_SLOTS - 1, Number(slot) | 0))];
    localStorage.setItem(key, JSON.stringify(save));
  } catch { /* private mode etc. */ }
}

export function resetSave(slot = activeSlot()) {
  try {
    const key = SLOT_KEYS[Math.max(0, Math.min(SAVE_SLOTS - 1, Number(slot) | 0))];
    localStorage.removeItem(key);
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

export function isStageUnlocked(save, stageId) {
  const idx = STAGES.findIndex(s => s.id === stageId);
  if (idx <= 0) return idx === 0;
  return save.cleared.includes(STAGES[idx - 1].id);
}

export function isStageCleared(save, stageId) {
  return save.cleared.includes(stageId);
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

// ---------------------------------------------------------------------------
// Mutation
// ---------------------------------------------------------------------------
// Applies victory rewards: clears the stage, raises the Link of every boss in
// the squad (plus the Shrine bonus), recruits the stage reward boss if it is
// new, and awards Renown (more for a first clear and on Heroic).
export function applyVictory(save, stageId, squad, opts = {}) {
  const stage = STAGES.find(s => s.id === stageId);
  if (!stage) return null;
  const firstClear = !save.cleared.includes(stageId);
  const linkGain = LINK_PER_WIN + buildingLevel(save, 'shrine') * BUILDING_BY_ID.shrine.per;
  const linkGains = [];
  const seen = new Set();
  for (const pick of squad) {
    if (!pick || seen.has(pick.bossId)) continue;
    seen.add(pick.bossId);
    if (!(pick.bossId in save.roster)) continue;
    const before = save.roster[pick.bossId];
    const after = Math.min(LINK_MAX, before + linkGain);
    save.roster[pick.bossId] = after;
    linkGains.push({ bossId: pick.bossId, before, after });
  }
  let newBoss = null;
  if (stage.reward && !(stage.reward in save.roster)) {
    save.roster[stage.reward] = NEW_BOSS_LINK;
    newBoss = stage.reward;
  }
  const renownGain = (firstClear ? RENOWN_REWARDS.firstClear : RENOWN_REWARDS.replay)
    + (opts.difficulty === 'heroic' ? RENOWN_REWARDS.heroicBonus : 0);
  save.renown = (save.renown || 0) + renownGain;
  if (!save.cleared.includes(stageId)) save.cleared.push(stageId);
  persistSave(save);
  return { linkGains, newBoss, stageId, renownGain, firstClear };
}

export function markHelpSeen(save) {
  save.helpSeen = true;
  persistSave(save);
}

// Side-trial rewards: Link for the squad (including Shrine bonus), Renown for
// the first clear (less on replay, +bonus on Heroic) and a permanent clear mark.
// Trials never touch campaign act clears or recruit new bosses.
export function applyTrialVictory(save, trialId, squad, opts = {}) {
  const trial = TRIAL_BY_ID[trialId];
  if (!trial) return null;
  const firstClear = !isTrialCleared(save, trialId);
  const linkGain = LINK_PER_WIN + buildingLevel(save, 'shrine') * BUILDING_BY_ID.shrine.per;
  const linkGains = [];
  const seen = new Set();
  for (const pick of squad) {
    if (!pick || seen.has(pick.bossId)) continue;
    seen.add(pick.bossId);
    if (!(pick.bossId in save.roster)) continue;
    const before = save.roster[pick.bossId];
    const after = Math.min(LINK_MAX, before + linkGain);
    save.roster[pick.bossId] = after;
    linkGains.push({ bossId: pick.bossId, before, after });
  }
  const renownGain = (firstClear ? TRIAL_REWARDS.firstClear : TRIAL_REWARDS.replay)
    + (opts.difficulty === 'heroic' ? TRIAL_REWARDS.heroicBonus : 0);
  save.renown = (save.renown || 0) + renownGain;
  if (!Array.isArray(save.trials)) save.trials = [];
  if (!save.trials.includes(trialId)) save.trials.push(trialId);
  persistSave(save);
  return { linkGains, renownGain, firstClear, trialId };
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
