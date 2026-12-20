import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);

export function cleanGeo(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(g.attributes)) {
    if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const n = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  g.morphAttributes = {};
  return g;
}

export function composeMatrix(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz, 'XYZ');
  _q.setFromEuler(_e);
  _p.set(x, y, z); _s.set(sx, sy, sz);
  return new THREE.Matrix4().compose(_p, _q, _s);
}

/**
 * Collects geometries per material and merges them into a handful of meshes.
 * Ideal for the many static boxes / cylinders that make up plant architecture & equipment.
 */
export class StaticBatch {
  constructor(parent, mats) {
    this.parent = parent;
    this.mats = mats;
    this.buckets = new Map();
    this.triCount = 0;
  }

  _push(geo, matKey, matrix, cast = true, receive = true) {
    const g = cleanGeo(geo);
    g.applyMatrix4(matrix);
    const key = matKey + '|' + (cast ? 1 : 5) + '|' + (receive ? 1 : 5);
    let bucket = this.buckets.get(key);
    if (!bucket) { bucket = []; this.buckets.set(key, bucket); }
    bucket.push(g);
    this.triCount += g.attributes.position.count / 3;
    return this;
  }

  add(geo, matKey, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, cast = true, receive = true) {
    return this._push(geo, matKey, composeMatrix(x, y, z, rx, ry, rz, sx, sy, sz), cast, receive);
  }

  addM(geo, matKey, matrix, cast = true, receive = true) {
    return this._push(geo, matKey, matrix, cast, receive);
  }

  // Clean, explicit primitive helpers
  boxAt(w, h, d, matKey, x, y, z, rx = 0, ry = 0, rz = 0, cast = true, receive = true) {
    return this._push(new THREE.BoxGeometry(w, h, d), matKey, composeMatrix(x, y, z, rx, ry, rz), cast, receive);
  }

  cylAt(rt, rb, h, seg, matKey, x, y, z, rx = 0, ry = 0, rz = 0, cast = true, receive = true) {
    return this._push(new THREE.CylinderGeometry(rt, rb, h, seg), matKey, composeMatrix(x, y, z, rx, ry, rz), cast, receive);
  }

  sphereAt(r, matKey, x, y, z, sx = 1, sy = 1, sz = 1, ws = 14, hs = 10, cast = true, receive = true) {
    return this._push(new THREE.SphereGeometry(r, ws, hs), matKey, composeMatrix(x, y, z, 0, 0, 0, sx, sy, sz), cast, receive);
  }

  coneAt(r, h, seg, matKey, x, y, z, rx = 0, ry = 0, rz = 0, rt = 0.001, cast = true, receive = true) {
    return this._push(new THREE.CylinderGeometry(rt, r, h, seg), matKey, composeMatrix(x, y, z, rx, ry, rz), cast, receive);
  }

  // Beam from point A to point B (box cross-section w x h, aligned with AB)
  beam(ax, ay, az, bx, by, bz, w, h, matKey, cast = true, receive = true) {
    _a.set(ax, ay, az); _b.set(bx, by, bz);
    _dir.subVectors(_b, _a);
    const len = _dir.length();
    if (len < 1e-5) return this;
    _dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(_zAxis, _dir);
    const mid = new THREE.Vector3().addVectors(_a, _b).multiplyScalar(0.5);
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
    return this._push(new THREE.BoxGeometry(w, h, len), matKey, m, cast, receive);
  }

  // Pipe from A to B (cylinder aligned with AB)
  pipe(ax, ay, az, bx, by, bz, r, seg, matKey, cast = true, receive = true) {
    _a.set(ax, ay, az); _b.set(bx, by, bz);
    _dir.subVectors(_b, _a);
    const len = _dir.length();
    if (len < 1e-5) return this;
    _dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(_up, _dir);
    const mid = new THREE.Vector3().addVectors(_a, _b).multiplyScalar(0.5);
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
    return this._push(new THREE.CylinderGeometry(r, r, len, seg), matKey, m, cast, receive);
  }

  flush() {
    const result = [];
    for (const [key, list] of this.buckets) {
      const [matKey, cast, receive] = key.split('|');
      if (!list.length) continue;
      const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (!merged) { console.warn('merge failed for', key, list.length); continue; }
      merged.computeBoundingSphere();
      const mat = this.mats[matKey];
      if (!mat) { console.warn('Missing material', matKey); continue; }
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = cast === '1';
      mesh.receiveShadow = receive === '1';
      mesh.name = 'batch:' + matKey;
      this.parent.add(mesh);
      result.push(mesh);
    }
    this.buckets.clear();
    return result;
  }
}
