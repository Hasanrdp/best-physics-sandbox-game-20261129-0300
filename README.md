[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Hasanrdp/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Hasanrdp/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# Tumbleforge — build it, break it, launch it

A complete physics sandbox game that runs in a desktop browser from static
files, with no network request. Build structures from planks, crates, balls,
wheels, balloons, rockets, bombs and ropes on a custom verlet physics
engine — then watch them stand, sag, swing, fly or fall apart.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. Keyboard and mouse only:
no account, no network, no build step.

## Tools

| Key | Tool | What it does |
| --- | ---- | ------------ |
| 1 | Plank | Drag between two points; ends snap onto crates and other planks |
| 2 | Crate | Click to drop a stackable box |
| 3 | Ball | Click to drop a bouncy ball |
| 4 | Wheel | Click to drop a rolling wheel |
| 5 | Balloon | Click to spawn a balloon that lifts what it touches |
| 6 | Rocket | Click to strap on a rocket (4 s of thrust, press G to ignite) |
| 7 | Bomb | Click to place a bomb; it blows after 2.5 s and snaps nearby joints |
| 8 | Rope | Drag between two points to hang a chain |
| 9 | Wrecker | Click to hang a wrecking ball from a crane |
| 0 | Grab | Drag any body around and throw it |
| E | Erase | Click a part to remove it |
| Space | Pause | Freeze the simulation and keep building |
| G | GO! | Drive the cart, or ignite every rocket |
| C | Clear | Reset the current challenge |

## Challenges

- **Sandbox** — free play. Build anything, break everything.
- **Span the Gap** — build a bridge across the chasm, then drive the cart
  to the flag.
- **Topple the Tower** — knock 12 of the 15 tower blocks off the ledge
  with the wrecking ball and bombs.
- **Rocket Run** — strap rockets to a vehicle and fly it through all
  three rings.

## How it works

- `game/src/physics.js` — verlet particles, rod/rope constraints,
  circle and capsule collision, ground, water and ledges.
- `game/src/parts.js` — every buildable part: plank, crate, ball, wheel,
  balloon, rocket, bomb, rope, wrecking ball, cart.
- `game/src/levels.js` — the four challenges, their starter scenes and
  win checks.
- `game/src/render.js` — canvas drawing: sky, ground, parts, effects,
  HUD, toolbar and banners.
- `game/src/input.js` — pointer, touch and keyboard input.
- `game/src/audio.js` — synthesized sound effects (Web Audio, no files).
- `game/src/shots.js` — the four staged screenshot scenes.
- `game/src/rng.js` — seeded random numbers, so staged scenes replay.
- `game/src/main.js` — the game object, the loop and the win logic.

## Screenshots

The four images in `screenshots/` are real renders of this game's own code
in headless Chromium (`node shoot.mjs`): the tower mid-collapse, the
rocket cart through the second ring, the cart crossing the plank bridge,
and sandbox chaos with a bomb about to blow.

## Entry

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored make.fun library in `vendor/makefun-game.ts`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

An entry for the [make.fun best physics sandbox game bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
