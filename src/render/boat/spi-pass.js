// Empannage du spi : la toile repliée devant l'étai et les deux écoutes. Fonctions pures de l'état ; dessin seulement, aucun effet sur les forces.
// Toute la forme du passage est estimée : aucune cote publiée.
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
const ROUND = [[0, -3.97, 1.68], [0.22, -3.74, 1.68], [0.56, -3.05, 1.62], [1.22, -1.16, 0], [1.3, -0.785, 0], [1.31, 1.3, 0]];
export const LEAD = [1.05, 0.75, 3.3]; // renvoi de l'écoute sur le pont

/** Écoute tendue d'un bord, vue de dessus : elle contourne ce qui la gêne, rien d'autre. @param from départ [x, y, z] @param side 1 tribord, -1 bâbord @param first points à contourner avant l'étai */
export function roundPath(from, side, first = []) {
  const path = [[side * from[0], from[2], from[1]]];
  for (const v of [...first, ...ROUND, [LEAD[0], LEAD[2], LEAD[1]]]) {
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
