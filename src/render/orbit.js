// Vue libre autour d'un point : glisser pour tourner, molette ou pincement pour s'approcher.
import { clamp, damp, lerp } from '../sim/util.js';

const START = 22; // recul de départ (m)
const TALL = 15.5; // hauteur à montrer sous spi, de l'eau devant la coque à la tête de mât (m)
const WIDE = 20; // largeur à montrer, coque et spi débordé (m)

export class OrbitView {
  constructor(canvas, camera) {
    this.camera = camera;
    this.want = { yaw: 0.5, pitch: 0.16, distance: START };
    this.chosen = false; // le joueur a choisi son zoom : la vue n'y touche plus
    this.spi = 0; // part du spi en place, 0 à 1
    this.now = { ...this.want };
    this.pointers = new Map();
    this.floor = null; // hauteur d'écran (px) où commencent les panneaux, ou null
    this.lift = 0;
    this.size = { width: 1, height: 1 };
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
    this.chosen = true;
    this.want.distance = clamp(this.want.distance * factor, 7, 160);
  }

  /** Recul (m) qui montre tout le spi au-dessus des panneaux. */
  spiDistance() {
    const { width, height } = this.size;
    const metre = Math.min(Math.max(this.floor, 0.3 * height) / TALL, width / WIDE);
    return Math.max(START, height / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * metre));
  }

  resize(width, height) {
    this.size = { width, height };
    this.lift = this.needed();
  }

  /** Remontée de l'image (px) pour que la coque reste au-dessus des panneaux. */
  needed() {
    if (this.floor === null) return 0;
    const { height } = this.size;
    const metre = height / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.now.distance);
    const hull = height / 2 + 5 * metre; // la visée est à 3 m de haut ; 2 m de plus pour l'étrave et la jupe
    return clamp(hull - this.floor, 0, 0.45 * height);
  }

  update(focus, dt) {
    // Sur téléphone, tant que le joueur n'a pas zoomé, la vue recule à mesure que le spi se met en place, puis revient.
    if (!this.chosen) this.want.distance = damp(this.want.distance, this.floor === null ? START : lerp(START, this.spiDistance(), this.spi), 2, dt);
    for (const k of Object.keys(this.want)) this.now[k] = damp(this.now[k], this.want[k], 12, dt);
    const { yaw, pitch, distance } = this.now;
    const flat = Math.cos(pitch) * distance;
    this.camera.position.set(focus.x + Math.sin(yaw) * flat, 3 + Math.sin(pitch) * distance, focus.z + Math.cos(yaw) * flat);
    this.camera.lookAt(focus.x, 3, focus.z);
    const { width, height } = this.size;
    this.lift = damp(this.lift, this.needed(), 6, dt);
    if (this.lift > 0.5) this.camera.setViewOffset(width, height, 0, this.lift, width, height);
    else if (this.camera.view?.enabled) this.camera.clearViewOffset();
  }
}
