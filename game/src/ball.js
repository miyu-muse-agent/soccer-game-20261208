// The ball: how it rolls, flies, leaves a trail, and changes feet.
// The ball is either glued to its owner's feet or flying free; a pass hands it
// to a teammate by naming them as the receiver, and a shot gives it height and
// a little curve so it rises over a defender and dips toward the goal.
import { BALL, GOAL, PITCH, PITCH_CENTRE, PLAYER } from './config.js';

/** A fresh ball, sitting on the centre spot. */
export function createBall() {
  return {
    x: PITCH_CENTRE.x,
    y: PITCH_CENTRE.y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    curve: 0,
    owner: null,
    receiver: null,
    lastKicker: null,
    trail: [],
    spin: 0,
  };
}

/** Put the ball back on the centre spot for a kickoff. */
export function resetBall(ball) {
  ball.x = PITCH_CENTRE.x;
  ball.y = PITCH_CENTRE.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.curve = 0;
  ball.owner = null;
  ball.receiver = null;
  ball.lastKicker = null;
  ball.trail.length = 0;
}

/** The centre of the goal `team` attacks. */
export function goalCentre(team) {
  return team === 'home'
    ? { x: PITCH.x + PITCH.width, y: PITCH_CENTRE.y }
    : { x: PITCH.x, y: PITCH_CENTRE.y };
}

/** Hit the ball from its owner toward a point, at `speed`, with optional lift. */
function strike(ball, fromX, fromY, toX, toY, speed, rise) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.receiver = null;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = rise;
  ball.curve = 0;
  ball.x = fromX + (dx / len) * (PLAYER.radius + BALL.radius + 2);
  ball.y = fromY + (dy / len) * (PLAYER.radius + BALL.radius + 2);
}

/**
 * Pass the ball to a teammate. The ball eases toward where they will be, not
 * where they stand, so a moving teammate can run onto it.
 */
export function passBall(ball, passer, receiver) {
  const lead = 0.22;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  ball.receiver = receiver;
  ball.lastKicker = passer;
  strike(ball, passer.x, passer.y, tx, ty, BALL.passSpeed, 0);
}

/**
 * Shoot at the goal `team` attacks. The aim point wanders a little inside the
 * mouth, the ball rises, and a sideways curve bends it toward the far post.
 */
export function shootBall(ball, shooter, team, rng, aimY = null) {
  const goal = goalCentre(team);
  const spread = (rng() - 0.5) * 150;
  const ty = aimY === null ? goal.y + spread : aimY;
  ball.receiver = null;
  ball.lastKicker = shooter;
  strike(ball, shooter.x, shooter.y, goal.x, ty, BALL.shotSpeed, BALL.shotRise);
  // Bend the shot sideways a little, so it curls toward one post or the other.
  ball.curve = (rng() - 0.5) * 220;
}

/** A loose ball is free for anyone to win when it slows down near their feet. */
export function looseBall(ball) {
  return ball.owner === null;
}

/**
 * Advance the ball one step. A ball at its owner's feet follows them; a free
 * ball rolls, slows, rises and falls, and bounces off the lines except through
 * an open goal mouth, where the match module reads the goal.
 */
export function updateBall(ball, dt) {
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.angle) * (PLAYER.radius + 2);
    ball.y = o.y + Math.sin(o.angle) * (PLAYER.radius + 2);
    ball.z = 0;
    ball.vx = o.vx;
    ball.vy = o.vy;
    ball.vz = 0;
  } else {
    // The curve bends a shot sideways and fades as the ball slows.
    if (ball.curve !== 0) {
      const speed = Math.hypot(ball.vx, ball.vy) || 1;
      const px = -ball.vy / speed;
      const py = ball.vx / speed;
      ball.vx += px * ball.curve * dt;
      ball.vy += py * ball.curve * dt;
      ball.curve *= Math.max(0, 1 - 1.6 * dt);
    }
    const drag = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // Height: the ball rises, gravity pulls it back down, and it lands softly.
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= 520 * dt;
      ball.z += ball.vz * dt;
      if (ball.z < 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    // Bounce off the touchlines and off the goal line outside the mouth.
    const inMouth = Math.abs(ball.y - PITCH_CENTRE.y) < GOAL.mouth / 2;
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    } else if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    if (!inMouth || ball.z > GOAL.crossbar) {
      if (ball.x < PITCH.x + BALL.radius) {
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.55;
      } else if (ball.x > PITCH.x + PITCH.width - BALL.radius) {
        ball.x = PITCH.x + PITCH.width - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      }
    }
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  // Remember where the ball has been, so the renderer can draw its trail.
  ball.trail.unshift({ x: ball.x, y: ball.y - ball.z, z: ball.z });
  if (ball.trail.length > BALL.trailLength) ball.trail.pop();
}

/** How fast the ball is travelling across the pitch right now. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
