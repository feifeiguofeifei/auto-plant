import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { StaticBatch } from '../core/batch.js';
import { createShopShell } from './shell.js';
import { createRobotIK, solveRobotIK, getRobotTip } from './robotics.js';
import { createAGV } from './vehicles.js';
import { createWorker, animateWorker } from './people.js';
import { makeBoard, makeSignPlane, addFloorText, addFloorLabel, FONT_CN, FONT_DISPLAY } from '../core/helpers.js';
import { smoothstep, frac, lerp } from '../core/rng.js';
import { motion } from '../core/motion.js';
import {
  initParts, createAssemblyCar, makeAssemblySkid, makeBatteryPack, makeWheelAssembly,
  makeCockpitModule, makeCarryGlass, makeSeat, makeRearBench, makeFrontBumper, partsMaterials,
} from './parts.js';

// =============================================================================
// GENERAL ASSEMBLY — progressive, physically staged final assembly:
//   S1 内饰基础 (carpet/harness/door cards)  S2 仪表台模块 (IK robot inserts real cockpit)
//   S3 底盘预装 (subframes/e-drive/suspension) S4 电池合装 (AGV raises real battery pack)
//   S5 风挡玻璃 (2 suction robots place windshield & rear glass)  S6 轮胎 (2 torque robots fit 4 wheels)
//   S7 整车下线 (bumpers/lights/mirrors trim on) → EOL tunnel
// =============================================================================
export function buildAssembly(ctx) {
  const { root, mats, T } = ctx;
  initParts(mats);
  const PM = partsMaterials();
  const zone = { key: 'assembly', x0: 234, x1: 474, z0: -100, z1: 90, h: 16 };
  const g = new THREE.Group(); g.name = 'AssemblyShop'; root.add(g);
  const shell = createShopShell({
    parent: g, mats, T, zone, index: '04', name: '总装车间', en: 'GENERAL ASSEMBLY', accentMat: 'safetyYellow', lowerMat: 'wallLowerWarm',
    roofSolarBands: [
      { x0: 244, x1: 464, z0: -92, z1: -28 },
      { x0: 244, x1: 464, z0: 8, z1: 80 },
    ],
    doorsSouth: [260, 448],
    roofExtras: ({ roofBatch: rb, cx, cz, W, D, h }) => {
      rb.boxAt(W * 0.6, 0.65, 2.8, 'roofDark', cx, h + 0.78, cz - 44);
      rb.boxAt(W * 0.55, 0.14, 1.8, 'windowCool', cx, h + 1.1, cz - 44);
      rb.boxAt(W * 0.5, 0.55, 2.4, 'wallPanelGrey', cx - 14, h + 0.72, cz + 48);
    },
  });

  // ---------------------------------------------------------------- FLOOR
  {
    const geo = new THREE.PlaneGeometry(238, 188);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 238 / 12, uv.getY(i) * 188 / 12);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: T.concrete.clone(), roughness: 0.56, metalness: 0.08, color: 0xc8c6c0 });
    mat.map.needsUpdate = true;
    const floor = new THREE.Mesh(geo, mat); floor.position.set(354, 0.06, -5); floor.receiveShadow = true; g.add(floor);
  }
  const b = new StaticBatch(g, mats);
  const bns = new StaticBatch(g, mats);

  const zLine = 18, slotX = [244, 272, 302, 334, 366, 400, 430, 450], NS = slotX.length;
  const MOVE_FRAC = 0.24, T_CYCLE = 60, EXIT_X = 466;
  const CAR_BASE_Y = 0.78, CAR_Y = CAR_BASE_Y + 0.148;   // skid sled rests on conveyor slats at 0.78; car origin = 0.928 above floor
  const STAGE_T = 0.52;                                  // parts become visible when robot has presented them
  // per-station release point (slot index = physical station - 1): robots retract before the installed part is revealed
  // S1 trim 0.32 · S2 cockpit 0.64 · S3 chassis 0.52 · S4 battery 0.52 · S5 glass 0.66 · S6 wheels 0.72 · S7 final 0.52 · exit 0.30
  const STAGE_RELEASE = [0.30, 0.32, 0.64, 0.52, 0.66, 0.72, 0.52, 0.30];

  // green pedestrian walkway + safety lines
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x2f8064, roughness: 0.78, transparent: true, opacity: 0.74 });
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(224, 2.3), greenMat);
  walk.rotation.x = -Math.PI / 2; walk.position.set(354, 0.074, 45.6); walk.receiveShadow = true; g.add(walk);
  for (const zz of [43.6, 47.6, -4.0, 41.0]) bns.boxAt(224, 0.024, 0.2, 'safetyYellow', 354, 0.073, zz, 0, 0, 0, false, false);
  for (const lz of [2, 38]) {
    bns.boxAt(212, 0.024, 0.14, 'stripeCyan', 350, 0.071, lz + 1.3, 0, 0, 0, false, false);
    bns.boxAt(212, 0.024, 0.14, 'stripeCyan', 350, 0.071, lz - 1.3, 0, 0, 0, false, false);
    for (let x = 256; x < 450; x += 12) bns.boxAt(0.7, 0.026, 0.45, 'safetyYellow', x, 0.072, lz, 0, 0, 0, false, false);
  }

  // ---------------------------------------------------------------- ELEVATED CONVEYOR (car floor at ~1.15 m, AGV passes underneath)
  for (const sz of [-1.72, 1.72]) {
    // longitudinal box beams on pedestals
    b.boxAt(216, 0.22, 0.26, 'steelBlue', 354, 0.64, zLine + sz);
    b.boxAt(216, 0.07, 0.30, 'safetyYellow', 354, 0.785, zLine + sz, 0, 0, 0, true, false);
  }
  for (let x = 248; x <= 460; x += 4.4) {
    for (const sz of [-1.72, 1.72]) {
      b.boxAt(0.22, 0.58, 0.22, 'steelDark', x, 0.33, zLine + sz);
      b.boxAt(0.42, 0.08, 0.4, 'concreteDark', x, 0.08, zLine + sz);
      b.boxAt(0.14, 0.10, 0.14, 'safetyYellow', x, 0.80, zLine + sz, 0, 0, 0, true, false);
    }
    b.boxAt(0.2, 0.16, 3.7, 'steelDark', x, 0.62, zLine);
  }
  for (let x = 250; x <= 458; x += 1.8) bns.boxAt(0.12, 0.03, 2.3, 'steelDark', x, 0.765, zLine, 0, 0, 0, false, false);
  // portals (raised)
  const addPortal = (cx) => {
    b.boxAt(8.5, 0.55, 11.8, 'graphite', cx, 5.55, zLine);
    b.boxAt(8.7, 0.24, 12.2, 'safetyYellow', cx, 5.88, zLine);
    for (const sz of [-5.6, 5.6]) {
      b.boxAt(8.5, 4.9, 0.42, 'stripeOrange', cx, 2.95, zLine + sz);
      b.boxAt(1.3, 0.9, 0.46, 'white', cx, 4.65, zLine + sz);
      b.boxAt(0.8, 0.42, 0.48, 'screenCyan', cx, 4.65, zLine + sz);
    }
  };
  addPortal(243); addPortal(461);
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x19222b, roughness: 0.86, side: THREE.DoubleSide });
  const c1 = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 4.5), curtainMat); c1.rotation.y = Math.PI / 2; c1.position.set(238.2, 3.0, zLine); g.add(c1);

  // ---------------------------------------------------------------- KITTING RACKS, BOARDS, CHARGING, STAGING
  const rackXsNorth = [256, 284, 316, 348, 380, 414, 440];
  const rackXsSouth = [256, 284, 316, 348, 382, 414, 440];
  rackXsNorth.forEach((x, i) => addRack(b, mats, x, 5.3, i % 3, true));
  rackXsSouth.forEach((x, i) => addRack(b, mats, x, 29.8, (i + 1) % 3, false));
  const boards = [
    { x: 272, title: 'S1 内饰线 TRIM', rows: [{ label: '线束/地毯', value: '100%', valueColor: '#3ee6a6' }, { label: '工位', value: '68 / 168' }, { label: '线速', value: '0.48 m/min' }] },
    { x: 302, title: 'S2 仪表台 COCKPIT', rows: [{ label: '模块', value: 'IP + HUD' }, { label: '拧紧', value: '8 / 8', valueColor: '#3ee6a6' }, { label: '节拍', value: '58 s' }] },
    { x: 334, title: 'S3 底盘预装 CHASSIS', rows: [{ label: '电驱', value: '390 kW' }, { label: '悬架', value: '4 角 · 在线' }, { label: '工位', value: '104' }] },
    { x: 366, title: 'S4 电池合装 MARRIAGE', rows: [{ label: '电池包', value: '100 kWh' }, { label: '举升高度', value: '0.42 m' }, { label: '定位偏差', value: '0.4 mm' }] },
    { x: 400, title: 'S5 风挡玻璃 GLASS', rows: [{ label: '前风挡', value: '夹层 · 镀银' }, { label: '真空度', value: '-82 kPa' }, { label: '涂胶宽度', value: '12.4 mm' }] },
    { x: 430, title: 'S6 轮胎 TIRE', rows: [{ label: '当前扭矩', value: '139.2 N·m' }, { label: '轮胎', value: '255/45 R20' }, { label: '合格', value: '20 / 20', valueColor: '#3ee6a6' }] },
    { x: 450, title: 'S7 整车下线 EOL', rows: [{ label: '今日下线', value: '412 台' }, { label: '一次合格', value: '98.7%', valueColor: '#3ee6a6' }, { label: 'VIN', value: '…7E0A2186' }] },
  ];
  boards.forEach((bd) => {
    const board = makeBoard({ w: 5.7, h: 2.1, title: bd.title, sub: 'ST-' + String(boards.indexOf(bd) + 1).padStart(2, '0'), accent: '#ffb547', rows: bd.rows });
    board.position.set(bd.x, 6.55, 6.15); g.add(board);
    for (const sx of [-2.55, 2.55]) {
      b.boxAt(0.16, 7.4, 0.16, 'steelBlue', bd.x + sx, 3.75, 6.22);
      b.boxAt(0.5, 0.22, 0.5, 'concreteDark', bd.x + sx, 0.17, 6.22);
    }
    b.boxAt(5.3, 0.14, 0.14, 'steelBlue', bd.x, 5.45, 6.22);
  });
  const labels = [[272, 'S1 内饰线 TRIM'], [302, 'S2 仪表台 COCKPIT'], [334, 'S3 底盘预装 CHASSIS'], [366, 'S4 电池合装 MARRIAGE'], [400, 'S5 风挡玻璃 GLASS'], [430, 'S6 轮胎 TIRE'], [450, 'S7 整车下线 EOL']];
  labels.forEach(([x, t]) => addFloorLabel(g, t, x, 24.6, 11.5, 1.9, '#1e2b36', 0.86, 0, 700));
  addFloorText(g, { text: 'FINAL ASSEMBLY  ·  总装车间', sub: '58 JPH  /  132 AGVs  /  TRIM · COCKPIT · CHASSIS · MARRIAGE · GLASS · TIRES · EOL', x: 350, z: 67, w: 66, h: 15.5, color: '#34424e', opacity: 0.68, subColor: '#8a6a1f' });
  addFloorLabel(g, 'AGV CHARGING  ·  AGV 充电区', 252, 62, 17, 2.0, '#46545f', 0.85, 0, 700);
  addFloorLabel(g, 'PALLET STAGING  ·  线边排序缓存', 447, 59, 20, 2.0, '#46545f', 0.85, 0, 700);
  for (let k = 0; k < 4; k++) {
    const cz = 63 + k * 6.2;
    bns.boxAt(5.2, 0.026, 0.14, 'markWhite', 252, 0.072, cz - 2.2, 0, 0, 0, false, false);
    b.boxAt(0.55, 1.55, 0.42, 'white', 247.6, 0.86, cz);
    b.boxAt(0.06, 0.32, 0.22, 'ledGreen', 247.92, 1.22, cz, 0, 0, 0, false, false);
    b.boxAt(0.4, 0.26, 0.06, 'screenCyan', 247.9, 0.92, cz, 0, 0, 0, false, false);
  }
  const binCols = ['stripeBlue', 'rackOrange', 'machineGrey', 'safetyYellow', 'stripeGreen'];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const px = 434 + c * 8.4, pz = 64 + r * 7.2;
    b.boxAt(5.6, 0.24, 3.2, 'wood', px, 0.22, pz);
    b.boxAt(5.0, 0.12, 2.6, 'steelDark', px, 0.05, pz);
    const layers = 1 + ((r + c) % 3);
    for (let l = 0; l < layers; l++) for (let k = 0; k < 2; k++) {
      b.boxAt(2.2, 0.95, 2.2, binCols[(r + c + k + l) % binCols.length], px - 1.25 + k * 2.5, 0.82 + l * 1.0, pz);
      b.boxAt(2.25, 0.08, 2.25, 'graphite', px - 1.25 + k * 2.5, 1.3 + l * 1.0, pz, 0, 0, 0, true, false);
    }
  }
  b.boxAt(3.2, 2.2, 2.2, 'white', 430, 1.2, 77.5); b.boxAt(3.26, 0.2, 2.26, 'stripeOrange', 430, 2.35, 77.5);

  // ---------------------------------------------------------------- ELEVATED LINE: 8 CARS (8-SLOT STOP-AND-GO)
  const colorsHex = [0xe9eaec, 0x17386b, 0xaeb6bd, 0xb4202c, 0x3d4650, 0x1f5a4a, 0xe7d7c0, 0xd8dde2];
  const skidGeo = makeAssemblySkid();
  const carList = [];
  const t0 = performance.now();
  for (let i = 0; i < NS; i++) {
    const cg = new THREE.Group(); cg.name = 'AsmCarrier';
    const skid = skidGeo.clone(true); skid.position.y = 0.0; cg.add(skid);
    const carData = createAssemblyCar({ colorHex: colorsHex[i % colorsHex.length], wheelStyle: [0, 2, 1][i % 3], cast: true });
    carData.group.position.set(0, 0.148, 0); cg.add(carData.group);
    cg.position.set(slotX[i], CAR_BASE_Y, zLine);
    g.add(cg);
    carList.push({ cg, carData, phase: i / NS, stage: -1 });
  }
  if (typeof console !== 'undefined') console.log('[assembly] 8 cars built in', Math.round(performance.now() - t0), 'ms');

  // ---------------------------------------------------------------- IK ROBOTS + RACK CARTS
  const tipV = new THREE.Vector3();
  const workV = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function addIkRobot({ x, z, color = 'robotBlue', tool = 'gripper', scale = 1.24, tipMat = null, beta = -0.35 }) {
    const rb = createRobotIK({ color, tool, scale, tipMat, beta });
    rb.position.set(x, 0.08, z); g.add(rb);
    bns.cylAt(1.18 * scale, 1.18 * scale, 0.022, 26, 'safetyYellow', x, 0.074, z, 0, 0, 0, false, false);
    bns.cylAt(0.98 * scale, 0.98 * scale, 0.024, 26, 'graphite', x, 0.077, z, 0, 0, 0, false, false);
    b.cylAt(0.54 * scale, 0.6 * scale, 0.38, 18, 'machineDark', x, 0.27, z);
    return rb;
  }
  // key-frame path evaluator (local 0..1): keys [[t, [x,y,z]], ...]
  function pathAt(local, keys, out) {
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (local <= b[0]) {
        const k = smoothstep(0, 1, (local - a[0]) / Math.max(1e-5, b[0] - a[0]));
        return out.set(lerp(a[1][0], b[1][0], k), lerp(a[1][1], b[1][1], k), lerp(a[1][2], b[1][2], k));
      }
    }
    const l = keys[keys.length - 1][1]; return out.set(l[0], l[1], l[2]);
  }

  // ---- S2 cockpit robot (blue gripper, north side) + cockpit rack cart
  const cockpitPick = [302.55, 1.34, 12.8], cockpitInsert = [302.56, CAR_Y + 0.90, 18.0], cockpitAbove = [302.3, 3.05, 15.8];
  const cockpitRobot = addIkRobot({ x: 301.6, z: 14.4, color: 'robotBlue', tool: 'gripper', scale: 1.24 });
  {
    const mod = makeCockpitModule();
    const wrap = new THREE.Group(); wrap.position.set(0, 0.86, 0); wrap.rotation.set(0, 0, -Math.PI / 2); wrap.add(mod);
    // place module centre slightly behind gripper palm so it visually sits between fingers
    mod.position.set(0, 0.10, 0);
    cockpitRobot.userData.j.j6.add(wrap);
    // cockpit rack cart at pick location (extra module for display)
    const k = new StaticBatch(g, mats);
    k.boxAt(1.9, 0.14, 1.5, 'steelBlue', 302.55, 0.80, 12.5); // cart deck top 0.87 = spare cockpit module bottom
    for (const dx of [-0.8, 0.8]) for (const dz of [-0.6, 0.6]) { k.cylAt(0.12, 0.12, 0.1, 10, 'rubber', 302.55 + dx, 0.14, 12.5 + dz, 0, 0, Math.PI / 2); k.boxAt(0.1, 0.70, 0.1, 'steelBlue', 302.55 + dx, 0.47, 12.5 + dz); }
    for (const dx of [-0.85, 0.85]) k.boxAt(0.12, 0.12, 1.5, 'stripeOrange', 302.55 + dx, 0.96, 12.5);
    k.boxAt(1.9, 0.06, 0.08, 'safetyYellow', 302.55, 0.96, 12.5 + 0.72); k.boxAt(1.9, 0.06, 0.08, 'safetyYellow', 302.55, 0.96, 12.5 - 0.72);
    k.flush();
    const spare = makeCockpitModule(); spare.position.set(302.55, 1.22, 12.5); g.add(spare);
  }

  // ---- S5 windshield robot (yellow suction, south) + rear glass robot (white suction, north)
  const wsRobot = addIkRobot({ x: 399.7, z: 21.3, color: 'robotYellow', tool: 'suction', scale: 1.30, beta: -0.2 });
  wsRobot.userData.j.j6.add(makeCarryGlass('windshield'));
  const rgRobot = addIkRobot({ x: 400.6, z: 14.8, color: 'robotWhite', tool: 'suction', scale: 1.36, beta: -0.2 });
  rgRobot.userData.j.j6.add(makeCarryGlass('rear'));
  // glass racks (stacked spares)
  {
    const k = new StaticBatch(g, mats);
    // windshield rack cart (south side)
    k.boxAt(1.8, 0.12, 1.2, 'steelBlue', 396.6, 0.56, 23.2);
    for (const dx of [-0.75, 0.75]) for (const dz of [-0.45, 0.45]) { k.cylAt(0.11, 0.11, 0.1, 10, 'rubber', 396.6 + dx, 0.14, 23.2 + dz, 0, 0, Math.PI / 2); k.boxAt(0.09, 0.42, 0.09, 'steelBlue', 396.6 + dx, 0.34, 23.2 + dz); }
    for (let i = 0; i < 3; i++) k.boxAt(0.08, 0.9, 0.08, 'safetyYellow', 396.6 - 0.65 + i * 0.65, 1.05, 23.2 + 0.4, 0.2, 0, 0);
    // rear glass rack (north side)
    k.boxAt(1.5, 0.12, 1.0, 'steelBlue', 404.2, 0.56, 13.7);
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.4, 0.4]) { k.cylAt(0.11, 0.11, 0.1, 10, 'rubber', 404.2 + dx, 0.14, 13.7 + dz, 0, 0, Math.PI / 2); k.boxAt(0.09, 0.42, 0.09, 'steelBlue', 404.2 + dx, 0.34, 13.7 + dz); }
    k.flush();
    for (let i = 0; i < 3; i++) {
      // makeCarryGlass is authored in gripper-tool coords (glass sits at local y≈0.49); centre it so the stack physically leans on the rack deck (top 0.62)
      const w1 = new THREE.Group(); const p1 = makeCarryGlass('windshield'); p1.position.y = -0.49; w1.add(p1);
      w1.rotation.x = -0.30; w1.position.set(396.6, 0.806 + i * 0.06, 23.0 - i * 0.06); g.add(w1);
      const w2 = new THREE.Group(); const p2 = makeCarryGlass('rear'); p2.position.y = -0.49; w2.add(p2);
      w2.rotation.x = 0.22; w2.rotation.y = Math.PI; w2.position.set(404.2, 0.768 + i * 0.06, 13.72 + i * 0.05); g.add(w2);
    }
  }

  // ---- S6 tire robots (blue torque, south + north) + wheel rack carts
  const tireS = addIkRobot({ x: 430.0, z: 20.9, color: 'robotBlue', tool: 'torque', scale: 1.24, beta: -0.3 });
  const tireN = addIkRobot({ x: 430.0, z: 15.1, color: 'robotBlue', tool: 'torque', scale: 1.24, beta: -0.3 });
  function attachWheel(rb, style) {
    const w = makeWheelAssembly({ style });
    w.position.set(0, 0.90, 0); w.rotation.x = -Math.PI / 2;
    rb.userData.j.j6.add(w);
  }
  attachWheel(tireS, 0); attachWheel(tireN, 0);
  // wheel rack carts with spare wheels
  const wheelProto = makeWheelAssembly({ style: 0 });
  for (const [cx, cz, rot] of [[433.3, 22.9, 0], [426.7, 13.1, Math.PI]]) {
    const k = new StaticBatch(g, mats);
    k.boxAt(1.5, 0.1, 1.25, 'steelBlue', cx, 0.56, cz);
    for (const dx of [-0.62, 0.62]) for (const dz of [-0.45, 0.45]) { k.cylAt(0.11, 0.11, 0.1, 10, 'rubber', cx + dx, 0.14, cz + dz, 0, 0, Math.PI / 2); k.boxAt(0.09, 0.42, 0.09, 'steelBlue', cx + dx, 0.34, cz + dz); }
    for (const dx of [-0.85, 0.85]) k.boxAt(0.08, 0.9, 1.0, 'safetyYellow', cx + dx, 1.08, cz);
    k.flush();
    for (let i = 0; i < 2; i++) {
      const w = wheelProto.clone(true); w.position.set(cx, 0.966, cz + (i === 0 ? -0.16 : 0.16) * (rot ? -1 : 1)); w.rotation.y = rot; w.scale.setScalar(0.94); g.add(w);
    }
  }

  // ---- S4 battery marriage AGV + real battery pack on scissor lift, reloaded by an overhead drop-loading gantry
  const mAgv = createAGV({ payload: 'empty', accent: 0xff6426, led: 'ledAmber' });
  mAgv.scale.set(1.16, 1.0, 1.55); mAgv.rotation.y = Math.PI / 2; g.add(mAgv); // after 90° yaw the local Z axis is world X: deck 2.40 m wide × 3.6 m long carries the cross-wise 2.36 m pack
  const mPack = makeBatteryPack({ cover: true }); g.add(mPack);
  // lift platform: pack bottom (-0.025 from its origin) sits on the plate top; plate rides a scissor lift + 4 guide rods on the AGV deck
  const mPlate = new THREE.Mesh(new RoundedBoxGeometry(2.55, 0.06, 1.80, 1, 0.025), mats.safetyYellow); g.add(mPlate);
  const M_DECK_TOP = 0.7025;
  const mDeckPlate = new THREE.Mesh(new RoundedBoxGeometry(2.38, 0.025, 3.30, 1, 0.012), mats.machineDark); mDeckPlate.position.y = 0.69; g.add(mDeckPlate);
  const mScissorArms = [];
  for (const sz of [-0.52, 0.52]) for (const dir of [1, -1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1, 0.075, 0.055), mats.machineDark); g.add(arm);
    mScissorArms.push({ arm, sz, dir });
  }
  const mScissorPin = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.22, 10), mats.chrome); mScissorPin.rotation.x = Math.PI / 2; g.add(mScissorPin);
  const mRams = [];
  for (const dx of [-1.0, 1.0]) for (const dz of [-0.72, 0.72]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.066, 0.055, 10), mats.machineDark); g.add(collar);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1, 10), mats.chrome); g.add(rod);
    mRams.push({ dx, dz, collar, rod });
  }
  // low guide rails on floor for the marriage AGV spur
  for (const sx of [-1.45, 1.45]) { bns.boxAt(0.12, 0.024, 7.2, 'stripeCyan', 366 + sx, 0.073, 21.45, 0, 0, 0, false, false); }
  addFloorLabel(g, 'BATTERY MARRIAGE  ·  电池合装 AGV 通道', 372.6, 24.4, 18, 1.7, '#1e2b36', 0.8, 0, 700);

  // overhead drop-loading gantry at the AGV reload station (x=366, z=24.9): lowers the next pack onto the scissor platform
  for (const sx of [-1.7, 1.7]) for (const sz of [-1.2, 1.2]) {
    b.boxAt(0.26, 4.30, 0.26, 'stripeOrange', 366 + sx, 2.23, 24.9 + sz);
    b.boxAt(0.56, 0.24, 0.56, 'concreteDark', 366 + sx, 0.20, 24.9 + sz);
  }
  for (const sz of [-1.2, 1.2]) b.boxAt(3.66, 0.28, 0.26, 'stripeOrange', 366, 4.50, 24.9 + sz);
  for (const sx of [-1.7, 1.7]) b.boxAt(0.26, 0.28, 2.66, 'stripeOrange', 366 + sx, 4.50, 24.9);
  b.boxAt(3.3, 0.18, 0.24, 'steelBlue', 366, 4.33, 24.9);
  const mLoadHead = new THREE.Group(); g.add(mLoadHead);
  {
    const lh = new StaticBatch(mLoadHead, mats);
    lh.boxAt(2.50, 0.10, 1.64, 'machineGrey', 0, 0, 0);
    lh.boxAt(2.62, 0.06, 0.18, 'safetyYellow', 0, 0.08, 0.74, 0, 0, 0, true, false);
    lh.boxAt(2.62, 0.06, 0.18, 'safetyYellow', 0, 0.08, -0.74, 0, 0, 0, true, false);
    for (const cx of [-1.02, 1.02]) for (const cz of [-0.62, 0.62]) {
      lh.boxAt(0.22, 0.16, 0.30, 'machineDark', cx, -0.11, cz);
      lh.boxAt(0.10, 0.10, 0.10, 'chrome', cx, -0.21, cz);
    }
    lh.boxAt(0.34, 0.18, 0.34, 'steelBlue', 0, 0.14, 0);
    lh.flush();
  }
  const mLoadRod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 10), mats.steelDark); g.add(mLoadRod);
  const mLoadHook = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.42), mats.machineDark); g.add(mLoadHook);

  // ---------------------------------------------------------------- AGV FLEET (8 on guided loop)
  const loopPts = [
    [256, 38], [340, 38], [432, 38], [454, 36.5], [463, 31], [464, 24], [462, 12], [457, 4.5], [442, 2.5],
    [340, 2.5], [262, 2.5], [246, 4.5], [240.5, 10], [240, 18], [240.5, 27], [244, 34],
  ].map(([x, z]) => new THREE.Vector3(x, 0.1, z));
  const agvCurve = new THREE.CatmullRomCurve3(loopPts, true, 'centripetal', 0.5);
  const agvPayloads = ['battery', 'seat', 'crate', 'drive', 'pallet', 'battery', 'empty', 'drive'];
  const agvs = [];
  for (let i = 0; i < 8; i++) {
    const a = createAGV({ payload: agvPayloads[i], accent: i % 2 ? 0xff6426 : 0x2fc7d8 });
    g.add(a);
    agvs.push({ a, phase: i / 8, speedVar: 1 + (i % 3) * 0.015 });
  }
  for (let k = 0; k < 2; k++) {
    const a = createAGV({ payload: 'empty', accent: 0x2fc7d8 });
    a.position.set(252.6, 0.08, 63 + k * 6.2); a.rotation.y = Math.PI; g.add(a);
  }

  // ---------------------------------------------------------------- WORKERS (10 station + 2 walkers)
  const workers = [];
  const addW = (x, z, tx, tz, pose, suit, helmet) => {
    const w = createWorker({ pose, suit, helmet, scale: 1.06 }); w.position.set(x, 0.08, z); w.rotation.y = Math.atan2(-(tz - z), tx - x); g.add(w);
    workers.push({ w, phase: x * 0.2 + z * 0.1 });
  };
  addW(268.4, 14.0, 272, 18, 'work', 0x2e65ad, 0xf2b90f);
  addW(275.6, 22.2, 272, 18, 'work', 0x2e65ad, 0xffffff);
  addW(334.0, 22.0, 334, 18, 'inspect', 0x2e65ad, 0xf2b90f);
  addW(364.0, 21.7, 366, 18, 'work', 0x275a73, 0xf2b90f);
  addW(369.6, 14.0, 366, 18, 'work', 0x275a73, 0xffffff);
  addW(404.2, 22.6, 400, 18, 'tablet', 0x2e65ad, 0xf2b90f);
  addW(426.4, 22.4, 430, 18, 'work', 0x2e65ad, 0xf2b90f);
  addW(433.6, 13.6, 430, 18, 'work', 0x275a73, 0xffffff);
  addW(456.0, 21.8, 450, 18, 'tablet', 0x2e65ad, 0xffffff);
  addW(447.0, 66.5, 444, 63, 'inspect', 0x4a6a8c, 0xf2b90f);
  const walkers = [];
  for (let i = 0; i < 2; i++) {
    const w = createWorker({ pose: 'walk', suit: i ? 0x2e65ad : 0x245a92, helmet: i ? 0xf2b90f : 0xffffff });
    w.position.set(260, 0.08, 45.3); g.add(w);
    walkers.push({ w, dir: i === 0 ? 1 : -1, phase: i * 0.5, x: 260 });
  }

  // ---------------------------------------------------------------- EMS OVERHEAD CONVEYOR (seats / cockpit / bumper carriers, behind line)
  b.boxAt(220, 0.32, 0.42, 'steelBlue', 356, 6.14, 10.8);
  b.boxAt(220, 0.09, 0.16, 'safetyYellow', 356, 5.95, 11.02, 0, 0, 0, true, false);
  for (let x = 248; x <= 466; x += 27.25) {
    b.boxAt(0.25, 6.14, 0.25, 'stripeOrange', x, 3.15, 10.8);
    b.boxAt(0.62, 0.3, 0.62, 'concreteDark', x, 0.25, 10.8);
  }
  for (let x = 262; x <= 450; x += 37.5) b.boxAt(3.6, 0.08, 0.22, 'lampCool', x, 5.85, 10.8, 0, 0, 0, false, false);
  const emsCarriers = [];
  {
    // EMS carriers: rail trolley → drop link → rectangular carrier cage with a bottom support frame.
    // All payloads are real parts resting on the cage slats (y = 4.24), not floating under the rail.
    const DECK_Y = 4.24;
    for (let i = 0; i < 5; i++) {
      const cg = new THREE.Group(); cg.userData.lodDynamic = true;
      const hang = new StaticBatch(cg, mats);
      // trolley block riding the rail underside (rail bottom 5.98) + drop link
      hang.boxAt(0.56, 0.22, 0.54, 'machineDark', 0, 5.88, 0);
      hang.boxAt(0.20, 0.50, 0.20, 'steelBlue', 0, 5.54, 0);
      // top frame at 5.26
      for (const sz of [-0.9, 0.9]) hang.boxAt(2.30, 0.10, 0.10, 'steelBlue', 0, 5.26, sz);
      for (const sx of [-1.10, 1.10]) hang.boxAt(0.10, 0.10, 1.86, 'steelBlue', sx, 5.26, 0);
      // four drop rods
      for (const sx of [-1.10, 1.10]) for (const sz of [-0.9, 0.9]) hang.boxAt(0.07, 0.97, 0.07, 'steelDark', sx, 4.725, sz);
      // bottom support frame (top = DECK_Y) + two slats under the payload
      for (const sz of [-0.9, 0.9]) hang.boxAt(2.30, 0.08, 0.10, 'safetyYellow', 0, DECK_Y - 0.04, sz);
      for (const sx of [-1.10, 1.10]) hang.boxAt(0.10, 0.08, 1.86, 'safetyYellow', sx, DECK_Y - 0.04, 0);
      for (const sz of [-0.45, 0.45]) hang.boxAt(2.20, 0.08, 0.12, 'machineDark', 0, DECK_Y - 0.04, sz);
      hang.flush();
      // real payloads: front seat ×2, cockpit module, rear seat bench, front bumper skin
      if (i === 0 || i === 1) {
        const w = new THREE.Group();
        const st = makeSeat(); st.scale.setScalar(0.95); st.rotation.y = 0.5; w.add(st);
        w.position.set(0, DECK_Y, 0); cg.add(w);
      } else if (i === 2) {
        const w = new THREE.Group();
        const cm = makeCockpitModule(); cm.scale.setScalar(0.82); cm.position.set(0.045, 0.34, 0); w.add(cm);
        w.position.set(0, DECK_Y, 0); cg.add(w);
      } else if (i === 3) {
        const w = new THREE.Group();
        const rb = makeRearBench(); rb.scale.setScalar(0.95); rb.position.set(0.935, -0.5, 0); w.add(rb);
        w.position.set(0, DECK_Y, 0); cg.add(w);
      } else {
        const w = new THREE.Group();
        const fb = makeFrontBumper(null); fb.position.set(-2.15, -0.2, 0); w.add(fb);
        w.position.set(0, DECK_Y, 0); cg.add(w);
      }
      cg.position.set(250, 0, 10.8); g.add(cg);
      emsCarriers.push({ cg, phase: i / 5, x: 250 });
    }
  }

  b.flush(); bns.flush();

  // ---------------------------------------------------------------- UPDATE
  const _t = new THREE.Vector3();
  const pathKeys = {
    cockpit: [[0.00, cockpitPick], [0.16, cockpitPick], [0.34, cockpitAbove], [0.44, cockpitInsert], [0.66, cockpitInsert], [0.84, cockpitAbove], [1.00, cockpitPick]],
    windshield: [[0.00, [396.6, 1.30, 23.0]], [0.14, [396.6, 1.30, 23.0]], [0.32, [400.2, 3.1, 20.4]], [0.43, [400.86, CAR_Y + 1.36, 18.02]], [0.64, [400.86, CAR_Y + 1.36, 18.02]], [0.82, [400.3, 3.15, 20.2]], [1.00, [396.6, 1.30, 23.0]]],
    rearglass: [[0.00, [404.2, 1.25, 13.72]], [0.14, [404.2, 1.25, 13.72]], [0.34, [400.4, 3.15, 16.4]], [0.44, [398.30, CAR_Y + 1.40, 18.02]], [0.64, [398.30, CAR_Y + 1.40, 18.02]], [0.82, [400.6, 3.15, 16.6]], [1.00, [404.2, 1.25, 13.72]]],
  };
  function tireKeys(side) {
    const zc = side > 0 ? 18.815 : 17.185;
    const pick = side > 0 ? [433.3, 1.0, 22.72] : [426.7, 1.0, 13.28];
    const hubF = [431.47, CAR_Y + 0.37, zc], hubR = [428.53, CAR_Y + 0.37, zc];
    const lift = [side > 0 ? 432.6 : 427.4, 1.7, side > 0 ? 20.6 : 15.4];
    return [[0.00, pick], [0.12, pick], [0.23, hubF], [0.40, hubF], [0.50, hubR], [0.68, hubR], [0.80, lift], [1.00, pick]];
  }
  pathKeys.tireS = tireKeys(1); pathKeys.tireN = tireKeys(-1);

  function update(t, dt) {
    const gph = frac(t / T_CYCLE);
    const lineLocal = frac(gph * NS); // 0..1 within one slot (all cars synchronized)
    const moving = lineLocal < MOVE_FRAC;
    // ---- cars
    let carAtS2 = 302, carAtS5 = 400, carAtS6 = 430;
    for (const c of carList) {
      const ph = frac(t / T_CYCLE + c.phase);
      const sf = ph * NS, slot = Math.floor(sf), local = sf - slot;
      const e = smoothstep(0, MOVE_FRAC, local);
      let x;
      if (slot === NS - 1) x = slotX[NS - 1] + e * (EXIT_X - slotX[NS - 1]);
      else x = slotX[slot] + (slotX[slot + 1] - slotX[slot]) * e;
      c.cg.position.set(x, CAR_BASE_Y + (local < MOVE_FRAC ? Math.sin(e * Math.PI) * 0.012 : 0), zLine);
      c.cg.visible = x > 250.2 && x < 459.0;
      // progressive build: station n = slotX[slot+1]; keep the completed stage (slot) on arrival, then reveal the newly installed stage once the station tooling releases it
      const rel = STAGE_RELEASE[Math.min(7, slot + 1)];
      let stage = local >= rel ? slot + 1 : slot;
      if (slot >= NS - 1) stage = 7;
      stage = Math.max(0, Math.min(7, stage));
      const lite = !!ctx.lodLite;
      if (stage !== c.stage || lite !== c.lite) { c.stage = stage; c.lite = lite; c.carData.setStage(stage, lite); }
    }
    // ---- IK robots (servo tremble during holds keeps tool live)
    const servo = (seed) => [Math.sin(t * 1.9 + seed) * 0.010, Math.sin(t * 2.3 + seed * 1.7) * 0.008, Math.sin(t * 2.7 + seed * 2.3) * 0.010];
    // cockpit
    pathAt(lineLocal, pathKeys.cockpit, workV);
    workV.x += 0.012 * Math.sin(t * 1.6 + 0.3); workV.y += 0.008 * Math.sin(t * 2.2);
    if (lineLocal > 0.44 && lineLocal < 0.66) { const s = servo(1); workV.x += s[0]; workV.y += s[1] * 0.5; }
    solveRobotIK(cockpitRobot, workV, { beta: -0.25, spin: 0 });
    // windshield
    pathAt(lineLocal, pathKeys.windshield, workV);
    workV.x += 0.012 * Math.sin(t * 1.5 + 1.1); workV.y += 0.008 * Math.sin(t * 2.0 + 0.5);
    if (lineLocal > 0.43 && lineLocal < 0.64) { const s = servo(2); workV.x += s[0] * 0.6; workV.z += s[2] * 0.5; }
    solveRobotIK(wsRobot, workV, { beta: -0.2, spin: 0 });
    // rear glass
    pathAt(lineLocal, pathKeys.rearglass, workV);
    workV.x += 0.012 * Math.sin(t * 1.7 + 2.1); workV.y += 0.008 * Math.sin(t * 2.3 + 0.8);
    if (lineLocal > 0.44 && lineLocal < 0.64) { const s = servo(3); workV.x += s[0] * 0.6; workV.z += s[2] * 0.5; }
    solveRobotIK(rgRobot, workV, { beta: -0.2, spin: 0 });
    // tires (follow the car at S6 if it is moving? tire hub x fixed to nominal slot since robots only work during dwell)
    pathAt(lineLocal, pathKeys.tireS, workV);
    workV.x += 0.010 * Math.sin(t * 1.8 + 0.2); workV.y += 0.006 * Math.sin(t * 2.4 + 0.9);
    if ((lineLocal > 0.23 && lineLocal < 0.50) || (lineLocal > 0.50 && lineLocal < 0.78)) { const s = servo(4); workV.x += s[0] * 0.6; workV.y += s[1] * 0.4; workV.z += s[2] * 0.4; }
    solveRobotIK(tireS, workV, { beta: -0.3, spin: (lineLocal > 0.23 && lineLocal < 0.40) ? t * 6 : (lineLocal > 0.50 && lineLocal < 0.68 ? t * 6 : 0) });
    pathAt(lineLocal, pathKeys.tireN, workV);
    workV.x += 0.010 * Math.sin(t * 1.9 + 1.7); workV.y += 0.006 * Math.sin(t * 2.5 + 2.2);
    if ((lineLocal > 0.23 && lineLocal < 0.50) || (lineLocal > 0.50 && lineLocal < 0.78)) { const s = servo(5); workV.x += s[0] * 0.6; workV.y += s[1] * 0.4; workV.z += s[2] * 0.4; }
    solveRobotIK(tireN, workV, { beta: -0.3, spin: (lineLocal > 0.23 && lineLocal < 0.40) ? t * 6 : (lineLocal > 0.50 && lineLocal < 0.68 ? t * 6 : 0) });

    // ---- battery marriage AGV: one lift per car arrival, synced to the 7.5 s station takt
    const marT = frac(gph * NS);
    let agvZ;
    if (marT < 0.20) agvZ = 24.9;
    else if (marT < 0.33) agvZ = lerp(24.9, 18.0, smoothstep(0.20, 0.33, marT));
    else if (marT < 0.62) agvZ = 18.0;
    else if (marT < 0.78) agvZ = lerp(18.0, 24.9, smoothstep(0.62, 0.78, marT));
    else agvZ = 24.9;
    let liftK;
    if (marT >= 0.33 && marT < 0.46) liftK = smoothstep(0.33, 0.46, marT);
    else if (marT >= 0.46 && marT < 0.52) liftK = 1;
    else if (marT >= 0.52 && marT < 0.62) liftK = 1 - smoothstep(0.52, 0.62, marT);
    else liftK = 0;
    const PACK_REST_Y = M_DECK_TOP + 0.085;   // platform 0.06 + pack lowest point 0.025 above its origin → 0.7875
    const PACK_MATE_Y = CAR_Y + 0.115;        // pack tabs seat against the underbody battery rails (matches buildAsmBattery)
    const liftPackY = lerp(PACK_REST_Y, PACK_MATE_Y, liftK);
    let packY, packVis;
    if (marT >= 0.78 && marT < 0.90) { packY = lerp(2.60, PACK_REST_Y, smoothstep(0.78, 0.90, marT)); packVis = true; } // gantry lowers next pack
    else if (marT >= 0.52 && marT < 0.78) { packY = liftPackY; packVis = false; } // transferred to the car at STAGE_T 0.52; platform lowers empty
    else { packY = liftPackY; packVis = true; }
    mAgv.position.set(366, 0.08, agvZ);
    mDeckPlate.position.set(366, 0.69, agvZ);
    mPlate.position.set(366, liftPackY - 0.055, agvZ);
    mPack.position.set(366, packY, agvZ);
    mPack.visible = packVis;
    // scissor X-links run from the AGV deck top (0.7025) up to the platform underside
    const platBottom = liftPackY - 0.085;
    const H = Math.max(0.02, platBottom - M_DECK_TOP);
    const armLen = Math.hypot(1.24, H), ang = Math.atan2(H, 1.24), midY = M_DECK_TOP + H / 2;
    for (const a of mScissorArms) {
      a.arm.position.set(366, midY, agvZ + a.sz);
      a.arm.rotation.z = a.dir > 0 ? ang : Math.PI - ang;
      a.arm.scale.set(armLen, 1, 1);
    }
    mScissorPin.position.set(366, midY, agvZ);
    for (const r of mRams) {
      r.collar.position.set(366 + r.dx, M_DECK_TOP + 0.017, agvZ + r.dz);
      r.rod.position.set(366 + r.dx, M_DECK_TOP + H / 2, agvZ + r.dz);
      r.rod.scale.y = H; r.rod.visible = H > 0.04;
    }
    // overhead loading gantry head rides on the pack while lowering it, releases at 0.90 and retracts
    let loadPackY;
    if (marT >= 0.78 && marT < 0.90) loadPackY = packY;
    else if (marT >= 0.90 && marT < 0.98) loadPackY = lerp(PACK_REST_Y, 2.60, smoothstep(0.90, 0.98, marT));
    else loadPackY = 2.60;
    const headY = loadPackY + 0.60;
    mLoadHead.position.set(366, headY, 24.9);
    mLoadHook.position.set(366, headY + 0.16, 24.9);
    const rodBot = headY + 0.27, rodLen = Math.max(0.05, 4.24 - rodBot);
    mLoadRod.scale.y = rodLen; mLoadRod.position.set(366, rodBot + rodLen / 2, 24.9);

    // ---- AGV fleet
    for (const ag of agvs) {
      const p = frac(t / 126 * ag.speedVar + ag.phase);
      const pt = agvCurve.getPointAt(p, _t); const tan = agvCurve.getTangentAt(p);
      ag.a.position.set(pt.x, 0.09, pt.z); ag.a.rotation.y = Math.atan2(-tan.z, tan.x);
    }
    // ---- EMS carriers (behind line)
    for (const c of emsCarriers) {
      const x = 244 + frac(t / 62 + c.phase) * 220;
      c.x = x; c.cg.position.x = x;
      c.cg.visible = x > 250 && x < 456;
      c.cg.rotation.x = Math.sin(t * 1.4 + c.phase * 20) * 0.028;
    }
    // ---- walkers
    for (const wk of walkers) {
      const ph = frac(t / 96 + wk.phase);
      const x = wk.dir > 0 ? 252 + ph * 200 : 452 - ph * 200;
      wk.x = x;
      wk.w.position.set(x, 0.08, 45.3); wk.w.rotation.y = wk.dir > 0 ? 0 : Math.PI;
      animateWorker(wk.w, t, wk.phase * 6);
    }
    for (const w of workers) animateWorker(w.w, t, w.phase);
  }
  ctx.updatables.push(update);

  // ---------------------------------------------------------------- MOTION PROBES
  motion(ctx, 'assembly', 'assembly_line_cycle_phase', () => frac((ctx.simT || 0) / T_CYCLE * NS));
  motion(ctx, 'assembly', 'cockpit_robot_j2', () => cockpitRobot.userData.j.j2.rotation.z);
  motion(ctx, 'assembly', 'glass_robot_j3', () => wsRobot.userData.j.j3.rotation.z);
  motion(ctx, 'assembly', 'tire_robot_tip_x', () => { const v = new THREE.Vector3(); getRobotTip(tireS, v); return v.x; });
  motion(ctx, 'assembly', 'battery_marriage_cycle', () => mAgv.position.z * 0.2 + mPack.position.y);
  motion(ctx, 'assembly', 'agv_fleet_0_x', () => agvs[0].a.position.x);
  motion(ctx, 'assembly', 'ems_carrier_1_x', () => emsCarriers[0].x);
  motion(ctx, 'assembly', 'walking_operator_1_x', () => walkers[0].x);
  motion(ctx, 'assembly', 'assembly_worker_arm_z', () => workers[0].w.userData.arms[0].rotation.z);

  return { key: 'assembly', group: g, shell, update };
}

function addRack(b, mats, x, z, variant, north) {
  const W = 5.0, D = 1.25, H = 2.4, dir = north ? 1 : -1;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.boxAt(0.12, H, 0.12, 'steelBlue', x + sx * (W / 2 - 0.06), H / 2 + 0.09, z + sz * (D / 2 - 0.06));
  for (const yy of [0.35, 1.25, 2.1, 2.45]) b.boxAt(W, 0.1, D, yy === 2.45 ? 'stripeOrange' : 'steelDark', x, yy, z);
  const cols = [['stripeBlue', 'rackOrange', 'machineGrey', 'safetyYellow'], ['stripeGreen', 'white', 'rackOrange', 'stripeBlue'], ['rackOrange', 'machineGrey', 'white', 'stripeGreen']][variant % 3];
  let idx = 0;
  for (const yy of [0.42, 1.32]) for (let k = 0; k < 4; k++) {
    const bw = 1.02 + (idx % 2) * 0.1, bh = 0.52 + ((idx + variant) % 3) * 0.12;
    b.boxAt(bw, bh, D - 0.3, cols[(idx + variant) % cols.length], x - W / 2 + 0.68 + k * 1.2, yy + bh / 2 + 0.04, z);
    b.boxAt(bw * 0.94, 0.05, 0.12, 'graphite', x - W / 2 + 0.68 + k * 1.2, yy + bh + 0.08, z + dir * (D / 2 - 0.16), 0, 0, 0, true, false);
    idx++;
  }
  b.boxAt(1.2, 0.26, 0.08, 'safetyYellow', x, 2.68, z + 0.32, 0, 0, 0, false, false);
  b.boxAt(0.9, 0.14, 0.09, 'graphite', x, 2.68, z + 0.33, 0, 0, 0, false, false);
}