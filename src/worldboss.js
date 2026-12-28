// World Boss: one very powerful lone enemy with no escort. A pure duel:
// unlock it after Book I, bring your strongest warband and break the colossus.

import { BOSSES } from './data.js';

export const WORLDBOSS_ID = 'fel-reaver';
export const WORLDBOSS_UNLOCK_STAGE = 'emerald-nightmare';
export const WORLDBOSS_REWARDS = {
  renownFirst: 6,
  renownReplay: 1,
  renownHeroic: 2,
  goldFirst: 60,
  goldReplay: 20,
  goldHeroic: 10,
  xp: 40,
  xpHeroic: 8,
};

export const WORLDBOSS_STAGE = {
  id: WORLDBOSS_ID,
  name: 'Fel Reaver',
  region: 'Hellfire Peninsula',
  worldboss: true,
  theme: 'hellfire',
  intro: 'One towering fel-iron colossus stalks the broken wastes — no escort, no reinforcements, just a walking siege engine. Bring your strongest warband and bring it down.',
  objective: { type: 'assassinate' },
  scale: 1.35,
  terrain: [
    '..........',
    '..~....~..',
    '..........',
    '..##..##..',
    '..........',
    '..##..##..',
    '..........',
    '..~....~..',
    '..........',
  ],
  playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
  enemies: [{ boss: 'felreaver', x: 7, y: 4, isBoss: true }],
};

export function worldBossTitle() {
  const boss = WORLDBOSS_STAGE.enemies[0].boss;
  return BOSSES[boss] ? BOSSES[boss].name : 'Fel Reaver';
}
