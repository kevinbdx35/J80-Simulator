// Équipage : ce qu'il voit avec retard, ce qu'il décide et quand il bouge. Les vitesses de manœuvre, elles, sont celles du bateau (boat.js).
import { J80 } from '../../data/j80.js';
import { DEG, clamp, damp } from '../util.js';
import { autoCrew, autoTrim } from './assist.js';
import { Delayed } from './delay.js';
import { cappedAim } from './loose.js';
import { createControls } from './state.js';

const QUICK = ['mainSheet', 'jibSheet', 'traveller']; // toujours une main dessus
const SLOW = ['backstay', 'vang', 'outhaul', 'cunningham', 'jibCar']; // un seul à la fois

export class Crew {
  /** @param level réglages humains (J80.regate), ou null : équipage parfait, réservé aux essais */
  constructor(level = null) {
    this.level = level;
    if (!level) return;
    this.heelSeen = new Delayed(level.heelDelay);
    this.windSeen = new Delayed(level.trimDelay);
    this.lean = null; // gîte moyenne ressentie, positive vers tribord (rad)
    this.place = null; // place visée : -1 bâbord, 1 tribord
    this.moving = false;
    this.last = 0;
    this.crossing = null; // manœuvre commandée qu'il accompagne
    this.want = createControls();
    this.felt = null; // vent et gîte ressentis, moyennés
    this.hauling = {};
    this.busy = null; // réglage lent en cours
    this.lee = 0; // secondes depuis que la grand-voile est restée au vent
  }

  /** Avant de partir, il règle les voiles pour le vent moyen (m/s) : sinon le bateau démarre bordé à plat et se couche. */
  prepare(b, c, wind) {
    if (!this.level) return;
    const ahead = wind * Math.cos(b.twa) + b.u;
    const across = wind * Math.sin(b.twa);
    Object.assign(b, { tws: wind, aws: Math.hypot(ahead, across), awa: Math.atan2(across, ahead) });
    for (let t = 0; t < 8; t += 1 / 60) autoTrim(b, c, 1 / 60);
    for (const k of Object.keys(b.trim)) b.trim[k] = c[k];
  }

  /** Place de l'équipage. @param maneuver virement ou empannage commandé, sinon null */
  hike(b, c, dt, maneuver) {
    const L = this.level;
    if (!L) return autoCrew(b, c);
    const seen = this.heelSeen.see({ heel: b.heel, side: b.side }, dt);
    if (this.place === null) this.settle(b, b.crewSide);
    this.lean = damp(this.lean, seen.heel, 1 / L.heelMemory, dt);
    if (!this.follow(b, maneuver)) this.balance(b, seen.side);
    c.crew = this.place * b.side;
    return undefined;
  }

  /** Il part de la place qu'il occupe, comme si la gîte la justifiait, et la corrige ensuite. */
  settle(b, place) {
    this.place = place;
    this.lean = -b.side * (place * b.side * this.level.heelFull - 1) * DEG;
    this.moving = false;
  }

  /** Manœuvre annoncée : il traverse avec elle, sans attendre de sentir la gîte. @returns true s'il s'en occupe */
  follow(b, m) {
    const L = this.level;
    if (m && m !== this.crossing) {
      this.crossing = m;
      this.held = Math.max(this.place * m.from, 0); // sa place au vent avant de manœuvrer
      this.gone = false;
    } else if (!m && this.crossing) {
      // Fin de manœuvre : il juge de nouveau la gîte, en partant de la place qu'il occupe.
      this.crossing = null;
      this.settle(b, this.place);
    }
    if (!m || m.phase === 'gather') return false;
    if (m.phase === 'recover') {
      this.place = m.from * this.held;
      return true;
    }
    const wind = b.twa * m.from;
    this.gone ||= m.type === 'tack' ? wind < L.tackAt * DEG : wind < 0 || Math.abs(b.boom) < L.gybeBoom * DEG;
    if (!this.gone) return true; // il garde sa place
    this.place = -m.from * (m.type === 'tack' ? this.held : Math.max(this.held, L.gybePlace));
    return true;
  }

  /** Suit la gîte moyenne, pas chaque roulis ; il ne bouge que si l'écart en vaut la peine. */
  balance(b, side) {
    const L = this.level;
    const band = L.heelStep / L.heelFull;
    let share = clamp((-this.lean * side / DEG + 1) / L.heelFull, -0.4, 1);
    if (share > L.fullFrom) share = 1; // presque au rappel : autant y aller ; il n'en revient que sous 1 - band
    const want = share * side;
    if (Math.abs(want - this.place) > band || (share === 1 && this.place !== want)) this.moving = true;
    if (this.moving) {
      this.place = want;
      if (Math.abs(want - this.last) < 1e-3 || Math.abs(want - b.crewSide) < band / 3) this.moving = false;
    }
    this.last = want;
  }

  /** Réglage des voiles. @param ready manœuvre commandée en cours : il est prêt, donc sans délai de réaction */
  trim(b, c, dt, ready = false) {
    const L = this.level;
    if (!L) return autoTrim(b, c, dt);
    const live = { awa: Math.abs(b.awa), tws: b.tws, heel: b.heel };
    const late = this.windSeen.see(live, dt);
    const now = ready ? live : late;
    if (!this.felt) {
      this.felt = { ...now };
      Object.assign(this.want, c);
    }
    const f = this.felt;
    f.awa = damp(f.awa, now.awa, 1 / L.angleMemory, dt);
    f.tws = damp(f.tws, now.tws, 1 / L.windMemory, dt);
    f.heel = now.heel;
    f.main = b.main;
    f.jib = b.jib;
    f.boom = b.boom;
    autoTrim(f, this.want, dt);
    for (const k of QUICK) {
      const gap = this.gap(b, k);
      if (gap > L.sheetStep) this.hauling[k] = true;
      if (this.hauling[k]) c[k] = this.want[k];
      if (gap < L.sheetStep / 4) this.hauling[k] = false;
    }
    if (!this.busy) this.busy = SLOW.find((k) => this.gap(b, k) > L.slowStep) ?? null;
    if (this.busy) {
      c[this.busy] = this.want[this.busy];
      if (this.gap(b, this.busy) < L.slowStep / 4) this.busy = null;
    }
    return undefined;
  }

  /**
   * Sorti de route, le bateau peut finir son tour vent de l'autre côté, bôme encore ouverte : le vent longe la voile depuis la chute
   * et ne la pousse presque plus. Personne ne navigue ainsi : l'équipage tire la bôme, qui passe à sa vitesse normale.
   * @returns 1 s'il tire, sinon 0
   */
  clear(b, dt) {
    const L = this.level;
    if (!L) return 0;
    const past = b.awa * b.side < 0 ? Math.PI - Math.abs(b.awa) : 0; // angle passé l'arrière
    const wrong = past > L.byTheLee[0] * DEG && past < Math.PI / 2 && b.reef.mate === 0; // au mât pour le ris, personne ne peut tirer
    this.lee = wrong ? this.lee + dt : 0;
    return this.lee > L.byTheLee[1] ? 1 : 0;
  }

  /** Écart entre le réglage voulu, plafonné par le ris en cours ou « Choquer tout », et le réglage réel. */
  gap(b, k) {
    return Math.abs(cappedAim(b, k, this.want[k]) - b.trim[k]);
  }

  /** Quelqu'un d'autre règle les voiles : il repartira de ce qu'il trouvera. */
  dropTrim() {
    if (!this.level) return;
    this.felt = null;
    this.lee = 0;
    this.busy = null;
    this.hauling = {};
  }

  /** Le joueur place l'équipage lui-même. */
  dropHike() {
    if (!this.level) return;
    this.place = null;
    this.crossing = null;
  }
}
