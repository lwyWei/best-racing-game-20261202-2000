// Every tuning number and colour for Ember Ridge Grand Prix, in one place.
// The world is a fixed 2400x1600 logical area; the camera follows the player
// car, so no rule below depends on the screen size.
export const WORLD = { width: 2900, height: 1950 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many laps make a race. */
export const RACE_LAPS = 3;

/** The Ember Ridge circuit, as control points for a closed Catmull-Rom spline. */
export const TRACK_POINTS = [
  [700, 1480],
  [1320, 1560],
  [2040, 1536],
  [2460, 1320],
  [2520, 960],
  [2280, 660],
  [1920, 504],
  [1500, 576],
  [1200, 456],
  [840, 504],
  [560, 800],
  [560, 1120],
];

/** Half the road's width, in world pixels; the racing surface is twice this wide. */
export const ROAD_HALF = 62;
/** Samples along the smoothed centreline; more samples, smoother racing line. */
export const TRACK_SAMPLES = 720;

/** The player's car and its three rivals: colour, name and driving skill. */
export const RACERS = [
  { name: 'YOU', color: '#e5484d', dark: '#8f1d20', number: 7, skill: 1.0, isPlayer: true },
  { name: 'AZURE', color: '#3b82f6', dark: '#1d4ed8', number: 12, skill: 0.97, isPlayer: false },
  { name: 'JADE', color: '#22c55e', dark: '#15803d', number: 23, skill: 0.94, isPlayer: false },
  { name: 'AMBER', color: '#f59e0b', dark: '#b45309', number: 41, skill: 0.91, isPlayer: false },
];

/** Car physics, in world pixels and seconds. */
export const CAR = {
  length: 36,
  width: 19,
  accel: 380,
  brake: 760,
  reverseMax: 170,
  maxSpeed: 500,
  drag: 0.35,
  offTrackDrag: 1.6,
  offTrackMax: 300,
  steerRate: 2.9,
  grip: 8.5,
  driftGrip: 4.2,
};

/** Pixels per second shown as one km/h on the speed readout. */
export const SPEED_KMH = 0.36;

/** Seconds of countdown lights before the green light. */
export const COUNTDOWN = 3.2;

export const PALETTE = {
  grass: '#2e5d33',
  grassDark: '#274f2c',
  grassLight: '#35703a',
  runoff: '#c9b18a',
  asphalt: '#3a3f46',
  asphaltEdge: '#2c3036',
  kerbRed: '#d43d2a',
  kerbWhite: '#f2ede2',
  line: '#e8e6da',
  centreDash: '#c8c25a',
  wall: '#8a6d4b',
  panel: 'rgba(12, 18, 14, 0.78)',
  panelEdge: '#5c7a5e',
  text: '#f4f1e6',
  muted: '#a8b8a4',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-ridge-grand-prix.best';
