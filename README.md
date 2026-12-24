# makefun-openworld-0813

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/X3070968507/makefun-openworld-0813/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/X3070968507/makefun-openworld-0813/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Lumen Vale — Parcel Roads**: a colorful open-world delivery adventure across a 3200×2400 vale. Cross Brinehaven Harbor, Marigold Market, Elderpine Forest, Thornkeep Castle, Frostcap Peak and the Sunken Ruins on foot, by pony cart or by sail boat; deliver three parcels between districts, then light three beacons before dusk. A golden route, labeled landmarks, a live minimap, wandering villagers, sun-coins, day/night and rain make the whole vale readable at a glance.

## Run it

```sh
# play: open game/index.html in a desktop browser (no network, no build step)
# hand in: copy game/ + screenshots/ to an output dir and write dossier.json
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- **WASD / arrow keys** — walk (animated); **Shift** — sprint
- **E** — mount / leave the pony cart or the sail boat (cart is faster on roads; the boat crosses lake and river)
- **Mouse click** — walk to that point; **mouse wheel** — zoom
- **N** — toggle night; **T** — toggle rain

## Features

- Open world larger than the screen with a following camera and five distinct districts: harbor and lake, market town, pine forest, snowy mountain, desert ruins — joined by roads and a stone bridge over the river.
- Landmarks with labels: Gullspire Lighthouse, Clock Tower, Wheatwind Mill (turning sails), Thornkeep Castle, Stonebridge, Frostcap Peak, Sunken Ruins.
- A nine-step quest chain (three parcel deliveries, then three beacons) with HUD objective, progress pips, timer, sun-coin counter and a highlighted golden route with waypoint diamonds.
- Minimap showing districts, roads, river, labeled landmarks, the route, the objective and the player.
- Wandering NPC villagers, collectible sun-coins along the roads, collision with water and houses, day/night and rain toggles, and a win screen when the last beacon is lit.
- Screenshot presets `game/index.html?shot=1` … `?shot=4` show paused demo scenes of the same game.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
