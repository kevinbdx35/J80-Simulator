// Trous dans un dessin fermé : sur une vue parallèle, on ne doit jamais voir l'intérieur d'une surface ni le fond à travers elle.
const VIEWS = { // axe de la vue, sens du regard, axes de l'image
  face: [2, 1, 0, 1], arrière: [2, -1, 0, 1], tribord: [0, -1, 2, 1], bâbord: [0, 1, 2, 1], dessus: [1, -1, 0, 2],
};
export const NAMES = Object.keys(VIEWS);

/** @param geometries BufferGeometry sans index @param cell taille d'un point de l'image (m) @returns [{ x, y, z, kind }], un par point en défaut */
export function holes(geometries, view, cell = 0.004) {
  const [deep, sense, across, up] = VIEWS[view];
  const low = [Infinity, Infinity]; const high = [-Infinity, -Infinity];
  for (const g of geometries) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) [across, up].forEach((k, j) => { low[j] = Math.min(low[j], p[i + k]); high[j] = Math.max(high[j], p[i + k]); }); }
  const [x0, y0] = [low[0] - 2.37 * cell, low[1] - 2.61 * cell]; // décalage : pas de point exactement sur une arête ou sur l'axe
  const w = Math.ceil((high[0] - x0) / cell) + 3; const h = Math.ceil((high[1] - y0) / cell) + 3;
  const near = new Float64Array(w * h).fill(Infinity); const front = new Float64Array(w * h).fill(Infinity); // première surface, première face extérieure
  const turn = (across + 1) % 3 === up ? sense : -sense; // face tournée vers l'œil : produit vectoriel opposé au regard
  for (const g of geometries) {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      const [ax, ay, bx, by, cx, cy] = [p[i + across], p[i + up], p[i + 3 + across], p[i + 3 + up], p[i + 6 + across], p[i + 6 + up]];
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-12) continue;
      const outside = area * turn < 0;
      const [x1, x2] = [Math.min(ax, bx, cx), Math.max(ax, bx, cx)]; const [y1, y2] = [Math.min(ay, by, cy), Math.max(ay, by, cy)];
      for (let r = Math.max(0, Math.ceil((y1 - y0) / cell)); r <= (y2 - y0) / cell; r++) for (let c = Math.max(0, Math.ceil((x1 - x0) / cell)); c <= (x2 - x0) / cell; c++) {
        const [x, y] = [x0 + c * cell, y0 + r * cell];
        const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area; const v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const d = sense * (p[i + deep] + u * (p[i + 3 + deep] - p[i + deep]) + v * (p[i + 6 + deep] - p[i + deep]));
        const n = r * w + c; near[n] = Math.min(near[n], d); if (outside) front[n] = Math.min(front[n], d);
      }
    }
  }
  // Fond relié au bord de l'image : c'est le dehors. Le reste du fond est vu à travers le bateau.
  const open = new Uint8Array(w * h); const stack = [0]; open[0] = 1;
  while (stack.length) { const n = stack.pop(); const c = n % w; for (const m of [c && n - 1, c < w - 1 && n + 1, n - w, n + w]) if (m > 0 && m < w * h && !open[m] && near[m] === Infinity) { open[m] = 1; stack.push(m); } }
  const out = [];
  for (let n = 0; n < w * h; n++) {
    const kind = near[n] === Infinity ? !open[n] && 'fond' : front[n] > near[n] + 0.003 && 'intérieur';
    if (!kind) continue;
    const at = [0, 0, 0]; at[across] = x0 + (n % w) * cell; at[up] = y0 + Math.floor(n / w) * cell; at[deep] = kind === 'fond' ? NaN : sense * near[n];
    out.push({ x: at[0], y: at[1], z: at[2], kind });
  }
  return out;
}
