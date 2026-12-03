// One racing car: position, heading, speed and the arcade physics that move
// it. The same step drives the player and the AI rivals; only the inputs
// differ. Steering turns the nose, the velocity follows with a little lag,
// so a hard turn at speed slides into a drift.
import { CAR, ROAD_HALF } from './racing-config.js';
import { racingTrackNearest } from './racing-track.js';

/** A car on the grid: placed behind the finish line, facing down the straight. */
export function createRacingCar(track, racer, slot) {
  const behind = 46 + slot * 52;
  const lateral = slot % 2 === 0 ? -30 : 30;
  const point = track.samples[(track.startIndex - Math.round(behind / 8) + track.n) % track.n];
  const normal = track.normals[(track.startIndex - Math.round(behind / 8) + track.n) % track.n];
  const x = point[0] + normal[0] * lateral;
  const y = point[1] + normal[1] * lateral;
  return {
    racer,
    x,
    y,
    angle: track.startAngle,
    speed: 0,
    vx: 0,
    vy: 0,
    steer: 0,
    throttle: 0,
    brake: 0,
    drifting: false,
    offTrack: false,
    nearest: track.startIndex,
    lateral,
    distance: 0,
    finished: false,
    finishTime: null,
    bestLap: null,
  };
}

/**
 * Advance one car by dt seconds. `input` is { steer (-1..1), throttle (0..1),
 * brake (0..1) }. Returns nothing; the car's fields are updated in place.
 */
export function racingCarStep(car, input, dt, track) {
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  // Forward speed along the nose, and sideways speed across it.
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  let lateralSpeed = -car.vx * forwardY + car.vy * forwardX;

  if (input.throttle > 0) forwardSpeed += CAR.accel * input.throttle * dt;
  if (input.brake > 0) {
    if (forwardSpeed > 8) forwardSpeed -= CAR.brake * input.brake * dt;
    else forwardSpeed -= CAR.accel * 0.55 * input.brake * dt;
  }
  // Rolling drag, and the grip that pulls the slide back in line.
  const onRoad = car.distance <= ROAD_HALF + 6;
  const drag = onRoad ? CAR.drag : CAR.offTrackDrag;
  forwardSpeed -= forwardSpeed * drag * 0.22 * dt;
  const maxSpeed = onRoad ? CAR.maxSpeed : CAR.offTrackMax;
  if (forwardSpeed > maxSpeed) forwardSpeed = maxSpeed;
  if (forwardSpeed < -CAR.reverseMax) forwardSpeed = -CAR.reverseMax;

  // Steering bites harder the faster the car goes, up to a point, and less
  // in reverse; a sliding car turns wider.
  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 240);
  const direction = forwardSpeed >= 0 ? 1 : -1;
  car.angle += input.steer * CAR.steerRate * speedFactor * direction * dt;
  car.steer = input.steer;

  // Lateral grip: fresh tarmac holds the car, a drift lets it slide.
  const grip = car.drifting ? CAR.driftGrip : CAR.grip;
  lateralSpeed -= lateralSpeed * grip * dt;
  car.drifting = Math.abs(lateralSpeed) > 95 && Math.abs(forwardSpeed) > 200;

  const nextForwardX = Math.cos(car.angle);
  const nextForwardY = Math.sin(car.angle);
  car.vx = nextForwardX * forwardSpeed - nextForwardY * lateralSpeed;
  car.vy = nextForwardY * forwardSpeed + nextForwardX * lateralSpeed;
  car.speed = forwardSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Where the car is against the track, and the wall beyond the road's edge.
  const near = racingTrackNearest(track, car.x, car.y, car.nearest);
  car.nearest = near.index;
  car.distance = near.distance;
  car.lateral = near.lateral;
  car.offTrack = car.distance > ROAD_HALF + 6;
  const wallAt = ROAD_HALF + 26;
  if (car.distance > wallAt) {
    // Push the car back inside the wall and scrub its speed: a scrape, not a stop.
    const p = track.samples[near.index];
    const normal = track.normals[near.index];
    const over = car.distance - wallAt;
    const sign = near.lateral >= 0 ? 1 : -1;
    car.x -= normal[0] * sign * over;
    car.y -= normal[1] * sign * over;
    car.vx *= 0.55;
    car.vy *= 0.55;
    car.speed *= 0.55;
    car.nearest = racingTrackNearest(track, car.x, car.y, car.nearest).index;
  }
}
