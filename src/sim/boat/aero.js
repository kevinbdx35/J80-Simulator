// Forces du vent. Chaque voile est coupée en trois tranches, chacune avec son vent, son angle et son creux.
import { J80 } from '../../data/j80.js';
import { DEG, clamp, smoothstep, table } from '../util.js';
import { reefedMain } from './reef.js';
import { idealAngle, jibSheeting, shapeJib, shapeMain } from './shape.js';
import { addSpi, spiWind } from './spinnaker.js';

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
const EDGE = S.edgeWidth * DEG;
const JIB_RAKE = F.x - M.x; // le guindant du foc recule jusqu'au mât

const work = { main: { camber: [0, 0, 0] }, jib: { camber: [0, 0, 0] }, items: Array.from({ length: 6 }, () => ({})), sum: { x: 0, y: 0, k: 0, n: 0 } };

/** Angle du vent vu du bord `side`, de -90° à 270° : au-delà de 180°, le vent a passé l'arrière. */
const windAngle = (ay, ax, side) => {
  const beta = Math.atan2(ay, ax) * side;
  return beta < -Math.PI / 2 ? beta + 2 * Math.PI : beta;
};

/**
 * Face de la grand-voile que le vent gonfle : 1 la face au vent du bord actuel, -1 l'autre.
 * Elle change quand le vent longe la bôme depuis la chute, là où la force s'annule.
 */
function filledFace(alpha) {
  const past = Math.PI - alpha;
  return Math.abs(past) >= EDGE ? Math.sign(past) : Math.sign(past) * smoothstep(0, EDGE, Math.abs(past));
}

/**
 * Portance et traînée d'une tranche, sans la part induite. Écrit dans `o`.
 * `incidence` de 0 à 360° : au-delà de 180°, le vent frappe l'autre face et la force s'inverse.
 */
function section(o, incidence, camber, draft, sail) {
  const back = incidence > Math.PI;
  const alpha = back ? 2 * Math.PI - incidence : incidence;
  const ideal = idealAngle(camber);
  const off = draft - S.draftPosition;
  const top = (S.lift[0] + S.lift[1] * camber) * (1 - 8 * off * off);
  // Voile qui faseye : elle se dégonfle quand l'incidence tombe sous le tiers de l'idéal.
  const full = smoothstep(0, 0.35, alpha / ideal);
  const cl = top * Math.sin((Math.PI / 2) * clamp(alpha / ideal, 0, 1)) * full;
  const cd = sail.baseDrag * (0.7 + 2.5 * camber) + sail.parasitic * cl * cl + 1.6 * off * off + S.flogging * (1 - full);
  // Décrochée, elle n'est plus qu'une plaque face au vent. Dans le lit du vent, elle ne fait plus que battre.
  const edge = 1 - smoothstep(Math.PI - EDGE, Math.PI, alpha);
  const stall = smoothstep(ideal * 1.12, ideal * 1.12 + S.stallWidth * DEG, alpha);
  o.cl = cl + (S.normalForce * Math.cos(alpha) * edge - cl) * stall;
  o.cd = cd + (S.normalForce * Math.sin(alpha) * edge + (sail.baseDrag + S.flogging) * (1 - edge) - cd) * stall;
  if (back) o.cl = -o.cl;
  o.luff = Math.max(1 - full, 1 - edge);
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
  const incidence = windAngle(Math.sin(b.awa), Math.cos(b.awa), b.side) - lee; // du vent sur la bôme
  const face = filledFace(incidence);
  // Vent de l'avant, bôme au vent de l'axe : la voile porte mal. Vent de l'arrière, elle reste pleine où qu'elle soit.
  const windward = clamp(1 + lee / 0.25, 0, 1);
  const mainLoad = windward + (1 - windward) * smoothstep(60 * DEG, 100 * DEG, incidence);
  // Le foc travaille là où il est, pas là où il devrait être : il se vide puis se regonfle en passant.
  const jibSide = b.jibSide < 0 ? -1 : 1;
  const across = Math.abs(b.jibSide);
  const jibLoad = clamp((across - 0.2) / 0.8, 0, 1);
  const { spi } = b;
  const furl = spi ? spi.furl : 0; // part du foc roulée
  const count = furl === 1 ? 3 : 6;
  const ahead = spi ? Math.max(jibLoad * (1 - furl), spi.params.mainShift * spi.on * spi.hold) : jibLoad; // voile d'avant qui dévie le vent de la grand-voile

  let push = 0; // moment du vent sur la bôme (N·m) : positif, il l'ouvre ; négatif, il la ramène
  let area = 0;
  let lift = 0;
  let most = 0; // portance disponible, voiles creuses et bien réglées
  for (let i = 0; i < count; i++) {
    const isJib = i > 2;
    const j = i % 3;
    const st = isJib ? JIB[j] : reefing ? SAIL[j] : MAIN[j];
    const o = items[i];
    const side = isJib ? jibSide : b.side;
    const angle = isJib ? (jibOpen + jib.twist * st.level) * across : lee + main.twist * st.level * face;
    const c = st.chord * (isJib ? F.center : M.center);
    const luffX = isJib ? F.x - JIB_RAKE * st.level : M.x;
    o.px = luffX - Math.cos(angle) * c;
    o.py = -side * Math.sin(angle) * c;
    o.st = st;
    o.area = isJib ? st.area * (1 - furl) : st.area; // toile déployée
    // Vent apparent de la tranche : gradient, vitesse du bateau, lacet et roulis compris.
    o.ax = wx * st.wind + ug;
    o.ay = (wy * st.wind + vg + b.r * o.px) * cosHeel + b.p * st.z;
    const v2 = o.ax * o.ax + o.ay * o.ay;
    o.speed = Math.sqrt(v2);
    const wind = windAngle(o.ay, o.ax, side);
    const beta = wind > Math.PI ? 2 * Math.PI - wind : wind;
    const near = 1 - smoothstep(60 * DEG, 100 * DEG, beta); // les deux voiles ne s'influencent qu'aux allures serrées
    const shift = (isJib ? S.upwash * mainLoad : -S.downwash * ahead) * near * DEG;
    const alpha = clamp(wind + shift - angle, 0, 2 * Math.PI);
    section(o, alpha, isJib ? jib.camber[j] : main.camber[j], isJib ? jib.draft : main.draft, isJib ? F : M);
    if (!isJib && main.slack > 0) { // toile mal tenue : elle bat, porte moins et freine
      o.cl *= 1 - main.slack;
      o.cd = o.cd * (1 - 0.5 * main.slack) + S.flogging * main.slack;
      o.luff = Math.max(o.luff, main.slack);
    }
    // Une voile vide se moque du côté où est la bôme : seule celle qui porte y perd.
    const load = isJib ? jibLoad * table(F.blanket, wind / DEG) : mainLoad + (1 - mainLoad) * o.luff;
    o.cl *= load;
    o.cd = o.cd * load + (1 - load) * (isJib ? 0.02 + 0.06 * (1 - jibLoad) : 0.08);
    if (side !== b.side) o.cl = -o.cl; // tout est compté depuis le bord du bateau
    o.q = 0.5 * RHO * v2;
    if (!isJib) push += o.q * st.area * c * (o.cl * Math.cos(alpha) + o.cd * Math.sin(alpha));
    area += o.area * o.q;
    lift += o.area * o.q * o.cl;
    most += o.area * o.q * load * FULL_LIFT;
  }
  // Traînée induite : le gréement entier se comporte comme une seule aile.
  const front = spi ? F.area * (1 - furl) + spi.params.area * spi.on : F.area;
  let whole = lift; // spi compris ; `lift` reste celle des voiles plates, pour la dépuissance
  if (spi) {
    spiWind(b, wx, wy, ug, vg, S.gradient);
    area += spi.q * spi.params.area * spi.on;
    whole += spi.q * spi.params.area * spi.on * spi.cl;
  }
  const mean = area > 0 ? whole / area : 0;
  const induced = (mean * (mainArea + front)) / (Math.PI * height ** 2);

  // Hors du près, la portance n'est plus la mesure de la puissance : la correction s'efface.
  const close = 1 - smoothstep(60 * DEG, 100 * DEG, Math.abs(b.awa));
  const depower = 1 + (table(S.depowerDrag, most > 0 ? lift / most : 1) - 1) * close;

  sum.x = sum.y = sum.k = sum.n = 0;
  for (let i = 0; i < count; i++) {
    const o = items[i];
    if (o.speed < 1e-3) continue;
    const L = (o.q * o.area * o.cl * b.side) / o.speed;
    const D = (o.q * o.area * (o.cd + o.cl * induced) * depower) / o.speed;
    const fx = L * o.ay - D * o.ax;
    const fn = -L * o.ax - D * o.ay; // perpendiculaire au mât
    const fy = fn * cosHeel;
    sum.x += fx;
    sum.y += fy;
    sum.k += fn * o.st.z;
    sum.n += o.px * fy - (o.py * cosHeel + o.st.z * sinHeel) * fx;
  }

  if (spi) addSpi(b, induced, sum);

  // Prise au vent de la coque, du mât et de l'équipage.
  const ax = wx * 0.84 + ug;
  const ay = wy * 0.84 + vg;
  const drag = 0.5 * RHO * Math.hypot(ax, ay);
  sum.x -= drag * W.front * ax;
  sum.y -= drag * W.side * ay;
  sum.k -= drag * W.side * ay * W.height;

  const report = (out, from, shape) => {
    out.luff = (items[from].luff + items[from + 1].luff + items[from + 2].luff) / 3;
    for (let i = 0; i < 3; i++) out.luffs[i] = items[from + i].luff;
    out.stall = (items[from].stall + items[from + 1].stall + items[from + 2].stall) / 3;
    out.twist = shape.twist;
  };
  report(b.main, 0, main);
  if (furl < 1) report(b.jib, 3, jib);
  b.main.boom = lee;
  b.main.push = push;
  b.main.face = b.side * face;
  b.jib.load = jibLoad * (1 - furl);
  return sum;
}
