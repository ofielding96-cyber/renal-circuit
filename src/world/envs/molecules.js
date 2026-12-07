import * as THREE from 'three';
import { makeEnv, vp, addLights, cytosol } from '../envkit.js';
import { V, rng } from '../parts.js';
import { labelSprite } from '../renalkit.js';

// Inside a liver cell, molecular scale. Illustrative molecular animation (ball-and-stick, hugely enlarged; HT content).
// Deamination: the amino (–NH₂) group is removed from an excess amino acid and becomes ammonia (NH₃).
// Ammonia is toxic and is converted to urea, CO(NH₂)₂ (in reality by the ornithine cycle – beyond GCSE).
const EL = { C: [0x3a3a3a, 0.55], N: [0x3a6ae8, 0.52], O: [0xe03a3a, 0.5], H: [0xf2f2f2, 0.32], R: [0x6fbf6f, 0.75] };
const atomMat = {}; const mat = (e) => atomMat[e] || (atomMat[e] = new THREE.MeshStandardMaterial({ color: EL[e][0], roughness: 0.35, metalness: 0.05 }));
const bondMat = new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.5 });

function atom(e, p, seg = 20) { const m = new THREE.Mesh(new THREE.SphereGeometry(EL[e][1], seg, Math.round(seg * 0.7)), mat(e)); m.position.copy(p); m.userData.el = e; return m; }
function bond(a, b, order = 1) {
  const g = new THREE.Group();
  for (let k = 0; k < order; k++) {
    const d = b.clone().sub(a), L = d.length();
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, L, 10), bondMat);
    c.position.copy(a).add(b).multiplyScalar(0.5);
    c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    if (order > 1) { const off = V(0, 0, 1).cross(d).normalize().multiplyScalar((k - (order - 1) / 2) * 0.22); c.position.add(off); }
    g.add(c);
  }
  return g;
}
/** build a group from atoms [[el, x,y,z]] and bonds [[i,j,order]] */
function molecule(atoms, bonds, pick) {
  const g = new THREE.Group(), P = atoms.map(a => V(a[1], a[2], a[3]));
  atoms.forEach((a, i) => g.add(atom(a[0], P[i])));
  bonds.forEach(([i, j, o = 1]) => g.add(bond(P[i], P[j], o)));
  g.traverse(o => { if (o.isMesh) o.userData.pick = pick; });
  return g;
}
// NH₃: trigonal pyramidal, three N–H single bonds, H–N–H ≈ 107° (r = 0.94, drop 0.38 gives 106.8°)
const NH3_H = [[0.94, -0.38, 0], [-0.47, -0.38, 0.814], [-0.47, -0.38, -0.814]];
const ammonia = () => molecule([['N', 0, 0, 0], ...NH3_H.map(h => ['H', ...h])], [[0, 1], [0, 2], [0, 3]], 'ammonia (NH₃)');
// H₂O: bent, H–O–H ≈ 104.5°
const water = () => molecule([['O', 0, 0, 0], ['H', 0.76, -0.59, 0], ['H', -0.76, -0.59, 0]], [[0, 1], [0, 2]], 'water (H₂O)');
const urea = () => molecule([['C', 0, 0, 0], ['O', 0, 1.25, 0], ['N', 1.1, -0.65, 0], ['N', -1.1, -0.65, 0], ['H', 2.0, -0.2, 0], ['H', 1.1, -1.65, 0], ['H', -2.0, -0.2, 0], ['H', -1.1, -1.65, 0]],
  [[0, 1, 2], [0, 2], [0, 3], [2, 4], [2, 5], [3, 6], [3, 7]], 'urea');
const co2 = () => molecule([['C', 0, 0, 0], ['O', 1.2, 0, 0], ['O', -1.2, 0, 0]], [[0, 1, 2], [0, 2, 2]], 'carbon dioxide');
/** molecule factories, exported for the regression tests (geometry, bonding, atom conservation) */
export const MOLS = { ammonia, water, urea, co2 };

export function buildMolecules(ctx) {
  const { q, glow, low } = ctx, rand = rng(77);
  const env = makeEnv('molecules', { unitUm: null, radius: 60, fog: { color: 0x241a16, density: 0.03 } });
  const G = env.group;
  addLights(G, { sky: 0xfff0e0, ground: 0x302018, hemi: 1.3, key: 1.5 });
  // liver cell cytoplasm as a faint haze only. V1.2: no mitochondria here – a mitochondrion is thousands of times larger
  // than these molecules, so showing both at a similar size misrepresented scale.
  const cyto = cytosol(Math.round(500 * q + 150), () => V((rand() - 0.5) * 70, (rand() - 0.5) * 40, (rand() - 0.5) * 70), 0xffd8b0, 0.16, 0.3, glow, { fade: [2, 6] });
  cyto.userData.noPick = true; G.add(cyto);
  const lab = (t, p, o = {}, grp = G) => { const l = labelSprite(t, o); l.position.copy(p); grp.add(l); return l; };

  // atom colour legend (shared by both scenes; screen-size labels)
  const legend = (grp, p, withR = true) => [['Carbon', '#3a3a3a'], ['Nitrogen', '#3a6ae8'], ['Oxygen', '#e03a3a'], ['Hydrogen', '#e8e8e8', '#202020'], ['R = side chain (a group of atoms)', '#4f9f4f']].slice(0, withR ? 5 : 4)
    .forEach(([t, bg, col = '#ffffff'], i) => { const l = labelSprite(t, { bg, color: col, px: 0.028 }); l.position.copy(p).add(V(0, -i * 0.5, 0)); l.center.set(0, 0.5); grp.add(l); });

  // ===================================================== deamination scene (origin)
  const D = new THREE.Group(); G.add(D);
  // generic amino acid: H₂N–CH(R)–COOH. R = side chain: a whole group of atoms that differs between amino acids,
  // drawn as one translucent green blob so it cannot be mistaken for a single atom
  const aa = new THREE.Group(); D.add(aa);
  const core = molecule([['C', 0, 0, 0], ['H', 0, -1.0, 0.5], ['C', 1.35, -0.2, 0], ['O', 2.1, 0.7, 0], ['O', 1.8, -1.35, 0], ['H', 2.75, -1.45, 0]],
    [[0, 1], [0, 2], [2, 3, 2], [2, 4], [4, 5]], 'amino acid');
  const rBlob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 3), new THREE.MeshStandardMaterial({ color: 0x4f9f4f, roughness: 0.6, transparent: true, opacity: 0.75 }));
  rBlob.scale.set(1.15, 0.9, 1); rBlob.position.set(0, 1.55, 0); rBlob.userData.pick = 'R group (side chain: varies between amino acids)';
  const rBond = bond(V(0, 0, 0), V(0, 0.75, 0)); rBond.traverse(o => { if (o.isMesh) o.userData.pick = 'amino acid'; });
  aa.add(core, rBlob, rBond);
  // amino group –NH₂ on the alpha carbon (its two H in the positions they keep in NH₃)
  const NP = V(-1.4, -0.25, 0);
  const amino = new THREE.Group(); amino.position.copy(NP); amino.rotation.x = 0.5; aa.add(amino); // tilted so both H show
  const nA = atom('N', V()), h1 = atom('H', V(...NH3_H[1])), h2 = atom('H', V(...NH3_H[2]));
  amino.add(nA, h1, h2, bond(V(), V(...NH3_H[1])), bond(V(), V(...NH3_H[2])));
  amino.traverse(o => { if (o.isMesh) o.userData.pick = 'amino group (–NH₂)'; });
  const aBond = bond(V(0, 0, 0), NP); aBond.traverse(o => { if (o.isMesh) o.userData.pick = 'amino acid'; });
  aa.add(aBond);
  // the third hydrogen arrives and BONDS to the nitrogen; the finished molecule is the standard NH₃ model
  const h3 = atom('H', V(...NH3_H[0])), h3Bond = bond(V(), V(...NH3_H[0])); h3.userData.pick = h3Bond.userData.pick = 'hydrogen';
  amino.add(h3, h3Bond);
  const nh3 = ammonia(); D.add(nh3);
  const deamLabels = new THREE.Group(); D.add(deamLabels);
  lab('Excess amino acid', V(0.6, 3.0, 0), {}, deamLabels);
  lab('R group (side chain)', V(1.9, 2.2, 0), { px: 0.03 }, deamLabels);
  const nh2L = lab('Amino group –NH₂ (contains nitrogen)', V(-3.3, -1.45, 0), { px: 0.03 }, deamLabels);
  const hL = lab('+ H (from the cell; simplified)', V(-6.6, -1.6, 0), { px: 0.03 }, deamLabels);
  const nh3L = lab('Ammonia NH₃ – toxic', V(-5.5, 1.7, 0), {}, deamLabels);
  const restL = lab('Rest of the amino acid: respired for energy, or converted to glucose / fat', V(1.4, -2.7, 0), { px: 0.03 }, deamLabels);
  lab('Simplified animation: the real reaction involves enzymes and carriers (Beyond GCSE)', V(-1.5, -3.6, 0), { px: 0.026, bg: 'rgba(40,30,20,0.85)' }, deamLabels);
  legend(deamLabels, V(3.3, 3.0, 0));

  // ===================================================== urea scene (z = −30): 2 NH₃ + CO₂ → CO(NH₂)₂ + H₂O
  const UZ = -30, U = new THREE.Group(); G.add(U);
  const u = urea(); u.position.set(1.6, 0.4, UZ); U.add(u);
  const w = water(); w.position.set(4.6, -0.6, UZ); U.add(w);
  const inA = ammonia(), inB = ammonia(), inC = co2(); [inA, inB, inC].forEach(m => U.add(m));
  const ureaL = new THREE.Group(); U.add(ureaL);
  lab('Simplified overall reaction (in the liver)', V(0, 4.4, UZ), {}, ureaL);
  lab('2 NH₃  +  CO₂   →   CO(NH₂)₂ (urea)  +  H₂O', V(0, 3.4, UZ), { px: 0.04 }, ureaL);
  const prodL = [lab('Urea', V(1.6, 2.0, UZ), { px: 0.03 }, ureaL), lab('Water', V(4.6, 0.7, UZ), { px: 0.03 }, ureaL)];
  const reactL = [lab('2 × ammonia', V(-4.8, -0.1, UZ), { px: 0.03 }, ureaL), lab('Carbon dioxide', V(-4.4, -2.4, UZ), { px: 0.03 }, ureaL)];
  lab('Atoms in = atoms out: 1 C · 2 O · 2 N · 6 H', V(0, -3.2, UZ), { px: 0.03 }, ureaL);
  lab('Really several enzyme steps (the urea cycle), using energy from ATP – Beyond GCSE', V(0, -4.0, UZ), { px: 0.026, bg: 'rgba(40,30,20,0.85)' }, ureaL);
  legend(ureaL, V(-6.6, 3.0, UZ), false);
  const startA = V(-6, 1.0, UZ), startB = V(-3.6, 1.2, UZ), startC = V(-4.6, -1.4, UZ), meet = V(-0.6, 0.2, UZ);

  // each scene is shown only at its own stop (no unrelated molecules, equations or labels in the background)
  env.onEnterVp = (id) => { D.visible = id !== 'm_urea'; U.visible = id !== 'm_deam'; };
  env.params = { phase: 0 };
  const P = V();
  env.updaters.push((dt, t) => {
    // deamination cycle (12 s): bonded → NH₂ leaves → an H joins and bonds → finished NH₃
    const c = (t % 12) / 12;
    aa.rotation.y = Math.sin(t * 0.3) * 0.35;
    if (c < 0.3) { amino.visible = true; amino.position.copy(NP); aBond.visible = true; h3.visible = h3Bond.visible = false; nh3.visible = false; nh2L.visible = true; hL.visible = false; nh3L.visible = false; restL.visible = false; }
    else if (c < 0.55) { const k = (c - 0.3) / 0.25, e = k * k * (3 - 2 * k); aBond.visible = false; amino.position.lerpVectors(NP, V(-4.6, 0.4, 0), e); nh2L.visible = false;
      h3.visible = true; h3Bond.visible = false; hL.visible = true; P.set(-6.6 + 1.6 * e, -1.2, 0); h3.position.copy(P).sub(amino.position); }
    else if (c < 0.65) { h3.position.set(...NH3_H[0]); h3Bond.visible = true; hL.visible = false; amino.position.set(-4.6, 0.4, 0); }
    else { amino.visible = false; nh3.visible = true; nh3.position.copy(D.worldToLocal(aa.localToWorld(V(-4.6, 0.4, 0)))); nh3.rotation.set(0.5, t * 0.5, 0); nh3L.visible = true; restL.visible = true; }
    // urea cycle display (9 s): reactants gather, then are REPLACED by both products together
    const k = Math.min(1, ((t % 9) / 9) / 0.55), e = k * k * (3 - 2 * k), done = (t % 9) / 9 > 0.6;
    inA.position.lerpVectors(startA, meet.clone().add(V(-1, 0.6, 0)), e); inB.position.lerpVectors(startB, meet.clone().add(V(1, 0.6, 0)), e); inC.position.lerpVectors(startC, meet.clone().add(V(0, -0.8, 0)), e);
    [inA, inB, inC].forEach(m => { m.visible = !done; m.rotation.y = t * 0.6; });
    reactL.forEach(l => { l.visible = !done; }); u.visible = w.visible = done; prodL.forEach(l => { l.visible = done; });
    u.rotation.y = t * 0.4; w.rotation.y = -t * 0.5;
  });
  env.anchors = { amino: V(-1.6, 0.9, 0.4), ammonia: V(-4.6, 1.1, 0.4), urea: V(-1.2, -1.9, UZ + 0.5) };
  env.vps = { m_deam: vp([-0.6, 0.2, 11.5], [-0.6, 0, 0]), m_urea: vp([0.4, 0.2, UZ + 12.5], [0.4, 0, UZ]) };
  return env;
}
