import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { StaticBatch } from '../core/batch.js';
import { createShopShell } from './shell.js';
import { createRobotIK, solveRobotIK, getRobotTip } from './robotics.js';
import { createAGV } from './vehicles.js';
import { createWorker, animateWorker } from './people.js';
import { makeBoard, makeSignPlane, addFloorText, addFloorLabel, FONT_CN, FONT_DISPLAY } from '../core/helpers.js';
import { createGlowSprite } from './effects.js';
import { smoothstep, frac, lerp } from '../core/rng.js';
import { motion } from '../core/motion.js';
import {
  initParts, makeBatteryPack, makeBatteryModule, makeEDrive, partsMaterials, flattenGroup,
} from './parts.js';

// =============================================================================
// E-POWERTRAIN & BATTERY SHOP — real components & IK robots:
//   6 battery packs in stop-and-go: tray → 12 modules inserted by 2 gripper IK robots
//   (real prismatic modules from racks) → laser robots braze copper busbars → lid
//   closed & sealed → EOL test. E-drive line carries 4 real 3-in-1 units + robot.
// =============================================================================
export function buildBattery(ctx) {
  const { root, mats, T, sparks, drift } = ctx;
  initParts(mats);
  const PM = partsMaterials();
  const zone = { key: 'battery', x0: 44, x1: 216, z0: -236, z1: -126, h: 13 };
  const g = new THREE.Group(); g.name = 'BatteryShop'; root.add(g);
  const shell = createShopShell({
    parent: g, mats, T, zone, index: '05', name: '三电车间', en: 'E-POWERTRAIN & BATTERY', accentMat: 'stripeGreen', lowerMat: 'wallLowerWarm',
    roofSolarBands: [{ x0: 52, x1: 208, z0: -228, z1: -132 }],
    doorsSouth: [62, 196],
    roofExtras: ({ roofBatch: rb, cx, cz, W, D, h }) => {
      rb.boxAt(W * 0.5, 0.7, 2.8, 'roofDark', cx, h + 0.78, cz - 12);
      rb.boxAt(W * 0.42, 0.14, 1.8, 'windowCool', cx, h + 1.1, cz - 12);
    },
  });
  {
    const geo = new THREE.PlaneGeometry(170, 108);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 170 / 10, uv.getY(i) * 108 / 10);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: T.concrete.clone(), roughness: 0.4, metalness: 0.1, color: 0xc9d4d1 });
    mat.map.needsUpdate = true;
    const floor = new THREE.Mesh(geo, mat); floor.position.set(130, 0.06, -181); floor.receiveShadow = true; g.add(floor);
  }
  const b = new StaticBatch(g, mats);
  const bns = new StaticBatch(g, mats);

  // ============================================================ BATTERY PACK LINE (z = -160)
  const zB = -160;
  b.boxAt(158, 0.42, 2.5, 'steelDark', 131, 0.25, zB);
  b.boxAt(156, 0.08, 2.1, 'graphite', 131, 0.5, zB);
  for (const sz of [-1.16, 1.16]) {
    b.boxAt(158, 0.16, 0.16, 'stripeGreen', 131, 0.52, zB + sz);
    b.boxAt(158, 0.06, 0.2, 'safetyYellow', 131, 0.34, zB + sz, 0, 0, 0, true, false);
  }
  for (let x = 56; x <= 206; x += 10) {
    b.boxAt(0.22, 0.36, 1.9, 'graphite', x, 0.24, zB);
    for (const sz of [-1.12, 1.12]) b.boxAt(0.18, 0.5, 0.18, 'steelBlue', x, 0.25, zB + sz);
  }
  for (const zz of [-149.4, -170.6]) bns.boxAt(156, 0.024, 0.18, 'safetyYellow', 131, 0.072, zz, 0, 0, 0, false, false);
  for (const [px, w] of [[49, 4.5], [209, 4.5]]) {
    b.boxAt(0.3, 4.4, 0.4, 'stripeGreen', px, 2.1, zB - 4.2); b.boxAt(0.3, 4.4, 0.4, 'stripeGreen', px, 2.1, zB + 4.2);
    b.boxAt(0.34, 0.5, 8.8, 'graphite', px, 4.15, zB);
  }
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x162029, roughness: 0.85, side: THREE.DoubleSide });
  for (const px of [44.4, 214.4]) { const cur = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.7), darkMat); cur.rotation.y = Math.PI / 2; cur.position.set(px, 2.0, zB); g.add(cur); }

  // slots: entry(49) → modules(76) → laser(112) → lid/seal(140) → EOL(168) → exit(194)
  const slotX = [49, 76, 112, 140, 168, 194], NS = slotX.length, T_cycle = 48, MOVE = 0.28;
  const PACK_DECK_Y = 0.54;                 // conveyor deck top (graphite surface)
  const PACK_PALLET_H = 0.10;               // locating pallet height
  const PACK_BASE_Y = PACK_DECK_Y + PACK_PALLET_H + 0.025; // pack origin: cooling plate bottom (-0.025) sits on pallet top (0.64)
  // locating pallet (cradle) shared by all six packs: pack physically rests on the pallet deck and is held by four corner clamps
  const packPalletTpl = (() => {
    const tpl = new THREE.Group();
    const pb = new StaticBatch(tpl, mats);
    for (const sz of [-0.78, 0.78]) { pb.boxAt(2.86, 0.07, 0.16, 'steelBlue', 0, 0.035, sz); pb.boxAt(2.70, 0.03, 0.14, 'steelDark', 0, 0.010, sz); }
    pb.boxAt(2.62, 0.05, 1.54, 'machineDark', 0, 0.075, 0);
    for (const sx of [-1.23, 1.23]) for (const sz of [-0.84, 0.84]) {
      pb.boxAt(0.12, 0.22, 0.12, 'steelBlue', sx, 0.20, sz);
      pb.boxAt(0.16, 0.06, 0.16, 'safetyYellow', sx, 0.32, sz);
    }
    for (const sz of [-0.84, 0.84]) pb.boxAt(2.34, 0.07, 0.10, 'steelLight', 0, 0.135, sz);
    for (const sx of [-1.23, 1.23]) pb.boxAt(0.10, 0.07, 1.56, 'steelLight', sx, 0.135, 0);
    pb.boxAt(0.5, 0.05, 0.3, 'screenCyan', -1.29, 0.16, 0.3, 0, 0, 0, false, false);
    pb.flush();
    return tpl;
  })();
  const packs = [];
  for (let i = 0; i < NS; i++) {
    const pg = new THREE.Group(); pg.name = 'BatteryPack';
    const pal = packPalletTpl.clone(true); pal.position.y = -(PACK_PALLET_H + 0.025); pg.add(pal);
    const packG = makeBatteryPack({ cover: true });
    packG.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    pg.add(packG);
    pg.position.set(slotX[i], PACK_BASE_Y, zB);
    g.add(pg);
    packs.push({ pg, pack: packG.userData.pack, phase: i / NS, stage: -1 });
  }

  // overhead lid drop gantry at the lid/seal station (x=140): vacuum cups carry the real lid down onto the pack
  for (const sx of [-2.4, 2.4]) for (const sz of [-1.7, 1.7]) b.boxAt(0.24, 3.95, 0.24, 'stripeGreen', 140 + sx, 2.05, zB + sz);
  for (const sz of [-1.7, 1.7]) b.boxAt(5.05, 0.26, 0.26, 'stripeGreen', 140, 4.12, zB + sz);
  for (const sx of [-2.4, 2.4]) b.boxAt(0.26, 0.26, 3.65, 'stripeGreen', 140 + sx, 4.12, zB);
  b.boxAt(5.0, 0.16, 0.22, 'steelBlue', 140, 3.82, zB);
  const lidHead = new THREE.Group(); g.add(lidHead);
  {
    const lh = new StaticBatch(lidHead, mats);
    lh.boxAt(2.42, 0.10, 1.66, 'machineGrey', 0, 0, 0);
    for (const cx of [-1.0, 1.0]) for (const cz of [-0.62, 0.62]) lh.cylAt(0.065, 0.075, 0.10, 10, 'rubber', cx, -0.10, cz);
    lh.boxAt(2.5, 0.06, 0.14, 'safetyYellow', 0, 0.07, 0.77, 0, 0, 0, true, false);
    lh.boxAt(2.5, 0.06, 0.14, 'safetyYellow', 0, 0.07, -0.77, 0, 0, 0, true, false);
    lh.boxAt(0.28, 0.16, 0.28, 'steelBlue', 0, 0.12, 0);
    lh.flush();
  }
  const lidRod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 10), mats.steelDark); g.add(lidRod);
  const lidHook = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.36), mats.machineDark); g.add(lidHook);

  // ============================================================ IK ROBOTS + REAL RACKS
  const tipV = new THREE.Vector3(), workV = new THREE.Vector3();
  function addR({ x, z, color = 'robotBlue', tool = 'gripper', scale = 1.08, tipMat = null, beta = -0.35 }) {
    const rb = createRobotIK({ color, tool, scale, tipMat, beta });
    rb.position.set(x, 0.08, z); g.add(rb);
    bns.cylAt(1.15 * scale, 1.15 * scale, 0.022, 24, 'safetyYellow', x, 0.074, z, 0, 0, 0, false, false);
    bns.cylAt(0.95 * scale, 0.95 * scale, 0.024, 24, 'graphite', x, 0.077, z, 0, 0, 0, false, false);
    b.cylAt(0.42 * scale, 0.46 * scale, 0.3, 14, 'machineDark', x, 0.23, z);
    return rb;
  }
  // ---- module station x=76: north + south gripper robots inserting real modules
  const modNorth = addR({ x: 72.0, z: -154.6, color: 'robotBlue', tool: 'gripper', scale: 1.10 });
  const modSouth = addR({ x: 80.0, z: -165.4, color: 'robotBlue', tool: 'gripper', scale: 1.10 });
  const modTemplate = makeBatteryModule();
  function attachModule(rb) {
    const m = modTemplate.clone(true);
    // gripper tool tip at 0.84; module sits between fingers beyond palm
    m.position.set(0, 0.86, 0); m.rotation.x = Math.PI / 2; // lies on gripper, top up? (local Y -> tool axis)
    rb.userData.j.j6.add(m);
  }
  attachModule(modNorth); attachModule(modSouth);
  // racks with real modules (visual stock) near robot bases
  const rackDefs = [[67.6, -152.2], [84.4, -167.8], [70.5, -169.2], [81.5, -150.8]];
  for (const [rx, rz] of rackDefs) buildModuleRack(b, mats, rx, rz, modTemplate);

  // ---- laser station x=112: 2 white laser robots + scanner bridge
  const laserNorth = addR({ x: 109.6, z: -156.2, color: 'robotWhite', tool: 'laser', scale: 1.12, tipMat: mats.laserBlue });
  const laserSouth = addR({ x: 114.4, z: -163.8, color: 'robotWhite', tool: 'laser', scale: 1.12, tipMat: mats.laserBlue });
  for (const sx of [-2.4, 2.4]) for (const sz of [-2.1, 2.1]) b.boxAt(0.22, 3.4, 0.22, 'steelBlue', 112 + sx, 1.75, zB + sz);
  b.boxAt(5.2, 0.3, 4.8, 'steelBlue', 112, 3.48, zB);
  b.boxAt(4.6, 0.14, 4.2, 'stripeGreen', 112, 3.66, zB, 0, 0, 0, true, false);
  b.boxAt(1.2, 0.34, 1.2, 'white', 112, 3.2, zB); b.boxAt(0.7, 0.12, 0.7, 'laserBlue', 112, 3.0, zB, 0, 0, 0, false, false);
  addLaserBoard(g, 112, 4.9, zB);
  const scanHead = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.3, 0.9, 2, 0.08), mats.robotWhite); scanHead.position.set(112, 3.0, zB); g.add(scanHead);
  const scanBeam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 1.1), mats.laserBlue); scanBeam.position.set(112, 2.86, zB); g.add(scanBeam);
  const laserGlow = createGlowSprite(T.dot, 0x5fc4ff, 4.6, 0.0); laserGlow.position.set(112, 1.8, zB); g.add(laserGlow);
  for (const rb of [modNorth, modSouth, laserNorth, laserSouth]) {
    const gs = createGlowSprite(T.dot, rb === laserNorth || rb === laserSouth ? 0x9fdcff : 0xffb15a, 2.2, 0.0);
    gs.material.depthTest = false; gs.renderOrder = 9; g.add(gs); rb.userData.gs = gs;
  }
  // station boards + frames
  addStationBoard(g, b, mats, 76, 6.1, zB - 6.2, '模组自动装配 MODULE ASSEMBLY', 'ST-01', '#3ee6a6', [
    { label: '当前配置', value: '100 kWh · 12 模组' }, { label: '在制模组', value: '12 / 12', valueColor: '#3ee6a6' }, { label: '视觉复核', value: '100%' },
  ]);
  addStationBoard(g, b, mats, 140, 6.1, zB - 6.2, '上盖装配与气密 SEAL', 'ST-03', '#37d5e6', [
    { label: '上盖螺栓', value: '28 / 28', valueColor: '#3ee6a6' }, { label: '密封胶', value: '12.4 mm' }, { label: '气密泄漏率', value: '21 Pa/min' },
  ]);
  addStationBoard(g, b, mats, 168, 6.1, zB - 6.2, '气密与 EOL 测试 SEAL & EOL', 'ST-04', '#ffb547', [
    { label: '泄漏率', value: '21 Pa/min', valueColor: '#3ee6a6' }, { label: '绝缘电阻', value: '128 MΩ' }, { label: '当前 SOC', value: '42%' },
  ]);
  // EOL cabinets + gantry at x=168
  for (let k = 0; k < 3; k++) {
    const cx = 160.5 + k * 3.0, cz = -170.2;
    b.boxAt(2.5, 2.5, 1.3, k === 1 ? 'stripeOrange' : 'white', cx, 1.35, cz);
    b.boxAt(2.56, 0.2, 1.36, 'graphite', cx, 2.62, cz);
    b.boxAt(0.9, 0.58, 0.06, k === 2 ? 'ledGreen' : 'screenCyan', cx - 0.35, 1.84, cz + 0.67, 0, 0, 0, false, false);
    b.boxAt(0.2, 0.2, 0.05, k === 0 ? 'ledRed' : 'ledGreen', cx + 0.86, 1.96, cz + 0.67, 0, 0, 0, false, false);
  }
  for (const sx of [-2.2, 2.2]) for (const sz of [-2.0, 2.0]) b.boxAt(0.24, 3.6, 0.24, 'stripeOrange', 168 + sx, 1.85, zB + sz);
  for (const sz of [-2.0, 2.0]) b.boxAt(4.64, 0.3, 0.3, 'stripeOrange', 168, 3.72, zB + sz);
  for (const sx of [-2.2, 2.2]) b.boxAt(0.3, 0.3, 4.2, 'stripeOrange', 168 + sx, 3.72, zB);
  b.boxAt(1.8, 0.36, 1.4, 'white', 168, 3.5, zB); b.boxAt(1.2, 0.08, 0.7, 'ledGreen', 168, 3.28, zB, 0, 0, 0, false, false);
  b.pipe(167.4, 3.3, zB - 0.3, 167.4, 1.15, zB - 0.3, 0.04, 6, 'redPipe'); b.pipe(168.6, 3.3, zB + 0.2, 168.6, 1.15, zB + 0.2, 0.04, 6, 'bluePipe');

  // ============================================================ E-DRIVE LINE (z = -205) — 4 real 3-in-1 units
  const zD = -205;
  b.boxAt(142, 0.34, 2.4, 'steelBlue', 131, 0.21, zD);
  b.boxAt(140, 0.08, 2.1, 'graphite', 131, 0.44, zD);
  for (const sz of [-1.16, 1.16]) b.boxAt(142, 0.14, 0.16, 'stripeGreen', 131, 0.48, zD + sz);
  for (let x = 62; x <= 200; x += 12) b.boxAt(0.22, 0.34, 1.8, 'graphite', x, 0.22, zD);
  const eduXs = [66, 94, 122, 150];
  eduXs.forEach((ux) => {
    b.boxAt(2.7, 0.14, 1.9, 'wood', ux, 0.55, zD);
    const e = makeEDrive(); e.position.set(ux, 0.62, zD); e.scale.setScalar(1.06); g.add(e);
  });
  // EOL bench unit (on dyno)
  { const e = makeEDrive(); e.position.set(190, 1.55, zD); e.scale.setScalar(1.05); g.add(e); }
  // e-drive robot (orange gripper) picking/placing over EDU line
  const eduRobot = addR({ x: 112, z: -211.6, color: 'robotOrange', tool: 'gripper', scale: 1.08 });
  { const gs = createGlowSprite(T.dot, 0xffb15a, 2.2, 0.0); gs.material.depthTest = false; gs.renderOrder = 9; g.add(gs); eduRobot.userData.gs = gs; }
  // e-drive test bench frame (unchanged)
  for (const sx of [174, 202]) for (const sz of [-216.5, -193.5]) b.boxAt(0.34, 3.4, 0.34, 'steelBlue', sx, 1.76, sz);
  b.boxAt(28.6, 0.42, 23.6, 'steelBlue', 188, 3.55, zD);
  b.boxAt(27.8, 0.14, 22.8, 'stripeGreen', 188, 3.8, zD, 0, 0, 0, true, false);
  const cellGlass = new THREE.MeshStandardMaterial({ color: 0x8dc7e8, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const cgS = new THREE.Mesh(new THREE.PlaneGeometry(27.6, 3.0), cellGlass); cgS.position.set(188, 1.65, -193.5); g.add(cgS);
  const cgE = new THREE.Mesh(new THREE.PlaneGeometry(22.6, 3.0), cellGlass); cgE.rotation.y = Math.PI / 2; cgE.position.set(202, 1.65, zD); g.add(cgE);
  for (let x = 176; x <= 200; x += 4) b.boxAt(0.12, 3.1, 0.12, 'graphite', x, 1.65, -193.5);
  b.boxAt(4.2, 1.1, 2.6, 'machineGrey', 190, 0.72, zD);
  b.boxAt(2.4, 0.3, 2.0, 'safetyYellow', 190, 1.42, zD);
  b.boxAt(1.7, 2.5, 1.0, 'stripeOrange', 195.5, 1.7, -196.0);
  b.boxAt(1.1, 0.62, 0.06, 'screenCyan', 195.5, 2.05, -195.48, 0, 0, 0, false, false);
  b.boxAt(1.0, 0.5, 0.06, 'screenAmber', 195.5, 1.4, -195.48, 0, 0, 0, false, false);
  addEOLSign(g, 188, 5.4, -192.9);
  for (const zz of [-217.2, -192.8]) bns.boxAt(144, 0.024, 0.18, 'safetyYellow', 131, 0.072, zz, 0, 0, 0, false, false);

  // ============================================================ AGVs, WORKERS
  const agvs = [];
  {
    const loop = new THREE.CatmullRomCurve3([
      [58, -139.5], [204, -139.5], [207, -142.5], [200, -145.5], [62, -145.5], [55, -142.5],
    ].map(([x, z]) => new THREE.Vector3(x, 0.09, z)), true, 'centripetal', 0.4);
    for (let i = 0; i < 2; i++) {
      const a = createAGV({ payload: 'empty', accent: i ? 0x2fc7d8 : 0xff6426 });
      const pk = makeBatteryPack({ cover: true }); pk.scale.set(0.86, 0.86, 0.86); pk.position.y = 0.622; a.add(pk); // bottom rests on AGV deck top 0.60
      g.add(a); agvs.push({ a, phase: i === 0 ? 0.1 : 0.6, loop });
    }
  }
  const workers = [];
  const addW = (x, z, tx, tz, pose, suit, helmet) => {
    const w = createWorker({ pose, suit, helmet }); w.position.set(x, 0.08, z); w.rotation.y = Math.atan2(-(tz - z), tx - x); g.add(w);
    workers.push({ w, phase: x * 0.2 + z * 0.1 });
  };
  addW(143.3, -155.4, 140, zB, 'tablet', 0x2b7a6f, 0xffffff);
  addW(171.8, -154.6, 168, zB, 'tablet', 0x2b7a6f, 0xf2b90f);
  addW(84, -204.2, 94, zD, 'inspect', 0x2b7a6f, 0xf2b90f);
  addW(186, -190.2, 190, zD, 'tablet', 0x2e65ad, 0xffffff);
  addW(120, -181.5, 130, -186, 'walk', 0x2b7a6f, 0xf2b90f);
  const walkers = [];
  for (let i = 0; i < 2; i++) {
    const w = createWorker({ pose: 'walk', suit: i ? 0x2b7a6f : 0x2e65ad, helmet: i ? 0xffffff : 0xf2b90f });
    w.position.set(70, 0.08, -186.6); g.add(w);
    walkers.push({ w, dir: i === 0 ? 1 : -1, phase: i * 0.5, x: 70 });
  }

  b.flush(); bns.flush();

  // ============================================================ UPDATE
  const _v = new THREE.Vector3();
  let acc = 0;
  function pathAt(u, keys, keysT, out) {
    for (let i = 0; i < keys.length - 1; i++) {
      if (u <= keysT[i + 1]) {
        const k = smoothstep(0, 1, (u - keysT[i]) / Math.max(1e-5, keysT[i + 1] - keysT[i]));
        return out.set(lerp(keys[i][0], keys[i + 1][0], k), lerp(keys[i][1], keys[i + 1][1], k), lerp(keys[i][2], keys[i + 1][2], k));
      }
    }
    const l = keys[keys.length - 1]; return out.set(l[0], l[1], l[2]);
  }
  // module robot cycles (8 s each, parallel rows)
  function moduleTarget(side, t, out) {
    // north handles pack row z=-160+0.375 (slots c=0..5), south handles z=-160-0.375
    const rowZ = zB + (side > 0 ? 0.375 : -0.375);
    const rackX = side > 0 ? 69.2 : 82.8, rackZ = zB + (side > 0 ? 5.2 : -5.2);
    const per = 6.4, ph = frac(t / per + (side > 0 ? 0 : 0.5));
    // slots: which module column is being installed this cycle (loops)
    const c = Math.floor((t / per + (side > 0 ? 0 : 0.5)) ) % 6;
    const cx = 76 - 0.90 + c * 0.36;
    const pickP = [rackX, 0.86, rackZ];
    const liftP = [lerp(rackX, cx, 0.45), 1.85, lerp(rackZ, rowZ, 0.45)];
    const aboveP = [cx, 1.35, rowZ];
    const inP = [cx, PACK_BASE_Y + 0.115 + 0.16, rowZ];
    const keys = [pickP, pickP, liftP, aboveP, inP, inP, aboveP, liftP, pickP];
    const ts = [0, 0.14, 0.34, 0.46, 0.56, 0.68, 0.78, 0.88, 1.0];
    pathAt(ph, keys, ts, out);
    return out;
  }
  function update(t, dt) {
    const gph = frac(t / T_cycle), lineLocal = frac(gph * NS);
    // ---- packs motion + visible sub-assemblies
    const packXs = [];
    let lidLift = -1;
    for (const p of packs) {
      const ph = frac(t / T_cycle + p.phase);
      const sf = ph * NS, slot = Math.floor(sf), local = sf - slot;
      const e = smoothstep(0, MOVE, local);
      let x;
      if (slot === NS - 1) x = slotX[NS - 1] + e * 22;
      else x = slotX[slot] + (slotX[slot + 1] - slotX[slot]) * e;
      const vis = x < 209.4;
      p.pg.visible = vis;
      p.x = vis ? x : null; packXs.push(p.x);
      p.pg.position.set(x, PACK_BASE_Y, zB);
      // stage: after arrival (local>=MOVE) stage = slot+? slot1 modules, slot2 busbars, slot3 lid descends, slot4 sealed
      let stage;
      if (local >= MOVE) stage = Math.min(4, slot + 1); else stage = Math.max(0, slot);
      // stage0 tray only; 1 modules; 2 +busbars/hvbox; 3 lid hovering; 4 lid closed
      const P = p.pack;
      P.modulesGroup.visible = stage >= 1;
      P.busbars.visible = stage >= 2;
      P.hvbox.visible = stage >= 2 || stage === 1; // HVBMS box present with modules
      P.lid.visible = stage >= 3;
      if (stage === 3) {
        const leaving = slot === 3 && local < MOVE; // pack has left the lid station: lid stays closed while moving to EOL
        const k = leaving ? 1 : (local < 0.55 ? 0 : smoothstep(0, 0.35, (local - 0.55) / 0.35));
        P.lid.position.y = (1 - k) * 0.62;
        P.lid.rotation.z = (1 - k) * 0.05;
        if (!leaving && slot === 2 && vis) lidLift = P.lid.position.y;
      } else { P.lid.position.y = 0; P.lid.rotation.z = 0; }
    }
    // lid gantry head rides on the lid while hovering/lowering, releases once the lid is seated
    if (lidLift > 0.004) {
      const headY = PACK_BASE_Y + 0.341 + lidLift + 0.15;
      lidHead.visible = lidRod.visible = lidHook.visible = true;
      lidHead.position.set(140, headY, zB);
      lidHook.position.set(140, headY + 0.16, zB);
      const rb = headY + 0.27, rl = Math.max(0.05, 3.74 - rb);
      lidRod.scale.y = rl; lidRod.position.set(140, rb + rl / 2, zB);
    } else {
      lidHead.visible = lidRod.visible = lidHook.visible = false;
    }
    const dwellAt = (x0) => packXs.some((x) => x !== null && Math.abs(x - x0) < 0.25);

    // ---- module robots
    const atMod = dwellAt(76);
    const servo = (s) => [Math.sin(t * 2.1 + s) * 0.008, Math.sin(t * 2.6 + s * 1.3) * 0.008, Math.cos(t * 2.3 + s * 0.7) * 0.008];
    if (atMod) {
      moduleTarget(1, t, workV); const sv = servo(1); workV.x += sv[0]; workV.y += sv[1]; solveRobotIK(modNorth, workV, { beta: -0.3, spin: 0 });
      moduleTarget(-1, t, workV); const sw = servo(2); workV.x += sw[0]; workV.y += sw[1]; solveRobotIK(modSouth, workV, { beta: -0.3, spin: 0 });
    } else {
      workV.set(72.0 + 0.28 * Math.sin(t * 0.8), 2.3 + 0.08 * Math.sin(t * 1.1), -156.4 + 0.15 * Math.cos(t * 0.7)); solveRobotIK(modNorth, workV, { beta: -0.3, spin: 0 });
      workV.set(80.0 + 0.28 * Math.cos(t * 0.75), 2.3 + 0.08 * Math.sin(t * 1.3), -163.6 + 0.15 * Math.sin(t * 0.85)); solveRobotIK(modSouth, workV, { beta: -0.3, spin: 0 });
    }
    // ---- laser robots (weld busbars when pack at x=112)
    const atLaser = dwellAt(112);
    if (atLaser) {
      const u = frac(t * 0.11); const s = u < 0.5 ? u * 2 : 2 - u * 2;
      const lx = lerp(109.2, 114.8, s);
      workV.set(lx, PACK_BASE_Y + 0.30, zB + 0.375); const sv = servo(3); workV.x += sv[0]; workV.y += sv[1];
      solveRobotIK(laserNorth, workV, { beta: -0.55, spin: 0 });
      workV.set(lerp(114.8, 109.2, s), PACK_BASE_Y + 0.30, zB - 0.375); const sw = servo(4); workV.x += sw[0]; workV.y += sw[1];
      solveRobotIK(laserSouth, workV, { beta: -0.55, spin: 0 });
    } else {
      workV.set(109.8 + 0.30 * Math.sin(t * 0.9), 2.4 + 0.10 * Math.sin(t * 1.2), -158.2 + 0.12 * Math.cos(t * 0.8)); solveRobotIK(laserNorth, workV, { beta: -0.55, spin: 0 });
      workV.set(114.2 + 0.30 * Math.cos(t * 0.85), 2.4 + 0.10 * Math.sin(t * 1.4), -161.8 + 0.12 * Math.sin(t * 0.95)); solveRobotIK(laserSouth, workV, { beta: -0.55, spin: 0 });
    }
    // scanner head sweep + glows + sparks
    scanHead.position.x = 112 + Math.sin(t * 1.1) * 1.1; scanBeam.position.x = scanHead.position.x;
    scanBeam.material.emissiveIntensity = atLaser ? 1.5 + 0.6 * Math.sin(t * 16) : 0.3;
    acc += dt; const emit = acc > 0.045; if (emit) acc = 0;
    laserGlow.material.opacity = atLaser ? 0.20 + 0.12 * Math.sin(t * 8) : 0;
    for (const rb of [modNorth, modSouth, laserNorth, laserSouth]) {
      getRobotTip(rb, tipV); const gs = rb.userData.gs; gs.position.copy(tipV);
      const isLaser = rb === laserNorth || rb === laserSouth;
      let op = 0;
      if (isLaser && atLaser) {
        op = 0.55 + 0.45 * Math.abs(Math.sin(t * 14 + (rb === laserNorth ? 0 : 2)));
        if (emit) sparks.burst(tipV, 2, { speed: 2.8, up: 0.7, life: 0.4, tint: 1 });
      } else if (!isLaser && atMod && Math.sin(t * 5 + (rb === modNorth ? 0.4 : 2.1)) > 0.2) {
        op = 0.28 + 0.18 * Math.abs(Math.sin(t * 9));
      }
      gs.material.opacity = op; gs.visible = op > 0.02;
    }
    // ---- e-drive robot: cycles along the EDU line, touches connector positions
    {
      const u = frac(t / 9.6); const s = u < 0.5 ? u * 2 : 2 - u * 2;
      const tx = lerp(105.5, 118.5, s);
      workV.set(tx, 1.72 + 0.22 * Math.sin(u * Math.PI * 2), zD + 0.20);
      solveRobotIK(eduRobot, workV, { beta: -0.35, spin: 0 });
      getRobotTip(eduRobot, tipV); const gs = eduRobot.userData.gs; gs.position.copy(tipV); gs.material.opacity = 0.3 + 0.2 * Math.abs(Math.sin(t * 6)); gs.visible = true;
    }
    // ---- AGVs
    for (const ag of agvs) {
      const p = frac(t / 86 + ag.phase); const pt = ag.loop.getPointAt(p), tan = ag.loop.getTangentAt(p);
      ag.a.position.set(pt.x, 0.09, pt.z); ag.a.rotation.y = Math.atan2(-tan.z, tan.x);
    }
    for (const w of workers) animateWorker(w.w, t, w.phase);
    for (const wk of walkers) {
      const ph = frac(t / 82 + wk.phase);
      const x = wk.dir > 0 ? 50 + ph * 156 : 206 - ph * 156;
      wk.x = x; wk.w.visible = x > 58 && x < 198;
      wk.w.position.set(x, 0.08, -186.6); wk.w.rotation.y = wk.dir > 0 ? 0 : Math.PI;
      animateWorker(wk.w, t, wk.phase * 6);
    }
  }
  ctx.updatables.push(update);

  motion(ctx, 'battery', 'battery_line_cycle_phase', () => frac((ctx.simT || 0) / T_cycle + packs[0].phase));
  motion(ctx, 'battery', 'module_robot_0_tip_x', () => { const v = new THREE.Vector3(); getRobotTip(modNorth, v); return v.x; });
  motion(ctx, 'battery', 'module_robot_1_tip_z', () => { const v = new THREE.Vector3(); getRobotTip(modSouth, v); return v.z; });
  motion(ctx, 'battery', 'laser_robot_1_tip_x', () => { const v = new THREE.Vector3(); getRobotTip(laserSouth, v); return v.x; });
  motion(ctx, 'battery', 'edu_robot_tip_x', () => { const v = new THREE.Vector3(); getRobotTip(eduRobot, v); return v.x; });
  motion(ctx, 'battery', 'battery_agv_0_x', () => agvs[0].a.position.x);
  motion(ctx, 'battery', 'battery_walker_0_x', () => walkers[0].x);
  motion(ctx, 'battery', 'battery_walker_1_x', () => walkers[1].x);

  return { key: 'battery', group: g, shell, update };
}

// ---------------- local builders ----------------
let boardHelpers = null;
function addStationBoard(g, b, mats, x, y, z, title, sub, accent, rows) {
  const board = makeBoard({ w: 6.0, h: 2.15, title, sub, accent, rows });
  board.position.set(x, y, z + 0.25); g.add(board);
  for (const sx of [-3.6, 3.6]) {
    b.boxAt(0.16, y + 1.3, 0.16, 'steelBlue', x + sx, (y + 1.3) / 2 + 0.08, z + 0.05);
    b.boxAt(0.5, 0.22, 0.5, 'concreteDark', x + sx, 0.17, z + 0.05);
  }
  b.boxAt(7.4, 0.12, 0.16, 'steelBlue', x, y - 1.15, z + 0.1);
}
function addLaserBoard(g, x, y, z) {
  const board = makeBoard({ w: 4.6, h: 1.9, title: 'S2 激光焊接 LASER', sub: 'ST-02', accent: '#53b8ff', rows: [
    { label: '激光功率', value: '1.86 kW' }, { label: '当前焊点', value: '112 / 144' }, { label: '熔深合格', value: '99.8%', valueColor: '#3ee6a6' },
  ] });
  board.position.set(x, y + 0.2, z + 2.2); g.add(board);
}
function addEOLSign(g, x, y, z) {
  const s = makeSignPlane({ w: 15, h: 2.6, lines: [
    { text: 'E-DRIVE EOL TEST CELL  ·  三合一电驱加载测试台', size: 0.28, color: '#ffffff', weight: 700, align: 'center', font: FONT_CN, gap: 0.07 },
    { text: '390 kW PEAK  /  100% LOAD TEST  /  NVH + EFFICIENCY MAP', size: 0.15, color: '#53e0a4', weight: 700, align: 'center' },
  ], bg: 'rgba(11,17,24,0.94)', border: true, accent: '#3fbf86', align: 'center' });
  s.position.set(x, y, z); g.add(s);
}
function buildModuleRack(b, mats, x, z, modTemplate) {
  for (const sx of [-1.5, 1.5]) for (const sz of [-0.55, 0.55]) b.boxAt(0.14, 1.85, 0.14, 'steelBlue', x + sx, 1.0, z + sz);
  for (const yy of [0.32, 1.02, 1.72]) b.boxAt(3.2, 0.09, 1.2, yy === 1.72 ? 'stripeGreen' : 'graphite', x, yy, z);
  for (const yy of [0.38, 1.08]) {
    const wrap = new THREE.Group();
    for (let k = 0; k < 4; k++) { const m = modTemplate.clone(true); m.scale.setScalar(0.82); m.position.set(x - 1.14 + k * 0.76, yy, z); wrap.add(m); }
    const flat = flattenGroup(wrap); flat.name = 'moduleRackRow'; if (b && b.parent) b.parent.add(flat);
  }
}
// helper to attach a cloned module into the zone group (StaticBatch keeps its parent)
function g_add_clone(batch, obj) {
  // batch.parent is the zone group
  if (batch && batch.parent) batch.parent.add(obj);
}