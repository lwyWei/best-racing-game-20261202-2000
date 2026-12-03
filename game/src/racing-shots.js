// The screenshot scenes behind ?shot=title|race|finish. Each one plays the
// real rules forward from a fresh race for a fixed time, steered by a simple
// autopilot that follows the racing line and brakes for corners, so the
// frame is what a real race looks like and the same seed always gives the
// same frame.
import { SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE } from './racing-hud.js';
import { STEP } from './racing-config.js';
import { racingCarStep } from './racing-car.js';
import { racingAiDrive } from './racing-ai.js';
import { racingLapsUpdate, racingPositions } from './racing-laps.js';

const RACE_SECONDS = 30;
const FINISH_LIMIT_SECONDS = 600;

/**
 * Drive the player's car like a decent driver: follow the racing line and
 * brake for the corner ahead. The finish shot runs it a touch faster than
 * the rivals, so the player wins the race it shows.
 */
function autopilot(ai, car, track, dt, time, skill) {
  return racingAiDrive({ ...ai, skill }, car, track, dt, time);
}

/**
 * Step a whole race forward by dt, for the player and the rivals, and keep
 * the lap books. Returns 'finish' once the race is over: the player has
 * finished and every rival has too, or the wait past the player's finish
 * has run out.
 */
function stepRace(world, dt) {
  const { track, cars, ais, lapsList, state } = world;
  state.time += dt;
  for (let i = 0; i < cars.length; i += 1) {
    const car = cars[i];
    let input;
    if (car.racer.isPlayer) {
      input = state.finishing
        ? { steer: 0, throttle: 0, brake: 0.5 }
        : autopilot(ais[i], car, track, dt, state.time, world.playerSkill);
    } else input = racingAiDrive(ais[i], car, track, dt, state.time);
    racingCarStep(car, input, dt, track);
    const event = racingLapsUpdate(lapsList[i], car.nearest, track, state.time);
    if (event === 'finish' && car.racer.isPlayer) {
      state.finishing = true;
      state.playerFinishedAt = state.time;
      state.message = 'FINISH!';
    }
    if (event === 'lap' && car.racer.isPlayer) state.message = `LAP ${lapsList[i].lap}`;
  }
  state.position = racingPositions(cars, lapsList).findIndex((o) => o.car.racer.isPlayer) + 1;
  if (state.message && state.time > state.messageUntil) state.message = null;
  if (state.finishing) {
    const allDone = lapsList.every((laps) => laps.finished);
    const waitedOut = state.time - state.playerFinishedAt > 25;
    if (allDone || waitedOut) return 'finish';
  }
  return null;
}

/**
 * Set `world` to the named scene (title, race or finish; any other name is
 * title) and return the screen to draw over it.
 */
export function stageRacingShot(name, world) {
  world.reset();
  if (name !== 'race' && name !== 'finish') {
    return { screen: SCREEN_TITLE };
  }
  const limit = name === 'finish' ? FINISH_LIMIT_SECONDS : RACE_SECONDS;
  world.playerSkill = name === 'finish' ? 1.06 : 1.0;
  let over = false;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (stepRace(world, STEP) === 'finish') {
      over = true;
      break;
    }
  }
  if (over) {
    world.buildResults();
    return { screen: SCREEN_FINISH };
  }
  world.state.message = null;
  return { screen: SCREEN_RACE };
}
