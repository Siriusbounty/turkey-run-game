// Keyboard, mouse and touch input. Held keys give the turkey's stance (jump held
// is not needed: a jump is one press); one-shot presses (jump, dash, start,
// pause, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. Duck is a held key:
// the turkey slides while it is down and hides in a haystack while it overlaps one.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_DASH = 8;
export const ACTION_MUTE = 16;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const DUCK = new Set(['ArrowDown', 'KeyS']);
const DASH = new Set(['ShiftLeft', 'ShiftRight', 'KeyX', 'KeyL']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas, buttons) {
  let duck = false;
  let actions = 0;

  function pressJump() {
    actions |= ACTION_JUMP | ACTION_CONFIRM;
  }

  window.addEventListener('keydown', (event) => {
    if (JUMP.has(event.code)) {
      if (!event.repeat) pressJump();
    } else if (DUCK.has(event.code)) {
      duck = true;
    } else if (DASH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DASH;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (DUCK.has(event.code)) duck = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    duck = false;
  });

  // A tap or click on the canvas jumps (and starts / restarts the game).
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    pressJump();
  });

  // The on-screen touch buttons (shown on touch devices, usable with a mouse too).
  if (buttons) {
    if (buttons.jump) {
      buttons.jump.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        pressJump();
      });
    }
    if (buttons.duck) {
      buttons.duck.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        duck = true;
      });
      const release = () => { duck = false; };
      buttons.duck.addEventListener('pointerup', release);
      buttons.duck.addEventListener('pointerleave', release);
      buttons.duck.addEventListener('pointercancel', release);
    }
    if (buttons.dash) {
      buttons.dash.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        actions |= ACTION_DASH;
      });
    }
  }

  return {
    /** True while the duck key or the duck button is held. */
    isDucking() {
      return duck;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
