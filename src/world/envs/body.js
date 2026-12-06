import * as THREE from 'three';
import { makeEnv, vp, addLights } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, blobGeo, tagPick, rng } from '../parts.js';
import { curve, tubeMesh, flowAlong, labelSprite, arrow, organMat, vesselMat, subGeo, subMat } from '../renalkit.js';
import { redBloodCellGeo } from '../parts.js';

// Whole body: a representative anatomical model (proportions simplified, not to scale; 1 unit ≈ 10 cm).
// The body faces +z (towards the default camera), so the body's RIGHT side (liver, lower kidney) is on the viewer's left (−x).
// Kidneys sit at the back of the abdomen either side of the spine, below the ribs; urine flows kidney → ureter → bladder → urethra.

export function buildBody(ctx) {
  const { q, low } = ctx, rand = rng(31);
  const env = makeEnv('body', { unitUm: null, radius: 26, fog: { color: 0x0c1622, density: 0.012 } });
  const G = env.group;
  addLights(G, { sky: 0xf2f6ff, ground: 0x281820, hemi: 1.25, key: 1.5, keyPos: [10, 20, 18] });

  // ---------- skin shell (translucent so organs are visible)
  const prof = [[0.01, -5.6], [1.6, -5.5], [2.1, -4.6], [2.2, -3], [2.05, -1.2], [1.95, 0.5], [2.05, 2.2], [2.35, 3.8], [2.45, 4.7], [2.1, 5.2], [0.9, 5.55], [0.62, 5.8], [0.62, 6.25], [1.15, 6.55], [1.32, 7.3], [1.22, 8.2], [0.8, 8.9], [0.01, 9.15]];
  const shellG = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), low ? 28 : 56); shellG.scale(1, 1, 0.62);
  const skin = new THREE.Mesh(shellG, membraneMat(0xf0c8a8, 0.13, 0.55, { key: 'skin' })); skin.userData.pick = 'skin'; skin.renderOrder = 5; G.add(skin);
  // arms (simple translucent limbs)
  [-1, 1].forEach(s => { const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 5.2, 4, 12), membraneMat(0xf0c8a8, 0.1, 0.5, { key: 'skin' })); a.position.set(s * 2.9, 2.0, 0); a.rotation.z = s * 0.12; a.userData.noPick = true; G.add(a); });
  // spine (behind the kidneys)
  const spineMat = bioMat({ color: 0xe8e0cc, roughness: 0.8, key: 'bone' });
  for (let i = 0; i < 22; i++) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.28, 10), spineMat); v.position.set(0, -3.2 + i * 0.4, -1.25); v.userData.pick = 'spine (vertebrae)'; G.add(v); }
  // ribs (faint)
  const ribMat = bioMat({ color: 0xe8e0cc, opacity: 0.35, key: 'rib' });
  for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.95 - i * 0.04, 0.06, 6, 40, Math.PI * 1.55), ribMat); r.rotation.x = Math.PI / 2; r.rotation.z = Math.PI * 0.72; r.scale.set(1, 0.62, 1); r.position.set(0, 4.3 - i * 0.42, -0.1); r.userData.noPick = true; G.add(r); }

  // ---------- organs
  const lungMat = organMat(0xe89aa0, { opacity: 0.8, key: 'lung' });
  const lungs = new THREE.Group();
  [-1, 1].forEach(s => { const l = new THREE.Mesh(blobGeo(1, { seg: 32, amp: 0.1, seed: s + 3, sx: 0.85, sy: 1.5, sz: 0.8 }), lungMat); l.position.set(s * 1.05, 3.55, -0.1); lungs.add(l); });
  tagPick(lungs, 'lungs'); G.add(lungs);
  const trachea = tubeMesh(curve([[0, 6.4, 0.15], [0, 5.4, 0.05], [0, 4.7, -0.05]]), 0.16, bioMat({ color: 0xe8c0b0, key: 'trach' })); trachea.userData.pick = 'trachea'; G.add(trachea);
  const heart = new THREE.Mesh(blobGeo(0.62, { seg: 28, amp: 0.12, seed: 9, sy: 1.2 }), organMat(0xb8283a, { key: 'heart' })); heart.position.set(0.3, 3.1, 0.45); heart.rotation.z = -0.5; heart.userData.pick = 'heart'; G.add(heart);
  const liver = new THREE.Mesh(blobGeo(1, { seg: 40, amp: 0.1, seed: 4, sx: 1.55, sy: 0.75, sz: 0.95 }), organMat(0x8a3a2a, { key: 'liver' })); liver.position.set(-0.75, 1.75, 0.25); liver.rotation.z = -0.25; liver.userData.pick = 'liver'; G.add(liver);
  const stomach = new THREE.Mesh(blobGeo(0.6, { seg: 28, amp: 0.1, seed: 2, sx: 1.2, sy: 0.9 }), organMat(0xd8a080, { opacity: 0.55, key: 'stom' })); stomach.position.set(0.95, 1.5, 0.45); stomach.userData.pick = 'stomach'; G.add(stomach);
  // intestines: faint, so the urinary system stays the focus
  const gut = tubeMesh(curve([[0.8, 0.6, 0.6], [-0.9, 0.3, 0.75], [-1, -0.4, 0.55], [0.9, -0.6, 0.7], [1, -1.4, 0.55], [-0.9, -1.6, 0.7], [-0.6, -2.4, 0.5], [0.4, -2.3, 0.6]]), 0.3, organMat(0xe8b8a0, { opacity: 0.22, key: 'gut' }), 160, 12);
  gut.userData.noPick = true; G.add(gut);

  // kidneys: bean-shaped, at the back, right kidney a little lower
  const kMat = organMat(0x9a3438, { key: 'kidney' });
  const kidneys = [];
  [[-1.05, 0.25], [1.05, 0.55]].forEach(([x, y], i) => {
    const g = blobGeo(0.62, { seg: 40, amp: 0.05, seed: i + 7, sx: 0.62, sy: 1.0, sz: 0.42 });
    // bean: pinch the medial side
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
  const urMat = bioMat({ color: 0xf0e0a0, roughness: 0.6, key: 'ureter' });
  const ureterC = [curve([[0.9, 0.35, -0.7], [0.75, -1, -0.6], [0.55, -2.6, -0.2], [0.25, -3.45, 0.15]]), curve([[-0.9, 0.05, -0.7], [-0.75, -1, -0.6], [-0.55, -2.6, -0.2], [-0.25, -3.45, 0.15]])];
  ureterC.forEach(c => { const m = tubeMesh(c, 0.05, urMat, 40, 8); m.userData.pick = 'ureter'; G.add(m); });
  const bladder = new THREE.Mesh(blobGeo(0.55, { seg: 32, amp: 0.06, seed: 5, sx: 1.1, sy: 0.85 }), bioMat({ color: 0xe8c890, opacity: 0.7, rimStrength: 0.35, key: 'bladder' }));
  bladder.position.set(0, -3.6, 0.3); bladder.userData.pick = 'bladder'; G.add(bladder);
  const urine = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 14), new THREE.MeshStandardMaterial({ color: 0xf2d24a, transparent: true, opacity: 0.85 })); urine.position.set(0, -3.75, 0.3); urine.scale.set(1.2, 0.55, 1); urine.userData.pick = 'urine'; G.add(urine);
  const urethraC = curve([[0, -4.1, 0.32], [0, -4.6, 0.34], [0, -5.3, 0.4]]);
  const urethra = tubeMesh(urethraC, 0.045, urMat, 12, 8); urethra.userData.pick = 'urethra'; G.add(urethra);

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
  const uFlows = ureterC.map(c => add(flowAlong(c, { types: [{ id: 'water', n: 6, size: 0.1 }], radius: 0.02, speed: 0.12, rand }), (s) => s === 'b_whole' || s === 'b_urine'));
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
  const radAt = (y) => { for (let i = 1; i < prof.length; i++) if (prof[i][1] >= y) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 1; };

  // ---------- information panels in the scene (labels are sprites; full text is in the hotspot cards)
  // water losses: three gauges, only the kidney one has a control valve
  const gauges = new THREE.Group(); gauges.position.set(4.6, 3.4, 0);
  [['Lungs', 0x9fd6ff, 0.35, false], ['Skin', 0x9fd6ff, 0.55, false], ['Kidneys', 0xf2d24a, 0.8, true]].forEach(([name, c, h, valve], i) => {
    const y = 1.3 - i * 1.25;
    const tubeBg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.38, 0.1), new THREE.MeshBasicMaterial({ color: 0x223344 })); tubeBg.position.set(0.6, y, 0); gauges.add(tubeBg);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.3 * h, 0.3, 0.12), new THREE.MeshBasicMaterial({ color: c })); bar.position.set(0.6 - 1.15 + 1.15 * h, y, 0.02); gauges.add(bar);
    const l = labelSprite(name + (valve ? ' – controlled' : ' – not controlled'), { scale: 0.34 }); l.position.set(0.6, y + 0.42, 0); gauges.add(l);
    if (valve) { const v = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 20), new THREE.MeshBasicMaterial({ color: 0x4fd1c5 })); v.position.set(2.1, y, 0.1); gauges.add(v); gauges.userData.valve = v; }
  });
  gauges.rotation.y = -0.35; gauges.traverse(o => { o.userData.pick = 'water loss gauges'; }); G.add(gauges);
  // body cells in three fluids (osmosis)
  const cells = new THREE.Group(); cells.position.set(-4.7, 3.2, 0.2);
  const rbcG = redBloodCellGeo(0.42), rbcM = subMat('rbc');
  const swollen = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), rbcM); swollen.position.set(0, 1.3, 0);
  const normal = new THREE.Mesh(rbcG, rbcM); normal.position.set(0, 0, 0); normal.rotation.x = 1.2;
  const crenG = new THREE.IcosahedronGeometry(0.32, 2); { const p = crenG.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); const k = 1 + 0.16 * Math.max(0, Math.sin(v.x * 18) * Math.sin(v.y * 18) * Math.sin(v.z * 18)); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); } crenG.computeVertexNormals(); }
  const shrunk = new THREE.Mesh(crenG, rbcM); shrunk.position.set(0, -1.3, 0);
  [[swollen, 'Too dilute: swells'], [normal, 'Normal'], [shrunk, 'Too concentrated: shrinks']].forEach(([m, t]) => { const l = labelSprite(t, { scale: 0.3 }); l.position.copy(m.position).add(V(0, 0.62, 0)); cells.add(m, l); });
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

  env.params = { stop: 'b_whole' };
  env.onEnterVp = (id) => { env.params.stop = id; flows.forEach(({ f, show }) => { f.group.visible = show(id); }); fb.visible = id === 'b_brain'; gauges.visible = cells.visible = id === 'b_water'; sweat.visible = id === 'b_water'; };
  env.onEnterVp('b_whole');
  env.updaters.push((dt, t) => {
    flows.forEach(({ f }) => { if (f.group.visible) f.update(dt); });
    if (sweat.visible) {
      sweatP.forEach((s, i) => {
        s.ph = (s.ph + dt * 0.12) % 1; const y = s.y - s.ph * 0.8, r = radAt(y) + 0.04;
        P.set(Math.sin(s.a) * r, y, Math.cos(s.a) * r * 0.62 + 0.02); const k = 0.5 + Math.sin(s.ph * Math.PI) * 0.6;
        S.setScalar(k); M.compose(P, Q, S); sweat.setMatrixAt(i, M);
      });
      sweat.instanceMatrix.needsUpdate = true; S.setScalar(1);
    }
    lungs.scale.setScalar(1 + 0.04 * Math.sin(t * 1.4));
    heart.scale.setScalar(1 + 0.05 * Math.max(0, Math.sin(t * 7)));
    if (gauges.userData.valve) gauges.userData.valve.rotation.z = t;
    urine.scale.y = 0.55 + 0.05 * Math.sin(t * 0.3);
  });

  env.anchors = {
    kidneys: V(1.05, 1.15, -0.6), bladder: V(0.55, -3.3, 0.5), liver: V(-0.9, 2.45, 0.7), lungs: V(1.25, 4.3, 0.4), skin: V(2.0, 1.2, 1.0),
    nocontrol: V(4.6, 4.9, 0), cell: V(-4.7, 4.75, 0.2), rartery: V(0.62, 0.62, -0.95), hypo: V(0, 7.38, 0.32), pit: V(0.15, 6.85, 0.45),
    feedback: V(-3.6, 9.15, 0.2), urethra: V(0.12, -4.75, 0.45)
  };
  env.vps = {
    b_whole: vp([0.4, 1.5, 15], [0, 1.2, 0]),
    b_liver: vp([-3.2, 2.6, 6.2], [-0.6, 1.6, 0]),
    b_water: vp([0, 3.6, 13.5], [0, 3.6, 0]),
    b_kidneys: vp([2.4, 1.6, -5.6], [0, 0.4, -0.75]),
    b_brain: vp([-1.6, 7.6, 6.2], [-1.4, 7.2, 0]),
    b_urine: vp([2.2, -2.6, 5.6], [0, -3.4, 0.2])
  };
  return env;
}
