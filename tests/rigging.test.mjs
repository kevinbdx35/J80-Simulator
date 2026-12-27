// Balcons, filières et câbles : cotes, continuité, et défauts connus comptés. Ces comptes ne doivent jamais augmenter ; ils passeront à zéro avec les trajets du spi.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { verified as V } from '../src/render/boat/dimensions.js';
import { mastAt, railing, sheer, standingRigging } from '../src/render/boat/model.js';
import { Sails } from '../src/render/boat/sails.js';
import { wires } from '../src/render/boat/wires.js';
import { J80 } from '../src/data/j80.js';
import { count, under } from '../tools/spi/fence.mjs';
import { start } from '../tools/spi/run.mjs';

const near = (a, b, gap, what) => assert.ok(Math.abs(a - b) <= gap, `${what} : ${a} au lieu de ${b}`);

test('balcons et filières : 45 cm au-dessus du livet, balcon avant fermé, étai à l’intérieur, filière attachée au bout du tube', () => {
  for (const s of [1, -1]) {
    const { posts, legs, cable, pulpit, pushpit } = railing(s);
    for (const [low, top] of posts) near(top.y - low.y, V.railHeight, 1e-9, 'chandelier');
    const rail = pulpit.getPoints(60);
    for (const p of rail) near(p.y - sheer(p.z), V.railHeight, 0.01, 'haut du balcon');
    near(rail.at(-1).x, 0, 1e-9, 'les deux moitiés se rejoignent');
    near(Math.max(...rail.map((p) => p.x * s)), V.pulpit.end[0], 0.02, 'demi-largeur du balcon');
    for (const [, top] of legs) assert.ok(Math.min(...rail.map((p) => p.distanceTo(top))) < 0.03, 'pied soudé au tube');
    const [a, b] = [V.stay, mastAt(J80.rig.hounds)]; const y = rail.at(-1).y;
    assert.ok(a[2] + ((b[2] - a[2]) * (y - a[1])) / (b[1] - a[1]) > rail.at(-1).z + 0.05, 'étai derrière le tube');
    assert.ok(cable[0].distanceTo(rail[0]) < 1e-9 && cable.at(-1).distanceTo(pushpit.getPoint(0.4)) < 0.2);
  }
});

test('câbles : diamètres du devis, bouts attachés, et élargis à un pixel seulement quand ils sont plus fins', () => {
  const list = standingRigging(); assert.equal(list.length, 32);
  assert.deepEqual([...new Set(list.map((l) => l[2]))].sort(), [0.003, 0.004, 0.0047, 0.005, 0.025]);
  const [stay] = list; assert.deepEqual(stay.slice(0, 2), [V.stay, mastAt(J80.rig.hounds)]);
  const mesh = wires(); assert.equal(mesh.castShadow, false); const m = new THREE.Matrix4(); const size = new THREE.Vector3();
  list.forEach(([a, b, wide], i) => {
    mesh.getMatrixAt(i, m); m.decompose(new THREE.Vector3(), new THREE.Quaternion(), size); near(size.x * 2, wide, 1e-6, 'diamètre');
    for (const [end, y] of [[a, -0.5], [b, 0.5]]) assert.ok(new THREE.Vector3(0, y, 0).applyMatrix4(m).distanceTo(new THREE.Vector3(...end)) < 1e-5);
  });
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  mesh.material.onBeforeCompile(shader); assert.match(shader.vertexShader, /float wide = max\(1\.0, need\)/); assert.match(shader.fragmentShader, /diffuseColor\.a \*= sqrt\(vThin\)/);
});

// Relevé le 27 décembre 2026. À baisser quand un trajet est corrigé, jamais à relever.
const KNOWN = {
  'hissage 12 120': { foc: 229, voile: 96, amure: 89, 'écoute sous le vent': 25, 'écoute au vent': 25 },
  'hissage 16 -140': { foc: 238, voile: 96, amure: 89, 'écoute sous le vent': 25, 'écoute au vent': 25 },
  'affalage 12 120': { foc: 225, voile: 70, amure: 70, 'écoute sous le vent': 13, 'écoute au vent': 13 },
  'affalage 16 -140': { foc: 232, voile: 74, amure: 73, 'écoute sous le vent': 13, 'écoute au vent': 13 },
  'interruption 12 -120': { foc: 305, voile: 177, amure: 169, 'écoute sous le vent': 25, 'écoute au vent': 25 },
  'annulation 12 120': { foc: 186, voile: 152, amure: 149, 'écoute sous le vent': 38, 'écoute au vent': 38 },
  'empannage 12 140': {}, 'empannage 12 -140': {},
};
for (const [name, known] of Object.entries(KNOWN)) test(`défauts connus autour des filières, ${name}`, () => {
  const [what, tws, twa] = name.split(' '); const { images, ...found } = count(what, +tws, +twa);
  assert.ok(images > 150);
  for (const [k, n] of Object.entries(found)) assert.ok(n <= (known[k] ?? 0), `${k} : ${n} images, ${known[k] ?? 0} connues`);
});

test('défaut connu du foc : sa bordure passe sous le balcon, jamais sous la filière au près serré ni au portant', () => {
  for (const [twa, deepest, cable] of [[42, 0.09, false], [60, 0.26, true], [90, 0.31, false], [130, 0.32, false]]) {
    const s = start({ tws: 12, twa, draw: 1, v: 6, spi: false }); for (let i = 0; i < 2400; i++) s.step(1 / 120);
    const sails = new Sails(); sails.update(s.boat, 1); const j = sails.jib.geometry.attributes.position.array;
    const found = under(Array.from({ length: 11 }, (_, q) => [j[3 * q], j[3 * q + 1], j[3 * q + 2]]));
    assert.ok(found.every(([name, over]) => over > -deepest && (cable || name !== 'filière')), `${twa}° : ${JSON.stringify(found)}`);
  }
});
