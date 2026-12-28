// Endless Gauntlet: a survival mode with deterministic escalating waves.
// Wave composition, spawn spots and scaling are derived from the wave number,
// so every run is reproducible and testable.

import { BOSSES, STAGES, STARTER_BOSSES } from './data.js';

export const GAUNTLET_ID = 'gauntlet';
export const GAUNTLET_UNLOCK_STAGE = 'black-temple';
export const GAUNTLET_MAX_WAVE = 30;

const MINIONS = ['flamewaker', 'cultist', 'ghoul', 'stormcaller'];
const BOSS_POOL = [...STARTER_BOSSES, ...STAGES.map(s => s.reward)];
const ENEMY_SPOTS = [
  [9, 0], [8, 0], [9, 1], [8, 1], [9, 2], [8, 2],
  [9, 3], [8, 3], [9, 4], [8, 4], [9, 5], [8, 5],
  [9, 6], [8, 6], [9, 7], [8, 7], [9, 8], [8, 8],
];

function hashNumber(n) {
  let h = (Math.imul((n + 17) >>> 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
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

// Deterministic wave definition: `wave` starts at 1.
export function gauntletWave(wave) {
  const w = Math.max(1, Math.min(GAUNTLET_MAX_WAVE, Math.floor(Number(wave) || 1)));
  const rand = lcg(hashNumber(w));
  const count = Math.min(6, 1 + w); // wave 1 = 2 enemies ... wave 5+ = 6 enemies
  const bossWave = w % 3 === 0;
  const bosses = shuffled(BOSS_POOL, rand);
  const minionPool = [];
  while (minionPool.length < count) minionPool.push(...shuffled(MINIONS, rand));
  const spots = shuffled(ENEMY_SPOTS, rand);
  const enemies = [];
  for (let i = 0; i < count; i++) {
    const isBoss = bossWave && i === 0;
    const boss = isBoss ? bosses[0] : minionPool[i];
    const [x, y] = spots[i];
    enemies.push({ boss, x, y, isBoss });
  }
  const scale = Math.round((0.85 + 0.12 * (w - 1)) * 100) / 100;
  return { wave: w, enemies, scale, bossWave };
}

export const GAUNTLET_STAGE = {
  id: GAUNTLET_ID,
  name: 'The Endless Gauntlet',
  region: 'The Maelstrom Arena',
  theme: 'arena',
  gauntlet: true,
  intro: 'Wave after wave of foes pour into the arena, each stronger than the last. Hold out as long as you can — every cleared wave pays Gold and XP.',
  objective: { type: 'gauntlet' },
  scale: 1,
  terrain: [
    '..........',
    '..........',
    '..^....^..',
    '..........',
    '...#..#...',
    '..........',
    '..^....^..',
    '..........',
    '..........',
  ],
  playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
  enemies: gauntletWave(1).enemies,
};

export function gauntletWaveCount(wave) {
  return gauntletWave(wave).enemies.length;
}

export function gauntletEnemyNames(wave) {
  return gauntletWave(wave).enemies.map(e => (BOSSES[e.boss] ? BOSSES[e.boss].name : e.boss));
}
