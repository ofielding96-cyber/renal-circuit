import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, blobGeo, tagPick, rng } from '../parts.js';
import { curve, tubeMesh, flowAlong, labelSprite, arrow, organMat, vesselMat, subGeo, subMat, varTubeGeo } from '../renalkit.js';
import { redBloodCellGeo } from '../parts.js';

// Whole body: a representative anatomical model (proportions simplified, not to scale; 1 unit ≈ 10 cm).
// The body faces +z (towards the default camera), so the body's RIGHT side (liver, lower kidney) is on the viewer's left (−x).
// Kidneys sit at the back of the abdomen either side of the spine, below the ribs; urine flows kidney → ureter → bladder → urethra.

export function buildBody(ctx) {
  const { q, low } = ctx, rand = rng(31);
  const env = makeEnv('body', { unitUm: null, radius: 26, fog: { color: 0x0c1622, density: 0.012 } });
  const G = env.group;
  addLights(G, { sky: 0xf2f6ff, ground: 0x281820, hemi: 1.25, key: 1.5, keyPos: [10, 20, 18] });

  // ---------- skin: a contoured torso and head (elliptical cross-sections with shoulders, waist and neck), V1.2
  // [y, half-width, half-depth]; interpolated smoothly, so it is not a lathe "mannequin"
  const prof = [[-5.7, 1.62, 1.0], [-5.0, 1.9, 1.12], [-3.6, 1.98, 1.16], [-2.2, 1.86, 1.08], [-1.0, 1.7, 1.02], [0.4, 1.8, 1.06], [2.0, 1.98, 1.16], [3.4, 2.12, 1.24], [4.3, 2.28, 1.2], [4.9, 2.2, 1.0], [5.35, 1.45, 0.78], [5.6, 0.62, 0.6], [6.2, 0.6, 0.6], [6.55, 0.98, 1.08], [7.3, 1.16, 1.32], [8.2, 1.1, 1.26], [8.85, 0.72, 0.86], [9.15, 0.02, 0.02]];
  const pc = new THREE.CatmullRomCurve3(prof.map(([y, rx, rz]) => V(rx, y, rz)), false, 'centripetal');
  const NR = low ? 60 : 120, NA = low ? 32 : 64, sp = [], si = [];
  const rows = Array.from({ length: NR + 1 }, (_, i) => pc.getPoint(i / NR));
  rows.forEach(r => { for (let j = 0; j <= NA; j++) { const a = j / NA * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
    // slightly flattened front and back (superellipse) so the chest and back read as surfaces, not a cylinder
    const e = 2.6, f = (v) => Math.sign(v) * Math.abs(v) ** (2 / e);
    sp.push(r.x * f(sn), r.y, r.z * f(c) - (r.y > 5.6 && r.y < 6.3 ? 0.1 : 0)); } });
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, bb = a + NA + 1; si.push(a, a + 1, bb, bb, a + 1, bb + 1); }
  const shellG = new THREE.BufferGeometry(); shellG.setIndex(si); shellG.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); shellG.computeVertexNormals();
  const skinMat = membraneMat(0xf0c8a8, 0.13, 0.55, { key: 'skin' });
  const skin = new THREE.Mesh(shellG, skinMat); skin.userData.pick = 'skin'; skin.renderOrder = 5; G.add(skin);
  const radAt = (y) => { let best = rows[0]; for (const r of rows) if (Math.abs(r.y - y) < Math.abs(best.y - y)) best = r; return best; };
  // arms: upper arm, forearm and hand, hanging from the shoulders and slightly away from the body
  [-1, 1].forEach(sg => {
    const armC = curve([[sg * 2.05, 4.85, 0], [sg * 2.55, 4.2, 0.02], [sg * 2.85, 2.3, -0.05], [sg * 2.98, 1.2, 0.05], [sg * 3.12, -0.6, 0.3], [sg * 3.2, -1.6, 0.42]]);
    const g = varTubeGeo(armC, (u) => 0.5 - 0.2 * u + 0.06 * Math.exp(-(((u - 0.12) / 0.08) ** 2)) - 0.05 * Math.exp(-(((u - 0.48) / 0.05) ** 2)), { seg: low ? 40 : 80, radial: low ? 12 : 20, capEnd: true, sz: 0.9 });
    const arm = new THREE.Mesh(g, skinMat); arm.userData.noPick = true; arm.renderOrder = 5; G.add(arm);
    const hand = new THREE.Mesh(blobGeo(0.3, { seg: 20, amp: 0.05, seed: 3 + sg, sx: 0.8, sy: 1.5, sz: 0.45 }), skinMat); hand.position.set(sg * 3.24, -2.15, 0.46); hand.userData.noPick = true; hand.renderOrder = 5; G.add(hand);
  });
  // spine: vertebral bodies, intervertebral discs and spinous/transverse processes along an S-curved column (V1.2)
  const spineC = curve([[0, -3.9, -1.0], [0, -2.4, -1.25], [0, -0.6, -1.12], [0, 1.6, -1.32], [0, 3.6, -1.42], [0, 5.2, -1.12], [0, 6.4, -0.82]]);
  const NV = 24, boneM = bioMat({ color: 0xe8dcc0, roughness: 0.82, mottle: 0.25, key: 'bone' }), discM = bioMat({ color: 0xb8c8d0, roughness: 0.6, key: 'disc' });
  const vbG = new THREE.CylinderGeometry(1, 1, 1, 18); { const pp = vbG.attributes.position; for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); pp.setX(i, pp.getX(i) * (1 - 0.12 * (0.25 - y * y) * 4)); pp.setZ(i, pp.getZ(i) * (1 - 0.12 * (0.25 - y * y) * 4)); } vbG.computeVertexNormals(); }
  const spG = new THREE.BoxGeometry(0.1, 0.12, 0.42); spG.translate(0, -0.05, -0.36);
  const tpG = new THREE.BoxGeometry(0.62, 0.08, 0.1); tpG.translate(0, 0, -0.18);
  const vb = new THREE.InstancedMesh(vbG, boneM, NV), dc = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 18), discM, NV - 1), spn = new THREE.InstancedMesh(spG, boneM, NV), trn = new THREE.InstancedMesh(tpG, boneM, NV);
  const Mv = new THREE.Matrix4(), Qv = new THREE.Quaternion(), Tv = V();
  for (let i = 0; i < NV; i++) {
    const u = 0.02 + 0.96 * i / (NV - 1), p = spineC.getPointAt(u); spineC.getTangentAt(u, Tv); Qv.setFromUnitVectors(V(0, 1, 0), Tv);
    const w = 0.34 - 0.14 * (i / NV), h = 0.27 - 0.08 * (i / NV);
    Mv.compose(p, Qv, V(w, h, w * 0.85)); vb.setMatrixAt(i, Mv);
    Mv.compose(p, Qv, V(1.2 * (1.1 - 0.4 * i / NV), 1.2, 1.2)); spn.setMatrixAt(i, Mv); trn.setMatrixAt(i, Mv);
    if (i < NV - 1) { const p2 = spineC.getPointAt(0.02 + 0.96 * (i + 0.5) / (NV - 1)); Mv.compose(p2, Qv, V(w * 0.92, 0.08, w * 0.8)); dc.setMatrixAt(i, Mv); }
  }
  [vb, dc, spn, trn].forEach(m => { m.userData.pick = 'spine (vertebrae)'; G.add(m); });
  // ribs (faint), attached to the spine at the back
  const ribMat = bioMat({ color: 0xe8e0cc, opacity: 0.32, key: 'rib' });
  const ribs = new THREE.Group(); G.add(ribs);
  for (let i = 0; i < 7; i++) [-1, 1].forEach(sg => {
    const y = 4.35 - i * 0.42, rr = radAt(y - 0.3), wx = rr.x * 0.9, wz = rr.z * 0.85;
    const c = curve([[sg * 0.25, y, -1.3], [sg * wx * 0.75, y - 0.05, -wz * 0.95], [sg * wx, y - 0.2, 0], [sg * wx * 0.7, y - 0.4, wz * 0.85], [sg * 0.35, y - 0.5 + i * 0.03, wz]]);
    const r = tubeMesh(c, 0.05, ribMat, 24, 6); r.userData.noPick = true; ribs.add(r);
  });

  // ---------- organs (V1.2 shapes; selective transparency: the urinary system stays opaque)
  // deform a sphere's vertices with f(x, y, z) → [x, y, z]
  const shaped = (r, seg, f) => { const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)); const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) { const [x, y, z] = f(pp.getX(i) / r, pp.getY(i) / r, pp.getZ(i) / r); pp.setXYZ(i, x * r, y * r, z * r); } g.computeVertexNormals(); return g; };
  const lungMat = organMat(0xe89aa0, { opacity: 0.55, key: 'lung' });
  const lungs = new THREE.Group();
  [-1, 1].forEach(sg => {
    // half-cone: narrow apex at the top, broad concave base on the diaphragm, flat medial face; the left lung has a notch for the heart
    const g = shaped(1, low ? 24 : 40, (x, y, z) => { const t = (y + 1) / 2; let k = 1 - 0.62 * t * t; let X = x * k, Z = z * k, Y = y;
      if (y < -0.55) Y = -0.55 - (y + 0.55) * 0.25 - 0.1 * (1 - x * x - z * z);
      const med = -sg * X; if (med > 0.25) X = -sg * (0.25 + (med - 0.25) * 0.3);
      if (sg > 0 && med > 0 && y < 0.1 && z > 0) { X += sg * 0.35 * Math.exp(-(((y + 0.3) / 0.35) ** 2)); }
      return [X * 0.9, Y * 1.45, Z * 0.85]; });
    const l = new THREE.Mesh(g, lungMat); l.position.set(sg * 1.05, 3.55, -0.15); lungs.add(l);
  });
  tagPick(lungs, 'lungs'); G.add(lungs);
  const trachea = tubeMesh(curve([[0, 6.4, 0.15], [0, 5.4, 0.05], [0, 4.7, -0.05]]), 0.16, bioMat({ color: 0xe8c0b0, key: 'trach' })); trachea.userData.pick = 'trachea'; G.add(trachea);
  [-1, 1].forEach(sg => { const br = tubeMesh(curve([[0, 4.72, -0.05], [sg * 0.35, 4.45, -0.1], [sg * 0.65, 4.2, -0.15]]), 0.1, trachea.material, 12, 8); br.userData.pick = 'trachea'; G.add(br); });
  // heart: cone-shaped ventricles with the apex pointing down and to the body's left, two atria on top, great vessels
  const heart = new THREE.Group(); heart.position.set(0.3, 3.05, 0.45); heart.rotation.set(0.25, 0, 0.55); G.add(heart);
  const hMat = organMat(0xa82838, { key: 'heart' });
  const vent = new THREE.Mesh(shaped(0.62, 40, (x, y, z) => { const t = (1 - y) / 2; const k = 1 - 0.55 * t * t; const groove = 1 - 0.07 * Math.exp(-(x * x) / 0.02) * (z > 0 ? 1 : 0); return [x * k * groove, y * 1.12 - 0.1, z * k * 0.88]; }), hMat); heart.add(vent);
  [[-0.3, 0.68, -0.12, 0.3], [0.28, 0.62, -0.2, 0.26]].forEach(([x, y, z, r]) => { const at = new THREE.Mesh(blobGeo(r, { seg: 22, amp: 0.08, seed: 5 + x * 10, sx: 1.1, sy: 0.8 }), organMat(0x9a2a3a, { key: 'atrium' })); at.position.set(x, y, z); heart.add(at); });
  const pulm = tubeMesh(curve([[0.05, 0.6, 0.18], [0.12, 0.95, 0.1], [0.4, 1.15, -0.1]]), 0.12, vesselMat(0x3a4fb0, { key: 'vein' }), 16, 10); heart.add(pulm);
  tagPick(heart, 'heart');
  // liver: a wedge – thick right lobe under the ribs (viewer's left), tapering thin left lobe; flat lower surface
  const liver = new THREE.Mesh(shaped(1, low ? 28 : 44, (x, y, z) => { const t = (x + 1) / 2, th = 1 - 0.7 * t; let Y = y * th; if (Y < -0.25 * th) Y = -0.25 * th + (Y + 0.25 * th) * 0.35; return [x * 1.55, Y * 0.85 + 0.12 * t, z * (0.95 - 0.35 * t)]; }), organMat(0x7a2e24, { key: 'liver', roughness: 0.55 }));
  liver.position.set(-0.55, 1.85, 0.2); liver.rotation.z = -0.12; liver.userData.pick = 'liver'; G.add(liver);
  // stomach: J-shaped bag (oesophagus → body → pylorus) rather than a ball
  const stomC = curve([[0.55, 3.0, -0.1], [0.95, 2.2, 0.2], [1.15, 1.5, 0.45], [0.9, 0.95, 0.55], [0.35, 0.95, 0.5], [0.05, 1.15, 0.42]]);
  const stomach = new THREE.Mesh(varTubeGeo(stomC, (u) => 0.12 + 0.42 * Math.sin(Math.min(1, u * 1.35) * Math.PI) * (u < 0.15 ? u / 0.15 : 1), { seg: 40, radial: 18, capEnd: true }), organMat(0xd89a80, { opacity: 0.5, key: 'stom' }));
  stomach.userData.pick = 'stomach'; G.add(stomach);
  // large intestine: caecum → ascending → transverse → descending → rectum, with haustra (pouches); small intestine coiled inside
  const colonC = curve([[-1.15, -2.2, 0.45], [-1.25, -0.6, 0.5], [-1.15, 0.45, 0.55], [-0.3, 0.6, 0.75], [0.6, 0.55, 0.75], [1.25, 0.5, 0.55], [1.3, -1.2, 0.5], [1.05, -2.6, 0.45], [0.3, -3.0, 0.1], [0, -3.4, -0.4]]);
  const gutMat = organMat(0xd8a890, { opacity: 0.3, key: 'gut' });
  const colon = new THREE.Mesh(varTubeGeo(colonC, (u) => 0.24 * (0.85 + 0.2 * Math.abs(Math.sin(u * Math.PI * 26))) * (u > 0.85 ? 0.75 : 1), { seg: low ? 160 : 320, radial: 12 }), gutMat); colon.userData.pick = 'large intestine'; G.add(colon);
  const siPts = []; for (let i = 0; i <= 36; i++) { const a = i * 1.15, rr = 0.25 + 0.55 * (i / 36); siPts.push([Math.cos(a) * rr * 0.95, -1.0 + Math.sin(a) * rr * 0.75 - i * 0.012, 0.68 + 0.1 * Math.sin(a * 1.7)]); }
  const si2 = tubeMesh(curve(siPts), 0.12, organMat(0xe0b0a0, { opacity: 0.24, key: 'gut2' }), low ? 140 : 280, 8); si2.userData.pick = 'small intestine'; G.add(si2);
  const gut = new THREE.Group(); gut.add(colon, si2);

  // kidneys: bean-shaped, at the BACK of the abdomen either side of the spine; the right kidney sits a little lower (liver above)
  const kMat = organMat(0x8a3036, { key: 'kidney', roughness: 0.5 });
  const kidneys = [];
  [[-1.05, 0.25], [1.05, 0.55]].forEach(([x, y], i) => {
    const g = blobGeo(0.62, { seg: 40, amp: 0.05, seed: i + 7, sx: 0.62, sy: 1.0, sz: 0.42 });
    // bean: pinch the medial side (hilum)
    const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const vx = p.getX(k), vy = p.getY(k); const med = (x > 0 ? -vx : vx); if (med > 0) p.setX(k, vx * (1 - 0.55 * Math.exp(-vy * vy * 9) * Math.min(1, med / 0.3))); }
    g.computeVertexNormals();
    const k = new THREE.Mesh(g, kMat); k.position.set(x, y, -0.75); k.rotation.z = x > 0 ? -0.18 : 0.18; k.userData.pick = 'kidney'; G.add(k); kidneys.push(k);
  });
  // major vessels: aorta (red, left of midline) and vena cava (blue, right of midline)
  const art = vesselMat(0xc22a2a, { key: 'artery' }), ven = vesselMat(0x3a4fb0, { key: 'vein' });
  const aortaC = curve([[0.35, 3.3, 0.2], [0.55, 3.9, -0.2], [0.3, 3.4, -0.85], [0.22, 1.5, -0.85], [0.22, -1.5, -0.8], [0.25, -2.4, -0.7]]);
  const cavaC = curve([[-0.3, -2.4, -0.7], [-0.32, -1.5, -0.75], [-0.32, 1.5, -0.75], [-0.25, 2.6, -0.35], [0.1, 3.0, 0.3]]);
  const aorta = tubeMesh(aortaC, 0.17, art, 80); aorta.userData.pick = 'aorta (main artery)'; G.add(aorta);
  const cava = tubeMesh(cavaC, 0.19, ven, 80); cava.userData.pick = 'vena cava (main vein)'; G.add(cava);
  // renal arteries and veins
  const rA = [curve([[0.22, 0.65, -0.82], [0.6, 0.6, -0.8], [0.88, 0.58, -0.76]]), curve([[0.22, 0.4, -0.82], [-0.4, 0.3, -0.8], [-0.88, 0.27, -0.76]])];
  const rV = [curve([[0.88, 0.48, -0.66], [0.3, 0.46, -0.66], [-0.32, 0.5, -0.7]]), curve([[-0.88, 0.17, -0.66], [-0.6, 0.2, -0.68], [-0.32, 0.22, -0.72]])];
  rA.forEach(c => { const m = tubeMesh(c, 0.075, art, 24, 10); m.userData.pick = 'renal artery'; G.add(m); });
  rV.forEach(c => { const m = tubeMesh(c, 0.085, ven, 24, 10); m.userData.pick = 'renal vein'; G.add(m); });
  // ureters → bladder → urethra
  // V1.2: ureters are visible muscular tubes that enter the BACK of the bladder low down; the bladder is a muscular
  // bag (domed top, tapering neck) partly filled with urine; the urethra leaves from the neck
  const urMat = bioMat({ color: 0xe8cf9a, roughness: 0.55, rimStrength: 0.2, key: 'ureter' });
  const BL = V(0, -3.62, 0.28);
  const ureterC = [curve([[0.9, 0.35, -0.7], [0.78, -1, -0.62], [0.6, -2.5, -0.3], [0.44, -3.4, -0.08], [0.3, -3.72, 0.06]]), curve([[-0.9, 0.05, -0.7], [-0.78, -1, -0.62], [-0.6, -2.5, -0.3], [-0.44, -3.4, -0.08], [-0.3, -3.72, 0.06]])];
  ureterC.forEach(c => { const m = tubeMesh(c, 0.062, urMat, 48, 10); m.userData.pick = 'ureter'; G.add(m); });
  const blG = shaped(0.6, low ? 24 : 40, (x, y, z) => { const t = (1 - y) / 2; const k = 1 - 0.55 * Math.max(0, -y) ** 1.6; return [x * k * 1.12, y < 0 ? y * 1.05 : y * 0.82, z * k * 0.95]; });
  const bladder = new THREE.Mesh(blG, bioMat({ color: 0xe6b4a0, opacity: 0.55, roughness: 0.6, mottle: 0.2, rimStrength: 0.45, rim: 0xffe0d0, key: 'bladder' }));
  bladder.position.copy(BL); bladder.userData.pick = 'bladder'; G.add(bladder);
  const urG = shaped(0.5, 28, (x, y, z) => { const k = 1 - 0.55 * Math.max(0, -y) ** 1.6; return [x * k * 1.1, Math.min(y, 0.15) * 0.95, z * k * 0.92]; });
  const urine = new THREE.Mesh(urG, new THREE.MeshStandardMaterial({ color: 0xf2d24a, transparent: true, opacity: 0.8, roughness: 0.3 })); urine.position.copy(BL).add(V(0, -0.04, 0)); urine.userData.pick = 'urine'; G.add(urine);
  const urethraC = curve([[0, -4.22, 0.3], [0, -4.6, 0.34], [0, -5.25, 0.4]]);
  const urethra = tubeMesh(urethraC, 0.05, urMat, 14, 10); urethra.userData.pick = 'urethra'; G.add(urethra);

  // ---------- head: brain, hypothalamus, pituitary
  const brain = new THREE.Mesh(blobGeo(0.95, { seg: 44, amp: 0.07, freq: 3.2, seed: 12, sx: 1.05, sy: 0.82, sz: 1.2 }), organMat(0xe8b0b8, { opacity: 0.55, key: 'brain' }));
  brain.position.set(0, 7.95, -0.05); brain.userData.pick = 'brain'; G.add(brain);
  const hypo = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), bioMat({ color: 0x3fc0b0, emissive: 0x1a6a60, emissiveIntensity: 0.4, key: 'hypo' }));
  hypo.position.set(0, 7.3, 0.12); hypo.userData.pick = 'hypothalamus'; G.add(hypo);
  const stalk = tubeMesh(curve([[0, 7.2, 0.15], [0, 7.05, 0.2], [0, 6.95, 0.24]]), 0.035, bioMat({ color: 0x8a6cc8, key: 'stalk' }), 8, 6); stalk.userData.pick = 'pituitary stalk'; G.add(stalk);
  const pit = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), bioMat({ color: 0x8a5bd0, emissive: 0x3a1a70, emissiveIntensity: 0.45, key: 'pit' }));
  pit.position.set(0, 6.88, 0.26); pit.scale.set(1.3, 1, 1); pit.userData.pick = 'pituitary gland'; G.add(pit);

  // ---------- flows
  const flows = [];
  const add = (f, show) => { G.add(f.group); flows.push({ f, show }); return f; };
  // blood in the aorta/vena cava (small red discs)
  const bA = add(flowAlong(aortaC, { types: [{ id: 'rbc', n: low ? 20 : 45, size: 0.07 }], radius: 0.11, speed: 0.09, rand }), () => true);
  const bV = add(flowAlong(cavaC, { types: [{ id: 'rbc', n: low ? 18 : 40, size: 0.07 }], radius: 0.12, speed: 0.09, rand }), () => true);
  // urea from the liver to the kidneys: liver → hepatic vein → vena cava → heart → aorta → renal artery (illustrative path)
  const ureaPath = curve([[-0.7, 1.9, 0.3], [-0.35, 2.5, -0.3], [0.05, 3.0, 0.3], [0.45, 3.6, -0.2], [0.3, 3.3, -0.85], [0.22, 1.2, -0.85], [0.3, 0.64, -0.82], [0.88, 0.58, -0.76]]);
  const urea = add(flowAlong(ureaPath, { types: [{ id: 'urea', n: low ? 10 : 22, size: 0.12 }], radius: 0.06, speed: 0.06, rand }), (s) => s === 'b_liver' || s === 'b_whole' || s === 'b_kidneys');
  // urine drips down the ureters
  const uFlows = ureterC.map(c => add(flowAlong(c, { types: [{ id: 'water', n: 6, size: 0.07 }], radius: 0.015, speed: 0.12, rand }), (s) => s === 'b_whole' || s === 'b_urine'));
  uFlows.forEach(u => u.group.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.color.set(0xf2d24a); o.material.emissive.set(0x806a10); } }));
  // ADH: pituitary → neck vein → heart → aorta → kidneys
  const adhPath = curve([[0, 6.88, 0.26], [0.35, 6.4, 0.3], [0.4, 5.4, 0.3], [0.2, 3.4, 0.45], [0.45, 3.6, -0.2], [0.3, 3.3, -0.85], [0.22, 1.2, -0.85], [0.3, 0.64, -0.82], [0.9, 0.58, -0.76]]);
  const adh = add(flowAlong(adhPath, { types: [{ id: 'adh', n: low ? 10 : 22, size: 0.12 }], radius: 0.05, speed: 0.07, rand }), (s) => s === 'b_brain');
  adh.group.traverse(o => { if (o.isInstancedMesh) o.userData.pick = 'ADH (hormone)'; });
  // water vapour leaving the mouth
  const breath = add(flowAlong(curve([[0, 7.0, 0.7], [0, 7.0, 1.5], [0.1, 7.2, 2.5], [0.3, 7.6, 3.5]]), { types: [{ id: 'water', n: low ? 10 : 24, size: 0.12 }], radius: 0.22, speed: 0.18, rand }), (s) => s === 'b_water');
  breath.group.traverse(o => { if (o.isInstancedMesh) { o.userData.pick = 'water vapour (exhaled)'; o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.65; } });
  // sweat droplets on the skin
  const sweatGeo = subGeo('water', 0.16), sweatN = low ? 18 : 40;
  const sweat = new THREE.InstancedMesh(sweatGeo, new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.15, transparent: true, opacity: 0.85 }), sweatN);
  sweat.userData.pick = 'sweat'; sweat.frustumCulled = false; G.add(sweat);
  const sweatP = Array.from({ length: sweatN }, () => { const a = (rand() - 0.5) * 2.2, y = -1.5 + rand() * 5.2; return { a, y, ph: rand() }; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1), P = V();

  // ---------- information panels in the scene (labels are sprites; full text is in the hotspot cards)
  // water losses: three gauges, only the kidney one has a control valve
  const gauges = new THREE.Group(); gauges.position.set(4.6, 3.4, 0);
  // V1.2 wording: sweating IS regulated (for temperature control); only the kidneys adjust water loss to keep the
  // blood's water content constant (osmoregulation)
  [['Water lost during breathing', 0x9fd6ff, 0.35, false], ['Water lost through sweating (for temperature control)', 0x9fd6ff, 0.55, false], ['Water loss regulated by the kidneys', 0xf2d24a, 0.8, true]].forEach(([name, c, h, valve], i) => {
    const y = 1.3 - i * 1.25;
    const tubeBg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.38, 0.1), new THREE.MeshBasicMaterial({ color: 0x223344 })); tubeBg.position.set(0.6, y, 0); gauges.add(tubeBg);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.3 * h, 0.3, 0.12), new THREE.MeshBasicMaterial({ color: c })); bar.position.set(0.6 - 1.15 + 1.15 * h, y, 0.02); gauges.add(bar);
    const l = labelSprite(name, { px: 0.034 }); l.position.set(0.6, y + 0.42, 0); gauges.add(l);
    if (valve) { const v = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 20), new THREE.MeshBasicMaterial({ color: 0x4fd1c5 })); v.position.set(2.1, y, 0.1); gauges.add(v); gauges.userData.valve = v; }
  });
  gauges.rotation.y = -0.35; gauges.traverse(o => { o.userData.pick = 'water loss gauges'; }); G.add(gauges);
  // red blood cells in three solutions (osmosis), V1.2: smooth swollen cell, normal biconcave cell, crenated cell, each with
  // water-movement arrows; balanced = water moves both ways equally (no NET movement), not no movement at all
  const cells = new THREE.Group(); cells.position.set(-4.9, 3.2, 0.2);
  const rbcG = redBloodCellGeo(0.42), rbcM = subMat('rbc');
  const swollen = new THREE.Mesh(shaped(0.4, 32, (x, y, z) => [x, y * 0.86, z]), rbcM); swollen.position.set(0, 1.45, 0);
  const normal = new THREE.Mesh(rbcG, rbcM); normal.position.set(0, 0, 0); normal.rotation.x = 1.15;
  // crenated: a shrunken disc with smooth, rounded projections (echinocyte), not a spiky ball
  const crenG = redBloodCellGeo(0.34, 48, 12); { const pp = crenG.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), a = Math.atan2(z, x), rr = Math.hypot(x, z) / 0.34; const k = 1 + 0.1 * rr * rr * Math.max(0, Math.cos(a * 11)) ** 3; pp.setXYZ(i, x * k, y * (1 + 0.6 * (1 - rr)), z * k); } crenG.computeVertexNormals(); }
  const shrunk = new THREE.Mesh(crenG, rbcM); shrunk.position.set(0, -1.45, 0); shrunk.rotation.x = 1.15;
  const wArrow = (from, to) => arrow(from, to, 0x7ac8ff, 0.03);
  const arrowsAround = (c, dirIn, both) => { const g = new THREE.Group(); [0, 1, 2, 3].forEach(k => { const a = k * Math.PI / 2 + 0.4, o = V(Math.cos(a), Math.sin(a) * 0.55, 0), far = c.clone().add(o.clone().multiplyScalar(0.95)), near = c.clone().add(o.clone().multiplyScalar(0.58));
    if (both) { g.add(wArrow(far.clone().add(V(0, 0.05, 0)), near.clone().add(V(0, 0.05, 0))), wArrow(near.clone().add(V(0, -0.05, 0)), far.clone().add(V(0, -0.05, 0)))); } else g.add(dirIn ? wArrow(far, near) : wArrow(near, far)); }); return g; };
  cells.add(arrowsAround(swollen.position, true, false), arrowsAround(normal.position, true, true), arrowsAround(shrunk.position, false, false));
  [[swollen, 'Dilute outside: water moves IN – cell swells, may burst'], [normal, 'Balanced: water in = water out – no NET movement'], [shrunk, 'Concentrated outside: water moves OUT – cell shrinks']]
    .forEach(([m, t]) => { const l = labelSprite(t, { px: 0.032 }); l.position.copy(m.position).add(V(0, 0.68, 0)); cells.add(m, l); });
  const keyL = labelSprite('Blue arrows = movement of water by osmosis', { px: 0.03, bg: 'rgba(20,60,90,0.85)' }); keyL.position.set(0, -2.35, 0); cells.add(keyL);
  tagPick(cells, 'red blood cell'); cells.traverse(o => { if (o.userData.label) o.userData.noPick = true; }); G.add(cells);
  // negative feedback loop next to the head
  const fb = new THREE.Group(); fb.position.set(-3.6, 7.4, 0.2);
  const steps = ['Blood too concentrated', 'Detected in brain', 'Pituitary releases ADH', 'Kidneys reabsorb more water', 'Blood less concentrated', 'Less ADH released'];
  const R = 1.55;
  steps.forEach((s, i) => {
    const a = Math.PI / 2 - i * Math.PI * 2 / steps.length, p = V(Math.cos(a) * R, Math.sin(a) * R, 0);
    const l = labelSprite(s, { scale: 0.26, bg: i === 0 ? 'rgba(160,40,40,0.85)' : i === 4 ? 'rgba(30,110,90,0.85)' : 'rgba(10,20,30,0.78)' }); l.position.copy(p); fb.add(l);
    const a2 = a - Math.PI * 2 / steps.length, p2 = V(Math.cos(a2) * R, Math.sin(a2) * R, 0);
    fb.add(arrow(p.clone().lerp(p2, 0.3), p.clone().lerp(p2, 0.7), 0x4fd1c5, 0.025));
  });
  const fbTitle = labelSprite('Negative feedback (HT)', { scale: 0.3, bg: 'rgba(60,40,100,0.85)' }); fbTitle.position.set(0, 0, 0); fb.add(fbTitle);
  G.add(fb);

  // V1.2 organ isolation: "urinary" fades every non-urinary structure so the kidneys, vessels, ureters and bladder stand out
  env.params = { stop: 'b_whole', view: 'all' };
  const others = [skin, lungs, heart, liver, stomach, gut, ribs, trachea, brain, vb, dc, spn, trn];
  G.children.forEach(o => { if (o.isMesh && o.material === skinMat && !others.includes(o)) others.push(o); });
  const setOp = (o, f) => o.traverse(m => { if (!m.material || m.userData.label) return; const mt = m.material; if (mt.userData.op0 == null) { mt.userData.op0 = mt.opacity; mt.userData.tr0 = mt.transparent; mt.userData.dw0 = mt.depthWrite; }
    mt.opacity = mt.userData.op0 * f; mt.transparent = f < 1 || mt.userData.tr0; mt.depthWrite = f < 1 ? false : mt.userData.dw0; mt.needsUpdate = true; });
  env.onSet.view = (v) => { const k = v === 'urinary' ? 0.12 : 1; others.forEach(o => setOp(o, k)); };
  env.onEnterVp = (id) => { env.params.stop = id; flows.forEach(({ f, show }) => { f.group.visible = show(id); }); fb.visible = id === 'b_brain'; gauges.visible = cells.visible = id === 'b_water'; sweat.visible = id === 'b_water'; };
  env.onEnterVp('b_whole');
  env.updaters.push((dt, t) => {
    flows.forEach(({ f }) => { if (f.group.visible) f.update(dt); });
    if (sweat.visible) {
      sweatP.forEach((s, i) => {
        s.ph = (s.ph + dt * 0.12) % 1; const y = s.y - s.ph * 0.8, rr = radAt(y);
        P.set(Math.sin(s.a) * (rr.x + 0.04), y, Math.cos(s.a) * (rr.z + 0.04)); const k = 0.5 + Math.sin(s.ph * Math.PI) * 0.6;
        S.setScalar(k); M.compose(P, Q, S); sweat.setMatrixAt(i, M);
      });
      sweat.instanceMatrix.needsUpdate = true; S.setScalar(1);
    }
    lungs.scale.setScalar(1 + 0.04 * Math.sin(t * 1.4));
    heart.scale.setScalar(1 + 0.04 * Math.max(0, Math.sin(t * 7)));
    if (gauges.userData.valve) gauges.userData.valve.rotation.z = t;
    urine.scale.y = 0.55 + 0.05 * Math.sin(t * 0.3);
  });

  env.anchors = {
    kidneys: V(1.05, 1.15, -0.6), bladder: V(0.55, -3.3, 0.5), liver: V(-0.9, 2.45, 0.7), lungs: V(-1.2, 4.6, 0.4), skin: V(2.0, 1.2, 1.0),
    nocontrol: V(4.4, 2.0, 0), cell: V(-4.7, 4.75, 0.2), rartery: V(0.62, 0.62, -0.95), hypo: V(0, 7.38, 0.32), pit: V(0.15, 6.85, 0.45),
    feedback: V(-3.6, 9.15, 0.2), urethra: V(0.12, -4.75, 0.45)
  };
  env.vps = {
    b_whole: vp([0.4, 1.5, 15], [0, 1.2, 0]),
    b_liver: vp([-3.2, 2.6, 6.2], [-0.6, 1.6, 0]),
    b_water: vp([0, 3.6, 13.5], [0, 3.6, 0]),
    b_kidneys: vp([2.4, 1.6, -5.6], [0, 0.4, -0.75]),
    b_brain: vp([-2.6, 7.6, 6.6], [-2.4, 7.2, 0]),
    b_urine: vp([2.0, -1.2, 8.2], [0, -1.7, 0])
  };
  return env;
}
