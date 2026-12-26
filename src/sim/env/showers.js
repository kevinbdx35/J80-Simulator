// Pluie et grains, d'après la météo réelle. Sans Three.js ni DOM.
// L'intensité et la rafale viennent du service ; l'heure exacte de chaque grain, elle, est tirée au sort.
import { clamp, damp, smoothstep } from '../util.js';

const WARNING = 12; // annonce avant le grain (s)

export class Showers {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.set(null);
  }

  /** @param w conditions lues par `readWeather`, ou null par temps choisi */
  set(w) {
    if (w && w === this.weather) return;
    const under = this.weather && w; // déjà en route : la pluie change en douceur
    this.weather = w;
    this.top = w?.rain ? clamp(Math.sqrt(w.rain / 8), 0.2, 1) : 0;
    this.squally = !!w?.showers;
    // Le grain porte le vent moyen à la rafale annoncée, sans dépasser ce qu'un dériveur peut tenir.
    this.push = this.squally ? clamp(Math.min(w.gust / Math.max(w.knots, 1), w.ceiling / w.played), 1, 1.6) : 1;
    this.wait = 25 + this.rand() * 25;
    this.left = 0;
    this.warned = false;
    if (under) return;
    this.level = this.squally ? 0 : this.top;
    this.blow = 1;
  }

  /** Fait avancer le temps ; renvoie 'coming' quand un grain approche, 'over' quand il est passé. */
  update(dt) {
    let news = null;
    let inside = 0;
    if (this.squally) {
      if (this.left > 0) {
        this.left -= dt;
        inside = smoothstep(0, 14, this.left);
        if (this.left <= 0) {
          this.wait = 70 + this.rand() * 90;
          this.warned = false;
          news = 'over';
        }
      } else {
        this.wait -= dt;
        if (!this.warned && this.wait < WARNING) {
          this.warned = true;
          news = 'coming';
        }
        if (this.wait <= 0) this.left = 45 + this.rand() * 40;
      }
    }
    const rain = this.squally ? this.top * inside : this.top;
    this.level = damp(this.level, rain, 0.35, dt);
    if (rain === 0 && this.level < 0.004) this.level = 0;
    // Le vent arrive un peu avant la pluie.
    const front = this.squally && this.left <= 0 && this.wait < 4 ? 0.6 : inside;
    this.blow = damp(this.blow, 1 + (this.push - 1) * front, 0.5, dt);
    return news;
  }
}
