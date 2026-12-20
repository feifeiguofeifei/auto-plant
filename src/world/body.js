import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { StaticBatch } from '../core/batch.js';
import { createShopShell } from './shell.js';
import { createRobotIK, solveRobotIK, getRobotTip } from './robotics.js';
import { makeBoard, addFloorText, addFloorLabel, makeSignPlane, FONT_CN, FONT_DISPLAY, FONT_MONO } from '../core/helpers.js';
import { createGlowSprite } from './effects.js';
import { smoothstep, frac, lerp } from '../core/rng.js';
import { createWorker, animateWorker } from './people.js';
import { motion } from '../core/motion.js';
import {
  initParts, makeUnderbody, makeDoor, makeHood, makeRoof, makeStampedPart, makeFender,
  createBiwCar, sideZ, roofY, roofHalfW, makeBiwSkid, BIW_SKID_BASE_Y, BIW_SKID_CAR_Y,
} from './parts.js';

// =============================================================================
// BODY SHOP (BIW) — real progressive body assembly:
//   S1 地板总成 (underbody)      → S2 侧围合拼 (+side panels) → S3 顶盖装配 (+roof)
//   S4 顶盖激光焊 (roof brazing + spot) → S5 开闭件装配 (+doors/hood/fenders/tailgate)
//   S6 蓝光在线测量 (probe robots + scanning gantry) → exit to BIW→Paint bridge
// Every robot is driven by analytic IK onto real panel coordinates of the car
// standing in its station; sparks & glow only appear at tool/part contact.
// =============================================================================
export function buildBody(ctx) {
  const { root, mats, T, sparks } = ctx;
  initParts(mats);
  const zone = { key: 'body', x0: -238, x1: 20, z0: -100, z1: 90, h: 19 };
  const g = new THREE.Group(); g.name = 'BodyShop'; root.add(g);
  const shell = createShopShell({
    parent: g, mats, T, zone, index: '02', name: '焊装车间', en: 'BODY SHOP · BIW', accentMat: 'stripeOrange', lowerMat: 'wallLower',
    roofSolarBands: [
      { x0: -228, x1: 10, z0: -88, z1: -24 },
      { x0: -228, x1: 10, z0: 8, z1: 78 },
    ],
    doorsSouth: [-206, -70],
    roofExtras: ({ roofBatch: rb, cx, cz, W, D, h }) => {
      rb.boxAt(W * 0.55, 0.62, 2.6, 'roofDark', cx, h + 0.76, cz - 6);
      rb.boxAt(W * 0.5, 0.14, 1.7, 'windowCool', cx, h + 1.08, cz - 6);
    },
  });

  // ---------------------------------------------------------------- FLOOR
  {
    const geo = new THREE.PlaneGeometry(256, 188);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 256 / 12, uv.getY(i) * 188 / 12);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: T.concrete.clone(), roughness: 0.72, metalness: 0.06, color: 0xc3c8cb });
    mat.map.needsUpdate = true;
    const floor = new THREE.Mesh(geo, mat); floor.position.set(-109, 0.06, -5); floor.receiveShadow = true; g.add(floor);
  }
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x2f7f64, roughness: 0.78, transparent: true, opacity: 0.72 });
  const aisle = new THREE.Mesh(new THREE.PlaneGeometry(246, 2.1), greenMat);
  aisle.rotation.x = -Math.PI / 2; aisle.position.set(-112, 0.071, 45.6); aisle.receiveShadow = true; g.add(aisle);
  const aisle2 = new THREE.Mesh(new THREE.PlaneGeometry(246, 1.4), greenMat);
  aisle2.rotation.x = -Math.PI / 2; aisle2.position.set(-112, 0.071, -46.5); aisle2.receiveShadow = true; g.add(aisle2);

  const b = new StaticBatch(g, mats);
  const bns = new StaticBatch(g, mats);

  // ---------------------------------------------------------------- MAIN LINE LAYOUT
  const lineZ = 32, startX = -216, stepX = 32, slotCount = 7, CAR_Y = BIW_SKID_CAR_Y, SKID_TOP_Y = BIW_SKID_BASE_Y, T_CYCLE = 49, MOVE = 0.30;
  const stationXs = [-184, -152, -120, -88, -56, -24];
  const subZ = -63;

  // rails + sleepers + floor cells
  for (const rz of [lineZ - 0.82, lineZ + 0.82]) {
    b.boxAt(244, 0.32, 0.34, 'steelBlue', -104, 0.50, rz);
    b.boxAt(244, 0.1, 0.42, 'safetyYellow', -104, 0.70, rz, 0, 0, 0, true, false);
  }
  for (let x = -224; x <= 12; x += 8) {
    for (const rz of [lineZ - 0.82, lineZ + 0.82]) b.boxAt(0.26, 0.42, 0.26, 'steelDark', x, 0.22, rz);
    b.boxAt(0.22, 0.24, 2.3, 'steelDark', x, 0.22, lineZ);
    for (const rz of [lineZ - 0.82, lineZ + 0.82]) b.boxAt(0.5, 0.06, 0.52, 'safetyYellow', x, 0.74, rz, 0, 0, 0, true, false);
  }
  // cell boundary yellow lines
  for (const bz of [20.4, 43.6]) for (let i = 0; i <= 6; i++) {
    const cx = startX + 32 + i * 32; // centers -184..+8
    if (i < 6) bns.boxAt(31.0, 0.024, 0.2, 'safetyYellow', cx, 0.072, bz, 0, 0, 0, false, false);
    bns.boxAt(0.2, 0.024, 23.2, 'safetyYellow', cx - 15.7, 0.072, lineZ, 0, 0, 0, false, false);
  }
  // entry & exit airlock portals
  const addPortal = (cx, label) => {
    b.boxAt(8, 0.55, 13.2, 'graphite', cx, 4.75, lineZ);
    b.boxAt(8.2, 0.26, 13.5, 'stripeOrange', cx, 5.08, lineZ);
    for (const sz of [-6.35, 6.35]) {
      b.boxAt(8, 4.6, 0.42, 'stripeOrange', cx, 2.38, lineZ + sz);
      b.boxAt(0.6, 0.5, 0.5, 'graphite', cx, 4.45, lineZ + sz);
    }
  };
  addPortal(-231, 'ENTRY'); addPortal(5.5, 'EXIT');
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x161d26, roughness: 0.88, side: THREE.DoubleSide });
  for (const [px, w, h] of [[-226.6, 12.4, 4.6], [1.2, 12.4, 4.6]]) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, h), curtainMat); c.rotation.y = Math.PI / 2; c.position.set(px, 2.42, lineZ); g.add(c);
  }
  // blue-light metrology gantry (static frame at S6 x=-24)
  {
    const mx = -24;
    for (const sz of [-3.4, 3.4]) {
      b.boxAt(0.36, 5.4, 0.42, 'steelBlue', mx - 1.9, 2.74, lineZ + sz);
      b.boxAt(0.36, 5.4, 0.42, 'steelBlue', mx + 1.9, 2.74, lineZ + sz);
      b.boxAt(0.14, 4.0, 0.08, 'laserBlue', mx - 1.68, 2.6, lineZ + sz * 0.94, 0, 0, 0, false, false);
    }
    for (const sx of [-1.9, 1.9]) b.boxAt(0.4, 0.42, 7.2, 'steelBlue', mx + sx, 5.6, lineZ);
    b.boxAt(4.2, 0.3, 0.3, 'steelBlue', mx, 5.95, lineZ);
  }

  // ---------------------------------------------------------------- SKID + PROGRESSIVE BIW CARS
  const skidTemplate = makeBiwSkid();
  const carLine = [];
  for (let i = 0; i < slotCount; i++) {
    const cg = new THREE.Group(); cg.name = 'BiwCarrier';
    const sk = skidTemplate.clone(true); sk.position.y = SKID_TOP_Y; cg.add(sk);
    const biw = createBiwCar({ paint: null, glass: false, cast: true });
    biw.group.position.set(0, CAR_Y, 0);
    cg.add(biw.group);
    g.add(cg);
    carLine.push({ cg, biw, phase: i / slotCount, stage: -1, x: 0 });
  }

  // ---------------------------------------------------------------- ROBOT WORKCELL HELPERS
  const tipV = new THREE.Vector3();
  const lineCells = [];
  const subCells = [];
  function addLineRobot(cell, def) {
    const scale = def.scale ?? 1.26;
    const rb = createRobotIK({ color: def.color || 'robotOrange', tool: def.tool || 'gun', scale, tipMat: def.tool === 'laser' ? mats.laserBlue : (def.mode === 'probe' ? mats.laserBlue : null), beta: def.beta ?? -0.35 });
    const homeX = cell.x + (def.dx * 0.4), homeZ = lineZ + def.side * 1.4;
    rb.position.set(cell.x + def.dx, 0.08, lineZ + def.side * 4.35);
    g.add(rb);
    // robot pedestal + yellow zone ring
    bns.cylAt(1.14 * scale, 1.14 * scale, 0.022, 26, 'safetyYellow', rb.position.x, 0.074, rb.position.z, 0, 0, 0, false, false);
    bns.cylAt(0.94 * scale, 0.94 * scale, 0.024, 26, 'graphite', rb.position.x, 0.077, rb.position.z, 0, 0, 0, false, false);
    b.cylAt(0.52 * scale, 0.58 * scale, 0.36, 18, 'machineDark', rb.position.x, 0.26, rb.position.z);
    const gs = createGlowSprite(T.dot, def.mode === 'laser' ? 0x9fd8ff : def.mode === 'probe' ? 0x66c8ff : 0xffb15a, def.mode === 'probe' ? 1.8 : 2.5, 0.0);
    gs.material.depthTest = false; gs.renderOrder = 9; g.add(gs);
    const entry = {
      rb, side: def.side, dx: def.dx, scale, pts: def.pts || null, dynamic: def.dynamic || null, mode: def.mode || 'weld',
      home: new THREE.Vector3(homeX, CAR_Y + 2.05, homeZ), blend: 0, rate: def.rate ?? 0.62, phase: def.phase ?? 0,
      gs, color: def.mode === 'laser' ? 0xbfe2ff : 0xffb15a, acc: 0, beta: def.beta ?? -0.35, spin: def.spin ?? 0,
    };
    cell.robots.push(entry);
    return entry;
  }
  const mirrorPts = (side, pts) => pts.map(([x, y, z]) => [x, y, z * side]);
  const sidePts = (side, pts) => pts.map(([x, y, zoff = 0.05]) => [x, y, side * (sideZ(y, x) + zoff)]);
  const roofPts = (side, xs, off = 0.024) => xs.map((x) => { const z = side * (roofHalfW(x) - 0.036); return [x, roofY(x, z) + off, z]; });

  // station cards (boards)
  function addStationBoard(x, z, y, title, sub, accent, rows) {
    const board = makeBoard({ w: 5.9, h: 2.1, title, sub, accent, rows });
    board.position.set(x, y, z); g.add(board);
    for (const sx of [-2.5, 2.5]) { b.boxAt(0.1, 0.55, 0.1, 'steelDark', x + sx, y - 1.25, z - 0.06, 0, 0, 0, false, false); }
  }
  function addPortalFrame(x, topY = 6.6) {
    const fx = 6.6, fz = 6.6;
    for (const sx of [-fx, fx]) for (const sz of [-fz, fz]) {
      b.boxAt(0.32, topY, 0.32, 'stripeOrange', x + sx, topY / 2 + 0.08, lineZ + sz);
      b.boxAt(0.6, 0.34, 0.6, 'concreteDark', x + sx, 0.25, lineZ + sz);
    }
    for (const sz of [-fz, fz]) b.boxAt(fx * 2 + 0.32, 0.32, 0.32, 'stripeOrange', x, topY + 0.08, lineZ + sz);
    for (const sx of [-fx, fx]) b.boxAt(0.32, 0.32, fz * 2, 'stripeOrange', x + sx, topY + 0.08, lineZ);
    for (const sx of [-fx, fx]) for (const sz of [-fz, fz]) {
      b.beam(x + sx, topY - 1.3, lineZ + sz, x + sx, topY, lineZ + sz - Math.sign(sz) * 1.3, 0.14, 0.14, 'stripeOrange', false, false);
    }
    b.boxAt(fx * 2 - 1, 0.15, 0.24, 'steelDark', x, topY - 0.3, lineZ + fz);
  }

  // ============================================================ S1 地板总成 (UNDERBODY)
  {
    const x = -184;
    const cell = { id: 'S1', x, robots: [], activeGlow: 0, mode: 'weld' };
    addPortalFrame(x);
    addStationBoard(x, lineZ + 6.86, 8.15, 'S1 地板总成 UNDERBODY', 'ST-01', '#ff7a3d', [
      { label: '完成焊点', value: '128 / 128', valueColor: '#3ee6a6' }, { label: '焊接电流', value: '11.2 kA' }, { label: '在制件', value: '地板总成 + 纵梁' },
    ]);
    const rail = [[1.30, 0.50, 0.44], [0.95, 0.64, 0.87], [0.62, 0.50, 0.44], [0.35, 0.63, 0.87], [0.10, 0.50, 0.44], [1.62, 0.47, 0.56]];
    const rear = [[-0.22, 0.63, 0.87], [-0.45, 0.48, 0.46], [-0.78, 0.62, 0.87], [-1.10, 0.60, 0.87], [-1.42, 0.48, 0.46], [-1.72, 0.44, 0.52]];
    for (const side of [1, -1]) {
      addLineRobot(cell, { dx: 2.0, side, color: side > 0 ? 'robotOrange' : 'robotOrangeDark', pts: mirrorPts(side, rail), phase: side > 0 ? 0.1 : 0.55, rate: 0.68 });
      addLineRobot(cell, { dx: -2.0, side, color: side > 0 ? 'robotOrange' : 'robotOrangeDark', pts: mirrorPts(side, rear), phase: side > 0 ? 0.35 : 0.82, rate: 0.62 });
    }
    const glow = createGlowSprite(T.dot, 0xff9a4d, 7.0, 0.0); glow.position.set(x, 2.3, lineZ); g.add(glow); cell.cellGlow = glow;
    lineCells.push(cell);
  }

  // ============================================================ S2 侧围合拼 (FRAMING A: side panels hung & welded)
  {
    const x = -152;
    const cell = { id: 'S2', x, robots: [], mode: 'weld' };
    addPortalFrame(x);
    addStationBoard(x, lineZ + 6.86, 8.15, 'S2 侧围合拼 FRAMING A', 'ST-02', '#ff7a3d', [
      { label: '侧围上件', value: 'L/R 在线', valueColor: '#3ee6a6' }, { label: '夹具锁紧', value: '64 / 64' }, { label: '当前车型', value: 'E7L · 6 色' },
    ]);
    const front = sidePts(1, [[0.95, 1.05], [0.82, 1.26], [0.68, 1.46], [0.42, 1.59], [0.15, 1.60], [-0.02, 1.58], [0.88, 0.60], [0.55, 0.50]]);
    const rear = sidePts(1, [[-0.12, 1.48], [-0.12, 1.12], [-0.12, 0.78], [-0.52, 1.62], [-0.92, 1.615], [-1.22, 1.59], [-1.32, 1.38], [-1.50, 1.20], [-1.66, 0.96], [-1.88, 0.50]]);
    for (const side of [1, -1]) {
      addLineRobot(cell, { dx: 2.0, side, color: 'robotOrange', pts: mirrorPts(side, front), phase: side > 0 ? 0.12 : 0.6, rate: 0.66 });
      addLineRobot(cell, { dx: -2.0, side, color: 'robotOrangeDark', pts: mirrorPts(side, rear), phase: side > 0 ? 0.4 : 0.9, rate: 0.6 });
    }
    const glow = createGlowSprite(T.dot, 0xff9a4d, 7.2, 0.0); glow.position.set(x, 2.45, lineZ); g.add(glow); cell.cellGlow = glow;
    lineCells.push(cell);
  }

  // ============================================================ S3 顶盖装配 (ROOF PANEL)
  {
    const x = -120;
    const cell = { id: 'S3', x, robots: [], mode: 'weld' };
    addPortalFrame(x);
    addStationBoard(x, lineZ + 6.86, 8.15, 'S3 顶盖装配 ROOF', 'ST-03', '#ff7a3d', [
      { label: '顶盖定位', value: '±0.3 mm', valueColor: '#3ee6a6' }, { label: '顶盖焊点', value: '96 点' }, { label: '夹具', value: 'AUTO' },
    ]);
    const front = [...roofPts(1, [0.46, 0.30, 0.12, -0.06]), ...sidePts(1, [[0.52, 1.585], [0.46, 0.62]])];
    const rear = [...roofPts(1, [-0.30, -0.55, -0.82, -1.08, -1.32]), ...sidePts(1, [[-1.40, 1.60], [-1.28, 1.38], [-1.20, 0.62]])];
    for (const side of [1, -1]) {
      addLineRobot(cell, { dx: 2.0, side, color: 'robotOrange', pts: mirrorPts(side, front), phase: side > 0 ? 0.2 : 0.7, rate: 0.64 });
      addLineRobot(cell, { dx: -2.0, side, color: 'robotOrangeDark', pts: mirrorPts(side, rear), phase: side > 0 ? 0.5 : 0.05, rate: 0.6 });
    }
    const glow = createGlowSprite(T.dot, 0xff9a4d, 7.2, 0.0); glow.position.set(x, 2.7, lineZ); g.add(glow); cell.cellGlow = glow;
    lineCells.push(cell);
  }

  // ============================================================ S4 顶盖激光钎焊 (LASER BRAZING + SPOT)
  {
    const x = -88;
    const cell = { id: 'S4', x, robots: [], mode: 'laser' };
    addPortalFrame(x);
    addStationBoard(x, lineZ + 6.86, 8.15, 'S4 顶盖激光焊 LASER', 'ST-04', '#53b8ff', [
      { label: '激光功率', value: '5.6 kW' }, { label: '钎焊速度', value: '4.8 m/min' }, { label: '熔深合格率', value: '99.9%', valueColor: '#3ee6a6' },
    ]);
    for (const side of [1, -1]) {
      // laser robot continuously brazes along the roof ditch of the actual body
      addLineRobot(cell, {
        dx: side > 0 ? 1.4 : -1.4, side, color: 'robotWhite', tool: 'laser', scale: 1.34, beta: -0.5, phase: side > 0 ? 0.0 : 0.5,
        dynamic: (t, phase) => {
          const u = frac(t * 0.075 + phase); const s = u < 0.5 ? u * 2 : 2 - u * 2;
          const vx = lerp(-1.34, 0.45, s); const vz = side * (roofHalfW(vx) - 0.036);
          return [vx, roofY(vx, vz) + 0.024, vz];
        },
      });
    }
    // 2 spot robots finish the A-pillar & rear quarter seams
    const front = sidePts(1, [[0.70, 1.44, 0.04], [0.88, 1.10, 0.04], [0.94, 0.72, 0.04], [0.48, 1.58, 0.045]]);
    const rear = sidePts(1, [[-1.30, 1.34, 0.04], [-1.52, 1.12, 0.04], [-1.70, 0.86, 0.04], [-1.86, 0.58, 0.04]]);
    addLineRobot(cell, { dx: 2.5, side: 1, color: 'robotOrange', pts: mirrorPts(1, front), phase: 0.3, rate: 0.7 });
    addLineRobot(cell, { dx: -2.5, side: -1, color: 'robotOrangeDark', pts: mirrorPts(-1, rear), phase: 0.8, rate: 0.75 });
    const glow = createGlowSprite(T.dot, 0x6fc4ff, 7.0, 0.0); glow.position.set(x, 2.75, lineZ); g.add(glow); cell.cellGlow = glow;
    lineCells.push(cell);
  }

  // ============================================================ S5 开闭件装配 (CLOSURES: doors, hood, fenders, tailgate)
  {
    const x = -56;
    const cell = { id: 'S5', x, robots: [], mode: 'weld' };
    addPortalFrame(x);
    addStationBoard(x, lineZ + 6.86, 8.15, 'S5 开闭件装配 CLOSURES', 'ST-05', '#ff7a3d', [
      { label: '开闭件', value: '6 件 · 在线', valueColor: '#3ee6a6' }, { label: '拧紧点', value: '28 / 28' }, { label: '间隙公差', value: '3.5 ±0.3 mm' },
    ]);
    const front = sidePts(1, [[1.03, 0.62, 0.075], [1.05, 0.95, 0.075], [0.96, 1.04, 0.075], [0.88, 0.90, 0.075], [-0.02, 1.05, 0.075], [-0.02, 0.72, 0.075], [-0.04, 0.56, 0.075]]);
    const rear = sidePts(1, [[-0.10, 1.02, 0.075], [-0.10, 0.68, 0.075], [-0.45, 0.56, 0.075], [-1.0, 0.60, 0.075], [-1.02, 0.92, 0.08], [-1.10, 1.34, 0.08], [-1.42, 1.10, 0.08]]);
    for (const side of [1, -1]) {
      addLineRobot(cell, { dx: 2.0, side, color: side > 0 ? 'robotOrange' : 'robotOrangeDark', pts: mirrorPts(side, front.map(([xx, yy, zz]) => [xx, yy, zz])), phase: side > 0 ? 0.15 : 0.62, rate: 0.7 });
      addLineRobot(cell, { dx: -2.0, side, color: side > 0 ? 'robotOrangeDark' : 'robotOrange', pts: mirrorPts(side, rear.map(([xx, yy, zz]) => [xx, yy, zz])), phase: side > 0 ? 0.45 : 0.9, rate: 0.66 });
    }
    const glow = createGlowSprite(T.dot, 0xff9a4d, 7.2, 0.0); glow.position.set(x, 2.35, lineZ); g.add(glow); cell.cellGlow = glow;
    lineCells.push(cell);
  }

  // ============================================================ S6 蓝光在线测量 (PROBE ROBOTS + SCANNER)
  {
    const x = -24;
    const cell = { id: 'S6', x, robots: [], mode: 'probe' };
    addStationBoard(x, lineZ + 6.86, 8.15, 'S6 在线测量 METROLOGY', 'ST-06', '#53b8ff', [
      { label: '蓝光测点', value: '1,200 点' }, { label: '最大偏差', value: '0.38 mm' }, { label: '合格率', value: '99.1%', valueColor: '#3ee6a6' },
    ]);
    const ptsS = sidePts(1, [[0.92, 0.98, 0.06], [0.55, 0.985, 0.06], [-0.02, 1.0, 0.06], [-0.55, 0.985, 0.06], [-1.05, 0.94, 0.06], [-0.25, 0.62, 0.06], [-0.78, 0.62, 0.06]]);
    addLineRobot(cell, { dx: 1.2, side: 1, color: 'robotWhite', tool: 'gun', scale: 1.24, beta: -0.45, pts: ptsS, phase: 0.2, rate: 0.33, mode: 'probe' });
    addLineRobot(cell, { dx: -1.2, side: -1, color: 'robotWhite', tool: 'gun', scale: 1.24, beta: -0.45, pts: mirrorPts(-1, ptsS), phase: 0.7, rate: 0.30, mode: 'probe' });
    const glow = createGlowSprite(T.dot, 0x6fc4ff, 5.0, 0.0); glow.position.set(x, 2.5, lineZ); g.add(glow); cell.cellGlow = glow;
    lineCells.push(cell);
  }
  // moving blue-light scan blades in metrology gantry
  const scanBlades = [];
  {
    const sm = new THREE.MeshBasicMaterial({ color: 0x5fc8ff, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.9), sm.clone());
      m.rotation.y = Math.PI / 2; m.position.set(-24, 3.1, lineZ); g.add(m); scanBlades.push(m);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 6.4), mats.laserBlue); bar.position.set(-24, 5.35, lineZ); g.add(bar); scanBlades.push(bar);
  }

  // ---------------------------------------------------------------- SUB-ASSEMBLY ZONE (north half)
  // ---- Side panel cell: real side outer panel clamped upright in orange jig
  const sx0 = -184, sy0 = 0.34, sz0 = -64.25;
  {
    const cell = { id: 'SIDE', x: sx0, robots: [], mode: 'weld' };
    // panel in jig
    const sideG = makeStampedPart('side'); sideG.position.set(sx0, sy0, sz0); g.add(sideG);
    // jig frame + clamps
    for (const dx of [-2.7, 2.7]) for (const dz of [-0.75, 0.75]) b.boxAt(0.22, 2.0, 0.22, 'rackOrange', sx0 + dx, 1.0, -63.15 + dz * 0.5);
    b.boxAt(6.0, 0.24, 0.24, 'rackOrange', sx0, 1.98, -63.2);
    b.boxAt(6.0, 0.18, 0.18, 'rackOrange', sx0, 0.42, -63.0);
    for (const dx of [-2.2, -1.2, 0.0, 1.2, 2.2]) { b.boxAt(0.3, 0.32, 0.6, 'safetyYellow', sx0 + dx, 0.52, -63.35); b.boxAt(0.14, 0.22, 0.14, 'graphite', sx0 + dx, 0.42, -63.05, 0, 0, 0, false, false); }
    addFloorLabel(g, 'SIDE PANEL 分总成 · 侧围外板', -184, -54.6, 15, 2.0, '#f5d76e', 0.9, 0, 700);
    addStationBoard(-184, -59.4, 4.95, '侧围分总成 SIDE PANEL', 'SUB-01', '#ff7a3d', [
      { label: '侧围在制', value: '36 套' }, { label: '夹具', value: 'AUTO' }, { label: '副线节拍', value: '56 s' },
    ]);
    // cold-formed side panel: outer + inner robots
    const southPtsFront = [[0.98, 1.02], [0.84, 1.24], [0.68, 1.45], [0.44, 1.585], [0.14, 1.60], [-0.10, 1.59], [-0.10, 1.40], [-0.10, 1.06], [-0.12, 0.74], [0.34, 0.48], [0.72, 0.46]];
    const southPtsRear = [[-1.16, 1.59], [-1.34, 1.36], [-1.52, 1.16], [-1.70, 0.94], [-1.86, 0.62], [-1.62, 0.48], [-1.30, 0.46]];
    const toW = (pts, side) => pts.map(([xl, yl]) => [sx0 + xl, sy0 + yl, sz0 + sideZ(yl, xl) + (side > 0 ? 0.048 : -0.052)]);
    // south robots target outer surface; north robots target rear flange / inner side
    addLineRobot(cell, { dx: -1.6 + 0, side: 1, color: 'robotOrange', scale: 1.42, pts: toW(southPtsRear, 1), phase: 0.15, rate: 0.62, home: new THREE.Vector3(-185.6, 2.5, -61.6) });
    addLineRobot(cell, { dx: 1.7, side: 1, color: 'robotOrange', scale: 1.42, pts: toW(southPtsFront, 1), phase: 0.45, rate: 0.58, home: new THREE.Vector3(-182.4, 2.6, -61.6) });
    addLineRobot(cell, { dx: -1.5, side: -1, color: 'robotOrangeDark', scale: 1.42, pts: toW(southPtsRear, -1), phase: 0.65, rate: 0.6, home: new THREE.Vector3(-185.5, 2.6, -65.4) });
    addLineRobot(cell, { dx: 1.8, side: -1, color: 'robotOrangeDark', scale: 1.42, pts: toW(southPtsFront, -1), phase: 0.9, rate: 0.56, home: new THREE.Vector3(-182.2, 2.5, -65.4) });
    // robot positions override (south robots at z=-58.2, north at z=-67.8)
    for (const r of cell.robots) {
      r.rb.position.set(sx0 + r.dx, 0.08, r.side > 0 ? -58.2 : -67.8);
      r.home.set(sx0 + r.dx * 0.5, 2.35, r.side > 0 ? -61.9 : -64.6);
    }
    b.flush(); // flush static jig before adding per-robot pedestals
    for (const r of cell.robots) {
      b.cylAt(0.3, 0.32, 0.22, 14, 'machineDark', r.rb.position.x, 0.19, r.rb.position.z);
      bns.cylAt(1.25 * r.scale, 1.25 * r.scale, 0.022, 26, 'safetyYellow', r.rb.position.x, 0.074, r.rb.position.z, 0, 0, 0, false, false);
      bns.cylAt(1.04 * r.scale, 1.04 * r.scale, 0.024, 24, 'graphite', r.rb.position.x, 0.077, r.rb.position.z, 0, 0, 0, false, false);
    }
    const glow = createGlowSprite(T.dot, 0xff9a4d, 5.2, 0.0); glow.position.set(sx0, 1.4, -63.3); g.add(glow); cell.cellGlow = glow;
    for (const r of cell.robots) { r.home.set(sx0 + r.dx * 0.4, 2.3, r.side > 0 ? -61.7 : -64.9); }
    subCells.push(cell);
  }

  // ---- Door cell: front & rear doors on carriers, 2 robots per door
  const doorStations = [
    { x: -118.4, front: true, dcx: 0.53, sideColor: 'robotOrange' },
    { x: -104.6, front: false, dcx: -0.66, sideColor: 'robotOrangeDark' },
  ];
  const doorFrames = [];
  {
    // two detailed door assemblies (front / rear) on fixtures
    for (const ds of doorStations) {
      const grp = new THREE.Group();
      const dd = makeDoor({ front: ds.front, side: 1, paint: null, glass: false });
      grp.add(dd.door);
      grp.position.set(ds.x - ds.dcx, 0.42, -63);
      g.add(grp);
      // door carrier jig + shared roller bed: door is clamped on its real lower hem (world y = 0.42 + 0.40 = 0.82)
      const zC = -62.17; // door skin plane in vehicle coords (grp z -63 + door z 0.63..1.02 → -62.37..-61.98)
      const k = new StaticBatch(g, mats);
      // fixed frame posts either side and top clamp beam (behind the outer skin)
      for (const dx of [-1.25, 1.25]) k.boxAt(0.22, 2.05, 0.22, 'rackOrange', ds.x + dx, 1.025, zC - 0.18);
      k.boxAt(2.72, 0.24, 0.24, 'rackOrange', ds.x, 2.02, zC - 0.18);
      k.boxAt(2.72, 0.18, 0.20, 'rackOrange', ds.x, 0.40, zC);
      k.boxAt(2.72, 0.14, 0.14, 'rackOrange', ds.x, 0.52, zC - 0.18);
      // yellow locating pads + graphite insulators under the door hem (pad top = 0.82)
      for (const dx of [-0.40, 0.40]) {
        k.boxAt(0.30, 0.32, 0.44, 'safetyYellow', ds.x + dx, 0.66, zC);
        k.boxAt(0.36, 0.06, 0.50, 'graphite', ds.x + dx, 0.50, zC);
        k.cylAt(0.035, 0.035, 0.08, 8, 'chrome', ds.x + dx, 0.85, zC); // locating pin into hem
      }
      // toggle clamps gripping both door edges at beltline height
      for (const sgn of [-1, 1]) {
        k.boxAt(0.74, 0.10, 0.10, 'steelBlue', ds.x + sgn * 0.92, 1.22, zC);
        k.boxAt(0.16, 0.20, 0.18, 'machineDark', ds.x + sgn * 0.63, 1.22, zC);
        k.boxAt(0.10, 0.18, 0.34, 'safetyYellow', ds.x + sgn * 0.62, 1.22, zC + 0.12);
        k.boxAt(0.05, 0.24, 0.05, 'stripeOrange', ds.x + sgn * 0.98, 1.40, zC, 0.35, 0, 0);
      }
      // shared roller conveyor bed under the door jigs
      k.boxAt(13.0, 0.24, 1.8, 'steelBlue', -111.5, 0.18, zC);
      for (let rx = -134; rx <= -90; rx += 2.2) k.cylAt(0.1, 0.1, 1.7, 10, 'steelLight', rx, 0.34, zC, 0, 0, Math.PI / 2);
      k.flush();
      doorFrames.push(grp);
    }
    // robots
    for (const ds of doorStations) {
      const cell = { id: ds.front ? 'DOOR-F' : 'DOOR-R', x: ds.x, robots: [], mode: 'weld' };
      const local = (pts) => pts.map(([xl, yl]) => [ds.x - ds.dcx + xl, 0.42 + yl, -63 + sideZ(yl, xl) + 0.013 + 0.068]);
      const fA = [[-0.02, 1.53], [-0.02, 1.28], [-0.02, 0.96], [-0.02, 0.62], [0.20, 0.45], [0.50, 0.44]];
      const fB = [[0.56, 1.56], [0.80, 1.38], [1.02, 1.10], [1.07, 0.78], [0.92, 0.46], [0.64, 0.45], [0.42, 0.99], [0.78, 0.99]];
      const rA = [[-0.18, 1.53], [-0.18, 1.26], [-0.21, 0.98], [-0.21, 0.63], [-0.44, 0.45], [-0.70, 0.44]];
      const rB = [[-1.08, 1.50], [-1.27, 1.28], [-1.31, 1.03], [-1.04, 0.90], [-0.99, 0.56], [-0.58, 0.99], [-1.22, 1.14]];
      const [pa, pb] = ds.front ? [fA, fB] : [rA, rB];
      addLineRobot(cell, { dx: -1.65, side: 1, color: ds.sideColor, scale: 1.32, pts: local(pa), phase: 0.2, rate: 0.68 });
      addLineRobot(cell, { dx: 1.65, side: 1, color: ds.sideColor, scale: 1.32, pts: local(pb), phase: 0.6, rate: 0.64 });
      for (const r of cell.robots) { r.rb.position.set(ds.x + r.dx, 0.08, -58.35); r.home.set(ds.x + r.dx * 0.45, 2.4, -61.9); }
      b.flush();
      for (const r of cell.robots) {
        b.cylAt(0.3, 0.32, 0.22, 14, 'machineDark', r.rb.position.x, 0.19, r.rb.position.z);
        bns.cylAt(1.3 * r.scale, 1.3 * r.scale, 0.022, 26, 'safetyYellow', r.rb.position.x, 0.074, r.rb.position.z, 0, 0, 0, false, false);
        bns.cylAt(1.08 * r.scale, 1.08 * r.scale, 0.024, 24, 'graphite', r.rb.position.x, 0.077, r.rb.position.z, 0, 0, 0, false, false);
      }
      const glow = createGlowSprite(T.dot, 0xff9a4d, 4.6, 0.0); glow.position.set(ds.x, 1.25, -62.4); g.add(glow); cell.cellGlow = glow;
      subCells.push(cell);
    }
    addFloorLabel(g, 'DOOR 车门分总成 · 前后门在线', -111.5, -54.6, 16, 2.0, '#f5d76e', 0.9, 0, 700);
    addStationBoard(-111.5, -58.2, 4.7, '车门分总成 DOOR CELL', 'SUB-02', '#ff7a3d', [
      { label: '车门在制', value: '84 件' }, { label: '辊床速度', value: '0.42 m/s' }, { label: '焊点合格率', value: '99.8%', valueColor: '#3ee6a6' },
    ]);
  }

  // ---- Floor pan cell: detailed underbody on elevated jig, 2 robots
  {
    const fx0 = -48, fy0 = 0.52, fz0 = -63;
    const cell = { id: 'FLOOR', x: fx0, robots: [], mode: 'weld' };
    const pan = makeUnderbody(); pan.position.set(fx0, fy0, fz0); g.add(pan);
    // pedestal locating jig: pads land on the real rail/floor undersides
    // (front longitudinal rails bottom local 0.345 → world 0.865; rear floor & rails 0.3675 → world 0.8875)
    for (const dz of [-0.44, 0.44]) {
      b.boxAt(5.4, 0.14, 0.20, 'rackOrange', fx0, 0.15, fz0 + dz);
      for (const dx of [-1.8, -0.6, 0.6, 1.8]) {
        const padTop = dx > 0 ? 0.865 : 0.8875;
        const padH = 0.10;
        const postH = padTop - padH - 0.22;
        b.boxAt(0.22, postH, 0.22, 'rackOrange', fx0 + dx, 0.22 + postH / 2, fz0 + dz);
        b.boxAt(0.34, padH, 0.34, 'safetyYellow', fx0 + dx, padTop - padH / 2, fz0 + dz);
      }
    }
    for (const dx of [-1.8, 1.8]) b.boxAt(0.16, 0.12, 1.06, 'rackOrange', fx0 + dx, 0.14, fz0);
    addFloorLabel(g, 'FLOOR PAN 地板分总成 · 纵梁/横梁/轮罩', -48, -54.6, 18, 2.0, '#f5d76e', 0.9, 0, 700);
    addStationBoard(-48, -58.1, 4.9, '地板分总成 FLOOR PAN', 'SUB-03', '#ff7a3d', [
      { label: '地板在制', value: '42 件' }, { label: '定位精度', value: '±0.08 mm' }, { label: '副线节拍', value: '56 s' },
    ]);
    const loc = (pts) => pts.map(([xl, yl, zl]) => [fx0 + xl, fy0 + yl, fz0 + zl]);
    const left = [[-1.75, 0.48, 0.46], [-1.45, 0.62, 0.875], [-1.10, 0.47, 0.46], [-0.78, 0.62, 0.875], [-0.42, 0.48, 0.46], [-0.15, 0.63, 0.875]];
    const right = [[0.15, 0.62, 0.875], [0.48, 0.48, 0.46], [0.82, 0.63, 0.875], [1.18, 0.50, 0.46], [1.50, 0.62, 0.875], [1.80, 0.48, 0.46]];
    addLineRobot(cell, { dx: -2.7, side: 1, color: 'robotOrange', scale: 1.36, pts: loc(left), phase: 0.25, rate: 0.64 });
    addLineRobot(cell, { dx: 2.7, side: 1, color: 'robotOrangeDark', scale: 1.36, pts: loc(right), phase: 0.7, rate: 0.6 });
    for (const r of cell.robots) { r.rb.position.set(fx0 + r.dx, 0.08, -58.3); r.home.set(fx0 + r.dx * 0.45, 2.2, -61.6); }
    b.flush();
    for (const r of cell.robots) {
      b.cylAt(0.3, 0.32, 0.22, 14, 'machineDark', r.rb.position.x, 0.19, r.rb.position.z);
      bns.cylAt(1.28 * r.scale, 1.28 * r.scale, 0.022, 26, 'safetyYellow', r.rb.position.x, 0.074, r.rb.position.z, 0, 0, 0, false, false);
      bns.cylAt(1.06 * r.scale, 1.06 * r.scale, 0.024, 24, 'graphite', r.rb.position.x, 0.077, r.rb.position.z, 0, 0, 0, false, false);
    }
    const glow = createGlowSprite(T.dot, 0xff9a4d, 4.8, 0.0); glow.position.set(fx0, 1.3, fz0); g.add(glow); cell.cellGlow = glow;
    subCells.push(cell);
  }

  // ---------------------------------------------------------------- OVERHEAD CLOSURE CONVEYOR (real hanging parts)
  b.boxAt(226, 0.3, 0.34, 'steelBlue', -103, 5.62, 17.5);
  b.boxAt(226, 0.09, 0.14, 'safetyYellow', -103, 5.42, 17.72, 0, 0, 0, true, false);
  for (let x = -212; x <= 8; x += 27.5) {
    b.boxAt(0.26, 5.62, 0.26, 'stripeOrange', x, 2.89, 17.5);
    b.boxAt(0.62, 0.3, 0.62, 'concreteDark', x, 0.25, 17.5);
  }
  const closureCarriers = [];
  {
    // templates of real parts (centred & scaled for hanging display)
    // centred so each panel's top edge lands under the yellow clamp bar (bar bottom 4.62; part origin y 4.52):
    //   hood top 4.69 · front door top 4.66 · roof top 4.62 · rear door top 4.66
    const templates = [];
    { const w = new THREE.Group(); const h = makeHood(null); h.position.set(-1.67, -0.94, 0); w.add(h); w.scale.setScalar(1.28); templates.push(w); }
    { const w = new THREE.Group(); const d = makeDoor({ front: true, side: 1, paint: null, glass: false }).door; d.position.set(-0.53, -1.34, -0.745); w.add(d); w.scale.setScalar(1.28); templates.push(w); }
    { const w = new THREE.Group(); const rf = makeRoof(null); rf.position.set(0.44, -1.593, 0); w.add(rf); w.scale.setScalar(1.34); templates.push(w); }
    { const w = new THREE.Group(); const d = makeDoor({ front: false, side: 1, paint: null, glass: false }).door; d.position.set(0.66, -1.47, -0.835); w.add(d); w.scale.setScalar(1.28); templates.push(w); }
    for (let i = 0; i < 6; i++) {
      const cg = new THREE.Group();
      const hang = new StaticBatch(cg, mats);
      hang.boxAt(0.58, 0.24, 0.54, 'machineDark', 0, 5.40, 0);
      hang.boxAt(0.12, 0.18, 0.7, 'steelLight', 0, 5.24, 0, 0, 0, 0, true, false);
      for (const dx of [-0.82, 0.82]) hang.boxAt(0.06, 0.62, 0.06, 'steelDark', dx, 4.92, 0, 0, 0, 0, false, false);
      hang.boxAt(1.95, 0.08, 0.11, 'safetyYellow', 0, 4.66, 0, 0, 0, 0, false, false);
      hang.flush();
      const part = templates[i % templates.length].clone(true); part.position.set(0, 4.52, 0); part.rotation.y = 0.0; cg.add(part);
      cg.position.set(0, 0, 17.5); g.add(cg);
      closureCarriers.push({ cg, phase: i / 6, x: 0 });
    }
  }

  // ---------------------------------------------------------------- RACKS, CABINETS, WORKERS, LABELS
  for (const [rx, rz] of [[-18, -86], [2, -86], [-18, 82], [2, 82], [-78, 84], [-58, 84], [-146, -86], [-128, -86]]) {
    buildPanelRack(g, b, mats, rx, rz);
  }
  for (let k = 0; k < 7; k++) {
    const cx = -200 + k * 2.4;
    b.boxAt(2.1, 2.3, 1.0, 'white', cx, 1.22, 56);
    b.boxAt(2.15, 0.16, 1.04, 'graphite', cx, 2.45, 56);
    b.boxAt(0.6, 0.45, 0.06, k % 2 ? 'screenCyan' : 'ledGreen', cx - 0.35, 1.75, 56.53, 0, 0, 0, false, false);
    for (let j = 0; j < 3; j++) b.boxAt(0.16, 0.16, 0.05, j === 0 ? 'ledRed' : j === 1 ? 'ledAmber' : 'ledGreen', cx + 0.7, 1.95 - j * 0.26, 56.54, 0, 0, 0, false, false);
  }
  for (const hx of [-172, -140, -104, -70, -38]) {
    b.boxAt(1.8, 1.0, 0.8, 'machineDark', hx, 0.58, 44.6);
    b.boxAt(1.9, 0.1, 0.9, 'stripeOrange', hx, 1.12, 44.6, 0, 0, 0, true, false);
    b.boxAt(0.95, 0.6, 0.08, 'screenCyan', hx, 1.56, 44.9, -0.2, 0, 0, 0, false, false);
    b.boxAt(0.9, 0.12, 0.4, 'graphite', hx, 1.25, 44.2);
  }
  for (const [pz, mat] of [[-96.5, 'cyanPipe'], [-92.5, 'silverPipe'], [84, 'bluePipe']]) {
    b.pipe(-232, 6.2, pz, 14, 6.2, pz, 0.26, 10, mat, false, false);
    for (let x = -224; x <= 8; x += 24) b.boxAt(0.22, 6.2, 0.22, 'steelDark', x, 3.1, pz, 0, 0, 0, false, false);
  }
  b.boxAt(230, 0.34, 0.44, 'steelBlue', -108, 6.8, 51.5);
  b.boxAt(230, 0.1, 0.5, 'safetyYellow', -108, 7.0, 51.5, 0, 0, 0, true, false);
  for (let x = -218; x <= 6; x += 28) { b.boxAt(0.25, 0.4, 7.0, 'steelBlue', x, 8.9, 51.5); b.boxAt(0.1, 0.1, 2.4, 'steelDark', x + 6, 6.0, 51.5, 0, 0, 0, false, false); }

  addFloorText(g, { text: 'BODY IN WHITE  ·  焊装车间', sub: '6-STATION BIW LINE  /  IK ROBOT WELDING  /  4,860 SPOT WELDS  /  58 JPH', x: -102, z: 71.5, w: 62, h: 15, color: '#e9eef3', opacity: 0.75, subColor: '#ffb089' });
  addFloorText(g, { text: '分总成线  ·  SUB-ASSEMBLY', x: -112, z: -82, w: 46, h: 6.2, color: '#e9eef3', opacity: 0.6 });
  const stationLabels = [[-184, 'S1', '地板总成 UNDERBODY'], [-152, 'S2', '侧围合拼 FRAMING A'], [-120, 'S3', '顶盖装配 ROOF'], [-88, 'S4', '顶盖激光焊 LASER BRAZING'], [-56, 'S5', '开闭件装配 CLOSURES'], [-24, 'S6', '蓝光测量 METROLOGY']];
  stationLabels.forEach(([sx, n, t]) => addFloorLabel(g, n + '  ' + t, sx, 46.6, 10.8, 2.0, '#f5d76e', 0.9, 0, 700));
  addFloorLabel(g, 'BIW EXIT  ·  TO PAINT', 2.5, 24.2, 10, 1.8, '#8fd2ff', 0.9, 0, 700);

  const workers = [];
  {
    const spots = [[-179.2, -54.4, -184, -58, 'tablet', 0x2e65ad, 0xffffff], [-110.2, -54.4, -112, -62, 'inspect', 0x245a92, 0xf2b90f], [-43.0, -54.6, -47, -62, 'work', 0x2e65ad, 0xf2b90f], [-23.0, 38.8, -24, 33, 'tablet', 0x245a92, 0xffffff], [-56.2, 39.2, -56, 33, 'inspect', 0x2e65ad, 0xf2b90f]];
    spots.forEach(([x, z, tx, tz, pose, suit, helmet], i) => {
      const w = createWorker({ pose, suit, helmet }); w.position.set(x, 0.08, z); w.rotation.y = Math.atan2(-(tz - z), tx - x); g.add(w);
      workers.push({ w, phase: i * 1.37 });
    });
  }
  b.flush(); bns.flush();

  // ---------------------------------------------------------------- UPDATE
  const tip = new THREE.Vector3();
  const targetV = new THREE.Vector3();
  let sparkAcc = 0;
  const _lt = new THREE.Vector3();

  function workPoint(r, t, out) {
    // returns vehicle-local point for robot work motion
    if (r.dynamic) { const p = r.dynamic(t + 40, r.phase); return out.set(p[0], p[1], p[2]); }
    const n = r.pts.length;
    const prog = (t + 40) * r.rate + r.phase * 2.1;
    const i = Math.floor(prog), f = prog - i;
    const A = r.pts[((i % n) + n) % n], B = r.pts[(((i + 1) % n) + n) % n];
    // 72% travel (smoothstep), 28% weld/measure dwell at the point
    const e = smoothstep(0, 0.72, f);
    return out.set(lerp(A[0], B[0], e), lerp(A[1], B[1], e), lerp(A[2], B[2], e));
  }

  function update(t, dt) {
    // ---- car line stop-and-go
    const carXs = [];
    for (const c of carLine) {
      const ph = frac(t / T_CYCLE + c.phase);
      const sf = ph * slotCount, slot = Math.floor(sf), local = sf - slot;
      const e = smoothstep(0, MOVE, local);
      const x = startX + (slot + e) * stepX;
      c.cg.position.set(x, 0, lineZ);
      c.x = x;
      const vis = x > -226 && x < 1.8;
      c.cg.visible = vis;
      carXs.push(vis ? x : null);
      // monotonic build: during transport the car keeps the stage completed at the station it just left; on arrival it gains the next sub-assembly
      const stage = local < MOVE ? Math.min(5, slot) : Math.min(5, slot + 1);
      if (stage !== c.stage) { c.stage = stage; c.biw.setStage(stage); }
      // gentle rail sway while moving
      c.cg.position.y = local < MOVE ? Math.sin(e * Math.PI) * 0.004 : 0;
    }
    const dwellX = (x0) => { for (const x of carXs) if (x !== null && Math.abs(x - x0) < 0.2) return x; return null; };

    // ---- main line stations
    sparkAcc += dt;
    const emitNow = sparkAcc > 0.045; if (emitNow) sparkAcc = 0;
    for (const cell of lineCells) {
      const cx = dwellX(cell.x);
      const active = cx !== null;
      let anyWeld = false, glowSum = 0;
      // scanning gantry sweep for S6
      if (cell.id === 'S6') {
        for (let k = 0; k < 2; k++) {
          const b = scanBlades[k]; const s = Math.sin(t * 0.9 + k * Math.PI);
          b.position.x = cell.x + s * 1.15; b.material.opacity = active ? 0.26 + 0.1 * Math.sin(t * 5 + k) : 0.07;
        }
        scanBlades[2].position.x = cell.x + Math.sin(t * 0.9) * 1.15;
        scanBlades[2].material.color.setScalar(0.4 + 0.25 * Math.sin(t * 4));
      }
      for (const r of cell.robots) {
        // desired blend (1 when car present & robot in position)
        const want = active ? 1 : 0;
        r.blend += (want - r.blend) * Math.min(1, dt * 2.6);
        workPoint(r, t, _lt);
        targetV.set((cx ?? cell.x) + _lt.x, CAR_Y + _lt.y, lineZ + _lt.z);
        r.weldTarget = r.weldTarget || new THREE.Vector3();
        if (active) r.weldTarget.copy(targetV);
        const home = r.home;
        const k = smoothstep(0, 1, r.blend);
        tip.copy(home).lerp(r.weldTarget, k);
        solveRobotIK(r.rb, tip, { beta: r.beta, spin: r.spin });
        getRobotTip(r.rb, tipV);
        r.gs.position.copy(tipV);
        const engaged = r.blend > 0.82 && active;
        let flash = 0;
        if (engaged) {
          if (r.mode === 'probe') {
            r.gs.material.color.setHex(0x66c8ff); flash = 0.5 + 0.35 * Math.abs(Math.sin(t * 7 + r.phase * 9)); glowSum += 0.5;
          } else if (r.mode === 'laser') {
            r.gs.material.color.setHex(0xbfe2ff); flash = 0.7 + 0.3 * Math.abs(Math.sin(t * 17 + r.phase * 5)); glowSum += 0.7;
            if (emitNow) sparks.burst(tipV, 2, { speed: 2.8, up: 0.7, life: 0.42, tint: 1 });
          } else {
            const pulse = Math.sin(t * 5.6 + r.phase * 11);
            const weldingNow = pulse > -0.25;
            r.gs.material.color.setHex(0xffb15a);
            flash = weldingNow ? 0.65 + 0.35 * Math.abs(Math.sin(t * 19 + r.phase * 7)) : 0;
            if (weldingNow && emitNow) { sparks.burst(tipV, 2, { speed: 4.0, up: 1.5, life: 0.5, tint: 0 }); anyWeld = true; }
            if (weldingNow) glowSum += 0.6;
          }
        }
        r.gs.material.opacity = engaged ? flash : 0;
        r.gs.visible = engaged && flash > 0.02;
        r.gs.scale.setScalar(r.mode === 'probe' ? 0.75 : 1.0 + 0.25 * Math.sin(t * 21 + r.phase * 4));
      }
      cell.cellGlow.material.opacity = active && cell.mode !== 'probe' ? 0.12 + 0.2 * Math.min(1, glowSum / 2) : (cell.mode === 'probe' && active ? 0.12 : 0.0);
    }

    // ---- sub-assembly cells (always active)
    for (const cell of subCells) {
      let glowSum = 0;
      for (const r of cell.robots) {
        r.blend = 1;
        workPoint(r, t, _lt);
        targetV.set(_lt.x, _lt.y, _lt.z);
        tip.copy(r.home).lerp(targetV, 1);
        solveRobotIK(r.rb, tip, { beta: r.beta, spin: r.spin });
        getRobotTip(r.rb, tipV);
        r.gs.position.copy(tipV);
        const pulse = Math.sin(t * 5.4 + r.phase * 11);
        const weldingNow = pulse > -0.3;
        const flash = weldingNow ? 0.65 + 0.35 * Math.abs(Math.sin(t * 18 + r.phase * 7)) : 0;
        r.gs.material.opacity = flash; r.gs.visible = flash > 0.02;
        r.gs.scale.setScalar(1.0 + 0.25 * Math.sin(t * 20 + r.phase * 4));
        if (weldingNow) { glowSum += 0.6; if (emitNow) sparks.burst(tipV, 2, { speed: 3.6, up: 1.2, life: 0.46, tint: 0 }); }
      }
      cell.cellGlow.material.opacity = 0.12 + 0.22 * Math.min(1, glowSum / 2);
    }

    // ---- overhead closure conveyor
    for (const c of closureCarriers) {
      const x = -214 + frac(t / 156 + c.phase) * 226;
      c.x = x; c.cg.position.x = x;
      c.cg.visible = x > -208 && x < 6;
      c.cg.rotation.x = Math.sin(t * 1.5 + c.phase * 20) * 0.03;
    }
    for (const w of workers) animateWorker(w.w, t, w.phase);
  }
  ctx.updatables.push(update);

  // ---------------------------------------------------------------- MOTION PROBES
  const tipP = (rb) => () => { const v = new THREE.Vector3(); getRobotTip(rb, v); return v.x + 0.5 * v.y + 0.25 * v.z; };
  motion(ctx, 'body', 'biw_line_cycle_phase', () => frac((ctx.simT || 0) / T_CYCLE + carLine[0].phase));
  motion(ctx, 'body', 'laser_brazing_tip', tipP(lineCells[3].robots[0].rb));
  motion(ctx, 'body', 'side_cell_robot_0_tip', tipP(subCells[0].robots[0].rb));
  motion(ctx, 'body', 'side_cell_robot_1_tip', tipP(subCells[0].robots[1].rb));
  motion(ctx, 'body', 'side_cell_robot_2_tip', tipP(subCells[0].robots[2].rb));
  motion(ctx, 'body', 'door_cell_front_tip', tipP(subCells[1].robots[0].rb));
  motion(ctx, 'body', 'door_cell_front_r_tip', tipP(subCells[1].robots[1].rb));
  motion(ctx, 'body', 'door_cell_rear_tip', tipP(subCells[2].robots[0].rb));
  motion(ctx, 'body', 'floor_cell_robot_0_tip', tipP(subCells[3].robots[0].rb));
  motion(ctx, 'body', 'floor_cell_robot_1_tip', tipP(subCells[3].robots[1].rb));
  motion(ctx, 'body', 'closure_conveyor_carrier_x', () => closureCarriers[0].x);
  motion(ctx, 'body', 'body_worker_arm_z', () => workers[2].w.userData.arms[1].rotation.z);

  return { key: 'body', group: g, shell, update };
}

// ---------------- local builders ----------------
function buildPanelRack(g, b, mats, x, z) {
  for (const sx of [-2.8, 2.8]) for (const sz of [-1.5, 1.5]) b.boxAt(0.24, 4.4, 0.24, 'rackBlue', x + sx, 2.3, z + sz);
  for (const yy of [0.4, 2.3, 4.2]) { b.boxAt(5.8, 0.2, 0.22, 'rackOrange', x, yy, z + 1.5); b.boxAt(5.8, 0.2, 0.22, 'rackOrange', x, yy, z - 1.5); }
  for (const yy of [0.5, 2.4]) {
    for (const sx of [-1.35, 1.35]) {
      b.boxAt(2.3, 0.28, 2.3, 'steelLight', x + sx, yy + 0.26, z);
      b.boxAt(2.05, 0.16, 2.05, 'steel', x + sx, yy + 0.5, z);
      b.boxAt(2.45, 0.08, 2.45, 'safetyYellow', x + sx, yy + 0.38, z);
    }
  }
}