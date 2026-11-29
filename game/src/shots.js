// Screenshot scenes for Tumbleforge. Each scene builds a real world from
// the level data (or a free-play scatter), runs the simulation a fixed number
// of steps, and leaves the world in a moment worth showing: a tower
// mid-collapse, a ball mid-flight, a bridge with its cart, a sandbox
// mid-tumble. The renderer draws the same toolbar and HUD the player sees,
// so the dossier shows the game as it is played, not a mock-up.
import { createWorld, stepWorld, addPart, fireCannon, FIELD, CANNON } from './world.js';
import { LEVELS } from './levels.js';
import { createRng } from './rng.js';

export const SCREEN_PLAY = 'play';

/** Run `steps` fixed steps on a world, ignoring the returned events. */
function settle(world, steps) {
  for (let i = 0; i < steps; i += 1) stepWorld(world, 1 / 60);
}

/** The tower from level 1, hit high by a cannonball and caught mid-collapse. */
function stageCollapse() {
  const world = createWorld(0);
  settle(world, 30);
  world.cannonAngle = -0.55;
  fireCannon(world);
  settle(world, 70);
  return { world, hud: { screen: SCREEN_PLAY, tool: 'plank' } };
}

/** A ball fired high over the bridge gap, caught mid-flight. */
function stageFlight() {
  const world = createWorld(1);
  settle(world, 30);
  world.cannonAngle = -0.75;
  fireCannon(world);
  settle(world, 48);
  return { world, hud: { screen: SCREEN_PLAY, tool: 'ball' } };
}

/** The bridge level with its cart rolling, toolbar in view. */
function stageBridge() {
  const world = createWorld(1);
  settle(world, 70);
  // Launch the right-hand ball in a high arc back over the bridge so the
  // shot catches it mid-flight above the deck instead of stopped against
  // a crate.
  const cart = world.bodies.find((b) => b.kind === 'ball' && b.x > 700);
  if (cart) {
    cart.vx = -150;
    cart.vy = -550;
  }
  settle(world, 25);
  return { world, hud: { screen: SCREEN_PLAY, tool: 'nail' } };
}

/** A free-play scatter: crates, planks, wheels and balls mid-tumble. */
function stageSandbox() {
  const rng = createRng(20261129);
  const world = createWorld(0);
  // Clear the level's tower and scatter fresh parts across the field.
  for (const body of world.bodies.slice()) {
    if (body.kind !== 'ground') world.bodies.splice(world.bodies.indexOf(body), 1);
  }
  world.joints = [];
  const kinds = ['crate', 'crate', 'plank', 'plank', 'ball', 'wheel', 'crate', 'plank', 'star'];
  for (let i = 0; i < kinds.length; i += 1) {
    const kind = kinds[i];
    const x = 560 + rng.range(-140, 420);
    const y = 180 + rng.range(0, 260);
    addPart(world, kind, x, y, rng.range(-0.6, 0.6));
  }
  world.cannonAngle = -0.55;
  fireCannon(world);
  settle(world, 62);
  return { world, hud: { screen: SCREEN_PLAY, tool: 'crate' } };
}

const SCENES = {
  collapse: stageCollapse,
  flight: stageFlight,
  bridge: stageBridge,
  sandbox: stageSandbox,
};

/**
 * Stage the named scene and hand back the world plus the HUD state the
 * renderer needs. Returns null for an unknown scene name.
 */
export function stageShot(name) {
  const stage = SCENES[name];
  if (!stage) return null;
  return stage();
}

/** The world used when the page opens with no shot: level 1, at rest. */
export function stageOpening() {
  const world = createWorld(0);
  settle(world, 30);
  return { world, hud: { screen: SCREEN_PLAY, tool: 'plank' } };
}

export { FIELD, CANNON, LEVELS };
