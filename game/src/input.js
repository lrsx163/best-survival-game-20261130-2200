// Emberfall Isle — keyboard and mouse. One file, one job: turn DOM events into a
// small input state the game loop reads, and translate screen clicks to world points.
export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    mouseX: 0, mouseY: 0, // screen pixels inside the canvas
    clicked: null, // { x, y } screen point of the latest click, consumed by the loop
    keys: new Set(),
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) {
      input[KEYMAP[e.code]] = true;
      e.preventDefault();
    }
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
    input.keys.delete(e.code);
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });
  // Do not lose a held key when the window blurs.
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.keys.clear();
  });
  return input;
}

// True once when the key was pressed since the last frame; the loop clears it.
export function pressedOnce(input, code) {
  if (input.keys.has(code)) {
    input.keys.delete(code);
    return true;
  }
  return false;
}
