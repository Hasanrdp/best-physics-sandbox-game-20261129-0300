// Tumbleforge's levels. Each level is data, not code: a name, a goal line,
// how many cannonballs the player gets, the build budget, and the structure
// already standing when the level opens (a list of part specs), plus where
// the star crate sits. The world builds the level from this list, and the
// screenshot scenes stage from the same lists, so a shot shows the real game.
export const LEVELS = [
  {
    name: 'First Timber',
    goal: 'Knock the star crate off its tower',
    balls: 3,
    budget: 120,
    target: 150,
    star: { x: 880, y: 460 },
    build: [
      { kind: 'crate', x: 820, y: 634 },
      { kind: 'crate', x: 940, y: 634 },
      { kind: 'plank', x: 880, y: 595, angle: 0 },
      { kind: 'crate', x: 850, y: 556 },
      { kind: 'crate', x: 910, y: 556 },
      { kind: 'plank', x: 880, y: 517, angle: 0 },
      { kind: 'plank', x: 880, y: 499, angle: 0 },
    ],
  },
  {
    name: 'Bridge Toll',
    goal: 'Break the bridge and drop the star in the gap',
    balls: 3,
    budget: 150,
    target: 220,
    star: { x: 640, y: 478 },
    build: [
      { kind: 'crate', x: 480, y: 634 },
      { kind: 'crate', x: 800, y: 634 },
      { kind: 'plank', x: 640, y: 595, angle: 0, len: 2 },
      { kind: 'crate', x: 600, y: 556 },
      { kind: 'crate', x: 680, y: 556 },
      { kind: 'plank', x: 640, y: 517, angle: 0 },
      { kind: 'ball', x: 540, y: 562 },
      { kind: 'ball', x: 740, y: 562 },
    ],
  },
  {
    name: 'Wheelhouse',
    goal: 'Roll the wheel cart down the ramp and into the star',
    balls: 2,
    budget: 100,
    target: 180,
    star: { x: 1050, y: 634 },
    build: [
      { kind: 'crate', x: 330, y: 634 },
      { kind: 'crate', x: 330, y: 574 },
      { kind: 'crate', x: 540, y: 634 },
      { kind: 'crate', x: 540, y: 574 },
      { kind: 'plank', x: 430, y: 545, angle: 0, len: 2 },
      { kind: 'plank', x: 770, y: 593, angle: 0.3, len: 3 },
      { kind: 'wheel', x: 370, y: 504 },
      { kind: 'wheel', x: 440, y: 504 },
      { kind: 'plank', x: 405, y: 463, angle: 0 },
      { kind: 'crate', x: 380, y: 424 },
      { kind: 'crate', x: 430, y: 424 },
      { kind: 'ball', x: 520, y: 512 },
    ],
  },
  {
    name: 'The Fort',
    goal: 'Bring the whole nailed fort down',
    balls: 4,
    budget: 200,
    target: 320,
    star: { x: 880, y: 418 },
    build: [
      { kind: 'crate', x: 810, y: 634 },
      { kind: 'crate', x: 950, y: 634 },
      { kind: 'plank', x: 880, y: 595, angle: 0 },
      { kind: 'crate', x: 810, y: 556 },
      { kind: 'crate', x: 950, y: 556 },
      { kind: 'plank', x: 880, y: 517, angle: 0 },
      { kind: 'crate', x: 880, y: 478 },
      { kind: 'ball', x: 760, y: 640 },
      { kind: 'ball', x: 1000, y: 640 },
      { kind: 'wheel', x: 700, y: 632 },
    ],
    // Nail pairs pin the fort's planks to its crates, so it holds until a
    // hard hit snaps them. Pairs are part indices into `build`, above.
    nails: [[2, 0], [2, 1], [5, 3], [5, 4]],
  },
];

/** The level after `index`, or null past the last one. */
export function nextLevel(index) {
  return index + 1 < LEVELS.length ? LEVELS[index + 1] : null;
}
