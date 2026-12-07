import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { cellSheetTexture, liningTexture, tiled } from '../textures.js';
import { curve, tubeMesh, flowAlong, subGeo, subMat, PICK, labelSprite } from '../renalkit.js';

// Loop of Henle in the medulla (tissue scale; representative, NOT to scale). y = 0 is the cortex/medulla boundary;
// the loop dips to y = −110.
// V1.1 rebuild: the two limbs are clearly different – the descending limb is a THIN tube with flat cells (permeable to
// water), the ascending limb a THICK tube of cuboidal cells (pumps out ions, impermeable to water). A capillary loop
// (vasa recta) runs beside it, a collecting duct runs parallel, and neighbouring tubules give the striped look of the
// medulla. At the hairpin stop the near half of every tube is cut away so the flow inside can be seen.
// The optional colour overlay shows the tissue fluid getting saltier with depth, with a legend. It is a DISPLAY of a
// known result: the countercurrent mechanism that builds the gradient is NOT simulated (Beyond GCSE). At GCSE: “more
// water and ions are reabsorbed”.
const DEP = 110;

export function buildLoop(ctx) {
  const { low } = ctx, rand = rng(64);
  const env = makeEnv('loop', { unitUm: null, radius: 160, fog: { color: 0x2a1c22, density: 0.0045 } });
  const G = env.group;
  addLights(G, { sky: 0xfff2ee, ground: 0x3a2830, hemi: 1.35, key: 1.35, fill: 0.6, keyPos: [40, 30, 70] });
  const cut = new THREE.Plane(V(0, 0, -1), 1000), clip = [cut];
  const thinTex = cellSheetTexture({ base: '#ecd8b0', edge: '#a88a62', nucleus: '#8a6a8a', cells: 6, elong: 2.6, seed: 61, tone: 0.08 });
  const thickTex = cellSheetTexture({ base: '#cc8a5c', edge: '#7a4a2c', nucleus: '#6a4a7a', cells: 9, seed: 62 });
  const ductTex = cellSheetTexture({ base: '#c4d8e0', edge: '#6a8a9a', nucleus: '#6a5a96', cells: 8, seed: 63 });
  const vesTex = liningTexture({ tint: '#d27682', gx: 6, gy: 6, seed: 64 }); // flattened endothelium (Bloodstream lining)
  const tmat = (tex, ru, rv, extra = {}) => bioMat({ color: 0xffffff, map: tiled(tex.map, ru, rv), bumpMap: tiled(tex.bump, ru, rv), bumpScale: 0.5, roughness: 0.7, side: THREE.DoubleSide, clip, mottle: 0.1, rimStrength: 0.15, ...extra });

  // descending limb → hairpin → thin start of the ascending limb → thick ascending limb
  const desc = curve([[-8, 14, 0], [-8, -40, 0], [-8, -DEP + 8, 0], [-6, -DEP, 0], [0, -DEP - 3, 0], [6, -DEP, 0], [8, -DEP + 8, 0], [8, -40, 0], [8, 14, 0]]);
  const thinPart = curve([[-8, 14, 0], [-8, -40, 0], [-8, -DEP + 8, 0], [-6, -DEP, 0], [0, -DEP - 3, 0], [6, -DEP, 0], [8, -DEP + 8, 0], [8, -DEP + 26, 0]]);
  const thin = tubeMesh(thinPart, 2.4, tmat(thinTex, 40, 2), low ? 100 : 200, low ? 12 : 20); thin.userData.pick = 'loop of Henle (descending limb: thin, lets water out)'; G.add(thin);
  const ascC = curve([[8, -DEP + 24, 0], [8, -40, 0], [8, 14, 0]]);
  const thick = tubeMesh(ascC, 3.9, tmat(thickTex, 18, 2), low ? 40 : 80, low ? 14 : 24); thick.userData.pick = 'ascending limb (thick: pumps out ions)'; G.add(thick);
  const ductC = curve([[26, 16, 0], [26, -40, 0], [26.5, -DEP - 22, 0]]);
  const duct = tubeMesh(ductC, 3.6, tmat(ductTex, 18, 2), low ? 40 : 80, low ? 14 : 24); duct.userData.pick = 'collecting duct'; G.add(duct);
  const vrC = curve([[-18, 14, 0], [-18, -40, 0], [-17, -DEP - 4, 0], [-11, -DEP - 10, 0], [-4.5, -DEP - 5, 0], [-2.6, -60, 0], [-2.4, 14, 0]]); // on the section plane, so its RBCs are always inside a visible vessel
  const vr = tubeMesh(vrC, 1.7, tmat(vesTex, 8, 1), low ? 100 : 180, 12); vr.userData.pick = 'capillary beside the loop (vasa recta)'; G.add(vr);

  // medulla: neighbouring loops and ducts behind, all running the same way (the striped look of the medulla)
  const bgMat = bioMat({ color: 0xffffff, map: tiled(thinTex.map, 40, 2), roughness: 0.85, mottle: 0.12 });
  const bgDuct = bioMat({ color: 0xffffff, map: tiled(ductTex.map, 20, 2), roughness: 0.85, mottle: 0.12 });
  for (let i = 0; i < (low ? 8 : 16); i++) {
    const x = -70 + i * 10 + (rand() - 0.5) * 4, z = -26 - rand() * 30, r = i % 4 === 3 ? 3.4 : 2.2 + rand() * 1.2;
    const c = curve([[x, 30, z], [x + (rand() - 0.5) * 3, -50, z], [x + (rand() - 0.5) * 3, -DEP - 30, z]]);
    const t = tubeMesh(c, r, i % 4 === 3 ? bgDuct : bgMat, 20, 10); t.userData.pick = i % 4 === 3 ? 'another collecting duct' : 'another nephron’s loop'; G.add(t);
  }
  const medTex = cellSheetTexture({ base: '#b89aa0', edge: '#7a5a64', nucleus: '#6a4a6a', cells: 10, seed: 66, elong: 0.5 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(320, 260), new THREE.MeshLambertMaterial({ map: tiled(medTex.map, 6, 5) }));
  back.position.set(0, -50, -70); back.userData.noPick = true; G.add(back);

  // tissue fluid gradient (optional overlay, Beyond GCSE) with its legend
  const gc = document.createElement('canvas'); gc.width = 4; gc.height = 256; const gx = gc.getContext('2d');
  const grad = gx.createLinearGradient(0, 0, 0, 256); grad.addColorStop(0, '#5aa0c8'); grad.addColorStop(1, '#f0a020'); gx.fillStyle = grad; gx.fillRect(0, 0, 4, 256);
  const gradTex = new THREE.CanvasTexture(gc); gradTex.colorSpace = THREE.SRGBColorSpace;
  const overlay = new THREE.Mesh(new THREE.PlaneGeometry(110, DEP + 20), new THREE.MeshBasicMaterial({ map: gradTex, transparent: true, opacity: 0.4, depthWrite: false })); overlay.position.set(4, -DEP / 2 + 2, -14); overlay.userData.noPick = true; G.add(overlay);
  const legend = new THREE.Group();
  [['Tissue fluid concentration (Beyond GCSE)', 22, 'rgba(10,20,30,0.85)'], ['Blue ≈ same as blood (≈ 300)', 8, 'rgba(40,90,130,0.9)'], ['Amber ≈ 4 × blood (≈ 1200) at the tip', -DEP + 2, 'rgba(150,90,10,0.9)'],
    ['Colour shows a known result: the mechanism is NOT simulated', -DEP - 14, 'rgba(60,30,30,0.85)']].forEach(([t, y, bg]) => { const l = labelSprite(t, { bg, px: 0.032 }); l.position.set(-34, y, -12); l.center.set(0.5, 0.5); legend.add(l); });
  G.add(legend);

  // flows (sparse, so the tubes stay readable)
  const filt = flowAlong(desc, { types: [{ id: 'water', n: low ? 14 : 30, size: 1.0 }, { id: 'urea', n: low ? 5 : 10, size: 1.1 }, { id: 'ions', n: low ? 6 : 14, size: 0.9 }], radius: 1.3, speed: 0.02, rand });
  const dflow = flowAlong(ductC, { types: [{ id: 'water', n: low ? 8 : 16, size: 1.0 }, { id: 'urea', n: low ? 4 : 8, size: 1.1 }], radius: 2.0, speed: 0.025, rand });
  const bflow = flowAlong(vrC, { types: [{ id: 'rbc', n: low ? 8 : 18, size: 1.1, radius: 0.2 }], radius: 0.4, speed: 0.02, rand });
  G.add(filt.group, dflow.group, bflow.group);
  if (ctx.camera) { filt.hideNear = { cam: ctx.camera, r: 4 }; bflow.hideNear = { cam: ctx.camera, r: 3 }; }
  // water leaving the descending limb (osmosis) and ions pumped out of the ascending limb → carried off by the capillary
  const out = [];
  const mk = (id, n, size) => { const m = new THREE.InstancedMesh(subGeo(id, size), subMat(id), n); m.userData.pick = PICK[id]; m.frustumCulled = false; G.add(m); for (let i = 0; i < n; i++) out.push({ id, m, i, t: rand(), y: -10 - rand() * (DEP - 20), z: (rand() - 0.5) * 2 }); };
  mk('water', low ? 8 : 18, 1.0); mk('ions', low ? 6 : 14, 0.9);
  const M = new THREE.Matrix4(), P = V(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1), E = new THREE.Euler();
  const labels = new THREE.Group(); G.add(labels);
  const lb = (t, p) => { const l = labelSprite(t); l.position.copy(p); labels.add(l); };
  lb('Descending limb (thin): water leaves', V(-30, -DEP + 30, 6)); lb('Ascending limb (thick): ions pumped out – no water can leave', V(30, -DEP + 42, 6)); lb('Capillary (vasa recta)', V(-30, -DEP - 6, 8)); lb('Collecting duct', V(40, -DEP + 14, 4));
  env.params = { gradient: false, labels: true };
  env.onSet.gradient = (v) => { overlay.visible = v; legend.visible = v; };
  env.set('gradient', false);
  env.onEnterVp = (id) => { const c = id === 'l_bottom'; cut.constant = c ? 0 : 1000; labels.visible = c; };
  env.updaters.push((dt, t) => {
    filt.update(dt); dflow.update(dt); bflow.update(dt);
    for (const o of out) {
      o.t += dt * 0.12; if (o.t > 1) { o.t = 0; o.y = -10 - rand() * (DEP - 20); }
      // water: descending limb (x = −8) → tissue → capillary (x = −18). ions: ascending limb (x = 8) → tissue → capillary (x = −3)
      if (o.id === 'water') P.set(-8 - o.t * 10, o.y, o.z + o.t * 6); else P.set(8 - o.t * 11, o.y, o.z + o.t * 7.5);
      Q.setFromEuler(E.set(t + o.i, t, 0)); M.compose(P, Q, S1); o.m.setMatrixAt(o.i, M);
    }
    out.forEach(o => { o.m.instanceMatrix.needsUpdate = true; });
  });
  env.anchors = { loop: V(-8, -30, 3), gradient: V(0, -DEP - 6, 4), vasa: V(-18, -60, 2.5) };
  env.vps = {
    l_desc: vp([-8, 10, 0], [-8, -40, 0.3]),
    l_bottom: vp([6, -DEP + 22, 92], [4, -DEP + 12, 0]),
    l_vessel: vp([-18, -20, 0], [-17.6, -80, -0.3])
  };
  env.hsRange = 140;
  return env;
}
