// Ris : toile ferlée sur la bôme et accastillage. Tout est placé d'après l'état du simulateur ; aucune horloge ici.
import * as THREE from 'three';
import { DEG, clamp, smoothstep } from '../../sim/util.js';
import { BOOM_TOUCH } from '../../sim/boat/rig.js';
import { J80 } from '../../data/j80.js';
import { approximate as A, verified as V } from './dimensions.js';
import { mastAt } from './model.js';

const { reef: R } = J80;
const ALONG = 20;
const AROUND = 12;
const UP = new THREE.Vector3(0, 1, 0);
const P = new THREE.Vector3();
const Q = new THREE.Vector3();
const D = new THREE.Vector3();

/** Deux boudins couchés de part et d'autre du pied de la voile. */
function bundleGeometry() {
  const index = [];
  const ring = AROUND + 1;
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < ALONG; i++) {
      for (let j = 0; j < AROUND; j++) {
        const a = (k * (ALONG + 1) + i) * ring + j;
        index.push(a, a + ring, a + 1, a + 1, a + ring, a + ring + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * (ALONG + 1) * ring * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 5);
  return g;
}

export class ReefGear {
  constructor(cloth) {
    this.group = new THREE.Group();
    this.from = new THREE.Vector3();
    this.top = new THREE.Vector3(...mastAt(V.mast.length));
    this.top.z += 0.17; // ferrure de tête de mât
    this.group.visible = false;
    this.bundle = new THREE.Mesh(bundleGeometry(), cloth);
    this.bundle.castShadow = true;
    const steel = new THREE.MeshStandardMaterial({ color: '#b9c2c8', roughness: 0.4, metalness: 0.4 });
    const rope = new THREE.MeshStandardMaterial({ color: '#b3372e', roughness: 0.8 });
    const wire = new THREE.CylinderGeometry(1, 1, 1, 6);
    const eye = new THREE.TorusGeometry(0.03, 0.009, 6, 14);
    const line = (m) => new THREE.Mesh(wire, m);
    this.halyard = line(steel);
    this.lift = line(steel);
    this.reefLine = [line(rope), line(rope)];
    this.tack = new THREE.Mesh(eye, steel);
    this.clew = new THREE.Mesh(eye, steel);
    this.hook = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI * 1.3), steel);
    this.group.add(this.bundle, this.halyard, this.lift, ...this.reefLine, this.tack, this.clew, this.hook);
    for (const m of this.group.children) m.renderOrder = -2;
  }

  /** Tend un cordage de `from` à `to`. */
  stretch(mesh, from, to, radius) {
    D.subVectors(to, from);
    const length = Math.max(D.length(), 1e-4);
    mesh.position.copy(from).addScaledVector(D, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, D.divideScalar(length));
    mesh.scale.set(radius, length, radius);
  }

  /** @param b état du simulateur, @param main géométrie de la grand-voile, déjà placée, @param rows,cols sa grille */
  update(b, main, rows, cols) {
    const r = b.reef;
    this.group.visible = r.drop > 0;
    if (!this.group.visible) return;
    const p = main.attributes.position;
    const at = (row, col, out) => out.fromBufferAttribute(p, row * (cols + 1) + col);
    /** Point du bord `col` de la voile à la part `h` de sa hauteur. */
    const edge = (h, col, out) => {
      const k = clamp(h, 0, 1) * rows;
      const i = Math.min(Math.floor(k), rows - 1);
      return at(i, col, out).lerp(at(i + 1, col, Q), k - i);
    };
    this.drawBundle(b, p, cols);

    // L'accastillage grossit avec les premiers centimètres de drisse : il ne surgit pas.
    const show = smoothstep(0, 0.1, r.drop);
    const span = V.main.luff - r.drop;
    const boomAt = (along, side, out) => {
      const k = along / V.boom.length;
      const top = V.mast.foot + V.boom.height;
      return out.set(Math.sin(b.boom) * along + Math.cos(b.boom) * side, top - V.boom.drop * k, V.mast.z + A.gooseneckBack + Math.cos(b.boom) * along - Math.sin(b.boom) * side);
    };

    this.stretch(this.halyard, at(rows, 0, this.from), this.top, 0.004 * show);
    this.stretch(this.lift, boomAt(V.boom.length, 0, this.from), this.top, 0.002 * show);

    // Œillets : à 1,20 m sur le guindant et sur la chute, donc à la hauteur que laissent la drisse et la bosse.
    edge((R.height - r.drop) / span, 0, this.tack.position);
    this.tack.position.z += 0.02;
    this.tack.rotation.y = b.boom + Math.PI / 2;
    edge((R.height - r.line) / (V.main.luff - r.line), cols, this.clew.position);
    this.clew.rotation.y = b.boom + Math.PI / 2;
    boomAt(0.03, 0.06, this.hook.position);
    this.hook.position.y += 0.05;
    this.hook.rotation.set(0, b.boom + Math.PI / 2, 0);
    for (const m of [this.tack, this.clew, this.hook]) m.scale.setScalar(Math.max(show, 1e-3));
    // La bosse passe dans l'œillet : un brin de chaque côté de la bôme.
    this.reefLine.forEach((m, i) => {
      boomAt(A.reefLineAlong, i ? 0.055 : -0.055, this.from);
      this.stretch(m, this.from, this.clew.position, 0.004 * show);
    });
  }

  /** Volume de toile : au guindant, ce que la drisse a rendu ; à la chute, ce que la bosse a repris. */
  drawBundle({ boom, reef: r }, p, cols) {
    const q = this.bundle.geometry.attributes.position;
    const across = [Math.cos(boom), -Math.sin(boom)];
    // Bôme débordée, les haubans aplatissent le boudin sous le vent et repoussent le tout au vent.
    const push = smoothstep(40 * DEG, BOOM_TOUCH, Math.abs(boom));
    const pressed = 1 - 0.95 * push;
    let n = 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i <= ALONG; i++) {
        const s = i / ALONG;
        const col = Math.min(Math.floor(s * cols), cols - 1);
        P.fromBufferAttribute(p, col).lerp(Q.fromBufferAttribute(p, col + 1), s * cols - col);
        // Le boudin repose sur la bôme : il ne suit qu'un peu le ventre de la bordure.
        const belly = P.x * across[0] + (P.z - V.mast.z - A.gooseneckBack) * across[1];
        const slip = (0.05 * Math.tanh(belly / 0.05) - belly) * smoothstep(0, 0.12, s);
        const cloth = Math.max(0, r.drop + (r.line - r.drop) * s) / R.height;
        const size = Math.sqrt(cloth) * smoothstep(0, 0.12, s) * smoothstep(0, 0.06, 1 - s);
        const wide = A.bunt[0] * size * (side * boom > 0 ? pressed : 1);
        const high = A.bunt[1] * size;
        const center = side * (wide * 1.12 + 0.012 * size) - Math.sign(boom) * 0.08 * push * size;
        for (let j = 0; j <= AROUND; j++) {
          const a = (j / AROUND) * 2 * Math.PI;
          const fold = 1 - 0.12 * (1 + Math.sin(3 * a + 14 * s * side + 5 * Math.sin(9 * s))) / 2;
          const x = center + Math.cos(a) * wide * fold + slip;
          q.setXYZ(n++, P.x + across[0] * x, P.y + 0.008 * size + high * (1 + Math.sin(a) * fold), P.z + across[1] * x);
        }
      }
    }
    q.needsUpdate = true;
    this.bundle.geometry.computeVertexNormals();
  }
}
