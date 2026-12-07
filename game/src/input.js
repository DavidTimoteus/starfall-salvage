// Keyboard + mouse, in one place. The ship flies with WASD or the arrow
// keys (thrust), Space brakes, E scans, F fires the repulsor pulse, P
// pauses and M mutes. A mouse click on the map sets an autopilot waypoint;
// a click on a shop button (while docked) buys it; Enter or a click
// confirms on the title and end screens. Stuck keys are cleared when the
// window loses focus, so a held key never flies the ship forever.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PULSE = 4;
export const ACTION_MUTE = 8;

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyE: 'scan',
  Space: 'brake',
};

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, scan: false, brake: false };
  const pressed = { up: false, down: false, left: false, right: false, scan: false, brake: false };
  let actions = 0;
  let waypoint = null;
  let click = null;
  let lastClickAt = 0;

  function onKeyDown(event) {
    const name = KEYMAP[event.code];
    if (name) {
      if (!held[name]) pressed[name] = true;
      held[name] = true;
      event.preventDefault();
    }
    // Every key press is also recorded by its code (R to restart, digits
    // for the shop), so the game can react to it once.
    if (!pressed[event.code]) pressed[event.code] = true;
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyF') {
      actions |= ACTION_PULSE;
    } else if (event.code === 'KeyM') {
      actions |= ACTION_MUTE;
    }
  }

  function onKeyUp(event) {
    const name = KEYMAP[event.code];
    if (name) held[name] = false;
  }

  function onBlur() {
    for (const key of Object.keys(held)) held[key] = false;
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    click = { x, y, at: performance.now() };
    lastClickAt = performance.now();
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    /** Thrust direction this frame, as {x, y} in [-1, 1]. Zero when idle. */
    thrust() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    scanning() {
      return held.scan;
    },
    braking() {
      return held.brake;
    },
    /** Keys pressed since the last call (edge-triggered). */
    takePressed() {
      const out = { ...pressed };
      for (const key of Object.keys(pressed)) pressed[key] = false;
      return out;
    },
    /** One-shot actions since the last call (confirm, pause, pulse, mute). */
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
    /** The latest autopilot waypoint, or null. Set by a map click. */
    waypoint() {
      return waypoint;
    },
    setWaypoint(point) {
      waypoint = point;
    },
    clearWaypoint() {
      waypoint = null;
    },
    /** The latest click in canvas pixels, or null. Consumed on read. */
    takeClick() {
      const out = click;
      click = null;
      return out;
    },
    lastClickAt() {
      return lastClickAt;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
    },
  };
}
