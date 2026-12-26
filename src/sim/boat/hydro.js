// Forces de l'eau : frottement, vagues d'étrave, quille, safran, stabilité.
import { J80 } from '../../data/j80.js';
import { DEG, clamp, smoothstep, table } from '../util.js';

const { hull: H, keel: K, rudder: R, crew: C, reef: REEF } = J80;
export const RHO = 1025; // eau de mer (kg/m³)
export const G = 9.81;
const NU = 1.19e-6; // viscosité de l'eau de mer à 15 °C (m²/s)
export const MASS = H.mass + C.mass;

/** Surface (m²) et centre d'un contour fermé [x, z]. */
export function outline(points) {
  let a = 0; let x = 0; let z = 0;
  points.forEach(([x1, z1], i) => {
    const [x2, z2] = points[(i + 1) % points.length];
    const w = x1 * z2 - x2 * z1;
    a += w / 2;
    x += ((x1 + x2) * w) / 6;
    z += ((z1 + z2) * w) / 6;
  });
  return { area: Math.abs(a), x: x / a, z: z / a };
}

/**
 * Quille fixe : le contour du plan, prolongé dans la coque jusqu'à la flottaison, donne la surface et l'allongement ;
 * la formule de Helmbold en tire la force latérale par radian de dérive (m²/rad).
 */
export function keelPlane(profile) {
  const root = profile[0][0] - profile.at(-1)[0];
  const area = outline(profile).area - root * profile[0][1];
  const span = -Math.min(...profile.map((p) => p[1]));
  const aspect = (2 * span * span) / area; // la surface de l'eau fait miroir
  return { area, span, aspect, slope: (area * 2 * Math.PI * aspect) / (2 + Math.sqrt(4 + aspect * aspect)) };
}
export const KEEL = keelPlane(K.profile);
export const BLADE = outline(R.profile);

// Stabilité. Le certificat donne le bateau entier : pente du redressement à l'origine et angle où il s'annule.
// On en retire l'effet des poids pour isoler celui des formes, puis on pose chaque poids à sa hauteur.
const GM = H.rightingPerDegree / DEG / H.mass;
const GZ2 = GM / (2 - 2 * Math.cos(H.vanishingAngle * DEG));
const GZ1 = GM - 2 * GZ2;
/** Hauteur du centre de gravité du bateau sans sa quille (coque, pont, mât), déduite du total. */
export const UPPER_HEIGHT = (H.mass * H.gravityHeight - K.ballast * K.ballastHeight) / (H.mass - K.ballast);

/**
 * Moment de redressement (N·m), opposé à la gîte : formes de la coque, lest de quille, reste du bateau.
 * `crew` ajoute le poids de l'équipage, placé au-dessus de l'eau ; sa place en largeur est dans `crewMoment`.
 */
export function righting(heel, { ballastHeight = K.ballastHeight, crew = C.mass } = {}) {
  const s = Math.sin(heel);
  const form = H.mass * ((GZ1 + H.gravityHeight) * s + GZ2 * Math.sin(2 * heel));
  const weights = K.ballast * ballastHeight + (H.mass - K.ballast) * UPPER_HEIGHT + crew * C.height;
  return -G * (form - weights * s);
}

/** Au-delà de la table, la résistance continue sur la même pente. */
function residuary(froude) {
  const a = H.residuary.at(-2);
  const b = H.residuary.at(-1);
  return froude > b[0] ? b[1] + ((b[1] - a[1]) * (froude - b[0])) / (b[0] - a[0]) : table(H.residuary, froude);
}

/** Résistance de la carène en eau plate (N, positive), selon la vitesse et la gîte. */
export function hullResistance(speed, heel) {
  const v = Math.abs(speed);
  if (v < 1e-4) return 0;
  const reynolds = Math.max(1e4, (0.85 * v * H.dynamicLength) / NU);
  const friction = (0.066 / (Math.log10(reynolds) - 2.03) ** 2) * H.formFactor * 0.5 * RHO * v * v * H.wetted;
  const wave = residuary(v / Math.sqrt(G * H.dynamicLength)) * MASS * G;
  const over = Math.max(0, Math.abs(heel) / DEG - 30);
  return (friction + wave) * (1 + H.heelDrag * heel * heel) + wave * H.railUnder * over * over;
}

/** Portance d'un plan porteur (coefficient × pente) : linéaire, puis décrochée. `a` en rad. */
export function foil(a, stall) {
  const m = Math.abs(a);
  if (m <= stall) return a;
  const plate = stall * 0.72 * Math.sin(2 * Math.min(m, Math.PI / 2)) / Math.sin(2 * Math.max(stall, 0.6));
  return Math.sign(a) * (stall + (plate - stall) * smoothstep(stall, stall * 1.9, m));
}

const out = { x: 0, y: 0, k: 0, n: 0, resistance: 0, leeway: 0 };

/** @param u,v vitesse du bateau par rapport à l'eau qui l'entoure, vagues comprises */
export function waterForces(b, u, v) {
  const cosHeel = Math.cos(b.heel);
  const way = Math.abs(u);
  const back = u < 0 ? -1 : 1;

  // Quille fixe : le bateau doit glisser un peu de côté (dérive) pour qu'elle oppose sa force à celle des voiles.
  const vk = (v + K.x * b.r) * cosHeel - b.p * K.centerDepth;
  const slip = Math.atan2(vk, way);
  const qk = 0.5 * RHO * (way * way + vk * vk);
  const ck = KEEL.slope * foil(slip, K.stall * DEG);
  const keel = -qk * ck;
  // Au près et peu gîté, quille et safran partagent mal l'effort : la traînée induite augmente.
  const close = 1 - smoothstep(...K.uprightFade, Math.abs(b.drive) / Math.max(Math.abs(b.sideForce), 1));
  const upright = 1 + (table(K.uprightPenalty, Math.abs(b.heel) / DEG) - 1) * close;
  const keelDrag = (upright * qk * ck * ck) / (2 * Math.PI * K.effectiveDraft ** 2);

  // Safran : il sent aussi la rotation du bateau, et prend l'air quand le tableau sort de l'eau.
  const vr = v * R.wash + BLADE.x * b.r;
  const angle = Math.atan2(vr, way) + b.rudder * back;
  const [dry, lost] = R.ventilation;
  const grip = (1 - 0.85 * smoothstep(dry * DEG, lost * DEG, Math.abs(b.heel))) * cosHeel;
  const qr = 0.5 * RHO * (way * way + vr * vr) * BLADE.area * grip;
  const cr = R.liftSlope * foil(angle, R.stall * DEG);
  const rudder = -qr * cr;
  const rudderDrag = qr * (0.13 * cr * cr + 1.1 * Math.sin(angle) ** 2 * smoothstep(R.stall * DEG, R.stall * DEG * 1.9, Math.abs(angle)));

  const [side, cx] = H.crossFlow;
  const push = -0.5 * RHO * side * cx * v * Math.abs(v);
  const hull = hullResistance(u, b.heel);
  out.resistance = hull + keelDrag + rudderDrag;
  out.x = -back * out.resistance;
  out.y = keel * cosHeel + rudder + push;
  out.k = -keel * K.centerDepth + rudder * BLADE.z - H.rollDamping * b.p;
  out.n = K.x * keel * cosHeel + BLADE.x * rudder - (H.yawDamping[0] * way + H.yawDamping[1] * Math.abs(b.r)) * b.r;
  out.n -= H.heelYaw * u * way * Math.sin(b.heel);
  out.leeway = slip;
  return out;
}

/** Moment de l'équipage (N·m, positif vers tribord). `mate` : l'équipier du ris, 0 au rappel, 1 debout au mât. */
export const crewMoment = (side, heel, mate = 0) =>
  C.mass * G * C.arm * clamp(side, -1, 1) * Math.cos(heel)
  - mate * REEF.mateMass * G * (C.arm * clamp(side, -1, 1) * Math.cos(heel) - (REEF.mateHeight - C.height) * Math.sin(heel));
