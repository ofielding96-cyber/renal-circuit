import * as THREE from 'three';
import { makeEnv, vp, clampBox } from '../envkit.js';
import { bioMat, membraneMat } from '../materials.js';
import { V, rng, blobGeo } from '../parts.js';
import { floorTexture, wallTexture, signTexture } from '../textures.js';
import { curve, tubeMesh, flowAlong, organMat, vesselMat } from '../renalkit.js';

// A fictional kidney treatment clinic (room scale: 1 unit = 1 m, eye height 1.6 m). Representative models.
// Left: a patient receiving haemodialysis (blood from an arm vein → pump → dialyser → back to the vein; dialysis fluid flows
// through the dialyser the other way). Right: a teaching model of a kidney transplant (donor kidney low in the abdomen,
// joined to nearby blood vessels and the bladder; the patient's own kidneys usually stay in place) and a comparison board.
const W = 6, D = 4.5, HGT = 3;

export function boardTexture(title, lines, w = 1024, hgt = 640) {
  const c = document.createElement('canvas'); c.width = w; c.height = hgt; const x = c.getContext('2d');
  x.fillStyle = '#0d1824'; x.fillRect(0, 0, w, hgt); x.fillStyle = '#4fd1c5'; x.fillRect(0, 0, w, 10);
  x.fillStyle = '#eef3f7'; x.font = 'bold 46px "Segoe UI", Arial, sans-serif'; x.fillText(title, 30, 66);
  let y = 120;
  lines.forEach(([col, text, colour]) => { x.fillStyle = colour || '#d6e2ec'; x.font = (text.startsWith('#') ? 'bold 34px' : '28px') + ' "Segoe UI", Arial, sans-serif'; x.fillText(text.replace(/^#/, ''), 30 + col * (w / 2), y); if (col === 1 || text.startsWith('#')) y += text.startsWith('#') ? 46 : 38; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildClinic(ctx) {
  const { q, low } = ctx, rand = rng(3);
  const env = makeEnv('clinic', { walk: true, unitUm: null, fog: { color: 0x0e1822, density: 0.02 } });
  env.bounds = (p) => clampBox(p, V(-W + 0.4, 1.0, -D + 0.4), V(W - 0.4, 2.4, D - 0.4));
  const G = env.group;
  G.add(new THREE.HemisphereLight(0xeef6ff, 0x6a7078, 1.5));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.3); sun.position.set(-4, 8, 6); G.add(sun);
  const ft = floorTexture(q >= 1 ? 512 : 256); ft.repeat.set(W, D);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.8, color: 0xd8e4ea })); floor.rotation.x = -Math.PI / 2; floor.userData.noPick = true; G.add(floor);
  const wt = wallTexture(); wt.repeat.set(4, 1);
  const wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.9, color: 0xdfe9ee, emissive: 0x3a4652, emissiveIntensity: 0.45 });
  [[0, HGT / 2, -D, 0, W * 2], [0, HGT / 2, D, Math.PI, W * 2], [-W, HGT / 2, 0, Math.PI / 2, D * 2], [W, HGT / 2, 0, -Math.PI / 2, D * 2]].forEach(([x, y, z, r, w]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, HGT), wm); m.position.set(x, y, z); m.rotation.y = r; m.userData.noPick = true; G.add(m); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.95), new THREE.MeshBasicMaterial({ map: signTexture('Kidney treatment clinic', 'Fictional clinic · teaching models'), toneMapped: false })); sign.position.set(0, 2.45, -D + 0.02); G.add(sign);

  // ---------------- patient in a reclining chair (dialysis)
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x3a6a8a, roughness: 0.6 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.15, 1.1), chairMat); seat.position.set(-2.4, 0.55, -1.6); G.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.15), chairMat); back.position.set(-2.4, 0.95, -2.2); back.rotation.x = -0.45; G.add(back);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.6), new THREE.MeshStandardMaterial({ color: 0x5a6670 })); legs.position.set(-2.4, 0.25, -1.6); G.add(legs);
  [seat, back, legs].forEach(m => { m.userData.pick = 'reclining dialysis chair'; });
  const skin = bioMat({ color: 0xd8a888, roughness: 0.7, key: 'pskin' }), cloth = new THREE.MeshStandardMaterial({ color: 0x6a8aa8, roughness: 0.8 });
  const patient = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.45, 6, 12), cloth); torso.position.set(0, 0.95, -2.0); torso.rotation.x = -0.45;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), skin); head.position.set(0, 1.38, -2.22);
  const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.45, 4, 10), cloth); thigh.rotation.x = Math.PI / 2; thigh.position.set(-0.1, 0.72, -1.55);
  const thigh2 = thigh.clone(); thigh2.position.x = 0.1;
  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.4, 4, 10), cloth); shin.position.set(-0.1, 0.5, -1.15); const shin2 = shin.clone(); shin2.position.x = 0.1;
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.5, 4, 10), skin); armR.rotation.x = Math.PI / 2 - 0.2; armR.position.set(0.32, 0.8, -1.75); // arm on the armrest, towards the machine
  const armL = armR.clone(); armL.position.x = -0.32;
  patient.add(torso, head, thigh, thigh2, shin, shin2, armR, armL); patient.position.x = -2.4; patient.traverse(o => { if (o.isMesh) o.userData.pick = 'patient with kidney failure'; });
  G.add(patient);
  const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.6), chairMat); armrest.position.set(-2.08, 0.73, -1.75); G.add(armrest);
  // ---------------- dialysis machine
  const mach = new THREE.Group(); mach.position.set(-1.2, 0, -2.4); G.add(mach);
  // V1.1: a rounded housing on a wheeled base, a tilted screen unit on top, a darker front panel and an IV pole with fluid bags
  const rr = (w, h, r) => { const sh = new THREE.Shape(), x = -w / 2, y = -h / 2; sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h); sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y); return sh; };
  const mShell = new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.42 }), trim = new THREE.MeshStandardMaterial({ color: 0x5a7a90, roughness: 0.5 }), dark = new THREE.MeshStandardMaterial({ color: 0x2a3640, roughness: 0.6 });
  const bodyG = new THREE.ExtrudeGeometry(rr(0.6, 1.05, 0.08), { depth: 0.48, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 8 }); bodyG.translate(0, 0, -0.24);
  const body = new THREE.Mesh(bodyG, mShell); body.position.y = 0.66; mach.add(body);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.6), trim); base.position.y = 0.1; mach.add(base);
  [[-0.29, -0.24], [0.29, -0.24], [-0.29, 0.24], [0.29, 0.24]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14), dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.045, z); mach.add(w); });
  const panel = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(0.5, 0.62, 0.04), { depth: 0.01, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xd2dce4, roughness: 0.5 })); panel.position.set(0, 0.8, 0.262); mach.add(panel);
  const mHead = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(0.56, 0.36, 0.05), { depth: 0.08, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), dark); mHead.position.set(0, 1.42, 0.02); mHead.rotation.x = -0.25; mach.add(mHead);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.3), new THREE.MeshBasicMaterial({ map: signTexture('Dialysis', 'Session 2 h 10 min · 4 h', '', 512, 320), toneMapped: false })); screen.position.set(0, 0, 0.1); mHead.add(screen);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), trim); neck.position.set(0, 1.25, 0); mach.add(neck);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0xb0bac2, metalness: 0.6, roughness: 0.3 })); pole.position.set(-0.3, 1.55, -0.2); mach.add(pole);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.012), pole.material); hook.position.set(-0.3, 1.98, -0.2); mach.add(hook);
  [-0.4, -0.2].forEach(x => { const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 4, 10), new THREE.MeshStandardMaterial({ color: 0xd8eef8, transparent: true, opacity: 0.7, roughness: 0.2 })); bag.scale.z = 0.5; bag.position.set(x, 1.85, -0.2); mach.add(bag); });
  [[-0.18, 0.58], [-0.06, 0.58], [0.06, 0.58]].forEach(([x, y], i) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12), new THREE.MeshStandardMaterial({ color: [0x40a060, 0xd0a030, 0xc04040][i], roughness: 0.4 })); k.rotation.x = Math.PI / 2; k.position.set(x, y, 0.275); mach.add(k); });
  const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0x8a96a0, metalness: 0.4, roughness: 0.4 })); pump.rotation.x = Math.PI / 2; pump.position.set(-0.13, 0.88, 0.29); mach.add(pump);
  const rollers = new THREE.Group(); for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0x404850 })); r.rotation.x = Math.PI / 2; r.position.set(Math.cos(i * Math.PI) * 0.06, Math.sin(i * Math.PI) * 0.06, 0); rollers.add(r); }
  rollers.position.copy(pump.position).add(V(0, 0, 0.02)); mach.add(rollers);
  const dia = new THREE.Group(); dia.position.set(0.36, 0.85, 0.12); mach.add(dia);
  const cart = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.4, side: THREE.DoubleSide })); dia.add(cart);
  for (let i = 0; i < 24; i++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.32, 4), new THREE.MeshStandardMaterial({ color: 0xc84040 })); const a = i * 2.4, r = 0.035 * Math.sqrt((i + 1) / 24); f.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); dia.add(f); }
  [0.19, -0.19].forEach(y => { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 20), new THREE.MeshStandardMaterial({ color: 0xc84040 })); cap.position.y = y; dia.add(cap); });
  mach.traverse(o => { if (o.isMesh) o.userData.pick = 'dialysis machine'; }); dia.traverse(o => { if (o.isMesh) o.userData.pick = 'dialyser (artificial kidney)'; });
  const bags = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.12), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.6 })); bags.position.set(-1.65, 0.25, -2.2); bags.userData.pick = 'fresh dialysis fluid'; G.add(bags);
  // lines: blood out of the arm → pump → dialyser (bottom) → out of the top → back to the arm; fluid opposite way
  const wp = (o) => mach.localToWorld(o.clone());
  mach.updateMatrixWorld(true);
  const armP = V(-2.08, 0.82, -1.55);
  const bloodOut = curve([armP, V(-1.85, 0.95, -1.75), wp(V(-0.13, 0.98, 0.32)), wp(V(0.1, 0.75, 0.35)), wp(V(0.36, 0.63, 0.12))]);
  const bloodBack = curve([wp(V(0.36, 1.07, 0.12)), wp(V(0.2, 1.2, 0.36)), V(-1.75, 1.0, -1.7), V(-2.06, 0.82, -1.42)]);
  const fluidIn = curve([V(-1.65, 0.42, -2.2), wp(V(0.36, 0.95, -0.1)), wp(V(0.42, 1.02, 0.12))]);
  const fluidOut = curve([wp(V(0.42, 0.68, 0.12)), wp(V(0.32, 0.3, 0.1)), V(-1.4, 0.05, -2.6)]);
  const rMat = vesselMat(0xc02a2a, { key: 'bline' }), bMat = new THREE.MeshStandardMaterial({ color: 0x9fd6ff, transparent: true, opacity: 0.7 });
  [[bloodOut, rMat, 'blood line (to the dialyser)'], [bloodBack, rMat, 'blood line (back to the patient)'], [fluidIn, bMat, 'fresh dialysis fluid line'], [fluidOut, bMat, 'used dialysis fluid line']].forEach(([c, m, n]) => { const t = tubeMesh(c, 0.012, m, 40, 6); t.userData.pick = n; G.add(t); });
  const flows = [flowAlong(bloodOut, { types: [{ id: 'rbc', n: 18, size: 0.02 }], radius: 0.005, speed: 0.25, rand }), flowAlong(bloodBack, { types: [{ id: 'rbc', n: 18, size: 0.02 }], radius: 0.005, speed: 0.25, rand }),
    flowAlong(fluidIn, { types: [{ id: 'water', n: 12, size: 0.03 }], radius: 0.004, speed: 0.2, rand }), flowAlong(fluidOut, { types: [{ id: 'urea', n: 12, size: 0.03 }], radius: 0.004, speed: 0.2, rand })];
  flows.forEach(f => G.add(f.group));
  const mlab = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.28), new THREE.MeshBasicMaterial({ map: signTexture('Haemodialysis', '≈ 4 hours, 3 times a week'), toneMapped: false })); mlab.position.set(-1.6, 1.9, -D + 0.03); G.add(mlab);

  // ---------------- transplant teaching model
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.9, 32), new THREE.MeshStandardMaterial({ color: 0x223244 })); plinth.position.set(2.6, 0.45, -1.8); plinth.userData.noPick = true; G.add(plinth);
  const tm = new THREE.Group(); tm.position.set(2.6, 1.32, -1.8); tm.scale.setScalar(0.28); G.add(tm);
  const shell = new THREE.Mesh(new THREE.CapsuleGeometry(1.25, 1.6, 8, 20), membraneMat(0xf0c8a8, 0.15, 0.5, { key: 'tshell' })); shell.scale.set(1, 1, 0.62); shell.userData.pick = 'teaching model of the abdomen'; tm.add(shell);
  const failed = bioMat({ color: 0x7a6a6a, roughness: 0.8, key: 'failedk' }), healthy = organMat(0xa83a3e, { key: 'donork' });
  [-0.75, 0.75].forEach((x, i) => { const k = new THREE.Mesh(blobGeo(0.42, { seg: 24, amp: 0.05, seed: i, sx: 0.6, sy: 1, sz: 0.45 }), failed); k.position.set(x, 0.75, -0.45); k.scale.setScalar(0.85); k.userData.pick = 'patient’s own (failed) kidney – usually left in place'; tm.add(k); });
  const donor = new THREE.Mesh(blobGeo(0.42, { seg: 32, amp: 0.05, seed: 9, sx: 0.6, sy: 1, sz: 0.45 }), healthy); donor.position.set(-0.75, -0.75, 0.25); donor.rotation.z = 0.5; donor.userData.pick = 'donor kidney'; tm.add(donor);
  const tBlad = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), bioMat({ color: 0xe8c890, opacity: 0.75, key: 'tblad' })); tBlad.position.set(0, -1.35, 0.3); tBlad.userData.pick = 'bladder'; tm.add(tBlad);
  const iliac = [curve([[0.1, 0.6, -0.5], [-0.3, -0.3, -0.2], [-0.95, -1.4, 0]]), curve([[-0.1, 0.6, -0.4], [-0.45, -0.25, -0.05], [-1.1, -1.35, 0.15]])];
  tm.add(Object.assign(tubeMesh(iliac[0], 0.07, vesselMat(0xc22a2a, { key: 'il1' }), 20, 8), { userData: { pick: 'artery joined to the donor kidney' } }));
  tm.add(Object.assign(tubeMesh(iliac[1], 0.08, vesselMat(0x3a4fb0, { key: 'il2' }), 20, 8), { userData: { pick: 'vein joined to the donor kidney' } }));
  tm.add(Object.assign(tubeMesh(curve([[-0.55, -0.95, 0.3], [-0.35, -1.25, 0.35], [-0.15, -1.32, 0.32]]), 0.04, bioMat({ color: 0xf0e0a0, key: 'tur' }), 12, 6), { userData: { pick: 'donor ureter joined to the bladder' } }));
  const tlab = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.28), new THREE.MeshBasicMaterial({ map: signTexture('Kidney transplant', 'Teaching model · not to scale'), toneMapped: false })); tlab.position.set(2.6, 0.75, -1.22); tlab.rotation.x = -0.4; G.add(tlab);
  // comparison board on the right wall
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.62), new THREE.MeshBasicMaterial({ map: boardTexture('Dialysis or transplant?', [
    [0, '#Dialysis', '#9fd6ff'], [0, '+ no donor needed; started quickly'], [1, ''], [0, '+ no rejection, no immunosuppressants'], [1, ''], [0, '− 3–4 h sessions, ~3 times a week'], [1, ''], [0, '− strict diet and fluid limits'], [1, ''], [0, '− expensive over many years; only a temporary relief'], [1, ''],
    [0, '#Transplant', '#f2c94c'], [0, '+ freedom from dialysis; near-normal life'], [1, ''], [0, '+ cheaper in the long term'], [1, ''], [0, '− needs a matched donor (waiting lists)'], [1, ''], [0, '− surgery risks; possible rejection'], [1, ''], [0, '− immunosuppressant drugs for life'], [1, '']
  ]), toneMapped: false }));
  board.position.set(W - 0.03, 1.55, -1.5); board.rotation.y = -Math.PI / 2; board.userData.pick = 'comparison board'; G.add(board);

  env.updaters.push((dt, t) => { flows.forEach(f => f.update(dt)); rollers.rotation.z -= dt * 4; });
  env.anchors = { patient: V(-2.4, 1.6, -2.0), machine: V(-1.33, 0.9, -2.08), donor: V(2.6 - 0.75 * 0.28, 1.32 - 0.75 * 0.28 + 0.12, -1.8 + 0.12), compare: V(W - 0.1, 2.25, -1.5) };
  env.vps = {
    c_room: vp([0.5, 1.6, 3.6], [0, 1.1, -1.8]),
    c_machine: vp([-0.6, 1.45, -0.8], [-1.3, 0.95, -2.3]),
    c_transplant: vp([2.0, 1.6, 0.4], [3.6, 1.3, -1.7])
  };
  env.hsRange = 8;
  return env;
}
