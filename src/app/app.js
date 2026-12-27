// Relie le simulateur, l'affichage et les entrées.
import { OPEN_SEA } from '../data/conditions.js';
import { BoatView } from '../render/boat/view.js';
import { OrbitView } from '../render/orbit.js';
import { World } from '../render/world.js';
import { Simulation } from '../sim/simulation.js';
import { BenchPanel } from './bench-panel.js';

export class App {
  constructor(canvas, quality) {
    this.sim = new Simulation(OPEN_SEA);
    this.world = new World(canvas, this.sim, quality);
    this.world.applySky(OPEN_SEA);
    this.view = new OrbitView(canvas, this.world.camera);
    this.boat = new BoatView();
    this.world.actors.add(this.boat.group);
    this.panel = new BenchPanel(this.sim);
    this.focus = this.boat.group.position;
    const fit = () => {
      this.world.resize(window.innerWidth, window.innerHeight);
      this.view.resize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', fit);
    fit();
  }

  update(dt) {
    this.panel.update(dt);
    this.sim.update(dt);
    this.boat.update(this.sim.boat, this.sim.waves.time, this.sim.clock.lead);
    this.panel.spi.pressed = this.boat.spi.pressed;
    this.view.floor = this.panel.top;
    this.view.spi = this.sim.boat.spi?.on ?? 0;
    this.view.update(this.focus, dt);
    this.world.render(this.focus, dt);
    this.world.adapt(dt);
  }
}
