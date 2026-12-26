// Balisage maritime (système IALA, région A) : couleurs, signification et modèles.
import * as THREE from 'three';
import { Builder } from './geometry.js';

const BLACK = '#1b2127';
const YELLOW = '#f7c21a';
const RED = '#d3301f';
const GREEN = '#15824a';

/** Bandes de couleur, de haut en bas. */
export function markColors({ kind, category }) {
  if (kind.includes('isolated')) return [BLACK, RED, BLACK];
  if (kind.includes('cardinal')) return { north: [BLACK, YELLOW], south: [YELLOW, BLACK], east: [BLACK, YELLOW, BLACK], west: [YELLOW, BLACK, YELLOW] }[category];
  if (kind.includes('lateral')) return [category === 'port' ? RED : GREEN];
  return [YELLOW];
}

export function describeMark({ kind, category, name }) {
  const label = name.length === 1 ? `Bouée ${name}` : name;
  if (kind.includes('isolated')) return `${label} : danger isolé, gardez vos distances`;
  if (kind.includes('cardinal')) return `${label} : cardinale ${{ north: 'nord, passez au nord', south: 'sud, passez au sud', east: 'est, passez à l\'est', west: 'ouest, passez à l\'ouest' }[category]}`;
  if (kind.includes('lateral')) return `${label} : latérale ${category === 'port' ? 'rouge, à laisser à bâbord' : 'verte, à laisser à tribord'} en entrant`;
  return `${label} : marque spéciale jaune`;
}

function topmark(b, { kind, category }, y) {
  const cone = (at, up, color = BLACK) => b.add(new THREE.ConeGeometry(0.27, 0.46, 12), color, { pos: [0, at, 0], rot: [up ? 0 : Math.PI, 0, 0] });
  if (kind.includes('isolated')) {
    for (const h of [0.25, 0.8]) b.add(new THREE.SphereGeometry(0.25, 12, 9), BLACK, { pos: [0, y + h, 0] });
  } else if (kind.includes('cardinal')) {
    const [low, high] = { north: [true, true], south: [false, false], east: [false, true], west: [true, false] }[category];
    cone(y + 0.25, low);
    cone(y + 0.8, high);
  } else if (kind.includes('lateral')) {
    if (category === 'port') b.add(new THREE.CylinderGeometry(0.25, 0.25, 0.46, 12), RED, { pos: [0, y + 0.25, 0] });
    else cone(y + 0.25, true, GREEN);
  } else {
    for (const a of [-1, 1]) b.add(new THREE.BoxGeometry(0.85, 0.13, 0.13), YELLOW, { pos: [0, y + 0.35, 0], rot: [0, 0, (a * Math.PI) / 4] });
  }
}

/** Balise fixe plantée sur sa roche, ou bouée qui suit la houle. */
export function createSeamark(mark, material) {
  const b = new Builder();
  const colors = markColors(mark);
  const fixed = mark.kind.startsWith('beacon');
  const conical = mark.kind.includes('special');
  const [base, top] = fixed ? [-1.6, 4.6] : conical ? [-0.3, 1.5] : [-0.3, 3.4];
  const r = fixed ? 0.2 : conical ? 0.75 : 0.3;
  const step = (top - Math.max(base, 0)) / colors.length;
  colors.forEach((c, i) => {
    const low = i === colors.length - 1 ? base : top - (i + 1) * step;
    const high = top - i * step;
    b.add(new THREE.CylinderGeometry(conical ? 0.12 : r, r, high - low, 16), c, { pos: [0, (high + low) / 2, 0] });
  });
  if (fixed) {
    b.add(new THREE.CylinderGeometry(0.75, 1.2, 1.9, 9), '#7f7b70', { pos: [0, -0.65, 0] });
    b.add(new THREE.CylinderGeometry(1.2, 2.4, 4, 9), '#6f6b61', { pos: [0, -3.55, 0] }); // visible à marée basse
  }
  else if (!conical) b.add(new THREE.CylinderGeometry(0.72, 0.6, 0.62, 18), colors[colors.length - 1], { pos: [0, 0.08, 0] });
  b.rod([0, top - 0.1, 0], [0, top + 1.1, 0], 0.035, '#20272e');
  topmark(b, mark, top + 0.12);
  const m = new THREE.Mesh(b.build(), material);
  m.position.set(mark.x, 0, mark.z);
  m.userData.fixed = fixed;
  m.userData.band = colors.find((c) => c !== BLACK) ?? '#ffffff'; // bande réfléchissante, vue de nuit à la lampe
  if (!fixed) {
    let t = mark.x;
    m.userData.update = (waves, dt) => {
      t += dt;
      m.position.y = waves.height(mark.x, mark.z) * 0.8;
      m.rotation.x = Math.sin(t * 1.1) * 0.06;
      m.rotation.z = Math.sin(t * 0.83) * 0.07;
    };
  }
  return m;
}
