// Des réglages à la forme des voiles : ouverture, vrillage, creux et position du creux. Aucun effet direct sur les forces.
import { J80 } from '../../data/j80.js';
import { DEG, clamp, lerp, smoothstep } from '../util.js';
import { sailHold } from './reef.js';

const { main: M, jib: F, trim: T, sails: S, reef: R } = J80;

/** Angle de bôme permis par l'écoute et le chariot (rad, positif sous le vent), avant la butée des haubans (rig.js). */
export function boomLimit(t) {
  const open = T.sheetOpen * DEG * (1 - t.mainSheet) ** 1.6;
  const car = Math.asin((T.travellerThrow * t.traveller) / T.travellerRadius);
  return clamp(open - car, -0.09, T.sheetOpen * DEG);
}

/** Réglage d'écoute qui donne un angle de bôme voulu, chariot inchangé. */
export function sheetFor(angle, traveller) {
  const car = Math.asin((T.travellerThrow * traveller) / T.travellerRadius);
  return 1 - (clamp(angle + car, 0, T.sheetOpen * DEG) / (T.sheetOpen * DEG)) ** (1 / 1.6);
}

/** L'écoute ne tire la chute vers le bas que bôme au-dessus du rail ; ensuite, seul le hale-bas la tient. */
export const leechTension = (t) => Math.max(smoothstep(0.55, 1, t.mainSheet), 0.88 * t.vang);

const hold = {};

/** Remplit `out` : angle de chaque tranche sous le vent de la bôme, creux, recul du creux et toile qui bat. `reef` : état du ris. */
export function shapeMain(t, aws, out, reef) {
  const { luff, leech, seat, tension, slack } = sailHold(reef, hold);
  const outhaul = lerp(t.outhaul, 1, seat); // ris pris, l'œillet plaqué sur la bôme remplace la bordure : bas presque plat
  // La commande de cunningham n'agit plus sous ris ; la drisse étarquée tend le guindant à sa place.
  const cunningham = t.cunningham * (1 - seat) + R.luffTension * tension;
  const { closed, sheet, backstay, cunningham: downhaul } = T.twist;
  out.twist = (closed + sheet * (1 - leechTension(t) * (1 - leech)) + backstay * t.backstay + downhaul * cunningham + R.bagTwist * leech) * DEG;
  const c = M.camber;
  out.camber[0] = lerp(...c.low, clamp(0.85 * outhaul + 0.15 * t.vang, 0, 1));
  out.camber[1] = lerp(...c.mid, clamp(0.8 * t.backstay + 0.1 * outhaul + 0.1 * cunningham, 0, 1));
  out.camber[2] = lerp(...c.top, clamp(0.9 * t.backstay + 0.1 * cunningham, 0, 1));
  for (let i = 0; i < 3; i++) out.camber[i] += R.bagCamber[0] * luff + R.bagCamber[1] * leech;
  // Le vent chasse le creux vers la chute ; le cunningham le ramène vers le mât.
  out.draft = S.draftPosition + S.draftBlown * aws * aws - 0.13 * cunningham + 0.02 * t.backstay + R.bagDraft * luff;
  out.slack = slack;
  return out;
}

export function shapeJib(t, aws, out) {
  const { closed, car, sheet } = T.jibTwist;
  out.twist = (closed + car * t.jibCar + sheet * (1 - t.jibSheet)) * DEG;
  const c = F.camber;
  out.camber[0] = lerp(...c.low, clamp(0.8 * t.jibCar + 0.2 * t.jibSheet, 0, 1));
  // Le pataras raidit l'étai : moins de flèche, foc plus plat.
  out.camber[1] = lerp(...c.mid, t.backstay);
  out.camber[2] = lerp(...c.top, t.backstay);
  out.draft = S.draftPosition + S.draftBlown * aws * aws * (0.75 - 0.45 * t.backstay);
  return out;
}

export const jibSheeting = (t) => lerp(F.sheeting[1], F.sheeting[0], 1 - (1 - t.jibSheet) ** 1.4) * DEG;
export const jibSheetFor = (angle) => 1 - clamp((angle / DEG - F.sheeting[0]) / (F.sheeting[1] - F.sheeting[0]), 0, 1) ** (1 / 1.4);

/** Incidence de portance maximale d'une tranche (rad). */
export const idealAngle = (camber) => (S.idealAngle[0] + S.idealAngle[1] * camber) * DEG;
