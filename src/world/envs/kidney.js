import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { speckleTexture } from '../textures.js';
import { curve, tubeMesh, flowAlong, organMat, vesselMat, labelSprite } from '../renalkit.js';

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

/** a half cup (cut through its middle) opening along +y: used for the minor calyces */
function halfCup(r, depth) {
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(Math.max(0.05, r * Math.sin(t * Math.PI / 2) * (1 - 0.35 * t * t) + 0.05), -depth * Math.cos(t * Math.PI / 2))); }
  return new THREE.LatheGeometry(pts.reverse(), 16, -Math.PI / 2, Math.PI);
}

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
  capsule.position.z = -2.85; capsule.userData.pick = 'kidney (renal capsule)'; G.add(capsule);
  // capsule seen at the cut edge: a pale thin rim
  const rimPts = outline.map(p => V(p.x * 1.004, p.y * 1.004, 0.03)); rimPts.push(rimPts[0].clone());
  const rim = tubeMesh(new THREE.CatmullRomCurve3(rimPts, true), 0.12, bioMat({ color: 0xe8c8b8, roughness: 0.6 }), N, 6); rim.userData.pick = 'kidney (renal capsule)'; G.add(rim);
  // ---------------------------------------------------------------- cortex face (granular: glomeruli as tiny dots)
  const ctex = speckleTexture('#b8584e', 'rgba(110,24,34,0.55)', 256, 2200, 7); ctex.repeat.set(0.35, 0.35);
  const cortexFace = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(outline), 2), bioMat({ color: 0xffffff, map: ctex, roughness: 0.75, mottle: 0.2, mottleScale: 1.5 }));
  cortexFace.position.z = 0.02; cortexFace.userData.pick = 'cortex'; G.add(cortexFace);
  // ---------------------------------------------------------------- renal sinus (fat) round the calyces and pelvis
  const sinus = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; sinus.push(new THREE.Vector2(PEL.x - 0.6 + Math.cos(a) * 3.2 * (Math.cos(a) > 0 ? 1.25 : 1), Math.sin(a) * 6.4)); }
  const ftex = speckleTexture('#e6cc8a', 'rgba(170,130,60,0.45)', 256, 900, 9); ftex.repeat.set(0.6, 0.6);
  const sinusFace = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(sinus), 2), bioMat({ color: 0xffffff, map: ftex, roughness: 0.85, mottle: 0.25 }));
  sinusFace.position.z = 0.05; sinusFace.userData.pick = 'renal sinus (fat round the pelvis)'; G.add(sinusFace);
  // ---------------------------------------------------------------- pyramids (raised, bevelled), papillae, minor calyces
  const PYR = 7, tips = [], pyrMat = bioMat({ color: 0x7e2a38, roughness: 0.7, mottle: 0.3, mottleScale: 2, rimStrength: 0.12 });
  const papMat = bioMat({ color: 0x9a3a48, roughness: 0.65, mottle: 0.2 });
  const calMat = bioMat({ color: 0xf0e2bc, roughness: 0.6, side: THREE.DoubleSide, mottle: 0.12, rimStrength: 0.2 });
  const calyxPts = [];
  for (let k = 0; k < PYR; k++) {
    const a = 0.78 + (k / (PYR - 1)) * (2 * Math.PI - 1.56);
    const b0 = bean(a - 0.33, 0.77), b1 = bean(a + 0.33, 0.77), mid = bean(a, 0.74);
    const tip = PEL.clone().add(mid.clone().sub(PEL).multiplyScalar(0.42));
    tips.push(tip);
    // pyramid outline: slightly curved base, sides converging on the papilla
    const shp = new THREE.Shape([b0, mid, b1, b1.clone().lerp(tip, 0.55).add(b1.clone().sub(b0).multiplyScalar(-0.06)), tip, b0.clone().lerp(tip, 0.55).add(b1.clone().sub(b0).multiplyScalar(0.06))]);
    const g = new THREE.ExtrudeGeometry(shp, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.14, bevelSegments: low ? 2 : 4, curveSegments: 6 });
    const pyr = new THREE.Mesh(g, pyrMat); pyr.position.z = 0.0; pyr.userData.pick = 'medulla (pyramid)'; G.add(pyr);
    // striations: collecting ducts and loops running towards the papilla
    const lines = []; for (let j = 0; j <= 11; j++) { const f = j / 11, b = b0.clone().lerp(b1, 0.06 + f * 0.88).lerp(tip, 0.04); const tt = tip.clone().lerp(b, 0.12); lines.push(b.x, b.y, 0.27, tt.x, tt.y, 0.27); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    const ls = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xc87884, transparent: true, opacity: 0.5 })); ls.userData.noPick = true; G.add(ls);
    // papilla: rounded tip of the pyramid
    const dir = tip.clone().sub(mid).normalize();
    const pap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), papMat);
    pap.scale.set(1, 1.2, 0.55); pap.position.set(tip.x - dir.x * 0.2, tip.y - dir.y * 0.2, 0.12); pap.quaternion.setFromUnitVectors(V(0, 1, 0), V(dir.x, dir.y, 0)); pap.userData.pick = 'papilla (tip of a pyramid)'; G.add(pap);
    // minor calyx: a pale cup round the papilla (cut in half, so its inside shows)
    const cup = new THREE.Mesh(halfCup(0.72, 0.9), calMat);
    const cupC = tip.clone().addScaledVector(dir, 0.55);
    cup.position.set(cupC.x, cupC.y, 0.1); cup.quaternion.setFromUnitVectors(V(0, -1, 0), V(dir.x, dir.y, 0)); cup.userData.pick = 'minor calyx'; G.add(cup);
    calyxPts.push(V(cupC.x + dir.x * 0.7, cupC.y + dir.y * 0.7, 0.18));
  }
  // minor calyces → two major calyces (upper, lower) → pelvis
  const pelvC = V(PEL.x + 0.4, 0, 0.2);
  const major = [V(PEL.x - 0.6, 2.6, 0.2), V(PEL.x - 0.6, -2.6, 0.2)];
  calyxPts.forEach((p, i) => {
    const m = p.y >= 0 ? major[0] : major[1];
    const st = tubeMesh(curve([p, p.clone().lerp(m, 0.5).add(V(0, 0, 0.05)), m]), 0.32, calMat, 16, 10); st.userData.pick = 'minor calyx'; G.add(st);
  });
  major.forEach(m => { const t = tubeMesh(curve([m, m.clone().lerp(pelvC, 0.5), pelvC]), 0.62, calMat, 16, 12); t.userData.pick = 'major calyx'; G.add(t); });
  // pelvis: a funnel narrowing into the ureter (a half funnel, so its cavity shows)
  const funnelPts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; funnelPts.push(new THREE.Vector2(0.45 + 1.5 * Math.sin(t * Math.PI * 0.5) ** 1.5 * (1 - 0.25 * t), -3.2 + t * 3.2)); }
  const funnel = new THREE.Mesh(new THREE.LatheGeometry(funnelPts, 20, -Math.PI / 2, Math.PI), calMat);
  funnel.position.set(pelvC.x + 0.4, pelvC.y - 0.3, 0.12); funnel.rotation.z = Math.PI * 0.62; funnel.userData.pick = 'renal pelvis'; G.add(funnel);
  const ureterC = curve([[PEL.x + 3.0, -1.6, 0.2], [7.2, -3.6, 0.35], [8.4, -8, 0.5], [8.8, -15, 0.6]]);
  const ureter = tubeMesh(ureterC, 0.55, bioMat({ color: 0xe6d0a2, roughness: 0.6, mottle: 0.15 }), 40, 14); ureter.userData.pick = 'ureter'; G.add(ureter);

  // ---------------------------------------------------------------- renal artery and vein: hilum → between pyramids → cortex
  const art = vesselMat(0xc8282c), ven = vesselMat(0x3a4fb0);
  const raC = curve([[15, 3.6, 0.5], [10, 2.9, 0.45], [PEL.x + 2.4, 2.4, 0.4]]), rvC = curve([[15, 1.1, 0.75], [10, 1.0, 0.7], [PEL.x + 2.4, 0.9, 0.6]]);
  const ra = tubeMesh(raC, 0.62, art, 24, 14); ra.userData.pick = 'renal artery'; G.add(ra);
  const rv = tubeMesh(rvC, 0.72, ven, 24, 14); rv.userData.pick = 'renal vein'; G.add(rv);
  for (let k = 0; k <= PYR; k++) {
    const a = 0.5 + (k / PYR) * (2 * Math.PI - 1.0);
    const out = bean(a, 0.8), midp = PEL.clone().lerp(out, 0.55);
    const t = tubeMesh(curve([V(PEL.x + 1.8, 2.3, 0.42), V(midp.x, midp.y, 0.36), V(out.x, out.y, 0.34)]), 0.085, art, 20, 6); t.userData.pick = 'artery branch'; G.add(t);
    const t2 = tubeMesh(curve([V(PEL.x + 1.8, 0.9, 0.42), V(midp.x * 0.98, midp.y * 0.98 - 0.25, 0.3), V(out.x * 0.97, out.y * 0.97 - 0.3, 0.3)]), 0.095, ven, 20, 6); t2.userData.pick = 'vein branch'; G.add(t2);
    const arc = []; for (let j = -3; j <= 3; j++) { const p = bean(a + j * 0.06, 0.785); arc.push(V(p.x, p.y, 0.34)); }
    const at = tubeMesh(curve(arc), 0.08, art, 12, 6); at.userData.pick = 'artery branch'; G.add(at);
  }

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
  const uFlows = [];
  calyxPts.forEach(p => { const m = p.y >= 0 ? major[0] : major[1]; uFlows.push(flowAlong(curve([p.clone().setZ(0.5), m.clone().setZ(0.6), pelvC.clone().setZ(0.6), V(PEL.x + 3, -1.6, 0.6)]), { types: [{ id: 'water', n: low ? 2 : 4, size: 0.3 }], radius: 0.1, speed: 0.15, rand })); });
  uFlows.push(flowAlong(ureterC, { types: [{ id: 'water', n: low ? 5 : 10, size: 0.32 }], radius: 0.2, speed: 0.12, rand }));
  uFlows.forEach(f => { f.group.traverse(o => { if (o.isInstancedMesh) { o.userData.pick = 'urine'; o.material = o.material.clone(); o.material.color.set(0xf2d24a); o.material.emissive.set(0x806a10); } }); G.add(f.group); });
  const bloodIn = flowAlong(raC, { types: [{ id: 'rbc', n: low ? 8 : 18, size: 0.22, radius: 0.25 }], radius: 0.3, speed: 0.25, rand }); G.add(bloodIn.group);

  // ---------------------------------------------------------------- optional labels (screen-size, depth-tested)
  const cb = bean(0.78 + 2.5 / (PYR - 1) * (2 * Math.PI - 1.56), 0.66), colP = V(cb.x, cb.y, 0.8);
  const lab = (t, p) => { const l = labelSprite(t); l.position.copy(p).setZ(Math.max(p.z, 1.6)); G.add(l); return l; };
  const labels = [lab('Cortex', V(-5.6, 7.2, 0.8)), lab('Medulla (pyramid)', V(-1.2, -7.6, 0.8)), lab('Renal column', colP),
    lab('Minor calyx', calyxPts[1].clone().add(V(0.4, 1.1, 0.6))), lab('Renal pelvis', V(PEL.x + 2.6, -2.4, 1)), lab('Ureter', V(9.8, -9, 1)), lab('Renal artery', V(12.5, 4.7, 1)), lab('Renal vein', V(12.5, -0.1, 1.2)),
    lab('One nephron (drawn much thicker than real)', P2(-1.2, 0).add(V(0, 0, 0.5)))];
  env.params = { labels: true };
  env.onSet.labels = (v) => labels.forEach(l => { l.visible = v; });
  env.updaters.push((dt) => { uFlows.forEach(f => f.update(dt)); bloodIn.update(dt); });
  const pc = bean(0.78 + (4 / (PYR - 1)) * (2 * Math.PI - 1.56), 0.62);
  env.anchors = { cortex: V(-5.4, 5.2, 0.5), medulla: V(pc.x, pc.y, 0.6), nephron: P2(L * 0.5, 0.45).add(V(0, 0, 0.3)), pelvis: V(PEL.x + 0.8, 0.1, 0.8) };
  env.vps = {
    k_cut: vp([4.5, 2, 23], [1.4, 0, 0]),
    k_nephrons: vp([P2(L * 0.45, 0).x + 1.8, P2(L * 0.45, 0).y + 1, 8.5], [P2(L * 0.45, 0).x, P2(L * 0.45, 0).y, 0]),
    k_pelvis: vp([8, -2.5, 12], [3.6, -0.5, 0])
  };
  return env;
}
