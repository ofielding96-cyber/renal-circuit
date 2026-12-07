import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { speckleTexture } from '../textures.js';
import { curve, tubeMesh, flowAlong, organMat, vesselMat, labelSprite, varTubeGeo } from '../renalkit.js';

// Kidney cut lengthways (organ scale). Calibrated: 1 unit ≈ 5 mm (kidney ≈ 11 cm long). The cut face is at z = 0; the
// back half of the kidney is a solid, rounded volume behind it.
// V1.1 rebuild (volumetric): a thin capsule round the outside; granular cortex; seven raised, bevelled medullary
// pyramids separated by renal columns (cortex reaching inwards); each pyramid ends in a rounded papilla that sits in a
// cup-shaped minor calyx; minor calyces join two major calyces, which join the renal pelvis; the pelvis narrows into the
// ureter at the hilum, beside the renal artery and vein. Renal sinus fat fills the space round the calyces.
// One nephron is highlighted in its real position: glomerulus in the cortex, loop dipping into a pyramid, collecting
// duct running down the pyramid to its papilla (drawn far thicker than real – a tubule is ≈ 0.05 mm wide).
// Names of kidney regions are NOT required for GCSE.
const RX = 6.2, RY = 11;
/** bean outline: point at angle a (radians, 0 = towards the hilum) scaled by s */
function bean(a, s = 1) {
  const pinch = 1 - 0.42 * Math.exp(-(a * a) / 0.22) - 0.42 * Math.exp(-((a - 2 * Math.PI) ** 2) / 0.22);
  return new THREE.Vector2(Math.cos(a) * RX * s * pinch, Math.sin(a) * RY * s);
}
const PEL = new THREE.Vector2(3.0, 0); // centre of the renal pelvis


export function buildKidney(ctx) {
  const { low } = ctx, rand = rng(55);
  const env = makeEnv('kidney', { unitUm: 5000, radius: 45, fog: { color: 0x1e171a, density: 0.006 } });
  const G = env.group;
  addLights(G, { sky: 0xfff4ee, ground: 0x3a2a28, hemi: 1.3, key: 1.5, fill: 0.55, keyPos: [14, 22, 30] });
  const N = low ? 72 : 160;
  const outline = []; for (let i = 0; i < N; i++) outline.push(bean(i / N * Math.PI * 2));
  // ---------------------------------------------------------------- back half: rounded solid with a capsule surface
  const ext = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: 3.2, bevelEnabled: true, bevelThickness: 2.8, bevelSize: 0.9, bevelSegments: low ? 4 : 10, curveSegments: 4 });
  ext.translate(0, 0, -3.2);
  const capsule = new THREE.Mesh(ext, [organMat(0x9a3c3e), organMat(0x8a3236, { mottle: 0.35, rimStrength: 0.25, rim: 0xffc0b0 })]);
  capsule.position.z = -2.95; capsule.userData.pick = 'kidney (renal capsule)'; G.add(capsule);
  // capsule seen at the cut edge: a pale thin rim
  const rimPts = outline.map(p => V(p.x * 1.004, p.y * 1.004, 0.03)); rimPts.push(rimPts[0].clone());
  const rim = tubeMesh(new THREE.CatmullRomCurve3(rimPts, true), 0.12, bioMat({ color: 0xe8c8b8, roughness: 0.6 }), N, 6); rim.userData.pick = 'kidney (renal capsule)'; G.add(rim);
  // ---------------------------------------------------------------- renal sinus (fat) round the calyces and pelvis
  const sinus = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; sinus.push(new THREE.Vector2(PEL.x - 0.6 + Math.cos(a) * 3.2 * (Math.cos(a) > 0 ? 1.25 : 1), Math.sin(a) * 6.4)); }
  // the cortex face has a hole over the sinus, so the cut-open calyces and pelvis can be seen lying in the fat
  const inside = (p) => { let c = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const A = outline[i], B = outline[j]; if ((A.y > p.y) !== (B.y > p.y) && p.x < (B.x - A.x) * (p.y - A.y) / (B.y - A.y) + A.x) c = !c; } return c; };
  const hole = sinus.map(p => { const q = p.clone(), c = new THREE.Vector2(PEL.x - 0.6, 0); for (let n = 0; n < 40 && !inside(q.clone().sub(c).multiplyScalar(1.04).add(c)); n++) q.sub(c).multiplyScalar(0.97).add(c); return q; });
  const ftex = speckleTexture('#e6cc8a', 'rgba(170,130,60,0.45)', 256, 900, 9); ftex.repeat.set(0.6, 0.6);
  const sinusFace = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(sinus), 2), bioMat({ color: 0xffffff, map: ftex, roughness: 0.85, mottle: 0.25 }));
  sinusFace.position.z = -0.02; /* the floor of the sinus, just in front of the solid back half */ sinusFace.userData.pick = 'renal sinus (fat round the pelvis)'; G.add(sinusFace);
  // ---------------------------------------------------------------- cortex face (granular: glomeruli as tiny dots)
  const ctex = speckleTexture('#b8584e', 'rgba(110,24,34,0.55)', 256, 2200, 7); ctex.repeat.set(0.35, 0.35);
  const cortexFace = new THREE.Mesh(new THREE.ShapeGeometry((() => { const sh = new THREE.Shape(outline); sh.holes.push(new THREE.Path(hole.slice().reverse())); return sh; })(), 2), bioMat({ color: 0xffffff, map: ctex, roughness: 0.75, mottle: 0.2, mottleScale: 1.5 }));
  cortexFace.position.z = 0.02; cortexFace.userData.pick = 'cortex'; G.add(cortexFace);
  // ---------------------------------------------------------------- pyramids: domed volumetric grids (V1.2)
  // Each pyramid is a curved, raised surface: base along the cortex, sides converging on a rounded papilla. A striped
  // texture (collecting ducts and loops) follows the grid, so the striations converge on the papilla naturally.
  const PYR = 7, tips = [], dirs = [];
  const sc = document.createElement('canvas'); sc.width = 128; sc.height = 8; const sx = sc.getContext('2d');
  for (let i = 0; i < 128; i++) { const v = 0.5 + 0.5 * Math.sin(i * 1.7) * Math.sin(i * 0.37); sx.fillStyle = `rgb(${120 + 40 * v | 0},${38 + 14 * v | 0},${52 + 16 * v | 0})`; sx.fillRect(i, 0, 1, 8); }
  const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace; stex.wrapS = THREE.RepeatWrapping; stex.repeat.set(3, 1);
  const pyrMat = bioMat({ color: 0xffffff, map: stex, roughness: 0.68, mottle: 0.18, mottleScale: 2, rimStrength: 0.1, side: THREE.DoubleSide });
  const NS = low ? 14 : 26, NT = low ? 12 : 22;
  for (let k = 0; k < PYR; k++) {
    const a = 0.78 + (k / (PYR - 1)) * (2 * Math.PI - 1.56);
    const mid = bean(a, 0.74), tip = PEL.clone().add(mid.clone().sub(PEL).multiplyScalar(0.42));
    tips.push(tip); const dir = tip.clone().sub(mid).normalize(); dirs.push(dir);
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NT; j++) {
      const sN = i / NS, t = j / NT, ang = a + (sN - 0.5) * 0.64 * (1 + 0.05 * Math.sin(k * 3 + sN * 7));
      const base = bean(ang, 0.77 + 0.012 * Math.sin(sN * 9 + k)), w = (1 - t) ** 0.75 * 0.92 + 0.08 * Math.cos((sN - 0.5) * Math.PI);
      const axis = mid.clone().lerp(tip, t), across = base.clone().sub(mid).multiplyScalar(w);
      // rounded papilla: the tip end curls round so the pyramid ends in a dome, not a point
      const P = axis.add(across).addScaledVector(dir, 0.18 * Math.sin(t * Math.PI / 2) * Math.cos((sN - 0.5) * Math.PI));
      const h = 0.42 * Math.sin(Math.PI * Math.min(1, Math.max(0, sN))) ** 0.6 * (1 - 0.55 * t ** 3) + 0.02;
      pos.push(P.x, P.y, h); uvs.push(sN, t);
    }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const q0 = i * (NT + 1) + j, q1 = q0 + NT + 1; idx.push(q0, q1, q0 + 1, q1, q1 + 1, q0 + 1); }
    const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.computeVertexNormals();
    const pyr = new THREE.Mesh(g, pyrMat); pyr.userData.pick = 'medulla (pyramid)'; G.add(pyr);
  }

  // ---------------------------------------------------------------- collecting system: ONE connected, hollow pathway (V1.2)
  // minor calyx cups round each papilla → major calyces → renal pelvis → ureter. Every part is a tube cut open at the
  // section plane (z > CZ removed), so the cavity and the urine inside it are visible and there are no gaps between parts.
  const CZ = 0.34, cut = new THREE.Plane(V(0, 0, -1), CZ);
  // the collecting system is flattened front-to-back (scale 0.45) and lies in the cut face, so the opened cups and
  // pelvis are seen from the front rather than hidden in the solid back half of the kidney
  const flat = (m) => { m.scale.z = 0.45; m.position.z = 0.3; return m; };
  const calMat = bioMat({ color: 0xe9d3d6, roughness: 0.55, side: THREE.DoubleSide, mottle: 0.12, rimStrength: 0.2, clip: [cut] });
  const pelvC = V(PEL.x + 0.6, -0.2, 0.15);
  const major = [V(PEL.x - 0.4, 2.7, 0.15), V(PEL.x - 0.4, -2.7, 0.15)];
  const calyxCurves = [];
  tips.forEach((tip, k) => {
    const dir = dirs[k], m = tip.y >= 0 ? major[0] : major[1];
    const c0 = tip.clone().addScaledVector(dir, -0.5), c1 = tip.clone().addScaledVector(dir, 0.7), c2 = c1.clone().lerp(new THREE.Vector2(m.x, m.y), 0.55);
    const crv = curve([V(c0.x, c0.y, 0.15), V(tip.x, tip.y, 0.15), V(c1.x, c1.y, 0.15), V(c2.x, c2.y, 0.15), m.clone()]);
    // cup: wide mouth round the papilla, narrowing to a short neck (infundibulum), then a stem to the major calyx
    const mesh = flat(new THREE.Mesh(varTubeGeo(crv, (u) => u < 0.32 ? 0.82 - 0.4 * (u / 0.32) ** 1.4 : 0.42 + 0.06 * u, { seg: 40, radial: 18 }), calMat));
    mesh.userData.pick = 'minor calyx'; G.add(mesh); calyxCurves.push(crv);
  });
  const majorCurves = major.map(m => curve([m, m.clone().lerp(pelvC, 0.5).add(V(0.2, 0, 0)), pelvC]));
  majorCurves.forEach(c => { const t = flat(new THREE.Mesh(varTubeGeo(c, (u) => 0.55 + 0.45 * u, { seg: 24, radial: 18 }), calMat)); t.userData.pick = 'major calyx'; G.add(t); });
  // pelvis and ureter are one surface: a wide funnel at the pelvis that narrows smoothly into the ureter (no gap)
  const pelUretC = curve([pelvC.clone().add(V(-0.9, 0, 0)), pelvC, V(PEL.x + 2.4, -1.2, 0.15), V(PEL.x + 3.6, -2.4, 0.2), V(7.4, -4.2, 0.3), V(8.4, -8, 0.4), V(8.8, -15, 0.5)]);
  const pelUret = new THREE.Mesh(varTubeGeo(pelUretC, (u) => u < 0.06 ? 0.9 + 0.9 * Math.sin(u / 0.06 * Math.PI / 2) : u < 0.3 ? 1.8 - 1.25 * ((u - 0.06) / 0.24) ** 0.8 : 0.55, { seg: 90, radial: 22, capStart: true }), calMat); flat(pelUret);
  pelUret.userData.pick = 'renal pelvis'; G.add(pelUret);
  const ureter = new THREE.Mesh(varTubeGeo(curve([V(8.4, -8, 0.4), V(8.8, -15, 0.5)]), () => 0.56, { seg: 16, radial: 18 }), bioMat({ color: 0xe9d3d6, roughness: 0.55, mottle: 0.12 })); flat(ureter);
  ureter.userData.pick = 'ureter'; G.add(ureter);
  const ureterC = pelUretC;

  // ---------------------------------------------------------------- renal artery and vein: hilum → renal columns → arcs at the pyramid bases → cortex
  const art = vesselMat(0xc8282c), ven = vesselMat(0x3a4fb0);
  const raC = curve([[15, 3.6, 0.5], [10, 2.9, 0.5], [PEL.x + 2.4, 2.4, 0.5]]), rvC = curve([[15, 1.1, 0.75], [10, 1.0, 0.75], [PEL.x + 2.4, 0.9, 0.7]]);
  const ra = tubeMesh(raC, 0.62, art, 24, 14); ra.userData.pick = 'renal artery'; G.add(ra);
  const rv = tubeMesh(rvC, 0.72, ven, 24, 14); rv.userData.pick = 'renal vein'; G.add(rv);
  // V1.2: interlobar vessels run IN the renal columns between pyramids (so they no longer cross the pyramids), arcuate
  // vessels arch along each pyramid base, and short interlobular branches run out into the cortex
  const colA = []; for (let k = 0; k <= PYR; k++) colA.push(0.78 + ((k - 0.5) / (PYR - 1)) * (2 * Math.PI - 1.56));
  colA.forEach((a, k) => {
    // vessels leave the sinus between two neighbouring papillae and run out along the renal column, so they lie
    // BETWEEN pyramids (never over them), then arch along the pyramid bases (arcuate) and branch into the cortex
    const out = bean(a, 0.79), tA = tips[Math.max(0, k - 1)], tB = tips[Math.min(PYR - 1, k)];
    const inn = (k === 0 || k === PYR) ? (k === 0 ? tA : tB).clone().lerp(out, 0.25) : tA.clone().add(tB).multiplyScalar(0.5);
    const col = (f, o) => { const p = inn.clone().lerp(out, f); return V(p.x, p.y + o, 0); };
    const hA = V(PEL.x + 2.0, 2.3, 0.5), hV = V(PEL.x + 2.0, 0.9, 0.6);
    const aPts = [hA, inn.clone().lerp(new THREE.Vector2(hA.x, hA.y), 0.4), col(0, 0.1), col(0.5, 0.05), V(out.x, out.y, 0)].map((p, i) => V(p.x, p.y, i ? 0.46 : 0.5));
    const vPts = [hV, inn.clone().lerp(new THREE.Vector2(hV.x, hV.y), 0.4), col(0, -0.12), col(0.5, -0.12), col(1, -0.12)].map((p, i) => V(p.x, p.y, i ? 0.54 : 0.6));
    const t = tubeMesh(curve(aPts), 0.08, art, 24, 6); t.userData.pick = 'artery branch'; G.add(t);
    const t2 = tubeMesh(curve(vPts), 0.09, ven, 24, 6); t2.userData.pick = 'vein branch'; G.add(t2);
    if (k < PYR) { const arc = []; for (let j = 0; j <= 8; j++) { const p = bean(a + (colA[k + 1] - a) * j / 8, 0.8); arc.push(V(p.x, p.y, 0.46)); } const at = tubeMesh(curve(arc), 0.07, art, 20, 6); at.userData.pick = 'artery branch'; G.add(at);
      for (let j = 1; j < 4; j++) { const aa = a + (colA[k + 1] - a) * j / 4, p0 = bean(aa, 0.8), p1 = bean(aa + 0.02, 0.93); const br = tubeMesh(curve([V(p0.x, p0.y, 0.46), V(p1.x, p1.y, 0.42)]), 0.04, art, 6, 5); br.userData.pick = 'artery branch'; G.add(br); } }
  });

  // ---------------------------------------------------------------- one highlighted nephron, in its real position
  const k3 = 2, tip3 = tips[k3], a3 = 0.78 + (k3 / (PYR - 1)) * (2 * Math.PI - 1.56);
  const base = bean(a3 - 0.08, 0.9), dir = tip3.clone().sub(base).normalize(), side = new THREE.Vector2(-dir.y, dir.x);
  const L = tip3.distanceTo(base);
  const P2 = (along, across) => { const p = base.clone().addScaledVector(dir, along).addScaledVector(side, across); return V(p.x, p.y, 0.42); };
  // capsule in the cortex → convoluted part (cortex) → loop down into the pyramid and back → DCT → collecting duct to the papilla
  const nephC = curve([P2(0, 0), P2(0.25, 0.35), P2(0.05, 0.7), P2(0.45, 0.85), P2(0.3, 0.45), P2(0.95, 0.45), P2(L * 0.68, 0.42), P2(L * 0.72, 0.22), P2(0.95, 0.15), P2(0.55, -0.15), P2(0.25, -0.45), P2(0.5, -0.8), P2(0.95, -0.9), P2(L * 0.97, -0.55)]);
  const nMat = new THREE.MeshStandardMaterial({ color: 0xffd770, emissive: 0xb07a10, emissiveIntensity: 0.55, roughness: 0.5 });
  const neph = tubeMesh(nephC, 0.075, nMat, 220, 8); neph.userData.pick = 'nephron'; G.add(neph);
  const glom = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff7060, emissive: 0x902020, emissiveIntensity: 0.5 })); glom.position.copy(P2(0, 0)); glom.userData.pick = 'nephron (glomerulus)'; G.add(glom);
  // a soft outline behind the nephron so it stands out without a large glow
  const out = tubeMesh(nephC, 0.14, new THREE.MeshBasicMaterial({ color: 0x2a1006, transparent: true, opacity: 0.45, depthWrite: false }), 220, 6); out.position.z = -0.05; out.userData.noPick = true; G.add(out);

  // ---------------------------------------------------------------- flows: urine from papillae → calyces → pelvis → ureter; blood in
  // urine stays INSIDE the cut-open channels: papilla → minor calyx → major calyx → pelvis → ureter
  const uFlows = [];
  calyxCurves.forEach((c, k) => { const m = tips[k].y >= 0 ? majorCurves[0] : majorCurves[1]; const pts = [c.getPointAt(0.2), c.getPointAt(0.6), c.getPointAt(1), m.getPointAt(0.5), m.getPointAt(1), pelUretC.getPointAt(0.2)].map(p => p.setZ(0.3));
    uFlows.push(flowAlong(curve(pts), { types: [{ id: 'water', n: low ? 2 : 4, size: 0.26 }], radius: 0.1, speed: 0.15, rand })); });
  uFlows.push(flowAlong(curve(Array.from({ length: 12 }, (_, i) => pelUretC.getPointAt(0.12 + 0.88 * i / 11).setZ(0.27 + 0.45 * (pelUretC.getPointAt(0.12 + 0.88 * i / 11).z - 0.05)))), { types: [{ id: 'water', n: low ? 6 : 12, size: 0.28 }], radius: 0.18, speed: 0.1, rand }));
  uFlows.forEach(f => { f.group.traverse(o => { if (o.isInstancedMesh) { o.userData.pick = 'urine'; o.material = o.material.clone(); o.material.color.set(0xf2d24a); o.material.emissive.set(0x806a10); } }); G.add(f.group); });
  const bloodIn = flowAlong(raC, { types: [{ id: 'rbc', n: low ? 8 : 18, size: 0.22, radius: 0.25 }], radius: 0.3, speed: 0.25, rand }); G.add(bloodIn.group);

  // ---------------------------------------------------------------- optional labels (screen-size, depth-tested)
  const cb = bean(0.78 + 2.5 / (PYR - 1) * (2 * Math.PI - 1.56), 0.66), colP = V(cb.x, cb.y, 0.8);
  const lab = (t, p) => { const l = labelSprite(t); l.position.copy(p).setZ(Math.max(p.z, 1.6)); G.add(l); return l; };
  const labels = [lab('Cortex', V(-5.6, 7.2, 0.8)), lab('Medulla (pyramid)', V(-1.2, -7.6, 0.8)), lab('Renal column', colP),
    lab('Minor calyx (cup round a papilla)', calyxCurves[1].getPointAt(0.25).add(V(1.6, 1.9, 0.6))), lab('Renal pelvis', V(PEL.x + 2.6, -2.4, 1)), lab('Ureter', V(9.8, -9, 1)), lab('Renal artery', V(12.5, 4.7, 1)), lab('Renal vein', V(12.5, -0.1, 1.2)),
    lab('One nephron (drawn much thicker than real)', P2(-1.2, 0).add(V(0, 0, 0.5)))];
  env.params = { labels: true };
  // at the close nephron view only the labels for what is framed are shown (no label clipped at the screen edge)
  let curVp = 'k_cut';
  const showLabels = () => labels.forEach(l => { l.visible = env.params.labels && (curVp === 'k_cut' || (curVp === 'k_nephrons' ? /nephron|Cortex|column/ : /calyx|pelvis|Ureter|artery|vein|Medulla/).test(l.userData.labelText || '')); });
  env.onSet.labels = (v) => { env.params.labels = v; showLabels(); };
  env.onEnterVp = (id) => { curVp = id; showLabels(); };
  env.updaters.push((dt) => { uFlows.forEach(f => f.update(dt)); bloodIn.update(dt); });
  const pc = bean(0.78 + (4 / (PYR - 1)) * (2 * Math.PI - 1.56), 0.62);
  env.anchors = { cortex: V(-5.4, 5.2, 0.5), medulla: V(pc.x, pc.y, 0.6), nephron: P2(L * 0.5, 0.45).add(V(0, 0, 0.3)), pelvis: V(PEL.x + 0.8, 0.1, 0.8) };
  env.vps = {
    k_cut: vp([4.5, 2, 23], [1.4, 0, 0]),
    k_nephrons: vp([P2(L * 0.45, 0).x + 1.8, P2(L * 0.45, 0).y + 1, 8.5], [P2(L * 0.45, 0).x, P2(L * 0.45, 0).y, 0]),
    k_pelvis: vp([8.5, -3.5, 17], [4.2, -2.2, 0])
  };
  return env;
}
