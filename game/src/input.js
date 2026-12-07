// Input: keyboard and mouse, read the same way by the human player and by the
// scripted autopilot that stages screenshots. One object holds the keys held
// down, the mouse position, and the clicks waiting to be used.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 640;
    this.mouseY = 360;
    this.mouseMovedAt = -10;
    this.clicks = [];
    this.pressed = new Set();
    this.canvas = canvas;
    this.time = 0;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * 1280;
      this.mouseY = ((e.clientY - r.top) / r.height) * 720;
      this.mouseMovedAt = this.time;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clicks.push({
        x: ((e.clientX - r.left) / r.width) * 1280,
        y: ((e.clientY - r.top) / r.height) * 720,
        shoot: e.button === 2 || e.shiftKey,
      });
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  /** Advance the input clock and forget one-frame key presses from last frame. */
  tick(dt) {
    this.time += dt;
  }

  /** True while the key is held down. */
  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  /** True once, on the frame the key went down. */
  hit(...names) {
    return names.some((n) => this.pressed.has(n));
  }

  /** Clear the one-frame presses, called at the end of each update. */
  endFrame() {
    this.pressed.clear();
    this.clicks.length = 0;
  }

  /** The direction the movement keys point, or zero when none are held. */
  moveDirection() {
    let dx = 0;
    let dy = 0;
    if (this.down('a', 'arrowleft')) dx -= 1;
    if (this.down('d', 'arrowright')) dx += 1;
    if (this.down('w', 'arrowup')) dy -= 1;
    if (this.down('s', 'arrowdown')) dy += 1;
    return { dx, dy };
  }

  /** Where the player last pointed the mouse, and whether it was recent. */
  mouseAim() {
    return {
      x: this.mouseX,
      y: this.mouseY,
      fresh: this.time - this.mouseMovedAt < 4,
    };
  }
}

/** The autopilot's stand-in for a keyboard: a plain object shaped like input. */
export function scriptedInput(move, pass, shoot, sprint) {
  return {
    dx: move.dx,
    dy: move.dy,
    pass,
    shoot,
    sprint,
    mouseX: 640,
    mouseY: 360,
    mouseFresh: false,
    click: null,
  };
}
