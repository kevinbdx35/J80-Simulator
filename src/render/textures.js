// Textures générées au démarrage : aucun fichier externe, aucune question de licence.
import * as THREE from 'three';
import { makeRng } from '../sim/util.js';

function tileableNoise(size, cells, seed) {
  const rng = makeRng(seed);
  const grid = Float32Array.from({ length: cells * cells }, () => rng());
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cells;
    const y0 = Math.floor(fy);
    let ty = fy - y0;
    ty = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
    const r0 = (y0 % cells) * cells;
    const r1 = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const x0 = Math.floor(fx);
      let tx = fx - x0;
      tx = tx * tx * tx * (tx * (tx * 6 - 15) + 10);
      const a = x0 % cells;
      const b = (x0 + 1) % cells;
      const top = grid[r0 + a] + (grid[r0 + b] - grid[r0 + a]) * tx;
      const bot = grid[r1 + a] + (grid[r1 + b] - grid[r1 + a]) * tx;
      out[y * size + x] = top + (bot - top) * ty;
    }
  }
  return out;
}

function fbm(size, base, octaves, seed, gain = 0.5) {
  const out = new Float32Array(size * size);
  let amp = 1;
  let sum = 0;
  for (let o = 0; o < octaves; o++) {
    const n = tileableNoise(size, base << o, seed + o * 31);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    sum += amp;
    amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

function stretch(f) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of f) { if (v < min) min = v; if (v > max) max = v; }
  for (let i = 0; i < f.length; i++) f[i] = (f[i] - min) / (max - min);
  return f;
}

function cellular(size, cells, seed) {
  const rng = makeRng(seed);
  const pts = Array.from({ length: cells * cells }, () => [rng(), rng()]);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const fy = (y / size) * cells;
      const cx = Math.floor(fx);
      const cy = Math.floor(fy);
      let d1 = 9;
      let d2 = 9;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const p = pts[((cy + j + cells) % cells) * cells + ((cx + i + cells) % cells)];
          const d = Math.hypot(cx + i + p[0] - fx, cy + j + p[1] - fy);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
      }
      out[y * size + x] = d2 - d1; // 0 sur les parois des cellules
    }
  }
  return out;
}

function dataTexture(size, fill) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) fill(i, data, i * 4);
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** RG : pente des vaguelettes, B : hauteur, A : résille d'écume. */
export function createWaterTexture(size = 256) {
  const h = stretch(fbm(size, 6, 5, 11, 0.55));
  const foamA = cellular(size, 9, 5);
  const foamB = cellular(size, 21, 9);
  // Crêtes pincées : plus proches de vraies rides que du bruit doux.
  for (let i = 0; i < h.length; i++) h[i] = 1 - Math.abs(h[i] * 2 - 1) ** 0.8;
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  return dataTexture(size, (i, d, o) => {
    const x = i % size;
    const y = (i / size) | 0;
    const dx = (at(x + 1, y) - at(x - 1, y)) * 5;
    const dy = (at(x, y + 1) - at(x, y - 1)) * 5;
    // Pente adoucie sans jamais l'écrêter : un plafond ferait des plaques planes, pâles sur l'eau.
    const soft = 1 / Math.sqrt(1 + dx * dx + dy * dy);
    d[o] = 128 + dx * soft * 127;
    d[o + 1] = 128 + dy * soft * 127;
    d[o + 2] = h[i] * 255;
    const lace = Math.max(0, 1 - foamA[i] * 3.2) * 0.65 + Math.max(0, 1 - foamB[i] * 3) * 0.5;
    d[o + 3] = Math.min(1, lace) * 255;
  });
}

/** R : grandes masses nuageuses, G : détail. */
export function createCloudTexture(size = 256) {
  const big = stretch(fbm(size, 4, 6, 77, 0.52));
  const fine = stretch(fbm(size, 9, 5, 101, 0.55));
  return dataTexture(size, (i, d, o) => {
    d[o] = big[i] * 255;
    d[o + 1] = fine[i] * 255;
    d[o + 2] = 0;
    d[o + 3] = 255;
  });
}
