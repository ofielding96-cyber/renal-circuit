import * as THREE from 'three';
import { makeEnv, vp, addLights, cytosol } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, rng, mitochondrion, blobGeo, COL } from '../parts.js';
import { curve, tubeMesh, flowAlong, subGeo, subMat, PICK, labelSprite } from '../renalkit.js';

// Proximal convoluted tubule (cell scale; illustrative, ≈ 1 unit ≈ 1 µm, molecules hugely enlarged).
// The tubule runs along x. Lumen (filtrate) in the middle, a ring of epithelial cells with a brush border of microvilli,
// tissue fluid outside, and a capillary running parallel underneath (y = −36).
// Reabsorption path for every particle: lumen → through a tubule cell → tissue fluid → capillary (never through a wall elsewhere).
// Glucose and ions: active transport (needs energy). Water: osmosis, following the solutes. Urea: mostly stays in the lumen.
const LEN = 120, RL = 9, RC = 21, CAPY = -36, CAPR = 5.5;

export function buildPCT(ctx) {
  const { q, low, glow } = ctx, rand = rng(42);
  const env = makeEnv('pct', { unitUm: 1, radius: 120, fog: { color: 0x221a12, density: 0.011 } });
  const G = env.group;
  addLights(G, { sky: 0xfff4e6, ground: 0x302418, hemi: 1.35, key: 1.4, keyPos: [20, 40, 50] });
  const cut = new THREE.Plane(V(0, 0, -1), 1000); // cut-away for the "cell cut open" stop
  const cellMat = bioMat({ color: 0xe8b07a, opacity: 0.92, roughness: 0.7, mottle: 0.35, rimStrength: 0.25, side: THREE.DoubleSide, clip: [cut], key: 'pctcell' });
  // ring of epithelial cells (annular sectors extruded along x)
  const NC = low ? 10 : 14, RINGS = low ? 8 : 10, seg = LEN / RINGS;
  const sector = new THREE.Shape(); const dA = Math.PI * 2 / NC, gap = 0.04;
  sector.absarc(0, 0, RC, gap, dA - gap, false); sector.absarc(0, 0, RL, dA - gap, gap, true);
  const secG = new THREE.ExtrudeGeometry(sector, { depth: seg - 0.6, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.4, bevelSegments: 2, curveSegments: 6 });
  secG.rotateY(Math.PI / 2); // extrude along +x
  const cells = new THREE.InstancedMesh(secG, cellMat, NC * RINGS); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1);
  let ci = 0; for (let r = 0; r < RINGS; r++) for (let k = 0; k < NC; k++) { Q.setFromAxisAngle(V(1, 0, 0), k * dA + r * 0.2); M.compose(V(-LEN / 2 + r * seg, 0, 0), Q, S1); cells.setMatrixAt(ci++, M); }
  cells.userData.pick = 'tubule cell'; G.add(cells);
  // nuclei and mitochondria (mitochondria concentrated near the blood side)
  const nucMat = bioMat({ color: COL.nucleus, clip: [cut], key: 'pctnuc' });
  const nuc = new THREE.InstancedMesh(new THREE.SphereGeometry(3, 16, 12), nucMat, NC * RINGS); ci = 0;
  for (let r = 0; r < RINGS; r++) for (let k = 0; k < NC; k++) { const a = k * dA + r * 0.2 + dA / 2; M.compose(V(-LEN / 2 + r * seg + seg / 2, Math.cos(a) * 15, Math.sin(a) * 15), Q.identity(), V(1, 0.8, 1)); nuc.setMatrixAt(ci++, M); }
  nuc.userData.pick = 'nucleus'; G.add(nuc);
  const mitos = [];
  for (let r = 0; r < RINGS; r++) for (let k = 0; k < NC; k++) for (let j = 0; j < (low ? 1 : 3); j++) {
    const a = k * dA + r * 0.2 + dA * (0.25 + rand() * 0.5), rr = 17.5 + rand() * 2.3, m = mitochondrion(2.6, 0.55, k + r + j, { detail: false });
    m.position.set(-LEN / 2 + r * seg + 1.5 + rand() * (seg - 3), Math.cos(a) * rr, Math.sin(a) * rr); m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    m.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.clippingPlanes = [cut]; } }); G.add(m); mitos.push(m);
  }
  // brush border: microvilli pointing into the lumen
  const NMV = low ? 1800 : 5200;
  const mv = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.16, 1.1, 2, 6), bioMat({ color: 0xf2c896, clip: [cut], key: 'mv' }), NMV);
  for (let i = 0; i < NMV; i++) { const a = rand() * Math.PI * 2, x = (rand() - 0.5) * LEN; Q.setFromUnitVectors(V(0, 1, 0), V(0, -Math.cos(a), -Math.sin(a))); M.compose(V(x, Math.cos(a) * (RL - 0.6), Math.sin(a) * (RL - 0.6)), Q, S1); mv.setMatrixAt(i, M); }
  mv.userData.pick = 'microvilli (brush border)'; G.add(mv);
  // capillary underneath
  const capC = curve([[-LEN / 2 - 10, CAPY, 0], [0, CAPY, 0], [LEN / 2 + 10, CAPY, 0]]);
  const capW = tubeMesh(capC, CAPR, membraneMat(0xd06070, 0.35, 0.4, { key: 'pctcap', clip: [cut] }), 40, 24); capW.userData.pick = 'capillary'; G.add(capW);
  const tf = cytosol(Math.round(400 * q + 100), () => { for (;;) { const p = V((rand() - 0.5) * LEN, -60 + rand() * 90, (rand() - 0.5) * 60); const r = Math.hypot(p.y, p.z); if (r > RC + 1 && Math.hypot(p.y - CAPY, p.z) > CAPR + 1) return p; } }, 0xcfe8ff, 0.3, 0.25, glow, { fade: [2, 6] });
  tf.userData.noPick = true; G.add(tf);
  // flows: filtrate along the lumen; blood along the capillary
  const lumC = curve([[-LEN / 2 - 5, 0, 0], [LEN / 2 + 5, 0, 0]]);
  const lum = flowAlong(lumC, { types: [{ id: 'water', n: low ? 60 : 140, size: 0.7 }, { id: 'urea', n: low ? 25 : 60, size: 0.8 }, { id: 'glucose', n: low ? 8 : 18, size: 0.8 }, { id: 'ions', n: low ? 20 : 45, size: 0.7 }], radius: RL - 3.2, speed: 0.025, rand });
  const blood = flowAlong(capC, { types: [{ id: 'rbc', n: low ? 6 : 12, size: 3.6 }, { id: 'protein', n: low ? 20 : 40, size: 0.6 }], radius: CAPR - 2.5, speed: 0.05, rand });
  G.add(lum.group, blood.group);
  // reabsorption: particles travel lumen → apical membrane → cell → basal membrane → tissue fluid → into the capillary
  const R_TYPES = [['glucose', low ? 6 : 14, 0.8, 1.0], ['ions', low ? 8 : 18, 0.7, 1.0], ['water', low ? 16 : 40, 0.7, 1.4], ['urea', low ? 2 : 4, 0.8, 0.6]];
  const movers = [];
  R_TYPES.forEach(([id, n, size, sp]) => { const m = new THREE.InstancedMesh(subGeo(id, size), subMat(id), n); m.userData.pick = PICK[id]; m.frustumCulled = false; G.add(m); for (let i = 0; i < n; i++) movers.push({ id, m, i, t: rand(), sp: sp * (0.7 + rand() * 0.6), path: null }); });
  const newPath = (mv) => {
    const x = (rand() - 0.5) * (LEN - 20), a = -Math.PI / 2 + (rand() - 0.5) * 1.6; const c = Math.cos(a), s = Math.sin(a);
    mv.path = [V(x - 6, c * 3, s * 3), V(x - 3, c * (RL - 0.5), s * (RL - 0.5)), V(x, c * 15, s * 15), V(x + 2, c * (RC + 0.5), s * (RC + 0.5)), V(x + 4, CAPY + (CAPR + 2) * 0.6, s * 6), V(x + 10, CAPY, (rand() - 0.5) * 3)];
  };
  movers.forEach(newPath);
  const P = V();
  env.params = { energy: 1, view: 'lumen' };
  env.onSet.energy = (v) => { env.params.energy = v; };
  env.onEnterVp = (id) => { cut.constant = id === 'p_cell' ? 0 : 1000; };
  env.updaters.push((dt, t) => {
    lum.update(dt); blood.update(dt);
    const e = env.params.energy;
    // glucose leaves the lumen as it is reabsorbed: hide some lumen glucose downstream
    for (const mv of movers) {
      const active = mv.id === 'glucose' || mv.id === 'ions';
      // without energy, active transport stops – and water (which follows solutes by osmosis) slows down too
      const rate = active ? e : mv.id === 'water' ? 0.25 + 0.75 * e : 1;
      mv.t += dt * 0.08 * mv.sp * rate;
      if (mv.t >= 1) { mv.t = 0; newPath(mv); }
      const f = mv.t * (mv.path.length - 1), k = Math.min(mv.path.length - 2, Math.floor(f));
      P.lerpVectors(mv.path[k], mv.path[k + 1], f - k);
      Q.setFromEuler(new THREE.Euler(t + mv.i, t * 0.7, 0)); M.compose(P, Q, S1); mv.m.setMatrixAt(mv.i, M);
    }
    movers.forEach(mv => { mv.m.instanceMatrix.needsUpdate = true; });
  });
  const lb = (t, p, s = 2.2) => { const l = labelSprite(t, { scale: s }); l.position.copy(p); G.add(l); return l; };
  lb('FILTRATE (lumen)', V(-20, 5.5, 3)); lb('Tubule cells', V(-30, 26, 0)); lb('Tissue fluid', V(-30, -26, 14)); lb('BLOOD (capillary)', V(-30, CAPY + 8, 0));
  env.anchors = {
    glucose: V(8, -6, 1.5), ions: V(-6, -6.5, -2), water: V(20, -5, 2.5), urea: V(-14, 2.5, 1), microvilli: V(10, 0, -8.5), mito: V(14, -18.5, 3), capillary: V(14, CAPY + 3.5, 0)
  };
  env.vps = {
    p_lumen: vp([-48, 1.5, 0], [10, -2.5, 0]),
    p_cell: vp([8, -10, 46], [8, -12, 0]),
    p_capillary: vp([-44, CAPY + 1, 0], [10, CAPY + 2, 0])
  };
  env.hsRange = 80;
  return env;
}
