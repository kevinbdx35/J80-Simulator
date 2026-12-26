// Gouttes de pluie : un nuage de traits qui suit la caméra, entièrement calculé par la carte graphique.
import * as THREE from 'three';

const BOX = new THREE.Vector3(20, 12, 20);
const DROPS = { low: 2200, medium: 4500, high: 7000 };
const FALL = 7.5; // vitesse de chute (m/s)

export class Rain {
  constructor(sky, quality) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    const seeds = Float32Array.from({ length: DROPS.high * 4 }, Math.random);
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    this.uniforms = {
      uBox: { value: BOX }, uOffset: { value: new THREE.Vector3() }, uFall: { value: new THREE.Vector3(0, -FALL, 0) },
      uView: { value: new THREE.Vector2(1, 1) }, uAlpha: { value: 0 }, uHorizon: sky.uniforms.uHorizon,
    };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      name: 'Rain',
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed;
        uniform vec3 uBox;
        uniform vec3 uOffset;
        uniform vec3 uFall;
        uniform vec2 uView;
        varying float vA;
        void main() {
          vec3 p = mod(aSeed.xyz * uBox + uOffset - cameraPosition, uBox) - uBox * 0.5 + cameraPosition;
          vec4 a = projectionMatrix * viewMatrix * vec4(p, 1.0);
          vec4 b = projectionMatrix * viewMatrix * vec4(p - uFall * (0.04 + 0.035 * aSeed.w), 1.0);
          float d = length(p - cameraPosition);
          vA = smoothstep(1.2, 3.0, d) * (1.0 - smoothstep(6.0, 10.0, d)) * (0.5 + 0.5 * aSeed.w) * (0.35 + 0.65 * position.y);
          if (a.w < 0.5 || b.w < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec2 along = (b.xy / b.w - a.xy / a.w) * uView;
          vec2 side = normalize(vec2(-along.y, along.x) + 1e-5);
          vec4 c = mix(a, b, position.y);
          float px = clamp(0.0045 * uView.y / c.w, 0.7, 1.8); // demi-largeur en pixels
          c.xy += side * position.x * px * 2.0 / uView * c.w;
          gl_Position = c;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uHorizon;
        uniform float uAlpha;
        varying float vA;
        void main() {
          gl_FragColor = vec4(uHorizon * 1.3 + 0.03, vA * uAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    this.mesh.visible = false;
    this.quality = quality;
  }

  /** @param level intensité 0..1, @param wind vent du jeu {dir, speed} */
  update(dt, level, wind, renderer) {
    this.mesh.visible = level > 0;
    if (!level) return;
    const u = this.uniforms;
    u.uFall.value.set(-Math.sin(wind.dir) * wind.speed * 0.75, -FALL, Math.cos(wind.dir) * wind.speed * 0.75);
    const o = u.uOffset.value.addScaledVector(u.uFall.value, dt);
    for (const k of ['x', 'y', 'z']) o[k] %= BOX[k];
    renderer.getDrawingBufferSize(u.uView.value);
    u.uAlpha.value = 0.5 + 0.3 * level;
    this.mesh.geometry.instanceCount = Math.round(DROPS[this.quality] * (0.15 + 0.85 * level));
  }
}
