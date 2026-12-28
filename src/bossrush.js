// Boss Rush: a single battle against every act master, one after another,
// with no healing between bosses. Encounters are derived from STAGES, so new
// acts automatically join the rush.

import { STAGES, BOSSES } from './data.js';

export const BOSSRUSH_ID = 'boss-rush';
export const BOSSRUSH_UNLOCK_STAGE = 'dragon-soul';
export const BOSSRUSH_TOTAL = STAGES.length;
const SPOTS = [[8, 4], [9, 4], [8, 3], [9, 3], [8, 5], [9, 5]];

export function bossrushEncounters() {
  return STAGES.map((stage) => {
    const bossEntry = stage.enemies.find(e => e.isBoss);
    const minion = stage.enemies.find(e => !e.isBoss);
    return {
      actId: stage.id,
      actName: stage.name,
      boss: bossEntry ? bossEntry.boss : stage.enemies[0].boss,
      minion: minion ? minion.boss : null,
      scale: Math.round(stage.scale * 0.8 * 100) / 100,
    };
  });
}

export function bossrushEncounter(index) {
  return bossrushEncounters()[index] || null;
}

function initialEnemies() {
  const first = bossrushEncounter(0);
  const list = [{ boss: first.boss, x: SPOTS[0][0], y: SPOTS[0][1], isBoss: true }];
  if (first.minion) list.push({ boss: first.minion, x: SPOTS[1][0], y: SPOTS[1][1] });
  return list;
}

export const BOSSRUSH_STAGE = {
  id: BOSSRUSH_ID,
  name: 'Boss Rush',
  region: 'The Maelstrom Arena',
  bossrush: true,
  theme: 'arena',
  intro: 'Every act master returns, one after another, in a single battle. Your warband does not heal between bosses — manage skills, cooldowns and HP carefully.',
  objective: { type: 'bossrush' },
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
  enemies: initialEnemies(),
};

export function bossrushEncounterNames(index) {
  const enc = bossrushEncounter(index);
  if (!enc) return [];
  return [enc.boss, enc.minion].filter(Boolean).map(id => (BOSSES[id] ? BOSSES[id].name : id));
}
