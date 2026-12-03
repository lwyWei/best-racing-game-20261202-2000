// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// countdown, race and finish.
//
// ?seed=N fixes the race. ?shot=title|race|finish (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, COUNTDOWN, RACERS, STEP } from './racing-config.js';
import { createRacingRandom } from './racing-random.js';
import { createRacingTrack } from './racing-track.js';
import { createRacingCar, racingCarStep } from './racing-car.js';
import { createRacingAi, racingAiDrive } from './racing-ai.js';
import { createRacingLaps, racingLapsUpdate, racingPositions } from './racing-laps.js';
import { createRacingRenderer } from './racing-render.js';
import {
  SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE,
  drawRacingCountdown, drawRacingFinish, drawRacingHud, drawRacingTitle,
} from './racing-hud.js';
import { createRacingSound } from './racing-sound.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createRacingInput } from './racing-input.js';
import { stageRacingShot } from './racing-shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = 1280;
canvas.height = 720;
const ctx = canvas.getContext('2d');

const track = createRacingTrack();
const random = createRacingRandom(seed);
const renderer = createRacingRenderer(canvas, createRacingRandom(seed ^ 0x9e3779b9));
const sound = createRacingSound();

/** The race's mutable state, rebuilt by reset(). */
const world = {
  track,
  cars: [],
  ais: [],
  lapsList: [],
  playerSkill: 1.0,
  state: null,
  reset() {
    const raceRandom = createRacingRandom(seed);
    this.cars = RACERS.map((racer, i) => createRacingCar(track, racer, i));
    this.ais = RACERS.map((racer) => createRacingAi(raceRandom, racer.skill));
    this.lapsList = RACERS.map(() => createRacingLaps());
    this.playerSkill = 1.0;
    this.state = {
      time: 0,
      position: RACERS.length,
      message: null,
      messageUntil: 0,
      paused: false,
      countdown: COUNTDOWN,
      results: null,
      finishing: false,
      playerFinishedAt: null,
      dt: STEP,
    };
  },
  /** One idle step for the title scene: nothing moves, the grid just sits. */
  idleStep() {},
  /** The results table, in race order, once the player's race is over. */
  buildResults() {
    const order = racingPositions(this.cars, this.lapsList);
    this.state.results = order.map((entry, i) => ({
      car: entry.car,
      place: i + 1,
      // A rival that never reached the line keeps the time it had when the
      // race was called, marked with a + so it reads as a gap, not a finish.
      time: entry.laps.finished ? entry.laps.finishTime : this.state.time,
      finished: entry.laps.finished,
      bestLap: entry.laps.bestLap,
    }));
  },
};
world.reset();

function readBest() {
  try {
    return JSON.parse(window.localStorage.getItem(BEST_KEY) ?? 'null');
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function setStatus(text) {
  status.textContent = text;
}

/** Step the race forward by dt: every car, every lap book, the clock. */
function stepRace(dt) {
  const state = world.state;
  state.time += dt;
  for (let i = 0; i < world.cars.length; i += 1) {
    const car = world.cars[i];
    let input;
    if (car.racer.isPlayer) input = currentDrive;
    else input = racingAiDrive(world.ais[i], car, track, dt, state.time);
    racingCarStep(car, input, dt, track);
    const event = racingLapsUpdate(world.lapsList[i], car.nearest, track, state.time);
    if (event === 'lap' && car.racer.isPlayer) {
      sound.lapChime();
      const laps = world.lapsList[i];
      state.message = laps.lap >= RACE_LAPS ? 'FINAL LAP' : `LAP ${laps.lap}`;
      state.messageUntil = state.time + 2.2;
    }
    if (event === 'finish' && car.racer.isPlayer) {
      state.message = 'FINISH!';
      state.messageUntil = state.time + 3;
      sound.finishFanfare();
      // The player's race is over, but the rivals keep driving until they
      // finish too (or the wait runs out), so the results table holds every
      // car's own time instead of the winner's.
      state.playerFinishedAt = state.time;
      state.finishing = true;
      setStatus(`You finished. The rivals are still racing to the line.`);
    }
  }
  state.position = racingPositions(world.cars, world.lapsList).findIndex((o) => o.car.racer.isPlayer) + 1;
  if (state.message && state.time > state.messageUntil) state.message = null;
  // Once the player has finished, end the race when every rival has
  // finished too, or when the wait past the player's finish runs out.
  if (state.finishing) {
    const allDone = world.lapsList.every((laps) => laps.finished);
    const waitedOut = state.time - state.playerFinishedAt > 25;
    if (allDone || waitedOut) {
      world.buildResults();
      const result = state.results.find((r) => r.car.racer.isPlayer);
      const best = readBest();
      if (!best || result.place < best.position || (result.place === best.position && result.time < best.time)) {
        saveBest({ position: result.place, time: result.time, bestLap: world.lapsList[0].bestLap });
      }
      screen = SCREEN_FINISH;
      setStatus(`Race over. You finished ${result.place} of ${world.cars.length}.`);
    }
  }
}

let screen = SCREEN_TITLE;
let best = readBest();
let currentDrive = { steer: 0, throttle: 0, brake: 0 };

const input = createRacingInput(canvas, {
  onGesture() {
    sound.unlock();
  },
  onAction(action) {
    sound.unlock();
    if (action === ACTION_MUTE) {
      sound.toggleMute();
      return;
    }
    if (action === ACTION_PAUSE && (screen === SCREEN_RACE || screen === SCREEN_COUNTDOWN)) {
      world.state.paused = !world.state.paused;
      return;
    }
    if (action === ACTION_RESTART && (screen === SCREEN_RACE || screen === SCREEN_FINISH || screen === SCREEN_COUNTDOWN)) {
      startRace();
      return;
    }
    if (action === ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startRace();
      else if (screen === SCREEN_FINISH) startRace();
      else if (screen === SCREEN_RACE && world.state.paused) world.state.paused = false;
    }
  },
});

function startRace() {
  world.reset();
  best = readBest();
  screen = SCREEN_COUNTDOWN;
  setStatus('Get ready. Three, two, one, go.');
}

/** Paint the world and the interface over it. */
function paint() {
  const state = world.state;
  // One view for the renderer and the HUD: the race clock and messages from
  // the state, the cars, the track and the lap books from the world.
  const view = {
    ...state,
    cars: world.cars,
    track: world.track,
    laps: world.lapsList,
    dt: STEP,
  };
  renderer.draw(view, screen);
  if (screen === SCREEN_TITLE) {
    drawRacingTitle(ctx, canvas.width, canvas.height, best);
  } else if (screen === SCREEN_COUNTDOWN) {
    drawRacingHud(ctx, canvas.width, canvas.height, view);
    drawRacingCountdown(ctx, canvas.width, canvas.height, state.countdown);
  } else if (screen === SCREEN_RACE) {
    drawRacingHud(ctx, canvas.width, canvas.height, view);
  } else if (screen === SCREEN_FINISH) {
    drawRacingHud(ctx, canvas.width, canvas.height, view);
    drawRacingFinish(ctx, canvas.width, canvas.height, state.results);
  }
}

function runShot(name) {
  const scene = stageRacingShot(name, world);
  screen = scene.screen;
  if (screen === SCREEN_RACE && world.lapsList[0].lap > 1) {
    world.state.message = `LAP ${world.lapsList[0].lap}`;
    world.state.messageUntil = 9999;
  }
  let painted = 0;
  function paintShot() {
    paint();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintShot);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let lastBeep = 4;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    input.consumePressed();
    if (screen === SCREEN_COUNTDOWN && !world.state.paused) {
      world.state.countdown -= elapsed;
      const whole = Math.ceil(world.state.countdown);
      if (whole < lastBeep && whole > 0) {
        sound.countdownBeep(false);
        lastBeep = whole;
      }
      if (world.state.countdown <= 0) {
        sound.countdownBeep(true);
        screen = SCREEN_RACE;
        world.state.time = 0;
        for (const laps of world.lapsList) {
          laps.lapStart = 0;
        }
        setStatus('Go! Race three laps of the Ember Ridge circuit.');
      }
    }
    if (screen === SCREEN_RACE && !world.state.paused) {
      currentDrive = world.state.finishing
        ? { steer: 0, throttle: 0, brake: 0.5 }
        : input.drive();
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepRace(STEP);
        accumulator -= STEP;
        if (screen !== SCREEN_RACE) break;
      }
      const player = world.cars[0];
      sound.engine(player.speed, player.drifting, player.offTrack);
    } else {
      sound.idle();
    }
    paint();
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
