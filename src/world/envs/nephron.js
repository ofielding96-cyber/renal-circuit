import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { curve, tubeMesh, flowAlong, vesselMat, labelSprite } from '../renalkit.js';

// One nephron and its blood supply (tissue scale). Representative model: shape and connections are faithful,
// proportions are simplified and it is NOT to scale (the real loop is far longer relative to its width).
// Order of the tubule: Bowman’s capsule → PCT → descending limb → loop → ascending limb → DCT → collecting duct.
// The loop never connects straight to the collecting duct. Blood: afferent arteriole → glomerulus → efferent arteriole →
// peritubular capillaries / vasa recta → venule. Blood and filtrate are always in separate tubes.
export const NEPHRON_PATH = () => {
  const p = [];
  const wig = (c, r, n, h, z0 = 0) => { for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 3.2; p.push(V(c.x + Math.cos(a) * r + i * 0.6, c.y + Math.sin(a) * r * 0.7 - i * h, c.z + Math.sin(a * 1.7) * r * 0.6 + z0)); } };
  p.push(V(1.6, 9.2, 0.4));                          // capsule outlet
  wig(V(6, 10, 0), 2.4, 10, 0.25);                   // PCT convolutions
  p.push(V(12, 4, 0), V(12, -10, 0), V(12.2, -26, 0)); // descending limb
  p.push(V(13.5, -30, 0));                           // hairpin
  p.push(V(15, -26, 0), V(15, -10, 0), V(15, 4, 0)); // ascending limb
  p.push(V(11, 12, 1.5), V(4.2, 13.2, 1.2));         // back up to touch its own glomerulus
  wig(V(9, 15.5, 1.2), 1.8, 7, -0.1, 0.5);           // DCT convolutions
  p.push(V(20.5, 15.5, 0.5), V(22, 14.5, 0));        // joins collecting duct
  return p;
};

export function buildNephron(ctx) {
  const { q, low } = ctx, rand = rng(12);
  const env = makeEnv('nephron', { unitUm: null, radius: 90, fog: { color: 0x1b1420, density: 0.008 } });
  const G = env.group;
  addLights(G, { sky: 0xfff2f6, ground: 0x281830, hemi: 1.3, key: 1.4, keyPos: [20, 40, 40] });
  // faint tissue background planes: cortex (top) / medulla (below y = 0)
  const bg = (y0, y1, c, name) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(90, y1 - y0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.18, depthWrite: false })); m.position.set(10, (y0 + y1) / 2, -8); m.userData.noPick = true; G.add(m); const l = labelSprite(name, { scale: 3 }); l.position.set(-26, y1 - 3, -6); G.add(l); };
  bg(0, 24, 0xc06050, 'Cortex'); bg(-42, 0, 0x803048, 'Medulla');

  // tubule (filtrate side): pale, translucent
  const tubMat = bioMat({ color: 0xf0d9a0, opacity: 0.6, rimStrength: 0.45, rim: 0xfff0c0, roughness: 0.5, key: 'tubule', depthWrite: false });
  const pathPts = NEPHRON_PATH();
  const tubC = curve(pathPts);
  const tubule = tubeMesh(tubC, 0.75, tubMat, low ? 260 : 520, low ? 8 : 14); tubule.userData.pick = 'kidney tubule'; tubule.renderOrder = 2; G.add(tubule);
  const ductC = curve([[22, 24, 0], [22, 14.5, 0], [22, -10, 0], [22.4, -40, 0]]);
  const duct = tubeMesh(ductC, 1.25, bioMat({ color: 0xe8cc88, opacity: 0.6, rimStrength: 0.45, key: 'duct', depthWrite: false }), 80, 16); duct.userData.pick = 'collecting duct'; duct.renderOrder = 2; G.add(duct);
  // Bowman’s capsule: a cup (open sphere) around the glomerulus
  const capG = new THREE.SphereGeometry(2.6, 32, 20, 0, Math.PI * 2, 0.55, Math.PI - 0.55); capG.rotateZ(Math.PI / 2 + 0.35);
  const cap = new THREE.Mesh(capG, bioMat({ color: 0xf0d9a0, opacity: 0.45, side: THREE.DoubleSide, rimStrength: 0.5, key: 'bowman', depthWrite: false })); cap.position.set(0, 10, 0); cap.userData.pick = 'Bowman’s capsule'; G.add(cap);
  // glomerulus: knot of capillary loops
  const glom = new THREE.Group(); glom.position.set(0, 10, 0); G.add(glom);
  const art = vesselMat(0xc8282c, { key: 'nart' }), ven = vesselMat(0x4050b0, { key: 'nven' });
  for (let i = 0; i < (low ? 6 : 11); i++) {
    const pts = []; const a0 = rand() * 6, b0 = rand() * 6;
    for (let k = 0; k <= 10; k++) { const t = k / 10 * Math.PI * 2; pts.push(V(Math.cos(t + a0) * 1.5 * Math.sin(t * 0.5 + b0), Math.sin(t + b0) * 1.5, Math.cos(t * 1.5 + a0) * 1.4).multiplyScalar(0.95)); }
    const t = tubeMesh(curve(pts, true), 0.32, art, 40, 8); t.userData.pick = 'glomerulus (capillaries)'; glom.add(t);
  }
  // afferent (wider) and efferent (narrower) arterioles
  const affC = curve([[-14, 18, 0], [-6, 14, 0], [-2.2, 11.2, 0], [-0.8, 10.5, 0]]), effC = curve([[-0.6, 9.4, 0.3], [-2.4, 8, 0.5], [-5, 5.5, 1], [-3, 2, 2], [4, 1.5, 3], [10, 6, 3]]);
  const aff = tubeMesh(affC, 0.75, art, 40, 12); aff.userData.pick = 'afferent arteriole'; G.add(aff);
  const eff = tubeMesh(effC, 0.5, art, 50, 10); eff.userData.pick = 'efferent arteriole'; G.add(eff);
  // peritubular capillaries winding round the PCT and DCT, and vasa recta beside the loop
  const capMat = vesselMat(0xb03050, { key: 'ncap' });
  const ptcC = [];
  for (let i = 0; i < (low ? 4 : 7); i++) {
    const pts = [V(10, 6, 3)]; for (let k = 1; k <= 8; k++) pts.push(V(2 + k * 2.2 + (rand() - 0.5) * 2, 7 + Math.sin(k + i) * 4 + (rand() - 0.5) * 3, (rand() - 0.5) * 6));
    pts.push(V(26, 20, -2)); const c = curve(pts); ptcC.push(c); const t = tubeMesh(c, 0.28, capMat, 50, 6); t.userData.pick = 'capillary (around the tubule)'; G.add(t);
  }
  const vrC = curve([[10, 6, 3], [10.4, -10, 2.5], [10.6, -31, 1.5], [13.5, -33, 1.6], [16.4, -31, 1.5], [16.8, -10, 2.5], [17.5, 4, 2], [26, 20, -2]]);
  const vr = tubeMesh(vrC, 0.32, capMat, 120, 6); vr.userData.pick = 'capillary beside the loop (vasa recta)'; G.add(vr);
  const veinC = curve([[26, 20, -2], [30, 23, -2], [40, 26, -2]]);
  const vein = tubeMesh(veinC, 0.8, ven, 20, 10); vein.userData.pick = 'venule (to the renal vein)'; G.add(vein);

  // flows: filtrate (amber small particles, mixed substances) and blood (red discs)
  const fFlow = flowAlong(tubC, { types: [{ id: 'water', n: low ? 40 : 90, size: 0.42 }, { id: 'urea', n: low ? 12 : 26, size: 0.45 }, { id: 'glucose', n: low ? 6 : 12, size: 0.45 }, { id: 'ions', n: low ? 8 : 18, size: 0.4 }], radius: 0.45, speed: 0.018, rand });
  const dFlow = flowAlong(ductC, { types: [{ id: 'water', n: low ? 12 : 26, size: 0.5 }, { id: 'urea', n: low ? 8 : 16, size: 0.5 }], radius: 0.8, speed: 0.03, rand });
  // glucose is all reabsorbed in the PCT: hide glucose particles beyond the first ~28 % of the path
  const gl = fFlow.meshes.glucose;
  const bFlows = [flowAlong(affC, { types: [{ id: 'rbc', n: low ? 8 : 16, size: 0.45 }], radius: 0.35, speed: 0.12, rand }), flowAlong(effC, { types: [{ id: 'rbc', n: low ? 8 : 14, size: 0.35 }], radius: 0.2, speed: 0.1, rand }),
    ...ptcC.slice(0, low ? 2 : 4).map(c => flowAlong(c, { types: [{ id: 'rbc', n: 8, size: 0.3 }], radius: 0.1, speed: 0.06, rand })), flowAlong(vrC, { types: [{ id: 'rbc', n: low ? 10 : 20, size: 0.3 }], radius: 0.1, speed: 0.03, rand }),
    flowAlong(veinC, { types: [{ id: 'rbc', n: 8, size: 0.45 }], radius: 0.4, speed: 0.1, rand })];
  [fFlow, dFlow, ...bFlows].forEach(f => G.add(f.group));
  // labels
  const lab = (t, p, s = 1) => { const l = labelSprite(t, { scale: s * 2.2 }); l.position.copy(p); G.add(l); return l; };
  const labels = [lab('Glomerulus in Bowman’s capsule', V(-2, 14.5, 2), 0.9), lab('Proximal convoluted tubule (PCT)', V(7, 4.8, 3), 0.9), lab('Loop of Henle', V(13.5, -35, 1), 1),
    lab('Distal convoluted tubule (DCT)', V(10, 19.5, 2), 0.9), lab('Collecting duct', V(26.5, -20, 1), 1), lab('Afferent arteriole', V(-12, 20, 1), 0.85), lab('Efferent arteriole', V(-7, 4.8, 2), 0.85)];
  const legend = lab('Amber tube = filtrate pathway · red vessels = blood pathway', V(10, 28, 0), 1.1);
  env.params = { path: 'both', labels: true };
  const fade = (objs, on) => objs.forEach(o => o.traverse(m => { if (m.material && !m.userData.label) { if (m.material.userData.base == null) m.material.userData.base = m.material.opacity; m.material.transparent = true; m.material.opacity = on ? m.material.userData.base : 0.12; } }));
  const bloodObjs = () => G.children.filter(o => o.userData.pick && /arteriole|capillar|glomerulus|venule/.test(o.userData.pick)).concat([glom, ...bFlows.map(f => f.group)]);
  env.onSet.path = (v) => { fade([tubule, duct, cap, fFlow.group, dFlow.group], v !== 'blood'); fade(bloodObjs(), v !== 'filtrate'); };
  env.onSet.labels = (v) => labels.forEach(l => { l.visible = v; });
  env.updaters.push((dt) => {
    fFlow.update(dt); dFlow.update(dt); bFlows.forEach(f => f.update(dt));
    // glucose leaves the tubule in the PCT (reabsorbed): park its instances out of sight beyond that point
    const M = new THREE.Matrix4(); for (let i = 0; i < gl.count; i++) { gl.getMatrixAt(i, M); const p = V().setFromMatrixPosition(M); if (p.y < 6.5 || p.x > 11) { M.makeScale(0, 0, 0); gl.setMatrixAt(i, M); } }
    gl.instanceMatrix.needsUpdate = true;
  });
  env.anchors = { tubule: V(6, 12.8, 2.2), efferent: V(-3.4, 7.2, 1.2), dct: V(18.5, 16.8, 2) };
  env.vps = { n_overview: vp([8, -4, 72], [9, -6, 0]), n_dct: vp([16, 17, 24], [17, 14, 0]) };
  return env;
}
