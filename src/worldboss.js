// World Bosses: very powerful lone enemies with no escort. Each is a pure
// solo duel; more are unlocked by clearing specific campaign acts.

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
  bossId: 'felreaver',
  region: 'Hellfire Peninsula',
  worldboss: true,
  unlockStage: WORLDBOSS_UNLOCK_STAGE,
  rewards: WORLDBOSS_REWARDS,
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

const OONDASTA_STAGE = {
  id: 'oondasta',
  name: 'Oondasta',
  bossId: 'oondasta',
  region: 'Isle of Giants',
  worldboss: true,
  unlockStage: 'hellfire-citadel',
  rewards: { renownFirst: 8, renownReplay: 1, renownHeroic: 2, goldFirst: 80, goldReplay: 25, goldHeroic: 12, xp: 50, xpHeroic: 10 },
  theme: 'enclave',
  intro: 'A mountain of armoured scale and horn has claimed the island. Oondasta charges across the high ground and roots anything in reach — bring Frost and Iron breakers and keep your formation spread.',
  objective: { type: 'assassinate' },
  scale: 1.45,
  terrain: [
    '..........',
    '..~....~..',
    '..........',
    '...^^^^...',
    '..........',
    '...^^^^...',
    '..........',
    '..~....~..',
    '..........',
  ],
  playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
  enemies: [{ boss: 'oondasta', x: 7, y: 4, isBoss: true }],
};

const SHA_STAGE = {
  id: 'sha-of-anger',
  name: 'Sha of Anger',
  bossId: 'shaofanger',
  region: 'Dread Wastes',
  worldboss: true,
  unlockStage: 'frozen-necropolis',
  rewards: { renownFirst: 10, renownReplay: 2, renownHeroic: 3, goldFirst: 100, goldReplay: 30, goldHeroic: 15, xp: 60, xpHeroic: 12 },
  theme: 'twilight',
  intro: 'A storm of fury given shape stalks the Dread Wastes. Its ranged blasts mark targets Vulnerable — close the distance through the water channels and break it with Holy and Storm.',
  objective: { type: 'assassinate' },
  scale: 1.55,
  terrain: [
    '..........',
    '..##..##..',
    '..........',
    '..w....w..',
    '..........',
    '..w....w..',
    '..........',
    '..##..##..',
    '..........',
  ],
  playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
  enemies: [{ boss: 'shaofanger', x: 7, y: 4, isBoss: true }],
};

export const WORLDBOSSES = [WORLDBOSS_STAGE, OONDASTA_STAGE, SHA_STAGE];
export const WORLDBOSS_BY_ID = Object.fromEntries(WORLDBOSSES.map((st) => [st.id, st]));

export function worldBossTitle(stage = WORLDBOSS_STAGE) {
  const bossId = stage && stage.enemies && stage.enemies[0] ? stage.enemies[0].boss : 'felreaver';
  return BOSSES[bossId] ? BOSSES[bossId].name : 'Fel Reaver';
}
