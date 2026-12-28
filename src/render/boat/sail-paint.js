// Peinture des voiles : coutures, renforts, lattes, bandes de visualisation, laizes et numéro. Dessin seulement.
// Tout est dans la couleur de la toile, aucune pièce posée dessus : rien ne peut donc la traverser, quelle que soit sa forme.
// Chaque voile est peinte à plat, en mètres : x du guindant vers la chute, y vers le haut. Textures générées au démarrage, aucun fichier externe.
// Places et tailles : ESTIMÉES d'après des photos de J/80, sauf les largeurs de toile, qui viennent du certificat ORC.
import * as THREE from 'three';
import { INSIGNIA, INSIGNIA_SIZE } from './insignia.js';

/** Numéro inventé. */
export const SAIL_NUMBER = ['FRA', '2080'];
const INK = '#1d2f5c';
const TAPE = '#33509a'; // ralingue du spi
const SIZE = [1024, 2048]; // points de chaque texture

/**
 * Marques de la grand-voile, en mètres sur la toile à plat. Sur chaque face, celles de tribord sont au-dessus de celles de bâbord.
 * Règles de classe 2024 : insigne bleu, au moins 75 mm entre les deux insignes, axes sur la ligne qui joint le milieu de la bordure
 * au milieu de la têtière (G.3.1) ; lettres et numéro entre les deux goussets du milieu (C.10.2).
 * La règle ne donne pas la taille de l'insigne : 0,57 m est ESTIMÉ sur les photos des J/80 991 et 1007 (1,9 fois la hauteur des chiffres).
 */
const BLUE = '#1c2f86';
const INSIGNIA_HIGH = 0.57;
/** Insigne de classe masqué sur les deux faces. Pour le réafficher : `true`. Son dessin (`insignia.js`) et sa place sont gardés. */
const SHOW_INSIGNIA = false;
const TEXT_HIGH = 0.3; // hauteur des lettres et des chiffres
const MARKS = { insignia: [6.515, 5.835], letters: [4.755, 4.355], digits: [3.98, 3.605] }; // hauteur du milieu : tribord, bâbord
const ZONE = [3.3, 6.9]; // part de la voile couverte par la feuille des marques
const GHOST = 0.16; // part d'encre vue à travers la toile
const BATTENS = [0.2075, 0.38, 0.58, 0.785]; // lattes, en part du guindant ; la plus haute va jusqu'au mât. Celle du bas : 1,95 m du point d'écoute à l'axe du gousset, sur la chute (G.3.3 : 1,93 m au moins)
const STRIPES = [0.25, 0.5, 0.75]; // bandes de visualisation

/** Feuille à plat de `wide` × `high` mètres. Sans navigateur (tests), pas de texture. */
function sheet(wide, high, draw) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = SIZE;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, ...SIZE);
  g.setTransform(SIZE[0] / wide, 0, 0, -SIZE[1] / high, 0, SIZE[1]);
  draw(g);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const line = (g, points, width, color) => {
  g.lineWidth = width;
  g.strokeStyle = color;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
const SEAM = 'rgba(70,76,88,0.34)';
/** Couture : deux toiles superposées sur 2 cm, donc un peu plus sombres, et leurs deux piqûres. */
const seam = (g, a, b, color = SEAM) => {
  line(g, [a, b], 0.022, 'rgba(70,76,88,0.10)');
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy) / 0.01;
  for (const s of [-1, 1]) line(g, [a, b].map(([x, y]) => [x - (s * dy) / l, y + (s * dx) / l]), 0.005, color);
};

/** Renfort d'angle : toiles de plus en plus courtes, cousues en éventail autour du coin. @param from,to directions de l'éventail (degrés) */
function patch(g, [x, y], radius, from, to, rays = 5) {
  const [a, b] = [from, to].map((d) => (d * Math.PI) / 180);
  for (const k of [1, 0.7, 0.42]) {
    // Bord en facettes : chaque toile est coupée droit entre deux coutures.
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i <= rays; i++) {
      const d = a + ((b - a) * i) / rays;
      g.lineTo(x + Math.cos(d) * radius * k, y + Math.sin(d) * radius * k);
    }
    g.closePath();
    g.fillStyle = 'rgba(70,76,88,0.07)';
    g.fill();
    g.lineWidth = 0.005;
    g.strokeStyle = 'rgba(70,76,88,0.14)';
    g.stroke();
  }
  for (let i = 1; i < rays; i++) {
    const d = a + ((b - a) * i) / rays;
    line(g, [[x, y], [x + Math.cos(d) * radius, y + Math.sin(d) * radius]], 0.005, 'rgba(70,76,88,0.09)');
  }
}

/** Ourlet le long d'un bord donné par ses points. */
const hem = (g, points, width, color = 'rgba(70,76,88,0.13)') => line(g, points, width * 2, color);
const edge = (girth, high, side = 1) => Array.from({ length: 41 }, (_, i) => [side * girth(i / 40), (i / 40) * high]);

/** Laizes horizontales, coutures un peu descendantes vers le guindant. */
function panels(g, girth, high, step, slope) {
  for (let y = step * 0.7; y < high + 0.4; y += step) {
    const w = girth(Math.min(1, y / high));
    seam(g, [w, y], [0, y - slope * w]);
  }
}
const stripes = (g, girth, high) => {
  for (const h of STRIPES) line(g, [[0, h * high], [girth(h), h * high]], 0.028, INK);
};

/** @param girth part de hauteur → largeur de toile (m) @param high guindant (m) @param reef hauteur des œillets de ris (m) */
export function mainPaint(girth, high, reef) {
  const wide = girth(0) + 0.1;
  const map = sheet(wide, high, (g) => {
    panels(g, girth, high, 0.92, 0.1);
    patch(g, [girth(0), 0], 0.95, 102, 180, 5);
    patch(g, [0, 0], 0.7, 0, 90);
    patch(g, [0, high], 0.9, 270, 293, 3);
    patch(g, [girth(reef / high), reef], 0.4, 100, 262, 5);
    patch(g, [0, reef], 0.3, -90, 90, 5);
    hem(g, edge(girth, high), 0.045);
    hem(g, [[0, 0], [girth(0), 0]], 0.05);
    hem(g, [[0, 0], [0, high]], 0.05, 'rgba(70,76,88,0.2)');
    for (const h of BATTENS) {
      const w = girth(h);
      const full = h === BATTENS.at(-1);
      const inner = full ? 0 : w - 1.15;
      const at = (x) => [x, h * high - 0.17 * (w - x)];
      line(g, [at(w), at(inner)], 0.062, 'rgba(70,76,88,0.42)'); // bords du gousset
      line(g, [at(w), at(inner)], 0.05, '#fbfbfa');
      line(g, [at(w), at(inner)], 0.02, 'rgba(70,76,88,0.16)'); // la latte se devine dedans
      if (!full) {
        const [x, y] = at(inner);
        g.beginPath();
        g.arc(x, y, 0.085, 0, Math.PI * 2);
        g.fillStyle = '#f4f4f2';
        g.fill();
        g.lineWidth = 0.006;
        g.strokeStyle = SEAM;
        g.stroke();
      }
      line(g, [at(w), at(w - 0.06)], 0.05, 'rgba(40,46,58,0.6)'); // fermeture, à la chute
    }
    stripes(g, girth, high);
  });
  return { map, wide, high, mark: map && marksTexture(wide, girth, high) };
}

export function jibPaint(girth, high) {
  const wide = girth(0) + 0.1;
  const map = sheet(wide, high, (g) => {
    panels(g, girth, high, 0.92, 0.1);
    patch(g, [girth(0), 0], 0.85, 100, 180, 6);
    patch(g, [0, 0], 0.62, 0, 90);
    patch(g, [0, high], 0.8, 270, 288, 3);
    hem(g, edge(girth, high), 0.04);
    hem(g, [[0, 0], [girth(0), 0]], 0.045);
    hem(g, [[0, 0], [0, high]], 0.05, 'rgba(70,76,88,0.2)');
    stripes(g, girth, high);
  });
  return { map, wide, high };
}

/** Spi : laizes en éventail depuis les trois coins, raccordées par deux coutures horizontales. Voile centrée sur la feuille. */
export function spiPaint(girth, high) {
  const wide = girth(0) + 0.1;
  const LOW = 0.4; // haut des deux éventails du bas
  const TOP = 0.66; // bas de l'éventail de tête
  const at = (s, h) => [wide / 2 + (s - 0.5) * girth(h), h * high];
  const map = sheet(wide, high, (g) => {
    const tint = (points, k) => {
      if (k % 2) return;
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fillStyle = 'rgba(60,0,10,0.07)';
      g.fill();
    };
    const color = 'rgba(50,0,8,0.38)';
    const N = 8;
    const up = (k, from, to) => Array.from({ length: 13 }, (_, i) => at(k / N, from + ((to - from) * i) / 12));
    for (let k = 0; k < N; k++) {
      tint([...up(k, LOW, TOP), ...up(k + 1, LOW, TOP).reverse()], k);
      tint([...up(k, TOP, 1), ...up(k + 1, TOP, 1).reverse()], k + 1);
    }
    for (let k = 1; k < N; k++) for (const p of [up(k, LOW, 1)]) line(g, p, 0.02, color);
    for (const s of [0, 1]) {
      // De la couture du milieu, en bas, jusqu'au bord : bouts de l'éventail d'amure ou d'écoute.
      const ends = [0, 0.25, 0.5, 0.75, 1].map((t) => at(0.5, t * LOW)).concat([0.75, 0.5, 0.25, 0].map((t) => at(s ? 1 - t / 2 : t / 2, LOW)));
      for (let k = 1; k < ends.length; k++) tint([at(s, 0), ends[k - 1], ends[k]], k + s);
      for (const e of ends.slice(1, -1)) line(g, [at(s, 0), e], 0.02, color);
    }
    line(g, [at(0.5, 0), at(0.5, LOW)], 0.026, color);
    for (const h of [LOW, TOP]) line(g, [at(0, h), at(1, h)], 0.026, color);
    const corner = ([x, y], radius, from, to) => {
      for (const k of [1, 0.7, 0.42]) {
        g.beginPath();
        g.moveTo(x, y);
        g.arc(x, y, radius * k, (from * Math.PI) / 180, (to * Math.PI) / 180);
        g.closePath();
        g.fillStyle = 'rgba(50,0,8,0.11)';
        g.fill();
      }
    };
    corner(at(0, 0), 0.95, -5, 95);
    corner(at(1, 0), 0.95, 85, 185);
    corner(at(0.5, 1), 1.1, 200, 340);
    // Ralingue : bande cousue sur les trois bords.
    for (const s of [0, 1]) line(g, Array.from({ length: 41 }, (_, i) => at(s, i / 40)), 0.075, TAPE);
    line(g, [at(0, 0), at(1, 0)], 0.075, TAPE);
  });
  return { map, wide, high };
}

/** Marques des deux faces sur une même feuille : tribord dans le rouge, bâbord dans le vert. */
function marksTexture(wide, girth, high) {
  const canvas = document.createElement('canvas');
  const N = 1024;
  canvas.width = canvas.height = N;
  const g = canvas.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, N, N);
  g.globalCompositeOperation = 'lighter';
  g.textAlign = 'center';
  g.font = 'bold 100px Arial, Helvetica, "Liberation Sans", sans-serif';
  const cap = g.measureText('F').actualBoundingBoxAscent;
  const insignia = new Path2D(INSIGNIA);
  const [w, h] = INSIGNIA_SIZE;
  const axis = (y) => girth(0) / 2 + ((girth(1) - girth(0)) / 2) * (y / high);
  [-1, 1].forEach((mirror, side) => {
    g.fillStyle = side ? '#0f0' : '#f00';
    /** Repère en mètres, centré sur la marque, y vers le bas. De tribord, l'avant est à droite : ces marques sont peintes à l'envers sur la feuille. */
    const at = (y, size) => {
      const [kx, ky] = [N / wide, N / (ZONE[1] - ZONE[0])];
      g.setTransform(mirror * kx * size, 0, 0, ky * size, axis(y) * kx, (ZONE[1] - y) * ky);
    };
    if (SHOW_INSIGNIA) {
      at(MARKS.insignia[side], INSIGNIA_HIGH / h);
      g.translate(-w / 2, -h / 2);
      g.fill(insignia, 'evenodd');
    }
    [MARKS.letters, MARKS.digits].forEach((rows, i) => {
      at(rows[side], TEXT_HIGH / cap);
      g.fillText(SAIL_NUMBER[i], 0, cap / 2);
    });
  });
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = 8;
  return t;
}

/** Place à plat de chaque point de la grille, en part de la feuille. `low` : part de guindant (au mât, à la chute) reprise par le ris. */
export function layFlat(uv, cols, girth, paint, low = [0, 0], centred = false) {
  const rows = uv.count / (cols + 1) - 1;
  for (let i = 0, n = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const s = j / cols;
      const from = low[0] + (low[1] - low[0]) * s;
      const h = from + (1 - from) * (i / rows);
      const w = girth(h);
      uv.setXY(n++, (centred ? paint.wide / 2 + (s - 0.5) * w : s * w) / paint.wide, h);
    }
  }
  uv.needsUpdate = true;
}

/** Morceaux de shader : la peinture multiplie la couleur de la toile ; la lumière et la transparence restent celles de cloth.js. */
export function paintShader(sh, paint, detail) {
  sh.uniforms.uDetail = detail;
  let body = /* glsl */ `
  #ifdef USE_MAP
    diffuseColor.rgb *= mix(vec3(1.0), texture2D(map, vMapUv).rgb, uDetail);
  #endif`;
  let head = 'uniform float uDetail;\n';
  if (paint.mark) {
    sh.uniforms.uMark = { value: paint.mark };
    head += 'uniform sampler2D uMark;\n';
    const [low, top] = ZONE.map((y) => (y / paint.high).toFixed(5));
    body += /* glsl */ `
  #ifdef USE_MAP
    vec2 marks = texture2D(uMark, vec2(vMapUv.x, (vMapUv.y - ${low}) / (${top} - ${low}))).rg; // les bords de la feuille sont vides
    float ink = gl_FrontFacing ? max(marks.r, marks.g * ${GHOST}) : max(marks.g, marks.r * ${GHOST});
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${new THREE.Color(BLUE).toArray().map((v) => v.toFixed(4)).join(', ')}), ink * uDetail);
  #endif`;
  }
  sh.fragmentShader = head + sh.fragmentShader.replace('#include <map_fragment>', body);
}
