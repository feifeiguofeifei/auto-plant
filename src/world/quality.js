import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { StaticBatch } from '../core/batch.js';
import { createShopShell } from './shell.js';
import { createCar } from './vehicles.js';
import { createWorker, animateWorker } from './people.js';
import { makeBoard, makeSignPlane, addFloorText, addFloorLabel, ribbonGeometry, dashedLineGeometries, uvPlane, FONT_CN, FONT_DISPLAY } from '../core/helpers.js';
import { smoothstep, frac } from '../core/rng.js';
import { motion } from '../core/motion.js';
import { initParts, createAssemblyCar } from './parts.js';
import { RainSpray } from './effects.js';

export function buildQuality(ctx) {
  const { root, mats, T, drift } = ctx;
  initParts(mats);
  const g = new THREE.Group(); g.name = 'QualityAndProvingGround'; root.add(g);

  // ============================================================ EOL QUALITY CENTER SHELL
  const zone = { key: 'quality', x0: 486, x1: 592, z0: -100, z1: 90, h: 11 };
  const shell = createShopShell({
    parent: g, mats, T, zone, index: '07', name: '质量中心', en: 'QUALITY CENTER · EOL', accentMat: 'stripeCyan', lowerMat: 'wallLower',
    roofSolarBands: [{ x0: 494, x1: 584, z0: -92, z1: -8 }, { x0: 494, x1: 584, z0: 8, z1: 82 }],
    doorsSouth: [506, 570],
    roofExtras: ({ roofBatch: rb, cx, cz, W, D, h }) => {
      rb.boxAt(W * 0.5, 0.6, 2.6, 'roofDark', cx, h + 0.74, cz + 40);
      rb.boxAt(W * 0.44, 0.14, 1.7, 'windowCool', cx, h + 1.04, cz + 40);
    },
  });
  // EOL floor
  {
    const geo = new THREE.PlaneGeometry(104, 188);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 104 / 10, uv.getY(i) * 188 / 10);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: T.concrete.clone(), roughness: 0.42, metalness: 0.1, color: 0xccd2d5 });
    mat.map.needsUpdate = true;
    const floor = new THREE.Mesh(geo, mat); floor.position.set(539, 0.06, -5); floor.receiveShadow = true; g.add(floor);
  }
  const b = new StaticBatch(g, mats);
  const bns = new StaticBatch(g, mats);

  const zL = 20, slotX = [490, 501, 525, 548, 574], NS = 5, MOVE = 0.16, T_cycle = 62;
  // EOL conveyor strip & borders
  b.boxAt(100, 0.1, 3.1, 'machineDark', 539, 0.05, zL);
  for (const sz of [-1.62, 1.62]) bns.boxAt(100, 0.025, 0.18, 'safetyYellow', 539, 0.071, zL + sz, 0, 0, 0, false, false);
  // entry / exit portals
  for (const [px, w] of [[490, 9], [587, 9]]) {
    b.boxAt(w, 0.45, 10.2, 'graphite', px, 4.7, zL);
    for (const sz of [-4.9, 4.9]) b.boxAt(w, 4.55, 0.4, 'stripeCyan', px, 2.36, zL + sz);
  }
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x17212a, roughness: 0.86, side: THREE.DoubleSide });
  // entry is now covered by the EOL→Quality roll-out glass tunnel (only the exit curtain remains)
  for (const px of [591.3]) {
    const cur = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 4.4), darkMat); cur.rotation.y = Math.PI / 2; cur.position.set(px, 2.26, zL); g.add(cur);
  }

  // ---------------- RAIN TEST BOOTH (x center 501)
  {
    const bx = 501, L = 13.4, z0 = 13.6, z1 = 26.4, H = 5.5, cz = 20;
    b.boxAt(L + 0.6, 0.07, 13.2, 'concreteLight', bx, 0.06, cz); // booth floor flush with the EOL conveyor (top 0.095)
    // tiled blue/grey back wall (north)
    b.boxAt(L, H, 0.34, 'white', bx, 2.9, z0);
    b.boxAt(L, 1.6, 0.06, 'stripeCyan', bx, 1.0, z0 + 0.19, 0, 0, 0, true, false);
    for (let k = 0; k < 7; k++) b.boxAt(0.07, H - 0.4, 0.06, 'wallPanelGrey', bx - L / 2 + 0.65 + k * 1.98, 2.9, z0 + 0.19, 0, 0, 0, false, false);
    b.boxAt(L + 0.4, 0.36, 0.44, 'wallPanelGrey', bx, 5.25, z0);
    b.boxAt(L + 0.4, 0.34, 0.44, 'stripeCyan', bx, H + 0.1, z0);
    // side walls with door gaps (car passes along x) — glass panels + frames
    for (const sx of [-L / 2, L / 2]) {
      for (const [za, zb] of [[z0, 16.8], [23.2, z1]]) {
        const len = zb - za, mz = (za + zb) / 2;
        b.boxAt(0.3, 0.9, len, 'wallPanelGrey', bx + sx, 0.55, mz);
        b.boxAt(0.34, H, 0.3, 'steelBlue', bx + sx, 2.9, za === z0 ? z0 + 0.15 : z1 - 0.15);
        b.boxAt(0.2, H - 0.8, 0.2, 'steelBlue', bx + sx, 3.0, zb - 0.1);
      }
      b.boxAt(0.34, 0.32, 8.6, 'steelBlue', bx + sx, H + 0.08, cz);
      b.boxAt(0.3, 0.36, 3.6, 'steelBlue', bx + sx, 4.9, cz);
      // glass panels on side walls
      const gm = mats.glass.clone(); gm.opacity = 0.22; gm.color.set(0x9fd3ea);
      const gs = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.8), gm); gs.rotation.y = Math.PI / 2; gs.position.set(bx + sx * 0.96, 2.9, (z0 + 16.8) / 2); g.add(gs);
      const gs2 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.8), gm); gs2.rotation.y = Math.PI / 2; gs2.position.set(bx + sx * 0.96, 2.9, (23.2 + z1) / 2); g.add(gs2);
    }
    // south glass front + mullions
    const gmF = mats.glass.clone(); gmF.opacity = 0.16; gmF.color.set(0xaad9ee);
    const gf = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.3, 4.2), gmF); gf.position.set(bx, 3.25, z1 - 0.1); g.add(gf);
    for (const sx of [-3.2, 0, 3.2]) b.boxAt(0.16, 4.3, 0.22, 'wallPanelGrey', bx + sx, 3.2, z1 - 0.08);
    b.boxAt(L + 0.2, 0.3, 0.34, 'stripeCyan', bx, H + 0.0, z1 - 0.08, 0, 0, 0, true, false);
    b.boxAt(L + 0.2, 0.22, 0.34, 'wallPanelGrey', bx, 1.12, z1 - 0.08, 0, 0, 0, true, false);
    // overhead spray grid
    for (const gx of [-4.2, -1.4, 1.4, 4.2]) b.boxAt(0.14, 0.14, 10.6, 'steelDark', bx + gx, 5.05, cz);
    for (let k = 0; k < 8; k++) {
      const gz = 15.4 + k * 1.32;
      b.boxAt(11.8, 0.12, 0.12, 'steelDark', bx, 5.08, gz);
      for (const gx of [-4.2, -1.4, 1.4, 4.2]) b.cylAt(0.1, 0.14, 0.28, 8, 'stripeCyan', bx + gx, 4.84, gz, 0, 0, 0, false, false);
    }
    // floor drain grate
    for (let k = 0; k < 12; k++) bns.boxAt(9.6, 0.008, 0.1, 'steelDark', bx, 0.0995, cz - 2.2 + k * 0.4, 0, 0, 0, false, false);
    const gm = mats.water.clone(); gm.opacity = 0.45; gm.color.set(0x5eb4d6);
    const puddle = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 7.2), gm); puddle.rotation.x = -Math.PI / 2; puddle.position.set(bx, 0.098, cz); g.add(puddle);
    // sign on north wall facing south
    const lbl = makeSignPlane({ w: 9.2, h: 2.0, lines: [
      { text: '淋雨密封测试房  WATER LEAK TEST', size: 0.34, color: '#14212c', weight: 800, align: 'center', font: FONT_CN, gap: 0.05 },
      { text: '28 L/(min·m²)  ·  12 min  ·  64 NOZZLES  ·  360°', size: 0.15, color: '#2a6f8c', weight: 700, align: 'center' },
    ], bg: 'rgba(0,0,0,0)', align: 'center' });
    lbl.position.set(bx, 4.62, z0 + 0.22); g.add(lbl);
    // rain mist emitter inside the booth
    if (drift) drift.addZone(bx, 2.6, cz, 5.2, 3.4, 3.6, { count: 40, color: [0.74, 0.9, 1.0], alpha: 0.6, drift: 0.55 });
  }

  // ---------------- DYNO CELL (x center 525)
  {
    const bx = 525, cz = 20;
    b.boxAt(14, 0.10, 9, 'machineDark', bx, 0.0, cz);      // dyno pit base -0.05..0.05
    b.boxAt(13.4, 0.04, 8.0, 'steelDark', bx, 0.07, cz);   // flush deck top 0.09
    // recessed rollers (4 per axle); roller top 0.11 so the loaded tyre (bottom 0.10) sits on the roller surface
    for (const dx of [-2.2, -0.76, 0.76, 2.2]) {
      for (const sz of [-1.5, 1.5]) b.cylAt(0.22, 0.22, 0.24, 18, 'machineBlue', bx + dx, -0.11, cz + sz, Math.PI / 2, 0, 0);
    }
    // cooling fan housing in front of car (west side)
    b.cylAt(1.25, 1.25, 0.7, 22, 'machineGrey', bx - 5.6, 1.55, cz, 0, 0, Math.PI / 2);
    b.cylAt(1.05, 1.05, 0.74, 22, 'graphite', bx - 5.6, 1.55, cz, 0, 0, Math.PI / 2);
    b.cylAt(0.22, 0.22, 1.0, 12, 'steelLight', bx - 5.6, 1.55, cz, 0, 0, Math.PI / 2);
    for (let k = 0; k < 5; k++) b.boxAt(0.2, 1.9, 0.36, 'steelLight', bx - 5.2, 1.55, cz, (k / 5) * Math.PI * 2, 0, 0, false, false);
    b.boxAt(0.8, 2.2, 2.2, 'machineDark', bx - 5.6, 1.5, cz - 3.4);
  }
  // dyno control cabinets + overhead cell gantry
  {
    const bx = 525;
    for (let k = 0; k < 3; k++) {
      const cx = bx - 3.2 + k * 3.2, cz = 13.9;
      b.boxAt(2.8, 2.5, 1.3, k === 1 ? 'stripeOrange' : 'white', cx, 1.35, cz + 1.0);
      b.boxAt(2.86, 0.2, 1.36, 'graphite', cx, 2.68, cz + 1.0);
      b.boxAt(1.0, 0.62, 0.06, k === 0 ? 'ledGreen' : 'screenCyan', cx - 0.4, 1.9, cz + 1.67, 0, 0, 0, false, false);
      b.boxAt(0.7, 0.42, 0.06, 'screenAmber', cx + 0.65, 1.78, cz + 1.67, 0, 0, 0, false, false);
    }
    // cell overhead gantry frame
    for (const sx of [-5.6, 5.6]) for (const sz of [-4.4, 4.6]) b.boxAt(0.26, 5.4, 0.26, 'stripeOrange', bx + sx, 2.78, 20 + sz);
    for (const sz of [-4.4, 4.6]) b.boxAt(11.5, 0.3, 0.3, 'stripeOrange', bx, 5.55, 20 + sz);
    for (const sx of [-5.6, 5.6]) b.boxAt(0.3, 0.3, 9.3, 'stripeOrange', bx + sx, 5.55, 20);
    const board = makeBoard({ w: 8.8, h: 2.2, title: '底盘测功机  CHASSIS DYNO', sub: 'EOL-02', accent: '#ffb547', rows: [
      { label: '当前车速', value: '120 km/h' }, { label: '轮边功率', value: '86 kW' }, { label: '回馈功率', value: '64 kW', valueColor: '#3ee6a6' },
    ] });
    board.position.set(bx, 7.0, 24.95); g.add(board);
    for (const sx of [-3.2, 3.2]) b.boxAt(0.12, 1.4, 0.12, 'steelDark', bx + sx, 6.0, 24.9, 0, 0, 0, false, false);
  }

  // ---------------- LIGHT TUNNEL (x center 548)
  {
    const bx = 548, cz = 20, L = 13.4, zN = 14.2, zS = 25.8, H = 4.9;
    // north wall (dark light-absorbing panels) with LED strips
    b.boxAt(L + 0.6, H, 0.36, 'graphite', bx, H / 2 + 0.1, zN);
    for (const yy of [0.85, 1.75, 2.65, 3.55, 4.35]) b.boxAt(L - 0.4, 0.16, 0.1, 'studioLight', bx, yy, zN + 0.24, 0, 0, 0, false, false);
    for (const yy of [1.25, 2.2, 3.1, 4.0]) for (let k = 0; k <= 8; k++) b.boxAt(0.8, 0.06, 0.1, 'studioLight', bx - L / 2 + 0.7 + k * (L - 1.4) / 8, yy, zN + 0.24, 0, 0, 0, false, false);
    // disc floor gloss
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.4, 8.6), new THREE.MeshStandardMaterial({ color: 0xe8edf0, roughness: 0.16, metalness: 0.25 }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(bx, 0.095, cz); g.add(disc);
    // arches around car (open between so the camera can see inside)
    for (let k = 0; k <= 7; k++) {
      const ax = bx - L / 2 + 0.5 + k * (L - 1.0) / 7;
      for (const sz of [-4.0, 4.0]) {
        b.boxAt(0.22, H, 0.22, 'white', ax, H / 2 + 0.1, cz + sz);
        b.boxAt(0.1, H - 0.4, 0.08, 'studioLight', ax, H / 2 + 0.1, cz + sz - Math.sign(sz) * 0.15, 0, 0, 0, false, false);
      }
      b.boxAt(0.22, 0.22, 8.2, 'white', ax, H + 0.08, cz);
      b.boxAt(0.12, 0.08, 7.2, 'studioLight', ax, H - 0.06, cz, 0, 0, 0, false, false);
    }
    // south side low rail only (so the illuminated interior remains visible from camera)
    b.boxAt(L + 0.3, 0.16, 0.2, 'white', bx, 0.35, cz + 4.0);
    // label board above north wall facing camera
    const board = makeBoard({ w: 8.6, h: 2.1, title: '光学测量灯光隧道  LIGHT TUNNEL', sub: 'EOL-03', accent: '#53b8ff', rows: [
      { label: '当前照度', value: '1,186 lx' }, { label: '识别缺陷', value: '0 项', valueColor: '#3ee6a6' }, { label: '间隙偏差', value: '0.18 mm' },
    ] });
    board.position.set(bx, 6.5, zN + 0.28); g.add(board);
    for (const sx of [-3.4, 3.4]) b.boxAt(0.14, 1.6, 0.14, 'steelDark', bx + sx, 5.2, zN + 0.24, 0, 0, 0, false, false);
  }

  // ---------------- ADAS CALIBRATION BAY (x center 574)
  {
    const bx = 574, cz = 20;
    // floor calibration mat
    const matC = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 10.2), new THREE.MeshStandardMaterial({ color: 0xaeb8bf, roughness: 0.58, metalness: 128 - 128 }));
    matC.rotation.x = -Math.PI / 2; matC.position.set(bx, 0.1, cz); g.add(matC);
    for (let k = -3; k <= 3; k++) bns.boxAt(0.07, 0.02, 9.2, 'safetyYellow', bx + k * 1.9, 0.115, cz, 0, 0, 0, false, false);
    for (let k = -2; k <= 2; k++) bns.boxAt(11.6, 0.02, 0.07, 'safetyYellow', bx, 0.115, cz + k * 2.0, 0, 0, 0, false, false);
    // gantry above car with laser trackers & camera targets
    for (const sx of [-6.0, 6.0]) for (const sz of [-4.3, 4.3]) b.boxAt(0.28, 5.8, 0.28, 'steelBlue', bx + sx, 3.0, cz + sz);
    for (const sz of [-4.3, 4.3]) b.boxAt(12.4, 0.32, 0.32, 'steelBlue', bx, 5.98, cz + sz);
    for (const sx of [-6.0, 6.0]) b.boxAt(0.32, 0.32, 8.9, 'steelBlue', bx + sx, 5.98, cz);
    b.boxAt(2.6, 0.36, 0.9, 'robotWhite', bx, 5.72, cz - 0.8); b.boxAt(1.8, 0.2, 0.1, 'ledCyan', bx, 5.66, cz - 0.34, 0, 0, 0, false, false);
    b.cylAt(0.14, 0.14, 0.32, 12, 'laserBlue', bx + 1.8, 5.6, cz + 1.2, 0, 0, 0, false, false);
    // targets: front big panel, rear panel, side panels
    const addTarget = (x, z, w, h, ry, frameMat = 'steelDark') => {
      // stand
      b.boxAt(0.16, 2.3, 0.16, frameMat, x, 1.25, z); b.boxAt(1.1, 0.14, 0.8, frameMat, x, 0.17, z);
      b.boxAt(w + 0.16, h + 0.16, 0.1, 'graphite', x, 2.55 + h / 2 - 0.4, z, 0, ry, 0);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), new THREE.MeshStandardMaterial({ color: 0xf3f4f1, roughness: 0.5 }));
      m.position.set(x + Math.sin(ry) * 0.08, 2.55 + h / 2 - 0.4, z + Math.cos(ry) * 0.08); m.rotation.y = ry; g.add(m);
      // black checker blocks
      for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) {
        if ((ix + iy) % 2 === 0) continue;
        const blk = new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, h * 0.2, 0.05), new THREE.MeshStandardMaterial({ color: 0x12171d, roughness: 0.6 }));
        const lx = ix * w * 0.26, ly = iy * h * 0.26;
        blk.position.set(x + Math.sin(ry) * 0.1 + Math.cos(ry) * lx, 2.55 + h / 2 - 0.4 + ly, z + Math.cos(ry) * 0.1 - Math.sin(ry) * lx); blk.rotation.y = ry; g.add(blk);
      }
    };
    addTarget(bx + 6.9, cz, 2.3, 1.75, -Math.PI / 2);   // front target facing car
    addTarget(bx - 6.9, cz, 1.7, 1.3, Math.PI / 2);     // rear target
    addTarget(bx + 1.0, cz - 5.3, 1.4, 1.1, Math.PI);   // left side
    addTarget(bx + 1.0, cz + 5.3, 1.4, 1.1, 0);         // right side
    // corner radar reflectors (small orange cones)
    for (const [rx, rz] of [[bx - 4.2, cz - 4.2], [bx - 4.2, cz + 4.2], [bx + 4.0, cz - 4.2], [bx + 4.0, cz + 4.2]]) {
      b.cylAt(0.04, 0.24, 0.62, 10, 'stripeOrange', rx, 0.42, rz); b.boxAt(0.46, 0.06, 0.46, 'black', rx, 0.11, rz);
    }
    const board = makeBoard({ w: 8.8, h: 2.15, title: 'ADAS 智能驾驶标定  CALIBRATION', sub: 'EOL-04', accent: '#ffb547', rows: [
      { label: '标定进度', value: '11 / 13 传感器' }, { label: '横向偏差', value: '0.02°' }, { label: '结果', value: 'PASS', valueColor: '#3ee6a6' },
    ] });
    board.position.set(bx, 7.3, cz + 4.36); g.add(board);
  }

  // ---------------- EOL CARS (5 slots, one hidden entry)
  const colorsHex = [0xe9eaec, 0x17386b, 0xb4202c, 0xaeb6bd, 0x1f5a4a];
  const eolCars = [];
  for (let i = 0; i < NS; i++) {
    const cg = new THREE.Group();
    const ac = createAssemblyCar({ colorHex: colorsHex[i % colorsHex.length], wheelStyle: i % 3, exteriorOnly: true, cast: false }); ac.setStage(7);
    const car = ac.group; car.position.y = 0.12; cg.add(car); g.add(cg); // tyres touch the 0.10 conveyor deck
    eolCars.push({ cg, car, phase: i / NS });
  }

  // ---------------- EOL floor labels
  const labels = [[501, 'EOL-01 淋雨密封 WATER TEST'], [525, 'EOL-02 底盘测功 DYNO'], [548, 'EOL-03 灯光隧道 LIGHT TUNNEL'], [574, 'EOL-04 ADAS 标定']];
  labels.forEach(([x, t]) => addFloorLabel(g, t, x, 30.2, 12.2, 1.95, '#253541', 0.9, 0, 700));
  addFloorText(g, { text: 'QUALITY CENTER  ·  质量中心', sub: 'END-OF-LINE  /  86 CHECKS  /  EVERY VEHICLE · EVERY SHIFT', x: 540, z: 46, w: 58, h: 13, color: '#3a4a56', opacity: 0.65, subColor: '#2f8f9f' });

  // ---------------- EOL workers
  const workers = [];
  const addW = (x, z, tx, tz, pose, suit, helmet) => {
    const w = createWorker({ pose, suit, helmet }); w.position.set(x, 0.08, z); w.rotation.y = Math.atan2(-(tz - z), tx - x); g.add(w); workers.push({ w, phase: x * 0.3 });
  };
  addW(496.5, 29.1, 501, 24, 'tablet', 0x2e65ad, 0xf2b90f);
  addW(521.8, 29.0, 525, 24, 'tablet', 0x2e65ad, 0xffffff);
  addW(546.0, 29.0, 548, 24, 'inspect', 0x2e65ad, 0xf2b90f);
  addW(577.8, 29.3, 574, 24, 'tablet', 0x2e65ad, 0xffffff);
  addW(569.2, 29.4, 574, 24, 'tablet', 0x2e65ad, 0xf2b90f);

  // ============================================================ PROVING GROUND (exterior test track)
  const track = buildProvingGround(ctx, g);
  // wet-braking mist
  if (drift) drift.addZone(512, 0.8, 191, 34, 1.0, 5.2, { count: 34, color: [0.78, 0.92, 1.0], alpha: 0.42, drift: 0.5 });

  b.flush(); bns.flush();

  // ---------------------------------------------------------------- LIVE PRODUCTION: spinning dyno rollers, tunnel scanners, walking QC engineers
  const dynoRollers = [];
  {
    const rg = new THREE.CylinderGeometry(0.22, 0.22, 3.28, 20); rg.rotateX(Math.PI / 2);
    const stripeG = new THREE.BoxGeometry(0.11, 0.04, 0.5);
    for (const dx of [-2.2, -0.76, 0.76, 2.2]) {
      const m = new THREE.Mesh(rg, mats.chrome); m.position.set(525 + dx, -0.11, 20); g.add(m);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const st = new THREE.Mesh(stripeG, mats.machineBlue);
        st.position.set(Math.cos(a) * 0.219, Math.sin(a) * 0.219, k % 2 ? 1.35 : -1.35);
        st.rotation.z = a + Math.PI / 2; m.add(st);
      }
      dynoRollers.push({ m, k: 1 + Math.abs(dx) * 0.12, phase: dx });
    }
  }
  // real falling water droplets inside the 12-minute rain test booth
  const rainSpray = new RainSpray(ctx.scene || ctx.root.parent || ctx.root, T.dot, { x: 501, z: 20, halfX: 5.2, halfZ: 3.1, top: 4.82, floor: 0.25, count: 240, speed: 8.8, size: 0.17, color: 0x4e9fc8, opacity: 0.9 });
  const scanStripes = [];
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 7.4), mats.ledCyan);
    m.position.set(548, 4.28, 20); g.add(m); scanStripes.push({ m, phase: i * Math.PI });
  }
  const walkers = [];
  for (let i = 0; i < 2; i++) {
    const w = createWorker({ pose: 'walk', suit: i ? 0x2e65ad : 0x245a92, helmet: i ? 0xf2b90f : 0xffffff });
    w.position.set(520, 0.08, 31.4); g.add(w);
    walkers.push({ w, phase: i * 0.5, x: 520 });
  }

  // ============================================================ UPDATE
  function update(t, dt) {
    // EOL cars
    for (const c of eolCars) {
      const ph = (((t / T_cycle + c.phase) % 1) + 1) % 1;
      const sf = ph * NS, slot = Math.floor(sf), local = sf - slot;
      let x;
      if (slot === NS - 1) {
        x = slotX[NS - 1] + smoothstep(0, MOVE, local) * 18;
        c.cg.visible = x < 586.5;
      } else {
        x = slotX[slot] + (slotX[slot + 1] - slotX[slot]) * smoothstep(0, MOVE, local);
        c.cg.visible = x > 492.5;
      }
      c.cg.position.set(x, 0, zL);
    }
    rainSpray.update(dt);
    // dyno rollers spin under the test car
    for (const r of dynoRollers) r.m.rotation.z = t * (2.4 + r.k) + r.phase;
    // sweeping optical scan lines inside the light tunnel
    for (const sc of scanStripes) {
      sc.m.position.x = 548 + Math.sin(t * 1.35 + sc.phase) * 4.1;
      sc.m.position.y = 4.28 + Math.sin(t * 2.2 + sc.phase) * 0.14;
    }
    // QC engineers walking the front inspection aisle
    for (const wk of walkers) {
      const x = 490 + frac(t / 104 + wk.phase) * 106;
      wk.x = x; wk.w.visible = x > 495 && x < 582;
      wk.w.position.set(x, 0.08, 31.4); wk.w.rotation.y = 0;
      animateWorker(wk.w, t, wk.phase * 6);
    }
    for (const w of workers) animateWorker(w.w, t, w.phase);
    track.update(t, dt);
  }
  ctx.updatables.push(update);

  motion(ctx, 'quality', 'eol_line_cycle_phase', () => frac((ctx.simT || 0) / T_cycle + eolCars[0].phase));
  motion(ctx, 'quality', 'dyno_roller_0_angle', () => dynoRollers[0].m.rotation.z);
  motion(ctx, 'quality', 'light_tunnel_scan_x', () => scanStripes[0].m.position.x);
  motion(ctx, 'quality', 'qc_walker_0_x', () => walkers[0].x);
  motion(ctx, 'quality', 'rain_test_droplet_y', () => rainSpray.dropY());
  motion(ctx, 'quality', 'outer_track_car_0_x', () => track.outerCars[0].car.position.x);
  motion(ctx, 'quality', 'inner_track_car_0_x', () => track.innerCars[0].car.position.x);
  motion(ctx, 'quality', 'skidpad_car_x', () => track.skidCar.position.x);

  return { key: 'quality', group: g, shell, update };
}

// =============================================================================
// PROVING GROUND — high-speed oval, handling course, wet braking, skid pad
// =============================================================================
function buildProvingGround(ctx, g) {
  const { mats, T } = ctx;
  const rng = { v: 991 }; const rnd = () => { rng.v = (rng.v * 16807) % 2147483647; return rng.v / 2147483647; };
  const trackG = new THREE.Group(); trackG.name = 'ProvingGround'; g.add(trackG);

  // ---- outer high-speed oval centerline
  const ovalPts = [
    [298, 202], [303, 174], [326, 156], [372, 147], [450, 144], [560, 144], [640, 146], [688, 152], [714, 170], [723, 200],
    [724, 236], [721, 272], [711, 302], [688, 322], [646, 331], [560, 335], [460, 335], [378, 331], [330, 317], [304, 294], [296, 262], [296, 230],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const oval = new THREE.CatmullRomCurve3(ovalPts, true, 'centripetal', 0.5);

  // ---- inner handling course
  const innerPts = [
    [398, 236], [420, 208], [466, 193], [520, 187], [578, 192], [622, 205], [648, 226], [650, 252], [630, 272], [590, 284],
    [538, 288], [488, 283], [446, 270], [414, 254],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const inner = new THREE.CatmullRomCurve3(innerPts, true, 'centripetal', 0.5);

  const trackMat = new THREE.MeshStandardMaterial({ map: T.asphalt.clone(), roughness: 0.86, metalness: 0.04, color: 0xffffff });
  trackMat.map.needsUpdate = true; trackMat.map.repeat.set(1, 1);
  const makeRibbon = (curve, width, segs, y, mat, uvScale = 0.25) => {
    const geo = ribbonGeometry(curve, width, segs, y, 0);
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = false; m.frustumCulled = true; trackG.add(m); return m;
  };
  makeRibbon(oval, 15, 340, 0.088, trackMat);
  makeRibbon(inner, 7.6, 200, 0.095, trackMat);
  // skid pad disc
  {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(13.5, 56), new THREE.MeshStandardMaterial({ color: 0x4c535b, roughness: 0.88, metalness: 0.03 }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(552, 0.1, 242); disc.receiveShadow = true; trackG.add(disc);
    const lineMat = mats.markWhite;
    for (const r of [8.2, 8.34, 11.2, 13.2]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.11, r + 0.11, 64), lineMat);
      ring.rotation.x = -Math.PI / 2; ring.position.set(552, 0.115, 242); trackG.add(ring);
    }
  }
  // markings: edge lines, dashed centers
  const lineMat = mats.markWhite;
  for (const off of [-6.85, 6.85]) { const m = new THREE.Mesh(ribbonGeometry(oval, 0.24, 340, 0.105, off), lineMat); m.receiveShadow = false; trackG.add(m); }
  for (const off of [-3.25, 3.25]) { const m = new THREE.Mesh(ribbonGeometry(inner, 0.18, 200, 0.108, off), lineMat); m.receiveShadow = false; trackG.add(m); }
  const mergeDashed = (curve, width, dash, gap, segs, y) => {
    const list = dashedLineGeometries(curve, width, dash, gap, segs, y, 0).map(geo => {
      // geometry is indexed with uv; clean to nonindexed for merge
      const ng = geo.index ? geo.toNonIndexed() : geo; ng.deleteAttribute('uv'); return ng;
    });
    const merged = mergeGeometries(list, false); merged.computeVertexNormals();
    return merged;
  };
  const dashOval = new THREE.Mesh(mergeDashed(oval, 0.24, 3.6, 5.2, 340, 0.108), lineMat); trackG.add(dashOval);
  const dashInner = new THREE.Mesh(mergeDashed(inner, 0.2, 2.2, 3.4, 200, 0.11), lineMat); trackG.add(dashInner);

  // curbs on turns (vertex-colored red/white strips)
  const addCurbs = (curve, halfW, center, segs, width = 0.85) => {
    const pos = [], col = [], nor = [];
    const red = new THREE.Color(0xd53b2d), white = new THREE.Color(0xf2f2ec);
    const N = segs;
    const get = (i) => {
      const t = ((i % N) + N) % N / N;
      const p = curve.getPointAt(Math.min(t, 0.99999));
      const tan = curve.getTangentAt(Math.min(t, 0.99999));
      return { p, tan, t };
    };
    for (let i = 0; i < N; i++) {
      const a = get(i - 1), b = get(i), c = get(i + 1);
      const ang = Math.abs(b.tan.x * c.tan.z - b.tan.z * c.tan.x); // curvature proxy
      if (ang < 0.018) continue;
      const nx = -b.tan.z, nz = b.tan.x, nl = Math.hypot(nx, nz) || 1;
      const ux = nx / nl, uz = nz / nl;
      // choose outer side (away from center)
      const dot = (b.p.x - center.x) * ux + (b.p.z - center.z) * uz;
      const sgn = dot >= 0 ? 1 : -1;
      const offA = sgn * (halfW + width * 0.5);
      const na = { x: -a.tan.z, z: a.tan.x }, nc = { x: -c.tan.z, z: c.tan.x };
      const la = Math.hypot(na.x, na.z) || 1, lc = Math.hypot(nc.x, nc.z) || 1;
      const p0 = [a.p.x + na.x / la * sgn * (halfW + width), a.p.z + na.z / la * sgn * (halfW + width)];
      const p1 = [b.p.x + ux * sgn * (halfW + width), b.p.z + uz * sgn * (halfW + width)];
      const p2 = [a.p.x + na.x / la * sgn * halfW, a.p.z + na.z / la * sgn * halfW];
      const p3 = [b.p.x + ux * sgn * halfW, b.p.z + uz * sgn * halfW];
      const cc = Math.floor(i / 4) % 2 === 0 ? red : white;
      const y = 0.125;
      const push = (x, z) => { pos.push(x, y, z); nor.push(0, 1, 0); col.push(cc.r, cc.g, cc.b); };
      // two triangles: p0,p1,p2 and p2,p1,p3  (CCW from above)
      push(p0[0], p0[1]); push(p2[0], p2[1]); push(p1[0], p1[1]);
      push(p2[0], p2[1]); push(p3[0], p3[1]); push(p1[0], p1[1]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; trackG.add(mesh);
  };
  addCurbs(oval, 7.5, new THREE.Vector3(510, 0, 240), 340, 0.95);
  addCurbs(inner, 3.8, new THREE.Vector3(524, 0, 238), 200, 0.7);

  // wet braking strip (on top straight of the handling loop)
  {
    const wm = new THREE.MeshStandardMaterial({ color: 0x1f4f68, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.4 });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(42, 6.6), wm);
    strip.rotation.x = -Math.PI / 2; strip.rotation.z = -0.04; strip.position.set(500, 0.097, 190.2); trackG.add(strip);
    for (const dz of [-2.6, 2.6]) bnsStrip(trackG, mats, 42, 0.12, dz, 500, 0.2, 190.2, -0.04);
  }
  // cobblestone / rough road section on bottom straight of handling loop (around x=545..585, z~288)
  {
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(24, 6.4), new THREE.MeshStandardMaterial({ color: 0x6a6a66, roughness: 0.96 }));
    patch.rotation.x = -Math.PI / 2; patch.position.set(566, 0.113, 287.2); trackG.add(patch);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 22; c++) {
      const isBump = (r + c) % 2 === 0;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06 + (isBump ? 0.05 : 0), 0.84), isBump ? mats.concreteDark : mats.concrete);
      box.position.set(555.5 + c * 1.02, 0.065, 284.5 + r * 1.05); box.receiveShadow = true; trackG.add(box);
    }
  }
  // cones around skid pad & slalom line
  const conePos = [];
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; conePos.push([552 + Math.cos(a) * 13.9, 242 + Math.sin(a) * 13.9]); }
  for (let k = 0; k < 7; k++) conePos.push([424 + k * 3.4, 300 + (k % 2 ? 2.6 : -2.6)]);
  const coneGeo = new THREE.ConeGeometry(0.26, 0.72, 10);
  const cones = new THREE.InstancedMesh(coneGeo, new THREE.MeshStandardMaterial({ color: 0xff6a1f, roughness: 0.5 }), conePos.length);
  const dummy = new THREE.Object3D();
  conePos.forEach(([x, z], i) => {
    dummy.position.set(x, 0.42, z); dummy.updateMatrix(); cones.setMatrixAt(i, dummy.matrix);
  });
  cones.instanceMatrix.needsUpdate = true; cones.castShadow = true; cones.computeBoundingSphere(); trackG.add(cones);
  // base ring for cones
  const coneBase = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 0.06, 0.56), mats.black, conePos.length);
  conePos.forEach(([x, z], i) => { dummy.position.set(x, 0.11, z); dummy.updateMatrix(); coneBase.setMatrixAt(i, dummy.matrix); });
  coneBase.instanceMatrix.needsUpdate = true; coneBase.computeBoundingSphere(); trackG.add(coneBase);

  // ============================================================ TRACK STRUCTURES (batch)
  const b = new StaticBatch(trackG, mats);
  // start / finish gantry (x=430 on top straight z≈145)
  {
    const gx = 430, zA = 135.2, zB = 155.0, H = 10.2;
    for (const zz of [zA, zB]) {
      b.boxAt(1.0, H, 1.0, 'steelBlue', gx, H / 2 + 0.08, zz);
      b.boxAt(1.8, 0.5, 1.8, 'concreteDark', gx, 0.3, zz);
      b.boxAt(1.1, 0.8, 1.1, 'stripeOrange', gx, 2.2, zz);
      b.boxAt(0.86, 0.3, 0.86, 'stripeOrange', gx, H + 0.35, zz);
    }
    b.boxAt(1.2, 1.0, zB - zA + 1.2, 'steelBlue', gx, H + 0.1, (zA + zB) / 2);
    b.boxAt(1.26, 0.2, zB - zA + 1.2, 'stripeOrange', gx, H + 0.68, (zA + zB) / 2);
    // truss diagonals along z
    for (let k = 0; k < 8; k++) {
      const z0 = zA + 1 + k * 2.45;
      b.boxAt(0.5, 0.3, 1.3, 'steelDark', gx, H + 0.45, z0 + 0.6, -0.55, 0, 0, true, false);
    }
    // start light pod facing south (+z): 2 red + 2 green lamps
    b.boxAt(1.7, 0.56, 0.24, 'graphite', gx, H - 0.35, zB + 0.52);
    b.boxAt(1.1, 0.12, 0.08, 'white', gx, H - 0.12, zB + 0.66);
    for (let k = 0; k < 4; k++) {
      b.cylAt(0.14, 0.14, 0.07, 12, k < 2 ? 'ledRed' : 'ledGreen', gx - 0.54 + k * 0.36, H - 0.38, zB + 0.66, Math.PI / 2, 0, 0, false, false);
    }
  }
  // big south-facing proving ground sign on masts
  {
    const sx = 430, sz = 160.4, y = 7.6;
    for (const dx of [-15, 15]) {
      b.boxAt(0.6, 9.4, 0.6, 'steelBlue', sx + dx, 4.78, sz);
      b.boxAt(1.2, 0.4, 1.2, 'concreteDark', sx + dx, 0.24, sz);
    }
    b.boxAt(34, 4.0, 0.7, 'wallTrim', sx, y, sz);
    b.boxAt(34.4, 0.28, 0.8, 'stripeOrange', sx, y + 2.14, sz);
    const sign = makeSignPlane({ w: 32.4, h: 3.4, bg: 'rgba(0,0,0,0)', lines: [
      { text: 'AETHER PROVING GROUND', size: 0.44, color: '#ffffff', weight: 800, align: 'center', gap: 0.05 },
      { text: '综合试车场  ·  1.8 km  ·  HIGH-SPEED OVAL 160 km/h  ·  8 种附着路面', size: 0.14, color: '#ff9258', weight: 600, align: 'center', font: FONT_CN },
    ] });
    sign.position.set(sx, y + 0.02, sz + 0.38); trackG.add(sign);
  }
  // race control tower (infield NW)
  {
    const tx = 350, tz = 178;
    b.boxAt(12, 0.5, 15, 'concreteLight', tx, 0.3, tz);
    b.boxAt(10, 4.4, 13, 'white', tx, 2.6, tz);
    b.boxAt(10.3, 0.45, 13.3, 'stripeOrange', tx, 4.8, tz);
    b.boxAt(9.4, 2.9, 12.4, 'glassBlueOpaque', tx, 6.45, tz);
    b.boxAt(10.6, 0.36, 13.6, 'white', tx, 8.06, tz);
    b.boxAt(10.8, 0.2, 13.8, 'stripeCyan', tx, 8.3, tz);
    for (let k = -1; k <= 1; k++) b.boxAt(0.22, 2.9, 0.22, 'graphite', tx + k * 4.6, 6.45, tz + 6.22);
    for (const zz of [-5.2, -2.6, 0, 2.6, 5.2]) { b.boxAt(0.18, 2.9, 0.18, 'graphite', tx + 4.72, 6.45, tz + zz); b.boxAt(0.18, 2.9, 0.18, 'graphite', tx - 4.72, 6.45, tz + zz); }
    // timing screen on south face
    const screen = makeBoard({ w: 8.2, h: 2.4, title: 'PROVING GROUND CONTROL', sub: 'LIVE TIMING', accent: '#37d5e6', rows: [
      { label: '在试车辆', value: '9 辆' }, { label: '最高车速', value: '146 km/h' }, { label: '湿滑 μ', value: '0.31' },
    ] });
    screen.position.set(tx, 8.9, tz + 6.85); trackG.add(screen);
    for (const sx of [-3.4, 3.4]) b.boxAt(0.12, 1.2, 0.12, 'steelDark', tx + sx, 7.55, tz + 6.8, 0, 0, 0, false, false);
    // antenna mast + flagpole
    b.cylAt(0.1, 0.16, 6.5, 8, 'steelLight', tx - 3.5, 11.0, tz - 4.0);
    b.boxAt(1.2, 0.16, 0.16, 'steelDark', tx - 3.5, 13.4, tz - 4.0);
    b.cylAt(0.07, 0.1, 9.5, 8, 'steelLight', tx + 8.5, 4.85, tz + 6.5);
    b.boxAt(3.0, 1.8, 0.06, 'flagOrange', tx + 10.0, 8.8, tz + 6.5);
    // hazard roof railing
    for (let k = 0; k <= 4; k++) { b.boxAt(0.08, 0.9, 0.08, 'safetyYellow', tx - 5 + k * 2.5, 8.75, tz + 6.7, 0, 0, 0, false, false); }
    b.boxAt(10.2, 0.08, 0.08, 'safetyYellow', tx, 9.18, tz + 6.7, 0, 0, 0, false, false);
  }
  // tyre barriers (stacks) at infield corners
  for (const [tx, tz] of [[376, 186], [380, 298], [470, 168], [600, 168], [670, 298], [688, 186], [530, 312], [420, 312]]) {
    for (let k = 0; k < 3; k++) b.cylAt(0.55, 0.55, 0.36, 14, 'rubber', tx, 0.2 + k * 0.34, tz);
    b.cylAt(0.57, 0.57, 0.2, 14, 'red', tx, 0.2 + 2 * 0.34, tz, 0, 0, 0, true, false);
  }
  // few light masts around handling area
  for (const [mx, mz] of [[388, 208], [392, 280], [660, 208], [660, 280], [478, 176], [616, 314]]) {
    b.cylAt(0.12, 0.18, 11, 8, 'steelLight', mx, 5.55, mz);
    b.boxAt(2.2, 0.24, 0.7, 'steelDark', mx, 11.1, mz);
    b.boxAt(1.9, 0.08, 0.5, 'lampCool', mx, 10.95, mz, 0, 0, 0, false, false);
  }
  b.flush();

  // floor labels (decal planes at y=0.13)
  const decal = (text, sub, x, z, w, h, color = '#ffffff', opacity = 0.85, rot = 0) => {
    addFloorText(trackG, { text, sub, x, z, w, h, color, opacity, rot, y: 0.135 });
  };
  decal('HIGH-SPEED OVAL  ·  高速环道', 'DESIGN SPEED 160 km/h  /  0.8 g LATERAL  /  1.1 km', 520, 316, 74, 9.2, '#ffffff', 0.85);
  decal('HANDLING & BRAKING COURSE', 'WET BRAKING  /  LOW-μ  /  COBBLESTONE  /  SLALOM  /  SKID PAD', 528, 304, 62, 8.2, '#ffffff', 0.78);
  addFloorLabel(trackG, 'WET BRAKING  ·  湿滑制动路  μ ≈ 0.3', 500, 186.2, 30, 2.8, '#bfe6ff', 0.95, 0, 800, 0.13);
  addFloorLabel(trackG, 'SKID PAD', 552, 228.8, 14, 2.6, '#ffffff', 0.9, 0, 800, 0.13);
  addFloorLabel(trackG, 'COBBLESTONE · 比利时路', 566, 292.0, 20, 2.3, '#ffffff', 0.9, 0, 700, 0.13);

  // ============================================================ MOVING TEST VEHICLES
  const outerColors = [0xb4202c, 0xe9eaec, 0x17386b, 0x3d4650, 0x1f5a4a, 0xaeb6bd];
  const outerCars = [];
  for (let i = 0; i < 6; i++) {
    // high-speed oval uses the lightweight lofted E7 body (≈2.9k tris / 7 draws) — background fleet LOD
    const car = createCar({ variant: 'full', color: outerColors[i], cast: false }); car.userData.keepInOverviewLod = true; trackG.add(car);
    outerCars.push({ car, phase: i / 6 + 0.02 * i, lap: 62 + i * 1.1 });
  }
  const innerCars = [];
  for (let i = 0; i < 2; i++) {
    const car = createCar({ variant: 'full', color: i ? 0xaeb6bd : 0xe9eaec, cast: false }); car.userData.keepInOverviewLod = true; trackG.add(car);
    innerCars.push({ car, phase: i * 0.5, lap: 36 + i * 2 });
  }
  const skidCar = createCar({ variant: 'full', color: 0xff6426, cast: false }); skidCar.userData.keepInOverviewLod = true; trackG.add(skidCar);

  const tmp = new THREE.Vector3();
  function placeOnCurve(curve, obj, p, y = 0.09) {
    const pt = curve.getPointAt(p, tmp), tan = curve.getTangentAt(p);
    obj.position.set(pt.x, y, pt.z);
    obj.rotation.y = Math.atan2(-tan.z, tan.x);
  }
  function update(t) {
    // tyres ride on the real ribbon surfaces: oval 0.088, handling course 0.095, skid pad 0.10
    for (const c of outerCars) placeOnCurve(oval, c.car, frac(t / c.lap + c.phase), 0.090);
    for (const c of innerCars) {
      const pp = frac(t / c.lap + c.phase);
      placeOnCurve(inner, c.car, pp, 0.098);
      const pt = inner.getPointAt(pp, tmp);
      if (pt.x > 553 && pt.x < 580 && pt.z > 283.8 && pt.z < 290.6) c.car.position.y = 0.120 + 0.008 * Math.abs(Math.sin(t * 26 + c.phase * 10)); // rides over the cobblestone bumps (top 0.12)
    }
    // skid pad circling (radius 8.2 at 552,242)
    const a = t * 0.48;
    const r = 8.2;
    const x = 552 + Math.cos(a) * r, z = 242 + Math.sin(a) * r;
    skidCar.position.set(x, 0.103, z);
    skidCar.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
  }
  update(0);
  return { update, oval, inner, outerCars, innerCars, skidCar };
}

// tiny helper to draw wet-strip blue edge lines without touching the shared batches
const wetBatch = { done: false };
function bnsStrip(parent, mats, len, w, dz, cx, d, cz, rot) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, w), mats.stripeCyan);
    m.position.set(0, 0, s * dz); g.add(m);
  }
  g.position.set(cx, 0.128, cz); g.rotation.y = rot; parent.add(g);
}
