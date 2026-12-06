import * as THREE from 'three';
import { makeEnv, vp, addLights, cytosol } from '../envkit.js';
import { V, rng, mitochondrion } from '../parts.js';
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
const ammonia = () => molecule([['N', 0, 0, 0], ['H', 0.95, -0.35, 0], ['H', -0.48, -0.35, 0.82], ['H', -0.48, -0.35, -0.82]], [[0, 1], [0, 2], [0, 3]], 'ammonia (NH₃)');
const urea = () => molecule([['C', 0, 0, 0], ['O', 0, 1.25, 0], ['N', 1.1, -0.65, 0], ['N', -1.1, -0.65, 0], ['H', 2.0, -0.2, 0], ['H', 1.1, -1.65, 0], ['H', -2.0, -0.2, 0], ['H', -1.1, -1.65, 0]],
  [[0, 1, 2], [0, 2], [0, 3], [2, 4], [2, 5], [3, 6], [3, 7]], 'urea');
const co2 = () => molecule([['C', 0, 0, 0], ['O', 1.2, 0, 0], ['O', -1.2, 0, 0]], [[0, 1, 2], [0, 2, 2]], 'carbon dioxide');

export function buildMolecules(ctx) {
  const { q, glow, low } = ctx, rand = rng(77);
  const env = makeEnv('molecules', { unitUm: null, radius: 60, fog: { color: 0x241a16, density: 0.018 } });
  const G = env.group;
  addLights(G, { sky: 0xfff0e0, ground: 0x302018, hemi: 1.3, key: 1.5 });
  // liver cell cytoplasm: crowded, with mitochondria in the background
  const cyto = cytosol(Math.round(700 * q + 200), () => V((rand() - 0.5) * 70, (rand() - 0.5) * 40, (rand() - 0.5) * 70), 0xffd8b0, 0.22, 0.3, glow, { fade: [2, 6] });
  cyto.userData.noPick = true; G.add(cyto);
  for (let i = 0; i < (low ? 3 : 7); i++) { const m = mitochondrion(5, 1.4, i + 2, { detail: !low }); m.position.set((rand() - 0.5) * 50, (rand() - 0.5) * 20, -20 - rand() * 20); m.rotation.set(rand() * 3, rand() * 3, 0); G.add(m); }

  // ----- deamination scene (origin)
  // generic amino acid: H₂N–CH(R)–COOH. R = side chain (green blob, varies between amino acids)
  const aa = new THREE.Group(); G.add(aa);
  const core = molecule([['C', 0, 0, 0], ['H', 0, -1.0, 0.5], ['R', 0, 1.25, 0], ['C', 1.35, -0.2, 0], ['O', 2.1, 0.7, 0], ['O', 1.8, -1.35, 0], ['H', 2.75, -1.45, 0]],
    [[0, 1], [0, 2], [0, 3], [3, 4, 2], [3, 5], [5, 6]], 'amino acid');
  aa.add(core);
  const amino = molecule([['N', -1.4, -0.25, 0], ['H', -2.2, 0.35, 0], ['H', -1.75, -1.15, 0.35]], [[0, 1], [0, 2]], 'amino group (–NH₂)');
  const aBond = bond(V(0, 0, 0), V(-1.4, -0.25, 0)); aBond.traverse(o => { if (o.isMesh) o.userData.pick = 'amino acid'; });
  aa.add(amino, aBond);
  const extraH = atom('H', V(-1.3, -1.6, -0.9)); extraH.userData.pick = 'hydrogen'; G.add(extraH);
  const lab = (t, p, s = 0.55) => { const l = labelSprite(t, { scale: s }); l.position.copy(p); G.add(l); return l; };
  lab('Excess amino acid', V(0.5, 2.6, 0)); const nh2L = lab('amino group (contains nitrogen)', V(-2.6, 1.0, 0), 0.45);
  const nh3L = lab('Ammonia (NH₃) – toxic', V(-6, 1.6, 0)); nh3L.visible = false;
  const restL = lab('Rest of the molecule: respired for energy, or converted to glucose / fat', V(1.6, -2.6, 0), 0.38);

  // ----- urea scene (z = −30)
  const UZ = -30;
  const u = urea(); u.position.set(0, 0, UZ); u.scale.setScalar(1.4); G.add(u);
  const inA = ammonia(), inB = ammonia(), inC = co2(); [inA, inB, inC].forEach(m => G.add(m));
  lab('Urea, CO(NH₂)₂', V(0, 3, UZ), 0.6);
  const eqL = lab('2 NH₃ + CO₂  →  urea + water   (in the liver)', V(0, -3.5, UZ), 0.5);
  const startA = V(-7, 2, UZ), startB = V(7, 2, UZ), startC = V(0, -6, UZ + 2);

  env.params = { phase: 0 };
  env.updaters.push((dt, t) => {
    // deamination cycle (10 s)
    const c = (t % 10) / 10;
    aa.rotation.y = Math.sin(t * 0.3) * 0.4;
    if (c < 0.3) { amino.position.set(0, 0, 0); aBond.visible = true; extraH.visible = false; nh3L.visible = false; nh2L.visible = true; }
    else if (c < 0.6) { const k = (c - 0.3) / 0.3; aBond.visible = false; amino.position.set(-4 * k, 0.4 * k, 0); extraH.visible = k > 0.5; extraH.position.set(-1.3 - 4 * k, -1.6 + 0.4 * k, -0.9); nh2L.visible = false; }
    else { amino.position.set(-4, 0.4, 0); extraH.visible = true; extraH.position.set(-5.3, -1.2, -0.9); nh3L.visible = true; }
    restL.visible = c > 0.6;
    // urea assembly cycle (8 s)
    const k = Math.min(1, ((t % 8) / 8) / 0.6);
    const e = k * k * (3 - 2 * k);
    inA.position.lerpVectors(startA, V(-1.5, -0.6, UZ), e); inB.position.lerpVectors(startB, V(1.5, -0.6, UZ), e); inC.position.lerpVectors(startC, V(0, 0.3, UZ), e);
    // reactants approach, then are replaced by the product (never shown overlapping, so the picture is never a wrong molecule)
    [inA, inB, inC].forEach(m => { m.visible = k < 0.8; m.rotation.y = t; });
    u.visible = k >= 0.8; u.scale.setScalar(1.4 * Math.min(1, 0.4 + (k - 0.8) * 3)); u.rotation.y = t * 0.4;
    eqL.visible = true;
  });
  env.anchors = { amino: V(-1.6, 0.9, 0.4), ammonia: V(-5.2, 0.9, 0.4), urea: V(0.8, 1.9, UZ + 0.5) };
  env.vps = { m_deam: vp([-1.2, 0.8, 10], [-1.4, 0, 0]), m_urea: vp([2, 1.5, UZ + 11], [0, 0, UZ]) };
  return env;
}
