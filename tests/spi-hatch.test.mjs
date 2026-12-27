// Spi, foc et trappe avant : ce qui est dessiné pendant le hissage et l'affalage, sans navigateur.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cloth, crossings, drawSpi, spiOut as out } from '../tools/spi/cross.mjs';
import { verified as V } from '../src/render/boat/dimensions.js';
import { SpiView, hatchOpening } from '../src/render/boat/spinnaker.js';
import { BoatView } from '../src/render/boat/view.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG } from '../src/sim/util.js';

const look = (b, time) => Object.keys(crossings(b, time));
const start = (knots, twa, puff = 0) => { const s = new Simulation({ windFrom: 0, knots, puff }); s.boat.heading = s.course = -twa * DEG; s.boat.twa = twa * DEG; return s; };
/** Avance par dixièmes de seconde. */
function sail(s, seconds, each) { for (let i = 0; i < seconds * 10; i++) { for (let k = 0; k < 12; k++) s.step(1 / 120); if (each(i / 10) === false) return i / 10; } return seconds; }
const xs = (k) => { const r = []; for (let i = k; i < cloth.length; i += 3) r.push(cloth[i]); return r; };

for (const [knots, twa] of [[8, 90], [8, 160], [12, 120], [12, -120], [16, 140]]) {
  test(`hissage puis affalage, ${knots} nœuds, ${twa}° : aucune traversée, bout-dehors rentré en dernier`, () => {
    const s = start(knots, twa); const b = s.boat; let seen = 0;
    const each = (t) => { if (!s.spiWork.goal) return false; if (b.sprit < 1 && s.spiWork.goal === 'down') assert.ok(b.spi.hoist === 0 && b.spi.tack === 0); if (out(b)) { seen++; assert.deepEqual(look(b, t), [], `${s.spiWork.act}, ${t} s`); } return true; };
    s.askSpi(true); assert.ok(sail(s, 90, each) < 90); assert.equal(b.spi.hoist, 1);
    sail(s, 8, (t) => { assert.deepEqual(look(b, t), []); });
    s.askSpi(false); assert.ok(sail(s, 90, each) < 90); assert.equal(b.spi, null); assert.equal(b.sprit, 0); assert.ok(seen > 400);
  });
}

test('interrompre, reprendre, annuler, choquer tout : ni traversée, ni saut du dessin', () => {
  const plans = [[true, 9, 'cancel'], [true, 14, 'pause'], [true, 20, 'cancel'], [false, 9, 'pause'], [false, 13, 'cancel'], [false, 18, 'cancel'], [false, 20, 'cancel'], [false, 11, 'loose'], [false, 9, 'cancel', 16]];
  for (const [up, when, what, knots = 12] of plans) {
    const s = start(knots, 120, 0.5); const b = s.boat; if (!up) { s.askSpi(true); sail(s, 60, () => {}); }
    s.askSpi(up); const old = new Float32Array(cloth.length);
    sail(s, 45, (t) => {
      if (t === when) what === 'cancel' ? s.spiWork.cancel() : what === 'pause' ? s.spiWork.pause() : s.loosen(true);
      if (t === when + 5) { s.spiWork.resume(); s.loosen(false); }
      if (!out(b)) return;
      assert.deepEqual(look(b, t), [], `${what} à ${when} s : ${s.spiWork.act}, ${t} s`); old.set(cloth);
      s.step(1 / 120); s.step(1 / 120); if (!out(b)) return;
      drawSpi(b, t + 1 / 60); let far = 0; for (let i = 0; i < old.length; i += 3) far = Math.max(far, Math.hypot(cloth[i] - old[i], cloth[i + 1] - old[i + 1], cloth[i + 2] - old[i + 2]));
      assert.ok(far < 0.25, `${what} à ${when} s : saut de ${far.toFixed(2)} m, ${s.spiWork.act}, ${t} s`);
    });
  }
});

test('affalage : la têtière descend, un tas se forme sur la plage avant, puis se vide par la trappe', () => {
  const s = start(12, 120); const b = s.boat; const H = V.hatch; s.askSpi(true); sail(s, 60, () => {});
  assert.equal(hatchOpening(b), 0); // fermée, spi établi
  s.askSpi(false); let last = Infinity; let most = 0; let through = 0; let final = 0;
  sail(s, 60, (t) => {
    if (!b.spi) return false;
    if (b.spi.tack < 1) assert.ok(!out(b) || hatchOpening(b) === 1, `trappe à ${hatchOpening(b)}, ${s.spiWork.act}`); // ouverte avant que l'amure parte
    if (!out(b) || s.spiWork.act !== 'lower') return true;
    drawSpi(b, t); let top = 0; let heap = 0;
    for (let i = 0; i < cloth.length; i += 3) {
      const [x, y, z] = [cloth[i], cloth[i + 1], cloth[i + 2]]; top = Math.max(top, y);
      if (z > -3.4 && z < -2.2 && y < 1.6) { heap = Math.max(heap, y - 0.94); assert.ok(Math.abs(x) < 0.55); } // toile posée, pas celle qui pend encore plus haut
      if (y < 0.86 && z > -3.5) { through++; assert.ok(Math.abs(x) < H.size / 2 && Math.abs(z - H.z) < H.size / 2, `${x} ${z}`); } // elle ne franchit le pont que dans l'ouverture
    }
    assert.ok(top < last + 0.12, `têtière à ${top}, ${last} avant`); last = top; most = Math.max(most, heap); final = heap; return true;
  });
  assert.ok(most > 0.2, `tas de ${most} m`); assert.ok(final < 0.12 && last < 1.2 && through > 100, `${final} ${last} ${through}`);
  assert.equal(b.spi, null); assert.equal(hatchOpening(b), 0);
});

test('amure : au bout du bout-dehors tant qu’elle est attachée, puis elle s’en éloigne sans y revenir', () => {
  const view = new SpiView(); const tip = view.sprit.position.clone().add(view.reach); // bout du tube dessiné, sorti
  const gap = () => { let d = Infinity; for (let i = 0; i < cloth.length; i += 3) d = Math.min(d, Math.hypot(cloth[i] - tip.x, cloth[i + 1] - tip.y, cloth[i + 2] - tip.z)); return d; };
  for (const undo of [0, 14]) { // affalage entier, puis annulé pendant le ramassage
    const s = start(12, 120); const b = s.boat; let last = 0; let far = 0;
    const each = (t) => {
      if (undo && t === undo && s.spiWork.goal === 'down') s.spiWork.cancel();
      if (!out(b)) return;
      drawSpi(b, t); const d = gap();
      if (b.spi.tack === 1) { assert.equal(b.sprit, 1); assert.ok(d < 0.15, `${d.toFixed(2)} m, ${s.spiWork.act}, drisse ${b.spi.hoist.toFixed(2)}`); }
      if (s.spiWork.act === 'release') assert.ok(d > last - 0.02);
      if (b.spi.tack === 0) far = Math.max(far, d);
      last = d;
    };
    s.askSpi(true); sail(s, 60, each); last = 0; s.askSpi(false); sail(s, 60, each);
    assert.ok(far > 1); assert.equal(b.spi === null, undo === 0);
  }
});

test('trappe : fermée après la rentrée du bout-dehors, sans saut, et fermée pour le bout-dehors seul', () => {
  const s = start(12, 120); const b = s.boat; const view = new BoatView(); const lid = () => { view.update(b, 0, 0); return view.hatch.rotation.x; };
  const closed = lid(); assert.equal(closed, V.hatch.slope); b.sprit = 0.5; assert.equal(lid(), closed); b.sprit = 0;
  let was = closed; let most = closed;
  const each = () => { const now = lid(); assert.ok(Math.abs(now - was) < 0.2, `${now - was}`); if (s.spiWork.goal === 'down' && s.spiWork.act === 'retract') assert.equal(hatchOpening(b), 1); was = now; most = Math.max(most, now); };
  s.askSpi(true); sail(s, 60, each); assert.equal(was, closed); assert.ok(most - closed > 1.7);
  s.askSpi(false); sail(s, 45, each); assert.equal(b.sprit, 0); assert.equal(was, closed);
});
