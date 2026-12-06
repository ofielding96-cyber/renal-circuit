import * as THREE from 'three';
import { V } from './parts.js';

/**
 * Environment interface used by World:
 *   group, fog {color, density}, bounds(p) -> clamps p in place, solids [{c, r}],
 *   vps {id: {pos, look}}, anchors {name: Vector3}, update(dt, t), set(key, value),
 *   unitUm (µm represented by one world unit in this model, or null when illustrative only),
 *   walk (true = keep the camera at eye height, as in the laboratory)
 */
export function makeEnv(id, opts = {}) {
  const env = {
    id, group: new THREE.Group(), fog: { color: 0x101820, density: 0.01 }, solids: [], vps: {}, anchors: {},
    params: {}, unitUm: null, walk: false, speed: 1, updaters: [], onSet: {},
    bounds: (p) => { const r = opts.radius || 60; if (p.length() > r) p.setLength(r); },
    update(dt, t) { this.updaters.forEach(f => f(dt, t)); },
    set(k, v) { this.params[k] = v; if (this.onSet[k]) this.onSet[k](v); },
    ...opts
  };
  env.group.name = id;
  return env;
}

export function vp(pos, look) { return { pos: V(...pos), look: V(...look) }; }

/** standard soft biological lighting: hemisphere + key + fill; no harsh specular highlights */
export function addLights(group, { sky = 0xfff4e8, ground = 0x302018, hemi = 1.3, key = 1.6, keyColor = 0xffffff, fill = 0.6, fillColor = 0x9fc0ff, keyPos = [30, 50, 40] } = {}) {
  group.add(new THREE.HemisphereLight(sky, ground, hemi));
  const k = new THREE.DirectionalLight(keyColor, key); k.position.set(...keyPos); group.add(k);
  const f = new THREE.DirectionalLight(fillColor, fill); f.position.set(-keyPos[0], -keyPos[1] * 0.4, -keyPos[2]); group.add(f);
}

/** faint particles that fill the cytoplasm: it is a crowded solution, not empty space */
// Particles closer to the camera than fade[0] are invisible and fade in by fade[1] (world units), so that
// out-of-focus blobs never block the view while exploring inside a cell.
export function cytosol(count, sampler, color = 0xffffff, size = 0.25, opacity = 0.35, tex = null, { fade = [1.5, 5] } = {}) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { const p = sampler(i); pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, map: tex, sizeAttenuation: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFade = { value: new THREE.Vector2(fade[0], fade[1]) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uFade; varying float vFade;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFade = smoothstep(uFade.x, uFade.y, -mvPosition.z);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <alphatest_fragment>', 'diffuseColor.a *= vFade;\n#include <alphatest_fragment>');
  };
  m.customProgramCacheKey = () => 'cytosol-fade';
  return new THREE.Points(g, m);
}

/** keep p inside an axis-aligned box */
export function clampBox(p, min, max) { p.x = Math.min(max.x, Math.max(min.x, p.x)); p.y = Math.min(max.y, Math.max(min.y, p.y)); p.z = Math.min(max.z, Math.max(min.z, p.z)); }
