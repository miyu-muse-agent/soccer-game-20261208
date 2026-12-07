// The screenshot scenes behind ?shot=start|play|end&seed=N. Each one plays the
// real match forward from a fresh kickoff for a fixed number of steps, with the
// autopilot steering the home shirts, so the frame is what a real game looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { autopilotInput } from './ai.js';
import { PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE, SILENT_SOUNDS, updateMatch } from './match.js';

const PLAY_SECONDS = 34;

/** Play the match forward for `seconds`, the autopilot steering the home team. */
function simulate(state, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    updateMatch(state, autopilotInput(state), STEP, SILENT_SOUNDS);
    if (state.phase === PHASE_FULLTIME) break;
  }
}

/**
 * Set `state` to the named scene (start, play or end; any other name is start)
 * and return the screen to show over it.
 */
export function stageShot(name, state) {
  if (name === 'play') {
    state.phase = PHASE_PLAY;
    simulate(state, PLAY_SECONDS);
    return { screen: PHASE_PLAY };
  }
  if (name === 'end') {
    state.phase = PHASE_PLAY;
    // Play the whole match through to the final whistle.
    simulate(state, 60 * 10);
    return { screen: PHASE_FULLTIME };
  }
  // Start: the title screen over the teams lined up for kickoff.
  simulate(state, 0);
  state.phase = PHASE_TITLE;
  return { screen: PHASE_TITLE };
}
