// The interface that stays off the road: the HUD (lap, speed, position,
// time, minimap, controls help), the countdown lights, the title screen and
// the finish screen with its results table.
import { FONT, PALETTE, RACE_LAPS, SPEED_KMH } from './racing-config.js';
import { racingFormatTime } from './racing-laps.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_FINISH = 'finish';

/** Ordinal words for the position readout: 1st, 2nd, 3rd, 4th. */
export function racingOrdinal(n) {
  return ['1st', '2nd', '3rd', '4th'][n - 1] || `${n}th`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

/** The little track map in the HUD's corner, with a dot per car. */
function drawMinimap(ctx, track, cars, x, y, size) {
  const scale = size / 2400;
  const oy = y + (size * (1600 / 2400) - size) / 2;
  ctx.save();
  ctx.translate(x, oy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = 'rgba(244, 241, 230, 0.85)';
  ctx.lineWidth = 26;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(track.samples[0][0], track.samples[0][1]);
  for (let i = 1; i <= track.n; i += 1) ctx.lineTo(track.samples[i % track.n][0], track.samples[i % track.n][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#f5f2e8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(track.samples[0][0], track.samples[0][1]);
  ctx.lineTo(track.samples[1][0], track.samples[1][1]);
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.racer.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(car.x, car.y, car.racer.isPlayer ? 26 : 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** The racing HUD: lap, speed, position, time and the track map. */
export function drawRacingHud(ctx, w, h, state) {
  const player = state.cars[0];
  const laps = state.laps[0];
  const position = state.position;
  // Top-left: lap and position.
  panel(ctx, 16, 14, 218, 92);
  text(ctx, `LAP ${Math.min(laps.lap, RACE_LAPS)}/${RACE_LAPS}`, 30, 48, 26, PALETTE.text, 'left', 'bold');
  text(ctx, `${racingOrdinal(position)} / ${state.cars.length}`, 30, 82, 20, PALETTE.gold, 'left', 'bold');
  text(ctx, laps.finished ? 'FINISHED' : `BEST ${racingFormatTime(laps.bestLap)}`, 150, 82, 14, PALETTE.muted);
  // Top-right: the race clock on top, the big speed readout below it.
  panel(ctx, w - 234, 14, 218, 92);
  text(ctx, 'RACE TIME', w - 218, 38, 11, PALETTE.muted, 'left');
  text(ctx, racingFormatTime(state.time), w - 30, 38, 18, PALETTE.text, 'right', 'bold');
  text(ctx, `${Math.round(Math.abs(player.speed) * SPEED_KMH)}`, w - 128, 84, 42, PALETTE.text, 'center', 'bold');
  text(ctx, 'km/h', w - 30, 84, 13, PALETTE.muted, 'right');
  // Bottom-right: the track map.
  drawMinimap(ctx, state.track, state.cars, w - 196, h - 176, 180);
  text(ctx, 'EMBER RIDGE', w - 106, h - 12, 12, PALETTE.muted, 'center', 'bold');
  // Bottom-left: controls help, and the message line above it.
  text(ctx, 'WASD / arrows drive · Space brake · mouse: hold to go, steer to pointer · P pause · M mute · R restart', 16, h - 16, 13, PALETTE.muted);
  if (state.message) {
    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8;
    ctx.fillText(state.message, w / 2, 150);
    ctx.shadowBlur = 0;
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(8, 12, 9, 0.55)';
    ctx.fillRect(0, 0, w, h);
    text(ctx, 'PAUSED', w / 2, h / 2 - 8, 46, PALETTE.text, 'center', 'bold');
    text(ctx, 'Press P or click Resume to carry on', w / 2, h / 2 + 30, 16, PALETTE.muted, 'center');
  }
}

/** The three countdown lights, then the green light. */
export function drawRacingCountdown(ctx, w, h, remaining) {
  const lights = 3;
  const lit = remaining > 2.2 ? 0 : remaining > 1.2 ? 1 : remaining > 0.2 ? 2 : 3;
  const cx = w / 2;
  const cy = 120;
  panel(ctx, cx - 108, cy - 34, 216, 68);
  for (let i = 0; i < lights; i += 1) {
    ctx.fillStyle = i < lit ? '#e5484d' : '#3a2a28';
    ctx.beginPath();
    ctx.arc(cx - 64 + i * 64, cy, 20, 0, Math.PI * 2);
    ctx.fill();
  }
  if (lit >= 3) {
    text(ctx, 'GO!', cx, cy + 96, 54, '#22c55e', 'center', 'bold');
  }
}

/** The title screen: the game's name, the track, the controls, the start. */
export function drawRacingTitle(ctx, w, h, best) {
  ctx.fillStyle = 'rgba(10, 16, 11, 0.72)';
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'EMBER RIDGE', w / 2, h / 2 - 132, 64, PALETTE.text, 'center', 'bold');
  text(ctx, 'GRAND PRIX', w / 2, h / 2 - 72, 64, PALETTE.gold, 'center', 'bold');
  text(ctx, 'Three laps of the Ember Ridge circuit against three rivals.', w / 2, h / 2 - 28, 19, PALETTE.text, 'center');
  text(ctx, 'Brake early for the hairpin, carry speed through the S-curves,', w / 2, h / 2 + 2, 16, PALETTE.muted, 'center');
  text(ctx, 'and mind the kerbs on the fast sweepers.', w / 2, h / 2 + 26, 16, PALETTE.muted, 'center');
  if (best) {
    text(ctx, `Best finish: ${racingOrdinal(best.position)} · ${racingFormatTime(best.time)} · best lap ${racingFormatTime(best.bestLap)}`, w / 2, h / 2 + 62, 15, PALETTE.gold, 'center');
  }
  // The start button.
  panel(ctx, w / 2 - 160, h / 2 + 92, 320, 56);
  text(ctx, 'CLICK OR PRESS ENTER TO RACE', w / 2, h / 2 + 128, 17, PALETTE.text, 'center', 'bold');
  text(ctx, 'WASD / arrows to drive · Space to brake · mouse: hold to go, steer to pointer', w / 2, h / 2 + 178, 14, PALETTE.muted, 'center');
  text(ctx, 'P pause · M mute · R restart', w / 2, h / 2 + 202, 14, PALETTE.muted, 'center');
}

/** The finish screen: the results table and the restart. */
export function drawRacingFinish(ctx, w, h, results) {
  ctx.fillStyle = 'rgba(10, 16, 11, 0.78)';
  ctx.fillRect(0, 0, w, h);
  const playerResult = results.find((r) => r.car.racer.isPlayer);
  text(ctx, playerResult && playerResult.place === 1 ? 'YOU WIN!' : 'RACE OVER', w / 2, 108, 52, PALETTE.gold, 'center', 'bold');
  text(ctx, `You finished ${racingOrdinal(playerResult ? playerResult.place : 4)} · ${racingFormatTime(playerResult ? playerResult.time : null)}`, w / 2, 148, 19, PALETTE.text, 'center');
  const tableW = 560;
  const tableX = w / 2 - tableW / 2;
  const tableY = 190;
  panel(ctx, tableX, tableY, tableW, 44 + results.length * 44);
  text(ctx, 'POS', tableX + 24, tableY + 30, 14, PALETTE.muted, 'left', 'bold');
  text(ctx, 'DRIVER', tableX + 90, tableY + 30, 14, PALETTE.muted, 'left', 'bold');
  text(ctx, 'TOTAL TIME', tableX + 330, tableY + 30, 14, PALETTE.muted, 'left', 'bold');
  text(ctx, 'BEST LAP', tableX + 470, tableY + 30, 14, PALETTE.muted, 'left', 'bold');
  results.forEach((r, i) => {
    const y = tableY + 30 + (i + 1) * 44;
    const color = r.car.racer.isPlayer ? PALETTE.gold : PALETTE.text;
    text(ctx, racingOrdinal(r.place), tableX + 24, y, 18, color, 'left', 'bold');
    text(ctx, `${r.car.racer.name}  #${r.car.racer.number}`, tableX + 90, y, 18, color, 'left', 'bold');
    // A rival that never reached the line shows its gap at the call, not a finish time.
    const timeText = r.finished ? racingFormatTime(r.time) : `+${(r.time - results[0].time).toFixed(1)}s`;
    text(ctx, timeText, tableX + 330, y, 18, color, 'left');
    text(ctx, racingFormatTime(r.bestLap), tableX + 470, y, 18, color, 'left');
  });
  panel(ctx, w / 2 - 160, tableY + 64 + results.length * 44, 320, 56);
  text(ctx, 'PRESS R OR CLICK TO RACE AGAIN', w / 2, tableY + 100 + results.length * 44, 17, PALETTE.text, 'center', 'bold');
}
