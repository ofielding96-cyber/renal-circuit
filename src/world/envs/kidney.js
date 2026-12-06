import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat } from '../materials.js';
import { V, rng } from '../parts.js';
import { curve, tubeMesh, flowAlong, organMat, vesselMat, labelSprite } from '../renalkit.js';

// Kidney cut lengthways (organ scale). Calibrated: 1 unit ≈ 5 mm (kidney ≈ 11 cm long). The cut face is at z = 0, the
// back half of the kidney is solid behind it. Cortex (outer), medulla pyramids (striped by parallel tubules and collecting
// ducts), renal pelvis and ureter at the hilum (+x side, towards the spine). One nephron is highlighted, drawn far thicker
// than real (a real nephron tubule is ≈ 0.05 mm wide). Names of kidney regions are NOT required for GCSE.
const RX = 6.2, RY = 11;
/** bean outline: point at angle a (radians, 0 = towards the hilum) scaled by s */
function bean(a, s = 1) {
  const pinch = 1 - 0.42 * Math.exp(-(a * a) / 0.22) - 0.42 * Math.exp(-((a - 2 * Math.PI) ** 2) / 0.22);
  return new THREE.Vector2(Math.cos(a) * RX * s * pinch, Math.sin(a) * RY * s);
}
const PEL = new THREE.Vector2(2.9, 0); // centre of the renal pelvis

export function buildKidney(ctx) {
  const { q, low } = ctx, rand = rng(55);
  const env = makeEnv('kidney', { unitUm: 5000, radius: 45, fog: { color: 0x1c1418, density: 0.01 } });
  const G = env.group;
  addLights(G, { sky: 0xfff2ee, ground: 0x302020, hemi: 1.3, key: 1.5, keyPos: [10, 20, 30] });
  const N = low ? 64 : 140;
  const outline = []; for (let i = 0; i < N; i++) outline.push(bean(i / N * Math.PI * 2));
  // back half: extruded bean, bevelled so it looks rounded
  const shape = new THREE.Shape(outline);
  const ext = new THREE.ExtrudeGeometry(shape, { depth: 3.4, bevelEnabled: true, bevelThickness: 2.6, bevelSize: 0.9, bevelSegments: low ? 3 : 8, curveSegments: 4 });
  ext.translate(0, 0, -3.4); // front cap at z = 0 (+bevel), back rounded
  const capsule = new THREE.Mesh(ext, [organMat(0xb04848, { key: 'kcut-face' }), organMat(0x8e3236, { key: 'kcap' })]);
  capsule.scale.set(1, 1, 1); capsule.position.z = -2.7; capsule.userData.pick = 'kidney (renal capsule)'; G.add(capsule);
  // cut face, layered: cortex (outer band) → medulla background → pyramids → pelvis
  const face = (pts, color, z, pick, opts = {}) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 2), bioMat({ color, mottle: 0.35, mottleScale: 2.2, roughness: 0.75, side: THREE.DoubleSide, key: pick + color, ...opts })); m.position.z = z; m.userData.pick = pick; G.add(m); return m; };
  face(outline.map(p => p.clone()), 0xb8564e, 0.02, 'cortex');
  const inner = []; for (let i = 0; i < N; i++) inner.push(bean(i / N * Math.PI * 2, 0.78));
  // granular cortex texture: glomeruli as tiny dots
  const dotG = new THREE.CircleGeometry(0.09, 6), dotN = low ? 160 : 420;
  const dots = new THREE.InstancedMesh(dotG, new THREE.MeshBasicMaterial({ color: 0x6a1a22 }), dotN); const M = new THREE.Matrix4();
  for (let i = 0; i < dotN; i++) { const a = rand() * Math.PI * 2, s = 0.81 + rand() * 0.16, p = bean(a, s); if (Math.cos(a) > 0.85) { i--; continue; } M.makeTranslation(p.x, p.y, 0.06); dots.setMatrixAt(i, M); }
  dots.userData.pick = 'cortex (glomeruli)'; G.add(dots);
  // pyramids: bases on the inner cortex boundary, tips (papillae) pointing at the pelvis
  const PYR = 7, pyramids = [], tips = [];
  for (let k = 0; k < PYR; k++) {
    const a = 0.75 + (k / (PYR - 1)) * (2 * Math.PI - 1.5);
    const b0 = bean(a - 0.3, 0.76), b1 = bean(a + 0.3, 0.76), mid = bean(a, 0.73);
    const tip = PEL.clone().add(mid.clone().sub(PEL).multiplyScalar(0.3));
    pyramids.push(face([b0, mid, b1, tip], 0x7a2434, 0.08, 'medulla (pyramid)'));
    tips.push(tip);
    // stripes: parallel collecting ducts / loops
    const lines = []; for (let j = 0; j <= 9; j++) { const f = j / 9, b = b0.clone().lerp(b1, f); const tt = tip.clone().lerp(b, 0.08); lines.push(b.x, b.y, 0.1, tt.x, tt.y, 0.1); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    const ls = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xd88890, transparent: true, opacity: 0.55 })); ls.userData.noPick = true; G.add(ls);
  }
  // renal pelvis: pale funnel collecting from every papilla, narrowing into the ureter
  const pelvisPts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; pelvisPts.push(new THREE.Vector2(PEL.x + Math.cos(a) * 2.3 * (Math.cos(a) > 0 ? 1.4 : 1), PEL.y + Math.sin(a) * 4.5 * (1 - 0.3 * Math.max(0, -Math.cos(a))))); }
  face(pelvisPts, 0xe8d4a8, 0.12, 'renal pelvis', { mottle: 0.15 });
  const calyces = tips.map(tp => { const c = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20), bioMat({ color: 0xf0e2b8, side: THREE.DoubleSide, key: 'calyx' })); c.position.set(tp.x + (PEL.x - tp.x) * 0.12, tp.y + (PEL.y - tp.y) * 0.12, 0.13); c.userData.pick = 'renal pelvis'; G.add(c); return c; });
  const ureterC = curve([[PEL.x + 2.5, -1.5, 0.15], [7.5, -3.5, 0.3], [8.5, -8, 0.5], [8.8, -14, 0.6]]);
  const ureter = tubeMesh(ureterC, 0.55, bioMat({ color: 0xe8d4a8, key: 'ureterK' }), 40, 14); ureter.userData.pick = 'ureter'; G.add(ureter);
  // renal artery and vein at the hilum, branching between pyramids into the cortex
  const art = vesselMat(0xc8282c, { key: 'kart' }), ven = vesselMat(0x3a4fb0, { key: 'kven' });
  const ra = tubeMesh(curve([[14, 3.4, 0.4], [9, 2.6, 0.35], [PEL.x + 2.2, 2.6, 0.25]]), 0.6, art, 24, 14); ra.userData.pick = 'renal artery'; G.add(ra);
  const rv = tubeMesh(curve([[14, 1.2, 0.6], [9, 1.0, 0.55], [PEL.x + 2.2, 0.9, 0.45]]), 0.7, ven, 24, 14); rv.userData.pick = 'renal vein'; G.add(rv);
  for (let k = 0; k <= PYR; k++) {
    const a = 0.45 + (k / PYR) * (2 * Math.PI - 0.9);
    const out = bean(a, 0.8), hil = V(PEL.x + 1.6, 2.6, 0.3);
    const midp = PEL.clone().lerp(out, 0.55);
    const c = curve([hil, V(midp.x, midp.y, 0.3), V(out.x, out.y, 0.3)]);
    const t = tubeMesh(c, 0.08, art, 20, 8); t.userData.pick = 'artery branch'; G.add(t);
    const c2 = curve([V(PEL.x + 1.6, 0.9, 0.35), V(midp.x * 0.98, midp.y * 0.98 - 0.25, 0.22), V(out.x * 0.97, out.y * 0.97 - 0.3, 0.22)]);
    const t2 = tubeMesh(c2, 0.09, ven, 20, 8); t2.userData.pick = 'vein branch'; G.add(t2);
    // arcuate vessels along the cortex/medulla boundary
    const arc = []; for (let j = -3; j <= 3; j++) { const p = bean(a + j * 0.06, 0.78); arc.push(V(p.x, p.y, 0.32)); }
    const at = tubeMesh(curve(arc), 0.09, art, 12, 6); at.userData.pick = 'artery branch'; G.add(at);
  }
  // one highlighted nephron (glowing): glomerulus in the cortex → tubule → loop down into a pyramid → back up → collecting duct
  const k3 = 2, a3 = 0.75 + (k3 / (PYR - 1)) * (2 * Math.PI - 1.5);
  const base = bean(a3, 0.88), tip3 = tips[k3], dir = tip3.clone().sub(base).normalize(), side = new THREE.Vector2(-dir.y, dir.x);
  const P2 = (along, across) => { const p = base.clone().addScaledVector(dir, along).addScaledVector(side, across); return V(p.x, p.y, 0.5); };
  const L = tip3.distanceTo(base);
  const nephC = curve([P2(0, 0), P2(0.3, 0.4), P2(0.1, 0.8), P2(0.5, 1.0), P2(0.35, 0.6), P2(0.9, 0.6), P2(L * 0.75, 0.55), P2(L * 0.78, 0.3), P2(0.9, 0.2), P2(0.6, -0.2), P2(0.3, -0.5), P2(0.5, -0.9), P2(0.9, -1.0), P2(L * 0.95, -0.9)]);
  const neph = tubeMesh(nephC, 0.09, new THREE.MeshStandardMaterial({ color: 0xffd770, emissive: 0xffb830, emissiveIntensity: 0.8 }), 200, 8); neph.userData.pick = 'nephron'; G.add(neph);
  const glom = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff6060, emissive: 0xc02020, emissiveIntensity: 0.6 })); glom.position.copy(P2(0, 0)); glom.userData.pick = 'nephron (glomerulus)'; G.add(glom);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.glow, color: 0xffd060, transparent: true, opacity: 0.5, depthWrite: false })); halo.position.copy(P2(L * 0.4, 0)); halo.scale.setScalar(L * 1.3); halo.userData.noPick = true; G.add(halo);
  const nl = labelSprite('One nephron (drawn much thicker than real)', { scale: 0.7 }); nl.position.copy(P2(-1.5, 0)).add(V(0, 0, 0.5)); G.add(nl);
  // urine dripping from papillae into the pelvis and down the ureter
  const uFlows = [];
  tips.forEach(tp => { uFlows.push(flowAlong(curve([V(tp.x, tp.y, 0.3), V(PEL.x + (tp.x - PEL.x) * 0.3, PEL.y + (tp.y - PEL.y) * 0.3, 0.3), V(PEL.x + 2, -1, 0.3)]), { types: [{ id: 'water', n: low ? 3 : 6, size: 0.35 }], radius: 0.15, speed: 0.15, rand })); });
  uFlows.push(flowAlong(ureterC, { types: [{ id: 'water', n: low ? 6 : 12, size: 0.35 }], radius: 0.25, speed: 0.12, rand }));
  uFlows.forEach(f => { f.group.traverse(o => { if (o.isInstancedMesh) { o.userData.pick = 'urine'; o.material = o.material.clone(); o.material.color.set(0xf2d24a); o.material.emissive.set(0x806a10); } }); G.add(f.group); });
  const bloodIn = flowAlong(curve([[14, 3.4, 0.4], [9, 2.6, 0.35], [PEL.x + 2.2, 2.6, 0.25]]), { types: [{ id: 'rbc', n: low ? 10 : 24, size: 0.22 }], radius: 0.4, speed: 0.25, rand }); G.add(bloodIn.group);
  // region labels (sprites; also on the hotspots)
  const lab = (t, p, s = 0.6) => { const l = labelSprite(t, { scale: s }); l.position.copy(p); G.add(l); return l; };
  const labels = [lab('Cortex', V(-5.2, 6.5, 0.8)), lab('Medulla (pyramid)', V(-2.3, -4.8, 0.8)), lab('Renal pelvis', V(3.8, 3.6, 0.8)), lab('Ureter', V(9.6, -8, 1)), lab('Renal artery', V(12, 4.4, 1)), lab('Renal vein', V(12, 0.2, 1.2))];
  env.params = { labels: true };
  env.onSet.labels = (v) => labels.forEach(l => { l.visible = v; });
  env.updaters.push((dt, t) => { uFlows.forEach(f => f.update(dt)); bloodIn.update(dt); halo.material.opacity = 0.35 + 0.2 * Math.sin(t * 2); });
  const pc = bean(0.75 + (4 / (PYR - 1)) * (2 * Math.PI - 1.5), 0.6);
  env.anchors = { cortex: V(-5.4, 5.2, 0.6), medulla: V(pc.x, pc.y, 0.6), nephron: P2(L * 0.5, 0.6).add(V(0, 0, 0.4)), pelvis: V(PEL.x + 0.4, 0.2, 0.7) };
  env.vps = {
    k_cut: vp([2.5, 0, 25], [1.8, 0, 0]),
    k_nephrons: vp([P2(L * 0.45, 0).x + 1.5, P2(L * 0.45, 0).y + 1, 9], [P2(L * 0.45, 0).x, P2(L * 0.45, 0).y, 0]),
    k_pelvis: vp([7, -2, 13], [3.5, -0.5, 0])
  };
  return env;
}
