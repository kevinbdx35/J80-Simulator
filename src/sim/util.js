export const TAU = Math.PI * 2;
/** Un nœud en m/s (1 852 m par heure). */
export const KNOT = 1852 / 3600;
export const DEG = Math.PI / 180;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Ramène un angle dans ]-PI, PI]. */
export const wrap = (a) => {
  a = (a + Math.PI) % TAU;
  return a <= 0 ? a + Math.PI : a - Math.PI;
};

/** Lissage exponentiel indépendant du framerate. */
export const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));
export const dampAngle = (cur, target, rate, dt) =>
  cur + wrap(target - cur) * (1 - Math.exp(-rate * dt));
export const approach = (cur, target, step) =>
  cur < target ? Math.min(cur + step, target) : Math.max(cur - step, target);

/** Cap (0 = nord = -Z, sens horaire) d'un vecteur du plan. */
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);

export const toDegrees360 = (a) => ((Math.round(a / DEG) % 360) + 360) % 360;

export const formatTime = (s) => {
  if (s == null || !Number.isFinite(s)) return '-';
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, '0')}`;
};

/** Durée sans dixièmes : 4:07. */
export const formatMinutes = (s) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Interpolation linéaire dans une table [[x, y], …], bornée aux extrémités. */
export function table(rows, v) {
  let i = 1;
  while (i < rows.length - 1 && rows[i][0] < v) i++;
  const [a, b] = [rows[i - 1], rows[i]];
  return a[1] + (b[1] - a[1]) * clamp((v - a[0]) / (b[0] - a[0]), 0, 1);
}
