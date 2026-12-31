// Static game data: element chart, bosses, champions and the campaign.
// Everything here is plain data so the rules engine stays pure and testable.

/** In-game build version — keep in sync with package.json and the README. */
export const GAME_VERSION = '0.77';

export const TYPES = {
  fire:   { name: 'Fire',   color: '#ff6b35', glyph: 'fire',   beats: 'frost',  losesTo: 'shadow', blurb: 'Melts Frost. Smothered by Shadow.' },
  frost:  { name: 'Frost',  color: '#7fd8ff', glyph: 'frost',  beats: 'storm',  losesTo: 'fire',   blurb: 'Freezes Storm. Melted by Fire.' },
  storm:  { name: 'Storm',  color: '#f2d24c', glyph: 'storm',  beats: 'iron',   losesTo: 'frost',  blurb: 'Arcs through Iron. Stilled by Frost.' },
  iron:   { name: 'Iron',   color: '#9aa4b2', glyph: 'iron',   beats: 'holy',   losesTo: 'storm',  blurb: 'Breaks Holy. Rusted by Storm.' },
  holy:   { name: 'Holy',   color: '#ffe9a8', glyph: 'holy',   beats: 'fel',    losesTo: 'iron',   blurb: 'Banishes Fel. Broken by Iron.' },
  fel:    { name: 'Fel',    color: '#62d96b', glyph: 'fel',    beats: 'shadow', losesTo: 'holy',   blurb: 'Devours Shadow. Banished by Holy.' },
  shadow: { name: 'Shadow', color: '#b06cf0', glyph: 'shadow', beats: 'fire',   losesTo: 'fel',    blurb: 'Smothers Fire. Devoured by Fel.' },
};

export const TYPE_ORDER = ['fire', 'frost', 'storm', 'iron', 'holy', 'fel', 'shadow'];

// Battlefield visual themes: floor/wall palettes and ambient particle styles.
export const THEMES = {
  molten:     { floor: [44, 26, 20], rough: [54, 32, 22], wallTop: '#5c3020', wallMid: '#3d2118', wallLow: '#24110c', accent: '255,125,55', ambient: 'embers' },
  icecrown:   { floor: [34, 46, 58], rough: [43, 56, 69], wallTop: '#4d687d', wallMid: '#2e4254', wallLow: '#1b2a36', accent: '155,225,255', ambient: 'snow' },
  blacktemple:{ floor: [30, 40, 32], rough: [39, 51, 39], wallTop: '#41603c', wallMid: '#283a27', wallLow: '#152114', accent: '120,240,130', ambient: 'fel' },
  ahnqiraj:   { floor: [52, 42, 28], rough: [63, 51, 34], wallTop: '#7d6844', wallMid: '#514229', wallLow: '#2e2516', accent: '214,194,255', ambient: 'sand' },
  fourwinds:  { floor: [38, 48, 62], rough: [47, 59, 75], wallTop: '#6e7e98', wallMid: '#44526a', wallLow: '#263244', accent: '255,235,140', ambient: 'wind' },
  ulduar:     { floor: [36, 40, 46], rough: [47, 51, 59], wallTop: '#5c6674', wallMid: '#3a424e', wallLow: '#20262e', accent: '195,210,240', ambient: 'stars' },
  sunwell:    { floor: [52, 44, 28], rough: [65, 55, 34], wallTop: '#8f7a4c', wallMid: '#5c4d30', wallLow: '#332a18', accent: '255,228,154', ambient: 'motes' },
  dragonsoul: { floor: [44, 28, 30], rough: [57, 35, 35], wallTop: '#6e454b', wallMid: '#432b30', wallLow: '#28171b', accent: '255,140,90', ambient: 'ash' },
  ruby:       { floor: [52, 24, 28], rough: [64, 30, 32], wallTop: '#8a3e44', wallMid: '#5a262c', wallLow: '#341419', accent: '255,110,120', ambient: 'embers' },
  emerald:    { floor: [24, 44, 34], rough: [32, 56, 42], wallTop: '#3f7a56', wallMid: '#284c3a', wallLow: '#162c22', accent: '150,255,190', ambient: 'motes' },
  arena:      { floor: [36, 34, 42], rough: [47, 43, 53], wallTop: '#5c566c', wallMid: '#3b3646', wallLow: '#211e29', accent: '180,170,255', ambient: 'motes' },
  blackrock:  { floor: [46, 30, 22], rough: [58, 37, 27], wallTop: '#6b3d2a', wallMid: '#43261b', wallLow: '#26150f', accent: '255,140,80', ambient: 'embers' },
  scarlet:    { floor: [50, 32, 32], rough: [63, 40, 40], wallTop: '#8a4a4a', wallMid: '#5a2e2e', wallLow: '#341a1a', accent: '255,200,150', ambient: 'motes' },
  naxx:       { floor: [36, 42, 46], rough: [46, 54, 58], wallTop: '#6a7b84', wallMid: '#42505a', wallLow: '#232c33', accent: '200,240,255', ambient: 'snow' },
  nerub:      { floor: [26, 34, 44], rough: [34, 45, 57], wallTop: '#445b78', wallMid: '#2a3a4e', wallLow: '#16202c', accent: '120,200,255', ambient: 'stars' },
  valhalla:   { floor: [58, 46, 26], rough: [72, 57, 32], wallTop: '#a58345', wallMid: '#6d562d', wallLow: '#3d3019', accent: '255,235,170', ambient: 'motes' },
  nexus:      { floor: [24, 40, 54], rough: [32, 52, 68], wallTop: '#3f6d8f', wallMid: '#27475e', wallLow: '#152a38', accent: '140,225,255', ambient: 'snow' },
  thunder:    { floor: [34, 38, 58], rough: [44, 49, 72], wallTop: '#5b63a0', wallMid: '#3a4170', wallLow: '#202545', accent: '255,235,120', ambient: 'wind' },
  assembly:   { floor: [38, 40, 42], rough: [49, 52, 55], wallTop: '#6e747a', wallMid: '#444a50', wallLow: '#252a2e', accent: '210,220,230', ambient: 'ash' },
  sanctum:    { floor: [58, 50, 36], rough: [72, 63, 45], wallTop: '#b39a5f', wallMid: '#77673f', wallLow: '#433922', accent: '255,240,190', ambient: 'motes' },
  lightning:  { floor: [30, 38, 54], rough: [40, 50, 68], wallTop: '#4a5f88', wallMid: '#2d3d5c', wallLow: '#18243a', accent: '180,220,255', ambient: 'stars' },
  hellfire:   { floor: [46, 26, 30], rough: [58, 33, 36], wallTop: '#8a3a44', wallMid: '#58252d', wallLow: '#34141a', accent: '160,255,120', ambient: 'fel' },
  warsong:    { floor: [28, 42, 30], rough: [36, 54, 38], wallTop: '#4f7a4a', wallMid: '#304f2f', wallLow: '#1a2c1a', accent: '190,240,150', ambient: 'motes' },
  highmaul:   { floor: [50, 42, 30], rough: [63, 53, 38], wallTop: '#927b52', wallMid: '#5c4c33', wallLow: '#33291b', accent: '255,215,140', ambient: 'sand' },
  siege:      { floor: [34, 38, 48], rough: [44, 49, 62], wallTop: '#5b6478', wallMid: '#394050', wallLow: '#1f2430', accent: '190,220,255', ambient: 'snow' },
  twilight:   { floor: [34, 28, 44], rough: [44, 36, 56], wallTop: '#5f4f7a', wallMid: '#3d3250', wallLow: '#221b2e', accent: '190,150,255', ambient: 'stars' },
  blackwing:  { floor: [36, 24, 24], rough: [48, 32, 30], wallTop: '#6e3a34', wallMid: '#442320', wallLow: '#261312', accent: '255,110,80', ambient: 'embers' },
  workshop:   { floor: [34, 38, 44], rough: [45, 50, 57], wallTop: '#5a6a7a', wallMid: '#37424e', wallLow: '#1e252d', accent: '255,215,120', ambient: 'stars' },
  necropolis: { floor: [30, 38, 44], rough: [40, 50, 57], wallTop: '#556a78', wallMid: '#33434e', wallLow: '#1a242b', accent: '140,220,255', ambient: 'snow' },
  underhold:  { floor: [42, 30, 26], rough: [54, 38, 32], wallTop: '#7a4634', wallMid: '#4c2b20', wallLow: '#2b1711', accent: '255,150,80', ambient: 'ash' },
  enclave:    { floor: [50, 46, 38], rough: [62, 57, 47], wallTop: '#9c8d68', wallMid: '#665c43', wallLow: '#393225', accent: '255,235,170', ambient: 'motes' },
  tomb:       { floor: [26, 34, 30], rough: [35, 46, 40], wallTop: '#3f5f50', wallMid: '#273d33', wallLow: '#15231e', accent: '120,240,150', ambient: 'fel' },
};

export const SUPER_EFFECTIVE = 1.35;
export const NOT_EFFECTIVE = 0.75;
// Baseline health pools: all creatures gain +15% HP, act/world bosses +40%.
export const HP_MULT = { creature: 1.15, boss: 1.4 };

export function typeMult(attackType, defenseType) {
  const a = TYPES[attackType];
  if (!a) return 1;
  if (a.beats === defenseType) return SUPER_EFFECTIVE;
  if (a.losesTo === defenseType) return NOT_EFFECTIVE;
  return 1;
}

export function effectivenessLabel(mult) {
  if (mult > 1) return 'Super effective';
  if (mult < 1) return 'Not very effective';
  return 'Neutral';
}

// Display names for every status a unit can carry (see rules.js for behaviour).
export const STATUS_LABELS = {
  slow: 'Slowed',
  burn: 'Burning',
  silence: 'Silenced',
  vulnerable: 'Vulnerable',
  root: 'Rooted',
  atkUp: 'Rallied',
  haste: 'Windstep',
  shield: 'Shield',
};
export const STATUS_INFO = {
  slow: '−2 movement on its next turn.',
  burn: 'Takes burn damage at the end of each of its own turns. Fire units are immune.',
  silence: 'Cannot use Boss Skills or Champion Skills.',
  vulnerable: 'Takes +25% damage from every source.',
  root: 'Cannot move on its next turn, but can still act.',
  atkUp: 'Rally: +30% ATK for a limited time.',
  haste: 'Windstep: bonus movement for a limited time.',
  shield: 'Absorbs damage before HP is lost, until broken.',
};

// ---------------------------------------------------------------------------
// Bosses. Each boss is a unit: stats + one signature skill on a cooldown.
// Skill shapes:
//   single : pick one enemy in `range` (needs line of sight)
//   burst  : pick any tile in `range`, hits enemies in a plus-shape of `radius`
//   self   : no aim, hits every enemy within `radius` of the caster
//   line   : pick a tile in a straight line up to `length`, hits along the ray
// ---------------------------------------------------------------------------
export const BOSSES = {
  patchwerk: {
    id: 'patchwerk', name: 'Patchwerk', epithet: 'The Butcher', type: 'iron',
    hp: 64, atk: 13, def: 15, spd: 5, move: 2, range: 1,
    blurb: 'A slab of stitched flesh. Slow, immovable, and very hard to kill.',
    skill: { name: 'Hateful Cleave', cd: 3, shape: 'self', radius: 1, power: 1.5,
      desc: 'Strikes every adjacent enemy for 150% ATK.' },
  },
  sindragosa: {
    id: 'sindragosa', name: 'Sindragosa', epithet: 'Frost Wyrm', type: 'frost',
    hp: 42, atk: 15, def: 8, spd: 10, move: 3, range: 2,
    blurb: 'A frozen dragon who breathes across the battlefield from two tiles away.',
    skill: { name: 'Frost Breath', cd: 3, shape: 'line', length: 3, power: 1.4, slow: true,
      desc: 'Blasts a line of up to 3 tiles for 140% ATK and Slows every enemy hit.' },
  },
  alakir: {
    id: 'alakir', name: "Al'Akir", epithet: 'The Windlord', type: 'storm',
    hp: 36, atk: 15, def: 6, spd: 15, move: 5, range: 2,
    blurb: 'The fastest boss in the roster. Rides the storm and never stands still.',
    skill: { name: 'Wind Shear', cd: 3, shape: 'line', length: 3, power: 1.3, slow: true,
      desc: 'Cuts a line of up to 3 tiles for 130% ATK and Slows every enemy hit.' },
  },
  ragnaros: {
    id: 'ragnaros', name: 'Ragnaros', epithet: 'The Firelord', type: 'fire',
    hp: 46, atk: 17, def: 9, spd: 9, move: 3, range: 1,
    blurb: 'Wades through lava unharmed and brings the mountain down with one blow.',
    skill: { name: 'Sulfuras Smash', cd: 3, shape: 'burst', range: 2, radius: 1, power: 1.8,
      desc: 'Smashes a plus-shaped area within 2 tiles for 180% ATK.' },
  },
  lichking: {
    id: 'lichking', name: 'The Lich King', epithet: 'Lord of the Scourge', type: 'frost',
    hp: 58, atk: 16, def: 14, spd: 8, move: 2, range: 1,
    blurb: 'An armoured juggernaut. Winter follows wherever he walks.',
    skill: { name: 'Remorseless Winter', cd: 4, shape: 'self', radius: 2, power: 1.25, slow: true,
      desc: 'Batters all enemies within 2 tiles for 125% ATK and Slows them.' },
  },
  illidan: {
    id: 'illidan', name: 'Illidan', epithet: 'The Betrayer', type: 'fel',
    hp: 42, atk: 16, def: 9, spd: 14, move: 4, range: 1,
    blurb: 'Blindingly fast. Closes the gap and carves through anything soft.',
    skill: { name: 'Shear', cd: 3, shape: 'single', range: 1, power: 2.2, drain: 0.25,
      desc: 'Rends one adjacent enemy for 220% ATK and drains 25% of the damage dealt to heal Illidan.' },
  },
  cthun: {
    id: 'cthun', name: "C'Thun", epithet: 'The Old God', type: 'shadow',
    hp: 38, atk: 18, def: 7, spd: 8, move: 2, range: 3,
    blurb: 'Fragile, but its eye sees the whole field and burns through anything in a line.',
    skill: { name: 'Eye Beam', cd: 3, shape: 'line', length: 5, power: 1.6,
      desc: 'Fires a piercing beam up to 5 tiles for 160% ATK to every enemy in the line.' },
  },
  deathwing: {
    id: 'deathwing', name: 'Deathwing', epithet: 'The Destroyer', type: 'fire',
    hp: 80, atk: 20, def: 16, spd: 7, move: 2, range: 3,
    blurb: 'The final boss. A mountain of molten plate that reshapes the land around it.',
    skill: { name: 'Cataclysm', cd: 4, shape: 'burst', range: 3, radius: 1, power: 2.1, pull: 1,
      desc: 'Detonates a plus-shaped area within 3 tiles for 210% ATK and drags enemies hit 1 tile toward Deathwing.' },
    phase2: { name: 'Deathwing, the Worldbreaker', hpPct: 0.45, atkMult: 1.05, adds: ['flamewaker', 'flamewaker'],
      desc: 'Once per battle, when Deathwing would fall he rises as the Worldbreaker with renewed strength and calls his brood.' },
  },
  thunderaan: {
    id: 'thunderaan', name: 'Thunderaan', epithet: 'Prince of Air', type: 'storm',
    hp: 44, atk: 16, def: 8, spd: 13, move: 4, range: 2,
    blurb: 'A living cyclone. Blasts everything around him outward and keeps his distance.',
    skill: { name: 'Thunderstorm', cd: 3, shape: 'self', radius: 2, power: 1.05, push: 1,
      desc: 'Batters all enemies within 2 tiles for 105% ATK and throws them 1 tile away.' },
  },
  yogg: {
    id: 'yogg', name: 'Yogg-Saron', epithet: 'The God of Death', type: 'shadow',
    hp: 40, atk: 17, def: 7, spd: 9, move: 2, range: 3,
    blurb: 'Its gaze unravels the mind. Anything caught in the cone loses its skills for a turn.',
    skill: { name: 'Gaze of Madness', cd: 3, shape: 'cone', length: 3, power: 1.3, silence: 1,
      desc: 'Blasts a 3-tile cone for 130% ATK. Enemies hit are Silenced for 1 turn (no skills).' },
  },
  kiljaeden: {
    id: 'kiljaeden', name: "Kil'jaeden", epithet: 'The Deceiver', type: 'fel',
    hp: 50, atk: 19, def: 10, spd: 8, move: 2, range: 3,
    blurb: "The Deceiver's fel fire clings to whatever it touches and keeps burning.",
    skill: { name: 'Doomfire', cd: 4, shape: 'burst', range: 3, radius: 1, power: 1.55, burn: { dmg: 6, turns: 2 },
      desc: 'Smashes a plus-shaped area within 3 tiles for 155% ATK and sets enemies Burning (6 damage at the end of their turn, 2 turns). Fire bosses cannot burn.' },
  },
  // --- Act 9 & 10 commanders and bosses -------------------------------------
  baltharus: {
    id: 'baltharus', name: 'Baltharus', epithet: 'The Warborn', type: 'iron', enemyOnly: true,
    hp: 60, atk: 18, def: 14, spd: 8, move: 2, range: 1,
    blurb: 'A ruby drakonid champion whose blade leaves foes rooted in their tracks.',
    skill: { name: 'Blade Tempest', cd: 3, shape: 'burst', range: 2, radius: 1, power: 1.5, root: 1,
      desc: 'Slashes a plus-shaped area within 2 tiles for 150% ATK and Roots enemies hit for 1 turn.' },
  },
  saviana: {
    id: 'saviana', name: 'Saviana Ragefire', epithet: 'The Crimson Flame', type: 'fire', enemyOnly: true,
    hp: 52, atk: 17, def: 9, spd: 10, move: 3, range: 2,
    blurb: 'A drakonid flame-caller whose breath sets the sanctum alight.',
    skill: { name: 'Ragefire', cd: 3, shape: 'cone', length: 3, power: 1.45, burn: { dmg: 6, turns: 2 },
      desc: 'Breathes a 3-tile cone for 145% ATK and sets enemies Burning (6 × 2 turns). Fire bosses cannot burn.' },
  },
  halion: {
    id: 'halion', name: 'Halion', epithet: 'The Twilight Destroyer', type: 'fire',
    hp: 70, atk: 19, def: 13, spd: 10, move: 3, range: 3,
    blurb: 'A dragon of two realms, half in flame and half in shadow. The Ruby Sanctum is his lair now.',
    skill: { name: 'Meteor Strike', cd: 4, shape: 'burst', range: 3, radius: 1, power: 1.85, root: 1,
      desc: 'Calls a meteor onto a plus-shaped area within 3 tiles for 185% ATK and Roots enemies hit for 1 turn.' },
  },
  nythendra: {
    id: 'nythendra', name: 'Nythendra', epithet: 'The Rotting Heart', type: 'shadow', enemyOnly: true,
    hp: 64, atk: 18, def: 11, spd: 9, move: 2, range: 2,
    blurb: 'Once a guardian of the Dream, now a heart of rot wrapped in roots.',
    skill: { name: 'Infested Breath', cd: 3, shape: 'burst', range: 2, radius: 1, power: 1.5, burn: { dmg: 6, turns: 2 },
      desc: 'Bursts a plus-shaped area within 2 tiles for 150% ATK and sets enemies Burning (6 × 2 turns). Fire bosses cannot burn.' },
  },
  ilgynoth: {
    id: 'ilgynoth', name: "Il'gynoth", epithet: 'The Heart of Corruption', type: 'fel', enemyOnly: true,
    hp: 66, atk: 18, def: 12, spd: 7, move: 2, range: 3,
    blurb: 'A pulsing heart of nightmare that whispers from beyond the Dream.',
    skill: { name: 'Eye of Corruption', cd: 3, shape: 'burst', range: 3, radius: 1, power: 1.6, vulnerable: { pct: 25, turns: 2 },
      desc: 'Strikes a plus-shaped area within 3 tiles for 160% ATK and makes enemies Vulnerable (+25% damage taken) for 2 turns.' },
  },
  xavius: {
    id: 'xavius', name: 'Xavius', epithet: 'The Nightmare Lord', type: 'shadow',
    hp: 74, atk: 20, def: 14, spd: 9, move: 3, range: 3,
    blurb: 'The first satyr and lord of the Emerald Nightmare. To slay him is to wake the Dream.',
    skill: { name: 'Nightmare Bloom', cd: 4, shape: 'burst', range: 3, radius: 1, power: 1.9, root: 1,
      desc: 'Blooms into a plus-shaped area within 3 tiles for 190% ATK and Roots enemies hit for 1 turn.' },
  },
  // --- Acts 11-21 bosses ----------------------------------------------------
  blackhand: {
    id: 'blackhand', name: 'Blackhand', epithet: 'The Iron Warlord', type: 'iron',
    hp: 72, atk: 20, def: 15, spd: 8, move: 2, range: 1,
    blurb: 'Warlord of the Iron Horde. His hammer shatters shield walls and sends champions flying.',
    skill: { name: 'Shattering Smash', cd: 3, shape: 'single', range: 1, power: 2.15, push: 2,
      desc: 'Smashes one adjacent enemy for 215% ATK and knocks them back 2 tiles.' },
  },
  whitemane: {
    id: 'whitemane', name: 'High Inquisitor Whitemane', epithet: 'The Scarlet Flame', type: 'holy',
    hp: 60, atk: 18, def: 11, spd: 10, move: 3, range: 2,
    blurb: 'Her sermons are fire and her verdict is final. The Scarlet Crusade answers her call.',
    skill: { name: 'Scarlet Inquisition', cd: 3, shape: 'cone', length: 3, power: 1.35, vulnerable: { pct: 25, turns: 2 },
      desc: 'Fans a 3-tile cone of holy fire for 135% ATK; enemies hit become Vulnerable (+25% damage taken) for 2 turns.' },
  },
  sapphiron: {
    id: 'sapphiron', name: 'Sapphiron', epithet: 'The Frozen Wyrm', type: 'frost',
    hp: 68, atk: 19, def: 13, spd: 9, move: 2, range: 2,
    blurb: 'A frost wyrm bound to Naxxramas. Its breath freezes the blood in your veins.',
    skill: { name: 'Chilling Breath', cd: 3, shape: 'cone', length: 4, power: 1.4, slow: true,
      desc: 'Breathes a 4-tile cone for 140% ATK and Slows every enemy hit.' },
  },
  oregorger: {
    id: 'oregorger', name: 'Oregorger', epithet: 'The Iron Devourer', type: 'iron',
    hp: 74, atk: 19, def: 16, spd: 7, move: 2, range: 1,
    blurb: 'A gronnling gorged on iron ore. Nothing stops his rolling charge.',
    skill: { name: 'Ravenous Roll', cd: 3, shape: 'line', length: 4, power: 1.45, push: 1,
      desc: 'Rolls in a 4-tile line for 145% ATK and knocks enemies hit 1 tile away.' },
  },
  odyn: {
    id: 'odyn', name: 'Odyn', epithet: 'The Allfather', type: 'holy',
    hp: 78, atk: 21, def: 14, spd: 9, move: 2, range: 2,
    blurb: 'Lord of the Valarjar. His golden spear judges all who enter the Halls of Valor.',
    skill: { name: 'Spear of Light', cd: 4, shape: 'line', length: 4, power: 1.7, root: 1,
      desc: 'Hurls a spear of light along a 4-tile line for 170% ATK and Roots enemies hit for 1 turn.' },
  },
  malygos: {
    id: 'malygos', name: 'Malygos', epithet: 'The Spellweaver', type: 'frost',
    hp: 62, atk: 20, def: 10, spd: 12, move: 3, range: 3,
    blurb: 'The Aspect of Magic, his mind cracked by the Nexus. Arcane frost follows his breath.',
    skill: { name: 'Arcane Breath', cd: 3, shape: 'line', length: 5, power: 1.65, slow: true,
      desc: 'Blasts a 5-tile line for 165% ATK and Slows every enemy hit.' },
  },
  leishen: {
    id: 'leishen', name: 'Lei Shen', epithet: 'The Thunder King', type: 'storm',
    hp: 76, atk: 21, def: 13, spd: 11, move: 3, range: 2,
    blurb: 'The first Mogu emperor, wrapped in lightning. His storm answers every challenge.',
    skill: { name: 'Thunderstruck', cd: 4, shape: 'burst', range: 3, radius: 1, power: 1.7, slow: true,
      desc: 'Calls lightning onto a plus-shaped area within 3 tiles for 170% ATK and Slows enemies hit.' },
  },
  steelbreaker: {
    id: 'steelbreaker', name: 'Steelbreaker', epithet: 'The Iron Council', type: 'iron',
    hp: 82, atk: 20, def: 17, spd: 8, move: 2, range: 1,
    blurb: 'The mightiest of the Assembly of Iron. His runic punches overload the mind.',
    skill: { name: 'Fusion Punch', cd: 4, shape: 'self', radius: 2, power: 1.4, silence: 1,
      desc: 'Strikes every enemy within 2 tiles for 140% ATK and Silences them for 1 turn.' },
  },
  tirion: {
    id: 'tirion', name: 'Tirion Fordring', epithet: 'The Ashbringer', type: 'holy',
    hp: 76, atk: 22, def: 13, spd: 11, move: 3, range: 1,
    blurb: 'Highlord of the Silver Hand. The Ashbringer burns away shadow and fel alike.',
    skill: { name: 'Ashbringer', cd: 4, shape: 'burst', range: 2, radius: 1, power: 1.85, silence: 1, shieldAllies: 8,
      desc: 'Cleaves a plus-shaped area within 2 tiles for 185% ATK, Silences enemies hit for 1 turn and grants allies an 8-point Shield.' },
  },
  loken: {
    id: 'loken', name: 'Loken', epithet: 'The Betrayer of Ulduar', type: 'storm',
    hp: 70, atk: 20, def: 11, spd: 12, move: 3, range: 3,
    blurb: 'Keeper of the Halls of Lightning, his betrayal shattered the titan-forged.',
    skill: { name: 'Arc Lightning', cd: 3, shape: 'line', length: 5, power: 1.5, silence: 1,
      desc: 'Chains lightning along a 5-tile line for 150% ATK and Silences enemies hit for 1 turn.' },
  },
  archimonde: {
    id: 'archimonde', name: 'Archimonde', epithet: 'The Defiler', type: 'fel',
    hp: 92, atk: 23, def: 15, spd: 10, move: 3, range: 3,
    blurb: 'The Burning Legion\'s dread commander. His chaos tears worlds apart.',
    skill: { name: 'Chaos Nova', cd: 4, shape: 'self', radius: 3, power: 1.45, vulnerable: { pct: 25, turns: 2 },
      desc: 'Detonates a 3-tile aura for 145% ATK; enemies hit become Vulnerable (+25% damage taken) for 2 turns.' },
    phase2: { name: 'Archimonde, Defiler Reborn', hpPct: 0.45, atkMult: 1.08, adds: ['flamewaker', 'flamewaker'] },
  },
  // --- Book III bosses (Acts 22-28) -----------------------------------------
  chogall: {
    id: 'chogall', name: "Cho'gall", epithet: "The Twilight's Hammer", type: 'shadow',
    hp: 80, atk: 22, def: 13, spd: 9, move: 3, range: 2,
    blurb: 'Two heads, two voices, one purpose: to unmake the world for the Old Gods.',
    skill: { name: 'Twilight Nova', cd: 4, shape: 'burst', range: 3, radius: 1, power: 1.75, silence: 1,
      desc: 'Calls the Void in a plus-shaped area within 3 tiles for 175% ATK and Silences enemies hit for 1 turn.' },
  },
  nefarian: {
    id: 'nefarian', name: 'Nefarian', epithet: 'Lord of Blackwing', type: 'fire',
    hp: 86, atk: 23, def: 16, spd: 9, move: 2, range: 2,
    blurb: 'Nefarian fuses dragon and deathless into a single weapon of shadowflame.',
    skill: { name: 'Shadowflame Breath', cd: 3, shape: 'cone', length: 4, power: 1.55, burn: { dmg: 8, turns: 2 }, summon: ['blackwhelp'],
      desc: 'Breathes a 4-tile cone of shadowflame for 155% ATK, sets enemies Burning (8 × 2 turns) and calls a Blackwing Whelp. Fire bosses cannot burn.' },
  },
  mimiron: {
    id: 'mimiron', name: 'Mimiron', epithet: 'The Grand Architect', type: 'storm',
    hp: 78, atk: 22, def: 14, spd: 11, move: 3, range: 3,
    blurb: 'The keeper\'s inventions do not sleep, and neither does his plasma.',
    skill: { name: 'Plasma Barrage', cd: 3, shape: 'line', length: 5, power: 1.65, burn: { dmg: 6, turns: 2 },
      desc: 'Fires a 5-tile plasma beam for 165% ATK and sets enemies Burning (6 × 2 turns). Fire bosses cannot burn.' },
  },
  kelthuzad: {
    id: 'kelthuzad', name: "Kel'Thuzad", epithet: 'The Archlich', type: 'frost',
    hp: 84, atk: 22, def: 14, spd: 10, move: 2, range: 3,
    blurb: "Kel'Thuzad's frozen citadel gathers the dead by the thousand.",
    skill: { name: 'Frost Blast', cd: 3, shape: 'burst', range: 3, radius: 1, power: 1.8, slow: true, summon: ['ghoul'],
      desc: 'Detonates frost in a plus-shaped area within 3 tiles for 180% ATK, Slows enemies hit and raises a Ghoul.' },
  },
  garrosh: {
    id: 'garrosh', name: 'Garrosh Hellscream', epithet: 'The Iron Warchief', type: 'iron',
    hp: 92, atk: 24, def: 17, spd: 9, move: 2, range: 1,
    blurb: 'Warchief of the Iron Horde. Gorehowl answers every challenge with a roar.',
    skill: { name: 'Gorehowl Cleave', cd: 4, shape: 'cone', length: 3, power: 1.55, push: 1,
      desc: 'Sweeps a 3-tile cone with Gorehowl for 155% ATK and knocks enemies hit 1 tile away.' },
  },
  uther: {
    id: 'uther', name: 'Uther the Lightbringer', epithet: 'The Silver Hand', type: 'holy',
    hp: 86, atk: 23, def: 16, spd: 10, move: 3, range: 1,
    blurb: 'Uther\'s hammer shines with the first light of the Silver Hand.',
    skill: { name: 'Hammer of Light', cd: 4, shape: 'burst', range: 2, radius: 1, power: 1.9, root: 1, shieldAllies: 10,
      desc: 'Calls down a plus-shaped hammer strike within 2 tiles for 190% ATK, Roots enemies hit for 1 turn and grants allies a 10-point Shield.' },
  },
  guldan: {
    id: 'guldan', name: "Gul'dan", epithet: 'The Dark Harbinger', type: 'fel',
    hp: 96, atk: 25, def: 15, spd: 10, move: 3, range: 3,
    blurb: "Gul'dan trades worlds for power and has never once honoured a bargain.",
    skill: { name: 'Fel Eruption', cd: 4, shape: 'burst', range: 3, radius: 1, power: 1.85, vulnerable: { pct: 25, turns: 2 }, terrain: 'lava',
      desc: 'Erupts fel fire in a plus-shaped area within 3 tiles for 185% ATK, leaves lava behind and makes enemies hit Vulnerable (+25% damage taken) for 2 turns.' },
    phase2: { name: "Gul'dan, Empowered", hpPct: 0.42, atkMult: 1.08, adds: ['felguard', 'cultist'] },
  },
  // --- World Boss (solo encounter) -------------------------------------------
  felreaver: {
    id: 'felreaver', name: 'Fel Reaver', epithet: 'The Hellfire Colossus', type: 'iron', enemyOnly: true, worldBoss: true,
    hp: 150, atk: 24, def: 18, spd: 6, move: 2, range: 2,
    blurb: 'A towering fel-iron war machine that wanders Hellfire Peninsula. One colossus, no escort.',
    skill: { name: 'Fel Inferno', cd: 3, shape: 'self', radius: 2, power: 1.45, burn: { dmg: 8, turns: 2 },
      desc: 'Vents fel fire in a 2-tile aura for 145% ATK and sets enemies Burning (8 × 2 turns). Fire bosses cannot burn.' },
  },
  oondasta: {
    id: 'oondasta', name: 'Oondasta', epithet: 'The Islebreaker', type: 'iron', enemyOnly: true, worldBoss: true,
    hp: 165, atk: 24, def: 17, spd: 8, move: 2, range: 1,
    blurb: 'A mountain of armoured scale and horn. The Isle of Giants shakes when Oondasta walks.',
    skill: { name: 'Crushing Stomp', cd: 3, shape: 'burst', range: 1, radius: 1, power: 1.65, root: 1,
      desc: 'Stomps a plus-shaped area within 1 tile for 165% ATK and Roots enemies hit for 1 turn.' },
  },
  shaofanger: {
    id: 'shaofanger', name: 'Sha of Anger', epithet: 'The Raging Sha', type: 'shadow', enemyOnly: true, worldBoss: true,
    hp: 155, atk: 25, def: 13, spd: 10, move: 2, range: 3,
    blurb: 'A storm of fury given shape. It lashes out at everything that moves.',
    skill: { name: 'Unleashed Rage', cd: 3, shape: 'burst', range: 3, radius: 1, power: 1.55, vulnerable: { pct: 25, turns: 2 },
      desc: 'Blasts a plus-shaped area within 3 tiles for 155% ATK; enemies hit become Vulnerable (+25% damage taken) for 2 turns.' },
  },
  // --- pre-fight commanders (enemy-only lieutenants) ------------------------
  garr: {
    id: 'garr', name: 'Garr', epithet: 'Molten Colossus', type: 'fire', enemyOnly: true,
    hp: 48, atk: 13, def: 12, spd: 6, move: 2, range: 1,
    blurb: 'A walking magma formation held together by little more than spite.',
    skill: { name: 'Magma Slam', cd: 3, shape: 'self', radius: 1, power: 1.35, slow: true,
      desc: 'Slams every adjacent enemy for 135% ATK and Slows them.' },
  },
  geddon: {
    id: 'geddon', name: 'Baron Geddon', epithet: 'The Living Bomb', type: 'fire', enemyOnly: true,
    hp: 40, atk: 16, def: 7, spd: 8, move: 2, range: 2,
    blurb: 'He does not fight so much as detonate, repeatedly.',
    skill: { name: 'Living Bomb', cd: 3, shape: 'burst', range: 2, radius: 1, power: 1.5, burn: { dmg: 6, turns: 2 },
      desc: 'Detonates a plus-shaped area within 2 tiles for 150% ATK and sets enemies Burning (6 × 2 turns). Fire bosses cannot burn.' },
  },
  anubarak: {
    id: 'anubarak', name: "Anub'arak", epithet: 'The Traitor King', type: 'iron', enemyOnly: true,
    hp: 54, atk: 15, def: 13, spd: 7, move: 2, range: 1,
    blurb: 'A burrowing king in chitinous armour. His swarm drinks the life from his foes.',
    skill: { name: 'Leeching Swarm', cd: 3, shape: 'cone', length: 2, power: 1.35, drain: 0.2,
      desc: 'Blasts a 2-tile cone for 135% ATK and drains 20% of the damage dealt to heal himself.' },
  },
  marrowgar: {
    id: 'marrowgar', name: 'Lord Marrowgar', epithet: 'The Bone Warden', type: 'frost', enemyOnly: true,
    hp: 52, atk: 15, def: 12, spd: 6, move: 2, range: 1,
    blurb: 'A towering skeleton wrapped in frozen bone spikes.',
    skill: { name: 'Bone Storm', cd: 3, shape: 'self', radius: 1, power: 1.4, slow: true,
      desc: 'Batters adjacent enemies for 140% ATK and Slows them.' },
  },
  supremus: {
    id: 'supremus', name: 'Supremus', epithet: 'The Pit Lord', type: 'fel', enemyOnly: true,
    hp: 56, atk: 17, def: 11, spd: 7, move: 2, range: 1,
    blurb: 'A hulking doomguard whose fists land like falling pillars.',
    skill: { name: 'Hateful Strike', cd: 3, shape: 'single', range: 1, power: 1.8,
      desc: 'Strikes one adjacent enemy for 180% ATK.' },
  },
  gorefiend: {
    id: 'gorefiend', name: 'Teron Gorefiend', epithet: 'The Death Knight', type: 'shadow', enemyOnly: true,
    hp: 46, atk: 16, def: 8, spd: 9, move: 3, range: 2,
    blurb: 'A soul bound to dead armour, trailing cold shadow.',
    skill: { name: 'Shadow of Death', cd: 3, shape: 'line', length: 3, power: 1.45, vulnerable: { pct: 25, turns: 2 },
      desc: 'Fires a line of up to 3 tiles for 145% ATK; enemies hit become Vulnerable (+25% damage taken) for 2 turns.' },
  },
  ossirian: {
    id: 'ossirian', name: 'Ossirian', epithet: 'The Unscarred', type: 'shadow', enemyOnly: true,
    hp: 52, atk: 17, def: 10, spd: 8, move: 3, range: 2,
    blurb: 'An ancient guardian of the sands, untouched by time or steel.',
    skill: { name: 'Supreme Burst', cd: 3, shape: 'burst', range: 2, radius: 1, power: 1.6,
      desc: 'Smashes a plus-shaped area within 2 tiles for 160% ATK.' },
  },
  viscidus: {
    id: 'viscidus', name: 'Viscidus', epithet: 'The Poison Slime', type: 'fel', enemyOnly: true,
    hp: 48, atk: 15, def: 8, spd: 9, move: 2, range: 2,
    blurb: 'A quivering mass of caustic ooze that splits and reforms.',
    skill: { name: 'Slime Burst', cd: 3, shape: 'burst', range: 2, radius: 1, power: 1.35, slow: true,
      desc: 'Bursts a plus-shaped area within 2 tiles for 135% ATK and Slows enemies hit.' },
  },
  anshal: {
    id: 'anshal', name: 'Anshal', epithet: 'Lord of the West Wind', type: 'storm', enemyOnly: true,
    hp: 44, atk: 15, def: 7, spd: 12, move: 4, range: 2,
    blurb: 'One of the three winds of Skywall, fleeting and sharp.',
    skill: { name: 'Zephyr', cd: 3, shape: 'burst', range: 2, radius: 1, power: 1.4, push: 1,
      desc: 'Blasts a plus-shaped area within 2 tiles for 140% ATK and knocks enemies hit 1 tile away.' },
  },
  nezir: {
    id: 'nezir', name: 'Nezir', epithet: 'Lord of the North Wind', type: 'frost', enemyOnly: true,
    hp: 48, atk: 16, def: 9, spd: 10, move: 3, range: 2,
    blurb: 'The cold breath of the northern gale. Where he passes, the air freezes.',
    skill: { name: 'Freezing Gale', cd: 3, shape: 'cone', length: 3, power: 1.35, slow: true,
      desc: 'Blasts a 3-tile cone for 135% ATK and Slows enemies hit.' },
  },
  algalon: {
    id: 'algalon', name: 'Algalon the Observer', epithet: 'The Constellation', type: 'storm', enemyOnly: true,
    hp: 52, atk: 18, def: 10, spd: 11, move: 3, range: 3,
    blurb: 'A being of pure starlight sent to weigh the world.',
    skill: { name: 'Big Bang', cd: 3, shape: 'burst', range: 3, radius: 1, power: 1.6,
      desc: 'Detonates a plus-shaped area within 3 tiles for 160% ATK.' },
  },
  vezax: {
    id: 'vezax', name: 'General Vezax', epithet: 'The Boil', type: 'shadow', enemyOnly: true,
    hp: 58, atk: 17, def: 14, spd: 6, move: 2, range: 2,
    blurb: 'A faceless general who marks his prey for the dark below.',
    skill: { name: 'Mark of the Faceless', cd: 3, shape: 'burst', range: 2, radius: 1, power: 1.4, vulnerable: { pct: 25, turns: 2 },
      desc: 'Marks a plus-shaped area within 2 tiles for 140% ATK; enemies hit become Vulnerable (+25% damage taken) for 2 turns.' },
  },
  brutallus: {
    id: 'brutallus', name: 'Brutallus', epithet: 'The Pit Fiend', type: 'fel', enemyOnly: true,
    hp: 60, atk: 19, def: 12, spd: 8, move: 2, range: 1,
    blurb: 'A fel giant whose every blow leaves a burning wound.',
    skill: { name: 'Meteor Slash', cd: 3, shape: 'single', range: 1, power: 2.0, burn: { dmg: 6, turns: 2 },
      desc: 'Cuts one adjacent enemy for 200% ATK and sets them Burning (6 × 2 turns). Fire bosses cannot burn.' },
  },
  felmyst: {
    id: 'felmyst', name: 'Felmyst', epithet: 'The Corrupted Wyrm', type: 'shadow', enemyOnly: true,
    hp: 50, atk: 17, def: 9, spd: 10, move: 3, range: 2,
    blurb: 'A wyrm whose light was devoured from the inside.',
    skill: { name: 'Corrupting Breath', cd: 3, shape: 'cone', length: 3, power: 1.4, vulnerable: { pct: 25, turns: 2 },
      desc: 'Breathes a 3-tile cone for 140% ATK; enemies hit become Vulnerable (+25% damage taken) for 2 turns.' },
  },
  hagara: {
    id: 'hagara', name: 'Hagara the Stormbinder', epithet: 'The Stormbinder', type: 'storm', enemyOnly: true,
    hp: 46, atk: 17, def: 8, spd: 12, move: 4, range: 2,
    blurb: 'A storm-caller wrapped in crackling cold lightning.',
    skill: { name: 'Ice Lance', cd: 3, shape: 'line', length: 3, power: 1.45, slow: true,
      desc: 'Fires a line of up to 3 tiles for 145% ATK and Slows enemies hit.' },
  },
  ultraxion: {
    id: 'ultraxion', name: 'Ultraxion', epithet: 'The Twilight Dragon', type: 'shadow', enemyOnly: true,
    hp: 58, atk: 18, def: 10, spd: 10, move: 3, range: 3,
    blurb: 'A dragon of the twilight hour, where light and shadow end.',
    skill: { name: 'Hour of Twilight', cd: 3, shape: 'line', length: 4, power: 1.6, silence: 1,
      desc: 'Fires a line of up to 4 tiles for 160% ATK; enemies hit are Silenced for 1 turn.' },
  },
  // --- lesser bosses (campaign enemies) ------------------------------------
  stormcaller: {
    id: 'stormcaller', name: 'Stormcaller', epithet: 'Voice of the Wind', type: 'storm',
    hp: 28, atk: 12, def: 5, spd: 12, move: 3, range: 2,
    blurb: 'A crackling herald of the Windlord.',
    skill: { name: 'Chain Lightning', cd: 3, shape: 'line', length: 3, power: 1.25, vulnerable: { pct: 25, turns: 2 },
      desc: 'Arcs along a line of up to 3 tiles for 125% ATK. Enemies hit become Vulnerable (+25% damage taken) for 2 turns.' },
  },
  flamewaker: {
    id: 'flamewaker', name: 'Flamewaker', epithet: 'Molten Zealot', type: 'fire',
    hp: 26, atk: 11, def: 4, spd: 11, move: 3, range: 2,
    blurb: 'A fragile caster who keeps his distance.',
    skill: { name: 'Scorch', cd: 3, shape: 'single', range: 2, power: 1.6,
      desc: 'Burns one enemy within 2 tiles for 160% ATK.' },
  },
  cultist: {
    id: 'cultist', name: 'Cultist', epithet: 'Whisper of the Void', type: 'shadow',
    hp: 24, atk: 12, def: 4, spd: 10, move: 3, range: 2,
    blurb: 'A glass cannon from the cult of the Old Gods.',
    skill: { name: 'Mind Blast', cd: 3, shape: 'single', range: 2, power: 1.7,
      desc: 'Blasts one enemy within 2 tiles for 170% ATK.' },
  },
  ghoul: {
    id: 'ghoul', name: 'Ghoul', epithet: 'Scourge Thrall', type: 'iron',
    hp: 32, atk: 11, def: 6, spd: 8, move: 4, range: 1,
    blurb: 'Fast for a corpse. Rushes the nearest warm body.',
    skill: { name: 'Rend', cd: 3, shape: 'single', range: 1, power: 1.5,
      desc: 'Rakes one adjacent enemy for 150% ATK.' },
  },
  abomination: {
    id: 'abomination', name: 'Abomination', epithet: 'Scourge Horror', type: 'shadow',
    hp: 42, atk: 13, def: 10, spd: 5, move: 2, range: 1,
    blurb: 'A stitched wall of flesh that hooks its prey back into reach.',
    skill: { name: 'Flesh Hook', cd: 3, shape: 'single', range: 2, power: 1.35, pull: 1,
      desc: 'Hooks one enemy within 2 tiles for 135% ATK and pulls them 1 tile closer.' },
  },
  frostwyrm: {
    id: 'frostwyrm', name: 'Frost Wyrm', epithet: 'Wing of the Scourge', type: 'frost',
    hp: 32, atk: 12, def: 6, spd: 9, move: 3, range: 2,
    blurb: 'A lesser wyrm of the frozen skies, its breath rimed with ice.',
    skill: { name: 'Rimefire', cd: 3, shape: 'line', length: 3, power: 1.3, slow: true,
      desc: 'Breathes a 3-tile line for 130% ATK and Slows enemies hit.' },
  },
  valkyr: {
    id: 'valkyr', name: "Val'kyr", epithet: 'Shieldmaiden of the Light', type: 'holy',
    hp: 30, atk: 12, def: 6, spd: 11, move: 3, range: 2,
    blurb: 'A winged attendant who carries the fallen toward the Light.',
    skill: { name: 'Radiant Lance', cd: 3, shape: 'line', length: 3, power: 1.25, silence: 1,
      desc: 'Strikes along a 3-tile line for 125% ATK and Silences enemies hit for 1 turn.' },
  },
  felguard: {
    id: 'felguard', name: 'Felguard', epithet: 'Legion Marauder', type: 'fel',
    hp: 36, atk: 14, def: 8, spd: 8, move: 3, range: 1,
    blurb: 'A Legion footsoldier that swings first and negotiates never.',
    skill: { name: 'Legion Strike', cd: 3, shape: 'single', range: 1, power: 1.6,
      desc: 'Cleaves one adjacent enemy for 160% ATK.' },
  },
  blackwhelp: {
    id: 'blackwhelp', name: 'Blackwing Whelp', epithet: 'Hatchling of Blackrock', type: 'fire',
    hp: 28, atk: 12, def: 5, spd: 10, move: 3, range: 2,
    blurb: 'A cinder-scaled whelp that already knows how to breathe fire.',
    skill: { name: 'Cinder Breath', cd: 3, shape: 'cone', length: 2, power: 1.3, burn: { dmg: 5, turns: 2 },
      desc: 'Breathes a 2-tile cone for 130% ATK and sets enemies Burning (5 × 2 turns). Fire bosses cannot burn.' },
  },
  crusader: {
    id: 'crusader', name: 'Scarlet Crusader', epithet: 'Zealot of the Flame', type: 'holy',
    hp: 34, atk: 13, def: 8, spd: 9, move: 3, range: 1,
    blurb: 'A sworn blade of the Scarlet Crusade who never questions an order.',
    skill: { name: 'Crusader Strike', cd: 3, shape: 'single', range: 1, power: 1.55,
      desc: 'Strikes one adjacent enemy for 155% ATK.' },
  },
  nerubian: {
    id: 'nerubian', name: 'Nerubian Ambusher', epithet: 'Crypt Stalker', type: 'iron',
    hp: 34, atk: 12, def: 8, spd: 11, move: 4, range: 1,
    blurb: 'It skitters along the ceiling, spinning webs before it strikes.',
    skill: { name: 'Web Spray', cd: 3, shape: 'cone', length: 2, power: 1.25, slow: true,
      desc: 'Sprays a 2-tile cone of webbing for 125% ATK and Slows enemies hit.' },
  },
  manawyrm: {
    id: 'manawyrm', name: 'Mana Wyrm', epithet: 'Arcane Feeder', type: 'storm',
    hp: 26, atk: 12, def: 4, spd: 11, move: 3, range: 2,
    blurb: 'A drifting serpent drawn to every spark of magic on the battlefield.',
    skill: { name: 'Arcane Breath', cd: 3, shape: 'line', length: 3, power: 1.3, silence: 1,
      desc: 'Fires a 3-tile line of arcane breath for 130% ATK and Silences enemies hit for 1 turn.' },
  },
  pyromancer: {
    id: 'pyromancer', name: 'Pyromancer', epithet: 'Cinder Adept', type: 'fire',
    hp: 26, atk: 13, def: 4, spd: 11, move: 3, range: 2,
    blurb: 'A wandering adept who carries a coal from the Foundry wherever they go.',
    skill: { name: 'Cinder Blast', cd: 3, shape: 'burst', range: 2, radius: 1, power: 1.25, burn: { dmg: 5, turns: 2 },
      desc: 'Blasts a plus-shaped area within 2 tiles for 125% ATK and sets enemies Burning (5 × 2 turns). Fire bosses cannot burn.' },
  },
  stoneguard: {
    id: 'stoneguard', name: 'Stone Guard', epithet: 'Anvil of Iron', type: 'iron',
    hp: 38, atk: 12, def: 9, spd: 7, move: 2, range: 1,
    blurb: 'A living rampart of black iron, slow to wake and slower to fall.',
    skill: { name: 'Seismic Slam', cd: 3, shape: 'burst', range: 1, radius: 1, power: 1.35, slow: true,
      desc: 'Slams a plus-shaped area within 1 tile for 135% ATK and Slows enemies hit.' },
  },
  vrykul: {
    id: 'vrykul', name: 'Kvaldir Reaver', epithet: 'Drowned Raider', type: 'frost',
    hp: 34, atk: 13, def: 7, spd: 9, move: 3, range: 1,
    blurb: 'A sea-soaked raider who fights as eagerly as the tide claims him.',
    skill: { name: 'Rime Cleave', cd: 3, shape: 'cone', length: 2, power: 1.35, slow: true,
      desc: 'Cleaves a 2-tile cone for 135% ATK and Slows enemies hit.' },
  },
  faceless: {
    id: 'faceless', name: 'Faceless One', epithet: 'Herald of the Old Gods', type: 'shadow',
    hp: 30, atk: 14, def: 5, spd: 10, move: 3, range: 2,
    blurb: 'A hooded servant whose whispers arrive before its spells do.',
    skill: { name: 'Void Lash', cd: 3, shape: 'line', length: 3, power: 1.35, vulnerable: { pct: 25, turns: 2 },
      desc: 'Lashes a 3-tile line for 135% ATK; enemies hit become Vulnerable (+25% damage taken) for 2 turns.' },
  },
};

// Which bosses start in the player's roster, and which are earned by clearing stages.
export const STARTER_BOSSES = ['patchwerk', 'sindragosa', 'alakir'];
export const SQUAD_CAP = 4;

// Lesser minions can be hired in the Market once the act they first appear in
// has been cleared (Conquest-style recruiting of lesser warriors).
export const MINION_RECRUIT_LINK = 10;
export const MINION_RECRUITS = [
  { id: 'flamewaker', unlockedBy: 'molten-core', cost: 35 },
  { id: 'ghoul', unlockedBy: 'icecrown', cost: 40 },
  { id: 'cultist', unlockedBy: 'icecrown', cost: 45 },
  { id: 'stormcaller', unlockedBy: 'four-winds', cost: 50 },
  { id: 'blackwhelp', unlockedBy: 'blackrock-foundry', cost: 42 },
  { id: 'crusader', unlockedBy: 'scarlet-monastery', cost: 45 },
  { id: 'nerubian', unlockedBy: 'naxxramas', cost: 48 },
  { id: 'manawyrm', unlockedBy: 'the-nexus', cost: 52 },
  { id: 'abomination', unlockedBy: 'bastion-of-twilight', cost: 50 },
  { id: 'frostwyrm', unlockedBy: 'frozen-necropolis', cost: 55 },
  { id: 'valkyr', unlockedBy: 'silver-hand', cost: 60 },
  { id: 'felguard', unlockedBy: 'tomb-of-sargeras', cost: 65 },
  { id: 'pyromancer', unlockedBy: 'blackrock-foundry', cost: 46 },
  { id: 'stoneguard', unlockedBy: 'iron-crucible', cost: 48 },
  { id: 'vrykul', unlockedBy: 'halls-of-valor', cost: 50 },
  { id: 'faceless', unlockedBy: 'blackwing-descent', cost: 56 },
];
export const MINION_RECRUIT_BY_ID = Object.fromEntries(MINION_RECRUITS.map(m => [m.id, m]));

// Campaign difficulty. Heroic simply raises enemy HP and ATK via the same
// `scale` knob each act already uses; it is stored in the save.
// Side systems open progressively as campaign acts are cleared. Core systems
// (Town, War Table, Warband, Codex, Chronicler, Medals, Help) are available
// from the start; these unlock automatically the first time their act is cleared.
export const SYSTEM_UNLOCKS = {
  bazaar: { actId: 'molten-core', label: 'Bazaar', desc: 'Held items, minion contracts and Gold shopping.' },
  farmstead: { actId: 'molten-core', label: 'Farmstead', desc: 'Farm plots and Produce for training.' },
  forge: { actId: 'molten-core', label: 'Forge upgrade', desc: 'Spend Renown on permanent +ATK upgrades.' },
  facilities: { actId: 'molten-core', label: 'Realm Courtyard', desc: 'Commission one kingdom facility per cleared act.' },
  training: { actId: 'icecrown', label: 'Training Grounds', desc: 'Spend Produce on boss XP and Gold on Energy rest.' },
  champions: { actId: 'icecrown', label: 'Champions Hall', desc: 'Champion ranks, XP bars, affinities and Perfect Links.' },
  daily: { actId: 'black-temple', label: 'Daily Trial', desc: 'A rotating deterministic daily challenge.' },
  bounties: { actId: 'icecrown', label: 'Bounty Board', desc: 'Three weekly contracts for bonus Gold, Produce and Renown.' },
  bastion: { actId: 'ahnqiraj', label: 'Bastion upgrade', desc: 'Spend Renown on permanent +max HP upgrades.' },
  shrine: { actId: 'four-winds', label: 'Shrine upgrade', desc: 'Spend Renown on permanent +Link per victory.' },
  weekly: { actId: 'ulduar', label: 'Weekly Challenge', desc: 'A fixed four-boss weekly run with rotating mutators.' },
  draft: { actId: 'dragon-soul', label: 'Draft Trial', desc: 'Pick four bosses from eight random offers.' },
};

export const DIFFICULTIES = {
  normal: { id: 'normal', name: 'Normal', mult: 1, desc: 'The campaign as balanced.' },
  heroic: { id: 'heroic', name: 'Heroic', mult: 1.15, desc: 'Enemies have +15% HP and ATK.' },
  mythic: { id: 'mythic', name: 'Mythic', mult: 1.3, desc: 'Enemies have +30% HP and ATK. Clearing any act on Mythic earns the Mythic Slayer medal.' },
};
export const DEFAULT_DIFFICULTY = 'normal';
export function difficultyDef(id) {
  return DIFFICULTIES[id] || DIFFICULTIES.normal;
}

// Ascension: a boss at Link 100 awakens a stronger form.
export const LINK_MAX = 100;
export const ASCENSION = {
  name: 'Ascended',
  hpAtkMult: 1.1,
  powerMult: 1.15,
  cdReduction: 1,
  desc: 'At Link 100 a boss ascends: +10% HP/ATK, +15% Boss Skill power and −1 Boss Skill cooldown.',
};
// Mid-Link evolution (Link 50–99): a boss evolves for +8% HP/ATK.
export const EVOLUTION = {
  name: 'Evolved',
  link: 50,
  hpAtkMult: 1.08,
  desc: 'At Link 50 a boss evolves: +8% HP and ATK until it ascends at Link 100.',
};
// Perfect Link: pairing a champion with a boss of the champion's own element.
export const PERFECT_LINK = {
  name: 'Perfect Link',
  linkBonus: 2,
  desc: 'A champion paired with a boss of their own element grants +2 extra Link per victory and marks a Perfect Link.',
};
// Held items sold in the Market (consumed when a battle starts).
export const POTION_HEAL = 25;
export const FULL_RESTORE_HEAL = 40;
export const REVIVE_HP_PCT = 0.3;
export const GUARD_SHIELD = 15;
export const BOOSTER_ATK = 3;
export const BOOSTER_DEF = 3;
export const HORN_MINION = 'ghoul';
export const CLEANSE_SHIELD = 8;
export const HIGHLAND_CHARM_BONUS = 0.15;
// Energy / stamina (Conquest-style deployment fatigue): each boss spends 1
// Energy to enter a campaign/trial/gauntlet battle; benched bosses recover 1
// after a victory, and resting in Market & Training restores 2 for 10 Gold.
export const ENERGY_MAX = 5;
export const ENERGY_BATTLE_COST = 1;
export const ENERGY_BENCH_RECOVERY = 1;
export const REST_COST = 10;
export const REST_AMOUNT = 2;
export const ITEMS = [
  { id: 'potion', name: 'Potion', cost: 20, desc: `Held: restores ${POTION_HEAL} HP once when the holder falls to half HP or below.` },
  { id: 'guard', name: 'Guard Charm', cost: 25, desc: `Held: the holder starts each battle with a ${GUARD_SHIELD}-point Shield.` },
  { id: 'booster', name: 'Omni Booster', cost: 35, desc: `Held: +${BOOSTER_ATK} ATK and +${BOOSTER_DEF} DEF for the battle.` },
  { id: 'fullheal', name: 'Full Restore', cost: 45, desc: `Held: once at half HP or below, restores ${FULL_RESTORE_HEAL} HP and cleanses Slow/Burn/Silence/Vulnerable.` },
  { id: 'revive', name: 'Revive Sigil', cost: 50, desc: `Held: once per battle, the holder revives with ${Math.round(REVIVE_HP_PCT * 100)}% HP instead of falling.` },
  { id: 'horn', name: 'Calling Horn', cost: 45, desc: 'Held: summons a loyal Ghoul ally (AI-controlled) at the start of battle.' },
  { id: 'terrainboots', name: 'Terrain Boots', cost: 40, desc: 'Held: rubble and lava cost 1 movement, and the holder ignores lava damage.' },
  { id: 'cleanse', name: 'Cleansing Tonic', cost: 40, desc: `Held: once at half HP or below, cleanses Slow/Burn/Silence/Vulnerable/Rooted and raises a ${CLEANSE_SHIELD}-point Shield.` },
  { id: 'highcharm', name: 'Highland Charm', cost: 35, desc: `Held: +${Math.round(HIGHLAND_CHARM_BONUS * 100)}% damage while standing on high ground.` },
  { id: 'wardstone', name: 'Wardstone', cost: 45, desc: 'Held: starts each battle with a 6-point Shield and immunity to Silence and Vulnerable.' },
  { id: 'lifedew', name: 'Lifedew Flask', cost: 40, desc: 'Held: restores 4 HP at the end of each of the holder\'s turns.' },
];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));

// ---------------------------------------------------------------------------
// Realm upgrades (Kingdom management, M3). Victories earn Renown, which is
// spent on permanent facilities that boost every boss you field.
// ---------------------------------------------------------------------------
export const RENOWN_REWARDS = { firstClear: 4, replay: 2, heroicBonus: 2 };
export const MAX_BUILDING_LEVEL = 3;
export const BUILDINGS = [
  {
    id: 'forge', name: 'Forge', stat: 'ATK', per: 1, maxLevel: MAX_BUILDING_LEVEL, costs: [3, 7, 12],
    desc: 'Temper your warband: +1 ATK per level to every boss you field.',
  },
  {
    id: 'bastion', name: 'Bastion', stat: 'HP', per: 4, maxLevel: MAX_BUILDING_LEVEL, costs: [3, 7, 12],
    desc: 'Fortify your keep: +4 max HP per level to every boss you field.',
  },
  {
    id: 'shrine', name: 'Shrine', stat: 'Link / win', per: 2, maxLevel: MAX_BUILDING_LEVEL, costs: [4, 8, 14],
    desc: 'Honour the fallen: +2 Link per victory per level (on top of the base +12).',
  },
];
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));

// Kingdom facilities (Conquest-style): each cleared act commissions one
// facility for that realm; stacks across realms and pays out on victories.
export const REALM_FACILITIES = [
  { id: 'bank', name: 'Bank', gold: 3, desc: '+3 Gold from every campaign, trial or gauntlet victory.' },
  { id: 'granary', name: 'Granary', produce: 1, desc: '+1 Produce from every campaign, trial or cleared gauntlet run.' },
  { id: 'dojo', name: 'Dojo', xp: 2, desc: '+2 XP for every participating boss per victory.' },
  { id: 'shrine', name: 'Shrine', link: 1, desc: '+1 Link for every participating boss per campaign or trial victory.' },
];
export const REALM_FACILITY_BY_ID = Object.fromEntries(REALM_FACILITIES.map(f => [f.id, f]));

// ---------------------------------------------------------------------------
// Economy, farming and levelling (M3).
// Victories grant Gold and XP to every participating boss; farming plots turn
// victories into Produce; Gold buys farm plots / Produce in the Market; Produce
// trains bosses for XP. Each level grants flat HP and ATK.
// ---------------------------------------------------------------------------
export const MAX_LEVEL = 5;
export const LEVEL_XP = [0, 20, 50, 90, 140];
export const LEVEL_STATS = { hp: 2, atk: 1 };
export const GOLD_REWARDS = { firstClear: 25, replay: 12, heroicBonus: 10 };
export const TRIAL_GOLD = { firstClear: 15, replay: 8, heroicBonus: 5 };
export const FARM_PLOTS_MAX = 3;
export const FARM_PLOT_COSTS = [30, 60, 100];
export const PRODUCE_PER_PLOT = 1;
export const PRODUCE_BUY_COST = 15;
export const TRAIN_COST = 1;
export const TRAIN_XP = 15;
export const TRIAL_XP = 20;
export function xpForAct(index) {
  return 10 + 5 * index;
}

// New Game+: after clearing the campaign, replay it with stronger enemies
// while keeping the whole meta-progression (roster, Link, levels, relics,
// buildings, resources, trials).
export const NEW_GAME_PLUS = { scalePerLevel: 0.15, maxLevel: 10, goldBonusPerLevel: 5 };

// New Game+ enemy affixes, unlocked cumulatively by NG+ level.
export const NG_PLUS_AFFIXES = [
  { id: 'swift', name: 'Swift', minLevel: 1, move: 1, desc: 'NG+1: enemies gain +1 Move.' },
  { id: 'warded', name: 'Warded', minLevel: 2, def: 3, desc: 'NG+2: enemies gain +3 DEF.' },
  { id: 'vampiric', name: 'Vampiric', minLevel: 3, lifesteal: 0.15, desc: 'NG+3: enemy attacks heal for 15% of damage dealt.' },
  { id: 'frenzied', name: 'Frenzied', minLevel: 5, atkPct: 10, desc: 'NG+5: enemies gain +10% ATK.' },
];
export const NG_PLUS_AFFIX_BY_ID = Object.fromEntries(NG_PLUS_AFFIXES.map(a => [a.id, a]));
export function affixesForNgPlus(level) {
  const n = Math.max(0, Math.floor(Number(level) || 0));
  return NG_PLUS_AFFIXES.filter(a => n >= a.minLevel).map(a => a.id);
}

// ---------------------------------------------------------------------------
// Champions. Each one carries a single one-use battle skill that affects the
// whole warband. A champion can only ride one boss per battle.
// ---------------------------------------------------------------------------
export const CHAMPIONS = [
  {
    id: 'kaelen', name: 'Kaelen', title: 'The Herald', type: 'fire', perfectBoss: 'ragnaros',
    quote: "A spark is all it takes.",
    skill: { name: 'Rally', effect: 'rally', value: 30,
      desc: 'All allies gain +30% ATK for 2 turns.' },
    evolve: { value: 45, desc: 'All allies gain +45% ATK for 2 turns.' },
  },
  {
    id: 'brenna', name: 'Brenna', title: 'The Bulwark', type: 'iron', perfectBoss: 'patchwerk',
    quote: "Stand behind me.",
    skill: { name: 'Bulwark', effect: 'bulwark', value: 10,
      desc: 'All allies gain a 10-point damage shield.' },
    evolve: { value: 18, desc: 'All allies gain an 18-point damage shield.' },
  },
  {
    id: 'sable', name: 'Sable', title: 'The Windstep', type: 'storm', perfectBoss: 'alakir',
    quote: "Catch me if the wind does.",
    skill: { name: 'Windstep', effect: 'windstep', value: 2,
      desc: 'All allies gain +2 Move for 1 turn.' },
    evolve: { value: 3, desc: 'All allies gain +3 Move for 1 turn.' },
  },
  {
    id: 'oren', name: 'Oren', title: 'The Lightbringer', type: 'frost', perfectBoss: 'sindragosa',
    quote: "The Light mends what steel cannot.",
    skill: { name: 'Mend', effect: 'mend', value: 10, cleanse: true,
      desc: 'All allies recover 10 HP and are cleansed of Slowed, Burning, Silenced, Vulnerable and Rooted.' },
    evolve: { value: 18, desc: 'All allies recover 18 HP and are cleansed of Slowed, Burning, Silenced, Vulnerable and Rooted.' },
  },
  {
    id: 'mira', name: 'Mira', title: 'The Voidtouched', type: 'shadow', perfectBoss: 'xavius',
    quote: "The Void is patient. I am not.",
    skill: { name: 'Void Pull', effect: 'voidpull', value: 3,
      desc: 'Pulls every enemy within 3 tiles 1 tile toward Mira (blocked by walls and units).' },
    evolve: { value: 4, desc: 'Pulls every enemy within 4 tiles 1 tile toward Mira (blocked by walls and units).' },
  },
  {
    id: 'vexis', name: 'Vexis', title: 'The Felbound', type: 'fel', perfectBoss: 'illidan',
    quote: "Every bargain has a price.",
    skill: { name: 'Fel Brand', effect: 'felbrand', value: 2, pct: 25, turns: 2,
      desc: 'Brands every enemy within 2 tiles: Vulnerable (+25% damage taken) for 2 turns.' },
    evolve: { value: 3, desc: 'Brands every enemy within 3 tiles: Vulnerable (+25% damage taken) for 2 turns.' },
  },
  {
    id: 'aurelia', name: 'Aurelia', title: 'The Dawnbringer', type: 'holy', perfectBoss: 'whitemane',
    quote: "Dawn always follows the longest night.",
    skill: { name: 'Dawn', effect: 'radiance', value: 8, radius: 2, silence: 1,
      desc: 'Heals all allies for 8 HP and Silences enemies within 2 tiles for 1 turn.' },
    evolve: { value: 12, desc: 'Heals all allies for 12 HP and Silences enemies within 2 tiles for 1 turn.' },
  },
];

export const CHAMPION_BY_ID = Object.fromEntries(CHAMPIONS.map(c => [c.id, c]));

// Champion/Warlord growth: every battle grants XP to the champions who fought.
// Ranks 1-5 raise their paired boss's HP/ATK by +2% per rank above 1.
export const CHAMPION_MAX_RANK = 5;
export const CHAMPION_RANK_XP = [0, 20, 50, 90, 140];
export const CHAMPION_RANK_BONUS = 0.02;

// ---------------------------------------------------------------------------
// Relics. Clearing an act unlocks its relic; each relic can be equipped to one
// boss at a time (and each boss carries at most one relic).
// ---------------------------------------------------------------------------
export const RELICS = [
  { id: 'warsong', name: 'Warsong Banner', desc: '+3 ATK.', atk: 3, unlockedBy: 'molten-core' },
  { id: 'titanic', name: 'Titanic Plating', desc: '+14 max HP.', hp: 14, unlockedBy: 'icecrown' },
  { id: 'bastion', name: 'Bastion Sigil', desc: '+3 DEF.', def: 3, unlockedBy: 'black-temple' },
  { id: 'windrider', name: 'Windrider Feather', desc: '+1 Move.', move: 1, unlockedBy: 'ahnqiraj' },
  { id: 'keen', name: 'Keen Eye Lens', desc: '+1 Range.', range: 1, unlockedBy: 'four-winds' },
  { id: 'hourglass', name: 'Timeless Hourglass', desc: 'Boss Skill cooldown −1 turn (minimum 1).', cd: 1, unlockedBy: 'ulduar' },
  { id: 'fang', name: 'Vampiric Fang', desc: 'Basic attacks heal for 15% of damage dealt.', lifesteal: 0.15, unlockedBy: 'sunwell' },
  { id: 'worldbreaker', name: 'Worldbreaker Shard', desc: '+20 max HP and +4 ATK.', hp: 20, atk: 4, unlockedBy: 'dragon-soul' },
  { id: 'obsidian', name: 'Obsidian Scale', desc: '+5 DEF and immune to Burning.', def: 5, immune: ['burn'], unlockedBy: 'ruby-sanctum' },
  { id: 'dreamleaf', name: 'Dreamleaf Ward', desc: '+12 max HP and immune to Silence.', hp: 12, immune: ['silence'], unlockedBy: 'emerald-nightmare' },
  { id: 'boneward', name: 'Boneward Charm', desc: '+2 DEF and +1 Move.', def: 2, move: 1, unlockedBy: 'naxxramas' },
  { id: 'stormcall', name: "Stormcaller's Edge", desc: '+2 ATK and +1 Range.', atk: 2, range: 1, unlockedBy: 'throne-of-thunder' },
  { id: 'aegis', name: 'Aegis of Dawn', desc: 'Starts each battle with a 12-point Shield.', startShield: 12, unlockedBy: 'sanctum-of-light' },
  { id: 'titanheart', name: 'Titanforged Heart', desc: '+16 max HP and +20% damage on high ground.', hp: 16, highGround: 0.2, unlockedBy: 'mimiron-workshop' },
  { id: 'silverhand', name: 'Silver Hand Sigil', desc: '+3 ATK and +3 DEF.', atk: 3, def: 3, unlockedBy: 'silver-hand' },
  { id: 'sargeras', name: "Sargeras' Ember", desc: '+18 max HP, +4 ATK and +15% damage on high ground.', hp: 18, atk: 4, highGround: 0.15, unlockedBy: 'tomb-of-sargeras' },
  { id: 'frostbrand', name: 'Frostbrand Rune', desc: 'Basic attacks Slow the target for 1 turn.', onHitSlow: true, unlockedBy: 'the-nexus' },
  { id: 'infernocore', name: 'Inferno Core', desc: 'Basic attacks set the target Burning (5 × 2 turns).', onHitBurn: { dmg: 5, turns: 2 }, unlockedBy: 'blackrock-foundry' },
  { id: 'verdant', name: 'Verdant Heart', desc: 'Restores 3 HP at the end of each of the holder\'s turns.', regen: 3, unlockedBy: 'the-underhold' },
  { id: 'executioner', name: "Executioner's Edge", desc: '+30% damage against targets below 35% HP.', execute: 0.3, unlockedBy: 'bastion-of-twilight' },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map(r => [r.id, r]));

// ---------------------------------------------------------------------------
// Campaign. Each stage is a 10x9 field.
// Terrain: '.' floor | '#' wall (blocks movement & line of sight) |
//          '~' lava  (costs 2 to enter; 5 damage at end of turn, Fire heals 3) |
//          '%' rubble (costs 2 to enter) |
//          'w' water (impassable to units and knockback, but ranged attacks,
//              beams and blasts fly straight over it) |
//          '^' high ground (a raised dais: units standing on it deal +25% damage) |
//          'x' cracked wall (destructible: 20 HP, blocks movement & LOS until broken)
// Objectives:
//   rout       — defeat every enemy.
//   assassinate — defeat the stage boss.
//   survive    — keep at least one unit alive until `rounds` full rounds have passed.
//   capture    — control rune tiles at the end of rounds; each rune held by a
//                player unit (with no enemy on it) adds 1 progress; reach `need`.
// An enemy entry may also carry `recruit: true`: defeating that unit in a
// victorious campaign battle recruits it into your roster at Link 10 (once).
// Waves (optional): `waves: [{ round, enemies: [{ boss, x, y, ... }] }]` spawns
// reinforcements at the start of that round (nearest free tile if occupied).
// Events (optional): `events: [{ round, type, ... }]` fire at the start of a round.
//   type 'terrain': { tiles: [[x,y],...], to: 'lava' | 'floor' | 'water' } changes tiles.
//   type 'status' : { effect: 'silence'|'vulnerable'|'burn'|'slow', side: 'player'|'enemy'|'all', turns }
//                   applies a status to every living unit on that side.
// ---------------------------------------------------------------------------
export const MAP_W = 10;
export const MAP_H = 9;

export const STAGES = [
  {
    id: 'molten-core', index: 1, name: 'The Molten Core', region: 'Blackrock Mountain',
    intro: 'Ragnaros has awoken beneath the mountain. His Flamewakers hold the lava fields.',
    story: [
      { text: 'Blackrock Mountain groans. Deep beneath the caldera, the Molten Core has awakened.' },
      { speaker: 'ragnaros', text: 'You dare tread upon my domain? Then be remade in my flame!' },
      { text: "Ragnaros's Flamewakers fan the lava fields. Steel yourself — and bring iron or storm to the fight." },
    ],
    objective: { type: 'rout' },
    scale: 0.8, // tutorial act: the enemy fights at 85% power
    reward: 'ragnaros',
    rewardLine: 'Ragnaros swears his flame to your banner.',
    terrain: [
      '..~.......',
      '...~..#...',
      '..#...~...',
      '.....~....',
      '..~.....#.',
      '..#..~....',
      '.....~..#.',
      '.#..~.....',
      '......~...',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [0, 6]],
    enemies: [
      { boss: 'ragnaros', x: 8, y: 1, isBoss: true },
      { boss: 'flamewaker', x: 7, y: 2 },
      { boss: 'flamewaker', x: 8, y: 3, recruit: true },
    ],
  },
  {
    id: 'icecrown', index: 2, name: 'Icecrown Citadel', region: 'The Frozen Throne',
    intro: 'The Lich King waits at the top of the citadel, his ghouls already clawing up the ramps. Fire will be your answer.',
    story: [
      { text: 'The Frozen Throne looms over Icecrown, its ramparts crawling with the restless Scourge.' },
      { speaker: 'lichking', text: 'You carry fire from the Molten Core. How... interesting.' },
      { text: "Ragnaros's flame is your answer now. Freeze the ghouls and break the Lich King's guard." },
    ],
    objective: { type: 'rout' },
    scale: 1.0,
    reward: 'lichking',
    rewardLine: 'The Lich King bends the knee. Remorseless Winter is yours to command.',
    terrain: [
      '....%.....',
      '..#...%...',
      '....#.....',
      '.%..#..~..',
      '....#.....',
      '..#...#...',
      '....%.....',
      '..%....#..',
      '....%.....',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'lichking', x: 8, y: 1, isBoss: true },
      { boss: 'ghoul', x: 7, y: 0 },
      { boss: 'ghoul', x: 9, y: 3, recruit: true },
      { boss: 'cultist', x: 9, y: 5 },
      { boss: 'ghoul', x: 9, y: 0 },
    ],
  },
  {
    id: 'black-temple', index: 3, name: 'The Black Temple', region: 'Shadowmoon Valley',
    intro: "Illidan's banner hangs over the Black Temple. Seize it from the terrace and carry it back to your camp — or cut down every defender in your way. Iron blunts fel.",
    story: [
      { text: "Illidan's citadel sprawls across Shadowmoon Valley, its emerald fire staining the sky." },
      { speaker: 'illidan', text: 'You think you can take my banner from my own temple? Then come and try.' },
      { text: 'Capture the flag: seize the banner at the far side of the terrace and carry it home — or rout the Black Temple host. Iron blunts fel.' },
    ],
    objective: { type: 'flag' },
    flag: [8, 5],
    flagHome: [1, 3],
    scale: 1.08,
    reward: 'illidan',
    rewardLine: 'Illidan joins you — he respects strength, and nothing else.',
    terrain: [
      '.........',
      '..#...#..',
      '.........',
      '..~.^..~.',
      '..~.^..~.',
      '.........',
      '..#...#..',
      '.........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    allies: [{ boss: 'faceless', x: 1, y: 2, sideGoal: true, weak: true }],
    enemies: [
      { boss: 'illidan', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2, recruit: true },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'ghoul', x: 8, y: 3 },
      { boss: 'cultist', x: 8, y: 0 },
    ],
  },
  {
    id: 'ahnqiraj', index: 4, name: "Ahn'Qiraj", region: 'The Ruins of the Old Empire',
    intro: "C'Thun's eye opens over the sands. His cultists whisper from the rubble — and they fear only fel. Charge the binding runes to seal the Old God away.",
    story: [
      { text: "The ruins of Ahn'Qiraj stir as an ancient eye opens over the sand." },
      { speaker: 'cthun', text: 'Your mind is a candle. I am the night.' },
      { text: "Charge the binding runes while C'Thun's cultists try to block you. Fel devours shadow." },
    ],
    objective: { type: 'capture', need: 8 },
    scale: 1.12,
    reward: 'cthun',
    rewardLine: "The Old God's gaze turns to your cause. Eye Beam answers to you now.",
    runes: [[3, 2], [3, 6], [5, 4]],
    terrain: [
      '...%%..%%..',
      '...........',
      '..~.ww.~...',
      '...........',
      '...%..%....',
      '...........',
      '..~.ww.~...',
      '...........',
      '...%%..%%..',
      '...........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'cthun', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 6, y: 2 },
      { boss: 'cultist', x: 6, y: 6 },
      { boss: 'ghoul', x: 9, y: 3 },
      { boss: 'ghoul', x: 9, y: 5 },
    ],
  },
  {
    id: 'four-winds', index: 5, name: 'Throne of the Four Winds', region: 'Skywall',
    intro: 'Thunderaan and his Stormcallers ride the gale above the clouds. Frost stills the storm — and iron grounds it. Hold the platform until the gale breaks.',
    story: [
      { text: "Storm clouds coil around the Throne of the Four Winds, and Thunderaan's laughter rolls like thunder." },
      { speaker: 'thunderaan', text: 'The storm obeys my will. Can you say the same?' },
      { text: "Hold the platform for six rounds — and watch for reinforcements. Frost stills the thunder." },
    ],
    objective: { type: 'survive', rounds: 6 },
    scale: 1.12,
    reward: 'thunderaan',
    rewardLine: 'Thunderaan yields the storm to you. Thunderstorm answers your call.',
    terrain: [
      '..#....#..',
      '..........',
      '....##....',
      '.%..##..%.',
      '..........',
      '.%..##..%.',
      '....##....',
      '..........',
      '..#....#..',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    allies: [{ boss: 'vrykul', x: 3, y: 8, sideGoal: true, weak: true }],
    enemies: [
      { boss: 'thunderaan', x: 8, y: 1, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 2, recruit: true },
      { boss: 'stormcaller', x: 8, y: 4 },
      { boss: 'ghoul', x: 9, y: 3 },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'stormcaller', x: 8, y: 0 },
    ],
    waves: [
      { round: 3, enemies: [{ boss: 'ghoul', x: 9, y: 0 }, { boss: 'ghoul', x: 9, y: 8 }] },
      { round: 5, enemies: [{ boss: 'stormcaller', x: 8, y: 0 }] },
    ],
  },
  {
    id: 'ulduar', index: 6, name: 'Ulduar', region: 'The Prison of Yogg-Saron',
    intro: "Yogg-Saron stirs beneath the keep. Hold the majority of the three binding shrines at round end to seal the Old God — or cut down his host. Its whispers silence everyone at round 3.",
    story: [
      { text: 'Deep beneath Ulduar, the God of Death dreams in a prison of whispers.' },
      { speaker: 'yogg', text: 'Every skill you cherish... will be forgotten.' },
      { text: 'Control at least two binding shrines at round end to score. When Yogg\'s whispers rise at round three, everyone falls silent.' },
    ],
    objective: { type: 'domination', need: 4 },
    zones: [[2, 4], [5, 2], [5, 6]],
    scale: 1.18,
    reward: 'yogg',
    rewardLine: 'The God of Death turns its many eyes on your enemies. Gaze of Madness is yours.',
    terrain: [
      '...........',
      '.%%.....%%.',
      '.x~.....~x.',
      '...#..#....',
      '...........',
      '...#..#....',
      '.x~.....~x.',
      '.%%.....%%.',
      '...........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'yogg', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 6, y: 2 },
      { boss: 'cultist', x: 6, y: 6 },
      { boss: 'stormcaller', x: 9, y: 5 },
      { boss: 'ghoul', x: 9, y: 3 },
    ],
    events: [
      { round: 3, type: 'status', effect: 'silence', side: 'all', turns: 1,
        text: 'Whispers of madness — every unit is Silenced this round.' },
    ],
  },
  {
    id: 'sunwell', index: 7, name: 'The Sunwell Plateau', region: "Quel'Danas",
    intro: "Kil'jaeden is half-way through the portal. Hold the Sunwell for 6 rounds while his doomfire burns across the plateau — or break his whole host. Iron breaks fel; shadow smothers flame.",
    story: [
      { text: "The Sunwell's light is failing as the Deceiver claws through the portal." },
      { speaker: 'kiljaeden', text: 'Your courage is a lovely thing. Doomfire will keep it burning.' },
      { text: 'Hold the Sunwell for six rounds, or cut down the Deceiver\'s host. Iron breaks fel, and shadow smothers flame.' },
    ],
    objective: { type: 'survive', rounds: 6 },
    scale: 1.22,
    reward: 'kiljaeden',
    rewardLine: "The Deceiver's doomfire bows to your banner. Doomfire is yours.",
    terrain: [
      '.~......~.',
      '...%%%%...',
      '..#.x..#..',
      '....^^....',
      '..~.##.~..',
      '....^^....',
      '..#.x..#..',
      '...%%%%...',
      '.~......~.',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'kiljaeden', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 6, y: 2, championId: 'oren' },
      { boss: 'cultist', x: 6, y: 6 },
      { boss: 'flamewaker', x: 9, y: 1 },
      { boss: 'flamewaker', x: 9, y: 7 },
      { boss: 'pyromancer', x: 9, y: 0 },
    ],
  },
  {
    id: 'dragon-soul', index: 8, name: 'The Dragon Soul', region: 'The Maelstrom',
    intro: 'Deathwing has come to unmake the world. Cut down the Destroyer himself — his servants do not matter.',
    story: [
      { text: 'The Maelstrom howls. Deathwing tears the sky open to unmake the realms.' },
      { speaker: 'deathwing', text: 'The world will end in ash — and you with it!' },
      { text: 'Slay the Destroyer himself. His servants do not matter — and lava will reshape the field.' },
    ],
    objective: { type: 'assassinate' },
    scale: 0.95, // lowered to compensate for Deathwing's second phase and summoned brood
    reward: 'deathwing',
    rewardLine: 'The Destroyer is broken and bound. The realms are yours.',
    terrain: [
      '............',
      '.~...##.....',
      '..~.........',
      '...~..~.....',
      '....##......',
      '...~..~.....',
      '.......~....',
      '...##...~...',
      '............',
      '............',
    ],
    playerSpawns: [[0, 8], [1, 8], [2, 8], [0, 7]],
    allies: [{ boss: 'stoneguard', x: 1, y: 6, sideGoal: true, weak: true }],
    enemies: [
      { boss: 'deathwing', x: 10, y: 5, isBoss: true, championId: 'kaelen' },
      { boss: 'flamewaker', x: 9, y: 3 },
      { boss: 'flamewaker', x: 9, y: 6 },
      { boss: 'stormcaller', x: 10, y: 2 },
      { boss: 'ghoul', x: 8, y: 4 },
    ],
    events: [
      { round: 3, type: 'terrain', to: 'lava', tiles: [[4, 6], [5, 6], [6, 7]],
        text: 'The Destroyer splits the world — lava erupts across the field!' },
    ],
  },
  {
    id: 'ruby-sanctum', index: 9, name: 'The Ruby Sanctum', region: 'Wyrmrest Temple',
    intro: 'The Ruby Sanctum is breached. Hold the central Ruby dais at the end of each round — first side to 6 points claims the sanctum. Halion coils around the heart.',
    story: [
      { text: 'The Ruby Sanctum burns from within. Its wardens have fallen, and something vast coils around the heart.' },
      { speaker: 'halion', text: 'The Twilight has already won. You merely arrived to watch it bloom.' },
      { text: 'King of the hill: control the raised Ruby dais at round end — first side to 6 points wins. Bring Fel to smother the Twilight.' },
    ],
    objective: { type: 'hill', need: 6 },
    hill: [[4, 4], [5, 4], [4, 5], [5, 5]],
    scale: 1.3,
    reward: 'halion',
    rewardLine: 'Halion bends the twilight to your banner. The Ruby Sanctum is yours.',
    terrain: [
      '..^....^..',
      '..........',
      '.##....##.',
      '..........',
      '..~.^^.~..',
      '....^^....',
      '.##....##.',
      '..........',
      '..^....^..',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'halion', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 6, y: 2 },
      { boss: 'cultist', x: 6, y: 6 },
      { boss: 'stormcaller', x: 9, y: 3 },
      { boss: 'ghoul', x: 9, y: 5 },
    ],
  },
  {
    id: 'emerald-nightmare', index: 10, name: 'The Emerald Nightmare', region: 'The Dreaming',
    intro: 'The Emerald Nightmare has swallowed the Dreaming. Xavius, the Nightmare Lord, waits at the heart of the corruption — slay him and the dream wakes.',
    story: [
      { text: 'The Dreaming has turned green and wrong. Roots writhe where stars should be.' },
      { speaker: 'xavius', text: 'Every nightmare has a lord. You are merely a guest.' },
      { text: 'Slay Xavius himself — his servants do not matter. But the Nightmare deepens at round 3.' },
    ],
    objective: { type: 'assassinate' },
    scale: 1.32,
    reward: 'xavius',
    rewardLine: 'Xavius is broken and the Dreaming wakes. The Nightmare Lord joins your banner.',
    terrain: [
      '.%%....%%.',
      '..~....~..',
      '..........',
      '.%%.##.%%.',
      '..........',
      '.%%.##.%%.',
      '..........',
      '..~....~..',
      '.%%....%%.',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'xavius', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 6, y: 2 },
      { boss: 'flamewaker', x: 7, y: 6 },
      { boss: 'ghoul', x: 9, y: 3 },
      { boss: 'stormcaller', x: 8, y: 2 },
    ],
    events: [
      { round: 3, type: 'status', effect: 'vulnerable', side: 'all', turns: 2, pct: 25,
        text: 'The Nightmare deepens — every unit is Vulnerable.' },
    ],
  },
  {
    id: 'blackrock-foundry', index: 11, name: 'Blackrock Foundry', region: 'Gorgrond',
    intro: 'The Iron Horde\'s war machine never sleeps. Blackhand waits at the heart of the foundry with his forge-guard.',
    story: [
      { text: 'Beyond the Dark Portal, the Blackrock Foundry hammers out an army of iron and slag.' },
      { speaker: 'blackhand', text: 'You bring banners of the old world? I will break them over my anvil!' },
      { text: 'Storm breaks iron. Bring Al\'Akir\'s lightning and tear the foundry down.' },
    ],
    objective: { type: 'flag' },
    flag: [8, 3],
    flagHome: [1, 6],
    scale: 1.22,
    reward: 'blackhand',
    rewardLine: 'Blackhand falls and the foundry goes cold. The Iron Warlord joins your banner.',
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~.x..~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'blackhand', x: 8, y: 1, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'pyromancer', x: 8, y: 5, recruit: true },
      { boss: 'blackwhelp', x: 7, y: 6, recruit: true },
      { boss: 'ghoul', x: 9, y: 0 },
    ],
    events: [
      { round: 3, type: 'terrain', tiles: [[3, 4], [6, 4]], to: 'lava',
        text: 'The forge vents burst — molten slag floods the center.' },
    ],
    waves: [{ round: 3, enemies: [{ boss: 'flamewaker', x: 9, y: 1 }] }],
  },
  {
    id: 'scarlet-monastery', index: 12, name: 'Scarlet Monastery', region: 'Tirisfal Glades',
    intro: 'The Scarlet Crusade has barred the monastery gates. High Inquisitor Whitemane is ready to hear your confession.',
    story: [
      { text: 'The bells of the Scarlet Monastery toll over Tirisfal, calling zealots to the pyre.' },
      { speaker: 'whitemane', text: 'The Light does not forgive the unclean. Let the flame decide!' },
      { text: 'Holy fire yields to cold iron. Bring your Iron champions to break the crusade.' },
    ],
    objective: { type: 'capture', need: 7 },
    runes: [[2, 2], [4, 4], [2, 6]],
    scale: 1.25,
    reward: 'whitemane',
    rewardLine: 'Whitemane kneels and the Scarlet flame bows to your banner.',
    terrain: [
      '.........',
      '..###....',
      '.........',
      '.~....~..',
      '.........',
      '.~....~..',
      '.........',
      '...%%....',
    ],
    playerSpawns: [[0, 7], [1, 7], [2, 7], [0, 6]],
    allies: [{ boss: 'pyromancer', x: 2, y: 5, sideGoal: true, weak: true }],
    enemies: [
      { boss: 'whitemane', x: 8, y: 2, isBoss: true },
      { boss: 'cultist', x: 7, y: 4, championId: 'kaelen' },
      { boss: 'ghoul', x: 8, y: 6 },
      { boss: 'crusader', x: 6, y: 2, recruit: true },
      { boss: 'flamewaker', x: 8, y: 0 },
    ],
  },
  {
    id: 'naxxramas', index: 13, name: 'Naxxramas', region: 'Plaguewood',
    intro: 'Naxxramas is phasing out of the world. Reach the frozen gates on the far side with every survivor — or cut through Sapphiron\'s host.',
    story: [
      { text: 'Naxxramas looms above the blighted woods, a ziggurat of bone and frozen hate.' },
      { speaker: 'sapphiron', text: 'Your warmth only makes the cold more terrible. Freeze, and join the Scourge.' },
      { text: 'Escape through the gates on the far side; every surviving boss must reach a gate tile. Fire melts frost.' },
    ],
    objective: { type: 'escape' },
    gates: [[8, 8], [9, 8], [8, 7], [9, 7]],
    scale: 1.26,
    reward: 'sapphiron',
    rewardLine: 'Sapphiron\'s bones crack and cool. The frost wyrm joins your banner.',
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'sapphiron', x: 8, y: 2, isBoss: true },
      { boss: 'ghoul', x: 7, y: 4 },
      { boss: 'nerubian', x: 8, y: 6, recruit: true },
      { boss: 'cultist', x: 6, y: 1 },
      { boss: 'ghoul', x: 9, y: 0 },
      { boss: 'ghoul', x: 6, y: 0 },
    ],
  },
  {
    id: 'iron-crucible', index: 14, name: 'The Iron Crucible', region: 'Gorgrond',
    intro: 'Oregorger guards the Crucible\'s central forge dais. Hold the raised dais at round end — first side to 6 points claims the foundry.',
    story: [
      { text: 'The lower crucible of Gorgrond rumbles with a hunger that shakes the stone.' },
      { speaker: 'oregorger', text: 'Ore... more ore... more iron to eat!' },
      { text: 'King of the hill: hold the central high-ground dais at round end to score; first side to 6 wins. Storm breaks iron.' },
    ],
    objective: { type: 'hill', need: 6 },
    hill: [[4, 4], [5, 4], [4, 5], [5, 5]],
    scale: 1.28,
    reward: 'oregorger',
    rewardLine: 'Oregorger is sated at last and rolls to your side.',
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '.~.%%%%~..',
      '..........',
      '.~.%%%%~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'oregorger', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'stoneguard', x: 7, y: 6, recruit: true },
      { boss: 'flamewaker', x: 6, y: 1 },
      { boss: 'ghoul', x: 9, y: 0 },
    ],
  },
  {
    id: 'halls-of-valor', index: 15, name: 'Halls of Valor', region: 'Stormheim',
    intro: 'Odyn tests every challenger in his golden halls. Keep the Val\'kyr shieldmaiden alive for 6 rounds — or defeat the Allfather\'s host.',
    story: [
      { text: 'Golden light spills from the Halls of Valor as the Valarjar sound their horns.' },
      { speaker: 'odyn', text: 'Prove your worth in my hall — and keep your winged charge alive, or be judged unworthy forever!' },
      { text: 'Protect the Val\'kyr for six rounds (or rout the hall). Iron breaks the Allfather\'s golden guard.' },
    ],
    objective: { type: 'protect', rounds: 6, ally: "Val'kyr" },
    scale: 1.22,
    reward: 'odyn',
    rewardLine: 'Odyn bows his head in respect. The Allfather joins your banner.',
    terrain: [
      '..^....^..',
      '..........',
      '..w....w..',
      '..........',
      '....##....',
      '..........',
      '..w....w..',
      '..........',
      '..^....^..',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    allies: [{ boss: 'valkyr', x: 2, y: 8, protected: true, sideGoal: true, link: 100, hpBonus: 30 }],
    enemies: [
      { boss: 'odyn', x: 8, y: 2, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 4 },
      { boss: 'stormcaller', x: 8, y: 6 },
      { boss: 'vrykul', x: 6, y: 1, recruit: true },
      { boss: 'cultist', x: 9, y: 0 },
      { boss: 'stoneguard', x: 6, y: 0 },
    ],
  },
  {
    id: 'the-nexus', index: 16, name: 'The Nexus', region: 'Coldarra',
    intro: 'Malygos is tearing the Nexus apart. Get every surviving boss to the arcane gates on the far side — or break the Spellweaver\'s host.',
    story: [
      { text: 'Blue dragonflight magic crackles across Coldarra — the Nexus is collapsing inward.' },
      { speaker: 'malygos', text: 'Magic belongs to the Aspect of Magic alone. You will leave none of it behind.' },
      { text: 'Escape through the arcane gates while Malygos\'s host cuts you off — or defeat them all. Fire melts frost.' },
    ],
    objective: { type: 'escape' },
    gates: [[7, 7], [8, 7], [8, 6], [8, 5]],
    scale: 1.35,
    reward: 'malygos',
    rewardLine: 'The Spellweaver\'s wards shatter. Malygos joins your banner.',
    terrain: [
      '.........',
      '..w...w..',
      '.........',
      '..~...~..',
      '.........',
      '..~...~..',
      '.........',
      '..w...w..',
    ],
    playerSpawns: [[0, 7], [1, 7], [0, 6], [1, 6]],
    allies: [{ boss: 'manawyrm', x: 3, y: 5, sideGoal: true, weak: true }],
    enemies: [
      { boss: 'malygos', x: 8, y: 3, isBoss: true },
      { boss: 'cultist', x: 5, y: 1 },
      { boss: 'manawyrm', x: 7, y: 6, recruit: true },
      { boss: 'cultist', x: 6, y: 4 },
      { boss: 'manawyrm', x: 8, y: 0 },
      { boss: 'manawyrm', x: 5, y: 0 },
    ],
    waves: [{ round: 3, enemies: [{ boss: 'manawyrm', x: 8, y: 1 }] }],
  },
  {
    id: 'throne-of-thunder', index: 17, name: 'Throne of Thunder', region: 'Isle of Thunder',
    intro: 'Lei Shen has returned from the grave, and the storms of the Isle of Thunder answer his call.',
    story: [
      { text: 'Lightning tears the sky above the Isle of Thunder as the Thunder King rises.' },
      { speaker: 'leishen', text: 'The Thunder King has returned! Kneel before the storm!' },
      { text: 'Frost stills storm. Bring your Frost champions into the heart of the tempest.' },
    ],
    objective: { type: 'domination', need: 5 },
    zones: [[2, 4], [4, 2], [5, 6]],
    scale: 1.36,
    reward: 'leishen',
    rewardLine: 'Lei Shen falls and the storm breaks. The Thunder King joins your banner.',
    terrain: [
      '..^....^..',
      '..........',
      '..~....~..',
      '...#..#...',
      '..........',
      '...#..#...',
      '..~....~..',
      '..........',
      '..^....^..',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'leishen', x: 8, y: 2, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 4 },
      { boss: 'stormcaller', x: 8, y: 6 },
      { boss: 'ghoul', x: 6, y: 1 },
      { boss: 'stormcaller', x: 9, y: 0 },
    ],
    events: [
      { round: 3, type: 'status', effect: 'silence', side: 'all', turns: 1,
        text: 'Thunder cracks — the storm drowns out every skill.' },
    ],
    waves: [{ round: 3, enemies: [{ boss: 'stormcaller', x: 9, y: 1 }] }],
  },
  {
    id: 'assembly-of-iron', index: 18, name: 'Assembly of Iron', region: 'Ulduar',
    intro: 'Steelbreaker has woken three runic conduits beneath the hall. Bind their charge to 7 to overload the Assembly — or break the Iron Council outright.',
    story: [
      { text: 'Deep in Ulduar, the Assembly of Iron rises from the titan-forged vaults.' },
      { speaker: 'steelbreaker', text: 'You are not forged of iron. You will break like tin!' },
      { text: 'Hold the runic conduits at round end to charge them to 7. Holy light breaks iron.' },
    ],
    objective: { type: 'capture', need: 7 },
    runes: [[2, 2], [4, 4], [2, 6]],
    scale: 1.38,
    reward: 'steelbreaker',
    rewardLine: 'Steelbreaker falls and the Assembly kneels. The Iron Council joins your banner.',
    terrain: [
      '..........',
      '..##..##..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..##..##..',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'steelbreaker', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'flamewaker', x: 5, y: 1, championId: 'brenna' },
      { boss: 'flamewaker', x: 9, y: 0 },
    ],
  },
  {
    id: 'sanctum-of-light', index: 19, name: 'Sanctum of Light', region: 'Light\'s Hope',
    intro: 'Tirion Fordring stands beneath the banners of the Silver Hand. Keep a repentant Scarlet Crusader alive for 6 rounds while the Ashbringer tests your resolve — or defeat Tirion\'s host.',
    story: [
      { text: 'The Sanctum of Light blazes as the Silver Hand gathers for one last stand.' },
      { speaker: 'tirion', text: 'The Light does not falter, and neither shall I. Face the Ashbringer!' },
      { text: 'Protect the repentant Crusader for six rounds; if they fall, the trial is lost. Iron breaks holy.' },
    ],
    objective: { type: 'protect', rounds: 6, ally: 'Crusader' },
    allies: [{ boss: 'crusader', x: 2, y: 7, protected: true, sideGoal: true, link: 100, hpBonus: 30 }],
    scale: 1.35,
    reward: 'tirion',
    rewardLine: 'Tirion lowers the Ashbringer and kneels. The Highlord joins your banner.',
    terrain: [
      '..........',
      '..^....^..',
      '..h...h...',
      '..~....~..',
      '...h......',
      '..~....~..',
      '..........',
      '..^....^..',
    ],
    playerSpawns: [[0, 7], [1, 7], [0, 6], [1, 6]],
    enemies: [
      { boss: 'tirion', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6, championId: 'oren' },
      { boss: 'ghoul', x: 6, y: 4 },
      { boss: 'cultist', x: 9, y: 0 },
      { boss: 'crusader', x: 8, y: 0 },
    ],
  },
  {
    id: 'halls-of-lightning', index: 20, name: 'Halls of Lightning', region: 'The Storm Peaks',
    intro: 'Loken waits beneath the titan-forged spires. Cut through the storm and slay the betrayer keeper — his servants do not matter.',
    story: [
      { text: 'The Halls of Lightning crackle with the betrayed keeper\'s power.' },
      { speaker: 'loken', text: 'The titans chose me! Their lightning answers my command!' },
      { text: 'Slay Loken himself — his escort does not matter. Frost stills storm.' },
    ],
    objective: { type: 'assassinate' },
    scale: 1.42,
    reward: 'loken',
    rewardLine: 'Loken\'s storm dies and the keeper yields. Loken joins your banner.',
    terrain: [
      '..........',
      '...#..#...',
      '..........',
      '..w....w..',
      '..........',
      '..w....w..',
      '..........',
      '...#..#...',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    allies: [{ boss: 'stormcaller', x: 2, y: 8, sideGoal: true, weak: true }],
    enemies: [
      { boss: 'loken', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 8, y: 2 },
      { boss: 'cultist', x: 8, y: 6 },
      { boss: 'stormcaller', x: 6, y: 2 },
      { boss: 'stormcaller', x: 9, y: 0 },
    ],
  },
  {
    id: 'hellfire-citadel', index: 21, name: 'Hellfire Citadel', region: 'Tanaan Jungle',
    intro: 'Archimonde, the Defiler, has claimed the heart of Hellfire Citadel. End the Legion\'s invasion here.',
    story: [
      { text: 'Hellfire Citadel groans as the Burning Legion pours through the fel gates.' },
      { speaker: 'archimonde', text: 'This world is already ash in my mind. You merely hasten the burning.' },
      { text: 'Fel bends only to Holy. Bring your Holy champions and end the Defiler\'s war.' },
    ],
    objective: { type: 'assassinate' },
    scale: 1.45,
    reward: 'archimonde',
    rewardLine: 'Archimonde is unmade. The Defiler joins your banner and the campaign is won.',
    terrain: [
      '............',
      '...~....~...',
      '............',
      '...##..##...',
      '............',
      '...##..##...',
      '............',
      '...~....~...',
      '............',
      '............',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'archimonde', x: 10, y: 4, isBoss: true },
      { boss: 'flamewaker', x: 9, y: 2 },
      { boss: 'cultist', x: 9, y: 6 },
      { boss: 'ghoul', x: 8, y: 2 },
      { boss: 'supremus', x: 11, y: 0, elite: true },
    ],
    events: [
      { round: 3, type: 'terrain', tiles: [[4, 4], [5, 4]], to: 'lava',
        text: 'The fel gate erupts — Hellfire floods the center of the citadel.' },
    ],
    waves: [{ round: 3, enemies: [{ boss: 'flamewaker', x: 11, y: 1 }] }],
  },
  // --- Book III (Acts 22-28) ------------------------------------------------
  {
    id: 'bastion-of-twilight', index: 22, name: 'The Bastion of Twilight', region: 'Twilight Highlands',
    intro: "Cho'gall has opened the Bastion to the Old Gods. Hold the majority of the three Twilight seals at round end — first side to 5 points wins — or break the Hammer's host. Only fel devours shadow.",
    story: [
      { text: 'The Bastion of Twilight rises over the highlands, its spire split by a wound of violet light.' },
      { speaker: 'chogall', text: 'The Old Gods have already won. You are merely the last page of a closing book!' },
      { text: 'Dominate the three Twilight shrines: hold two at round end to score. Fel devours shadow.' },
    ],
    objective: { type: 'domination', need: 5 },
    zones: [[2, 4], [4, 2], [5, 6]],
    scale: 1.5,
    reward: 'chogall',
    rewardLine: "Cho'gall's two heads bow as one. The Twilight's Hammer joins your banner.",
    terrain: [
      '..........',
      '..##..##..',
      '..........',
      '..~....~..',
      '....^^....',
      '..~....~..',
      '..........',
      '..##..##..',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'chogall', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6, championId: 'vexis' },
      { boss: 'abomination', x: 6, y: 4, recruit: true },
      { boss: 'cultist', x: 9, y: 0 },
    ],
    events: [
      { round: 4, type: 'terrain', tiles: [[4, 4], [5, 4]], to: 'lava',
        text: 'The Twilight rift splits the dais — violet fire floods the centre.' },
    ],
    waves: [{ round: 4, enemies: [{ boss: 'cultist', x: 9, y: 1 }] }],
  },
  {
    id: 'blackwing-descent', index: 23, name: 'Blackwing Descent', region: 'Blackrock Mountain',
    intro: 'Nefarian has rebuilt his father\'s sanctum beneath Blackrock. Slay the Lord of Blackwing — his draconic brood does not matter. Shadow smothers fire.',
    story: [
      { text: 'Beneath Blackrock Mountain, obsidian vaults hum with draconic experiments.' },
      { speaker: 'nefarian', text: 'My father failed. I have learned from his mistakes — and refined them.' },
      { text: 'Slay Nefarian himself — his brood does not matter. Shadow smothers fire.' },
    ],
    objective: { type: 'assassinate' },
    scale: 1.52,
    reward: 'nefarian',
    rewardLine: 'Nefarian crashes to the obsidian floor. The Lord of Blackwing joins your banner.',
    terrain: [
      '..........',
      '.~..##..~.',
      '..........',
      '..~....~..',
      '....##....',
      '..~....~..',
      '..........',
      '.~..##..~.',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'nefarian', x: 8, y: 4, isBoss: true },
      { boss: 'flamewaker', x: 7, y: 2 },
      { boss: 'flamewaker', x: 7, y: 6 },
      { boss: 'faceless', x: 9, y: 3, recruit: true },
      { boss: 'gorefiend', x: 9, y: 8, elite: true },
    ],
    events: [
      { round: 4, type: 'terrain', tiles: [[4, 4], [5, 4]], to: 'floor',
        text: 'Shadowflame cracks the vault wall — the central passage opens.' },
    ],
  },
  {
    id: 'mimiron-workshop', index: 24, name: "Mimiron's Workshop", region: 'Ulduar',
    intro: 'Mimiron has barricaded himself inside his workshop, plasma coils shrieking across the foundry floor. Frost cools the storm.',
    story: [
      { text: 'The workshop doors grind open on a storm of whirring gears and blue-white arcs.' },
      { speaker: 'mimiron', text: 'Oh, how marvellous! A live demonstration! Do try not to die before the good part!' },
      { text: "Find the Grand Architect and end the storm — Frost stills even Mimiron's plasma." },
    ],
    objective: { type: 'assassinate' },
    scale: 1.54,
    reward: 'mimiron',
    rewardLine: "Mimiron's coils power down with a disappointed whir. The Grand Architect joins your banner.",
    terrain: [
      '..........',
      '..x....x..',
      '..........',
      '..~.^^.~..',
      '..........',
      '..~.^^.~..',
      '..........',
      '..x....x..',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    allies: [{ boss: 'nerubian', x: 2, y: 8, sideGoal: true, weak: true }],
    enemies: [
      { boss: 'mimiron', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 2 },
      { boss: 'stormcaller', x: 7, y: 6 },
      { boss: 'ghoul', x: 9, y: 4 },
      { boss: 'manawyrm', x: 9, y: 0 },
    ],
    events: [
      { round: 3, type: 'status', effect: 'slow', side: 'player', turns: 1,
        text: "Mimiron's coolant vents freeze the floor — your warband is Slowed this round." },
    ],
  },
  {
    id: 'frozen-necropolis', index: 25, name: 'The Frozen Necropolis', region: 'Dragonblight',
    intro: "Kel'Thuzad's necropolis drifts above Dragonblight, disgorging the dead every few rounds. Hold out for 7 rounds or rout the Archlich's host.",
    story: [
      { text: 'A second necropolis tears free of the ice, trailing bones and frozen mist.' },
      { speaker: 'kelthuzad', text: 'Death is not an end. It is merely a change of management — and I am hiring.' },
      { text: "Fire melts frost. Hold the line for seven rounds and bring Kel'Thuzad's citadel down." },
    ],
    objective: { type: 'survive', rounds: 7 },
    scale: 1.56,
    reward: 'kelthuzad',
    rewardLine: "Kel'Thuzad's phylactery shatters. The Archlich joins your banner.",
    terrain: [
      '...#..#....',
      '..~....~...',
      '...........',
      '..~.^^.~...',
      '...........',
      '..~.^^.~...',
      '...........',
      '..~....~...',
      '...#..#....',
      '...........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'kelthuzad', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'frostwyrm', x: 9, y: 4, recruit: true },
      { boss: 'cultist', x: 10, y: 0 },
      { boss: 'ghoul', x: 9, y: 0 },
    ],
    waves: [
      { round: 3, enemies: [{ boss: 'ghoul', x: 9, y: 1 }, { boss: 'ghoul', x: 9, y: 7 }] },
      { round: 5, enemies: [{ boss: 'cultist', x: 8, y: 1 }, { boss: 'ghoul', x: 8, y: 7 }] },
      { round: 6, enemies: [{ boss: 'ghoul', x: 7, y: 4 }] },
    ],
  },
  {
    id: 'the-underhold', index: 26, name: 'The Underhold', region: 'Durotar',
    intro: 'Garrosh Hellscream rules from the Underhold. Hold the raised arena dais at round end — first side to 6 points claims the crowd. Storm rusts iron.',
    story: [
      { text: 'Beneath Orgrimmar, the Underhold glows with the red heat of forges and blood sport.' },
      { speaker: 'garrosh', text: 'You think you can take my Horde? Then come and take Gorehowl from my hands!' },
      { text: 'King of the hill: hold the central high-ground dais at round end to score; first side to 6 wins. Storm breaks iron.' },
    ],
    objective: { type: 'hill', need: 6 },
    hill: [[4, 4], [5, 4], [4, 5], [5, 5]],
    scale: 1.58,
    reward: 'garrosh',
    rewardLine: 'Garrosh drops to one knee, then offers you Gorehowl. The Iron Warchief joins your banner.',
    terrain: [
      '..........',
      '..##..##..',
      '..........',
      '..~....~..',
      '....^^....',
      '..~.^^.~..',
      '..........',
      '..##..##..',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'garrosh', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6, championId: 'kaelen' },
      { boss: 'ghoul', x: 6, y: 4 },
      { boss: 'baltharus', x: 9, y: 0, elite: true },
    ],
    events: [
      { round: 4, type: 'terrain', tiles: [[4, 4], [5, 4]], to: 'lava',
        text: 'The Iron Star detonates — molten slag floods the dais.' },
    ],
  },
  {
    id: 'silver-hand', index: 27, name: 'The Silver Hand', region: 'Western Plaguelands',
    intro: 'Uther the Lightbringer stands amid the ruins of the Silver Hand. Keep the Val\'kyr shieldmaiden alive for 6 rounds — or break Uther\'s host. Iron breaks Holy.',
    story: [
      { text: 'The Silver Hand still rings with the last oath of the paladins who fell here.' },
      { speaker: 'uther', text: 'The Light has not abandoned this place. It never will — not while I stand.' },
      { text: 'Protect the Val\'kyr for six rounds; if she falls, the trial is lost. Iron breaks Holy; bring your Iron champions.' },
    ],
    objective: { type: 'protect', rounds: 6, ally: "Val'kyr" },
    allies: [{ boss: 'valkyr', x: 0, y: 8, protected: true, sideGoal: true, link: 100, hpBonus: 30 }],
    scale: 1.2,
    reward: 'uther',
    rewardLine: 'Uther lowers his hammer and raises a hand in salute. The Lightbringer joins your banner.',
    terrain: [
      '..........',
      '..^h...^..',
      '..........',
      '.~..##..~.',
      '..........',
      '.~..##..~.',
      '..........',
      '..h....^..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'uther', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'valkyr', x: 9, y: 4, recruit: true },
      { boss: 'cultist', x: 9, y: 8 },
      { boss: 'crusader', x: 6, y: 2 },
    ],
    events: [
      { round: 4, type: 'status', effect: 'vulnerable', side: 'enemy', turns: 2,
        text: "Uther's judgement lays bare the wicked — every enemy is Vulnerable for 2 turns." },
    ],
  },
  {
    id: 'tomb-of-sargeras', index: 28, name: 'The Tomb of Sargeras', region: 'The Broken Shore',
    intro: "Gul'dan has torn open the Tomb of Sargeras. Slay the Dark Harbinger before the Legion pours through — only Holy banishes Fel.",
    story: [
      { text: 'The Broken Shore splits as a green rift opens above the drowned tomb.' },
      { speaker: 'guldan', text: 'You are too late. The Legion is already here — and I have already won.' },
      { text: "Slay Gul'dan to close the rift. Holy banishes Fel; bring your brightest champions to the end." },
    ],
    objective: { type: 'assassinate' },
    scale: 1.65,
    reward: 'guldan',
    rewardLine: "Gul'dan's staff splinters and the rift collapses. The Dark Harbinger joins your banner.",
    terrain: [
      '............',
      '...~....~...',
      '............',
      '...##..##...',
      '............',
      '...##..##...',
      '............',
      '...~....~...',
      '............',
      '............',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'guldan', x: 10, y: 4, isBoss: true },
      { boss: 'cultist', x: 9, y: 2 },
      { boss: 'cultist', x: 9, y: 6 },
      { boss: 'felguard', x: 7, y: 1, recruit: true },
      { boss: 'felguard', x: 11, y: 0 },
    ],
    events: [
      { round: 3, type: 'terrain', tiles: [[4, 4], [5, 4]], to: 'lava',
        text: "Gul'dan tears open the fel rift — the heart of the tomb floods with fel fire." },
    ],
  },
];

export const STAGE_BY_ID = Object.fromEntries(STAGES.map(s => [s.id, s]));
const STAGE_THEME_SEQUENCE = ['molten', 'icecrown', 'blacktemple', 'ahnqiraj', 'fourwinds', 'ulduar', 'sunwell', 'dragonsoul', 'ruby', 'emerald', 'blackrock', 'scarlet', 'naxx', 'nerub', 'valhalla', 'nexus', 'thunder', 'assembly', 'sanctum', 'lightning', 'hellfire', 'twilight', 'blackwing', 'workshop', 'necropolis', 'underhold', 'enclave', 'tomb'];
const STAGE_PAR_BASE = { rout: 5, assassinate: 6, capture: 8, flag: 8, hill: 8, domination: 8, escape: 7, survive: 7, protect: 7 };
STAGES.forEach((stage, i) => {
  stage.theme = STAGE_THEME_SEQUENCE[i] || 'arena';
  const rewardBoss = BOSSES[stage.reward];
  stage.epilogue = rewardBoss
    ? `${rewardBoss.name} yields, and the echoes of ${stage.name} fade. Their strength now marches under your banner.`
    : `The echoes of ${stage.name} fade, and the road deeper into ${stage.region} lies open.`;
  let par = STAGE_PAR_BASE[stage.objective.type] || 7;
  if (stage.objective.rounds) par = Math.max(par, stage.objective.rounds + 1);
  if (stage.objective.need) par = Math.max(par, stage.objective.need + 2);
  stage.parRounds = par + Math.floor((stage.index - 1) / 7);
});

// ---------------------------------------------------------------------------
// Side Trials: optional fixed missions unlocked by clearing a campaign act.
// They use the same battle engine and have their own objectives:
//   escape  — get every surviving player unit onto a gate tile (or rout).
//   protect — keep the protected AI ally alive for `rounds` rounds (or rout).
// ---------------------------------------------------------------------------
export const TRIAL_REWARDS = { firstClear: 5, replay: 2, heroicBonus: 2 };
export const TRIALS = [
  {
    id: 'trial-escape', name: 'The Frozen Escape', region: 'Icecrown Citadel', trial: true,
    unlockedBy: 'icecrown',
    intro: 'The citadel is collapsing. Get every surviving boss to the portal in the far corner — the Scourge will try to cut you off.',
    objective: { type: 'escape' },
    scale: 1.0,
    gates: [[8, 0], [9, 0], [8, 1], [9, 1]],
    terrain: [
      '..........',
      '...#...#..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '...#...#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'lichking', x: 6, y: 4, isBoss: true },
      { boss: 'ghoul', x: 5, y: 2 },
      { boss: 'ghoul', x: 5, y: 6 },
      { boss: 'cultist', x: 6, y: 1 },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'frostwyrm', x: 6, y: 0 },
    ],
  },
  {
    id: 'trial-protect', name: 'Hold the Skywall', region: 'Throne of the Four Winds', trial: true,
    unlockedBy: 'four-winds',
    intro: 'A Stormcaller has defected to your banner and is sealing the rift. Keep them alive for 5 rounds — or defeat the whole host.',
    objective: { type: 'protect', rounds: 5, ally: 'Stormcaller' },
    scale: 1.05,
    terrain: [
      '..........',
      '..........',
      '..~....~..',
      '..........',
      '....##....',
      '..........',
      '..~....~..',
      '..........',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    allies: [{ boss: 'stormcaller', x: 2, y: 8, protected: true }],
    enemies: [
      { boss: 'thunderaan', x: 8, y: 1, isBoss: true },
      { boss: 'stormcaller', x: 6, y: 1 },
      { boss: 'stormcaller', x: 8, y: 3 },
      { boss: 'ghoul', x: 9, y: 3 },
      { boss: 'cultist', x: 7, y: 5 },
      { boss: 'stormcaller', x: 6, y: 0 },
    ],
  },
  {
    id: 'trial-runes', name: 'The Shattered Runes', region: 'The Black Temple', trial: true,
    unlockedBy: 'black-temple',
    intro: 'Illidan has broken the wards of the Black Temple. Hold the binding runes at the end of each round until they reach 8 charge — enemies standing on a rune block it.',
    objective: { type: 'capture', need: 8 },
    scale: 1.05,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    runes: [[3, 2], [3, 6], [5, 4]],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'illidan', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'ghoul', x: 6, y: 1 },
    ],
  },
  {
    id: 'trial-flag', name: 'The Twin Banners', region: 'Warsong Gulch', trial: true,
    unlockedBy: 'black-temple',
    intro: 'Seize the enemy banner at the far stand and carry it back to your own camp. If the carrier falls, the banner returns to its stand; routing the enemy host also wins.',
    objective: { type: 'flag' },
    scale: 1.05,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..........',
      '...%%.....',
      '..........',
      '..........',
      '..#....#..',
      '..........',
    ],
    flag: [8, 4],
    flagHome: [2, 8],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'gorefiend', x: 8, y: 2, isBoss: true },
      { boss: 'cultist', x: 6, y: 4 },
      { boss: 'ghoul', x: 8, y: 6 },
    ],
  },
  {
    id: 'trial-hill', name: 'The Highmaul Throne', region: 'Highmaul', trial: true,
    unlockedBy: 'ulduar',
    intro: 'Hold the central high-ground dais at the end of each round to claim the throne. First side to 6 points wins — enemies on the dais contest it.',
    objective: { type: 'hill', need: 6 },
    scale: 1.05,
    terrain: [
      '..........',
      '..##..##..',
      '..........',
      '..........',
      '....^^....',
      '..........',
      '..........',
      '..##..##..',
      '..........',
    ],
    hill: [[4, 4], [5, 4], [4, 5], [5, 5]],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'ossirian', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'stormcaller', x: 8, y: 6 },
    ],
  },
  {
    id: 'trial-siege', name: 'The Broken Rampart', region: 'Icecrown Citadel', trial: true,
    unlockedBy: 'sunwell',
    intro: 'Hold the broken rampart for 7 rounds while the Scourge throws wave after wave at you, or rout the whole host before it breaks.',
    objective: { type: 'survive', rounds: 7 },
    scale: 1.05,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'marrowgar', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'ghoul', x: 6, y: 2 },
    ],
    waves: [
      { round: 3, enemies: [{ boss: 'ghoul', x: 8, y: 1 }, { boss: 'ghoul', x: 8, y: 7 }] },
      { round: 5, enemies: [{ boss: 'ghoul', x: 7, y: 4 }, { boss: 'cultist', x: 8, y: 4 }] },
      { round: 6, enemies: [{ boss: 'ghoul', x: 6, y: 2 }] },
    ],
  },
  {
    id: 'trial-puzzle-stand', name: 'Puzzle: The Last Stand', region: 'Ulduar', trial: true, puzzle: true,
    unlockedBy: 'ulduar',
    intro: 'A fixed trio must hold the dais for 5 rounds against Mimiron\'s storm host. There is no bench and no substitutions — make every turn count.',
    objective: { type: 'survive', rounds: 5 },
    scale: 0.95,
    fixedSquad: ['patchwerk', 'sindragosa', 'alakir'],
    fixedChampions: ['brenna', 'oren', 'sable'],
    terrain: [
      '..........',
      '..........',
      '..##..##..',
      '..........',
      '....^^....',
      '..........',
      '..##..##..',
      '..........',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'mimiron', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 8, y: 2 },
      { boss: 'stormcaller', x: 8, y: 6 },
      { boss: 'ghoul', x: 9, y: 4 },
      { boss: 'cultist', x: 8, y: 1 },
    ],
  },
  {
    id: 'trial-puzzle-duel', name: 'Puzzle: The Duel', region: 'Blackwing Descent', trial: true, puzzle: true,
    unlockedBy: 'blackwing-descent',
    intro: 'A fixed pair of champions faces Nefarian and his whelps. Slay the Lord of Blackwing — his escort does not matter.',
    objective: { type: 'assassinate' },
    scale: 0.95,
    fixedSquad: ['tirion', 'odyn'],
    fixedChampions: ['aurelia', 'kaelen'],
    terrain: [
      '..........',
      '..~....~..',
      '..........',
      '...###....',
      '..........',
      '...###....',
      '..........',
      '..~....~..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'nefarian', x: 8, y: 4, isBoss: true },
      { boss: 'flamewaker', x: 7, y: 2 },
      { boss: 'flamewaker', x: 7, y: 6 },
    ],
  },
];
export const TRIAL_BY_ID = Object.fromEntries(TRIALS.map(t => [t.id, t]));

// ---------------------------------------------------------------------------
// Pre-fight skirmishes. Every act has two skirmishes before its act boss;
// defeating both unlocks the boss battle. Each skirmish is introduced by a
// new enemy commander (enemyOnly bosses above) and mixes rout, assassinate,
// survive-with-waves and capture-runes objectives.
// ---------------------------------------------------------------------------
export const PREFIGHT_REWARDS = { link: 5, gold: 10, goldHeroic: 3, xpBase: 8, xpPerAct: 2, xpHeroic: 3, renownFirst: 1 };
export const PREFIGHTS = [
  {
    id: 'molten-core-1', actId: 'molten-core', order: 1, prefight: true,
    name: 'Ember Gate', region: 'Blackrock Mountain',
    intro: "Garr's molten sentries bar the gate to the Molten Core. Break through to reach the bridge.",
    objective: { type: 'rout' }, scale: 0.55,
    terrain: [
      '..........',
      '..~....~..',
      '..........',
      '...#..#...',
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'garr', x: 8, y: 1, isBoss: true },
      { boss: 'flamewaker', x: 7, y: 2 },
    ],
  },
  {
    id: 'molten-core-2', actId: 'molten-core', order: 2, prefight: true,
    name: 'Cinder Hall', region: 'Blackrock Mountain',
    intro: "Baron Geddon waits in the cinder hall. Do not stand near him when he starts to glow.",
    objective: { type: 'rout' }, scale: 0.65,
    terrain: [
      '...#......',
      '..........',
      '.~......~.',
      '..........',
      '..##..##..',
      '..........',
      '.~......~.',
      '..........',
      '......#...',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'geddon', x: 8, y: 4, isBoss: true },
      { boss: 'flamewaker', x: 7, y: 3 },
      { boss: 'flamewaker', x: 7, y: 5 },
    ],
  },
  {
    id: 'icecrown-1', actId: 'icecrown', order: 1, prefight: true,
    name: 'Frozen Ramparts', region: 'The Frozen Throne',
    intro: "Anub'arak's crypt guard holds the frozen ramparts. Iron blunts iron — bring something heavier.",
    objective: { type: 'capture', need: 4 }, scale: 0.7,
    terrain: [
      '...%....',
      '..#..%..',
      '........',
      '.%.#..~.',
      '........',
      '..#..#..',
      '...%....',
    ],
    playerSpawns: [[0, 6], [1, 6], [0, 5], [1, 5]],
    enemies: [
      { boss: 'anubarak', x: 6, y: 1, isBoss: true },
      { boss: 'ghoul', x: 5, y: 0 },
      { boss: 'ghoul', x: 7, y: 3 },
    ],
    runes: [[3, 2], [3, 4]],
  },
  {
    id: 'icecrown-2', actId: 'icecrown', order: 2, prefight: true,
    name: 'Bone Halls', region: 'The Frozen Throne',
    intro: 'Lord Marrowgar guards the inner halls, wrapped in a storm of frozen bone.',
    objective: { type: 'assassinate' }, scale: 0.8,
    terrain: [
      '.~......~.',
      '...%%%%...',
      '..#....#..',
      '..........',
      '..~.##.~..',
      '..........',
      '..#....#..',
      '...%%%%...',
      '.~......~.',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'marrowgar', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 6, y: 2 },
      { boss: 'ghoul', x: 7, y: 1 },
    ],
  },
  {
    id: 'black-temple-1', actId: 'black-temple', order: 1, prefight: true,
    name: 'Terrace Approach', region: 'Shadowmoon Valley',
    intro: "Supremus guards the terrace stairs. Iron blunts fel — soften him up before Illidan.",
    objective: { type: 'survive', rounds: 3 }, scale: 0.8,
    terrain: [
      '..........',
      '.##....##.',
      '..........',
      '..~.^^.~..',
      '..~.##.~..',
      '..~.^^.~..',
      '..........',
      '.##....##.',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'supremus', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'cultist', x: 6, y: 2 },
    ],
    waves: [{ round: 2, enemies: [{ boss: 'cultist', x: 9, y: 1 }, { boss: 'ghoul', x: 9, y: 7 }] }],
  },
  {
    id: 'black-temple-2', actId: 'black-temple', order: 2, prefight: true,
    name: 'The Pit of Shadows', region: 'Shadowmoon Valley',
    intro: "Teron Gorefiend's shadow cuts across the pit. Spread out, or his line will catch you all.",
    objective: { type: 'domination', need: 3 }, scale: 0.9,
    terrain: [
      '..........',
      '..##..##..',
      '..........',
      '....~~....',
      '..........',
      '....~~....',
      '..........',
      '..##..##..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'gorefiend', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 3 },
      { boss: 'cultist', x: 7, y: 5 },
      { boss: 'ghoul', x: 9, y: 8 },
    ],

    zones: [[4,1],[5,4],[5,7]],
  },
  {
    id: 'ahnqiraj-1', actId: 'ahnqiraj', order: 1, prefight: true,
    name: 'The Outer Sands', region: 'The Ruins of the Old Empire',
    intro: "Ossirian's ancient guard patrols the outer sands. Fel devours shadow — and shadow is everywhere here.",
    objective: { type: 'survive', rounds: 3 }, scale: 0.85,
    terrain: [
      '.%%....%%.',
      '..........',
      '..~....~..',
      '..........',
      '...%..%...',
      '..........',
      '..~....~..',
      '..........',
      '.%%....%%.',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'ossirian', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 6, y: 2 },
      { boss: 'cultist', x: 6, y: 6 },
      { boss: 'cultist', x: 9, y: 8 },
      { boss: 'ghoul', x: 6, y: 1 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"cultist","x":8,"y":0},{"boss":"cultist","x":9,"y":0}]}],
  },
  {
    id: 'ahnqiraj-2', actId: 'ahnqiraj', order: 2, prefight: true,
    name: 'The Hive Vault', region: 'The Ruins of the Old Empire',
    intro: 'Viscidus oozes through the hive vault. Slime bursts slow the unwary.',
    objective: { type: 'assassinate' }, scale: 0.95,
    terrain: [
      '..........',
      '.%..%%..%.',
      '..........',
      '..~....~..',
      '...%..%...',
      '..~....~..',
      '..........',
      '.%..%%..%.',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'viscidus', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
    ],
  },
  {
    id: 'four-winds-1', actId: 'four-winds', order: 1, prefight: true,
    name: 'West Wind Terrace', region: 'Skywall',
    intro: 'Anshal whips the western wind into a blade. Frost stills the storm — use it.',
    objective: { type: 'rout' }, scale: 0.9,
    terrain: [
      '..#....#..',
      '..........',
      '....##....',
      '.%..##..%.',
      '..........',
      '.%..##..%.',
      '....##....',
      '..........',
      '..#....#..',
    ],
    playerSpawns: [[0, 8], [1, 8], [0, 7], [1, 7]],
    enemies: [
      { boss: 'anshal', x: 8, y: 1, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 2 },
      { boss: 'stormcaller', x: 8, y: 4 },
    ],
  },
  {
    id: 'four-winds-2', actId: 'four-winds', order: 2, prefight: true,
    name: 'North Wind Peak', region: 'Skywall',
    intro: 'Nezir waits at the peak, and his freezing gale turns the air to glass.',
    objective: { type: 'assassinate' }, scale: 1.0,
    terrain: [
      '~.........',
      '.~...##...',
      '..~.......',
      '...~..~...',
      '....##....',
      '...~..~...',
      '.......~..',
      '...##...~.',
      '.........~',
    ],
    playerSpawns: [[0, 8], [1, 8], [2, 8], [0, 7]],
    enemies: [
      { boss: 'nezir', x: 8, y: 3, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'stormcaller', x: 8, y: 5 },
      { boss: 'ghoul', x: 9, y: 0 },
    ],
  },
  {
    id: 'ulduar-1', actId: 'ulduar', order: 1, prefight: true,
    name: 'The Observatory', region: 'The Prison of Yogg-Saron',
    intro: 'Algalon the Observer regards the field like a chessboard. Strike before the stars align.',
    objective: { type: 'survive', rounds: 3 }, scale: 1.0,
    terrain: [
      '..........',
      '..%%..%%..',
      '..........',
      '...~..~...',
      '..........',
      '...~..~...',
      '..........',
      '..%%..%%..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'algalon', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 3 },
      { boss: 'stormcaller', x: 7, y: 6 },
      { boss: 'stormcaller', x: 7, y: 2 },
    ],
    waves: [{ round: 2, enemies: [{ boss: 'stormcaller', x: 9, y: 7 }, { boss: 'ghoul', x: 9, y: 1 }] }],
  },
  {
    id: 'ulduar-2', actId: 'ulduar', order: 2, prefight: true,
    name: 'The Descent', region: 'The Prison of Yogg-Saron',
    intro: 'General Vezax bars the descent. Cracked pillars offer cover — and can be broken.',
    objective: { type: 'domination', need: 4 }, scale: 1.1,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~.xx.~..',
      '..........',
      '..~.xx.~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'vezax', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'cultist', x: 7, y: 2, championId: 'brenna' },
      { boss: 'cultist', x: 9, y: 8 },
    ],

    zones: [[3,1],[5,4],[6,7]],
  },
  {
    id: 'sunwell-1', actId: 'sunwell', order: 1, prefight: true,
    name: 'The Sunwell Bridge', region: "Quel'Danas",
    intro: 'Brutallus holds the bridge, and every slash of his burns. Iron breaks fel.',
    objective: { type: 'rout' }, scale: 1.1,
    terrain: [
      '..~...~..',
      '.........',
      '..~...~..',
      '.........',
      '.%%...%%.',
      '.........',
      '..~...~..',
      '.........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'brutallus', x: 8, y: 4, isBoss: true },
      { boss: 'flamewaker', x: 7, y: 3 },
      { boss: 'cultist', x: 7, y: 5 },
    ],
  },
  {
    id: 'sunwell-2', actId: 'sunwell', order: 2, prefight: true,
    name: 'The Fel Egress', region: "Quel'Danas",
    intro: 'Felmyst circles the egress, its breath rotting armour and resolve alike.',
    objective: { type: 'assassinate' }, scale: 1.2,
    terrain: [
      '..........',
      '..~....~..',
      '..........',
      '.%%....%%.',
      '..........',
      '.%%....%%.',
      '..........',
      '..~....~..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'felmyst', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 3, championId: 'vexis' },
      { boss: 'flamewaker', x: 7, y: 5 },
      { boss: 'flamewaker', x: 9, y: 8 },
    ],
  },
  {
    id: 'dragon-soul-1', actId: 'dragon-soul', order: 1, prefight: true,
    name: 'The Skyfire Deck', region: 'The Maelstrom',
    intro: 'Hagara the Stormbinder lashes the deck with freezing lightning. Take her down before the Destroyer lands.',
    objective: { type: 'assassinate' }, scale: 1.15,
    terrain: [
      '~..........',
      '.~...##....',
      '..~........',
      '...~..~....',
      '....##.....',
      '...~..~....',
      '.......~...',
      '...##...~..',
      '...........',
    ],
    playerSpawns: [[0, 8], [1, 8], [2, 8], [0, 7]],
    enemies: [
      { boss: 'hagara', x: 8, y: 3, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 2 },
      { boss: 'cultist', x: 8, y: 5 },
    ],
  },
  {
    id: 'dragon-soul-2', actId: 'dragon-soul', order: 2, prefight: true,
    name: 'The Twilight Gate', region: 'The Maelstrom',
    intro: 'Ultraxion guards the Twilight Gate. His breath silences skills — end him quickly.',
    objective: { type: 'domination', need: 4 }, scale: 1.25,
    terrain: [
      '..........',
      '.##....##.',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '.##....##.',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'ultraxion', x: 8, y: 4, isBoss: true },
      { boss: 'flamewaker', x: 7, y: 3 },
      { boss: 'cultist', x: 7, y: 5, championId: 'oren' },
      { boss: 'cultist', x: 9, y: 8 },
    ],

    zones: [[3,1],[5,4],[6,7]],
  },
  {
    id: 'ruby-sanctum-1', actId: 'ruby-sanctum', order: 1, prefight: true,
    name: 'The Ruby Gate', region: 'Wyrmrest Temple',
    intro: 'Baltharus the Warborn holds the Ruby Gate. His blade tempest roots the unwary in place.',
    objective: { type: 'rout' }, scale: 1.2,
    terrain: [
      '..........',
      '..~....~..',
      '..........',
      '.##....##.',
      '..........',
      '.##....##.',
      '..........',
      '..~....~..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'baltharus', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6, championId: 'kaelen' },
    ],
  },
  {
    id: 'ruby-sanctum-2', actId: 'ruby-sanctum', order: 2, prefight: true,
    name: 'The Obsidian Spire', region: 'Wyrmrest Temple',
    intro: 'Saviana Ragefire waits beneath the obsidian spire, her breath hot enough to melt stone.',
    objective: { type: 'survive', rounds: 4 }, scale: 1.3,
    terrain: [
      '..^....^..',
      '..........',
      '.~......~.',
      '..........',
      '...%%%%...',
      '..........',
      '.~......~.',
      '..........',
      '..^....^..',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'saviana', x: 8, y: 4, isBoss: true },
      { boss: 'flamewaker', x: 7, y: 3 },
      { boss: 'stormcaller', x: 7, y: 5 },
      { boss: 'flamewaker', x: 7, y: 2 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"flamewaker","x":8,"y":0},{"boss":"flamewaker","x":9,"y":0}]}],
  },
  {
    id: 'emerald-nightmare-1', actId: 'emerald-nightmare', order: 1, prefight: true,
    name: 'The Dreaming Glade', region: 'The Dreaming',
    intro: 'Nythendra drifts through the glade, her breath spreading rot through the roots.',
    objective: { type: 'capture', need: 4 }, scale: 1.25,
    terrain: [
      '.%......%.',
      '..........',
      '.%..~~..%.',
      '..........',
      '...%%%%...',
      '..........',
      '.%..~~..%.',
      '..........',
      '.%......%.',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'nythendra', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2, championId: 'mira' },
      { boss: 'ghoul', x: 7, y: 6 },
    ],

    runes: [[2,1],[5,4],[7,7]],
  },
  {
    id: 'emerald-nightmare-2', actId: 'emerald-nightmare', order: 2, prefight: true,
    name: 'The Rotted Heart', region: 'The Dreaming',
    intro: "Il'gynoth beats at the heart of the Nightmare. Break it before its whispers reach Xavius.",
    objective: { type: 'assassinate' }, scale: 1.35,
    terrain: [
      '..........',
      '.##....##.',
      '..........',
      '..~....~..',
      '....%%....',
      '..~....~..',
      '..........',
      '.##....##.',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'ilgynoth', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 3 },
      { boss: 'flamewaker', x: 7, y: 5 },
      { boss: 'cultist', x: 9, y: 8 },
    ],
  },
  {
    id: 'blackrock-foundry-1', actId: 'blackrock-foundry', order: 1, prefight: true,
    name: 'The Slag Yard', region: 'Gorgrond',
    intro: 'Garr leads the slag crews, his molten fists clearing the way for the Warlord.',
    objective: { type: 'domination', need: 3 }, scale: 0.95,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
      '....%%....',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'garr', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'flamewaker', x: 7, y: 6 },
      { boss: 'ghoul', x: 9, y: 8 },
    ],

    zones: [[3,1],[5,4],[7,7]],
  },
  {
    id: 'blackrock-foundry-2', actId: 'blackrock-foundry', order: 2, prefight: true,
    name: 'The Iron Crucible', region: 'Gorgrond',
    intro: 'Baltharus guards the crucible with a blade that roots trespassers in place.',
    objective: { type: 'survive', rounds: 3 }, scale: 1.0,
    terrain: [
      '..........',
      '...xx.....',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'baltharus', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 3 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'stoneguard', x: 7, y: 2 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"ghoul","x":8,"y":0},{"boss":"ghoul","x":9,"y":0}]}],
  },
  {
    id: 'scarlet-monastery-1', actId: 'scarlet-monastery', order: 1, prefight: true,
    name: 'The Graveyard Gate', region: 'Tirisfal Glades',
    intro: 'Lord Marrowgar\'s bone storm protects the monastery gate, slowing all who approach.',
    objective: { type: 'rout' }, scale: 1.0,
    terrain: [
      '..........',
      '..##..##..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..##..##..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'marrowgar', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
    ],
  },
  {
    id: 'scarlet-monastery-2', actId: 'scarlet-monastery', order: 2, prefight: true,
    name: 'The Cathedral Steps', region: 'Tirisfal Glades',
    intro: 'Teron Gorefiend bars the cathedral steps, his shadow marking every defender.',
    objective: { type: 'rout' }, scale: 1.05,
    terrain: [
      '..........',
      '...%%.....',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '...%%.....',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'gorefiend', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 3 },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'ghoul', x: 9, y: 8 },
    ],
  },
  {
    id: 'naxxramas-1', actId: 'naxxramas', order: 1, prefight: true,
    name: 'The Frozen Crypt', region: 'Plaguewood',
    intro: 'The traitor king Anub\'arak burrows through the frozen crypt, draining all who stand against him.',
    objective: { type: 'capture', need: 5 }, scale: 1.02,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'anubarak', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6 },
    ],
    runes: [[3, 2], [3, 6], [5, 4]],
  },
  {
    id: 'naxxramas-2', actId: 'naxxramas', order: 2, prefight: true,
    name: 'The Plague Vault', region: 'Plaguewood',
    intro: 'Nezir\'s freezing gale sweeps the plague vault. Every step slows in the killing cold.',
    objective: { type: 'survive', rounds: 3 }, scale: 1.08,
    terrain: [
      '........',
      '..##....',
      '........',
      '.~....~.',
      '........',
      '..~..~..',
      '........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'nezir', x: 6, y: 3, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'ghoul', x: 7, y: 0 },
      { boss: 'vrykul', x: 6, y: 0 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"ghoul","x":6,"y":0},{"boss":"ghoul","x":7,"y":0}]}],
  },
  {
    id: 'iron-crucible-1', actId: 'iron-crucible', order: 1, prefight: true,
    name: 'The Ore Pit', region: 'Gorgrond',
    intro: 'Supremus guards the ore pit, his hateful strikes breaking every shield.',
    objective: { type: 'rout' }, scale: 1.05,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'supremus', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', championId: 'brenna', x: 7, y: 2 },
      { boss: 'flamewaker', x: 7, y: 6 },
    ],
  },
  {
    id: 'iron-crucible-2', actId: 'iron-crucible', order: 2, prefight: true,
    name: 'The Forge Gate', region: 'Gorgrond',
    intro: 'Ossirian holds the forge gate, his ancient blade untouched by steel.',
    objective: { type: 'capture', need: 4 }, scale: 1.1,
    terrain: [
      '..........',
      '...%%.....',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '.....##...',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'ossirian', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 3 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'flamewaker', x: 9, y: 8 },
    ],

    runes: [[2,1],[4,4],[7,7]],
  },
  {
    id: 'halls-of-valor-1', actId: 'halls-of-valor', order: 1, prefight: true,
    name: 'The Golden Gate', region: 'Stormheim',
    intro: 'Anshal swoops through the golden gate, his zephyr throwing challengers back.',
    objective: { type: 'capture', need: 4 }, scale: 1.08,
    terrain: [
      '..........',
      '..^^..^^..',
      '..........',
      '..w....w..',
      '..........',
      '..w....w..',
      '..........',
      '..^^..^^..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'anshal', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', championId: 'sable', x: 8, y: 2 },
      { boss: 'ghoul', x: 6, y: 6 },
    ],

    runes: [[2,1],[4,4],[7,7]],
  },
  {
    id: 'halls-of-valor-2', actId: 'halls-of-valor', order: 2, prefight: true,
    name: 'The Hall of Trials', region: 'Stormheim',
    intro: 'Algalon the Observer weighs the hall with starlight and Big Bang.',
    objective: { type: 'assassinate' }, scale: 1.12,
    terrain: [
      '..........',
      '...#..#...',
      '..........',
      '..w....w..',
      '..........',
      '..w....w..',
      '..........',
      '...#..#...',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'algalon', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 8, y: 3 },
      { boss: 'cultist', x: 6, y: 6 },
      { boss: 'ghoul', x: 9, y: 8 },
    ],
  },
  {
    id: 'the-nexus-1', actId: 'the-nexus', order: 1, prefight: true,
    name: 'The Azure Ring', region: 'Coldarra',
    intro: 'Viscidus oozes across the Azure Ring, slowing every defender in caustic slime.',
    objective: { type: 'capture', need: 4 }, scale: 1.1,
    terrain: [
      '..........',
      '..ww..ww..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..ww..ww..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'viscidus', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
    ],
    runes: [[3, 4], [6, 4]],
  },
  {
    id: 'the-nexus-2', actId: 'the-nexus', order: 2, prefight: true,
    name: 'The Coldarra Spire', region: 'Coldarra',
    intro: 'Hagara the Stormbinder lashes the spire with ice and lightning.',
    objective: { type: 'survive', rounds: 3 }, scale: 1.15,
    terrain: [
      '..........',
      '...#..#...',
      '..........',
      '..w....w..',
      '..........',
      '..w....w..',
      '..........',
      '...#..#...',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'hagara', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 8, y: 3 },
      { boss: 'stormcaller', x: 7, y: 6 },
      { boss: 'faceless', x: 8, y: 2 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"cultist","x":8,"y":0},{"boss":"cultist","x":9,"y":0}]}],
  },
  {
    id: 'throne-of-thunder-1', actId: 'throne-of-thunder', order: 1, prefight: true,
    name: 'The Thunder Gate', region: 'Isle of Thunder',
    intro: 'Ultraxion guards the Thunder Gate, his breath silencing every spell.',
    objective: { type: 'survive', rounds: 4 }, scale: 1.12,
    terrain: [
      '..........',
      '..^....^..',
      '..........',
      '...~..~...',
      '..........',
      '...~..~...',
      '..........',
      '..^....^..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'ultraxion', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'pyromancer', x: 6, y: 2 },
    ],
    events: [{ round: 3, type: 'terrain', tiles: [[4, 4], [5, 4]], to: 'lava', text: 'Lightning splits the Thunder Gate — the centre of the floor turns to lava.' }],
    waves: [{ round: 2, enemies: [{ boss: 'stormcaller', x: 9, y: 4 }] }, { round: 3, enemies: [{ boss: 'ghoul', x: 9, y: 5 }] }],
  },
  {
    id: 'throne-of-thunder-2', actId: 'throne-of-thunder', order: 2, prefight: true,
    name: 'The Court of Conquerors', region: 'Isle of Thunder',
    intro: 'Saviana Ragefire burns across the Court of Conquerors, her breath searing all it touches.',
    objective: { type: 'domination', need: 3 }, scale: 1.18,
    terrain: [
      '..........',
      '..##..##..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..##..##..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'saviana', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 3 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'stormcaller', x: 9, y: 8 },
    ],

    zones: [[4,1],[5,4],[5,7]],
  },
  {
    id: 'assembly-of-iron-1', actId: 'assembly-of-iron', order: 1, prefight: true,
    name: 'The Iron Hall', region: 'Ulduar',
    intro: 'General Vezax guards the Iron Hall, marking every defender for the dark below.',
    objective: { type: 'assassinate' }, scale: 1.15,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'vezax', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'flamewaker', x: 7, y: 6 },
    ],
  },
  {
    id: 'assembly-of-iron-2', actId: 'assembly-of-iron', order: 2, prefight: true,
    name: 'The Runic Vault', region: 'Ulduar',
    intro: 'Brutallus bars the runic vault, his meteor slashes burning through armour.',
    objective: { type: 'survive', rounds: 3 }, scale: 1.2,
    terrain: [
      '..........',
      '...xx.....',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '...%%.....',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'brutallus', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 3 },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'ghoul', x: 9, y: 8 },
      { boss: 'cultist', x: 7, y: 2 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"ghoul","x":8,"y":0},{"boss":"ghoul","x":9,"y":0}]}],
  },
  {
    id: 'sanctum-of-light-1', actId: 'sanctum-of-light', order: 1, prefight: true,
    name: 'The Silver Chapel', region: 'Light\'s Hope',
    intro: 'Felmyst circles the Silver Chapel, its corrupting breath weakening every defender.',
    objective: { type: 'capture', need: 4 }, scale: 1.18,
    terrain: [
      '..........',
      '..^^..^^..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..^^..^^..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'felmyst', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
    ],

    runes: [[2,1],[5,4],[7,7]],
  },
  {
    id: 'sanctum-of-light-2', actId: 'sanctum-of-light', order: 2, prefight: true,
    name: 'The Ashbringer\'s Vigil', region: 'Light\'s Hope',
    intro: 'Baron Geddon stands watch over the vigil, his living bombs setting the chapel alight.',
    objective: { type: 'assassinate' }, scale: 1.22,
    terrain: [
      '..........',
      '...#..#...',
      '..........',
      '..w....w..',
      '..........',
      '..w....w..',
      '..........',
      '...#..#...',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'geddon', x: 8, y: 4, isBoss: true },
      { boss: 'flamewaker', x: 8, y: 3 },
      { boss: 'ghoul', x: 8, y: 6 },
      { boss: 'cultist', x: 9, y: 8 },
    ],
  },
  {
    id: 'halls-of-lightning-1', actId: 'halls-of-lightning', order: 1, prefight: true,
    name: 'The Storm Forge', region: 'The Storm Peaks',
    intro: 'Anshal rides the storm forge, his zephyr throwing defenders from the dais.',
    objective: { type: 'survive', rounds: 3 }, scale: 1.2,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'anshal', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 2 },
      { boss: 'stormcaller', x: 7, y: 6 },
      { boss: 'ghoul', x: 6, y: 2 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"stormcaller","x":8,"y":0},{"boss":"stormcaller","x":9,"y":0}]}],
  },
  {
    id: 'halls-of-lightning-2', actId: 'halls-of-lightning', order: 2, prefight: true,
    name: 'The Titan Spire', region: 'The Storm Peaks',
    intro: 'Hagara the Stormbinder lashes the titan spire with ice and lightning.',
    objective: { type: 'domination', need: 3 }, scale: 1.25,
    terrain: [
      '..........',
      '..^^..^^..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..^^..^^..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'hagara', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'stormcaller', x: 9, y: 8 },
    ],

    zones: [[2,1],[5,4],[7,7]],
  },
  {
    id: 'hellfire-citadel-1', actId: 'hellfire-citadel', order: 1, prefight: true,
    name: 'The Fel Gate', region: 'Tanaan Jungle',
    intro: 'Il\'gynoth pulses before the Fel Gate, its eye corrupting every defender.',
    objective: { type: 'assassinate' }, scale: 1.25,
    terrain: [
      '..........',
      '...xx.....',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '...%%.....',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'ilgynoth', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 3 },
      { boss: 'flamewaker', x: 7, y: 6 },
    ],
  },
  {
    id: 'hellfire-citadel-2', actId: 'hellfire-citadel', order: 2, prefight: true,
    name: 'The Burning Throne', region: 'Tanaan Jungle',
    intro: 'Viscidus guards the Burning Throne, its caustic slime slowing every step.',
    objective: { type: 'capture', need: 4 }, scale: 1.3,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..w....w..',
      '..........',
      '..w....w..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'viscidus', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 8, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'cultist', x: 9, y: 8 },
    ],

    runes: [[3,1],[4,4],[6,7]],
  },
  // --- Book III skirmishes (Acts 22-28) -------------------------------------
  {
    id: 'bastion-of-twilight-1', actId: 'bastion-of-twilight', order: 1, prefight: true,
    name: 'The Twilight Gate', region: 'Twilight Highlands',
    intro: 'Ultraxion guards the Twilight Gate, his hour of twilight silencing every spell.',
    objective: { type: 'survive', rounds: 3 }, scale: 1.32,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'ultraxion', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'stormcaller', x: 6, y: 2 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"cultist","x":8,"y":0},{"boss":"cultist","x":9,"y":0}]}],
  },
  {
    id: 'bastion-of-twilight-2', actId: 'bastion-of-twilight', order: 2, prefight: true,
    name: "The Hammer's Anvil", region: 'Twilight Highlands',
    intro: "Nythendra's spores choke the anvil, her breath burning through armour.",
    objective: { type: 'domination', need: 4 }, scale: 1.36,
    terrain: [
      '..........',
      '..^^..^^..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..^^..^^..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'nythendra', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', championId: 'mira', x: 7, y: 2 },
      { boss: 'abomination', x: 8, y: 6 },
      { boss: 'cultist', x: 9, y: 8 },
    ],

    zones: [[2,1],[5,4],[7,7]],
  },
  {
    id: 'blackwing-descent-1', actId: 'blackwing-descent', order: 1, prefight: true,
    name: 'The Obsidian Span', region: 'Blackrock Mountain',
    intro: 'Baron Geddon guards the obsidian span, his living bombs setting the walkway alight.',
    objective: { type: 'survive', rounds: 3 }, scale: 1.34,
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
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'geddon', x: 8, y: 4, isBoss: true },
      { boss: 'flamewaker', x: 7, y: 2 },
      { boss: 'flamewaker', x: 7, y: 6 },
      { boss: 'flamewaker', x: 6, y: 2 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"flamewaker","x":8,"y":0},{"boss":"flamewaker","x":9,"y":0}]}],
  },
  {
    id: 'blackwing-descent-2', actId: 'blackwing-descent', order: 2, prefight: true,
    name: 'The Shadowflame Vault', region: 'Blackrock Mountain',
    intro: 'Saviana Ragefire burns across the vault, her breath searing all it touches.',
    objective: { type: 'assassinate' }, scale: 1.38,
    terrain: [
      '..........',
      '...xx.....',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '...%%.....',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'saviana', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'flamewaker', x: 7, y: 6 },
      { boss: 'flamewaker', x: 9, y: 8 },
    ],
  },
  {
    id: 'mimiron-workshop-1', actId: 'mimiron-workshop', order: 1, prefight: true,
    name: 'The Lightning Foundry', region: 'Ulduar',
    intro: 'Algalon the Observer descends on the foundry, his Big Bang glowing with starlight.',
    objective: { type: 'capture', need: 4 }, scale: 1.36,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..w....w..',
      '..........',
      '..w....w..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'algalon', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 2 },
      { boss: 'stormcaller', x: 7, y: 6 },
    ],

    runes: [[3,1],[5,4],[6,7]],
  },
  {
    id: 'mimiron-workshop-2', actId: 'mimiron-workshop', order: 2, prefight: true,
    name: 'The Coolant Wells', region: 'Ulduar',
    intro: 'Hagara the Stormbinder lashes the coolant wells with ice and lightning.',
    objective: { type: 'assassinate' }, scale: 1.4,
    terrain: [
      '..........',
      '..^^..^^..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..^^..^^..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'hagara', x: 8, y: 4, isBoss: true },
      { boss: 'stormcaller', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'stormcaller', x: 9, y: 8 },
    ],
  },
  {
    id: 'frozen-necropolis-1', actId: 'frozen-necropolis', order: 1, prefight: true,
    name: 'The Bone Gate', region: 'Dragonblight',
    intro: 'Lord Marrowgar guards the Bone Gate, his frozen bone storm slowing every step.',
    objective: { type: 'survive', rounds: 4 }, scale: 1.38,
    terrain: [
      '..........',
      '..#....#..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..#....#..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'marrowgar', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'ghoul', x: 7, y: 6 },
      { boss: 'stoneguard', x: 6, y: 2 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"ghoul","x":8,"y":0},{"boss":"ghoul","x":9,"y":0}]}],
  },
  {
    id: 'frozen-necropolis-2', actId: 'frozen-necropolis', order: 2, prefight: true,
    name: 'The Frost Crypts', region: 'Dragonblight',
    intro: 'Nezir sweeps through the frost crypts, his freezing gale slowing every defender.',
    objective: { type: 'capture', need: 4 }, scale: 1.42,
    terrain: [
      '..........',
      '...xx.....',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '...%%.....',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'nezir', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 3 },
      { boss: 'frostwyrm', x: 7, y: 6 },
    ],

    runes: [[2,1],[6,4],[7,7]],
  },
  {
    id: 'the-underhold-1', actId: 'the-underhold', order: 1, prefight: true,
    name: 'The Iron Docks', region: 'Durotar',
    intro: 'Anub\'arak guards the iron docks, his leeching swarm drinking the life from his foes.',
    objective: { type: 'survive', rounds: 3 }, scale: 1.4,
    terrain: [
      '........',
      '..##....',
      '........',
      '..~..~..',
      '........',
      '..~..~..',
      '........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'anubarak', x: 6, y: 4, isBoss: true },
      { boss: 'ghoul', x: 6, y: 2 },
      { boss: 'ghoul', x: 6, y: 6 },
      { boss: 'vrykul', x: 6, y: 1 },
    ],
    waves: [{ round: 2, enemies: [{ boss: 'ghoul', x: 7, y: 0 }] }],
  },
  {
    id: 'the-underhold-2', actId: 'the-underhold', order: 2, prefight: true,
    name: 'The Underhold Gate', region: 'Durotar',
    intro: 'Baltharus holds the Underhold gate, his blade tempest rooting defenders in place.',
    objective: { type: 'domination', need: 4 }, scale: 1.44,
    terrain: [
      '..........',
      '..^....^..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..^....^..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'baltharus', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 3 },
      { boss: 'flamewaker', x: 7, y: 6 },
      { boss: 'ghoul', x: 9, y: 8 },
    ],

    zones: [[2,1],[5,4],[7,7]],
  },
  {
    id: 'silver-hand-1', actId: 'silver-hand', order: 1, prefight: true,
    name: 'The Scarlet Ruins', region: 'Western Plaguelands',
    intro: 'Brutallus stalks the Scarlet ruins, his meteor slash burning through armour.',
    objective: { type: 'rout' }, scale: 1.42,
    terrain: [
      '..........',
      '...#..#...',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '...#..#...',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'brutallus', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 2 },
      { boss: 'valkyr', x: 7, y: 6 },
    ],
  },
  {
    id: 'silver-hand-2', actId: 'silver-hand', order: 2, prefight: true,
    name: 'The Chapel of Light', region: 'Western Plaguelands',
    intro: 'General Vezax haunts the chapel, marking every defender for the dark below.',
    objective: { type: 'survive', rounds: 4 }, scale: 1.46,
    terrain: [
      '..........',
      '..^^..^^..',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '..^^..^^..',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'vezax', x: 8, y: 4, isBoss: true },
      { boss: 'ghoul', x: 7, y: 2 },
      { boss: 'cultist', x: 7, y: 6 },
      { boss: 'ghoul', x: 9, y: 8 },
      { boss: 'faceless', x: 6, y: 2 },
    ],
    waves: [{ round: 2, enemies: [{ boss: 'cultist', x: 9, y: 4 }, { boss: 'ghoul', x: 9, y: 5 }] }],
  },
  {
    id: 'tomb-of-sargeras-1', actId: 'tomb-of-sargeras', order: 1, prefight: true,
    name: 'The Fel Breach', region: 'The Broken Shore',
    intro: 'Supremus bars the fel breach, his hateful strike landing like a falling pillar.',
    objective: { type: 'rout' }, scale: 1.45,
    terrain: [
      '............',
      '...~....~...',
      '............',
      '...##..##...',
      '............',
      '...##..##...',
      '............',
      '...~....~...',
      '............',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'supremus', x: 10, y: 4, isBoss: true },
      { boss: 'felguard', x: 9, y: 2 },
      { boss: 'cultist', x: 9, y: 6 },
    ],
  },
  {
    id: 'tomb-of-sargeras-2', actId: 'tomb-of-sargeras', order: 2, prefight: true,
    name: 'The Abyssal Stair', region: 'The Broken Shore',
    intro: "Il'gynoth pulses on the abyssal stair, its eye corrupting every defender.",
    objective: { type: 'survive', rounds: 3 }, scale: 1.5,
    terrain: [
      '..........',
      '...xx.....',
      '..........',
      '..~....~..',
      '..........',
      '..~....~..',
      '..........',
      '...%%.....',
      '..........',
    ],
    playerSpawns: [[0, 4], [1, 4], [0, 3], [0, 5]],
    enemies: [
      { boss: 'ilgynoth', x: 8, y: 4, isBoss: true },
      { boss: 'cultist', x: 7, y: 3 },
      { boss: 'flamewaker', x: 7, y: 6 },
      { boss: 'cultist', x: 9, y: 8 },
      { boss: 'pyromancer', x: 7, y: 2 },
    ],

    waves: [{"round":2,"enemies":[{"boss":"cultist","x":8,"y":0},{"boss":"cultist","x":9,"y":0}]}],
  },
];
export const PREFIGHT_BY_ID = Object.fromEntries(PREFIGHTS.map(p => [p.id, p]));
export function prefightsForAct(actId) {
  return PREFIGHTS.filter(p => p.actId === actId).sort((a, b) => a.order - b.order);
}

// Theme inheritance for trials and pre-fight skirmishes.
TRIALS.forEach((t) => {
  t.theme = t.id === 'trial-escape' ? 'icecrown'
    : t.id === 'trial-runes' ? 'blacktemple'
      : t.id === 'trial-flag' ? 'warsong'
        : t.id === 'trial-hill' ? 'highmaul'
          : t.id === 'trial-siege' ? 'siege'
            : t.id === 'trial-puzzle-stand' ? 'workshop'
              : t.id === 'trial-puzzle-duel' ? 'blackwing' : 'fourwinds';
});
// Book III trials inherit their new act themes when added later.
PREFIGHTS.forEach((pf) => { pf.theme = STAGE_BY_ID[pf.actId] ? STAGE_BY_ID[pf.actId].theme : 'arena'; });

// Give each skirmish a short 3-line prologue (intro, commander, objective hint).
for (const pf of PREFIGHTS) {
  const cmdEntry = pf.enemies.find(e => e.isBoss);
  const cmd = BOSSES[cmdEntry.boss];
  const act = STAGE_BY_ID[pf.actId];
  const actName = act ? act.name : 'the act';
  let hint;
  if (pf.objective.type === 'assassinate') {
    hint = `Slay ${cmd.name} to open the way deeper into ${actName} — the escort does not matter.`;
  } else if (pf.objective.type === 'survive') {
    hint = `Hold out for ${pf.objective.rounds} rounds against ${cmd.name} to open the way deeper into ${actName}.`;
  } else if (pf.objective.type === 'capture') {
    hint = `Bind ${pf.objective.need} rune charge to open the way deeper into ${actName} while ${cmd.name}'s guard contests the runes.`;
  } else if (pf.objective.type === 'domination') {
    hint = `Hold the majority of the shrines until you reach ${pf.objective.need} points to open the way deeper into ${actName}.`;
  } else {
    hint = `Defeat ${cmd.name} to open the way deeper into ${actName}.`;
  }
  pf.story = [
    { text: pf.intro },
    { speaker: cmd.id, text: cmd.blurb },
    { text: hint },
  ];
}


// ---------------------------------------------------------------------------
// Medals (achievements wall). `metric` names a value computed from the save
// (see medalMetrics in save.js); earning is permanent even through New Game+.
// ---------------------------------------------------------------------------
export const MEDALS = [
  { id: 'first-blood', name: 'First Blood', desc: 'Clear any act.', metric: 'cleared', threshold: 1 },
  { id: 'halfway-there', name: 'Halfway There', desc: 'Clear 5 acts.', metric: 'cleared', threshold: 5 },
  { id: 'realm-unifier', name: 'Realm Unifier', desc: `Clear all ${STAGES.length} acts.`, metric: 'cleared', threshold: STAGES.length },
  { id: 'skirmish-sweeper', name: 'Skirmish Sweeper', desc: 'Clear 10 pre-fight skirmishes.', metric: 'prefights', threshold: 10 },
  { id: 'warband-builder', name: 'Warband Builder', desc: 'Bind 10 bosses to your banner.', metric: 'roster', threshold: 10 },
  { id: 'roster-complete', name: 'Roster Complete', desc: 'Bind every recruitable unit.', metric: 'roster', threshold: STARTER_BOSSES.length + STAGES.length + MINION_RECRUITS.length },
  { id: 'perfect-pair', name: 'Perfect Pair', desc: 'Reach Link 100 with any boss.', metric: 'maxLink', threshold: 100 },
  { id: 'level-capped', name: 'Level Capped', desc: 'Train a boss to Level 5.', metric: 'maxLevel', threshold: MAX_LEVEL },
  { id: 'relic-hunter', name: 'Relic Hunter', desc: 'Unlock 4 relics.', metric: 'relics', threshold: 4 },
  { id: 'relic-master', name: 'Relic Master', desc: `Unlock all ${RELICS.length} relics.`, metric: 'relics', threshold: RELICS.length },
  { id: 'champion-circle', name: 'Champion Circle', desc: 'Raise every champion to Rank 3.', metric: 'minChampionRank', threshold: 3 },
  { id: 'trial-runner', name: 'Trial Runner', desc: 'Clear every side trial.', metric: 'trials', threshold: TRIALS.length },
  { id: 'daily-runner', name: 'Trial of the Day', desc: 'Clear a Daily Trial.', metric: 'dailyCleared', threshold: 1 },
  { id: 'gauntlet-survivor', name: 'Gauntlet Survivor', desc: 'Clear 5 waves in one Endless Gauntlet run.', metric: 'gauntletBest', threshold: 5 },
  { id: 'gauntlet-legend', name: 'Gauntlet Legend', desc: 'Clear 10 waves in one Endless Gauntlet run.', metric: 'gauntletBest', threshold: 10 },
  { id: 'rush-breaker', name: 'Rush Breaker', desc: 'Clear the Boss Rush.', metric: 'bossRushCleared', threshold: 1 },
  { id: 'new-game-plus', name: 'New Game+', desc: 'Begin New Game+ once.', metric: 'ngPlus', threshold: 1 },
  { id: 'book-three', name: 'Shadow\'s End', desc: 'Clear all 7 acts of Book III.', metric: 'clearedBookThree', threshold: 7 },
  { id: 'minion-collector', name: 'Minion Collector', desc: `Bind all ${MINION_RECRUITS.length} recruitable minions.`, metric: 'minions', threshold: MINION_RECRUITS.length },
  { id: 'town-architect', name: 'Town Architect', desc: 'Raise Forge, Bastion and Shrine to level 3.', metric: 'townLevels', threshold: BUILDINGS.length * MAX_BUILDING_LEVEL },
  { id: 'realm-steward', name: 'Realm Steward', desc: 'Commission 5 kingdom facilities.', metric: 'facilities', threshold: 5 },
  { id: 'champion-legend', name: 'Champion Legend', desc: 'Raise every champion to Rank 5.', metric: 'minChampionRank', threshold: CHAMPION_MAX_RANK },
  { id: 'colossus-breaker', name: 'Colossus Breaker', desc: 'Defeat any world boss.', metric: 'worldBossCleared', threshold: 1 },
  { id: 'mythic-slayer', name: 'Mythic Slayer', desc: 'Clear any act on Mythic difficulty.', metric: 'mythicClears', threshold: 1 },
  { id: 'star-seeker', name: 'Star Seeker', desc: 'Earn 5 mastery stars across campaign acts.', metric: 'masteryStars', threshold: 5 },
  { id: 'master-tactician', name: 'Master Tactician', desc: 'Earn 25 mastery stars across campaign acts.', metric: 'masteryStars', threshold: 25 },
  { id: 'grandmaster', name: 'Grandmaster', desc: 'Earn 60 mastery stars across campaign acts.', metric: 'masteryStars', threshold: 60 },
];
export const MEDAL_BY_ID = Object.fromEntries(MEDALS.map(m => [m.id, m]));

export function objectiveText(objective, bossName) {
  if (objective.type === 'assassinate') return `Slay ${bossName || 'the boss'} — the rest of his host does not matter.`;
  if (objective.type === 'survive') return `Hold out for ${objective.rounds} rounds — or defeat every enemy.`;
  if (objective.type === 'capture') return `Charge the binding runes: control runes at the end of rounds until ${objective.need} charge is reached.`;
  if (objective.type === 'flag') return 'Seize the enemy banner and carry it back to your own camp — if the carrier falls, the banner returns to its stand.';
  if (objective.type === 'hill') return `Hold the hill at the end of rounds to score — first side to ${objective.need} points wins.`;
  if (objective.type === 'domination') return `Hold the majority of the shrines at the end of each round — first side to ${objective.need} points wins.`;
  if (objective.type === 'escape') return 'Get every surviving unit onto a gate tile — or defeat every enemy.';
  if (objective.type === 'protect') return `Keep ${objective.ally || 'the ally'} alive for ${objective.rounds} rounds — or defeat every enemy.`;
  if (objective.type === 'gauntlet') return 'Hold out against endless escalating waves — every cleared wave pays out.';
  if (objective.type === 'bossrush') return 'Defeat every act master back-to-back in a single run — your warband does not heal between bosses.';
  return 'Defeat every enemy on the field.';
}

export function objectiveShort(objective) {
  if (objective.type === 'assassinate') return 'Slay the boss';
  if (objective.type === 'survive') return `Survive ${objective.rounds} rounds`;
  if (objective.type === 'capture') return `Bind runes (${objective.need})`;
  if (objective.type === 'flag') return 'Capture the flag';
  if (objective.type === 'hill') return `King of the hill (${objective.need})`;
  if (objective.type === 'domination') return `Dominate shrines (${objective.need})`;
  if (objective.type === 'escape') return 'Reach the gate';
  if (objective.type === 'protect') return `Protect ${objective.ally || 'ally'}`;
  if (objective.type === 'gauntlet') return 'Endless Gauntlet';
  if (objective.type === 'bossrush') return 'Boss Rush';
  return 'Rout the enemy';
}

// First letter used on unit medallions ("The Lich King" -> "L").
export function initialOf(name) {
  const m = String(name).replace(/^The\s+/i, '').match(/[A-Za-z]/);
  return m ? m[0].toUpperCase() : '?';
}
