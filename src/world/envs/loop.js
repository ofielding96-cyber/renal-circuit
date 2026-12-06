import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { curve, tubeMesh, flowAlong, subGeo, subMat, PICK, labelSprite } from '../renalkit.js';

// Loop of Henle in the medulla (tissue scale; representative, not to scale). y = 0 is the cortex/medulla boundary;
// the loop dips to y = −110. Descending limb (thin, permeable to water) on the left, ascending limb (thicker wall,
// pumps out ions, impermeable to water) on the right, a capillary loop (vasa recta) beside it and a collecting duct.
// The colour gradient of the tissue fluid (advanced overlay) shows the medulla getting saltier with depth.
// Mechanism (countercurrent multiplication) is BEYOND GCSE: at GCSE, “more water and ions are reabsorbed”.
const DEP = 110;

export function buildLoop(ctx) {
  const { q, low } = ctx, rand = rng(64);
  const env = makeEnv('loop', { unitUm: null, radius: 160, fog: { color: 0x26121c, density: 0.009 } });
  const G = env.group;
  addLights(G, { sky: 0xffeef2, ground: 0x301828, hemi: 1.35, key: 1.3, keyPos: [30, 20, 60] });
  const desc = curve([[-8, 10, 0], [-8, -40, 0], [-8, -DEP + 6, 0], [-6, -DEP, 0], [0, -DEP - 3, 0], [6, -DEP, 0], [8, -DEP + 6, 0], [8, -40, 0], [8, 10, 0]]);
  const thinMat = bioMat({ color: 0xf0d9a0, opacity: 0.45, side: THREE.DoubleSide, rimStrength: 0.5, key: 'thin', depthWrite: false });
  const loopMesh = tubeMesh(desc, 2.6, thinMat, 200, 20); loopMesh.userData.pick = 'loop of Henle'; loopMesh.renderOrder = 2; G.add(loopMesh);
  // thick ascending wall: an outer sleeve on the right-hand limb, cells with many mitochondria (pumping ions)
  const ascC = curve([[8, -DEP + 30, 0], [8, -40, 0], [8, 10, 0]]);
  const sleeve = tubeMesh(ascC, 3.6, bioMat({ color: 0xd89a6a, opacity: 0.55, side: THREE.DoubleSide, key: 'thick', depthWrite: false }), 60, 20); sleeve.userData.pick = 'ascending limb (pumps out ions)'; G.add(sleeve);
  const ductC = curve([[26, 12, 0], [26, -40, 0], [26.5, -DEP - 20, 0]]);
  const duct = tubeMesh(ductC, 3.4, bioMat({ color: 0xe8cc88, opacity: 0.45, side: THREE.DoubleSide, key: 'lduct', depthWrite: false }), 60, 20); duct.userData.pick = 'collecting duct'; G.add(duct);
  const vrC = curve([[-17, 10, 6], [-17, -40, 6], [-16, -DEP - 4, 5], [-11, -DEP - 9, 5], [-6, -DEP - 5, 5], [-4, -60, 7], [-3, 10, 8]]);
  const vr = tubeMesh(vrC, 1.6, membraneMat(0xc83a4a, 0.5, 0.4, { key: 'vr' }), 160, 12); vr.userData.pick = 'capillary beside the loop (vasa recta)'; G.add(vr);
  // tissue fluid gradient (advanced overlay)
  const gc = document.createElement('canvas'); gc.width = 4; gc.height = 256; const gx = gc.getContext('2d');
  const grad = gx.createLinearGradient(0, 0, 0, 256); grad.addColorStop(0, '#3a6a8a'); grad.addColorStop(1, '#e0a020'); gx.fillStyle = grad; gx.fillRect(0, 0, 4, 256);
  const gradTex = new THREE.CanvasTexture(gc);
  const overlay = new THREE.Mesh(new THREE.PlaneGeometry(90, DEP + 20), new THREE.MeshBasicMaterial({ map: gradTex, transparent: true, opacity: 0.35, depthWrite: false })); overlay.position.set(4, -DEP / 2 + 2, -12); overlay.userData.noPick = true; G.add(overlay);
  const ovLabels = [['≈ 300 mOsm (same as blood)', 6], ['≈ 600', -45], ['≈ 1200 mOsm (4 × blood)', -DEP + 4]].map(([t, y]) => { const l = labelSprite(t, { scale: 3 }); l.position.set(-36, y, -10); G.add(l); return l; });
  const ovTitle = labelSprite('Advanced: tissue fluid concentration (beyond GCSE)', { scale: 3.2 }); ovTitle.position.set(4, 20, -10); G.add(ovTitle);
  // flows
  const filt = flowAlong(desc, { types: [{ id: 'water', n: low ? 40 : 100, size: 1.1 }, { id: 'urea', n: low ? 14 : 30, size: 1.2 }, { id: 'ions', n: low ? 16 : 40, size: 1.0 }], radius: 1.5, speed: 0.02, rand });
  const dflow = flowAlong(ductC, { types: [{ id: 'water', n: low ? 20 : 50, size: 1.1 }, { id: 'urea', n: low ? 10 : 24, size: 1.2 }], radius: 2.2, speed: 0.025, rand });
  const bflow = flowAlong(vrC, { types: [{ id: 'rbc', n: low ? 12 : 28, size: 1.2 }], radius: 0.6, speed: 0.02, rand });
  G.add(filt.group, dflow.group, bflow.group);
  // water leaving the descending limb (osmosis) and ions pumped out of the ascending limb → carried off by the capillary
  const out = [];
  const mk = (id, n, size) => { const m = new THREE.InstancedMesh(subGeo(id, size), subMat(id), n); m.userData.pick = PICK[id]; m.frustumCulled = false; G.add(m); for (let i = 0; i < n; i++) out.push({ id, m, i, t: rand(), y: -10 - rand() * (DEP - 20), z: (rand() - 0.5) * 3 }); };
  mk('water', low ? 16 : 40, 1.1); mk('ions', low ? 12 : 30, 1.0);
  const M = new THREE.Matrix4(), P = V(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1);
  env.params = { gradient: false, labels: true };
  env.onSet.gradient = (v) => { overlay.visible = v; ovLabels.forEach(l => { l.visible = v; }); ovTitle.visible = v; };
  env.set('gradient', false);
  env.updaters.push((dt, t) => {
    filt.update(dt); dflow.update(dt); bflow.update(dt);
    for (const o of out) {
      o.t += dt * 0.12; if (o.t > 1) { o.t = 0; o.y = -10 - rand() * (DEP - 20); }
      // water: descending limb (x = −8) → tissue → capillary (x = −16). ions: ascending limb (x = 8) → tissue → capillary (x = −4)
      if (o.id === 'water') P.set(-8 - o.t * 8, o.y, o.z + o.t * 5); else P.set(8 - o.t * 12, o.y, o.z + o.t * 7);
      Q.setFromEuler(new THREE.Euler(t + o.i, t, 0)); M.compose(P, Q, S1); o.m.setMatrixAt(o.i, M);
    }
    out.forEach(o => { o.m.instanceMatrix.needsUpdate = true; });
  });
  const lb = (t, p, s = 3) => { const l = labelSprite(t, { scale: s }); l.position.copy(p); G.add(l); return l; };
  lb('Descending limb: water leaves', V(-24, -20, 4)); lb('Ascending limb: ions pumped out', V(24, -30, 4)); lb('Capillary (vasa recta)', V(-30, -70, 8)); lb('Collecting duct', V(36, -60, 2));
  env.anchors = { loop: V(-8, -30, 4), gradient: V(0, -DEP - 6, 4), vasa: V(-16, -60, 9) };
  env.vps = {
    l_desc: vp([-8, 8, 0], [-8, -40, 0.2]),
    l_bottom: vp([4, -DEP + 10, 50], [1, -DEP + 2, 0]),
    l_vessel: vp([-17, -20, 6], [-16.5, -80, 5.5])
  };
  env.hsRange = 120;
  return env;
}
