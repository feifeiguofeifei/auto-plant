import * as THREE from 'three';
import { StaticBatch } from '../core/batch.js';
import { uvPlane, makeSignPlane, FONT_CN, FONT_DISPLAY } from '../core/helpers.js';

const solarMatCache = new WeakMap();
function getSolarMaterial(T) {
  if (!solarMatCache.has(T)) {
    solarMatCache.set(T, new THREE.MeshStandardMaterial({ map: T.solar, roughness: 0.22, metalness: 0.45, envMapIntensity: 1.15 }));
  }
  return solarMatCache.get(T);
}

// Solar panel array helper (instanced). Fills an axis-aligned roof band with tilted modules.
export function addSolarArray(parent, T, { x0, x1, z0, z1, baseY, panelW = 3.3, panelD = 2.05, gapX = 0.28, rowGap = 1.5, tilt = 0.34, offsetPhase = 0 }) {
  const projected = panelD * Math.cos(tilt);
  const nX = Math.max(0, Math.floor((x1 - x0) / (panelW + gapX)));
  const nZ = Math.max(0, Math.floor((z1 - z0 + rowGap) / (projected + rowGap)));
  if (!nX || !nZ) return null;
  const total = nX * nZ;
  const geo = new THREE.PlaneGeometry(panelW, panelD);
  const im = new THREE.InstancedMesh(geo, getSolarMaterial(T), total);
  const dummy = new THREE.Object3D();
  const stepX = (x1 - x0) / nX, stepZ = (z1 - z0) / nZ;
  const spanX = stepX - gapX;
  let i = 0;
  const tiltSin = Math.sin(tilt) * panelD * 0.5;
  for (let rz = 0; rz < nZ; rz++) {
    for (let rx = 0; rx < nX; rx++) {
      const x = x0 + stepX * (rx + 0.5) + ((offsetPhase + rz) % 2 ? 0 : 0);
      const z = z0 + stepZ * (rz + 0.5);
      dummy.position.set(x, baseY + 0.42 + tiltSin * 0.55, z);
      dummy.rotation.set(-Math.PI / 2 + tilt, 0, 0);
      dummy.scale.set(spanX / panelW, 1, 1);
      dummy.updateMatrix();
      im.setMatrixAt(i++, dummy.matrix);
    }
  }
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = true; im.receiveShadow = false;
  im.name = 'SolarArray';
  im.computeBoundingSphere();
  parent.add(im);
  return im;
}

/**
 * Industrial shop shell with full exterior, trusses, cutaway walls, roof, solar & signage.
 * Returns visibility groups which the scene manager toggles between solid / cutaway.
 */
export function createShopShell({
  parent, mats, T, zone, index = '01', name = '车间', en = 'SHOP',
  accentMat = 'stripeOrange', lowerMat = 'wallLower', roofSolarBands = [], roofStyle = 'flat',
  cutHeight = 3.8, signage = true, doorsSouth = [], roofExtras = null, solarBaseY = null, roofTint = 1.0,
  roofInset = 10, skylightsX = null, signSide = 'south',
}) {
  const { x0, x1, z0, z1, h } = zone;
  const W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;

  const lowerGroup = new THREE.Group(); lowerGroup.name = zone.key + ':lower';
  const upperGroup = new THREE.Group(); upperGroup.name = zone.key + ':upper';
  const cutGroup = new THREE.Group(); cutGroup.name = zone.key + ':cut';
  const roofGroup = new THREE.Group(); roofGroup.name = zone.key + ':roof';
  const trussGroup = new THREE.Group(); trussGroup.name = zone.key + ':trusses';
  const trussInnerGroup = new THREE.Group(); trussInnerGroup.name = zone.key + ':trussesInner';
  parent.add(lowerGroup, upperGroup, cutGroup, roofGroup, trussGroup, trussInnerGroup);

  // ---------------- LOWER WALLS (always visible) ----------------
  const lb = new StaticBatch(lowerGroup, mats);
  const t = 0.42;
  // four perimeter bands
  lb.boxAt(W + t * 2, cutHeight, t, lowerMat, cx, cutHeight / 2, z1 + t / 2, 0, 0, 0, true, true);
  lb.boxAt(W + t * 2, cutHeight, t, lowerMat, cx, cutHeight / 2, z0 - t / 2, 0, 0, 0, true, true);
  lb.boxAt(t, cutHeight, D, lowerMat, x0 - t / 2, cutHeight / 2, cz, 0, 0, 0, true, true);
  lb.boxAt(t, cutHeight, D, lowerMat, x1 + t / 2, cutHeight / 2, cz, 0, 0, 0, true, true);
  // plinth
  lb.boxAt(W + 1.0, 0.55, 0.72, 'concreteDark', cx, 0.275, z1 + 0.3, 0, 0, 0, false, true);
  lb.boxAt(W + 1.0, 0.55, 0.72, 'concreteDark', cx, 0.275, z0 - 0.3, 0, 0, 0, false, true);
  lb.boxAt(0.72, 0.55, D, 'concreteDark', x0 - 0.3, 0.275, cz, 0, 0, 0, false, true);
  lb.boxAt(0.72, 0.55, D, 'concreteDark', x1 + 0.3, 0.275, cz, 0, 0, 0, false, true);
  // accent stripe all around at y = 2.95..3.28
  lb.boxAt(W + t * 2 + 0.12, 0.34, 0.10, accentMat, cx, 3.08, z1 + t + 0.03, 0, 0, 0, true, true);
  lb.boxAt(W + t * 2 + 0.12, 0.34, 0.10, accentMat, cx, 3.08, z0 - t - 0.03, 0, 0, 0, true, true);
  lb.boxAt(0.10, 0.34, D, accentMat, x0 - t - 0.03, 3.08, cz, 0, 0, 0, true, true);
  lb.boxAt(0.10, 0.34, D, accentMat, x1 + t + 0.03, 3.08, cz, 0, 0, 0, true, true);
  // lower wall panel seams (vertical insets) every 12 m
  for (let x = x0 + 12; x < x1 - 4; x += 12) {
    lb.boxAt(0.16, cutHeight - 0.7, 0.07, 'wallTrim', x, cutHeight / 2 + 0.2, z1 + t + 0.035, 0, 0, 0, true, true);
  }
  // south facade doors / entrances
  doorsSouth.forEach((dx, i) => {
    const dw = 9, dh = 3.25;
    lb.boxAt(dw, dh, 0.14, 'wallTrim', dx, dh / 2 + 0.05, z1 + t + 0.05, 0, 0, 0, true, true);
    lb.boxAt(dw - 0.9, dh - 0.7, 0.08, 'machineGrey', dx, dh / 2 + 0.05, z1 + t + 0.13, 0, 0, 0, true, true);
    // horizontal slats
    for (let k = 0; k < 5; k++) lb.boxAt(dw - 1.1, 0.07, 0.06, 'steelDark', dx, 0.55 + k * 0.52, z1 + t + 0.18, 0, 0, 0, true, false);
    // frame
    lb.boxAt(dw + 0.5, 0.32, 0.26, accentMat, dx, dh + 0.25, z1 + t + 0.04, 0, 0, 0, true, true);
    lb.boxAt(0.32, dh + 0.4, 0.26, accentMat, dx - dw / 2 - 0.2, dh / 2 + 0.1, z1 + t + 0.04, 0, 0, 0, true, true);
    lb.boxAt(0.32, dh + 0.4, 0.26, accentMat, dx + dw / 2 + 0.2, dh / 2 + 0.1, z1 + t + 0.04, 0, 0, 0, true, true);
  });
  lb.flush();

  // ---------------- UPPER WALLS (hidden in cutaway) ----------------
  const ub = new StaticBatch(upperGroup, mats);
  const upH = h - cutHeight;
  const corrMat = new THREE.MeshStandardMaterial({ map: T.corrugated, roughness: 0.58, metalness: 0.16, color: 0xf1f0ec, envMapIntensity: 0.8 });
  const addCorr = (len, uvLen, pos, rotY) => {
    const mat = corrMat.clone();
    const tex = T.corrugated.clone(); tex.needsUpdate = true; tex.repeat.set(len / 4, upH / 12); mat.map = tex;
    const m = new THREE.Mesh(uvPlane(len, upH, 1, 1), mat);
    m.position.copy(pos); m.rotation.y = rotY;
    m.castShadow = false; m.receiveShadow = true;
    upperGroup.add(m);
  };
  addCorr(W + t * 2, 0, new THREE.Vector3(cx, cutHeight + upH / 2, z1 + t + 0.01), 0);
  addCorr(W + t * 2, 0, new THREE.Vector3(cx, cutHeight + upH / 2, z0 - t - 0.01), Math.PI);
  addCorr(D, 0, new THREE.Vector3(x1 + t + 0.01, cutHeight + upH / 2, cz), Math.PI / 2);
  addCorr(D, 0, new THREE.Vector3(x0 - t - 0.01, cutHeight + upH / 2, cz), -Math.PI / 2);

  // pilasters + dark fascia band + accent pinstripe + parapet
  for (let x = x0; x <= x1 + 0.1; x += 12) {
    ub.boxAt(0.55, upH + 1.5, 0.38, 'wallTrim', x, cutHeight + (upH + 1.5) / 2, z1 + t + 0.12, 0, 0, 0, true, false);
    ub.boxAt(0.55, upH + 1.5, 0.38, 'wallTrim', x, cutHeight + (upH + 1.5) / 2, z0 - t - 0.12, 0, 0, 0, true, false);
  }
  for (let z = z0 + 12; z < z1 - 4; z += 12) {
    ub.boxAt(0.38, upH + 1.5, 0.55, 'wallTrim', x1 + t + 0.12, cutHeight + (upH + 1.5) / 2, z, 0, 0, 0, true, false);
    ub.boxAt(0.38, upH + 1.5, 0.55, 'wallTrim', x0 - t - 0.12, cutHeight + (upH + 1.5) / 2, z, 0, 0, 0, true, false);
  }
  // fascia top band + accent line
  ub.boxAt(W + t * 2 + 1.0, 1.55, 0.55, 'wallTrim', cx, h - 0.15, z1 + t + 0.2, 0, 0, 0, true, false);
  ub.boxAt(W + t * 2 + 1.0, 1.55, 0.55, 'wallTrim', cx, h - 0.15, z0 - t - 0.2, 0, 0, 0, true, false);
  ub.boxAt(0.55, 1.55, D, 'wallTrim', x0 - t - 0.2, h - 0.15, cz, 0, 0, 0, true, false);
  ub.boxAt(0.55, 1.55, D, 'wallTrim', x1 + t + 0.2, h - 0.15, cz, 0, 0, 0, true, false);
  ub.boxAt(W + t * 2 + 1.06, 0.16, 0.60, accentMat, cx, h - 0.95, z1 + t + 0.22, 0, 0, 0, true, false);
  ub.boxAt(W + t * 2 + 1.06, 0.16, 0.60, accentMat, cx, h - 0.95, z0 - t - 0.22, 0, 0, 0, true, false);
  ub.boxAt(0.60, 0.16, D, accentMat, x0 - t - 0.22, h - 0.95, cz, 0, 0, 0, true, false);
  ub.boxAt(0.60, 0.16, D, accentMat, x1 + t + 0.22, h - 0.95, cz, 0, 0, 0, true, false);
  // horizontal cladding seams
  for (const yy of [cutHeight + 2.2, cutHeight + 5.4, cutHeight + 8.6]) {
    if (yy < h - 2.2) {
      ub.boxAt(W, 0.08, 0.05, 'wallTrim', cx, yy, z1 + t + 0.04, 0, 0, 0, true, false);
    }
  }
  // ribbon windows on south facade (dark glazing with frames) near both ends
  const winW = 18, winH = 2.0, winY = cutHeight + Math.min(3.1, upH * 0.36);
  const winXs = [x0 + 26, x1 - 26];
  winXs.forEach((wx) => {
    if (winY + winH / 2 > h - 2.0) return;
    ub.boxAt(winW + 0.5, winH + 0.5, 0.22, 'wallTrim', wx, winY, z1 + t + 0.12, 0, 0, 0, true, false);
    ub.boxAt(winW, winH, 0.12, 'glassBlueOpaque', wx, winY, z1 + t + 0.25, 0, 0, 0, true, false);
    for (let k = -2; k <= 2; k++) ub.boxAt(0.12, winH, 0.16, 'wallTrim', wx + k * winW / 5, winY, z1 + t + 0.30, 0, 0, 0, true, false);
  });
  ub.flush();

  // Signage board on upper south facade
  if (signage) {
    const boardW = Math.min(48, W * 0.40), boardH = Math.min(10.6, upH * 0.64 + 1.6);
    const sx = x0 + boardW / 2 + 8;
    const sy = cutHeight + upH * 0.5 + 0.1;
    const backMat = new THREE.MeshStandardMaterial({ color: 0x111922, roughness: 0.45, metalness: 0.4 });
    const backing = new THREE.Mesh(new THREE.PlaneGeometry(boardW + 1.2, boardH + 0.8), backMat);
    backing.position.set(sx, sy, z1 + t + 0.42); upperGroup.add(backing);
    const sign = makeSignPlane({
      w: boardW, h: boardH,
      lines: [
        { text: 'AETHER MOTORS  /  SHOP ' + index, size: 0.15, color: '#ff7a3d', weight: 700, gap: 0.085 },
        { text: name, size: 0.44, color: '#ffffff', weight: 700, font: FONT_CN, gap: 0.045 },
        { text: en + '  ·  PLANT 01', size: 0.165, color: 'rgba(220,232,244,0.86)', weight: 600 },
      ],
      bg: 'rgba(0,0,0,0)', padding: 0.07,
    });
    sign.position.set(sx, sy, z1 + t + 0.445);
    upperGroup.add(sign);
  }

  // ---------------- CUT EDGE (cutaway only) ----------------
  const cb = new StaticBatch(cutGroup, mats);
  const capMat = accentMat;
  cb.boxAt(W + t * 2 + 0.5, 0.24, t + 0.5, capMat, cx, cutHeight + 0.09, z1 + t / 2, 0, 0, 0, false, false);
  cb.boxAt(W + t * 2 + 0.5, 0.24, t + 0.5, capMat, cx, cutHeight + 0.09, z0 - t / 2, 0, 0, 0, false, false);
  cb.boxAt(t + 0.5, 0.24, D, capMat, x0 - t / 2, cutHeight + 0.09, cz, 0, 0, 0, false, false);
  cb.boxAt(t + 0.5, 0.24, D, capMat, x1 + t / 2, cutHeight + 0.09, cz, 0, 0, 0, false, false);
  cb.flush();

  // ---------------- ROOF (hidden in cutaway) ----------------
  const rb = new StaticBatch(roofGroup, mats);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 1.6, 0.42, D + 1.6), mats.parapet);
  slab.position.set(cx, h + 0.21, cz); slab.castShadow = true; slab.receiveShadow = false; roofGroup.add(slab);
  // textured top membrane
  const roofMat = new THREE.MeshStandardMaterial({ map: T.roof.clone(), roughness: 0.78, metalness: 0.06, color: new THREE.Color(roofTint, roofTint, roofTint) });
  roofMat.map.needsUpdate = true; roofMat.map.repeat.set(W / 26, D / 26);
  const roofTop = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.2, D + 1.2), roofMat);
  roofTop.rotation.x = -Math.PI / 2; roofTop.position.set(cx, h + 0.435, cz); roofTop.receiveShadow = true; roofGroup.add(roofTop);
  // parapet ring
  const ph = 1.05, pt = 0.5;
  rb.boxAt(W + 2.2, ph, pt, 'parapet', cx, h + 0.42 + ph / 2, z1 + 0.8, 0, 0, 0, true, false);
  rb.boxAt(W + 2.2, ph, pt, 'parapet', cx, h + 0.42 + ph / 2, z0 - 0.8, 0, 0, 0, true, false);
  rb.boxAt(pt, ph, D + 2.2, 'parapet', x0 - 0.8, h + 0.42 + ph / 2, cz, 0, 0, 0, true, false);
  rb.boxAt(pt, ph, D + 2.2, 'parapet', x1 + 0.8, h + 0.42 + ph / 2, cz, 0, 0, 0, true, false);
  // parapet accent line
  rb.boxAt(W + 2.3, 0.14, pt + 0.08, accentMat, cx, h + 1.04, z1 + 0.8, 0, 0, 0, true, false);
  rb.boxAt(W + 2.3, 0.14, pt + 0.08, accentMat, cx, h + 1.04, z0 - 0.8, 0, 0, 0, true, false);
  // skylight strips
  const skyX = skylightsX || [cx - W * 0.22, cx + W * 0.22];
  skyX.forEach((sx) => {
    const sw = Math.min(26, W * 0.16);
    rb.boxAt(sw + 1.0, 0.55, 4.6, 'parapet', sx, h + 0.72, cz - D * 0.28, 0, 0, 0, true, false);
    rb.boxAt(sw, 0.16, 3.6, 'windowCool', sx, h + 1.02, cz - D * 0.28, 0, 0, 0, false, false);
  });
  // rooftop HVAC / AHU packages
  const nUnits = Math.max(2, Math.round(W / 58));
  for (let k = 0; k < nUnits; k++) {
    const ux = x0 + (k + 0.5) * (W / nUnits), uz = z0 + roofInset + 9 + (k % 2) * 8;
    rb.boxAt(9.5, 2.6, 5.2, 'wallPanelGrey', ux, h + 1.75, uz, 0, 0, 0, true, true);
    rb.boxAt(9.0, 0.3, 4.8, 'steelDark', ux, h + 3.15, uz, 0, 0, 0, true, false);
    rb.cylAt(1.1, 1.1, 0.22, 18, 'graphite', ux - 2.4, h + 3.38, uz, 0, 0, 0, true, false);
    rb.cylAt(1.1, 1.1, 0.22, 18, 'graphite', ux + 2.4, h + 3.38, uz, 0, 0, 0, true, false);
    rb.cylAt(0.95, 0.95, 0.12, 18, 'steel', ux - 2.4, h + 3.52, uz, 0, 0, 0, true, false);
    rb.cylAt(0.95, 0.95, 0.12, 18, 'steel', ux + 2.4, h + 3.52, uz, 0, 0, 0, true, false);
  }
  // roof walkway lines
  rb.boxAt(W - 20, 0.06, 0.12, 'safetyYellow', cx, h + 0.48, cz + 2, 0, 0, 0, false, false);
  if (roofExtras) roofExtras({ roofGroup, roofBatch: rb, cx, cz, W, D, h, x0, x1, z0, z1, T, mats });
  rb.flush();

  // solar arrays
  const baseY = solarBaseY != null ? solarBaseY : h;
  for (const band of roofSolarBands) {
    addSolarArray(roofGroup, T, { ...band, baseY, x0: Math.max(band.x0, x0 + 7), x1: Math.min(band.x1, x1 - 7), z0: Math.max(band.z0, z0 + 7), z1: Math.min(band.z1, z1 - 7) });
  }

  // ---------------- TRUSSES + COLUMNS + LIGHT BARS ----------------
  const tb = new StaticBatch(trussGroup, mats);
  const innerB = new StaticBatch(trussInnerGroup, mats);
  // Suspended high-bay LED fixtures live in their own always-present group so the cutaway view keeps its ceiling lights
  const hangingGroup = new THREE.Group(); hangingGroup.name = zone.key + ':hangingLights';
  parent.add(hangingGroup);
  const lightB = new StaticBatch(hangingGroup, mats);
  const depth = Math.min(3.0, Math.max(2.1, h * 0.15));
  const yTop = h - 0.42, yBot = h - 0.42 - depth;
  // perimeter columns
  for (let x = x0; x <= x1 + 0.1; x += 12) {
    for (const z of [z0 + 0.35, z1 - 0.35]) {
      tb.boxAt(0.62, h - 0.15, 0.62, 'steelBlue', x, (h - 0.15) / 2, z, 0, 0, 0, true, true);
      tb.boxAt(0.95, 0.4, 0.95, 'concreteDark', x, 0.2, z, 0, 0, 0, true, true);
      tb.boxAt(0.44, h - 0.3, 0.16, 'steel', x, (h - 0.15) / 2, z + (z > cz ? -0.31 : 0.31), 0, 0, 0, true, false);
    }
  }
  // truss stations along X
  const nTruss = Math.max(3, Math.round(W / 12));
  const stepT = W / nTruss;
  for (let i = 0; i <= nTruss; i++) {
    const tx = x0 + i * stepT;
    const isEnd = (i === 0 || i === nTruss);
    const target = isEnd ? tb : innerB;
    // chords
    target.boxAt(0.28, 0.3, D - 1.2, 'steelBlue', tx, yTop, cz, 0, 0, 0, true, false);
    target.boxAt(0.28, 0.3, D - 1.2, 'steelDark', tx, yBot, cz, 0, 0, 0, true, false);
    // web members
    const nWeb = Math.max(6, Math.round(D / 12));
    for (let k = 0; k <= nWeb; k++) {
      const z = z0 + 0.6 + (k / nWeb) * (D - 1.2);
      target.boxAt(0.18, depth, 0.18, 'steelDark', tx, (yTop + yBot) / 2, z, 0, 0, 0, true, false);
      if (k < nWeb) {
        const z2 = z0 + 0.6 + ((k + 1) / nWeb) * (D - 1.2);
        if (k % 2 === 0) target.beam(tx, yBot, z, tx, yTop, z2, 0.16, 0.16, 'steelBlue', true, false);
        else target.beam(tx, yTop, z, tx, yBot, z2, 0.16, 0.16, 'steelBlue', true, false);
      }
    }
    if (isEnd) continue;
    // purlins along x
    innerB.boxAt(stepT, 0.14, 0.2, 'steelDark', tx + stepT / 2, yTop + 0.22, z0 + D * 0.25, 0, 0, 0, true, false);
    innerB.boxAt(stepT, 0.14, 0.2, 'steelDark', tx + stepT / 2, yTop + 0.22, cz, 0, 0, 0, true, false);
    innerB.boxAt(stepT, 0.14, 0.2, 'steelDark', tx + stepT / 2, yTop + 0.22, z1 - D * 0.25, 0, 0, 0, true, false);
    // suspended linear LED fixtures (3 per bay) - rendered in their own group so they stay visible in cutaway
    const ly = yBot - 0.85;
    for (const fz of [z0 + D * 0.26, cz, z1 - D * 0.26]) {
      lightB.boxAt(4.8, 0.13, 0.3, 'lampCool', tx + stepT * 0.5, ly, fz, 0, 0, 0, false, false);
      lightB.boxAt(5.05, 0.08, 0.4, 'wallPanelGrey', tx + stepT * 0.5, ly + 0.1, fz, 0, 0, 0, false, false);
      lightB.boxAt(0.045, 1.4, 0.045, 'steelLight', tx + stepT * 0.5 - 2.0, ly + 0.75, fz, 0, 0, 0, false, false);
      lightB.boxAt(0.045, 1.4, 0.045, 'steelLight', tx + stepT * 0.5 + 2.0, ly + 0.75, fz, 0, 0, 0, false, false);
    }
  }
  tb.flush(); innerB.flush(); lightB.flush();

  return { lowerGroup, upperGroup, cutGroup, roofGroup, trussGroup, trussInnerGroup, excel: { upH, cutHeight } };
}

/**
 * Generic modern office / campus building (always solid) with glass curtain wall, floor slabs, roof solar.
 */
export function createOfficeBlock({
  parent, mats, T, x0, x1, z0, z1, floors = 4, floorH = 4.2, baseY = 0.1,
  sign = null, glassMat = 'glass', palette = 'white', solar = true, accentMat = 'stripeOrange',
  finColor = null, name = '', roofGarden = false, setBack = 0, melted = false,
}) {
  const g = new THREE.Group(); g.name = name || 'office';
  parent.add(g);
  const W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = floors * floorH;
  const b = new StaticBatch(g, mats);
  // podium
  b.boxAt(W + 3, 0.6, D + 3, 'concreteLight', cx, baseY + 0.3, cz, 0, 0, 0, true, true);
  // interior warm core (so glass shows lit floors instead of emptiness)
  b.boxAt(W - 5, H - 0.6, D - 5, 'windowWarm', cx, baseY + H / 2, cz, 0, 0, 0, false, false);
  // slabs + roof
  const slabMat = palette === 'dark' ? 'graphite' : 'white';
  for (let f = 0; f <= floors; f++) {
    const y = baseY + f * floorH;
    b.boxAt(W + 1.6, 0.46, D + 1.6, slabMat, cx, y + 0.12, cz, 0, 0, 0, true, true);
  }
  // vertical fins / mullions
  const finMat = finColor || (palette === 'wood' ? 'wood' : palette === 'dark' ? 'steelDark' : 'white');
  for (let x = x0; x <= x1 + 0.1; x += 4.2) {
    b.boxAt(0.22, H, 0.34, finMat, x, baseY + H / 2 + 0.3, z1 + 0.28, 0, 0, 0, true, false);
    b.boxAt(0.22, H, 0.34, finMat, x, baseY + H / 2 + 0.3, z0 - 0.28, 0, 0, 0, true, false);
  }
  for (let z = z0; z <= z1 + 0.1; z += 4.2) {
    b.boxAt(0.34, H, 0.22, finMat, x1 + 0.28, baseY + H / 2 + 0.3, z, 0, 0, 0, true, false);
    b.boxAt(0.34, H, 0.22, finMat, x0 - 0.28, baseY + H / 2 + 0.3, z, 0, 0, 0, true, false);
  }
  // corner columns & accent vertical strip
  const corners = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]];
  corners.forEach(([x, z]) => b.boxAt(1.0, H + 0.5, 1.0, slabMat, x, baseY + (H + 0.5) / 2, z, 0, 0, 0, true, true));
  b.boxAt(1.4, H + 1.0, 1.4, accentMat, x1 - 2.4, baseY + (H + 1.0) / 2, z1 + 1.0, 0, 0, 0, true, true);
  // entrance canopy south
  b.boxAt(Math.min(18, W * 0.28), 0.42, 6.0, slabMat, cx, baseY + 4.0, z1 + 3.2, 0, 0, 0, true, true);
  b.boxAt(0.36, 4.0, 0.36, 'steelDark', cx - 5.5, baseY + 2.0, z1 + 5.6, 0, 0, 0, true, false);
  b.boxAt(0.36, 4.0, 0.36, 'steelDark', cx + 5.5, baseY + 2.0, z1 + 5.6, 0, 0, 0, true, false);
  // roof plant
  b.boxAt(16, 2.6, 8, 'wallPanelGrey', cx - W * 0.22, baseY + H + 1.8, cz, 0, 0, 0, true, true);
  b.boxAt(10, 2.2, 6, 'wallPanelGrey', cx + W * 0.15, baseY + H + 1.6, cz - D * 0.16, 0, 0, 0, true, true);
  b.flush();
  // glass curtain planes (slightly outside slabs) - physical transparent
  const gm = mats[glassMat].clone(); gm.opacity = 0.42; gm.color = new THREE.Color(0x9cc7e4);
  const gp = [
    [W, D, cx, z1 + 0.55, baseY + H / 2 + 0.25, 0],
    [W, D, cx, z0 - 0.55, baseY + H / 2 + 0.25, Math.PI],
    [D, 0, x1 + 0.55, cz, baseY + H / 2 + 0.25, Math.PI / 2],
    [D, 0, x0 - 0.55, cz, baseY + H / 2 + 0.25, -Math.PI / 2],
  ];
  for (const [len, _d, px, pz, py, ry] of gp) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, H), gm);
    if (ry === Math.PI / 2 || ry === -Math.PI / 2) { m.position.set(px, py, cz); }
    else { m.position.set(cx, py, pz); }
    m.rotation.y = ry; m.renderOrder = 1; g.add(m);
  }
  // vertical glowing interior accent lines? skip
  if (sign) {
    const sw = sign.w || Math.min(W * 0.56, 54), sh = sign.h || 5.2;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(sw + 0.8, sh + 0.6), new THREE.MeshStandardMaterial({ color: 0x111922, roughness: 0.4, metalness: 0.35 }));
    board.position.set(sign.x ?? cx, sign.y ?? baseY + H - 2.4, z1 + 0.92); g.add(board);
    const sp = makeSignPlane({ w: sw, h: sh, lines: sign.lines, bg: 'rgba(0,0,0,0)', padding: 0.06 });
    sp.position.set(sign.x ?? cx, sign.y ?? baseY + H - 2.4, z1 + 0.96); g.add(sp);
  }
  if (solar) {
    addSolarArray(g, T, { x0: x0 + 5, x1: x1 - 5, z0: z0 + 4, z1: z1 - 4, baseY: baseY + H + 0.25 });
  }
  return g;
}
