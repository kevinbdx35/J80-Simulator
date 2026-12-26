// Relie le simulateur, l'affichage et les entrées.
import { OPEN_SEA } from '../data/conditions.js';
import { OrbitView } from '../render/orbit.js';
import { World } from '../render/world.js';
import { Simulation } from '../sim/simulation.js';

export class App {
  constructor(canvas, quality) {
    this.sim = new Simulation(OPEN_SEA);
    this.world = new World(canvas, this.sim, quality);
    this.world.applySky(OPEN_SEA);
    this.view = new OrbitView(canvas, this.world.camera);
    this.focus = { x: 0, z: 0 };
    const fit = () => this.world.resize(window.innerWidth, window.innerHeight);
    window.addEventListener('resize', fit);
    fit();
  }

  update(dt) {
    this.sim.update(dt);
    this.view.update(this.focus, dt);
    this.world.render(this.focus, dt);
    this.world.adapt(dt);
  }
}
