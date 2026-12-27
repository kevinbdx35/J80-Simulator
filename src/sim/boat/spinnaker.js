// Forces du spi asymétrique établi. Calcul pur ; la seule mémoire est l'état du spi (écoute, remplissage), avancé par `stepSpi`.
// La gîte n'entre ici que par la géométrie : vent perpendiculaire au mât et bras de levier.
import { SPI } from '../../data/spinnaker.js';
import { DEG, approach, clamp, damp, smoothstep, table } from '../util.js';

const RHO = 1.225;

/** Longueur d'écoute (m) où le guindant commence à battre, selon l'angle du vent apparent (°). */
export function curlLength(beta, P = SPI) {
  const [first, last] = [P.curl[0], P.curl.at(-1)];
  if (beta < first[0]) return first[1] + P.curlSlope[0] * (beta - first[0]);
  if (beta > last[0]) return last[1] + P.curlSlope[1] * (beta - last[0]);
  return table(P.curl, beta);
}

/** Part de la force latérale ORC retenue, selon l'angle du vent apparent (°). */
export const sideScale = (beta, P = SPI) => P.sideScale[0] + (P.sideScale[1] - P.sideScale[0]) * smoothstep(P.sideAngles[0], P.sideAngles[1], beta);

/** Part de la poussée ORC retenue, selon l'angle du vent apparent (°). Indépendante du facteur latéral. */
export const driveScale = (beta, P = SPI) => P.driveScale[0] + (P.driveScale[1] - P.driveScale[0]) * smoothstep(P.driveAngles[0], P.driveAngles[1], beta);

/** Part de la voile encore gonflée quand l'écoute est choquée de `delta` m : jamais moins que `beyond[2]`. */
export const fillTarget = (delta, P = SPI) => (P.beyond ? 1 - (1 - P.beyond[2]) * smoothstep(P.beyond[0], P.beyond[1], delta) : 1);

/**
 * Part de la voile que le vent peut gonfler, selon l'angle signé du vent apparent vu du bord où le spi est réglé (°) :
 * 1 aux allures normales, 0 à contre. Au-delà de 180°, le vent est passé derrière.
 */
export function openTo(angle, P = SPI) {
  const a = angle < -90 ? angle + 360 : angle;
  return smoothstep(P.luffed[0], P.luffed[1], a) * (1 - smoothstep(P.byLee[0], P.byLee[1], a));
}

/**
 * Coefficients rapportés à la surface du spi : x vers l'avant, y sous le vent (perpendiculaire au mât), z vers la tête de mât.
 * @param beta angle du vent apparent, de 0 à 180°, @param delta écoute choquée depuis le début du faseyement (m)
 * @param induced traînée induite par unité de portance (voilure entière)
 */
export function coefficients(beta, delta, induced, fill = 1, P = SPI, o = {}) {
  const cl = table(P.lift, beta);
  const cd = table(P.drag, beta) + P.viscous * cl * cl + Math.max(0, induced) * cl;
  const s = Math.sin(beta * DEG);
  const c = Math.cos(beta * DEG);
  const side = table(P.sheetSide, delta);
  const loose = P.flogging * (1 - fill);
  const push = cl * s - cd * c; // le facteur ne réduit que la poussée : quand le spi freine, il freine entièrement
  o.x = fill * table(P.sheetDrive, delta) * (push > 0 ? driveScale(beta, P) : 1) * push - loose * c;
  o.y = fill * side * sideScale(beta, P) * (cl * c + cd * s) + loose * s;
  o.z = fill * side * table(P.vertical, beta); // suit la force latérale : estimé
  return o;
}

/** Spi au sac, prêt à être hissé. */
export const packedSpi = (beta, params, set) => Object.assign(createSpi(beta, params, set), { on: 0, tack: 0, hoist: 0, furl: 0, hold: 0, fill: 0, eased: true, sheet: params.sheetRange[1] });

/** Spi établi, écoute au meilleur réglage pour l'angle apparent `beta` (°). `params` : valeurs d'essai. `set` : bord du vent pour lequel il est réglé ; il n'en change pas, l'empannage du spi est hors sujet.
 * Rendu entièrement hissé, foc roulé ; `spi-rig.js` décrit les champs du gréement. */
export function createSpi(beta = 90, params = SPI, set = 1) {
  const sheet = curlLength(beta, params) + params.best;
  return { params, set, near: 0, was: 0, to: 0, led: false, wait: false, slack: 0, passed: null, on: 1, tack: 1, hoist: 1, furl: 1, gather: 0, eased: false, hold: 1, height: params.height, ahead: params.ahead, open: 1, sheet, order: sheet, fill: 1, beta, delta: params.best, speed: 0, q: 0, cl: 0, x: 0, y: 0, z: 0, heelMoment: 0, yawMoment: 0 };
}

/** Ce que la place du point d'écoute laisse de gonflement : tout à son poste, rien près de l'étai, où il ne tient plus le spi. */
const heldBy = (near, P) => 1 - smoothstep(P.clewEmpty[0], P.clewEmpty[1], near);

/** Avance l'écoute vers `aim` (m), puis le remplissage. */
export function stepSpi(spi, dt, aim = spi.order) {
  const P = spi.params;
  spi.sheet = approach(spi.sheet, aim, (aim > spi.sheet ? P.sheetOut : P.sheetIn) * dt);
  const want = spi.open * fillTarget(spi.sheet - curlLength(spi.beta, P), P) * spi.hold * heldBy(spi.near, P);
  // Empannage commandé, spi encore du bord à quitter : il se vide du chemin que fait le point d'écoute, ni plus ni moins. Arrêté, il ne change pas.
  // Un spi trop plein pour cette place, passage commencé à la barre seule, se vide d'abord selon le vent : aucun saut.
  const leaving = P.byClew && spi.led && spi.near > 0 && spi.to !== spi.set;
  if (leaving && spi.fill <= heldBy(spi.was, P)) spi.fill = Math.min(spi.fill, heldBy(spi.near, P));
  else spi.fill = damp(spi.fill, want, Math.max(spi.speed, 0.3) / ((spi.near > 0 && want < spi.fill ? P.emptyTime : P.fillTime) * Math.sqrt(P.area)), dt);
  return spi;
}

/** Vent du spi, à la hauteur de son centre de poussée. Mêmes conventions que `sailForces`. */
export function spiWind(b, wx, wy, ug, vg, gradient) {
  const { spi } = b;
  const P = spi.params;
  const g = (spi.height / 10) ** gradient;
  const ax = wx * g + ug;
  const ay = (wy * g + vg + b.r * spi.ahead) * Math.cos(b.heel) + b.p * spi.height;
  spi.speed = Math.hypot(ax, ay);
  spi.q = 0.5 * RHO * spi.speed * spi.speed;
  const angle = Math.atan2(ay * spi.set, ax) / DEG;
  spi.beta = Math.abs(angle);
  spi.lee = angle < 0 ? -spi.set : spi.set; // vent passé de l'autre côté : la force latérale s'inverse
  spi.open = openTo(angle, P);
  spi.cl = table(P.lift, spi.beta) * spi.fill;
  spi.delta = spi.sheet - curlLength(spi.beta, P);
}

const work = {};
/** Ajoute à `sum` les forces (N) et moments (N·m) du spi, dans le repère du bateau. À appeler après `spiWind`. */
export function addSpi(b, induced, sum) {
  const { spi } = b;
  const P = spi.params;
  const k = coefficients(spi.beta, spi.delta, induced, spi.fill, P, work);
  const f = spi.q * P.area * spi.on;
  const cosHeel = Math.cos(b.heel);
  const sinHeel = Math.sin(b.heel);
  const x = f * k.x;
  const y = -spi.lee * f * k.y; // positif vers tribord, perpendiculaire au mât
  const z = f * k.z;
  const py = -spi.set * P.leeward * (1 - spi.near); // il suit le point d'écoute : dans l'axe à l'étai
  const level = y * cosHeel + z * sinHeel; // part horizontale
  spi.x = x; spi.y = y; spi.z = z;
  spi.heelMoment = y * spi.height - z * py;
  spi.yawMoment = spi.ahead * level - (py * cosHeel + spi.height * sinHeel) * x;
  sum.x += x;
  sum.y += level;
  sum.k += spi.heelMoment;
  sum.n += spi.yawMoment;
}
