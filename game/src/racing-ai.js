// The AI rivals: each one chases a point a little way ahead on the racing
// line, brakes for the corner it can see coming, and wobbles a touch, so the
// three cars drive differently and the field stays close for a whole race.
import { CAR } from './racing-config.js';
import { racingTrackCornerSpeed, racingTrackPoint } from './racing-track.js';

/** Fresh AI state for one rival: its line offset and its wobble phase. */
export function createRacingAi(random, skill) {
  return {
    lineOffset: random.range(-26, 26),
    wobble: random.range(0, Math.PI * 2),
    wobbleSpeed: random.range(0.4, 0.8),
    skill,
    stuck: 0,
  };
}

/**
 * Drive one rival for a step: steer toward a look-ahead point on the racing
 * line, ease off for corners, and never quite hold the perfect line.
 * Returns the input { steer, throttle, brake } for racingCarStep.
 */
export function racingAiDrive(ai, car, track, dt, time) {
  const ahead = 16 + Math.abs(car.speed) * 0.032;
  const wobble = Math.sin(time * ai.wobbleSpeed + ai.wobble) * 7;
  // Cross-track correction: aim the look-ahead point back toward the car's
  // own line, so the car holds its line instead of cutting every corner.
  const correction = (ai.lineOffset - car.lateral) * 0.6;
  const target = racingTrackPoint(track, car.nearest, ahead, ai.lineOffset + wobble + correction);
  const dx = target[0] - car.x;
  const dy = target[1] - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // The corner ahead sets the speed; a rival far off the road slows to get back.
  const cornerSpeed = racingTrackCornerSpeed(track, car.nearest, CAR.maxSpeed * ai.skill);
  let targetSpeed = cornerSpeed;
  if (car.offTrack) targetSpeed = Math.min(targetSpeed, 210);
  // A little rubber-banding keeps the field close: a rival a lap behind
  // finds a touch more speed, one far ahead eases off.
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 25 ? 0.9 : 0;

  // Stuck against a wall: reverse out for a moment, then carry on.
  if (Math.abs(car.speed) < 12 && throttle > 0) ai.stuck += dt;
  else ai.stuck = 0;
  if (ai.stuck > 1.1) {
    ai.stuck = 0;
    return { steer: -steer, throttle: 0, brake: 0.8, reversing: true };
  }
  return { steer, throttle, brake, reversing: false };
}
