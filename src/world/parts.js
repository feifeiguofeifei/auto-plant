import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cleanGeo, composeMatrix } from '../core/batch.js';
import { makeCanvasTexture, FONT_DISPLAY, FONT_CN } from '../core/helpers.js';
import { getPaintMat } from './vehicles.js';

// =============================================================================
// AETHER E7 — procedural automotive part library.
// Vehicle frame: forward +X, left/right ±Z, up +Y, origin on ground under car
// centre. Every part is a real sub-assembly (merges to a few meshes per part).
// =============================================================================
let PM = null;

const std = (color, rough, metal, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 1.0, ...extra });
const phys = (color, rough, metal, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 1.1, ...extra });

export function initParts(mats) {
  if (PM && PM.base === mats) return PM;
  const auto = {};
  // ---- sheet metal / BIW
  auto.biw = std(0xb9bfc4, 0.34, 0.86);
  auto.biwDark = std(0x838c94, 0.44, 0.8);
  auto.biwDarkDS = std(0x7a838b, 0.46, 0.78, { side: THREE.DoubleSide });
  auto.biwLight = std(0xd2d7db, 0.26, 0.9);
  auto.biwRaw = std(0x9aa2a9, 0.5, 0.72);
  auto.weldBead = std(0xdfe6ec, 0.22, 0.92);
  auto.alu = std(0xc6cbd0, 0.36, 0.84);
  auto.aluDark = std(0x7d868e, 0.46, 0.76);
  auto.aluCast = std(0xaeb6bd, 0.56, 0.72);
  auto.zinc = std(0xd7c26a, 0.42, 0.8);
  auto.chrome = std(0xe1e7ec, 0.1, 0.96, { envMapIntensity: 1.3 });
  auto.chromeDark = std(0x4b545d, 0.22, 0.9);
  auto.blackGloss = phys(0x0b0e12, 0.14, 0.35, { clearcoat: 1.0 });
  auto.blackMatte = std(0x15181c, 0.82, 0.06);
  auto.plastic = std(0x13161a, 0.72, 0.06);
  auto.plasticGrey = std(0x4d555d, 0.68, 0.12);
  auto.plasticLight = std(0x9aa1a8, 0.62, 0.1);
  auto.rubber = std(0x0f1113, 0.94, 0.0);
  auto.tire = std(0x141618, 0.9, 0.0);
  auto.tread = std(0x191c1f, 0.86, 0.0);
  auto.rim = std(0xcfd5da, 0.22, 0.92, { envMapIntensity: 1.25 });
  auto.rimDark = std(0x23282e, 0.34, 0.86);
  auto.rimBronze = std(0x9c7a4a, 0.3, 0.88);
  auto.brake = std(0x9299a0, 0.3, 0.9);
  auto.caliper = std(0xff5a1f, 0.36, 0.35);
  auto.copper = std(0xc77a3a, 0.28, 0.92);
  auto.copperW = std(0xb8642b, 0.4, 0.86);
  auto.orangeHV = std(0xff6a1a, 0.48, 0.1);
  auto.orangeHVGloss = std(0xff7a22, 0.34, 0.16);
  auto.yellowHV = std(0xf2c230, 0.5, 0.1);
  auto.batteryBlue = std(0x1e5ba5, 0.42, 0.3);
  auto.batteryGrey = std(0x39424b, 0.5, 0.55);
  auto.cellCan = std(0xc6ccd2, 0.24, 0.9);
  auto.bmsGreen = std(0x1f8f5f, 0.45, 0.18);
  auto.coolPlate = std(0x6f8fa8, 0.36, 0.72);
  // ---- interior
  auto.leather = std(0x1b1e23, 0.62, 0.05);
  auto.leatherSoft = std(0x2a2f36, 0.7, 0.03);
  auto.leatherTan = std(0x8a5b38, 0.6, 0.04);
  auto.leatherAccent = std(0xff6a2a, 0.56, 0.05);
  auto.stitch = std(0xd9d2c2, 0.85, 0.0);
  auto.carpet = std(0x1a1d21, 0.96, 0.0);
  auto.carpetMat = std(0x24282d, 0.94, 0.0);
  auto.headliner = std(0x8b9096, 0.92, 0.0);
  auto.fabric = std(0x30363d, 0.92, 0.0);
  auto.dashSoft = std(0x20242a, 0.74, 0.03);
  auto.dashTrim = std(0x3f464e, 0.45, 0.35);
  auto.woodTrim = std(0x6e4a2e, 0.42, 0.1);
  auto.screenUI = new THREE.MeshStandardMaterial({ color: 0x081120, emissive: 0x2b78c9, emissiveIntensity: 0.7, roughness: 0.18, metalness: 0.25 });
  auto.seatBelt = std(0x14161a, 0.86, 0.0);
  // ---- glazing / lighting
  auto.glassAuto = phys(0x12242f, 0.16, 0.1, { transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.45, clearcoat: 0.7 });
  auto.glassDark = phys(0x0d1a24, 0.12, 0.15, { transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.55, clearcoat: 0.8 });
  auto.frit = std(0x06080a, 0.5, 0.15);
  auto.ledWhite = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, emissive: 0xe6f2ff, emissiveIntensity: 1.7, roughness: 0.2 });
  auto.ledRed = new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff1808, emissiveIntensity: 1.05, roughness: 0.3 });
  auto.ledAmber = new THREE.MeshStandardMaterial({ color: 0xffa21a, emissive: 0xff8500, emissiveIntensity: 0.9, roughness: 0.3 });
  auto.mirrorGlass = std(0xaebdca, 0.05, 1.0, { envMapIntensity: 1.6 });
  auto.lensClear = phys(0xdfeaf2, 0.06, 0.0, { transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
  auto.plateBlue = std(0x1d5fae, 0.45, 0.1);
  auto.seam = std(0x1a1d21, 0.8, 0.05);
  auto.paintSlot = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  PM = Object.assign({}, mats, auto, { base: mats });
  return PM;
}

export function kit() { return new Kit(); }

// Draw-call / triangle friendly rounded box: tiny trim & cells become plain boxes,
// medium parts use a single bevel segment (108 tris instead of 300–588).
function rbox(w, h, d, seg = 2, r = 0.02) {
  const mn = Math.min(w, h, d), mx = Math.max(w, h, d);
  if ((mn < 0.035 && mx < 1.4) || (mx < 0.45 && mn < 0.16)) return new THREE.BoxGeometry(w, h, d);
  return new RoundedBoxGeometry(w, h, d, 1, r);
}

export class Kit {
  constructor() { this.buckets = new Map(); }
  mat(m) { const mm = typeof m === 'string' ? (PM[m] || (PM.base && PM.base[m])) : m; if (!mm) throw new Error('parts: unknown material ' + m); return mm; }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const m = this.mat(mat);
    const g = cleanGeo(geo);
    if (x || y || z || rx || ry || rz || sx !== 1 || sy !== 1 || sz !== 1) g.applyMatrix4(composeMatrix(x, y, z, rx, ry, rz, sx, sy, sz));
    let arr = this.buckets.get(m); if (!arr) { arr = []; this.buckets.set(m, arr); }
    arr.push(g); return this;
  }
  addRaw(mat, geo) {
    const m = this.mat(mat); const g = cleanGeo(geo);
    let arr = this.buckets.get(m); if (!arr) { arr = []; this.buckets.set(m, arr); }
    arr.push(g); return this;
  }
  build(opts = {}) {
    const { cast = true, receive = true, name = '' } = opts;
    const g = new THREE.Group(); if (name) g.name = name;
    for (const [mat, arr] of this.buckets) {
      if (!arr.length) continue;
      let geo;
      try { geo = arr.length === 1 ? arr[0] : mergeGeometries(arr, false); } catch (e) { geo = null; }
      if (!geo) { for (const a of arr) { const m = new THREE.Mesh(a, mat); m.castShadow = cast; m.receiveShadow = receive; g.add(m); } continue; }
      const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = cast; mesh.receiveShadow = receive; g.add(mesh);
    }
    return g;
  }
}

// Merge every descendant mesh of a group into one merged mesh per material (bakes local matrices).
// Slashes draw calls for cloned / composed cars while keeping materials & geometries shared.
export function flattenGroup(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mat = o.material;
    if (!mat) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    g.applyMatrix4(m);
    if (m.determinant() < 0) {
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i += 3) {
        const x = pa.getX(i + 1), y = pa.getY(i + 1), z = pa.getZ(i + 1);
        pa.setXYZ(i + 1, pa.getX(i + 2), pa.getY(i + 2), pa.getZ(i + 2)); pa.setXYZ(i + 2, x, y, z);
      }
      pa.needsUpdate = true; g.computeVertexNormals();
    }
    let arr = buckets.get(mat); if (!arr) { arr = []; buckets.set(mat, arr); }
    arr.push(g);
  });
  const out = new THREE.Group(); out.name = root.name;
  for (const [mat, arr] of buckets) {
    const noShadow = mat.transparent || mat.isMeshBasicMaterial;
    let geo = null;
    try { geo = arr.length === 1 ? arr[0] : mergeGeometries(arr, false); } catch (e) { geo = null; }
    if (!geo) { for (const gg of arr) { const m = new THREE.Mesh(gg, mat); m.castShadow = !noShadow; m.receiveShadow = true; out.add(m); } continue; }
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = !noShadow; mesh.receiveShadow = true; out.add(mesh);
  }
  return out;
}

// -----------------------------------------------------------------------------
// geometry helpers
// -----------------------------------------------------------------------------
const V2 = (x, y) => new THREE.Vector2(x, y);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));

export function sideZ(y, x) {
  const t = clamp01((y - 0.90) / (1.64 - 0.90));
  let z = 0.945 - 0.255 * Math.pow(t, 1.22);
  if (y < 0.50) z -= 0.058 * Math.pow(Math.min(1, (0.50 - y) / 0.26), 2);
  const fx = x > 1.45 ? (x - 1.45) / 0.98 : (x < -1.52 ? (-1.52 - x) / 0.90 : 0);
  z *= 1 - 0.17 * Math.pow(clamp01(fx), 2.2);
  return z;
}

export function polyShape(pts, holes = []) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
  s.closePath();
  for (const h of holes) {
    const p = new THREE.Path();
    h.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y));
    p.closePath(); s.holes.push(p);
  }
  return s;
}

function roundedRectShape(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function extrude(shape, depth, bevel = 0.012, curveSegments = 10) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments, steps: 1,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

function flipWinding(g) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    const x = p.getX(i + 1), y = p.getY(i + 1), z = p.getZ(i + 1);
    p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
    p.setXYZ(i + 2, x, y, z);
  }
  p.needsUpdate = true; return g;
}

// bend a flat XY extrusion (depth along Z, centred) onto the body-side surface
export function bendSide(geo, side = 1, out = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), zl = p.getZ(i);
    p.setZ(i, side * (sideZ(y, x) + out + zl));
  }
  p.needsUpdate = true;
  if (side < 0) flipWinding(g);
  g.computeVertexNormals();
  return g;
}

// watertight curved sheet from a parametric function fn(u,v) -> Vector3 (u,v in 0..1)
export function solidSheet(nu, nv, fn, thickness, up = true) {
  const cols = nu + 1, rows = nv + 1, n = cols * rows;
  const P = new Array(n), N = new Array(n);
  const e = 0.004;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv, idx = i * rows + j;
    P[idx] = fn(u, v);
    const du = fn(Math.min(1, u + e), v).sub(fn(Math.max(0, u - e), v));
    const dv = fn(u, Math.min(1, v + e)).sub(fn(u, Math.max(0, v - e)));
    const nn = new THREE.Vector3().crossVectors(dv, du);
    if (nn.lengthSq() < 1e-12) nn.set(0, 1, 0);
    nn.normalize(); if (!up) nn.multiplyScalar(-1);
    N[idx] = nn;
  }
  const topArr = new Float32Array(nu * nv * 18), botArr = new Float32Array(nu * nv * 18);
  let kt = 0, kb = 0;
  const tp = (idx) => [P[idx].x, P[idx].y, P[idx].z];
  const bp = (idx) => [P[idx].x - N[idx].x * thickness, P[idx].y - N[idx].y * thickness, P[idx].z - N[idx].z * thickness];
  const wr = (arr, k, a, b, c) => { arr.set(a, k); arr.set(b, k + 3); arr.set(c, k + 6); return k + 9; };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * rows + j, b = (i + 1) * rows + j, c = a + 1, d = b + 1;
    kt = wr(topArr, kt, tp(a), tp(c), tp(b)); kt = wr(topArr, kt, tp(b), tp(c), tp(d));
    kb = wr(botArr, kb, bp(a), bp(b), bp(c)); kb = wr(botArr, kb, bp(b), bp(d), bp(c));
  }
  // rim: both windings (thin boundary strip, robust against orientation edge cases)
  const rimArr = [];
  const quad = (a0, b0, a1, b1, a2, b2, a3, b3) => {
    for (const [p, q, r] of [[a0, b0, a1], [a1, b0, b1], [a0, b0, a1], [a1, b0, b1]]) { /* placeholder */ }
    rimArr.push(...a0, ...b0, ...a1, ...a1, ...b0, ...b1);
    rimArr.push(...a1, ...b0, ...a0, ...b1, ...b0, ...a1);
  };
  const strip = (getA, getB, segs) => {
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs;
      const iA = getA(t0), iB = getB(t0), jA = getA(t1), jB = getB(t1);
      quad(tp(iA), bp(iA), tp(iB), bp(iB), tp(jA), bp(jA), tp(jB), bp(jB));
    }
  };
  strip((t) => Math.round(t * nu) * rows + 0, (t) => Math.round(t * nu) * rows + 0, nu); // j=0 (degenerate second point)
  // proper boundary strips: edge j=0: (i,0)-(i,0) ... we need quads spanning adjacent i along same j
  rimArr.length = 0;
  const edge = (idxs) => {
    for (let s = 0; s < idxs.length - 1; s++) {
      const a = idxs[s], b = idxs[s + 1];
      const A = tp(a), Ab = bp(a), B = tp(b), Bb = bp(b);
      rimArr.push(...A, ...Ab, ...B, ...B, ...Ab, ...Bb);
      rimArr.push(...A, ...B, ...Ab, ...B, ...Bb, ...Ab);
    }
  };
  edge(Array.from({ length: cols }, (_, i) => i * rows + 0));
  edge(Array.from({ length: cols }, (_, i) => i * rows + nv));
  edge(Array.from({ length: rows }, (_, j) => 0 * rows + j));
  edge(Array.from({ length: rows }, (_, j) => nu * rows + j));
  const mk = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(arr.length), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(arr.length / 3 * 2), 2)); g.computeVertexNormals(); return g; };
  return { top: mk(topArr), bottom: mk(botArr), rim: mk(new Float32Array(rimArr)) };
}

// fit grid rows (list of Vector3 arrays) -> BufferGeometry
function gridRows(rows) {
  const pos = [];
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < rows[r].length - 1; c++) {
    const a = rows[r][c], b = rows[r][c + 1], d = rows[r + 1][c], e = rows[r + 1][c + 1];
    pos.push(a.x, a.y, a.z, d.x, d.y, d.z, b.x, b.y, b.z, b.x, b.y, b.z, d.x, d.y, d.z, e.x, e.y, e.z);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

// =============================================================================
// BODY-IN-WHITE — stage 1: UNDERBODY (floor pan, rails, towers, wheelhouses)
// =============================================================================
export function makeUnderbody() {
  const k = new Kit();
  // main floor pan stamping + toe board + tunnel
  k.add('biw', rbox(2.98, 0.055, 1.58, 2, 0.02), 0.28, 0.365, 0);
  k.add('biw', rbox(0.92, 0.055, 1.50, 2, 0.02), 0.95, 0.49, 0, 0, 0, 0.30);
  k.add('biw', rbox(2.52, 0.17, 0.32, 2, 0.05), 0.18, 0.46, 0);
  k.add('biwDark', rbox(2.40, 0.035, 0.24, 2, 0.016), 0.18, 0.555, 0);
  for (let i = 0; i < 6; i++) k.add('biw', rbox(0.055, 0.028, 0.27, 2, 0.012), -0.92 + i * 0.42, 0.578, 0);
  // floor longitudinal ribs
  for (const sz of [-1, 1]) for (let r = 0; r < 3; r++) k.add('biwDark', rbox(2.6, 0.028, 0.055, 2, 0.018), 0.12, 0.398, sz * (0.255 + r * 0.19));
  // seat cross members + bolt bosses
  for (const x of [-0.62, 0.02, 0.52, 0.88]) {
    k.add('biwDark', new THREE.BoxGeometry(0.10, 0.09, 1.56), x, 0.33, 0);
    for (const sz of [-1, 1]) for (const dx of [-0.32, 0.32]) k.add('zinc', new THREE.CylinderGeometry(0.032, 0.032, 0.035, 10), x + dx * (x > 0 ? 0.4 : 1), 0.398, sz * 0.52);
  }
  // rear floor + spare wheel well + seat-back brace
  k.add('biw', rbox(1.44, 0.055, 1.56, 2, 0.02), -1.30, 0.395, 0);
  k.add('biw', new THREE.CylinderGeometry(0.39, 0.36, 0.15, 20), -1.76, 0.335, 0);
  k.add('biwDark', new THREE.CylinderGeometry(0.425, 0.425, 0.035, 20), -1.76, 0.412, 0);
  k.add('biw', rbox(0.09, 0.30, 1.48, 2, 0.03), -0.86, 0.60, 0);
  k.add('biwDark', rbox(0.07, 0.07, 1.46, 2, 0.02), -2.04, 0.52, 0);
  // sill inner rockers + jacking points
  for (const sz of [-1, 1]) {
    k.add('biwDark', rbox(2.76, 0.25, 0.14, 2, 0.03), 0.02, 0.505, sz * 0.865);
    k.add('biw', rbox(2.58, 0.05, 0.20, 2, 0.018), 0.02, 0.635, sz * 0.865);
    for (const x of [-0.90, 0.92]) k.add('zinc', new THREE.CylinderGeometry(0.048, 0.052, 0.06, 10), x, 0.39, sz * 0.88);
    // front longitudinal rail + crash box + flanges
    k.add('biwDark', rbox(2.15, 0.15, 0.13, 2, 0.03), 1.25, 0.42, sz * 0.44);
    k.add('biw', rbox(0.46, 0.21, 0.17, 2, 0.03), 2.05, 0.46, sz * 0.44);
    for (let i = 0; i < 5; i++) k.add('zinc', new THREE.BoxGeometry(0.13, 0.022, 0.20), 0.42 + i * 0.36, 0.50, sz * 0.44);
    // front shock tower + strut top mount
    k.add('biw', new THREE.CylinderGeometry(0.15, 0.25, 0.30, 16), 1.42, 0.80, sz * 0.70);
    k.add('biwDark', new THREE.CylinderGeometry(0.17, 0.17, 0.035, 16), 1.42, 0.955, sz * 0.70);
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; k.add('zinc', new THREE.CylinderGeometry(0.022, 0.022, 0.028, 8), 1.42 + Math.cos(a) * 0.125, 0.98, sz * 0.70 + Math.sin(a) * 0.125); }
    // front wheelhouse liner
    k.add('biwDarkDS', halfArch(0.455, 0.27), 1.47, 0.37, sz * 0.74);
    // rear rail + tower + wheelhouse + inner quarter
    k.add('biwDark', rbox(1.38, 0.14, 0.12, 2, 0.03), -1.42, 0.42, sz * 0.46);
    k.add('biw', new THREE.CylinderGeometry(0.13, 0.22, 0.30, 16), -1.45, 0.92, sz * 0.68);
    k.add('biwDark', new THREE.CylinderGeometry(0.15, 0.15, 0.04, 16), -1.45, 1.075, sz * 0.68);
    k.add('biwDarkDS', halfArch(0.47, 0.28), -1.47, 0.37, sz * 0.75);
    k.add('biw', rbox(0.92, 0.52, 0.045, 2, 0.02), -1.50, 0.79, sz * 0.855);
    // rear crash box
    k.add('biwDark', rbox(0.22, 0.17, 0.15, 2, 0.03), -2.15, 0.49, sz * 0.46);
    // battery pack mounting rail
    k.add('biwDark', rbox(2.25, 0.07, 0.12, 2, 0.02), 0.05, 0.27, sz * 0.62);
    for (let i = 0; i < 6; i++) k.add('zinc', new THREE.BoxGeometry(0.10, 0.05, 0.16), -0.9 + i * 0.38, 0.263, sz * 0.62);
  }
  // front / rear bumper beams
  k.add('alu', rbox(0.12, 0.16, 1.48, 2, 0.03), 2.25, 0.56, 0);
  k.add('biwDark', rbox(0.12, 0.15, 1.46, 2, 0.03), -2.23, 0.55, 0);
  // firewall + cowl + heater plenum
  k.add('biw', rbox(0.06, 0.66, 1.62, 2, 0.02), 0.94, 0.74, 0, 0, 0, 0.06);
  k.add('biw', rbox(0.36, 0.07, 1.58, 2, 0.025), 0.80, 1.055, 0);
  k.add('biwDark', rbox(0.20, 0.10, 1.50, 2, 0.02), 0.92, 0.42, 0);
  // strut brace + brake lines + HV tray
  k.add('alu', new THREE.CylinderGeometry(0.032, 0.032, 1.40, 10), 1.42, 0.948, 0, Math.PI / 2, 0, 0);
  k.add('aluDark', new THREE.BoxGeometry(2.1, 0.03, 0.11), 0.1, 0.302, 0.30);
  for (const zz of [-0.34, -0.39]) k.add('copper', new THREE.CylinderGeometry(0.014, 0.014, 3.9, 8), 0.0, 0.285, zz, 0, 0, Math.PI / 2);
  return k.build({ name: 'underbody' });
}

function halfArch(r, w) {
  const g = new THREE.CylinderGeometry(r, r, w, 20, 1, true, Math.PI / 2, Math.PI);
  g.rotateX(Math.PI / 2);
  return g;
}

function addBeam(k, mat, a, b, w = 0.05, h = 0.05) {
  const d = new THREE.Vector3().subVectors(b, a); const len = d.length();
  const g = new THREE.BoxGeometry(len, h, w);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize());
  const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m); k.add(mat, g);
}

// =============================================================================
// BODY-IN-WHITE — stage 2: BODY SIDES (rings, pillars, roof bows)
// =============================================================================
const RING_OUTER = [
  [1.14, 0.35], [1.16, 0.99], [0.66, 1.55], [0.52, 1.615], [-1.30, 1.63], [-1.62, 1.54],
  [-2.08, 1.06], [-2.20, 0.80], [-2.18, 0.50], [-2.08, 0.35], [-1.94, 0.35], [-1.94, 0.37],
];
for (let i = 1; i < 16; i++) { const a = Math.PI - (i / 16) * Math.PI; RING_OUTER.push([-1.47 + 0.47 * Math.cos(a), 0.37 + 0.47 * Math.sin(a)]); }
RING_OUTER.push([-1.00, 0.37], [-1.00, 0.35]);

const RING_HOLE_FRONT = [[1.00, 0.50], [1.00, 0.99], [0.60, 1.505], [-0.08, 1.55], [-0.08, 0.50]];
const RING_HOLE_REAR = [[-0.16, 0.50], [-0.16, 1.555], [-1.18, 1.545], [-1.42, 1.28], [-1.42, 1.02], [-1.04, 0.94], [-1.04, 0.50]];

export function makeBodySides(paint = null) {
  const k = new Kit();
  const skin = paint || 'biw';
  const ringShape = polyShape(RING_OUTER, [RING_HOLE_FRONT, RING_HOLE_REAR]);
  for (const side of [1, -1]) {
    const ringGeo = bendSide(extrude(ringShape, 0.045, 0.012, 6), side, 0);
    k.add(skin, ringGeo);
    // hinge reinforcement plates / latch strikers on pillars
    const plates = [[1.02, 0.60], [1.02, 0.88], [-0.12, 0.62], [-0.12, 0.88], [-1.06, 0.62], [-1.06, 0.88]];
    for (const [x, y] of plates) {
      k.add('biwDark', new THREE.BoxGeometry(0.09, 0.14, 0.025), x, y, side * (sideZ(y, x) + 0.012));
      k.add('zinc', new THREE.BoxGeometry(0.05, 0.05, 0.032), x, y, side * (sideZ(y, x) + 0.016));
    }
    // beltline inner reinforcement bar + roof rail inner flange
    addBeam(k, 'biwDark', V3(-2.02, 1.0, side * 0.80), V3(1.0, 1.0, side * 0.86), 0.05, 0.06);
    addBeam(k, 'biwDark', V3(-1.55, 1.56, side * 0.68), V3(0.52, 1.565, side * 0.665), 0.06, 0.07);
    // sill inner flange
    addBeam(k, 'biwDark', V3(-1.04, 0.47, side * 0.83), V3(1.06, 0.47, side * 0.83), 0.09, 0.05);
  }
  // roof bows / headers spanning the cabin (stage 2: open top with cross bows visible)
  for (const [x, y, w, h, mat] of [[0.50, 1.575, 0.10, 0.085, 'biwDark'], [0.02, 1.60, 0.055, 0.05, 'biwDark'], [-0.46, 1.605, 0.055, 0.05, 'biwDark'], [-0.94, 1.60, 0.055, 0.05, 'biwDark'], [-1.39, 1.588, 0.10, 0.08, 'biwDark']]) {
    const hw = sideZ(y, x) - 0.035;
    k.add(mat, rbox(w, h, hw * 2, 2, 0.02), x, y, 0);
  }
  // rear header / tailgate upper frame attachment + front cowl sides
  k.add('biw', rbox(0.34, 0.05, 1.42, 2, 0.02), 0.60, 1.075, 0);
  for (const side of [1, -1]) k.add('biwDark', rbox(0.50, 0.06, 0.06, 2, 0.02), 0.78, 1.10, side * 0.70);
  return k.build({ name: 'sides' });
}

// =============================================================================
// BODY-IN-WHITE — stage 3: ROOF PANEL
// =============================================================================
export function roofY(x, z) {
  const hw = roofHalfW(x);
  const vn = clamp01((z / hw + 1) / 2) * 2 - 1;
  return 1.63 + 0.032 * (1 - vn * vn) + 0.012 * Math.sin(clamp01((x + 1.42) / 1.96) * Math.PI) - 0.01 * Math.pow(Math.abs(vn), 3);
}
export function roofHalfW(x) {
  return 0.668 + 0.05 * Math.sin(clamp01((x + 1.42) / 1.96) * Math.PI);
}

export function makeRoof(paint = null) {
  const k = new Kit();
  const skin = paint || 'biw';
  const sheet = solidSheet(18, 12, (u, v) => {
    const x = lerp(-1.42, 0.54, u); const z = (v * 2 - 1) * roofHalfW(x);
    return V3(x, roofY(x, z), z);
  }, 0.028, true);
  k.add(skin, sheet.top); k.add('biwDark', sheet.bottom); k.add(skin, sheet.rim);
  // roof side ditches (laser brazing channels) + transverse bow impressions
  for (const side of [1, -1]) {
    for (let i = 0; i < 14; i++) {
      const x0 = lerp(-1.38, 0.50, i / 14), x1 = lerp(-1.38, 0.50, (i + 1) / 14);
      const z0 = side * (roofHalfW(x0) - 0.035), z1 = side * (roofHalfW(x1) - 0.035);
      addBeam(k, 'biwDark', V3(x0, roofY(x0, z0) + 0.006, z0), V3(x1, roofY(x1, z1) + 0.006, z1), 0.035, 0.018);
    }
  }
  return k.build({ name: 'roof' });
}

// =============================================================================
// BODY-IN-WHITE — stage 4: CLOSURES (fenders, hood, doors, tailgate)
// =============================================================================
const FENDER_PTS = (() => {
  const pts = [[1.00, 1.005], [1.50, 1.0], [2.02, 0.975], [2.24, 0.93], [2.34, 0.84], [2.365, 0.62], [2.29, 0.43], [2.22, 0.385], [1.94, 0.37]];
  for (let i = 1; i < 18; i++) { const a = (i / 18) * Math.PI; pts.push([1.47 + 0.47 * Math.cos(a), 0.37 + 0.47 * Math.sin(a)]); }
  pts.push([1.00, 0.37], [0.985, 0.55]);
  return pts;
})();
const VENT_HOLE = [[1.07, 0.74], [1.21, 0.74], [1.21, 0.87], [1.07, 0.87]];

const DOOR_FRONT = {
  outer: [[1.075, 0.415], [1.10, 0.60], [1.10, 0.99], [0.635, 1.55], [0.52, 1.60], [-0.015, 1.60], [-0.04, 1.55], [-0.04, 0.415]],
  hole: [[0.965, 1.04], [0.605, 1.465], [0.0, 1.505], [0.0, 1.04]],
  glass: [[0.94, 1.06], [0.60, 1.445], [-0.015, 1.48], [-0.015, 1.06]],
  handle: [0.24, 0.93],
};
const DOOR_REAR = {
  outer: [[-0.115, 0.415], [-0.115, 1.565], [-1.16, 1.56], [-1.345, 1.31], [-1.345, 1.03], [-0.99, 0.905], [-0.99, 0.415]],
  hole: [[-0.155, 1.05], [-0.155, 1.53], [-1.12, 1.515], [-1.28, 1.325], [-1.28, 1.05]],
  glass: [[-0.18, 1.07], [-0.18, 1.50], [-1.10, 1.485], [-1.25, 1.31], [-1.25, 1.07]],
  handle: [-0.62, 0.93],
};

// Door assembly in vehicle frame for a given side; returns Kit-built Group.
export function makeDoor({ front = true, side = 1, paint = null, glass = false, trim = false }) {
  const k = new Kit();
  const D = front ? DOOR_FRONT : DOOR_REAR;
  const body = paint || 'biw';
  const out = 0.013;
  const outerGeo = bendSide(extrude(polyShape(D.outer, [D.hole]), 0.052, 0.013, 6), side, out);
  if (paint) {
    // painted skin: slightly thicker outer layer, keep hinge/dark parts separate
    k.add(body, outerGeo);
  } else {
    k.add('biw', outerGeo);
  }
  // character crease along the flank + lower sculpt line
  const creasePts = front ? [[0.12, 0.86], [1.06, 0.86]] : [[-0.20, 0.86], [-1.02, 0.86]];
  for (let i = 0; i < 8; i++) {
    const x0 = lerp(creasePts[0][0], creasePts[1][0], i / 8), x1 = lerp(creasePts[0][0], creasePts[1][0], (i + 1) / 8);
    addBeam(k, paint ? body : 'biwDark', V3(x0, 0.885, side * (sideZ(0.885, x0) + out + 0.03)), V3(x1, 0.885, side * (sideZ(0.885, x1) + out + 0.03)), 0.024, 0.022);
  }
  // beltline chrome/black strip below the glass opening
  const belX0 = front ? 0.02 : -1.26, belX1 = front ? 0.99 : -0.16;
  for (let i = 0; i < 6; i++) {
    const x0 = lerp(belX0, belX1, i / 6), x1 = lerp(belX0, belX1, (i + 1) / 6);
    addBeam(k, 'blackGloss', V3(x0, 1.012, side * (sideZ(1.012, x0) + out + 0.033)), V3(x1, 1.012, side * (sideZ(1.012, x1) + out + 0.033)), 0.022, 0.036);
  }
  // door handle (flush pull with recess)
  const [hx, hy] = D.handle;
  k.add('blackGloss', rbox(0.21, 0.032, 0.022, 2, 0.01), hx, hy, side * (sideZ(hy, hx) + out + 0.032));
  if (paint) k.add(paint, rbox(0.19, 0.045, 0.03, 2, 0.012), hx, hy, side * (sideZ(hy, hx) + out + 0.036));
  // hinges on leading edge
  const hingeX = front ? 1.085 : -0.125;
  for (const y of [0.58, 0.88]) {
    k.add('biwDark', rbox(0.085, 0.05, 0.09, 2, 0.02), hingeX, y, side * (sideZ(y, hingeX) + 0.03));
    k.add('chromeDark', new THREE.CylinderGeometry(0.016, 0.016, 0.07, 8), hingeX - (front ? 0.018 : -0.018), y, side * (sideZ(y, hingeX) + 0.055));
  }
  // inner door frame structure (inner panel + side impact beam + window regulator rail)
  const innerOut = -0.045;
  const innerShape = polyShape(D.outer.map(([x, y]) => [lerp(x, (D.outer[0][0] + D.outer[4][0]) / 2, 0.04), lerp(y, 0.9, 0.03)]), [D.hole.map(([x, y]) => [x, y])]);
  // simple inner panel patch below beltline (dark primer) + impact beam
  const panelShape = polyShape(front ? [[0.98, 0.47], [0.98, 0.98], [-0.0, 0.99], [-0.0, 0.47]] : [[-0.16, 0.47], [-0.16, 0.99], [-1.25, 0.98], [-1.25, 0.47]]);
  k.add('biwDark', bendSide(extrude(panelShape, 0.02, 0.006, 4), side, innerOut));
  // window frame inner flange
  const frameIn = polyShape(D.outer, [D.glass.map(([x, y]) => [x, y])]);
  k.add('biwDark', bendSide(extrude(frameIn, 0.025, 0.006, 4), side, innerOut - 0.012));
  addBeam(k, 'zinc', V3(front ? 0.9 : -0.25, 0.62, side * 0.86), V3(front ? 0.05 : -0.95, 0.62, side * 0.87), 0.05, 0.07);
  // speaker + wiring grommet
  k.add('blackMatte', new THREE.CylinderGeometry(0.085, 0.085, 0.02, 14), front ? 0.62 : -0.72, 0.60, side * (sideZ(0.60, 0.62) - 0.055), Math.PI / 2, 0, 0);
  // window glass (painted / assembled cars only)
  if (glass) {
    const gk = new Kit();
    const gg = bendSide(extrude(polyShape(D.glass), 0.008, 0.002, 4), side, out - 0.012);
    gk.add('glassAuto', gg);
    // black frit border
    const fritShape = polyShape(D.glass, [D.glass.map(([x, y]) => [lerp(x, front ? (front ? 0.47 : -0.7) : -0.7, 0.05), lerp(y, 1.27, 0.04)])]);
    const gGroup = gk.build({ cast: false, name: 'glass' });
    return { door: k.build({ name: 'door' }), glass: gGroup };
  }
  return { door: k.build({ name: 'door' }), glass: null };
}

export function makeHood(paint = null) {
  const k = new Kit();
  const body = paint || 'biw';
  const hoodW = (t) => lerp(0.825, 0.70, t);
  const hoodY = (x, z) => {
    const t = clamp01((x - 1.03) / 1.28); const hw = hoodW(t); const vn = z / hw;
    return lerp(1.012, 0.872, t) + 0.046 * (1 - vn * vn) + 0.018 * Math.exp(-Math.pow((Math.abs(vn) - 0.46) / 0.09, 2)) + 0.03 * t * (1 - t);
  };
  const sheet = solidSheet(16, 14, (u, v) => {
    const x = lerp(1.03, 2.31, u); const z = (v * 2 - 1) * hoodW(u);
    return V3(x, hoodY(x, z), z);
  }, 0.028, true);
  k.add(body, sheet.top); k.add(paint ? 'biwDark' : 'biwDark', sheet.bottom);
  k.add(body, sheet.rim);
  // underside inner frame: perimeter + cross ribs + hinge arms + latch
  const rib = paint ? 'biwDark' : 'biwDark';
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const t0 = i / 6, t1 = (i + 1) / 6; const x0 = lerp(1.10, 2.22, t0), x1 = lerp(1.10, 2.22, t1);
      addBeam(k, rib, V3(x0, hoodY(x0, sz * hoodW(t0) * 0.82) - 0.045, sz * hoodW(t0) * 0.82), V3(x1, hoodY(x1, sz * hoodW(t1) * 0.82) - 0.045, sz * hoodW(t1) * 0.82), 0.045, 0.035);
      addBeam(k, rib, V3(x0, hoodY(x0, sz * 0.16) - 0.045, sz * 0.16), V3(x1, hoodY(x1, sz * 0.16) - 0.045, sz * 0.16), 0.04, 0.03);
    }
  }
  for (const u of [0.25, 0.52, 0.8]) {
    const x = lerp(1.03, 2.31, u); const hw = hoodW(u) * 0.84;
    addBeam(k, rib, V3(x, hoodY(x, -hw) - 0.05, -hw), V3(x, hoodY(x, hw) - 0.05, hw), 0.05, 0.04);
  }
  for (const sz of [-1, 1]) { k.add('biwDark', rbox(0.16, 0.06, 0.07, 2, 0.02), 1.08, 0.965, sz * 0.52); k.add('zinc', new THREE.CylinderGeometry(0.022, 0.022, 0.09, 8), 1.08, 0.99, sz * 0.56); }
  k.add('blackMatte', rbox(1.05, 0.02, 0.92, 2, 0.01), 1.62, 0.86, 0);
  // hood emblem on top front
  k.add('chrome', new THREE.CylinderGeometry(0.055, 0.055, 0.015, 18), 2.10, hoodY(2.10, 0) + 0.012, 0);
  return k.build({ name: 'hood' });
}

export function makeFender(side = 1, paint = null) {
  const k = new Kit();
  const body = paint || 'biw';
  const out = 0.011;
  k.add(body, bendSide(extrude(polyShape(FENDER_PTS, [VENT_HOLE]), 0.048, 0.012, 6), side, out));
  // wheel arch lip (black cladding on assembled cars, steel lip in BIW)
  for (let i = 0; i < 14; i++) {
    const a0 = (i / 14) * Math.PI, a1 = ((i + 1) / 14) * Math.PI;
    const ax0 = 1.47 + 0.475 * Math.cos(a0), ay0 = 0.37 + 0.475 * Math.sin(a0), ax1 = 1.47 + 0.475 * Math.cos(a1), ay1 = 0.37 + 0.475 * Math.sin(a1);
    const p0 = V3(ax0, ay0, side * (sideZ(ay0, ax0) + out + 0.024));
    const p1 = V3(ax1, ay1, side * (sideZ(ay1, ax1) + out + 0.024));
    addBeam(k, paint ? 'blackMatte' : 'biwDark', p0, p1, 0.05, paint ? 0.075 : 0.05);
  }
  // fender vent insert + side repeater
  k.add('blackGloss', new THREE.BoxGeometry(0.115, 0.115, 0.03), 1.14, 0.805, side * (sideZ(0.805, 1.14) + out + 0.022));
  for (let i = 0; i < 3; i++) k.add('chromeDark', new THREE.BoxGeometry(0.09, 0.012, 0.016), 1.14, 0.77 + i * 0.03, side * (sideZ(0.805, 1.14) + out + 0.04));
  // rear edge seal / mounting bolts
  for (const y of [0.62, 0.84]) k.add('zinc', new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8), 1.03, y, side * (sideZ(y, 1.03) + out + 0.022), Math.PI / 2, 0, 0);
  return k.build({ name: 'fender' });
}

export function makeTailgate({ paint = null, glass = false } = {}) {
  const k = new Kit();
  const body = paint || 'biw';
  // lower tailgate skin
  const tg = solidSheet(14, 8, (u, v) => {
    const zn = (1 - u) * 2 - 1; const y = lerp(0.585, 1.125, v);
    const hw = lerp(0.855, 0.815, v);
    const z = zn * hw;
    const x = lerp(-2.215, -2.035, v) - 0.05 * (1 - zn * zn) * Math.sin(clamp01(v) * Math.PI);
    return V3(x, y, z);
  }, 0.034);
  k.add(body, tg.top); k.add('biwDark', tg.bottom); k.add(body, tg.rim);
  // upper frame around rear glass
  const gBot = 1.15, gTop = 1.585;
  const xAt = (y) => lerp(-2.015, -1.475, clamp01((y - 1.125) / (1.62 - 1.125)));
  const hwAt = (y) => lerp(0.78, 0.60, clamp01((y - gBot) / (gTop - gBot)));
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const y0 = lerp(1.125, 1.60, i / 4), y1 = lerp(1.125, 1.60, (i + 1) / 4);
      addBeam(k, body, V3(xAt(y0) - 0.01, y0, sz * (hwAt(Math.max(gBot, y0)) + 0.035)), V3(xAt(y1) - 0.01, y1, sz * (hwAt(Math.min(gTop, y1)) + 0.035)), 0.075, 0.06);
    }
  }
  // top spoiler + high-mount stop lamp
  k.add(body, rbox(0.36, 0.075, 1.50, 2, 0.03), -1.44, 1.645, 0, 0, 0, -0.12);
  k.add('blackGloss', rbox(0.26, 0.035, 1.42, 2, 0.015), -1.50, 1.607, 0, 0, 0, -0.12);
  k.add('ledRed', new THREE.BoxGeometry(0.03, 0.018, 0.62), -1.615, 1.592, 0);
  // black finisher between glass and lower panel
  k.add('blackGloss', rbox(0.055, 0.075, 1.66, 2, 0.018), -2.045, 1.135, 0);
  // inner tailgate frame + gas struts + latch
  for (const sz of [-1, 1]) {
    addBeam(k, 'biwDark', V3(-2.06, 1.14, sz * 0.56), V3(-1.52, 1.56, sz * 0.50), 0.05, 0.045);
    addBeam(k, 'zinc', V3(-2.07, 1.18, sz * 0.66), V3(-1.63, 1.50, sz * 0.60), 0.026, 0.026);
  }
  k.add('biwDark', rbox(0.05, 0.07, 0.86, 2, 0.015), -2.075, 0.80, 0);
  // glass pane (assembled cars)
  if (glass) {
    const gs = solidSheet(14, 8, (u, v) => {
      const zn = (1 - u) * 2 - 1; const y = lerp(gBot - 0.01, gTop + 0.005, v);
      const hw = hwAt(y); const z = zn * hw;
      const x = xAt(y) - 0.05 * (1 - zn * zn) * Math.sin(clamp01(v) * Math.PI * 0.92 + 0.08) - 0.005;
      return V3(x, y, z);
    }, 0.012);
    k.add('glassAuto', gs.top); k.add('frit', gs.rim);
    k.add('frit', new THREE.BoxGeometry(0.03, 0.05, 1.08), xAt(gBot + 0.03) - 0.045, gBot + 0.035, 0);
  }
  return k.build({ name: 'tailgate' });
}

// Create a progressive BIW car: named stage groups + setStage(0..6)
//   stage 1 underbody · 2 +side panels · 3 +roof · 4 +laser-brazed roof ditches
//   stage 5 +closures (doors/hood/fenders/tailgate) · 6 metrology complete
// Geometry is built once per variant (with a placeholder paint slot) and cloned per car.
const BIW_TPL = new Map();
function buildBiwCanonical(glass) {
  const paint = PM.paintSlot;
  const g = new THREE.Group(); g.name = 'BiwCar';
  const stages = {};
  const underbody = makeUnderbody(); underbody.name = 'underbody'; g.add(underbody); stages.underbody = underbody;
  const sides = makeBodySides(paint); sides.name = 'sides'; g.add(sides); stages.sides = sides;
  const roof = makeRoof(paint); roof.name = 'roof'; g.add(roof); stages.roof = roof;
  const closures = new THREE.Group(); closures.name = 'closures'; g.add(closures); stages.closures = closures;
  const add = (grp) => { const ms = []; grp.traverse((o) => { if (o.isMesh) ms.push(o); }); for (const o of ms) closures.add(o); };
  for (const side of [1, -1]) add(makeFender(side, paint));
  add(makeHood(paint));
  const glassGroup = new THREE.Group(); glassGroup.name = 'glass'; closures.add(glassGroup);
  for (const side of [1, -1]) for (const front of [true, false]) {
    const d = makeDoor({ front, side, paint, glass });
    add(d.door); if (d.glass) glassGroup.add(d.glass);
  }
  add(makeTailgate({ paint, glass }));
  const seams = new Kit();
  for (const side of [1, -1]) {
    for (let i = 0; i < 16; i++) {
      const x0 = lerp(-1.37, 0.48, i / 16), x1 = lerp(-1.37, 0.48, (i + 1) / 16);
      const z0 = side * (roofHalfW(x0) - 0.036), z1 = side * (roofHalfW(x1) - 0.036);
      addBeam(seams, 'weldBead', V3(x0, roofY(x0, z0) + 0.016, z0), V3(x1, roofY(x1, z1) + 0.016, z1), 0.02, 0.012);
    }
  }
  const seamG = seams.build({ name: 'seams', cast: false }); closures.add(seamG); stages.seams = seamG;
  const fin = new THREE.Mesh(rbox(0.24, 0.055, 0.06, 2, 0.02), paint); fin.name = 'fin';
  fin.position.set(-1.20, roofY(-1.20, 0) + 0.045, 0); fin.rotation.z = 0.24; closures.add(fin);
  if (glassGroup.children.length === 0) closures.remove(glassGroup);
  // ---- merge into few meshes per material (draw-call optimisation)
  for (const key of ['underbody', 'sides', 'roof']) {
    const src = stages[key]; const flat = flattenGroup(src); flat.name = key; g.remove(src); g.add(flat); stages[key] = flat;
  }
  const direct = new THREE.Group();
  for (const ch of [...closures.children]) if (ch.isMesh) direct.add(ch);
  const flatC = flattenGroup(direct); flatC.name = 'closuresBody'; closures.add(flatC);
  return { group: g, glass };
}

export function createBiwCar({ paint = null, glass = false, cast = true } = {}) {
  const key = glass ? 'g' : 'b';
  let tpl = BIW_TPL.get(key);
  if (!tpl) { tpl = buildBiwCanonical(glass); BIW_TPL.set(key, tpl); }
  const g = tpl.group.clone(true);
  const actual = paint == null ? PM.biw : (typeof paint === 'object' ? paint : getPaintMat(paint));
  g.traverse((o) => {
    if (o.isMesh) {
      if (o.material === PM.paintSlot) o.material = actual;
      o.castShadow = cast; o.receiveShadow = true;
    }
  });
  const stages = {
    underbody: g.getObjectByName('underbody'), sides: g.getObjectByName('sides'), roof: g.getObjectByName('roof'),
    closures: g.getObjectByName('closures'), seams: g.getObjectByName('seams'),
  };
  function setStage(stage) {
    stages.underbody.visible = stage >= 1;
    stages.sides.visible = stage >= 2;
    stages.roof.visible = stage >= 3;
    stages.closures.visible = stage >= 5;
    if (stages.seams) stages.seams.visible = stage >= 4;
  }
  setStage(1);
  return { group: g, stages, setStage };
}

// =============================================================================
// WHEEL + TIRE + BRAKE ASSEMBLY (axis Z, outer face +Z, origin at hub centre)
// =============================================================================
export function makeWheelAssembly({ style = 0 } = {}) {
  const k = new Kit();
  const prof = [
    [0.245, -0.128], [0.30, -0.132], [0.345, -0.125], [0.368, -0.105], [0.372, -0.06], [0.372, 0.06],
    [0.368, 0.105], [0.345, 0.125], [0.30, 0.132], [0.245, 0.128],
  ].map(([r, a]) => new THREE.Vector2(r, a));
  const tire = new THREE.LatheGeometry(prof, 24); tire.rotateX(Math.PI / 2);
  k.add('tire', tire);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    for (const s of [-1, 1]) k.add('tread', new THREE.BoxGeometry(0.055, 0.012, 0.085), Math.cos(a) * 0.373, Math.sin(a) * 0.373, s * 0.058 - 0.012, 0, 0, a + Math.PI / 2 + s * 0.22);
  }
  for (const s of [1, -1]) { k.add('tread', new THREE.TorusGeometry(0.318, 0.006, 5, 26), 0, 0, s * 0.126); k.add('tread', new THREE.TorusGeometry(0.282, 0.005, 5, 26), 0, 0, s * 0.130); }
  k.add('rim', (() => { const g = new THREE.CylinderGeometry(0.246, 0.246, 0.225, 28, 1, true); g.rotateX(Math.PI / 2); return g; })(), 0, 0, -0.005);
  k.add('rimDark', (() => { const g = new THREE.CylinderGeometry(0.225, 0.225, 0.03, 26); g.rotateX(Math.PI / 2); return g; })(), 0, 0, 0.098);
  k.add('rim', new THREE.TorusGeometry(0.238, 0.013, 6, 26), 0, 0, 0.118);
  k.add('rimDark', new THREE.TorusGeometry(0.248, 0.008, 5, 26), 0, 0, 0.124);
  const spokeMat = style === 1 ? 'rimDark' : style === 2 ? 'rimBronze' : 'rim';
  const nSpokes = style === 1 ? 5 : 10;
  for (let i = 0; i < nSpokes; i++) {
    const base = style === 1 ? (i / 5) * Math.PI * 2 : (Math.floor(i / 2) / 5) * Math.PI * 2 + (i % 2 ? 0.17 : -0.17);
    const len = style === 1 ? 0.185 : 0.19, wd = style === 1 ? 0.078 : 0.036;
    const g = new THREE.BoxGeometry(len * 0.97, wd, 0.028);
    g.translate(0.142, 0, 0.108); g.rotateZ(base);
    k.add(spokeMat, g);
    if (style !== 1) { const g2 = new THREE.BoxGeometry(0.065, wd * 0.72, 0.022); g2.translate(0.058, 0, 0.115); g2.rotateZ(base); k.add('rimDark', g2); }
  }
  const hub = new THREE.CylinderGeometry(0.082, 0.09, 0.045, 22); hub.rotateX(Math.PI / 2); k.add(style === 2 ? 'rimBronze' : 'rimDark', hub, 0, 0, 0.112);
  const cap = new THREE.CylinderGeometry(0.04, 0.044, 0.016, 20); cap.rotateX(Math.PI / 2); k.add('blackGloss', cap, 0, 0, 0.139);
  k.add('chrome', new THREE.TorusGeometry(0.032, 0.005, 6, 20), 0, 0, 0.147);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.31; const lug = new THREE.CylinderGeometry(0.016, 0.018, 0.028, 6); lug.rotateX(Math.PI / 2); k.add('chrome', lug, Math.cos(a) * 0.057, Math.sin(a) * 0.057, 0.128); }
  k.add('chrome', new THREE.CylinderGeometry(0.008, 0.008, 0.035, 8), 0.205, 0.04, 0.118, Math.PI / 2, 0, 0);
  const disc = new THREE.CylinderGeometry(0.198, 0.198, 0.026, 22); disc.rotateX(Math.PI / 2); k.add('brake', disc, 0, 0, 0.012);
  const hat = new THREE.CylinderGeometry(0.088, 0.095, 0.06, 20); hat.rotateX(Math.PI / 2); k.add('rimDark', hat, 0, 0, 0.04);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.add('rimDark', new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6), Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.012, Math.PI / 2, 0, 0); }
  const cal = new THREE.BoxGeometry(0.15, 0.085, 0.075); k.add('caliper', cal, -0.115, 0.105, 0.028, 0, 0, 0.72);
  k.add('biwDark', new THREE.BoxGeometry(0.05, 0.09, 0.06), -0.19, 0.07, 0.01, 0, 0, 0.72);
  return k.build({ name: 'wheel' });
}

// =============================================================================
// CORNER SUSPENSION MODULE (origin at wheel hub centre; +Z outboard)
// =============================================================================
export function makeSuspensionCorner({ front = true, side = 1, wheelStyle = 0 } = {}) {
  const k = new Kit();
  // upright / knuckle + hub
  const hub = new THREE.CylinderGeometry(0.085, 0.085, 0.55, 18); hub.rotateX(Math.PI / 2); k.add('aluCast', hub, 0, 0, -0.02);
  k.add('biwDark', rbox(0.16, 0.30, 0.11, 2, 0.035), 0, 0.06, -0.085);
  // brake disc + hat + caliper (inboard of wheel, visible when wheel removed)
  const disc = new THREE.CylinderGeometry(0.195, 0.195, 0.028, 30); disc.rotateX(Math.PI / 2); k.add('brake', disc, 0, 0, 0.02);
  const hat = new THREE.CylinderGeometry(0.085, 0.09, 0.06, 18); hat.rotateX(Math.PI / 2); k.add('rimDark', hat, 0, 0, 0.035);
  k.add('caliper', rbox(0.15, 0.085, 0.075, 2, 0.028), -0.115, 0.105, 0.035, 0, 0, 0.72);
  // drive shaft + CV boots
  k.add('steelDark', new THREE.CylinderGeometry(0.024, 0.024, 0.42, 10), 0, 0.0, -0.30, Math.PI / 2, 0, 0);
  for (const zz of [-0.09, -0.50]) {
    const boot = new THREE.CylinderGeometry(front ? 0.062 : 0.05, 0.042, 0.11, 12); boot.rotateX(Math.PI / 2); k.add('rubber', boot, 0, 0.0, zz);
  }
  // spring + damper (strut for front, separate damper for rear)
  const sx = front ? 0.0 : 0.05, sz = front ? 0.0 : -0.16, topY = 0.56;
  if (front) {
    const damper = new THREE.CylinderGeometry(0.042, 0.046, 0.42, 14); k.add('steelDark', damper, sx, 0.25, sz);
    k.add('biwDark', new THREE.CylinderGeometry(0.028, 0.028, 0.22, 10), sx, 0.50, sz);
    k.add('aluCast', new THREE.CylinderGeometry(0.11, 0.12, 0.05, 16), sx, 0.585, sz);
    k.add('zinc', new THREE.CylinderGeometry(0.05, 0.05, 0.035, 12), sx, 0.625, sz);
    k.add('biwDark', new THREE.CylinderGeometry(0.10, 0.10, 0.02, 16), sx, 0.61, sz);
    // coil spring (helix tube)
    k.add('biwDark', helix(0.072, 0.34, 5.2, 0.016), sx, 0.33, sz);
    // lower control arm (L-shape) + ball joint + ARB link
    addBeam(k, 'aluDark', V3(0.06, -0.14, -0.05), V3(0.10, -0.10, -0.50), 0.055, 0.035);
    addBeam(k, 'aluDark', V3(-0.10, -0.13, -0.05), V3(-0.04, -0.10, -0.50), 0.05, 0.032);
    k.add('zinc', new THREE.SphereGeometry(0.04, 10, 8), 0.02, -0.13, -0.04);
    addBeam(k, 'steelDark', V3(0.06, -0.02, -0.35), V3(0.06, 0.34, -0.32), 0.026, 0.026);
    k.add('biwDark', new THREE.CylinderGeometry(0.032, 0.032, 0.05, 10), 0.06, -0.10, -0.46, Math.PI / 2, 0, 0);
    k.add('biwDark', new THREE.CylinderGeometry(0.032, 0.032, 0.05, 10), 0.06, -0.10, -0.56, Math.PI / 2, 0, 0);
  } else {
    const damper = new THREE.CylinderGeometry(0.036, 0.04, 0.40, 12); k.add('steelDark', damper, 0.10, 0.24, -0.18);
    k.add('biwDark', new THREE.CylinderGeometry(0.085, 0.085, 0.30, 14), 0.10, 0.28, -0.18);
    k.add('biwDark', helix(0.065, 0.32, 5.0, 0.015), 0.10, 0.28, -0.18);
    k.add('aluCast', new THREE.CylinderGeometry(0.09, 0.09, 0.04, 14), 0.10, 0.48, -0.18);
    // multi-link rear arms
    addBeam(k, 'aluDark', V3(0.08, -0.14, -0.04), V3(0.12, -0.09, -0.46), 0.05, 0.034);
    addBeam(k, 'aluDark', V3(-0.09, -0.12, -0.04), V3(-0.08, -0.08, -0.46), 0.045, 0.03);
    addBeam(k, 'aluDark', V3(0.02, 0.16, -0.06), V3(0.02, 0.14, -0.42), 0.04, 0.03);
    addBeam(k, 'steelDark', V3(0.10, 0.02, -0.34), V3(0.10, 0.34, -0.30), 0.024, 0.024);
    addBeam(k, 'steelDark', V3(-0.08, -0.06, -0.24), V3(-0.10, 0.14, -0.24), 0.022, 0.022);
    k.add('zinc', new THREE.SphereGeometry(0.038, 10, 8), 0.0, -0.13, -0.04);
  }
  // wheel (optional) — axis along Z, outward face +Z
  if (wheelStyle !== false) {
    const w = makeWheelAssembly({ style: wheelStyle });
    w.position.set(0, 0, 0); w.rotation.y = side > 0 ? 0 : Math.PI;
    const holder = new THREE.Group(); holder.add(k.build({ name: 'corner' })); holder.add(w);
    return holder;
  }
  return k.build({ name: 'corner' });
}

function helix(radius, height, turns, tube) {
  const pts = [];
  const N = Math.round(turns * 14);
  for (let i = 0; i <= N; i++) { const t = i / N, a = t * turns * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * radius, t * height, Math.sin(a) * radius)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, tube, 6, false);
}

// =============================================================================
// SUBFRAME (origin at centre, y=0 at mount plane)
// =============================================================================
export function makeSubframe({ front = true } = {}) {
  const k = new Kit();
  const L = front ? 1.10 : 1.00, W = 0.92;
  for (const sz of [-1, 1]) {
    addBeam(k, 'aluDark', V3(-L / 2, 0, sz * W / 2), V3(L / 2, 0, sz * W / 2), 0.09, 0.10);
    for (const sx of [-0.38, 0.38]) k.add('biwDark', rbox(0.10, 0.12, 0.14, 2, 0.03), sx * L, -0.02, sz * W / 2);
    k.add('rubber', new THREE.CylinderGeometry(0.05, 0.055, 0.06, 12), -L / 2 + 0.10, 0.06, sz * W / 2);
    k.add('rubber', new THREE.CylinderGeometry(0.05, 0.055, 0.06, 12), L / 2 - 0.10, 0.06, sz * W / 2);
  }
  for (const sx of [-1, 1]) addBeam(k, 'aluDark', V3(sx * L / 2, 0, -W / 2), V3(sx * L / 2, 0, W / 2), 0.08, 0.085);
  // diagonal braces + centre cross member
  addBeam(k, 'aluDark', V3(-L / 2, -0.01, -W / 2), V3(-L / 6, -0.01, W / 2), 0.05, 0.05);
  addBeam(k, 'aluDark', V3(L / 2, -0.01, W / 2), V3(L / 6, -0.01, -W / 2), 0.05, 0.05);
  k.add('aluDark', rbox(0.16, 0.07, W, 2, 0.025), 0, 0.01, 0);
  // control arm mounting clevises
  for (const sz of [-1, 1]) for (const sx of [-0.32, 0.32]) { k.add('zinc', new THREE.CylinderGeometry(0.028, 0.028, 0.10, 10), sx * L, 0.0, sz * (W / 2 + 0.06), Math.PI / 2, 0, 0); }
  // steering rack (front) or rear brace
  if (front) { addBeam(k, 'aluCast', V3(0.20, 0.07, -0.42), V3(0.20, 0.07, 0.42), 0.07, 0.07); for (const sz of [-1, 1]) k.add('rubber', new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10), 0.20, 0.07, sz * 0.48, Math.PI / 2, 0, 0); }
  return k.build({ name: front ? 'frontSubframe' : 'rearSubframe' });
}

// =============================================================================
// BATTERY MODULE (prismatic cells + busbars + BMS slave), origin bottom centre
// =============================================================================
export function makeBatteryModule() {
  const k = new Kit();
  // module frame / end plates
  k.add('batteryGrey', rbox(0.30, 0.075, 0.64, 2, 0.012), 0, 0.038, 0);
  for (const sz of [-1, 1]) k.add('alu', rbox(0.305, 0.155, 0.024, 2, 0.008), 0, 0.082, sz * 0.325);
  for (const sx of [-1, 1]) k.add('aluDark', rbox(0.016, 0.13, 0.62, 2, 0.006), sx * 0.153, 0.082, 0);
  // prismatic cell tops wrapped in blue film (visible between cooling fins)
  for (let i = 0; i < 8; i++) {
    const zc = -0.245 + i * 0.07;
    k.add('batteryBlue', rbox(0.262, 0.115, 0.062, 2, 0.01), 0, 0.082, zc);
    k.add('cellCan', new THREE.BoxGeometry(0.05, 0.012, 0.032), -0.088, 0.144, zc + 0.012);
    k.add('cellCan', new THREE.BoxGeometry(0.05, 0.012, 0.032), 0.088, 0.144, zc - 0.012);
  }
  // top carrier plate + copper busbars linking adjacent cells
  k.add('batteryGrey', rbox(0.29, 0.018, 0.60, 2, 0.008), 0, 0.146, 0);
  for (let i = 0; i < 7; i++) {
    const zc = -0.21 + i * 0.07;
    const side = i % 2 ? 1 : -1;
    k.add('copper', rbox(0.065, 0.012, 0.038, 2, 0.004), side * 0.088, 0.158, zc + 0.034);
  }
  // BMS slave board + connector + label
  k.add('bmsGreen', rbox(0.055, 0.02, 0.22, 2, 0.006), 0.112, 0.158, 0.02);
  k.add('blackMatte', new THREE.BoxGeometry(0.04, 0.03, 0.05), 0.118, 0.162, -0.12);
  k.add('zinc', rbox(0.16, 0.008, 0.11, 2, 0.004), -0.04, 0.157, 0.21);
  // side thermal pad + lifting handles
  for (const sx of [-1, 1]) k.add('coolPlate', new THREE.BoxGeometry(0.012, 0.07, 0.50), sx * 0.158, 0.085, 0);
  return k.build({ name: 'batteryModule' });
}

// =============================================================================
// BATTERY PACK (tray + 12 modules + busbars + BMS/HV box + lid), origin bottom
// =============================================================================
function buildBatteryPackRaw({ cover = true, moduleCount = 12 } = {}) {
  const g = new THREE.Group(); g.name = 'BatteryPack';
  const kt = new Kit();
  // tray floor, perimeter frame, mounting flange
  kt.add('aluDark', rbox(2.32, 0.035, 1.54, 2, 0.012), 0, 0.018, 0);
  kt.add('alu', rbox(2.36, 0.095, 0.045, 2, 0.014), 0, 0.065, 0.77);
  kt.add('alu', rbox(2.36, 0.095, 0.045, 2, 0.014), 0, 0.065, -0.77);
  kt.add('alu', rbox(0.045, 0.095, 1.56, 2, 0.014), 1.17, 0.065, 0);
  kt.add('alu', rbox(0.045, 0.095, 1.56, 2, 0.014), -1.17, 0.065, 0);
  kt.add('steelLight', rbox(2.42, 0.022, 1.66, 2, 0.008), 0, 0.114, 0);
  // internal cross beams + cooling plate + coolant ports
  for (const x of [-0.72, -0.24, 0.24, 0.72]) kt.add('aluDark', new THREE.BoxGeometry(0.035, 0.075, 1.48), x, 0.07, 0);
  for (const z of [-0.385, 0, 0.385]) kt.add('aluDark', new THREE.BoxGeometry(2.24, 0.06, 0.035), 0, 0.07, z);
  kt.add('coolPlate', rbox(2.2, 0.025, 1.40, 2, 0.01), 0, -0.012, 0);
  for (const z of [-0.5, 0.5]) { const p = new THREE.CylinderGeometry(0.032, 0.032, 0.07, 12); p.rotateZ(Math.PI / 2); kt.add('alu', p, 1.20, 0.02, z); kt.add('cyanPipe', new THREE.CylinderGeometry(0.024, 0.024, 0.03, 10), 1.235, 0.02, z, 0, 0, Math.PI / 2); }
  // mounting tabs
  for (const sx of [-0.85, -0.3, 0.3, 0.85]) for (const sz of [-1, 1]) { kt.add('zinc', new THREE.BoxGeometry(0.13, 0.022, 0.10), sx, 0.112, sz * 0.86); kt.add('zinc', new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), sx, 0.125, sz * 0.86); }
  const tray = kt.build({ name: 'tray' }); g.add(tray);
  // modules group (6 columns × 2 rows)
  const modsGroup = new THREE.Group(); modsGroup.name = 'modules'; g.add(modsGroup);
  const modTemplate = makeBatteryModule();
  const mods = [];
  let mi = 0;
  for (let c = 0; c < 6; c++) for (let r = 0; r < 2; r++) {
    const m = modTemplate.clone(true);
    m.position.set(-0.90 + c * 0.36, 0.115, r === 0 ? 0.375 : -0.375);
    m.visible = mi < moduleCount; modsGroup.add(m); mods.push(m); mi++;
  }
  // busbars group: copper links between modules + row jumpers
  const kb = new Kit();
  for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) {
    kb.add('copper', rbox(0.075, 0.016, 0.42, 2, 0.005), -0.72 + c * 0.36, 0.288, r === 0 ? 0.405 : -0.405);
    kb.add('copper', rbox(0.075, 0.016, 0.42, 2, 0.005), -0.72 + c * 0.36, 0.288, r === 0 ? 0.345 : -0.345);
  }
  kb.add('copper', rbox(0.065, 0.016, 0.40, 2, 0.005), -0.66, 0.30, 0.0); // row jumper
  kb.add('copper', rbox(0.065, 0.016, 0.40, 2, 0.005), 0.72, 0.30, 0.0);
  const busbars = kb.build({ name: 'busbars' }); g.add(busbars);
  // BMS / HV junction box at front edge
  const kh = new Kit();
  kh.add('machineDark', rbox(0.22, 0.11, 1.02, 2, 0.03), 1.03, 0.245, 0);
  kh.add('alu', rbox(0.235, 0.02, 1.04, 2, 0.01), 1.03, 0.31, 0);
  for (const z of [-0.28, 0.28]) {
    kh.add('orangeHVGloss', rbox(0.12, 0.085, 0.15, 2, 0.025), 1.06, 0.375, z);
    kh.add('orangeHV', rbox(0.09, 0.03, 0.11, 2, 0.01), 1.06, 0.425, z);
    kh.add('copper', new THREE.BoxGeometry(0.035, 0.11, 0.065), 1.02, 0.36, z);
  }
  kh.add('yellowHV', rbox(0.16, 0.045, 0.22, 2, 0.015), 1.03, 0.338, 0.0);
  kh.add('ledGreen', new THREE.BoxGeometry(0.028, 0.018, 0.05), 1.145, 0.255, 0.42);
  kh.add('ledRed', new THREE.BoxGeometry(0.028, 0.018, 0.05), 1.145, 0.255, 0.34);
  const hvbox = kh.build({ name: 'hvbox' }); g.add(hvbox);
  // lid (separate group)
  const kl = new Kit();
  kl.add('rimMat', (() => { const s = solidSheet(18, 12, (u, v) => {
    const x = lerp(-1.18, 1.18, u), z = lerp(-0.79, 0.79, v);
    const edge = Math.pow(Math.abs(z / 0.79), 3) * 0.012;
    return V3(x, 0.325 - edge, z);
  }, 0.028); return s.top; })());
  kl.add('aluDark', (() => { const s = solidSheet(18, 12, (u, v) => {
    const x = lerp(-1.18, 1.18, u), z = lerp(-0.79, 0.79, v);
    const edge = Math.pow(Math.abs(z / 0.79), 3) * 0.012;
    return V3(x, 0.325 - edge, z);
  }, 0.028); return s.bottom; })());
  for (const z of [-0.45, -0.15, 0.15, 0.45]) kl.add('rimMat', rbox(2.18, 0.018, 0.075, 2, 0.008), 0, 0.332, z);
  for (const sx of [-1.1, -0.66, -0.22, 0.22, 0.66, 1.1]) for (const sz of [-0.80, 0.80]) kl.add('zinc', new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), sx, 0.33, sz);
  for (let i = 0; i < 5; i++) { kl.add('zinc', new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), -1.19, 0.33, -0.6 + i * 0.3); kl.add('zinc', new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), 1.19, 0.33, -0.6 + i * 0.3); }
  kl.add('safetyYellow', rbox(0.30, 0.012, 0.19, 2, 0.004), -0.52, 0.346, 0.42);
  kl.add('blackMatte', rbox(0.11, 0.016, 0.07, 2, 0.004), -0.52, 0.352, 0.42);
  kl.add('orangeHVGloss', rbox(0.34, 0.012, 0.08, 2, 0.004), 0.40, 0.346, -0.56);
  const lidRaw = kl.build({ name: 'lid' }); lidRaw.visible = cover; g.add(lidRaw);
  const flatMods = flattenGroup(modsGroup); flatMods.name = 'modules'; g.remove(modsGroup); g.add(flatMods);
  const lid = flattenGroup(lidRaw); lid.name = 'lid'; lid.visible = cover; g.remove(lidRaw); g.add(lid);
  g.userData.pack = { tray, modulesGroup: flatMods, modules: [], busbars, hvbox, lid };
  return g;
}

// Cached battery pack: six packs on the line, AGV payloads and the marriage car all share one geometry set.
let PACK_TPL = null;
export function makeBatteryPack({ cover = true, moduleCount = 12 } = {}) {
  if (!PACK_TPL) PACK_TPL = buildBatteryPackRaw({ cover: true, moduleCount: 12 });
  const g = PACK_TPL.clone(true);
  const tray = g.getObjectByName('tray'), modules = g.getObjectByName('modules'), busbars = g.getObjectByName('busbars'), hvbox = g.getObjectByName('hvbox'), lid = g.getObjectByName('lid');
  lid.visible = cover;
  g.userData.pack = { tray, modulesGroup: modules, modules: [], busbars, hvbox, lid };
  return g;
}

// =============================================================================
// E-DRIVE UNIT (motor + stator copper + reducer + inverter), origin bottom centre
// =============================================================================
export function makeEDrive() {
  const k = new Kit();
  // motor housing with cooling fins (axis X)
  const motor = new THREE.CylinderGeometry(0.205, 0.205, 0.44, 22); motor.rotateZ(Math.PI / 2); k.add('aluCast', motor, -0.04, 0.25, 0);
  for (let i = 0; i < 8; i++) { const fin = new THREE.CylinderGeometry(0.222, 0.222, 0.022, 22); fin.rotateZ(Math.PI / 2); k.add('aluDark', fin, -0.22 + i * 0.052, 0.25, 0); }
  // end bells + copper hairpin windings peeking out
  for (const sx of [-0.275, 0.195]) {
    const bell = new THREE.CylinderGeometry(0.185, 0.20, 0.055, 20); bell.rotateZ(Math.PI / 2); k.add('aluCast', bell, sx, 0.25, 0);
    k.add('copperW', new THREE.TorusGeometry(0.135, 0.032, 8, 22), sx + (sx < 0 ? -0.04 : 0.04), 0.25, 0, 0, Math.PI / 2, 0);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.add('copperW', rbox(0.06, 0.03, 0.035, 2, 0.01), sx + (sx < 0 ? -0.055 : 0.055), 0.25 + Math.sin(a) * 0.17, Math.cos(a) * 0.17, a, 0, 0); }
  }
  // rotor shaft
  const shaft = new THREE.CylinderGeometry(0.038, 0.038, 0.96, 12); shaft.rotateZ(Math.PI / 2); k.add('steelLight', shaft, 0.08, 0.25, 0);
  // reduction gear housing with ribs + output flanges
  k.add('aluCast', rbox(0.36, 0.46, 0.40, 2, 0.14), 0.24, 0.24, 0);
  k.add('aluDark', rbox(0.41, 0.03, 0.42, 2, 0.012), 0.24, 0.30, 0);
  for (const sz of [-1, 1]) { const out = new THREE.CylinderGeometry(0.075, 0.088, 0.18, 14); out.rotateX(Math.PI / 2); k.add('alu', out, 0.24, 0.26, sz * 0.27); k.add('rubber', new THREE.TorusGeometry(0.07, 0.018, 6, 16), 0.24, 0.26, sz * 0.37); }
  // inverter on top with HV orange connectors
  k.add('machineDark', rbox(0.42, 0.13, 0.46, 2, 0.04), 0.0, 0.52, 0);
  k.add('alu', rbox(0.36, 0.028, 0.40, 2, 0.01), 0.0, 0.595, 0);
  for (const sz of [-0.14, 0.14]) { k.add('orangeHVGloss', rbox(0.085, 0.07, 0.11, 2, 0.02), 0.14, 0.64, sz); k.add('orangeHV', new THREE.BoxGeometry(0.07, 0.025, 0.08), 0.14, 0.68, sz); }
  k.add('blackMatte', new THREE.BoxGeometry(0.05, 0.01, 0.20), -0.06, 0.61, 0);
  k.add('safetyYellow', new THREE.CylinderGeometry(0.026, 0.026, 0.03, 10), -0.14, 0.615, 0.14);
  // mounts + cooling ports
  for (const [mx, mz] of [[-0.14, 0.24], [-0.14, -0.24], [0.36, 0.16], [0.36, -0.16]]) { k.add('aluDark', rbox(0.09, 0.10, 0.08, 2, 0.02), mx, 0.12, mz); k.add('rubber', new THREE.CylinderGeometry(0.032, 0.032, 0.085, 10), mx, 0.07, mz); }
  for (const sz of [-0.30, 0.30]) { const port = new THREE.CylinderGeometry(0.024, 0.024, 0.06, 10); port.rotateX(Math.PI / 2); k.add('alu', port, -0.13, 0.33, sz); }
  return k.build({ name: 'eDrive' });
}

// =============================================================================
// TEXTURES FOR PLATES / SCREENS / WORDMARKS
// =============================================================================
let TEX = null;
function textures() {
  if (TEX) return TEX;
  const mk = (w, h, fn) => { const t = makeCanvasTexture(w, h, fn); t.anisotropy = 4; return t; };
  // license plate
  const plate = mk(440, 140, (c, W, H) => {
    c.fillStyle = '#1b56a6'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#f2f5f8'; c.lineWidth = 6; c.strokeRect(8, 8, W - 16, H - 16);
    c.fillStyle = '#f4f7fa'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 86px ' + FONT_DISPLAY; c.fillText('沪A·E7001', W / 2, H / 2 + 4);
    c.font = '700 22px ' + FONT_DISPLAY; c.fillText('AETHER E7  ·  ZERO EMISSION', W / 2, H - 24);
  });
  // touchscreen UI (AETHER OS)
  const screenMain = mk(768, 512, (c, W, H) => {
    c.fillStyle = '#07121d'; c.fillRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0c3b63'); g.addColorStop(1, '#061019'); c.fillStyle = g; c.fillRect(0, 0, W, 96);
    c.fillStyle = '#eaf5ff'; c.font = '700 38px ' + FONT_DISPLAY; c.textBaseline = 'middle'; c.fillText('AETHER OS  12:48', 26, 48);
    c.fillStyle = '#58d8ee'; c.font = '600 22px ' + FONT_DISPLAY; c.textAlign = 'right'; c.fillText('25.5°C  ·  5G', W - 26, 50); c.textAlign = 'left';
    // nav map panel
    c.fillStyle = '#0a2233'; c.fillRect(26, 120, 430, 366);
    c.strokeStyle = 'rgba(90,160,200,0.35)'; c.lineWidth = 3; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(26, 140 + i * 44); c.lineTo(456, 120 + i * 52); c.stroke(); }
    for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(50 + i * 62, 120); c.lineTo(10 + i * 70, 486); c.stroke(); }
    c.strokeStyle = '#58d8ee'; c.lineWidth = 7; c.beginPath(); c.moveTo(84, 456); c.quadraticCurveTo(180, 330, 260, 320); c.quadraticCurveTo(340, 310, 392, 176); c.stroke();
    c.fillStyle = '#ff7a2a'; c.beginPath(); c.arc(392, 176, 13, 0, 7); c.fill();
    c.fillStyle = '#eaf5ff'; c.font = '600 21px ' + FONT_CN; c.fillText('AETHER 超级充电站 · 2.4 km', 44, 150);
    // cards
    const cards = [['电量 SOC', '78%', '#3ee6a6'], ['续航', '612 km', '#58d8ee'], ['能耗', '13.8', '#f2b90f']];
    cards.forEach((cd, i) => {
      c.fillStyle = '#0d1d2c'; c.fillRect(480, 120 + i * 124, 262, 108);
      c.fillStyle = '#7c93a6'; c.font = '600 22px ' + FONT_CN; c.fillText(cd[0], 498, 152 + i * 124);
      c.fillStyle = cd[2]; c.font = '800 44px ' + FONT_DISPLAY; c.fillText(cd[1], 498, 198 + i * 124);
    });
    c.fillStyle = '#12293b'; c.fillRect(26, 498, 716, 14); // progress
  });
  const screenCluster = mk(512, 160, (c, W, H) => {
    c.fillStyle = '#050d15'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(88,216,238,0.5)'; c.lineWidth = 5;
    c.beginPath(); c.arc(256, 132, 104, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    c.fillStyle = '#eaf5ff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 72px ' + FONT_DISPLAY; c.fillText('128', 256, 92);
    c.font = '600 20px ' + FONT_DISPLAY; c.fillStyle = '#7fd9ea'; c.fillText('km/h  ·  READY  ·  D', 256, 140);
    c.fillStyle = '#3ee6a6'; c.fillRect(26, 26, 10, 108); c.fillRect(W - 36, 26, 10, 108);
  });
  const wordAether = mk(640, 96, (c, W, H) => {
    c.clearRect(0, 0, W, H); c.fillStyle = '#e8edf1'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 74px ' + FONT_DISPLAY; c.fillText('A E T H E R', W / 2, H / 2 + 4);
  });
  TEX = { plate, screenMain, screenCluster, wordAether };
  return TEX;
}
function screenMaterial(kind) {
  const t = textures();
  const mat = new THREE.MeshBasicMaterial({ map: kind === 'cluster' ? t.screenCluster : t.screenMain, toneMapped: false });
  return mat;
}

// =============================================================================
// BUMPERS (front / rear) — painted fascia + detailed inserts
// =============================================================================
export function makeFrontBumper(paint = null) {
  const g = new THREE.Group(); g.name = 'frontBumper';
  const k = new Kit();
  const skin = paint || PM.biw;
  const sheet = solidSheet(26, 8, (u, v) => {
    const th = lerp(-1.32, 1.32, u);
    const cs = Math.pow(Math.max(0, Math.cos(th)), 0.72);
    const x = 2.17 + 0.285 * cs + 0.018 * Math.sin(v * Math.PI) * cs;
    const z = 0.865 * Math.sin(th);
    const y = lerp(0.235, 0.80, v) + 0.03 * Math.sin(v * Math.PI) * (1 - cs);
    return V3(x, y, z);
  }, 0.042);
  k.add(skin, sheet.top); k.add('biwDark', sheet.bottom); k.add(skin, sheet.rim);
  // lower intake + slats + splitter + side air curtains
  k.add('blackMatte', rbox(0.10, 0.22, 1.12, 2, 0.05), 2.435, 0.385, 0);
  for (let i = 0; i < 3; i++) k.add('blackGloss', rbox(0.035, 0.022, 0.98, 2, 0.008), 2.487, 0.33 + i * 0.055, 0);
  k.add('biwDark', rbox(0.66, 0.035, 1.60, 2, 0.02), 2.13, 0.225, 0);
  k.add('blackMatte', rbox(0.25, 0.045, 1.64, 2, 0.02), 2.325, 0.222, 0);
  for (const sz of [-1, 1]) {
    k.add('blackGloss', rbox(0.06, 0.21, 0.13, 2, 0.035), 2.335, 0.40, sz * 0.69, 0, -sz * 0.42, 0);
    k.add('chromeDark', rbox(0.02, 0.022, 0.17, 2, 0.008), 2.385, 0.335, sz * 0.70, 0, -sz * 0.40, 0);
    k.add('blackGloss', rbox(0.03, 0.07, 0.22, 2, 0.02), 2.432, 0.65, sz * 0.58, 0, -sz * 0.24, 0);
    for (const pz of [0.26, 0.50]) k.add('chromeDark', new THREE.CylinderGeometry(0.016, 0.016, 0.025, 10), 2.462 * (pz > 0.4 ? 0.997 : 1.0), 0.565, sz * pz * (0.93), 0, 0, Math.PI / 2);
  }
  // radar + camera + plate + tow hook cover
  k.add('blackGloss', rbox(0.035, 0.10, 0.15, 2, 0.03), 2.46, 0.555, 0);
  k.add('chromeDark', new THREE.BoxGeometry(0.02, 0.075, 0.115), 2.478, 0.555, 0);
  // closed EV nose panel with light bar
  k.add('blackGloss', rbox(0.045, 0.085, 0.98, 2, 0.03), 2.44, 0.705, 0);
  k.add('ledWhite', new THREE.BoxGeometry(0.02, 0.016, 0.86), 2.468, 0.722, 0);
  // plate
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.145), new THREE.MeshBasicMaterial({ map: textures().plate, toneMapped: true }));
  plateMesh.position.set(2.50, 0.505, 0); plateMesh.rotation.y = Math.PI / 2; g.add(plateMesh);
  k.add('blackMatte', rbox(0.025, 0.17, 0.49, 2, 0.015), 2.487, 0.505, 0);
  k.add('biwDark', new THREE.CylinderGeometry(0.042, 0.042, 0.02, 14), 2.465, 0.46, 0.58, 0, 0, Math.PI / 2);
  // air guides behind bumper corners
  for (const sz of [-1, 1]) k.add('blackMatte', rbox(0.16, 0.24, 0.05, 2, 0.02), 2.26, 0.45, sz * 0.62, 0, sz * 0.2, 0);
  g.add(k.build({ name: 'fbKit' }));
  return g;
}

export function makeRearBumper(paint = null) {
  const g = new THREE.Group(); g.name = 'rearBumper';
  const k = new Kit();
  const skin = paint || PM.biw;
  const sheet = solidSheet(26, 8, (u, v) => {
    const th = lerp(-1.32, 1.32, u);
    const cs = Math.pow(Math.max(0, Math.cos(th)), 0.72);
    const x = -(2.17 + 0.285 * cs + 0.018 * Math.sin(v * Math.PI) * cs);
    const z = -0.87 * Math.sin(th);
    const y = lerp(0.265, 0.865, v) + 0.03 * Math.sin(v * Math.PI) * (1 - cs);
    return V3(x, y, z);
  }, 0.042);
  k.add(skin, sheet.top); k.add('biwDark', sheet.bottom); k.add(skin, sheet.rim);
  // diffuser + fins + chrome accent
  k.add('blackMatte', rbox(0.12, 0.17, 1.34, 2, 0.045), -2.405, 0.365, 0);
  for (const z of [-0.42, -0.14, 0.14, 0.42]) k.add('blackGloss', rbox(0.07, 0.15, 0.032, 2, 0.01), -2.462, 0.36, z);
  k.add('chromeDark', rbox(0.025, 0.026, 1.28, 2, 0.01), -2.468, 0.462, 0);
  for (const sz of [-1, 1]) {
    k.add('ledRed', rbox(0.04, 0.028, 0.17, 2, 0.012), -2.40, 0.535, sz * 0.68, 0, sz * 0.38, 0);
    k.add('blackGloss', rbox(0.03, 0.065, 0.24, 2, 0.02), -2.412, 0.70, sz * 0.58, 0, sz * 0.24, 0);
    k.add('blackMatte', rbox(0.18, 0.17, 0.05, 2, 0.02), -2.05, 0.40, sz * 0.72, 0, -sz * 0.25, 0);
    for (const pz of [0.27, 0.50]) k.add('chromeDark', new THREE.CylinderGeometry(0.016, 0.016, 0.025, 10), -2.451, 0.63, sz * pz * 0.93, 0, 0, Math.PI / 2);
  }
  // plate
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.145), new THREE.MeshBasicMaterial({ map: textures().plate, toneMapped: true }));
  plateMesh.position.set(-2.50, 0.695, 0); plateMesh.rotation.y = -Math.PI / 2; g.add(plateMesh);
  k.add('blackMatte', rbox(0.025, 0.17, 0.49, 2, 0.015), -2.486, 0.695, 0);
  k.add('biwDark', new THREE.CylinderGeometry(0.042, 0.042, 0.02, 14), -2.42, 0.545, -0.58, 0, 0, Math.PI / 2);
  // exhaust-style lower valance strip
  k.add('biwDark', rbox(0.60, 0.03, 1.58, 2, 0.02), -2.16, 0.255, 0);
  g.add(k.build({ name: 'rbKit' }));
  return g;
}

// =============================================================================
// LIGHTING UNITS: headlights, tail-light bar, illuminated emblems
// =============================================================================
export function makeFinalLights() {
  const g = new THREE.Group(); g.name = 'lights';
  const k = new Kit();
  for (const sz of [-1, 1]) {
    const z = sz;
    // housing (angled to follow nose) — built in local mirrored coords
    const loc = new Kit();
    loc.add('blackGloss', rbox(0.13, 0.12, 0.46, 2, 0.045), 0, 0, 0);
    for (const dz of [-0.10, 0.055]) {
      const ring = new THREE.CylinderGeometry(0.052, 0.052, 0.035, 20); ring.rotateZ(Math.PI / 2); loc.add('chromeDark', ring, 0.045, 0.002, dz);
      const proj = new THREE.CylinderGeometry(0.038, 0.04, 0.045, 18); proj.rotateZ(Math.PI / 2); loc.add('ledWhite', proj, 0.052, 0.002, dz);
      const bez = new THREE.TorusGeometry(0.046, 0.007, 6, 20); bez.rotateY(Math.PI / 2); loc.add('chrome', bez, 0.062, 0.002, dz);
    }
    // C-shaped DRL blade
    addBeam(loc, 'ledWhite', V3(0.068, 0.052, -0.20), V3(0.068, 0.056, 0.02), 0.016, 0.018);
    addBeam(loc, 'ledWhite', V3(0.068, 0.056, 0.02), V3(0.064, 0.052, 0.21), 0.016, 0.018);
    addBeam(loc, 'ledWhite', V3(0.064, 0.05, 0.21), V3(0.042, -0.005, 0.225), 0.018, 0.018);
    addBeam(loc, 'ledWhite', V3(0.068, -0.046, -0.20), V3(0.068, -0.04, -0.05), 0.014, 0.016);
    loc.add('ledAmber', new THREE.BoxGeometry(0.018, 0.02, 0.07), 0.067, -0.03, 0.16);
    loc.add('lensClear', rbox(0.012, 0.10, 0.43, 2, 0.02), 0.086, 0.0, 0);
    // mirror local Z for left / right
    const src = loc.build();
    const grp = new THREE.Group(); grp.add(src);
    src.scale.z = sz; // mirrored oddly? negative scale flips winding visually but lights are double sided-ish; avoid: rebuild coordinates via scale.x? Use rotation instead
    src.scale.z = 1;
    if (sz < 0) grp.scale.z = -1;
    grp.position.set(2.375, 0.862, sz * 0.615); grp.rotation.y = -sz * 0.36; grp.scale.set(1.08, 1.08, 1.08 * sz);
    g.add(grp);
  }
  // front illuminated emblem on nose panel
  const em = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.018, 22), PM.chrome); em.rotation.z = Math.PI / 2; em.position.set(2.472, 0.705, 0); g.add(em);
  const emLed = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.008, 8, 26), PM.ledWhite); emLed.rotation.y = Math.PI / 2; emLed.position.set(2.478, 0.705, 0); g.add(emLed);
  // ---- rear light bar
  k.add('blackGloss', rbox(0.055, 0.105, 1.70, 2, 0.02), -2.062, 1.075, 0);
  k.add('ledRed', rbox(0.02, 0.016, 1.58, 2, 0.006), -2.092, 1.045, 0);
  for (let i = 0; i < 11; i++) {
    const z = -0.72 + i * 0.144;
    k.add('ledRed', rbox(0.026, 0.042, 0.105, 2, 0.008), -2.092 - 0.012 * (1 - Math.pow(z / 0.8, 2)), 1.088, z);
  }
  for (const sz of [-1, 1]) {
    k.add('ledRed', rbox(0.03, 0.21, 0.042, 2, 0.01), -2.10, 0.975, sz * 0.812, 0, 0, sz * -0.1);
    k.add('blackGloss', rbox(0.045, 0.25, 0.065, 2, 0.015), -2.075, 0.975, sz * 0.812);
    k.add('ledRed', rbox(0.02, 0.04, 0.14, 2, 0.008), -2.12, 0.87, sz * 0.62);
  }
  // rear AETHER wordmark
  const wm = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.108), new THREE.MeshBasicMaterial({ map: textures().wordAether, transparent: true, toneMapped: true, depthWrite: false }));
  wm.position.set(-2.145, 0.92, 0); wm.rotation.y = -Math.PI / 2; g.add(wm);
  g.add(k.build({ name: 'lightsKit' }));
  return g;
}

// =============================================================================
// FINAL EXTERIOR TRIM: mirrors, roof rails, grille badge, wipers, spoiler, etc.
// =============================================================================
export function makeFinalTrim() {
  const k = new Kit();
  // door mirrors (body-colour caps + black base + mirror glass)
  for (const sz of [-1, 1]) {
    k.add('blackMatte', rbox(0.10, 0.045, 0.15, 2, 0.02), 0.88, 1.03, sz * 0.955);
    k.add('blackGloss', rbox(0.11, 0.105, 0.21, 2, 0.045), 0.88, 1.085, sz * 1.045);
    k.add('chrome', rbox(0.085, 0.05, 0.16, 2, 0.02), 0.865, 1.075, sz * 1.15);
    k.add('mirrorGlass', rbox(0.012, 0.072, 0.165, 2, 0.025), 0.835, 1.083, sz * 1.048);
    k.add('ledAmber', rbox(0.018, 0.012, 0.11, 2, 0.005), 0.935, 1.06, sz * 1.10);
  }
  // roof rails (satin aluminium) with feet
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x0 = lerp(-1.28, 0.36, i / 8), x1 = lerp(-1.28, 0.36, (i + 1) / 8);
      addBeam(k, 'chromeDark', V3(x0, roofY(x0, sz * 0.62) + 0.036, sz * 0.625), V3(x1, roofY(x1, sz * 0.62) + 0.036, sz * 0.625), 0.04, 0.024);
    }
    for (const fx of [-1.18, -0.18, 0.32]) k.add('blackMatte', rbox(0.09, 0.04, 0.055, 2, 0.012), fx, roofY(fx, sz * 0.62) + 0.015, sz * 0.615);
  }
  // wipers (driver + passenger) on cowl / windshield base
  addBeam(k, 'blackMatte', V3(1.185, 1.135, 0.20), V3(1.135, 1.18, 0.62), 0.024, 0.014);
  addBeam(k, 'blackMatte', V3(1.19, 1.135, -0.18), V3(1.155, 1.17, 0.12), 0.024, 0.014);
  k.add('blackMatte', new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10), 1.155, 1.145, 0.16);
  // chrome window belt strip along doors (bright trim)
  for (const sz of [-1, 1]) {
    for (const [xa, xb] of [[-1.30, -0.14], [-0.02, 1.02]]) {
      addBeam(k, 'chrome', V3(xa, 1.004, sz * (sideZ(1.004, xa) + 0.062)), V3(xb, 1.004, sz * (sideZ(1.004, xb) + 0.062)), 0.014, 0.02);
    }
  }
  // front fender "AETHER" side badges + rear badges
  for (const sz of [-1, 1]) k.add('chrome', rbox(0.22, 0.028, 0.018, 2, 0.008), 1.14, 0.80, sz * (sideZ(0.80, 1.14) + 0.036));
  // rear spoiler extension lip + shark-fin antenna accent (fin already on closures)
  k.add('blackGloss', rbox(0.10, 0.03, 1.42, 2, 0.012), -1.615, 1.612, 0, 0, 0, -0.12);
  // hood shut-line weather strip + cowl grille
  k.add('blackMatte', rbox(0.10, 0.035, 1.34, 2, 0.015), 0.86, 1.075, 0, 0, 0, -0.06);
  // AETHER hood badge (chrome ring) — on hood front
  k.add('chrome', new THREE.TorusGeometry(0.048, 0.008, 8, 24), 2.06, 0.938, 0, -0.76, 0, 0);
  // lower side skirts (black cladding)
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x0 = lerp(-1.0, 1.0, i / 6), x1 = lerp(-1.0, 1.0, (i + 1) / 6);
      addBeam(k, 'blackMatte', V3(x0, 0.402, sz * (sideZ(0.402, x0) + 0.026)), V3(x1, 0.402, sz * (sideZ(0.402, x1) + 0.026)), 0.045, 0.11);
    }
    k.add('blackMatte', rbox(0.5, 0.075, 0.055, 2, 0.02), 1.63, 0.375, sz * 0.83, 0, 0, 0.04);
    k.add('blackMatte', rbox(0.46, 0.075, 0.055, 2, 0.02), -1.63, 0.375, sz * 0.83, 0, 0, -0.04);
  }
  // charge port flap (left rear quarter)
  k.add('blackGloss', rbox(0.17, 0.15, 0.024, 2, 0.04), -1.62, 0.88, -(sideZ(0.88, -1.62) + 0.03));
  k.add('ledGreen', new THREE.BoxGeometry(0.032, 0.018, 0.012), -1.60, 0.925, -(sideZ(0.88, -1.62) + 0.044));
  return k.build({ name: 'finalTrim' });
}

// =============================================================================
// GLAZING SET: windshield (+ADAS/ mirror), rear glass, side panes, pano roof
// =============================================================================
export function makeGlassSet() {
  const set = new THREE.Group(); set.name = 'glassSet';
  // ---- windshield
  {
    const wind = new THREE.Group(); wind.name = 'windshield';
    const k = new Kit();
    const wsFn = (u, v) => {
      const zn = (1 - u) * 2 - 1;
      const hw = lerp(0.60, 0.755, v), y = lerp(1.60, 1.115, v);
      const x = lerp(0.565, 1.165, v) + 0.078 * (1 - zn * zn) * Math.sin(v * Math.PI) + 0.012;
      return V3(x, y, zn * hw);
    };
    const s = solidSheet(18, 10, wsFn, 0.012);
    k.add('glassAuto', s.top);
    // black frit frame (beams following perimeter)
    for (let i = 0; i < 10; i++) {
      const t0 = i / 10, t1 = (i + 1) / 10;
      const pT0 = wsFn(t0, 0.0), pT1 = wsFn(t1, 0.0), pB0 = wsFn(t0, 1.0), pB1 = wsFn(t1, 1.0), pL0 = wsFn(0.0, t0), pL1 = wsFn(0.0, t1), pR0 = wsFn(1.0, t0), pR1 = wsFn(1.0, t1);
      addBeam(k, 'frit', pT0.clone().add(V3(0.008, 0.004, 0)), pT1.clone().add(V3(0.008, 0.004, 0)), 0.03, 0.022);
      addBeam(k, 'frit', pB0.clone().add(V3(0.006, 0, 0)), pB1.clone().add(V3(0.006, 0, 0)), 0.028, 0.022);
      addBeam(k, 'frit', pL0.clone().add(V3(0.004, 0, -0.01)), pL1.clone().add(V3(0.004, 0, -0.01)), 0.036, 0.022);
      addBeam(k, 'frit', pR0.clone().add(V3(0.004, 0, 0.01)), pR1.clone().add(V3(0.004, 0, 0.01)), 0.036, 0.022);
    }
    // ADAS camera bracket + interior mirror + rain sensor
    k.add('blackMatte', rbox(0.11, 0.075, 0.24, 2, 0.03), 0.72, 1.535, 0);
    k.add('blackGloss', rbox(0.035, 0.045, 0.09, 2, 0.02), 0.665, 1.52, 0);
    k.add('chromeDark', new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), 0.67, 1.49, 0);
    k.add('blackGloss', rbox(0.055, 0.075, 0.26, 2, 0.03), 0.665, 1.435, 0);
    k.add('mirrorGlass', rbox(0.012, 0.06, 0.23, 2, 0.02), 0.69, 1.435, 0);
    k.add('blackMatte', rbox(0.05, 0.025, 0.06, 2, 0.012), 0.72, 1.563, 0);
    wind.add(k.build({ name: 'windK' }));
    set.add(wind);
  }
  // ---- rear glass
  {
    const rg = new THREE.Group(); rg.name = 'rearGlass';
    const k = new Kit();
    const gBot = 1.15, gTop = 1.585;
    const xAt = (y) => lerp(-2.015, -1.475, clamp01((y - 1.125) / (1.62 - 1.125)));
    const hwAt = (y) => lerp(0.78, 0.60, clamp01((y - gBot) / (gTop - gBot)));
    const gFn = (u, v) => {
      const zn = (1 - u) * 2 - 1; const y = lerp(gBot - 0.01, gTop + 0.005, v);
      const hw = hwAt(y), z = zn * hw;
      return V3(xAt(y) - 0.05 * (1 - zn * zn) * Math.sin(clamp01(v) * Math.PI * 0.92 + 0.08) - 0.005, y, z);
    };
    const s = solidSheet(14, 8, gFn, 0.012);
    k.add('glassAuto', s.top);
    for (let i = 0; i < 8; i++) {
      const t0 = i / 8, t1 = (i + 1) / 8;
      addBeam(k, 'frit', gFn(t0, 0).clone().add(V3(-0.004, 0, 0)), gFn(t1, 0).clone().add(V3(-0.004, 0, 0)), 0.03, 0.02);
      addBeam(k, 'frit', gFn(t0, 1).clone().add(V3(-0.004, 0, 0)), gFn(t1, 1).clone().add(V3(-0.004, 0, 0)), 0.03, 0.02);
      addBeam(k, 'frit', gFn(0, t0).clone().add(V3(-0.004, 0, -0.008)), gFn(0, t1).clone().add(V3(-0.004, 0, -0.008)), 0.036, 0.02);
      addBeam(k, 'frit', gFn(1, t0).clone().add(V3(-0.004, 0, 0.008)), gFn(1, t1).clone().add(V3(-0.004, 0, 0.008)), 0.036, 0.02);
    }
    // rear wiper + high-mount camera
    addBeam(k, 'blackMatte', V3(-2.075, 1.04, 0.05), V3(-2.02, 1.115, -0.28), 0.022, 0.015);
    k.add('blackMatte', new THREE.CylinderGeometry(0.026, 0.026, 0.03, 10), -2.075, 1.04, 0.05, 0.5, 0, 0);
    k.add('ledRed', rbox(0.02, 0.018, 0.40, 2, 0.006), -1.50, 1.60, 0);
    rg.add(k.build({ name: 'rgK' }));
    set.add(rg);
  }
  // ---- side glass (door panes + quarter glass + pillar appliques)
  {
    const sg = new THREE.Group(); sg.name = 'sideGlass';
    const k = new Kit();
    for (const side of [1, -1]) {
      for (const front of [true, false]) {
        const D = front ? DOOR_FRONT : DOOR_REAR;
        k.add('glassAuto', bendSide(extrude(polyShape(D.glass), 0.008, 0.001, 4), side, 0.016));
        // black B-pillar gloss applique on the rear edge of front door / front edge of rear door
        const bpx = front ? -0.045 : -0.105;
        const bpShape = polyShape([[bpx - 0.028, 1.03], [bpx + 0.028, 1.03], [bpx + 0.028, front ? 1.575 : 1.56], [bpx - 0.028, front ? 1.575 : 1.56]]);
        k.add('blackGloss', bendSide(extrude(bpShape, 0.012, 0.004, 4), side, 0.047));
      }
      // fixed dark quarter glass on D-pillar
      const q = polyShape([[-1.385, 1.455], [-1.70, 1.395], [-1.845, 1.115], [-1.40, 1.03]]);
      k.add('glassDark', bendSide(extrude(q, 0.012, 0.004, 4), side, 0.046));
      const qt = polyShape([[-1.36, 1.465], [-1.715, 1.402], [-1.715, 1.375], [-1.36, 1.435]]);
      k.add('blackGloss', bendSide(extrude(qt, 0.02, 0.004, 4), side, 0.05));
    }
    sg.add(k.build({ name: 'sideK', cast: false }));
    set.add(sg);
  }
  // ---- panoramic roof glass
  {
    const rg = new THREE.Group(); rg.name = 'roofGlass';
    const k = new Kit();
    const rFn = (u, v) => {
      const x = lerp(-0.98, 0.42, u); const hw = roofHalfW(x) - 0.145; const zn = v * 2 - 1; const z = zn * hw;
      return V3(x, roofY(x, z) + 0.02, z);
    };
    const s = solidSheet(12, 10, rFn, 0.012);
    k.add('glassDark', s.top);
    for (let i = 0; i < 10; i++) {
      const t0 = i / 10, t1 = (i + 1) / 10;
      addBeam(k, 'blackGloss', rFn(t0, 0).clone().add(V3(0, 0.004, -0.016)), rFn(t1, 0).clone().add(V3(0, 0.004, -0.016)), 0.045, 0.022);
      addBeam(k, 'blackGloss', rFn(t0, 1).clone().add(V3(0, 0.004, 0.016)), rFn(t1, 1).clone().add(V3(0, 0.004, 0.016)), 0.045, 0.022);
    }
    for (let j = 0; j < 8; j++) {
      const t0 = j / 8, t1 = (j + 1) / 8;
      addBeam(k, 'blackGloss', rFn(0, t0).clone().add(V3(0, 0.004, 0)), rFn(0, t1).clone().add(V3(0, 0.004, 0)), 0.10, 0.024);
      addBeam(k, 'blackGloss', rFn(1, t0).clone().add(V3(0, 0.004, 0)), rFn(1, t1).clone().add(V3(0, 0.004, 0)), 0.10, 0.024);
    }
    rg.add(k.build({ name: 'roofK', cast: false }));
    set.add(rg);
  }
  return set;
}

// =============================================================================
// SEATS
// =============================================================================
export function makeSeat({ tone = 'leather' } = {}) {
  const g = new THREE.Group(); g.name = 'seat';
  const k = new Kit();
  // rails + base frame + motor
  for (const sz of [-1, 1]) {
    k.add('steelDark', rbox(0.58, 0.04, 0.05, 2, 0.012), 0.0, 0.03, sz * 0.185);
    k.add('zinc', new THREE.BoxGeometry(0.07, 0.05, 0.065), 0.24, 0.03, sz * 0.185);
    k.add('zinc', new THREE.BoxGeometry(0.07, 0.05, 0.065), -0.24, 0.03, sz * 0.185);
  }
  k.add('machineDark', rbox(0.46, 0.06, 0.38, 2, 0.02), 0, 0.085, 0);
  k.add('machineDark', new THREE.CylinderGeometry(0.055, 0.055, 0.12, 12), 0.25, 0.07, 0.12, 0, 0, Math.PI / 2);
  // cushion + thigh + bolsters + insert + piping
  k.add(tone, rbox(0.52, 0.15, 0.50, 2, 0.06), 0.02, 0.215, 0);
  k.add(tone, rbox(0.16, 0.115, 0.44, 2, 0.05), 0.30, 0.20, 0, 0, 0, -0.06);
  for (const sz of [-1, 1]) k.add(tone, rbox(0.48, 0.115, 0.085, 2, 0.04), 0.02, 0.255, sz * 0.245);
  k.add('leatherSoft', rbox(0.40, 0.03, 0.28, 2, 0.013), 0.03, 0.30, 0);
  for (let i = 0; i < 4; i++) k.add('leatherAccent', new THREE.BoxGeometry(0.022, 0.014, 0.29), -0.10 + i * 0.085, 0.316, 0);
  for (const sz of [-1, 1]) { k.add('leatherAccent', new THREE.BoxGeometry(0.44, 0.014, 0.014), 0.03, 0.317, sz * 0.185); k.add('leatherAccent', new THREE.BoxGeometry(0.44, 0.014, 0.014), 0.03, 0.262, sz * 0.29); }
  k.add('plastic', rbox(0.16, 0.10, 0.46, 2, 0.03), -0.255, 0.185, 0);
  k.add('plastic', rbox(0.50, 0.07, 0.035, 2, 0.015), 0.02, 0.15, 0.255);
  // backrest group (hinge at rear of cushion, tilted back 0.26 rad)
  const bk = new Kit();
  bk.add(tone, rbox(0.115, 0.56, 0.46, 2, 0.05), 0, 0.28, 0);
  for (const sz of [-1, 1]) {
    bk.add(tone, rbox(0.135, 0.50, 0.085, 2, 0.04), 0.015, 0.275, sz * 0.235);
    bk.add(tone, rbox(0.12, 0.15, 0.10, 2, 0.04), 0.0, 0.50, sz * 0.205);
    bk.add('leatherAccent', new THREE.BoxGeometry(0.014, 0.42, 0.014), 0.074, 0.27, sz * 0.182);
    bk.add('zinc', new THREE.CylinderGeometry(0.052, 0.052, 0.03, 14), 0, 0.02, sz * 0.255, Math.PI / 2, 0, 0);
  }
  bk.add('leatherSoft', rbox(0.036, 0.40, 0.28, 2, 0.014), 0.058, 0.28, 0);
  for (let i = 0; i < 5; i++) bk.add('leatherSoft', rbox(0.026, 0.014, 0.27, 2, 0.006), 0.076, 0.12 + i * 0.08, 0);
  bk.add('plastic', rbox(0.04, 0.46, 0.40, 2, 0.02), -0.065, 0.27, 0);
  for (const sz of [-1, 1]) bk.add('chrome', new THREE.CylinderGeometry(0.011, 0.011, 0.09, 8), -0.008, 0.60, sz * 0.07);
  bk.add(tone, rbox(0.105, 0.20, 0.27, 2, 0.055), -0.02, 0.68, 0);
  bk.add('leatherAccent', new THREE.BoxGeometry(0.02, 0.026, 0.25, 2, 0.008), 0.036, 0.64, 0);
  bk.add('blackMatte', new THREE.CylinderGeometry(0.032, 0.032, 0.02, 12), -0.02, 0.57, 0.13);
  // seat-belt buckle
  bk.add('blackMatte', rbox(0.06, 0.09, 0.04, 2, 0.014), 0.04, -0.04, 0.275);
  bk.add('ledRed', new THREE.BoxGeometry(0.03, 0.02, 0.012), 0.06, 0.005, 0.295);
  const back = bk.build({ name: 'back' }); back.position.set(-0.20, 0.25, 0); back.rotation.z = 0.27; g.add(back);
  g.add(k.build({ name: 'seatBase' }));
  g.userData.kind = 'seat';
  return g;
}

export function makeRearBench() {
  const g = new THREE.Group(); g.name = 'rearBench';
  const k = new Kit();
  // cushion base + bolsters + inserts
  k.add('leather', rbox(0.56, 0.16, 1.36, 2, 0.06), -0.80, 0.69, 0);
  for (const zc of [0.36, -0.34]) {
    k.add('leatherSoft', rbox(0.46, 0.03, 0.44, 2, 0.013), -0.80, 0.778, zc);
    for (const dx of [-0.15, 0, 0.15]) k.add('leatherAccent', new THREE.BoxGeometry(0.022, 0.014, 0.45), -0.80 + dx, 0.795, zc);
  }
  for (const sz of [-1, 1]) k.add('leather', rbox(0.54, 0.12, 0.085, 2, 0.04), -0.80, 0.735, sz * 0.68);
  k.add('plastic', rbox(0.42, 0.14, 1.30, 2, 0.03), -0.80, 0.575, 0);
  // split backrests (60/40)
  const backs = [[-1.13, 0.98, 0.36, 0.70, 0.30], [-1.13, 0.98, -0.40, 0.56, 0.30]];
  for (const [cx, cy, cz, w, tilt] of backs) {
    const b = new THREE.Group(); const bk = new Kit();
    bk.add('leather', rbox(0.12, 0.56, w, 2, 0.05), 0, 0, 0);
    bk.add('leatherSoft', rbox(0.034, 0.40, w - 0.24, 2, 0.012), 0.062, 0, 0);
    for (const sx of [-0.14, 0, 0.14]) bk.add('leatherAccent', new THREE.BoxGeometry(0.022, 0.024, w - 0.22), 0.08, sx, 0);
    for (const sz of [-1, 1]) bk.add('leather', rbox(0.13, 0.5, 0.075, 2, 0.035), 0.01, 0, sz * (w / 2 - 0.035));
    bk.add('blackMatte', rbox(0.04, 0.44, w - 0.05, 2, 0.02), -0.068, 0, 0);
    for (const hz of (w > 0.62 ? [-0.19, 0.19] : [0])) {
      for (const px of [-0.045, 0.045]) bk.add('chrome', new THREE.CylinderGeometry(0.011, 0.011, 0.09, 8), 0, 0.325, hz + px);
      bk.add('leather', rbox(0.105, 0.19, 0.25, 2, 0.055), 0.0, 0.39, hz);
    }
    const bkg = bk.build(); b.add(bkg);
    b.position.set(cx, cy, cz); b.rotation.z = tilt; g.add(b);
  }
  // centre armrest + buckles + headrests accents
  k.add('leather', rbox(0.42, 0.08, 0.20, 2, 0.03), -0.98, 0.84, -0.02);
  for (const zz of [0.10, -0.50, 0.66]) { k.add('blackMatte', rbox(0.07, 0.10, 0.045, 2, 0.015), -0.68, 0.80, zz); k.add('ledRed', new THREE.BoxGeometry(0.03, 0.02, 0.012), -0.66, 0.845, zz + 0.02); }
  // seat belts (rear)
  addBeam(k, 'seatBelt', V3(-1.34, 1.42, 0.42), V3(-1.05, 0.92, 0.58), 0.045, 0.012);
  addBeam(k, 'seatBelt', V3(-1.34, 1.42, -0.46), V3(-1.02, 0.92, -0.32), 0.045, 0.012);
  g.add(k.build({ name: 'benchK' }));
  return g;
}

// =============================================================================
// STEERING WHEEL (local: XY plane, +Z faces the driver)
// =============================================================================
export function makeSteeringWheel() {
  const k = new Kit();
  k.add('leather', new THREE.TorusGeometry(0.172, 0.024, 10, 32));
  for (const rr of [-0.75, 0.75, Math.PI]) {
    const g = rbox(0.105, 0.036, 0.03, 2, 0.012); g.translate(0.105, 0, 0.003); g.rotateZ(rr); k.add('dashTrim', g);
  }
  k.add('dashSoft', rbox(0.115, 0.105, 0.062, 2, 0.03), 0, 0, 0.008);
  k.add('chrome', new THREE.TorusGeometry(0.032, 0.006, 6, 20), 0, 0, 0.042);
  k.add('blackGloss', new THREE.CylinderGeometry(0.028, 0.028, 0.012, 16), 0, 0, 0.04, Math.PI / 2, 0, 0);
  for (const sx of [-0.16, 0.16]) k.add('dashTrim', rbox(0.03, 0.075, 0.04, 2, 0.012), sx, 0.0, 0.005);
  for (const sx of [-0.055, 0.055]) { const b = new THREE.CylinderGeometry(0.008, 0.008, 0.02, 8); b.rotateX(Math.PI / 2); k.add('ledAmber', b, sx, 0.10, 0.028); }
  k.add('leatherAccent', rbox(0.026, 0.045, 0.014, 2, 0.006), 0, 0.172, 0.02);
  return k.build({ name: 'steeringWheel' });
}

// =============================================================================
// COCKPIT / INTERIOR GROUP (dashboard, steering, console, seats, belts)
// =============================================================================
export function makeCockpitGroup() {
  const g = new THREE.Group(); g.name = 'cockpit';
  const k = new Kit();
  const T = textures();
  // ---- dashboard architecture
  k.add('dashSoft', rbox(0.46, 0.16, 1.62, 2, 0.06), 0.62, 1.015, 0);
  k.add('dashSoft', rbox(0.17, 0.21, 1.60, 2, 0.05), 0.755, 0.875, 0);
  k.add('plastic', rbox(0.15, 0.19, 1.46, 2, 0.04), 0.75, 0.725, 0);
  k.add('dashTrim', rbox(0.024, 0.038, 1.50, 2, 0.012), 0.848, 0.928, 0);
  k.add('ledAmber', rbox(0.012, 0.008, 1.40, 2, 0.003), 0.862, 0.902, 0);
  // driver binnacle + cluster + steering column + wheel
  k.add('dashSoft', rbox(0.25, 0.045, 0.40, 2, 0.03), 0.60, 1.125, 0.40);
  k.add('blackGloss', rbox(0.055, 0.135, 0.36, 2, 0.03), 0.58, 1.045, 0.40);
  k.add('steelDark', new THREE.CylinderGeometry(0.045, 0.05, 0.36, 14), 0.56, 0.975, 0.40, 0, 0, Math.PI / 2);
  for (const sz of [-1, 1]) k.add('blackMatte', rbox(0.14, 0.022, 0.03, 2, 0.008), 0.55, 0.985, 0.40 + sz * 0.06, 0, sz * 0.25, 0);
  // centre touch screen housing
  k.add('blackGloss', rbox(0.045, 0.30, 0.46, 2, 0.03), 0.83, 1.00, 0);
  k.add('chromeDark', rbox(0.02, 0.31, 0.02, 2, 0.006), 0.855, 1.00, 0.235);
  k.add('chromeDark', rbox(0.02, 0.31, 0.02, 2, 0.006), 0.855, 1.00, -0.235);
  // air vents (4) + slats
  for (const [vx, vy, vz] of [[0.848, 0.862, 0.24], [0.848, 0.862, -0.24], [0.805, 0.858, 0.70], [0.805, 0.858, -0.70]]) {
    k.add('chromeDark', rbox(0.03, 0.062, 0.17, 2, 0.02), vx, vy, vz);
    for (const dy of [-0.016, 0.016]) k.add('blackMatte', new THREE.BoxGeometry(0.018, 0.012, 0.14), vx + 0.012, vy + dy, vz);
  }
  // passenger airbag seam + glovebox seam/handle + ambient strip
  k.add('seam', rbox(0.22, 0.008, 0.44, 2, 0.003), 0.70, 1.093, -0.42);
  k.add('seam', rbox(0.012, 0.012, 0.46, 2, 0.003), 0.842, 0.80, -0.42);
  k.add('chrome', rbox(0.024, 0.026, 0.14, 2, 0.01), 0.85, 0.845, -0.42);
  // A-pillar tweeters
  for (const sz of [-1, 1]) k.add('blackMatte', new THREE.CylinderGeometry(0.038, 0.038, 0.025, 12), 0.86, 1.05, sz * 0.72, 0.4, 0, 0);
  // ---- centre console
  k.add('dashSoft', rbox(0.88, 0.30, 0.26, 2, 0.07), 0.20, 0.655, 0);
  k.add('blackGloss', rbox(0.84, 0.05, 0.24, 2, 0.02), 0.20, 0.825, 0);
  k.add('leather', rbox(0.40, 0.075, 0.235, 2, 0.03), -0.10, 0.878, 0);
  for (const sz of [-0.058, 0.058]) {
    k.add('chrome', new THREE.TorusGeometry(0.05, 0.008, 6, 20), 0.34, 0.852, sz, Math.PI / 2, 0, 0);
    k.add('blackMatte', new THREE.CylinderGeometry(0.046, 0.046, 0.012, 18), 0.34, 0.848, sz);
  }
  k.add('carpetMat', rbox(0.19, 0.014, 0.16, 2, 0.008), 0.12, 0.854, 0);
  k.add('chromeDark', rbox(0.06, 0.075, 0.075, 2, 0.025), 0.52, 0.885, 0.04);
  k.add('ledAmber', rbox(0.028, 0.05, 0.028, 2, 0.01), 0.52, 0.93, 0.04);
  k.add('chrome', new THREE.CylinderGeometry(0.036, 0.04, 0.022, 18), 0.53, 0.858, -0.06);
  for (const sz of [-1, 1]) k.add('leather', rbox(0.46, 0.065, 0.03, 2, 0.014), 0.18, 0.80, sz * 0.138);
  // pedal box
  for (const pz of [0.30, 0.38]) { k.add('alu', rbox(0.018, 0.075, 0.045, 2, 0.008), 1.02, 0.56, pz, 0, 0, -0.5); k.add('steelDark', new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), 0.98, 0.68, pz, 0, 0, -0.5); }
  k.add('alu', rbox(0.018, 0.06, 0.09, 2, 0.008), 1.06, 0.58, 0.48, 0, 0, -0.5);
  // front seat belts (B-pillar to buckle)
  for (const sz of [-1, 1]) {
    addBeam(k, 'seatBelt', V3(-0.10, 1.46, sz * 0.775), V3(0.12, 0.86, sz * 0.235), 0.05, 0.012);
    k.add('steelDark', rbox(0.05, 0.09, 0.03, 2, 0.01), -0.10, 1.42, sz * 0.76);
    k.add('chrome', new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10), 0.20, 0.80, sz * 0.30, 0, 0, Math.PI / 2);
  }
  const body = k.build({ name: 'cockpitKit' }); g.add(body);
  // screens (emissive UI)
  const scrMain = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.265), screenMaterial('main'));
  const sw = new THREE.Group(); sw.add(scrMain);
  sw.position.set(0.862, 1.005, 0); sw.rotation.set(0, Math.PI / 2, 0); sw.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), -0.13);
  g.add(sw);
  const scrCluster = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.092), screenMaterial('cluster'));
  const cw = new THREE.Group(); cw.add(scrCluster);
  cw.position.set(0.607, 1.043, 0.40); cw.rotation.set(0, Math.PI / 2, 0);
  g.add(cw);
  // steering wheel
  const swheel = makeSteeringWheel();
  swheel.position.set(0.425, 1.005, 0.40);
  swheel.rotation.set(0, -Math.PI / 2, 0);
  swheel.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), -0.34);
  g.add(swheel);
  // front seats
  const seatL = makeSeat(); seatL.position.set(0.04, 0.465, 0.40); g.add(seatL);
  const seatR = makeSeat(); seatR.position.set(0.04, 0.465, -0.40); g.add(seatR);
  // rear bench
  g.add(makeRearBench());
  // rear HV/LV console vents
  const rk = new Kit();
  for (const zz of [-0.07, 0.07]) rk.add('chromeDark', rbox(0.03, 0.055, 0.09, 2, 0.015), -0.247, 0.70, zz * 0.9);
  rk.add('ledGreen', new THREE.BoxGeometry(0.012, 0.03, 0.05), -0.25, 0.60, 0);
  g.add(rk.build({ name: 'rearCons' }));
  return g;
}

// =============================================================================
// INTERIOR BASE: carpet, mats, harness, door cards, headliner, scuff plates
// =============================================================================
export function makeInteriorBase() {
  const g = new THREE.Group(); g.name = 'interiorBase';
  const k = new Kit();
  // carpet set
  k.add('carpet', rbox(2.62, 0.03, 1.52, 2, 0.015), 0.08, 0.452, 0);
  k.add('carpet', rbox(0.74, 0.03, 1.46, 2, 0.015), 0.95, 0.575, 0, 0, 0, 0.30);
  k.add('carpetMat', rbox(2.50, 0.036, 0.34, 2, 0.02), 0.14, 0.605, 0);
  k.add('carpetMat', rbox(1.05, 0.03, 1.48, 2, 0.015), -1.36, 0.466, 0);
  for (const sz of [-1, 1]) k.add('carpetMat', rbox(0.98, 0.22, 0.055, 2, 0.02), -1.36, 0.575, sz * 0.775);
  // floor mats + orange piping
  for (const [mx, mz, w, d] of [[0.40, 0.38, 0.52, 0.44], [0.40, -0.38, 0.52, 0.44], [-0.62, 0.0, 0.42, 1.16]]) {
    k.add('carpetMat', rbox(w, 0.022, d, 2, 0.02), mx, 0.474, mz);
    for (const dx of [-w / 2 + 0.03, w / 2 - 0.03]) k.add('leatherAccent', rbox(0.016, 0.016, d - 0.05, 2, 0.006), mx + dx, 0.486, mz);
    for (const dz of [-d / 2 + 0.03, d / 2 - 0.03]) k.add('leatherAccent', rbox(w - 0.05, 0.016, 0.016, 2, 0.006), mx, 0.486, mz + dz);
  }
  // sill scuff plates (brushed metal + AETHER strip)
  for (const sz of [-1, 1]) for (const x0 of [0.5, -0.58]) {
    const w = x0 > 0 ? 0.88 : 0.80;
    k.add('chromeDark', rbox(w, 0.016, 0.085, 2, 0.01), x0, 0.552, sz * 0.868);
    k.add('chrome', rbox(w - 0.16, 0.008, 0.024, 2, 0.004), x0, 0.563, sz * 0.868);
  }
  // door cards (inner trim below beltline) + armrests + speakers + ambient strips
  const shapes = {
    F: [[0.98, 0.49], [0.98, 0.985], [-0.005, 0.99], [-0.015, 0.50]],
    R: [[-0.145, 0.49], [-0.145, 0.99], [-1.25, 0.985], [-1.25, 0.50]],
  };
  for (const sz of [-1, 1]) {
    for (const key of ['F', 'R']) {
      k.add('dashSoft', bendSide(extrude(polyShape(shapes[key]), 0.02, 0.008, 4), sz, -0.055));
      const cx = key === 'F' ? 0.52 : -0.70;
      k.add('leather', rbox(key === 'F' ? 0.46 : 0.44, 0.075, 0.065, 2, 0.028), cx, 0.775, sz * (sideZ(0.775, cx) - 0.085));
      k.add('leatherAccent', rbox(0.42, 0.014, 0.012, 2, 0.005), cx, 0.805, sz * (sideZ(0.805, cx) - 0.115));
      k.add('blackMatte', new THREE.CylinderGeometry(0.086, 0.086, 0.022, 18), key === 'F' ? 0.72 : -0.60, 0.60, sz * (sideZ(0.60, 0.72) - 0.066), Math.PI / 2, 0, 0);
      k.add('chrome', new THREE.TorusGeometry(0.088, 0.008, 6, 22), key === 'F' ? 0.72 : -0.60, 0.60, sz * (sideZ(0.60, 0.72) - 0.058));
      k.add('chrome', rbox(0.14, 0.026, 0.03, 2, 0.01), key === 'F' ? 0.34 : -1.02, 0.87, sz * (sideZ(0.87, 0.4) - 0.06));
      // window switch pad
      k.add('blackGloss', rbox(0.20, 0.03, 0.055, 2, 0.012), cx, 0.815, sz * (sideZ(0.815, cx) - 0.085));
      for (let b = 0; b < 2; b++) k.add('chrome', rbox(0.036, 0.01, 0.03, 2, 0.004), cx - 0.045 + b * 0.09, 0.832, sz * (sideZ(0.815, cx) - 0.085));
      // ambient light line
      addBeam(k, 'ledAmber', V3(key === 'F' ? 0.12 : -0.24, 0.972, sz * (sideZ(0.972, key === 'F' ? 0.5 : -0.6) - 0.052)), V3(key === 'F' ? 0.94 : -1.16, 0.972, sz * (sideZ(0.972, key === 'F' ? 0.94 : -1.16) - 0.052)), 0.012, 0.012);
    }
  }
  // headliner (rear + front) + visors + dome lights + pillar trims
  {
    const s = solidSheet(12, 10, (u, v) => {
      const x = lerp(-1.38, 0.50, u); const hw = roofHalfW(x) - 0.085; const zn = v * 2 - 1; const z = zn * hw;
      return V3(x, roofY(x, z) - 0.085, z);
    }, 0.018);
    k.add('headliner', s.bottom);
    for (const sz of [-1, 1]) {
      k.add('headliner', rbox(0.27, 0.028, 0.30, 2, 0.02), 0.36, 1.565, sz * 0.34, 0, 0, -0.30);
      k.add('ledWhite', rbox(0.15, 0.014, 0.07, 2, 0.01), 0.05, 1.598, sz * 0.32);
      addBeam(k, 'headliner', V3(0.98, 1.02, sz * 0.875), V3(0.55, 1.555, sz * 0.64), 0.085, 0.045);
      addBeam(k, 'plastic', V3(0.55, 1.555, sz * 0.64), V3(-1.36, 1.545, sz * 0.625), 0.06, 0.04);
      addBeam(k, 'headliner', V3(-0.11, 0.52, sz * 0.80), V3(-0.11, 1.54, sz * 0.79), 0.08, 0.04);
      addBeam(k, 'headliner', V3(-1.32, 1.535, sz * 0.63), V3(-1.86, 1.08, sz * 0.75), 0.10, 0.045);
    }
  }
  // wiring harness (LV bundle + HV orange cable) and connectors
  const tube = (pts, r, mat, seg = 24, tall = 8) => {
    const cv = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    k.add(mat, new THREE.TubeGeometry(cv, seg, r, tall, false));
  };
  tube([[0.86, 1.00, 0.30], [0.55, 0.72, 0.34], [0.20, 0.60, 0.30], [-0.30, 0.50, 0.34], [-0.95, 0.49, 0.34], [-1.35, 0.62, 0.26]], 0.022, 'plastic', 30);
  tube([[0.86, 0.96, -0.32], [0.55, 0.70, -0.36], [0.12, 0.60, -0.32], [-0.42, 0.50, -0.36], [-0.98, 0.49, -0.34]], 0.018, 'plastic', 26);
  tube([[0.84, 0.66, 0.28], [0.40, 0.50, 0.20], [-0.20, 0.46, 0.20], [-0.90, 0.47, 0.24], [-1.28, 0.44, 0.36]], 0.026, 'plastic', 22);
  tube([[0.20, 0.58, 0.20], [0.62, 0.60, 0.20], [1.20, 0.66, 0.22], [1.72, 0.62, 0.24], [2.10, 0.58, 0.30]], 0.032, 'orangeHV', 22);
  tube([[-0.22, 0.52, -0.30], [0.28, 0.42, -0.44], [1.10, 0.36, -0.46], [1.78, 0.48, -0.40]], 0.028, 'orangeHV', 22);
  for (const [cx, cy, cz] of [[0.84, 0.66, 0.28], [1.74, 0.62, 0.24], [-1.26, 0.44, 0.36], [0.84, 1.0, 0.30]]) { k.add('orangeHVGloss', rbox(0.09, 0.06, 0.08, 2, 0.02), cx, cy, cz); }
  // bulkhead sound deadening + fuse/relay centre (passenger footwell side)
  k.add('carpetMat', rbox(0.03, 0.42, 1.2, 2, 0.015), 0.88, 0.78, 0);
  k.add('blackMatte', rbox(0.07, 0.20, 0.26, 2, 0.02), 0.93, 0.86, -0.52);
  g.add(k.build({ name: 'interiorBaseKit' }));
  return g;
}

// =============================================================================
// FRONT THERMAL / FRUNK / 12V / HARNESS BAY (part of chassis stage)
// =============================================================================
export function makeChassisExtras() {
  const g = new THREE.Group(); g.name = 'chassisExtras';
  const k = new Kit();
  // frunk tub + liner + contents
  k.add('plastic', rbox(0.62, 0.23, 0.94, 2, 0.05), 1.66, 0.67, 0);
  k.add('blackMatte', rbox(0.68, 0.035, 1.00, 2, 0.02), 1.66, 0.795, 0);
  k.add('carpetMat', rbox(0.52, 0.02, 0.84, 2, 0.01), 1.66, 0.80, 0);
  k.add('leather', rbox(0.30, 0.11, 0.34, 2, 0.04), 1.58, 0.86, 0.16);
  k.add('safetyYellow', rbox(0.22, 0.09, 0.26, 2, 0.03), 1.64, 0.855, -0.20);
  k.add('zinc', new THREE.CylinderGeometry(0.02, 0.02, 0.035, 10), 2.00, 0.80, 0);
  // 12V battery
  k.add('machineDark', rbox(0.26, 0.20, 0.19, 2, 0.02), 1.62, 0.90, -0.54);
  k.add('blackMatte', rbox(0.27, 0.03, 0.20, 2, 0.012), 1.62, 1.002, -0.54);
  for (const dx of [-0.08, 0.08]) { k.add('zinc', new THREE.CylinderGeometry(0.02, 0.02, 0.035, 10), 1.62 + dx, 1.03, -0.54); k.add('rubber', new THREE.BoxGeometry(0.07, 0.02, 0.06), 1.62 + dx, 1.045, -0.50); }
  k.add('red', rbox(0.075, 0.026, 0.07, 2, 0.01), 1.70, 1.05, -0.54);
  k.add('safetyYellow', rbox(0.14, 0.012, 0.09, 2, 0.004), 1.55, 1.022, -0.54);
  // fuse box + brake reservoir + coolant expansion tank
  k.add('blackMatte', rbox(0.28, 0.10, 0.22, 2, 0.02), 1.26, 0.865, 0.50);
  for (const dz of [-0.06, 0.02]) k.add('orangeHVGloss', rbox(0.05, 0.045, 0.06, 2, 0.014), 1.22, 0.925, 0.50 + dz);
  k.add('safetyYellow', rbox(0.11, 0.012, 0.10, 2, 0.004), 1.31, 0.92, 0.50);
  k.add('plasticLight', rbox(0.15, 0.12, 0.19, 2, 0.03), 0.97, 1.0, 0.60);
  k.add('blackMatte', new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), 0.97, 1.07, 0.65);
  k.add('safetyYellow', rbox(0.07, 0.025, 0.07, 2, 0.01), 0.97, 1.075, 0.56);
  k.add('plasticLight', rbox(0.20, 0.16, 0.22, 2, 0.05), 1.22, 0.94, -0.60);
  k.add('blackMatte', new THREE.CylinderGeometry(0.04, 0.04, 0.035, 12), 1.22, 1.03, -0.60);
  // radiator + condenser + fans
  k.add('aluDark', rbox(0.055, 0.40, 1.06, 2, 0.02), 2.14, 0.62, 0);
  for (const sz of [-1, 1]) k.add('plastic', rbox(0.085, 0.43, 0.085, 2, 0.03), 2.14, 0.62, sz * 0.555);
  for (let i = 0; i < 11; i++) k.add('chromeDark', new THREE.BoxGeometry(0.012, 0.012, 1.0), 2.172, 0.45 + i * 0.034, 0);
  k.add('aluDark', rbox(0.035, 0.34, 0.94, 2, 0.015), 2.195, 0.60, 0);
  for (const zc of [-0.27, 0.27]) {
    const shroud = new THREE.CylinderGeometry(0.165, 0.165, 0.07, 22, 1, true); shroud.rotateZ(Math.PI / 2); k.add('machineDark', shroud, 2.075, 0.62, zc);
    const ring = new THREE.TorusGeometry(0.165, 0.015, 8, 24); ring.rotateY(Math.PI / 2); k.add('machineDark', ring, 2.04, 0.62, zc);
    k.add('steelDark', new THREE.CylinderGeometry(0.042, 0.042, 0.06, 14), 2.07, 0.62, zc, 0, 0, Math.PI / 2);
    for (let b = 0; b < 5; b++) {
      const a = b * Math.PI * 2 / 5;
      const blade = new THREE.BoxGeometry(0.014, 0.12, 0.05); blade.translate(0, 0.09, 0); blade.rotateX(a); k.add('blackMatte', blade, 2.062, 0.62, zc);
    }
  }
  // A/C compressor + coolant & refrigerant hoses
  const comp = new THREE.CylinderGeometry(0.088, 0.088, 0.22, 18); comp.rotateZ(Math.PI / 2); k.add('machineBlue', comp, 1.94, 0.50, -0.34);
  k.add('orangeHVGloss', rbox(0.07, 0.06, 0.09, 2, 0.02), 2.06, 0.53, -0.34);
  const tube = (pts, r, mat, seg = 16) => { const cv = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))); k.add(mat, new THREE.TubeGeometry(cv, seg, r, 8, false)); };
  tube([[2.10, 0.82, 0.42], [1.86, 0.86, 0.36], [1.45, 0.88, 0.30], [1.06, 0.90, 0.30]], 0.032, 'rubber');
  tube([[2.10, 0.43, 0.46], [1.80, 0.42, 0.40], [1.35, 0.46, 0.32], [1.06, 0.52, 0.30]], 0.032, 'rubber');
  tube([[1.22, 0.86, -0.60], [1.42, 0.86, -0.58], [1.10, 0.94, -0.50], [0.98, 0.95, -0.42]], 0.024, 'rubber');
  tube([[1.72, 0.58, -0.34], [1.40, 0.62, -0.36], [1.05, 0.68, -0.36]], 0.024, 'alu');
  tube([[1.72, 0.50, -0.30], [1.90, 0.48, -0.20], [2.08, 0.52, -0.28]], 0.024, 'alu');
  // heater/AC module box against firewall (visible under dash from bay)
  k.add('plastic', rbox(0.26, 0.34, 0.66, 2, 0.05), 1.03, 0.86, -0.12);
  // rear drive shafts to hubs
  for (const sz of [-1, 1]) {
    addBeam(k, 'steelDark', V3(-1.35, 0.40, sz * 0.20), V3(-1.46, 0.37, sz * 0.74), 0.038, 0.038);
    for (const t of [0.18, 0.86]) { const xx = lerp(-1.35, -1.46, t), zz = lerp(0.20, 0.74, t) * sz; const boot = new THREE.CylinderGeometry(0.058, 0.046, 0.09, 12); boot.rotateX(Math.PI / 2); k.add('rubber', boot, xx, lerp(0.40, 0.37, t), zz); }
  }
  g.add(k.build({ name: 'extrasKit' }));
  return g;
}

// =============================================================================
// ASSEMBLED CAR — progressive final-assembly stages 0..7 (template-cached)
//   base painted BIW → 1 trim → 2 cockpit → 3 chassis → 4 battery → 5 glass → 6 wheels → 7 final
// Color-independent stages are flattened once and cloned (shared geometry) across all cars;
// exterior-only display cars are cached per wheel style and only swap the paint material.
// =============================================================================
const ASM_STAGE_TPL = new Map();
const ASM_EXT_TPL = new Map();
const ASM_FINAL_TPL = new Map();
const NO_SHADOW_STAGES = new Set(['trim', 'cockpit', 'chassis', 'battery', 'glass']);

function buildAsmChassis() {
  const chassis = new THREE.Group();
  const fs = makeSubframe({ front: true }); fs.position.set(1.47, 0.43, 0); chassis.add(fs);
  const rs = makeSubframe({ front: false }); rs.position.set(-1.47, 0.45, 0); chassis.add(rs);
  const ed = makeEDrive(); ed.position.set(-1.43, 0.32, 0); chassis.add(ed);
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const c = makeSuspensionCorner({ front: sx > 0, side: sz, wheelStyle: false });
    c.position.set(sx * 1.47, 0.37, sz * 0.815); if (sz < 0) c.scale.z = -1; chassis.add(c);
  }
  chassis.add(makeChassisExtras());
  return chassis;
}
function buildAsmBattery() {
  const w = new THREE.Group();
  const bat = makeBatteryPack({ cover: true }); bat.position.set(0.03, 0.115, 0); w.add(bat);
  return w;
}
function buildAsmWheels(style) {
  const wheels = new THREE.Group();
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const w = makeWheelAssembly({ style: (style + 3) % 3 });
    w.position.set(sx * 1.47, 0.37, sz * 0.815);
    if (sz < 0) w.rotation.y = Math.PI;
    wheels.add(w);
  }
  return wheels;
}
function asmStage(key, builder) {
  let tpl = ASM_STAGE_TPL.get(key);
  if (!tpl) { tpl = flattenGroup(builder()); tpl.name = key; tpl.traverse((o) => { if (o.isMesh) { o.castShadow = !(o.material.transparent || o.material.isMeshBasicMaterial); o.receiveShadow = true; } }); ASM_STAGE_TPL.set(key, tpl); }
  const c = tpl.clone(true); c.name = key; return c;
}
function asmFinal(pmat) {
  const key = pmat.uuid || pmat.name || String(pmat);
  let tpl = ASM_FINAL_TPL.get(key);
  if (!tpl) {
    const fin = new THREE.Group();
    fin.add(makeFrontBumper(pmat)); fin.add(makeRearBumper(pmat)); fin.add(makeFinalLights()); fin.add(makeFinalTrim());
    tpl = flattenGroup(fin); tpl.name = 'final'; tpl.traverse((o) => { if (o.isMesh) { o.castShadow = !(o.material.transparent || o.material.isMeshBasicMaterial); o.receiveShadow = true; } });
    ASM_FINAL_TPL.set(key, tpl);
  }
  const c = tpl.clone(true); c.name = 'final'; return c;
}
function asmExteriorTemplate(style) {
  const s = (style + 3) % 3;
  let tpl = ASM_EXT_TPL.get(s); if (tpl) return tpl;
  const paint = PM.paintSlot;
  const g = new THREE.Group();
  const biw = createBiwCar({ paint, glass: false, cast: false }); biw.setStage(6); g.add(biw.group);
  g.add(asmStage('glass', makeGlassSet));
  g.add(asmStage('wheels|' + s, () => buildAsmWheels(s)));
  g.add(asmFinal(paint));
  tpl = flattenGroup(g); tpl.name = 'AssemblyCar'; tpl.userData.kind = 'car';
  ASM_EXT_TPL.set(s, tpl); return tpl;
}

export function createAssemblyCar({ colorHex = 0xe9eaec, wheelStyle = 0, cast = true, exteriorOnly = false } = {}) {
  const pmat = getPaintMat(colorHex);
  if (exteriorOnly) {
    const merged = asmExteriorTemplate(wheelStyle).clone(true);
    merged.name = 'AssemblyCar'; merged.userData.kind = 'car';
    merged.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material === PM.paintSlot) o.material = pmat;
      o.castShadow = cast && !(o.material.transparent || o.material.isMeshBasicMaterial);
      o.receiveShadow = true;
    });
    return { group: merged, stages: { all: merged }, setStage: () => {} };
  }
  const g = new THREE.Group(); g.name = 'AssemblyCar';
  const stages = {};
  const biw = createBiwCar({ paint: colorHex, glass: false, cast }); biw.setStage(6);
  g.add(biw.group); stages.base = biw.group;
  const add = (name, obj) => { obj.name = name; g.add(obj); stages[name] = obj; return obj; };
  add('trim', asmStage('trim', makeInteriorBase));
  add('cockpit', asmStage('cockpit', makeCockpitGroup));
  add('chassis', asmStage('chassis', buildAsmChassis));
  add('battery', asmStage('battery', buildAsmBattery));
  add('glass', asmStage('glass', makeGlassSet));
  add('wheels', asmStage('wheels|' + ((wheelStyle + 3) % 3), () => buildAsmWheels(wheelStyle)));
  add('final', asmFinal(pmat));
  for (const k of NO_SHADOW_STAGES) { const st = stages[k]; if (st) st.traverse((o) => { if (o.isMesh) o.castShadow = false; }); }
  if (!cast) g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  function setStage(s, lite = false) {
    // lite = far overview LOD: enclosed interior sub-assemblies are sub-pixel from campus altitude
    stages.trim.visible = s >= 1 && !lite; stages.cockpit.visible = s >= 2 && !lite; stages.chassis.visible = s >= 3 && !lite;
    stages.battery.visible = s >= 4 && !lite; stages.glass.visible = s >= 5; stages.wheels.visible = s >= 6; stages.final.visible = s >= 7;
  }
  setStage(0);
  g.userData.parts = stages; g.userData.kind = 'car';
  return { group: g, stages, setStage };
}
// =============================================================================
// STAMPING: steel coil, blank, stamped panels (for press line / transit)
// =============================================================================
export function makeSteelCoil() {
  const k = new Kit();
  const g = new THREE.CylinderGeometry(0.62, 0.62, 1.42, 28, 1, false); g.rotateX(Math.PI / 2); k.add('steel', g);
  const g2 = new THREE.CylinderGeometry(0.30, 0.30, 1.44, 22); g2.rotateX(Math.PI / 2); k.add('graphite', g2, 0, 0, 0.015);
  for (let i = 0; i < 5; i++) k.add('steelDark', new THREE.TorusGeometry(0.47 + i * 0.026, 0.008, 5, 30), 0.012 * i, 0, 0.716);
  k.add('steelLight', new THREE.TorusGeometry(0.615, 0.025, 6, 30), 0, 0, 0.70);
  // steel strapping bands
  for (const az of [-0.4, 0.4]) { const band = new THREE.CylinderGeometry(0.632, 0.632, 0.055, 28, 1, true); band.rotateX(Math.PI / 2); k.add('zinc', band, 0, 0, az); }
  return k.build({ name: 'steelCoil' });
}

export function makeStampedPart(kind = 'door') {
  const k = new Kit();
  if (kind === 'door') {
    const s = makeDoor({ front: true, side: 1, paint: null, glass: false }).door;
    s.scale.setScalar(0.9); return s;
  }
  if (kind === 'hood') { const h = makeHood(null); return h; }
  if (kind === 'fender') return makeFender(1, null);
  if (kind === 'side') {
    // single side outer panel (right) for viewing / conveying
    const g = bendSide(extrude(polyShape(RING_OUTER, [RING_HOLE_FRONT, RING_HOLE_REAR]), 0.045, 0.012, 6), 1, 0);
    k.add('biw', g); return k.build({ name: 'stampedSide' });
  }
  // blank / generic ribbed blank
  k.add('biwRaw', rbox(1.9, 0.022, 1.15, 2, 0.02), 0, 0, 0);
  for (let i = 0; i < 3; i++) k.add('biwDark', rbox(1.76, 0.018, 0.07, 2, 0.02), 0, 0.018, -0.32 + i * 0.32);
  return k.build({ name: 'blank' });
}

// simple skid geometry for line cars (exported for assembly/body)
export function makeAssemblySkid() {
  const k = new Kit();
  // low sled runners resting exactly on the elevated conveyor slats (local y = 0 contact plane)
  for (const sz of [-1, 1]) {
    k.add('steelBlue', rbox(4.9, 0.10, 0.20, 1, 0.02), 0, 0.05, sz * 0.98);
    k.add('steelDark', new THREE.BoxGeometry(4.75, 0.03, 0.10), 0, 0.015, sz * 0.98);
    k.add('stripeOrange', rbox(5.0, 0.075, 0.10, 1, 0.02), 0, 0.15, sz * 1.06);
  }
  // low cross ties fore/aft of the battery envelope and fully open through the centre:
  // the marriage AGV lifts the 100 kWh pack straight up through the skid between |x| = 1.18.
  // Ties are only 0.07 high so the tyres (bottom local 0.128) stay clear when fitted at S6.
  for (const x of [-2.35, -1.55, 1.55, 2.35]) k.add('steelDark', rbox(0.12, 0.07, 2.12, 1, 0.02), x, 0.035, 0);
  // longitudinal sill support beams outboard of the pack's side mounting tabs (|z| ≤ 0.91)
  for (const sz of [-1, 1]) {
    k.add('steelBlue', rbox(2.9, 0.34, 0.10, 1, 0.02), 0, 0.29, sz * 0.985);
    for (const x of [-0.92, 0.92]) {
      k.add('steelLight', rbox(0.26, 0.026, 0.20, 1, 0.008), x, 0.466, sz * 0.955);
      k.add('rubber', rbox(0.28, 0.032, 0.20, 1, 0.01), x, 0.498 - 0.016, sz * 0.955); // sill bottom (local 0.35 + car offset 0.148 = 0.498)
      k.add('chrome', new THREE.CylinderGeometry(0.024, 0.024, 0.055, 10), x, 0.512, sz * 0.955); // locating pin into sill
    }
  }
  // toggle clamps gripping the rocker/sill flange (jaw spans inner rocker 0.935 → outer skin 0.976), at x ±1.08 clear of the pack tabs
  for (const sx of [-1.08, 1.08]) for (const sz of [-1, 1]) {
    k.add('steelBlue', new THREE.BoxGeometry(0.09, 0.30, 0.09), sx, 0.32, sz * 0.90);
    k.add('steelBlue', new THREE.BoxGeometry(0.09, 0.07, 0.22), sx, 0.36, sz * 0.95);
    k.add('machineDark', rbox(0.14, 0.14, 0.10, 1, 0.02), sx, 0.36, sz * 1.02);
    k.add('safetyYellow', new THREE.BoxGeometry(0.16, 0.155, 0.06), sx, 0.585, sz * 0.958);
    k.add('stripeOrange', new THREE.BoxGeometry(0.035, 0.19, 0.035), sx + 0.09, 0.68, sz * 1.02, 0.3, 0, 0);
  }
  for (const x of [-2.56, 2.56]) { k.add('machineDark', rbox(0.26, 0.20, 0.42, 1, 0.04), x, 0.22, 0); k.add('ledAmber', new THREE.BoxGeometry(0.10, 0.08, 0.16), x + Math.sign(x) * 0.16, 0.28, 0); }
  return k.build({ name: 'skid' });
}

// Detailed body-shop carrying skid. Local y = 0 is its contact plane on the floor conveyor rails (world y = 0.75);
// the BIW group is placed at vehicle origin y = BIW_SKID_CAR_Y above the same floor so floor-pan pads land on
// the underbody underside (local underbody floor-pan bottom = 0.3375 → world 1.0375; skid pad top = 0.2875).
export const BIW_SKID_BASE_Y = 0.75;
export const BIW_SKID_CAR_Y = 0.70;
export function makeBiwSkid() {
  const k = new Kit();
  const PAD_TOP = 0.2875;
  for (const sz of [-1, 1]) {
    k.add('steelBlue', rbox(4.9, 0.10, 0.20, 1, 0.02), 0, 0.05, sz * 0.82);
    k.add('steelDark', new THREE.BoxGeometry(4.75, 0.03, 0.09), 0, 0.015, sz * 0.82); // wear pad on conveyor rail
    k.add('stripeOrange', rbox(5.0, 0.07, 0.10, 1, 0.02), 0, 0.15, sz * 1.06);
  }
  for (const x of [-2.3, -1.2, 0, 1.2, 2.3]) k.add('steelDark', rbox(0.12, 0.09, 1.95, 1, 0.02), x, 0.125, 0);
  for (const x of [-2.43, 2.43]) k.add('machineDark', rbox(0.10, 0.16, 2.16, 1, 0.02), x, 0.18, 0);
  // 4 pedestal supports under the stamped floor pan (z ±0.62 inside floor half-width 0.79)
  for (const x of [1.30, -0.85]) for (const sz of [-1, 1]) {
    k.add('steelBlue', rbox(0.14, 0.17, 0.14, 1, 0.02), x, 0.19, sz * 0.62);
    k.add('steelLight', rbox(0.10, 0.075, 0.10, 1, 0.012), x, 0.252, sz * 0.62);
    k.add('rubber', rbox(0.30, 0.035, 0.24, 1, 0.012), x, PAD_TOP - 0.0175, sz * 0.62);
  }
  for (const sz of [-1, 1]) k.add('steelDark', new THREE.BoxGeometry(2.4, 0.07, 0.08), 0.22, 0.235, sz * 0.62);
  // locating pins into front / rear longitudinal rails (rail undersides local 0.345 / 0.35 → skid local 0.295 / 0.30)
  for (const sz of [-1, 1]) {
    k.add('steelBlue', new THREE.BoxGeometry(0.08, 0.06, 0.26), 0.85, 0.262, sz * 0.50);
    k.add('chrome', new THREE.CylinderGeometry(0.028, 0.028, 0.07, 10), 0.85, 0.262, sz * 0.44);
    k.add('steelBlue', new THREE.BoxGeometry(0.08, 0.06, 0.24), -1.35, 0.262, sz * 0.52);
    k.add('chrome', new THREE.CylinderGeometry(0.028, 0.028, 0.07, 10), -1.35, 0.266, sz * 0.46);
  }
  // toggle clamps on the inner rocker / side-ring sill (z 0.928–0.988 covers stage-1 inner rocker 0.935 and later outer skin 0.976)
  for (const sx of [-0.95, 0.95]) for (const sz of [-1, 1]) {
    k.add('steelBlue', new THREE.BoxGeometry(0.08, 0.25, 0.08), sx, 0.30, sz * 0.84);
    k.add('steelBlue', new THREE.BoxGeometry(0.09, 0.07, 0.26), sx, 0.345, sz * 0.955);
    k.add('machineDark', rbox(0.14, 0.14, 0.10, 1, 0.02), sx, 0.345, sz * 1.025);
    k.add('safetyYellow', new THREE.BoxGeometry(0.16, 0.15, 0.06), sx, 0.37, sz * 0.958);
    k.add('stripeOrange', new THREE.BoxGeometry(0.035, 0.18, 0.035), sx + 0.09, 0.46, sz * 1.04, 0.3, 0, 0);
  }
  for (const x of [-2.56, 2.56]) { k.add('machineDark', rbox(0.26, 0.20, 0.42, 1, 0.04), x, 0.22, 0); k.add('ledAmber', new THREE.BoxGeometry(0.10, 0.08, 0.16), x + Math.sign(x) * 0.16, 0.28, 0); }
  return k.build({ name: 'biwSkid' });
}

export function partsMaterials() { return PM; }

// compact cockpit module (carried by the S2 gripper robot) in vehicle frame, centred on its IP beam
export function makeCockpitModule() {
  const g = new THREE.Group(); g.name = 'cockpitModule';
  const k = new Kit();
  // IP beam top pad + soft fascia + lower panel + decor strip
  k.add('dashSoft', rbox(0.46, 0.16, 1.58, 2, 0.06), 0, 0.06, 0);
  k.add('dashSoft', rbox(0.17, 0.21, 1.56, 2, 0.05), 0.10, -0.09, 0);
  k.add('plastic', rbox(0.15, 0.17, 1.44, 2, 0.04), 0.10, -0.25, 0);
  k.add('dashTrim', rbox(0.024, 0.04, 1.48, 2, 0.012), 0.192, -0.03, 0);
  k.add('ledAmber', rbox(0.012, 0.008, 1.38, 2, 0.003), 0.205, -0.058, 0);
  // binnacle + cluster housing + centre screen housing + vents
  k.add('dashSoft', rbox(0.25, 0.05, 0.40, 2, 0.03), -0.02, 0.165, 0.40);
  k.add('blackGloss', rbox(0.055, 0.13, 0.36, 2, 0.03), -0.04, 0.085, 0.40);
  k.add('blackGloss', rbox(0.045, 0.29, 0.46, 2, 0.03), 0.20, 0.02, 0);
  k.add('chromeDark', rbox(0.02, 0.31, 0.02, 2, 0.006), 0.228, 0.02, 0.235);
  k.add('chromeDark', rbox(0.02, 0.31, 0.02, 2, 0.006), 0.228, 0.02, -0.235);
  for (const vz of [0.24, -0.24]) { k.add('chromeDark', rbox(0.03, 0.06, 0.17, 2, 0.02), 0.195, -0.115, vz); for (const dy of [-0.016, 0.016]) k.add('blackMatte', new THREE.BoxGeometry(0.018, 0.012, 0.14), 0.208, -0.115 + dy, vz); }
  // steering column + column shroud
  k.add('steelDark', new THREE.CylinderGeometry(0.045, 0.05, 0.34, 14), -0.10, 0.075, 0.40, 0, 0, Math.PI / 2);
  k.add('blackMatte', rbox(0.16, 0.09, 0.13, 2, 0.03), -0.02, 0.075, 0.40);
  k.add('dashSoft', rbox(0.12, 0.09, 0.55, 2, 0.03), -0.03, -0.20, -0.50);
  k.add('dashSoft', rbox(0.12, 0.09, 0.44, 2, 0.03), 0.02, -0.22, 0.48);
  g.add(k.build({ name: 'cockpitModuleKit' }));
  // centre touchscreen UI + steering wheel
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.265), screenMaterial('main'));
  const sw = new THREE.Group(); sw.add(scr); sw.position.set(0.235, 0.025, 0); sw.rotation.set(0, Math.PI / 2, 0); sw.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), -0.12); g.add(sw);
  const scrC = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.092), screenMaterial('cluster'));
  const cw = new THREE.Group(); cw.add(scrC); cw.position.set(-0.018, 0.085, 0.40); cw.rotation.set(0, Math.PI / 2, 0); g.add(cw);
  const wheel = makeSteeringWheel(); wheel.position.set(-0.25, 0.055, 0.40); wheel.rotation.set(0, -Math.PI / 2, 0); wheel.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), -0.34); g.add(wheel);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// carried glazing part for robot suction grippers: pane lying in local XZ plane (normal +Y), centred at suction frame
export function makeCarryGlass(kind = 'windshield') {
  const g = new THREE.Group(); g.name = 'carryGlass';
  const k = new Kit();
  const W = kind === 'windshield' ? 1.42 : 1.26, H = kind === 'windshield' ? 0.98 : 0.72;
  k.add('glassAuto', rbox(W, 0.022, H, 2, 0.012), 0, 0.46, 0);
  for (const sz of [-1, 1]) {
    k.add('frit', rbox(W, 0.026, 0.055, 2, 0.01), 0, 0.46, sz * (H / 2 - 0.02));
    k.add('frit', rbox(0.055, 0.026, H, 2, 0.01), sz * (W / 2 - 0.02), 0.46, 0);
  }
  if (kind === 'windshield') k.add('blackMatte', rbox(0.14, 0.055, 0.10, 2, 0.02), 0, 0.50, -H / 2 + 0.10);
  g.add(k.build({ name: 'glassPart', cast: false }));
  return g;
}