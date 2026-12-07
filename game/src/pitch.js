// The pitch: mowing stripes, white markings and the two goals, drawn on canvas.
// Nothing here moves; it is the stage the players and the ball play on.
import { GOAL, PITCH, PITCH_CENTRE } from './config.js';

const LINE = '#f4f8f2';
const STRIPE_A = '#3f9e4d';
const STRIPE_B = '#379146';
const SURROUND = '#2c6e35';

/** Paint the grass, the stripes and every white line of the pitch. */
export function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  // The darker grass around the pitch, then the pitch itself.
  ctx.fillStyle = SURROUND;
  ctx.fillRect(0, 0, 1280, 720);
  // Mowing stripes run along the length of the pitch.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? STRIPE_A : STRIPE_B;
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  ctx.strokeStyle = LINE;
  ctx.fillStyle = LINE;
  ctx.lineWidth = 3;

  // Boundary.
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle with its spot.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTRE.x, y);
  ctx.lineTo(PITCH_CENTRE.x, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE.x, PITCH_CENTRE.y, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE.x, PITCH_CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const edge = left ? x : x + width;
    const dir = left ? 1 : -1;
    // Penalty box: 150 deep, 380 wide.
    ctx.strokeRect(left ? x : x + width - 150, PITCH_CENTRE.y - 190, 150, 380);
    // Six-yard box: 60 deep, 220 wide.
    ctx.strokeRect(left ? x : x + width - 60, PITCH_CENTRE.y - 110, 60, 220);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(edge + dir * 108, PITCH_CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // The arc outside the penalty box.
    ctx.beginPath();
    ctx.arc(edge + dir * 108, PITCH_CENTRE.y, 78, left ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, left ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    // Corner arcs: a quarter circle tucked into each corner.
    const corners = [
      { cx: x, cy: y, a0: 0, a1: Math.PI / 2 },
      { cx: x, cy: y + height, a0: -Math.PI / 2, a1: 0 },
      { cx: x + width, cy: y, a0: Math.PI / 2, a1: Math.PI },
      { cx: x + width, cy: y + height, a0: Math.PI, a1: Math.PI * 1.5 },
    ];
    for (const c of corners) {
      ctx.beginPath();
      ctx.arc(c.cx, c.cy, 18, c.a0, c.a1);
      ctx.stroke();
    }
  }
}

/** Draw both goals: white posts and a net that sticks out behind the line. */
export function drawGoals(ctx) {
  const { x, y, width, height } = PITCH;
  const top = PITCH_CENTRE.y - GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const left = side === 0;
    const lineX = left ? x : x + width;
    const netX = left ? lineX - GOAL.depth : lineX;
    // Net: pale mesh with a grid.
    ctx.fillStyle = 'rgba(240, 244, 240, 0.28)';
    ctx.fillRect(netX, top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1;
    for (let gy = top; gy <= top + GOAL.mouth; gy += 14) {
      ctx.beginPath();
      ctx.moveTo(netX, gy);
      ctx.lineTo(netX + GOAL.depth, gy);
      ctx.stroke();
    }
    for (let gx = netX; gx <= netX + GOAL.depth; gx += 12) {
      ctx.beginPath();
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, top + GOAL.mouth);
      ctx.stroke();
    }
    // Posts and crossbar, bright white and thick enough to read at a glance.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(lineX, top);
    ctx.lineTo(lineX, top + GOAL.mouth);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(netX, top);
    ctx.lineTo(netX + GOAL.depth, top);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(netX, top + GOAL.mouth);
    ctx.lineTo(netX + GOAL.depth, top + GOAL.mouth);
    ctx.stroke();
    void y;
    void height;
  }
}
