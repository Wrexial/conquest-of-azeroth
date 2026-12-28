// Deterministic Daily Trial generator. No randomness at runtime: the date
// string seeds the stage, the four-boss warband and the champion assignment,
// so every player gets the same challenge on the same day.

import { STAGES, STARTER_BOSSES, CHAMPIONS } from './data.js';

export const DAILY_LINK = 80;
export const DAILY_RENOWN = 2;

// FNV-1a-ish string hash -> unsigned 32-bit int.
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // extra mix so nearby dates diverge well
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffled(arr, rand) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// `dateKey` is a local date string like "2026-05-04".
export function dailyChallenge(dateKey) {
  const key = String(dateKey);
  const seed = hashString(key);
  const rand = lcg(seed);
  const stage = STAGES[seed % STAGES.length];
  const bossPool = [...STARTER_BOSSES, ...STAGES.map(s => s.reward)];
  const bosses = shuffled(bossPool, rand).slice(0, 4);
  const champs = shuffled(CHAMPIONS.map(c => c.id), rand).slice(0, 4);
  const squad = bosses.map((bossId, i) => ({ bossId, championId: champs[i] }));
  return { dateKey: key, stageId: stage.id, squad, link: DAILY_LINK, difficulty: 'normal' };
}

// Local date key (YYYY-MM-DD) for "today".
export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
