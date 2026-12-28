// Empannage du spi : la toile repliée devant l'étai et les deux écoutes. Fonctions pures de l'état ; dessin seulement, aucun effet sur les forces.
// Toute la forme du passage est estimée : aucune cote publiée.
import { J80 } from '../../data/j80.js';
import { boomLine } from '../../sim/boat/rig.js';
import { clamp, lerp, smoothstep } from '../../sim/util.js';
import { verified as V } from './dimensions.js';
import { mastAt } from './model.js';

const TOP = mastAt(V.mast.hounds);
/** Place de l'étai (z) à la hauteur `y`. */
export const stayAt = (y) => lerp(V.stay[2], TOP[2], (y - V.stay[1]) / (TOP[1] - V.stay[1]));

/** Avancée de la toile vers sa forme repliée : d'abord devant l'étai (`ahead`), puis seulement vers l'axe (`across`). Elle ne coupe donc pas l'étai. */
export const passing = (near) => ({ ahead: smoothstep(0.1, 0.8, near), across: smoothstep(0.35, 1, near) });

const FOLDS = 3; // plis d'accordéon du guindant à la chute
/**
 * Toile vide, repliée entre le guindant et l'étai, quand le point d'écoute passe. Identique pour les deux bords : le spi change de bord sans saut.
 * @param h hauteur, 0 en bas @param s 0 au guindant, 1 à la chute @param girth largeur de toile à cette hauteur (m) @param luff [x, y, z] du guindant droit
 */
export function foldedAt(h, s, girth, luff, time, out) {
  const bow = 4 * h * (1 - h);
  const front = luff[2] - 0.75 * bow; // le guindant mou part en avant
  const y = luff[1] + 1.0 * s * (1 - h) ** 2 - 0.25 * bow * s * (1 - s) * 4;
  const back = Math.max(front, stayAt(y) - lerp(0.62, 0.3, h));
  const deep = girth * 0.062 * smoothstep(0, 0.18, s) * (1 - 0.6 * smoothstep(0.8, 1, s));
  out[0] = luff[0] * (1 - s) + deep * (Math.sin(2 * Math.PI * FOLDS * s + 2.2 * h) + 0.35 * Math.sin(time * 7 + 5 * h - 6 * s));
  out[1] = y;
  out[2] = lerp(front, back, s);
  return out;
}

// Ce que l'écoute d'un bord contourne, de l'étai au renvoi : [x vers ce bord, z, hauteur minimale] ; étai, balcon, filières, haubans.
export const AROUND = [[0, -3.97, 1.68], [0.22, -3.74, 1.68], [0.56, -3.05, 1.62], [1.22, -1.16, 0], [1.3, -0.785, 0], [1.31, 1.3, 0]];
const B = V.spiBlock;
export const LEAD = [B[0] + 0.035, B[1], B[2]]; // l'écoute arrive par l'extérieur du réa

/** Écoute tendue d'un bord, vue de dessus : elle contourne ce qui la gêne, rien d'autre. @param from départ [x, y, z] @param side 1 tribord, -1 bâbord @param first points à contourner avant l'étai */
export function roundPath(from, side, first = []) {
  const path = [[side * from[0], from[2], from[1]]];
  for (const v of [...first, ...AROUND, [LEAD[0], LEAD[2], LEAD[1]]]) {
    if (path[0][0] > 0 && v[1] < path[0][1]) continue; // déjà du bon bord et plus en arrière : ce point ne la gêne pas
    while (path.length > 1) {
      const [a, b] = [path.at(-2), path.at(-1)];
      if ((b[0] - a[0]) * (v[1] - b[1]) - (b[1] - a[1]) * (v[0] - b[0]) > 0) break; // elle tourne autour de ce point : il la tient
      path.pop();
    }
    path.push(v);
  }
  const far = [0];
  for (let i = 1; i < path.length; i++) far.push(far[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return path.map(([x, z, low], i) => [side * x, i === 0 ? from[1] : Math.max(lerp(from[1], LEAD[1], far[i] / far.at(-1)), low), z]);
}

/** Écoute au repos, du point d'écoute vers l'étai : elle passe par-dessus le balcon, sans pendre dessus. */
export function overPulpit(path) {
  const [, z, low] = AROUND[2];
  const [p, q] = path;
  if (p[2] <= z || q[2] >= z) return path;
  const t = (z - p[2]) / (q[2] - p[2]);
  return [p, [lerp(p[0], q[0], t), Math.max(lerp(p[1], q[1], t), low), z], ...path.slice(1)];
}

const UNDER = J80.rig.boomRadius + 0.07; // de l'axe de la bôme à l'écoute qui passe dessous
/** Écoute qui croise la bôme : elle passe dessous. Un peu au-delà du bout, elle s'abaisse déjà, pour ne pas sauter quand la bôme arrive. */
export function underBoom(path, boom) {
  const [m, e] = boomLine(J80.rig, boom);
  const [bx, bz] = [e[0] - m[0], e[2] - m[2]];
  const out = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1], path[i]];
    const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
    const k = dx * bz - dz * bx;
    const t = k ? ((m[0] - p[0]) * bz - (m[2] - p[2]) * bx) / k : -1;
    const u = k ? ((m[0] - p[0]) * dz - (m[2] - p[2]) * dx) / k : -1; // place le long de la bôme, 1 au bout
    if (t > 0 && t < 1 && u > 0 && u < 1.4) {
      const y = lerp(p[1], q[1], t);
      const low = lerp(m[1], e[1], Math.min(u, 1)) - UNDER;
      const near = (1 - smoothstep(1.03, 1.4, u)) * (i === 1 ? smoothstep(0, 0.4, t * Math.hypot(dx, dz)) : 1);
      if (y > low) out.push([p[0] + dx * t, lerp(y, low, near), p[2] + dz * t]);
    }
    out.push(q);
  }
  return out;
}

export const STRANDS = 26; // segments dessinés par écoute, au plus
/** Découpe un trajet et lui donne du mou. @param slack flèche (m) d'un brin de 4 m ou plus */
export function hang(path, slack) {
  const long = path.slice(1).map((p, i) => Math.hypot(...p.map((x, k) => x - path[i][k])));
  const total = long.reduce((a, b) => a + b, 0);
  const free = STRANDS - long.length;
  const out = [path[0]];
  long.forEach((l, i) => {
    const n = slack > 0 ? 1 + Math.floor((free * l) / total) : 1;
    for (let q = 1; q <= n; q++) {
      const t = q / n;
      const p = [0, 1, 2].map((k) => lerp(path[i][k], path[i + 1][k], t));
      p[1] -= slack * clamp(l / 4, 0, 1) * 4 * t * (1 - t);
      out.push(p);
    }
  });
  return out;
}
