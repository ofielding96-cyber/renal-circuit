import * as THREE from 'three';
import { makeEnv, vp, addLights, cytosol } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, rng, COL } from '../parts.js';
import { curve, tubeMesh, flowAlong, subGeo, subMat, PICK, labelSprite } from '../renalkit.js';
import { permeability, kidneyMinute } from '../../sim/renal.js';

// Collecting duct (cell scale; illustrative). The duct runs along x; principal cells line it; a capillary runs underneath.
// The ADH level (env.params.adh, 0–1) comes from the controls and is fed into the SHARED model: permeability p(ADH)
// sets how many water channels (aquaporins) are in the membrane facing the filtrate and how fast water leaves the duct;
// urine colour follows the model's urine concentration. ADH (gold) arrives in the blood and binds on the BLOOD side of
// the cells – it never enters the filtrate and never carries water. Water moves through the channels by osmosis.
// The molecular close-up (stop d_cell) is at y = −250 (1 unit ≈ 1 nm).
const LEN = 120, RL = 8, RC = 18, CAPY = -30, CAPR = 5;

export function buildDuct(ctx) {
  const { q, low, glow } = ctx, rand = rng(88);
  const env = makeEnv('duct', { unitUm: 1, radius: 300, fog: { color: 0x14202a, density: 0.011 } });
  const G = env.group;
  addLights(G, { sky: 0xeef6ff, ground: 0x203040, hemi: 1.35, key: 1.35, keyPos: [20, 40, 50] });
  // principal cells: cuboidal ring
  const NC = low ? 10 : 14, RINGS = low ? 8 : 12, seg = LEN / RINGS, dA = Math.PI * 2 / NC;
  const sector = new THREE.Shape(); sector.absarc(0, 0, RC, 0.04, dA - 0.04, false); sector.absarc(0, 0, RL, dA - 0.04, 0.04, true);
  const secG = new THREE.ExtrudeGeometry(sector, { depth: seg - 0.6, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 2, curveSegments: 6 }); secG.rotateY(Math.PI / 2);
  const cells = new THREE.InstancedMesh(secG, bioMat({ color: 0x9ec6d8, opacity: 0.88, roughness: 0.7, mottle: 0.3, side: THREE.DoubleSide, key: 'dcell' }), NC * RINGS);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1); let ci = 0;
  for (let r = 0; r < RINGS; r++) for (let k = 0; k < NC; k++) { Q.setFromAxisAngle(V(1, 0, 0), k * dA + r * 0.25); M.compose(V(-LEN / 2 + r * seg, 0, 0), Q, S1); cells.setMatrixAt(ci++, M); }
  cells.userData.pick = 'collecting duct cell'; G.add(cells);
  const nuc = new THREE.InstancedMesh(new THREE.SphereGeometry(2.6, 14, 10), bioMat({ color: COL.nucleus, key: 'dnuc' }), NC * RINGS); ci = 0;
  for (let r = 0; r < RINGS; r++) for (let k = 0; k < NC; k++) { const a = k * dA + r * 0.25 + dA / 2; M.compose(V(-LEN / 2 + r * seg + seg / 2, Math.cos(a) * 13, Math.sin(a) * 13), Q.identity(), S1); nuc.setMatrixAt(ci++, M); }
  nuc.userData.pick = 'nucleus'; G.add(nuc);
  // aquaporin channels on the lumen-facing membrane (count follows permeability) and spare ones in vesicles inside the cells
  const NAQ = low ? 300 : 900;
  const aqp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.55, 1.6, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0x7c5cf0, emissive: 0x3a2a90, emissiveIntensity: 0.5, side: THREE.DoubleSide }), NAQ);
  const aqPos = []; for (let i = 0; i < NAQ; i++) { const a = rand() * Math.PI * 2, x = (rand() - 0.5) * LEN; aqPos.push({ x, a }); }
  aqp.userData.pick = 'aquaporin (water channel)'; G.add(aqp);
  const NV = low ? 120 : 360;
  const ves = new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 8, 6), new THREE.MeshStandardMaterial({ color: 0xb8a0f0, transparent: true, opacity: 0.8 }), NV);
  const vesPos = []; for (let i = 0; i < NV; i++) { const a = rand() * Math.PI * 2; vesPos.push({ x: (rand() - 0.5) * LEN, a, r: 10.5 + rand() * 4 }); }
  ves.userData.pick = 'vesicle containing aquaporins'; G.add(ves);
  // capillary
  const capC = curve([[-LEN / 2 - 10, CAPY, 0], [LEN / 2 + 10, CAPY, 0]]);
  const capW = tubeMesh(capC, CAPR, membraneMat(0xd06070, 0.35, 0.4, { key: 'dcap' }), 30, 24); capW.userData.pick = 'capillary'; G.add(capW);
  const tf = cytosol(Math.round(300 * q + 80), () => { for (;;) { const p = V((rand() - 0.5) * LEN, -50 + rand() * 80, (rand() - 0.5) * 60); if (Math.hypot(p.y, p.z) > RC + 1 && Math.hypot(p.y - CAPY, p.z) > CAPR + 1) return p; } }, 0xcfe8ff, 0.3, 0.22, glow, { fade: [2, 6] });
  tf.userData.noPick = true; G.add(tf);
  // filtrate in the lumen; fluid colour follows urine concentration
  const lumenFluid = new THREE.Mesh(new THREE.CylinderGeometry(RL - 2.2, RL - 2.2, LEN + 10, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xf6eaa0, transparent: true, opacity: 0.12, side: THREE.BackSide, depthWrite: false }));
  lumenFluid.rotation.z = Math.PI / 2; lumenFluid.userData.noPick = true; G.add(lumenFluid);
  const lumC = curve([[-LEN / 2 - 5, 0, 0], [LEN / 2 + 5, 0, 0]]);
  const lum = flowAlong(lumC, { types: [{ id: 'water', n: low ? 60 : 150, size: 0.7 }, { id: 'urea', n: low ? 30 : 70, size: 0.8 }, { id: 'ions', n: low ? 10 : 24, size: 0.7 }], radius: RL - 3, speed: 0.02, rand });
  const blood = flowAlong(capC, { types: [{ id: 'rbc', n: low ? 6 : 12, size: 3.4 }], radius: CAPR - 2.5, speed: 0.05, rand });
  const adhFlow = flowAlong(capC, { types: [{ id: 'adh', n: low ? 20 : 50, size: 0.9 }], radius: CAPR - 1.2, speed: 0.05, rand });
  G.add(lum.group, blood.group, adhFlow.group);
  // ADH bound to receptors on the blood side of the cells
  const NB = low ? 30 : 80;
  const bound = new THREE.InstancedMesh(subGeo('adh', 0.9), subMat('adh'), NB); bound.userData.pick = 'ADH bound to a receptor (blood side)'; bound.frustumCulled = false; G.add(bound);
  const bPos = []; for (let i = 0; i < NB; i++) { const a = -Math.PI / 2 + (rand() - 0.5) * 2.2; bPos.push({ x: (rand() - 0.5) * LEN, a }); }
  // water molecules leaving the duct through channels: lumen → channel → cell → tissue fluid → capillary
  const NW = low ? 30 : 80;
  const wMesh = new THREE.InstancedMesh(subGeo('water', 0.7), subMat('water'), NW); wMesh.userData.pick = PICK.water; wMesh.frustumCulled = false; G.add(wMesh);
  const W = []; for (let i = 0; i < NW; i++) W.push({ i, t: rand(), path: null, on: true });
  const newW = (w) => { const x = (rand() - 0.5) * (LEN - 20), a = -Math.PI / 2 + (rand() - 0.5) * 1.4, c = Math.cos(a), s = Math.sin(a); w.path = [V(x - 4, c * 3, s * 3), V(x, c * (RL - 0.3), s * (RL - 0.3)), V(x + 1, c * 13, s * 13), V(x + 2, c * (RC + 1), s * (RC + 1)), V(x + 5, CAPY + CAPR * 0.7, s * 4), V(x + 10, CAPY, 0)]; };
  W.forEach(newW);

  // ---------------------------------------------------------------- molecular close-up of the apical membrane (y = −250)
  const MZ = V(0, -250, 0), C = new THREE.Group(); C.position.copy(MZ); G.add(C);
  const memMat = bioMat({ color: 0xe0a070, opacity: 0.85, roughness: 0.6, key: 'apmem' });
  const mem = new THREE.Mesh(new THREE.BoxGeometry(90, 4, 60), memMat); mem.userData.pick = 'cell membrane (facing the filtrate)'; C.add(mem);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.7, 8, 6), bioMat({ color: 0xf0c090, key: 'heads' }), low ? 600 : 1800);
  for (let i = 0; i < heads.count; i++) { M.makeTranslation((rand() - 0.5) * 90, (i % 2 ? 2.2 : -2.2), (rand() - 0.5) * 60); heads.setMatrixAt(i, M); }
  heads.userData.pick = 'cell membrane (facing the filtrate)'; C.add(heads);
  const NCH = 16, chans = [];
  for (let i = 0; i < NCH; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) { const sub = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 6, 10), new THREE.MeshStandardMaterial({ color: 0x7c5cf0, emissive: 0x2a1a70, emissiveIntensity: 0.4, roughness: 0.4 })); sub.position.set(Math.cos(k * Math.PI / 2) * 1.5, 0, Math.sin(k * Math.PI / 2) * 1.5); g.add(sub); }
    g.position.set(-36 + (i % 8) * 10 + (rand() - 0.5) * 3, 0, i < 8 ? -12 : 12); g.traverse(o => { if (o.isMesh) o.userData.pick = 'aquaporin (water channel)'; }); C.add(g); chans.push(g);
  }
  const vesC = []; for (let i = 0; i < 10; i++) { const v = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0xb8a0f0, transparent: true, opacity: 0.45 })); v.position.set(-36 + i * 8, -14 - rand() * 6, (rand() - 0.5) * 30); v.userData.pick = 'vesicle containing aquaporins'; C.add(v); vesC.push(v); }
  const wC = new THREE.InstancedMesh(subGeo('water', 0.9), subMat('water'), low ? 60 : 160); wC.userData.pick = PICK.water; wC.frustumCulled = false; C.add(wC);
  const WC = []; for (let i = 0; i < wC.count; i++) WC.push({ i, ch: Math.floor(rand() * NCH), t: rand(), p: V((rand() - 0.5) * 80, 6 + rand() * 18, (rand() - 0.5) * 50) });
  const cl = (t, p, s = 2.4) => { const l = labelSprite(t, { scale: s }); l.position.copy(p); C.add(l); return l; };
  cl('FILTRATE side (inside the collecting duct)', V(0, 22, -20)); cl('Inside the cell', V(0, -24, -20)); cl('Aquaporin (water channel)', V(-36, 7, -12), 2);

  const lb = (t, p, s = 2.2) => { const l = labelSprite(t, { scale: s }); l.position.copy(p); G.add(l); return l; };
  lb('FILTRATE (collecting duct)', V(-34, 3.5, 0)); lb('BLOOD (capillary): ADH arrives here', V(-30, CAPY + 8, 0));
  const status = lb('ADH: normal', V(0, 26, 0), 2.6);

  // ---------------------------------------------------------------- ADH → permeability → water (shared model)
  env.params = { adh: 0.75, stop: 'd_lumen' };
  let k = kidneyMinute({ adh: 0.75 }), perm = permeability(0.75);
  const refresh = () => {
    const a = env.params.adh; k = kidneyMinute({ adh: a }); perm = permeability(a);
    const nOn = Math.round(NAQ * perm), nVes = Math.round(NV * (1 - perm));
    aqPos.forEach((p, i) => { const c = Math.cos(p.a), s = Math.sin(p.a); Q.setFromUnitVectors(V(0, 1, 0), V(0, c, s)); M.compose(V(p.x, c * (RL + 0.2), s * (RL + 0.2)), Q, i < nOn ? S1 : V(0, 0, 0)); aqp.setMatrixAt(i, M); });
    aqp.instanceMatrix.needsUpdate = true;
    vesPos.forEach((p, i) => { M.compose(V(p.x, Math.cos(p.a) * p.r, Math.sin(p.a) * p.r), Q.identity(), i < nVes ? S1 : V(0, 0, 0)); ves.setMatrixAt(i, M); });
    ves.instanceMatrix.needsUpdate = true;
    const nB = Math.round(NB * a);
    bPos.forEach((p, i) => { const c = Math.cos(p.a), s = Math.sin(p.a); M.compose(V(p.x, c * (RC + 0.6), s * (RC + 0.6)), Q.identity(), i < nB ? S1 : V(0, 0, 0)); bound.setMatrixAt(i, M); });
    bound.instanceMatrix.needsUpdate = true;
    adhFlow.group.children[0].count = Math.max(0, Math.round(adhFlow.group.children[0].instanceMatrix.count * a));
    chans.forEach((c, i) => { c.visible = i < Math.round(NCH * perm); });
    vesC.forEach((v, i) => { v.visible = i < Math.round(10 * (1 - perm)); });
    // urine colour: pale (dilute) → amber (concentrated)
    const conc = Math.min(1, k.urineOsm / 1100); lumenFluid.material.color.setRGB(0.96, 0.92 - 0.25 * conc, 0.66 - 0.5 * conc); lumenFluid.material.opacity = 0.08 + 0.22 * conc;
    W.forEach((w, i) => { w.on = i < Math.round(NW * Math.min(1, 0.08 + 0.92 * k.ductFraction / 0.95)); });
    const lvl = a < 0.2 ? 'low' : a > 0.88 ? 'high' : 'normal';
    status.material.map.dispose(); const ns = labelSprite(`ADH ${lvl}: ${Math.round(perm * 100)} % permeable · urine ${k.urineVolume.toFixed(1)} cm³/min`, { scale: 2.6 });
    status.material = ns.material; status.scale.copy(ns.scale);
  };
  env.onSet.adh = (v) => { env.params.adh = v; refresh(); };
  env.model = () => k;
  refresh();
  env.onEnterVp = (id) => { env.params.stop = id; env.unitUm = id === 'd_cell' ? 0.001 : 1; C.visible = id === 'd_cell'; };
  const P = V();
  env.updaters.push((dt, t) => {
    lum.update(dt); blood.update(dt); adhFlow.update(dt);
    for (const w of W) {
      if (!w.on) { M.makeScale(0, 0, 0); wMesh.setMatrixAt(w.i, M); continue; }
      w.t += dt * 0.1; if (w.t >= 1) { w.t = 0; newW(w); }
      const f = w.t * (w.path.length - 1), kk = Math.min(w.path.length - 2, Math.floor(f)); P.lerpVectors(w.path[kk], w.path[kk + 1], f - kk);
      M.makeTranslation(P.x, P.y, P.z); wMesh.setMatrixAt(w.i, M);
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
  env.anchors = { duct: V(-6, 3.5, 2), wall: V(14, -7.8, 2.5), aqp: V(-26, -250 + 6, -12), adh: V(10, CAPY + CAPR + 1.2, 2), papilla: V(LEN / 2 + 4, 0, 4) };
  // end of the duct: opening at the papilla, urine drips out
  const tip = new THREE.Mesh(new THREE.TorusGeometry(RL, 1.2, 10, 30), bioMat({ color: 0xf0e2b8, key: 'dtip' })); tip.rotation.y = Math.PI / 2; tip.position.x = LEN / 2 + 1; tip.userData.pick = 'opening of the collecting duct'; G.add(tip);
  const drip = flowAlong(curve([[LEN / 2, 0, 0], [LEN / 2 + 12, -3, 0], [LEN / 2 + 22, -16, 0]]), { types: [{ id: 'water', n: low ? 10 : 24, size: 0.8 }, { id: 'urea', n: low ? 6 : 14, size: 0.8 }], radius: 2.5, speed: 0.12, rand });
  G.add(drip.group); env.updaters.push((dt) => drip.update(dt));
  env.vps = {
    d_lumen: vp([-48, 1.5, 0], [10, -3, 0]),
    d_cell: vp([-10, -250 + 26, 46], [-6, -250 - 2, 0]),
    d_blood: vp([-44, CAPY + 1, 0], [10, CAPY + 2.5, 0]),
    d_papilla: vp([LEN / 2 + 30, 6, 26], [LEN / 2, -2, 0])
  };
  env.hsRange = 90;
  return env;
}
