// Variation d'un pas à l'autre, au changement de bord du spi et ailleurs dans la manœuvre. node tools/spi/gybe-jump.mjs <vent>
import { gybe } from './gybe.mjs';
const tws = +process.argv[2]; const K = ['x', 'y', 'heelMoment', 'yawMoment'];
for (const n of [60, 120, 240, 480]) {
  let prev = null; let set = 1; let flip = null; let before = null; let after = null; const max = {}; const full = {}; let side = 1; let atMain = null;
  const r = gybe({ tws, draw: 1, dt: 1 / n, limit: 60, act: (s) => {
    const p = s.boat.spi; const now = Object.fromEntries(K.map((k) => [k, p[k]]));
    if (prev) { const d = Object.fromEntries(K.map((k) => [k, Math.abs(now[k] - prev[k])]));
      if (p.set !== set) { flip = d; before = prev; after = now; } else if (s.boat.side !== side) atMain = d; else for (const k of K) max[k] = Math.max(max[k] ?? 0, d[k]); }
    for (const k of K) full[k] = Math.max(full[k] ?? 0, Math.abs(now[k])); prev = now; set = p.set; side = s.boat.side; } });
  const f = (o) => (o ? K.map((k) => o[k].toFixed(1)).join(' / ') : '–');
  console.log(`${tws} nd 1/${n} [avant N, côté N, gîte N·m, lacet N·m] saut au bord ${f(flip)} | avant ${f(before)} après ${f(after)} | plus grand pas ailleurs ${f(max)} | maximum ${f(full)} | passage ${r.tpass?.toFixed(1)} s, gîte max ${r.heel.toFixed(1)}`);
}
