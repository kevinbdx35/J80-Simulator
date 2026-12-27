// Empannage du spi par l'intérieur. L'état réel est la place du point d'écoute : `near`, 0 à son poste sous le vent, 1 devant l'étai.
// `set` dit de quel bord il est ; il n'en change qu'à l'étai, spi vide et passage ouvert. Aucun minuteur : écoutes, vent et remplissage décident.
import { J80 } from '../../data/j80.js';
import { DEG, approach, clamp, wrap } from '../util.js';
import { Maneuver, steerToWind } from './assist.js';
import { hauling, lineLoad } from './spi-rig.js';
import { curlLength } from './spinnaker.js';

const { reef: R } = J80;
const FRONT = 0.95; // passage fermé : le point d'écoute attend juste avant l'étai

/** Le vent apparent laisse-t-il passer le point d'écoute entre l'étai et le guindant ? */
export const passageOpen = (b) => Math.abs(b.awa) >= b.spi.params.passage * DEG;

/** Le spi est-il en train de changer de bord, ou resté entre les deux ? */
export const shifting = (b) => b.spi !== null && (b.spi.near > 0 || (b.spi.to !== 0 && b.spi.to !== b.spi.set));

/**
 * Écoutes et point d'écoute. `spi.to` : bord demandé, 0 si personne ne demande rien ; `spi.wait` : l'équipage tient tout en place.
 * @returns true si les écoutes sont prises par l'empannage ; sinon l'écoute obéit à `spi.order`, comme d'habitude
 */
export function stepClew(b, dt) {
  const { spi } = b;
  spi.was = spi.near;
  if (!shifting(b)) return false;
  const P = spi.params;
  const home = curlLength(spi.beta, P) + P.best; // longueur d'écoute, point d'écoute à son poste
  const held = () => clamp((spi.sheet - home) / P.clewPath, 0, 1); // ce que l'écoute lui laisse de chemin vers l'étai
  // Chemin que l'écoute ne laisse plus, mais que le point d'écoute n'a pas encore rendu : du mou, à reprendre à la main.
  const slack = () => Math.max(0, spi.near - held());
  if (spi.wait) {
    spi.slack = slack();
    return true;
  }
  if (b.loose || (spi.to !== 0 && spi.to !== spi.set)) {
    // L'ancienne écoute file sans être lâchée ; la nouvelle amène le point d'écoute vers l'étai, pas plus vite.
    spi.sheet = approach(spi.sheet, Math.max(spi.sheet, home + P.clewPath), P.oldSheet * dt);
    const free = passageOpen(b) && spi.to !== spi.set ? 1 : FRONT;
    if (spi.near < free) spi.near = approach(spi.near, Math.min(free, Math.max(spi.near, held())), (P.newSheet * dt) / P.clewPath);
    spi.slack = slack();
    if (spi.near === 1 && spi.fill <= P.empty && passageOpen(b) && spi.to !== 0 && spi.to !== spi.set) {
      spi.set = -spi.set; // même endroit, vu de l'autre bord
      spi.slack = 0;
      spi.passed = { fill: spi.fill, x: spi.x, y: spi.y, z: spi.z, heelMoment: spi.heelMoment, yawMoment: spi.yawMoment };
    }
    return true;
  }
  // Du bon bord : l'écoute de ce bord ramène le point d'écoute à son poste, d'autant moins vite qu'elle tire. Au pire, elle revient à la
  // vitesse de reprise habituelle, celle de l'équipier d'écoute.
  const pull = Math.max(P.newSheet * hauling(lineLoad(spi, 'sheetLoad'), P), P.sheetIn) * dt;
  if (spi.slack > 0) spi.slack = approach(spi.slack, 0, pull / P.clewPath); // d'abord le mou, puis l'écoute
  else spi.sheet = approach(spi.sheet, home, pull);
  spi.near = Math.min(spi.near, held() + spi.slack);
  if (spi.near < 1e-6) spi.near = 0;
  return true;
}

/** L'équipage décide du bord du spi : celui de la manœuvre commandée, sinon celui où la barre a mené le bateau. */
export class SpiShift {
  constructor() {
    this.gybed = false; // la grand-voile a empanné sans que le spi suive
    this.paused = false;
    this.lean = 0;
    this.halt = false; // trop de gîte : ils se tiennent
  }

  /** Changement de bord de la grand-voile, signalé par le bateau. */
  crossed(kind, b) {
    if (b.spi) this.gybed = kind === 'gybe' && b.side !== b.spi.set;
  }

  /** @param to bord demandé par une manœuvre, ou 0 */
  update(b, dt, to = 0) {
    const { spi } = b;
    this.lean = Math.min(Math.max(Math.abs(b.heel), this.lean - R.leanFade * DEG * dt), (R.stopHeel + 5) * DEG);
    this.halt = this.lean > (this.halt ? R.resumeHeel : R.stopHeel) * DEG;
    const angle = Math.abs(b.awa) / DEG;
    const wind = Math.sign(b.awa) || spi.set;
    const ready = spi.hoist === 1 && spi.furl === 1 && spi.tack === 1;
    spi.led = to !== 0;
    if (to) spi.to = to;
    else if (spi.near === 0) {
      const behind = b.side === spi.set && wind !== spi.set && angle >= spi.params.passage && angle <= 175; // le vent est passé derrière
      spi.to = ready && (behind || (this.gybed && b.side !== spi.set)) ? -spi.set : 0;
    } else if (spi.to === 0 || angle < 170) spi.to = wind; // resté entre les deux : il ira du côté sous le vent
    spi.wait = shifting(b) && (this.paused || this.halt);
  }
}

/** Empannage commandé, spi établi. Le barreur attend le spi : plein vent arrière, puis il lofe quand la grand-voile est passée et que le point d'écoute tient de nouveau le spi. */
export class SpiGybe extends Maneuver {
  constructor(b, wind) {
    super(b, wind);
    this.type = 'gybe';
    this.start = b.spi.set; // ancien bord
    this.to = -this.start;
    this.angle = clamp(Math.abs(b.twa), 120 * DEG, 160 * DEG);
    this.target = this.to * this.angle;
    this.paused = false;
  }

  /** Repart vers l'autre bord, depuis l'état présent. */
  cancel() {
    this.to = -this.to;
    this.from = -this.to;
    this.target = this.to * this.angle;
    this.paused = false;
  }

  update(b, c, dt) {
    this.time += dt;
    const { spi } = b;
    const P = spi.params;
    const wide = (side) => clamp((1.6 * wrap(b.awa - side * P.deep * DEG) - 1.7 * b.r) / (J80.rudder.maxAngle * DEG), -P.gybeHelm, P.gybeHelm);
    const windSide = Math.sign(b.awa) || 1;
    c.haul = 0;
    if (this.paused) c.helm = wide(windSide); // il reste presque vent arrière, du bord où il est
    else if (spi.set !== this.to) c.helm = wide(this.start === this.to ? windSide : -this.to); // il abat et attend que le spi soit passé
    else if (spi.near > P.clewEmpty[0] || b.side !== this.to) {
      c.haul = 1; // le spi est passé : la grand-voile traverse, tirée à la main
      c.helm = windSide === this.to && b.side === this.to ? wide(this.to) : this.to * P.gybeHelm;
    } else c.helm = steerToWind(b, this.target);
    this.done = !this.paused && spi.set === this.to && spi.near === 0 && b.side === this.to && Math.abs(wrap(b.twa - this.target)) < 5 * DEG && Math.abs(b.r) < 0.08;
    if (this.done) c.haul = 0;
  }
}
