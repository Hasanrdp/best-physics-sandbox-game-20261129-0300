// Tumbleforge's physics: small rigid bodies (circles and boxes) under gravity,
// solved with semi-implicit Euler and sequential impulses. Fixed steps only,
// no wall-clock anywhere, so the same inputs always give the same world.
//
// A body is a plain object:
//   { shape: 'circle' | 'box', x, y, vx, vy, angle, spin,
//     invMass, invInertia, rest, grip, hw, hh, radius, fixed, id, kind }
// Boxes carry half-width hw and half-height hh; circles carry radius.
// `fixed` bodies (the ground) never move. `kind` is the part name, used by
// scoring and the renderer, and never affects the solver.

export const GRAVITY = 1500;

const SUBSTEPS = 2;
const CONTACT_ITERATIONS = 40;
const JOINT_ITERATIONS = 6;
// Restitution only kicks in above this approach speed, so resting stacks
// do not jitter; positional error is corrected a little each iteration.
const BOUNCE_SPEED = 70;
const SLOP = 0.4;
const CORRECTION = 0.25;
// How far outside a box a corner may sit and still count as a contact
// point (see pointInBox): keeps both corners of a slightly tipped box in
// the solve, so its contacts stay symmetric instead of torquing it over.
const CONTACT_SLOP = 2.5;
// A slow body that is touching something is settling, not sliding: bleed
// off its sideways and rotational creep each substep so a stack comes to
// rest instead of walking apart. Vertical speed is never damped (gravity
// owns it, and the contacts cancel it).
const CREEP_SPEED = 60;
const CREEP_DAMPING = 0.94;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function bodyInertia(body) {
  if (body.shape === 'circle') return 0.5 * body.mass * body.radius * body.radius;
  return (body.mass * (4 * body.hw * body.hw + 4 * body.hh * body.hh)) / 12;
}

export function makeBody(spec) {
  const body = {
    shape: spec.shape,
    x: spec.x,
    y: spec.y,
    vx: spec.vx ?? 0,
    vy: spec.vy ?? 0,
    angle: spec.angle ?? 0,
    spin: spec.spin ?? 0,
    mass: spec.mass ?? 1,
    rest: spec.rest ?? 0.15,
    grip: spec.grip ?? 0.6,
    hw: spec.hw ?? 0,
    hh: spec.hh ?? 0,
    radius: spec.radius ?? 0,
    fixed: !!spec.fixed,
    id: spec.id ?? 0,
    kind: spec.kind ?? 'part',
    awake: true,
    contacts: 0,
  };
  body.invMass = body.fixed || body.mass <= 0 ? 0 : 1 / body.mass;
  const inertia = body.fixed ? 0 : bodyInertia(body);
  body.invInertia = inertia > 0 ? 1 / inertia : 0;
  return body;
}

// ---- geometry helpers -------------------------------------------------------

function boxAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { ax: c, ay: s, bx: -s, by: c };
}

function boxCorners(body) {
  const { ax, ay, bx, by } = boxAxes(body);
  const hw = body.hw;
  const hh = body.hh;
  return [
    { x: body.x + ax * hw + bx * hh, y: body.y + ay * hw + by * hh },
    { x: body.x + ax * hw - bx * hh, y: body.y + ay * hw - by * hh },
    { x: body.x - ax * hw - bx * hh, y: body.y - ay * hw - by * hh },
    { x: body.x - ax * hw + bx * hh, y: body.y - ay * hw + by * hh },
  ];
}

function pointInBox(px, py, box) {
  const dx = px - box.x;
  const dy = py - box.y;
  const { ax, ay, bx, by } = boxAxes(box);
  const lx = dx * ax + dy * ay;
  const ly = dx * bx + dy * by;
  // A generous tolerance: a box that has tipped a fraction of a degree
  // lifts one corner a pixel or two, and its contact must still count at
  // both corners — a single-corner contact torques the box further over,
  // which is how a resting stack walks itself apart.
  return Math.abs(lx) <= box.hw + CONTACT_SLOP && Math.abs(ly) <= box.hh + CONTACT_SLOP;
}

// ---- collision detection ----------------------------------------------------

// Each contact: { ax, ay (body A point), bx, by (body B point),
// nx, ny (normal, from A to B), depth, rest, grip }.
function collideCircleCircle(a, b, out) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.radius + b.radius;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  out.push({
    ax: a.x + nx * a.radius, ay: a.y + ny * a.radius,
    bx: b.x - nx * b.radius, by: b.y - ny * b.radius,
    nx, ny, depth: rr - d,
    rest: Math.max(a.rest, b.rest), grip: Math.min(a.grip, b.grip),
  });
}

function collideCircleBox(circle, box, out) {
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const { ax, ay, bx, by } = boxAxes(box);
  const lx = clamp(dx * ax + dy * ay, -box.hw, box.hw);
  const ly = clamp(dx * bx + dy * by, -box.hh, box.hh);
  const px = box.x + ax * lx + bx * ly;
  const py = box.y + ay * lx + by * ly;
  let nx = circle.x - px;
  let ny = circle.y - py;
  const d2 = nx * nx + ny * ny;
  if (d2 >= circle.radius * circle.radius) return;
  let depth;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    nx /= d;
    ny /= d;
    depth = circle.radius - d;
  } else {
    // Centre inside the box: push out along the shallowest axis.
    const ex = box.hw - Math.abs(lx);
    const ey = box.hh - Math.abs(ly);
    if (ex < ey) {
      nx = lx >= 0 ? ax : -ax;
      ny = lx >= 0 ? ay : -ay;
      depth = ex + circle.radius;
    } else {
      nx = ly >= 0 ? bx : -bx;
      ny = ly >= 0 ? by : -by;
      depth = ey + circle.radius;
    }
  }
  out.push({
    ax: circle.x - nx * circle.radius, ay: circle.y - ny * circle.radius,
    bx: px, by: py,
    nx: -nx, ny: -ny, depth,
    rest: Math.max(circle.rest, box.rest), grip: Math.min(circle.grip, box.grip),
  });
}

function projectBox(box, nx, ny) {
  const { ax, ay, bx, by } = boxAxes(box);
  const r = box.hw * Math.abs(nx * ax + ny * ay) + box.hh * Math.abs(nx * bx + ny * by);
  const c = box.x * nx + box.y * ny;
  return { min: c - r, max: c + r };
}

function collideBoxBox(a, b, out) {
  const axes = [];
  const aa = boxAxes(a);
  const ab = boxAxes(b);
  axes.push([aa.ax, aa.ay], [aa.bx, aa.by], [ab.ax, ab.ay], [ab.bx, ab.by]);
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const [nx, ny] of axes) {
    const pa = projectBox(a, nx, ny);
    const pb = projectBox(b, nx, ny);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = [nx, ny];
    }
  }
  let [nx, ny] = bestAxis;
  // Snap a nearly world-aligned normal onto the world axis. A resting
  // stack tips a fraction of a degree, and the tilted SAT axis of the
  // tipped box would push it sideways a little every step — a sideways
  // push that grows the tip, which grows the push. An exactly vertical
  // normal can only hold the stack up, never shove it sideways.
  if (Math.abs(nx) > 0.98) {
    nx = Math.sign(nx);
    ny = 0;
  } else if (Math.abs(ny) > 0.98) {
    nx = 0;
    ny = Math.sign(ny);
  }
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact points: vertices of each box inside the other, deepest two kept.
  const points = [];
  for (const corner of boxCorners(a)) {
    if (pointInBox(corner.x, corner.y, b)) points.push(corner);
  }
  for (const corner of boxCorners(b)) {
    if (pointInBox(corner.x, corner.y, a)) points.push(corner);
  }
  if (points.length === 0) {
    // Edge crossing without a vertex inside: fall back to the midpoint
    // between the centres, pushed onto the shallower box's face.
    points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  // Keep the two points farthest apart along the contact's tangent, not
  // the first two found: a plank resting on two crates meets four corners,
  // and the first two can both sit on one crate, leaving the plank
  // supported on one side only so it tips and slides. The extremes span
  // the whole support, which is what holds a stack upright.
  let kept = points;
  if (points.length > 2) {
    const tx = -ny;
    const ty = nx;
    const sorted = points.slice().sort((p, q) => (p.x * tx + p.y * ty) - (q.x * tx + q.y * ty));
    kept = [sorted[0], sorted[sorted.length - 1]];
  }
  for (const p of kept) {
    out.push({
      ax: p.x, ay: p.y, bx: p.x, by: p.y,
      nx, ny, depth: bestDepth,
      rest: Math.max(a.rest, b.rest), grip: Math.min(a.grip, b.grip),
    });
  }
}

export function findContacts(a, b) {
  const out = [];
  if (a.shape === 'circle' && b.shape === 'circle') collideCircleCircle(a, b, out);
  else if (a.shape === 'circle') collideCircleBox(a, b, out);
  else if (b.shape === 'circle') {
    collideCircleBox(b, a, out);
    // The helper above wrote the normal from the circle (B) to the box (A);
    // flip it so it always runs from A to B.
    for (const c of out) {
      c.nx = -c.nx;
      c.ny = -c.ny;
      const tx = c.ax;
      const ty = c.ay;
      c.ax = c.bx;
      c.ay = c.by;
      c.bx = tx;
      c.by = ty;
    }
  } else collideBoxBox(a, b, out);
  return out;
}

// ---- impulse solver ---------------------------------------------------------

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.spin += body.invInertia * (rx * iy - ry * ix);
}

function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { vx: body.vx - body.spin * ry, vy: body.vy + body.spin * rx };
}

function solveContact(a, b, c) {
  const va = pointVelocity(a, c.ax, c.ay);
  const vb = pointVelocity(b, c.bx, c.by);
  const rvx = vb.vx - va.vx;
  const rvy = vb.vy - va.vy;
  const vn = rvx * c.nx + rvy * c.ny;
  if (vn > 0) return 0;
  const rax = c.ax - a.x;
  const ray = c.ay - a.y;
  const rbx = c.bx - b.x;
  const rby = c.by - b.y;
  const rnA = rax * c.ny - ray * c.nx;
  const rnB = rbx * c.ny - rby * c.nx;
  const mass = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  if (mass === 0) return 0;
  const rest = vn < -BOUNCE_SPEED ? c.rest : 0;
  let jn = (-(vn * (1 + rest))) / mass;
  // Friction along the tangent, clamped to the normal impulse.
  const tx = -c.ny;
  const ty = c.nx;
  const vt = rvx * tx + rvy * ty;
  const rtA = rax * ty - ray * tx;
  const rtB = rbx * ty - rby * tx;
  const massT = a.invMass + b.invMass + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
  let jt = massT === 0 ? 0 : -vt / massT;
  jt = clamp(jt, -jn * c.grip, jn * c.grip);
  applyImpulse(a, -(c.nx * jn + tx * jt), -(c.ny * jn + ty * jt), c.ax, c.ay);
  applyImpulse(b, c.nx * jn + tx * jt, c.ny * jn + ty * jt, c.bx, c.by);
  return jn;
}

function correctPosition(a, b, c) {
  const total = a.invMass + b.invMass;
  if (total === 0) return;
  const push = Math.max(c.depth - SLOP, 0) * CORRECTION / total;
  a.x -= c.nx * push * a.invMass;
  a.y -= c.ny * push * a.invMass;
  b.x += c.nx * push * b.invMass;
  b.y += c.ny * push * b.invMass;
}

// ---- joints (nails) ---------------------------------------------------------

// A joint pins a point on body A to a point on body B. `la`/`lb` are the
// anchor offsets in each body's local frame. It breaks when the impulse
// needed to hold it exceeds `strength` for one step.
export function makeJoint(a, la, b, lb, strength) {
  return {
    a, b,
    lax: la.x, lay: la.y, lbx: lb.x, lby: lb.y,
    strength, broken: false, load: 0,
  };
}

function jointWorldPoint(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function solveJoint(joint, dt) {
  if (joint.broken) return 0;
  const pa = jointWorldPoint(joint.a, joint.lax, joint.lay);
  const pb = jointWorldPoint(joint.b, joint.lbx, joint.lby);
  const ex = pb.x - pa.x;
  const ey = pb.y - pa.y;
  const dist = Math.hypot(ex, ey);
  if (dist < 1e-6) return 0;
  const nx = ex / dist;
  const ny = ey / dist;
  const va = pointVelocity(joint.a, pa.x, pa.y);
  const vb = pointVelocity(joint.b, pb.x, pb.y);
  const rvx = vb.vx - va.vx;
  const rvy = vb.vy - va.vy;
  const rax = pa.x - joint.a.x;
  const ray = pa.y - joint.a.y;
  const rbx = pb.x - joint.b.x;
  const rby = pb.y - joint.b.y;
  const rnA = rax * ny - ray * nx;
  const rnB = rbx * ny - rby * nx;
  const mass = joint.a.invMass + joint.b.invMass
    + joint.a.invInertia * rnA * rnA + joint.b.invInertia * rnB * rnB;
  if (mass === 0) return 0;
  // Baumgarte bias pulls the anchors together over the step.
  const bias = (0.2 / dt) * dist;
  const lambda = (-(rvx * nx + rvy * ny) - bias) / mass;
  applyImpulse(joint.a, -nx * lambda, -ny * lambda, pa.x, pa.y);
  applyImpulse(joint.b, nx * lambda, ny * lambda, pb.x, pb.y);
  return Math.abs(lambda);
}

// ---- the world step ---------------------------------------------------------

// Advance every body by `dt` seconds. Contacts and joints are solved in
// substeps so tall stacks stay calm. Returns the events of this step:
// [{ type: 'break', joint }, ...] for joints that snapped.
export function stepPhysics(bodies, joints, dt) {
  const events = [];
  const h = dt / SUBSTEPS;
  for (let sub = 0; sub < SUBSTEPS; sub += 1) {
    for (const body of bodies) {
      if (body.fixed) continue;
      body.vy += GRAVITY * h;
      body.vx *= 0.999;
      body.vy *= 0.999;
      body.spin *= 0.995;
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.angle += body.spin * h;
    }
    const contacts = [];
    for (const body of bodies) body.contacts = 0;
    for (let i = 0; i < bodies.length; i += 1) {
      for (let j = i + 1; j < bodies.length; j += 1) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        const found = findContacts(a, b);
        if (found.length > 0) {
          a.contacts += found.length;
          b.contacts += found.length;
        }
        for (const c of found) contacts.push([a, b, c]);
      }
    }
    // Bleed off the sideways and rotational creep of slow bodies that are
    // touching something, before the solver runs, so a stack settles
    // instead of walking apart a pixel at a time.
    for (const body of bodies) {
      if (body.fixed || body.contacts === 0) continue;
      if (Math.hypot(body.vx, body.vy) < CREEP_SPEED) {
        body.vx *= CREEP_DAMPING;
        body.spin *= CREEP_DAMPING;
      }
    }
    // Solve the contacts, alternating direction each pass: a fixed order
    // leaves a systematic spin bias (the first contact of a pair always
    // wins a little), and that bias rotates a resting stack a fraction of
    // a degree every step until it walks apart.
    for (let iter = 0; iter < CONTACT_ITERATIONS; iter += 1) {
      if (iter % 2 === 0) {
        for (const [a, b, c] of contacts) solveContact(a, b, c);
      } else {
        for (let k = contacts.length - 1; k >= 0; k -= 1) {
          const [a, b, c] = contacts[k];
          solveContact(a, b, c);
        }
      }
    }
    for (const [a, b, c] of contacts) correctPosition(a, b, c);
    for (const joint of joints) {
      if (joint.broken) continue;
      let peak = 0;
      for (let iter = 0; iter < JOINT_ITERATIONS; iter += 1) {
        peak = Math.max(peak, solveJoint(joint, h));
      }
      joint.load = peak;
      if (peak > joint.strength) {
        joint.broken = true;
        events.push({ type: 'break', joint });
      }
    }
    // A body that is touching something and barely moving has come to rest.
    // Freeze it HERE, at the end of the substep, before the next substep
    // integrates: the contact solve always leaves a hair of residual spin,
    // and integrating that hair every substep is what rotates a resting
    // stack a fraction of a degree at a time until it walks apart.
    for (const body of bodies) {
      if (body.fixed || body.contacts === 0) continue;
      if (Math.hypot(body.vx, body.vy) < 4 && Math.abs(body.spin) < 0.05) {
        body.vx = 0;
        body.vy = 0;
        body.spin = 0;
      }
    }
  }
  return events;
}
