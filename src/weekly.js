// Deterministic Weekly Challenge: a fixed stage, four-boss warband, champions
// and two rotating enemy affixes, seeded by the ISO year-week key.
import { STAGES, STARTER_BOSSES, CHAMPIONS, NG_PLUS_AFFIXES, NG_PLUS_AFFIX_BY_ID } from './data.js';

export const WEEKLY_LINK = 80;
export const WEEKLY_RENOWN = 4;

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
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

// ISO-ish week key: YYYY-Www (weeks start Monday, week 1 contains Jan 4).
export function weekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function thisWeekKey(date = new Date()) {
  return weekKey(date);
}

export function weeklyChallenge(key) {
  const k = String(key || thisWeekKey());
  const seed = hashString(k);
  const rand = lcg(seed);
  const stage = STAGES[seed % STAGES.length];
  const pool = [...STARTER_BOSSES, ...STAGES.map((s) => s.reward)];
  const bosses = shuffled(pool, rand).slice(0, 4);
  const champs = shuffled(CHAMPIONS.map((c) => c.id), rand).slice(0, 4);
  const squad = bosses.map((bossId, i) => ({ bossId, championId: champs[i] }));
  const affixes = shuffled(NG_PLUS_AFFIXES.map((a) => a.id).filter((id) => NG_PLUS_AFFIX_BY_ID[id]), rand).slice(0, 2);
  return { weekKey: k, stageId: stage.id, squad, link: WEEKLY_LINK, mutators: affixes, difficulty: 'normal' };
}
