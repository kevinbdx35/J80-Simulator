// Forme du spi établi, comparée aux cotes du certificat, et toile translucide. Sans navigateur.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { THROUGH, clothMaterial } from '../src/render/boat/cloth.js';
import { COLS, ROWS, girthAt, shapeSpi, sheetPath } from '../src/render/boat/spinnaker.js';
import { J80 } from '../src/data/j80.js';
import { SPI } from '../src/data/spinnaker.js';
import { boomLine } from '../src/sim/boat/rig.js';
import { createSpi } from '../src/sim/boat/spinnaker.js';
import { createBoat } from '../src/sim/boat/state.js';
import { DEG } from '../src/sim/util.js';

const far = (a, b) => Math.hypot(...a.map((x, k) => x - b[k]));
const long = (l) => l.slice(1).reduce((s, x, i) => s + far(x, l[i]), 0);
const bend = (l) => Math.max(...l.slice(1, -1).map((q, i) => { const [u, v] = [q.map((x, k) => x - l[i][k]), l[i + 2].map((x, k) => x - q[k])]; return Math.acos(Math.min(1, u.reduce((s, x, k) => s + x * v[k], 0) / Math.hypot(...u) / Math.hypot(...v))) / DEG; }));
function sail(sheet, side = 1) {
  const b = createBoat({ side, awa: side * 100 * DEG, aws: 7 });
  b.spi = Object.assign(createSpi(100, SPI, side), { sheet });
  const p = new Float32Array((ROWS + 1) * (COLS + 1) * 3);
  const clew = shapeSpi(b, 0, p);
  const at = (i, j) => Array.from(p.slice(3 * (i * (COLS + 1) + j), 3 * (i * (COLS + 1) + j) + 3));
  const edge = (j) => Array.from({ length: ROWS + 1 }, (_, i) => at(i, j));
  const row = (i) => Array.from({ length: COLS + 1 }, (_, j) => at(i, j));
  return { b, p, clew, luff: edge(0), leech: edge(COLS), foot: row(0), half: row(ROWS / 2) };
}

test('certificat : guindant, chute, bordure et mi-hauteur à 5 cm près, sur toute la course de l’écoute et des deux bords', () => {
  for (const side of [1, -1]) for (let sheet = SPI.sheetRange[0]; sheet <= SPI.sheetRange[1]; sheet += 0.4) {
    const s = sail(sheet, side);
    for (const k of ['luff', 'leech', 'foot', 'half']) assert.ok(Math.abs(long(s[k]) - SPI[k]) < 0.05, `${k} : ${long(s[k]).toFixed(2)} m, écoute ${sheet.toFixed(1)}`);
  }
});

test('largeurs : une seule courbe, qui redonne la surface du certificat', () => {
  let mean = 0; for (let i = 0; i < 1000; i++) mean += girthAt((i + 0.5) / 1000) / 1000;
  assert.ok(Math.abs((mean * (SPI.luff + SPI.leech)) / 2 - SPI.area) < 0.5);
});

test('bords sans angle ; bordure arrondie ; point d’écoute plus haut quand l’écoute est choquée', () => {
  let last = 0;
  for (let sheet = SPI.sheetRange[0]; sheet <= SPI.sheetRange[1]; sheet += 0.4) {
    const s = sail(sheet);
    for (const k of ['luff', 'leech']) assert.ok(bend(s[k]) < 5, `${k} : ${bend(s[k]).toFixed(1)}°`);
    assert.ok(s.foot[COLS / 2][1] < (s.foot[0][1] + s.foot[COLS][1]) / 2 - 0.3);
    assert.ok(s.clew[1] >= last); last = s.clew[1];
    assert.ok(Math.min(...s.foot.map((q) => q[1])) > 0.6);
  }
});

test('écoute : là où elle croise la bôme, elle passe dessous, et ne saute pas quand la bôme la rejoint', () => {
  const across = (path, z) => { for (let i = 1; i < path.length; i++) if ((path[i][2] - z) * (path[i - 1][2] - z) <= 0) return path[i][1]; return null; };
  for (const side of [1, -1]) for (const sheet of [4, 5, 6, 7, 8, 9]) {
    const { b, clew } = sail(sheet, side); let was = null;
    for (let deg = 30; deg < 80; deg += 0.25) {
      b.boom = -side * deg * DEG; const path = sheetPath(b, clew); const [m, e] = boomLine(J80.rig, b.boom);
      for (let i = 1; i < path.length; i++) for (let t = 0; t <= 1; t += 0.02) {
        const q = [0, 1, 2].map((k) => path[i - 1][k] + (path[i][k] - path[i - 1][k]) * t);
        const u = ((q[0] - m[0]) * (e[0] - m[0]) + (q[2] - m[2]) * (e[2] - m[2])) / ((e[0] - m[0]) ** 2 + (e[2] - m[2]) ** 2);
        if (u > 0 && u < 1 && far(q, clew) > 0.4 && far(q, m.map((x, k) => x + (e[k] - x) * u)) < J80.rig.boomRadius) assert.fail(`écoute dans la bôme, ${deg}°, écoute ${sheet}`);
      }
      const now = across(path, 1); if (was !== null && now !== null) assert.ok(Math.abs(now - was) < 0.2, `saut de ${(now - was).toFixed(2)} m, ${deg}°, écoute ${sheet}`); was = now;
    }
  }
});

test('toile translucide : la lumière de l’autre face est bien ajoutée au matériau de Three.js', () => {
  const { fragmentShader } = THREE.ShaderLib.standard; const sh = { uniforms: {}, fragmentShader };
  const m = clothMaterial('#ffffff', 0.7, THROUGH.spi); m.onBeforeCompile(sh);
  assert.equal(sh.uniforms.uThrough.value, THROUGH.spi); assert.ok(sh.fragmentShader.includes('behind * cloth, uThrough'));
  assert.equal(sh.fragmentShader.split('#include <lights_fragment_end>').length, 2);
  assert.ok(!m.transparent && THROUGH.sail > 0 && THROUGH.sail < THROUGH.spi && THROUGH.spi < 0.5);
});
