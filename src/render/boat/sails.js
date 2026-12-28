// Voiles : la surface suit la forme calculée par le simulateur (ouverture, vrillage, creux), au même réglage.
import * as THREE from 'three';
import { DEG, clamp, lerp } from '../../sim/util.js';
import { J80 } from '../../data/j80.js';
import { shroudPlane } from '../../sim/boat/rig.js';
import { sailHold } from '../../sim/boat/reef.js';
import { jibSheeting, shapeJib, shapeMain } from '../../sim/boat/shape.js';
import { THROUGH, clothMaterial } from './cloth.js';
import { approximate as A, verified as V } from './dimensions.js';
import { overFence, restJib, swingJib } from './jib-rest.js';
import { mastAt } from './model.js';
import { ReefGear } from './reef-gear.js';
import { jibPaint, layFlat, mainPaint } from './sail-paint.js';

const WHITE = '#f4f6f8'; // à peine froid : sous le soleil chaud du jeu, la toile ressort en blanc cassé neutre
const ROWS = 14;
const POCKET = 4; // sous ris, rangées par poche de guindant : la grille est quatre fois plus fine
const COLS = 10;
const HELD = 19 * DEG; // ouverture de la bordure du foc contre la filière
const HOLD = 3 * DEG; // tourné d'autant, le foc garde encore sa forme retenue contre la filière : le temps que sa bordure monte sur le tube
const LOOSE = 12 * DEG; // puis il la perd peu à peu, sur cet angle
const CLOSE = 0.95; // écoute de foc : plus bordé, le foc est dessiné au près, en dedans de la filière ; plus choqué, il tourne autour de l'étai
const JIB_ROWS = 28; // plus fin que la grand-voile : le bas du foc se plie sur la filière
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
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((rows + 1) * (COLS + 1) * 2), 2)); // place à plat, pour la peinture
  g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 9);
  return g;
}

/** @param luffAt h → [x, y, z], @param angle h → ouverture vers tribord (rad), @param lee côté sous le vent, -1 à 1 @param still place la plus sous le vent des battements, au lieu du battement @param round rond de bordure (m) @param cut largeur mesurée → largeur horizontale */
function drape(geometry, girths, luffAt, angle, camber, draft, lee, flap, time, drop, boom = null, reef = null, still = false, round = 0, cut = null) {
  const p = geometry.attributes.position;
  const rows = p.count / (COLS + 1) - 1;
  let n = 0;
  for (let i = 0; i <= rows; i++) {
    const h = i / rows;
    // Ris : la têtière descend avec la drisse ; à la chute, la toile n'est reprise que par la bosse.
    const [x, y, z] = luffAt(reef ? h * reef.span : h);
    const a = angle(h);
    const flat = width(girths, reef ? reef.cloth + h * (1 - reef.cloth) : h);
    const c = cut ? cut(flat, h, a) : flat;
    // Guindant mou : il fait des poches entre les coulisseaux, tous les 0,6 m environ.
    const sag = reef ? 0.13 * reef.loose * Math.sin((Math.PI * i) / POCKET) ** 2 : 0;
    // La bordure suit la bôme, même au-delà des haubans ; la voile les rejoint peu à peu en montant.
    const rest = boom === null ? 0 : lerp(Math.max(SHROUDS, boom + 2 * DEG), SHROUDS, Math.min(1, h / 0.6));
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
      p.setXYZ(n++, x + across, y - drop * s * (1 - h) - round * 4 * s * (1 - s) * (1 - h) ** 6, z + aft);
    }
  }
  if (still) return; // jamais affichée
  p.needsUpdate = true;
  geometry.computeVertexNormals();
}

export class Sails {
  constructor() {
    const flat = (girths) => (h) => width(girths, h);
    this.mainFlat = flat(V.main.girths);
    this.mainPaint = mainPaint(this.mainFlat, V.main.luff, J80.reef.height);
    const paint = jibPaint(flat(V.jib.girths), V.jib.luff);
    this.main = new THREE.Mesh(grid(ROWS), clothMaterial(WHITE, 0.75, THROUGH.sail, this.mainPaint));
    this.jib = new THREE.Mesh(grid(JIB_ROWS), clothMaterial(WHITE, 0.75, THROUGH.sail, paint));
    layFlat(this.main.geometry.attributes.uv, COLS, this.mainFlat, this.mainPaint);
    layFlat(this.jib.geometry.attributes.uv, COLS, flat(V.jib.girths), paint);
    this.whole = this.main.geometry;
    this.reefed = grid(ROWS * POCKET);
    this.laid = [0, 0]; // ris pour lequel sa peinture est en place
    this.edge = grid(ROWS); // grand-voile qui faseye : la limite de ses battements, où le spi s'appuie sans trembler
    this.lean = null;
    this.shape = { camber: [0, 0, 0] };
    this.gear = new ReefGear(new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.75, side: THREE.DoubleSide })); // ferlée, la toile est trop épaisse pour laisser passer le jour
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
    const [rise, back] = [(top[1] - V.stay[1]) / stay, (top[2] - V.stay[2]) / stay];
    // Largeur horizontale, ouverte de `a`, dont le bout reste à la bonne distance du guindant : la perpendiculaire garde ses 2,95 m à tout réglage, point d'écoute plus bas que l'amure compris.
    this.jibGirths = V.jib.girths;
    this.jibCut = (c, h, open) => {
      const a = Math.min(Math.abs(open), lerp(HELD, Math.PI, Math.min(1, h / 0.5))); // en bas, la filière retient la toile
      const drop = A.jibFoot.clew * (1 - h);
      const [k, m] = [1 - (Math.cos(a) * back) ** 2, drop * Math.cos(a) * back * rise];
      return (m + Math.sqrt(m * m + k * (c * c - (drop * back) ** 2))) / k;
    };
    this.stayAxis = [0, rise, back];
    this.close = { camber: [0, 0, 0] };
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
    if (reefing && (b.reef.drop !== this.laid[0] || b.reef.line !== this.laid[1])) { // la toile ferlée emporte sa peinture
      this.laid = [b.reef.drop, b.reef.line];
      layFlat(this.reefed.attributes.uv, COLS, this.mainFlat, this.mainPaint, [b.reef.drop / L, b.reef.line / L]);
    }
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
    // Jusqu'à l'ouverture du près, la toile est posée contre le bateau ; au-delà, elle tourne d'un bloc autour de l'étai, sans s'allonger.
    const near = { ...b.trim, jibSheet: Math.max(b.trim.jibSheet, CLOSE) };
    const [held, heldTwist] = [jibSheeting(near), shapeJib(near, b.aws, this.close).twist];
    const side = -Math.sign(b.jibSide);
    const full = (h) => Math.abs(b.jibSide) * (sheeting + f.twist * h);
    const close = (h) => Math.min(full(h), held + heldTwist * h);
    drape(this.jib.geometry, girths, this.jibLuff, (h) => side * close(h), f.camber, f.draft, -b.jibSide, Math.max(b.jib.luff, crossing), time, -A.jibFoot.clew * (1 - furl), null, null, false, A.jibFoot.round * (1 - furl), this.jibCut);
    this.jib.material.userData.detail.value = 1 - furl; // roulé, on ne voit plus que l'enroulement
    const cloth = this.jib.geometry.attributes.position.array;
    const turned = clamp((full(0) - close(0) - HOLD) / LOOSE, 0, 1);
    restJib(cloth, COLS + 1, turned * turned * (3 - 2 * turned));
    if (full(1) > close(1) || full(0) > close(0)) {
      swingJib(cloth, COLS + 1, (h) => side * (full(h) - close(h)), this.jibLuff(0), this.stayAxis);
      overFence(cloth, COLS + 1);
    }
    this.jib.geometry.computeVertexNormals();
  }
}
