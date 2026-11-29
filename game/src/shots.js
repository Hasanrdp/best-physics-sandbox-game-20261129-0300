// Staged screenshot scenes for Tumbleforge. Each shot builds a scene with a
// seeded RNG, runs the simulation for a fixed number of steps, and freezes
// on the frame the screenshot script captures. The scenes are the game's
// own code playing itself: nothing is drawn for the camera alone.
//
// The four shots, in the order the dossier shows them (the first by name is
// the cover):
//   1-collapse — the wrecking ball smashing the tower, blocks mid-tumble
//   2-flight   — the rocket cart flying through the second ring, flames on
//   3-bridge   — the cart driving across a plank bridge over the chasm
//   4-sandbox  — free play: balloons, balls and a bomb about to go off

import { GROUND_Y } from './physics.js';
import { buildChallengeScene, buildTower } from './levels.js';
import { makeRng } from './rng.js';
import {
  makeAnchor,
  makeBall,
  makeBalloon,
  makeBomb,
  makeBox,
  makeCart,
  makePlank,
  makeRocket,
  makeWheel,
  makeWreckingBall,
} from './parts.js';

export const SHOTS = [
  { file: '1-collapse.jpg', shot: 'collapse', seed: 7, steps: 50 },
  { file: '2-flight.jpg', shot: 'flight', seed: 7, steps: 30 },
  { file: '3-bridge.jpg', shot: 'bridge', seed: 7, steps: 135 },
  { file: '4-sandbox.jpg', shot: 'sandbox', seed: 7, steps: 100 },
];

function resetGame(game, challengeId) {
  game.challengeId = challengeId;
  game.score = 0;
  game.partsPlaced = 0;
  game.ringsHit.clear();
  game.downBlocks.clear();
  game.challengeWon = false;
  game.banner = null;
  game.cartDriving = false;
  game.rocketsBurning = false;
  game.paused = false;
}

function buildCollapse(game, rng) {
  resetGame(game, 'tower');
  // A full tower on the ledge, and the wrecking ball pulled back to the
  // left, ready to swing into it.
  for (const part of buildTower(game.world, rng, 5, 3)) game.addPart(part);
  game.addPart(makeWreckingBall(game.world, 1100, 60, 860, 280));
  game.addPart(makeBomb(game.world, 820, 580));
  return 50;
}

function buildFlight(game, rng) {
  resetGame(game, 'rocket');
  // The cart hangs in the sky above the rings, rockets already strapped to
  // its top corners and burning, a balloon helping it lift.
  const cart = makeCart(game.world, 590, 330);
  game.addPart(cart);
  const angle = (-70 * Math.PI) / 180;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  // Each rocket's tail sits exactly on a top corner of the cart, so the
  // weld in addPart straps it on.
  for (const corner of [-23, 23]) {
    const cx = 590 + corner + dx * 16;
    const cy = 330 - 18 - 23 + dy * 16;
    game.addPart(makeRocket(game.world, cx, cy, angle));
  }
  game.addPart(makeBalloon(game.world, 590, 250, '#e86aa8'));
  game.rocketsBurning = true;
  return 30;
}

function buildBridge(game, rng) {
  resetGame(game, 'bridge');
  // Crates near both lips of the chasm, clear of the cart's driving lane,
  // each with a pinned bolt the bridge planks snap onto.
  game.addPart(makeBox(game.world, 180, GROUND_Y - 22, 44, 0, '#5b8dd9'));
  game.addPart(makeBox(game.world, 980, GROUND_Y - 22, 44, 0, '#e07a3f'));
  game.addPart(makeAnchor(game.world, 520, GROUND_Y - 44));
  game.addPart(makeAnchor(game.world, 800, GROUND_Y - 44));
  // A two-plank top chord across the gap, its ends pinned to the bolts, so
  // the span is a rigid straight line the cart can drive over.
  game.addPart(makePlank(game.world, 520, 596, 660, 596));
  game.addPart(makePlank(game.world, 660, 596, 800, 596));
  const cart = makeCart(game.world, 320, GROUND_Y - 41);
  game.addPart(cart);
  game.addPart(makeBall(game.world, 200, 300, 18, '#e14b4b'));
  game.cartDriving = true;
  return 135;
}

function buildSandbox(game, rng) {
  resetGame(game, 'sandbox');
  for (const part of buildChallengeScene(game.world, rng, 'sandbox')) game.addPart(part);
  // A bomb with a short fuse in the middle of the mess, and a wheel rolling
  // in from the left.
  const bomb = makeBomb(game.world, 450, 300);
  bomb.data.fuse = 1.55;
  game.addPart(bomb);
  game.addPart(makeWheel(game.world, 120, 300, 22));
  game.addPart(makeBalloon(game.world, 700, 300, '#ff7a2f'));
  game.addPart(makeRocket(game.world, 900, 300, (-80 * Math.PI) / 180));
  return 100;
}

export function buildShot(game, shotName, seed) {
  const rng = makeRng(seed);
  switch (shotName) {
    case 'collapse':
      return buildCollapse(game, rng);
    case 'flight':
      return buildFlight(game, rng);
    case 'bridge':
      return buildBridge(game, rng);
    case 'sandbox':
      return buildSandbox(game, rng);
    default:
      throw new Error(`unknown shot: ${shotName}`);
  }
}
