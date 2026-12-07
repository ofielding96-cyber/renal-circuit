import * as THREE from 'three';
import { makeEnv, vp, addLights, cytosol } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { cellSheetTexture, liningTexture, tiled } from '../textures.js';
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
  const endoTex = liningTexture({ tint: '#d47c86', gx: 6, gy: 6, seed: 15 }); // flattened endothelium (Bloodstream lining)
  const capMat = bioMat({ color: 0xffffff, map: tiled(endoTex.map, 3, 1), bumpMap: tiled(endoTex.bump, 3, 1), bumpScale: 0.35, roughness: 0.6, side: THREE.DoubleSide, clip, rimStrength: 0.15 });
  const capC = curve([[-LEN / 2 - 10, CAPY, 0], [0, CAPY - 1, 0], [LEN / 2 - 1, CAPY + 1, 0]]);
  const capW = tubeMesh(capC, CAPR, capMat, 50, 24); capW.userData.pick = 'capillary'; G.add(capW);
  const cap2 = tubeMesh(curve([[-LEN / 2 - 10, 30, -20], [0, 33, -24], [LEN / 2 - 1, 29, -18]]), CAPR, capMat, 40, 20); cap2.userData.pick = 'capillary'; G.add(cap2);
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
  const lumC = curve([[-LEN / 2 - 5, 0, 0], [LEN / 2 - 1, 0, 0]]); // ends at the opening: no filtrate outside the duct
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
  // V1.2 (enrichment, beyond GCSE). Phospholipid bilayer ≈ 4–5 nm thick: two leaflets, each a sheet of water-loving
  // HEADS facing outwards with two fatty-acid TAILS pointing into the water-repelling core. Aquaporins are proteins that
  // SPAN the bilayer (they stand in it, not on it): a tetramer of four subunits, each with its OWN narrow pore through
  // which water molecules pass in single file. The front edge of the patch is cut, so the membrane and one channel are
  // seen in section. Adapted from the bilayer model of the Cells expedition (no runtime dependency).
  const HW = 34, HD = 22, TH = 2.3, spL = low ? 1.45 : 1.05, headR = spL * 0.44;
  const NCH = 12, chans = [];
  for (let i = 0; i < NCH; i++) chans.push({ x: -27 + (i % 6) * 10.6 + (rand() - 0.5) * 2, z: i < 6 ? -9 : 9 });
  chans[2].z = HD - 0.2; // this channel sits on the cut edge and is shown in section
  const lipPts = [];
  for (let x = -HW; x < HW; x += spL) for (let z = -HD; z < HD; z += spL) lipPts.push([x + (rand() - 0.5) * spL * 0.35, Math.min(HD - 0.05, z + spL / 2 + (rand() - 0.5) * spL * 0.35)]);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(headR, low ? 6 : 8, low ? 4 : 5), bioMat({ color: 0x3fb7b0, roughness: 0.55, rimStrength: 0.1, key: 'duct-lip-head' }), lipPts.length * 2);
  const tails = new THREE.InstancedMesh(new THREE.CylinderGeometry(headR * 0.26, headR * 0.2, TH * 0.78, low ? 4 : 5, 1, true), bioMat({ color: 0xe0cf98, roughness: 0.8, key: 'duct-lip-tail' }), lipPts.length * 4);
  heads.userData.pick = tails.userData.pick = 'phospholipid (cell membrane facing the filtrate)'; C.add(heads, tails);
  const lipTail = []; lipPts.forEach(() => { const e = []; for (let k = 0; k < 2; k++) e.push(new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3))); lipTail.push(e); });
  // one aquaporin subunit: an hourglass barrel with its own pore through the middle (open at both ends)
  const R1 = 1.45, HH = 3.3, prof = [[0.55, -HH], [R1, -HH], [R1 * 1.1, -HH * 0.55], [R1 * 0.98, 0], [R1 * 1.1, HH * 0.55], [R1, HH], [0.55, HH], [0.3, HH * 0.35], [0.22, 0], [0.3, -HH * 0.35], [0.55, -HH]].map(([x, y]) => new THREE.Vector2(x, y));
  const subG = new THREE.LatheGeometry(prof, 22);
  const secCut = new THREE.Plane(V(0, 0, -1), MZ.z + HD); // removes the half of the edge channel beyond the cut edge
  const aqA = bioMat({ color: 0x7c5cf0, roughness: 0.5, mottle: 0.2, rimStrength: 0.2, side: THREE.DoubleSide, clip: [secCut], key: 'aqp-a' });
  const aqB = bioMat({ color: 0x9a7cff, roughness: 0.5, mottle: 0.2, rimStrength: 0.2, side: THREE.DoubleSide, clip: [secCut], key: 'aqp-b' });
  const OFF = [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]];
  chans.forEach((c) => {
    const g = new THREE.Group(); g.position.set(c.x, 0, c.z);
    OFF.forEach(([ox, oz], k) => { const m = new THREE.Mesh(subG, k % 2 ? aqB : aqA); m.position.set(ox, 0, oz); g.add(m); });
    g.traverse(o => { if (o.isMesh) o.userData.pick = 'aquaporin (water channel: 4 subunits, each with its own pore)'; });
    C.add(g); c.g = g;
  });
  // spare channels inside the cell, packed in vesicles (each holds a few small tetramers)
  const vesC = []; for (let i = 0; i < 8; i++) {
    const v = new THREE.Group(); v.position.set(-28 + i * 8, -15, (rand() - 0.5) * 24);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(3.4, 18, 12), new THREE.MeshStandardMaterial({ color: 0x9fd6cf, transparent: true, opacity: 0.3, depthWrite: false })); v.add(sh);
    for (let k = 0; k < 3; k++) { const t = new THREE.Group(); OFF.forEach(([ox, oz]) => { const m = new THREE.Mesh(subG, aqA); m.scale.setScalar(0.32); m.position.set(ox * 0.32, 0, oz * 0.32); t.add(m); }); t.position.set(Math.cos(k * 2.1) * 2.2, Math.sin(k * 2.1) * 1.2, Math.sin(k * 2.1) * 1.6); t.rotation.set(k, k * 0.7, 0); v.add(t); }
    v.traverse(o => { if (o.isMesh) o.userData.pick = 'vesicle holding spare water channels'; }); C.add(v); vesC.push(v);
  }
  const wC = new THREE.InstancedMesh(subGeo('water', 0.75), subMat('water'), low ? 60 : 140); wC.userData.pick = PICK.water; wC.frustumCulled = false; C.add(wC);
  const WC = []; for (let i = 0; i < wC.count; i++) WC.push({ i, ch: Math.floor(rand() * NCH), sub: i % 4, t: 0, p: V((rand() - 0.5) * 60, 6 + rand() * 14, (rand() - 0.5) * 38) });
  const cl = (t, p, o = {}) => { const l = labelSprite(t, o); l.position.copy(p); C.add(l); return l; };
  cl('Filtrate side (inside the duct)', V(-4, 20, 0)); cl('Inside the cell', V(-4, -22, 0));
  cl('Vesicle with spare water channels', V(14, -10.5, 12), { px: 0.03 });
  // legend (screen-size, left-aligned)
  [['Phospholipid heads (face the water)', '#3fb7b0', '#06201e'], ['Fatty-acid tails (water-repelling core)', '#e0cf98', '#2a2410'], ['Aquaporin: 4 subunits, each with its own pore', '#7c5cf0'],
    ['Water molecules pass through in single file', '#4aa8ff'], ['Enrichment: molecular detail beyond GCSE', 'rgba(40,30,20,0.85)']]
    .forEach(([t, bg, col = '#ffffff'], i) => { const l = labelSprite(t, { bg, color: col, px: 0.026 }); l.center.set(0, 0.5); l.position.set(-16, 13 - i * 1.6, HD); C.add(l); });
  const placeLipids = (open) => {
    let hi = 0, ti = 0;
    lipPts.forEach(([x, z], n) => {
      const hide = open.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < 3.5 * 3.5);
      for (const side of [1, -1]) {
        M.compose(V(x, side * TH, z), Q.identity(), hide ? Z0 : S1); heads.setMatrixAt(hi++, M);
        for (let k = 0; k < 2; k++) { M.compose(V(x + (k ? 0.3 : -0.3) * headR, side * (TH - headR * 0.7 - TH * 0.39), z), lipTail[n][k], hide ? Z0 : S1); tails.setMatrixAt(ti++, M); }
      }
    });
    heads.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true;
  };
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
    chans.forEach((c, i) => { c.on = i < Math.round(NCH * perm) || (i === 2 && perm > 0.02); c.g.visible = c.on; });
    placeLipids(chans.filter(c => c.on));
    vesC.forEach((v, i) => { v.visible = i < Math.round(8 * (1 - perm)); });
    // urine colour: pale (dilute) → amber (concentrated)
    const conc = Math.min(1, k.urineOsm / 1100); lumenFluid.material.color.setRGB(0.96, 0.92 - 0.25 * conc, 0.66 - 0.5 * conc); lumenFluid.material.opacity = 0.08 + 0.22 * conc;
    W.forEach((w, i) => { w.on = i < Math.round(NW * Math.min(1, 0.08 + 0.92 * k.ductFraction / 0.95)); });
    const lvl = a < 0.2 ? 'low' : a > 0.88 ? 'high' : 'normal';
    status.material.map.dispose(); const ns = labelSprite(`ADH ${lvl}: ${Math.round(perm * 100)} % of water channels in place (illustrative) · urine ${k.urineVolume.toFixed(1)} cm³/min`, { px: 0.036, bg: 'rgba(40,30,90,0.85)' });
    status.material = ns.material; status.scale.copy(ns.scale);
  };
  env.onSet.adh = (v) => { env.params.adh = v; refresh(); };
  env.model = () => k;
  refresh();
  env.onEnterVp = (id) => {
    env.params.stop = id; env.unitUm = id === 'd_cell' ? 0.001 : 1; C.visible = id === 'd_cell';
    const c = id === 'd_lumen'; cut.constant = c ? 0 : 1000; faces.visible = c; labels.visible = c || id === 'd_blood'; pl.visible = cal.visible = id === 'd_papilla'; nb.visible = id !== 'd_papilla'; aqEdge.visible = c; back.visible = id !== 'd_cell';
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
      // water reaches a pore, passes through the subunit in single file, and leaves on the cell side (passively, by osmosis)
      const open = chans.filter(c => c.on);
      for (const w of WC) {
        if (open.length && w.t > 0) {
          const ch = open[w.ch % open.length], o = OFF[w.sub]; w.t += dt * 0.3;
          const tx = ch.x + o[0], tz = ch.z + o[1];
          if (w.t < 0.4) P.lerpVectors(w.p, V(tx, 4.2, tz), w.t / 0.4);
          else if (w.t < 0.7) P.set(tx, 4.2 - 8.4 * (w.t - 0.4) / 0.3, tz);
          else P.lerpVectors(V(tx, -4.2, tz), V(tx + (w.i % 5 - 2) * 1.6, -20, tz + (w.i % 3 - 1) * 2.5), (w.t - 0.7) / 0.3);
          if (w.t >= 1) { w.t = 0; w.p.set((rand() - 0.5) * 60, 6 + rand() * 14, (rand() - 0.5) * 38); }
        } else { P.copy(w.p).add(V(Math.sin(t + w.i) * 0.8, Math.cos(t * 1.3 + w.i) * 0.8, 0)); if (rand() < dt * (0.05 + perm * 0.6)) { w.t = 0.001; w.ch = Math.floor(rand() * 64); } }
        M.makeTranslation(P.x, P.y, P.z); wC.setMatrixAt(w.i, M);
      }
      wC.instanceMatrix.needsUpdate = true;
      vesC.forEach((v, i) => { v.position.y = -15 - 2 * Math.sin(t * 0.5 + i); });
    }
  });
  env.anchors = { duct: V(-6, 3.5, -2), wall: V(14, -13, 1.2), aqp: V(chans[2].x + 4.5, -250 + 4, HD), adh: V(10, CAPY + CAPR + 1.2, 2), papilla: V(LEN / 2 + 4, 0, 4) };
  // end of the duct (V1.2): the duct opens on the SURFACE of the papilla (a smooth sheet of cells with the openings of
  // many other ducts) into the cup of a minor calyx. Urine leaves the opening and stays inside the calyx cavity.
  const papTex = cellSheetTexture({ base: '#d9c8cc', edge: '#9c8288', nucleus: '#8a6a86', cells: 12, seed: 23 });
  const papMat = bioMat({ color: 0xffffff, map: tiled(papTex.map, 6, 6), bumpMap: tiled(papTex.bump, 6, 6), bumpScale: 0.6, roughness: 0.75, side: THREE.DoubleSide, clip, mottle: 0.12 });
  const papG = new THREE.RingGeometry(RL + 1.2, 62, 72, 6); papG.rotateY(Math.PI / 2);
  const pap = new THREE.Mesh(papG, papMat); pap.position.x = LEN / 2; pap.userData.pick = 'surface of the papilla (tip of a pyramid)'; G.add(pap);
  // rounded lip of the opening (wall of the duct turning out onto the papilla surface)
  const lipG = new THREE.TorusGeometry(RL + 0.6, 0.6, 10, 48); lipG.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipG, papMat); lip.position.x = LEN / 2 - 0.1; lip.userData.pick = 'opening of the collecting duct'; G.add(lip);
  // openings of neighbouring ducts on the papilla surface
  const holeM = new THREE.MeshBasicMaterial({ color: 0x2a2228 });
  [[24, 16], [-22, 20], [30, -18], [-28, -14], [6, 34], [-8, -36], [40, 4]].forEach(([y, z]) => { const h = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), holeM); h.rotation.y = Math.PI / 2; h.position.set(LEN / 2 + 0.05, y, z); h.userData.pick = 'opening of another collecting duct'; G.add(h); });
  // the minor calyx: a cup surrounding the papilla, lined by smooth pale epithelium
  const calG = new THREE.SphereGeometry(60, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2); calG.rotateZ(-Math.PI / 2);
  const cal = new THREE.Mesh(calG, bioMat({ color: 0xe8d8dc, roughness: 0.8, side: THREE.BackSide, mottle: 0.12 })); cal.position.x = LEN / 2; cal.userData.pick = 'minor calyx (collects urine)'; G.add(cal);
  const drip = flowAlong(curve([[LEN / 2 - 3, 0, 0], [LEN / 2 + 8, -1.5, 0], [LEN / 2 + 16, -10, 0], [LEN / 2 + 20, -26, 0], [LEN / 2 + 22, -44, 0]]), { types: [{ id: 'water', n: low ? 10 : 24, size: 0.8 }, { id: 'urea', n: low ? 6 : 14, size: 0.8 }], radius: 2.2, speed: 0.1, rand });
  G.add(drip.group); env.updaters.push((dt) => drip.update(dt));
  const pl = new THREE.Group(); G.add(pl);
  [['Duct opening on the papilla', V(LEN / 2 + 7, -11.5, 2)], ['Minor calyx: urine collects here, then drains to the pelvis', V(LEN / 2 + 14, -20, -10)]].forEach(([t, p]) => { const l = labelSprite(t, { px: 0.03 }); l.position.copy(p); pl.add(l); });
  env.vps = {
    d_lumen: vp([2, -12, 70], [2, -12, 0]),
    d_cell: vp([-2, -250 + 15, 52], [-2, -250 - 2, 4]),
    d_blood: vp([-44, CAPY + 1, 0], [10, CAPY + 2.5, 0]),
    d_papilla: vp([LEN / 2 + 44, 2, 34], [LEN / 2 + 8, -10, 0])
  };
  env.hsRange = 90;
  return env;
}
