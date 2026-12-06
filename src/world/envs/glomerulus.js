import * as THREE from 'three';
import { makeEnv, vp, addLights, cytosol } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { curve, tubeMesh, flowAlong, subGeo, subMat, PICK, labelSprite } from '../renalkit.js';
import { sieving, PARTICLES } from '../../sim/renal.js';

// Glomerulus (cell scale) – calibrated: 1 unit ≈ 1 µm (red blood cell ≈ 7.5 µm across, capillary ≈ 9 µm wide).
// Small molecules and proteins are drawn HUGELY enlarged (real glucose ≈ 0.001 µm) – an illustrative molecular animation.
// The filtration barrier close-up (stop g_barrier) is a separate model at y = −300, where 1 unit ≈ 10 nm.
// Particles cross the wall only if the shared model's sieving coefficient (sim/renal.js) lets them: water, ions, urea and
// glucose ≈ 1; albumin ≈ 0.001; cells 0. The filter separates by SIZE – it cannot tell useful from waste.
function fenestraTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  const r = rng(5); for (let i = 0; i < 160; i++) { x.fillStyle = '#000'; x.beginPath(); x.arc(r() * 256, r() * 256, 2 + r() * 2.2, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 3); return t;
}

export function buildGlomerulus(ctx) {
  const { q, low, glow } = ctx, rand = rng(21);
  const env = makeEnv('glomerulus', { unitUm: 1, radius: 400, fog: { color: 0x2a1218, density: 0.012 } });
  const G = env.group;
  addLights(G, { sky: 0xffeef0, ground: 0x401820, hemi: 1.35, key: 1.4 });

  // ---------------------------------------------------------------- capillary loops
  const R = 4.6;
  const loops = [
    curve([[-70, 0, 0], [-35, 2, 0], [0, 0, 0], [30, -4, 3], [55, -2, 12], [70, 6, 20]]),
    curve([[-60, 16, -22], [-20, 12, -18], [10, 14, -14], [40, 20, -22]]),
    curve([[-50, -14, -16], [-10, -18, -10], [25, -16, -20], [60, -10, -26]])
  ];
  const fen = fenestraTexture();
  const wallMat = bioMat({ color: 0xd87888, opacity: 0.85, side: THREE.DoubleSide, rimStrength: 0.35, rim: 0xffc0c8, key: 'gcapwall' });
  wallMat.alphaMap = fen; wallMat.alphaTest = 0.5; wallMat.transparent = false; wallMat.depthWrite = true;
  loops.forEach((c, i) => { const t = tubeMesh(c, R, wallMat, low ? 60 : 120, low ? 18 : 32); t.userData.pick = 'capillary wall (with pores)'; G.add(t); });
  // podocytes wrapping the outside of the capillaries: foot processes + cell bodies
  const footMat = bioMat({ color: 0xc8a0d8, roughness: 0.6, key: 'podo' });
  const footG = new THREE.TorusGeometry(R + 0.55, 0.38, 6, 14, Math.PI * 0.55);
  loops.forEach((c, li) => {
    const n = low ? 40 : 90, fr = c.computeFrenetFrames(n, false);
    const feet = new THREE.InstancedMesh(footG, footMat, n * 2); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V();
    for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) {
      const u = (i + 0.5) / n; c.getPointAt(u, P); const tg = c.getTangentAt(u);
      const basis = new THREE.Matrix4().makeBasis(fr.normals[i], fr.binormals[i], tg); Q.setFromRotationMatrix(basis);
      Q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), (s ? Math.PI : 0) + i * 0.7 + li));
      M.compose(P, Q, V(1, 1, 1)); feet.setMatrixAt(i * 2 + s, M);
    }
    feet.userData.pick = 'podocyte foot processes'; G.add(feet);
    for (let k = 0; k < (low ? 2 : 4); k++) { const u = 0.15 + k * 0.22, P2 = c.getPointAt(u), nn = fr.normals[Math.floor(u * n)]; const body = new THREE.Mesh(blobGeo(3, { seg: 24, amp: 0.15, seed: k + li }), footMat); body.position.copy(P2).addScaledVector(nn, R + 3); body.userData.pick = 'podocyte'; G.add(body); }
  });
  // capsule wall (outer layer of Bowman’s capsule) far behind – the filtrate collects in the space between
  const capsule = new THREE.Mesh(new THREE.SphereGeometry(110, 48, 32), membraneMat(0xe8c890, 0.22, 0.4, { key: 'bcap' })); capsule.userData.pick = 'Bowman’s capsule (outer wall)'; G.add(capsule);

  // ---------------------------------------------------------------- blood inside the capillaries
  const bFlows = loops.map((c, i) => flowAlong(c, { types: [{ id: 'rbc', n: low ? 6 : (i ? 8 : 14), size: 3.7 }, { id: 'protein', n: low ? 20 : 50, size: 0.55 }, { id: 'glucose', n: low ? 10 : 24, size: 0.45 }, { id: 'urea', n: low ? 10 : 24, size: 0.4 }, { id: 'ions', n: low ? 10 : 24, size: 0.35 }, { id: 'water', n: low ? 20 : 50, size: 0.4 }], radius: R * 0.75, speed: 0.025, rand }));
  bFlows.forEach(f => { G.add(f.group); if (ctx.camera) f.hideNear = { cam: ctx.camera, r: 6 }; });
  // ---------------------------------------------------------------- filtrate leaving through the wall (capsule side)
  const EMIT = { water: low ? 40 : 110, glucose: low ? 12 : 30, urea: low ? 12 : 30, ions: low ? 12 : 30 };
  const SIZE = { water: 0.4, glucose: 0.45, urea: 0.4, ions: 0.35 };
  const emitters = [];
  Object.entries(EMIT).forEach(([id, n]) => {
    const m = new THREE.InstancedMesh(subGeo(id, SIZE[id]), subMat(id), n); m.userData.pick = PICK[id]; m.frustumCulled = false; G.add(m);
    for (let i = 0; i < n; i++) { const e = { m, i, li: Math.floor(rand() * 3), u: rand(), a: rand() * 6.28, t: rand(), sp: 0.4 + rand() * 0.6 }; emitters.push(e); }
  });
  const frames = loops.map(c => c.computeFrenetFrames(100, false));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1), P = V(), Nn = V();
  const placeEmit = (e) => {
    const c = loops[e.li], k = Math.min(99, Math.floor(e.u * 100)), f = frames[e.li];
    c.getPointAt(e.u, P); Nn.copy(f.normals[k]).multiplyScalar(Math.cos(e.a)).addScaledVector(f.binormals[k], Math.sin(e.a));
    P.addScaledVector(Nn, R * 0.6 + e.t * 14); Q.setFromAxisAngle(Nn, e.t * 6); M.compose(P, Q, S1); e.m.setMatrixAt(e.i, M);
  };
  // the "sieve" picture: a few proteins bump against the wall and return; sieving is checked against the shared model
  const albuminTheta = sieving(PARTICLES.find(p => p.id === 'albumin').r);
  env.model = { albuminTheta, glucoseTheta: sieving(PARTICLES.find(p => p.id === 'glucose').r) };

  // ---------------------------------------------------------------- filtration barrier close-up (1 unit ≈ 10 nm)
  const B = new THREE.Group(); B.position.set(0, -300, 0); G.add(B);
  const endoMat = bioMat({ color: 0xd87888, key: 'endo' }), gbmMat = bioMat({ color: 0x8fa8c8, opacity: 0.35, side: THREE.DoubleSide, key: 'gbm', depthWrite: false }), podoMat = bioMat({ color: 0xc8a0d8, key: 'podoB' });
  // endothelium tiles with gaps = fenestrae
  const tile = new THREE.BoxGeometry(9, 4, 9), tiles = new THREE.InstancedMesh(tile, endoMat, 25); let ti = 0;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { M.makeTranslation(i * 16, 20, j * 16); tiles.setMatrixAt(ti++, M); }
  tiles.userData.pick = 'capillary lining with pores (fenestrae)'; B.add(tiles);
  const endoUnder = new THREE.Mesh(new THREE.BoxGeometry(150, 4, 150), endoMat); endoUnder.position.y = 20; endoUnder.scale.set(1, 1, 1); endoUnder.visible = false; B.add(endoUnder);
  // the continuous parts of the lining (between fenestrae) – a lattice of bars
  for (let i = -3; i <= 2; i++) { const bx = new THREE.Mesh(new THREE.BoxGeometry(7, 4, 80), endoMat); bx.position.set(i * 16 + 8, 20, 0); bx.userData.pick = 'capillary lining with pores (fenestrae)'; B.add(bx); const bz = new THREE.Mesh(new THREE.BoxGeometry(80, 4, 7), endoMat); bz.position.set(0, 20, i * 16 + 8); bz.userData.pick = 'capillary lining with pores (fenestrae)'; B.add(bz); }
  const gbm = new THREE.Mesh(new THREE.BoxGeometry(80, 20, 80), gbmMat); gbm.position.y = 6; gbm.userData.pick = 'basement membrane (protein mesh)'; B.add(gbm);
  const fib = []; for (let i = 0; i < (low ? 300 : 900); i++) { const a = V((rand() - 0.5) * 76, -3 + rand() * 18, (rand() - 0.5) * 76); const b = a.clone().add(V((rand() - 0.5) * 12, (rand() - 0.5) * 6, (rand() - 0.5) * 12)); fib.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fib, 3));
  const fibres = new THREE.LineSegments(fg, new THREE.LineBasicMaterial({ color: 0x5a7aa8, transparent: true, opacity: 0.6 })); fibres.userData.noPick = true; B.add(fibres);
  for (let i = -3; i <= 3; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(4.2, 72, 4, 12), podoMat); f.rotation.x = Math.PI / 2; f.position.set(i * 11.5, -9, 0); f.userData.pick = 'podocyte foot process'; B.add(f); }
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); slit.rotation.x = -Math.PI / 2; slit.position.y = -12; slit.userData.pick = 'filtration slit diaphragm'; B.add(slit);
  const bl = (t, p, s = 3) => { const l = labelSprite(t, { scale: s }); l.position.copy(p); B.add(l); return l; };
  bl('BLOOD (capillary)', V(-22, 36, 42), 4); bl('Capillary lining with pores', V(26, 26, 44)); bl('Basement membrane', V(26, 8, 44)); bl('Podocyte feet and slits', V(26, -16, 44)); bl('FILTRATE (capsule space)', V(-22, -26, 42), 4);
  // barrier particles: small ones cross; albumin bounces at the basement membrane
  const BP = [];
  const bpType = (id, n, size, theta) => { const m = new THREE.InstancedMesh(subGeo(id, size), subMat(id), n); m.userData.pick = PICK[id]; m.frustumCulled = false; B.add(m); for (let i = 0; i < n; i++) BP.push({ m, i, theta, p: V((rand() - 0.5) * 70, 24 + rand() * 30, (rand() - 0.5) * 60), v: V(), big: id === 'protein' }); };
  bpType('water', low ? 30 : 80, 1.2, 1); bpType('glucose', low ? 8 : 20, 2.2, 1); bpType('urea', low ? 8 : 20, 1.8, 1); bpType('ions', low ? 8 : 20, 1.6, 1);
  bpType('protein', low ? 10 : 24, 4.6, albuminTheta);

  env.params = { stop: 'g_flow', bpPressure: 1 };
  env.onEnterVp = (id) => { env.params.stop = id; env.unitUm = id === 'g_barrier' ? 0.01 : 1; const bar = id === 'g_barrier'; B.visible = bar; capsule.visible = !bar; };
  env.updaters.push((dt, t) => {
    const k = env.params.bpPressure;
    bFlows.forEach(f => f.update(dt));
    for (const e of emitters) { e.t += dt * 0.12 * e.sp * k; if (e.t > 1) { e.t = 0; e.u = rand(); e.a = rand() * 6.28; e.li = Math.floor(rand() * 3); } placeEmit(e); }
    Object.values(EMIT).forEach(() => {}); emitters.forEach(e => { e.m.instanceMatrix.needsUpdate = true; });
    // barrier close-up
    for (const b of BP) {
      b.v.x += (rand() - 0.5) * 30 * dt; b.v.z += (rand() - 0.5) * 30 * dt; b.v.x *= 0.95; b.v.z *= 0.95;
      const down = (b.big ? 6 : 9) * k;
      b.p.x += b.v.x * dt; b.p.z += b.v.z * dt; b.p.y -= down * dt * (0.6 + 0.4 * Math.sin(t + b.i));
      if (b.big && b.p.y < 22 && !b.passing) { if (rand() < b.theta) b.passing = true; else { b.p.y = 22.5; b.v.y = 0; b.p.y += 14 * dt + 0.5; b.bounce = (b.bounce || 0) + 1; if (b.bounce > 30) { b.p.y = 40 + rand() * 10; b.bounce = 0; } } }
      if (b.p.y < -30) { b.p.set((rand() - 0.5) * 70, 40 + rand() * 10, (rand() - 0.5) * 60); b.passing = false; }
      b.p.x = Math.max(-38, Math.min(38, b.p.x)); b.p.z = Math.max(-36, Math.min(36, b.p.z));
      M.makeTranslation(b.p.x, b.p.y, b.p.z); b.m.setMatrixAt(b.i, M);
    }
    BP.forEach(b => { b.m.instanceMatrix.needsUpdate = true; });
  });
  const P0 = loops[0].getPointAt(0.5);
  env.anchors = {
    capillary: loops[0].getPointAt(0.3).add(V(0, R * 0.9, 0)), rbc: loops[0].getPointAt(0.36), capsule: P0.clone().add(V(0, R + 12, 6)), filtrate: P0.clone().add(V(8, R + 6, 10)),
    endo: V(-12, -300 + 24, 40), podo: V(-14, -300 - 10, 42)
  };
  const a = loops[0].getPointAt(0.2), b = loops[0].getPointAt(0.32);
  env.vps = {
    g_flow: vp([a.x, a.y, a.z], [b.x, b.y, b.z]),
    g_cap: vp([P0.x - 6, P0.y + 22, P0.z + 30], [P0.x, P0.y + 2, P0.z]),
    g_barrier: vp([-28, -300 + 10, 118], [0, -300 + 6, 0])
  };
  env.hsRange = 160;
  return env;
}
