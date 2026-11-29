// Tumbleforge: build it, break it, launch it.
// The game object owns the world, the parts, the score and the loop. It is
// deliberately small: the physics lives in physics.js, the parts in
// parts.js, the challenges in levels.js, the drawing in render.js, the
// sounds in audio.js and the input in input.js.
//
// Shot mode: open the page with ?shot=<name>&seed=<n> and the game builds a
// staged scene, runs it for a fixed number of steps, freezes, and sets
// window.__shotReady so a screenshot script can capture the exact frame.

import { createAudio } from './audio.js';
import { attachInput } from './input.js';
import { CHALLENGES, FLAG, RINGS, buildChallengeScene, challengeProgress } from './levels.js';
import { makeRng } from './rng.js';
import { GROUND_Y, WORLD_H, WORLD_W, clearWorld, createWorld, explode, stepWorld } from './physics.js';
import { partCenter, removePart } from './parts.js';
import { renderGame } from './render.js';
import { buildShot } from './shots.js';

const FIXED_DT = 1 / 60;
const BOX_COLORS = ['#5b8dd9', '#e07a3f', '#7fb069', '#c65d7b', '#8e6cc8'];
const BALL_COLORS = ['#e14b4b', '#e8b93f', '#7fb069', '#5b8dd9', '#c65d7b'];
const BALLOON_COLORS = ['#e86aa8', '#5b8dd9', '#e8b93f', '#7fb069', '#ff7a2f'];

export class Game {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = createWorld();
    this.parts = [];
    this.edges = [];
    this.tool = 'plank';
    this.challengeId = options.challenge || 'sandbox';
    this.score = 0;
    this.partsPlaced = 0;
    this.ringsHit = new Set();
    this.downBlocks = new Set();
    this.banner = null;
    this.drag = null;
    this.grab = null;
    this.paused = false;
    this.cartDriving = false;
    this.rocketsBurning = false;
    this.challengeWon = false;
    this.progressText = '';
    this.shotMode = !!options.shot;
    this.audio = createAudio(!this.shotMode);
    this.rng = makeRng(options.seed ?? 20261129);
    this.lastThudAt = 0;
    this.rafId = 0;
    this.accumulator = 0;
    this.lastTime = 0;
    attachInput(canvas, this);
  }

  nextBoxColor() {
    return BOX_COLORS[this.rng.int(0, BOX_COLORS.length - 1)];
  }

  nextBallColor() {
    return BALL_COLORS[this.rng.int(0, BALL_COLORS.length - 1)];
  }

  nextBalloonColor() {
    return BALLOON_COLORS[this.rng.int(0, BALLOON_COLORS.length - 1)];
  }

  addPart(part) {
    if (!part) return;
    this.parts.push(part);
    for (const e of part.edges) this.edges.push(e);
    // Rockets and balloons weld themselves onto whatever they touch, so a
    // rocket strapped to a cart carries the cart, and a balloon lifts a crate.
    if (part.kind === 'rocket' || part.kind === 'balloon') {
      const anchor = part.kind === 'rocket' ? part.particles[1] : part.particles[0];
      let best = null;
      let bestD = 36;
      for (const p of this.world.particles) {
        if (p.dead || p.pinned || p.part === part) continue;
        if (p === anchor) continue;
        const d = Math.hypot(p.x - anchor.x, p.y - anchor.y);
        if (d < bestD) {
          best = p;
          bestD = d;
        }
      }
      if (best) {
        const c = { a: anchor, b: best, rest: bestD, stiffness: 1, kind: 'rod', broken: false };
        this.world.constraints.push(c);
        part.constraints.push(c);
        part.data.weldedTo = best.part;
      }
    }
  }

  removePart(part) {
    removePart(this.world, this.edges, this.parts, part);
    if (part.kind === 'cart') this.cartDriving = false;
  }

  setTool(tool) {
    this.tool = tool;
    this.drag = null;
    this.grab = null;
  }

  togglePause() {
    this.paused = !this.paused;
    this.audio.click();
  }

  clearParts() {
    for (const part of [...this.parts]) removePart(this.world, this.edges, this.parts, part);
    this.edges.length = 0;
    this.cartDriving = false;
    this.rocketsBurning = false;
    this.ringsHit.clear();
    this.downBlocks.clear();
    this.challengeWon = false;
    this.banner = null;
    const rng = makeRng(20261129);
    for (const part of buildChallengeScene(this.world, rng, this.challengeId)) {
      this.addPart(part);
    }
    this.audio.click();
  }

  switchChallenge(id) {
    if (!CHALLENGES.some((c) => c.id === id)) return;
    this.challengeId = id;
    this.score = 0;
    this.partsPlaced = 0;
    this.clearParts();
    this.audio.click();
  }

  driveCart() {
    if (this.challengeId === 'bridge') {
      const cart = this.parts.find((p) => p.kind === 'cart');
      if (cart) {
        this.cartDriving = true;
        this.audio.rocket();
        this.showBanner('CART ROLLING!', 'Hold the bridge together…');
        return;
      }
    }
    if (this.challengeId === 'rocket') {
      const rockets = this.parts.filter((p) => p.kind === 'rocket');
      if (rockets.length > 0) {
        this.rocketsBurning = true;
        this.audio.rocket();
        this.showBanner('IGNITION!', 'Rockets burning — fly through the rings!');
        return;
      }
    }
    this.showBanner('NOTHING TO LAUNCH', 'Build a cart or strap on a rocket first.');
  }

  showBanner(text, sub) {
    this.banner = { text, sub: sub || '', at: this.world.time };
  }

  celebrateWin(text, sub) {
    this.showBanner(text, sub);
    this.audio.win();
    const colors = ['#ffd94d', '#e14b4b', '#5b8dd9', '#7fb069', '#e86aa8'];
    for (let i = 0; i < 60; i++) {
      this.world.fx.push({
        kind: 'confetti',
        x: this.rng.range(200, WORLD_W - 200),
        y: this.rng.range(80, 240),
        vx: this.rng.range(-60, 60),
        vy: this.rng.range(20, 120),
        life: this.rng.range(1.2, 2.2),
        size: this.rng.range(6, 12),
        color: colors[this.rng.int(0, colors.length - 1)],
      });
    }
  }

  // One fixed step: motors and fuses first, then the physics, then the
  // win checks and sounds.
  update(dt) {
    const { world } = this;
    world.thrusters.length = 0;
    // Cart motor: push the crate body forward while driving, capped at a
    // sane rolling speed. The force goes on the body, not the wheels, so
    // the motor cannot tip the cart over like a wheelie.
    if (this.cartDriving) {
      const cart = this.parts.find((p) => p.kind === 'cart');
      if (cart) {
        const corners = cart.data.body.data.corners;
        const vx = (corners[0].x - corners[0].px) / dt;
        if (vx < 260) {
          for (const c of corners) world.thrusters.push({ p: c, ax: 500, ay: 0 });
        }
      }
    }
    // Rockets burn along their nose direction while they have fuel.
    for (const part of this.parts) {
      if (part.kind !== 'rocket') continue;
      const [nose, tail] = part.particles;
      if (!nose || !tail || nose.dead || tail.dead) continue;
      const burning = this.rocketsBurning && part.data.fuel > 0;
      part.data.thrusting = burning;
      if (burning) {
        part.data.fuel -= dt;
        const dx = nose.x - tail.x;
        const dy = nose.y - tail.y;
        const len = Math.hypot(dx, dy) || 1;
        world.thrusters.push({ p: tail, ax: (dx / len) * 15000, ay: (dy / len) * 15000 });
        // A little smoke from the nozzle.
        if (world.steps % 3 === 0) {
          world.fx.push({
            kind: 'smoke',
            x: tail.x,
            y: tail.y,
            vx: -(dx / len) * 40,
            vy: -(dy / len) * 40 + 20,
            life: 0.6,
            size: 6,
          });
        }
      }
    }
    // The grab tool drags one particle toward the pointer.
    if (this.grab && this.grab.particle && !this.grab.particle.dead) {
      const p = this.grab.particle;
      p.x += (this.grab.x - p.x) * 0.35;
      p.y += (this.grab.y - p.y) * 0.35;
      p.px = p.x;
      p.py = p.y;
    }
    stepWorld(world, this.edges, dt);
    // Wheels roll: spin their spokes from how fast they are moving.
    for (const part of this.parts) {
      if (part.kind === 'wheel') {
        const p = part.particles[0];
        if (p && !p.dead) part.data.angle += ((p.x - p.px) / dt / part.data.radius) * dt;
      } else if (part.kind === 'cart') {
        for (const sub of part.data.wheelParts || []) {
          const p = sub.particles[0];
          if (p && !p.dead) sub.data.angle += ((p.x - p.px) / dt / sub.data.radius) * dt;
        }
      }
    }
    // Balloons hover: their lift fades out above y=400 and is gone by
    // y=120, so they bob in the sky instead of piling up on the ceiling.
    // A soft spring pulls any balloon that drifted too high back down
    // toward y=200, killing the upward speed it arrived with.
    for (const part of this.parts) {
      if (part.kind !== 'balloon') continue;
      const p = part.particles[0];
      if (!p || p.dead) continue;
      const lift = Math.max(0, Math.min(1, (p.y - 120) / 280));
      p.gravityScale = -0.55 * lift;
      // Pull the previous position down, which slows the rise: a balloon
      // that drifted too high loses its upward speed and sinks back.
      if (p.y < 220) p.py -= (220 - p.y) * 0.02;
    }
    // Bombs tick down and blow up.
    for (const part of [...this.parts]) {
      if (part.kind !== 'bomb') continue;
      part.data.fuse -= dt;
      if (part.data.fuse <= 0) {
        const c = partCenter(part);
        if (c) explode(world, c.x, c.y, 140, 950);
        this.audio.boom();
        this.removePart(part);
      }
    }
    // Balloons pop when they are slammed hard enough.
    for (const part of [...this.parts]) {
      if (part.kind !== 'balloon' || part.data.popped) continue;
      const p = part.particles[0];
      if (!p || p.dead) continue;
      const speed = Math.hypot(p.x - p.px, p.y - p.py) / dt;
      if (speed > 950) {
        part.data.popped = true;
        this.audio.pop();
        for (let i = 0; i < 8; i++) {
          world.fx.push({
            kind: 'dust',
            x: p.x,
            y: p.y,
            vx: this.rng.range(-120, 120),
            vy: this.rng.range(-120, 40),
            life: 0.5,
            size: 3,
          });
        }
        this.removePart(part);
      }
    }
    // Rings: any rocket or cart part passing through one scores it.
    if (this.challengeId === 'rocket') {
      for (let i = 0; i < RINGS.length; i++) {
        if (this.ringsHit.has(i)) continue;
        const ring = RINGS[i];
        for (const part of this.parts) {
          if (part.kind !== 'rocket' && part.kind !== 'cart' && part.kind !== 'balloon') continue;
          const c = partCenter(part);
          if (c && Math.hypot(c.x - ring.x, c.y - ring.y) < ring.r) {
            this.ringsHit.add(i);
            this.score += 100;
            this.audio.ring();
            this.showBanner(`RING ${i + 1} OF ${RINGS.length}!`, '+100 points');
            break;
          }
        }
      }
    }
    // Tower blocks that fell off the ledge score 10 each, once.
    if (this.challengeId === 'tower') {
      for (const part of this.parts) {
        if (part.kind !== 'box' || this.downBlocks.has(part.id)) continue;
        const c = partCenter(part);
        if (!c) continue;
        if (c.y > 560 || c.x < 920 || c.x > 1280) {
          this.downBlocks.add(part.id);
          this.score += 10;
        }
      }
    }
    // A hard landing thuds, throttled so a collapse does not deafen.
    if (world.time - this.lastThudAt > 0.15) {
      for (const p of world.particles) {
        if (p.dead || p.pinned) continue;
        const vy = (p.y - p.py) / dt;
        if (p.y + p.r >= GROUND_Y - 1 && vy > 420 && p.py + p.r < GROUND_Y) {
          this.audio.thud(vy / 900);
          this.lastThudAt = world.time;
          break;
        }
      }
    }
    // Win checks.
    const progress = challengeProgress(this);
    this.progressText = progress.text;
    if (progress.done && !this.challengeWon) {
      this.challengeWon = true;
      this.score += 500;
      if (this.challengeId === 'bridge') this.celebrateWin('BRIDGE CROSSED! +500', 'The cart reached the flag.');
      else if (this.challengeId === 'tower') this.celebrateWin('TOWER TOPPLED! +500', 'Twelve blocks off the ledge.');
      else if (this.challengeId === 'rocket') this.celebrateWin('ALL RINGS FLOWN! +500', 'A flawless Rocket Run.');
    }
  }

  render() {
    renderGame(this.ctx, this);
  }

  start() {
    const loop = (t) => {
      this.rafId = requestAnimationFrame(loop);
      if (this.lastTime === 0) this.lastTime = t;
      let elapsed = (t - this.lastTime) / 1000;
      this.lastTime = t;
      if (elapsed > 0.25) elapsed = 0.25;
      if (!this.paused && !this.shotMode) {
        this.accumulator += elapsed;
        let n = 0;
        while (this.accumulator >= FIXED_DT && n < 4) {
          this.update(FIXED_DT);
          this.accumulator -= FIXED_DT;
          n++;
        }
        if (n === 4) this.accumulator = 0;
      }
      this.render();
    };
    this.rafId = requestAnimationFrame(loop);
  }
}

function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || '7');
  const challenge = params.get('challenge') || 'sandbox';
  return { shot, seed, challenge };
}

export function bootGame(canvas) {
  const { shot, seed, challenge } = readShotParams();
  const game = new Game(canvas, { shot: !!shot, seed, challenge });
  window.__game = game;
  if (shot) {
    // Staged screenshot: build the scene, run it for a fixed number of
    // steps, freeze, and tell the screenshot script the frame is ready.
    const steps = buildShot(game, shot, seed);
    for (let i = 0; i < steps; i++) game.update(FIXED_DT);
    game.paused = true;
    game.render();
    window.__shotReady = true;
    window.__shotSteps = steps;
  } else {
    const rng = makeRng(seed);
    for (const part of buildChallengeScene(game.world, rng, game.challengeId)) {
      game.addPart(part);
    }
    game.start();
  }
  return game;
}
