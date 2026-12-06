import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { curve, tubeMesh, flowAlong, subGeo, subMat, PICK, labelSprite } from '../renalkit.js';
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
  const env = makeEnv('dialyser', { unitUm: 20, radius: 300, fog: { color: 0x0f1a26, density: 0.012 } });
  const G = env.group;
  addLights(G, { sky: 0xeef6ff, ground: 0x203040, hemi: 1.35, key: 1.3 });

  // ---------------- fibre bundle
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 200, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.12, side: THREE.BackSide, depthWrite: false }));
  shell.rotation.z = Math.PI / 2; shell.userData.pick = 'dialyser casing'; G.add(shell);
  const NF = low ? 40 : 90, fibres = [], fibreMat = membraneMat(0xf2f2ea, 0.5, 0.45, { key: 'fibre' });
  for (let i = 0; i < NF; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 36, y = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(y) < 7 && Math.abs(z) < 7 && i > 0) continue; // keep the central fibre's surroundings clear for the camera
    const c = i === 0 ? curve([[-100, 0, 0], [100, 0, 0]]) : curve([[-100, y, z], [0, y + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2], [100, y, z]]);
    const t = tubeMesh(c, 5, fibreMat, 8, low ? 10 : 16); t.userData.pick = 'hollow fibre (partially permeable membrane)'; G.add(t); fibres.push(c);
  }
  // blood inside fibres (flowing +x), dialysis fluid between fibres (flowing −x)
  const bF = fibres.slice(0, low ? 6 : 14).map(c => flowAlong(c, { types: [{ id: 'rbc', n: low ? 4 : 7, size: 3.4 }, { id: 'urea', n: low ? 6 : 12, size: 0.9 }], radius: 2.4, speed: 0.04, rand }));
  const dC = [curve([[100, 0, 9], [-100, 0, 9]]), curve([[100, 10, -3], [-100, 10, -3]]), curve([[100, -10, 3], [-100, -10, 3]]), curve([[100, 4, -12], [-100, 4, -12]])];
  const dF = dC.map(c => flowAlong(c, { types: [{ id: 'water', n: low ? 8 : 18, size: 0.9 }, { id: 'glucose', n: low ? 2 : 5, size: 1 }, { id: 'ions', n: low ? 3 : 7, size: 0.9 }], radius: 2.5, speed: 0.06, rand }));
  [...bF, ...dF].forEach(f => G.add(f.group));
  const lb = (t, p, s = 3) => { const l = labelSprite(t, { scale: s }); l.position.copy(p); G.add(l); return l; };
  lb('Blood flows INSIDE each fibre →', V(-30, 8, 6)); lb('← Dialysis fluid flows AROUND the fibres (opposite direction)', V(-25, -12, 12));

  // ---------------- membrane model (molecular)
  const M0 = new THREE.Group(); M0.position.y = MCY; G.add(M0);
  const memG = new THREE.BoxGeometry(2, MY * 2, MZ * 2);
  const mem = new THREE.Mesh(memG, bioMat({ color: 0xf2f2ea, opacity: 0.55, side: THREE.DoubleSide, key: 'dmem', depthWrite: false })); mem.userData.pick = 'partially permeable membrane'; M0.add(mem);
  const pores = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.2, 1.2, 2.2, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x406080, side: THREE.DoubleSide }), 60); const Mx = new THREE.Matrix4(), Qx = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2);
  for (let i = 0; i < 60; i++) { Mx.compose(V(0, (i % 10 - 4.5) * 8, (Math.floor(i / 10) - 2.5) * 6), Qx, V(1, 1, 1)); pores.setMatrixAt(i, Mx); }
  pores.userData.pick = 'pore in the membrane'; M0.add(pores);
  const ml = (t, p, s = 3) => { const l = labelSprite(t, { scale: s }); l.position.copy(p); M0.add(l); return l; };
  ml('BLOOD ↑', V(-16, MY + 5, 0), 4); ml('DIALYSIS FLUID ↓', V(16, MY + 5, 0), 4); ml('Partially permeable membrane', V(0, -MY - 5, 0), 3);
  const counter = ml('Urea: blood 0 · fluid 0', V(0, MY + 12, 0), 3.4);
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
  env.onEnterVp = (id) => { const mm = id === 'dy_membrane'; M0.visible = mm; env.unitUm = mm ? 0.001 : 20; };
  env.counts = () => { const c = { blood: { urea: 0, glucose: 0, ions: 0 }, fluid: { urea: 0, glucose: 0, ions: 0 } }; P.forEach(x => { if (c.blood[x.id] != null) c[x.side < 0 ? 'blood' : 'fluid'][x.id]++; }); return c; };
  const MM = new THREE.Matrix4(), QQ = new THREE.Quaternion(), S1 = V(1, 1, 1);
  let tc = 0;
  env.updaters.push((dt, t) => {
    bF.forEach(f => f.update(dt)); dF.forEach(f => f.update(dt));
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
    tc += dt; if (tc > 0.5) { tc = 0; const c = env.counts(); const ns = labelSprite(`Urea particles – blood: ${c.blood.urea} · fluid: ${c.fluid.urea}`, { scale: 3.4 }); counter.material.map.dispose(); counter.material = ns.material; counter.scale.copy(ns.scale); }
  });
  env.anchors = { fibre: V(-20, 6.5, 2), urea: V(-8, MCY + 18, 6), glucose: V(8, MCY + 6, 8), water: V(6, MCY - 20, 8) };
  env.vps = {
    dy_fibres: vp([-80, 1, 0], [20, -1, 0]),
    dy_membrane: vp([0, MCY + 4, 95], [0, MCY, 0])
  };
  env.hsRange = 150;
  return env;
}
