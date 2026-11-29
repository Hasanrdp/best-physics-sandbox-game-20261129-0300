// Seeded random numbers for Tumbleforge: every preset scene and staged
// screenshot uses one of these, so the same seed always builds the same
// world. Nothing here touches Math.random, so replays are deterministic.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Uniform float in [min, max).
    range(min, max) {
      return min + (max - min) * next();
    },
    // Uniform integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    // Pick one element of a non-empty array.
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
    // True with probability p.
    chance(p) {
      return next() < p;
    },
  };
}
