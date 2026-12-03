// The painter: the Ember Ridge circuit, its kerbs and finish line, the four
// cars and the dust they kick up. The camera follows the player's car and
// pulls back a little as speed rises, so speed reads in the frame.
import { CAR, PALETTE, WORLD } from './racing-config.js';

/** Pre-rendered grass: soft patches so the infield is not a flat fill. */
function makeGrassPattern(random) {
  const off = document.createElement('canvas');
  off.width = 480;
  off.height = 480;
  const g = off.getContext('2d');
  g.fillStyle = PALETTE.grass;
  g.fillRect(0, 0, 480, 480);
  for (let i = 0; i < 260; i += 1) {
    g.fillStyle = random.next() < 0.5 ? PALETTE.grassDark : PALETTE.grassLight;
    g.globalAlpha = 0.25 + random.next() * 0.3;
    const r = 8 + random.next() * 26;
    const cx = random.next() * 480;
    const cy = random.next() * 480;
    // Draw each patch four times, wrapped at the tile's edges, so the
    // pattern tiles seamlessly and no grid shows.
    for (const ox of [0, -480]) {
      for (const oy of [0, -480]) {
        g.beginPath();
        g.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  g.globalAlpha = 1;
  return off;
}

/** A chequered finish-line tile, drawn across the road at the start. */
function drawFinishLine(ctx, track) {
  const p = track.samples[0];
  const t = track.tangents[0];
  const n = track.normals[0];
  const half = track.half;
  const rows = 2;
  const cols = 8;
  const cellW = (half * 2) / cols;
  const cellH = 9;
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(Math.atan2(t[1], t[0]));
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f2e8' : '#151515';
      ctx.fillRect(-half + c * cellW, -cellH + r * cellH, cellW + 0.5, cellH + 0.5);
    }
  }
  ctx.restore();
}

/** The racing renderer: camera, world, cars, dust. */
export function createRacingRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  const grass = makeGrassPattern(random);
  const grassPattern = ctx.createPattern(grass, 'repeat');
  const dust = [];

  /** Kick up a dust puff behind a car that is drifting or off the road. */
  function addDust(x, y, big) {
    if (dust.length > 90) dust.shift();
    dust.push({ x, y, r: big ? 9 : 5, life: 0.7, max: 0.7 });
  }

  function drawTrack(ctx2, track, view) {
    const n = track.n;
    // Asphalt ribbon, drawn as a thick polyline through the centreline.
    ctx2.lineJoin = 'round';
    ctx2.lineCap = 'round';
    ctx2.strokeStyle = PALETTE.asphaltEdge;
    ctx2.lineWidth = track.half * 2 + 14;
    ctx2.beginPath();
    ctx2.moveTo(track.samples[0][0], track.samples[0][1]);
    for (let i = 1; i <= n; i += 1) ctx2.lineTo(track.samples[i % n][0], track.samples[i % n][1]);
    ctx2.closePath();
    ctx2.stroke();
    ctx2.strokeStyle = PALETTE.asphalt;
    ctx2.lineWidth = track.half * 2;
    ctx2.stroke();
    // Centre dashes, a short dash every few samples.
    ctx2.strokeStyle = PALETTE.centreDash;
    ctx2.lineWidth = 3;
    ctx2.setLineDash([26, 34]);
    ctx2.beginPath();
    ctx2.moveTo(track.samples[0][0], track.samples[0][1]);
    for (let i = 1; i <= n; i += 1) ctx2.lineTo(track.samples[i % n][0], track.samples[i % n][1]);
    ctx2.closePath();
    ctx2.stroke();
    ctx2.setLineDash([]);
    // Red-and-white kerbs where the road bends hard: short strips along the
    // outside edge of each sharp corner, alternating colour every few samples.
    for (let i = 0; i < n; i += 4) {
      if (track.curvature[i] < 0.022) continue;
      // The signed curvature says which way the road turns; the kerb sits
      // on the outside, the side the normal points away from.
      const side = track.signedCurvature[i] > 0 ? -1 : 1;
      const edge = track.half + 7;
      const p = track.samples[i];
      const q = track.samples[(i + 4) % n];
      const normal = track.normals[i];
      const normalQ = track.normals[(i + 4) % n];
      ctx2.strokeStyle = (Math.floor(i / 4) % 2 === 0) ? PALETTE.kerbRed : PALETTE.kerbWhite;
      ctx2.lineWidth = 11;
      ctx2.beginPath();
      ctx2.moveTo(p[0] + normal[0] * side * edge, p[1] + normal[1] * side * edge);
      ctx2.lineTo(q[0] + normalQ[0] * side * edge, q[1] + normalQ[1] * side * edge);
      ctx2.stroke();
    }
    // Edge lines, inside the asphalt.
    ctx2.strokeStyle = PALETTE.line;
    ctx2.lineWidth = 2.5;
    for (const side of [-1, 1]) {
      ctx2.beginPath();
      for (let i = 0; i <= n; i += 1) {
        const p = track.samples[i % n];
        const normal = track.normals[i % n];
        const x = p[0] + normal[0] * side * (track.half - 5);
        const y = p[1] + normal[1] * side * (track.half - 5);
        if (i === 0) ctx2.moveTo(x, y);
        else ctx2.lineTo(x, y);
      }
      ctx2.closePath();
      ctx2.stroke();
    }
    drawFinishLine(ctx2, track);
    void view;
  }

  /** One car, drawn top-down: body, nose stripe, cockpit, spoiler, number. */
  function drawCar(ctx2, car) {
    const { color, dark, number } = car.racer;
    ctx2.save();
    ctx2.translate(car.x, car.y);
    ctx2.rotate(car.angle);
    // Soft shadow under the car.
    ctx2.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx2.beginPath();
    ctx2.ellipse(2, 3, CAR.length / 2 + 2, CAR.width / 2 + 3, 0, 0, Math.PI * 2);
    ctx2.fill();
    // Body: a rounded rectangle with a tapered nose.
    ctx2.fillStyle = color;
    ctx2.beginPath();
    ctx2.moveTo(-CAR.length / 2, -CAR.width / 2 + 3);
    ctx2.lineTo(CAR.length / 2 - 10, -CAR.width / 2);
    ctx2.quadraticCurveTo(CAR.length / 2 + 2, 0, CAR.length / 2 - 10, CAR.width / 2);
    ctx2.lineTo(-CAR.length / 2, CAR.width / 2 - 3);
    ctx2.quadraticCurveTo(-CAR.length / 2 - 4, 0, -CAR.length / 2, -CAR.width / 2 + 3);
    ctx2.fill();
    // Nose stripe and cockpit.
    ctx2.fillStyle = dark;
    ctx2.fillRect(-2, -3, CAR.length / 2 - 2, 6);
    ctx2.fillStyle = '#10151c';
    ctx2.beginPath();
    ctx2.ellipse(-2, 0, 7, 5.5, 0, 0, Math.PI * 2);
    ctx2.fill();
    // Spoiler at the back.
    ctx2.fillStyle = dark;
    ctx2.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 1, 4, CAR.width + 2);
    // Number on the roof.
    ctx2.fillStyle = '#ffffff';
    ctx2.font = 'bold 11px system-ui, sans-serif';
    ctx2.textAlign = 'center';
    ctx2.textBaseline = 'middle';
    ctx2.fillText(String(number), -2, 0.5);
    ctx2.restore();
  }

  function drawDust(ctx2, dt) {
    for (let i = dust.length - 1; i >= 0; i -= 1) {
      const p = dust[i];
      p.life -= dt;
      if (p.life <= 0) {
        dust.splice(i, 1);
        continue;
      }
      const a = (p.life / p.max) * 0.5;
      ctx2.fillStyle = `rgba(210, 195, 160, ${a.toFixed(2)})`;
      ctx2.beginPath();
      ctx2.arc(p.x, p.y, p.r + (p.max - p.life) * 14, 0, Math.PI * 2);
      ctx2.fill();
    }
  }

  return {
    /** Paint the world and every car, centred on the player's car. */
    draw(state, screen) {
      const w = canvas.width;
      const h = canvas.height;
      const player = state.cars[0];
      const speedFactor = Math.min(1, Math.abs(player.speed) / 500);
      const zoom = 1 - speedFactor * 0.18;
      const camX = player.x - w / 2 / zoom;
      const camY = player.y - h / 2 / zoom;
      ctx.save();
      ctx.clearRect(0, 0, w, h);
      ctx.scale(zoom, zoom);
      ctx.translate(-camX, -camY);
      // Grass everywhere the camera can see.
      ctx.fillStyle = grassPattern;
      ctx.fillRect(camX - 40, camY - 40, w / zoom + 80, h / zoom + 80);
      // A sandy runoff ring just outside the road, drawn under the asphalt.
      drawTrack(ctx, state.track);
      // Dust, then cars (player last, on top).
      drawDust(ctx, state.dt);
      const order = [...state.cars].sort((a, b) => (a.racer.isPlayer ? 1 : 0) - (b.racer.isPlayer ? 1 : 0));
      for (const car of order) {
        if (car.drifting || car.offTrack) {
          const backX = car.x - Math.cos(car.angle) * (CAR.length / 2);
          const backY = car.y - Math.sin(car.angle) * (CAR.length / 2);
          addDust(backX, backY, car.offTrack);
        }
        drawCar(ctx, car);
      }
      ctx.restore();
      void screen;
      void WORLD;
    },
  };
}
