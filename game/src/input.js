// Input abstraction: raw keys and mouse become named flight actions,
// so keyboard and mouse always drive the same controls.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    keys, pressed,
    mouseX: 0.5, mouseY: 0.5, mouseDown: false,
    clickX: -1, clickY: -1,
    action(name) {
      switch (name) {
        case "pitchUp": return keys.has("ArrowUp");
        case "pitchDown": return keys.has("ArrowDown");
        case "bankLeft": return keys.has("ArrowLeft") || keys.has("KeyA");
        case "bankRight": return keys.has("ArrowRight") || keys.has("KeyD");
        case "throttleUp": return keys.has("KeyW") || keys.has("ShiftLeft") || keys.has("ShiftRight");
        case "throttleDown": return keys.has("KeyS") || keys.has("ControlLeft");
        case "brake": return keys.has("KeyB") || keys.has("Space");
        default: return false;
      }
    },
    consume(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    endFrame() { pressed.clear(); input.clickX = -1; input.clickY = -1; },
  };

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * canvas.width / r.width,
      y: (e.clientY - r.top) * canvas.height / r.height,
    };
  }
  canvas.addEventListener("mousemove", (e) => {
    const p = toCanvas(e);
    input.mouseX = p.x / canvas.width;
    input.mouseY = p.y / canvas.height;
  });
  canvas.addEventListener("mousedown", (e) => {
    const p = toCanvas(e);
    input.mouseDown = true;
    input.clickX = p.x; input.clickY = p.y;
  });
  window.addEventListener("mouseup", () => { input.mouseDown = false; });
  return input;
}
