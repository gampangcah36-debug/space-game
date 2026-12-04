// Lumen Drift — keyboard and mouse state.
// One function, one job: turn raw browser events into the few questions the
// game loop asks every frame (which keys are held, where the mouse is, what was
// just clicked). No game logic lives here.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let mouseClicked = false;
  let mouseDown = false;

  function keyName(event) {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    return key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
    }
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    mouseDown = true;
    mouseClicked = true;
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    event.preventDefault();
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });

  return {
    held(key) {
      return keys.has(key);
    },
    // True once, on the frame after the key went down.
    tapped(key) {
      return pressed.has(key);
    },
    mouse() {
      return { x: mouseX, y: mouseY, down: mouseDown, clicked: mouseClicked };
    },
    // Call at the end of each frame so taps and clicks fire exactly once.
    endFrame() {
      pressed.clear();
      mouseClicked = false;
    },
  };
}
