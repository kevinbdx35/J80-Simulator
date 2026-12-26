// Spi d'essai, forme provisoire. Il lit l'état de la physique : bord, part en place, remplissage, écoute et vent apparent. Aucun effet sur les forces.
// Cotes de la voile : certificat ORC (data/spinnaker.js). Creux, plis, hauteur du point d'écoute et angle selon l'écoute : estimés.
import * as THREE from 'three';
import { DEG, clamp, lerp, smoothstep, table } from '../../sim/util.js';
import { SPI } from '../../data/spinnaker.js';
import { verified as V } from './dimensions.js';

const ROWS = 18;
const COLS = 14;
const TACK = [-0.04, 0.86, V.mast.z - SPI.tack]; // bout du bout-dehors sorti, dans l'axe du tube dessiné rentré
const HEAD = [0, 10.8, V.mast.z + 0.2]; // drisse : 10,07 m au certificat, plus le franc-bord
const LEAD = [1.05, 0.75, 3.3]; // renvoi de l'écoute sur le pont, côté sous le vent
const CLEW_UP = 1.1; // point d'écoute au-dessus du point d'amure
const GIRTHS = [[0, SPI.foot], [0.33, 7.6], [0.5, SPI.half], [0.75, 4.9], [0.9, 2.6], [1, 0.15]];
const CAMBER = 0.24;
const CHORD = 0.88; // corde ÷ toile, à ce creux

/** Remplit `p` (x, y, z par point). @returns place du point d'écoute */
export function shapeSpi(b, time, p) {
  const { spi } = b;
  const lee = -spi.set; // le point d'écoute reste du bord où le spi est réglé
  const full = spi.on * spi.fill;
  const swell = smoothstep(0, 0.85, full);
  const loose = 1 - swell;
  const wind = clamp((Math.sin(b.awa) * spi.set) / 0.3, -1, 1); // à contre, le creux s'inverse sans saut
  const spread = lerp(0.3, 1, swell) * smoothstep(0, 0.2, spi.on);
  const angle = clamp(12 + (spi.sheet - 3.5) * 13, 8, 85) * DEG;
  const clew = [0, 0, 0];
  let n = 0;
  for (let i = 0; i <= ROWS; i++) {
    const h = i / ROWS;
    const a = angle + 14 * DEG * h * swell; // la voile s'ouvre un peu vers le haut
    const [ax, az] = [lee * Math.sin(a), Math.cos(a)]; // du guindant vers la chute
    const [ox, oz] = [lee * Math.cos(a), -Math.sin(a)]; // vers l'extérieur du creux
    const chord = CHORD * table(GIRTHS, h) * spread;
    const belly = 4 * h * (1 - h) * lerp(0.35, 1.9, swell) * lerp(0.4, 1, Math.abs(wind)); // le guindant, plus long que l'écart amure-drisse, part en avant
    for (let j = 0; j <= COLS; j++) {
      const s = j / COLS;
      const folds = loose * (0.16 * Math.sin(s * 21 + h * 4) + 0.3 * s * Math.sin(time * 8 - s * 5 + h * 6)) * Math.sin(Math.PI * Math.min(1, h + 0.12)) * smoothstep(0, 0.2, spi.on);
      const out = belly + 4 * s * (1 - s) * CAMBER * chord * lerp(0.25, 1, swell) * wind + folds;
      const x = lerp(TACK[0], HEAD[0], h) + ax * s * chord + ox * out;
      const y = lerp(TACK[1] + CLEW_UP * s, HEAD[1], h);
      const z = lerp(TACK[2], HEAD[2], h) + az * s * chord + oz * out;
      p[n++] = x;
      p[n++] = y;
      p[n++] = z;
      if (i === 0 && j === COLS) clew.splice(0, 3, x, y, z);
    }
  }
  return clew;
}

export class SpiView {
  constructor() {
    this.group = new THREE.Group();
    this.group.visible = false;
    const index = [];
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
      const a = i * (COLS + 1) + j;
      const c = a + COLS + 1;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((ROWS + 1) * (COLS + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5.5, -2), 12);
    this.cloth = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#c9452c', roughness: 0.7, side: THREE.DoubleSide }));
    this.cloth.castShadow = true;
    const dark = new THREE.MeshStandardMaterial({ color: '#23282e', roughness: 0.5 });
    // Bout-dehors : prolonge le tube dessiné rentré jusqu'au point d'amure.
    const from = new THREE.Vector3(0.14, 0.8, -4.32);
    this.reach = new THREE.Vector3(TACK[0], 0.8, TACK[2] - 0.05).sub(from);
    this.sprit = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 12).translate(0, 0.5, 0), dark);
    this.sprit.position.copy(from);
    this.sprit.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.reach.clone().normalize());
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6).translate(0, 0.5, 0), dark);
    for (const m of [this.cloth, this.sprit, this.rope]) m.renderOrder = -2;
    this.group.add(this.cloth, this.sprit, this.rope);
    this.way = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
  }

  update(b, time) {
    this.group.visible = b.sprit > 0 || b.spi !== null;
    if (!this.group.visible) return;
    this.sprit.scale.y = this.reach.length() * Math.max(0.001, b.sprit); // place réelle du bout-dehors
    this.cloth.visible = this.rope.visible = b.spi !== null && b.spi.on > 0;
    if (!this.cloth.visible) return;
    const { geometry } = this.cloth;
    const clew = shapeSpi(b, time, geometry.attributes.position.array);
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    this.way.set(-b.spi.set * LEAD[0] - clew[0], LEAD[1] - clew[1], LEAD[2] - clew[2]);
    this.rope.position.fromArray(clew);
    this.rope.scale.y = this.way.length();
    this.rope.quaternion.setFromUnitVectors(this.up, this.way.normalize());
  }
}
