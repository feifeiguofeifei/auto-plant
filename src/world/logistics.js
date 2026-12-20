import * as THREE from 'three';
import { StaticBatch } from '../core/batch.js';
import { createShopShell } from './shell.js';
import { createAGV } from './vehicles.js';
import { createWorker, animateWorker } from './people.js';
import { makeBoard, makeSignPlane, addFloorText, addFloorLabel, FONT_CN, FONT_DISPLAY } from '../core/helpers.js';
import { makeRng, frac } from '../core/rng.js';
import { motion } from '../core/motion.js';

export function buildLogistics(ctx) {
  const { root, mats, T } = ctx;
  const zone = { key: 'logistics', x0: -386, x1: -140, z0: -252, z1: -126, h: 31 };
  const g = new THREE.Group(); g.name = 'LogisticsCenter'; root.add(g);
  const rng = makeRng(8866);
  const shell = createShopShell({
    parent: g, mats, T, zone, index: '06', name: '物流中心', en: 'LOGISTICS & ASRS', accentMat: 'stripeBlue', lowerMat: 'wallLower',
    roofSolarBands: [{ x0: -378, x1: -148, z0: -244, z1: -134 }],
    doorsSouth: [],
    roofExtras: ({ roofBatch: rb, cx, cz, W, D, h }) => {
      rb.boxAt(W * 0.5, 0.8, 3.0, 'roofDark', cx, h + 0.82, cz);
      rb.boxAt(W * 0.44, 0.14, 2.0, 'windowCool', cx, h + 1.15, cz);
    },
  });
  // high-bay floor
  {
    const geo = new THREE.PlaneGeometry(244, 124);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 244 / 14, uv.getY(i) * 124 / 14);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: T.concrete.clone(), roughness: 0.62, metalness: 0.08, color: 0xb8c0c6 });
    mat.map.needsUpdate = true;
    const floor = new THREE.Mesh(geo, mat); floor.position.set(-263, 0.06, -189); floor.receiveShadow = true; g.add(floor);
  }
  const b = new StaticBatch(g, mats);
  const bns = new StaticBatch(g, mats);

  // ============================================================ HIGH-BAY RACKING (6 aisles × 2 rows × 8 levels × 64 bays)
  const aisleZ = [-234, -218, -202, -186, -170, -154];
  const xRack0 = -376, bays = 64, bayW = 3.2, levels = 8, levH = 3.3, rackH = 28.4;
  const rowsPerAisle = [1, -1];
  const rowZ = [];
  for (const zc of aisleZ) for (const s of rowsPerAisle) rowZ.push({ z: zc + s * 4.25, aisle: zc, side: s });
  const rowCount = rowZ.length; // 12
  const D = 2.5;

  // uprights & beams via InstancedMesh
  const dummy = new THREE.Object3D();
  const uprightGeo = new THREE.BoxGeometry(0.16, rackH, 0.16);
  const uprights = new THREE.InstancedMesh(uprightGeo, mats.rackBlue, rowCount * (bays + 1) * 2);
  let ui = 0;
  for (const r of rowZ) {
    for (let i = 0; i <= bays; i++) {
      const x = xRack0 + i * bayW;
      for (const dz of [-D / 2 + 0.1, D / 2 - 0.1]) {
        dummy.position.set(x, rackH / 2 + 0.08, r.z + dz); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        uprights.setMatrixAt(ui++, dummy.matrix);
      }
    }
  }
  uprights.instanceMatrix.needsUpdate = true; uprights.castShadow = false; uprights.receiveShadow = false; uprights.computeBoundingSphere(); g.add(uprights);

  const beamGeo = new THREE.BoxGeometry(bayW - 0.16, 0.16, 0.1);
  const beams = new THREE.InstancedMesh(beamGeo, mats.rackOrange, rowCount * bays * levels * 2);
  let bi = 0;
  for (const r of rowZ) {
    for (let l = 1; l <= levels; l++) {
      const y = 0.58 + l * levH;
      for (let i = 0; i < bays; i++) {
        const x = xRack0 + (i + 0.5) * bayW;
        for (const dz of [-(D / 2 - 0.08), D / 2 - 0.08]) {
          dummy.position.set(x, y, r.z + dz); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          beams.setMatrixAt(bi++, dummy.matrix);
        }
      }
    }
  }
  beams.instanceMatrix.needsUpdate = true; beams.castShadow = false; beams.receiveShadow = false; beams.computeBoundingSphere(); g.add(beams);

  // pallets + loads (instanced, ~64% occupancy)
  const loadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.02 });
  const palletMat = mats.rackOrange.clone(); palletMat.color.set(0x9c7a50); palletMat.roughness = 0.85;
  const maxLoads = rowCount * bays * levels;
  const loads = new THREE.InstancedMesh(new THREE.BoxGeometry(2.55, 1.9, 2.06), loadMat, maxLoads);
  const pallets = new THREE.InstancedMesh(new THREE.BoxGeometry(2.62, 0.16, 2.14), palletMat, maxLoads);
  const palette = [0xb78f5e, 0xc7a36f, 0xb08352, 0xd3c7b1, 0x9aa6b0, 0x3f6fa0, 0x4b8b80, 0x48658b, 0xc97d3b, 0xdedbd1, 0x8b97a3, 0xa8795a];
  const col = new THREE.Color();
  let li = 0;
  for (const r of rowZ) {
    for (let l = 0; l < levels; l++) {
      for (let i = 0; i < bays; i++) {
        // occasional full empty bay; 66% occupancy
        if (rng() > 0.66) continue;
        const x = xRack0 + (i + 0.5) * bayW;
        const baseY = 0.66 + l * levH;
        dummy.position.set(x, baseY + 0.09, r.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        pallets.setMatrixAt(li, dummy.matrix);
        const hScale = 0.86 + rng() * 0.3;
        dummy.position.set(x, baseY + 0.17 + 0.95 * hScale, r.z); dummy.scale.set(0.96 + rng() * 0.06, hScale, 1); dummy.updateMatrix();
        loads.setMatrixAt(li, dummy.matrix);
        col.setHex(palette[Math.floor(rng() * palette.length)]); col.multiplyScalar(0.86 + rng() * 0.24);
        loads.setColorAt(li, col);
        li++;
      }
    }
  }
  loads.count = li; pallets.count = li;
  loads.instanceMatrix.needsUpdate = true; pallets.instanceMatrix.needsUpdate = true;
  if (loads.instanceColor) loads.instanceColor.needsUpdate = true;
  loads.castShadow = false; loads.receiveShadow = false; pallets.castShadow = false;
  loads.computeBoundingSphere(); pallets.computeBoundingSphere();
  g.add(pallets, loads);

  // rails for stacker cranes (bottom + top guide) & aisle floor labels
  for (const zc of aisleZ) {
    b.boxAt(216, 0.12, 0.22, 'steelDark', -272, 0.12, zc);
    b.boxAt(216, 0.22, 0.26, 'steelDark', -272, 28.55, zc);
    // rail end stops
    b.boxAt(0.5, 0.6, 0.5, 'safetyYellow', -380, 0.36, zc);
    b.boxAt(0.5, 0.6, 0.5, 'safetyYellow', -164, 0.36, zc);
    // aisle entry guards
    for (const zz of [zc - 2.7, zc + 2.7]) b.boxAt(0.3, 1.0, 0.3, 'safetyYellow', -381.5, 0.56, zz);
  }

  // ============================================================ STACKER CRANES (6)
  const cranes = [];
  const craneSpecs = [
    { z: -234, x: -268, cxRange: 82, cy: 13.5, cyRange: 9.5, speed: 0.21, phase: 0.2, side: 1 },
    { z: -218, x: -318, cxRange: 46, cy: 19.0, cyRange: 6.2, speed: 0.17, phase: 1.6, side: -1 },
    { z: -202, x: -235, cxRange: 56, cy: 9.5, cyRange: 6.0, speed: 0.23, phase: 2.8, side: 1 },
    { z: -186, x: -290, cxRange: 72, cy: 16.0, cyRange: 9.0, speed: 0.19, phase: 4.1, side: -1 },
    { z: -170, x: -250, cxRange: 80, cy: 21.5, cyRange: 5.5, speed: 0.25, phase: 5.3, side: 1 },
    { z: -154, x: -326, cxRange: 44, cy: 11.5, cyRange: 7.0, speed: 0.16, phase: 3.4, side: 1 },
  ];
  for (const cs of craneSpecs) {
    const cg = new THREE.Group(); g.add(cg);
    // bottom + top frames
    const frameB = new StaticBatch(cg, mats);
    frameB.boxAt(3.4, 0.6, 1.5, 'stripeBlue', 0, 0.58, 0);
    frameB.boxAt(3.6, 0.24, 1.7, 'safetyYellow', 0, 0.95, 0, 0, 0, 0, true, false);
    frameB.boxAt(3.0, 0.5, 1.4, 'steelBlue', 0, 28.65, 0);
    frameB.boxAt(3.2, 0.2, 1.6, 'safetyYellow', 0, 29.02, 0, 0, 0, 0, true, false);
    // single mast + service ladder + cable track
    frameB.boxAt(0.62, 27.4, 0.8, 'steelBlue', 0, 14.9, 0);
    frameB.boxAt(0.74, 27.4, 0.14, 'stripeBlue', -0.36, 14.9, 0.3, 0, 0, 0, true, false);
    frameB.boxAt(0.74, 27.4, 0.14, 'safetyYellow', 0.36, 14.9, -0.3, 0, 0, 0, true, false);
    for (let y = 2; y < 27; y += 2.2) frameB.boxAt(0.5, 0.12, 0.12, 'steelDark', 0.52, y, 0.42, 0, 0, 0, true, false);
    frameB.boxAt(0.1, 26, 0.1, 'steelDark', 0.52, 14.6, 0.14, 0, 0, 0, true, false);
    frameB.boxAt(0.1, 26, 0.1, 'steelDark', 0.52, 14.6, 0.72, 0, 0, 0, true, false);
    frameB.boxAt(0.36, 0.44, 0.66, 'machineDark', 0, 28.0, 0.0);
    frameB.flush();

    // carriage group (moves vertically)
    const car = new THREE.Group(); cg.add(car);
    const cb = new StaticBatch(car, mats);
    cb.add(new THREE.BoxGeometry(2.5, 1.7, 1.55), 'machineGrey', 0, 0, 0);
    cb.boxAt(2.62, 0.3, 1.62, 'stripeBlue', 0, 0.6, 0);
    cb.boxAt(2.3, 0.8, 0.08, 'graphite', 0, -0.05, 0.79, 0, 0, 0, true, false);
    cb.boxAt(0.6, 0.36, 0.06, 'screenCyan', 0.554, 0.1, 0.8, 0, 0, 0, false, false);
    // forks + carried pallet & load on chosen side
    for (const fx of [-0.56, 0.56]) cb.boxAt(0.12, 0.2, 3.0, 'steelDark', fx, -1.02, cs.side * 2.2);
    cb.boxAt(2.1, 0.18, 0.24, 'steelDark', 0, -1.02, cs.side * 0.85);
    cb.boxAt(2.6, 0.16, 2.1, 'rackOrange', 0, -0.84, cs.side * 2.3);
    cb.boxAt(2.45, 1.9, 1.98, 'rackOrange', 0, 0.18, cs.side * 2.3);
    cb.boxAt(2.5, 0.2, 2.03, 'stripeOrange', 0, 0.34, cs.side * 2.3, 0, 0, 0, true, false);
    cb.flush();
    cranes.push({ cg, car, cs });
  }

  // ============================================================ CONVEYORS, RECEIVING & OUTBOUND
  // outbound conveyor along south margin z=-138, x from -376 to -176
  const zOut = -138;
  b.boxAt(200, 0.5, 2.6, 'steelDark', -276, 0.3, zOut);
  b.boxAt(198, 2.2, 0.18, 'steelDark', -276, 0.3, zOut + 1.36, 0, 28.6, 0, 0, 0, 0);
  b.boxAt(198, 0.14, 0.2, 'safetyYellow', -276, 0.62, zOut + 1.34, 0, 0, 0, true, false);
  for (let i = 0; i < 364; i++) b.cylAt(0.14, 0.14, 2.3, 8, 'chrome', -373 + i * 0.55, 0.62, zOut, Math.PI / 2, 0, 0, false, false);
  // conveyor guard rails
  for (const sz of [-1.25, 1.25]) b.boxAt(198, 0.1, 0.08, 'stripeBlue', -276, 1.1, zOut + sz, 0, 0, 0, true, false);
  for (let x = -372; x <= -180; x += 12) for (const sz of [-1.25, 1.25]) b.boxAt(0.08, 0.5, 0.08, 'stripeBlue', x, 0.86, zOut + sz, 0, 0, 0, true, false);
  // scan tunnel arch over outbound conveyor
  for (const sx of [-242, -238]) {
    for (const sz of [-1.7, 1.7]) b.boxAt(0.28, 2.8, 0.28, 'stripeBlue', sx, 1.5, zOut + sz);
    b.boxAt(0.3, 0.3, 3.7, 'stripeBlue', sx, 2.95, zOut);
    for (const sz of [-1.56, 1.56]) b.boxAt(0.08, 2.2, 0.08, 'ledCyan', sx + 0.16, 1.5, zOut + sz, 0, 0, 0, false, false);
  }
  b.boxAt(2.5, 0.14, 3.1, 'steelBlue', -240, 2.95, zOut);
  // receiving conveyor along north strip z=-246
  b.boxAt(160, 0.5, 2.4, 'steelDark', -288, 0.3, -246);
  for (let i = 0; i < 320; i++) b.cylAt(0.13, 0.13, 2.0, 8, 'chrome', -364 + i * 0.5, 0.6, -246, Math.PI / 2, 0, 0, false, false);

  // ============================================================ WMS CONTROL ROOM (east strip)
  {
    const x0 = -170, x1 = -144, z0 = -172, z1 = -132, H = 5.0;
    b.boxAt(x1 - x0 + 1.2, 0.4, z1 - z0 + 1.2, 'concreteLight', (x0 + x1) / 2, 0.3, (z0 + z1) / 2);
    b.boxAt(x1 - x0 + 1.4, 0.36, z1 - z0 + 1.4, 'stripeBlue', (x0 + x1) / 2, H + 0.38, (z0 + z1) / 2);
    b.boxAt(x1 - x0 + 1.0, 0.3, z1 - z0 + 1.0, 'white', (x0 + x1) / 2, H + 0.12, (z0 + z1) / 2);
    // interior desk + screen wall + warm light
    b.boxAt(9.5, 0.95, 1.2, 'graphite', -157, 1.15, -158);
    b.boxAt(10.2, 0.12, 1.3, 'stripeBlue', -157, 1.7, -158, 0, 0, 0, true, false);
    for (let k = 0; k < 3; k++) b.boxAt(2.0, 1.05, 0.1, k === 1 ? 'screenAmber' : 'screenCyan', -160.5 + k * 3.4, 2.35, -157.4, -0.12, 0, 0, false, false);
    b.boxAt(18, 2.4, 0.14, 'screenCyan', -152.6, 3.1, -171.5);
    b.boxAt(12, 0.1, 1.5, 'lampWarm', -157, H - 0.2, -156, 0, 0, 0, false, false);
    // glass walls (S, N, W; east side is service wall)
    const gm = mats.glass.clone(); gm.opacity = 0.24; gm.color.set(0x9ccbe2);
    const addG = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gm); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 1; g.add(m); };
    addG(x1 - x0, H - 0.5, (x0 + x1) / 2, 0.5 + (H - 0.5) / 2, z1, 0);
    addG(x1 - x0, H - 0.5, (x0 + x1) / 2, 0.5 + (H - 0.5) / 2, z0, Math.PI);
    addG(z1 - z0, H - 0.5, x0, 0.5 + (H - 0.5) / 2, (z0 + z1) / 2, -Math.PI / 2);
    // mullions
    for (let x = x0; x <= x1; x += 4.3) { b.boxAt(0.14, H, 0.14, 'steelBlue', x, H / 2 + 0.2, z1); b.boxAt(0.14, H, 0.14, 'steelBlue', x, H / 2 + 0.2, z0); }
    for (let z = z0 + 6; z < z1; z += 6.6) { b.boxAt(0.14, H, 0.14, 'steelBlue', x0, H / 2 + 0.2, z); b.boxAt(0.14, H, 0.14, 'steelBlue', x1, H / 2 + 0.2, z); }
    // sign
    const sign = makeSignPlane({ w: 20, h: 3.4, bg: 'rgba(11,17,24,0.94)', border: true, accent: '#3f8cff', lines: [
      { text: 'WMS 智能仓储调度中心', size: 0.36, color: '#ffffff', weight: 700, align: 'center', font: FONT_CN, gap: 0.07 },
      { text: 'WMS / WCS CONTROL ROOM  ·  LIVE DIGITAL TWIN', size: 0.14, color: '#6fb2ff', weight: 700, align: 'center' },
    ] });
    sign.position.set((x0 + x1) / 2, H + 2.1, z1 + 0.2); g.add(sign);
    // stove pipes / comms mast
    b.cylAt(0.1, 0.12, 5.5, 8, 'steelDark', x1 - 2.5, H + 3.4, z0 + 3);
    b.cylAt(0.1, 0.12, 5.5, 8, 'steelDark', x1 - 6.0, H + 3.4, z0 + 3);
    // worker inside (tablet)
  }

  // ============================================================ LOADING DOCKS (north wall) + STAGING
  const dockXs = [-370, -338, -306, -274, -242, -210];
  dockXs.forEach((dx, i) => {
    // door panels slightly north of wall (z0=-252)
    b.boxAt(8.6, 3.3, 0.16, 'graphite', dx, 1.95, -252.26);
    b.boxAt(7.6, 2.8, 0.1, i % 2 ? 'machineGrey' : 'steelDark', dx, 1.95, -252.36);
    for (let k = 0; k < 5; k++) b.boxAt(7.4, 0.09, 0.08, 'black', dx, 0.85 + k * 0.5, -252.43, 0, 0, 0, true, false);
    b.boxAt(9.2, 0.32, 0.4, 'stripeBlue', dx, 3.8, -252.35);
    b.boxAt(9.0, 0.3, 0.5, 'safetyYellow', dx, 0.22, -252.45, 0, 0, 0, false, false);
    b.boxAt(0.5, 0.5, 0.3, 'ledGreen', dx + 4.5, 3.5, -252.36, 0, 0, 0, false, false);
    // dock number plate
    b.boxAt(1.6, 1.0, 0.12, 'white', dx - 3.6, 3.45, -252.37);
    b.boxAt(1.0, 0.5, 0.14, 'stripeBlue', dx - 3.6, 3.45, -252.38);
    // staged pallets inside dock strip
    for (let k = 0; k < 3; k++) {
      const px = dx - 5.5 + k * 5.4, pz = -246.5 + (k % 2) * 2.6;
      if (i % 2 === 1 && k === 2) continue;
      b.boxAt(2.5, 0.16, 2.0, 'wood', px, 0.14, pz);   // pallet bottom on floor (0.06), top 0.22
      b.boxAt(2.34, 1.6, 1.86, k % 2 ? 'rackOrange' : 'machineGrey', px, 1.02, pz);
    }
  });

  // ============================================================ OUTBOUND MOVING CARTONS + PACKING + WORKERS
  const cartonMats = [0xb78f5e, 0xc7a36f, 0x3f6fa0, 0xd3c7b1, 0x48658b].map((c, i) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 }));
  const cartons = [];
  for (let i = 0; i < 10; i++) {
    const h = 1.35 + (i % 3) * 0.2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, h, 1.8), cartonMats[i % cartonMats.length]);
    m.castShadow = true; g.add(m);
    cartons.push({ m, h, phase: i / 10 });
  }
  // packing benches at outbound end
  for (let k = 0; k < 3; k++) {
    const px = -190 + k * 6.5;
    b.boxAt(4.2, 0.95, 1.6, 'wood', px, 0.56, -133.2);
    b.boxAt(4.3, 0.12, 1.7, 'steelDark', px, 1.09, -133.2);
    b.boxAt(1.1, 0.68, 0.1, 'screenCyan', px - 0.9, 1.5, -132.8, -0.18, 0, 0, false, false);
    b.boxAt(0.95, 0.62, 0.75, 'rackOrange', px + 0.9, 1.42, -133.2);
  }
  // AGV shuttle between packing and WMS
  const shuttles = [];
  for (let i = 0; i < 2; i++) {
    const a = createAGV({ payload: 'pallet', accent: 0x2fc7d8 }); g.add(a);
    shuttles.push({ a, phase: i * 0.5 });
  }

  // ============================================================ WORKERS + UTILITIES
  const workers = [];
  const addW = (x, z, tx, tz, pose, suit, helmet) => {
    const w = createWorker({ pose, suit, helmet }); w.position.set(x, 0.08, z); w.rotation.y = Math.atan2(-(tz - z), tx - x); g.add(w); workers.push({ w, phase: x * 0.2 + z * 0.1 });
  };
  addW(-186, -136.6, -190, -134, 'work', 0x355c8f, 0xf2b90f);
  addW(-173.5, -134.0, -177, -135.5, 'tablet', 0x355c8f, 0xffffff);
  addW(-196.5, -131.5, -194, -132.8, 'work', 0x355c8f, 0xf2b90f);
  addW(-157, -160.5, -157, -171, 'tablet', 0x2d4d78, 0xffffff);
  addW(-350, -242.5, -330, -246, 'inspect', 0x355c8f, 0xf2b90f);
  addW(-230, -241.5, -244, -246, 'walk', 0x355c8f, 0xf2b90f);
  // two pickers continuously walking the outbound aisle between racking and conveyor
  const walkers = [];
  for (let i = 0; i < 2; i++) {
    const w = createWorker({ pose: 'walk', suit: i ? 0x355c8f : 0x2d4d78, helmet: i ? 0xffffff : 0xf2b90f });
    w.position.set(-300, 0.08, -146.2); g.add(w);
    walkers.push({ w, dir: i === 0 ? 1 : -1, phase: i * 0.46, x: -300 });
  }

  // ============================================================ SIGNAGE & FLOOR TEXT
  addFloorText(g, { text: 'ASRS  ·  自动化立体库', sub: '32 m HIGH-BAY  /  22,680 托位  /  6 台双伸位堆垛机  /  240 托 / h  /  99.99% 库存准确率', x: -272, z: -130.4, w: 66, h: 12.5, color: '#24374a', opacity: 0.74, subColor: '#2f6aa8' });
  aisleZ.forEach((zc, i) => addFloorLabel(g, 'A' + (i + 1), -381.5, zc + 3.3, 3.4, 1.7, '#f5c63c', 0.95, 0, 800));
  // hanging aisle boards at west/east ends? large board above control room (side) & inbound board
  const inBoard = makeBoard({ w: 11, h: 3.8, title: '入库 / 出库实时看板  ASRS LIVE', sub: 'WCS · A1–A6', accent: '#3f8cff', rows: [
    { label: '在库托盘', value: '17,781 托' }, { label: '库位利用率', value: '78.4%', valueColor: '#3f8cff' }, { label: '入库效率', value: '112 托/h' }, { label: '出库效率', value: '108 托/h' }, { label: '堆垛机在线', value: '6 / 6', valueColor: '#3ee6a6' },
  ] });
  inBoard.position.set(-238, 7.6, -132.2); g.add(inBoard);
  for (const sx of [-4.8, 4.8]) b.boxAt(0.14, 9.6, 0.14, 'steelBlue', -238 + sx, 4.86, -132.5);
  b.boxAt(11.2, 0.2, 0.2, 'steelBlue', -238, 9.75, -132.5);
  // safety/exit signs along walls
  b.boxAt(9, 0.9, 0.1, 'safetyGreen', -320, 3.1, -251.7, 0, 0, 0, true, false);
  b.boxAt(9, 0.9, 0.1, 'safetyGreen', -220, 3.1, -251.7, 0, 0, 0, true, false);
  // fire sprinkler pipes along aisles top
  for (const mat of ['redPipe', 'bluePipe']) {
    b.pipe(-382, 27.0, mat === 'redPipe' ? -245.2 : -140.5, -144, 27.0, mat === 'redPipe' ? -245.2 : -140.5, 0.22, 8, mat, false, false);
  }
  // overhead lighting strips in cutaway (visible, mounted on top of racks)
  for (const zc of aisleZ) for (let x = -360; x <= -190; x += 34) {
    b.boxAt(7.0, 0.12, 0.34, 'lampCool', x, 28.98, zc, 0, 0, 0, false, false);
  }

  b.flush(); bns.flush();

  // ============================================================ UPDATE
  function update(t, dt) {
    // stacker cranes: travel + hoist
    for (const cr of cranes) {
      const s = cr.cs;
      const px = s.x + Math.sin(t * s.speed + s.phase) * s.cxRange;
      const py = s.cy + Math.sin(t * s.speed * 1.63 + s.phase * 1.9) * s.cyRange;
      cr.cg.position.set(px, 0, s.z);
      cr.car.position.y = Math.max(2.0, Math.min(26.2, py));
    }
    // outbound cartons
    for (const c of cartons) {
      const p = frac(t / 48 + c.phase);
      c.m.position.set(-374 + p * 196, 0.76 + c.h / 2, zOut); // bottom on roller top 0.76 (roller r 0.14 at y 0.62)
    }
    // shuttles between packing and WMS (linear ping-pong along x=-179..-172 at z=-131.5)
    for (const sh of shuttles) {
      const p = frac(t / 28 + sh.phase);
      const go = p < 0.5 ? p * 2 : 2 - p * 2;
      const e = go * go * (3 - 2 * go);
      sh.a.position.set(-180 + e * 12, 0.09, -131.4);
      sh.a.rotation.y = p < 0.5 ? 0 : Math.PI;
    }
    for (const w of workers) animateWorker(w.w, t, w.phase);
    for (const wk of walkers) {
      const ph = frac(t / 124 + wk.phase);
      const x = wk.dir > 0 ? -380 + ph * 208 : -172 - ph * 208;
      wk.x = x; wk.w.visible = x > -370 && x < -183;
      wk.w.position.set(x, 0.08, -146.2); wk.w.rotation.y = wk.dir > 0 ? 0 : Math.PI;
      animateWorker(wk.w, t, wk.phase * 6);
    }
  }
  ctx.updatables.push(update);

  motion(ctx, 'logistics', 'stacker_crane_0_x', () => cranes[0].cg.position.x);
  motion(ctx, 'logistics', 'stacker_crane_0_carriage_y', () => cranes[0].car.position.y);
  motion(ctx, 'logistics', 'crane_1_carriage_y', () => cranes[1].car.position.y);
  motion(ctx, 'logistics', 'outbound_carton_0_x', () => cartons[0].m.position.x);
  motion(ctx, 'logistics', 'shuttle_agv_0_x', () => shuttles[0].a.position.x);
  motion(ctx, 'logistics', 'picker_0_x', () => walkers[0].x);
  motion(ctx, 'logistics', 'picker_1_x', () => walkers[1].x);

  return { key: 'logistics', group: g, shell, update };
}
