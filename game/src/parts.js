// The buildable parts of Tumbleforge. Each factory makes a part: a small
// group of particles, the constraints that hold them together, and the
// capsule edges other bodies collide with. A part is what the player places,
// grabs, erases and watches collapse.
//
// Every part looks like:
//   { id, kind, label, particles, constraints, edges, data }
// where edges are {a, b, r} capsule colliders and data holds kind-specific
// state (a bomb's fuse, a rocket's fuel, a balloon's pop flag).

import { addConstraint, addParticle } from './physics.js';

let nextPartId = 1;

function newPart(kind, label) {
  return {
    id: nextPartId++,
    kind,
    label,
    particles: [],
    constraints: [],
    edges: [],
    data: {},
  };
}

function track(part, world, particle) {
  particle.part = part;
  part.particles.push(particle);
  return particle;
}

function link(part, world, a, b, options) {
  const c = addConstraint(world, a, b, options);
  part.constraints.push(c);
  return c;
}

function edge(part, a, b, r) {
  const e = { a, b, r };
  part.edges.push(e);
  return e;
}

// The nearest live particle within maxDist, for snapping a new plank or rope
// onto an existing body instead of floating beside it. Pinned anchors count
// too: a plank snapped onto one is held by the world itself.
export function nearestParticle(world, x, y, maxDist, excludePart = null) {
  let best = null;
  let bestD = maxDist;
  for (const p of world.particles) {
    if (p.dead) continue;
    if (excludePart && p.part === excludePart) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

function snapOrNew(world, part, x, y, r, options = {}) {
  const near = nearestParticle(world, x, y, 26);
  if (near) {
    if (!part.particles.includes(near)) part.particles.push(near);
    return near;
  }
  return track(part, world, addParticle(world, x, y, r, options));
}

export function makeBall(world, x, y, radius = 18, color = '#e14b4b') {
  const part = newPart('ball', 'Ball');
  const p = track(part, world, addParticle(world, x, y, radius, { bounce: 0.55 }));
  part.data = { radius, color };
  void p;
  return part;
}

export function makeBox(world, x, y, size = 44, angle = 0, color = '#5b8dd9') {
  const part = newPart('box', 'Crate');
  const h = size / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ].map(([cx, cy]) => {
    const px = x + cx * cos - cy * sin;
    const py = y + cx * sin + cy * cos;
    return track(part, world, addParticle(world, px, py, 5, { bounce: 0.2 }));
  });
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    link(part, world, a, b, { stiffness: 1 });
    edge(part, a, b, 3);
  }
  // Diagonals keep the crate square under load.
  link(part, world, corners[0], corners[2], { stiffness: 1 });
  link(part, world, corners[1], corners[3], { stiffness: 1 });
  part.data = { size, color, corners };
  return part;
}

// A rigid plank dragged from (x0, y0) to (x1, y1). Its ends snap onto any
// nearby body, which is how bridges and towers actually hold together.
export function makePlank(world, x0, y0, x1, y1) {
  const part = newPart('plank', 'Plank');
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 24) return null;
  const a = snapOrNew(world, part, x0, y0, 4);
  const b = snapOrNew(world, part, x1, y1, 4);
  if (a === b) return null;
  link(part, world, a, b, { stiffness: 1 });
  edge(part, a, b, 7);
  part.data = { length: len, color: '#b07a3e', width: 14 };
  return part;
}

export function makeWheel(world, x, y, radius = 22) {
  const part = newPart('wheel', 'Wheel');
  const p = track(part, world, addParticle(world, x, y, radius, { bounce: 0.3 }));
  part.data = { radius, color: '#33393f', angle: 0 };
  void p;
  return part;
}

export function makeBalloon(world, x, y, color = '#e86aa8') {
  const part = newPart('balloon', 'Balloon');
  const p = track(part, world, addParticle(world, x, y, 24, {
    gravityScale: -0.55,
    bounce: 0.5,
  }));
  part.data = { radius: 24, color, popped: false };
  void p;
  return part;
}

export function makeRocket(world, x, y, angle = -Math.PI / 2) {
  const part = newPart('rocket', 'Rocket');
  const nose = track(part, world, addParticle(world, x + Math.cos(angle) * 16, y + Math.sin(angle) * 16, 7));
  const tail = track(part, world, addParticle(world, x - Math.cos(angle) * 16, y - Math.sin(angle) * 16, 7));
  link(part, world, nose, tail, { stiffness: 1 });
  edge(part, tail, nose, 8);
  part.data = { angle, fuel: 4, thrusting: false, color: '#f2f2f2' };
  return part;
}

export function makeBomb(world, x, y) {
  const part = newPart('bomb', 'Bomb');
  const p = track(part, world, addParticle(world, x, y, 14, { bounce: 0.3 }));
  part.data = { radius: 14, fuse: 2.5, color: '#22252a' };
  void p;
  return part;
}

// A rope dragged from (x0, y0) to (x1, y1): a chain of small links that
// only pulls, never pushes. Its ends snap onto nearby bodies.
export function makeRope(world, x0, y0, x1, y1) {
  const part = newPart('rope', 'Rope');
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 28) return null;
  const steps = Math.max(2, Math.round(len / 14));
  let prev = snapOrNew(world, part, x0, y0, 3);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const p = i === steps
      ? snapOrNew(world, part, x, y, 3)
      : track(part, world, addParticle(world, x, y, 3));
    if (p === prev) continue;
    link(part, world, prev, p, { kind: 'rope', stiffness: 0.95 });
    edge(part, prev, p, 2);
    prev = p;
  }
  part.data = { color: '#8a6b45' };
  return part;
}

// A crane anchor with a chain and a heavy iron ball: the tower challenge's
// wrecking ball. Drag the ball with the grab tool, let go, watch it swing.
export function makeWreckingBall(world, anchorX, anchorY, ballX, ballY) {
  const part = newPart('wrecker', 'Wrecking ball');
  const anchor = track(part, world, addParticle(world, anchorX, anchorY, 0, { pinned: true }));
  const len = Math.hypot(ballX - anchorX, ballY - anchorY);
  const steps = Math.max(3, Math.round(len / 22));
  let prev = anchor;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = anchorX + (ballX - anchorX) * t;
    const y = anchorY + (ballY - anchorY) * t;
    const p = i === steps
      ? track(part, world, addParticle(world, x, y, 30, { mass: 6, bounce: 0.15 }))
      : track(part, world, addParticle(world, x, y, 3));
    link(part, world, prev, p, { kind: 'rope', stiffness: 1 });
    edge(part, prev, p, 2);
    prev = p;
  }
  part.data = { anchor, ball: prev, color: '#3a3f46' };
  return part;
}

// The bridge challenge's cart: a crate body riding on two motor wheels.
// The motor pushes the wheels forward while the cart is driving.
export function makeCart(world, x, y) {
  const part = newPart('cart', 'Cart');
  const body = makeBox(world, x, y - 18, 46, 0, '#d9a441');
  const wheelL = makeWheel(world, x - 16, y + 26, 15);
  const wheelR = makeWheel(world, x + 16, y + 26, 15);
  part.particles.push(...body.particles, ...wheelL.particles, ...wheelR.particles);
  part.constraints.push(...body.constraints, ...wheelL.constraints, ...wheelR.constraints);
  part.edges.push(...body.edges, ...wheelL.edges, ...wheelR.edges);
  // Axles: each wheel is braced to both of the crate's lower corners, so
  // the body cannot shear and tip over when the motor pushes the wheels.
  const bl = body.data.corners[3];
  const br = body.data.corners[2];
  link(part, world, wheelL.particles[0], bl, { stiffness: 1 });
  link(part, world, wheelL.particles[0], br, { stiffness: 1 });
  link(part, world, wheelR.particles[0], bl, { stiffness: 1 });
  link(part, world, wheelR.particles[0], br, { stiffness: 1 });
  link(part, world, wheelL.particles[0], wheelR.particles[0], { stiffness: 1 });
  part.data = {
    body,
    wheels: [wheelL.particles[0], wheelR.particles[0]],
    wheelParts: [wheelL, wheelR],
    driving: false,
    color: '#d9a441',
  };
  return part;
}

// A pinned point in the world: ropes and planks can hang from it.
export function makeAnchor(world, x, y) {
  const part = newPart('anchor', 'Anchor');
  const p = track(part, world, addParticle(world, x, y, 0, { pinned: true }));
  part.data = { color: '#6b7280' };
  void p;
  return part;
}

// Take a part out of the world: its particles stop colliding, its
// constraints stop pulling, its edges stop blocking. A particle another live
// part still uses (a plank end snapped onto a crate's corner) stays alive.
export function removePart(world, edges, parts, part) {
  for (const p of part.particles) {
    const stillUsed = parts.some(
      (other) => other !== part && other.particles.includes(p),
    );
    if (!stillUsed) p.dead = true;
  }
  for (const c of part.constraints) c.broken = true;
  for (let i = edges.length - 1; i >= 0; i--) {
    if (part.edges.includes(edges[i])) edges.splice(i, 1);
  }
  const idx = parts.indexOf(part);
  if (idx !== -1) parts.splice(idx, 1);
}

export function partCenter(part) {
  let x = 0;
  let y = 0;
  let n = 0;
  for (const p of part.particles) {
    if (p.dead) continue;
    x += p.x;
    y += p.y;
    n++;
  }
  if (n === 0) return null;
  return { x: x / n, y: y / n };
}

export function partSpeed(part) {
  let fastest = 0;
  for (const p of part.particles) {
    if (p.dead) continue;
    const s = Math.hypot(p.x - p.px, p.y - p.py) * 60;
    if (s > fastest) fastest = s;
  }
  return fastest;
}
