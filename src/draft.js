// Draft Trial generator: eight random boss offers with paired champions, a
// random act, and two rotating enemy affixes; the player picks four to field.
import { BOSSES, STAGES, STARTER_BOSSES, MINION_RECRUITS, CHAMPIONS, NG_PLUS_AFFIXES } from './data.js';

function shuffled(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function draftPool() {
  return [...new Set([...STARTER_BOSSES, ...STAGES.map((s) => s.reward), ...MINION_RECRUITS.map((m) => m.id)])]
    .filter((id) => BOSSES[id]);
}

export function makeDraftChallenge() {
  const bosses = shuffled(draftPool()).slice(0, 8);
  const champs = shuffled(CHAMPIONS.map((c) => c.id));
  const offers = bosses.map((bossId, i) => ({ bossId, championId: champs[i % champs.length] }));
  const stageId = STAGES[Math.floor(Math.random() * STAGES.length)].id;
  const mutators = shuffled(NG_PLUS_AFFIXES.map((a) => a.id)).slice(0, 2);
  return { stageId, offers, mutators };
}
