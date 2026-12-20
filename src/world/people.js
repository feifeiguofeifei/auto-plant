import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { composeMatrix } from '../core/batch.js';

// Vertex-coloured, merged worker (3 meshes per worker: torso/head + 2 arms)
const gAt = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = geo.clone(); g.applyMatrix4(composeMatrix(x, y, z, rx, ry, rz)); return g; };
const _c = new THREE.Color();
function colorized(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  _c.set(color);
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  return g;
}
function mergeColored(parts) {
  const list = parts.map(([geo, color]) => colorized(geo, color));
  const m = mergeGeometries(list, false);
  m.computeVertexNormals();
  return m;
}

const SKIN = 0xd2a17d, BOOT = 0x161b21, GLOVE = 0x222a33, VEST = 0xd7ee3a;
let workerMat = null;
const cache = new Map();

function getWorkerGeo(suit, helmet, vest) {
  const key = (suit >>> 0) + '|' + (helmet >>> 0) + '|' + (vest ? 1 : 0);
  if (cache.has(key)) return cache.get(key);
  const suitC = new THREE.Color(suit);
  const legC = suitC.clone().multiplyScalar(0.62).getHex();
  const darkSuit = new THREE.Color(suit).multiplyScalar(0.82);
  // body geometry (local origin at feet, facing +X)
  const parts = [];
  // boots & legs (legs group)
  parts.push([gAt(new THREE.BoxGeometry(0.16, 0.12, 0.27), 0.035, 0.06, 0.115), BOOT]);
  parts.push([gAt(new THREE.BoxGeometry(0.16, 0.12, 0.27), 0.035, 0.06, -0.115), BOOT]);
  parts.push([gAt(new THREE.BoxGeometry(0.155, 0.80, 0.175), 0, 0.48, 0.115), legC]);
  parts.push([gAt(new THREE.BoxGeometry(0.155, 0.80, 0.175), 0, 0.48, -0.115), legC]);
  parts.push([gAt(new THREE.BoxGeometry(0.23, 0.20, 0.37), 0, 0.93, 0), legC]);
  // torso + shoulders + hips
  parts.push([gAt(new THREE.BoxGeometry(0.24, 0.52, 0.43), 0, 1.24, 0), suit]);
  parts.push([gAt(new THREE.BoxGeometry(0.25, 0.15, 0.50), 0, 1.45, 0), suit]);
  parts.push([gAt(new THREE.BoxGeometry(0.22, 0.12, 0.30), 0, 1.02, 0), suit]);
  // hi-vis vest
  if (vest) {
    parts.push([gAt(new THREE.BoxGeometry(0.267, 0.40, 0.46), 0, 1.255, 0), VEST]);
    // reflective bands
    parts.push([gAt(new THREE.BoxGeometry(0.272, 0.045, 0.468), 0, 1.32, 0), 0xe8edf2]);
    parts.push([gAt(new THREE.BoxGeometry(0.272, 0.045, 0.468), 0, 1.19, 0), 0xe8edf2]);
  }
  // neck + head + helmet
  parts.push([gAt(new THREE.CylinderGeometry(0.07, 0.08, 0.10, 8), 0, 1.57, 0), SKIN]);
  parts.push([gAt(new THREE.SphereGeometry(0.135, 12, 9), 0, 1.70, 0), SKIN]);
  parts.push([gAt(new THREE.SphereGeometry(0.165, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), 0, 1.735, 0), helmet]);
  parts.push([gAt(new THREE.CylinderGeometry(0.185, 0.185, 0.028, 12), 0.025, 1.748, 0), helmet]);
  const body = mergeColored(parts);
  // arm geometry (pivot at origin, extends -Y)
  const arm = mergeColored([
    [gAt(new THREE.BoxGeometry(0.135, 0.34, 0.145), 0, -0.16, 0), suit],
    [gAt(new THREE.BoxGeometry(0.115, 0.34, 0.125), 0.02, -0.47, 0), suit],
    [gAt(new THREE.BoxGeometry(0.125, 0.14, 0.13), 0.045, -0.69, 0), GLOVE],
  ]);
  cache.set(key, { body, arm });
  return cache.get(key);
}

export function createWorker({ suit = 0x2e65ad, vest = true, helmet = 0xf2b90f, pose = 'stand', scale = 1 } = {}) {
  if (!workerMat) workerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.64, metalness: 0.06 });
  const geo = getWorkerGeo(suit, helmet, vest);
  const g = new THREE.Group();
  const body = new THREE.Mesh(geo.body, workerMat); body.castShadow = false; body.receiveShadow = false; g.add(body);
  const arms = [];
  for (const sgn of [1, -1]) {
    const a = new THREE.Group();
    a.position.set(0, 1.42, sgn * 0.31);
    const m = new THREE.Mesh(geo.arm, workerMat); m.castShadow = false; a.add(m);
    g.add(a); arms.push(a);
  }
  if (pose === 'work') { arms[0].rotation.set(0.15, 0, 1.15); arms[1].rotation.set(-0.15, 0, 1.05); }
  else if (pose === 'walk') { arms[0].rotation.set(0, 0, 0.25); arms[1].rotation.set(0, 0, -0.22); }
  else if (pose === 'tablet') { arms[0].rotation.set(0.3, 0, 1.25); arms[1].rotation.set(-0.3, 0, 1.25); }
  else if (pose === 'inspect') { arms[0].rotation.set(0.1, 0, 0.55); arms[1].rotation.set(-0.1, 0, 0.85); }
  else { arms[0].rotation.set(0.08, 0, 0.08); arms[1].rotation.set(0.08, 0, 0.08); }
  g.scale.setScalar(scale);
  g.userData.kind = 'worker';
  g.userData.arms = arms;
  g.userData.pose = pose;
  return g;
}

export function animateWorker(worker, t, phase = 0) {
  const arms = worker.userData.arms;
  if (!arms) return;
  const pose = worker.userData.pose;
  if (pose === 'work') {
    const w = Math.sin(t * 2.6 + phase) * 0.16;
    arms[0].rotation.z = 1.15 + w; arms[1].rotation.z = 1.05 - w * 0.8;
    arms[0].rotation.x = 0.15 + Math.sin(t * 1.9 + phase) * 0.08;
    arms[1].rotation.x = -0.15 - Math.sin(t * 1.7 + phase) * 0.08;
  } else if (pose === 'walk') {
    const w = Math.sin(t * 5.2 + phase) * 0.45;
    arms[0].rotation.z = 0.55 + w; arms[1].rotation.z = 0.55 - w;
  } else if (pose === 'inspect') {
    arms[1].rotation.z = 0.85 + Math.sin(t * 1.3 + phase) * 0.2;
  }
}
