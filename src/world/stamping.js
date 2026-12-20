import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { StaticBatch } from '../core/batch.js';
import { createShopShell } from './shell.js';
import { createRobot, animateRobot, getRobotTip } from './robotics.js';
import { initParts, makeStampedPart } from './parts.js';
import { makeSignPlane, addFloorText, addFloorLabel, uvPlane, FONT_CN, FONT_DISPLAY, FONT_MONO } from '../core/helpers.js';
import { createGlowSprite } from './effects.js';
import { createWorker, animateWorker } from './people.js';
import { motion } from '../core/motion.js';
import { frac as fpart } from '../core/rng.js';

export function buildStamping(ctx) {
  const { root, mats, T } = ctx;
  initParts(mats);
  const zone = { key: 'stamping', x0: -430, x1: -250, z0: -100, z1: 90, h: 23 };
  const g = new THREE.Group(); g.name = 'StampingShop'; root.add(g);

  // ---- Shell: sawtooth roof, solar bands, cutaway walls, trusses
  const solarBands = [
    { x0: -420, x1: -260, z0: -20, z1: 80 },
    { x0: -420, x1: -260, z0: -88, z1: -64 },
  ];
  const shell = createShopShell({
    parent: g, mats, T, zone, index: '01', name: '冲压车间', en: 'STAMPING SHOP', accentMat: 'stripeOrange', lowerMat: 'wallLower',
    roofSolarBands: solarBands, doorsSouth: [-404, -268],
    roofExtras: ({ roofBatch: rb, cx, cz, W, D, h, z0, z1, x0, x1 }) => {
      // linear skylight monitors along roof spine
      rb.boxAt(W * 0.62, 0.7, 3.2, 'parapet', cx, h + 0.8, cz - 34);
      rb.boxAt(W * 0.58, 0.16, 2.0, 'windowCool', cx, h + 1.14, cz - 34);
      rb.boxAt(W * 0.5, 0.6, 2.6, 'roofDark', x0 + W * 0.3, h + 0.74, cz + 38);
    },
  });
  const roofGroup = shell.roofGroup;
  // floor slab (top y = 0.06)
  {
    const geo = new THREE.PlaneGeometry(178, 188);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 178 / 12, uv.getY(i) * 188 / 12);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: T.concrete.clone(), roughness: 0.74, metalness: 0.06, color: 0xd9dcdd });
    mat.map.needsUpdate = true;
    const floor = new THREE.Mesh(geo, mat); floor.position.set(-340, 0.06, -5); floor.receiveShadow = true; g.add(floor);
  }
  // hazard texture floor strip along press fronts
  const hzMat = new THREE.MeshStandardMaterial({ map: T.hazard.clone(), roughness: 0.75 });
  hzMat.map.needsUpdate = true; hzMat.map.repeat.set(60, 1);
  const hz = new THREE.Mesh(uvPlane(160, 0.9, 1, 1), hzMat);
  hz.rotation.x = -Math.PI / 2; hz.position.set(-349, 0.072, -21.2); hz.receiveShadow = true; g.add(hz);

  const b = new StaticBatch(g, mats);

  // ============================================================ PRESS LINE
  const pressDefs = [
    { id: 'P1', x: -391, force: '2500 T', w: 15.2, d: 19.0, hCrown: 3.9, color: 'offWhite', servo: true },
    { id: 'P2', x: -364, force: '1200 T', w: 13.8, d: 18.2, hCrown: 3.4, color: 'machineGrey', servo: false },
    { id: 'P3', x: -337, force: '1200 T', w: 13.8, d: 18.2, hCrown: 3.4, color: 'machineGrey', servo: false },
    { id: 'P4', x: -310, force: '1200 T', w: 13.8, d: 18.2, hCrown: 3.4, color: 'machineGrey', servo: false },
    { id: 'P5', x: -283, force: '1200 T', w: 13.8, d: 18.2, hCrown: 3.4, color: 'machineGrey', servo: false },
  ];
  const slides = [];
  const slideGeoBig = new RoundedBoxGeometry(10.8, 1.8, 14.0, 2, 0.28);
  const slideGeoStd = new RoundedBoxGeometry(9.6, 1.7, 13.0, 2, 0.25);
  const dieGeoBig = new RoundedBoxGeometry(8.4, 1.55, 10.4, 2, 0.22);
  const dieGeoStd = new RoundedBoxGeometry(7.4, 1.45, 9.6, 2, 0.2);
  const zC = -42;

  for (const pd of pressDefs) {
    const { x: cx, w, d, hCrown, color } = pd;
    const big = pd.servo;
    // foundation & base
    b.boxAt(w + 1.4, 0.7, d + 1.4, 'concreteDark', cx, 0.35, zC, 0, 0, 0, true, true);
    b.boxAt(w - 0.6, 0.9, d - 1.2, 'machineDark', cx, 1.15, zC);
    b.boxAt(w - 0.4, 0.24, d - 1.0, 'stripeOrange', cx, 0.86, zC, 0, 0, 0, true, true);
    // hazard stripes around foundation
    for (let k = 0; k < 16; k++) b.boxAt(0.9, 0.06, 0.34, k % 2 ? 'safetyYellow' : 'black', cx - w / 2 - 0.05 + k * 0.98, 0.74, zC + d / 2 + 0.76, 0, 0, 0, false, false);
    // bolster + cushion pins + lower die
    const bolsterW = big ? 11.4 : 10.2, bolsterD = big ? 14.2 : 13.2;
    b.boxAt(bolsterW, 1.05, bolsterD, 'steelDark', cx, 2.12, zC);
    b.boxAt(bolsterW - 0.8, 0.18, bolsterD - 0.8, 'steel', cx, 2.7, zC);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cylAt(0.24, 0.24, 0.85, 10, 'chrome', cx + sx * (bolsterW * 0.32), 2.5, zC + sz * (bolsterD * 0.3));
    const lowerDieW = big ? 8.9 : 7.9, lowerDieD = big ? 11.2 : 10.3;
    b.add(new RoundedBoxGeometry(lowerDieW, 1.35, lowerDieD, 2, 0.2), 'machineBlue', cx, 3.85, zC, 0, 0, 0);
    b.boxAt(lowerDieW - 0.8, 0.16, lowerDieD - 0.8, 'steelDark', cx, 4.55, zC);
    // add vertical ribs / wear plates on lower die (south face)
    for (let k = -2; k <= 2; k++) b.boxAt(0.55, 1.05, 0.14, 'steel', cx + k * 1.45, 3.88, zC + lowerDieD / 2 + 0.02, 0, 0, 0, true, false);
    // columns
    const colW = big ? 2.0 : 1.75, colD = big ? 2.5 : 2.2, colTop = 12.4;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = cx + sx * (w / 2 - 1.25), pz = zC + sz * (d / 2 - 1.45);
      b.add(new RoundedBoxGeometry(colW, colTop - 1.5, colD, 2, 0.18), 'graphite', px, 1.5 + (colTop - 1.5) / 2, pz, 0, 0, 0);
      b.boxAt(colW + 0.16, 0.3, colD + 0.16, 'steelDark', px, 2.0, pz);
      b.boxAt(colW + 0.12, 0.22, colD + 0.12, 'stripeOrange', px, colTop - 0.5, pz);
      // chrome guide post beside column
      b.cylAt(0.16, 0.16, colTop - 2.4, 10, 'chrome', px - sx * 1.12, 2.4 + (colTop - 2.4) / 2, pz - sz * 1.45);
    }
    // crown
    const crownY = colTop + hCrown / 2 + 0.25;
    b.add(new RoundedBoxGeometry(w, hCrown, d, 3, 0.42), color, cx, crownY, zC, 0, 0, 0);
    b.boxAt(w - 0.8, 0.5, d - 1.0, 'graphite', cx, crownY + hCrown / 2 + 0.22, zC);
    b.boxAt(w + 0.2, 0.34, d + 0.2, 'stripeOrange', cx, crownY - hCrown / 2 + 0.08, zC);
    b.boxAt(w - 3.2, 0.22, 1.6, 'steelLight', cx, crownY + hCrown / 2 + 0.55, zC);
    // top service railing
    for (const rz of [zC - d / 2 + 1.0, zC + d / 2 - 1.0]) {
      b.boxAt(w - 1.4, 0.1, 0.08, 'safetyYellow', cx, crownY + hCrown / 2 + 1.55, rz, 0, 0, 0, false, false);
      for (let k = -2; k <= 2; k++) b.boxAt(0.08, 1.1, 0.08, 'safetyYellow', cx + k * (w - 2) / 4, crownY + hCrown / 2 + 1.0, rz, 0, 0, 0, false, false);
    }
    // crown front vent grilles
    for (let k = -2; k <= 2; k++) b.boxAt(0.14, 0.5, 0.08, 'graphite', cx - 4.2 + k * 2.1 > cx + 4.5 ? cx + 4.2 : cx - 4.2 + k * 2.1, crownY + 0.35, zC + d / 2 + 0.02, 0, 0, 0, false, false);
    // servo motors or flywheel housing on top
    if (pd.servo) {
      for (const sx of [-1, 1]) {
        b.cylAt(0.86, 0.86, 3.3, 18, 'robotOrange', cx + sx * 3.0, crownY + hCrown / 2 + 1.3, zC, Math.PI / 2, 0, 0);
        b.cylAt(0.96, 0.96, 0.25, 18, 'graphite', cx + sx * 3.0, crownY + hCrown / 2 + 1.3, zC + 1.7, Math.PI / 2, 0, 0);
        b.cylAt(0.96, 0.96, 0.25, 18, 'graphite', cx + sx * 3.0, crownY + hCrown / 2 + 1.3, zC - 1.7, Math.PI / 2, 0, 0);
        b.boxAt(2.2, 0.34, 3.6, 'graphite', cx + sx * 3.0, crownY + hCrown / 2 + 0.54, zC);
      }
    } else {
      b.boxAt(4.6, 1.15, 4.8, 'machineDark', cx, crownY + hCrown / 2 + 0.85, zC - 1.5);
      b.cylAt(1.15, 1.15, 5.6, 20, 'machineBlue', cx, crownY + hCrown / 2 + 1.45, zC + 2.4, 0, 0, Math.PI / 2);
      b.cylAt(0.45, 0.45, 5.8, 14, 'chrome', cx, crownY + hCrown / 2 + 1.45, zC + 2.4, 0, 0, Math.PI / 2);
    }
    // safety light curtain posts + HMI pedestal on south side
    for (const sx of [-1, 1]) {
      b.boxAt(0.22, 2.2, 0.22, 'safetyYellow', cx + sx * (w / 2 - 0.8), 1.15, zC + d / 2 + 1.5);
      b.boxAt(0.14, 1.8, 0.08, 'ledAmber', cx + sx * (w / 2 - 0.8), 1.2, zC + d / 2 + 1.62, 0, 0, 0, false, false);
    }
    b.boxAt(0.8, 1.15, 0.62, 'machineDark', cx + w / 2 + 0.2, 0.62, zC + d / 2 + 1.5);
    b.cylAt(0.07, 0.09, 1.1, 8, 'steelDark', cx + w / 2 + 0.2, 1.6, zC + d / 2 + 1.5);
    b.boxAt(0.95, 0.62, 0.12, 'screenCyan', cx + w / 2 + 0.2, 2.25, zC + d / 2 + 1.58, -0.18, 0, 0, false, false);
    // stack light
    b.cylAt(0.1, 0.1, 0.34, 10, 'steelDark', cx + w / 2 + 0.85, 2.8, zC + d / 2 + 1.3);
    b.cylAt(0.13, 0.13, 0.2, 12, 'ledGreen', cx + w / 2 + 0.85, 3.05, zC + d / 2 + 1.3, 0, 0, 0, false, false);
    b.cylAt(0.13, 0.13, 0.2, 12, 'ledAmber', cx + w / 2 + 0.85, 3.27, zC + d / 2 + 1.3, 0, 0, 0, false, false);
    b.cylAt(0.13, 0.13, 0.2, 12, 'ledRed', cx + w / 2 + 0.85, 3.49, zC + d / 2 + 1.3, 0, 0, 0, false, false);
    // hydraulic power unit north side
    b.boxAt(3.4, 1.4, 2.2, 'machineDark', cx - 2.2, 0.78, zC - d / 2 - 1.5);
    b.cylAt(0.45, 0.45, 1.2, 14, 'machineBlue', cx - 0.2, 1.2, zC - d / 2 - 1.5, 0, 0, Math.PI / 2);
    // press name board on crown front
    const board = makeSignPlane({
      w: 7.6, h: 1.8,
      lines: [
        { text: pd.id + '  ·  ' + pd.force, size: 0.46, color: '#ffffff', weight: 800, align: 'center', font: FONT_DISPLAY, gap: 0.02 },
        { text: big ? 'SERVO DIRECT TANDEM PRESS' : 'MECHANICAL TANDEM PRESS  ·  AETHER', size: 0.115, color: '#ff9256', weight: 700, align: 'center', font: FONT_DISPLAY },
      ],
      bg: 'rgba(11,17,24,0.92)', border: true, accent: '#ff6a2b', align: 'center',
    });
    board.position.set(cx - 1.4, crownY + 0.25, zC + d / 2 + 0.06);
    g.add(board);

    // moving slide + upper die
    const slide = new THREE.Mesh(big ? slideGeoBig : slideGeoStd, mats[color]);
    slide.castShadow = true; slide.receiveShadow = false;
    slide.position.set(cx, 8.9, zC); g.add(slide);
    const die = new THREE.Mesh(big ? dieGeoBig : dieGeoStd, mats.machineDark);
    die.castShadow = true; die.position.set(cx, 8.9 - 0.9 - 0.72, zC); g.add(die);
    const dieFace = new THREE.Mesh(new THREE.BoxGeometry(big ? 8.0 : 7.0, 0.22, big ? 10.0 : 9.2), mats.machineBlue);
    dieFace.position.set(cx, 8.9 - 0.9 - 0.72 - 0.88, zC); dieFace.castShadow = true; g.add(dieFace);
    // tie slide + die face in one group instead (for simpler animation)
    const grp = new THREE.Group(); grp.position.set(cx, 0, zC);
    slide.position.set(0, 8.9, 0); die.position.set(0, 8.9 - 1.62, 0); dieFace.position.set(0, 8.9 - 1.62 - 0.86, 0);
    g.add(grp); grp.add(slide, die, dieFace);
    slides.push({ grp, phase: slides.length * 0.35, big });
  }

  // ============================================================ COIL FEED LINE
  {
    const z = zC;
    // uncoiler housing
    b.boxAt(3.4, 2.9, 3.2, 'machineBlue', -427.2, 1.55, z);
    b.boxAt(3.6, 0.35, 3.4, 'stripeOrange', -427.2, 2.8, z);
    b.cylAt(0.34, 0.34, 1.6, 14, 'steelDark', -424.8, 2.75, z, Math.PI / 2, 0, 0);
    // steel coil (axis Z) + inner hole
    b.cylAt(1.68, 1.68, 1.78, 28, 'rimMat', -423.6, 2.85, z, Math.PI / 2, 0, 0, true, true);
    b.cylAt(0.55, 0.55, 1.86, 18, 'machineDark', -423.6, 2.85, z, Math.PI / 2, 0, 0, false, false);
    // coil car + saddle
    b.boxAt(4.0, 0.5, 3.4, 'safetyYellow', -423.6, 0.75, z);
    b.boxAt(3.4, 0.36, 3.0, 'graphite', -423.6, 0.36, z);
    b.cylAt(0.36, 0.36, 0.28, 12, 'rubber', -425, 0.36, z + 1.4, Math.PI / 2, 0, 0);
    b.cylAt(0.36, 0.36, 0.28, 12, 'rubber', -422.2, 0.36, z + 1.4, Math.PI / 2, 0, 0);
    // strip from coil to P1
    b.boxAt(25.5, 0.055, 1.5, 'steelLight', -409.6, 3.24, z);
    // blank exit roller table from shear (-401.4) into P1: rollers top 3.30, side guides, support legs
    for (const sz of [-0.86, 0.86]) b.boxAt(14.2, 0.16, 0.14, 'steelBlue', -393.3, 3.02, z + sz);
    for (let rx = -400.0; rx <= -386.8; rx += 0.6) b.cylAt(0.11, 0.11, 1.78, 10, 'chrome', rx, 3.19, z, Math.PI / 2, 0, 0);
    for (const px of [-399.6, -393.3, -387.0]) for (const sz of [-0.86, 0.86]) b.boxAt(0.16, 3.05, 0.16, 'steelBlue', px, 1.55, z + sz);
    for (const sz of [-0.84, 0.84]) b.boxAt(14.0, 0.10, 0.06, 'safetyYellow', -393.3, 3.36, z + sz, 0, 0, 0, true, false);
    // straightener / leveler
    b.boxAt(4.6, 2.4, 2.5, 'machineGrey', -414.2, 3.0, z);
    b.boxAt(4.7, 0.26, 2.6, 'stripeOrange', -414.2, 4.22, z);
    for (let k = 0; k < 5; k++) b.cylAt(0.19, 0.19, 2.2, 10, 'chrome', -416.0 + k * 0.9, 4.55 - (k % 2) * 0.38, z, Math.PI / 2, 0, 0);
    // servo feeder + measuring roll + shear
    b.boxAt(4.0, 2.1, 2.4, 'machineDark', -406.4, 3.0, z);
    b.boxAt(4.1, 0.24, 2.5, 'stripeOrange', -406.4, 4.12, z);
    b.cylAt(0.3, 0.3, 2.2, 12, 'chrome', -406.4, 4.48, z, Math.PI / 2, 0, 0);
    b.boxAt(1.4, 2.8, 2.6, 'machineBlue', -401.4, 3.0, z);
    b.boxAt(1.5, 0.3, 2.7, 'safetyYellow', -401.4, 4.5, z);
    // scrap conveyor pit
    b.boxAt(10, 0.25, 2.6, 'graphite', -392, 0.42, z - 12.5);
    b.boxAt(10, 0.25, 2.4, 'machineDark', -392, 0.42, z + 12.5);
    // control cabinet
    b.boxAt(1.2, 2.1, 0.8, 'white', -424.5, 1.15, z + 7.5);
    b.boxAt(0.7, 0.55, 0.06, 'screenCyan', -424.5, 1.65, z + 7.93, 0, 0, 0, false, false);
    // label
    const lbl = makeSignPlane({ w: 7.2, h: 1.8, lines: [
      { text: 'COIL FEED LINE', size: 0.34, color: '#ffffff', weight: 800, align: 'center', gap: 0.06 },
      { text: '开卷 · 矫直 · 落料  /  32 t · 1,880 mm', size: 0.16, color: '#ff9a5c', weight: 600, align: 'center', font: FONT_CN },
    ], bg: 'rgba(11,17,24,0.9)', border: true, align: 'center' });
    lbl.position.set(-418, 6.4, z + 2.2); g.add(lbl);
  }

  // ============================================================ COIL STORAGE (saddle racks)
  {
    for (let k = 0; k < 5; k++) {
      const cx = -414 + k * 19, cz = 52;
      b.boxAt(5.4, 0.36, 3.4, 'concreteDark', cx, 0.24, cz);
      b.boxAt(1.0, 1.0, 3.2, 'safetyYellow', cx - 1.3, 0.85, cz, 0, 0, 0.35);
      b.boxAt(1.0, 1.0, 3.2, 'safetyYellow', cx + 1.3, 0.85, cz, 0, 0, -0.35);
      b.cylAt(1.62, 1.62, 1.8, 26, 'rimMat', cx, 2.5, cz, Math.PI / 2, 0, 0, true, true);
      b.cylAt(0.52, 0.52, 1.88, 16, 'machineDark', cx, 2.5, cz, Math.PI / 2, 0, 0, false, false);
      // banding straps
      b.cylAt(1.66, 1.66, 0.12, 26, 'steelDark', cx + 0.5, 2.5, cz, Math.PI / 2, 0, 0, false, false);
      b.cylAt(1.66, 1.66, 0.12, 26, 'steelDark', cx - 0.5, 2.5, cz, Math.PI / 2, 0, 0, false, false);
    }
  }

  // ============================================================ DIE STORAGE (south wall)
  {
    const dieCenters = [-388, -367, -346, -325, -304];
    dieCenters.forEach((dx, i) => {
      const dz = 77.5, W = 15.5, H = 4.4, D = 6.4;
      // rack uprights & beams
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.boxAt(0.34, H, 0.34, 'rackBlue', dx + sx * (W / 2), H / 2 + 0.1, dz + sz * (D / 2));
      for (const yy of [0.45, 2.3, 4.2]) { b.boxAt(W, 0.26, 0.3, 'rackOrange', dx, yy, dz + D / 2); b.boxAt(W, 0.26, 0.3, 'rackOrange', dx, yy, dz - D / 2); }
      // dies stacked on lower level (two per bay)
      for (const sx of [-1, 1]) {
        const bx = dx + sx * 3.7;
        b.add(new RoundedBoxGeometry(6.4, 1.55, 5.2, 2, 0.18), i % 2 ? 'machineBlue' : 'machineTeal', bx, 1.5, dz);
        b.boxAt(5.6, 0.22, 4.5, 'steelDark', bx, 2.36, dz);
        b.boxAt(1.4, 0.45, 1.0, 'stripeOrange', bx - 2.0, 2.7, dz + 1.5);
        b.boxAt(1.4, 0.45, 1.0, 'stripeOrange', bx + 2.0, 2.7, dz + 1.5);
        if ((i + (sx > 0 ? 1 : 0)) % 2 === 0) {
          b.add(new RoundedBoxGeometry(5.4, 1.25, 4.6, 2, 0.16), 'machineGrey', bx, 3.55, dz);
          b.boxAt(4.6, 0.16, 3.8, 'steelDark', bx, 4.24, dz);
        }
      }
      addFloorLabel(g, 'DIE ' + (i + 1), dx, dz - 4.6, 9, 2.0, '#1e2731', 0.7, 0, 700);
    });
  }

  // ============================================================ WIP RACKS + FORKLIFT
  {
    for (let r = 0; r < 4; r++) {
      const rz = 6 + r * 15.5, rx = -263.5;
      // rack frame
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.boxAt(0.26, 4.6, 0.26, 'rackOrange', rx + sx * 6.6, 2.4, rz + sz * 1.5);
      for (const yy of [0.35, 2.35, 4.35]) { b.boxAt(13.4, 0.22, 0.24, 'rackBlue', rx, yy, rz + 1.5); b.boxAt(13.4, 0.22, 0.24, 'rackBlue', rx, yy, rz - 1.5); }
      for (const yy of [0.42, 2.42]) {
        // stacks of stamped steel panels / blanks
        for (let k = 0; k < 2; k++) {
          const px = rx - 3.2 + k * 6.4;
          b.boxAt(5.6, 0.38, 2.4, 'steelLight', px, yy + 0.32, rz);
          b.boxAt(5.3, 0.16, 2.1, 'steel', px, yy + 0.62, rz);
          b.boxAt(5.8, 0.09, 2.5, 'safetyYellow', px, yy + 0.52, rz);
        }
      }
      addFloorLabel(g, 'WIP-' + String.fromCharCode(65 + r), rx, rz - 3.2, 7, 1.5, '#1e2731', 0.65, 0, 700);
    }
    // forklift near racks
    const fx = -258, fz = 58.5, fy = 0.06;
    b.add(new RoundedBoxGeometry(2.9, 1.1, 1.35, 2, 0.2), 'safetyYellow', fx, fy + 0.95, fz, 0, 0.5, 0);
    b.boxAt(1.2, 0.9, 1.2, 'graphite', fx - 0.3, fy + 1.65, fz, 0, 0.5, 0);
    b.boxAt(1.05, 0.55, 1.15, 'glassCarDark', fx + 0.15, fy + 1.95, fz, 0, 0.5, 0);
    for (const s of [-1, 1]) {
      b.cylAt(0.42, 0.42, 0.34, 14, 'rubber', fx + 0.95 - 0.5 * s, fy + 0.42, fz + 0.72 * s, Math.PI / 2, 0, 0);
      b.cylAt(0.42, 0.42, 0.34, 14, 'rubber', fx - 0.95 - 0.5 * s, fy + 0.42, fz + 0.72 * s, Math.PI / 2, 0, 0);
    }
    b.boxAt(0.26, 2.6, 0.26, 'graphite', fx + 1.35, fy + 1.4, fz + 0.46, 0, 0.5, -0.12);
    b.boxAt(0.26, 2.6, 0.26, 'graphite', fx + 1.35, fy + 1.4, fz - 0.46, 0, 0.5, -0.12);
    b.boxAt(1.5, 0.1, 0.18, 'steelDark', fx + 2.0, fy + 0.4, fz + 0.35, 0, 0.5, 0);
    b.boxAt(1.5, 0.1, 0.18, 'steelDark', fx + 2.0, fy + 0.4, fz - 0.35, 0, 0.5, 0);
    b.cylAt(0.09, 0.09, 0.2, 8, 'ledAmber', fx - 0.4, fy + 2.32, fz, 0, 0, 0, false, false);
  }

  // ============================================================ MEZZANINE CONTROL ROOM (SE corner)
  {
    const x0 = -288, x1 = -252, z0 = 66, z1 = 88, y0 = 0.1;
    // steel frame + floor
    for (const px of [x0, x0 + 12, x1]) for (const pz of [z0, z1]) b.boxAt(0.4, 4.4, 0.4, 'steelBlue', px, 2.3, pz);
    b.boxAt(x1 - x0, 0.35, z1 - z0, 'concreteLight', (x0 + x1) / 2, 4.55, (z0 + z1) / 2);
    b.boxAt(x1 - x0 + 0.6, 0.2, z1 - z0 + 0.6, 'stripeOrange', (x0 + x1) / 2, 4.82, (z0 + z1) / 2);
    // upper roof & walls
    b.boxAt(x1 - x0 + 1.2, 0.3, z1 - z0 + 1.2, 'white', (x0 + x1) / 2, 8.55, (z0 + z1) / 2);
    b.boxAt(x1 - x0 + 1.3, 0.16, z1 - z0 + 1.3, 'stripeCyan', (x0 + x1) / 2, 8.74, (z0 + z1) / 2);
    // solid lower walls
    b.boxAt(x1 - x0, 3.4, 0.3, 'wallPanelGrey', (x0 + x1) / 2, 6.7, z0 + 0.2);
    b.boxAt(0.3, 3.4, z1 - z0, 'wallPanelGrey', x0 + 0.2, 6.7, (z0 + z1) / 2);
    // interior desk glow + monitor shapes
    b.boxAt(11, 0.9, 0.9, 'graphite', -270, 5.25, 80);
    for (let k = 0; k < 4; k++) b.boxAt(1.8, 0.75, 0.1, k % 2 ? 'screenCyan' : 'screenAmber', -275.5 + k * 3.0, 6.05, 79.7, -0.12, 0, 0, false, false);
    b.boxAt(x1 - x0 - 2, 0.1, 2.2, 'lampWarm', (x0 + x1) / 2, 8.3, (z0 + z1) / 2, 0, 0, 0, false, false);
    // glass front (south + east)
    const gm = mats.glass.clone(); gm.opacity = 0.32;
    const gf = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.6, 3.2), gm); gf.position.set((x0 + x1) / 2, 6.65, z1); g.add(gf);
    const ge = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0 - 0.6, 3.2), gm); ge.rotation.y = Math.PI / 2; ge.position.set(x1, 6.65, (z0 + z1) / 2); g.add(ge);
    // frame mullions
    for (let k = 0; k <= 3; k++) b.boxAt(0.12, 3.3, 0.12, 'graphite', x0 + k * (x1 - x0) / 3, 6.65, z1 + 0.06);
    for (let k = 0; k <= 2; k++) b.boxAt(0.12, 3.3, 0.12, 'graphite', x1 + 0.06, 6.65, z0 + k * (z1 - z0) / 2);
    // staircase (simple stringer + steps)
    for (let k = 0; k < 11; k++) b.boxAt(4.2, 0.12, 0.56, 'steelDark', x0 - 2.2, 4.2 - k * 0.37, z0 + 2 + k * 0.6);
    // control room sign
    const sign = makeSignPlane({ w: 16, h: 2.0, lines: [
      { text: '冲压线中控室  ·  STAMPING LINE CONTROL', size: 0.34, color: '#ffffff', weight: 700, align: 'center', font: FONT_CN },
      { text: 'OEE 91.4%   ·   SPm 16.2   ·   LINE READY', size: 0.2, color: '#3ee6a6', weight: 700, align: 'center', font: FONT_MONO },
    ], bg: 'rgba(11,17,24,0.92)', border: true, accent: '#ff6a2b', align: 'center' });
    sign.position.set(-270, 8.78, 77.3); sign.rotation.x = -0.5; g.add(sign);
  }

  // ============================================================ FLOOR MARKINGS + DECALS
  // walkway lines along aisle z=8..20
  for (const zz of [8, 21]) bNoShadowL(b, -426, -254, zz, 'safetyYellow');
  // station labels in front of presses
  pressDefs.forEach((pd) => {
    addFloorLabel(g, pd.id + ' · ' + pd.force, pd.x, -27.3, 9.5, 1.8, '#f6f7f8', 0.9, 0, 800);
  });
  addFloorText(g, { text: 'STAMPING SHOP  ·  冲压车间', sub: '2500T SERVO + 4 × 1200T TANDEM LINE  /  16 spm', x: -342, z: 66, w: 62, h: 15.5, color: '#f2f4f6', opacity: 0.78, subColor: '#f2f4f6', rot: 0 });

  // ============================================================ PENDANT / HANGING BOARDS
  function addHangingBoard(text, sub, rows, x, y, z, w = 10, h = 4.2) {
    const board = makeBoardLocal({ w, h, title: text, sub, rows });
    board.position.set(x, y, z); g.add(board);
    // suspension wires
    b.boxAt(0.05, 3.2, 0.05, 'steelDark', x - w * 0.35, y + h / 2 + 1.6, z, 0, 0, 0, false, false);
    b.boxAt(0.05, 3.2, 0.05, 'steelDark', x + w * 0.35, y + h / 2 + 1.6, z, 0, 0, 0, false, false);
  }
  addHangingBoard('伺服冲压线  STAMPING LINE', 'LIVE · OEE 91.4%', [
    { label: '当前节拍', value: '16.2 spm' }, { label: '今日冲次', value: '18,420' }, { label: '在产零件', value: 'E7 侧围外板' },
  ], -343, 10.9, -19.5, 11.5, 4.6);

  // ============================================================ ROBOTS (transfer + destacker)
  const robots = [];
  const gapXs = [-377.5, -350.5, -323.5, -296.5];
  // real stamped automotive panels carried by each robot (flat on the gripper / suction frame)
  function carryRealPart(rb, kind) {
    const wrap = new THREE.Group();
    const inner = new THREE.Group();
    if (kind === 'blank') {
      const p = makeStampedPart('blank'); p.scale.setScalar(1.12); inner.add(p); wrap.add(inner);
    } else if (kind === 'hood') {
      const p = makeStampedPart('hood'); p.position.set(-1.67, -0.94, 0); p.scale.setScalar(1.06); inner.add(p); inner.rotation.x = -Math.PI / 2; wrap.add(inner);
    } else if (kind === 'fender') {
      const p = makeStampedPart('fender'); p.position.set(-1.67, -0.69, -0.85); p.scale.setScalar(1.18); inner.add(p); inner.rotation.x = -Math.PI / 2; wrap.add(inner);
    } else {
      const p = makeStampedPart('door'); p.position.set(-0.45, -0.96, -0.82); p.scale.setScalar(1.05); inner.add(p); inner.rotation.x = -Math.PI / 2; wrap.add(inner);
    }
    wrap.position.set(0, 0.94, 0);
    rb.userData.j.j6.add(wrap);
  }
  const carriedKinds = ['hood', 'fender', 'door', 'hood'];
  gapXs.forEach((rx, i) => {
    const rb = createRobot({ color: 'robotYellow', tool: 'gripper', style: 'transfer', phase: i * 1.4, scale: 0.8, baseYaw: -Math.PI / 2 });
    rb.position.set(rx, 0.08, -56.5); carryRealPart(rb, carriedKinds[i]); g.add(rb); robots.push(rb);
  });
  {
    const rb = createRobot({ color: 'robotOrange', tool: 'suction', style: 'pick', phase: 2.2, scale: 0.82, baseYaw: -Math.PI * 0.5 });
    rb.position.set(-263.5, 0.08, -34); carryRealPart(rb, 'blank'); g.add(rb); robots.push(rb);
  }

  // ---------------------------------------------------------------- LIVE PRODUCTION: blanks, moving forklift, workers
  const blankMeshes = [];
  const blankProto = makeStampedPart('blank');
  for (let i = 0; i < 2; i++) {
    const m = blankProto.clone(true); m.scale.setScalar(1.18); m.castShadow = true; g.add(m); blankMeshes.push(m);
  }
  function buildMovingForklift() {
    const fg = new THREE.Group();
    const fb = new StaticBatch(fg, mats);
    fb.add(new RoundedBoxGeometry(2.95, 1.15, 1.38, 2, 0.16), 'safetyYellow', 0, 0.95, 0);
    fb.add(new RoundedBoxGeometry(0.95, 1.05, 1.32, 2, 0.14), 'graphite', -1.05, 0.86, 0);
    fb.boxAt(0.95, 0.95, 1.2, 'machineDark', -0.25, 1.62, 0);
    fb.boxAt(1.0, 0.52, 1.16, 'glassCarDark', 0.08, 1.98, 0);
    for (const sx of [-1.2, 0.32]) for (const sz of [-0.62, 0.62]) fb.boxAt(0.1, 1.6, 0.1, 'graphite', sx, 1.95, sz);
    fb.boxAt(2.0, 0.12, 1.45, 'graphite', -0.42, 2.8, 0);
    for (const sz of [-0.45, 0.45]) fb.boxAt(0.2, 2.95, 0.2, 'graphite', 1.33, 1.85, sz);
    for (let k = 0; k < 5; k++) fb.boxAt(0.1, 0.12, 0.98, 'steelDark', 1.42, 0.8 + k * 0.52, 0);
    fb.boxAt(0.2, 1.1, 1.12, 'machineDark', 1.56, 1.2, 0);
    for (const sz of [-0.35, 0.35]) fb.boxAt(1.65, 0.1, 0.18, 'steelDark', 2.38, 0.74, sz);
    for (const sx of [-0.98, 0.98]) for (const sz of [-0.72, 0.72]) fb.cylAt(0.42, 0.42, 0.34, 14, 'rubber', sx, 0.42, sz, Math.PI / 2, 0, 0);
    fb.cylAt(0.1, 0.1, 0.24, 8, 'ledAmber', -0.55, 2.95, 0, 0, 0, 0, false, false);
    // cargo: strapped stack of 5 stamped panels resting directly on the forks (fork top 0.79)
    for (let k = 0; k < 5; k++) {
      fb.add(new RoundedBoxGeometry(2.35, 0.085, 1.14, 2, 0.04), k === 0 ? 'machineGrey' : 'steelLight', 2.42, 0.8325 + k * 0.085, 0);
    }
    fb.boxAt(0.08, 0.50, 1.16, 'rackOrange', 2.62, 1.0, 0);
    fb.flush();
    return fg;
  }
  const forklift = buildMovingForklift(); g.add(forklift);
  const workers = [];
  const addW = (x, z, tx, tz, pose, suit, helmet) => {
    const w = createWorker({ pose, suit, helmet }); w.position.set(x, 0.08, z); w.rotation.y = Math.atan2(-(tz - z), tx - x); g.add(w); workers.push({ w, phase: x * 0.3 + z * 0.1 });
  };
  addW(-378.5, -19.4, -392, -32, 'tablet', 0x2e65ad, 0xffffff);
  addW(-349.0, -19.2, -350, -34, 'inspect', 0x245a92, 0xf2b90f);
  addW(-255.5, 26.5, -263.5, 26.5, 'work', 0x2e65ad, 0xf2b90f);
  addW(-414.0, 24.0, -418.0, 14.0, 'tablet', 0x245a92, 0xffffff);

  // ============================================================ OVERHEAD BRIDGE CRANES (2 × 50 t)
  const cranes = [];
  const craneSpecs = [{ x: -326, z: 28, rangeX: 34, speed: 0.12, phase: 0.3, color: 'safetyYellow' }, { x: -386, z: 6, rangeX: 22, speed: 0.09, phase: 1.7, color: 'safetyYellow' }];
  const railY = 16.9, girderY = 18.25, spanZ0 = -97.5, spanZ1 = 87.5, spanLen = spanZ1 - spanZ0;
  for (const zz of [spanZ0, spanZ1]) {
    b.boxAt(176, 1.1, 0.9, 'steelBlue', -340, railY, zz);
    b.boxAt(176, 0.16, 1.1, 'safetyYellow', -340, railY + 0.6, zz, 0, 0, 0, true, false);
    for (let x = -426; x <= -254; x += 12) b.boxAt(0.32, 1.9, 0.32, 'steelBlue', x, railY - 0.95, zz);
  }
  craneSpecs.forEach((cs, idx) => {
    const cg = new THREE.Group(); cg.position.set(cs.x, 0, 0); g.add(cg);
    const bridge = new THREE.Group(); cg.add(bridge);
    // end trucks + walkway + operator cab
    const endTrucks = [spanZ0, spanZ1];
    const staticB = new StaticBatch(bridge, mats);
    for (const ez of endTrucks) {
      staticB.boxAt(4.6, 0.62, 1.4, 'safetyYellow', 0, railY + 0.95, ez);
      staticB.boxAt(1.0, 0.42, 0.9, 'graphite', -1.4, railY + 0.98, ez, 0, 0, 0, true, false);
      staticB.boxAt(1.0, 0.42, 0.9, 'graphite', 1.4, railY + 0.98, ez, 0, 0, 0, true, false);
    }
    // main girders
    for (const sx of [-1.15, 1.15]) {
      staticB.boxAt(1.05, 0.95, spanLen, 'safetyYellow', sx, girderY, (spanZ0 + spanZ1) / 2);
      staticB.boxAt(1.15, 0.12, spanLen, 'graphite', sx, girderY + 0.52, (spanZ0 + spanZ1) / 2, 0, 0, 0, true, false);
    }
    // walkway along one girder
    staticB.boxAt(0.9, 0.08, spanLen - 4, 'steelDark', -2.15, girderY + 0.05, (spanZ0 + spanZ1) / 2);
    for (let z = spanZ0 + 4; z <= spanZ1 - 4; z += 8) staticB.boxAt(0.08, 1.1, 0.08, 'safetyYellow', -2.55, girderY + 0.6, z, 0, 0, 0, false, false);
    staticB.boxAt(0.07, 0.08, spanLen - 4, 'safetyYellow', -2.55, girderY + 1.15, (spanZ0 + spanZ1) / 2, 0, 0, 0, false, false);
    // festoon rails + cable loops along outside
    staticB.boxAt(0.3, 0.28, spanLen - 2, 'steelDark', 2.3, girderY + 0.42, (spanZ0 + spanZ1) / 2);
    staticB.flush();

    // trolley group
    const trolley = new THREE.Group(); const tz0 = cs.z; trolley.position.set(0, 0, tz0); bridge.add(trolley);
    const tb = new StaticBatch(trolley, mats);
    tb.boxAt(4.2, 0.85, 3.8, 'machineDark', 0, 19.2, 0);
    tb.boxAt(4.4, 0.22, 4.0, 'stripeOrange', 0, 19.72, 0);
    tb.boxAt(1.1, 1.05, 1.7, 'machineBlue', 1.6, 19.35, 1.2);
    tb.boxAt(0.4, 0.4, 2.6, 'steel', -0.8, 19.55, 0);
    // operator cab slung under trolley side
    tb.boxAt(2.1, 2.1, 2.3, 'safetyYellow', -2.5, 16.8, 0.4);
    tb.boxAt(1.7, 0.9, 0.1, 'glassCarDark', -2.5, 17.05, 1.58, 0, 0, 0);
    tb.boxAt(2.15, 0.2, 2.35, 'graphite', -2.5, 15.75, 0.4);
    tb.flush();
    const cabHang = new THREE.Mesh(mergeG([gBox(0.32, 1.6, 0.32, -2.5, 18.2, -0.4), gBox(0.32, 1.6, 0.32, -2.5, 18.2, 1.2)]), mats.steelDark);
    cabHang.castShadow = true; trolley.add(cabHang);

    // cables (origin at top; scale.y stretches down) + hook group
    const cable = new THREE.Mesh(mergeG([gBox(0.07, 1, 0.07, -0.26, -0.5, 0), gBox(0.07, 1, 0.07, 0.26, -0.5, 0)]), mats.steelDark);
    cable.position.set(0, 18.78, 0); cable.castShadow = false; trolley.add(cable);
    const hookG = new THREE.Group(); trolley.add(hookG);
    const hb = new StaticBatch(hookG, mats);
    hb.boxAt(1.05, 1.15, 0.8, 'safetyYellow', 0, 0.55, 0);
    hb.boxAt(1.1, 0.25, 0.86, 'graphite', 0, 1.15, 0, 0, 0, 0, true, false);
    hb.cylAt(0.15, 0.15, 0.6, 10, 'steelDark', 0, 1.5, 0);
    hb.cylAt(0.42, 0.42, 0.26, 16, 'graphite', 0, 1.95, 0);
    hb.cylAt(0.42, 0.42, 0.26, 16, 'graphite', 0, -0.25, 0);
    // hook
    const hookCurve = new THREE.TorusGeometry(0.35, 0.11, 8, 16, Math.PI * 1.45);
    hb.add(hookCurve, 'steelDark', 0, 2.25, 0, 0, 0, Math.PI * 0.9);
    hb.boxAt(0.18, 0.6, 0.18, 'steelDark', 0.26, 2.5, 0, 0, 0, -0.25);
    hb.flush();
    cranes.push({ group: cg, bridge, trolley, cable, hook: hookG, spec: cs, x: cs.x, tz: cs.z });
  });

  // helper local functions
  function makeBoardLocal({ w, h, title, sub, rows }) {
    // canvas board texture (same visual language as helpers.makeBoard)
    const c = document.createElement('canvas'); c.width = 768; c.height = Math.round(768 * h / w);
    const x2 = c.getContext('2d'), W = c.width, H = c.height;
    x2.fillStyle = 'rgba(6,12,20,0.94)'; x2.fillRect(0, 0, W, H);
    const gr = x2.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(55,213,230,0.15)'); gr.addColorStop(1, 'rgba(255,106,43,0.1)'); x2.fillStyle = gr; x2.fillRect(0, 0, W, H);
    x2.strokeStyle = 'rgba(255,255,255,0.25)'; x2.lineWidth = 5; x2.strokeRect(5, 5, W - 10, H - 10);
    x2.fillStyle = '#ff6a2b'; x2.fillRect(5, 5, 14, H - 10);
    x2.fillStyle = '#ffffff'; x2.font = '700 ' + Math.round(H * 0.2) + 'px ' + FONT_CN; x2.textBaseline = 'top'; x2.fillText(title, 36, H * 0.1);
    x2.textAlign = 'right'; x2.fillStyle = '#37d5e6'; x2.font = '600 ' + Math.round(H * 0.105) + 'px ' + FONT_MONO; x2.fillText(sub, W - 24, H * 0.14);
    x2.textAlign = 'left';
    rows.forEach((r, i) => {
      const y = H * 0.44 + i * H * 0.155;
      x2.fillStyle = 'rgba(255,255,255,0.08)'; x2.fillRect(34, y + H * 0.135, W - 68, 2);
      x2.fillStyle = '#b9c6d4'; x2.font = '600 ' + Math.round(H * 0.115) + 'px ' + FONT_CN; x2.fillText(r.label, 36, y);
      x2.textAlign = 'right'; x2.fillStyle = '#ffffff'; x2.font = '700 ' + Math.round(H * 0.135) + 'px ' + FONT_DISPLAY; x2.fillText(r.value, W - 32, y - 2); x2.textAlign = 'left';
    });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: true });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  }

  b.flush();

  // ============================================================ SAFETY FENCING (semi-transparent mesh)
  const fencePlaneMat = mats.fenceMat;
  const addFence = (x0, x1, z, h = 2.3) => {
    const len = x1 - x0;
    const m = new THREE.Mesh(uvPlane(len, h, len / 1.7, h / 1.7), fencePlaneMat);
    m.position.set((x0 + x1) / 2, 0.08 + h / 2, z); m.castShadow = false; g.add(m);
  };
  const addFenceZ = (z0, z1, x, h = 2.3) => {
    const len = z1 - z0;
    const m = new THREE.Mesh(uvPlane(len, h, len / 1.7, h / 1.7), fencePlaneMat);
    m.rotation.y = Math.PI / 2; m.position.set(x, 0.08 + h / 2, (z0 + z1) / 2); m.castShadow = false; g.add(m);
  };
  addFence(-431, -267, -21.5); addFence(-431, -267, -61.5);
  addFenceZ(-61.5, -21.5, -431); addFenceZ(-61.5, -21.5, -267);
  // fence posts & top rails
  const fb = new StaticBatch(g, mats);
  for (let x = -431; x <= -266.9; x += 4.1) for (const z of [-21.5, -61.5]) fb.boxAt(0.1, 2.4, 0.1, 'safetyYellow', x, 1.28, z, 0, 0, 0, false, false);
  for (let z = -61.5; z <= -21.4; z += 4.0) for (const x of [-431, -267]) fb.boxAt(0.1, 2.4, 0.1, 'safetyYellow', x, 1.28, z, 0, 0, 0, false, false);
  for (const z of [-21.5, -61.5]) fb.boxAt(164, 0.08, 0.08, 'stripeOrange', -349, 2.49, z, 0, 0, 0, false, false);
  for (const x of [-431, -267]) fb.boxAt(0.08, 0.08, 40, 'stripeOrange', x, 2.49, -41.5, 0, 0, 0, false, false);
  fb.flush();

  // ============================================================ EXTERIOR ROOF STACKS / VENTS
  // (roof skin is hidden in cutaway; these vent stacks remain visible near walls)
  const eb = new StaticBatch(g, mats);
  for (const [vx, vz] of [[-416, 74], [-400, 74], [-340, 78], [-300, 78]]) {
    eb.cylAt(0.9, 0.9, 2.6, 14, 'wallPanelGrey', vx, 23.6, vz);
    eb.cylAt(1.1, 1.1, 0.3, 14, 'steelDark', vx, 25.05, vz);
  }
  eb.flush();

  // ============================================================ UPDATE
  let lastPhase = 0;
  function update(t, dt) {
    // press strokes
    for (const s of slides) {
      const p = (Math.sin(t * Math.PI * 2 * 0.85 + s.phase) + 1) * 0.5;
      // dwell & quick return feel (ease slightly)
      const e = p * p * (3 - 2 * p);
      s.grp.position.y = -(0.25 + e * 0.72) * 1.15 + 0.3;
    }
    // robots
    for (const rb of robots) animateRobot(rb, t);
    // moving blanks on coil feed line sliding into P1
    for (let i = 0; i < blankMeshes.length; i++) {
      const q = fpart(t * 0.42 + i * 0.5);
      // cut blanks travel from the shear (-399.8) on the exit roller table into P1; bottom rests on roller top 3.30
      blankMeshes[i].position.set(-399.8 + q * 12.6, 3.313, -42);
      blankMeshes[i].visible = q < 0.96;
    }
    // forklift: outbound -> turn -> inbound -> turn (foreground aisle)
    {
      const cyc = ((t + 3) % 26 + 26) % 26;
      let fx, fry;
      if (cyc < 10.5) { fx = -404 + (cyc / 10.5) * 52; fry = 0; }
      else if (cyc < 13) { fx = -352; fry = ((cyc - 10.5) / 2.5) * Math.PI; }
      else if (cyc < 23.5) { fx = -352 - ((cyc - 13) / 10.5) * 52; fry = Math.PI; }
      else { fx = -404; fry = Math.PI + ((cyc - 23.5) / 2.5) * Math.PI; }
      forklift.position.set(fx, 0.08, 13.8); forklift.rotation.y = fry;
    }
    for (const w of workers) animateWorker(w.w, t, w.phase);
    // cranes
    for (const c of cranes) {
      const s = c.spec;
      const px = s.x + Math.sin(t * s.speed + s.phase) * s.rangeX;
      const tz = s.z + Math.sin(t * s.speed * 0.7 + s.phase * 2.1) * 34;
      c.group.position.x = px;
      c.trolley.position.z = tz;
      const hookY = 10.2 + (Math.sin(t * 0.35 + s.phase) * 0.5 + 0.5) * 4.0;
      c.hook.position.y = hookY;
      c.cable.scale.y = Math.max(0.5, 18.78 - hookY - 1.25);
    }
    ctx.currentUpdate && ctx.currentUpdate(zone.key, t);
  }
  ctx.updatables.push(update);

  // live-motion audit probes
  const _tip = new THREE.Vector3();
  motion(ctx, 'stamping', 'press_P1_slide_y', () => slides[0].grp.position.y);
  motion(ctx, 'stamping', 'transfer_robot_1_tip_x', () => getRobotTip(robots[0], _tip).x);
  motion(ctx, 'stamping', 'coil_blank_feed_x', () => blankMeshes[0].position.x);
  motion(ctx, 'stamping', 'forklift_x', () => forklift.position.x);
  motion(ctx, 'stamping', 'stamping_worker_arm_z', () => workers[2].w.userData.arms[0].rotation.z);
  motion(ctx, 'stamping', 'overhead_crane_x', () => cranes[0].group.position.x);

  return { key: 'stamping', group: g, shell, update, overheadGroups: cranes.map((c) => c.group) };
}

// ---- local tiny geometry helpers
function gBox(w, h, d, x, y, z, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(m); return geo;
}
function mergeG(list) {
  // simple merge for box geos (non-indexed for safety)
  const cleaned = list.map(g => { const x = g.index ? g.toNonIndexed() : g; return x; });
  const pos = [];
  for (const g of cleaned) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) pos.push(a[i]); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}
function bNoShadowL(batch, x0, x1, z, mat) {
  // yellow walkway strips (also draw a parallel lane)
  batch.boxAt(x1 - x0, 0.025, 0.2, mat, (x0 + x1) / 2, 0.072, z, 0, 0, 0, false, false);
  batch.boxAt(x1 - x0, 0.025, 0.2, mat, (x0 + x1) / 2, 0.072, z + 4.4, 0, 0, 0, false, false);
}
