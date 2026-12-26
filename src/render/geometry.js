// Petits outils de modélisation procédurale.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const X = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);

/** Assemble plusieurs formes colorées en une seule géométrie (un seul appel de rendu). */
export class Builder {
  constructor() {
    this.parts = [];
  }

  add(geometry, color, { pos, rot, scale, matrix } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    const m = matrix || new THREE.Matrix4().compose(
      new THREE.Vector3(...(pos || [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))),
      new THREE.Vector3(...(Array.isArray(scale) ? scale : [scale ?? 1, scale ?? 1, scale ?? 1])),
    );
    g.applyMatrix4(m);
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }

  /** Recopie une géométrie déjà assemblée, avec ses couleurs. */
  merge(geometry, matrix) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    this.parts.push(g.applyMatrix4(matrix));
    return this;
  }

  /** Cylindre tendu entre deux points. */
  rod(a, b, r, color, r2 = r, sides = 10) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    X.subVectors(B, A);
    const len = X.length();
    const m = new THREE.Matrix4().compose(
      A.clone().add(B).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(Y, X.normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    return this.add(new THREE.CylinderGeometry(r2, r, len, sides), color, { matrix: m });
  }

  capsule(a, b, r, color) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    X.subVectors(B, A);
    const len = X.length();
    const m = new THREE.Matrix4().compose(
      A.clone().add(B).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(Y, X.normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    return this.add(new THREE.CapsuleGeometry(r, len, 3, 10), color, { matrix: m });
  }

  build() {
    const g = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    return g;
  }
}

/** Surface tendue entre des sections successives (tableaux de points de même taille). */
export function loft(sections, { flip = false, closed = false } = {}) {
  const n = sections[0].length;
  const pos = [];
  for (const s of sections) for (const p of s) pos.push(...p);
  const index = [];
  const last = closed ? n : n - 1;
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < last; j++) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      const c = a + n;
      const d = b + n;
      if (flip) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Plaque plane bouchant une section (éventail). */
export function cap(points, flip = false) {
  const n = points.length;
  const c = [0, 0, 0];
  for (const p of points) for (let k = 0; k < 3; k++) c[k] += p[k] / n;
  const pos = [...c];
  for (const p of points) pos.push(...p);
  const index = [];
  for (let i = 0; i < n; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % n);
    if (flip) index.push(0, b, a);
    else index.push(0, a, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Place un cylindre unitaire (hauteur 1) entre deux points. */
export function stretchBetween(mesh, a, b) {
  X.subVectors(b, a);
  const len = X.length() || 1e-4;
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(Y, X.divideScalar(len));
  mesh.scale.set(1, len, 1);
}
