// The world: bodies, joints, particles and the score, one step at a time.
// The world owns the level: it builds the structure from levels.js, takes
// the player's parts and cannon shots, and reports what happened (a joint
// snapping, a part falling, the star knocked down) as events the game loop
// turns into sound, dust and points.
import { makeBody, makeJoint, stepPhysics, findContacts, GRAVITY } from './physics.js';
import { CANNONBALL, NAIL_STRENGTH, partSpec } from './parts.js';
import { LEVELS } from './levels.js';
import { createRng } from './rng.js';

export const STEP = 1 / 60;
export const FIELD = { width: 1280, height: 720, groundY: 664 };
export const CANNON = { x: 92, y: 596 };

let nextId = 1;

function groundBody() {
  return makeBody({
    shape: 'box', x: FIELD.width / 2, y: FIELD.groundY + 30,
    hw: FIELD.width / 2 + 80, hh: 30,
    mass: 0, rest: 0.1, grip: 0.8, fixed: true, id: 0, kind: 'ground',
  });
}

export function createWorld(levelIndex) {
  const level = LEVELS[levelIndex];
  const world = {
    levelIndex,
    level,
    bodies: [groundBody()],
    joints: [],
    particles: [],
    events: [],
    score: 0,
    ballsLeft: level.balls,
    spent: 0,
    won: false,
    lost: false,
    starDown: false,
    startSpots: new Map(),
    cannonAngle: -0.5,
    time: 0,
    // One seeded stream per level, only for cosmetic particles: the
    // simulation itself never reads it, so it cannot change the outcome.
    rng: createRng(1000 + levelIndex),
  };
  loadLevel(world, level);
  return world;
}

function rememberStart(world, body) {
  world.startSpots.set(body.id, { x: body.x, y: body.y });
}

function loadLevel(world, level) {
  const placed = [];
  for (const spec of level.build) {
    const body = makeBody({ ...partSpec(spec.kind, spec.x, spec.y, spec.angle ?? 0, spec.len ?? 1), id: nextId++ });
    world.bodies.push(body);
    placed.push(body);
    rememberStart(world, body);
  }
  for (const [a, b] of level.nails ?? []) {
    const bodyA = placed[a];
    const bodyB = placed[b];
    if (!bodyA || !bodyB) continue;
    // The nail sits where the two bodies actually touch — the middle of
    // their contact patch — so it pins them without a lever arm. A nail
    // halfway between their centres would hang in empty space and yank
    // both bodies around it whenever they tip a fraction of a degree.
    const contacts = findContacts(bodyA, bodyB);
    let midX = (bodyA.x + bodyB.x) / 2;
    let midY = (bodyA.y + bodyB.y) / 2;
    if (contacts.length > 0) {
      midX = contacts.reduce((sum, c) => sum + c.ax, 0) / contacts.length;
      midY = contacts.reduce((sum, c) => sum + c.ay, 0) / contacts.length;
    }
    const anchor = (body) => {
      const c = Math.cos(-body.angle);
      const s = Math.sin(-body.angle);
      const dx = midX - body.x;
      const dy = midY - body.y;
      return { x: dx * c - dy * s, y: dx * s + dy * c };
    };
    world.joints.push(makeJoint(bodyA, anchor(bodyA), bodyB, anchor(bodyB), NAIL_STRENGTH));
  }
  const star = makeBody({ ...partSpec('star', level.star.x, level.star.y, 0), id: nextId++ });
  world.bodies.push(star);
  world.star = star;
  rememberStart(world, star);
}

/** Drop a player part into the world; returns the body or null when it costs too much. */
export function addPart(world, kind, x, y, angle) {
  const body = makeBody({ ...partSpec(kind, x, y, angle), id: nextId++ });
  world.bodies.push(body);
  rememberStart(world, body);
  return body;
}

/** Remove a body (and its joints) from the world. */
export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body);
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
  world.startSpots.delete(body.id);
}

/** Pin two bodies together at (x, y) with a nail; returns the joint or null. */
export function addNail(world, a, b, x, y) {
  if (!a || !b || a === b || a.fixed || b.fixed) return null;
  const anchor = (body) => {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const dx = x - body.x;
    const dy = y - body.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  };
  const joint = makeJoint(a, anchor(a), b, anchor(b), NAIL_STRENGTH);
  world.joints.push(joint);
  return joint;
}

/** Fire the cannon along its current aim; returns false with no balls left. */
export function fireCannon(world) {
  if (world.ballsLeft <= 0 || world.won) return false;
  world.ballsLeft -= 1;
  const speed = 1150;
  const body = makeBody({
    shape: 'circle', x: CANNON.x + Math.cos(world.cannonAngle) * 46,
    y: CANNON.y + Math.sin(world.cannonAngle) * 46,
    vx: Math.cos(world.cannonAngle) * speed,
    vy: Math.sin(world.cannonAngle) * speed,
    mass: CANNONBALL.mass, rest: CANNONBALL.rest, grip: CANNONBALL.grip,
    radius: CANNONBALL.radius, id: nextId++, kind: 'cannonball',
  });
  world.bodies.push(body);
  rememberStart(world, body);
  world.events.push({ type: 'fire', x: body.x, y: body.y });
  return true;
}

/** The body under point (x, y), topmost first, or null. */
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const b = world.bodies[i];
    if (b.fixed) continue;
    if (b.shape === 'circle') {
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= b.radius * b.radius) return b;
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const lx = (x - b.x) * c - (y - b.y) * s;
      const ly = (x - b.x) * s + (y - b.y) * c;
      if (Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hh) return b;
    }
  }
  return null;
}

/** Two bodies that overlap point (x, y), for the nail tool. */
export function bodiesAt(world, x, y) {
  const found = [];
  for (const b of world.bodies) {
    if (b.fixed) continue;
    if (b.shape === 'circle') {
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= (b.radius + 6) * (b.radius + 6)) found.push(b);
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const lx = (x - b.x) * c - (y - b.y) * s;
      const ly = (x - b.x) * s + (y - b.y) * c;
      if (Math.abs(lx) <= b.hw + 6 && Math.abs(ly) <= b.hh + 6) found.push(b);
    }
  }
  return found;
}

function burst(world, x, y, count, colour) {
  // Directions and speeds come from the world's seeded stream, so a burst
  // looks natural instead of perfectly ringed, and stays reproducible.
  for (let i = 0; i < count; i += 1) {
    const a = world.rng.next() * Math.PI * 2;
    const speed = 50 + Math.abs(world.rng.gauss()) * 70;
    world.particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 60,
      life: 0.5 + Math.abs(world.rng.gauss()) * 0.2,
      age: 0,
      size: 3 + Math.abs(world.rng.gauss()) * 2,
      colour,
    });
  }
}

/** Advance the world one fixed step and collect this step's events. */
export function stepWorld(world, dt) {
  world.time += dt;
  world.events.length = 0;
  const broken = stepPhysics(world.bodies, world.joints, dt);
  for (const event of broken) {
    const midX = (event.joint.a.x + event.joint.b.x) / 2;
    const midY = (event.joint.a.y + event.joint.b.y) / 2;
    burst(world, midX, midY, 10, '#d8c49a');
    world.score += 50;
    world.events.push({ type: 'break', x: midX, y: midY });
  }
  // Destruction points: a part that has travelled far from where it started
  // pays out once, the first step it crosses the line.
  for (const body of world.bodies) {
    if (body.fixed || body.kind === 'cannonball') continue;
    const start = world.startSpots.get(body.id);
    if (!start || body.scored) continue;
    const moved = Math.hypot(body.x - start.x, body.y - start.y);
    if (moved > 130) {
      body.scored = true;
      const points = body.kind === 'star' ? 200 : 25;
      world.score += points;
      burst(world, body.x, body.y, 8, '#f2c94c');
      world.events.push({ type: 'score', x: body.x, y: body.y, points });
    }
  }
  // The star counts as down once it has been knocked a good way from where
  // it started. Displacement, not height: a star that starts on the ground
  // (level 3) is not down just for sitting there.
  if (!world.starDown) {
    const star = world.star;
    const start = world.startSpots.get(star.id);
    const moved = start ? Math.hypot(star.x - start.x, star.y - start.y) : 0;
    if (moved > 150) {
      world.starDown = true;
      world.won = true;
      world.events.push({ type: 'win', x: star.x, y: star.y });
      burst(world, star.x, star.y, 26, '#f2c94c');
    }
  }
  // A spent level with the star still standing is lost once everything rests.
  if (!world.won && !world.lost && world.ballsLeft === 0) {
    let moving = false;
    for (const body of world.bodies) {
      if (body.fixed) continue;
      if (Math.hypot(body.vx, body.vy) > 25 || Math.abs(body.spin) > 0.4) {
        moving = true;
        break;
      }
    }
    if (!moving && world.time > 2) world.lost = true;
  }
  // Particles drift and fade.
  for (const p of world.particles) {
    p.age += dt;
    p.vy += GRAVITY * 0.25 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life);
  return world.events;
}

/** Rebuild the world from scratch for the same level. */
export function resetWorld(world) {
  const fresh = createWorld(world.levelIndex);
  world.bodies = fresh.bodies;
  world.joints = fresh.joints;
  world.particles = [];
  world.events = [];
  world.score = 0;
  world.ballsLeft = fresh.ballsLeft;
  world.spent = 0;
  world.won = false;
  world.lost = false;
  world.starDown = false;
  world.star = fresh.star;
  world.startSpots = fresh.startSpots;
  world.time = 0;
}
