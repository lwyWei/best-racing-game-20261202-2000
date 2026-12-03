// Keyboard and mouse: the keys drive, the mouse starts the race, holds the
// throttle and steers toward the pointer. Buttons on the title and finish
// screens are clicks; every key press is also a sound unlock.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

export function createRacingInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0 };
  let pressed = new Set();

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (!event.repeat) {
      pressed.add(key);
      if (key === 'Enter' || key === ' ') hooks.onAction(ACTION_CONFIRM);
      if (key === 'p' || key === 'P' || key === 'Escape') hooks.onAction(ACTION_PAUSE);
      if (key === 'm' || key === 'M') hooks.onAction(ACTION_MUTE);
      if (key === 'r' || key === 'R') hooks.onAction(ACTION_RESTART);
    }
    keys.add(key);
    hooks.onGesture();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    mouse.down = true;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    hooks.onGesture();
    hooks.onAction(ACTION_CONFIRM);
  });
  window.addEventListener('pointerup', () => {
    mouse.down = false;
  });
  window.addEventListener('pointermove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });

  /** The driving input for this frame: keyboard first, mouse as an override. */
  function drive() {
    let steer = 0;
    if (keys.has('ArrowLeft') || keys.has('a')) steer -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) steer += 1;
    let throttle = 0;
    if (keys.has('ArrowUp') || keys.has('w')) throttle = 1;
    let brake = 0;
    if (keys.has('ArrowDown') || keys.has('s') || keys.has(' ')) brake = 1;
    if (mouse.down) {
      throttle = 1;
      const rect = canvas.getBoundingClientRect();
      const centre = rect.left + rect.width / 2;
      const offset = (mouse.x - centre) / (rect.width / 2);
      steer = Math.max(-1, Math.min(1, offset * 1.6));
    }
    return { steer, throttle, brake };
  }

  return {
    drive,
    /** Keys pressed since the last frame; the loop clears them each frame. */
    consumePressed() {
      const out = pressed;
      pressed = new Set();
      return out;
    },
    mouse,
  };
}
