// Boot and game loop: open the canvas, read the address for a screenshot scene,
// and run the match until the player leaves. The human plays with keyboard
// and mouse; the ?shot= scenes play themselves for the screenshots.
import { STEP, VIEW } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { drawGame } from './render.js';
import { createMatch, PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE, restartMatch, startMatch, updateMatch } from './match.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const state = createMatch(seed);
const input = new Input(canvas);
const sounds = new SoundBank();
let paused = false;
let time = 0;
let lastNow = performance.now();

// A screenshot scene: stage the match, draw it once, and hold the frame.
if (shotName) {
  stageShot(shotName, state);
  drawGame(ctx, state, 1.2, null);
  // Keep repainting the same frame, so the screenshot catches it either way.
  const repaint = () => {
    drawGame(ctx, state, 1.2, null);
    requestAnimationFrame(repaint);
  };
  requestAnimationFrame(repaint);
} else {
  requestAnimationFrame(frame);
}

/** One animation frame: read the controls, step the match, draw it. */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastNow) / 1000 || STEP);
  lastNow = now;
  time += dt;
  input.tick(dt);

  // Start, pause and restart, from the keyboard or a click.
  const clicked = input.clicks.length > 0;
  let started = false;
  if (state.phase === PHASE_TITLE && (input.hit('enter') || clicked)) {
    sounds.ensure();
    startMatch(state, sounds);
    // The click that kicked off must not also become a first pass.
    input.clicks.length = 0;
    started = true;
  } else if (state.phase === PHASE_FULLTIME && input.hit('r')) {
    sounds.ensure();
    restartMatch(state, sounds);
  } else if (input.hit('p') && (state.phase === PHASE_PLAY || state.paused)) {
    paused = !paused;
    state.paused = paused;
    sounds.blip();
  } else if (input.hit('r') && state.phase === PHASE_PLAY) {
    paused = false;
    state.paused = false;
    restartMatch(state, sounds);
  }

  if (!paused && !started && state.phase === PHASE_PLAY) {
    const move = input.moveDirection();
    const aim = input.mouseAim();
    const click = clicked ? input.clicks[0] : null;
    updateMatch(
      state,
      {
        dx: move.dx,
        dy: move.dy,
        pass: input.hit(' ', 'j'),
        shoot: input.hit('k'),
        sprint: input.down('shift'),
        aimX: aim.x,
        aimY: aim.y,
        aimFresh: aim.fresh,
        click,
      },
      dt,
      sounds,
    );
  } else if (!paused && (state.phase === 'goal' || state.phase === PHASE_FULLTIME)) {
    // The celebration and the full-time screen still tick forward.
    updateMatch(state, { dx: 0, dy: 0, pass: false, shoot: false, sprint: false, aimX: 640, aimY: 360, aimFresh: false, click: null }, dt, sounds);
  }

  const aim = input.mouseAim();
  drawGame(ctx, state, time, { mouseX: aim.x, mouseY: aim.y, mouseFresh: aim.fresh });
  input.endFrame();
}
