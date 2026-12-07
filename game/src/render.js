// The renderer: everything the eye sees, drawn on one canvas.
// Stands and crowd, the pitch, the players and the ball, the scoreboard and
// clock, the goal banner, and the title, pause and full-time screens.
import { PITCH_CENTRE, PLAYER, TEAMS } from './config.js';
import { drawCrowd } from './crowd.js';
import { drawGoals, drawPitch } from './pitch.js';
import { formatClock, PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE } from './match.js';

/** A soft drop shadow under a player or the ball. */
function shadow(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.55, r * 1.05, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** One player: a ring for the controlled shirt, a body, a number, a stamina bar. */
function drawPlayer(ctx, p, controlled) {
  shadow(ctx, p.x, p.y, PLAYER.radius);
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: shirt circle with a darker shorts half and a skin-tone head dot.
  ctx.fillStyle = p.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 5, PLAYER.radius * 0.82, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.angle) * 5, p.y + Math.sin(p.angle) * 5 - 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number, in the trim colour.
  ctx.fillStyle = p.trim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 1);
  // The controlled player's stamina bar, above their head.
  if (controlled) {
    const w = 44;
    const h = 6;
    const bx = p.x - w / 2;
    const by = p.y - PLAYER.radius - 16;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
    ctx.fillStyle = p.stamina > 25 ? '#7ed957' : '#f2b13c';
    ctx.fillRect(bx, by, w * (p.stamina / 100), h);
  }
}

/** The ball: a fading trail behind it, then the ball itself, lifted by its height. */
function drawBall(ctx, ball) {
  const trail = ball.trail;
  for (let i = trail.length - 1; i >= 1; i -= 1) {
    const step = trail[i];
    const fade = 1 - i / trail.length;
    ctx.fillStyle = `rgba(255, 255, 255, ${(fade * 0.35).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(step.x, step.y, 8 * fade + 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const lift = ball.z;
  const scale = 1 + lift / 320;
  shadow(ctx, ball.x, ball.y, 9 * scale);
  const bx = ball.x;
  const by = ball.y - lift;
  // White ball with black patches that spin as it rolls.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 9 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(bx, by, 3.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 6.5 * scale, by + Math.sin(a) * 6.5 * scale, 1.8 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The scoreboard across the top stand: names, score and the match clock. */
function drawScoreboard(ctx, state) {
  const cx = 640;
  const w = 430;
  const h = 52;
  const y = 14;
  ctx.fillStyle = 'rgba(10, 18, 26, 0.88)';
  roundRect(ctx, cx - w / 2, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - w / 2, y, w, h, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText(TEAMS.home.short, cx - 158, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${state.scoreHome}  -  ${state.scoreAway}`, cx - 8, y + h / 2 + 1);
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText(TEAMS.away.short, cx + 95, y + h / 2);

  // The clock, counting up to 3:00, in a pill of its own.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  roundRect(ctx, cx + 150, y + 8, 58, h - 16, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(formatClock(state.clock), cx + 179, y + h / 2 + 1);

  // The match name, small, on the left of the board, on a dark pill so the crowd behind it stays out of the way.
  ctx.fillStyle = 'rgba(10, 18, 26, 0.88)';
  roundRect(ctx, 14, y + 10, 118, h - 20, 8);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('HARBOR CUP', 26, y + h / 2);
}

/** A rounded rectangle path, filled or stroked by the caller. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/** The big banner: GOAL!, KICK OFF, and the like, swelling onto the pitch. */
function drawBanner(ctx, state, time) {
  const b = state.banner;
  if (!b) return;
  const elapsed = (b.max ?? 0) - b.t;
  const pop = Math.min(1, elapsed * 6 + 0.4);
  const scale = 0.7 + 0.3 * pop;
  ctx.save();
  ctx.translate(PITCH_CENTRE.x, PITCH_CENTRE.y - 40);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, b.t * 2 + 0.4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.strokeText(b.text, 0, 0);
  ctx.fillStyle = b.color;
  ctx.fillText(b.text, 0, 0);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeText(b.sub, 0, 66);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(b.sub, 0, 66);
  ctx.restore();
}

/** A dark veil over the pitch, for the screens that sit on top of the game. */
function veil(ctx, alpha) {
  ctx.fillStyle = `rgba(8, 14, 20, ${alpha})`;
  ctx.fillRect(0, 0, 1280, 720);
}

/** The title screen: the game's name, the two teams, and how to play. */
function drawTitle(ctx, state) {
  veil(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('HARBOR CUP SOCCER', 640, 150);
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d8';
  ctx.fillText('Three minutes. Two teams. One cup.', 640, 205);

  // The two teams, facing off.
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText(`Harbor Gulls`, 430, 275);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('vs', 640, 275);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText(`Mountain Foxes`, 850, 275);

  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e8f0e8';
  const lines = [
    'Move: WASD or arrow keys  •  Sprint: hold Shift (watch the green stamina bar)',
    'Pass: Space or J  •  Shoot: K  •  Or click: pass toward the cursor, Shift+click to shoot',
    'The ring marks your player — it switches to the teammate nearest the ball.',
    'Win the cup in 3 minutes. Press Enter or click to kick off.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 350 + i * 34));
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  const pulse = 0.65 + 0.35 * Math.sin(state.animTime * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('▶  PRESS ENTER OR CLICK TO KICK OFF  ◀', 640, 530);
  ctx.globalAlpha = 1;
}

/** The pause screen. */
function drawPause(ctx) {
  veil(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 330);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d8';
  ctx.fillText('Press P to carry on  •  Press R to start over', 640, 395);
}

/** The full-time screen: the final score and the invitation to play again. */
function drawFullTime(ctx, state) {
  veil(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 200);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText(TEAMS.home.short, 430, 300);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${state.scoreHome}  -  ${state.scoreAway}`, 640, 300);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText(TEAMS.away.short, 850, 300);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillStyle = '#e8f0e8';
  let verdict = "A draw — the cup is shared today.";
  if (state.scoreHome > state.scoreAway) verdict = 'Harbor Gulls lift the cup!';
  if (state.scoreAway > state.scoreHome) verdict = 'Mountain Foxes lift the cup!';
  ctx.fillText(verdict, 640, 375);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('Press R to play again', 640, 450);
}

/** The aim hint: a faint dotted line from your player toward the mouse. */
function drawAim(ctx, state, input) {
  const me = state.players[state.controlled];
  if (!me || state.phase !== PHASE_PLAY) return;
  if (!input || !input.mouseFresh) return;
  const dx = input.mouseX - me.x;
  const dy = input.mouseY - me.y;
  const len = Math.hypot(dx, dy);
  if (len < 40 || len > 560) return;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 10]);
  ctx.beginPath();
  ctx.moveTo(me.x, me.y);
  ctx.lineTo(me.x + (dx / len) * Math.min(len, 190), me.y + (dy / len) * Math.min(len, 190));
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Draw one frame of the game. `time` is the wall-clock seconds for animation. */
export function drawGame(ctx, state, time, input) {
  state.animTime = time;
  drawPitch(ctx);
  drawCrowd(ctx, time, state.crowdExcite);
  drawGoals(ctx);
  drawAim(ctx, state, input);
  // Players furthest up the pitch draw first, so nearer ones overlap them.
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, p, state.players[state.controlled] === p && state.phase === PHASE_PLAY);
  drawBall(ctx, state.ball);
  drawScoreboard(ctx, state);
  // The full-time screen speaks for itself; other banners swell over the pitch.
  if (state.phase !== PHASE_FULLTIME && (state.phase === PHASE_GOAL || state.banner)) drawBanner(ctx, state, time);
  if (state.phase === PHASE_TITLE) drawTitle(ctx, state);
  else if (state.phase === PHASE_FULLTIME) drawFullTime(ctx, state);
  if (state.paused) drawPause(ctx);
}
