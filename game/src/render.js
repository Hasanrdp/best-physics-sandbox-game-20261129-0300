// Every pixel Tumbleforge draws: the sky, the ground and its chasm, the
// parts, the effects, and the interface (top bar, challenge tabs, toolbar,
// banners). The toolbar and tabs are drawn here and hit-tested here too, so
// what you see is exactly what you can click.

import { GAP_X0, GAP_X1, GROUND_Y, LEDGE, PIT_FLOOR_Y, WATER_Y, WORLD_H, WORLD_W } from './physics.js';
import { CHALLENGES, FLAG, RINGS } from './levels.js';

export const TOOLBAR_Y = 704;
export const TOPBAR_H = 44;

export const TOOLS = [
  { id: 'plank', label: 'Plank', key: '1' },
  { id: 'box', label: 'Crate', key: '2' },
  { id: 'ball', label: 'Ball', key: '3' },
  { id: 'wheel', label: 'Wheel', key: '4' },
  { id: 'balloon', label: 'Balloon', key: '5' },
  { id: 'rocket', label: 'Rocket', key: '6' },
  { id: 'bomb', label: 'Bomb', key: '7' },
  { id: 'rope', label: 'Rope', key: '8' },
  { id: 'wrecker', label: 'Wrecker', key: '9' },
  { id: 'grab', label: 'Grab', key: '0' },
  { id: 'eraser', label: 'Erase', key: 'e' },
];

export const ACTIONS = [
  { id: 'pause', label: 'Pause', key: 'space' },
  { id: 'clear', label: 'Clear', key: 'c' },
  { id: 'go', label: 'GO!', key: 'g' },
];

export function toolbarButtons() {
  const buttons = [];
  const w = 82;
  const gap = 4;
  let x = 8;
  for (const t of TOOLS) {
    buttons.push({ ...t, x, y: TOOLBAR_Y + 8, w, h: 48, action: false });
    x += w + gap;
  }
  x = WORLD_W - 8 - ACTIONS.length * (w + gap) + gap;
  for (const a of ACTIONS) {
    buttons.push({ ...a, x, y: TOOLBAR_Y + 8, w, h: 48, action: true });
    x += w + gap;
  }
  return buttons;
}

export function challengeTabs() {
  const tabs = [];
  const w = 118;
  const gap = 6;
  let x = 250;
  for (const c of CHALLENGES) {
    tabs.push({ id: c.id, label: c.short, x, y: 6, w, h: 32 });
    x += w + gap;
  }
  return tabs;
}

export function toolbarHit(x, y) {
  for (const b of toolbarButtons()) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

export function challengeTabHit(x, y) {
  for (const t of challengeTabs()) {
    if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return t;
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#7ec8f2');
  sky.addColorStop(0.6, '#a8dcf5');
  sky.addColorStop(1, '#ffe9b8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, GROUND_Y);
  // Sun with soft rays, top right.
  const sx = 1120;
  const sy = 90;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = '#ffd94d';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(44, -5);
    ctx.lineTo(62, 0);
    ctx.lineTo(44, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath();
  ctx.arc(sx, sy, 38, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 277 + time * 6) % (WORLD_W + 240)) - 120;
    const cy = 60 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 6, 38, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 36, cy + 7, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#8fc98a';
  ctx.beginPath();
  ctx.ellipse(220, GROUND_Y + 10, 340, 90, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7cbf7a';
  ctx.beginPath();
  ctx.ellipse(1020, GROUND_Y + 10, 380, 110, 0, Math.PI, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, time) {
  // Dirt below the grass line, with the chasm cut out of it.
  const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, TOOLBAR_Y);
  dirt.addColorStop(0, '#8a5a32');
  dirt.addColorStop(1, '#6b4423');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, GROUND_Y, GAP_X0, TOOLBAR_Y - GROUND_Y);
  ctx.fillRect(GAP_X1, GROUND_Y, WORLD_W - GAP_X1, TOOLBAR_Y - GROUND_Y);
  // Chasm walls.
  ctx.fillStyle = '#5d3a1e';
  ctx.fillRect(GAP_X0 - 6, GROUND_Y, 6, PIT_FLOOR_Y - GROUND_Y);
  ctx.fillRect(GAP_X1, GROUND_Y, 6, PIT_FLOOR_Y - GROUND_Y);
  // Water at the bottom of the chasm.
  const water = ctx.createLinearGradient(0, WATER_Y, 0, PIT_FLOOR_Y);
  water.addColorStop(0, '#4db2e8');
  water.addColorStop(1, '#1f7fc4');
  ctx.fillStyle = water;
  ctx.fillRect(GAP_X0, WATER_Y, GAP_X1 - GAP_X0, PIT_FLOOR_Y - WATER_Y);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = WATER_Y + 6 + i * 8;
    ctx.beginPath();
    for (let x = GAP_X0 + 4; x <= GAP_X1 - 4; x += 16) {
      const yy = wy + Math.sin(x * 0.08 + time * 2 + i) * 2;
      if (x === GAP_X0 + 4) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Grass on top, with a wavy edge.
  ctx.fillStyle = '#58a34a';
  for (const [x0, x1] of [[0, GAP_X0], [GAP_X1, WORLD_W]]) {
    ctx.beginPath();
    ctx.moveTo(x0, GROUND_Y);
    for (let x = x0; x <= x1; x += 20) {
      ctx.lineTo(x, GROUND_Y - 4 + Math.sin(x * 0.15) * 2);
    }
    ctx.lineTo(x1, GROUND_Y + 12);
    ctx.lineTo(x0, GROUND_Y + 12);
    ctx.closePath();
    ctx.fill();
  }
  // The tower ledge: a wooden platform on two posts.
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(LEDGE.x0, LEDGE.y, LEDGE.x1 - LEDGE.x0, 12);
  ctx.fillStyle = '#9c6b3f';
  ctx.fillRect(LEDGE.x0, LEDGE.y, LEDGE.x1 - LEDGE.x0, 5);
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(LEDGE.x0 + 14, LEDGE.y + 12, 10, GROUND_Y - LEDGE.y - 12);
  ctx.fillRect(LEDGE.x1 - 24, LEDGE.y + 12, 10, GROUND_Y - LEDGE.y - 12);
}

function drawRings(ctx, game, time) {
  if (game.challengeId !== 'rocket') return;
  for (let i = 0; i < RINGS.length; i++) {
    const ring = RINGS[i];
    const hit = game.ringsHit.has(i);
    ctx.save();
    ctx.translate(ring.x, ring.y);
    ctx.strokeStyle = hit ? '#37c978' : '#ffb020';
    ctx.lineWidth = hit ? 7 : 6;
    ctx.beginPath();
    ctx.arc(0, 0, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, ring.r - 7, 0, Math.PI * 2);
    ctx.stroke();
    if (hit) {
      ctx.fillStyle = '#37c978';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', 0, 2);
    } else {
      ctx.fillStyle = '#8a5a12';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i + 1}`, 0, 1);
    }
    ctx.restore();
  }
}

function drawFlag(ctx, game, time) {
  if (game.challengeId !== 'bridge') return;
  const { x, y } = FLAG;
  ctx.strokeStyle = '#3a3f46';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 96);
  ctx.stroke();
  const wave = Math.sin(time * 5) * 5;
  ctx.fillStyle = '#37c978';
  ctx.beginPath();
  ctx.moveTo(x, y - 96);
  ctx.lineTo(x + 44, y - 84 + wave);
  ctx.lineTo(x, y - 70);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#333';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLAG', x + 2, y + 18);
}

function drawPlank(ctx, part) {
  const [a, b] = part.particles;
  if (!a || !b) return;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  ctx.save();
  ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
  ctx.rotate(angle);
  ctx.fillStyle = '#b07a3e';
  roundRect(ctx, -len / 2, -7, len, 14, 5);
  ctx.fill();
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122,82,48,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-len / 2 + 6, -2);
  ctx.lineTo(len / 2 - 6, -2);
  ctx.moveTo(-len / 2 + 6, 3);
  ctx.lineTo(len / 2 - 6, 3);
  ctx.stroke();
  // Bolt heads at both ends.
  ctx.fillStyle = '#5d3a1e';
  ctx.beginPath();
  ctx.arc(-len / 2 + 7, 0, 3, 0, Math.PI * 2);
  ctx.arc(len / 2 - 7, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBox(ctx, part) {
  const corners = part.data.corners;
  if (!corners || corners.length !== 4) return;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fillStyle = part.data.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cross brace and corner rivets.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  ctx.lineTo(corners[2].x, corners[2].y);
  ctx.moveTo(corners[1].x, corners[1].y);
  ctx.lineTo(corners[3].x, corners[3].y);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (const c of corners) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, part) {
  const p = part.particles[0];
  if (!p) return;
  const r = part.data.radius;
  const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, part.data.color);
  g.addColorStop(1, '#7a1f1f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawWheel(ctx, part) {
  const p = part.particles[0];
  if (!p) return;
  const r = part.data.radius;
  ctx.fillStyle = '#33393f';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#565e66';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cfd6dd';
  ctx.lineWidth = 3;
  const angle = part.data.angle || 0;
  for (let i = 0; i < 3; i++) {
    const a = angle + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * r * 0.8, p.y + Math.sin(a) * r * 0.8);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8b93f';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBalloon(ctx, part, time) {
  const p = part.particles[0];
  if (!p) return;
  const r = part.data.radius;
  const sway = Math.sin(time * 2 + p.id) * 3;
  // String.
  ctx.strokeStyle = '#6b7280';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + r * 0.9);
  ctx.quadraticCurveTo(p.x + sway, p.y + r + 16, p.x + sway * 1.4, p.y + r + 30);
  ctx.stroke();
  // Envelope.
  const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.4, r * 0.1, p.x, p.y, r * 1.1);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.3, part.data.color);
  g.addColorStop(1, '#8a2a52');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * 0.85, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(p.x - r * 0.3, p.y - r * 0.45, r * 0.18, r * 0.3, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawRocket(ctx, part, time) {
  const [nose, tail] = part.particles;
  if (!nose || !tail) return;
  const angle = Math.atan2(nose.y - tail.y, nose.x - tail.x);
  const cx = (nose.x + tail.x) / 2;
  const cy = (nose.y + tail.y) / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  // Flame while the motor burns.
  if (part.data.thrusting && part.data.fuel > 0) {
    const flick = 14 + Math.sin(time * 40) * 5;
    const fg = ctx.createLinearGradient(-18, 0, -18 - flick - 18, 0);
    fg.addColorStop(0, '#ffd94d');
    fg.addColorStop(0.5, '#ff7a2f');
    fg.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-16, -7);
    ctx.lineTo(-18 - flick - 14, 0);
    ctx.lineTo(-16, 7);
    ctx.closePath();
    ctx.fill();
  }
  // Body.
  ctx.fillStyle = '#f2f2f2';
  roundRect(ctx, -18, -8, 36, 16, 7);
  ctx.fill();
  ctx.strokeStyle = '#9aa3ab';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Nose cone and fins.
  ctx.fillStyle = '#e14b4b';
  ctx.beginPath();
  ctx.moveTo(18, -8);
  ctx.lineTo(30, 0);
  ctx.lineTo(18, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e14b4b';
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(-22, -16);
  ctx.lineTo(-10, -8);
  ctx.closePath();
  ctx.moveTo(-14, 8);
  ctx.lineTo(-22, 16);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  // Window.
  ctx.fillStyle = '#7ec8f2';
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5b8dd9';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  // Fuel bar above the rocket.
  if (part.data.fuel < 4) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(cx - 18, cy - 34, 36, 5);
    ctx.fillStyle = '#ff7a2f';
    ctx.fillRect(cx - 17, cy - 33, 34 * (part.data.fuel / 4), 3);
  }
}

function drawBomb(ctx, part, time) {
  const p = part.particles[0];
  if (!p) return;
  const r = part.data.radius;
  const blink = part.data.fuse < 1 && Math.sin(time * 18) > 0;
  const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, '#6b7280');
  g.addColorStop(0.4, '#22252a');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = blink ? '#7a1f1f' : g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(p.x - r * 0.35, p.y - r * 0.4, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  // Fuse with a spark.
  ctx.strokeStyle = '#b07a3e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - r);
  ctx.quadraticCurveTo(p.x + 6, p.y - r - 10, p.x + 12, p.y - r - 8);
  ctx.stroke();
  const sx = p.x + 12 + Math.sin(time * 30) * 2;
  const sy = p.y - r - 8 + Math.cos(time * 26) * 2;
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawRope(ctx, part) {
  ctx.strokeStyle = '#8a6b45';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  let started = false;
  for (const p of part.particles) {
    if (p.dead) continue;
    if (!started) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function drawWrecker(ctx, part) {
  const { anchor, ball } = part.data;
  ctx.strokeStyle = '#565e66';
  ctx.lineWidth = 3;
  ctx.beginPath();
  let started = false;
  for (const p of part.particles) {
    if (p.dead || p === ball) continue;
    if (!started) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  // Crane arm from the top of the screen to the anchor.
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(anchor.x - 60, 0);
  ctx.lineTo(anchor.x, anchor.y);
  ctx.stroke();
  ctx.fillStyle = '#b07a3e';
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 7, 0, Math.PI * 2);
  ctx.fill();
  if (ball && !ball.dead) {
    const g = ctx.createRadialGradient(ball.x - 10, ball.y - 12, 4, ball.x, ball.y, 30);
    g.addColorStop(0, '#8a939e');
    g.addColorStop(0.5, '#3a3f46');
    g.addColorStop(1, '#14161a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(ball.x - 10, ball.y - 12, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCart(ctx, part) {
  const { body, wheels, wheelParts } = part.data;
  if (body) drawBox(ctx, body);
  (wheels || []).forEach((w, i) => {
    const sub = (wheelParts || [])[i];
    const fake = { particles: [w], data: { radius: 15, angle: sub ? sub.data.angle || 0 : 0 } };
    drawWheel(ctx, fake);
  });
}

function drawAnchor(ctx, part) {
  const p = part.particles[0];
  if (!p) return;
  ctx.fillStyle = '#6b7280';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPart(ctx, part, game, time) {
  switch (part.kind) {
    case 'plank':
      drawPlank(ctx, part);
      break;
    case 'box':
      drawBox(ctx, part);
      break;
    case 'ball':
      drawBall(ctx, part);
      break;
    case 'wheel':
      drawWheel(ctx, part);
      break;
    case 'balloon':
      drawBalloon(ctx, part, time);
      break;
    case 'rocket':
      drawRocket(ctx, part, time);
      break;
    case 'bomb':
      drawBomb(ctx, part, time);
      break;
    case 'rope':
      drawRope(ctx, part);
      break;
    case 'wrecker':
      drawWrecker(ctx, part);
      break;
    case 'cart':
      drawCart(ctx, part);
      break;
    case 'anchor':
      drawAnchor(ctx, part);
      break;
    default:
      break;
  }
}

function drawFx(ctx, world) {
  for (const f of world.fx) {
    if (f.kind === 'spark') {
      ctx.fillStyle = `rgba(255, ${140 + Math.floor(80 * f.life)}, 40, ${Math.min(1, f.life * 2)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * f.life * 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.kind === 'smoke') {
      ctx.fillStyle = `rgba(120,120,120,${Math.min(0.5, f.life * 0.4)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * (1.6 - f.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (f.kind === 'dust') {
      ctx.fillStyle = `rgba(190,170,140,${Math.min(0.7, f.life)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.kind === 'confetti') {
      ctx.fillStyle = f.color;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.life * 6);
      ctx.fillRect(-f.size / 2, -f.size / 4, f.size, f.size / 2);
      ctx.restore();
    }
  }
}

function drawToolIcon(ctx, tool, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#e5e7eb';
  ctx.fillStyle = '#e5e7eb';
  ctx.lineWidth = 2;
  switch (tool.id) {
    case 'plank':
      ctx.rotate(-0.5);
      ctx.fillStyle = '#d9a05f';
      ctx.fillRect(-13, -4, 26, 8);
      break;
    case 'box':
      ctx.fillStyle = '#7fb0f2';
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeStyle = '#3f6db3';
      ctx.strokeRect(-10, -10, 20, 20);
      break;
    case 'ball':
      ctx.fillStyle = '#e14b4b';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'wheel':
      ctx.fillStyle = '#33393f';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8b93f';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'balloon':
      ctx.fillStyle = '#e86aa8';
      ctx.beginPath();
      ctx.ellipse(0, -3, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(-3, 14);
      ctx.stroke();
      break;
    case 'rocket':
      ctx.fillStyle = '#f2f2f2';
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(7, 6);
      ctx.lineTo(-7, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e14b4b';
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(4, -4);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();
      break;
    case 'bomb':
      ctx.fillStyle = '#22252a';
      ctx.beginPath();
      ctx.arc(0, 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(9, -11);
      ctx.stroke();
      break;
    case 'rope':
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.quadraticCurveTo(-4, -8, 4, 4);
      ctx.quadraticCurveTo(8, 10, 12, -6);
      ctx.stroke();
      break;
    case 'wrecker':
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.fillStyle = '#565e66';
      ctx.beginPath();
      ctx.arc(0, 6, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'grab':
      ctx.beginPath();
      ctx.arc(0, -2, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-7, 2);
      ctx.lineTo(-11, 10);
      ctx.moveTo(0, 5);
      ctx.lineTo(0, 12);
      ctx.moveTo(7, 2);
      ctx.lineTo(11, 10);
      ctx.stroke();
      break;
    case 'eraser':
      ctx.fillStyle = '#f2a5c0';
      ctx.save();
      ctx.rotate(-0.4);
      ctx.fillRect(-11, -6, 22, 12);
      ctx.restore();
      break;
    default:
      break;
  }
  ctx.restore();
}

function drawTopBar(ctx, game) {
  ctx.fillStyle = 'rgba(20,28,38,0.88)';
  ctx.fillRect(0, 0, WORLD_W, TOPBAR_H);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TUMBLEFORGE', 14, TOPBAR_H / 2 + 1);
  for (const tab of challengeTabs()) {
    const active = tab.id === game.challengeId;
    ctx.fillStyle = active ? '#ffd94d' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, tab.x, tab.y, tab.w, tab.h, 7);
    ctx.fill();
    ctx.fillStyle = active ? '#1c2430' : '#e5e7eb';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tab.label, tab.x + tab.w / 2, tab.y + tab.h / 2 + 1);
  }
  const challenge = CHALLENGES.find((c) => c.id === game.challengeId);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(
    `Score ${game.score}   •   Parts ${game.parts.length}   •   ${challenge ? challenge.name : ''}`,
    WORLD_W - 14,
    TOPBAR_H / 2 + 1,
  );
  // Objective line under the bar.
  ctx.fillStyle = 'rgba(20,28,38,0.62)';
  roundRect(ctx, 12, TOPBAR_H + 8, 640, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`▸ ${challenge ? challenge.objective : ''}`, 22, TOPBAR_H + 22);
  const progress = game.progressText || '';
  ctx.fillStyle = 'rgba(20,28,38,0.62)';
  const pw = ctx.measureText(progress).width + 24;
  roundRect(ctx, WORLD_W - 12 - pw, TOPBAR_H + 8, pw, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(progress, WORLD_W - 24, TOPBAR_H + 22);
}

function drawToolbar(ctx, game) {
  ctx.fillStyle = '#1c2430';
  ctx.fillRect(0, TOOLBAR_Y, WORLD_W, WORLD_H - TOOLBAR_Y);
  ctx.fillStyle = '#2c3646';
  ctx.fillRect(0, TOOLBAR_Y, WORLD_W, 2);
  for (const b of toolbarButtons()) {
    const selected = !b.action && b.id === game.tool;
    const isGo = b.id === 'go';
    ctx.fillStyle = selected ? '#ffd94d' : isGo ? '#37c978' : '#2c3646';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (b.action) {
      ctx.fillStyle = selected ? '#1c2430' : '#ffffff';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 20);
      ctx.fillStyle = selected ? '#5a4a12' : '#9aa3ab';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(`[${b.key.toUpperCase()}]`, b.x + b.w / 2, b.y + 38);
    } else {
      drawToolIcon(ctx, b, b.x + b.w / 2, b.y + 18);
      ctx.fillStyle = selected ? '#1c2430' : '#e5e7eb';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 38);
      ctx.fillStyle = selected ? '#5a4a12' : '#9aa3ab';
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(`[${b.key}]`, b.x + b.w / 2, b.y + 47);
    }
  }
  // Driving indicator on the GO button.
  if (game.cartDriving) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIVING…', WORLD_W - 51, TOOLBAR_Y + 6);
  }
}

function drawBanner(ctx, game) {
  if (!game.banner) return;
  const age = game.world.time - game.banner.at;
  if (age > 3.2) return;
  const alpha = age < 2.6 ? 1 : (3.2 - age) / 0.6;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(20,28,38,0.8)';
  const w = Math.min(760, ctx.measureText(game.banner.text).width + 80);
  roundRect(ctx, (WORLD_W - w) / 2, 300, w, 76, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.banner.text, WORLD_W / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(game.banner.sub || '', WORLD_W / 2, 360);
  ctx.restore();
}

function drawDragPreview(ctx, game) {
  const d = game.drag;
  if (!d || !d.active) return;
  ctx.save();
  ctx.strokeStyle = d.kind === 'rope' ? '#8a6b45' : '#ffd94d';
  ctx.lineWidth = d.kind === 'rope' ? 3 : 10;
  ctx.globalAlpha = 0.85;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(d.x0, d.y0);
  ctx.lineTo(d.x1, d.y1);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(d.x0, d.y0, 5, 0, Math.PI * 2);
  ctx.arc(d.x1, d.y1, 5, 0, Math.PI * 2);
  ctx.fill();
  const len = Math.round(Math.hypot(d.x1 - d.x0, d.y1 - d.y0));
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${len} px`, (d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2 - 14);
  ctx.restore();
}

function drawGrabLine(ctx, game) {
  const g = game.grab;
  if (!g || !g.particle) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,217,77,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(g.particle.x, g.particle.y);
  ctx.lineTo(g.x, g.y);
  ctx.stroke();
  ctx.restore();
}

function drawPause(ctx, game) {
  // Staged screenshots freeze the frame; the overlay would hide the game.
  if (!game.paused || game.shotMode) return;
  ctx.fillStyle = 'rgba(20,28,38,0.45)';
  ctx.fillRect(0, TOPBAR_H, WORLD_W, TOOLBAR_Y - TOPBAR_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', WORLD_W / 2, 330);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Space to resume — build while paused, then press GO', WORLD_W / 2, 362);
}

export function renderGame(ctx, game) {
  const { world } = game;
  const time = world.time;
  drawSky(ctx, time);
  drawGround(ctx, time);
  drawRings(ctx, game, time);
  drawFlag(ctx, game, time);
  // Ropes and chains first, so bodies draw over them.
  for (const part of game.parts) {
    if (part.kind === 'rope' || part.kind === 'wrecker') drawPart(ctx, part, game, time);
  }
  for (const part of game.parts) {
    if (part.kind === 'rope' || part.kind === 'wrecker') continue;
    drawPart(ctx, part, game, time);
  }
  drawFx(ctx, world);
  drawDragPreview(ctx, game);
  drawGrabLine(ctx, game);
  drawTopBar(ctx, game);
  drawToolbar(ctx, game);
  drawBanner(ctx, game);
  drawPause(ctx, game);
}
