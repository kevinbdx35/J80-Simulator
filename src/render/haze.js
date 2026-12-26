import * as THREE from 'three';
import { CLOUD_GLSL } from './sky.js';

/** Sable et roches près de l'eau. vGround.y est la hauteur au-dessus de la mer, uTide le niveau de la marée. */
const SURFACES = {
  // Bande mouillée, puis va-et-vient de la dernière vague avec son liseré d'écume. Même rythme que le shader de l'eau.
  sand: /* glsl */ `
    float grain = texture2D(uClouds, vGround.xz * 0.11).g;
    float level = 0.1 - 0.1 * sin(uTime * 0.8 + vGround.z * 0.07 + vGround.x * 0.05) + (grain - 0.5) * 0.14;
    float soaked = smoothstep(0.62, 0.26, vGround.y + (grain - 0.5) * 0.3);
    float film = smoothstep(level + 0.012, level - 0.02, vGround.y);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.56, 0.52, 0.47), soaked);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.24, 0.21), film * 0.16);
    float fine = texture2D(uClouds, vGround.xz * 0.31).g;
    float lace = smoothstep(0.3, 0.6, fine);
    diffuseColor.rgb *= 1.0 + ((fine - 0.45) * 0.3 + (grain - 0.45) * 0.26) * smoothstep(1.2, 4.0, vGround.y);
    float froth = smoothstep(0.045, 0.0, abs(vGround.y - level)) * (0.35 + 0.65 * lace);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92), froth * 0.85);
    float gloss = max(soaked * 0.45, film * 0.75) * (1.0 - froth);`,
  // Étagement de la roche bretonne : goémon, bande noire, granit nu, puis lichen jaune hors d'atteinte des vagues.
  rock: /* glsl */ `
    float grain = texture2D(uClouds, vGround.xz * 0.083 + vGround.y * 0.11).g;
    float speck = texture2D(uClouds, vGround.xz * 0.9 - vGround.y * 0.7).g;
    float band = vGround.y + uTide + (grain - 0.5) * 1.1;
    diffuseColor.rgb *= 0.78 + speck * 0.44;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.29, 0.05), smoothstep(2.3, 3.0, band) * smoothstep(0.52, 0.68, speck) * 0.7);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.037, 0.036), smoothstep(0.7, 1.0, band) * smoothstep(2.0, 1.4, band) * 0.68);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.045, 0.043, 0.014), vec3(0.13, 0.1, 0.025), speck), smoothstep(1.0, 0.55, band) * 0.9);
    float soaked = smoothstep(0.55, 0.1, vGround.y + (grain - 0.5) * 0.4);
    diffuseColor.rgb *= 1.0 - 0.4 * soaked;
    float gloss = soaked * 0.3;`,
};

/** Matériau terrestre avec perspective aérienne accordée au ciel et ombres des nuages. @param surface 'sand', 'rock' ou null */
export function hazeMaterial(sky, extra = {}, surface = null) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.5, ...extra });
  m.onBeforeCompile = (sh) => {
    const { uHorizon, uMist, uClouds, uCloudShift, uCloudShade, uCover, uTime, uTide } = sky.uniforms;
    Object.assign(sh.uniforms, { uHaze: uHorizon, uMist, uClouds, uCloudShift, uCloudShade, uCover, uTime, uTide });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHazeDist;\nvarying vec3 vGround;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vHazeDist = length(mvPosition.xyz);
        vec4 ground = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          ground = instanceMatrix * ground;
        #endif
        vGround = (modelMatrix * ground).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying float vHazeDist;
        varying vec3 vGround;
        uniform vec3 uHaze;
        uniform float uMist;
        uniform float uTime;
        uniform float uTide;
        uniform sampler2D uClouds;
        ${CLOUD_GLSL}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb *= cloudShade(vGround.xz);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, 1.0 - exp(-pow(vHazeDist * 0.00036 * uMist, 1.15)));`);
    if (surface) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${SURFACES[surface]}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= 1.0 - gloss;');
    }
  };
  m.customProgramCacheKey = () => `haze-${surface}`;
  return m;
}
