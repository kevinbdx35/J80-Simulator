// Haubans, étai, pataras, filières et chandeliers : à leur vrai diamètre de près, jamais plus fins qu'un pixel de loin. Un câble de 4 mm ne se casse donc plus en pointillés.
import * as THREE from 'three';
import { standingRigging } from './model.js';

const THIN = 1.1; // largeur minimale (pixels)
const UP = new THREE.Vector3(0, 1, 0);

/** Câble élargi : d'autant plus transparent, pour ne pas paraître plus gros. Racine carrée réglée à l'œil : sans elle, il disparaîtrait de loin. */
function material() {
  const m = new THREE.MeshStandardMaterial({ color: '#b9c2c8', roughness: 0.42, metalness: 0.05, transparent: true, depthWrite: false });
  m.userData.pixel = { value: 0 }; // taille d'un pixel à 1 m (m)
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPixel = m.userData.pixel;
    shader.vertexShader = `uniform float uPixel;\nvarying float vThin;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 core = modelViewMatrix * instanceMatrix * vec4(0.0, transformed.y, 0.0, 1.0);
      float need = ${(THIN / 2).toFixed(3)} * uPixel * -core.z / length(instanceMatrix[0].xyz);
      float wide = max(1.0, need);
      mvPosition.xyz = core.xyz + (mvPosition.xyz - core.xyz) * wide;
      gl_Position = projectionMatrix * mvPosition;
      vThin = 1.0 / wide;
      // Trop fin pour montrer un côté clair et un côté sombre : ils alterneraient d'un pixel à l'autre. Tout le câble prend la teinte de la face vue.
      vec3 axis = normalize((modelViewMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      vec3 eye = normalize(-core.xyz);
      vNormal = normalize(mix(vNormal, normalize(eye - axis * dot(eye, axis)), smoothstep(0.3, 0.9, need)));`);
    shader.fragmentShader = `varying float vThin;\n${shader.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\n      diffuseColor.a *= sqrt(vThin);');
  };
  return m;
}

export function wires() {
  const list = standingRigging();
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), material(), list.length);
  const [a, b, along, place, turn, size] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
  list.forEach(([from, to, wide], i) => {
    a.set(...from);
    b.set(...to);
    along.subVectors(b, a);
    const long = along.length();
    mesh.setMatrixAt(i, place.compose(a.add(b).multiplyScalar(0.5), turn.setFromUnitVectors(UP, along.normalize()), size.set(wide / 2, long, wide / 2)));
  });
  mesh.receiveShadow = true; // sans ombre portée : plus fine qu'un point de la carte d'ombre, elle dessinait des pointillés sur le pont
  const screen = new THREE.Vector2();
  // L'écran et le reflet dans l'eau n'ont pas la même finesse.
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const height = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(screen).y;
    mesh.material.userData.pixel.value = 2 / (camera.projectionMatrix.elements[5] * height);
  };
  return mesh;
}
