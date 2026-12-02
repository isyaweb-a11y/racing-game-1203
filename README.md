# Ember Coast GP

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/isyaweb-a11y/racing-game-1203/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/isyaweb-a11y/racing-game-1203/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A complete top-down racing game that runs offline in a desktop browser
from its own static files. Three circuits, three cars that drive
differently, eight drivers, three laps — with a countdown start,
handbrake drifting, tyre smoke and skid marks, a close AI field that
brakes for corners and defends its line, live standings, a minimap,
lap timing, synthesised engine and skid sound, and a results screen.

![Lap two at Ember Coast, fighting for third under the gantry](screenshots/1-cover.jpg)

## Play

Serve the `game/` folder with any static server and open it:

```sh
node serve.ts
# then open http://localhost:8080
```

- **Drive:** WASD or arrow keys
- **Handbrake (drift):** Space
- **Mouse:** click the menus; hold during a race to accelerate and steer
- **Pause:** Esc · **Restart:** R · **Garage:** Q · **Mute:** M

Pick a circuit (Ember Coast, Pinewood Ring, Dune Mirage) and a car
(Kestrel GT, Comet S, Bramble R) in the garage. You start sixth of
eight; the field stays close for the whole race, so brake early,
drift the tight corners, and use the straights.

## Layout

- `game/` — the playable game: `index.html` plus ES modules under
  `game/src/`, one clear job each (tracks, cars, physics, AI, race
  state, rendering, HUD, screens, audio, particles, input, shots).
  No library, no network request, no build step.
- `main.ts` — the hand-in program (Node 22, standard library only):
  copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `screenshots/` — four real renders of the game, staged with
  `?shot=cover|start|drift|menu` (see `shots.json`).
- `serve.ts` — a tiny static server for local play-testing.

## Check the hand-in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
