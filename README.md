# Velmora — Roads of the Glass Coast

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Cervus121212/sable-falcon-58/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Cervus121212/sable-falcon-58/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An original open-world game in the browser: one small coast, six districts,
and a festival that only starts when the great signal-kite flies from Crown
Spire. Walk the salt roads or ride the sail-trike, follow the golden route,
and carry the tide-chart home.

![Port Sable](screenshots/1-port-sable.jpg)

## The world

- **Six districts** — Port Sable, Mirror Flats, Kite Fields, Ochre Steps,
  Pinewatch and Crown Spire — joined by a road graph you can cross on foot
  or by sail-trike, with traffic carts trundling the same roads.
- **Landmarks that pull you forward** — Sable Lighthouse (its beam sweeps at
  dusk), the Harbor Crane, the turning Kite Windmill, Ochre Arch, Pinewatch
  Tower, the Glass Bridge and Crown Spire itself.
- **An 8-quest festival chain** with a golden route (Dijkstra over the road
  graph), waypoint beam, compass diamond and a map that matches the world.
- **Living coast** — 10 named NPCs with roles, market stalls, boats, lamps
  that light at dusk, 12 collectible tide-glass shards, and a full day cycle.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move (relative to camera) |
| Mouse drag / wheel | Orbit camera / zoom |
| Shift | Sprint |
| E | Talk / use |
| F | Ride or leave the sail-trike (W/S throttle, A/D steer) |
| M | Full map |
| T | Time of day |

## Run it

Static files, no build step, no network:

```sh
python3 -m http.server --directory game 8080
# open http://localhost:8080
```

`main.ts` at the repository root hands the game in for the make.fun bounty:
it copies `game/` and `screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`)
and writes `dossier.json` with the vendored make.fun library.

## Structure

- `game/src/world.js` — districts, road graph, seeded world generation, quests, routing
- `game/src/engine.js` — tiny flat-shaded 3D polygon engine (painter sort, near-plane clipping, fog, day palettes)
- `game/src/actors.js` — people, sail-trike, traffic carts, landmark builders
- `game/src/hud.js` — compass, minimap, full map, quest panel
- `game/src/main.js` — game loop, input, quest logic, screenshot staging (`?shot=1..4`)

No library, no assets, no network requests: every polygon is drawn by the
game's own code on a 2D canvas.
