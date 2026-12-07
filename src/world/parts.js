import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { noise3, rng } from './noise.js';
import { bioMat, membraneMat } from './materials.js';

// Builders for cell structures. Shared by the immersive environments and the specimen inspector.
// Each builder returns a THREE.Group whose meshes carry userData.pick = structure id, so that
// pupils can click a structure to identify it (and field tasks can ask them to find one).

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const COL = {
  membrane: 0xe0a070, cytoplasmAnimal: 0xf2d6b0, nucleus: 0x6a4fa8, envelope: 0x8a6cc8, chromatin: 0x3c2770, nucleolus: 0x2a1d50,
  mito: 0xd4553c, mitoInner: 0xe88860, crista: 0xf3b08a, ribosome: 0x8a2c2c, er: 0x6aa6d8, golgi: 0xe8a640,
  wall: 0xc9d48a, plantMembrane: 0xe2b070, vacuole: 0x9fd6d0, chloro: 0x3f9a3a, granum: 0x1f5e22, starch: 0xf1f0e4,
  bactWall: 0xc8b26a, bactCyto: 0xb9c7d6, dna: 0xe8b04a, plasmid: 0x2fd0a0, capsule: 0xd8d0a0, flagellum: 0xb8b8b0,
  chromA: 0xc8456a, chromB: 0xe0a030, lysosome: 0x7a2a3a
};

/** sphere-ish geometry displaced with smooth noise so no two structures look machine-made */
export function blobGeo(r, { seg = 40, amp = 0.08, freq = 1.3, seed = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const g = new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.66)));
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const d = 1 + amp * noise3(n.x * freq + seed, n.y * freq + seed * 1.7, n.z * freq - seed);
    v.copy(n).multiplyScalar(r * d); v.x *= sx; v.y *= sy; v.z *= sz;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function tagPick(obj, id) { obj.traverse(o => { if (o.isMesh || o.isInstancedMesh) o.userData.pick = id; }); return obj; }

/** a meandering closed or open curve of points inside an ellipsoid */
export function walkInEllipsoid(rand, rx, ry, rz, n, step) {
  const pts = []; let p = V((rand() - 0.5) * rx, (rand() - 0.5) * ry, (rand() - 0.5) * rz);
  let dir = V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
  for (let i = 0; i < n; i++) {
    dir.add(V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.9)).normalize();
    const q = p.clone().addScaledVector(dir, step);
    const e = (q.x / rx) ** 2 + (q.y / ry) ** 2 + (q.z / rz) ** 2;
    if (e > 1) { dir.multiplyScalar(-1).add(p.clone().multiplyScalar(-0.5 / Math.max(rx, ry, rz))).normalize(); continue; }
    p = q; pts.push(p.clone());
  }
  return pts;
}

/** scatter instances of a geometry. sampler(i) returns a position */
export function scatter(geo, mat, count, sampler, rand, sMin = 0.8, sMax = 1.2, colors = null) {
  const m = new THREE.InstancedMesh(geo, mat, count);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const p = sampler(i);
    e.set(rand() * 6.28, rand() * 6.28, rand() * 6.28); q.setFromEuler(e);
    const k = sMin + (sMax - sMin) * rand(); s.set(k, k, k);
    M.compose(p, q, s); m.setMatrixAt(i, M);
    if (colors) m.setColorAt(i, new THREE.Color(colors[Math.floor(rand() * colors.length)]));
  }
  m.instanceMatrix.needsUpdate = true;
  return m;
}

export function randInSphere(rand, R, minR = 0) {
  for (let k = 0; k < 30; k++) { const v = V(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1); const l = v.length(); if (l <= 1 && l * R >= minR) return v.multiplyScalar(R); }
  return V(R * 0.5, 0, 0);
}

// ------------------------------------------------------------ organelles
// ---- mitochondrion: the inner membrane is ONE continuous surface whose folds (cristae) are infoldings of it,
// built by sweeping a folded 2D outline (top view) through the height of the organelle.
const _mitoCache = new Map();
/** closed outline (x along the length, z across) of the inner membrane, with n infoldings from alternating sides; units of rad */
function mitoOutline(A, B, n) {
  const a = A - B, pts = [], wf = Math.min(0.2 * B, (2 * a) / (n + 1) * 0.32), depth = B * 1.32, xs = [];
  for (let i = 0; i < n; i++) xs.push(-a + (i + 1) * (2 * a) / (n + 1));
  const finger = (x, sg) => { // a crista: in from the wall at z = sg·B, round tip, back out (sg = +1 top side, −1 bottom side)
    const zc = sg * (B - depth + wf / 2);
    pts.push(V(x - sg * wf / 2, 0, sg * B), V(x - sg * wf / 2, 0, zc));
    for (let k = 1; k < 6; k++) { const t = Math.PI * k / 6; pts.push(V(x - sg * Math.cos(t) * wf / 2, 0, zc - sg * Math.sin(t) * wf / 2)); }
    pts.push(V(x + sg * wf / 2, 0, zc), V(x + sg * wf / 2, 0, sg * B));
  };
  // top side (z = +B), left → right, folds hanging down at even i
  for (let i = 0; i < n; i++) { if (i % 2 === 0) { pts.push(V(xs[i] - wf * 1.6, 0, B)); finger(xs[i], 1); pts.push(V(xs[i] + wf * 1.6, 0, B)); } }
  for (let k = 0; k <= 8; k++) { const t = -Math.PI / 2 + Math.PI * k / 8; pts.push(V(a + Math.cos(t) * B, 0, -Math.sin(t) * B)); } // right cap
  // bottom side (z = −B), right → left, folds rising at odd i
  for (let i = n - 1; i >= 0; i--) { if (i % 2 === 1) { pts.push(V(xs[i] + wf * 1.6, 0, -B)); finger(xs[i], -1); pts.push(V(xs[i] - wf * 1.6, 0, -B)); } }
  for (let k = 0; k <= 8; k++) { const t = Math.PI / 2 + Math.PI * k / 8; pts.push(V(-a + Math.cos(t) * B, 0, -Math.sin(t) * B)); } // left cap
  return { pts, a };
}
/** sweep a closed outline through the height: cross-section shrinks like a capsule towards the top and bottom. th0..th1 ⊂ [0, π] (π/2 = equator) */
function sweepGeo(curve, a, ry, th0, th1, nu, nv) {
  const P = curve.getSpacedPoints(nu), pos = [], idx = [];
  for (let j = 0; j <= nv; j++) {
    const th = th0 + (th1 - th0) * j / nv, s = Math.sin(th), y = ry * Math.cos(th);
    for (let i = 0; i < nu; i++) { const p = P[i], ax = Math.abs(p.x); pos.push(Math.sign(p.x) * (Math.min(ax, a) + Math.max(0, ax - a) * s), y, p.z * s); }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const i2 = (i + 1) % nu, A = j * nu + i, B = j * nu + i2, C = (j + 1) * nu + i, D = (j + 1) * nu + i2; idx.push(A, C, B, B, C, D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/**
 * Mitochondrion along x (length len, radius rad). Translucent smooth OUTER membrane; opaque INNER membrane whose folds
 * (cristae) are continuous infoldings of it. cut = top half removed (as in a textbook cut model) so the folds are seen
 * in section, with a rim marking each of the two membranes. detail = false gives a simple capsule for tiny models.
 */
export function mitochondrion(len = 4, rad = 1, seed = 1, { cut = false, detail = true } = {}) {
  const g = new THREE.Group();
  const outerMat = membraneMat(COL.mito, cut ? 0.5 : 0.36, 0.45, { key: 'mito-o' + cut });
  if (!detail) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(rad, Math.max(0.01, len - 2 * rad), 4, 10), bioMat({ color: COL.mito, key: 'mito-s' })); m.rotation.z = Math.PI / 2; g.add(m); tagPick(g, 'mitochondrion'); g.userData.kind = 'mitochondrion'; return g; }
  const ratio = Math.max(2, Math.round(len / rad * 4) / 4), n = Math.max(3, Math.round(ratio * 1.9)), A = ratio / 2;
  const key = ratio + (cut ? 'c' : 'f');
  let geo = _mitoCache.get(key);
  if (!geo) {
    const B = 0.84, { pts, a } = mitoOutline(A * 0.94, B, n);
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    const nu = Math.round(60 + n * 26);
    const inner = sweepGeo(curve, a, 0.82, cut ? Math.PI / 2 : 0.02, Math.PI - 0.02, nu, cut ? 7 : 12);
    const oc = new THREE.CatmullRomCurve3(mitoOutline(A, 1, 0).pts, true, 'centripetal');
    const outer = sweepGeo(oc, A - 1, 1, cut ? Math.PI / 2 : 0.0, Math.PI, 72, cut ? 8 : 14);
    let rims = null;
    if (cut) { // the cut edges: a thin rim on each membrane makes the double membrane (and the intermembrane space) visible
      const ri = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve.getSpacedPoints(nu).slice(0, -1), true), nu * 2, 0.035, 4, true);
      const ro = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(oc.getSpacedPoints(72).slice(0, -1), true), 160, 0.045, 4, true);
      rims = { ri, ro };
    }
    geo = { inner, outer, rims };
    _mitoCache.set(key, geo);
  }
  const k = rad;
  const outer = new THREE.Mesh(geo.outer, outerMat); outer.scale.setScalar(k); outer.renderOrder = 2; g.add(outer);
  const inner = new THREE.Mesh(geo.inner, bioMat({ color: COL.mitoInner, side: THREE.DoubleSide, roughness: 0.55, rim: 0xffd2a0, rimStrength: 0.3, key: 'mito-i2' }));
  inner.scale.setScalar(k); inner.userData.part = 'inner membrane'; g.add(inner);
  if (geo.rims) {
    const ri = new THREE.Mesh(geo.rims.ri, bioMat({ color: 0xffc27a, roughness: 0.5, key: 'mito-ri' })); ri.scale.setScalar(k); g.add(ri);
    const ro = new THREE.Mesh(geo.rims.ro, bioMat({ color: 0xc2452e, roughness: 0.5, key: 'mito-ro' })); ro.scale.setScalar(k); g.add(ro);
    // matrix: a pale fill with a few granules (enrichment detail)
    const rand = rng(seed * 97 + 5), gm = bioMat({ color: 0xe8c890, roughness: 0.7, key: 'mito-gran' });
    for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), gm); s.position.set((rand() - 0.5) * (len / rad - 1.6), -0.25 - rand() * 0.3, (rand() - 0.5) * 0.9).multiplyScalar(k); g.add(s); }
  }
  tagPick(g, 'mitochondrion');
  inner.userData.pick = 'mitochondrion';
  g.userData.kind = 'mitochondrion';
  return g;
}

export function ribosomeGeo(r = 0.2) {
  const a = new THREE.IcosahedronGeometry(r, 1), b = new THREE.IcosahedronGeometry(r * 0.72, 1);
  b.translate(r * 0.55, r * 0.55, 0);
  return mergeGeometries([a, b]);
}

/** Nucleus with a double nuclear envelope with pores, loosely spread chromatin (DNA) and a nucleolus. cut = wedge removed so the inside is visible. */
export function nucleus(r = 6, { cut = true, seed = 3, q = 1 } = {}) {
  const g = new THREE.Group(), rand = rng(seed);
  const phiLen = cut ? Math.PI * 1.5 : Math.PI * 2;
  const env = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32, 0, phiLen), bioMat({ color: COL.envelope, side: THREE.DoubleSide, roughness: 0.65, mottle: 0.25, rim: 0xc9b6ff, rimStrength: 0.15, key: 'nenv' }));
  const env2 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.96, 48, 32, 0, phiLen), bioMat({ color: 0x5a3f92, side: THREE.DoubleSide, roughness: 0.7, key: 'nenv2' }));
  env.userData.label = 'Nuclear envelope';
  g.add(env, env2);
  // nuclear pores: small rings on the envelope
  const poreGeo = new THREE.TorusGeometry(r * 0.045, r * 0.016, 6, 12);
  const poreMat = bioMat({ color: 0xb8a4ec, roughness: 0.6, key: 'pore' });
  const pores = new THREE.InstancedMesh(poreGeo, poreMat, Math.round(90 * q));
  const M = new THREE.Matrix4(), qq = new THREE.Quaternion(), s = V(1, 1, 1);
  let k = 0;
  while (k < pores.count) {
    const n = V(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize();
    const sphAng = (Math.atan2(n.z, -n.x) + Math.PI * 2) % (Math.PI * 2);
    if (cut && sphAng > phiLen) continue;
    qq.setFromUnitVectors(V(0, 0, 1), n);
    M.compose(n.clone().multiplyScalar(r * 1.005), qq, s); pores.setMatrixAt(k++, M);
  }
  g.add(pores);
  tagPick(env, 'nucleus'); tagPick(env2, 'nucleus'); tagPick(pores, 'nucleus');
  // chromatin: DNA spread out as fine threads (not condensed chromosomes in a non-dividing cell)
  const chromMat = bioMat({ color: 0x4a2f86, roughness: 0.75, key: 'chromatin', rim: 0xb59cf0, rimStrength: 0.3 });
  // an irregular network of fine, loosely coiled threads (euchromatin), merged into one mesh …
  const strands = Math.round(18 * q + 6), tubes = [];
  for (let i = 0; i < strands; i++) {
    const pts = walkInEllipsoid(rand, r * 0.84, r * 0.84, r * 0.84, 46, r * 0.11);
    if (pts.length < 4) continue;
    tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, r * 0.011, 4, false));
  }
  const net = new THREE.Mesh(mergeGeometries(tubes), chromMat); net.userData.pick = 'chromatin'; g.add(net);
  // … with denser clumps lying against the inside of the envelope (heterochromatin)
  const het = [];
  for (let i = 0; i < Math.round(16 * q + 6); i++) {
    const n = V(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize();
    if (cut && (Math.atan2(n.z, -n.x) + Math.PI * 2) % (Math.PI * 2) > phiLen) continue;
    const b = blobGeo(r * (0.07 + rand() * 0.06), { seg: 10, amp: 0.35, seed: i + seed }); b.scale(1.6, 0.55, 1.3);
    b.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); b.translate(n.x * r * 0.88, n.y * r * 0.88, n.z * r * 0.88); het.push(b);
  }
  if (het.length) { const hm = new THREE.Mesh(mergeGeometries(het), chromMat); hm.userData.pick = 'chromatin'; g.add(hm); }
  const nl = new THREE.Mesh(blobGeo(r * 0.28, { seg: 24, amp: 0.15, seed }), bioMat({ color: COL.nucleolus, roughness: 0.8, key: 'nucleolus' }));
  nl.position.set(-r * 0.25, r * 0.1, r * 0.2); nl.userData.pick = 'nucleolus'; g.add(nl);
  // nucleoplasm haze
  const np = new THREE.Mesh(new THREE.SphereGeometry(r * 0.94, 32, 20, 0, phiLen), bioMat({ color: 0x8c74c4, opacity: 0.12, side: THREE.BackSide, key: 'nplasm' }));
  g.add(np);
  g.userData.kind = 'nucleus';
  return g;
}

/** Rough ER: stacked curved sheets studded with ribosomes (enrichment). Arranged as a partial shell around a centre. */
export function roughER(rIn, rand, { sheets = 4, arc = 2.2, height = 0.9, q = 1, ribGeo, ribMat } = {}) {
  const g = new THREE.Group();
  const mat = bioMat({ color: COL.er, side: THREE.DoubleSide, roughness: 0.6, opacity: 0.85, key: 'er', rimStrength: 0.18 });
  for (let i = 0; i < sheets; i++) {
    const rr = rIn + i * rIn * 0.13;
    const geo = new THREE.CylinderGeometry(rr, rr, rIn * height, 48, 6, true, 0, arc);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const w = 1 + 0.04 * Math.sin(y * 3 / rIn + i) + 0.03 * noise3(x * 0.4, y * 0.4, z * 0.4 + i); p.setXYZ(k, x * w, y, z * w); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.userData.pick = 'er'; g.add(m);
    if (ribGeo) {
      const n = Math.round(60 * q);
      const rib = scatter(ribGeo, ribMat, n, () => { const a = rand() * arc, y = (rand() - 0.5) * rIn * height; return V(Math.sin(a) * rr * 1.02, y, Math.cos(a) * rr * 1.02); }, rand, 0.8, 1.1);
      rib.userData.pick = 'ribosome'; g.add(rib);
    }
  }
  g.userData.kind = 'er';
  return g;
}

/** Golgi apparatus: stack of curved flattened sacs with budding vesicles (enrichment). */
export function golgi(size = 3, rand = rng(9)) {
  const g = new THREE.Group();
  const mat = bioMat({ color: COL.golgi, roughness: 0.6, key: 'golgi', rimStrength: 0.15 });
  for (let i = 0; i < 5; i++) {
    const w = size * (1 - Math.abs(i - 2) * 0.12);
    const geo = new THREE.SphereGeometry(w, 24, 8, 0, Math.PI * 2, 0.5, 0.45);
    geo.scale(1, 0.25, 0.55); geo.translate(0, i * size * 0.16 - w * 0.12, 0);
    const m = new THREE.Mesh(geo, mat); m.userData.pick = 'golgi'; g.add(m);
  }
  for (let i = 0; i < 10; i++) {
    const v = new THREE.Mesh(new THREE.SphereGeometry(size * (0.06 + 0.04 * rand()), 10, 8), mat);
    v.position.set((rand() - 0.5) * size * 2.2, size * (0.9 + rand() * 0.4) * (rand() < 0.5 ? 1 : -0.2), (rand() - 0.5) * size);
    v.userData.pick = 'vesicle'; g.add(v);
  }
  g.userData.kind = 'golgi';
  return g;
}

/** paint a geometry with one colour (vertex colours), or with `side` on faces whose normal is roughly horizontal */
function paint(geo, top, side = top) {
  const n = geo.attributes.normal, c = new Float32Array(n.count * 3), A = new THREE.Color(top), B = new THREE.Color(side);
  for (let i = 0; i < n.count; i++) { const col = Math.abs(n.getY(i)) > 0.7 ? A : B; c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}
/**
 * Chloroplast (long axis x, flattened in y): a double-membrane envelope around the stroma, containing grana – stacks of
 * separate flattened thylakoid discs (with gaps between them) – joined by thin stroma lamellae, plus a starch grain.
 * cut = top half of the envelope removed so the internal membranes can be seen (inspector and close-up views).
 */
export function chloroplast(len = 5, seed = 2, { detail = true, cut = false } = {}) {
  const g = new THREE.Group(), rand = rng(seed * 13 + 1);
  const R = len / 2, SY = 0.42, SZ = 0.62;
  const hemi = (r, seg = 36) => cut ? new THREE.SphereGeometry(r, seg, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2) : new THREE.SphereGeometry(r, seg, 20);
  const outer = new THREE.Mesh(hemi(R), membraneMat(0x4fa844, !detail ? 0.94 : cut ? 0.55 : 0.42, 0.5, { key: 'chl-o' + detail + cut }));
  outer.scale.set(1, SY, SZ); outer.renderOrder = 2; g.add(outer);
  if (detail) {
    const inner = new THREE.Mesh(hemi(R * 0.93), membraneMat(0xa8dc8c, 0.22, 0.35, { key: 'chl-i' + cut }));
    inner.scale.copy(outer.scale); inner.renderOrder = 1; g.add(inner);
    const stroma = new THREE.Mesh(hemi(R * 0.91, 24), bioMat({ color: 0xbfe3a6, opacity: cut ? 0.25 : 0.18, side: THREE.BackSide, depthWrite: false, key: 'stroma' + cut }));
    stroma.scale.copy(outer.scale); g.add(stroma);
    if (cut) { // two rims at the cut edge: the double membrane of the envelope
      [[R, 0x2f7d2c, 0.022], [R * 0.93, 0xd7f2c4, 0.016]].forEach(([r, c, t]) => {
        const pts = []; for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; pts.push(V(Math.cos(a) * r, 0, Math.sin(a) * r * SZ)); }
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 128, t * len, 5, true), bioMat({ color: c, roughness: 0.5, key: 'chl-rim' + c })));
      });
    }
    // grana: positions spread through the lens-shaped interior (minimum spacing so stacks never merge)
    const rg = 0.056 * len, dt = 0.012 * len, gap = 0.0105 * len, pitch = dt + gap;
    const halfH = (x, z) => R * SY * 0.86 * Math.sqrt(Math.max(0, 1 - (x / R) ** 2 - (z / (R * SZ)) ** 2));
    const grana = [];
    for (let k = 0; k < 600 && grana.length < 18; k++) {
      const x = (rand() * 2 - 1) * R * 0.78, z = (rand() * 2 - 1) * R * SZ * 0.72;
      const h = Math.min(halfH(x - Math.sign(x) * rg, z), halfH(x + Math.sign(x) * rg, z - Math.sign(z) * rg), halfH(x, z + Math.sign(z) * rg));
      const nD = Math.min(9, Math.floor((2 * h) / pitch));
      if (nD < 3 || grana.some(o => Math.hypot(o.x - x, o.z - z) < rg * 2.5)) continue;
      grana.push({ x, z, nD, y0: -(nD * pitch - gap) / 2 + (rand() - 0.5) * gap });
    }
    const geos = [], disc = new THREE.CylinderGeometry(rg, rg, dt, 18, 1);
    paint(disc, 0x2f7f30, 0x8fd36a);
    grana.forEach(G => { for (let d = 0; d < G.nD; d++) { const c = disc.clone(); c.translate(G.x, G.y0 + dt / 2 + d * pitch, G.z); geos.push(c); } });
    // stroma lamellae: thin sheets joining each granum to its nearest neighbours, at different heights
    grana.forEach((A, i) => {
      const near = grana.map((B, j) => ({ B, j, d: Math.hypot(A.x - B.x, A.z - B.z) })).filter(o => o.j > i).sort((a, b) => a.d - b.d).slice(0, 2);
      near.forEach(({ B }) => {
        const ya = A.y0 + dt / 2 + Math.floor(rand() * A.nD) * pitch, yb = B.y0 + dt / 2 + Math.floor(rand() * B.nD) * pitch;
        const p0 = V(A.x, ya, A.z), p1 = V(B.x, yb, B.z), d = p1.clone().sub(p0), L = d.length();
        const pl = new THREE.BoxGeometry(L, dt * 0.5, rg * 0.42); paint(pl, 0x7cc35a);
        pl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d.normalize())); pl.translate((A.x + B.x) / 2, (ya + yb) / 2, (A.z + B.z) / 2);
        geos.push(pl);
      });
    });
    const gr = new THREE.Mesh(mergeGeometries(geos.map(x => x.index ? x.toNonIndexed() : x)), bioMat({ vertexColors: true, roughness: 0.6, mottle: 0.1, key: 'granum-v' }));
    gr.userData.part = 'grana'; g.add(gr);
    g.userData.grana = grana.length; g.userData.discs = grana.reduce((a, G) => a + G.nD, 0);
    const st = new THREE.Mesh(blobGeo(len * 0.08, { seg: 16, amp: 0.2, seed }), bioMat({ color: COL.starch, roughness: 0.8, key: 'starch' }));
    st.scale.set(1.4, 0.7, 1); st.position.set(-R * 0.55, -R * SY * 0.35, R * SZ * 0.3); g.add(st);
  }
  tagPick(g, 'chloroplast');
  g.userData.kind = 'chloroplast';
  return g;
}

// ------------------------------------------------------------ chromosomes and DNA
/** one chromatid as a tube from (0,-l/2) to (0,l/2) with the centromere at fraction c along its length; bend = x offset of the arm ends */
function chromatidGeo(l, r, c, bend) {
  const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10, y = (t - 0.5) * l; const d = Math.abs(t - c); pts.push(V(bend * (d * 2.2) ** 1.4, y, 0)); }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 10, false);
  // round end caps
  const a = new THREE.SphereGeometry(r, 10, 8); a.translate(pts[0].x, pts[0].y, 0);
  const b = new THREE.SphereGeometry(r, 10, 8); b.translate(pts[10].x, pts[10].y, 0);
  return mergeGeometries([geo.toNonIndexed(), a.toNonIndexed(), b.toNonIndexed()]);
}

/**
 * A condensed chromosome. sister = true: two identical sister chromatids joined at the centromere
 * (the familiar X shape seen only after DNA replication, when the cell is dividing). sister = false: a single chromatid.
 */
export function chromosome({ l = 3, r = 0.28, c = 0.4, color = COL.chromA, sister = true } = {}) {
  const g = new THREE.Group();
  const mat = bioMat({ color, roughness: 0.6, mottle: 0.35, mottleScale: 4, key: 'chr' + color });
  const left = new THREE.Mesh(chromatidGeo(l, r, c, -r * 1.1), mat);
  left.position.x = -r * 0.85; g.add(left);
  if (sister) { const right = new THREE.Mesh(chromatidGeo(l, r, c, r * 1.1), mat); right.position.x = r * 0.85; g.add(right); }
  const cen = new THREE.Mesh(new THREE.SphereGeometry(r * 0.9, 12, 10), bioMat({ color: 0x3a2050, key: 'centromere' }));
  cen.position.set(0, (c - 0.5) * l, 0); cen.scale.set(sister ? 1.9 : 1, 0.7, 1); if (!sister) cen.position.x = -r * 0.85;
  g.add(cen);
  tagPick(g, 'chromosome');
  g.userData = { kind: 'chromosome', left, right: g.children[1] !== cen ? g.children[1] : null, cen, pick: 'chromosome' };
  return g;
}

/** Simplified DNA double helix along y: two sugar-phosphate backbones and base pairs (shape + colour + letter in labels). */
export function dnaHelix({ turns = 3, radius = 1, pitch = 3.4, q = 1 } = {}) {
  const g = new THREE.Group(), L = turns * pitch, n = Math.round(turns * 10);
  const strand = (off) => { const pts = []; for (let i = 0; i <= turns * 24; i++) { const t = i / (turns * 24), a = t * turns * Math.PI * 2 + off; pts.push(V(Math.cos(a) * radius, (t - 0.5) * L, Math.sin(a) * radius)); } return new THREE.CatmullRomCurve3(pts); };
  const bb = bioMat({ color: 0x4f8fd8, roughness: 0.55, key: 'dna-bb' }), bb2 = bioMat({ color: 0xd88a4f, roughness: 0.55, key: 'dna-bb2' });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(strand(0), turns * 48, radius * 0.12, 8), bb));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(strand(Math.PI * 0.8), turns * 48, radius * 0.12, 8), bb2));
  const cols = [0xe05050, 0x50b050, 0xe0c040, 0x5060e0], rand = rng(4);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, a = t * turns * Math.PI * 2, y = (t - 0.5) * L;
    const p1 = V(Math.cos(a) * radius, y, Math.sin(a) * radius), p2 = V(Math.cos(a + Math.PI * 0.8) * radius, y, Math.sin(a + Math.PI * 0.8) * radius);
    const k = Math.floor(rand() * 4), mid = p1.clone().lerp(p2, 0.5);
    [[p1, mid, cols[k]], [mid, p2, cols[k ^ 1]]].forEach(([a1, a2, c]) => {
      const len = a1.distanceTo(a2), cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.07, radius * 0.07, len, 6), bioMat({ color: c, roughness: 0.6, key: 'base' + c }));
      cyl.position.copy(a1).lerp(a2, 0.5); cyl.quaternion.setFromUnitVectors(V(0, 1, 0), a2.clone().sub(a1).normalize()); g.add(cyl);
    });
  }
  tagPick(g, 'dna');
  return g;
}

/** closed loop (circular DNA): points around a wobbly circle, optionally folded */
export function circularDNA(radius, rand, { fold = 0, n = 40, tube = 0.05, color = COL.dna, squash = [1, 1, 1] } = {}) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    const r = radius * (1 + fold * 0.45 * Math.sin(a * 5 + rand() * 0.4) + 0.08 * (rand() - 0.5));
    pts.push(V(Math.cos(a) * r * squash[0], fold * radius * 0.5 * Math.sin(a * 3 + 1) * squash[1] + (rand() - 0.5) * radius * 0.15, Math.sin(a) * r * squash[2]));
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), n * 6, tube, 6, true);
  return new THREE.Mesh(geo, bioMat({ color, roughness: 0.7, key: 'cdna' + color, rimStrength: 0.12 }));
}

// ------------------------------------------------------------ cell envelopes
export function roundedBox(w, hgt, d, r, seg = 4, wobble = 0, seed = 0) {
  const geo = new RoundedBoxGeometry(w, hgt, d, seg, r);
  if (wobble) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + wobble * noise3(x * 0.08 + seed, y * 0.08, z * 0.08 - seed); p.setXYZ(i, x * n, y * n, z * n); }
    geo.computeVertexNormals();
  }
  return geo;
}

/** random point near the inner surface of a box (half sizes hx,hy,hz), inset by d…d+t from the surface */
export function boxShellPoint(rand, hx, hy, hz, d, t) {
  const areas = [hy * hz, hy * hz, hx * hz, hx * hz, hx * hy, hx * hy], tot = areas.reduce((a, b) => a + b, 0);
  let u = rand() * tot, f = 0; while (u > areas[f]) { u -= areas[f]; f++; }
  const inset = d + rand() * t, ax = f >> 1, sign = f % 2 ? -1 : 1;
  const half = [hx, hy, hz], p = [0, 0, 0];
  for (let k = 0; k < 3; k++) p[k] = k === ax ? sign * (half[k] - inset) : (rand() * 2 - 1) * (half[k] - d - t);
  return { p: V(p[0], p[1], p[2]), normal: [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)][f] };
}

/** Bacterium (rod, along x): optional capsule, cell wall (NOT cellulose), membrane, cytoplasm, ribosomes,
 * main circular DNA (folded into a nucleoid region, no nuclear membrane), plasmids, optional flagellum and pili. */
export function bacterium({ L = 40, R = 9, q = 1, seed = 8, capsule = true, flagellum = true, pili = true, ribosomes = 260, ribR = 0.45, plasmids = 3, avoid = [] } = {}) {
  const g = new THREE.Group(), rand = rng(seed), mid = Math.max(0.01, L - 2 * R);
  const mk = (r, mat, pick) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, mid, 10, 36), mat); m.rotation.z = Math.PI / 2; m.userData.pick = pick; return m; };
  const parts = {};
  if (capsule) { parts.capsule = mk(R * 1.16, bioMat({ color: COL.capsule, opacity: 0.16, side: THREE.DoubleSide, rimStrength: 0.25, rim: 0xf0e8c0, key: 'bcap' }), 'capsule'); g.add(parts.capsule); }
  parts.wall = mk(R, bioMat({ color: COL.bactWall, opacity: 0.38, side: THREE.DoubleSide, rimStrength: 0.35, rim: 0xe8d890, mottle: 0.35, mottleScale: 2, key: 'bwall' }), 'bacterial cell wall'); g.add(parts.wall);
  parts.membrane = mk(R * 0.93, membraneMat(COL.membrane, 0.26, 0.3, { key: 'bmem' }), 'cell membrane'); g.add(parts.membrane);
  // nucleoid: the single main circular chromosome – one closed loop, folded into large loops and supercoiled (tightly
  // coiled on itself), lying free in the cytoplasm with no membrane around it
  const nuc = new THREE.Group(), NP = Math.round(900 * Math.max(0.6, q)), cpts = [];
  for (let i = 0; i < NP; i++) {
    const a = i / NP * Math.PI * 2;
    const base = V(Math.cos(a) * L * 0.24 + Math.sin(a * 7) * L * 0.06, Math.sin(a * 5 + 1) * R * 0.34, Math.sin(a) * R * 0.42 + Math.cos(a * 6) * R * 0.13);
    const tw = a * 70, A = R * 0.07; // supercoiling
    cpts.push(base.add(V(Math.cos(tw) * A * 0.6, Math.sin(tw) * A, Math.cos(tw + 1.3) * A * 0.8)));
  }
  const dnaMat = bioMat({ color: COL.dna, roughness: 0.55, key: 'nucleoid2', rim: 0xffe2a0, rimStrength: 0.35 });
  nuc.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cpts, true), NP * 2, R * 0.021, 5, true), dnaMat));
  tagPick(nuc, 'circular DNA'); g.add(nuc); parts.dna = nuc;
  // plasmids: much smaller, separate closed loops of DNA, in a contrasting colour, away from the nucleoid
  parts.plasmids = [];
  const plPos = [V(-L * 0.36, R * 0.42, R * 0.18), V(L * 0.05, -R * 0.62, R * 0.2), V(L * 0.29, R * 0.46, -R * 0.42)];
  for (let i = 0; i < plasmids; i++) {
    const pl = circularDNA(R * (0.15 + 0.04 * rand()), rand, { tube: R * 0.038, color: COL.plasmid, fold: 0.18, n: 48 });
    pl.position.copy(plPos[i % 3]); pl.rotation.set(rand() * 3, rand() * 3, rand() * 3); pl.userData.pick = 'plasmid'; g.add(pl); parts.plasmids.push(pl);
  }
  const rib = scatter(ribosomeGeo(ribR), bioMat({ color: 0xa8504a, roughness: 0.6, key: 'brib2' }), Math.round(ribosomes * q), () => {
    for (;;) { const x = (rand() * 2 - 1) * (L / 2 - R * 0.2), y = (rand() * 2 - 1) * R * 0.85, z = (rand() * 2 - 1) * R * 0.85; const cx = Math.max(0, Math.abs(x) - mid / 2); const p = V(x, y, z); if (cx * cx + y * y + z * z < (R * 0.85) ** 2 && !avoid.some(a => a.p.distanceTo(p) < a.r)) return p; }
  }, rand, 0.8, 1.15);
  rib.userData.pick = 'ribosome'; g.add(rib); parts.ribosomes = rib;
  if (flagellum) {
    const pts = []; for (let i = 0; i <= 120; i++) { const t = i / 120; pts.push(V(-L / 2 - t * L * 1.9, Math.sin(t * Math.PI * 7) * R * 0.45 * Math.min(1, t * 4), Math.cos(t * Math.PI * 7) * R * 0.45 * Math.min(1, t * 4))); }
    const f = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 360, R * 0.04, 6), bioMat({ color: COL.flagellum, roughness: 0.6, key: 'flag' }));
    f.userData.pick = 'flagellum'; const fg = new THREE.Group(); fg.add(f); g.add(fg); parts.flagellum = fg;
  }
  if (pili) {
    const pg = new THREE.Group(), pm = bioMat({ color: 0xd8d4b8, roughness: 0.7, key: 'pili' });
    for (let i = 0; i < Math.round(26 * q + 8); i++) {
      const x = (rand() * 2 - 1) * mid / 2, a = rand() * Math.PI * 2, n = V(0, Math.cos(a), Math.sin(a));
      const len = R * (0.35 + rand() * 0.4);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.012, R * 0.012, len, 4), pm);
      c.position.set(x, 0, 0).addScaledVector(n, R + len / 2); c.quaternion.setFromUnitVectors(V(0, 1, 0), n); pg.add(c);
    }
    tagPick(pg, 'pili'); g.add(pg); parts.pili = pg;
  }
  g.userData.parts = parts;
  g.userData.kind = 'bacterium';
  return g;
}

// ------------------------------------------------------------ membranes and proteins
/** A patch of phospholipid bilayer in the xz plane (heads facing +y and −y), thickness t. Returns { group, heads, tails }. */
export function bilayer(w, d, { t = 2, spacing = 0.55, holes = [], seed = 2 } = {}) {
  const rand = rng(seed), pts = [];
  for (let x = -w / 2; x < w / 2; x += spacing) for (let z = -d / 2; z < d / 2; z += spacing) {
    const px = x + (rand() - 0.5) * spacing * 0.4, pz = z + (rand() - 0.5) * spacing * 0.4;
    if (holes.some(h => (px - h.x) ** 2 + (pz - h.z) ** 2 < h.r * h.r)) continue;
    pts.push([px, pz]);
  }
  const headR = spacing * 0.42;
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(headR, 10, 8), bioMat({ color: 0x3fb7b0, roughness: 0.55, key: 'lip-head', rimStrength: 0.1 }), pts.length * 2);
  const tailGeo = new THREE.CylinderGeometry(headR * 0.27, headR * 0.2, t * 0.42, 6);
  const tails = new THREE.InstancedMesh(tailGeo, bioMat({ color: 0xd8c896, roughness: 0.8, key: 'lip-tail' }), pts.length * 4);
  const M = new THREE.Matrix4(), q0 = new THREE.Quaternion(), s1 = V(1, 1, 1);
  let hi = 0, ti = 0;
  pts.forEach(([x, z]) => {
    for (const side of [1, -1]) {
      M.compose(V(x, side * (t / 2), z), q0, s1); heads.setMatrixAt(hi++, M);
      for (const off of [-0.3, 0.3]) {
        const wig = (rand() - 0.5) * 0.25;
        const qq = new THREE.Quaternion().setFromEuler(new THREE.Euler(wig, 0, off * 0.25));
        M.compose(V(x + off * headR * 1.1, side * (t / 2 - headR * 0.6 - t * 0.21), z), qq, s1); tails.setMatrixAt(ti++, M);
      }
    }
  });
  const g = new THREE.Group(); g.add(heads, tails);
  heads.userData.pick = 'phospholipid'; tails.userData.pick = 'phospholipid';
  return { group: g, heads, tails, count: pts.length };
}

/** channel protein through the membrane (along y), with a central pore */
export function channelProtein(r = 1.2, t = 2.6, color = 0x8a5bd0) {
  const prof = [V(r * 0.35, -t / 2), V(r, -t / 2), V(r * 1.08, -t * 0.25), V(r * 0.95, 0), V(r * 1.08, t * 0.25), V(r, t / 2), V(r * 0.35, t / 2), V(r * 0.3, 0), V(r * 0.35, -t / 2)].map(p => new THREE.Vector2(p.x, p.y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), bioMat({ color, roughness: 0.6, mottle: 0.3, key: 'chan' + color, rimStrength: 0.15 }));
  m.userData.pick = 'channel protein';
  return m;
}

/** carrier / pump protein: two lobes with a cleft that opens alternately to each side */
export function carrierProtein(r = 1.3, t = 2.8, color = 0x7a4cc8) {
  const g = new THREE.Group();
  const mat = bioMat({ color, roughness: 0.6, mottle: 0.3, key: 'carrier' + color, rimStrength: 0.15 });
  const a = new THREE.Mesh(blobGeo(r * 0.62, { seg: 24, amp: 0.1, sy: t / (r * 1.25), seed: 4 }), mat); a.position.x = -r * 0.48;
  const b = new THREE.Mesh(blobGeo(r * 0.62, { seg: 24, amp: 0.1, sy: t / (r * 1.25), seed: 7 }), mat); b.position.x = r * 0.48;
  g.add(a, b); g.userData.lobes = [a, b];
  tagPick(g, 'carrier protein');
  return g;
}

/**
 * Red blood cell: biconcave disc from the Evans–Fung shape equation (axis = +y), radius r.
 * V1.2: adapted from the Bloodstream Expedition (src/world/cells.js, makeRBCGeometry). It is ONE closed, indexed surface
 * with a single vertex at each pole and no duplicated seam column, so there are no pin-holes, slits or splits (the
 * earlier LatheGeometry version had both) and the normals are smooth through the rounded rim.
 * Proportions: diameter 7.8 µm, centre ≈ 0.8 µm thick, rim ≈ 2.6 µm.
 */
export function redBloodCellGeo(r = 1, radial = 32, prof = 12) {
  const C0 = 0.81, C1 = 7.83, C2 = -4.39, R0 = 3.91, rings = [];
  for (let i = 1; i <= prof; i++) { const u = i / prof, rho = Math.sin(u * Math.PI / 2); rings.push([rho * r, 0.5 * Math.cos(u * Math.PI / 2) * (C0 + C1 * rho * rho + C2 * rho ** 4) / R0 * r]); }
  const all = [...rings, ...rings.slice(0, prof - 1).reverse().map(([x, z]) => [x, -z])];
  const zPole = 0.5 * C0 / R0 * r, pos = [0, zPole, 0];
  all.forEach(([x, z]) => { for (let j = 0; j < radial; j++) { const a = j / radial * Math.PI * 2; pos.push(Math.cos(a) * x, z, -Math.sin(a) * x); } });
  pos.push(0, -zPole, 0);
  const idx = [], rs = (k) => 1 + k * radial, last = pos.length / 3 - 1;
  for (let j = 0; j < radial; j++) idx.push(0, rs(0) + j, rs(0) + (j + 1) % radial);
  for (let k = 0; k < all.length - 1; k++) for (let j = 0; j < radial; j++) { const a = rs(k) + j, b = rs(k) + (j + 1) % radial, c = rs(k + 1) + j, d = rs(k + 1) + (j + 1) % radial; idx.push(a, c, b, b, c, d); }
  const lr = rs(all.length - 1);
  for (let j = 0; j < radial; j++) idx.push(last, lr + (j + 1) % radial, lr + j);
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

export { rng };

// ------------------------------------------------------------ compartment geometry (used for placement and regression tests)
/** signed distance from p to a rounded box centred at the origin (half sizes h = [hx, hy, hz], corner radius r): < 0 inside */
export function sdRoundBox(p, h, r) {
  const qx = Math.abs(p.x) - (h[0] - r), qy = Math.abs(p.y) - (h[1] - r), qz = Math.abs(p.z) - (h[2] - r);
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
  return Math.hypot(ox, oy, oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

/** points on the outer surface of an organelle (its first mesh), in the coordinates of `root` – for compartment checks */
export function surfacePoints(obj, root, max = 90) {
  obj.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  let mesh = null; obj.traverse(o => { if (!mesh && o.isMesh) mesh = o; });
  if (!mesh) return [];
  const M = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
  const pos = mesh.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / max)), out = [];
  for (let i = 0; i < pos.count; i += step) out.push(V().fromBufferAttribute(pos, i).applyMatrix4(M));
  return out;
}
