// Ris, étape 3 : le dessin lit l'état du simulateur, sans saut, sans horloge propre et sans rien modifier.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { J80 } from '../src/data/j80.js';
import { verified as V } from '../src/render/boat/dimensions.js';
import { mastAt } from '../src/render/boat/model.js';
import { Sails } from '../src/render/boat/sails.js';
import { createReef, stepReef } from '../src/sim/boat/reef.js';
import { nextStep } from '../src/sim/boat/reefing.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { DEG } from '../src/sim/util.js';

const { reef: R } = J80;
const REEFED = { drop: R.height, hooked: true, grip: 1, line: R.height, mate: 0 };
const STATES = {
  'pleine surface': {},
  'à peine mollie': { drop: 0.02, mate: 1 },
  'mi-course': { drop: 0.6, mate: 1 },
  'amure crochée': { drop: R.height + R.hookSlack, hooked: true, grip: 1, mate: 1 },
  'bosse à mi-course': { drop: R.height, hooked: true, grip: 1, line: 0.6, mate: 1 },
  'ris pris': REEFED,
};
/** Bateau figé, vent de tribord (side = 1) ou de bâbord, bôme ouverte de `open` degrés. */
function boat(reef, side = 1, open = 10, luff = 0) {
  const b = createBoat({ side, jibSide: side, boom: -side * open * DEG, aws: 8 });
  Object.assign(b.reef, reef);
  b.main.luff = luff;
  return b;
}
const COLS = 10;
const point = (g, i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, i);
/** Sommet de la grand-voile à la part `h` de sa hauteur ; la grille est plus fine sous ris. */
const at = (s, h, col = 0) => point(s.main.geometry, Math.round(h * (s.main.geometry.attributes.position.count / (COLS + 1) - 1)) * (COLS + 1) + col);
const head = (s) => at(s, 1);

function area(g) {
  const i = g.index.array;
  let a = 0;
  for (let k = 0; k < i.length; k += 3) a += point(g, i[k + 1]).sub(point(g, i[k])).cross(point(g, i[k + 2]).sub(point(g, i[k]))).length() / 2;
  return a;
}

// Gréement dormant du bord `s`, tel que le modèle le dessine.
function rigging(s) {
  const M = V.mast;
  const [low, high] = [[M.spreaders[0], V.spreaderHalf], [M.spreaders[1], 0.52]].map(([h, w]) => { const p = mastAt(h, s * w); p[2] += w * 0.35; return p; });
  const chain = [s * 1.03, 0.78, V.chainplate];
  return [[chain, low], [low, high], [high, mastAt(M.hounds)], [low, mastAt(M.spreaders[1] - 0.05)], [[s * 0.98, 0.78, V.chainplate + 0.04], mastAt(M.spreaders[0] - 0.05)], [mastAt(M.spreaders[0]), low], [mastAt(M.spreaders[1]), high]];
}
function crossings(g, lines) {
  const i = g.index.array;
  let n = 0;
  for (const [from, to] of lines) {
    const a = new THREE.Vector3(...from);
    const d = new THREE.Vector3(...to).sub(a);
    const length = d.length();
    const ray = new THREE.Ray(a, d.normalize());
    for (let k = 0; k < i.length; k += 3) {
      const hit = ray.intersectTriangle(point(g, i[k]), point(g, i[k + 1]), point(g, i[k + 2]), false, new THREE.Vector3());
      if (hit && hit.distanceTo(a) < length - 0.03) { n++; break; }
    }
  }
  return n;
}

test('pleine surface : aucune pièce du ris n’est dessinée', () => {
  const s = new Sails();
  s.update(boat({}), 0);
  assert.equal(s.gear.group.visible, false);
});

test('la têtière descend exactement comme la drisse, et la voile prend la surface du ris', () => {
  const s = new Sails();
  s.update(boat({}), 0);
  const top = head(s);
  for (const reef of Object.values(STATES)) {
    s.update(boat(reef), 0);
    assert.ok(Math.abs(top.distanceTo(head(s)) - (reef.drop ?? 0)) < 0.004, `descente de ${reef.drop}`);
  }
  s.update(boat(REEFED), 0);
  assert.ok(Math.abs(area(s.main.geometry) - 16.6) < 0.85, `surface ${area(s.main.geometry)}`);
});

test('une voile mal tenue se voit : poches au guindant, chute ouverte, toile qui bat', () => {
  const s = new Sails();
  const luffLine = () => Array.from({ length: 29 }, (_, i) => at(s, i / 28));
  const scallop = () => { const p = luffLine(); let m = 0; for (let i = 1; i < 28; i++) m = Math.max(m, p[i].distanceTo(p[i - 1].clone().lerp(p[i + 1], 0.5))); return m; };
  const opening = () => { const a = at(s, 0.75); const b = at(s, 0.75, COLS); return Math.atan2(Math.abs(b.x - a.x), b.z - a.z); };
  s.update(boat(REEFED), 0);
  const [tight, closed] = [scallop(), opening()];
  s.update(boat(STATES['mi-course']), 0);
  assert.ok(tight < 0.01 && scallop() > 0.1, `poches ${scallop()}`);
  assert.ok(opening() > closed + 8 * DEG);
  const beat = (luff) => { const b = boat(STATES['mi-course'], 1, 10, luff); s.update(b, 0); const p = at(s, 0.5, COLS); s.update(b, 0.08); return p.distanceTo(at(s, 0.5, COLS)); };
  assert.ok(beat(0.7) > 0.05 && beat(0) === 0, 'elle ne bat que si la physique le dit');
});

test('œillets et bosse suivent la drisse et la bosse', () => {
  const s = new Sails();
  s.update(boat(STATES['amure crochée']), 0);
  const high = s.gear.clew.position.y;
  const hook = s.gear.hook.position;
  assert.ok(s.gear.tack.position.distanceTo(hook) < 0.12, "l'œillet est au crochet");
  s.update(boat(REEFED), 0);
  assert.ok(high - s.gear.clew.position.y > 0.9, 'la bosse descend la chute');
  assert.ok(s.gear.clew.position.y - (V.mast.foot + V.boom.height - V.boom.drop) < 0.12, 'œillet sur la bôme');
});

/** Prise de ris interrompue deux fois, puis annulée : suite réelle des états, sans naviguer. */
function* sequence(dt) {
  const r = createReef();
  const c = createControls();
  const trim = { mainSheet: 0.2, vang: 0 };
  const go = function* (goal, until) {
    for (let i = 0; i < 60 / dt && !until(r); i++) {
      const step = nextStep(r, goal);
      Object.assign(c, { reefEase: 1, mate: step === 'return' || step === 'ease' ? 0 : 1, halyard: r.drop, reefLine: r.line, tackHook: +r.hooked });
      if (step === 'lower') c.halyard = R.height + R.hookSlack;
      if (step === 'hook') c.tackHook = 1;
      if (step === 'tighten') c.halyard = R.height;
      if (step === 'pull') c.reefLine = R.height;
      if (step === 'release') c.reefLine = 0;
      if (step === 'unhook') c.tackHook = 0;
      if (step === 'hoist') c.halyard = 0;
      stepReef(r, c, dt, trim);
      yield r;
    }
  };
  const rest = function* () { for (let i = 0; i < 5 / dt; i++) { stepReef(r, { ...c, reefEase: 0, mate: 0, halyard: r.drop, reefLine: r.line, tackHook: +r.hooked }, dt, trim); yield r; } };
  yield* go('take', (x) => x.drop > 0.5);
  yield* rest();
  yield* go('take', (x) => x.hooked);
  yield* rest();
  yield* go('take', (x) => x.line > 0.7);
  yield* go('shake', (x) => x.drop === 0 && !x.hooked);
}

test('aucun saut visuel, interruption et annulation comprises : pas divisé par deux, déplacements divisés par deux', () => {
  const most = (dt) => {
    const s = new Sails();
    const b = boat({});
    const max = { voile: 0, toile: 0, pieces: 0 };
    let last = null;
    for (const r of sequence(dt)) {
      Object.assign(b.reef, r);
      s.update(b, 0);
      const sail = [];
      for (let k = 0; k <= 14; k++) for (let j = 0; j <= COLS; j++) sail.push(...at(s, k / 14, j).toArray(), ...at(s, Math.min(1, k / 14 + 1 / 28), j).toArray().map((v) => (s.gear.group.visible ? v : NaN)));
      const { tack, clew, hook, reefLine, halyard, lift } = s.gear;
      const shown = s.gear.group.visible;
      const now = {
        voile: sail,
        toile: shown ? s.gear.bundle.geometry.attributes.position.array.slice() : [],
        // Un anneau d'échelle 1 fait 4 cm : l'échelle se compte en mètres, comme le reste.
        pieces: shown ? [...[tack, clew, hook].flatMap((m) => [...m.position.toArray(), m.scale.x * 0.04]), ...[...reefLine, halyard, lift].flatMap((m) => [...m.position.toArray(), ...m.scale.toArray()])] : [],
      };
      if (last) for (const k of Object.keys(max)) for (let i = 0; i < Math.min(now[k].length, last[k].length); i++) max[k] = Math.max(max[k], Math.abs(now[k][i] - last[k][i]) || 0);
      last = now;
    }
    return max;
  };
  const [a, b] = [most(1 / 30), most(1 / 60)];
  for (const k of Object.keys(a)) {
    assert.ok(b[k] < 0.025, `${k} : ${b[k]} m en une image à 60 Hz`);
    assert.ok(b[k] / a[k] < 0.75, `${k} : ${a[k]} puis ${b[k]}`);
  }
});

test('la toile ferlée apparaît progressivement, à partir de rien', () => {
  const s = new Sails();
  const thick = (drop) => { s.update(boat({ drop, mate: 1 }), 0); const g = s.gear.bundle.geometry; g.computeBoundingBox(); return area(g); };
  let last = 0;
  for (const drop of [0.002, 0.02, 0.1, 0.3, 0.6, 1, 1.3]) { const now = thick(drop); assert.ok(now > last, `à ${drop} m`); last = now; }
  assert.ok(thick(0.002) < 0.06 * last);
});

for (const side of [1, -1]) {
  test(`rien ne traverse le mât ni la bôme, bord ${side > 0 ? 'tribord' : 'bâbord'}, bôme bordée ou débordée`, () => {
    const s = new Sails();
    const top = V.mast.foot + V.boom.height;
    const pivot = new THREE.Vector3(0, top, V.mast.z + 0.06);
    for (const open of [0, 10, 25, 45, 60, 82]) {
      for (const [name, reef] of Object.entries(STATES)) {
        if (!reef.drop) continue;
        const b = boat(reef, side, open);
        s.update(b, 0);
        for (const g of [s.main.geometry, s.gear.bundle.geometry]) {
          assert.equal(crossings(g, [[mastAt(0), mastAt(V.mast.length)]]), 0, `${name}, ${open}° : axe du mât`);
          for (let i = 0; i < g.attributes.position.count; i++) {
            const p = point(g, i);
            const along = (p.x - pivot.x) * Math.sin(b.boom) + (p.z - pivot.z) * Math.cos(b.boom);
            const off = (p.x - pivot.x) * Math.cos(b.boom) - (p.z - pivot.z) * Math.sin(b.boom);
            if (along > 0.05 && along < V.boom.length) assert.ok(Math.hypot(off, p.y - (top - V.boom.drop * (along / V.boom.length))) > 0.045, `${name}, ${open}° : dans la bôme`);
            const m = mastAt((p.y - V.mast.foot) / Math.cos(V.mast.rake));
            assert.ok(Math.hypot(p.x / 0.045, (p.z - m[2]) / 0.073) > 0.98, `${name}, ${open}° : dans le mât`);
          }
        }
      }
    }
  });

  test(`haubans et barres de flèche, bord ${side > 0 ? 'tribord' : 'bâbord'} : libres sous ris jusqu'à 70° de bôme ; au-delà, jamais pire qu'à pleine surface`, () => {
    // Défauts antérieurs au ris, notés dans docs/modele-3d.md : la voile entière traverse les haubans dès 52° de bôme, et la bôme elle-même dès 69°.
    const s = new Sails();
    const lines = rigging(-side);
    for (let open = 0; open <= 82; open += 2) {
      s.update(boat({}, side, open), 0);
      const full = crossings(s.main.geometry, lines);
      if (open <= 48) assert.equal(full, 0, `pleine surface à ${open}°`);
      for (const [name, reef] of Object.entries(STATES)) {
        if (!reef.drop) continue;
        s.update(boat(reef, side, open), 0);
        const n = crossings(s.main.geometry, lines);
        // Sur les 30 premiers centimètres de drisse, la toile quitte peu à peu la position de la pleine surface.
        if (reef.drop < 0.3 ? open <= 48 : open <= 70) assert.equal(n, 0, `${name} à ${open}°`);
        else if (reef.drop >= 0.3) assert.ok(n <= full, `${name} à ${open}° : ${n} contre ${full}`);
        if (open <= 66) assert.equal(crossings(s.gear.bundle.geometry, lines), 0, `${name}, toile ferlée à ${open}°`);
      }
    }
  });
}

test('le dessin ne modifie pas l’état et ne recrée aucune géométrie', () => {
  const s = new Sails();
  const geometries = () => [...[s.whole, s.reefed, s.jib.geometry, ...s.gear.group.children.map((m) => m.geometry)].flatMap((g) => [g, g.attributes.position.array]), ...[s.main, s.jib, ...s.gear.group.children].map((m) => m.material)];
  const before = geometries();
  for (const reef of Object.values(STATES)) {
    const b = boat(reef);
    const kept = JSON.stringify(b);
    s.update(b, 1.5);
    s.update(b, 1.5);
    assert.equal(JSON.stringify(b), kept);
  }
  assert.ok(s.main.geometry === s.reefed || s.main.geometry === s.whole);
  geometries().forEach((g, i) => assert.equal(g, before[i]));
});
