// Scène Three.js : rendu, lumière, ciel, eau et pluie. Lit le simulateur, ne le modifie jamais.
import * as THREE from 'three';
import { DEG } from '../sim/util.js';
import { Rain } from './rain.js';
import { Sky } from './sky.js';
import { Water } from './water.js';

export const QUALITIES = ['low', 'medium', 'high'];
const PIXEL_BUDGET = { low: 0.8e6, medium: 1.5e6, high: 3.2e6 };
const SHADOW_SIZE = { low: 512, medium: 1024, high: 2048 };
const SHADOW_REACH = 12; // m, autour du bateau
const MIN_SCALE = 0.62;

export class World {
  constructor(canvas, sim, quality = 'medium') {
    this.sim = sim;
    this.quality = quality;
    const r = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.info.autoReset = false;
    this.renderer = r;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.25, 9000);
    this.sky = new Sky();
    this.water = new Water({ waves: sim.waves, sky: this.sky, quality });
    this.rain = new Rain(this.sky, quality);
    this.rainLevel = 0;
    this.actors = new THREE.Group(); // bateaux, bouées et côtes : tout ce qui se reflète
    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = (SHADOW_REACH * 2.6 * 2) / SHADOW_SIZE[quality]; // 2,6 points de la carte : moins, la coque se couvre de lignes d'ombre
    this.sun.shadow.mapSize.setScalar(SHADOW_SIZE[quality]);
    Object.assign(this.sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 90 });
    this.hemi = new THREE.HemisphereLight('#cfe6f5', '#1c5a70', 0.6);
    this.scene.add(this.sky.mesh, this.water.mesh, this.rain.mesh, this.actors, this.sun, this.sun.target, this.hemi);

    this.renderScale = 1;
    this.frame = { time: 0, count: 0, cooldown: 0, before: 0, scale: 1 };
    this.frameMs = 0;
  }

  /** Ciel, lumière et couleur de l'eau. @param conditions voir data/conditions.js */
  applySky(conditions) {
    this.sky.apply(conditions);
    const p = this.sky.preset;
    this.water.applyPreset(p, conditions.windFrom * DEG);
    this.sun.color.set(p.light ?? p.sun);
    this.sun.intensity = p.sunPower;
    this.hemi.intensity = p.ambient * 0.8;
  }

  resize(width, height) {
    if (!width || !height) return;
    this.width = width;
    this.height = height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cap = Math.sqrt(PIXEL_BUDGET[this.quality] / (width * height));
    this.renderer.setPixelRatio(Math.max(0.4, Math.min(dpr, cap) * this.renderScale));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Résolution dynamique : vise 60 images/s en ajustant le nombre de pixels. */
  adapt(dt) {
    const f = this.frame;
    f.time += dt;
    f.count++;
    if (f.time < 1.2) return;
    const ms = (f.time / f.count) * 1000;
    this.frameMs = ms;
    f.time = f.count = 0;
    f.cooldown--;
    // La baisse précédente n'a rien apporté (limite côté processeur) : rendre la netteté.
    if (f.before && ms > f.before * 0.95) {
      this.renderScale = Math.min(1, f.scale);
      f.before = 0;
      f.cooldown = 25;
    } else if (ms > 19.5 && this.renderScale > MIN_SCALE && f.cooldown < 0) {
      f.before = ms;
      f.scale = this.renderScale;
      this.renderScale = Math.max(MIN_SCALE, this.renderScale * (ms > 28 ? 0.8 : 0.88));
      f.cooldown = 1;
    } else if (ms < 17.2 && this.renderScale < 1 && f.cooldown < 0) {
      f.before = 0;
      this.renderScale = Math.min(1, this.renderScale * 1.08);
      f.cooldown = 10;
    } else {
      f.before = 0;
      return;
    }
    this.resize(this.width, this.height);
  }

  /** @param focus point suivi par l'ombre portée {x, z} */
  render(focus, dt) {
    const { renderer: r, sim, camera } = this;
    this.sky.mesh.position.copy(camera.position);
    this.sky.update(dt);
    this.sky.setRain(this.rainLevel);
    this.water.uniforms.uRain.value = this.rainLevel;
    this.rain.update(dt, this.rainLevel, sim.wind, r);
    this.water.update(camera, sim.wind, sim.clock.lead);
    this.sun.target.position.set(focus.x, 0.5, focus.z);
    this.sun.position.copy(this.sky.sunDir).multiplyScalar(40).add(this.sun.target.position);
    camera.updateMatrixWorld();
    r.info.reset();
    // Mer vide : rien à refléter, donc aucun second rendu.
    if (this.actors.children.length) this.water.renderReflection(r, this.scene, camera, [this.sky.mesh, this.rain.mesh]);
    r.render(this.scene, camera);
  }
}
