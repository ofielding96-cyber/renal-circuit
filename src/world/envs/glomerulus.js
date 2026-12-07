import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { cellSheetTexture, tiled } from '../textures.js';
import { curve, tubeMesh, flowAlong, subGeo, subMat, PICK, labelSprite, arrow } from '../renalkit.js';
import { sieving, PARTICLES } from '../../sim/renal.js';

// Glomerulus and Bowman's capsule (cell scale) – calibrated: 1 unit ≈ 1 µm (red blood cell ≈ 7.5 µm, capillary ≈ 9 µm
// wide, tuft ≈ 120 µm, capsule ≈ 170 µm across). Small molecules and proteins are drawn HUGELY enlarged (real glucose ≈
// 0.001 µm) – an illustrative molecular animation.
//
// V1.1 rebuild. ONE continuous blood path: afferent arteriole → a compact, rounded tuft of looping capillaries (two
// shells of lobules around a mesangial core) → efferent arteriole. Bowman's capsule is a cut-open cup around the tuft;
// the capsular space between them collects filtrate, which drains out of the urinary pole into the proximal tubule.
// Vascular pole at the top (+y), urinary pole at the bottom (−y), cut-away facing the overview camera (+z).
//
// The filtration barrier close-up (stop g_barrier) is a separate model at y = −300, where 1 unit ≈ 10 nm: fenestrated
// endothelium (blood side) → basement membrane → podocyte foot processes with filtration slits (capsule side).
// Particles cross only if the shared model's sieving coefficient (sim/renal.js) lets them. That coefficient is a
// SIMPLIFIED SIZE MODEL: in real kidneys charge and shape also matter, and a little albumin does cross.

const C_IN = 62, C_OUT = 84;      // capsule inner/outer radius of the cup
const R_CAP = 4.6;                // capillary radius
const TUFT = [{ r: 52, n: 7, off: 0 }, { r: 36, n: 5, off: 0.5 }]; // two shells of capillary lobules

function fenestraTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  const r = rng(5); for (let i = 0; i < 120; i++) { x.fillStyle = '#000'; x.beginPath(); x.arc(r() * 256, r() * 256, 1.6 + r() * 1.6, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 3); return t;
}
const sph = (r, th, ph) => V(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th));

export function buildGlomerulus(ctx) {
  const { low } = ctx, rand = rng(21);
  const env = makeEnv('glomerulus', { unitUm: 1, radius: 420, fog: { color: 0x22141a, density: 0.0022 } });
  const G = env.group;
  addLights(G, { sky: 0xfff2ee, ground: 0x3a2228, hemi: 1.25, key: 1.5, fill: 0.55, keyPos: [60, 90, 120] });

  // ---------------------------------------------------------------- arterioles (vascular pole, top)
  const AFF_END = V(-11, 46, 0), EFF_START = V(11, 46, 0);
  const afferent = curve([[-150, 190, -30], [-90, 150, -12], [-40, 110, -2], [-16, 72, 0], AFF_END]);
  const efferent = curve([EFF_START, [16, 72, 0], [34, 108, 4], [72, 140, 18], [130, 168, 40]]);
  const vesTex = cellSheetTexture({ base: '#c7606c', edge: '#8a3640', nucleus: '#7a3550', cells: 6, elong: 2.2, seed: 8 });
  const vesMat = bioMat({ color: 0xffffff, map: tiled(vesTex.map, 10, 2), bumpMap: tiled(vesTex.bump, 10, 2), bumpScale: 0.8, roughness: 0.6, mottle: 0.12, rimStrength: 0.2, rim: 0xffd0d0 });
  const aff = tubeMesh(afferent, 10, vesMat, low ? 30 : 60, low ? 14 : 24); aff.userData.pick = 'afferent arteriole (blood in)'; G.add(aff);
  const eff = tubeMesh(efferent, 7.5, vesMat, low ? 30 : 60, low ? 14 : 24); eff.userData.pick = 'efferent arteriole (blood out)'; G.add(eff);
  // smooth muscle rings on the arterioles (they control the pressure in the glomerulus)
  const ringMat = bioMat({ color: 0xb04c5a, roughness: 0.6, mottle: 0.15 });
  [[afferent, 10.6, 0.1, 0.72], [efferent, 8.1, 0.3, 0.9]].forEach(([c, r, u0, u1]) => {
    const n = low ? 6 : 12, ring = new THREE.InstancedMesh(new THREE.TorusGeometry(r, 0.9, 6, 24), ringMat, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) { const u = u0 + (u1 - u0) * i / (n - 1), P = c.getPointAt(u), T = c.getTangentAt(u); Q.setFromUnitVectors(V(0, 0, 1), T); M.compose(P, Q, V(1, 1, 1)); ring.setMatrixAt(i, M); }
    ring.userData.pick = 'smooth muscle of the arteriole'; G.add(ring);
  });

  // ---------------------------------------------------------------- capillary tuft: looping lobules, one blood path
  const loops = [];
  TUFT.forEach((sh, si) => {
    for (let i = 0; i < sh.n; i++) {
      const th = (i + sh.off) / sh.n * Math.PI * 2 + 0.3, half = Math.PI / sh.n * 0.5;
      const down = [], up = [], steps = 5;
      for (let k = 0; k <= steps; k++) {
        const ph = 0.62 + (2.55 - 0.62) * k / steps, wig = Math.sin(k * 1.9 + i * 1.3 + si) * 0.03;
        const rr = sh.r * (0.93 + 0.07 * Math.sin(k * 2.3 + i));
        down.push(sph(rr, th - half + wig, ph)); up.unshift(sph(rr * (0.97 + 0.03 * Math.cos(k + i)), th + half - wig, ph));
      }
      const bottom = sph(sh.r * 0.95, th, 2.78);
      const pts = [AFF_END.clone(), sph(sh.r * 0.55, th - half * 0.6, 0.42).add(V(-6, 8, 0)), ...down, bottom, ...up, sph(sh.r * 0.55, th + half * 0.6, 0.42).add(V(6, 8, 0)), EFF_START.clone()];
      loops.push({ c: curve(pts), shell: si });
    }
  });
  const fen = fenestraTexture();
  const capTex = cellSheetTexture({ base: '#d88a92', edge: '#a85864', nucleus: '#8a4a66', cells: 5, elong: 2.5, seed: 12, tone: 0.08 });
  const wallMat = bioMat({ color: 0xffffff, map: tiled(capTex.map, 12, 1), roughness: 0.55, side: THREE.DoubleSide, rimStrength: 0.22, rim: 0xffd0d8, mottle: 0.1 });
  // fenestrae are painted as small pale pores (true holes would show empty space behind the wall from inside)
  wallMat.bumpMap = fen; wallMat.bumpScale = 0.5;
  const tuftMeshes = [];
  loops.forEach(({ c, shell }) => { const t = tubeMesh(c, R_CAP, wallMat, low ? 70 : 150, low ? 10 : 18); t.userData.pick = 'glomerular capillary (wall with pores)'; G.add(t); tuftMeshes.push(t); });
  // mesangial core: supporting cells that hold the loops together (keeps the tuft solid and rounded)
  const mes = new THREE.Mesh(blobGeo(26, { seg: low ? 24 : 40, amp: 0.12, seed: 3, sy: 1.25 }), bioMat({ color: 0xb07888, roughness: 0.8, mottle: 0.3 }));
  mes.position.y = -4; mes.userData.pick = 'mesangium (supporting cells in the tuft)'; G.add(mes);
  // podocytes: cell bodies sitting on the outer loops, with short processes hugging the capillaries
  const podoMat = bioMat({ color: 0xc9a6dc, roughness: 0.62, mottle: 0.2, rimStrength: 0.2, rim: 0xf0e0ff });
  const nPodo = low ? 26 : 60, podo = new THREE.InstancedMesh(blobGeo(3.6, { seg: 14, amp: 0.2, seed: 9, sy: 0.6 }), podoMat, nPodo);
  const procG = new THREE.TorusGeometry(R_CAP + 0.5, 0.55, 5, 12, Math.PI * 0.9), nProc = nPodo * 3, proc = new THREE.InstancedMesh(procG, podoMat, nProc);
  { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let pi = 0;
    const outer = loops.filter(l => l.shell === 0);
    for (let i = 0; i < nPodo; i++) {
      const L = outer[i % outer.length].c, u = 0.12 + 0.76 * rand(), P = L.getPointAt(u), T = L.getTangentAt(u), out = P.clone().normalize();
      M.compose(P.clone().addScaledVector(out, R_CAP + 2.2), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), out), V(1, 1, 1)); podo.setMatrixAt(i, M);
      for (let s = -1; s <= 1; s++) {
        const u2 = Math.min(0.95, Math.max(0.05, u + s * 0.012)), P2 = L.getPointAt(u2), T2 = L.getTangentAt(u2);
        const basis = new THREE.Matrix4().makeBasis(out.clone().cross(T2).normalize(), out, T2); Q.setFromRotationMatrix(basis);
        M.compose(P2, Q, V(1, 1, 1)); proc.setMatrixAt(pi++, M);
      }
    }
  }
  podo.userData.pick = 'podocyte (capsule cell wrapped around the capillary)'; proc.userData.pick = 'podocyte foot processes'; G.add(podo, proc);

  // ---------------------------------------------------------------- Bowman's capsule: a cut-open cup with real thickness
  const capsTex = cellSheetTexture({ base: '#e6cfa8', edge: '#a88a62', nucleus: '#8a6a8a', cells: 9, elong: 1.6, seed: 31, tone: 0.1 });
  const capsMat = bioMat({ color: 0xffffff, map: tiled(capsTex.map, 6, 3), bumpMap: tiled(capsTex.bump, 6, 3), bumpScale: 0.6, roughness: 0.7, side: THREE.DoubleSide, mottle: 0.15, rimStrength: 0.15 });
  const capsInMat = bioMat({ color: 0xd8c09a, roughness: 0.75, side: THREE.BackSide, mottle: 0.25 });
  // cut-away: a 120° window facing +z (phi measured from +x towards −z in three.js sphere geometry)
  const cutStart = Math.PI * 0.5 + Math.PI * 0.36, cutLen = Math.PI * 2 - Math.PI * 0.72;
  const thetaTop = 0.36, thetaBot = Math.PI - 0.30;
  const outerS = new THREE.Mesh(new THREE.SphereGeometry(C_OUT, low ? 40 : 72, low ? 24 : 44, cutStart, cutLen, thetaTop, thetaBot - thetaTop), capsMat);
  const innerS = new THREE.Mesh(new THREE.SphereGeometry(C_IN + 14, low ? 40 : 72, low ? 24 : 44, cutStart, cutLen, thetaTop, thetaBot - thetaTop), capsInMat);
  outerS.userData.pick = innerS.userData.pick = 'Bowman’s capsule (outer wall)';
  const capsule = new THREE.Group(); capsule.add(outerS, innerS);
  // the cut edges: solid rims so the wall reads as a wall, not a sheet
  const rimMat = bioMat({ color: 0xc9a882, roughness: 0.8, mottle: 0.3 });
  [cutStart, cutStart + cutLen].forEach(phi => {
    const pts = []; for (let k = 0; k <= 24; k++) { const th = thetaTop + (thetaBot - thetaTop) * k / 24; pts.push(V(-(C_OUT - 4) * Math.cos(phi) * Math.sin(th), (C_OUT - 4) * Math.cos(th), (C_OUT - 4) * Math.sin(phi) * Math.sin(th))); }
    const rim = tubeMesh(new THREE.CatmullRomCurve3(pts), 4.2, rimMat, 40, 8); rim.userData.pick = 'Bowman’s capsule (outer wall)'; capsule.add(rim);
  });
  G.add(capsule);

  // ---------------------------------------------------------------- urinary pole → proximal convoluted tubule
  const pctC = curve([[0, -72, 0], [0, -92, 2], [8, -116, 12], [36, -136, 26], [78, -142, 30], [120, -128, 18], [160, -136, 0]]);
  const pctTex = cellSheetTexture({ base: '#e3b98e', edge: '#9c6c44', nucleus: '#7a4a6a', cells: 7, seed: 44 });
  const pctMat = bioMat({ color: 0xffffff, map: tiled(pctTex.map, 14, 2), bumpMap: tiled(pctTex.bump, 14, 2), bumpScale: 0.7, roughness: 0.7, side: THREE.DoubleSide, mottle: 0.12 });
  const pct = tubeMesh(pctC, 19, pctMat, low ? 40 : 80, low ? 16 : 28); pct.userData.pick = 'start of the proximal tubule (filtrate leaves the capsule)'; G.add(pct);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(25, 20, 12, low ? 18 : 32, 1, true), pctMat); neck.position.y = -78; neck.userData.pick = 'urinary pole of the capsule'; G.add(neck);

  // ---------------------------------------------------------------- blood: afferent → every loop → efferent
  const types = (scale, rr = 0.5) => [{ id: 'rbc', n: Math.round((low ? 2 : 4) * scale), size: 2.9, radius: rr }, { id: 'protein', n: low ? 4 : 8, size: 0.6 },
    { id: 'glucose', n: low ? 3 : 6, size: 0.5 }, { id: 'urea', n: low ? 3 : 6, size: 0.45 }, { id: 'ions', n: low ? 3 : 6, size: 0.4 }, { id: 'water', n: low ? 4 : 10, size: 0.42 }];
  const bFlows = [flowAlong(afferent, { types: types(2, 4), radius: 7, speed: 0.05, rand }), flowAlong(efferent, { types: types(1.5, 2.5), radius: 5, speed: 0.06, rand }),
    ...loops.map((l, i) => flowAlong(l.c, { types: i === 0 ? types(3) : types(1), radius: R_CAP * 0.62, speed: 0.022, rand }))];
  bFlows.forEach(f => { G.add(f.group); if (ctx.camera) f.hideNear = { cam: ctx.camera, r: 6 }; });

  // ---------------------------------------------------------------- filtrate: tuft surface → capsular space → PCT
  // Each particle leaves a capillary on the outer shell, drifts outwards into the capsular space, then follows the
  // space down to the urinary pole and into the tubule. Particles never pass through the capsule wall.
  const SIZE = { water: 1.8, glucose: 2.3, urea: 2.1, ions: 1.8 }, EMIT = { water: low ? 20 : 44, glucose: low ? 6 : 14, urea: low ? 6 : 14, ions: low ? 6 : 14 };
  const emitters = [], outerLoops = loops.filter(l => l.shell === 0);
  Object.entries(EMIT).forEach(([id, n]) => {
    const m = new THREE.InstancedMesh(subGeo(id, SIZE[id]), subMat(id), n); m.userData.pick = PICK[id]; m.frustumCulled = false; G.add(m);
    for (let i = 0; i < n; i++) emitters.push({ m, i, t: rand(), sp: 0.6 + rand() * 0.6, seed: rand() });
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1), P = V();
  const respawn = (e) => { const L = outerLoops[Math.floor(rand() * outerLoops.length)].c; const u = 0.15 + 0.7 * rand(); const p = L.getPointAt(u); e.r0 = p.length() + R_CAP; e.th = Math.atan2(p.z, p.x); e.ph = Math.acos(Math.max(-1, Math.min(1, p.y / p.length()))); e.t = 0; };
  emitters.forEach(e => { respawn(e); e.t = rand(); });
  const SPACE = (C_IN + C_OUT) / 2 - 8; // middle of the capsular space
  const placeEmit = (e) => {
    const t = e.t;
    if (t < 0.25) { const k = t / 0.25; P.copy(sph(e.r0 + (SPACE - e.r0) * k, e.th, e.ph)); }
    else if (t < 0.85) { const k = (t - 0.25) / 0.6; const ph = e.ph + (Math.PI - 0.34 - e.ph) * k * k; P.copy(sph(SPACE * (1 - 0.15 * k), e.th, ph)); }
    else { const k = (t - 0.85) / 0.15; P.copy(pctC.getPointAt(k * 0.25)); P.x += Math.cos(e.th) * 9 * (1 - k * 0.5); P.z += Math.sin(e.th) * 9 * (1 - k * 0.5); }
    Q.setFromAxisAngle(V(0, 1, 0), e.seed * 6 + t * 3); M.compose(P, Q, S1); e.m.setMatrixAt(e.i, M);
  };
  const tubFlow = flowAlong(pctC, { types: [{ id: 'water', n: low ? 10 : 22, size: 1.8 }, { id: 'glucose', n: low ? 3 : 7, size: 2.3 }, { id: 'urea', n: low ? 3 : 7, size: 2.1 }, { id: 'ions', n: low ? 3 : 7, size: 1.8 }], radius: 12, speed: 0.03, rand });
  G.add(tubFlow.group);
  // direction arrows (blood in, blood out, filtrate out) – small, depth-tested
  const arrows = new THREE.Group();
  arrows.add(arrow(afferent.getPointAt(0.25).add(V(0, 18, 0)), afferent.getPointAt(0.45).add(V(0, 18, 0)), 0xe05a5a, 0.9),
    arrow(efferent.getPointAt(0.55).add(V(0, 15, 0)), efferent.getPointAt(0.75).add(V(0, 15, 0)), 0xb04050, 0.8),
    arrow(pctC.getPointAt(0.45).add(V(0, 28, 0)), pctC.getPointAt(0.62).add(V(0, 28, 0)), 0xe8d070, 0.9));
  G.add(arrows);
  const labels = new THREE.Group();
  const lab = (t, p) => { const l = labelSprite(t); l.position.copy(p); labels.add(l); };
  lab('Blood in (afferent arteriole)', afferent.getPointAt(0.8).add(V(-52, -10, 14))); lab('Blood out (efferent arteriole)', efferent.getPointAt(0.42).add(V(40, 0, 10)));
  lab('Filtrate to the tubule', pctC.getPointAt(0.5).add(V(0, 34, 0))); lab('Capsule space (filtrate)', V(-30, -40, 86));
  G.add(labels);

  const albuminTheta = sieving(PARTICLES.find(p => p.id === 'albumin').r);
  env.model = { albuminTheta, glucoseTheta: sieving(PARTICLES.find(p => p.id === 'glucose').r) };

  // ---------------------------------------------------------------- filtration barrier close-up (1 unit ≈ 10 nm)
  const B = buildBarrier(rand, low, albuminTheta); B.group.position.set(0, -300, 0); G.add(B.group);

  env.params = { stop: 'g_flow', bpPressure: 1 };
  const overview = [capsule, pct, neck, arrows, labels, mes];
  env.onEnterVp = (id) => {
    env.params.stop = id; env.unitUm = id === 'g_barrier' ? 0.01 : 1;
    const bar = id === 'g_barrier'; B.group.visible = bar;
    overview.forEach(o => { o.visible = !bar; });
    labels.visible = id === 'g_cap';
  };
  env.updaters.push((dt, t) => {
    const k = env.params.bpPressure, flowK = Math.max(0, (55 * k - 45) / 10); // filtration stops at 45 mmHg (shared model)
    bFlows.forEach(f => f.update(dt));
    for (const e of emitters) { e.t += dt * 0.07 * e.sp * flowK; if (e.t > 1) respawn(e); placeEmit(e); }
    Object.values(EMIT).length && emitters.forEach(e => { e.m.instanceMatrix.needsUpdate = true; });
    tubFlow.speed = 0.03 * Math.min(1.2, flowK); tubFlow.update(dt);
    if (B.group.visible) B.update(dt, t, k);
  });

  const L0 = loops[0].c;
  const capP = sph(C_OUT, Math.PI * 0.5 + Math.PI * 0.3, 1.25);
  env.anchors = {
    capillary: L0.getPointAt(0.42).add(L0.getPointAt(0.42).normalize().multiplyScalar(R_CAP + 1)),
    rbc: L0.getPointAt(0.36),
    capsule: capP,
    filtrate: sph(SPACE + 2, Math.PI * 0.5 - 0.05, 1.9),
    endo: V(-14, -300 + 26, 36), podo: V(-14, -300 - 6, 30)
  };
  const a = L0.getPointAt(0.30), b = L0.getPointAt(0.345);
  env.vps = {
    g_flow: vp([a.x, a.y, a.z], [b.x, b.y, b.z]),
    g_cap: vp([70, 40, 230], [0, -14, 0]),
    g_barrier: vp([10, -300 - 62, 165], [28, -300 + 4, 0])
  };
  env.hsRange = 260;
  return env;
}

/**
 * The three layers of the filtration barrier, side by side so the direction of filtration is obvious (top → bottom):
 *   1. fenestrated endothelium – a continuous sheet with round windows (pores);
 *   2. glomerular basement membrane – a mesh of protein fibres;
 *   3. podocyte foot processes – interdigitating fingers from two neighbouring podocytes, with slits between them.
 * Blood plasma above, capsular space (filtrate) below. Particles follow the shared model's simplified size rule.
 */
function buildBarrier(rand, low, albuminTheta) {
  const B = new THREE.Group();
  const W = 90, D = 70, Y_ENDO = 22, GBM_TOP = 19.6, GBM_BOT = 2, Y_GBM = (GBM_TOP + GBM_BOT) / 2, Y_FOOT = -1.3;
  // 1. endothelium: a sheet with circular fenestrae (real holes, made with a shape)
  const sh = new THREE.Shape(); sh.moveTo(-W / 2, -D / 2); sh.lineTo(W / 2, -D / 2); sh.lineTo(W / 2, D / 2); sh.lineTo(-W / 2, D / 2); sh.lineTo(-W / 2, -D / 2);
  const holes = [];
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { const x = i * 12 + (j % 2 ? 6 : 0) + (rand() - 0.5) * 2, z = j * 12 + (rand() - 0.5) * 2; if (Math.abs(x) > W / 2 - 6) continue; const hp = new THREE.Path(); hp.absarc(x, z, 3.2 + rand() * 0.8, 0, Math.PI * 2, true); sh.holes.push(hp); holes.push([x, z]); }
  const endoGeo = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 2, curveSegments: 14 });
  endoGeo.rotateX(Math.PI / 2); endoGeo.translate(0, Y_ENDO + 1.5, 0);
  const endo = new THREE.Mesh(endoGeo, bioMat({ color: 0xd8848e, roughness: 0.6, mottle: 0.25, rimStrength: 0.2 })); endo.userData.pick = 'capillary lining with pores (fenestrae)'; B.add(endo);
  // 2. basement membrane (V1.2): ONE continuous gel-like layer of woven protein (not separate sticks), lying directly
  // under the endothelium with the podocyte feet resting on its underside – the three layers touch, as in the tissue
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gx = gc.getContext('2d');
  gx.fillStyle = '#9fb2cf'; gx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 520; i++) { gx.strokeStyle = `rgba(${60 + rand() * 40 | 0},${80 + rand() * 40 | 0},${120 + rand() * 50 | 0},${0.25 + rand() * 0.3})`; gx.lineWidth = 0.8 + rand() * 1.4; gx.beginPath(); let x = rand() * 256, y = rand() * 256; gx.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rand() - 0.5) * 70; y += (rand() - 0.5) * 70; gx.quadraticCurveTo(x + (rand() - 0.5) * 30, y + (rand() - 0.5) * 30, x, y); } gx.stroke(); }
  const gTex = new THREE.CanvasTexture(gc); gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping; gTex.repeat.set(3, 3); gTex.colorSpace = THREE.SRGBColorSpace;
  const gbmMat = bioMat({ color: 0xffffff, map: gTex, bumpMap: gTex, bumpScale: 0.6, roughness: 0.85, opacity: 0.82, mottle: 0.15 });
  const gbm = new THREE.Mesh(new THREE.BoxGeometry(W, GBM_TOP - GBM_BOT, D, 1, 1, 1), gbmMat); gbm.position.y = Y_GBM; gbm.userData.pick = 'basement membrane (continuous protein layer)'; B.add(gbm);
  const M = new THREE.Matrix4();
  // 3. podocyte foot processes: fingers from TWO podocytes that alternate (interdigitate) along the membrane. Each
  // podocyte's feet branch from its primary process on one side; neighbouring feet are separated by narrow slits.
  const footA = bioMat({ color: 0xc8a0dc, roughness: 0.6, mottle: 0.2, rimStrength: 0.2 }), footB = bioMat({ color: 0x9a7ccc, roughness: 0.6, mottle: 0.2, rimStrength: 0.2 });
  const FL = D * 0.74;
  for (let i = -4; i <= 4; i++) {
    const fromA = i % 2 === 0, f = new THREE.Mesh(new THREE.CapsuleGeometry(3.4, FL, 6, 14), fromA ? footA : footB);
    f.rotation.x = Math.PI / 2; f.position.set(i * 9.6, Y_FOOT, fromA ? -D / 2 + 3 + FL / 2 : D / 2 - 3 - FL / 2); f.scale.set(1, 1, 0.85); f.userData.pick = 'podocyte foot process'; B.add(f);
  }
  [[-1, footA], [1, footB]].forEach(([sg, m]) => { const pp = new THREE.Mesh(new THREE.CapsuleGeometry(5, W - 12, 6, 16), m); pp.rotation.z = Math.PI / 2; pp.position.set(0, Y_FOOT - 4.5, sg * (D / 2 - 1)); pp.userData.pick = 'podocyte primary process'; B.add(pp); });
  // the two podocyte cell bodies below (capsule side), from which the feet come
  const cbA = new THREE.Mesh(blobGeo(16, { seg: 30, amp: 0.12, seed: 4, sy: 0.55 }), footA); cbA.position.set(-20, Y_FOOT - 18, -D / 2 - 6); cbA.userData.pick = 'podocyte';
  const cbB = new THREE.Mesh(blobGeo(16, { seg: 30, amp: 0.12, seed: 5, sy: 0.55 }), footB); cbB.position.set(22, Y_FOOT - 18, D / 2 + 6); cbB.userData.pick = 'podocyte';
  B.add(cbA, cbB);
  // labels on the left edge (screen-size, depth-tested) and a filtration-direction arrow
  const lab = (t, y) => { const l = labelSprite(t); l.position.set(W / 2 + 4, y, D / 2 - 2); l.center.set(0, 0.5); B.add(l); };
  lab('Blood plasma', 40); lab('1 · Capillary lining with pores', Y_ENDO + 2); lab('2 · Basement membrane', Y_GBM); lab('3 · Podocyte feet and slits', Y_FOOT); lab('Filtrate (capsule space)', -30);
  const sm = labelSprite('Simplified size model: real filtration also depends on charge and shape', { px: 0.024, bg: 'rgba(40,30,10,0.8)' }); sm.position.set(0, -44, D / 2); B.add(sm);
  B.add(arrow(V(-W / 2 - 8, 40, D / 2 - 6), V(-W / 2 - 8, -34, D / 2 - 6), 0xe8d070, 0.8));
  const dl = labelSprite('Direction of filtration', { px: 0.03 }); dl.center.set(0, 0.5); dl.position.set(-W / 2 - 4, 46, D / 2 - 6); B.add(dl);
  // particles: small ones pass through a pore, the mesh and a slit; most albumin is stopped at the basement membrane
  const BP = [];
  const bpType = (id, n, size, theta) => { const m = new THREE.InstancedMesh(subGeo(id, size), subMat(id), n); m.userData.pick = PICK[id]; m.frustumCulled = false; B.add(m); for (let i = 0; i < n; i++) { const b = { m, i, theta, big: id === 'protein' || id === 'rbc', p: V() }; reset(b, true); BP.push(b); } };
  const reset = (b, init) => { const h = holes[Math.floor(rand() * holes.length)]; b.hx = h[0]; b.hz = h[1]; b.p.set(h[0] + (rand() - 0.5) * 10, 30 + rand() * (init ? 20 : 8), h[1] + (rand() - 0.5) * 10); b.passing = false; b.bounce = 0; b.slit = Math.round(b.hx / 9.6 - 0.5) * 9.6 + 4.8; };
  bpType('water', low ? 14 : 30, 1.6, 1); bpType('glucose', low ? 5 : 10, 2.4, 1); bpType('urea', low ? 5 : 10, 2.1, 1); bpType('ions', low ? 5 : 10, 1.8, 1);
  bpType('protein', low ? 6 : 12, 5.0, albuminTheta);
  return {
    group: B,
    update(dt, t, k) {
      for (const b of BP) {
        const p = b.p, sp = (b.big ? 7 : 10) * k * dt;
        if (p.y > Y_ENDO + 4) { p.x += (b.hx - p.x) * dt * 0.8 + (rand() - 0.5) * 4 * dt; p.z += (b.hz - p.z) * dt * 0.8 + (rand() - 0.5) * 4 * dt; p.y -= sp; }
        else if (p.y > GBM_TOP + 2.5) { p.x += (b.hx - p.x) * dt * 4; p.z += (b.hz - p.z) * dt * 4; p.y -= sp; }
        else if (b.big && !b.passing) { if (b.bounce === 0 && rand() < b.theta) b.passing = true; else { b.bounce += dt; p.y = GBM_TOP + 2.5 + Math.sin(b.bounce * 6) * 1.2; if (b.bounce > 2.5) { p.y = Y_ENDO + 6; reset(b); } } }
        else if (p.y > Y_FOOT + 4.5) { p.x += (b.slit - p.x) * Math.min(1, dt * 3); p.y -= sp; } // drift through the mesh towards a slit
        else { p.x = b.slit; p.y -= sp * 1.2; }                                                  // through the slit, never through a foot
        if (p.y < -38) reset(b);
        M.makeRotationY(t + b.i); M.setPosition(p); b.m.setMatrixAt(b.i, M);
      }
      BP.forEach(b => { b.m.instanceMatrix.needsUpdate = true; });
    }
  };
}
