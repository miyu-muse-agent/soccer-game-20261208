// The crowd: two stands of tiny fans above and below the pitch, drawn on canvas.
// They bob gently all match, and jump and cheer when a goal goes in.
import { mulberry32 } from './players.js';

const STAND_TOP = { y: 6, height: 68 };
const STAND_BOTTOM = { y: 648, height: 66 };

// One fan: a seat in the stand, a shirt colour, and a phase for their bounce.
function buildCrowd(seed) {
  const rng = mulberry32(seed);
  const palette = ['#e84a4a', '#f2c14e', '#4e9af2', '#f2f2f2', '#7ed07e', '#e89ac0', '#f28c4e', '#9a6ee8'];
  const fans = [];
  for (const stand of [STAND_TOP, STAND_BOTTOM]) {
    for (let row = 0; row < 3; row += 1) {
      for (let x = 16; x < 1264; x += 15) {
        fans.push({
          x: x + (rng() - 0.5) * 6,
          y: stand.y + 12 + row * 20,
          color: palette[Math.floor(rng() * palette.length)],
          phase: rng() * Math.PI * 2,
          size: 4.5 + rng() * 2,
        });
      }
    }
  }
  return fans;
}

let fans = null;

/** Draw the stands and every fan. `excite` runs 0 (calm) to 1 (a goal just went in). */
export function drawCrowd(ctx, time, excite) {
  if (!fans) fans = buildCrowd(20261208);
  // Stand boards: dark boards behind the fans, with a pale front edge.
  for (const stand of [STAND_TOP, STAND_BOTTOM]) {
    ctx.fillStyle = '#1d2b3a';
    ctx.fillRect(0, stand.y - 6, 1280, stand.height + 6);
    ctx.fillStyle = '#31465e';
    ctx.fillRect(0, stand.y + stand.height - 4, 1280, 4);
  }
  for (const fan of fans) {
    // A goal makes the whole stand jump; otherwise fans bob almost still.
    const jump = excite * Math.abs(Math.sin(time * 9 + fan.phase)) * 9;
    const bob = Math.sin(time * 1.6 + fan.phase) * 1.2;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump - bob, fan.size, 0, Math.PI * 2);
    ctx.fill();
    // A little body under the head.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(fan.x - fan.size, fan.y + fan.size * 0.4 - jump - bob, fan.size * 2, fan.size * 1.4);
  }
}
