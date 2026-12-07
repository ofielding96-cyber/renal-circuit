import * as THREE from 'three';
import { makeEnv, vp, addLights, cytosol } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { cellSheetTexture, liningTexture, tiled } from '../textures.js';
import { curve, tubeMesh, flowAlong, subGeo, subMat, PICK, labelSprite } from '../renalkit.js';

// Proximal convoluted tubule (cell scale; ≈ 1 unit ≈ 1 µm, molecules hugely enlarged).
// V1.1 rebuild. The tubule runs along x: a lumen of filtrate (radius RL) lined by ONE CONTINUOUS layer of cuboidal
// epithelial cells (RL → RC) whose apical surface carries a dense brush border of microvilli. Outside: tissue fluid,
// loose supporting tissue and peritubular capillaries. At the "cell cut open" stop the near half is cut away and the cut
// face shows the cells in section: brush border, nucleus, basal mitochondria and the basement membrane.
// Reabsorption path for every particle: lumen → into a tubule cell → out of its base → tissue fluid → into the capillary.
// Glucose and ions: active transport (needs energy). Water: osmosis, following the solutes. Urea: mostly stays in the lumen.
const LEN = 120, RL = 9, RC = 21, CAPY = -36, CAPR = 5.5;

/** the cut face of the epithelium: cuboidal cells in section, drawn on a canvas (lumen side at the top, v = 1) */
function cutFaceTexture(seed = 3) {
  const W = 1024, H = 112, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), r = rng(seed);
  const bb = 14, bm = 6; // brush border height, basement membrane height (px)
  x.fillStyle = '#e4b483'; x.fillRect(0, 0, W, H);
  let cx = 0; const edges = [0];
  while (cx < W) { cx += 74 + r() * 26; edges.push(Math.min(W, cx)); }
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i], b = edges[i + 1], mid = (a + b) / 2;
    const g = x.createLinearGradient(0, bb, 0, H - bm); g.addColorStop(0, '#efc596'); g.addColorStop(1, '#d9a16e'); x.fillStyle = g; x.fillRect(a + 1.5, bb, b - a - 3, H - bb - bm);
    // basal mitochondria: elongated rods standing perpendicular to the base (they power active transport)
    for (let k = 0; k < 7; k++) { const mx = a + 8 + (b - a - 16) * (k + 0.5) / 7 + (r() - 0.5) * 3; x.fillStyle = '#b8603c'; x.beginPath(); x.ellipse(mx, H - bm - 16 - r() * 6, 2.4, 11 + r() * 4, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(255,220,180,0.6)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(mx, H - bm - 26); x.lineTo(mx, H - bm - 8); x.stroke(); }
    // nucleus
    x.fillStyle = '#6a4a86'; x.beginPath(); x.ellipse(mid + (r() - 0.5) * 8, H * 0.47, 15, 12, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#4a2e66'; x.beginPath(); x.arc(mid + 3, H * 0.45, 3.5, 0, Math.PI * 2); x.fill();
    // lateral membranes (slightly wavy)
    x.strokeStyle = '#8a5a3a'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(b, bb); for (let y = bb; y <= H - bm; y += 8) x.lineTo(b + Math.sin(y * 0.3 + i) * 1.6, y); x.stroke();
  }
  // brush border: closely packed microvilli on the lumen side
  for (let px = 0; px < W; px += 3) { x.strokeStyle = r() < 0.5 ? '#f6d2a6' : '#e8bb8a'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(px + 1, bb); x.lineTo(px + 1 + (r() - 0.5), 1 + r() * 2); x.stroke(); }
  // basement membrane
  x.fillStyle = '#8fa2be'; x.fillRect(0, H - bm, W, bm);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildPCT(ctx) {
  const { q, low, glow } = ctx, rand = rng(42);
  const env = makeEnv('pct', { unitUm: 1, radius: 100, fog: { color: 0x2a2018, density: 0.006 } });
  const G = env.group;
  addLights(G, { sky: 0xfff4e6, ground: 0x3a2c20, hemi: 1.3, key: 1.35, fill: 0.55, keyPos: [20, 40, 60] });
  const cut = new THREE.Plane(V(0, 0, -1), 1000); // cut-away for the "cell cut open" stop (removes z > 0)
  const clip = [cut];
  const rad = low ? 28 : 48;
  // ---------------------------------------------------------------- the epithelium (continuous, cuboidal)
  const apTex = cellSheetTexture({ base: '#f0c99c', edge: '#c08a5c', nucleus: '#f0c99c', cells: 10, seed: 7, nuclei: false, tone: 0.06 });
  const apical = new THREE.Mesh(new THREE.CylinderGeometry(RL, RL, LEN, rad, 1, true),
    bioMat({ color: 0xffffff, map: tiled(apTex.map, 2, 12), bumpMap: tiled(apTex.bump, 2, 12), bumpScale: 0.5, roughness: 0.75, side: THREE.BackSide, clip, mottle: 0.12 }));
  apical.rotation.z = Math.PI / 2; apical.userData.pick = 'tubule cell'; G.add(apical);
  const baTex = cellSheetTexture({ base: '#dca77a', edge: '#9c6a44', nucleus: '#7a5a86', cells: 8, seed: 9, elong: 1.2 });
  const basal = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, LEN, rad, 1, true),
    bioMat({ color: 0xffffff, map: tiled(baTex.map, 4, 6), bumpMap: tiled(baTex.bump, 4, 6), bumpScale: 0.8, roughness: 0.7, clip, mottle: 0.12, rimStrength: 0.15 }));
  basal.rotation.z = Math.PI / 2; basal.userData.pick = 'tubule cell'; G.add(basal);
  // basement membrane: a thin pale sleeve around the tubule
  const bmem = new THREE.Mesh(new THREE.CylinderGeometry(RC + 0.6, RC + 0.6, LEN, rad, 1, true), bioMat({ color: 0xa8b8d0, opacity: 0.45, roughness: 0.9, clip, side: THREE.DoubleSide }));
  bmem.rotation.z = Math.PI / 2; bmem.userData.noPick = true; G.add(bmem);
  // end caps of the wall (rings) so the tube has visible thickness at both ends
  const ringG = new THREE.RingGeometry(RL, RC, rad, 1), ringM = bioMat({ color: 0xd9a676, roughness: 0.8, side: THREE.DoubleSide, clip });
  [-LEN / 2, LEN / 2].forEach(x => { const rg = new THREE.Mesh(ringG, ringM); rg.rotation.y = Math.PI / 2; rg.position.x = x; rg.userData.pick = 'tubule cell'; G.add(rg); });
  // cut faces (visible only when the near half is cut away): cells in section
  const faceTex = cutFaceTexture(), faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.85, side: THREE.DoubleSide });
  const faces = new THREE.Group();
  const fLow = new THREE.Mesh(new THREE.PlaneGeometry(LEN, RC - RL), faceMat); fLow.position.set(0, -(RL + RC) / 2, 0);
  const fUp = new THREE.Mesh(new THREE.PlaneGeometry(LEN, RC - RL), faceMat); fUp.position.set(0, (RL + RC) / 2, 0); fUp.rotation.z = Math.PI;
  fLow.userData.pick = fUp.userData.pick = 'tubule cell (cut open: nucleus, mitochondria, microvilli)'; faces.add(fLow, fUp); G.add(faces);
  // brush border (V1.2): short, closely packed, round-tipped microvilli standing ON the apical membrane (about 1 µm
  // tall and 0.1 µm wide, so roughly 10 : 1). Real brush borders are far denser than can be drawn; instances are
  // concentrated where the camera looks closely (level of detail) and the apical texture carries the rest.
  // jittered grid (no bare gaps): fine spacing in the near part of the tubule, coarser further away
  const spots = [], near = -12;
  for (const [x0, x1, d] of [[-LEN / 2 + 0.4, near, low ? 0.5 : 0.34], [near, LEN / 2 - 0.4, low ? 1.0 : 0.62]]) {
    const nA = Math.round(2 * Math.PI * RL / d);
    for (let x = x0; x < x1; x += d) for (let j = 0; j < nA; j++) spots.push([x + (rand() - 0.5) * d * 0.8, (j + 0.5 + (rand() - 0.5) * 0.8) / nA * Math.PI * 2]);
  }
  const NMV = spots.length, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1), Qt = new THREE.Quaternion();
  const mvGeo = new THREE.CapsuleGeometry(0.11, 0.6, 2, low ? 5 : 6); mvGeo.translate(0, 0.38, 0); // base sits on the membrane
  const mv = new THREE.InstancedMesh(mvGeo, bioMat({ color: 0xf8dcb4, clip, roughness: 0.55, mottle: 0.1, rimStrength: 0.25 }), NMV);
  spots.forEach(([x, a], i) => {
    Q.setFromUnitVectors(V(0, 1, 0), V(0, -Math.cos(a), -Math.sin(a)));
    Qt.setFromEuler(new THREE.Euler((rand() - 0.5) * 0.2, 0, (rand() - 0.5) * 0.2)); Q.multiply(Qt);
    M.compose(V(x, Math.cos(a) * (RL + 0.02), Math.sin(a) * (RL + 0.02)), Q, V(1, 0.85 + rand() * 0.3, 1)); mv.setMatrixAt(i, M);
  });
  mv.userData.pick = 'microvilli (brush border)'; G.add(mv);

  // ---------------------------------------------------------------- surrounding tissue and capillaries
  const endoTex = liningTexture({ tint: '#d47c86', gx: 6, gy: 6, seed: 15 }); // flattened endothelium (Bloodstream lining)
  const capMat = bioMat({ color: 0xffffff, map: tiled(endoTex.map, 3, 1), bumpMap: tiled(endoTex.bump, 3, 1), bumpScale: 0.35, roughness: 0.6, side: THREE.DoubleSide, clip, rimStrength: 0.15 });
  const capC = curve([[-LEN / 2 - 10, CAPY + 2, -4], [-20, CAPY - 1, 0], [20, CAPY + 1, 0], [LEN / 2 + 10, CAPY - 2, -3]]);
  const capW = tubeMesh(capC, CAPR, capMat, 60, 24); capW.userData.pick = 'capillary'; G.add(capW);
  const cap2C = curve([[-LEN / 2 - 10, 34, -22], [0, 38, -26], [LEN / 2 + 10, 33, -20]]);
  const cap2 = tubeMesh(cap2C, CAPR, capMat, 40, 20); cap2.userData.pick = 'capillary'; G.add(cap2);
  // a neighbouring tubule in the background and loose connective tissue cells – the tubule is not floating in a void
  const nb = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, LEN * 1.4, 32, 1, true), bioMat({ color: 0xffffff, map: tiled(baTex.map, 4, 8), roughness: 0.8, mottle: 0.1 }));
  nb.rotation.z = Math.PI / 2; nb.rotation.y = 0.5; nb.position.set(10, -8, -62); nb.userData.pick = 'another tubule'; G.add(nb);
  const fibro = new THREE.InstancedMesh(blobGeo(1.6, { seg: 12, amp: 0.25, seed: 4, sx: 2.6, sy: 0.7 }), bioMat({ color: 0xc9a48a, roughness: 0.8, clip }), low ? 12 : 30);
  for (let i = 0; i < fibro.count; i++) { let p; do { p = V((rand() - 0.5) * LEN, -50 + rand() * 90, -40 + rand() * 50); } while (Math.hypot(p.y, p.z) < RC + 3 || Math.hypot(p.y - CAPY, p.z) < CAPR + 3 || Math.hypot(p.y - 36, p.z + 24) < CAPR + 3); Q.setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3)); M.compose(p, Q, S1); fibro.setMatrixAt(i, M); }
  fibro.userData.pick = 'supporting tissue cell'; G.add(fibro);
  const back = new THREE.Mesh(new THREE.SphereGeometry(115, 32, 20), new THREE.MeshLambertMaterial({ color: 0x8a6a58, map: tiled(baTex.map, 8, 4), side: THREE.BackSide }));
  back.userData.noPick = true; G.add(back);
  const tf = cytosol(Math.round(160 * q + 60), () => { for (;;) { const p = V((rand() - 0.5) * LEN, -55 + rand() * 90, (rand() - 0.5) * 60); if (Math.hypot(p.y, p.z) > RC + 1.5 && Math.hypot(p.y - CAPY, p.z) > CAPR + 1.5) return p; } }, 0xd8ecff, 0.35, 0.22, glow, { fade: [2, 6] });
  tf.userData.noPick = true; G.add(tf);

  // ---------------------------------------------------------------- flows
  const lumC = curve([[-LEN / 2 - 5, 0, 0], [LEN / 2 + 5, 0, 0]]);
  const lum = flowAlong(lumC, { types: [{ id: 'water', n: low ? 24 : 50, size: 0.8 }, { id: 'urea', n: low ? 10 : 22, size: 0.9 }, { id: 'glucose', n: low ? 4 : 9, size: 0.9 }, { id: 'ions', n: low ? 8 : 16, size: 0.8 }], radius: RL - 3.4, speed: 0.025, rand });
  const blood = flowAlong(capC, { types: [{ id: 'rbc', n: low ? 4 : 8, size: 3.4, radius: 0.6 }, { id: 'protein', n: low ? 8 : 16, size: 0.6 }], radius: CAPR - 2.2, speed: 0.05, rand });
  G.add(lum.group, blood.group);
  if (ctx.camera) { lum.hideNear = { cam: ctx.camera, r: 5 }; blood.hideNear = { cam: ctx.camera, r: 6 }; }
  // reabsorption: lumen → apical membrane → through the cell → basal membrane → tissue fluid → capillary.
  // The path lies just in front of the cut face (z ≈ 0.6) so it can be followed in the cut-open view.
  const R_TYPES = [['glucose', low ? 4 : 8, 0.9, 1.0], ['ions', low ? 5 : 10, 0.8, 1.0], ['water', low ? 8 : 18, 0.8, 1.4], ['urea', low ? 1 : 3, 0.9, 0.6]];
  const movers = [];
  R_TYPES.forEach(([id, n, size, sp]) => { const m = new THREE.InstancedMesh(subGeo(id, size), subMat(id), n); m.userData.pick = PICK[id]; m.frustumCulled = false; G.add(m); for (let i = 0; i < n; i++) movers.push({ id, m, i, t: rand(), sp: sp * (0.7 + rand() * 0.6), path: null }); });
  const newPath = (mv) => {
    const x = (rand() - 0.5) * (LEN - 24), z = 0.6 + rand() * 0.8;
    mv.path = [V(x - 8, -2, z), V(x - 3, -(RL - 0.5), z), V(x, -15, z), V(x + 2, -(RC + 0.8), z), V(x + 4, -(RC + 6), z), V(x + 6, CAPY + CAPR - 0.8, z * 0.5), V(x + 10, CAPY + 0.5, 0)];
  };
  movers.forEach(newPath);
  const P = V(), E = new THREE.Euler();
  env.params = { energy: 1, view: 'lumen' };
  env.onSet.energy = (v) => { env.params.energy = v; };
  const labels = new THREE.Group();
  const lb = (t, p) => { const l = labelSprite(t); l.position.copy(p); labels.add(l); };
  lb('Filtrate (lumen)', V(-14, 4, 2)); lb('Tubule cells', V(-14, -15, 1)); lb('Tissue fluid', V(-14, -26.5, 1)); lb('Blood (capillary)', V(-14, CAPY - 8.5, 1));
  G.add(labels);
  env.onEnterVp = (id) => { const c = id === 'p_cell'; cut.constant = c ? 0 : 1000; faces.visible = c; labels.visible = c; };
  env.updaters.push((dt, t) => {
    lum.update(dt); blood.update(dt);
    const e = env.params.energy;
    for (const mv of movers) {
      const active = mv.id === 'glucose' || mv.id === 'ions';
      // without energy, active transport stops – and water (which follows solutes by osmosis) slows down too
      const rate = active ? e : mv.id === 'water' ? 0.25 + 0.75 * e : 1;
      mv.t += dt * 0.08 * mv.sp * rate;
      if (mv.t >= 1) { mv.t = 0; newPath(mv); }
      const f = mv.t * (mv.path.length - 1), k = Math.min(mv.path.length - 2, Math.floor(f));
      P.lerpVectors(mv.path[k], mv.path[k + 1], f - k);
      Q.setFromEuler(E.set(t + mv.i, t * 0.7, 0)); M.compose(P, Q, S1); mv.m.setMatrixAt(mv.i, M);
    }
    movers.forEach(mv => { mv.m.instanceMatrix.needsUpdate = true; });
  });
  env.anchors = {
    glucose: V(8, -5, 1.5), ions: V(-6, -5.5, -2), water: V(20, -4, 2.5), urea: V(-14, 2.5, 1), microvilli: V(10, 2, -7.6), mito: V(14, -19, 0.4), capillary: V(14, CAPY + CAPR, -1)
  };
  env.vps = {
    p_lumen: vp([-48, 1.5, 0], [10, -2, 0]),
    p_cell: vp([4, -15, 74], [4, -15, 0]),
    p_capillary: vp([-44, CAPY + 1, -0.5], [10, CAPY + 1.5, -0.5])
  };
  env.hsRange = 90;
  return env;
}
