// Le modèle 3D garde les proportions du vrai J/80.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ORIGIN, verified as V } from '../src/render/boat/dimensions.js';
import { RUDDER_Z, j80Geometry, keelGeometry } from '../src/render/boat/model.js';
import { Sails } from '../src/render/boat/sails.js';
import { createBoat } from '../src/sim/boat/state.js';

const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };
const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) <= tolerance, `${what} : ${a.toFixed(3)} au lieu de ${b}`);
const parts = j80Geometry();

test('coque : 8,00 m sur 2,50 m', () => {
  const b = box(parts.hull);
  near(b.max.z - b.min.z, 8, 0.02, 'longueur');
  near(b.max.x - b.min.x, 2.5, 0.03, 'bau');
});

test('quille fixe : 1,50 m de tirant d’eau, encastrée dans la coque, bulbe plus large que le voile', () => {
  const g = keelGeometry();
  const b = box(g);
  near(b.min.y, -1.5, 0.01, "tirant d'eau");
  assert.ok(b.max.y > V.keel[0][1], 'emplanture dans la coque');
  near(ORIGIN - b.min.z, V.keel[0][0], 0.05, "bord d'attaque à l'emplanture");
  near(ORIGIN - b.max.z, V.keel[3][0], 0.02, 'pointe arrière du bulbe');
  const p = g.attributes.position;
  const width = (from, to) => { let w = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) > from && p.getY(i) < to) w = Math.max(w, p.getX(i) * 2); return w; };
  assert.ok(width(-1.5, -1.3) > 2 * width(-1.1, -0.5));
  near(box(parts.deck).min.y, -1.5, 0.01, 'quille du bateau complet');
});

test('safran suspendu derrière le tableau, moins profond que la quille', () => {
  const b = box(parts.rudder);
  assert.ok(RUDDER_Z >= 4 && RUDDER_Z < 4.1);
  near(b.min.y, -0.98, 0.02, 'profondeur');
});

test('gréement : haut du mât sous le tirant d’air du manuel (11,4 m)', () => {
  const top = V.mast.foot + V.mast.length * Math.cos(V.mast.rake);
  assert.ok(top > 11.2 && top <= 11.45, String(top));
  near(V.mast.z + 4, 2.9, 0.1, 'J');
});

test('voiles : 21 m² et 14 m² à 5 % près, et elles suivent le bord', () => {
  const s = new Sails();
  const b = createBoat({ side: 1, boom: -0.2, jibSide: 1 });
  s.update(b, 0);
  const area = (g) => {
    const p = g.attributes.position; const i = g.index.array; let a = 0;
    const [A, B, C] = [0, 0, 0].map(() => new THREE.Vector3());
    for (let k = 0; k < i.length; k += 3) { A.fromBufferAttribute(p, i[k]); B.fromBufferAttribute(p, i[k + 1]).sub(A); C.fromBufferAttribute(p, i[k + 2]).sub(A); a += B.cross(C).length() / 2; }
    return a;
  };
  near(area(s.main.geometry), 21, 1.05, 'grand-voile');
  near(area(s.jib.geometry), 14, 0.7, 'foc');
  const side = (g) => { const p = g.attributes.position; let x = 0; for (let k = 0; k < p.count; k++) x += p.getX(k); return Math.sign(x); };
  assert.equal(side(s.main.geometry), -1);
  Object.assign(b, { side: -1, boom: 0.2, jibSide: -1 });
  b.main.face = -1;
  s.update(b, 0);
  assert.equal(side(s.main.geometry), 1);
  assert.equal(side(s.jib.geometry), 1);
});
