// Keyboard and mouse input. Keys drive; the mouse works the menus and,
// held down during a race, steers toward the pointer while accelerating.

import { clamp } from "./config.js";

export class Input {
  constructor(canvas, viewW, viewH) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: viewW / 2, y: viewH / 2, down: false, clicked: false };
    this.viewW = viewW;
    this.viewH = viewH;

    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());

    const toView = (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = clamp((e.clientX - r.left) / r.width, 0, 1) * this.viewW;
      this.mouse.y = clamp((e.clientY - r.top) / r.height, 0, 1) * this.viewH;
    };
    canvas.addEventListener("pointermove", toView);
    canvas.addEventListener("pointerdown", (e) => {
      toView(e);
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    window.addEventListener("pointerup", () => { this.mouse.down = false; });
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  // True once per physical press; consumed by the caller.
  hit(...codes) {
    for (const c of codes) {
      if (this.pressed.has(c)) { this.pressed.delete(c); return true; }
    }
    return false;
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }

  // The player's driving input for one physics step. carScreen is where
  // the car sits on screen, for mouse steering.
  drive(carScreen) {
    let steer = 0;
    if (this.down("ArrowLeft", "KeyA")) steer -= 1;
    if (this.down("ArrowRight", "KeyD")) steer += 1;
    let throttle = this.down("ArrowUp", "KeyW") ? 1 : 0;
    const brake = this.down("ArrowDown", "KeyS") ? 1 : 0;
    const handbrake = this.down("Space", "ShiftLeft", "ShiftRight");
    if (this.mouse.down && carScreen) {
      throttle = 1;
      const dx = this.mouse.x - carScreen.x;
      if (Math.abs(dx) > 24) steer = clamp(dx / 190, -1, 1);
    }
    return { steer, throttle, brake, handbrake };
  }
}
