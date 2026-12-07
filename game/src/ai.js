// The brains: how every player who is not under human control moves.
// Teammates drift into space, opponents press the ball carrier and tackle,
// the goalkeeper guards the line and dives at shots, and the away ball carrier
// dribbles, passes under pressure and shoots when it is in range. The same
// steering also drives the autopilot that stages the screenshot scenes.
import { GOAL, PITCH, PITCH_CENTRE, PLAYER } from './config.js';
import { ballSpeed, goalCentre } from './ball.js';
import { distance, nearestOutfield, nearestPlayer, steerPlayer } from './players.js';

/** Where a player should stand when the ball is elsewhere: their kickoff spot, pulled toward the ball. */
function formationSpot(p, ball) {
  const ballFx = (ball.x - PITCH.x) / PITCH.width;
  const ballFy = (ball.y - PITCH.y) / PITCH.height;
  const fx = p.homeFx + (ballFx - 0.5) * 0.34;
  const fy = p.homeFy + (ballFy - 0.5) * 0.3;
  return {
    x: PITCH.x + Math.min(0.94, Math.max(0.06, fx)) * PITCH.width,
    y: PITCH.y + Math.min(0.92, Math.max(0.08, fy)) * PITCH.height,
  };
}

/** Walk toward a point, at a fraction of full speed when asked. */
function walkTo(p, target, dt, pace = 1) {
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) {
    steerPlayer(p, 0, 0, dt, false);
    return;
  }
  steerPlayer(p, dx / len, dy / len, dt, false, pace);
}

/**
 * Pick the best teammate to pass to. The aim direction matters most, then
 * moving the ball forward, then how open the teammate is.
 */
export function choosePassTarget(state, passer, aimX, aimY) {
  const aimLen = Math.hypot(aimX - passer.x, aimY - passer.y) || 1;
  const aimDx = (aimX - passer.x) / aimLen;
  const aimDy = (aimY - passer.y) / aimLen;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const len = Math.hypot(dx, dy);
    if (len < 20 || len > 620) continue;
    const align = (dx / len) * aimDx + (dy / len) * aimDy;
    const forward = ((mate.x - passer.x) * passer.attack) / PITCH.width;
    let nearestFoe = Infinity;
    for (const foe of state.players) {
      if (foe.team === passer.team) continue;
      nearestFoe = Math.min(nearestFoe, distance(mate, foe));
    }
    const openness = Math.min(nearestFoe, 220) / 220;
    const score = align * 1.4 + forward * 0.9 + openness * 0.8 - len / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** The goalkeeper: hold the line between the ball and the goal, dive at shots. */
function moveKeeper(p, state, dt) {
  const ball = state.ball;
  const ownLine = p.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
  const inward = p.team === 'home' ? 1 : -1;
  const guardX = ownLine + inward * 30;
  // Stand on the line between the ball and the middle of the goal.
  const pull = 0.42;
  let guardY = PITCH_CENTRE.y + (ball.y - PITCH_CENTRE.y) * pull;
  guardY = Math.min(PITCH_CENTRE.y + GOAL.mouth / 2 - 12, Math.max(PITCH_CENTRE.y - GOAL.mouth / 2 + 12, guardY));

  // A fast ball heading for this goal: dive for where it will cross the line.
  const ballComing = ball.owner === null && ballSpeed(ball) > 420;
  const towardGoal = ballComing && ((p.team === 'home' && ball.vx < 0) || (p.team === 'away' && ball.vx > 0));
  if (towardGoal) {
    const timeToLine = Math.abs((ownLine - ball.x) / (ball.vx || 1));
    const crossY = ball.y + ball.vy * timeToLine;
    if (Math.abs(crossY - PITCH_CENTRE.y) < GOAL.mouth / 2 + 40 && timeToLine < 0.8) {
      walkTo(p, { x: guardX, y: Math.min(PITCH_CENTRE.y + 95, Math.max(PITCH_CENTRE.y - 95, crossY)) }, dt, 1.3);
      return;
    }
  }
  walkTo(p, { x: guardX, y: guardY }, dt, 1);
}

/** Try to win the ball off the carrier when close enough to reach it. */
function tryTackle(p, state, dt) {
  const ball = state.ball;
  if (!ball.owner || ball.owner.team === p.team) return;
  p.tackleCooldown -= dt;
  if (p.tackleCooldown > 0) return;
  if (distance(p, ball.owner) > PLAYER.tackleRange + 6) return;
  p.tackleCooldown = PLAYER.tackleCooldown;
  // A tackle usually wins the ball cleanly; sometimes it just knocks it loose.
  if (state.rng() < 0.72) {
    ball.owner = p;
    ball.receiver = null;
    ball.vx = p.vx;
    ball.vy = p.vy;
  } else {
    ball.owner = null;
    ball.vx = (state.rng() - 0.5) * 320;
    ball.vy = (state.rng() - 0.5) * 320;
    ball.receiver = null;
  }
}

/** Steer the away ball carrier: dribble at goal, pass when pressed, shoot in range. */
function driveAwayCarrier(p, state, dt) {
  const ball = state.ball;
  const goal = goalCentre('away');
  const distGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
  let presser = null;
  let pressDist = Infinity;
  for (const foe of state.players) {
    if (foe.team !== 'away') continue;
    const d = distance(p, foe);
    if (d < pressDist) {
      pressDist = d;
      presser = foe;
    }
  }
  if (distGoal < 280 && state.rng() < 1.4 * dt) {
    state.queueShoot = p;
    return;
  }
  if (presser && pressDist < 42 && state.rng() < 2.6 * dt) {
    const target = choosePassTarget(state, p, goal.x, goal.y);
    if (target) {
      state.queuePass = { passer: p, target };
      return;
    }
  }
  // Dribble toward goal, drifting toward the middle of the pitch.
  const dx = goal.x - p.x;
  const dy = (PITCH_CENTRE.y - p.y) * 0.25 + (goal.y - p.y) * 0.75;
  const len = Math.hypot(dx, dy) || 1;
  steerPlayer(p, dx / len, dy / len, dt, distGoal > 200 && p.stamina > 40);
}

/** Move every player the human is not steering, for one step. */
export function updateAI(state, dt) {
  const ball = state.ball;
  const controlled = state.players[state.controlled];
  const chaserHome = nearestOutfield(state.players, 'home', ball.x, ball.y);
  const chaserAway = nearestOutfield(state.players, 'away', ball.x, ball.y);

  // The two closest opponents to the carrier press; the rest hold their shape.
  const carrier = ball.owner;
  const pressers = [];
  if (carrier) {
    const foes = state.players
      .filter((p) => p.team !== carrier.team && p.role !== 'gk')
      .sort((a, b) => distance(a, carrier) - distance(b, carrier));
    pressers.push(...foes.slice(0, 2));
  }

  for (const p of state.players) {
    if (p === controlled && p.team === 'home') continue;
    p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    if (p.role === 'gk') {
      moveKeeper(p, state, dt);
      continue;
    }
    if (ball.owner === p) {
      if (p.team === 'away') driveAwayCarrier(p, state, dt);
      // A goalkeeper who has caught the ball plays it out to a teammate.
      if (p.role === 'gk' && state.rng() < 3 * dt) {
        const target = choosePassTarget(state, p, PITCH_CENTRE.x, PITCH_CENTRE.y);
        if (target) state.queuePass = { passer: p, target };
      }
      continue;
    }
    if (ball.owner && ball.owner.team !== p.team) {
      tryTackle(p, state, dt);
    }
    if (ball.owner === null) {
      // A loose ball: the nearest outfield player on each side chases it.
      if ((p.team === 'home' && p === chaserHome) || (p.team === 'away' && p === chaserAway)) {
        const lead = 0.18;
        walkTo(p, { x: ball.x + ball.vx * lead, y: ball.y + ball.vy * lead }, dt, 1.35);
        continue;
      }
    } else if (pressers.includes(p)) {
      // Press the carrier, running straight at them to win the ball back.
      walkTo(p, { x: carrier.x, y: carrier.y }, dt, 1.25);
      continue;
    }
    // Otherwise hold the team's shape, drifting into space near the ball.
    walkTo(p, formationSpot(p, ball), dt, 0.8);
  }
}

/**
 * The autopilot: what a decent player does with the controlled shirt, used to
 * stage the screenshot scenes and to play the end scene through to full time.
 * Returns a control shaped like the human input: a move direction, pass, shoot
 * and sprint flags, and where the mouse would be pointing.
 */
export function autopilotInput(state) {
  const ball = state.ball;
  const me = state.players[state.controlled];
  if (!me) return { dx: 0, dy: 0, pass: false, shoot: false, sprint: false, aimX: 640, aimY: 360, aimFresh: false, click: null };
  const goal = goalCentre('home');
  const distGoal = Math.hypot(goal.x - me.x, goal.y - me.y);

  if (ball.owner === me) {
    if (distGoal < 260) return { dx: 0, dy: 0, pass: false, shoot: true, sprint: false, aimX: goal.x, aimY: goal.y, aimFresh: true, click: null };
    let pressDist = Infinity;
    for (const foe of state.players) {
      if (foe.team !== 'home') pressDist = Math.min(pressDist, distance(me, foe));
    }
    if (pressDist < 44) return { dx: 0, dy: 0, pass: true, shoot: false, sprint: false, aimX: goal.x, aimY: goal.y, aimFresh: true, click: null };
    const dx = goal.x - me.x;
    const dy = (PITCH_CENTRE.y - me.y) * 0.3 + (goal.y - me.y) * 0.7;
    const len = Math.hypot(dx, dy) || 1;
    return { dx: dx / len, dy: dy / len, pass: false, shoot: false, sprint: distGoal > 260 && me.stamina > 40, aimX: goal.x, aimY: goal.y, aimFresh: true, click: null };
  }
  // Chase the ball, cutting across to where it is heading.
  const lead = 0.22;
  const tx = ball.x + ball.vx * lead - me.x;
  const ty = ball.y + ball.vy * lead - me.y;
  const len = Math.hypot(tx, ty) || 1;
  const far = len > 260;
  return { dx: tx / len, dy: ty / len, pass: false, shoot: false, sprint: far && me.stamina > 40, aimX: ball.x, aimY: ball.y, aimFresh: false, click: null };
}
