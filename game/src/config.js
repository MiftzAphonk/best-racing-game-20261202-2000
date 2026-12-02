// Aurora Ridge GP — shared constants: the world, the cars and the race rules.
// One job: every number the rest of the game agrees on lives here.

export const WORLD = {
  width: 2600,
  height: 1700,
  trackWidth: 132,
  halfWidth: 66,
};

export const RACE = {
  laps: 3,
  cars: 6,
  countdownMs: 3000,
};

// Car physics, tuned by play-testing: quick off the line, loose enough to drift.
export const CAR = {
  length: 44,
  width: 22,
  maxSpeed: 560, // px/s, shown as ~202 km/h
  maxReverse: 170,
  accel: 400,
  brake: 760,
  grip: 7.5, // how fast velocity aligns with heading (lower = driftier)
  turnRate: 3.4, // rad/s at full lock and full speed
  offTrackMaxSpeed: 210,
  offTrackAccel: 150,
  boostSpeed: 720,
  boostTime: 0.9,
};

// The circuit: control points of a closed Catmull-Rom loop. Start/finish sits on the
// long straight at the bottom; the lap runs clockwise and mixes a hairpin (top
// right), an S-bend (top left) and a fast sweeper (bottom right).
export const TRACK_POINTS = [
  [420, 1080],
  [900, 1240],
  [1400, 1190],
  [1830, 1360],
  [2210, 1140],
  [2360, 790],
  [2120, 540],
  [1760, 640],
  [1610, 340],
  [1150, 300],
  [800, 500],
  [560, 760],
  [360, 900],
];

// Boost pads, as fractions of lap distance (0..1): one on the start straight,
// one on the exit of the hairpin, one before the final corner.
export const BOOST_PADS = [0.02, 0.47, 0.88];

// The field. Six cars, told apart by silhouette colour and number; the player
// is #7 Vermilion. No real-world team or driver names anywhere.
export const ROSTER = [
  { number: 7, name: 'VERMILION', color: '#ff4d2e', dark: '#a11f0e', player: true },
  { number: 12, name: 'AZURE', color: '#2e8bff', dark: '#144a94', skill: 0.99 },
  { number: 23, name: 'JADE', color: '#2ee66b', dark: '#0f7a34', skill: 0.97 },
  { number: 34, name: 'SOLAR', color: '#ffc93c', dark: '#9a7410', skill: 0.95 },
  { number: 45, name: 'VIOLET', color: '#b46bff', dark: '#5e2a9e', skill: 0.93 },
  { number: 56, name: 'FROST', color: '#e8f4ff', dark: '#7d9db5', skill: 0.90 },
];

// Speed shown to the player: px/s scaled to a believable km/h.
export const KMH_PER_PX = 0.36;
