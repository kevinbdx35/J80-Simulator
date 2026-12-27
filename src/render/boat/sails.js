// Voiles : la surface suit la forme calculée par le simulateur (ouverture, vrillage, creux), au même réglage.
import * as THREE from 'three';
import { DEG, clamp, lerp } from '../../sim/util.js';
import { J80 } from '../../data/j80.js';
import { shroudPlane } from '../../sim/boat/rig.js';
import { sailHold } from '../../sim/boat/reef.js';
import { jibSheeting, shapeJib, shapeMain } from '../../sim/boat/shape.js';
import { THROUGH, clothMaterial } from './cloth.js';
import { approximate as A, verified as V } from './dimensions.js';
import { mastAt } from './model.js';
import { ReefGear } from './reef-gear.js';

const ROWS = 14;
const POCKET = 4; // sous ris, rangées par poche de guindant : la grille est quatre fois plus fine
const COLS = 10;
/** Haubans et barres de flèche d'un bord tiennent presque dans un plan passant par le mât ; la toile s'y appuie un peu avant. */
const SHROUDS = shroudPlane(J80.rig) - A.clothGap * DEG;

const width = (girths, h) => {
  let i = 1;
  while (i < girths.length - 1 && girths[i][0] < h) i++;
  const [a, b] = [girths[i - 1], girths[i]];
  const p = girths[i - 2] ?? a;
  const q = girths[i + 1] ?? b;
  const d = b[0] - a[0];
  const t = (h - a[0]) / d;
  const m1 = ((b[1] - p[1]) / (b[0] - p[0])) * d;
  const m2 = ((q[1] - a[1]) / (q[0] - a[0])) * d;
  return (2 * t ** 3 - 3 * t * t + 1) * a[1] + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * b[1] + (t ** 3 - t * t) * m2; // chute sans angle
};

/** Ligne de creux de type NACA : maximum `m` à la position `p`. */
const curve = (s, m, p) => (s < p ? (m / (p * p)) * (2 * p * s - s * s) : (m / (1 - p) ** 2) * (1 - 2 * p + 2 * p * s - s * s));

function grid(rows) {
  const index = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < COLS; j++) {
      const a = i * (COLS + 1) + j;
      const c = a + COLS + 1;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((rows + 1) * (COLS + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 9);
  return g;
}

/** @param luffAt h → [x, y, z], @param angle h → ouverture vers tribord (rad), @param lee côté sous le vent, -1 à 1 @param still place la plus sous le vent des battements, au lieu du battement */
function drape(geometry, girths, luffAt, angle, camber, draft, lee, flap, time, drop, boom = null, reef = null, still = false) {
  const p = geometry.attributes.position;
  const rows = p.count / (COLS + 1) - 1;
  let n = 0;
  for (let i = 0; i <= rows; i++) {
    const h = i / rows;
    // Ris : la têtière descend avec la drisse ; à la chute, la toile n'est reprise que par la bosse.
    const [x, y, z] = luffAt(reef ? h * reef.span : h);
    const c = width(girths, reef ? reef.cloth + h * (1 - reef.cloth) : h);
    // Guindant mou : il fait des poches entre les coulisseaux, tous les 0,6 m environ.
    const sag = reef ? 0.13 * reef.loose * Math.sin((Math.PI * i) / POCKET) ** 2 : 0;
    // La bordure suit la bôme, même au-delà des haubans ; la voile les rejoint peu à peu en montant.
    const rest = boom === null ? 0 : lerp(Math.max(SHROUDS, boom + 2 * DEG), SHROUDS, Math.min(1, h / 0.6));
    const a = angle(h);
    const sin = Math.sin(a);
    const cos = Math.cos(a);
    const m = (h < 0.48 ? lerp(camber[0], camber[1], h / 0.48) : lerp(camber[1], camber[2], (h - 0.48) / 0.52)) * lee;
    for (let j = 0; j <= COLS; j++) {
      const s = j / COLS;
      const beat = flap * 0.05 * (still ? lee : Math.sin(time * 19 - s * 7 + h * 5)) * s;
      const out = c * (curve(s, m * (1 - 0.8 * flap), clamp(draft, 0.25, 0.65)) + beat);
      const run = s * c + sag * (1 - s) ** 3;
      let across = sin * run + cos * out;
      let aft = cos * run - sin * out;
      if (boom !== null) { // appui sur les haubans : dessin seulement, la physique l'ignore
        const past = Math.abs(across) * Math.cos(rest) - (aft + 0.08) * Math.sin(rest);
        if (past > 0) {
          across -= Math.sign(across) * past * Math.cos(rest);
          aft += past * Math.sin(rest);
        }
        // Contre le mât, la toile en fait le tour.
        const near = Math.hypot(across / 0.05, (aft + 0.08) / 0.078) || 1;
        if (near < 1) {
          across /= near;
          aft = (aft + 0.08) / near - 0.08;
        }
      }
      p.setXYZ(n++, x + across, y - drop * s * (1 - h), z + aft);
    }
  }
  if (still) return; // jamais affichée
  p.needsUpdate = true;
  geometry.computeVertexNormals();
}

export class Sails {
  constructor() {
    const material = clothMaterial('#f1efe6', 0.75, THROUGH.sail);
    this.main = new THREE.Mesh(grid(ROWS), material);
    this.jib = new THREE.Mesh(grid(ROWS), material);
    this.whole = this.main.geometry;
    this.reefed = grid(ROWS * POCKET);
    this.edge = grid(ROWS); // grand-voile qui faseye : la limite de ses battements, où le spi s'appuie sans trembler
    this.lean = null;
    this.shape = { camber: [0, 0, 0] };
    this.gear = new ReefGear(new THREE.MeshStandardMaterial({ color: '#f1efe6', roughness: 0.75, side: THREE.DoubleSide })); // ferlée, la toile est trop épaisse pour laisser passer le jour
    this.hold = {};
    this.reef = { span: 1, cloth: 0, loose: 0 };
    const foot = V.boom.height + 0.05;
    const luff = mastAt(foot);
    const head = mastAt(foot + V.main.luff);
    this.mainLuff = (h) => [0, lerp(luff[1], head[1], h), lerp(luff[2], head[2], h) + 0.08];
    // Le foc est endraillé sur l'étai, au-dessus du tambour.
    const top = mastAt(V.mast.hounds);
    const stay = Math.hypot(top[1] - V.stay[1], top[2] - V.stay[2]);
    // Le certificat mesure le foc perpendiculairement au guindant ; le dessin le coupe à l'horizontale.
    const slant = stay / (top[1] - V.stay[1]);
    this.jibGirths = V.jib.girths.map(([h, w]) => [h, w * slant]);
    this.jibLuff = (h) => {
      const k = (0.12 + h * V.jib.luff) / stay;
      return [0, lerp(V.stay[1], top[1], k), lerp(V.stay[2], top[2], k) + 0.02];
    };
  }

  update(b, time) {
    const s = shapeMain(b.trim, b.aws, this.shape, b.reef);
    const L = V.main.luff;
    this.reef.span = (L - b.reef.drop) / L;
    this.reef.cloth = b.reef.line / L;
    this.reef.loose = sailHold(b.reef, this.hold).luff;
    // La bordure raccourcie suit la pente de la bôme.
    const slope = V.boom.drop * (width(V.main.girths, this.reef.cloth) / V.main.girths[0][1]);
    const reefing = b.reef.drop > 0;
    this.main.geometry = reefing ? this.reefed : this.whole;
    const open = (h) => b.boom - b.main.face * s.twist * h;
    drape(this.main.geometry, V.main.girths, this.mainLuff, open, s.camber, s.draft, -b.main.face, b.main.luff, time, slope, Math.abs(b.boom), reefing ? this.reef : null);
    const beats = b.spi && !reefing && b.main.luff > 0;
    if (beats) drape(this.edge, V.main.girths, this.mainLuff, open, s.camber, s.draft, -b.main.face, b.main.luff, time, slope, Math.abs(b.boom), null, true);
    this.lean = (beats ? this.edge : this.main.geometry).attributes.position.array;
    this.gear.update(b, this.main.geometry, ROWS * POCKET, COLS);
    const f = shapeJib(b.trim, b.aws, this.shape);
    const sheeting = jibSheeting(b.trim);
    const crossing = 1 - Math.abs(b.jibSide);
    const furl = b.spi ? b.spi.furl : 0; // foc roulé autour de l'étai pendant que le spi est en place
    const girths = furl ? this.jibGirths.map(([h, w]) => [h, w * (1 - furl) + 0.07 * furl]) : this.jibGirths;
    drape(this.jib.geometry, girths, this.jibLuff, (h) => -b.jibSide * (sheeting + f.twist * h), f.camber, f.draft, -b.jibSide, Math.max(b.jib.luff, crossing), time, -0.25);
  }
}
