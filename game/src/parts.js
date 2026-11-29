// The parts a player can build with in Tumbleforge. Each kind names its
// shape, size, weight, bounce and grip, what it costs from the build budget
// and the colours the renderer paints it with. Nothing here touches the
// solver: physics.js only reads the numbers.
export const PARTS = {
  plank: {
    label: 'Plank',
    shape: 'box',
    hw: 70, hh: 9,
    mass: 2.2,
    rest: 0.08, grip: 0.55,
    cost: 10,
    fill: '#b98a4e', edge: '#7d5a2e', line: '#8a6534',
    hint: 'Drag to set length and angle',
  },
  crate: {
    label: 'Crate',
    shape: 'box',
    hw: 30, hh: 30,
    mass: 3.0,
    rest: 0.05, grip: 0.7,
    cost: 15,
    fill: '#c89a5b', edge: '#7d5a2e', line: '#8a6534',
    hint: 'Click to drop a crate',
  },
  ball: {
    label: 'Ball',
    shape: 'circle',
    radius: 24,
    mass: 2.4,
    rest: 0.55, grip: 0.35,
    cost: 12,
    fill: '#7fb3d5', edge: '#3d6e8f', line: '#3d6e8f',
    hint: 'Click to drop a steel ball',
  },
  wheel: {
    label: 'Wheel',
    shape: 'circle',
    radius: 32,
    mass: 3.2,
    rest: 0.3, grip: 0.95,
    cost: 18,
    fill: '#5d6d7e', edge: '#2e4053', line: '#2e4053',
    hint: 'Click to drop a grippy wheel',
  },
  star: {
    label: 'Star crate',
    shape: 'box',
    hw: 30, hh: 30,
    mass: 3.0,
    rest: 0.05, grip: 0.7,
    cost: 0,
    fill: '#f2c94c', edge: '#9a7b1e', line: '#9a7b1e',
    hint: 'Knock the star down to win',
  },
};

// The wrecking shot. Heavy, fast, and the only part the cannon fires.
export const CANNONBALL = {
  label: 'Cannonball',
  shape: 'circle',
  radius: 17,
  mass: 9,
  rest: 0.25, grip: 0.4,
  fill: '#2e4053', edge: '#141e26', line: '#141e26',
};

// How strongly a nail holds before it snaps, in solver impulse units.
export const NAIL_STRENGTH = 2600;
export const NAIL_COST = 5;

/** A build-tool entry: { key, kind, label, cost, hint } for the toolbar. */
export const TOOLS = [
  { key: '1', kind: 'plank', label: 'Plank', cost: PARTS.plank.cost },
  { key: '2', kind: 'crate', label: 'Crate', cost: PARTS.crate.cost },
  { key: '3', kind: 'ball', label: 'Ball', cost: PARTS.ball.cost },
  { key: '4', kind: 'wheel', label: 'Wheel', cost: PARTS.wheel.cost },
  { key: '5', kind: 'nail', label: 'Nail', cost: NAIL_COST },
  { key: '6', kind: 'erase', label: 'Erase', cost: 0 },
];

/** Build a body spec for a part of `kind` at (x, y) with `angle` in radians.
 * `len` stretches a plank to that many standard lengths (a 2-long bridge
 * plank, a 3-long ramp); its weight grows with it, so a long plank is
 * harder to knock around. */
export function partSpec(kind, x, y, angle = 0, len = 1) {
  const def = PARTS[kind];
  if (!def) throw new Error(`unknown part ${kind}`);
  const stretch = kind === 'plank' ? Math.max(1, Math.min(3, len)) : 1;
  return {
    shape: def.shape,
    x, y, angle,
    mass: def.mass * stretch,
    rest: def.rest,
    grip: def.grip,
    hw: (def.hw ?? 0) * stretch,
    hh: def.hh ?? 0,
    radius: def.radius ?? 0,
    kind,
  };
}
