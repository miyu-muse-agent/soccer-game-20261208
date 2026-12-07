// Shared numbers for Harbor Cup Soccer: the size of the screen, the pitch, the
// match length and the two invented teams. Every other module reads from here,
// so tuning the feel of the game means editing this file alone.
export const VIEW = { width: 1280, height: 720 };

// The pitch sits between the two stands, with room for the scoreboard above it.
export const PITCH = { x: 100, y: 88, width: 1080, height: 548 };
export const PITCH_CENTRE = {
  x: PITCH.x + PITCH.width / 2,
  y: PITCH.y + PITCH.height / 2,
};

// A goal mouth is a gap in the goal line; the net sticks out behind it.
export const GOAL = { mouth: 200, depth: 30, crossbar: 64 };

// A full match lasts three minutes of play, shown on the clock as 0:00 to 3:00.
export const MATCH_SECONDS = 180;

// Fixed step the simulation advances by, so a scripted run always looks the same.
export const STEP = 1 / 60;

// The two invented teams. Harbor Gulls attack to the right, Mountain Foxes to the left.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbor Gulls',
    short: 'GULLS',
    shirt: '#17a08c',
    trim: '#ffffff',
    shorts: '#0d3b54',
    skin: '#f2c69b',
  },
  away: {
    key: 'away',
    name: 'Mountain Foxes',
    short: 'FOXES',
    shirt: '#e86a10',
    trim: '#ffffff',
    shorts: '#40260f',
    skin: '#e8b98a',
  },
};

// Where each shirt number lines up at kickoff, as fractions of the pitch measured
// from that team's own goal line. Away spots are mirrored by the players module.
export const FORMATION = [
  { role: 'gk', num: 1, fx: 0.05, fy: 0.5 },
  { role: 'df', num: 2, fx: 0.26, fy: 0.2 },
  { role: 'df', num: 3, fx: 0.26, fy: 0.8 },
  { role: 'mf', num: 4, fx: 0.48, fy: 0.35 },
  { role: 'mf', num: 5, fx: 0.48, fy: 0.65 },
  { role: 'fw', num: 6, fx: 0.68, fy: 0.5 },
];

// How fast a player runs, and what sprinting and tackling cost.
export const PLAYER = {
  radius: 15,
  walkSpeed: 205,
  sprintSpeed: 300,
  accel: 1500,
  staminaMax: 100,
  staminaDrain: 32,
  staminaRecover: 20,
  staminaFloor: 22,
  tackleRange: 30,
  tackleCooldown: 0.9,
  receiveRange: 26,
};

// How the ball moves: how hard a pass and a shot are hit, and how fast it slows.
export const BALL = {
  radius: 9,
  friction: 0.55,
  passSpeed: 540,
  shotSpeed: 800,
  shotRise: 150,
  maxSpeed: 950,
  trailLength: 12,
};

// How long the goal celebration lasts before the next kickoff.
export const GOAL_PAUSE_SECONDS = 2.6;
