// Laps, checkpoints and positions: the race's bookkeeping. A lap counts only
// when the car crosses the finish line after passing the quarter, half and
// three-quarter checkpoints in order, so cutting across the infield gains
// nothing. Position is laps, then distance along the track.
import { RACE_LAPS } from './racing-config.js';

/** Fresh lap state for one car. */
export function createRacingLaps() {
  return {
    lap: 1,
    checkpoint: 0,
    lapStart: 0,
    lastLapTime: null,
    bestLap: null,
    totalTime: 0,
    finished: false,
    finishTime: null,
    raceProgress: 0,
    prevNearest: null,
  };
}

/** True when moving forward from `from` to `to` passes sample `at`. */
function passes(from, to, at, n) {
  if (from === null) return false;
  const delta = ((to - from) % n + n) % n;
  if (delta === 0 || delta > n / 2) return false;
  const rel = ((at - from) % n + n) % n;
  return rel > 0 && rel <= delta;
}

/**
 * Feed a car's nearest track sample into its lap state. `now` is the race
 * clock in seconds. Returns 'lap' when a lap completes, 'finish' when the
 * race ends, or null.
 */
export function racingLapsUpdate(laps, nearest, track, now) {
  if (laps.finished) {
    laps.prevNearest = nearest;
    return null;
  }
  const n = track.n;
  const from = laps.prevNearest;
  // Checkpoints in order: a quarter, a half, three quarters around the lap.
  if (laps.checkpoint < track.checkpoints.length) {
    const next = track.checkpoints[laps.checkpoint];
    if (passes(from, nearest, next, n)) laps.checkpoint += 1;
  }
  // The finish line: sample 0, crossed going forward, with every checkpoint passed.
  if (passes(from, nearest, 0, n) && laps.checkpoint >= track.checkpoints.length) {
    const lapTime = now - laps.lapStart;
    laps.lastLapTime = lapTime;
    if (laps.bestLap === null || lapTime < laps.bestLap) laps.bestLap = lapTime;
    laps.lapStart = now;
    laps.checkpoint = 0;
    laps.prevNearest = nearest;
    if (laps.lap >= RACE_LAPS) {
      laps.finished = true;
      laps.finishTime = now;
      laps.totalTime = now;
      laps.raceProgress = RACE_LAPS * n;
      return 'finish';
    }
    laps.lap += 1;
    laps.raceProgress = (laps.lap - 1) * n + nearest;
    return 'lap';
  }
  laps.prevNearest = nearest;
  laps.raceProgress = (laps.lap - 1) * n + nearest;
  return null;
}

/** Rank cars by race progress, best first; returns the cars in race order. */
export function racingPositions(cars, lapsList) {
  const order = cars.map((car, i) => ({ car, laps: lapsList[i] }));
  order.sort((a, b) => {
    if (a.laps.finished !== b.laps.finished) return a.laps.finished ? -1 : 1;
    if (a.laps.finished && b.laps.finished) return a.laps.finishTime - b.laps.finishTime;
    return b.laps.raceProgress - a.laps.raceProgress;
  });
  return order;
}

/** Format seconds as M:SS.mmm for the race clock and lap times. */
export function racingFormatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
