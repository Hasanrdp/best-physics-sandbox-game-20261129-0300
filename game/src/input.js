// Pointer, touch and keyboard input for Tumbleforge. The canvas is the
// whole game: the toolbar and challenge tabs are hit-tested against the
// geometry render.js draws, and everything else is a tool acting on the
// world. Tools:
//   drag tools (plank, rope) — press, drag, release to place;
//   click tools (crate, ball, wheel, balloon, rocket, bomb, wrecker) —
//   click to spawn at the pointer;
//   grab — drag a body around; eraser — click a part to remove it.

import { TOOLBAR_Y, challengeTabHit, toolbarHit } from './render.js';
import { WORLD_H, WORLD_W } from './physics.js';
import {
  makeBall,
  makeBalloon,
  makeBomb,
  makeBox,
  makePlank,
  makeRocket,
  makeRope,
  makeWheel,
  makeWreckingBall,
  nearestParticle,
} from './parts.js';

const CLICK_TOOLS = new Set(['box', 'ball', 'wheel', 'balloon', 'rocket', 'bomb', 'wrecker']);
const DRAG_TOOLS = new Set(['plank', 'rope']);

function toCanvas(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * WORLD_W,
    y: ((clientY - rect.top) / rect.height) * WORLD_H,
  };
}

export function attachInput(canvas, game) {
  const pointer = { down: false, x: 0, y: 0, startX: 0, startY: 0, moved: 0 };

  function spawnAt(tool, x, y) {
    const { world } = game;
    let part = null;
    if (tool === 'box') part = makeBox(world, x, y, 44, 0, game.nextBoxColor());
    else if (tool === 'ball') part = makeBall(world, x, y, 18, game.nextBallColor());
    else if (tool === 'wheel') part = makeWheel(world, x, y, 22);
    else if (tool === 'balloon') part = makeBalloon(world, x, y, game.nextBalloonColor());
    else if (tool === 'rocket') part = makeRocket(world, x, y, -Math.PI / 2);
    else if (tool === 'bomb') part = makeBomb(world, x, y);
    else if (tool === 'wrecker') part = makeWreckingBall(world, x, 60, x, y);
    if (part) {
      game.addPart(part);
      game.audio.place();
      game.partsPlaced++;
    }
  }

  function eraseAt(x, y) {
    const p = nearestParticle(game.world, x, y, 60);
    if (!p || !p.part) return;
    game.removePart(p.part);
    game.audio.pop();
  }

  function onDown(event) {
    event.preventDefault();
    game.audio.unlock();
    const pos = toCanvas(canvas, event.clientX, event.clientY);
    pointer.down = true;
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.startX = pos.x;
    pointer.startY = pos.y;
    pointer.moved = 0;
    // Challenge tabs live in the top bar.
    const tab = challengeTabHit(pos.x, pos.y);
    if (tab) {
      game.switchChallenge(tab.id);
      return;
    }
    // The toolbar owns the bottom strip.
    if (pos.y >= TOOLBAR_Y) {
      const b = toolbarHit(pos.x, pos.y);
      if (b) {
        if (b.id === 'pause') game.togglePause();
        else if (b.id === 'clear') game.clearParts();
        else if (b.id === 'go') game.driveCart();
        else game.setTool(b.id);
      }
      return;
    }
    // A tool acting on the world.
    if (DRAG_TOOLS.has(game.tool)) {
      game.drag = { active: true, kind: game.tool, x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y };
    } else if (game.tool === 'grab') {
      const p = nearestParticle(game.world, pos.x, pos.y, 40);
      if (p) game.grab = { particle: p, x: pos.x, y: pos.y };
    } else if (game.tool === 'eraser') {
      eraseAt(pos.x, pos.y);
    }
  }

  function onMove(event) {
    const pos = toCanvas(canvas, event.clientX, event.clientY);
    pointer.x = pos.x;
    pointer.y = pos.y;
    if (!pointer.down) return;
    pointer.moved = Math.max(
      pointer.moved,
      Math.hypot(pos.x - pointer.startX, pos.y - pointer.startY),
    );
    if (game.drag && game.drag.active) {
      game.drag.x1 = pos.x;
      game.drag.y1 = pos.y;
    }
    if (game.grab) {
      game.grab.x = pos.x;
      game.grab.y = pos.y;
    }
  }

  function onUp(event) {
    if (!pointer.down) return;
    pointer.down = false;
    const pos = toCanvas(canvas, event.clientX, event.clientY);
    if (game.drag && game.drag.active) {
      const d = game.drag;
      game.drag = null;
      const len = Math.hypot(d.x1 - d.x0, d.y1 - d.y0);
      if (len >= 24) {
        const part = d.kind === 'rope'
          ? makeRope(game.world, d.x0, d.y0, d.x1, d.y1)
          : makePlank(game.world, d.x0, d.y0, d.x1, d.y1);
        if (part) {
          game.addPart(part);
          game.audio.place();
          game.partsPlaced++;
        }
      }
      return;
    }
    if (game.grab) {
      game.grab = null;
      return;
    }
    if (CLICK_TOOLS.has(game.tool) && pointer.moved < 6 && pos.y < TOOLBAR_Y) {
      spawnAt(game.tool, pos.x, pos.y);
    }
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const toolKeys = { 1: 'plank', 2: 'box', 3: 'ball', 4: 'wheel', 5: 'balloon', 6: 'rocket', 7: 'bomb', 8: 'rope', 9: 'wrecker', 0: 'grab' };
    if (toolKeys[key]) {
      game.setTool(toolKeys[key]);
      game.audio.click();
    } else if (key === 'e') {
      game.setTool('eraser');
    } else if (key === ' ') {
      event.preventDefault();
      game.togglePause();
    } else if (key === 'c') {
      game.clearParts();
    } else if (key === 'g') {
      game.driveCart();
    } else if (key === 'p') {
      game.togglePause();
    }
  });
}
