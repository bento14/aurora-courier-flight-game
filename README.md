# Aurora Courier — Skyport Run

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/bento14/aurora-courier-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/bento14/aurora-courier-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200).
You fly the Skyport courier plane over a coast, river, patchwork fields,
harbour town and snow-capped peaks: thread every gold sky-ring, mind the
fuel, the stall and the crosswind, then land on runway 36 and roll to a stop.

Three sorties — Dawn Mail Run, Canyon Parcel, and Aurora Night Post under a
lit aurora — with chase and cockpit cameras, a full HUD (altitude, speed and
heading tapes, compass, minimap chart), lit instruments, gear/flaps/brake,
wind and gusts, hull damage and a graded debrief.

v2 adds a clean-centre combo: thread a ring inside its dashed inner guide
and the streak pays +60 per level, reset by a sloppy edge pass. Visible
thermal columns genuinely lift the plane (ride one to save fuel), with
wingtip contrails, bird flocks, numbered ring badges, roads and river
glitter, and a landing-light beam on final.

## Play

Serve `game/` with any static HTTP server and open `index.html` in desktop
Chrome. No network requests, no build step, no assets — every pixel and sound
is drawn and synthesised by the game's own code.

Controls: W/S throttle · ↑/↓ pitch · A/D bank · G gear · F flaps · B/Space
brake · C chase/cockpit camera · M mouse-steer · P pause · R restart.
Click a sortie card (or press 1/2/3) and press ENTER to take off.

## Layout

- `game/` — the playable game (`index.html` + `src/*.js`, one job per file:
  config, missions, world, state, input, physics, render, aircraft, hud,
  effects, audio, weather, radiolog, scoring, main)
- `main.ts` — Node 22 hand-in program; writes `game/`, `screenshots/` and
  `dossier.json` (via the kit's `vendor/makefun-game.ts`, unchanged) to
  `/output` or `$MAKEFUN_OUTPUT_DIR`
- `screenshots/` — real renders of the game in a browser

MIT licensed.
