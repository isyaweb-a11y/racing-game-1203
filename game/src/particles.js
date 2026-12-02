// Tyre smoke, dust, sparks and finish-line confetti. One pooled array,
// drawn in world space so the camera moves through the effects.

export class Particles {
  constructor(rng) {
    this.rng = rng;
    this.list = [];
  }

  spawn(kind, x, y, vx, vy, life, size, color) {
    if (this.list.length > 900) this.list.shift();
    this.list.push({ kind, x, y, vx, vy, life, maxLife: life, size, color });
  }

  smoke(x, y, strength) {
    const r = this.rng;
    this.spawn("smoke", x + (r() - 0.5) * 14, y + (r() - 0.5) * 14,
      (r() - 0.5) * 40, (r() - 0.5) * 40 - 12,
      0.55 + r() * 0.6, 9 + strength * 17, "rgba(238,238,242,");
  }

  dust(x, y, color) {
    const r = this.rng;
    this.spawn("dust", x + (r() - 0.5) * 18, y + (r() - 0.5) * 18,
      (r() - 0.5) * 70, (r() - 0.5) * 70,
      0.5 + r() * 0.7, 8 + r() * 13, color);
  }

  sparks(x, y, force) {
    const r = this.rng;
    const count = Math.min(16, 4 + force / 22);
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const sp = 90 + r() * force * 1.4;
      this.spawn("spark", x, y, Math.cos(a) * sp, Math.sin(a) * sp,
        0.22 + r() * 0.3, 2.2, "rgba(255,196,84,");
    }
  }

  confetti(x, y) {
    const r = this.rng;
    const colors = ["#ffb75c", "#ff7847", "#7ee08a", "#5cc8ff", "#f6efe2"];
    for (let i = 0; i < 90; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 1.7;
      const sp = 190 + r() * 330;
      this.spawn("confetti", x, y, Math.cos(a) * sp, Math.sin(a) * sp,
        1.4 + r() * 1.3, 4 + r() * 4, colors[i % colors.length]);
    }
  }

  update(dt) {
    const list = this.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) { list.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "smoke" || p.kind === "dust") {
        p.size += dt * 26;
        p.vx *= 0.96;
        p.vy *= 0.96;
      } else if (p.kind === "confetti") {
        p.vy += 330 * dt;
        p.vx *= 0.985;
      } else if (p.kind === "spark") {
        p.vx *= 0.9;
        p.vy *= 0.9;
      }
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      const t = p.life / p.maxLife;
      if (p.kind === "smoke") {
        ctx.fillStyle = p.color + (0.34 * t).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "dust") {
        ctx.globalAlpha = 0.4 * t;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.kind === "spark") {
        ctx.fillStyle = p.color + t.toFixed(3) + ")";
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else {
        ctx.globalAlpha = Math.min(1, t * 1.6);
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.x * 0.05 + p.y * 0.03);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }
  }
}
