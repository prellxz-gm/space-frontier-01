// input.js — Keyboard + mouse state, one shared object the loop reads.
// Keys are tracked by code so layouts do not matter; clicks are canvas coords.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // edge-triggered: consumed once per frame by the loop
    mouseX: 0, mouseY: 0, mouseClicked: false,
    clickX: 0, clickY: 0,
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    input.clickY = (e.clientY - r.top) * (canvas.height / r.height);
    input.mouseClicked = true;
  });
  return input;
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouseClicked = false;
}

export function keyDown(input, ...codes) { return codes.some((c) => input.keys.has(c)); }
export function keyPressed(input, ...codes) { return codes.some((c) => input.pressed.has(c)); }
