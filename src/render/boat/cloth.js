// Toile à voile : une part de la lumière reçue sur une face ressort par l'autre. Dessin seulement.
import * as THREE from 'three';
import { paintShader } from './sail-paint.js';

/** Part de la lumière diffuse qui traverse la toile. Estimée : aucune mesure sur les voiles du J/80. */
export const THROUGH = { sail: 0.3, spi: 0.36 };

/** Irrégularité de la toile : elle étale le passage de l'ombre à la lumière, là où le soleil la rase. Estimée. */
const UNEVEN = 0.35;

// Lumière reçue par la face cachée : soleil et ciel. Rien n'est émis : sans lumière, la toile reste noire.
const BACKLIT = /* glsl */ `
  #include <lights_fragment_end>
  {
    vec3 cloth = BRDF_Lambert(material.diffuseContribution);
    vec3 behind = ambientLightColor;
    vec3 grazing = vec3(0.0);
    #if NUM_DIR_LIGHTS > 0
      for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
        float d = dot(geometryNormal, directionalLights[i].direction);
        float even = 0.5 * (sqrt(d * d + ${UNEVEN ** 2}) - abs(d)); // moyenne sur des pentes un peu dispersées
        grazing += directionalLights[i].color * even;
        behind += directionalLights[i].color * (saturate(-d) + even);
      }
    #endif
    #if NUM_HEMI_LIGHTS > 0
      for (int i = 0; i < NUM_HEMI_LIGHTS; i++) behind += getHemisphereLightIrradiance(hemisphereLights[i], -geometryNormal);
    #endif
    reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse + grazing * cloth, behind * cloth, uThrough);
    reflectedLight.indirectDiffuse *= 1.0 - uThrough;
  }`;

/** @param through part de lumière qui traverse, 0 à 1 @param paint coutures et décorations, voir sail-paint.js */
export function clothMaterial(color, roughness, through, paint = null) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide, map: paint?.map ?? null });
  m.userData.detail = { value: 1 }; // 0 : toile unie, foc roulé
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uThrough = { value: through };
    sh.fragmentShader = `uniform float uThrough;\n${sh.fragmentShader.replace('#include <lights_fragment_end>', BACKLIT)}`;
    if (paint) paintShader(sh, paint, m.userData.detail);
  };
  m.customProgramCacheKey = () => `cloth${paint ? (paint.mark ? '-numero' : '-peinte') : ''}`;
  return m;
}
