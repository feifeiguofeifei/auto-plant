import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { StaticBatch } from '../core/batch.js';
import { createShopShell } from './shell.js';
import { createRobotIK, solveRobotIK, getRobotTip } from './robotics.js';
import { createCar, getPaintMat } from './vehicles.js';
import { initParts, createBiwCar, partsMaterials } from './parts.js';
import { makeBoard, makeSignPlane, addFloorText, addFloorLabel, FONT_CN, FONT_DISPLAY } from '../core/helpers.js';
import { CAR_COLORS } from '../data/plant.js';
import { smoothstep, frac, lerp } from '../core/rng.js';
import { createWorker, animateWorker } from './people.js';
import { motion } from '../core/motion.js';

export function buildPaint(ctx) {
  const { root, mats, T, drift } = ctx;
  initParts(mats);
  const PM = partsMaterials();
  const zone = { key: 'paint', x0: 32, x1: 222, z0: -100, z1: 90, h: 26 };
  const g = new THREE.Group(); g.name = 'PaintShop'; root.add(g);
  const shell = createShopShell({
    parent: g, mats, T, zone, index: '03', name: '涂装车间', en: 'PAINT SHOP', accentMat: 'stripeCyan', lowerMat: 'wallLower',
    roofSolarBands: [
      { x0: 42, x1: 214, z0: 4, z1: 78 },
      { x0: 42, x1: 214, z0: -76, z1: -52 },
    ],
    doorsSouth: [64, 198],
    roofExtras: ({ roofBatch: rb, cx, cz, W, D, h, x0, x1, z0, z1 }) => {
      // huge rooftop duct network & RTO penthouse
      rb.boxAt(72, 2.6, 9, 'roofDark', 156, h + 1.8, -86);
      rb.boxAt(10, 2.0, 12, 'wallPanelGrey', 60, h + 1.5, -20);
      rb.boxAt(8, 1.6, 8, 'wallPanelGrey', 202, h + 1.3, 48);
    },
  });

  // ---------------------------------------------------------------- FLOOR (glossy epoxy)
  {
    const geo = new THREE.PlaneGeometry(190, 190);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 190 / 10, uv.getY(i) * 190 / 10);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: T.concrete.clone(), roughness: 0.42, metalness: 0.12, color: 0xc7d0d3 });
    mat.map.needsUpdate = true;
    const floor = new THREE.Mesh(geo, mat); floor.position.set(127, 0.06, -5); floor.receiveShadow = true; g.add(floor);
  }
  const b = new StaticBatch(g, mats);
  const bns = new StaticBatch(g, mats);

  // ---------------------------------------------------------------- TANKS: PRETREATMENT (3) + E-COAT
  const zLine = 32, baseY = 2.65;
  const addTank = (x0, x1, z0, z1, h, liquidMat, opts = {}) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0, t = 0.36;
    b.boxAt(W, h, t, 'steelBlue', cx, h / 2 + 0.06, z0 + t / 2);
    b.boxAt(W, h, t, 'steelBlue', cx, h / 2 + 0.06, z1 - t / 2);
    b.boxAt(t, h, D, 'steelBlue', x0 + t / 2, h / 2 + 0.06, cz);
    b.boxAt(t, h, D, 'steelBlue', x1 - t / 2, h / 2 + 0.06, cz);
    b.boxAt(W + 0.4, 0.2, t + 0.3, 'steelLight', cx, h + 0.1, z0 + t / 2);
    b.boxAt(W + 0.4, 0.2, t + 0.3, 'steelLight', cx, h + 0.1, z1 - t / 2);
    b.boxAt(t + 0.3, 0.2, D, 'steelLight', x0 + t / 2, h + 0.1, cz);
    b.boxAt(t + 0.3, 0.2, D, 'steelLight', x1 - t / 2, h + 0.1, cz);
    b.boxAt(W + 0.5, 0.34, 0.12, opts.stripe || 'stripeCyan', cx, h - 0.5, z1 + 0.05);
    // liquid surface (slightly below rim) as separate translucent mesh
    const liq = new THREE.Mesh(new THREE.PlaneGeometry(W - t * 2 + 0.1, D - t * 2 + 0.1), liquidMat);
    liq.rotation.x = -Math.PI / 2; liq.position.set(cx, h - 0.14, cz); liq.receiveShadow = true; g.add(liq);
    // interior dark liner
    b.boxAt(W - t * 2, 0.2, D - t * 2, 'machineDark', cx, 0.16, cz, 0, 0, 0, false, false);
    // pump skid + riser pipes on south face
    b.boxAt(2.2, 1.2, 1.3, 'machineDark', cx + (opts.pumpDx || 0), 0.7, z1 + 1.3);
    b.cylAt(0.34, 0.34, 1.1, 14, 'machineBlue', cx + (opts.pumpDx || 0) + 1.9, 0.68, z1 + 1.3, 0, 0, Math.PI / 2);
    b.pipe(cx + (opts.pumpDx || 0) + 2.6, 0.7, z1 + 1.3, cx + (opts.pumpDx || 0) + 2.6, 3.6, z1 + 1.3, 0.16, 8, 'silverPipe');
    b.pipe(cx + (opts.pumpDx || 0) + 2.6, 3.6, z1 + 1.3, cx + (opts.pumpDx || 0) + 2.6, 3.6, z1 - 0.2, 0.16, 8, 'silverPipe');
  };
  const waterPretreat = new THREE.MeshStandardMaterial({ color: 0x3a9bbd, roughness: 0.1, metalness: 0.25, transparent: true, opacity: 0.9 });
  const waterEcoat = new THREE.MeshStandardMaterial({ color: 0x1d5c78, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.94 });
  addTank(38, 46, 24, 40, 2.6, waterPretreat, { pumpDx: -0.4 });
  addTank(46.3, 54, 24, 40, 2.6, waterPretreat, { pumpDx: 0.4, stripe: 'stripeCyan' });
  addTank(54.3, 62, 24, 40, 2.6, waterPretreat, { pumpDx: 0 });
  addTank(67, 89, 23.8, 40.2, 2.7, waterEcoat, { pumpDx: 4.0, stripe: 'stripeOrange' });
  // e-coat rectifier cabinets + copper busbars along north side
  for (let k = 0; k < 4; k++) {
    b.boxAt(2.2, 2.4, 1.2, 'white', 71 + k * 4.6, 1.3, 43.0);
    b.boxAt(0.7, 0.48, 0.06, 'screenCyan', 71 + k * 4.6, 1.8, 43.62, 0, 0, 0, false, false);
    b.boxAt(0.32, 0.05, 2.4, 'copper', 71 + k * 4.6, 2.6, 41.6, 0, 0, 0);
  }
  // catwalk along north side of tanks with yellow railings
  b.boxAt(52, 0.16, 2.4, 'steelDark', 50, 2.95, 41.8);
  b.boxAt(24, 0.16, 2.4, 'steelDark', 78, 3.05, 42.2);
  for (let x = 38; x <= 90; x += 2.6) {
    b.boxAt(0.08, 1.1, 0.08, 'safetyYellow', x, 3.75, 42.9);
    b.boxAt(0.08, 1.1, 0.08, 'safetyYellow', x, 3.75, 40.7);
    b.boxAt(0.08, 0.06, 0.08, 'safetyYellow', x, 2.0, 42.9, 0, 0, 0, false, false);
  }
  b.boxAt(23.4, 0.08, 0.08, 'safetyYellow', 50, 4.32, 42.9); b.boxAt(23.4, 0.08, 0.08, 'safetyYellow', 50, 3.75, 42.9);
  // stairs
  for (let k = 0; k < 9; k++) b.boxAt(1.6, 0.1, 0.42, 'steelDark', 36.4, 2.9 - k * 0.32, 41.2 + k * 0.32);

  // ---------------------------------------------------------------- OVENS (2 insulated curing tunnels)
  const ovenCenters = [];
  const addOven = (x0, x1, label) => {
    const cx = (x0 + x1) / 2, W = x1 - x0, H = 8.0, D = 14.8, cy = 5.25, cz = zLine;
    b.add(new RoundedBoxGeometry(W, H, D, 3, 0.35), 'offWhite', cx, cy, cz);
    // ribs / cladding bands
    for (let x = x0 + 1.2; x < x1; x += 2.6) {
      b.boxAt(0.34, H + 0.16, D + 0.16, 'steelDark', x, cy, cz);
      b.boxAt(0.12, H - 0.8, D + 0.26, 'steelLight', x, cy, cz, 0, 0, 0, false, false);
    }
    b.boxAt(W + 0.2, 0.32, D + 0.2, 'stripeOrange', cx, cy + H / 2 - 0.28, cz);
    b.boxAt(W + 0.2, 0.4, D + 0.22, 'graphite', cx, 1.38, cz);
    // glowing windows on both sides (south + north)
    const nWin = Math.floor(W / 3.2);
    for (let k = 0; k < nWin; k++) {
      const wx = x0 + (k + 0.5) * (W / nWin);
      for (const sz of [1, -1]) {
        b.boxAt(2.0, 1.05, 0.1, 'graphite', wx, 5.6, cz + sz * (D / 2 + 0.05));
        b.boxAt(1.7, 0.76, 0.08, 'ovenGlow', wx, 5.6, cz + sz * (D / 2 + 0.09), 0, 0, 0, false, false);
      }
    }
    // end portals (dark insulated openings)
    for (const sx of [x0 - 0.04, x1 + 0.04]) {
      b.boxAt(0.12, 4.4, 3.6, 'graphite', sx, 3.72, zLine, 0, 0, 0, false, false);
      b.boxAt(0.16, 0.22, 3.9, 'ovenGlow', sx, 6.0, zLine, 0, 0, 0, false, false);
      b.boxAt(0.16, 3.9, 0.2, 'steelDark', sx - Math.sign(sx - cx) * 0.04, 4.3, zLine - 1.85, 0, 0, 0, false, false);
    }
    // roof exhaust stacks / burners
    for (let k = 0; k < 3; k++) {
      const bx = x0 + W * (0.2 + k * 0.3);
      b.boxAt(2.2, 1.6, 3.2, 'wallPanelGrey', bx, cy + H / 2 + 0.8, cz - 2.0);
      b.cylAt(0.52, 0.62, 3.6, 14, 'silverPipe', bx, cy + H / 2 + 3.1, cz - 2.0);
      b.cylAt(0.74, 0.74, 0.28, 14, 'steelDark', bx, cy + H / 2 + 4.95, cz - 2.0);
    }
    const lbl = makeSignPlane({ w: Math.min(W - 2, 11), h: 2.0, lines: [
      { text: label, size: 0.38, color: '#ffffff', weight: 800, align: 'center' },
      { text: '165 °C  ·  25 min  /  140 °C  ·  30 min', size: 0.17, color: '#ffb178', weight: 600, align: 'center' },
    ], bg: 'rgba(12,18,26,0.9)', border: true, align: 'center' });
    lbl.position.set(cx, 8.0, cz + D / 2 + 0.24); g.add(lbl);
    ovenCenters.push(cx);
  };
  addOven(93, 108, 'E-COAT CURING OVEN  ·  电泳烘烤炉');
  addOven(191, 208.5, 'TOP COAT CURING OVEN  ·  面漆烘烤炉');
  // floor text in front of ovens
  addFloorLabel(g, 'E-COAT OVEN  165°C', 100.5, 17.5, 12, 2.0, '#5a6976', 0.85, 0, 700);
  addFloorLabel(g, 'TOP COAT OVEN  140°C', 199.7, 17.5, 13, 2.0, '#5a6976', 0.85, 0, 700);

  // ---------------------------------------------------------------- PAINT BOOTHS (open-top cutaway clean rooms)
  const boothDefs = [
    { x: 117.5, name: '密封胶喷涂', en: 'SEALANT BOOTH', accent: 'stripeOrange', robots: 2, kind: 'sealant' },
    { x: 133.5, name: '底漆喷房', en: 'PRIMER BOOTH', accent: 'stripeCyan', robots: 3, kind: 'primer' },
    { x: 149.5, name: '色漆喷房 A', en: 'BASE COAT A', accent: 'stripeCyan', robots: 3, kind: 'baseA' },
    { x: 165.5, name: '色漆喷房 B', en: 'BASE COAT B', accent: 'stripeCyan', robots: 3, kind: 'baseB' },
    { x: 181.5, name: '清漆喷房', en: 'CLEAR COAT BOOTH', accent: 'stripeBlue', robots: 3, kind: 'clear' },
  ];
  const robots = [];
  const boothRobots = [];
  const glassMatBooth = mats.glass.clone(); glassMatBooth.opacity = 0.07; glassMatBooth.color.set(0xc4e6f6);
  boothDefs.forEach((bd, bi) => {
    const bx = bd.x, L = 12.6, D = 24, z0 = 20, z1 = 44, H = 5.7;
    // platform
    b.boxAt(L + 0.6, 0.46, D + 0.6, 'concreteLight', bx, 0.27, zLine);
    b.boxAt(L - 0.4, 0.06, D - 0.4, 'boothFloor', bx, 0.52, zLine, 0, 0, 0, false, true);
    b.boxAt(L + 0.62, 0.14, 0.3, bd.accent, bx, 0.48, z1 + 0.28, 0, 0, 0, true, false);
    b.boxAt(L + 0.62, 0.14, 0.3, bd.accent, bx, 0.48, z0 - 0.28, 0, 0, 0, true, false);
    // back wall (north, z0) & side walls (white insulated panels) — camera side is south (+z)
    b.boxAt(L + 0.4, H, 0.34, 'white', bx, 0.5 + H / 2, z0);
    b.boxAt(0.34, H, D, 'white', bx - L / 2, 0.5 + H / 2, zLine);
    b.boxAt(0.34, H, D, 'white', bx + L / 2, 0.5 + H / 2, zLine);
    // wall panel seams + accent band on the back wall facing the camera
    for (let x = -L / 2 + 2.1; x < L / 2; x += 2.1) b.boxAt(0.07, H - 0.2, 0.06, 'wallPanelGrey', bx + x, 0.5 + H / 2, z0 + 0.19, 0, 0, 0, false, false);
    b.boxAt(L + 0.44, 0.34, 0.1, bd.accent, bx, 5.55, z0 + 0.2, 0, 0, 0, true, false);
    b.boxAt(L + 0.44, 0.12, 0.1, 'graphite', bx, 0.95, z0 + 0.2, 0, 0, 0, true, false);
    // top perimeter beams (open roof frame — no front top beam so camera sees cleanly inside)
    b.boxAt(L + 0.5, 0.36, 0.5, 'wallPanelGrey', bx, 6.38, z0);
    b.boxAt(0.5, 0.36, D + 0.5, 'wallPanelGrey', bx - L / 2, 6.38, zLine);
    b.boxAt(0.5, 0.36, D + 0.5, 'wallPanelGrey', bx + L / 2, 6.38, zLine);
    // overhead light bars spanning x at three z positions
    for (const lz of [23.5, 32, 40.5]) {
      b.boxAt(L, 0.16, 0.34, 'lampCool', bx, 6.25, lz, 0, 0, 0, false, false);
      b.boxAt(L, 0.08, 0.6, 'wallPanelGrey', bx, 6.38, lz);
    }
    // knee wall + glass curtain front (south, z1)
    b.boxAt(L + 0.2, 0.72, 0.28, 'wallPanelGrey', bx, 0.86, z1);
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.3, 4.55), glassMatBooth);
    gp.position.set(bx, 3.55, z1 - 0.03); gp.renderOrder = 1; g.add(gp);
    for (let k = 0; k <= 6; k++) b.boxAt(0.085, 4.7, 0.11, 'wallPanelGrey', bx - L / 2 + 0.15 + k * (L - 0.3) / 6, 3.5, z1 - 0.02, 0, 0, 0, false, false);
    // back wall booth sign + color strip
    const lbl = makeSignPlane({ w: 7.2, h: 1.75, lines: [
      { text: bd.name, size: 0.38, color: '#17212b', weight: 800, align: 'center', font: FONT_CN, gap: 0.04 },
      { text: bd.en + '  /  ISO 7 CLEAN ROOM', size: 0.15, color: '#5c6c7a', weight: 700, align: 'center' },
    ], bg: 'rgba(0,0,0,0)', align: 'center' });
    lbl.position.set(bx, 4.9, z0 + 0.22); g.add(lbl);
    // IK spray robots mounted inside the booth — bells track the real body surfaces
    const rDefs = bd.robots >= 3 ? [
      { dx: -2.5, rz: 34.4, role: 'sideRear', scale: 1.02, color: 'robotWhite' },
      { dx: 2.5, rz: 34.4, role: 'sideFront', scale: 1.02, color: 'robotWhite' },
      { dx: 0.0, rz: 29.8, role: 'north', scale: 1.12, color: 'robotWhite' },
    ] : [
      { dx: -2.4, rz: 34.5, role: 'sideRear', scale: 1.02, color: 'robotWhite' },
      { dx: 2.4, rz: 34.5, role: 'sideFront', scale: 1.02, color: 'robotWhite' },
    ];
    for (const rd of rDefs) {
      const rx = bx + rd.dx;
      const rb = createRobotIK({ color: rd.color, tool: 'spray', scale: rd.scale, beta: -0.25 });
      rb.position.set(rx, 0.56, rd.rz); g.add(rb); robots.push(rb);
      boothRobots.push({ rb, boot: bd, bx, dx: rd.dx, rz: rd.rz, role: rd.role, scale: rd.scale, phase: bi * 1.7 + boothRobots.length * 0.41 });
      bns.cylAt(1.08, 1.08, 0.02, 20, 'stripeCyan', rx, 0.57, rd.rz, 0, 0, 0, false, false);
      b.cylAt(0.3, 0.34, 0.22, 14, 'machineDark', rx, 0.64, rd.rz);
    }
    // color swatch panel on back wall for paint booths
    if (bd.kind !== 'sealant') {
      const sw = CAR_COLORS.map((c) => c.hex);
      sw.forEach((hex, k) => {
        const colMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.25, metalness: 0.45 });
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.1, 0.08), colMat);
        m.position.set(bx - 4.3 + k * 0.92, 4.9, z0 + 0.23); g.add(m);
      });
    }
    // paint mist emitter zones
    if (drift && bd.kind !== 'sealant') {
      drift.addZone(bx, 3.2, zLine, 7.4, 2.4, 3.6, { count: 16, color: bd.kind === 'clear' ? [0.78, 0.9, 1.0] : [0.86, 0.94, 1.0], alpha: 0.38, drift: 0.3 });
    }
  });

  // ---------------------------------------------------------------- OVERHEAD CONVEYOR + PAINTED BODIES
  // rail
  b.boxAt(190, 0.3, 0.34, 'steelBlue', 127, 7.25, zLine - 0.42);
  b.boxAt(190, 0.3, 0.34, 'steelBlue', 127, 7.25, zLine + 0.42);
  b.boxAt(190, 0.14, 0.14, 'safetyYellow', 127, 7.05, zLine - 0.42, 0, 0, 0, true, false);
  // rail hangers from roof truss line
  for (let x = 40; x <= 220; x += 12) {
    for (const rz of [zLine - 0.42, zLine + 0.42]) {
      b.boxAt(0.2, 1.2, 0.2, 'steelDark', x, 8.2, rz, 0, 0, 0, true, false);
      b.boxAt(0.14, 0.36, 0.5, 'steelBlue', x, 7.48, rz, 0, 0, 0, true, false);
    }
    b.boxAt(0.24, 0.3, 2.6, 'steelBlue', x, 8.8, zLine);
  }

  // hanger tooling: a rail-riding trolley stays on the overhead track; the spreader + sill clamps hang from it on hoist cables
  // and are lowered into the dip tanks while the trolley remains on the rail.
  const addGeoBox = (arr, w, h, d, x, y, z) => { const gg = new THREE.BoxGeometry(w, h, d); gg.translate(x, y, z); arr.push(gg); };
  const trolleyParts = [];
  // wheel blocks sitting on the rail top (rail: y 7.10..7.40, z ±0.42)
  for (const cx of [-0.20, 0.20]) for (const cz of [-0.42, 0.42]) addGeoBox(trolleyParts, 0.16, 0.12, 0.14, cx, 7.46, cz);
  addGeoBox(trolleyParts, 0.56, 0.10, 1.18, 0, 7.55, 0);       // carriage plate over both rails
  addGeoBox(trolleyParts, 0.28, 0.48, 0.22, 0, 7.27, 0);       // drop arm between the rails
  addGeoBox(trolleyParts, 0.44, 0.24, 0.36, 0, 6.95, 0);       // hoist housing
  const trolleyGeo = mergeBoxes(trolleyParts);

  const hangerParts = [];
  addGeoBox(hangerParts, 3.10, 0.20, 0.24, 0, 4.45, 0);        // spreader cross beam
  for (const sx of [-1.35, 1.35]) addGeoBox(hangerParts, 0.16, 0.16, 2.10, sx, 4.45, 0); // spreader side beams
  addGeoBox(hangerParts, 0.34, 0.16, 0.34, 0, 4.63, 0);        // hoist lug
  // four drop rods from the spreader side beams down to clamp heads that pinch the real rocker/sill flange
  // (body origin at 2.62 → outer rocker 2.97..3.12; clamp head spans 2.92..3.10 over the skin at z ±0.976)
  for (const sx of [-1.35, 1.35]) for (const sz of [-1, 1]) {
    addGeoBox(hangerParts, 0.08, 1.27, 0.08, sx, 3.735, sz * 0.96);
    addGeoBox(hangerParts, 0.30, 0.18, 0.26, sx, 3.01, sz * 0.958);
    addGeoBox(hangerParts, 0.05, 0.22, 0.05, sx + Math.sign(sx) * 0.08, 3.16, sz * 1.04);
  }
  const hangerGeo = mergeBoxes(hangerParts);
  const cableGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 6);
  const CABLE_TOP = 6.83, SPREADER_TOP = 4.55, CABLE_REST = CABLE_TOP - SPREADER_TOP;

  // Entry portal (masks the new body emerging onto the line)
  b.boxAt(6.0, 0.45, 11.4, 'graphite', 33, 4.72, zLine);
  for (const sz of [-5.55, 5.55]) {
    b.boxAt(6.0, 4.6, 0.36, 'stripeCyan', 33, 2.35, zLine + sz);
    b.boxAt(6.2, 0.34, 0.5, 'stripeOrange', 33, 4.42, zLine + sz);
  }
  // entry airlock is covered by the BIW→Paint bridge (curtain lives inside the bridge portal)
  const entryCurtain = null;

  // 11-slot stop-and-go paint conveyor: every process stage is occupied at all times
  const slotX = [32, 50, 78, 100.5, 117.5, 133.5, 149.5, 165.5, 181.5, 199.7, 215];
  const slotOff = [0, -1.05, -1.22, 0, 0, 0, 0, 0, 0, 0, 0];
  const slotStage = [0, 0, 1, 1, 2, 2, 3, 3, 3, 3, 3]; // 0 raw, 1 ecoat, 2 primer, 3 topcoat
  const T_cycle = 168; // 11 slots × ~15.3 s, with 22% moving
  const MOVE_FRAC = 0.22;
  const colorsHex = CAR_COLORS.map((c) => c.hex);
  const bodyCars = [];
  const hangerMat = mats.steelDark;
  for (let i = 0; i < 11; i++) {
    const rootG = new THREE.Group(); rootG.userData.lodDynamic = true;
    const trolley = new THREE.Mesh(trolleyGeo, hangerMat); trolley.castShadow = false; rootG.add(trolley);
    const lift = new THREE.Group(); rootG.add(lift);
    const hanger = new THREE.Mesh(hangerGeo, hangerMat); hanger.castShadow = false; lift.add(hanger);
    const matCar = new THREE.MeshPhysicalMaterial({ color: 0x9aa2a9, metalness: 0.86, roughness: 0.42, clearcoat: 0.0, clearcoatRoughness: 0.6, envMapIntensity: 1.0 });
    const biw = createBiwCar({ paint: matCar, glass: false, cast: true });
    biw.setStage(5);
    biw.group.position.set(0, 2.62, 0);
    lift.add(biw.group);
    const cables = [];
    for (const cx of [-0.42, 0.42]) { const c = new THREE.Mesh(cableGeo, hangerMat); c.position.set(cx, CABLE_TOP - CABLE_REST / 2, 0); rootG.add(c); cables.push(c); }
    g.add(rootG);
    bodyCars.push({ rootG, lift, cables, biw, matCar, colorHex: colorsHex[(i * 2 + 1) % colorsHex.length], phase: i / 11, lastStage: -1 });
  }

  // ---------------------------------------------------------------- COLOR KITCHEN (调漆间) + utility area
  {
    const x0 = 36, x1 = 86, z0 = 54, z1 = 86;
    b.boxAt(x1 - x0, 0.16, z1 - z0, 'white', (x0 + x1) / 2, 0.14, (z0 + z1) / 2);
    // lower walls
    b.boxAt(x1 - x0, 1.3, 0.26, 'wallPanelGrey', (x0 + x1) / 2, 0.82, z0);
    b.boxAt(x1 - x0, 1.3, 0.26, 'wallPanelGrey', (x0 + x1) / 2, 0.82, z1);
    b.boxAt(0.26, 1.3, z1 - z0, 'wallPanelGrey', x0, 0.82, (z0 + z1) / 2);
    b.boxAt(0.26, 1.3, z1 - z0, 'wallPanelGrey', x1, 0.82, (z0 + z1) / 2);
    // top frame + glass
    for (const pz of [z0, z1]) { b.boxAt(x1 - x0 + 0.3, 0.28, 0.3, 'white', (x0 + x1) / 2, 4.45, pz); b.boxAt(0.16, 3.05, 0.16, 'white', x0 + 0.08, 2.92, pz); b.boxAt(0.16, 3.05, 0.16, 'white', x1 - 0.08, 2.92, pz); for (let x = x0 + 10; x < x1; x += 10) b.boxAt(0.12, 3.05, 0.12, 'white', x + 0.0, 2.92, pz); }
    for (const px of [x0, x1]) { b.boxAt(0.3, 0.28, z1 - z0 + 0.3, 'white', px, 4.45, (z0 + z1) / 2); for (let z = z0 + 8; z < z1; z += 8) b.boxAt(0.12, 3.05, 0.12, 'white', px, 2.92, z); }
    const gk = mats.glass.clone(); gk.opacity = 0.16;
    const gw = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 3.0), gk); gw.position.set((x0 + x1) / 2, 2.92, z0 - 0.02); g.add(gw);
    const ge = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, 3.0), gk); ge.rotation.y = Math.PI / 2; ge.position.set(x1 + 0.02, 2.92, (z0 + z1) / 2); g.add(ge);
    // colour drums (6 colors) + solvent drums + pumps
    CAR_COLORS.forEach((c, k) => {
      const dx = x0 + 7 + k * 6.4, dz = z0 + 9;
      b.cylAt(1.15, 1.15, 3.0, 20, 'steelLight', dx, 1.65, dz);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.17, 1.17, 2.0, 20), new THREE.MeshStandardMaterial({ color: c.hex, roughness: 0.28, metalness: 0.45 }));
      m.position.set(dx, 1.7, dz); m.castShadow = true; g.add(m);
      b.cylAt(1.2, 1.2, 0.2, 20, 'steelDark', dx, 3.25, dz);
      b.boxAt(0.8, 0.6, 0.8, 'machineDark', dx, 1.15, dz + 2.1);
      b.pipe(dx, 3.2, dz, dx, 4.7, dz, 0.12, 8, 'silverPipe');
      b.pipe(dx, 4.7, dz, dx, 4.7, z0 + 2, 0.12, 8, 'silverPipe');
    });
    // label
    const lbl = makeSignPlane({ w: 12, h: 1.8, lines: [
      { text: 'COLOR KITCHEN  ·  调漆间', size: 0.36, color: '#ffffff', weight: 800, align: 'center', font: FONT_CN, gap: 0.04 },
      { text: '6 COLORS  /  AUTOMATIC RECIPE  /  ≤ 18 s COLOR CHANGE', size: 0.13, color: '#37d5e6', weight: 700, align: 'center' },
    ], bg: 'rgba(11,17,24,0.92)', border: true, accent: '#37d5e6', align: 'center' });
    lbl.position.set((x0 + x1) / 2, 5.6, z0 - 0.25); g.add(lbl);
  }
  // clean corridor cabinets along south-east
  for (let k = 0; k < 8; k++) {
    const cx = 108 + k * 3.0;
    b.boxAt(2.5, 2.5, 1.1, 'white', cx, 1.32, 62);
    b.boxAt(2.56, 0.16, 1.16, 'stripeCyan', cx, 2.62, 62);
    b.boxAt(0.8, 0.5, 0.06, k % 3 ? 'screenCyan' : 'ledGreen', cx - 0.4, 1.85, 62.58, 0, 0, 0, false, false);
  }
  // air shower booth
  addAirShower(g, b, mats, 138, 66);
  addAirShower(g, b, mats, 206, 62);

  // ---------------------------------------------------------------- RTO + STACKS (inside north strip, always visible)
  {
    const pad = new StaticBatch(g, mats);
    pad.boxAt(78, 0.42, 22, 'concreteLight', 156, 0.21, -88);
    const rtoXs = [134, 146, 158, 170];
    rtoXs.forEach((rx, i) => {
      pad.add(new RoundedBoxGeometry(10.4, 5.6, 8.0, 2, 0.3), 'machineGrey', rx, 3.2, -88);
      pad.boxAt(10.6, 0.45, 8.2, 'graphite', rx, 6.15, -88);
      pad.boxAt(10.5, 0.3, 8.3, 'stripeOrange', rx, 5.75, -88);
      for (let k = 0; k < 4; k++) pad.boxAt(0.32, 5.2, 0.15, 'machineDark', rx - 3.9 + k * 2.6, 3.2, -83.92);
      pad.cylAt(0.85, 0.95, 2.0, 16, 'silverPipe', rx - 2.8, 7.35, -88);
      pad.cylAt(0.95, 0.95, 0.35, 16, 'steelDark', rx - 2.8, 8.45, -88);
      pad.boxAt(1.3, 1.0, 0.12, 'screenCyan', rx + 3.2, 4.1, -83.9, 0, 0, 0, false, false);
      // burner / heat exchanger duct from RTO up
      pad.boxAt(2.2, 3.0, 2.6, 'wallPanelGrey', rx + 2.8, 7.2, -88);
    });
    // manifold ducts to two big stacks
    pad.boxAt(50, 1.6, 2.4, 'silverPipe', 152, 8.8, -90);
    pad.boxAt(2.4, 1.7, 13, 'silverPipe', 128, 8.7, -88);
    pad.boxAt(2.4, 1.7, 13, 'silverPipe', 178, 8.7, -88);
    const stackSpecs = [[124, -90, 36], [180, -90, 36]];
    stackSpecs.forEach(([sx, sz, sh]) => {
      pad.cylAt(2.05, 2.7, sh, 24, 'offWhite', sx, sh / 2 + 0.1, sz);
      // top red/white aviation bands
      pad.cylAt(2.07, 2.18, 2.2, 24, 'red', sx, sh - 0.9, sz);
      pad.cylAt(2.09, 2.15, 1.5, 24, 'white', sx, sh - 2.75, sz);
      pad.cylAt(2.12, 2.18, 1.4, 24, 'red', sx, sh - 4.2, sz);
      pad.cylAt(1.75, 1.9, 0.6, 20, 'steelDark', sx, sh + 0.4, sz);
      // service rings + ladder
      for (let y = 6; y < sh - 6; y += 6) pad.cylAt(2.25, 2.26, 0.22, 24, 'steelDark', sx, y, sz);
      pad.boxAt(0.18, sh - 6, 0.18, 'steelDark', sx + 2.45, sh / 2, sz + 1.2, 0, 0, 0, true, false);
      pad.boxAt(0.1, 0.1, 0.7, 'steelDark', sx + 2.35, 12, sz + 1.2, 0, 0, 0, true, false);
    });

    pad.flush();
    const rtoBoard = makeSignPlane({ w: 20, h: 3.2, bg: 'rgba(11,17,21,0.92)', border: true, accent: '#ff7a3d', lines: [
      { text: 'RTO 蓄热焚烧炉  ·  沸石转轮浓缩', size: 0.26, color: '#ffffff', weight: 700, font: FONT_CN, align: 'center', gap: 0.06 },
      { text: '180,000 m³/h   ·   760 °C   ·   净化率 ≥ 99.2%', size: 0.2, color: '#ff9c5c', weight: 700, align: 'center' },
    ] });
    rtoBoard.position.set(152, 11.0, -82.4); g.add(rtoBoard);
    // RTO sign supports
    pad.boxAt(0.12, 2.0, 0.12, 'steelDark', 143.5, 6.1, -82.5, 0, 0, 0, false, false);
  }

  // floor labels & walkway markings
  addFloorText(g, { text: 'PAINT SHOP  ·  涂装车间', sub: 'PRETREATMENT  /  E-COAT  /  SEALANT  /  BASE COAT  /  CLEAR COAT  /  CURING', x: 126, z: 68.5, w: 64, h: 14, color: '#465563', opacity: 0.72, subColor: '#2f7f8f' });
  addFloorLabel(g, 'PRETREATMENT 前处理', 50, 45.5, 16, 2.0, '#3d94a8', 0.95, 0, 700);
  addFloorLabel(g, 'E-COAT 阴极电泳', 78, 45.5, 15, 2.0, '#3d94a8', 0.95, 0, 700);
  addFloorLabel(g, 'SEALANT', 117.5, 17.8, 10, 1.8, '#7b8a97', 0.95, 0, 700);
  addFloorLabel(g, 'PRIMER', 133.5, 17.8, 9, 1.8, '#7b8a97', 0.95, 0, 700);
  addFloorLabel(g, 'BASE COAT A', 149.5, 17.8, 11, 1.8, '#7b8a97', 0.95, 0, 700);
  addFloorLabel(g, 'BASE COAT B', 165.5, 17.8, 11, 1.8, '#7b8a97', 0.95, 0, 700);
  addFloorLabel(g, 'CLEAR COAT', 181.5, 17.8, 10, 1.8, '#7b8a97', 0.95, 0, 700);
  // yellow safety walkway lines along south of booths z=46.4 & 48.7
  for (const zz of [46.6, 48.9]) bns.boxAt(176, 0.024, 0.2, 'safetyYellow', 127, 0.073, zz, 0, 0, 0, false, false);

  b.flush(); bns.flush();

  // ---------------------------------------------------------------- LIVE PRODUCTION: cleanroom workers + paint supply carts
  const workers = [];
  {
    const spots = [[104.5, 48.4, 112, 34, 'tablet', 0xe4ebf1, 0xffffff], [138.5, 48.6, 146, 34, 'inspect', 0xe4ebf1, 0xffffff], [176.5, 48.4, 182, 34, 'tablet', 0xe4ebf1, 0xffffff], [59.5, 50.4, 62, 58, 'tablet', 0xdde6ee, 0xffffff]];
    spots.forEach(([x, z, tx, tz, pose, suit, helmet], i) => {
      const w = createWorker({ pose, suit, helmet, vest: false }); w.position.set(x, 0.08, z); w.rotation.y = Math.atan2(-(tz - z), tx - x); g.add(w);
      workers.push({ w, phase: i * 1.41 });
    });
  }
  function buildPaintCart(i) {
    const cg = new THREE.Group();
    const cb = new StaticBatch(cg, mats);
    cb.add(new RoundedBoxGeometry(2.7, 0.22, 1.35, 2, 0.08), 'machineDark', 0, 0.44, 0);
    cb.add(new RoundedBoxGeometry(2.5, 0.14, 1.2, 2, 0.05), 'striped' in mats ? 'striped' : 'stripeCyan', 0, 0.62, 0);
    for (const sx of [-0.85, 0.85]) for (const sz of [-0.62, 0.62]) cb.cylAt(0.23, 0.23, 0.16, 10, 'rubber', sx, 0.24, sz, Math.PI / 2, 0, 0);
    cb.boxAt(0.1, 1.15, 1.1, 'steelBlue', -1.38, 1.08, 0); cb.boxAt(0.1, 1.15, 0.1, 'steelBlue', -1.2, 1.65, 0.52); cb.boxAt(0.1, 1.15, 0.1, 'steelBlue', -1.2, 1.65, -0.52); cb.boxAt(0.1, 0.1, 1.15, 'steelDark', -1.2, 2.2, 0);
    cb.flush();
    const drumMats = ['robotOrange', 'stripeCyan', 'white', 'safetyYellow'];
    for (let k = 0; k < 4; k++) {
      const dm = new THREE.MeshStandardMaterial({ color: k === 0 ? 0xe08a2e : k === 1 ? 0x2c9fc4 : k === 2 ? 0xeff2f4 : 0xd7b63c, roughness: 0.34, metalness: 0.4 });
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.78, 16), dm); drum.position.set(-0.8 + k * 0.58, 1.08, k % 2 ? 0.25 : -0.25); drum.castShadow = true; cg.add(drum);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.07, 16), mats.steelLight); lid.position.set(-0.8 + k * 0.58, 1.505, k % 2 ? 0.25 : -0.25); cg.add(lid);
    }
    cg.position.set(44, 0.08, 51.6);
    g.add(cg); return cg;
  }
  const paintCarts = [buildPaintCart(0), buildPaintCart(1)];

  // ---------------------------------------------------------------- UPDATE
  const NS = slotX.length;
  const STAGE_MATS = [
    { color: 0x9aa2a9, metalness: 0.86, roughness: 0.42, clearcoat: 0.0, clearcoatRoughness: 0.6, envInt: 1.0 },
    { color: 0x4c565f, metalness: 0.38, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5, envInt: 0.9 },
    { color: 0x9aa0a5, metalness: 0.16, roughness: 0.58, clearcoat: 0.35, clearcoatRoughness: 0.35, envInt: 0.95 },
  ];
  function setCoat(car, stage) {
    const m = car.matCar;
    if (stage < 3) { const q = STAGE_MATS[stage]; m.color.setHex(q.color); m.metalness = q.metalness; m.roughness = q.roughness; m.clearcoat = q.clearcoat; m.clearcoatRoughness = q.clearcoatRoughness; m.envMapIntensity = q.envInt; }
    else { m.color.setHex(car.colorHex); m.metalness = 0.55; m.roughness = 0.28; m.clearcoat = 1.0; m.clearcoatRoughness = 0.08; m.envMapIntensity = 1.15; }
  }
  const sprayV = new THREE.Vector3(), sprayHome = new THREE.Vector3();
  function sideHalfWidth(yLoc) { return 0.95 - 0.24 * smoothstep(0.95, 1.56, yLoc); }
  function update(t, dt) {
    const lineLocal = frac(t / T_cycle * NS);
    const dwelling = lineLocal >= MOVE_FRAC * 0.6;
    // IK spray robots sweep real body surfaces while the car dwells in the booth
    for (const br of boothRobots) {
      const rb = br.rb;
      if (dwelling) {
        const ph = br.phase;
        if (br.role === 'sideRear' || br.role === 'sideFront') {
          const dir = br.role === 'sideRear' ? -1 : 1;
          const xc = dir * 0.92 + Math.sin(t * 0.72 + ph * 1.3) * 0.78 + dir * 0.18 * Math.sin(t * 1.9 + ph);
          const yLoc = 0.95 + Math.sin(t * 0.95 + ph * 1.7) * 0.40 + 0.10 * Math.sin(t * 2.3 + ph);
          const zSurf = sideHalfWidth(yLoc);
          // sometimes reach onto the roof / shoulder
          const roofK = 0.5 + 0.5 * Math.sin(t * 0.5 + ph * 2.1);
          const yOut = lerp(yLoc, 1.52, roofK * 0.45);
          sprayV.set(br.bx + xc * (1 - roofK * 0.25), 2.62 + yOut, 32 + sideHalfWidth(yOut) + 0.16 - roofK * 0.30);
        } else {
          const xc = Math.sin(t * 0.66 + ph) * 1.15;
          const zc = Math.sin(t * 0.83 + ph * 1.6) * 0.34;
          const yTop = 1.58 - 0.28 * Math.abs(zc) + 0.05 * Math.sin(t * 1.3 + ph);
          sprayV.set(br.bx + xc, 2.62 + yTop + 0.16, 32 + zc);
        }
        solveRobotIK(rb, sprayV, { beta: -0.25 + 0.08 * Math.sin(t * 1.1 + ph), spin: t * 2.2 + ph });
      } else {
        sprayHome.set(br.bx + br.dx * 0.5 + 0.30 * Math.sin(t * 0.85 + br.phase * 1.7), 2.7 + 0.10 * Math.sin(t * 1.25 + br.phase), (br.rz > 32 ? 32.45 : 31.55) + 0.16 * Math.sin(t * 0.7 + br.phase * 2.3));
        solveRobotIK(rb, sprayHome, { beta: -0.55 + 0.1 * Math.sin(t * 1.1 + br.phase), spin: 0 });
      }
    }
    // 11-stage stop-and-go conveyor
    for (const c of bodyCars) {
      const ph = (((t / T_cycle + c.phase) % 1) + 1) % 1;
      const sf = ph * NS;
      const slot = Math.floor(sf);
      const local = sf - slot;
      const next = Math.min(slot + 1, NS - 1);
      let x, yOff, stage;
      if (slot === NS - 1) {
        // exit: move forward into the dark exit curtain, then wrap to entry
        const e = smoothstep(0, MOVE_FRAC, local);
        x = slotX[NS - 1] + e * 12;
        yOff = 0; stage = 3;
        c.rootG.visible = x < 219.6;
      } else {
        const e = smoothstep(0, MOVE_FRAC, local);
        x = slotX[slot] + (slotX[next] - slotX[slot]) * e;
        yOff = slotOff[slot] + (slotOff[next] - slotOff[slot]) * e;
        stage = local < MOVE_FRAC * 0.55 ? slotStage[slot] : slotStage[next];
        c.rootG.visible = x > 34.2;
      }
      c.rootG.position.set(x, 0, zLine);
      c.lift.position.y = yOff;
      const clen = CABLE_REST - yOff;
      for (const cb of c.cables) { cb.scale.y = clen; cb.position.y = CABLE_TOP - clen / 2; }
      if (stage !== c.lastStage) {
        c.lastStage = stage;
        setCoat(c, stage);
      }
    }
    // paint supply carts shuttling from colour kitchen along the south aisle
    for (let i = 0; i < paintCarts.length; i++) {
      const ph = frac(t / 74 + i * 0.5);
      const x = 40 + ph * 174;
      paintCarts[i].position.set(x, 0.08, 51.6);
      paintCarts[i].visible = x > 45 && x < 207;
      paintCarts[i].rotation.z = Math.sin(t * 5 + i) * 0.006;
    }
    for (const w of workers) animateWorker(w.w, t, w.phase);
  }
  ctx.updatables.push(update);

  const _ptip = new THREE.Vector3();
  motion(ctx, 'paint', 'paint_line_cycle_phase', () => frac((ctx.simT || 0) / T_cycle + bodyCars[0].phase));
  const tipMean = (axis) => () => { let s = 0; for (const rb of robots) { getRobotTip(rb, _ptip); s += _ptip[axis]; } return s / Math.max(1, robots.length); };
  motion(ctx, 'paint', 'spray_robot_tip_mean_x', tipMean('x'));
  motion(ctx, 'paint', 'spray_robot_tip_mean_z', tipMean('z'));
  motion(ctx, 'paint', 'paint_supply_cart_0_x', () => paintCarts[0].position.x);
  motion(ctx, 'paint', 'paint_worker_arm_z', () => workers[1].w.userData.arms[1].rotation.z);

  return { key: 'paint', group: g, shell, update };
}

// ---------------- local helpers ----------------
function mergeBoxes(parts) {
  let pos = [];
  for (const g of parts) {
    const ng = g.index ? g.toNonIndexed() : g;
    const a = ng.attributes.position.array; for (let i = 0; i < a.length; i++) pos.push(a[i]);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}
function addAirShower(g, b, mats, x, z) {
  b.boxAt(6.4, 3.6, 4.4, 'white', x, 1.86, z);
  b.boxAt(6.6, 0.3, 4.6, 'stripeCyan', x, 3.8, z);
  b.boxAt(2.0, 2.7, 0.14, 'glassBlueOpaque', x, 1.55, z + 2.22);
  b.boxAt(0.9, 0.44, 0.06, 'screenCyan', x - 2.2, 2.5, z + 2.25, 0, 0, 0, false, false);
  const lbl = makeSignPlane({ w: 5.6, h: 1.15, lines: [
    { text: 'AIR SHOWER  ·  风淋室', size: 0.44, color: '#17212b', weight: 700, align: 'center', font: FONT_CN },
  ], bg: 'rgba(255,255,255,0.0)', align: 'center' });
  lbl.position.set(x, 4.35, z + 2.25); g.add(lbl);
}
