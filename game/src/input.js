// Aurora Ridge GP — keyboard input. One job: which keys are held right now,
// plus edge-triggered presses (Enter, R, M, P, Escape) the state machine reads.

const keys = new Set();
const pressed = new Set();

export function initInput() {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.key.toLowerCase());
    keys.add(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });
}

// Held keys, as a driving command: steer -1..1, throttle 0..1, brake 0..1.
export function readDrive() {
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  const up = keys.has('arrowup') || keys.has('w');
  const down = keys.has('arrowdown') || keys.has('s');
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
  };
}

// True once when the key is pressed; consumed by the caller each frame.
export function wasPressed(key) {
  return pressed.has(key.toLowerCase());
}

export function endFrameInput() {
  pressed.clear();
}
