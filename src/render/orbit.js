// Vue libre autour d'un point : glisser pour tourner, molette ou pincement pour s'approcher.
import { clamp, damp } from '../sim/util.js';

export class OrbitView {
  constructor(canvas, camera) {
    this.camera = camera;
    this.want = { yaw: 0.5, pitch: 0.16, distance: 26 };
    this.now = { ...this.want };
    this.pointers = new Map();
    const release = (e) => this.pointers.delete(e.pointerId);
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom(Math.exp(clamp(e.deltaY, -200, 200) * 0.001));
    }, { passive: false });
  }

  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const spread = this.spread();
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pointers.size > 1) {
      if (spread > 0 && this.spread() > 0) this.zoom(spread / this.spread());
      return;
    }
    this.want.yaw += dx * 0.005;
    this.want.pitch = clamp(this.want.pitch + dy * 0.004, 0.05, 1.3);
  }

  /** Écart entre les deux premiers doigts (px). */
  spread() {
    const [a, b] = [...this.pointers.values()];
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  zoom(factor) {
    this.want.distance = clamp(this.want.distance * factor, 12, 160);
  }

  update(focus, dt) {
    for (const k of Object.keys(this.want)) this.now[k] = damp(this.now[k], this.want[k], 12, dt);
    const { yaw, pitch, distance } = this.now;
    const flat = Math.cos(pitch) * distance;
    this.camera.position.set(focus.x + Math.sin(yaw) * flat, 1.5 + Math.sin(pitch) * distance, focus.z + Math.cos(yaw) * flat);
    this.camera.lookAt(focus.x, 1.5, focus.z);
  }
}
