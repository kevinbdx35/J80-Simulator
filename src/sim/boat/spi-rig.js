// Gréement du spi : ce qui est vraiment sorti, hissé, tendu, et qui y travaille. Rien ici ne dépend du temps écoulé ni d'un avancement.
//   tack : amure, 0 au sac, 1 au bout du bout-dehors      hoist : têtière, 0 sur le pont, 1 en tête
//   furl : foc, 0 déroulé, 1 roulé                         gather : bordure ramassée par l'équipage, 0 à 1
//   eased : écoute tenue choquée pour la manœuvre          on : surface exposée, en part du spi (déduite)
import { J80 } from '../../data/j80.js';
import { SPI } from '../../data/spinnaker.js';
import { approach, clamp, smoothstep, table } from '../util.js';
import { G } from './hydro.js';

const { crew: C, reef: R } = J80;
export const HANDS = ['front', 'mid', 'aft'];
/** Place de chaque équipier hors barreur : 0 au rappel, 1 à son poste, dans l'axe. */
export const createHands = () => ({ front: 0, mid: 0, aft: 0 });

// Le spi sort du sac par la têtière : ce qui est exposé est le haut de la voile. Largeurs du certificat (0 en tête, mi-hauteur, bordure), lissées par une parabole.
const B = 2 * SPI.foot - 4 * SPI.half;
const A = SPI.foot - B;
const cloth = (h) => (A * h * h) / 2 + (B * h ** 3) / 3;
/** Part de la surface exposée quand la têtière est à la part `h` de sa hauteur. Exacte à 0 et à 1. */
export const exposed = (h) => (h >= 1 ? 1 : h <= 0 ? 0 : cloth(h) / cloth(1));

/** Part de la vitesse à vide qu'il reste à l'équipier quand le cordage tire de `load` N : nulle quand la traction dépasse sa force. */
export const hauling = (load, P = SPI) => clamp(1 - load / P.pull, 0, 1);

/** Tensions (N) de la drisse, de l'amure et de l'écoute : mesures en mer pour la part gonflée, battement pour le reste. */
export function lineLoad(spi, line) {
  const P = spi.params;
  return spi.q * P.area * spi.on * (table(P[line], spi.beta) * spi.fill + P.flogging * (1 - spi.fill));
}

/** Effet du gréement sur la voile : surface, centre de poussée, tenue. À 1 partout, le spi est celui de l'étape B. */
export function settleRig(spi) {
  const P = spi.params;
  const { hoist: h, tack } = spi;
  spi.on = h === 1 ? 1 : exposed(h) * (1 + (P.partial - 1) * (1 - smoothstep(0.8, 1, h)));
  spi.hold = h === 0 ? 0 : smoothstep(P.tackHold[0], P.tackHold[1], tack) * (1 - spi.gather); // sans amure, ou bordure en main, il ne se gonfle pas
  spi.height = h === 1 ? P.height : P.deck + (P.height - P.deck) * h;
  spi.ahead = tack === 1 ? P.ahead : P.ahead - P.tackBack * (1 - tack);
}

/** Exécute le geste demandé. @param work {act, hold, front, mid, aft} ordres de l'équipage, ou null */
export function stepRig(b, work, dt) {
  const { hands, spi } = b;
  for (const k of HANDS) if (!work?.hold) hands[k] = approach(hands[k], work?.[k] ?? 0, dt / SPI.walk[k]);
  if (!spi) return;
  const P = spi.params;
  const act = work?.act;
  if (act === 'tack') spi.tack = approach(spi.tack, 1, (hauling(lineLoad(spi, 'tackLoad'), P) * dt) / P.tackTime);
  else if (act === 'release') spi.tack = approach(spi.tack, 0, dt / (spi.hoist > 0 ? P.letGo : P.tackTime));
  else if (act === 'hoist') spi.hoist = approach(spi.hoist, 1, (hauling(lineLoad(spi, 'halyardLoad'), P) * P.hoistRate * dt) / P.halyard);
  else if (act === 'gather') spi.gather = approach(spi.gather, 1, (hauling(lineLoad(spi, 'sheetLoad'), P) * dt) / P.gatherTime);
  else if (act === 'free') spi.gather = approach(spi.gather, 0, dt / P.letGo);
  else if (act === 'lower') spi.hoist = approach(spi.hoist, 0, (hauling(lineLoad(spi, 'sheetLoad'), P) * P.lowerRate * dt) / P.halyard);
  else if (act === 'furl') spi.furl = approach(spi.furl, 1, dt / P.furlTime);
  else if (act === 'unfurl') spi.furl = approach(spi.furl, 0, dt / P.furlTime);
  if (spi.hoist === 0) spi.gather = 0; // tout est au sac
  settleRig(spi);
}

/** Moment perdu (N·m) quand des équipiers quittent leur place pour l'axe, debout ou accroupis. */
export function workMoment({ hands }, side, heel) {
  const away = hands.front + hands.mid + hands.aft;
  if (away === 0) return 0;
  const rail = C.arm * clamp(side, -1, 1) * Math.cos(heel);
  let k = 0;
  for (const who of HANDS) k += hands[who] * (rail - (SPI.workHeight[who] - C.height) * Math.sin(heel));
  return k * R.mateMass * G;
}
