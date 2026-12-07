import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { cellSheetTexture, speckleTexture, tiled } from '../textures.js';
import { curve, tubeMesh, flowAlong, vesselMat, labelSprite } from '../renalkit.js';

// One nephron and its blood supply (tissue scale). Representative model: shape and connections are faithful,
// proportions are simplified and it is NOT to scale (the real loop is far longer relative to its width).
// Order of the tubule: Bowman’s capsule → PCT → descending limb → loop → ascending limb → DCT → collecting duct.
// The loop never connects straight to the collecting duct. Blood: afferent arteriole → glomerulus → efferent arteriole →
// peritubular capillaries / vasa recta → venule. Blood and filtrate are always in separate tubes.
// V1.1: the tubule is one continuous, opaque, textured tube laid out in depth layers so that nothing intersects:
// PCT convolutions at z ≈ −1, DCT convolutions in front at z ≈ +2, capillary networks behind (z ≈ −3.6) and in front
// (z ≈ +4.4) of them, vasa recta beside the loop at z ≈ +2.6. Cortex above y = 0, medulla below (textured backdrop).
export const NEPHRON_PATH = () => {
  const p = [];
  p.push(V(2.9, 9.6, 0), V(4.2, 9.8, -0.6));                                       // urinary pole → start of the PCT
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 3; p.push(V(4.6 + i * 0.5, 9.4 + Math.sin(a) * 2.2 - i * 0.28, -1 + Math.cos(a) * 0.9)); } // PCT convolutions
  p.push(V(11.6, 4.6, -0.6), V(12, -2, 0), V(12, -14, 0), V(12.1, -26, 0));          // descending limb
  p.push(V(12.8, -29, 0), V(13.5, -29.6, 0), V(14.2, -29, 0));                       // hairpin
  p.push(V(15, -26, 0.2), V(15, -10, 0.4), V(15, 2, 0.6), V(14.6, 9, 1.4));          // ascending limb
  p.push(V(10, 14, 2.4), V(3.2, 13.6, 2.6));                                          // passes its own glomerulus (vascular pole)
  for (let i = 1; i <= 9; i++) { const a = i / 9 * Math.PI * 2.5; p.push(V(4 + i * 1.6, 17 + Math.sin(a) * 1.6, 2.2 + Math.cos(a) * 0.7)); } // DCT convolutions
  p.push(V(20.4, 16.6, 1.2), V(21.6, 16, 0.4));                                       // joins the collecting duct
  return p;
};

export function buildNephron(ctx) {
  const { low } = ctx, rand = rng(12);
  const env = makeEnv('nephron', { unitUm: null, radius: 90, fog: { color: 0x221a22, density: 0.004 } });
  const G = env.group;
  addLights(G, { sky: 0xfff4f4, ground: 0x382838, hemi: 1.35, key: 1.45, fill: 0.6, keyPos: [20, 40, 50] });
  // backdrop: cortex (granular, glomeruli) above y = 0, medulla (striated) below, as real tissue rather than tinted glass
  const ctex = speckleTexture('#9c4a48', 'rgba(70,16,24,0.5)', 256, 1600, 4); ctex.repeat.set(3, 1);
  const cortex = new THREE.Mesh(new THREE.PlaneGeometry(110, 34), new THREE.MeshLambertMaterial({ map: ctex })); cortex.position.set(10, 17, -9); cortex.userData.noPick = true; G.add(cortex);
  const sc = document.createElement('canvas'); sc.width = 256; sc.height = 64; const sx = sc.getContext('2d'); sx.fillStyle = '#6a2a3a'; sx.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 256; i += 6) { sx.fillStyle = i % 12 ? 'rgba(200,120,130,0.35)' : 'rgba(40,10,20,0.4)'; sx.fillRect(i, 0, 3, 64); }
  const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace; stex.wrapS = stex.wrapT = THREE.RepeatWrapping; stex.repeat.set(4, 1);
  const medulla = new THREE.Mesh(new THREE.PlaneGeometry(110, 50), new THREE.MeshLambertMaterial({ map: stex })); medulla.position.set(10, -25, -9); medulla.userData.noPick = true; G.add(medulla);
  const zl = (t, y) => { const l = labelSprite(t, { bg: 'rgba(10,20,30,0.7)' }); l.position.set(-22, y, -8); G.add(l); return l; };
  const zoneLabels = [zl('Cortex', 30), zl('Medulla', -4)];

  // ---------------------------------------------------------------- tubule (filtrate side): opaque, textured, pale amber
  const tTex = cellSheetTexture({ base: '#ecc890', edge: '#a8804c', nucleus: '#8a6a7a', cells: 6, seed: 21, elong: 1.8 });
  const tubMat = bioMat({ color: 0xffffff, map: tiled(tTex.map, 160, 2), bumpMap: tiled(tTex.bump, 160, 2), bumpScale: 0.3, roughness: 0.6, rimStrength: 0.2, rim: 0xfff0c0, mottle: 0.1 });
  const pathPts = NEPHRON_PATH();
  const tubC = curve(pathPts);
  const tubule = tubeMesh(tubC, 0.72, tubMat, low ? 300 : 600, low ? 8 : 14); tubule.userData.pick = 'kidney tubule'; G.add(tubule);
  const dTex = cellSheetTexture({ base: '#c8dce4', edge: '#6a8a9a', nucleus: '#6a5a96', cells: 6, seed: 22 });
  const ductC = curve([[22, 26, 0], [22, 16, 0], [22, -10, 0], [22.4, -42, 0]]);
  const duct = tubeMesh(ductC, 1.25, bioMat({ color: 0xffffff, map: tiled(dTex.map, 30, 2), roughness: 0.6, rimStrength: 0.2, mottle: 0.1 }), 80, 16); duct.userData.pick = 'collecting duct'; G.add(duct);
  // Bowman’s capsule: an opaque cup, cut open towards the viewer, with the outlet to the PCT on its right
  const capT = cellSheetTexture({ base: '#e8d0a4', edge: '#a88a62', nucleus: '#8a6a8a', cells: 7, seed: 23 });
  const capG = new THREE.SphereGeometry(2.6, 40, 24, Math.PI * 0.5 + 0.9, Math.PI * 2 - 1.8, 0.5, Math.PI - 0.5);
  const cap = new THREE.Mesh(capG, bioMat({ color: 0xffffff, map: tiled(capT.map, 3, 2), roughness: 0.65, side: THREE.DoubleSide, rimStrength: 0.2, mottle: 0.1 })); cap.position.set(0, 10, 0); cap.userData.pick = 'Bowman’s capsule'; G.add(cap);
  // glomerulus: a small rounded tuft of capillary loops (non-intersecting lobules), vascular pole at the top
  const art = vesselMat(0xc8282c), ven = vesselMat(0x4050b0), capMat = vesselMat(0xb83a50);
  const glom = new THREE.Group(); glom.position.set(0, 10, 0); G.add(glom);
  const sph = (r, th, ph) => V(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th));
  const nl = low ? 5 : 7;
  for (let i = 0; i < nl; i++) {
    const th = i / nl * Math.PI * 2, h = Math.PI / nl * 0.5, pts = [V(-0.35, 1.9, 0)];
    for (let k = 0; k <= 4; k++) pts.push(sph(1.7, th - h, 0.6 + k * 0.5));
    for (let k = 4; k >= 0; k--) pts.push(sph(1.7, th + h, 0.6 + k * 0.5));
    pts.push(V(0.35, 1.9, 0));
    const t = tubeMesh(curve(pts), 0.26, capMat, 40, 6); t.userData.pick = 'glomerulus (capillaries)'; glom.add(t);
  }
  // afferent (wider) and efferent (narrower) arterioles at the vascular pole (top of the capsule)
  const affC = curve([[-14, 19, 0], [-6, 16, 0], [-1.6, 13.4, 0], [-0.35, 11.9, 0]]);
  const effC = curve([[0.35, 11.9, 0], [1.2, 13.4, -1], [2.6, 14.6, -3], [5, 15.2, -3.6], [9, 14.6, -3.6]]);
  const aff = tubeMesh(affC, 0.75, art, 40, 12); aff.userData.pick = 'afferent arteriole'; G.add(aff);
  const eff = tubeMesh(effC, 0.5, art, 50, 10); eff.userData.pick = 'efferent arteriole'; G.add(eff);
  // peritubular capillaries: a network behind the tubules (z ≈ −3.6) and a few in front (z ≈ +4.4); vasa recta by the loop
  const ptcC = [];
  for (let i = 0; i < (low ? 3 : 5); i++) {
    const zz = i % 2 ? 4.4 : -3.6, y0 = 6 + i * 2.6, pts = [V(9, 14.6, -3.6)];
    for (let k = 1; k <= 6; k++) pts.push(V(3 + k * 2.8, y0 + Math.sin(k * 1.3 + i) * 1.8, zz + Math.sin(k + i) * 0.3));
    pts.push(V(24.5, 21, zz < 0 ? -3 : 3), V(26, 22, 0)); const c = curve(pts); ptcC.push(c); const t = tubeMesh(c, 0.26, capMat, 60, 6); t.userData.pick = 'capillary (around the tubule)'; G.add(t);
  }
  const vrC = curve([[9, 14.6, -3.6], [10.4, 6, 2.6], [10.6, -12, 2.6], [10.8, -30, 2.6], [13.5, -32.4, 2.6], [16.4, -30, 2.6], [16.6, -12, 2.6], [17, 6, 2.6], [24.5, 21, 3], [26, 22, 0]]);
  const vr = tubeMesh(vrC, 0.3, capMat, 140, 6); vr.userData.pick = 'capillary beside the loop (vasa recta)'; G.add(vr);
  const veinC = curve([[26, 22, 0], [30, 24, 0], [40, 26, 0]]);
  const vein = tubeMesh(veinC, 0.8, ven, 20, 10); vein.userData.pick = 'venule (to the renal vein)'; G.add(vein);

  // ---------------------------------------------------------------- flows (sparse)
  const fFlow = flowAlong(tubC, { types: [{ id: 'water', n: low ? 22 : 44, size: 0.42 }, { id: 'urea', n: low ? 8 : 16, size: 0.45 }, { id: 'glucose', n: low ? 4 : 8, size: 0.45 }, { id: 'ions', n: low ? 6 : 12, size: 0.4 }], radius: 0.38, speed: 0.016, rand });
  const dFlow = flowAlong(ductC, { types: [{ id: 'water', n: low ? 8 : 16, size: 0.5 }, { id: 'urea', n: low ? 5 : 10, size: 0.5 }], radius: 0.7, speed: 0.03, rand });
  const gl = fFlow.meshes.glucose;
  const bFlows = [flowAlong(affC, { types: [{ id: 'rbc', n: low ? 6 : 12, size: 0.45, radius: 0.1 }], radius: 0.3, speed: 0.12, rand }), flowAlong(effC, { types: [{ id: 'rbc', n: low ? 5 : 10, size: 0.32, radius: 0.05 }], radius: 0.15, speed: 0.1, rand }),
    ...ptcC.slice(0, low ? 2 : 3).map(c => flowAlong(c, { types: [{ id: 'rbc', n: 6, size: 0.24, radius: 0.02 }], radius: 0.05, speed: 0.06, rand })), flowAlong(vrC, { types: [{ id: 'rbc', n: low ? 8 : 14, size: 0.26, radius: 0.02 }], radius: 0.05, speed: 0.03, rand }),
    flowAlong(veinC, { types: [{ id: 'rbc', n: 6, size: 0.45, radius: 0.2 }], radius: 0.3, speed: 0.1, rand })];
  [fFlow, dFlow, ...bFlows].forEach(f => G.add(f.group));
  // labels (screen-size, optional)
  const lab = (t, p) => { const l = labelSprite(t); l.position.copy(p); G.add(l); return l; };
  const labels = [lab('Glomerulus in Bowman’s capsule', V(-8, 7, 3)), lab('Proximal convoluted tubule (PCT)', V(5, 2, 3)), lab('Loop of Henle', V(13.5, -33.5, 3)),
    lab('Distal convoluted tubule (DCT)', V(14, 22, 3)), lab('Collecting duct', V(27, -20, 2)), lab('Afferent arteriole', V(-13, 22, 1)), lab('Efferent arteriole', V(-6, 15.4, 1)),
    lab('Amber = filtrate · red = blood', V(10, 30.5, 0))];
  env.params = { path: 'both', labels: true };
  const fade = (objs, on) => objs.forEach(o => o.traverse(m => { if (m.material && !m.userData.label) { if (m.material.userData.base == null) m.material.userData.base = m.material.opacity; m.material.transparent = !on || m.material.userData.base < 1; m.material.opacity = on ? m.material.userData.base : 0.12; m.material.depthWrite = on; m.material.needsUpdate = true; } }));
  const bloodObjs = () => G.children.filter(o => o.userData.pick && /arteriole|capillar|glomerulus|venule/.test(o.userData.pick)).concat([glom, ...bFlows.map(f => f.group)]);
  env.onSet.path = (v) => { fade([tubule, duct, cap, fFlow.group, dFlow.group], v !== 'blood'); fade(bloodObjs(), v !== 'filtrate'); };
  // at the close DCT view only the labels of what is framed are shown (none clipped at the screen edges)
  let curVp = 'n_overview';
  const showL = () => { const v = env.params.labels; labels.concat(zoneLabels).forEach(l => { l.visible = v && (curVp !== 'n_dct' || /DCT|Collecting/.test(l.userData.labelText || '')); }); };
  env.onSet.labels = (v) => { env.params.labels = v; showL(); };
  env.onEnterVp = (id) => { curVp = id; showL(); };
  const Mx = new THREE.Matrix4(), Px = V();
  env.updaters.push((dt) => {
    fFlow.update(dt); dFlow.update(dt); bFlows.forEach(f => f.update(dt));
    // glucose is all reabsorbed in the PCT: park its instances out of sight once they are past it
    for (let i = 0; i < gl.count; i++) { gl.getMatrixAt(i, Mx); Px.setFromMatrixPosition(Mx); if (Px.y < 4.4 || Px.x > 11.4 || Px.y > 13.2) { Mx.makeScale(0, 0, 0); gl.setMatrixAt(i, Mx); } }
    gl.instanceMatrix.needsUpdate = true;
  });
  env.anchors = { tubule: tubC.getPointAt(0.08).add(V(0, 0, 1)), efferent: effC.getPointAt(0.45).add(V(0, 0.8, 0)), dct: tubC.getPointAt(0.9).add(V(0, 0, 1)) };
  env.vps = { n_overview: vp([8, -4, 74], [9, -5, 0]), n_dct: vp([14, 19, 24], [14, 15, 0]) };
  return env;
}
