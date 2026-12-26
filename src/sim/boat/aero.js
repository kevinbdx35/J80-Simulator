// Forces du vent. Chaque voile est coupée en trois tranches, chacune avec son vent, son angle et son creux.
import { J80 } from '../../data/j80.js';
import { DEG, clamp, smoothstep, table } from '../util.js';
import { reefedMain } from './reef.js';
import { idealAngle, jibSheeting, shapeJib, shapeMain } from './shape.js';

const { main: M, jib: F, sails: S, windage: W } = J80;
const RHO = 1.225; // air à 15 °C (kg/m³)

const strips = (sail, base, chordAt) => sail.shares.map((share, i) => {
  const z = base + sail.levels[i] * sail.luff;
  return { area: sail.area * share, z, level: sail.levels[i], chord: chordAt(sail.levels[i]), wind: (z / 10) ** S.gradient };
});
const MAIN = strips(M, M.boomHeight, (h) => M.foot * (1 - 0.8 * h));
const SAIL = MAIN.map((s) => ({ ...s })); // la grand-voile du moment, ris compris
const rig = { area: M.area, span: 1 };
const JIB = strips(F, F.tackHeight, (h) => F.foot * (1 - h));
const FULL_LIFT = S.lift[0] + S.lift[1] * 0.13;
const JIB_RAKE = F.x - M.x; // le guindant du foc recule jusqu'au mât

const work = { main: { camber: [0, 0, 0] }, jib: { camber: [0, 0, 0] }, items: Array.from({ length: 6 }, () => ({})), sum: { x: 0, y: 0, k: 0, n: 0 } };

/** Portance et traînée d'une tranche, sans la part induite. Écrit dans `o`. */
function section(o, alpha, camber, draft, sail) {
  const ideal = idealAngle(camber);
  const off = draft - S.draftPosition;
  const top = (S.lift[0] + S.lift[1] * camber) * (1 - 8 * off * off);
  // Voile qui faseye : elle se dégonfle quand l'incidence tombe sous le tiers de l'idéal.
  const full = smoothstep(0, 0.35, alpha / ideal);
  const cl = top * Math.sin((Math.PI / 2) * clamp(alpha / ideal, 0, 1)) * full;
  const cd = sail.baseDrag * (0.7 + 2.5 * camber) + sail.parasitic * cl * cl + 1.6 * off * off + S.flogging * (1 - full);
  // Décrochée, elle n'est plus qu'une plaque face au vent.
  const stall = smoothstep(ideal * 1.12, ideal * 1.12 + S.stallWidth * DEG, alpha);
  o.cl = cl + (S.normalForce * Math.cos(alpha) - cl) * stall;
  o.cd = cd + (S.normalForce * Math.sin(alpha) - cd) * stall;
  o.luff = 1 - full;
  o.stall = stall;
}

/**
 * @param b état du bateau, @param wx,wy vent réel dans le repère du bateau (vecteur vers sa source, à 10 m),
 * @param ug,vg vitesse du bateau sur le fond
 * @returns {x, y, k, n} forces vers l'avant et tribord (N), moments de gîte et de lacet (N·m)
 */
export function sailForces(b, wx, wy, ug, vg) {
  const { main, jib, items, sum } = work;
  const cosHeel = Math.cos(b.heel);
  const sinHeel = Math.sin(b.heel);
  shapeMain(b.trim, b.aws, main, b.reef);
  const reefing = b.reef.drop > 0;
  if (reefing) reefedMain(b.reef.drop, MAIN, SAIL, rig);
  const mainArea = reefing ? rig.area : M.area;
  const height = reefing ? S.effectiveHeight * rig.span : S.effectiveHeight;
  shapeJib(b.trim, b.aws, jib);
  const jibOpen = jibSheeting(b.trim);
  const lee = -b.boom * b.side; // ouverture de la bôme sous le vent
  const mainLoad = clamp(1 + lee / 0.25, 0, 1); // bôme en train de passer : la voile ne porte pas
  const jibLoad = clamp((b.jibSide * b.side - 0.2) / 0.8, 0, 1);

  let area = 0;
  let lift = 0;
  let most = 0; // portance disponible, voiles creuses et bien réglées
  for (let i = 0; i < 6; i++) {
    const isJib = i > 2;
    const j = i % 3;
    const st = isJib ? JIB[j] : reefing ? SAIL[j] : MAIN[j];
    const o = items[i];
    const angle = isJib ? jibOpen + jib.twist * st.level : lee + main.twist * st.level;
    const c = st.chord * (isJib ? F.center : M.center);
    const luffX = isJib ? F.x - JIB_RAKE * st.level : M.x;
    o.px = luffX - Math.cos(angle) * c;
    o.py = -b.side * Math.sin(angle) * c;
    o.st = st;
    // Vent apparent de la tranche : gradient, vitesse du bateau, lacet et roulis compris.
    o.ax = wx * st.wind + ug;
    o.ay = (wy * st.wind + vg + b.r * o.px) * cosHeel + b.p * st.z;
    const v2 = o.ax * o.ax + o.ay * o.ay;
    o.speed = Math.sqrt(v2);
    let beta = Math.atan2(o.ay, o.ax) * b.side;
    if (beta < -Math.PI / 2) beta += 2 * Math.PI; // sur la fausse panne
    const near = 1 - smoothstep(60 * DEG, 100 * DEG, beta); // les deux voiles ne s'influencent qu'aux allures serrées
    const shift = (isJib ? S.upwash * mainLoad : -S.downwash * jibLoad) * near * DEG;
    section(o, clamp(beta + shift - angle, 0, Math.PI), isJib ? jib.camber[j] : main.camber[j], isJib ? jib.draft : main.draft, isJib ? F : M);
    if (!isJib && main.slack > 0) { // toile mal tenue : elle bat, porte moins et freine
      o.cl *= 1 - main.slack;
      o.cd = o.cd * (1 - 0.5 * main.slack) + S.flogging * main.slack;
      o.luff = Math.max(o.luff, main.slack);
    }
    const load = isJib ? jibLoad * table(F.blanket, beta / DEG) : mainLoad;
    o.cl *= load;
    o.cd = o.cd * load + (1 - load) * (isJib && jibLoad === 1 ? 0.02 : 0.08);
    o.q = 0.5 * RHO * v2;
    area += st.area * o.q;
    lift += st.area * o.q * o.cl;
    most += st.area * o.q * load * FULL_LIFT;
  }
  // Traînée induite : le gréement entier se comporte comme une seule aile.
  const mean = area > 0 ? lift / area : 0;
  const induced = (mean * (mainArea + F.area)) / (Math.PI * height ** 2);

  // Hors du près, la portance n'est plus la mesure de la puissance : la correction s'efface.
  const close = 1 - smoothstep(60 * DEG, 100 * DEG, Math.abs(b.awa));
  const depower = 1 + (table(S.depowerDrag, most > 0 ? lift / most : 1) - 1) * close;

  sum.x = sum.y = sum.k = sum.n = 0;
  for (const o of items) {
    if (o.speed < 1e-3) continue;
    const L = (o.q * o.st.area * o.cl * b.side) / o.speed;
    const D = (o.q * o.st.area * (o.cd + o.cl * induced) * depower) / o.speed;
    const fx = L * o.ay - D * o.ax;
    const fn = -L * o.ax - D * o.ay; // perpendiculaire au mât
    const fy = fn * cosHeel;
    sum.x += fx;
    sum.y += fy;
    sum.k += fn * o.st.z;
    sum.n += o.px * fy - (o.py * cosHeel + o.st.z * sinHeel) * fx;
  }

  // Prise au vent de la coque, du mât et de l'équipage.
  const ax = wx * 0.84 + ug;
  const ay = wy * 0.84 + vg;
  const drag = 0.5 * RHO * Math.hypot(ax, ay);
  sum.x -= drag * W.front * ax;
  sum.y -= drag * W.side * ay;
  sum.k -= drag * W.side * ay * W.height;

  const report = (out, from, shape) => {
    out.luff = (items[from].luff + items[from + 1].luff + items[from + 2].luff) / 3;
    out.stall = (items[from].stall + items[from + 1].stall + items[from + 2].stall) / 3;
    out.twist = shape.twist;
  };
  report(b.main, 0, main);
  report(b.jib, 3, jib);
  b.main.boom = lee;
  b.jib.load = jibLoad;
  return sum;
}
