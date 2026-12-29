// Weekly Bounty Board: three deterministic contracts seeded by ISO week key.
// Contracts progress automatically from victorious battles and pay rewards once.
import { TYPES, TYPE_ORDER } from './data.js';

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

const OBJECTIVE_POOL = [
  { type: 'rout', name: 'Rout', desc: 'defeat every enemy on the field' },
  { type: 'assassinate', name: 'Assassinate', desc: 'slay the marked boss' },
  { type: 'survive', name: 'Survive', desc: 'hold out until the round limit' },
  { type: 'capture', name: 'Capture Runes', desc: 'hold binding runes to charge the objective' },
  { type: 'domination', name: 'Domination', desc: 'hold more shrines than the enemy' },
];

// Deterministic three contracts for an ISO week key (e.g. "2026-W01").
export function weeklyBounties(key) {
  const k = String(key || '');
  const seed = hashString(k);
  const rand = lcg(seed);
  const elements = TYPE_ORDER.filter((t) => TYPES[t] && t !== 'holy');
  const element = shuffled(elements, rand)[0];
  const objective = OBJECTIVE_POOL[Math.floor(rand() * OBJECTIVE_POOL.length)];
  const elementName = TYPES[element].name;
  const candidates = [
    {
      id: `${k}:element:${element}`, kind: 'elementKills', metric: 'elementKills', element,
      icon: '⚔', target: 6,
      label: `Element Hunt: ${elementName}`,
      desc: `Defeat 6 ${elementName} enemies in victorious battles.`,
      reward: { gold: 40, produce: 1, renown: 0 },
    },
    {
      id: `${k}:objective:${objective.type}`, kind: 'objectiveWins', metric: 'objectiveWins', objectiveType: objective.type,
      icon: '◎', target: 2,
      label: `Tactician: ${objective.name}`,
      desc: `Win 2 battles using the ${objective.name} objective (${objective.desc}).`,
      reward: { gold: 0, produce: 0, renown: 2 },
    },
    {
      id: `${k}:flawless`, kind: 'unscathedWins', metric: 'unscathedWins',
      icon: '🛡', target: 2,
      label: 'Flawless Formation',
      desc: 'Win 2 battles without losing a warband boss.',
      reward: { gold: 0, produce: 2, renown: 0 },
    },
    {
      id: `${k}:champions`, kind: 'championUses', metric: 'championUses',
      icon: '✦', target: 5,
      label: 'Champion Drills',
      desc: 'Use Champion Skills 5 times across victorious battles.',
      reward: { gold: 35, produce: 0, renown: 0 },
    },
    {
      id: `${k}:swift`, kind: 'swiftWins', metric: 'swiftWins',
      icon: '⚡', target: 2,
      label: 'Lightning Campaign',
      desc: 'Win 2 battles within their par round count.',
      reward: { gold: 0, produce: 0, renown: 2 },
    },
  ];
  return shuffled(candidates, lcg(seed ^ 0x9e3779b9)).slice(0, 3).map((b, i) => ({ ...b, order: i }));
}

// How much a single victorious battle advances a bounty.
export function bountyDelta(bounty, ctx) {
  if (!bounty || !ctx || !ctx.won) return 0;
  switch (bounty.metric) {
    case 'elementKills':
      return (ctx.enemyTypes || []).filter((t) => t === bounty.element).length;
    case 'objectiveWins':
      return ctx.objectiveType === bounty.objectiveType ? 1 : 0;
    case 'unscathedWins':
      return ctx.unscathed ? 1 : 0;
    case 'championUses':
      return Math.max(0, Math.floor(Number(ctx.championUses) || 0));
    case 'swiftWins':
      return ctx.swift ? 1 : 0;
    default:
      return 0;
  }
}

export function bountyRewardText(reward) {
  const bits = [];
  if (reward && reward.gold) bits.push(`+${reward.gold} Gold`);
  if (reward && reward.produce) bits.push(`+${reward.produce} Produce`);
  if (reward && reward.renown) bits.push(`+${reward.renown} Renown`);
  return bits.join(' · ');
}
