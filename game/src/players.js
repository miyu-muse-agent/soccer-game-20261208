// The players: who they are, where they stand at kickoff, and how they run.
// A player is a plain object; movement and stamina live here so the AI and the
// human input both steer a player through the same two functions.
import { FORMATION, PITCH, PITCH_CENTRE, PLAYER, TEAMS } from './config.js';

// A tiny seeded random source, so scripted screenshot runs always play the same.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build both teams: six a side, goalkeeper plus five outfield players. */
export function createTeams() {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    const team = TEAMS[teamKey];
    const attack = teamKey === 'home' ? 1 : -1;
    for (const spot of FORMATION) {
      // Away spots are mirrored, so both teams line up facing the goal they attack.
      const fx = teamKey === 'home' ? spot.fx : 1 - spot.fx;
      players.push({
        id: `${teamKey}-${spot.num}`,
        team: teamKey,
        role: spot.role,
        num: spot.num,
        shirt: team.shirt,
        trim: team.trim,
        shorts: team.shorts,
        skin: team.skin,
        x: PITCH.x + fx * PITCH.width,
        y: PITCH.y + spot.fy * PITCH.height,
        vx: 0,
        vy: 0,
        angle: attack > 0 ? 0 : Math.PI,
        stamina: PLAYER.staminaMax,
        sprinting: false,
        tackleCooldown: 0,
        homeFx: fx,
        homeFy: spot.fy,
        attack,
      });
    }
  }
  return players;
}

/** Put every player back on their kickoff spot, facing the goal they attack. */
export function resetPositions(players) {
  for (const p of players) {
    p.x = PITCH.x + p.homeFx * PITCH.width;
    p.y = PITCH.y + p.homeFy * PITCH.height;
    p.vx = 0;
    p.vy = 0;
    p.angle = p.attack > 0 ? 0 : Math.PI;
    p.stamina = PLAYER.staminaMax;
    p.tackleCooldown = 0;
  }
}

/**
 * Steer a player toward a direction for one step. `sprint` asks for the faster
 * run, which drains stamina while it lasts and recovers when it stops.
 * `speedScale` slows the run down (a stroll back into shape) or speeds it up.
 */
export function steerPlayer(p, dx, dy, dt, sprint, speedScale = 1) {
  const len = Math.hypot(dx, dy);
  const wantSprint = sprint && p.stamina > 0 && len > 0.01;
  if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRecover * dt);
  p.sprinting = wantSprint;

  const top = (wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * speedScale;
  if (len > 0.01) {
    p.vx += (dx / len) * PLAYER.accel * dt;
    p.vy += (dy / len) * PLAYER.accel * dt;
    p.angle = Math.atan2(dy, dx);
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > top) {
    p.vx = (p.vx / speed) * top;
    p.vy = (p.vy / speed) * top;
  }
  // Friction pulls a player to a stop when nothing steers them.
  if (len <= 0.01) {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Nobody leaves the pitch.
  p.x = Math.min(PITCH.x + PITCH.width - PLAYER.radius, Math.max(PITCH.x + PLAYER.radius, p.x));
  p.y = Math.min(PITCH.y + PITCH.height - PLAYER.radius, Math.max(PITCH.y + PLAYER.radius, p.y));
}

/** A player standing still, catching their breath. */
export function idlePlayer(p, dt) {
  steerPlayer(p, 0, 0, dt, false);
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The nearest player of `team` to a point, goalkeepers included when asked. */
export function nearestPlayer(players, team, x, y, includeKeeper = true) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    if (!includeKeeper && p.role === 'gk') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** The nearest player of `team` to a point, ignoring the goalkeeper. */
export function nearestOutfield(players, team, x, y) {
  return nearestPlayer(players, team, x, y, false);
}
