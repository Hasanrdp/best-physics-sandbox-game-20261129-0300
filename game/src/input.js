// Keyboard and mouse for Tumbleforge. The game reads the pointer every
// frame and turns it into tool actions; this module only tracks the raw
// state — placing, aiming and erasing live in main.js, which asks here what
// the player is doing right now.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FIRE = 4;
export const ACTION_RESET = 8;
export const ACTION_MUTE = 16;
export const ACTION_NEXT = 32;

const TOOL_KEYS = ['1', '2', '3', '4', '5', '6'];

export function createInput(canvas) {
  const state = {
    x: 0, y: 0,
    down: false,
    pressed: false,
    released: false,
    moved: false,
    actions: 0,
    tool: null,
  };
  let lastX = 0;
  let lastY = 0;

  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event);
    state.moved = p.x !== lastX || p.y !== lastY;
    lastX = p.x;
    lastY = p.y;
    state.x = p.x;
    state.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toGame(event);
    state.x = p.x;
    state.y = p.y;
    state.down = true;
    state.pressed = true;
    lastX = p.x;
    lastY = p.y;
    canvas.setPointerCapture(event.pointerId);
  });
  const release = () => {
    state.down = false;
    state.released = true;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (TOOL_KEYS.includes(event.key)) state.tool = event.key;
    else if (event.key === ' ' || event.key === 'Enter') state.actions |= ACTION_CONFIRM;
    else if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') state.actions |= ACTION_PAUSE;
    else if (event.key === 'f' || event.key === 'F') state.actions |= ACTION_FIRE;
    else if (event.key === 'r' || event.key === 'R') state.actions |= ACTION_RESET;
    else if (event.key === 'm' || event.key === 'M') state.actions |= ACTION_MUTE;
    else if (event.key === 'n' || event.key === 'N') state.actions |= ACTION_NEXT;
  });

  return {
    state,
    /** Tool key pressed since the last call, or null. */
    takeTool() {
      const tool = state.tool;
      state.tool = null;
      return tool;
    },
    /** One-shot actions pressed since the last call. */
    takeActions() {
      const actions = state.actions;
      state.actions = 0;
      return actions;
    },
    /** True on the frame the pointer went down. */
    takePress() {
      const pressed = state.pressed;
      state.pressed = false;
      return pressed;
    },
    takeRelease() {
      const released = state.released;
      state.released = false;
      return released;
    },
    takeMoved() {
      const moved = state.moved;
      state.moved = false;
      return moved;
    },
  };
}
