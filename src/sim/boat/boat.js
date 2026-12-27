// Dynamique du J/80, quillard à quille fixe : avance, dérive, lacet et roulis, sans rendu ni navigateur.
import { J80 } from '../../data/j80.js';
import { SPI } from '../../data/spinnaker.js';
import { DEG, approach, clamp, wrap } from '../util.js';
import { sailForces } from './aero.js';
import { G, MASS, RHO, crewMoment, righting, waterForces } from './hydro.js';
import { cappedAim, sheetAim } from './loose.js';
import { stepReef } from './reef.js';
import { againstShrouds, withoutShrouds } from './rig.js';
import { boomLimit } from './shape.js';
import { stepClew } from './spi-gybe.js';
import { stepRig, workMoment } from './spi-rig.js';
import { stepSpi } from './spinnaker.js';
import { TRIMS } from './state.js';

const { hull: H, rudder: R, crew: C, jib: F, trim: T, sea: S } = J80;
const M_SURGE = MASS * (1 + H.addedMassSurge);
const M_SWAY = MASS * (1 + H.addedMassSway);
const ACROSS = 20 * DEG; // au-delà, le vent est passé pour de bon : sans vent, le roulis seul peut garder un peu d'air dans la voile
const CALM = { heave: 0, ahead: 0, abeam: 0, u: 0, v: 0, energy: 0, head: 0 };
const STILL = { x: 0, z: 0 };

/** Les commandes demandent, l'équipage exécute : aucun réglage n'est instantané. */
function handle(b, c, dt) {
  b.rudder = approach(b.rudder, clamp(c.helm, -1, 1) * R.maxAngle * DEG, R.rate * DEG * dt);
  for (const k of TRIMS) {
    const want = clamp(cappedAim(b, k, c[k]), k === 'traveller' ? -1 : 0, 1);
    b.trim[k] = approach(b.trim[k], want, T.rates[k][want < b.trim[k] ? 0 : 1] * dt); // border est plus lent que choquer
  }
  b.crewSide = approach(b.crewSide, clamp(c.crew, -1, 1) * b.side, C.rate * dt);
  stepReef(b.reef, c, dt, b.trim);
  b.sprit = approach(b.sprit, c.sprit, dt / SPI.spritTime);
  stepRig(b, c.spiWork, dt);
  if (b.spi) stepSpi(b.spi, dt, stepClew(b, dt) ? b.spi.sheet : sheetAim(b));
}

const signed = (f, a) => (a < 0 ? -f(-a) : f(a));

/**
 * Le vent choisit le bord : virement quand il passe l'étrave et que la grand-voile ne porte plus ; empannage quand, passé l'arrière, il pousse la bôme
 * vers l'autre côté. Tant qu'il l'ouvre encore, seul l'équipage peut la ramener.
 */
function swing(b, c, dt, emit) {
  const beta = b.awa * b.side;
  const crossed = beta < 0 && beta > -Math.PI / 2 ? 'tack' : beta < 0 && beta > -Math.PI + 0.14 ? 'gybe' : null;
  // En tournant, le vent n'est pas le même tout le long de la voile : elle ne change de bord qu'une fois vide partout.
  if (crossed && (crossed === 'gybe' ? b.main.push < 0 : beta < -0.03 && (b.main.push <= 0 || beta < -ACROSS))) {
    b.side = -b.side;
    emit?.(crossed, b);
  }
  // La bôme part sous le vent jusqu'à ce que l'écoute la retienne, ou s'aligne dans le vent.
  let flow = b.awa * b.side;
  if (flow < -Math.PI / 2) flow += 2 * Math.PI;
  const hauled = c.haul === 1 && flow > Math.PI;
  const lee = hauled ? 0 : Math.min(boomLimit(b.trim), Math.max(flow, 0));
  const free = approach(signed(withoutShrouds, b.boom), -b.side * lee, (hauled ? T.boomHaul : clamp(0.35 * b.aws, 0.6, 3.5)) * dt);
  b.boom = signed(againstShrouds, free); // près des haubans, elle ralentit et s'arrête contre eux, sans rebond
  b.jibSide = approach(b.jibSide, b.side, (2 / F.crossTime) * dt);
}

/**
 * Avance le bateau d'un pas.
 * @param b état (state.js), @param c commandes
 * @param env {wind: {speed, dir}, current: {x, z}, sea: résultat de Waves.feel} ; courant et mer sont facultatifs
 */
export function stepBoat(b, c, { wind, current = STILL, sea = CALM }, dt, emit = null) {
  const sh = Math.sin(b.heading);
  const ch = Math.cos(b.heading);
  // Vent réel (vers sa source) et courant dans le repère du bateau.
  const wx = wind.speed * Math.cos(wind.dir - b.heading);
  const wy = wind.speed * Math.sin(wind.dir - b.heading);
  const ug = b.u + current.x * sh - current.z * ch;
  const vg = b.v + current.x * ch + current.z * sh;
  b.tws = wind.speed;
  b.twa = wrap(wind.dir - b.heading);
  b.aws = Math.hypot(wx + ug, wy + vg);
  b.awa = Math.atan2(wy + vg, wx + ug);

  handle(b, c, dt);
  swing(b, c, dt, emit);

  const air = sailForces(b, wx, wy, ug, vg);
  const water = waterForces(b, b.u - sea.u, b.v - sea.v);
  // Vagues : la pente fait glisser le bateau, et chaque choc le freine, surtout de face.
  const shock = S.addedResistance * RHO * G * ((H.beam * H.beam) / H.waterline) * sea.head * 2 * clamp(b.u / 2, -1, 1);
  const x = air.x + water.x - MASS * G * sea.ahead - shock;
  const y = air.y + water.y - MASS * G * sea.abeam * S.rollCoupling;
  const k = air.k + water.k + righting(b.heel + S.rollCoupling * Math.atan(sea.abeam)) + crewMoment(b.crewSide, b.heel, b.reef.mate) - workMoment(b, b.crewSide, b.heel);
  const n = air.n + water.n;

  b.u += (x / M_SURGE + (M_SWAY / M_SURGE) * b.v * b.r) * dt;
  b.v += (y / M_SWAY - (M_SURGE / M_SWAY) * b.u * b.r) * dt;
  b.r += (n / H.yawInertia) * dt;
  b.p += (k / H.rollInertia) * dt;
  b.heel += b.p * dt;
  b.heading = wrap(b.heading + b.r * dt);
  const vx = sh * b.u + ch * b.v + current.x;
  const vz = -ch * b.u + sh * b.v + current.z;
  b.x += vx * dt;
  b.z += vz * dt;

  b.drive = air.x;
  b.sideForce = air.y;
  b.heelMoment = air.k;
  b.resistance = water.resistance + shock;
  b.leeway = water.leeway;
  b.heave = sea.heave;
  b.pitch = Math.atan(sea.ahead);
  b.sog = Math.hypot(vx, vz);
  b.cog = Math.atan2(vx, -vz);
}
