// The match: the clock, the score, kickoffs, goals and full time.
// One state object holds everything; update() advances it one step from a
// control (human or autopilot) and a sound bank, which may be silent.
import { GOAL, GOAL_PAUSE_SECONDS, MATCH_SECONDS, PITCH, PITCH_CENTRE, PLAYER, TEAMS } from './config.js';
import { ballSpeed, createBall, passBall, resetBall, shootBall, updateBall } from './ball.js';
import { choosePassTarget, updateAI } from './ai.js';
import { createTeams, idlePlayer, mulberry32, nearestOutfield, resetPositions, steerPlayer } from './players.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

/** A silent sound bank, used when the game runs without a user gesture. */
export const SILENT_SOUNDS = {
  whistle() {},
  kick() {},
  cheer() {},
  blip() {},
};

/** A fresh match: teams at kickoff, Harbor Gulls with the ball, clock at 0:00. */
export function createMatch(seed = 1) {
  const state = {
    seed,
    rng: mulberry32(seed),
    players: createTeams(),
    ball: createBall(),
    phase: PHASE_TITLE,
    phaseT: 0,
    clock: 0,
    scoreHome: 0,
    scoreAway: 0,
    controlled: 0,
    crowdExcite: 0,
    banner: null,
    kickoffTeam: 'home',
    queuePass: null,
    queueShoot: null,
    lastGoalTeam: null,
  };
  resetKickoff(state, 'home');
  return state;
}

/** Line everyone up and give the ball to `team`'s forward on the centre spot. */
export function resetKickoff(state, team) {
  resetPositions(state.players);
  resetBall(state.ball);
  const forward = state.players.find((p) => p.team === team && p.role === 'fw');
  if (forward) {
    forward.x = PITCH_CENTRE.x - forward.attack * 30;
    forward.y = PITCH_CENTRE.y;
    state.ball.owner = forward;
    state.ball.x = forward.x;
    state.ball.y = forward.y;
  }
  state.controlled = state.players.indexOf(nearestOutfield(state.players, 'home', state.ball.x, state.ball.y));
  state.kickoffTeam = team;
  state.queuePass = null;
  state.queueShoot = null;
}

/** The clock as the crowd sees it: 0:00 up to 3:00. */
export function formatClock(seconds) {
  const total = Math.min(MATCH_SECONDS, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** Show a big message across the pitch for a while. */
function showBanner(state, text, sub, color, seconds) {
  state.banner = { text, sub, color, t: seconds, max: seconds };
}

/** A goal has been scored by `team`: count it, celebrate, then kick off again. */
function awardGoal(state, team, sounds) {
  if (team === 'home') state.scoreHome += 1;
  else state.scoreAway += 1;
  state.lastGoalTeam = team;
  state.phase = PHASE_GOAL;
  state.phaseT = 0;
  state.crowdExcite = 1;
  showBanner(state, 'GOAL!', `${TEAMS[team].name} score`, TEAMS[team].shirt, GOAL_PAUSE_SECONDS);
  sounds.cheer();
  sounds.whistle();
}

/** The goalkeeper dives across the line: close enough, and the shot is saved. */
function keeperSaves(state, team) {
  const keeper = state.players.find((p) => p.team === team && p.role === 'gk');
  if (!keeper) return false;
  const ball = state.ball;
  return Math.hypot(keeper.x - ball.x, keeper.y - ball.y) < 55;
}

/** Check whether the ball has crossed a goal line inside the mouth. */
function checkGoal(state, sounds) {
  const ball = state.ball;
  if (ball.owner || ball.z > GOAL.crossbar) return;
  const inMouth = Math.abs(ball.y - PITCH_CENTRE.y) < GOAL.mouth / 2;
  if (!inMouth) return;
  if (ball.x > PITCH.x + PITCH.width + BALL_RADIUS_MARGIN) {
    if (keeperSaves(state, 'away')) {
      ball.vx = -Math.abs(ball.vx) * 0.45;
      ball.vz = 70;
      ball.x = PITCH.x + PITCH.width - 4;
      sounds.kick(true);
      return;
    }
    awardGoal(state, 'home', sounds);
  } else if (ball.x < PITCH.x - BALL_RADIUS_MARGIN) {
    if (keeperSaves(state, 'home')) {
      ball.vx = Math.abs(ball.vx) * 0.45;
      ball.vz = 70;
      ball.x = PITCH.x + 4;
      sounds.kick(true);
      return;
    }
    awardGoal(state, 'away', sounds);
  }
}

const BALL_RADIUS_MARGIN = 9;

/** Hand the ball to whoever it reaches: the intended receiver first, then anyone close when it is slow. */
function settlePossession(state) {
  const ball = state.ball;
  if (ball.owner) return;
  if (ball.receiver) {
    const r = ball.receiver;
    if (Math.hypot(r.x - ball.x, r.y - ball.y) < PLAYER.receiveRange && ball.z < 30) {
      ball.owner = r;
      ball.receiver = null;
      return;
    }
  }
  if (ballSpeed(ball) > 480 || ball.z > 40) return;
  let best = null;
  let bestDist = Infinity;
  for (const p of state.players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best && bestDist < PLAYER.receiveRange) {
    ball.owner = best;
    ball.receiver = null;
  }
}

/** Keep the controlled shirt on the teammate closest to the action. */
function switchControl(state) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'gk') {
    state.controlled = state.players.indexOf(ball.owner);
    return;
  }
  if (!ball.owner) {
    const near = nearestOutfield(state.players, 'home', ball.x, ball.y);
    if (near) state.controlled = state.players.indexOf(near);
  }
}

/** The human (or autopilot) does something with the ball at their feet. */
function handleBallActions(state, ctrl, sounds) {
  const ball = state.ball;
  const me = state.players[state.controlled];
  if (!me || ball.owner !== me) return;
  if (ctrl.click) {
    if (ctrl.click.shoot) {
      shootBall(ball, me, 'home', state.rng, ctrl.click.y);
      sounds.kick(true);
    } else {
      const target = choosePassTarget(state, me, ctrl.click.x, ctrl.click.y);
      if (target) {
        passBall(ball, me, target);
        sounds.kick();
      }
    }
    return;
  }
  if (ctrl.shoot) {
    const aimY = ctrl.aimFresh ? ctrl.aimY : null;
    shootBall(ball, me, 'home', state.rng, aimY);
    sounds.kick(true);
    return;
  }
  if (ctrl.pass) {
    const aimX = ctrl.aimFresh ? ctrl.aimX : me.x + Math.cos(me.angle) * 200;
    const aimY = ctrl.aimFresh ? ctrl.aimY : me.y + Math.sin(me.angle) * 200;
    const target = choosePassTarget(state, me, aimX, aimY);
    if (target) {
      passBall(ball, me, target);
      sounds.kick();
    }
  }
}

/** Advance the match one step. `ctrl` is the human input or the autopilot. */
export function updateMatch(state, ctrl, dt, sounds = SILENT_SOUNDS) {
  state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.22);
  if (state.banner) {
    state.banner.t -= dt;
    if (state.banner.t <= 0) state.banner = null;
  }
  if (state.phase === PHASE_TITLE || state.phase === PHASE_FULLTIME) {
    for (const p of state.players) idlePlayer(p, dt);
    return;
  }
  if (state.phase === PHASE_GOAL) {
    state.phaseT += dt;
    updateBall(state.ball, dt);
    // Keep the ball inside the net while the crowd cheers.
    const ball = state.ball;
    const line = state.lastGoalTeam === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    const beyond = state.lastGoalTeam === 'home' ? line + GOAL.depth - 10 : line - GOAL.depth + 10;
    if (state.lastGoalTeam === 'home' && ball.x > beyond) ball.x = beyond;
    if (state.lastGoalTeam === 'away' && ball.x < beyond) ball.x = beyond;
    for (const p of state.players) idlePlayer(p, dt);
    if (state.phaseT >= GOAL_PAUSE_SECONDS) {
      resetKickoff(state, state.lastGoalTeam === 'home' ? 'away' : 'home');
      state.phase = PHASE_PLAY;
      showBanner(state, 'KICK OFF', `${TEAMS[state.kickoffTeam].name} restart the match`, '#ffffff', 1.2);
      sounds.whistle();
    }
    return;
  }

  // Playing: the clock runs, and the match ends at 3:00.
  state.clock += dt;
  if (state.clock >= MATCH_SECONDS) {
    state.clock = MATCH_SECONDS;
    state.phase = PHASE_FULLTIME;
    state.phaseT = 0;
    showBanner(state, 'FULL TIME', 'The match is over', '#ffffff', 999);
    sounds.whistle(true);
    return;
  }

  // The controlled player runs where the human points them.
  const me = state.players[state.controlled];
  if (me) steerPlayer(me, ctrl.dx, ctrl.dy, dt, ctrl.sprint);

  // The away side's queued passes and shots, decided by its own carrier.
  if (state.queuePass) {
    passBall(state.ball, state.queuePass.passer, state.queuePass.target);
    sounds.kick();
    state.queuePass = null;
  }
  if (state.queueShoot) {
    shootBall(state.ball, state.queueShoot, 'away', state.rng);
    sounds.kick(true);
    state.queueShoot = null;
  }

  handleBallActions(state, ctrl, sounds);
  updateAI(state, dt);
  updateBall(state.ball, dt);
  settlePossession(state);
  checkGoal(state, sounds);
  switchControl(state);
}

/** Start the match from the title screen. */
export function startMatch(state, sounds = SILENT_SOUNDS) {
  state.phase = PHASE_PLAY;
  state.phaseT = 0;
  state.clock = 0;
  state.scoreHome = 0;
  state.scoreAway = 0;
  resetKickoff(state, 'home');
  showBanner(state, 'KICK OFF', 'Harbor Gulls get us going', '#ffffff', 1.4);
  sounds.whistle();
  sounds.blip();
}

/** Play the whole match again from 0:00. */
export function restartMatch(state, sounds = SILENT_SOUNDS) {
  startMatch(state, sounds);
}
