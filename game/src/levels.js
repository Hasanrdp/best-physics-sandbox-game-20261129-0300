// The four ways to play Tumbleforge. A challenge is a name, an objective
// the HUD shows, a starter scene, and a win check the game runs every
// frame. Sandbox is free play; the other three are goals with a score.
//
// The world itself never changes: the same ground, the same chasm, the same
// ledge. Only the starting parts and the win condition differ.

import { GAP_X0, GAP_X1, GROUND_Y, LEDGE } from './physics.js';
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
  partCenter,
} from './parts.js';

export const CHALLENGES = [
  {
    id: 'sandbox',
    name: 'Sandbox',
    short: 'Free play',
    objective: 'Build anything. Break everything. No rules, no timer.',
    hint: 'Drag planks between points, click to spawn parts, grab and throw.',
  },
  {
    id: 'bridge',
    name: 'Span the Gap',
    short: 'Bridge',
    objective: 'Build a bridge across the chasm, then drive the cart to the flag.',
    hint: 'Planks snap onto crates and each other. Press GO when it holds.',
  },
  {
    id: 'tower',
    name: 'Topple the Tower',
    short: 'Tower',
    objective: 'Knock 12 of the 15 tower blocks off the ledge. Bombs and the wrecking ball help.',
    hint: 'Drag the wrecking ball back and let go. Bombs tick for 2.5 seconds.',
  },
  {
    id: 'rocket',
    name: 'Rocket Run',
    short: 'Rocket',
    objective: 'Strap rockets to a vehicle and fly it through all three rings.',
    hint: 'Rockets burn for 4 seconds. Balloons lift, wheels roll.',
  },
];

const BOX_COLORS = ['#5b8dd9', '#e07a3f', '#7fb069', '#c65d7b', '#8e6cc8'];

// A stack of crates on the ledge, every row the same width and centred, so
// each crate sits squarely on the one below and the tower stands until
// something knocks it down.
export function buildTower(world, rng, rows = 5, cols = 3) {
  const parts = [];
  const size = 44;
  const baseY = LEDGE.y - size / 2;
  const cx = (LEDGE.x0 + LEDGE.x1) / 2;
  for (let row = 0; row < rows; row++) {
    const y = baseY - row * size;
    const span = cols * size;
    for (let i = 0; i < cols; i++) {
      const x = cx - span / 2 + size / 2 + i * size;
      const color = BOX_COLORS[(row * cols + i) % BOX_COLORS.length];
      parts.push(makeBox(world, x, y, size, 0, color));
    }
  }
  return parts;
}

function buildSandboxScene(world, rng) {
  const parts = [];
  // A little tower to knock over, some balls, a balloon bouquet.
  parts.push(...buildTower(world, rng, 3, 3));
  parts.push(makeBall(world, 300, 200, 20, '#e14b4b'));
  parts.push(makeBall(world, 350, 150, 16, '#e8b93f'));
  parts.push(makeBall(world, 250, 160, 14, '#7fb069'));
  parts.push(makeBalloon(world, 180, 420, '#e86aa8'));
  parts.push(makeBalloon(world, 220, 460, '#5b8dd9'));
  parts.push(makeBalloon(world, 140, 480, '#e8b93f'));
  parts.push(makeWheel(world, 420, 560, 22));
  parts.push(makeBox(world, 480, 618, 44, 0.2, '#8e6cc8'));
  // A plank leaning on a crate, ready to slide.
  parts.push(makePlank(world, 430, 560, 540, 618));
  return parts;
}

function buildBridgeScene(world, rng) {
  const parts = [];
  // Two crates near the chasm, each with a pinned bolt the bridge planks
  // snap onto, so the bridge cannot drag them over. The left one sits well
  // behind the cart's start, so the driving lane stays clear.
  parts.push(makeBox(world, GAP_X0 - 380, GROUND_Y - 22, 44, 0, '#5b8dd9'));
  parts.push(makeBox(world, GAP_X1 + 220, GROUND_Y - 22, 44, 0, '#e07a3f'));
  parts.push(makeAnchor(world, GAP_X0, GROUND_Y - 44));
  parts.push(makeAnchor(world, GAP_X1, GROUND_Y - 44));
  parts.push(makeCart(world, 320, GROUND_Y - 41));
  // A spare plank and a couple of balls on the left bank.
  parts.push(makePlank(world, 150, 540, 260, 600));
  parts.push(makeBall(world, 200, 300, 18, '#e14b4b'));
  return parts;
}

function buildTowerScene(world, rng) {
  const parts = [];
  parts.push(...buildTower(world, rng, 5, 3));
  // The crane hangs over the tower from the top of the screen.
  parts.push(makeWreckingBall(world, 1100, 60, 980, 260));
  parts.push(makeBomb(world, 820, 580));
  parts.push(makeBomb(world, 700, 590));
  return parts;
}

function buildRocketScene(world, rng) {
  const parts = [];
  // A starter vehicle: a crate on wheels with one rocket already strapped on.
  const cart = makeCart(world, 300, GROUND_Y - 41);
  parts.push(cart);
  parts.push(makeRocket(world, 300, GROUND_Y - 110, -Math.PI / 2));
  parts.push(makeBalloon(world, 300, GROUND_Y - 150, '#e86aa8'));
  parts.push(makeBox(world, 480, GROUND_Y - 22, 44, 0, '#7fb069'));
  parts.push(makeWheel(world, 180, GROUND_Y - 22, 22));
  parts.push(makeBomb(world, 560 - 60, GROUND_Y - 14));
  return parts;
}

export function buildChallengeScene(world, rng, challengeId) {
  switch (challengeId) {
    case 'bridge':
      return buildBridgeScene(world, rng);
    case 'tower':
      return buildTowerScene(world, rng);
    case 'rocket':
      return buildRocketScene(world, rng);
    case 'sandbox':
    default:
      return buildSandboxScene(world, rng);
  }
}

// The three rings of Rocket Run, fixed in the sky.
export const RINGS = [
  { x: 420, y: 300, r: 48 },
  { x: 700, y: 210, r: 48 },
  { x: 1000, y: 300, r: 48 },
];

// The flag the cart must reach in Span the Gap.
export const FLAG = { x: 920, y: GROUND_Y };

export function challengeProgress(game) {
  const { challengeId } = game;
  if (challengeId === 'bridge') {
    const cart = game.parts.find((p) => p.kind === 'cart');
    if (!cart) return { done: false, text: 'Cart missing — build a new one from the toolbar.' };
    const c = partCenter(cart);
    if (c && c.x > FLAG.x) return { done: true, text: 'Cart crossed the flag!' };
    return { done: false, text: `Cart at ${Math.max(0, Math.round(c ? c.x : 0))} / ${FLAG.x} px` };
  }
  if (challengeId === 'tower') {
    let down = 0;
    let total = 0;
    for (const p of game.parts) {
      if (p.kind !== 'box') continue;
      total++;
      const c = p.particles[0];
      const cx = p.particles.reduce((s, q) => s + q.x, 0) / 4;
      const cy = p.particles.reduce((s, q) => s + q.y, 0) / 4;
      void c;
      if (cy > LEDGE.y + 30 || cx < LEDGE.x0 - 20 || cx > LEDGE.x1 + 20) down++;
    }
    if (down >= 12) return { done: true, text: `${down} / 15 blocks down — tower toppled!` };
    return { done: false, text: `${down} / 12 blocks down (of ${total} in the tower)` };
  }
  if (challengeId === 'rocket') {
    const hit = game.ringsHit.size;
    if (hit >= RINGS.length) return { done: true, text: 'All three rings flown!' };
    return { done: false, text: `${hit} / ${RINGS.length} rings flown` };
  }
  return { done: false, text: `${game.parts.length} parts in the world` };
}
