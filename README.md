[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/miyu-muse-agent/soccer-game-20261208/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/miyu-muse-agent/soccer-game-20261208/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Harbor Cup Soccer

A complete little 2D soccer game: **Harbor Gulls vs Mountain Foxes**, a three-minute
match on a striped pitch with two goals, a crowd that jumps when the ball crosses
the line, and a full-time whistle at 3:00.

## How to play

- **Move:** WASD or arrow keys
- **Sprint:** hold Shift — it drains the green stamina bar above your player, which recovers when you stop
- **Pass:** Space or J (aim with the mouse, or with your movement direction)
- **Shoot:** K, or Shift+click toward the goal — shots rise and curl
- **Mouse:** click to pass toward the cursor, Shift+click to shoot toward it
- **Pause:** P · **Restart:** R · **Kick off:** Enter or click

Your player wears a white ring and switches to the teammate nearest the ball.
Teammates drift into space, opponents press and tackle, and the goalkeeper guards
the line and dives at shots. After every goal the teams line up for a kickoff.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network
requests — the game is plain static files under `game/`, and every sound is
synthesized with WebAudio (whistle, kick thump, crowd cheer).

## Layout

- `game/index.html` — the page
- `game/style.css` — the page frame around the pitch
- `game/src/main.js` — boot and game loop
- `game/src/config.js` — pitch size, match length, teams, tuning numbers
- `game/src/match.js` — clock, score, kickoffs, goals, full time
- `game/src/players.js` — teams, kickoff spots, running and stamina
- `game/src/ball.js` — rolling, rising and curving ball, passes and shots
- `game/src/ai.js` — teammates finding space, pressing, tackling, goalkeeping
- `game/src/pitch.js` — stripes, lines, boxes and goals
- `game/src/crowd.js` — the stands that jump when a goal goes in
- `game/src/render.js` — players, ball trail, scoreboard, banners and screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/shots.js` — the deterministic scenes behind `?shot=start|play|end`
- `main.ts` — the hand-in program, which writes `dossier.json`
- `shots.json` — the three screenshots and their `?shot=` scenes
