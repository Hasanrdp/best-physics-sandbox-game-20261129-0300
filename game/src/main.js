// Tumbleforge's main loop: screens, tools, the cannon, and the fixed-step
// simulation. The loop runs at requestAnimationFrame but steps the world in
// fixed 1/60s slices, so the physics never depends on the frame rate and a
// screenshot taken after a fixed number of steps is reproducible.
//
// Screens: title -> play <-> paused, plus clear (star down) and over (out
// of balls). The ?shot=name query stages a screenshot scene instead of the
// title, paints twice, and sets window.__shotReady for the shot runner.
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_CLEAR, SCREEN_OVER } from './render.js';
import { createAudio } from './audio.js';
import {
  createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_FIRE, ACTION_RESET, ACTION_MUTE, ACTION_NEXT,
} from './input.js';
import {
  createWorld, stepWorld, addPart, removeBody, addNail, fireCannon, bodyAt,
  bodiesAt, resetWorld, STEP, FIELD, CANNON,
} from './world.js';
import { LEVELS } from './levels.js';
import { PARTS, TOOLS, NAIL_COST } from './parts.js';
import { stageShot, stageOpening } from './shots.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') ?? 1);
void shotSeed;

let world = createWorld(0);
let screen = SCREEN_TITLE;
let tool = 'plank';
let budget = LEVELS[0].budget;
let drag = null; // { x0, y0 } while a plank is being dragged out.
let nailPick = null;
let best = 0;
try {
  best = Number(window.localStorage.getItem('tumbleforge-best') ?? 0) || 0;
} catch {
  best = 0;
}

const TOOL_BY_KEY = new Map(TOOLS.map((t) => [t.key, t.kind]));

/** Point the cannon at the mouse, clamped to the useful arc. */
function aimCannon() {
  const dx = input.state.x - CANNON.x;
  const dy = input.state.y - CANNON.y;
  if (dx <= 0 && dy > 0) return;
  const angle = Math.atan2(dy, dx);
  world.cannonAngle = Math.max(-1.35, Math.min(0.15, angle));
}

function costOf(kind) {
  if (kind === 'nail') return NAIL_COST;
  if (kind === 'erase') return 0;
  return PARTS[kind]?.cost ?? 0;
}

/** Try to place a part; refunds nothing and returns true when it lands. */
function placePart(kind, x, y, angle) {
  const cost = costOf(kind);
  if (budget < cost) return false;
  const body = addPart(world, kind, x, y, angle);
  if (!body) return false;
  budget -= cost;
  audio.place();
  return true;
}

function onPress() {
  audio.unlock();
  const { x, y } = input.state;
  if (screen === SCREEN_TITLE) {
    screen = SCREEN_PLAY;
    return;
  }
  if (screen === SCREEN_CLEAR || screen === SCREEN_OVER) return;
  if (screen === SCREEN_PAUSED) return;
  // Clicking inside the toolbar picks a tool.
  if (x < 130 && y > 86 && y < 86 + TOOLS.length * 62 + 30) {
    const index = Math.floor((y - 118) / 62);
    if (index >= 0 && index < TOOLS.length) {
      tool = TOOLS[index].kind;
      nailPick = null;
      drag = null;
    }
    return;
  }
  // A click near the cannon fires it.
  if (Math.hypot(x - CANNON.x, y - CANNON.y) < 60) {
    if (fireCannon(world)) audio.fire();
    return;
  }
  if (tool === 'plank') {
    drag = { x0: x, y0: y };
    return;
  }
  if (tool === 'nail') {
    const found = bodiesAt(world, x, y);
    if (found.length >= 2) {
      if (budget < NAIL_COST) return;
      if (addNail(world, found[0], found[1], x, y)) {
        budget -= NAIL_COST;
        audio.place();
      }
    } else if (found.length === 1) {
      nailPick = { body: found[0], x, y };
    }
    return;
  }
  if (tool === 'erase') {
    const body = bodyAt(world, x, y);
    if (body) removeBody(world, body);
    return;
  }
  placePart(tool, x, y, 0);
}

function onRelease() {
  if (screen !== SCREEN_PLAY || tool !== 'plank' || !drag) return;
  const { x, y } = input.state;
  const dx = x - drag.x0;
  const dy = y - drag.y0;
  const length = Math.hypot(dx, dy);
  if (length < 24) {
    drag = null;
    return;
  }
  const angle = Math.atan2(dy, dx);
  // A dragged plank stretches up to three standard planks long, and costs
  // one plank's price per standard length.
  const units = Math.min(3, Math.max(1, Math.round(length / (PARTS.plank.hw * 2))));
  const cost = units * PARTS.plank.cost;
  if (budget < cost) {
    drag = null;
    return;
  }
  const body = addPart(world, 'plank', drag.x0 + dx / 2, drag.y0 + dy / 2, angle);
  if (body) {
    body.hw = (PARTS.plank.hw * units * 2) / 2;
    body.mass = PARTS.plank.mass * units;
    budget -= cost;
    audio.place();
  }
  drag = null;
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'break') audio.snap();
    else if (event.type === 'score') audio.score();
    else if (event.type === 'win') {
      audio.win();
      screen = SCREEN_CLEAR;
      if (world.score > best) {
        best = world.score;
        try {
          window.localStorage.setItem('tumbleforge-best', String(best));
        } catch {
          // Storage may be unavailable; the best score is a nicety.
        }
      }
    }
  }
  if (world.lost && screen === SCREEN_PLAY) screen = SCREEN_OVER;
}

function nextLevel() {
  const next = world.levelIndex + 1;
  if (next >= LEVELS.length) {
    world = createWorld(0);
  } else {
    world = createWorld(next);
  }
  budget = world.level.budget;
  screen = SCREEN_PLAY;
  drag = null;
  nailPick = null;
}

function resetLevel() {
  resetWorld(world);
  budget = world.level.budget;
  screen = SCREEN_PLAY;
  drag = null;
  nailPick = null;
}

// ---- the fixed-step loop ----------------------------------------------------

let accumulator = 0;
let lastTime = performance.now();

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  const toolKey = input.takeTool();
  if (toolKey && TOOL_BY_KEY.has(toolKey)) {
    tool = TOOL_BY_KEY.get(toolKey);
    nailPick = null;
    drag = null;
  }
  const actions = input.takeActions();
  if (actions & ACTION_CONFIRM) {
    if (screen === SCREEN_TITLE) screen = SCREEN_PLAY;
    else if (screen === SCREEN_CLEAR) nextLevel();
    else if (screen === SCREEN_OVER) resetLevel();
  }
  if (actions & ACTION_PAUSE) {
    if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
    else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
  }
  if (actions & ACTION_FIRE) {
    if (screen === SCREEN_PLAY && fireCannon(world)) audio.fire();
  }
  if (actions & ACTION_RESET) {
    if (screen !== SCREEN_TITLE) resetLevel();
  }
  if (actions & ACTION_MUTE) audio.setMuted(!audio.isMuted());
  if (actions & ACTION_NEXT) {
    if (screen === SCREEN_CLEAR) nextLevel();
  }
  if (input.takePress()) onPress();
  if (input.takeRelease()) onRelease();

  if (screen === SCREEN_PLAY) {
    aimCannon();
    accumulator += elapsed;
    while (accumulator >= STEP) {
      const events = stepWorld(world, STEP);
      handleEvents(events);
      accumulator -= STEP;
    }
  }

  renderer.draw({
    world,
    screen,
    tool,
    mouse: { x: input.state.x, y: input.state.y },
    drag: drag ? { angle: Math.atan2(input.state.y - drag.y0, input.state.x - drag.x0) } : null,
    budget,
    affordable: budget >= costOf(tool),
  });
  window.requestAnimationFrame(frame);
}

// ---- boot -------------------------------------------------------------------

if (shotName) {
  const staged = stageShot(shotName);
  if (staged) {
    world = staged.world;
    screen = SCREEN_PLAY;
    tool = staged.hud.tool;
    budget = world.level.budget;
  } else {
    const opening = stageOpening();
    world = opening.world;
    screen = SCREEN_PLAY;
    tool = opening.hud.tool;
  }
  // Two paints so fonts and the first frame settle, then signal readiness.
  // The pointer sits offscreen, so no placement ghost is painted at the
  // corner of the shot.
  const shotDraw = { world, screen, tool, mouse: { x: -100, y: -100 }, drag: null, budget, affordable: true };
  renderer.draw(shotDraw);
  renderer.draw(shotDraw);
  window.__shotReady = true;
} else {
  const opening = stageOpening();
  world = opening.world;
  screen = SCREEN_TITLE;
  tool = opening.hud.tool;
  budget = world.level.budget;
  window.requestAnimationFrame(frame);
}
