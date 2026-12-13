# 🏮 Lantern Tide — a fishing day at Emberwick Cove

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/ArwaniSuhud/fishing-game-20261213/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/ArwaniSuhud/fishing-game-20261213/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

An original fishing game for make.fun's
[best fishing game bounty](https://make.fun/c/best-fishing-game-20261213-1200).
One day at Emberwick Cove, dawn to dusk: charge a cast, read the nibbles,
strike on the bite, then fight the fish on line tension — and spend the
day's coins at Old Tam's tackle stall before the lanterns take over.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts   # http://localhost:8080
```

No build step, no network, no assets to load: every fish, splash and gull
cry is drawn and synthesized in code.

## How it plays

- **Cast** — aim with the mouse, hold SPACE/mouse to charge, release.
  Far casts reach deep water and rarer fish; short casts bite fast.
- **Wait** — shadows circle the bobber, nibbles dip it. Striking early
  spooks the fish.
- **Strike** — when **BITE** flashes, hit SPACE/click fast.
- **Fight** — hold to reel, release to ease. Keep tension in the green:
  red snaps the line, slack shakes the hook free. Fish run left and right
  (lean against them with **A/D**) and surge without warning.
- **Spots** — `1` Reed Shallows, `2` Lantern Pier, `3` Kelp Rocks.
  Each holds different species at different depths.
- **Shop** — `B` opens Old Tam's stall. Glow Grubs and the Gilded Lure
  draw rarer fish; better rods hold stronger line and reel faster.
- **The day** — dawn to dusk in five minutes. The catch log tracks every
  fish, its weight and what the day was worth; dusk wakes the legends
  (a Gilded Koi, and something long in the deep…).

Nine original species, from the Ember Sprat to the Tide Serpent, each with
its own shape, pattern, depth, fight and price.

## Layout

- `game/` — the playable game (static files, canvas + WebAudio)
  - `game/src/species.js` — fish, spots, bait, rods, the catch table
  - `game/src/render.js` — every layer of the cove, painted in code
  - `game/src/main.js` — cast / nibble / strike / fight / shop logic
  - `game/src/audio.js` — synthesized waves, splashes, reel and gulls
- `screenshots/` — four real renders (`?shot=cover|cast|caught|shop`)
- `main.ts` — hands `game/` + `screenshots/` in and writes the dossier
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Hand in / test

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
