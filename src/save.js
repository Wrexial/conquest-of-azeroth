// Persistence via localStorage. Everything is defensive: a corrupt or partial
// save falls back to a fresh profile instead of crashing the game.

import { STAGES, BOSSES, STARTER_BOSSES, DIFFICULTIES, DEFAULT_DIFFICULTY, RELICS, RELIC_BY_ID } from './data.js';

const KEY = 'conquest-of-azeroth.save.v1';
export const LINK_PER_WIN = 12;
export const NEW_BOSS_LINK = 10;

export function freshSave() {
  const roster = {};
  for (const id of STARTER_BOSSES) roster[id] = 0;
  return { roster, cleared: [], helpSeen: false, fast: false, difficulty: DEFAULT_DIFFICULTY, equipment: {}, version: 1 };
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
  return {
    roster, cleared, helpSeen: !!data.helpSeen, fast: !!data.fast,
    difficulty: data.difficulty in DIFFICULTIES ? data.difficulty : DEFAULT_DIFFICULTY,
    equipment,
    version: 1,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshSave();
    return sanitise(JSON.parse(raw));
  } catch {
    return freshSave();
  }
}

export function persistSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode etc. */ }
}

export function resetSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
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

export function isStageUnlocked(save, stageId) {
  const idx = STAGES.findIndex(s => s.id === stageId);
  if (idx <= 0) return idx === 0;
  return save.cleared.includes(STAGES[idx - 1].id);
}

export function isStageCleared(save, stageId) {
  return save.cleared.includes(stageId);
}

export function isCampaignComplete(save) {
  return STAGES.every(s => save.cleared.includes(s.id));
}

// ---------------------------------------------------------------------------
// Mutation
// ---------------------------------------------------------------------------
// Applies victory rewards: clears the stage, raises the Link of every boss in
// the squad, and recruits the stage reward boss if it is new.
export function applyVictory(save, stageId, squad) {
  const stage = STAGES.find(s => s.id === stageId);
  if (!stage) return null;
  const linkGains = [];
  const seen = new Set();
  for (const pick of squad) {
    if (!pick || seen.has(pick.bossId)) continue;
    seen.add(pick.bossId);
    if (!(pick.bossId in save.roster)) continue;
    const before = save.roster[pick.bossId];
    const after = Math.min(100, before + LINK_PER_WIN);
    save.roster[pick.bossId] = after;
    linkGains.push({ bossId: pick.bossId, before, after });
  }
  let newBoss = null;
  if (stage.reward && !(stage.reward in save.roster)) {
    save.roster[stage.reward] = NEW_BOSS_LINK;
    newBoss = stage.reward;
  }
  if (!save.cleared.includes(stageId)) save.cleared.push(stageId);
  persistSave(save);
  return { linkGains, newBoss, stageId };
}

export function markHelpSeen(save) {
  save.helpSeen = true;
  persistSave(save);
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
