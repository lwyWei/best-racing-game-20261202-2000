// The Ember Ridge circuit: a closed Catmull-Rom spline through the control
// points, sampled into a centreline with a tangent and a normal at each step.
// The racing line, the checkpoints and the finish line all read from here.
import { ROAD_HALF, TRACK_POINTS, TRACK_SAMPLES } from './racing-config.js';

/** One Catmull-Rom point between p1 and p2, with p0 before and p3 after. */
function splinePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the racing track: sampled centreline, tangents, normals, curvature. */
export function createRacingTrack() {
  const points = TRACK_POINTS;
  const count = points.length;
  const samples = [];
  const perSegment = TRACK_SAMPLES / count;
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    for (let k = 0; k < perSegment; k += 1) {
      samples.push(splinePoint(p0, p1, p2, p3, k / perSegment));
    }
  }
  const n = samples.length;
  const track = { samples, n, length: 0, half: ROAD_HALF, startIndex: 0 };
  // Tangents, normals and curvature, from neighbouring samples.
  track.tangents = samples.map((_, i) => {
    const a = samples[(i - 1 + n) % n];
    const b = samples[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  });
  track.normals = track.tangents.map(([tx, ty]) => [-ty, tx]);
  track.curvature = samples.map((_, i) => {
    const a = track.tangents[(i - 1 + n) % n];
    const b = track.tangents[(i + 1) % n];
    return Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
  });
  // The same bend with its sign: positive when the road turns left, so the
  // kerbs can sit on the outside of each corner.
  track.signedCurvature = samples.map((_, i) => {
    const a = track.tangents[(i - 1 + n) % n];
    const b = track.tangents[(i + 1) % n];
    return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
  });
  const cumulative = [0];
  for (let i = 1; i < n; i += 1) {
    const a = samples[i - 1];
    const b = samples[i];
    cumulative.push(cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  track.cumulative = cumulative;
  const last = samples[n - 1];
  const first = samples[0];
  track.length = track.cumulative[n - 1] + Math.hypot(first[0] - last[0], first[1] - last[1]);
  // The finish line sits on the long main straight, at the first sample: the
  // straight runs from the last control point back to the first, so the start
  // grid faces down the straight.
  track.startIndex = 0;
  track.startPoint = samples[0];
  track.startTangent = track.tangents[0];
  track.startAngle = Math.atan2(track.startTangent[1], track.startTangent[0]);
  // Checkpoints a quarter, a half and three quarters around the lap: a lap
  // only counts when the car passes them in order, so cutting a corner
  // across the infield never skips the lap.
  track.checkpoints = [0.25, 0.5, 0.75].map((f) => Math.floor(f * n));
  return track;
}

/** Distance from a point to one centreline sample, squared. */
function distanceSquared(track, index, x, y) {
  const p = track.samples[index];
  const dx = p[0] - x;
  const dy = p[1] - y;
  return dx * dx + dy * dy;
}

/**
 * The nearest centreline sample to (x, y), searching a window around
 * `hint` first and the whole track when the car is far off the line.
 * Returns { index, distance, lateral } where lateral is the signed distance
 * from the centreline, positive to the left of travel.
 */
export function racingTrackNearest(track, x, y, hint) {
  const n = track.n;
  const window = 48;
  let best = hint;
  let bestD = distanceSquared(track, hint, x, y);
  for (let k = -window; k <= window; k += 1) {
    const i = (((hint + k) % n) + n) % n;
    const d = distanceSquared(track, i, x, y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (bestD > (track.half * 3) * (track.half * 3)) {
    for (let i = 0; i < n; i += 1) {
      const d = distanceSquared(track, i, x, y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  const p = track.samples[best];
  const normal = track.normals[best];
  const lateral = (x - p[0]) * normal[0] + (y - p[1]) * normal[1];
  return { index: best, distance: Math.sqrt(bestD), lateral };
}

/** A point on the racing line, a little ahead of a sample, with a lateral offset. */
export function racingTrackPoint(track, index, ahead, lateral) {
  const i = (((Math.round(index + ahead)) % track.n) + track.n) % track.n;
  const p = track.samples[i];
  const normal = track.normals[i];
  return [p[0] + normal[0] * lateral, p[1] + normal[1] * lateral];
}

/** The target speed for a corner, from the curvature a little way ahead. */
export function racingTrackCornerSpeed(track, index, maxSpeed) {
  let curve = 0;
  for (let k = 0; k < 40; k += 1) {
    const i = (index + k) % track.n;
    curve = Math.max(curve, track.curvature[i]);
  }
  // Tight corners (curvature near 0.06 per sample) want about 40% of top speed.
  const want = maxSpeed * Math.max(0.4, 1 - curve * 11);
  return want;
}
