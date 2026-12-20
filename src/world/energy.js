import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { StaticBatch } from '../core/batch.js';
import { createShopShell, addSolarArray } from './shell.js';
import { createWorker, animateWorker } from './people.js';
import { makeBoard, makeSignPlane, addFloorText, addFloorLabel, FONT_CN, FONT_DISPLAY } from '../core/helpers.js';
import { makeRng, frac } from '../core/rng.js';
import { motion } from '../core/motion.js';

export function buildEnergy(ctx) {
  const { root, mats, T } = ctx;
  const zone = { key: 'energy', x0: -560, x1: -398, z0: -246, z1: -126, h: 16 };
  const g = new THREE.Group(); g.name = 'EnergyCenter'; root.add(g);
  const rng = makeRng(5566);
  const shell = createShopShell({
    parent: g, mats, T, zone, index: '08', name: '能源中心', en: 'ENERGY & SUSTAINABILITY', accentMat: 'stripeGreen', lowerMat: 'wallLowerWarm',
    roofSolarBands: [{ x0: -552, x1: -406, z0: -238, z1: -134 }],
    doorsSouth: [-452, -534],
    roofExtras: ({ roofBatch: rb, cx, cz, W, D, h }) => {
      rb.boxAt(W * 0.46, 0.8, 3.2, 'roofDark', cx, h + 0.84, cz - 18);
      rb.boxAt(W * 0.36, 0.14, 2.0, 'windowCool', cx, h + 1.18, cz - 18);
    },
  });
  // concrete yard floor
  {
    const geo = new THREE.PlaneGeometry(162, 120);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 162 / 12, uv.getY(i) * 120 / 12);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: T.concrete.clone(), roughness: 0.78, metalness: 0.05, color: 0xc2c6c5 });
    mat.map.needsUpdate = true;
    const floor = new THREE.Mesh(geo, mat); floor.position.set(-479, 0.06, -186); floor.receiveShadow = true; g.add(floor);
  }
  const b = new StaticBatch(g, mats);
  const bns = new StaticBatch(g, mats);

  // ============================================================ 1) COOLING TOWER BLOCK (4 cells, 2×2)
  const fanGroups = [];
  const towerCenters = [[-542, -231], [-522, -231], [-542, -211], [-522, -211]];
  for (const [tx, tz] of towerCenters) {
    b.boxAt(18.4, 0.5, 18.4, 'concreteDark', tx, 0.3, tz);
    b.add(new RoundedBoxGeometry(17.6, 4.8, 17.6, 2, 0.25), 'coolingTower', tx, 3.1, tz);
    // louver bands on south + east + west faces
    for (let k = 0; k < 5; k++) {
      b.boxAt(15.8, 0.22, 0.12, 'graphite', tx, 1.55 + k * 0.62, tz + 8.86, 0, 0, 0, true, false);
      b.boxAt(0.12, 0.22, 15.8, 'graphite', tx + 8.86, 1.55 + k * 0.62, tz, 0, 0, 0, true, false);
    }
    b.boxAt(18.0, 0.34, 18.0, 'stripeGreen', tx, 5.3, tz, 0, 0, 0, true, false);
    // fan stack
    b.cylAt(5.7, 6.1, 1.25, 26, 'machineGrey', tx, 6.12, tz);
    b.cylAt(5.1, 5.1, 0.18, 26, 'graphite', tx, 6.79, tz);
    // service ladder
    for (let k = 0; k < 8; k++) b.boxAt(0.5, 0.12, 0.12, 'steelDark', tx + 8.4, 0.8 + k * 0.6, tz - 6.5 - 8.1 + 0.1, 0, 0, 0, false, false);
    // fan group (blades spin)
    const fg = new THREE.Group(); fg.position.set(tx, 6.9, tz); g.add(fg);
    const fb = new StaticBatch(fg, mats);
    fb.cylAt(0.64, 0.72, 0.45, 16, 'steelDark', 0, 0.22, 0);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      fb.boxAt(0.28, 0.06, 4.5, 'steelLight', Math.sin(a) * 2.55, 0.24, Math.cos(a) * 2.55, 0, a, 0.28, true, false);
    }
    fb.flush(); fanGroups.push({ fg, speed: 3.4 + rng() * 0.7, dir: rng() > 0.5 ? 1 : -1 });
  }
  // cooling water pipes towers -> chillers
  for (const px of [-548, -532, -518]) {
    b.pipe(px, 0.65, -200, px, 0.65, -194.5, 0.36, 10, 'bluePipe');
    b.pipe(px, 0.65, -195.2, px, 3.2, -190, 0.36, 10, 'bluePipe');
  }
  for (let k = 0; k < 6; k++) { b.boxAt(0.3, 0.9, 0.3, 'steelDark', -546 + k * 5.2, 0.5, -197.5, 37 - 37, 0, 0, false, false); }

  // ============================================================ 2) CHILLER PLANT (3 × centrifugal chillers)
  const chillerX = [-543, -525.5, -508];
  chillerX.forEach((cx, i) => {
    const cz = -177;
    b.boxAt(12.4, 0.45, 7.2, 'concreteDark', cx, 0.28, cz);
    b.add(new RoundedBoxGeometry(11.2, 3.1, 6.0, 2, 0.25), i === 0 ? 'machineBlue' : i === 1 ? 'machineBlue' : 'machineTeal', cx, 2.05, cz);
    b.add(new RoundedBoxGeometry(9.2, 2.2, 5.4, 2, 0.2), 'white', cx - 0.2, 2.15, cz);
    b.boxAt(9.4, 0.28, 5.6, 'stripeBlue', cx - 0.2, 3.36, cz, 0, 0, 0, true, false);
    b.cylAt(0.95, 0.95, 4.2, 18, 'machineGrey', cx - 2.0, 4.25, cz, 0, 0, Math.PI / 2);
    b.cylAt(0.9, 0.9, 2.8, 18, 'machineDark', cx + 2.1, 4.15, cz, 0, 0, Math.PI / 2);
    b.boxAt(1.3, 0.95, 0.12, 'screenCyan', cx + 3.9, 2.55, cz + 2.78, 0, 0, 0, false, false);
    b.boxAt(0.55, 0.28, 0.08, 'ledGreen', cx + 4.3, 2.0, cz + 2.8, 0, 0, 0, false, false);
    // evaporator/condenser barrels
    b.cylAt(0.72, 0.72, 8.6, 18, 'machineBlue', cx, 1.15, cz + 3.35, 0, 0, Math.PI / 2);
    b.cylAt(0.72, 0.72, 8.6, 18, 'machineTeal', cx, 1.15, cz - 3.35, 0, 0, Math.PI / 2);
    // water pipes (top header)
    b.pipe(cx, 1.15, cz + 3.35, cx, 5.4, cz + 3.35, 0.3, 10, 'cyanPipe');
    b.pipe(cx, 1.15, cz - 3.35, cx, 5.4, cz - 3.35, 0.3, 10, 'bluePipe');
  });
  // chilled/condenser water header racks aligned with chiller barrels
  for (const [pz, mat] of [[-173.0, 'cyanPipe'], [-174.3, 'stripeCyan'], [-179.8, 'bluePipe'], [-181.0, 'bluePipe']]) {
    b.pipe(-556, 5.4, pz, -500, 5.4, pz, 0.3, 10, mat, false, false);
  }
  for (const px of [-556, -523, -500]) {
    b.boxAt(0.3, 5.2, 0.3, 'steelDark', px, 2.7, -171.6, 0, 0, 0, false, false);
    b.boxAt(0.3, 5.2, 0.3, 'steelDark', px, 2.7, -182.4, 0, 0, 0, false, false);
    b.boxAt(0.3, 0.24, 11.4, 'steelDark', px, 5.05, -177.0, 0, 0, 0, false, false);
  }
  // chiller label board
  {
    const board = makeBoard({ w: 8.4, h: 2.1, title: '制冷站  CHILLER PLANT', sub: 'WCS-01', accent: '#37d5e6', rows: [
      { label: '供水 / 回水', value: '7.1 / 11.8 °C' }, { label: '冷负荷', value: '3,140 RT' }, { label: '综合 COP', value: '6.42', valueColor: '#3ee6a6' },
    ] });
    board.position.set(-527, 7.6, -171.6); g.add(board);
    for (const sx of [-3.4, 3.4]) b.boxAt(0.14, 1.8, 0.14, 'steelDark', -527 + sx, 6.0, -171.8, 0, 0, 0, false, false);
  }

  // ============================================================ 3) 110kV SUBSTATION
  const subX = -535;
  // 2 transformers
  for (const [tx, tz] of [[-545.5, -144.5], [-537.2, -139.2]]) {
    b.boxAt(6.2, 0.5, 5.0, 'concreteDark', tx, 0.3, tz);
    b.add(new RoundedBoxGeometry(5.2, 3.5, 3.8, 2, 0.18), 'machineGrey', tx, 2.45, tz);
    for (let k = -3; k <= 3; k++) b.boxAt(0.14, 2.6, 3.9, 'steelDark', tx + k * 0.58, 2.45, tz + 0.02, 0, 0, 0, true, false);
    b.boxAt(5.3, 0.2, 3.9, 'stripeOrange', tx, 4.26, tz, 0, 0, 0, true, false);
    for (const dx of [-1.6, 0, 1.6]) {
      b.cylAt(0.2, 0.3, 1.5, 10, 'white', tx + dx, 4.95, tz - 1.0);
      for (let k = 0; k < 4; k++) b.cylAt(0.34, 0.34, 0.13, 12, 'machineGrey', tx + dx, 4.5 + k * 0.28, tz - 1.0, 0, 0, 0, false, false);
    }
  }
  // 110kV gantry (lattice portal) along z=-149.5..? at west strip
  {
    const gx = -551.0, gz0 = -157, gz1 = -131;
    for (const gz of [gz0, gz1]) {
      for (const dx of [-1.2, 1.2]) b.boxAt(0.26, 10.6, 0.26, 'steelBlue', gx + dx + 2.2, 5.55, gz);
      for (let y = 1.2; y < 10; y += 1.6) {
        b.beam(gx + 1.0, y, gz, gx + 3.4, y + 1.6, gz, 0.14, 0.14, 'steelBlue', false, false);
        b.beam(gx + 3.4, y, gz, gx + 1.0, y + 1.6, gz, 0.14, 0.14, 'steelBlue', false, false);
      }
      b.boxAt(2.9, 0.22, 0.22, 'steelBlue', gx + 2.2, 10.45, gz);
    }
    for (const y of [8.4, 10.45]) {
      b.boxAt(0.24, 0.28, gz1 - gz0 + 1.2, 'steelBlue', gx + 1.0, y, (gz0 + gz1) / 2);
      b.boxAt(0.24, 0.28, gz1 - gz0 + 1.2, 'steelBlue', gx + 3.4, y, (gz0 + gz1) / 2);
    }
    // cables / surge arresters
    for (const cz of [-152, -145, -138]) {
      b.cylAt(0.16, 0.22, 1.9, 10, 'white', gx + 2.2, 9.4, cz);
      for (let k = 0; k < 4; k++) b.cylAt(0.28, 0.28, 0.13, 10, 'machineGrey', gx + 2.2, 8.75 + k * 0.4, cz, 0, 0, 0, false, false);
      b.pipe(gx + 2.2, 8.45, cz, gx + 2.2, 6.5, cz, 0.045, 6, 'steelDark', false, false);
    }
    // switchgear cabinets row along south wall
    for (let k = 0; k < 6; k++) {
      const cx = -549.5 + k * 2.0;
      b.boxAt(1.72, 2.3, 1.2, 'white', cx, 1.25, -131.0);
      b.boxAt(1.76, 0.16, 1.24, 'graphite', cx, 2.46, -131.0);
      b.boxAt(0.7, 0.36, 0.06, k % 2 ? 'screenCyan' : 'ledGreen', cx - 0.2, 1.86, -130.37, 0, 0, 0, false, false);
      b.boxAt(0.14, 0.14, 0.05, k % 3 === 0 ? 'ledRed' : 'ledAmber', cx + 0.55, 1.9, -130.37, 0, 0, 0, false, false);
    }
  }

  // ============================================================ 4) COMPRESSED AIR STATION
  {
    const zc = -235;
    for (let k = 5; k < 8; k++) { /* spacing check only */ }
    for (let k = 6; k <= 8; k++) { /* noop */ }
    for (const cx of [-492, -484.5, -477]) {
      b.boxAt(6.2, 0.42, 3.6, 'concreteDark', cx, 0.27, zc);
      b.add(new RoundedBoxGeometry(5.2, 2.2, 2.8, 2, 0.2), 'white', cx, 1.6, zc);
      b.add(new RoundedBoxGeometry(4.8, 1.9, 2.4, 2, 0.15), 'machineBlue', cx, 1.6, zc);
      b.boxAt(4.9, 0.2, 2.5, 'stripeBlue', cx, 2.68, zc, 0, 0, 0, true, false);
      b.cylAt(0.52, 0.52, 1.9, 16, 'machineGrey', cx - 1.1, 3.3, zc, 0, 0, Math.PI / 2);
      b.boxAt(1.05, 0.74, 0.1, 'screenCyan', cx + 1.85, 1.78, zc + 1.45, 0, 0, 0, false, false);
      b.boxAt(0.5, 0.24, 0.07, 'ledGreen', cx + 1.95, 1.25, zc + 1.46, 0, 0, 0, false, false);
      b.pipe(cx, 3.3, zc, cx, 3.3, zc + 6.2, 0.22, 8, 'silverPipe');
    }
    // refrigerated dryers
    for (const dx of [-468.5, -462.8]) {
      b.boxAt(4.4, 2.3, 3.0, 'machineGrey', dx, 1.45, zc);
      b.boxAt(4.5, 0.22, 3.1, 'stripeBlue', dx, 2.68, zc, 0, 0, 0, true, false);
      b.boxAt(1.0, 0.62, 0.1, 'screenCyan', dx, 1.75, zc + 1.53, 0, 0, 0, false, false);
    }
    // air receivers (2 vertical tanks)
    for (const tz of [-230.5, -221.5]) {
      const tx = -453.8;
      b.cylAt(1.35, 1.35, 6.2, 20, 'machineBlue', tx, 3.25, tz);
      b.cylAt(1.36, 1.36, 0.34, 20, 'stripeBlue', tx, 4.65, tz, 0, 0, 0, true, false);
      b.sphereAt(1.35, 'machineBlue', tx, 6.35, tz, 1, 0.62, 1, 20, 10);
      b.cylAt(0.56, 0.66, 0.32, 14, 'machineBlue', tx, 0.3, tz);
      b.cylAt(0.2, 0.2, 0.42, 12, 'white', tx, 7.3, tz);
      b.pipe(tx, 7.25, tz, tx - 4.5, 7.25, tz + 8, 0.2, 8, 'silverPipe');
    }
    // compressed air ring header
    b.pipe(-496, 4.1, -226.5, -448, 4.1, -226.5, 0.24, 8, 'silverPipe', false, false);
    b.pipe(-496, 3.3, -228.8, -496, 4.1, -226.5, 0.22, 8, 'silverPipe');
    for (let x = -492; x <= -450; x += 8) { b.boxAt(0.2, 4.2, 0.2, 'steelDark', x, 2.15, -226.5, 0, 0, 0, false, false); }
    const board = makeBoard({ w: 8.6, h: 2.1, title: '空压站  COMPRESSED AIR', sub: 'CAS-01', accent: '#53b8ff', rows: [
      { label: '主管压力', value: '0.74 MPa' }, { label: '压力露点', value: '-43 °C' }, { label: '机组负载', value: '68 %', valueColor: '#3ee6a6' },
    ] });
    board.position.set(-474, 7.0, -231.6); g.add(board);
    for (const sx of [-3.4, 3.4]) b.boxAt(0.14, 1.8, 0.14, 'steelDark', -474 + sx, 5.4, -231.8, 0, 0, 0, false, false);
  }

  // ============================================================ 5) WASTEWATER TREATMENT & REUSE
  const dsMat = mats.concreteLight.clone(); dsMat.side = THREE.DoubleSide;
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2d88a8, roughness: 0.14, metalness: 0.2, envMapIntensity: 1.1 });
  // circular clarifier at (-482, -186) r=10.1
  {
    const cx = -482, cz = -186;
    b.cylAt(10.6, 10.6, 0.28, 36, 'concreteDark', cx, 0.2, cz);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(10.1, 10.1, 1.35, 40, 1, true), dsMat);
    wall.position.set(cx, 1.01, cz); wall.castShadow = true; wall.receiveShadow = true; g.add(wall);
    // rim ring (thin band built from cylinder shell)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(10.1, 0.14, 6, 40), mats.steelBlue); rim.rotation.x = Math.PI / 2; rim.position.set(cx, 1.72, cz); g.add(rim);
    const water = new THREE.Mesh(new THREE.CircleGeometry(9.95, 40), waterMat); water.rotation.x = -Math.PI / 2; water.position.set(cx, 1.5, cz); water.receiveShadow = true; g.add(water);
    // centre column + rotating scraper bridge
    b.cylAt(0.7, 0.8, 2.1, 18, 'machineBlue', cx, 1.55, cz);
    const bridge = new THREE.Group(); bridge.position.set(cx, 1.95, cz); g.add(bridge);
    g.userData.clarifierBridge = bridge;
    const bb = new StaticBatch(bridge, mats);
    bb.boxAt(9.6, 0.24, 0.8, 'safetyYellow', 4.7, 0, 0, 0, 0, 0, true, false);
    bb.boxAt(9.6, 0.1, 0.1, 'safetyYellow', 4.7, 1.05, 0.42, 0, 0, 0, false, false);
    for (let k = 0; k < 6; k++) bb.boxAt(0.08, 1.0, 0.08, 'safetyYellow', 0.5 + k * 1.7, 0.55, 0.42, 0, 0, 0, false, false);
    bb.boxAt(9.6, 0.1, 0.1, 'safetyYellow', 4.7, 1.05, -0.42, 0, 0, 0, false, false);
    bb.boxAt(9.6, 0.36, 0.12, 'steelBlue', 4.7, -0.5, 0);
    bb.boxAt(2.0, 0.6, 1.1, 'white', 1.6, 0.5, 0);
    bb.cylAt(0.34, 0.34, 1.6, 14, 'machineBlue', 0.4, 1.05, 0);
    bb.flush();
    // inlet pipe + effluent channel
    b.pipe(cx - 1.2, 2.0, cz - 8.5, cx - 1.2, 2.0, cz - 11.5, 0.37, 10, 'machineGrey');
    b.boxAt(1.6, 0.8, 6.5, 'steelDark', cx + 5.0, 0.62, cz + 11.6);
    bns.boxAt(1.1, 0.05, 6.3, 'water', cx + 5.0, 0.86, cz + 11.6, 0, 0, 0, false, false);
    // aeration basin to the east (x -470..-450, z -201..-173)
    b.boxAt(20.4, 1.5, 28.4, 'concreteLight', -460, 0.81, -187);
    // carve basin interior look: place water surface on top of inner rim
    const ab = new THREE.Mesh(new THREE.PlaneGeometry(19.2, 27.2), waterMat); ab.rotation.x = -Math.PI / 2; ab.position.set(-460, 1.57, -187); ab.receiveShadow = true; g.add(ab);
    for (const sx of [-10.1, 10.1]) b.boxAt(0.55, 1.72, 28.4, 'concreteLight', -460 + sx, 0.92, -187);
    for (const sz of [-14.1, 14.1]) b.boxAt(20.2, 1.72, 0.55, 'concreteLight', -460, 0.92, -187 + sz);
    // foam / bubbles strips
    for (let k = 0; k < 26; k++) {
      const fx = -468 + rng() * 16, fz = -199 + rng() * 24;
      bns.boxAt(0.5 + rng() * 1.4, 0.03, 0.35 + rng() * 0.6, 'white', fx, 1.62, fz, 0, 0, 0, false, false);
    }
    // walkway bridge across aeration basin
    b.boxAt(23, 0.18, 1.5, 'safetyYellow', -460, 2.6, -187.5);
    for (let k = 0; k < 5; k++) { b.boxAt(0.1, 1.2, 0.1, 'steelDark', -468 + k * 4.2, 3.1, -186.8, 0, 0, 0, false, false); b.boxAt(0.1, 1.2, 0.1, 'steelDark', -468 + k * 4.2, 3.1, -188.2, 0, 0, 0, false, false); }
    b.boxAt(21, 0.1, 0.1, 'safetyYellow', -460, 3.7, -186.8, 0, 0, 0, false, false); b.boxAt(21, 0.1, 0.1, 'safetyYellow', -460, 3.7, -188.2, 0, 0, 0, false, false);
    // dosing tanks + RO skids on south edge of water zone
    for (const [dx, col] of [[-496.6, 'white'], [-493.2, 'machineBlue'], [-489.8, 'white']]) {
      b.cylAt(1.25, 1.25, 3.0, 18, col, dx, 1.62, -168.0);
      b.cylAt(1.28, 1.28, 0.26, 18, 'stripeGreen', dx, 2.7, -168.0, 0, 0, 0, true, false);
      b.cylAt(1.0, 1.1, 0.2, 18, 'steelDark', dx, 3.23, -168.0);
      b.pipe(dx, 3.2, -168, dx, 3.2, -174.5, 0.11, 8, 'silverPipe');
    }
    for (const rx of [-480.5, -474.5]) {
      b.boxAt(5.2, 2.2, 2.4, 'white', rx, 1.3, -168.0);
      b.boxAt(5.26, 0.22, 2.46, 'stripeGreen', rx, 2.45, -168.0, 0, 0, 0, true, false);
      for (const dx of [-1.5, -0.5, 0.5, 1.5]) b.cylAt(0.32, 0.32, 2.5, 10, 'machineBlue', rx + dx, 1.3, -166.66, Math.PI / 2, 0, 0);
      b.boxAt(1.1, 0.62, 0.1, 'screenCyan', rx + 1.85, 1.72, -166.68, 0, 0, 0, false, false);
    }
    for (const px of [-468.2, -464.4]) {
      b.boxAt(2.8, 1.1, 1.6, 'machineDark', px, 0.7, -168.2);
      b.cylAt(0.42, 0.42, 0.9, 14, 'machineBlue', px, 1.28, -168.2, 0, 0, Math.PI / 2);
    }
  }

  // ============================================================ 6) REUSE STORAGE + CONTROL ROOM (south middle)
  {
    // reclaimed water tank
    b.cylAt(4.4, 4.4, 0.4, 28, 'concreteDark', -498, 0.26, -143);
    b.cylAt(4.05, 4.05, 5.8, 28, 'white', -498, 3.34, -143);
    b.cylAt(4.1, 4.1, 0.6, 28, 'stripeGreen', -498, 5.2, -143, 0, 0, 0, true, false);
    b.sphereAt(4.05, 'white', -498, 6.24, -143, 1, 0.3, 1, 28, 10);
    b.cylAt(0.9, 1.1, 0.4, 14, 'steelDark', -498, 7.42, -143);
    for (let k = 0; k < 15; k++) { const a = k * 0.9; b.boxAt(0.14, 5.9, 0.14, 'steelDark', -498 + Math.cos(a) * 4.22, 3.34, -143 + Math.sin(a) * 4.22, 0, 0, 0, true, false); }
    // pumps
    for (const px of [-490.5, -488.0]) {
      b.boxAt(2.0, 0.9, 1.2, 'machineBlue', px, 0.62, -136.5);
      b.cylAt(0.34, 0.34, 0.9, 12, 'machineGrey', px - 0.5, 1.2, -136.5, 0, 0, Math.PI / 2);
      b.pipe(px + 0.9, 0.9, -136.5, px + 0.9, 2.4, -136.5, 0.13, 8, 'cyanPipe');
    }
    // control room (always visible, with rooftop PV)
    const x0 = -474, x1 = -452, z0 = -148, z1 = -133, H = 3.7;
    b.boxAt(x1 - x0 + 0.8, 0.32, z1 - z0 + 0.8, 'concreteLight', (x0 + x1) / 2, 0.26, (z0 + z1) / 2);
    b.boxAt(x1 - x0, H, z1 - z0, 'white', (x0 + x1) / 2, 0.4 + H / 2, (z0 + z1) / 2);
    b.boxAt(x1 - x0 + 0.9, 0.34, z1 - z0 + 0.9, 'white', (x0 + x1) / 2, 0.4 + H + 0.12, (z0 + z1) / 2);
    b.boxAt(x1 - x0 + 0.92, 0.14, z1 - z0 + 0.92, 'stripeGreen', (x0 + x1) / 2, 0.4 + H + 0.34, (z0 + z1) / 2, 0, 0, 0, true, false);
    // window band + door facing south (camera)
    b.boxAt(14, 1.35, 0.1, 'glassBlueOpaque', -465.5, 2.1, z1 + 0.04);
    for (let k = 0; k <= 5; k++) b.boxAt(0.12, 1.45, 0.16, 'graphite', -472.5 + k * 2.8, 2.1, z1 + 0.08, 0, 0, 0, true, false);
    b.boxAt(2.2, 2.4, 0.14, 'graphite', -456.5, 1.6, z1 + 0.12);
    b.boxAt(1.8, 2.05, 0.1, 'glassCarDark', -456.5, 1.65, z1 + 0.2);
    b.boxAt(2.5, 0.26, 0.3, 'stripeGreen', -456.5, 2.95, z1 + 0.2, 0, 0, 0, true, false);
    const sign = makeSignPlane({ w: 18, h: 2.1, lines: [
      { text: '能源管理中心  ENERGY CONTROL', size: 0.4, color: '#182622', weight: 800, align: 'center', font: FONT_CN, gap: 0.03 },
      { text: 'AI LOAD FORECAST  ·  PV + WIND + BESS  ·  ZERO CARBON PLANT 01', size: 0.125, color: '#2c7a62', weight: 700, align: 'center' },
    ], bg: 'rgba(0,0,0,0)', align: 'center' });
    sign.position.set(-463, 3.42, z1 + 0.21); g.add(sign);
    // PV on canopy above control room roof
    for (const px of [x0 + 0.8, x1 - 0.8]) for (const pz of [z0 + 0.8, z1 - 0.8]) b.boxAt(0.18, 1.3, 0.18, 'steelBlue', px, 4.95, pz);
    b.boxAt(x1 - x0, 0.14, 0.2, 'steelBlue', (x0 + x1) / 2, 5.55, z0 + 0.8); b.boxAt(x1 - x0, 0.14, 0.2, 'steelBlue', (x0 + x1) / 2, 5.55, z1 - 0.8);
    addSolarArray(g, T, { x0: x0 + 1.5, x1: x1 - 1.5, z0: z0 + 1.6, z1: z1 - 1.6, baseY: 5.05, panelW: 2.7, panelD: 1.55, gapX: 0.2, rowGap: 1.0, tilt: 0.3 });
  }

  // ============================================================ 7) BESS (6 × 2 MWh containers + PCS)
  {
    const cols = [-435, -424, -413], rows = [-143.2, -153.4];
    let idx = 0;
    for (const rz of rows) for (const cx of cols) {
      b.boxAt(9.4, 0.36, 3.5, 'concreteDark', cx, 0.26, rz);
      b.add(new RoundedBoxGeometry(8.8, 2.85, 3.0, 2, 0.14), 'white', cx, 1.86, rz);
      b.boxAt(8.9, 0.3, 3.06, 'stripeGreen', cx, 3.18, rz, 0, 0, 0, true, false);
      b.boxAt(8.84, 0.56, 3.04, 'graphite', cx, 0.72, rz, 0, 0, 0, true, false);
      // container doors + vents on south face
      for (const dx of [-2.2, 2.2]) {
        b.boxAt(0.08, 2.4, 0.06, 'graphite', cx + dx, 1.92, rz + 1.52, 0, 0, 0, true, false);
        b.boxAt(0.05, 0.4, 0.06, 'steel', cx + dx - 0.3, 1.9, rz + 1.53, 0, 0, 0, true, false);
      }
      for (let k = 0; k < 5; k++) b.boxAt(5.4, 0.1, 0.07, 'wallPanelGrey', cx, 1.05 + k * 0.34, rz + 1.52, 0, 0, 0, true, false);
      b.boxAt(1.0, 0.42, 0.06, 'screenCyan', cx + 2.9, 2.45, rz + 1.53, 0, 0, 0, false, false);
      b.boxAt(0.42, 0.22, 0.06, idx % 2 ? 'ledAmber' : 'ledGreen', cx + 3.0, 2.02, rz + 1.54, 0, 0, 0, false, false);
      // cooling fan units on roof rear
      b.cylAt(0.55, 0.55, 0.22, 16, 'graphite', cx - 2.6, 3.44, rz - 0.5, 0, 0, 0, true, false);
      b.cylAt(0.55, 0.55, 0.22, 16, 'graphite', cx + 0.4, 3.44, rz - 0.5, 0, 0, 0, true, false);
      // floor bay marking
      bns.boxAt(9.6, 0.026, 0.16, 'safetyYellow', cx, 0.072, rz + 2.1, 0, 0, 0, false, false);
      idx++;
    }
    // PCS inverter cabinets between rows
    for (const cx of cols) {
      for (const dx of [-2.0, 0, 2.0]) {
        b.boxAt(1.7, 2.1, 1.0, 'white', cx + dx, 1.15, -148.2);
        b.boxAt(1.74, 0.16, 1.04, 'graphite', cx + dx, 2.28, -148.2);
        b.boxAt(0.6, 0.36, 0.06, 'screenCyan', cx + dx - 0.2, 1.72, -147.66, 0, 0, 0, false, false);
        b.boxAt(0.14, 0.14, 0.05, 'ledGreen', cx + dx + 0.5, 1.72, -147.66, 0, 0, 0, false, false);
      }
    }
    const sign = makeSignPlane({ w: 16, h: 2.0, bg: 'rgba(11,18,20,0.94)', border: true, accent: '#2fbf86', lines: [
      { text: 'BESS 储能电站  ·  6 × 2 MWh', size: 0.36, color: '#ffffff', weight: 700, align: 'center', font: FONT_CN, gap: 0.05 },
      { text: '12 MW / 12 MWh LFP  ·  SOC 64%  ·  AI PEAK SHAVING', size: 0.13, color: '#5fe0ac', weight: 700, align: 'center' },
    ] });
    sign.position.set(-424, 5.4, -137.8); g.add(sign);
    for (const sx of [-6.5, 6.5]) b.boxAt(0.14, 2.6, 0.14, 'steelDark', -424 + sx, 3.6, -138.0, 0, 0, 0, false, false);
  }

  // floor labels
  addFloorLabel(g, 'COOLING TOWER  冷却塔', -532, -198.0, 22, 2.2, '#1e2d33', 0.85, 0, 700);
  addFloorLabel(g, '110kV SUBSTATION 变电站', -533, -128.7, 24, 1.9, '#1e2d33', 0.85, 0, 700);
  addFloorLabel(g, 'BESS 储能电站', -425, -135.0, 17, 1.9, '#1e2d33', 0.85, 0, 700);
  addFloorLabel(g, 'WASTEWATER & REUSE 水处理', -474, -166.3, 17, 1.7, '#1e2d33', 0.85, 0, 700);
  addFloorLabel(g, 'CHILLER  制冷站', -536, -161.5, 18, 1.9, '#1e2d33', 0.85, 0, 700);
  addFloorLabel(g, 'REUSE TANK 中水储罐', -498, -134.6, 14, 1.7, '#1e2d33', 0.85, 0, 700);

  // workers
  const workers = [];
  const addW = (x, z, tx, tz, pose, suit, helmet) => {
    const w = createWorker({ pose, suit, helmet }); w.position.set(x, 0.08, z); w.rotation.y = Math.atan2(-(tz - z), tx - x); g.add(w); workers.push({ w, phase: x * 0.2 + z * 0.11 });
  };
  addW(-529.5, -169.5, -528, -177, 'tablet', 0x2d6a5e, 0xf2b90f);
  addW(-450.2, -131.8, -456, -137, 'tablet', 0x2d6a5e, 0xffffff);
  addW(-423, -157.8, -424, -153, 'inspect', 0x2d6a5e, 0xf2b90f);
  addW(-475, -207.5, -484, -200, 'inspect', 0x2d6a5e, 0xf2b90f);

  b.flush(); bns.flush();

  // ============================================================ 8) WIND TURBINES (2 × 2.5 MW) — exterior, north green belt
  const turbines = [];
  for (const [wx, wz, phase, scale] of [[-540, -318, 0.4, 1.0], [-460, -322, 2.2, 0.94]]) {
    const tg = new THREE.Group(); tg.position.set(wx, 0.08, wz); g.add(tg);
    const tb = new StaticBatch(tg, mats);
    tb.cylAt(3.3, 3.6, 1.4, 20, 'concreteLight', 0, 0.7, 0);
    tb.cylAt(1.25 * scale, 2.45 * scale, 54, 24, 'offWhite', 0, 1.4 + 27, 0);
    tb.cylAt(1.3 * scale, 1.3 * scale, 0.45, 20, 'stripeOrange', 0, 1.55, 0);
    tb.cylAt(1.05 * scale, 1.2 * scale, 0.36, 20, 'red', 0, 54.3, 0);
    // nacelle (rotor axis along +z, facing south)
    tb.add(new RoundedBoxGeometry(3.0 * scale, 2.7 * scale, 8.2 * scale, 2, 0.9 * scale), 'offWhite', 0, 56.0, -0.6);
    tb.boxAt(3.06 * scale, 0.55 * scale, 5.4 * scale, 'stripeOrange', 0, 56.2, -1.6, 0, 0, 0);
    tb.cylAt(1.55 * scale, 1.55 * scale, 1.0, 20, 'offWhite', 0, 56.0, 3.2, Math.PI / 2, 0, 0);
    // aviation light + lightning rod on nacelle top
    tb.cylAt(0.06, 0.06, 2.2, 6, 'steelDark', 0, 58.4, -1.8);
    tb.cylAt(0.2, 0.2, 0.28, 10, 'ledRed', 0, 59.55, -1.8, 0, 0, 0, false, false);
    tb.boxAt(0.8 * scale, 0.5 * scale, 5.0 * scale, 'offWhite', 0, 57.0, -1.0);
    tb.flush();
    // rotor group
    const rotor = new THREE.Group(); rotor.position.set(0, 56.0, 4.0); tg.add(rotor);
    const rb = new StaticBatch(rotor, mats);
    rb.add(new RoundedBoxGeometry(1.5 * scale, 1.5 * scale, 1.8 * scale, 2, 0.5 * scale), 'offWhite', 0, 0, 0);
    const bladeGeoParts = [];
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI * 2 / 3;
      // blade extends +Y then rotated around Z; two segments (root + main) + red tip
      const root = new THREE.BoxGeometry(1.0 * scale, 6.2, 0.46 * scale); root.translate(0, 4.4, 0);
      const main = new THREE.BoxGeometry(1.75 * scale, 15.2, 0.32 * scale); main.translate(0, 15.0, 0);
      rb.add(root, 'offWhite', 0, 0, 0, 0, 0, a);
      rb.add(main, 'offWhite', 0, 0, 0, 0, 0, a);
      rb.boxAt(1.3 * scale, 1.4, 0.34 * scale, 'red', -Math.sin(a) * 23.4, Math.cos(a) * 23.4, 0, 0, 0, a, true, false);
      // subtle pitch line
      rb.boxAt(0.2 * scale, 14.0, 0.36 * scale, 'stripeOrange', -Math.sin(a) * 13.5 - Math.cos(a) * 0.35, Math.cos(a) * 13.5 - Math.sin(a) * 0.35, 0, 0, 0, a, true, false);
    }
    rb.flush();
    rotor.scale.setScalar(scale);
    turbines.push({ rotor, phase, speed: 0.58, dir: 1 });
  }

  // ---------------------------------------------------------------- LIVE PRODUCTION: cooling-tower plumes, aeration spray, roving operator
  if (ctx.drift) {
    for (const [tx, tz] of towerCenters) ctx.drift.addZone(tx, 9.2, tz, 6.4, 1.8, 6.4, { count: 10, color: [0.9, 0.96, 1.0], alpha: 0.3, drift: 0.55 });
    ctx.drift.addZone(-460, 2.15, -187, 17, 0.9, 24, { count: 14, color: [0.82, 0.95, 1.0], alpha: 0.42, drift: 0.4 });
  }
  const walkers = [];
  {
    const w = createWorker({ pose: 'walk', suit: 0x2d6a5e, helmet: 0xf2b90f });
    w.position.set(-440, 0.08, -160.4); g.add(w);
    walkers.push({ w, phase: 0, x: -440 });
  }

  // ============================================================ UPDATE
  function update(t, dt) {
    for (const f of fanGroups) f.fg.rotation.y = t * f.speed * f.dir + f.speed;
    if (clarifierBridge) clarifierBridge.rotation.y = t * 0.12;
    for (const tb of turbines) tb.rotor.rotation.z = tb.phase + t * tb.speed * tb.dir;
    for (const w of workers) animateWorker(w.w, t, w.phase);
    for (const wk of walkers) {
      const x = -500 + frac(t / 96 + wk.phase) * 118;
      wk.x = x; wk.w.visible = x > -468 && x < -406;
      wk.w.position.set(x, 0.08, -160.4); wk.w.rotation.y = 0;
      animateWorker(wk.w, t, wk.phase * 6);
    }
  }
  ctx.updatables.push(update);

  motion(ctx, 'energy', 'cooling_tower_fan_0_angle', () => fanGroups[0].fg.rotation.y);
  motion(ctx, 'energy', 'chiller_bay_fan_2_angle', () => fanGroups[2].fg.rotation.y);
  motion(ctx, 'energy', 'clarifier_scraper_angle', () => g.userData.clarifierBridge.rotation.y);
  motion(ctx, 'energy', 'wind_turbine_0_rotor_angle', () => turbines[0].rotor.rotation.z);
  motion(ctx, 'energy', 'wind_turbine_1_rotor_angle', () => turbines[1].rotor.rotation.z);
  motion(ctx, 'energy', 'energy_walker_x', () => walkers[0].x);
  // expose clarifier bridge by closure variable hack (declared in block above via g.userData set below)
  const clarifierBridge = g.userData.clarifierBridge || null;

  return { key: 'energy', group: g, shell, update };
}
