import * as THREE from 'three';
import { makeEnv, vp, addLights, cytosol } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { cellSheetTexture, tiled } from '../textures.js';
import { curve, tubeMesh, flowAlong, subGeo, subMat, PICK, labelSprite } from '../renalkit.js';
import { permeability, kidneyMinute } from '../../sim/renal.js';

// Collecting duct (cell scale; ≈ 1 unit ≈ 1 µm, molecules hugely enlarged). The duct runs along x, lined by ONE layer of
// principal cells; a capillary runs underneath in the tissue of the medulla.
// V1.1 rebuild (flagship scene). At "Inside the collecting duct" the near half of the duct is cut away, so the lumen,
// the cells in section, the tissue fluid and the capillary are all in view at once, and every water molecule that is
// reabsorbed can be followed: lumen → water channel in the cell membrane facing the filtrate → through the cell → out of
// its base → tissue fluid → capillary.
// The ADH level (env.params.adh, 0–1) comes from the controls and is fed into the SHARED model: permeability p(ADH) sets
// how many water channels (aquaporins) are in the membrane facing the filtrate (the rest wait inside the cells in
// vesicles) and how much water leaves the duct; the urine colour follows the model's urine concentration. ADH (gold)
// arrives in the blood and binds on the BLOOD side of the cells – it never enters the filtrate and never carries water.
// The molecular close-up (stop d_cell) is at y = −250 (1 unit ≈ 1 nm).
const LEN = 120, RL = 8, RC = 18, CAPY = -31, CAPR = 5;

/** principal cells in section: taller pale cells, nucleus, spare water channels in vesicles drawn in 3D on top */
function ductFaceTexture(seed = 5) {
  const W = 1024, H = 96, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = '#cfe0e6'; x.fillRect(0, 0, W, H);
  let cx = 0; const edges = [0]; while (cx < W) { cx += 62 + r() * 22; edges.push(Math.min(W, cx)); }
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i], b = edges[i + 1], mid = (a + b) / 2;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e2eef2'); g.addColorStop(1, '#b9d0da'); x.fillStyle = g; x.fillRect(a + 1.5, 4, b - a - 3, H - 10);
    x.fillStyle = '#6a5a96'; x.beginPath(); x.ellipse(mid + (r() - 0.5) * 6, H * 0.55, 12, 10, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#4a3a76'; x.beginPath(); x.arc(mid + 2, H * 0.53, 3, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#5f7f8f'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(b, 4); for (let y = 4; y <= H - 6; y += 8) x.lineTo(b + Math.sin(y * 0.35 + i) * 1.4, y); x.stroke();
  }
  x.fillStyle = '#e8f2f4'; x.fillRect(0, 0, W, 4);      // membrane facing the filtrate
  x.fillStyle = '#8fa2be'; x.fillRect(0, H - 6, W, 6);  // basement membrane
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildDuct(ctx) {
  const { q, low, glow } = ctx, rand = rng(88);
  const env = makeEnv('duct', { unitUm: 1, radius: 300, fog: { color: 0x18242c, density: 0.005 } });
  const G = env.group;
  addLights(G, { sky: 0xf2f8ff, ground: 0x283440, hemi: 1.3, key: 1.35, fill: 0.55, keyPos: [20, 40, 60] });
  const cut = new THREE.Plane(V(0, 0, -1), 1000), clip = [cut];
  const rad = low ? 28 : 48, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1), Z0 = V(0, 0, 0);
  // ---------------------------------------------------------------- principal cells (continuous epithelium)
  const apTex = cellSheetTexture({ base: '#d6e6ec', edge: '#7f9eac', nucleus: '#d6e6ec', cells: 9, seed: 17, nuclei: false, tone: 0.07, edgeW: 0.07 });
  const apical = new THREE.Mesh(new THREE.CylinderGeometry(RL, RL, LEN, rad, 1, true), bioMat({ color: 0xffffff, map: tiled(apTex.map, 2, 12), bumpMap: tiled(apTex.bump, 2, 12), bumpScale: 0.6, roughness: 0.7, side: THREE.BackSide, clip, mottle: 0.1 }));
  apical.rotation.z = Math.PI / 2; apical.userData.pick = 'collecting duct cell'; G.add(apical);
  const baTex = cellSheetTexture({ base: '#b8d0da', edge: '#6a8a9a', nucleus: '#6a5a96', cells: 8, seed: 19 });
  const basal = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, LEN, rad, 1, true), bioMat({ color: 0xffffff, map: tiled(baTex.map, 4, 6), bumpMap: tiled(baTex.bump, 4, 6), bumpScale: 0.8, roughness: 0.7, clip, mottle: 0.1, rimStrength: 0.15 }));
  basal.rotation.z = Math.PI / 2; basal.userData.pick = 'collecting duct cell'; G.add(basal);
  const ringG = new THREE.RingGeometry(RL, RC, rad, 1), ringM = bioMat({ color: 0xb8ccd6, roughness: 0.8, side: THREE.DoubleSide, clip });
  const r0 = new THREE.Mesh(ringG, ringM); r0.rotation.y = Math.PI / 2; r0.position.x = -LEN / 2; r0.userData.pick = 'collecting duct cell'; G.add(r0);
  const faceMat = new THREE.MeshStandardMaterial({ map: ductFaceTexture(), roughness: 0.85, side: THREE.DoubleSide });
  const faces = new THREE.Group();
  const fLow = new THREE.Mesh(new THREE.PlaneGeometry(LEN, RC - RL), faceMat); fLow.position.set(0, -(RL + RC) / 2, 0);
  const fUp = new THREE.Mesh(new THREE.PlaneGeometry(LEN, RC - RL), faceMat); fUp.position.set(0, (RL + RC) / 2, 0); fUp.rotation.z = Math.PI;
  fLow.userData.pick = fUp.userData.pick = 'collecting duct cell (cut open)'; faces.add(fLow, fUp); G.add(faces);

  // water channels in the membrane facing the filtrate (count follows permeability) – on the curved wall AND along the
  // cut edge, where they are seen side-on; spare channels wait inside the cells in vesicles
  const aqMat = new THREE.MeshStandardMaterial({ color: 0x8a64ff, emissive: 0x4a2ab0, emissiveIntensity: 0.55, roughness: 0.4 });
  const NAQ = low ? 120 : 260, aqp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 8), aqMat, NAQ);
  const aqPos = []; for (let i = 0; i < NAQ; i++) aqPos.push({ x: (rand() - 0.5) * LEN, a: rand() * Math.PI * 2 });
  aqp.userData.pick = 'aquaporin (water channel)'; G.add(aqp);
  const NE = 40, aqEdge = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.75, 1.8, 8), aqMat, NE * 2); aqEdge.userData.pick = 'aquaporin (water channel)'; G.add(aqEdge);
  const edgeX = []; for (let i = 0; i < NE; i++) edgeX.push(-LEN / 2 + 3 + (LEN - 6) * (i + rand() * 0.6) / NE);
  const NV = low ? 50 : 120, ves = new THREE.InstancedMesh(new THREE.SphereGeometry(0.95, 10, 8), new THREE.MeshStandardMaterial({ color: 0xb49cf4, roughness: 0.5, emissive: 0x3a2a80, emissiveIntensity: 0.2 }), NV);
  const vesPos = []; for (let i = 0; i < NV; i++) vesPos.push({ x: (rand() - 0.5) * (LEN - 4), y: (rand() < 0.5 ? -1 : 1) * (RL + 2.2 + rand() * 4.5), z: 0.9 + rand() * 0.6 });
  ves.userData.pick = 'vesicle containing aquaporins'; G.add(ves);

  // ---------------------------------------------------------------- tissue fluid, capillaries, surrounding medulla
  const endoTex = cellSheetTexture({ base: '#d07a84', edge: '#9a4854', nucleus: '#7a3a60', cells: 5, elong: 2.4, seed: 15 });
  const capMat = bioMat({ color: 0xffffff, map: tiled(endoTex.map, 10, 1), bumpMap: tiled(endoTex.bump, 10, 1), bumpScale: 0.5, roughness: 0.6, side: THREE.DoubleSide, clip, rimStrength: 0.15 });
  const capC = curve([[-LEN / 2 - 10, CAPY, 0], [0, CAPY - 1, 0], [LEN / 2 + 10, CAPY + 1, 0]]);
  const capW = tubeMesh(capC, CAPR, capMat, 50, 24); capW.userData.pick = 'capillary'; G.add(capW);
  const cap2 = tubeMesh(curve([[-LEN / 2 - 10, 30, -20], [0, 33, -24], [LEN / 2 + 10, 29, -18]]), CAPR, capMat, 40, 20); cap2.userData.pick = 'capillary'; G.add(cap2);
  const nb = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, LEN * 1.4, 32, 1, true), bioMat({ color: 0xffffff, map: tiled(baTex.map, 4, 8), roughness: 0.85, mottle: 0.1 }));
  nb.rotation.z = Math.PI / 2; nb.rotation.y = -0.45; nb.position.set(0, -6, -58); nb.userData.pick = 'another collecting duct'; G.add(nb);
  const fibro = new THREE.InstancedMesh(blobGeo(1.5, { seg: 12, amp: 0.25, seed: 6, sx: 2.6, sy: 0.7 }), bioMat({ color: 0xa8b8c0, roughness: 0.8, clip }), low ? 10 : 24);
  for (let i = 0; i < fibro.count; i++) { let p; do { p = V((rand() - 0.5) * LEN, -45 + rand() * 80, -40 + rand() * 46); } while (Math.hypot(p.y, p.z) < RC + 3 || Math.hypot(p.y - CAPY, p.z) < CAPR + 3); Q.setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3)); M.compose(p, Q, S1); fibro.setMatrixAt(i, M); }
  fibro.userData.pick = 'supporting tissue cell'; G.add(fibro);
  const back = new THREE.Mesh(new THREE.SphereGeometry(118, 32, 20), new THREE.MeshLambertMaterial({ color: 0x6a7c88, map: tiled(baTex.map, 8, 4), side: THREE.BackSide }));
  back.position.x = 20; back.userData.noPick = true; G.add(back);
  const tf = cytosol(Math.round(140 * q + 50), () => { for (;;) { const p = V((rand() - 0.5) * LEN, -50 + rand() * 80, (rand() - 0.5) * 60); if (Math.hypot(p.y, p.z) > RC + 1.5 && Math.hypot(p.y - CAPY, p.z) > CAPR + 1.5) return p; } }, 0xd8ecff, 0.35, 0.2, glow, { fade: [2, 6] });
  tf.userData.noPick = true; G.add(tf);

  // ---------------------------------------------------------------- filtrate, blood and ADH
  // the filtrate is tinted by its concentration (pale = dilute, amber = concentrated urine)
  const lumenFluid = new THREE.Mesh(new THREE.CylinderGeometry(RL - 0.3, RL - 0.3, LEN, rad, 1, true), new THREE.MeshBasicMaterial({ color: 0xf6eaa0, transparent: true, opacity: 0.12, side: THREE.BackSide, depthWrite: false, clippingPlanes: clip }));
  lumenFluid.rotation.z = Math.PI / 2; lumenFluid.userData.noPick = true; G.add(lumenFluid);
  const lumC = curve([[-LEN / 2 - 5, 0, 0], [LEN / 2 + 5, 0, 0]]);
  const lum = flowAlong(lumC, { types: [{ id: 'water', n: low ? 20 : 44, size: 0.9 }, { id: 'urea', n: low ? 10 : 22, size: 1.0 }, { id: 'ions', n: low ? 4 : 8, size: 0.9 }], radius: RL - 2.6, speed: 0.02, rand });
  const blood = flowAlong(capC, { types: [{ id: 'rbc', n: low ? 4 : 8, size: 3.2, radius: 0.5 }], radius: CAPR - 2.5, speed: 0.05, rand });
  const adhFlow = flowAlong(capC, { types: [{ id: 'adh', n: low ? 12 : 30, size: 1.0 }], radius: CAPR - 1.6, speed: 0.05, rand });
  G.add(lum.group, blood.group, adhFlow.group);
  if (ctx.camera) { lum.hideNear = { cam: ctx.camera, r: 5 }; blood.hideNear = { cam: ctx.camera, r: 6 }; }
  // ADH bound to receptors on the blood side of the cells (on the basal surface and along the cut edge)
  const NB = low ? 30 : 70;
  const bound = new THREE.InstancedMesh(subGeo('adh', 1.0), subMat('adh'), NB); bound.userData.pick = 'ADH bound to a receptor (blood side)'; bound.frustumCulled = false; G.add(bound);
  const bPos = []; for (let i = 0; i < NB; i++) bPos.push(i < 30 ? { x: -LEN / 2 + 4 + (LEN - 8) * i / 30, edge: true } : { x: (rand() - 0.5) * LEN, a: -Math.PI / 2 + (rand() - 0.5) * 2.2 });
  // water leaving the duct: lumen → channel → cell → tissue fluid → capillary, just in front of the cut face
  const NW = low ? 24 : 56;
  const wMesh = new THREE.InstancedMesh(subGeo('water', 1.2), subMat('water', { emissiveIntensity: 0.4 }), NW); wMesh.userData.pick = PICK.water; wMesh.frustumCulled = false; G.add(wMesh);
  const W = []; for (let i = 0; i < NW; i++) W.push({ i, t: rand(), path: null, on: true });
  const newW = (w) => {
    const x = edgeX[Math.floor(rand() * NE)], z = 1.2;
    w.path = [V(x - 6, -2 + rand() * 2, z), V(x, -(RL - 1), z), V(x, -(RL + 1.5), z), V(x + 1, -13, z), V(x + 2, -(RC + 1), z), V(x + 4, -(RC + 6), z), V(x + 6, CAPY + CAPR - 1, z * 0.5), V(x + 10, CAPY + 0.5, 0)];
  };
  W.forEach(newW);
  // ---------------------------------------------------------------- molecular close-up of the apical membrane (y = −250)
  const MZ = V(0, -250, 0), C = new THREE.Group(); C.position.copy(MZ); G.add(C);
  // phospholipid bilayer: two packed leaflets of heads with a paler tail layer between them
  const memMat = bioMat({ color: 0xf0dca8, roughness: 0.8, mottle: 0.2 });
  const mem = new THREE.Mesh(new THREE.BoxGeometry(90, 3.4, 60), memMat); mem.userData.pick = 'cell membrane (facing the filtrate)'; C.add(mem);
  const sp = low ? 2.4 : 1.6, nx = Math.floor(90 / sp), nz = Math.floor(60 / sp);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(sp * 0.48, 8, 6), bioMat({ color: 0xe2a46a, roughness: 0.6, mottle: 0.25 }), nx * nz * 2); let hi = 0;
  const headPos = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (let s2 = -1; s2 <= 1; s2 += 2) { const hp = V(-45 + (i + 0.5 + (j % 2) * 0.5) * sp, s2 * 2.1, -30 + (j + 0.5) * sp); headPos.push(hp); M.makeTranslation(hp.x, hp.y, hp.z); heads.setMatrixAt(hi++, M); }
  heads.count = hi; heads.userData.pick = 'cell membrane (facing the filtrate)'; C.add(heads);
  const NCH = 16, chans = [];
  for (let i = 0; i < NCH; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) { const sub = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 7.6, 10), new THREE.MeshStandardMaterial({ color: 0x7c5cf0, emissive: 0x2a1a70, emissiveIntensity: 0.4, roughness: 0.4 })); sub.position.set(Math.cos(k * Math.PI / 2) * 1.5, 0, Math.sin(k * Math.PI / 2) * 1.5); g.add(sub); }
    g.position.set(-36 + (i % 8) * 10 + (rand() - 0.5) * 3, 0, i < 8 ? -12 : 12); g.traverse(o => { if (o.isMesh) o.userData.pick = 'aquaporin (water channel)'; }); C.add(g); chans.push(g);
  }
  const vesC = []; for (let i = 0; i < 10; i++) { const v = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0xb8a0f0, transparent: true, opacity: 0.45 })); v.position.set(-36 + i * 8, -14 - rand() * 6, (rand() - 0.5) * 30); v.userData.pick = 'vesicle containing aquaporins'; C.add(v); vesC.push(v); }
  const wC = new THREE.InstancedMesh(subGeo('water', 0.9), subMat('water'), low ? 60 : 160); wC.userData.pick = PICK.water; wC.frustumCulled = false; C.add(wC);
  const WC = []; for (let i = 0; i < wC.count; i++) WC.push({ i, ch: Math.floor(rand() * NCH), t: rand(), p: V((rand() - 0.5) * 80, 6 + rand() * 18, (rand() - 0.5) * 50) });
  const cl = (t, p) => { const l = labelSprite(t); l.position.copy(p); C.add(l); return l; };
  cl('Filtrate side (inside the duct)', V(-4, 22, 0)); cl('Inside the cell', V(-4, -24, 0)); cl('Water channel', V(-26, 8, -12));

  const labels = new THREE.Group(); G.add(labels);
  const lb = (t, p, o = {}) => { const l = labelSprite(t, o); l.position.copy(p); labels.add(l); return l; };
  lb('Filtrate (lumen)', V(-14, 3.5, 2)); lb('Duct cells', V(-14, -13, 2)); lb('Tissue fluid', V(-14, -22.5, 2)); lb('Blood: ADH arrives here', V(-14, CAPY - 8, 2));
  const status = lb('ADH: normal', V(10, RC + 7, 0), { px: 0.036, bg: 'rgba(40,30,90,0.85)' });

  // ---------------------------------------------------------------- ADH → permeability → water (shared model)
  env.params = { adh: 0.75, stop: 'd_lumen' };
  let k = kidneyMinute({ adh: 0.75 }), perm = permeability(0.75);
  const refresh = () => {
    const a = env.params.adh; k = kidneyMinute({ adh: a }); perm = permeability(a);
    const nOn = Math.round(NAQ * perm), nVes = Math.round(NV * (1 - perm)), nEdge = Math.round(NE * perm);
    aqPos.forEach((p, i) => { const c = Math.cos(p.a), s = Math.sin(p.a); Q.setFromUnitVectors(V(0, 1, 0), V(0, c, s)); M.compose(V(p.x, c * (RL + 0.1), s * (RL + 0.1)), Q, i < nOn ? S1 : Z0); aqp.setMatrixAt(i, M); });
    aqp.instanceMatrix.needsUpdate = true;
    edgeX.forEach((x, i) => { const on = i < nEdge ? S1 : Z0; M.compose(V(x, -(RL + 0.2), 0.9), Q.identity(), on); aqEdge.setMatrixAt(i, M); M.compose(V(x, RL + 0.2, 0.9), Q.identity(), on); aqEdge.setMatrixAt(NE + i, M); });
    aqEdge.instanceMatrix.needsUpdate = true;
    vesPos.forEach((p, i) => { M.compose(V(p.x, p.y, p.z), Q.identity(), i < nVes ? S1 : Z0); ves.setMatrixAt(i, M); });
    ves.instanceMatrix.needsUpdate = true;
    const nB = Math.round(NB * a);
    bPos.forEach((p, i) => { const on = i < nB || (p.edge && i < Math.round(30 * a)) ? S1 : Z0; if (p.edge) M.compose(V(p.x, -(RC + 0.9), 0.9), Q.identity(), i < Math.round(30 * a) ? S1 : Z0); else { const c = Math.cos(p.a), s = Math.sin(p.a); M.compose(V(p.x, c * (RC + 0.6), s * (RC + 0.6)), Q.identity(), on); } bound.setMatrixAt(i, M); });
    bound.instanceMatrix.needsUpdate = true;
    adhFlow.group.children[0].count = Math.max(0, Math.round(adhFlow.group.children[0].instanceMatrix.count * a));
    chans.forEach((c, i) => { c.visible = i < Math.round(NCH * perm); });
    // lipids make way for each channel that is in the membrane (no lipid inside a channel)
    const open = chans.filter(c => c.visible);
    headPos.forEach((hp, i) => { const inCh = open.some(c => (hp.x - c.position.x) ** 2 + (hp.z - c.position.z) ** 2 < 9); M.makeTranslation(hp.x, hp.y, hp.z); if (inCh) M.makeScale(0, 0, 0); heads.setMatrixAt(i, M); });
    heads.instanceMatrix.needsUpdate = true;
    vesC.forEach((v, i) => { v.visible = i < Math.round(10 * (1 - perm)); });
    // urine colour: pale (dilute) → amber (concentrated)
    const conc = Math.min(1, k.urineOsm / 1100); lumenFluid.material.color.setRGB(0.96, 0.92 - 0.25 * conc, 0.66 - 0.5 * conc); lumenFluid.material.opacity = 0.08 + 0.22 * conc;
    W.forEach((w, i) => { w.on = i < Math.round(NW * Math.min(1, 0.08 + 0.92 * k.ductFraction / 0.95)); });
    const lvl = a < 0.2 ? 'low' : a > 0.88 ? 'high' : 'normal';
    status.material.map.dispose(); const ns = labelSprite(`ADH ${lvl}: ${Math.round(perm * 100)} % of water channels in place · urine ${k.urineVolume.toFixed(1)} cm³/min`, { px: 0.036, bg: 'rgba(40,30,90,0.85)' });
    status.material = ns.material; status.scale.copy(ns.scale);
  };
  env.onSet.adh = (v) => { env.params.adh = v; refresh(); };
  env.model = () => k;
  refresh();
  env.onEnterVp = (id) => {
    env.params.stop = id; env.unitUm = id === 'd_cell' ? 0.001 : 1; C.visible = id === 'd_cell';
    const c = id === 'd_lumen'; cut.constant = c ? 0 : 1000; faces.visible = c; labels.visible = c || id === 'd_blood'; aqEdge.visible = c; back.visible = id !== 'd_cell';
  };
  const P = V();
  env.updaters.push((dt, t) => {
    lum.update(dt); blood.update(dt); adhFlow.update(dt);
    for (const w of W) {
      if (!w.on) { M.makeScale(0, 0, 0); wMesh.setMatrixAt(w.i, M); continue; }
      w.t += dt * 0.09; if (w.t >= 1) { w.t = 0; newW(w); }
      const f = w.t * (w.path.length - 1), kk = Math.min(w.path.length - 2, Math.floor(f)); P.lerpVectors(w.path[kk], w.path[kk + 1], f - kk);
      Q.setFromAxisAngle(V(0, 0, 1), t + w.i); M.compose(P, Q, S1); wMesh.setMatrixAt(w.i, M);
    }
    wMesh.instanceMatrix.needsUpdate = true;
    if (C.visible) {
      const open = chans.filter(c => c.visible);
      for (const w of WC) {
        if (open.length && w.t > 0) {
          const ch = open[w.ch % open.length]; w.t += dt * 0.35;
          const tgt = ch.position;
          if (w.t < 0.5) P.lerpVectors(w.p, V(tgt.x, 3, tgt.z), w.t * 2); else P.lerpVectors(V(tgt.x, 3, tgt.z), V(tgt.x + (w.i % 5 - 2) * 2, -22, tgt.z + (w.i % 3 - 1) * 3), (w.t - 0.5) * 2);
          if (w.t >= 1) { w.t = rand() < perm * 0.9 + 0.05 ? 0.001 : 0; w.p.set((rand() - 0.5) * 80, 6 + rand() * 18, (rand() - 0.5) * 50); }
        } else { P.copy(w.p).add(V(Math.sin(t + w.i) * 0.8, Math.cos(t * 1.3 + w.i) * 0.8, 0)); if (rand() < dt * perm) w.t = 0.001; }
        M.makeTranslation(P.x, P.y, P.z); wC.setMatrixAt(w.i, M);
      }
      wC.instanceMatrix.needsUpdate = true;
      vesC.forEach((v, i) => { v.position.y = -14 - 3 * Math.sin(t * 0.5 + i); });
    }
  });
  env.anchors = { duct: V(-6, 3.5, -2), wall: V(14, -13, 1.2), aqp: V(-26, -250 + 6, -12), adh: V(10, CAPY + CAPR + 1.2, 2), papilla: V(LEN / 2 + 4, 0, 4) };
  // end of the duct: opening at the papilla, urine drips out
  const tip = new THREE.Mesh(new THREE.TorusGeometry((RL + RC) / 2, (RC - RL) / 2, 12, 40), bioMat({ color: 0xc8dce4, roughness: 0.7, mottle: 0.15 })); tip.rotation.y = Math.PI / 2; tip.position.x = LEN / 2 + 1; tip.userData.pick = 'opening of the collecting duct'; G.add(tip);
  const drip = flowAlong(curve([[LEN / 2, 0, 0], [LEN / 2 + 12, -3, 0], [LEN / 2 + 22, -16, 0]]), { types: [{ id: 'water', n: low ? 10 : 24, size: 0.8 }, { id: 'urea', n: low ? 6 : 14, size: 0.8 }], radius: 2.5, speed: 0.12, rand });
  G.add(drip.group); env.updaters.push((dt) => drip.update(dt));
  env.vps = {
    d_lumen: vp([2, -12, 70], [2, -12, 0]),
    d_cell: vp([-10, -250 + 26, 46], [-6, -250 - 2, 0]),
    d_blood: vp([-44, CAPY + 1, 0], [10, CAPY + 2.5, 0]),
    d_papilla: vp([LEN / 2 + 30, 6, 26], [LEN / 2, -2, 0])
  };
  env.hsRange = 90;
  return env;
}
