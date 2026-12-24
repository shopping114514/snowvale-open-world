[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/shopping114514/snowvale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/shopping114514/snowvale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Snowvale — A Tiny Open-World Winter Town

An original open-world exploration game set in a snowbound little town on the
eve of the Winter Lantern Festival. Wander freely through a full day/night
cycle, help three townsfolk with their quests, and collect the snow crystals
hidden around town.

![Daytime in Snowvale](screenshots/1-day.jpg)

## How to play

Open **`game/index.html`** in any desktop browser — just double-click
it. The game is a single self-contained HTML file: no downloads, no install,
no network requests, fully playable offline.

| Key | Action |
| --- | --- |
| `W A S D` / Arrow keys | Move |
| `Shift` | Run |
| `E` (or click) | Talk to townsfolk / advance dialogue |
| `M` | Open / close the town map |
| `P` | Pause |

## The town

Snowvale is a freely explorable open world (2600 × 1900 px) with:

- **10 named buildings** — Bakery, Library, Inn, Tea House, Workshop,
  Schoolhouse, Barn, Observatory Cottage and cottages — with lit windows,
  smoking chimneys and snow-capped roofs
- **A festival plaza** with a giant pine wrapped in twinkling string lights
- **A frozen lake** with cracked ice, a pine forest, street lamps, packed-snow
  roads, and a fenced, mountain-ringed town boundary
- **A living day/night cycle** (3 minutes per day): dawn and dusk washes,
  lantern-lit nights, glowing windows, stars, falling snow and footprints
  that fade behind you
- **Minimap + full town map** showing townsfolk, quest items and your position

## Quests

Talk to the townsfolk marked with **!** — each quest tracks your progress in
the HUD and on the minimap, and rewards you with a star ★:

1. **Mia the Baker — Lanterns for the Festival.** The wind scattered 5 glowing
   festival lanterns around town. Find them all before the festival.
2. **Old Finn — Finn's Tackle Boxes.** 4 blue tackle boxes are buried in the
   snow around the frozen lake shore.
3. **Luna the Astronomer — Shards of Starlight.** 6 violet star shards fell
   over Snowvale last night. Gather them and she will read your fortune.

Finish all three quests to light up the festival. Along the way, collect the
**12 snow crystals** ◆ hidden across town for a perfect run.

![Night in Snowvale](screenshots/2-night.jpg)

## Screenshots

| | |
| --- | --- |
| ![Title screen](title-screen.png) | ![Talking to Mia](screenshots/3-quest.jpg) |
| ![Town map](screenshots/4-map.jpg) | ![Lantern-lit night](screenshots/2-night.jpg) |

Screenshots are real captures of the playable build. The game also supports
demo scenes for reproducible captures: append `?scene=day`, `?scene=night`,
`?scene=quest` or `?scene=map` to the file URL.

## Project structure

```
open-world-game/
├── main.ts                  # Node 22 entry point: copies game/ + screenshots/, writes dossier.json
├── snowvale-source.ts       # readable game source (TypeScript-style)
├── vendor/
│   └── makefun-game.ts      # copied unchanged from the official make.fun kit
├── game/
│   └── index.html           # self-contained playable build (offline)
├── screenshots/             # 4 real gameplay screenshots (1-day.jpg is the cover)
├── BUILD-SESSION.md         # clean build-session summary
├── LICENSE                  # MIT
└── README.md
```

## Tech notes

- Pure HTML5 Canvas + vanilla JavaScript — zero dependencies, zero assets,
  everything (town, characters, snow, lighting) is drawn in code
- Deterministic seeded world generation, so the town layout is identical
  every run
- Y-sorted sprite rendering, AABB/circle collision with sliding, camera
  clamped to the world, additive lamp/window glow at night
- Tiny synthesized WebAudio chimes for pickups and quest completion —
  no audio files
- `snowvale-source.ts` and the playable build share the exact same game
  logic; the HTML file simply embeds it so the game runs with a double-click
- `main.ts` (Node 22) hands the entry in: it copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` using
  `vendor/makefun-game.ts`, copied unchanged from the official make.fun
  kit for this bounty

## License

MIT — see [LICENSE](LICENSE). Original work, created for the make.fun
"Best Open World Game" bounty.
