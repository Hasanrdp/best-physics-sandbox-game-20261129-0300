// The physics core of Tumbleforge: a small verlet engine.
// Bodies are made of particles (points with a previous position) joined by
// constraints. Circles collide as circles, planks and box edges collide as
// capsules (a segment with a radius), and boxes are four corner particles
// held rigid by edge and diagonal constraints. No library, no build step.

export const WORLD_W = 1280;
export const WORLD_H = 768;
export const GROUND_Y = 640;
// The chasm the bridge challenge spans.
export const GAP_X0 = 560;
export const GAP_X1 = 760;
export const WATER_Y = 664;
export const PIT_FLOOR_Y = 700;
// The ledge the tower challenge builds on.
export const LEDGE = { x0: 940, x1: 1260, y: 520 };

export function createWorld() {
  return {
    particles: [],
    constraints: [],
    // Visual-only particles: sparks, dust, smoke, splash. They never collide.
    fx: [],
    gravity: 1500,
    wind: 0,
    time: 0,
    steps: 0,
    nextPartId: 1,
    // Extra per-particle accelerations the game sets each step (rockets,
    // cart motors). Rebuilt by the game before every step.
    thrusters: [],
    // Horizontal surfaces a particle can land on, in world order.
    surfaces: [
      { x0: 0, x1: GAP_X0, y: GROUND_Y },
      { x0: GAP_X1, x1: WORLD_W, y: GROUND_Y },
      { x0: LEDGE.x0, x1: LEDGE.x1, y: LEDGE.y },
    ],
  };
}

export function addParticle(world, x, y, radius, options = {}) {
  const p = {
    id: world.nextPartId++,
    x,
    y,
    px: x,
    py: y,
    r: radius,
    // 0 means pinned to the world (an anchor).
    invMass: options.pinned ? 0 : 1 / (options.mass ?? 1),
    pinned: !!options.pinned,
    // Extra downward pull per particle, 1 is normal. Balloons use a negative
    // value so they float up; heavy balls use more than 1.
    gravityScale: options.gravityScale ?? 1,
    // 0..1, how much speed survives a bounce. 0 is a dead thud.
    bounce: options.bounce ?? 0.25,
    // Tag so the game can find a particle again (a rocket's nose, a wheel).
    tag: options.tag ?? '',
    // Which part owns this particle; set by the part factory.
    part: null,
    dead: false,
  };
  world.particles.push(p);
  return p;
}

export function addConstraint(world, a, b, options = {}) {
  const c = {
    a,
    b,
    rest: options.rest ?? Math.hypot(b.x - a.x, b.y - a.y),
    // 1 is a rigid rod; lower values are springy. Ropes only pull.
    stiffness: options.stiffness ?? 1,
    kind: options.kind ?? 'rod',
    broken: false,
  };
  world.constraints.push(c);
  return c;
}

function integrate(world, dt) {
  const dt2 = dt * dt;
  for (const p of world.particles) {
    if (p.pinned || p.dead) continue;
    const vx = (p.x - p.px) * 0.998;
    const vy = (p.y - p.py) * 0.998;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + world.wind * dt2 * 0.2;
    p.y += vy + world.gravity * p.gravityScale * dt2;
  }
  // Thrusters: extra acceleration the game applies this step, such as a
  // rocket motor or a cart's wheels. Each is {p, ax, ay} in px/s^2.
  for (const t of world.thrusters) {
    if (t.p.dead || t.p.pinned) continue;
    t.p.x += t.ax * dt2;
    t.p.y += t.ay * dt2;
  }
}

function solveConstraints(world, iterations) {
  for (let i = 0; i < iterations; i++) {
    for (const c of world.constraints) {
      if (c.broken) continue;
      const { a, b } = c;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) continue;
      // A rope goes slack instead of pushing its ends apart.
      if (c.kind === 'rope' && dist <= c.rest) continue;
      const diff = ((dist - c.rest) / dist) * c.stiffness;
      const wSum = a.invMass + b.invMass;
      if (wSum === 0) continue;
      const wa = a.invMass / wSum;
      const wb = b.invMass / wSum;
      dx *= diff;
      dy *= diff;
      if (!a.pinned) {
        a.x += dx * wa;
        a.y += dy * wa;
      }
      if (!b.pinned) {
        b.x -= dx * wb;
        b.y -= dy * wb;
      }
    }
  }
}

function collideCircleCircle(world) {
  const ps = world.particles;
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    if (a.dead || a.r <= 0) continue;
    for (let j = i + 1; j < ps.length; j++) {
      const b = ps[j];
      if (b.dead || b.r <= 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const overlap = (min - d) / d;
      const wSum = a.invMass + b.invMass;
      if (wSum === 0) continue;
      const wa = a.invMass / wSum;
      const wb = b.invMass / wSum;
      a.x -= dx * overlap * wa;
      a.y -= dy * overlap * wa;
      b.x += dx * overlap * wb;
      b.y += dy * overlap * wb;
    }
  }
}

// Push a circle out of a capsule (a segment with a radius): the shape of a
// plank, a box edge or a rope segment. `edge` is {a, b, r}.
function collideCircleCapsule(p, edge) {
  const { a, b, r } = edge;
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  let t = len2 === 0 ? 0 : ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + abx * t;
  const cy = a.y + aby * t;
  let dx = p.x - cx;
  let dy = p.y - cy;
  const min = p.r + r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min || d2 === 0) return false;
  const d = Math.sqrt(d2);
  const push = (min - d) / d;
  const wSum = p.invMass + a.invMass + b.invMass;
  if (wSum === 0) return false;
  // The edge's ends share the push, the circle takes its own share.
  const wp = p.invMass / wSum;
  const we = (a.invMass + b.invMass) / wSum;
  p.x += dx * push * wp;
  p.y += dy * push * wp;
  const ex = -dx * push * we * 0.5;
  const ey = -dy * push * we * 0.5;
  if (!a.pinned) {
    a.x += ex;
    a.y += ey;
  }
  if (!b.pinned) {
    b.x += ex;
    b.y += ey;
  }
  return true;
}

export function collideEdges(world, edges) {
  for (const p of world.particles) {
    if (p.dead || p.r <= 0) continue;
    for (const e of edges) {
      if (e.a.dead || e.b.dead) continue;
      // A particle never collides with an edge of its own body.
      if (e.a.part === p.part && p.part !== null) continue;
      collideCircleCapsule(p, e);
    }
  }
}

function collideSurfaces(world) {
  for (const p of world.particles) {
    if (p.pinned || p.dead) continue;
    // Side walls and ceiling.
    if (p.x < p.r) p.x = p.r;
    if (p.x > WORLD_W - p.r) p.x = WORLD_W - p.r;
    if (p.y < p.r) p.y = p.r;
    // Flat surfaces: land only when falling onto them from above.
    for (const s of world.surfaces) {
      if (p.x < s.x0 - p.r || p.x > s.x1 + p.r) continue;
      if (p.y + p.r > s.y && p.py + p.r <= s.y + 6) {
        p.y = s.y - p.r;
        // Friction: a gentle per-substep damping, so a rolling wheel keeps
        // most of its speed while a sliding crate still comes to rest. A
        // hard landing scrubs more speed than a soft one.
        const vx = p.x - p.px;
        const vy = p.y - p.py;
        p.px = p.x - vx * (vy > 8 ? 0.9 : 0.995);
        // Bounce: leave the surface moving up at a fraction of the impact.
        p.py = p.y + (p.y - p.py) * p.bounce;
      }
    }
    // The chasm: water drags everything down slowly, the pit floor is solid.
    if (p.x > GAP_X0 && p.x < GAP_X1) {
      if (p.y + p.r > WATER_Y) {
        p.px = p.x - (p.x - p.px) * 0.86;
        p.py = p.y - (p.y - p.py) * 0.86;
      }
      if (p.y + p.r > PIT_FLOOR_Y) {
        p.y = PIT_FLOOR_Y - p.r;
        p.py = p.y;
      }
    }
  }
}

// One fixed step. `edges` is the game's live list of capsule colliders.
export function stepWorld(world, edges, dt = 1 / 60) {
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    integrate(world, h);
    solveConstraints(world, 8);
    collideCircleCircle(world);
    collideEdges(world, edges);
    collideSurfaces(world);
    solveConstraints(world, 2);
  }
  world.time += dt;
  world.steps += 1;
  // Age the visual effects.
  for (const f of world.fx) {
    f.life -= dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 500 * dt;
  }
  world.fx = world.fx.filter((f) => f.life > 0);
}

// A radial blast: shove every particle in range away from (x, y) and snap
// nearby constraints, which is what makes a bomb satisfying.
export function explode(world, x, y, radius, power) {
  for (const p of world.particles) {
    if (p.pinned || p.dead) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius || d === 0) continue;
    const fall = 1 - d / radius;
    const kick = (power * fall) / 60;
    p.px -= (dx / d) * kick;
    p.py -= (dy / d) * kick;
  }
  for (const c of world.constraints) {
    if (c.broken) continue;
    const mx = (c.a.x + c.b.x) / 2;
    const my = (c.a.y + c.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius * 0.45) c.broken = true;
  }
  // Sparks and smoke for the render pass.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const speed = 120 + ((i * 37) % 260);
    world.fx.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 60,
      life: 0.5 + (i % 5) * 0.1,
      size: 2 + (i % 3),
    });
  }
  for (let i = 0; i < 10; i++) {
    world.fx.push({
      kind: 'smoke',
      x: x + ((i * 53) % 60) - 30,
      y: y + ((i * 29) % 40) - 20,
      vx: ((i * 17) % 40) - 20,
      vy: -30 - (i % 4) * 10,
      life: 0.9 + (i % 3) * 0.2,
      size: 8 + (i % 4) * 3,
    });
  }
}

export function addFx(world, fx) {
  world.fx.push(fx);
}

export function clearWorld(world) {
  world.particles.length = 0;
  world.constraints.length = 0;
  world.fx.length = 0;
  world.time = 0;
  world.steps = 0;
}
