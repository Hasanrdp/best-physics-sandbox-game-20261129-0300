[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Hasanrdp/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Hasanrdp/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# Tumbleforge — build it, break it, launch it

[![Tumbleforge](https://img.shields.io/badge/game-Tumbleforge-f2c94c)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Node](https://img.shields.io/badge/node-%3E%3D22.18-339933)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A physics sandbox game for the [best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) bounty. Build structures out of planks, crates, balls and wheels, pin them together with nails, then fire the cannon and knock the golden star crate down. Four levels, each with its own structure to break, a build budget, and a limited number of cannonballs.

## How to play

- **Build** — pick a tool from the toolbar on the left (keys 1–6) and spend your budget:
  - `1` Plank — drag to set its length and angle
  - `2` Crate — click to drop
  - `3` Ball — click to drop a bouncy steel ball
  - `4` Wheel — click to drop a grippy wheel
  - `5` Nail — click two overlapping parts to pin them together; nails snap under a hard hit
  - `6` Erase — click a part to remove it
- **Fire** — move the mouse to aim the cannon, then click the cannon (or press `F` / `Space`).
- **Win** — knock the golden star crate to the ground. Points come from parts knocked far from where they started, nails snapped, and the star itself.
- `R` rebuilds the level, `P` pauses, `M` mutes.

## The levels

1. **First Timber** — a small plank tower with the star on top.
2. **Bridge Toll** — a bridge over a gap, the star riding on it.
3. **Wheelhouse** — a wheeled cart parked on a platform above a ramp; knock it down the ramp and into the star waiting at the foot.
4. **The Fort** — a nailed fort that only a hard hit brings down.

## The simulation

A small rigid-body engine written for this game (`game/src/physics.js`): circles and boxes under gravity, solved with semi-implicit Euler and sequential impulses, with distance joints (the nails) that break past a load limit. The step is fixed at 1/60 s, and every random number comes from a seeded generator, so the same inputs always give the same world. Sounds are synthesized with WebAudio — no audio files.

## Layout

```
main.ts            hand-in program: copies game/ + screenshots/ to /output, writes dossier.json
serve.ts           static server for local play and screenshots
shoot.mjs          takes the 4 screenshots with headless Chrome + ffmpeg
shots.json         the 4 screenshot scenes
game/
  index.html       page shell
  src/
    main.js        game loop, screens, tools, cannon
    world.js       world state: levels, scoring, cannon, particles
    physics.js     rigid-body engine (circles, boxes, joints)
    parts.js       part catalogue and build costs
    levels.js      the four levels, as data
    render.js      canvas drawing: bodies, toolbar, HUD, overlays
    input.js       keyboard and pointer state
    audio.js       procedural WebAudio sounds
    rng.js         seeded random source
    shots.js       staged scenes for the screenshots
screenshots/      4 renders of the game's own code (1280x720 JPEG, <256 KiB)
```

## Running it

```sh
node serve.ts --port 8123   # then open http://127.0.0.1:8123/
node shoot.mjs              # regenerates screenshots/ via headless Chrome over CDP (needs Chrome + ffmpeg)
MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## License

MIT — see [LICENSE](LICENSE).
