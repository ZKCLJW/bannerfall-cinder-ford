// Bannerfall at Cinder Ford — static battle data: map, terrain, roster.
// Everything here is original: the ford, the banner, and every name in it.

const COLS = 13;
const ROWS = 9;
const TILE = 64;

// Terrain legend: . plain, r road, F forest, H hill, ~ river, = bridge,
// T fort (the old toll-tower), ^ crags.
const MAP_ROWS = [
  '....F..~..F..',
  '..F...H~.....',
  '.....F.~..F..',
  '.H....F~.....',
  'rrrrrrr=rrrrr',
  '....F..~..H..',
  '..T....~.F...',
  '....F.H~....F',
  '.F.....~..^..',
];

const TERRAIN = {
  '.': { name: 'Plain', cost: 1, def: 0 },
  r: { name: 'Ford road', cost: 1, def: 0 },
  F: { name: 'Cinderwood', cost: 2, def: 2 },
  H: { name: 'Hill', cost: 2, def: 1 },
  '~': { name: 'River Sarn', cost: Infinity, def: 0 },
  '=': { name: 'Stone bridge', cost: 1, def: 0 },
  T: { name: 'Toll-tower fort', cost: 1, def: 2, heal: 6 },
  '^': { name: 'Crags', cost: Infinity, def: 0 },
};

// Class table. rng is [min, max] attack distance (Manhattan).
// skill: the one special action each class may use instead of a plain attack.
const CLASSES = {
  knight:  { label: 'Knight',        hp: 34, atk: 11, def: 6, move: 4, rng: [1, 1], spd: 5,  skill: 'Bulwark' },
  lancer:  { label: 'Lancer',        hp: 27, atk: 10, def: 4, move: 6, rng: [1, 1], spd: 8,  skill: 'Charge' },
  archer:  { label: 'Archer',        hp: 22, atk: 10, def: 3, move: 5, rng: [2, 3], spd: 9,  skill: 'Longshot' },
  pyre:    { label: 'Pyromancer',    hp: 20, atk: 13, def: 2, move: 4, rng: [1, 2], spd: 7,  skill: 'Ember Nova' },
  cleric:  { label: 'Cleric',        hp: 23, atk: 7,  def: 3, move: 5, rng: [1, 2], spd: 6,  skill: 'Mend' },
  brute:   { label: 'Ashen Brute',   hp: 36, atk: 12, def: 4, move: 4, rng: [1, 1], spd: 4,  skill: null },
  skirm:   { label: 'Ashen Skirmisher', hp: 24, atk: 10, def: 3, move: 6, rng: [1, 1], spd: 10, skill: null },
  hexer:   { label: 'Ashen Hexer',   hp: 21, atk: 12, def: 2, move: 4, rng: [1, 2], spd: 7,  skill: null },
  warlord: { label: 'Ashen Warlord', hp: 44, atk: 14, def: 6, move: 5, rng: [1, 1], spd: 6,  skill: null },
};

const SKILL_TEXT = {
  Bulwark: 'Raise the shield: +4 DEF until your next turn, then wait.',
  Charge: 'Attack after moving 3+ tiles for +5 damage.',
  Longshot: 'One shot at +2 range and +4 damage, but it cannot counter.',
  'Ember Nova': 'Blast a tile at range 2: full damage to the target, half to its neighbours.',
  Mend: 'Restore 14 HP to an ally within range 2 (instead of attacking).',
};

// The two warbands. x/y are tile coordinates on MAP_ROWS.
const ROSTER = [
  // The Banner of the Ford (player)
  { name: 'Ser Branna', cls: 'knight', side: 'ally', x: 5, y: 4 },
  { name: 'Tomm', cls: 'lancer', side: 'ally', x: 4, y: 5 },
  { name: 'Pell', cls: 'archer', side: 'ally', x: 3, y: 3 },
  { name: 'Ivo', cls: 'pyre', side: 'ally', x: 2, y: 5 },
  { name: 'Sister Wren', cls: 'cleric', side: 'ally', x: 2, y: 4 },
  // The Ashen warband (enemy AI)
  { name: 'Skarn', cls: 'skirm', side: 'foe', x: 9, y: 2 },
  { name: 'Vess', cls: 'skirm', side: 'foe', x: 10, y: 6 },
  { name: 'Odo', cls: 'brute', side: 'foe', x: 9, y: 4 },
  { name: 'Magg', cls: 'brute', side: 'foe', x: 10, y: 3 },
  { name: 'Yara', cls: 'hexer', side: 'foe', x: 11, y: 5 },
  { name: 'Warlord Cask', cls: 'warlord', side: 'foe', x: 11, y: 4 },
];

// Difficulty scales enemy attack and health only; the map never changes.
const DIFFICULTY = [
  { name: 'Story', atkMul: 0.8, hpMul: 0.85 },
  { name: 'Standard', atkMul: 1.0, hpMul: 1.0 },
  { name: 'Hard', atkMul: 1.2, hpMul: 1.15 },
];

const INTRO_LINES = [
  'Dawn over the River Sarn. The Ashen warband is crossing at Cinder Ford.',
  'Five of the Banner hold the bridge road. Break the warband — all of it.',
  'Fast units act first each round; watch the turn order, mind the river.',
];
