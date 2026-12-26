/** Rend les valeurs d'il y a `delay` secondes. */
export class Delayed {
  constructor(delay) {
    this.delay = delay;
    this.past = [];
    this.at = 0;
  }

  see(values, dt) {
    const n = Math.round(this.delay / dt);
    if (n === 0) return values;
    if (this.past.length !== n) {
      this.past = Array.from({ length: n }, () => ({ ...values })); // au départ, il croit que rien n'a bougé
      this.at = 0;
    }
    // La case lue est la plus ancienne : on la recopie avant d'y écrire le présent.
    const slot = this.past[this.at];
    const old = Object.assign(this.old ??= {}, slot);
    Object.assign(slot, values);
    this.at = (this.at + 1) % n;
    return old;
  }
}
