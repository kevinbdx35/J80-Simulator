// Prise de ris : l'état du gréement, et ce qu'il fait à la voile. Rien ici ne dépend du temps écoulé ni d'un avancement.
//   drop : descente de la têtière sous sa position haute (m)      hooked : œillet de ris croché au vit-de-mulet
//   grip : geste de crochage, 0 à 1, sans effet sur la voile      line : longueur de bosse reprise (m)
//   mate : place de l'équipier, 0 au rappel, 1 au pied du mât     ease : écoute et hale-bas choqués pour la manœuvre, 0 à 1
//   eased : ils le sont vraiment, la drisse peut travailler
import { J80 } from '../../data/j80.js';
import { approach, clamp, smoothstep, table } from '../util.js';

const { main: M, sails: S, reef: R } = J80;
export const createReef = () => ({ drop: 0, hooked: false, grip: 0, line: 0, mate: 0, ease: 0, eased: false });
const FULL = createReef();

/** Mou du guindant (m) : la voile est tenue en bas par son amure, ou par l'œillet une fois croché. */
const luffSlack = (r) => Math.max(0, r.drop - (r.hooked ? R.height : 0));
/** Mou de la chute (m) : seule la bosse reprend ce que la drisse a rendu. */
const leechSlack = (r) => Math.max(0, r.drop - r.line);

/**
 * Tenue de la voile, déduite des mous. Tout vaut zéro à pleine surface.
 * @returns out {luff, leech : 0 tendu, 1 lâche ; seat : la bordure et le cunningham n'agissent plus ;
 *   tension : guindant étarqué sur l'œillet croché, 0 à 1 ; slack : toile qui bat}
 */
export function sailHold(r = FULL, out = {}) {
  out.luff = smoothstep(0, R.luffSlack, luffSlack(r));
  out.leech = smoothstep(0, R.leechSlack, leechSlack(r));
  out.seat = smoothstep(0, R.seatDrop, r.drop);
  out.tension = r.hooked ? 1 - out.luff : 0; // nulle au crochage, qui se fait avec du mou
  out.slack = 1 - (1 - R.flap[0] * out.luff) * (1 - R.flap[1] * out.leech);
  return out;
}

// Toile au-dessus de la bôme selon la descente, en trois tranches de même hauteur, calculée une fois pour toutes.
const N = 200;
const slices = (drop) => [0, 1, 2].map((i) => {
  const span = M.luff - drop;
  let area = 0;
  let moment = 0;
  for (let j = 0; j < N; j++) {
    const k = (i + (j + 0.5) / N) / 3;
    const a = (table(M.girths, (drop + k * span) / M.luff) * span) / (3 * N);
    area += a;
    moment += a * k;
  }
  return { area, level: moment / area };
});
const whole = slices(0);
const cloth = whole.reduce((a, s) => a + s.area, 0);
const ROWS = Array.from({ length: Math.round(R.maxDrop / 0.025) + 1 }, (_, n) => slices(n * 0.025));

/**
 * Remplit `strips` (surface, hauteur, corde, vent) selon la hauteur de drisse.
 * Les parts arrondies du certificat, justes à pleine surface, laissent place à l'intégrale à mesure que la voile descend.
 * @returns {area, span : hauteur utile, rapportée à la pleine surface}
 */
export function reefedMain(drop, full, strips, out) {
  const at = clamp(drop / 0.025, 0, ROWS.length - 1);
  const n = Math.min(Math.floor(at), ROWS.length - 2);
  const f = at - n;
  const luff = M.luff - drop;
  const rounded = Math.max(0, 1 - drop / R.height);
  out.area = 0;
  for (let i = 0; i < 3; i++) {
    const [a, b] = [ROWS[n][i], ROWS[n + 1][i]];
    const s = strips[i];
    s.area = (M.area * (a.area + (b.area - a.area) * f)) / cloth + rounded * (full[i].area - (M.area * whole[i].area) / cloth);
    s.level = a.level + (b.level - a.level) * f + rounded * (full[i].level - whole[i].level);
    s.z = M.boomHeight - R.boomSag * Math.min(1, drop / R.leechSlack) + s.level * luff;
    s.chord = full[i].chord * (s.area / full[i].area) * (M.luff / luff);
    s.wind = (s.z / 10) ** S.gradient;
    out.area += s.area;
  }
  // Envergure du plan de voilure : le foc prend le relais quand la têtière passe sous son étai (VPP : max(P + BAS, IG)).
  out.span = Math.max(luff + R.boomAboveDeck, R.foretriangle) / (M.luff + R.boomAboveDeck);
  return out;
}

/**
 * Écoute et hale-bas demandés pendant la manœuvre. Les commandes du joueur ou de l'aide ne sont pas modifiées :
 * elles sont plafonnées, puis retrouvées telles quelles quand `ease` revient à zéro.
 */
export const easedTrim = (r, key, asked) => {
  const cap = key === 'mainSheet' ? R.easedSheet : key === 'vang' ? 0 : null;
  return cap === null || r.ease === 0 ? asked : asked + (Math.min(asked, cap) - asked) * r.ease;
};

/** @param r état, @param c commandes `mate`, `halyard`, `tackHook`, `reefLine`, `reefEase`, `reefHold`, @param trim réglages atteints. L'équipage exécute les ordres, à la vitesse des bras. Tout ce qui touche au ris se fait au pied du mât. */
export function stepReef(r, c, dt, trim = null) {
  r.ease = approach(r.ease, c.reefEase > 0.5 ? 1 : 0, (c.reefEase > 0.5 ? R.easeOut : R.easeBack) * dt);
  r.eased = r.ease === 1 && trim !== null && trim.mainSheet <= R.easedSheet + 1e-9 && trim.vang <= 1e-9;
  if (c.reefHold > 0.5) return; // l'équipier se tient, drisse et bosse bloquées
  const atMast = r.mate === 1;
  const busy = r.grip > 0 && r.grip < 1; // il finit son geste avant de partir
  if (!busy) r.mate = approach(r.mate, clamp(c.mate, 0, 1), R.walk * dt);
  if (!atMast) return;

  // Crocher et décrocher demandent du mou au guindant : la toile n'est donc pas tendue à cet instant.
  const reachable = r.drop >= R.height + R.hookSlack - 1e-9;
  if (reachable) r.grip = approach(r.grip, c.tackHook > 0.5 ? 1 : 0, R.hookRate * dt);
  else r.grip = r.hooked ? 1 : 0;
  if (r.grip === 1) r.hooked = true;
  if (r.grip === 0) r.hooked = false;
  if (r.grip > 0 && r.grip < 1) return; // les deux mains sont prises

  // Un œillet croché ou une bosse reprise empêchent de hisser plus haut.
  const top = Math.max(r.hooked ? R.height : 0, r.line);
  const drop = clamp(c.halyard, Math.min(top, r.drop), R.maxDrop);
  r.drop = approach(r.drop, drop, (drop > r.drop ? R.lower : R.hoist) * dt);
  const line = clamp(c.reefLine, 0, Math.min(R.height, r.drop));
  r.line = approach(r.line, line, (line > r.line ? R.pull : R.ease) * dt);
}
