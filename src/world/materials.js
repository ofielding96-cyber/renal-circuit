import * as THREE from 'three';

// Shared material factory for biological structures.
// Based on the Digestive Expedition wall material: MeshStandardMaterial with a
// world-space mottling term (living tissue is never a flat colour) and a soft
// rim term (membranes catch light at grazing angles). No bloom, low specular,
// so organelles read as soft, wet biological material rather than glossy plastic.

export const bioUniforms = { uTime: { value: 0 } };
const cache = new Map();

export function bioMat({
  color = 0xcccccc, roughness = 0.72, metalness = 0, opacity = 1, side = THREE.FrontSide,
  mottle = 0.22, mottleScale = 1.0, rim = 0xffffff, rimStrength = 0.12, emissive = 0x000000, emissiveIntensity = 0,
  map = null, bumpMap = null, bumpScale = 0.4, vertexColors = false, depthWrite, key = null, flatShading = false, clip = null
} = {}) {
  const k = key && JSON.stringify([key, color, opacity, side, rimStrength, mottle]);
  if (k && cache.has(k)) return cache.get(k);
  const transparent = opacity < 1;
  const mat = new THREE.MeshStandardMaterial({
    color, roughness, metalness, transparent, opacity, side, emissive, emissiveIntensity, map, bumpMap, bumpScale,
    vertexColors, flatShading, depthWrite: depthWrite ?? !transparent, clippingPlanes: clip
  });
  const rimU = { uRimColor: { value: new THREE.Color(rim) }, uRim: { value: rimStrength }, uMottle: { value: mottle }, uMScale: { value: mottleScale } };
  mat.userData.rim = rimU;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, bioUniforms, rimU);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uRimColor; uniform float uRim; uniform float uMottle; uniform float uMScale;
        varying vec3 vWPos;
        float hsh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hsh(i), hsh(i + vec3(1,0,0)), f.x), mix(hsh(i + vec3(0,1,0)), hsh(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hsh(i + vec3(0,0,1)), hsh(i + vec3(1,0,1)), f.x), mix(hsh(i + vec3(0,1,1)), hsh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float mt = 0.6 * vnoise(vWPos * 0.9 * uMScale) + 0.4 * vnoise(vWPos * 3.1 * uMScale);
        diffuseColor.rgb *= (1.0 - uMottle * 0.5) + uMottle * mt;`)
      .replace('#include <opaque_fragment>', `
        float rimF = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
        outgoingLight += uRimColor * rimF * uRim;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'bio' + (transparent ? 't' : 'o') + (vertexColors ? 'v' : '') + (map ? 'm' : '') + (bumpMap ? 'b' : '');
  if (k) cache.set(k, mat);
  return mat;
}

/** translucent membrane: double-sided, soft rim, no depth write (so contents remain visible) */
export function membraneMat(color, opacity = 0.32, rimStrength = 0.35, extra = {}) {
  return bioMat({ color, opacity, side: THREE.DoubleSide, rim: color, rimStrength, roughness: 0.55, mottle: 0.15, ...extra });
}

export function plainMat(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...extra }); }
