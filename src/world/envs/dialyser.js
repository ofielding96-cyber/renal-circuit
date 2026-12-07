import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { curve, tubeMesh, flowAlong, subGeo, subMat, PICK, labelSprite, arrow } from '../renalkit.js';
import { DIALYSIS_FLUIDS, PATIENT_START } from '../../sim/renal.js';

// Inside a hollow-fibre dialyser. Stop dy_fibres: tissue-like scale, fibres ≈ 0.2 mm wide (1 unit ≈ 20 µm; illustrative).
// Stop dy_membrane (at y = −200): molecular model of the membrane. Blood (left, x < 0) flows UP; dialysis fluid (right) flows DOWN
// (countercurrent). Every particle moves randomly; small particles can cross the pores, cells and proteins cannot. Net movement
// emerges from the different numbers on each side – nothing is pumped across. Fresh fluid entering at the top keeps the urea
// gradient; with "fluid not replaced" the dialysate recirculates and its urea builds up. The fluid composition comes from the
// shared model's DIALYSIS_FLUIDS, so the scene, investigation 4 and the questions agree.
const MX = 30, MY = 40, MZ = 18, MCY = -200;

export function buildDialyser(ctx) {
  const { q, low } = ctx, rand = rng(13);
  const env = makeEnv('dialyser', { unitUm: 20, radius: 300, fog: { color: 0x16222e, density: 0.0022 } });
  const G = env.group;
  addLights(G, { sky: 0xeef6ff, ground: 0x203040, hemi: 1.35, key: 1.3 });

  // ---------------- a short section of the dialyser cartridge, cut open (fibres calibrated; casing and fibre number simplified)
  const LEN = 160, RCAS = 40, RF = 5;
  const cut = new THREE.Plane(V(0, 0, -1), 3), clip = [cut]; // removes the front (z > 3) so the inside shows
  const casMat = bioMat({ color: 0xcfe2ee, roughness: 0.35, opacity: 0.55, side: THREE.DoubleSide, clip, rimStrength: 0.3, rim: 0xffffff, mottle: 0.02 });
  const cas = new THREE.Mesh(new THREE.CylinderGeometry(RCAS, RCAS, LEN, 64, 1, true), casMat); cas.rotation.z = Math.PI / 2; cas.userData.pick = 'dialyser casing'; G.add(cas);
  const casIn = new THREE.Mesh(new THREE.CylinderGeometry(RCAS - 2.5, RCAS - 2.5, LEN, 64, 1, true), bioMat({ color: 0x9fb6c6, roughness: 0.5, side: THREE.BackSide, clip, mottle: 0.05 })); casIn.rotation.z = Math.PI / 2; casIn.userData.pick = 'dialyser casing'; G.add(casIn);
  // blood headers at both ends: the blood compartment that feeds every fibre (red), with the blood tubing
  const headMat = bioMat({ color: 0xb8323c, roughness: 0.5, side: THREE.DoubleSide, clip, mottle: 0.1 });
  [-1, 1].forEach(sg => {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(RCAS, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), bioMat({ color: 0xd8e6ee, roughness: 0.35, opacity: 0.6, side: THREE.DoubleSide, clip, mottle: 0.02 }));
    cap.scale.set(1, 0.35, 1); cap.rotation.z = -sg * Math.PI / 2; cap.position.x = sg * LEN / 2; cap.userData.pick = 'blood header (end cap)'; G.add(cap);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(RCAS - 3, RCAS - 3, 3, 40), headMat); pool.rotation.z = Math.PI / 2; pool.position.x = sg * (LEN / 2 + 2); pool.userData.pick = 'blood header (end cap)'; G.add(pool);
  });
  const tubeR = bioMat({ color: 0xc8303a, roughness: 0.35, mottle: 0.05 }), tubeY = bioMat({ color: 0xf0d070, roughness: 0.35, mottle: 0.05, opacity: 0.9 });
  const bInC = curve([[-LEN / 2 - 36, -34, 0], [-LEN / 2 - 22, -12, 0], [-LEN / 2 - 12, 0, 0]]), bOutC = curve([[LEN / 2 + 12, 0, 0], [LEN / 2 + 22, 12, 0], [LEN / 2 + 36, 34, 0]]);
  const bIn = tubeMesh(bInC, 3.5, tubeR, 20, 12), bOut = tubeMesh(bOutC, 3.5, tubeR, 20, 12); bIn.userData.pick = bOut.userData.pick = 'blood tubing (to and from the patient)'; G.add(bIn, bOut);
  // dialysis fluid ports on the side of the casing: fresh fluid in near the blood outlet, used fluid out near the inlet
  const fInC = curve([[LEN / 2 - 18, RCAS + 30, -6], [LEN / 2 - 18, RCAS + 8, -6], [LEN / 2 - 18, RCAS - 1, -6]]), fOutC = curve([[-LEN / 2 + 18, RCAS - 1, -6], [-LEN / 2 + 18, RCAS + 8, -6], [-LEN / 2 + 18, RCAS + 30, -6]]);
  const fIn = tubeMesh(fInC, 3, tubeY, 12, 12), fOut = tubeMesh(fOutC, 3, tubeY, 12, 12); fIn.userData.pick = fOut.userData.pick = 'dialysis fluid tubing'; G.add(fIn, fOut);
  // the fibre bundle: hexagonally packed hollow fibres (open tubes: blood inside, fluid in the spaces between)
  const fibreMat = bioMat({ color: 0xf4f0e2, roughness: 0.55, side: THREE.DoubleSide, clip, rimStrength: 0.3, mottle: 0.08 });
  const fpos = [];
  for (let row = -6; row <= 6; row++) for (let col = -6; col <= 6; col++) { const y = row * 11 * 0.866, z = (col + (row % 2 ? 0.5 : 0)) * 11; if (Math.hypot(y, z) < RCAS - RF - 3.5) fpos.push([y, z]); }
  const fib = new THREE.InstancedMesh(new THREE.CylinderGeometry(RF, RF, LEN, low ? 12 : 20, 1, true), fibreMat, fpos.length);
  const Mf = new THREE.Matrix4(), Qf = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2);
  fpos.forEach(([y, z], i) => { Mf.compose(V(0, y, z), Qf, V(1, 1, 1)); fib.setMatrixAt(i, Mf); });
  fib.userData.pick = 'hollow fibre (partially permeable membrane)'; G.add(fib);
  // the inside of each fibre is lined red where it is cut open, so the fibres read as hollow tubes full of blood
  const fibIn = new THREE.InstancedMesh(new THREE.CylinderGeometry(RF - 0.7, RF - 0.7, LEN, low ? 12 : 20, 1, true), bioMat({ color: 0xa8303a, roughness: 0.6, side: THREE.BackSide, clip, mottle: 0.1 }), fpos.length);
  fpos.forEach(([y, z], i) => { Mf.compose(V(0, y, z), Qf, V(1, 1, 1)); fibIn.setMatrixAt(i, Mf); });
  fibIn.userData.pick = 'blood inside a hollow fibre'; G.add(fibIn);
  // dialysis fluid fills the casing round the fibres: a pale blue-yellow back wall shows that compartment
  const fluidBack = new THREE.Mesh(new THREE.PlaneGeometry(LEN, RCAS * 2 - 6), bioMat({ color: 0x8fb0b8, roughness: 0.8, clip, mottle: 0.1 })); fluidBack.position.z = -RCAS + 6; fluidBack.userData.pick = 'dialysis fluid (round the fibres)'; G.add(fluidBack);
  // blood inside the fibres that are cut open (centre near the cut plane) flows +x; fluid between the fibres flows −x
  const openF = fpos.filter(([, z]) => Math.abs(z - 0) < 6).slice(0, low ? 4 : 7);
  const bF = openF.map(([y, z]) => flowAlong(curve([[-LEN / 2, y, z], [LEN / 2, y, z]]), { types: [{ id: 'rbc', n: low ? 3 : 6, size: 3.2, radius: 0.3 }, { id: 'urea', n: low ? 3 : 6, size: 1.0 }, { id: 'glucose', n: 2, size: 1.0 }], radius: 2.4, speed: 0.04, rand }));
  const gapY = []; for (let row = -5; row <= 5; row++) gapY.push((row + 0.5) * 11 * 0.866);
  const dF = gapY.filter((_, i) => i % 2 === 0).map(y => flowAlong(curve([[LEN / 2 - 10, y, 1.5], [-LEN / 2 + 10, y, 1.5]]), { types: [{ id: 'water', n: low ? 3 : 7, size: 0.9 }, { id: 'glucose', n: low ? 1 : 2, size: 1.0 }, { id: 'ions', n: low ? 2 : 3, size: 0.9 }, { id: 'urea', n: 1, size: 1.0 }], radius: 1.2, speed: 0.05, rand }));
  const bTub = [flowAlong(bInC, { types: [{ id: 'rbc', n: 5, size: 2.4, radius: 0.2 }], radius: 0.5, speed: 0.1, rand }), flowAlong(bOutC, { types: [{ id: 'rbc', n: 5, size: 2.4, radius: 0.2 }], radius: 0.5, speed: 0.1, rand })];
  [...bF, ...dF, ...bTub].forEach(f => G.add(f.group));
  // flow arrows: blood (red) one way, dialysis fluid (yellow) the other way
  const flows = new THREE.Group(); G.add(flows);
  flows.add(arrow(V(-40, RCAS + 14, 0), V(40, RCAS + 14, 0), 0xe04848, 1.4), arrow(V(40, -RCAS - 14, 0), V(-40, -RCAS - 14, 0), 0xe8c040, 1.4));
  const fl = (t, p, bg) => { const l = labelSprite(t, { bg }); l.position.copy(p); flows.add(l); };
  fl('Blood flows inside the fibres →', V(0, RCAS + 24, 0), 'rgba(120,20,30,0.85)'); fl('← Dialysis fluid flows round the fibres, the opposite way', V(0, -RCAS - 24, 0), 'rgba(110,80,10,0.88)');
  fl('Blood in', V(-LEN / 2 - 30, -44, 0)); fl('Cleaned blood out', V(LEN / 2 + 30, 44, 0)); fl('Fresh fluid in', V(LEN / 2 - 18, RCAS + 38, -6)); fl('Used fluid out', V(-LEN / 2 + 18, RCAS + 38, -6));
  // ---------------- membrane model (molecular)
  const M0 = new THREE.Group(); M0.position.y = MCY; G.add(M0);
  const memG = new THREE.BoxGeometry(2, MY * 2, MZ * 2);
  const mem = new THREE.Mesh(memG, bioMat({ color: 0xf2f2ea, opacity: 0.55, side: THREE.DoubleSide, key: 'dmem', depthWrite: false })); mem.userData.pick = 'partially permeable membrane'; M0.add(mem);
  const pores = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.2, 1.2, 2.2, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x406080, side: THREE.DoubleSide }), 60); const Mx = new THREE.Matrix4(), Qx = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2);
  for (let i = 0; i < 60; i++) { Mx.compose(V(0, (i % 10 - 4.5) * 8, (Math.floor(i / 10) - 2.5) * 6), Qx, V(1, 1, 1)); pores.setMatrixAt(i, Mx); }
  pores.userData.pick = 'pore in the membrane'; M0.add(pores);
  const ml = (t, p, o = {}) => { const l = labelSprite(t, o); l.position.copy(p); M0.add(l); return l; };
  ml('Blood ↑', V(-16, MY + 5, 0), { bg: 'rgba(120,20,30,0.85)' }); ml('Dialysis fluid ↓', V(16, MY + 5, 0), { bg: 'rgba(110,80,10,0.88)' }); ml('Partially permeable membrane', V(0, -MY - 5, 0));
  const counter = ml('Urea: blood 0 · fluid 0', V(0, MY + 12, 0));
  // V1.2: link to the dialyser, the two processes, and what the counts can and cannot show
  ml('Close-up of the wall of ONE fibre: blood inside it, dialysis fluid outside (countercurrent)', V(0, MY + 19, 0), { px: 0.028, bg: 'rgba(20,50,70,0.88)' });
  ml('Diffusion: urea moves from high to low concentration through the pores', V(0, -MY - 11, 0), { px: 0.026 });
  ml('Ultrafiltration (excess water pushed across by pressure) is NOT simulated here', V(0, -MY - 16, 0), { px: 0.026 });
  ml('Symbolic particles, not to scale. Counts are illustrative: concentration also depends on volume', V(0, -MY - 21, 0), { px: 0.024, bg: 'rgba(40,30,10,0.85)' });
  // particles. Concentrations (g/dm³) are turned into particle numbers with one scale per substance so numbers stay readable.
  const PER = { urea: 14, glucose: 10, ions: 4 }, CAP = low ? 0.5 : 1;
  const TYPES = { urea: [0.9, true], glucose: [1.1, true], ions: [0.8, true], water: [0.7, true], protein: [2.2, false], rbc: [6, false] };
  const meshes = {}, P = [];
  const MAXN = { urea: 70, glucose: 40, ions: 40, water: 80, protein: 14, rbc: 3 };
  Object.entries(TYPES).forEach(([id, [s]]) => { const m = new THREE.InstancedMesh(subGeo(id, s), subMat(id), Math.round(MAXN[id] * CAP) * (id === 'protein' || id === 'rbc' ? 1 : 2)); m.count = 0; m.userData.pick = PICK[id]; m.frustumCulled = false; M0.add(m); meshes[id] = m; });
  env.params = { fluid: 'good', refresh: true, uf: true };
  const spawn = (id, side) => ({ id, side, p: V(side < 0 ? -MX + rand() * (MX - 3) : 3 + rand() * (MX - 3), (rand() * 2 - 1) * MY, (rand() * 2 - 1) * MZ), v: V() });
  const fluidN = (id) => Math.round((DIALYSIS_FLUIDS[env.params.fluid][id === 'ions' ? 'na' : id] || 0) * PER[id] * CAP / (id === 'ions' ? 3.2 / 2.8 : 1));
  const reset = () => {
    P.length = 0;
    const bloodN = { urea: Math.round(PATIENT_START.urea * PER.urea * CAP * 0.5 / 0.9), glucose: Math.round(PATIENT_START.glucose * PER.glucose * CAP), ions: Math.round(PATIENT_START.na / 3.2 * 2.8 * PER.ions * CAP) };
    Object.entries(bloodN).forEach(([id, n]) => { for (let i = 0; i < Math.min(n, MAXN[id] * CAP); i++) P.push(spawn(id, -1)); });
    ['urea', 'glucose', 'ions'].forEach(id => { for (let i = 0; i < Math.min(fluidN(id), MAXN[id] * CAP); i++) P.push(spawn(id, 1)); });
    for (let i = 0; i < 30 * CAP; i++) { P.push(spawn('water', -1)); P.push(spawn('water', 1)); }
    for (let i = 0; i < MAXN.protein * CAP; i++) P.push(spawn('protein', -1));
    for (let i = 0; i < 3; i++) P.push(spawn('rbc', -1));
  };
  reset();
  env.reset = reset;
  env.onSet.fluid = () => reset();
  env.onSet.refresh = () => {};
  env.onEnterVp = (id) => { const mm = id === 'dy_membrane'; M0.visible = mm; env.unitUm = mm ? 0.001 : 20; flows.visible = !mm; };
  env.counts = () => { const c = { blood: { urea: 0, glucose: 0, ions: 0 }, fluid: { urea: 0, glucose: 0, ions: 0 } }; P.forEach(x => { if (c.blood[x.id] != null) c[x.side < 0 ? 'blood' : 'fluid'][x.id]++; }); return c; };
  const MM = new THREE.Matrix4(), QQ = new THREE.Quaternion(), S1 = V(1, 1, 1);
  let tc = 0;
  env.updaters.push((dt, t) => {
    bF.forEach(f => f.update(dt)); dF.forEach(f => f.update(dt)); bTub.forEach(f => f.update(dt));
    if (!M0.visible) return;
    dt = Math.min(dt, 0.05);
    const decay = Math.exp(-dt / 0.6);
    for (const x of P) {
      const [s, small] = TYPES[x.id];
      const kick = Math.sqrt(1 - decay * decay) * 22;
      x.v.multiplyScalar(decay).add(V((rand() - 0.5) * kick, (rand() - 0.5) * kick, (rand() - 0.5) * kick));
      const flow = x.side < 0 ? 4 : -6; // countercurrent bulk flow
      const nx = x.p.x + x.v.x * dt;
      // crossing the membrane (x = 0): only small particles, only through a pore region (probabilistic)
      if ((x.p.x < 0) !== (nx < 0)) {
        if (small && rand() < 0.35) { x.side = -x.side; x.p.x = nx; }
        else x.v.x = -x.v.x;
      } else x.p.x = nx;
      if (x.side < 0) x.p.x = Math.min(-1.2 - s * 0.5, Math.max(-MX, x.p.x)); else x.p.x = Math.max(1.2 + s * 0.5, Math.min(MX, x.p.x));
      x.p.y += (x.v.y + flow) * dt; x.p.z += x.v.z * dt;
      x.p.z = Math.max(-MZ, Math.min(MZ, x.p.z));
      // blood recirculates (it is the patient's blood); dialysis fluid leaving the bottom is replaced by fresh fluid at the top
      if (x.side < 0) { if (x.p.y > MY) x.p.y = -MY; if (x.p.y < -MY) x.p.y = MY; }
      else if (x.p.y < -MY) { x.p.y = MY; if (env.params.refresh && x.id !== 'water') x.dead = true; }
      else if (x.p.y > MY) x.p.y = -MY;
      // ultrafiltration: a little pressure pushes water to the fluid side
      if (env.params.uf && x.id === 'water' && x.side < 0 && rand() < dt * 0.02) { x.side = 1; x.p.x = 2; }
    }
    // fresh fluid: keep the fluid side's composition as the chosen dialysis fluid
    if (env.params.refresh) {
      for (let i = P.length - 1; i >= 0; i--) if (P[i].dead) P.splice(i, 1);
      ['urea', 'glucose', 'ions'].forEach(id => { const want = fluidN(id), have = P.filter(x => x.id === id && x.side > 0).length; for (let k = have; k < Math.min(want, MAXN[id] * CAP) && rand() < 0.5; k++) { const n = spawn(id, 1); n.p.y = MY; P.push(n); } });
    }
    const idx = {}; Object.keys(meshes).forEach(k => { idx[k] = 0; });
    for (const x of P) { const m = meshes[x.id]; if (idx[x.id] >= m.instanceMatrix.count) continue; QQ.setFromEuler(new THREE.Euler(t + x.p.x, t, 0)); MM.compose(x.p, QQ, S1); m.setMatrixAt(idx[x.id]++, MM); }
    Object.entries(meshes).forEach(([k, m]) => { m.count = idx[k]; m.instanceMatrix.needsUpdate = true; });
    tc += dt; if (tc > 0.5) { tc = 0; const c = env.counts(); const ns = labelSprite(`Urea particles shown – blood side: ${c.blood.urea} · fluid side: ${c.fluid.urea}`); counter.material.map.dispose(); counter.material = ns.material; counter.scale.copy(ns.scale); }
  });
  env.anchors = { fibre: V(-20, openF[0][0] + RF, openF[0][1] - 1), urea: V(-8, MCY + 18, 6), glucose: V(8, MCY + 6, 8), water: V(6, MCY - 20, 8) };
  env.vps = {
    dy_fibres: vp([-14, 26, 196], [0, 2, 0]),
    dy_membrane: vp([0, MCY - 1, 128], [0, MCY - 1, 0])
  };
  env.hsRange = 150;
  return env;
}
