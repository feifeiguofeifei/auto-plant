import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { StaticBatch } from '../core/batch.js';
import { createCar } from './vehicles.js';
import { makeSignPlane, FONT_CN } from '../core/helpers.js';
import { motion } from '../core/motion.js';
import { frac, smoothstep, lerp } from '../core/rng.js';
import { CAR_COLORS } from '../data/plant.js';
import { initParts, createBiwCar, createAssemblyCar, makeStampedPart as makeAutoStamped, makeBiwSkid } from './parts.js';

// =============================================================================
// LIVE INTER-SHOP FLOWS — real parts / bodies / finished cars moving through
// glass sky-bridges that connect every production stage:
//   Stamping → Body   : stamped side frames / doors / hoods on an overhead sling conveyor
//   Body → Paint      : body-in-white shells on skillets entering the paint entry airlock
//   Paint → Assembly  : painted bodies on hangers crossing a diagonal sky-bridge
//   Assembly → Quality: finished cars driving through the EOL delivery tunnel
// =============================================================================
export function buildFlows(ctx) {
  const { root, mats, T } = ctx;
  initParts(mats);
  const g = new THREE.Group(); g.name = 'LiveInterShopFlows'; root.add(g);
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xbcc4ca, metalness: 0.82, roughness: 0.34, envMapIntensity: 1.1 });
  const sheetDark = new THREE.MeshStandardMaterial({ color: 0x8e979f, metalness: 0.78, roughness: 0.4, envMapIntensity: 1.0 });
  const sheetEdge = new THREE.MeshStandardMaterial({ color: 0x747e87, metalness: 0.7, roughness: 0.46 });

  // ---------------------------------------------------------------- bridge builder
  function bridge({ start, end, width, floorY, roofY, accent = 'stripeOrange', ribStep = 3.0, supportS = [], label = '', sub = '', labelColor = '#ffffff' }) {
    const dx = end[0] - start[0], dz = end[1] - start[1], len = Math.hypot(dx, dz);
    const bg = new THREE.Group(); bg.position.set(start[0], 0, start[1]); bg.rotation.y = Math.atan2(-dz, dx); g.add(bg);
    const b = new StaticBatch(bg, mats);
    const W = width, t = 0.3, h = roofY - floorY;
    // floor slab + edge skirt + accent stripe
    b.boxAt(len, 0.28, W, 'steelBlue', len / 2, floorY - 0.14, 0);
    b.boxAt(len, 0.24, 0.18, accent, len / 2, floorY - 0.2, W / 2 + 0.06, 0, 0, 0, true, false);
    b.boxAt(len, 0.24, 0.18, accent, len / 2, floorY - 0.2, -W / 2 - 0.06, 0, 0, 0, true, false);
    // top edge beams + ridge + accent
    for (const sz of [-1, 1]) {
      b.boxAt(len, 0.26, 0.3, 'steelBlue', len / 2, roofY, sz * (W / 2 - 0.1));
      b.boxAt(len, 0.1, 0.34, accent, len / 2, roofY + 0.18, sz * (W / 2 - 0.1), 0, 0, 0, true, false);
    }
    for (const sy of [floorY + 0.16, roofY - 0.12]) {
      for (const sz of [-1, 1]) b.boxAt(len, 0.14, 0.16, 'steelLight', len / 2, sy, sz * (W / 2 - 0.05), 0, 0, 0, true, false);
    }
    // mullions + diagonal wind braces + roof cross ribs
    const nMul = Math.max(3, Math.round(len / ribStep));
    for (let i = 0; i <= nMul; i++) {
      const lx = (i / nMul) * len;
      for (const sz of [-W / 2 + 0.04, W / 2 - 0.04]) {
        b.boxAt(0.16, h, 0.18, 'steelBlue', lx, (floorY + roofY) / 2, sz);
        b.boxAt(0.09, h - 0.4, 0.09, 'steelLight', lx + 0.12, (floorY + roofY) / 2, sz + Math.sign(sz) * 0.09, 0, 0, 0, false, false);
      }
      b.boxAt(0.16, 0.16, W, 'steelBlue', lx, roofY - 0.02, 0);
      if (i < nMul) {
        const x2 = ((i + 1) / nMul) * len;
        if (i % 2 === 0) b.beam(lx, floorY + 0.35, W / 2 - 0.06, x2, roofY - 0.35, W / 2 - 0.06, 0.07, 0.07, 'steelLight', false, false);
        else b.beam(lx, roofY - 0.35, -W / 2 + 0.06, x2, floorY + 0.35, -W / 2 + 0.06, 0.07, 0.07, 'steelLight', false, false);
      }
    }
    // service pipe + cable tray running under roof edge
    b.pipe(0.5, roofY - 0.34, -W / 2 + 0.26, len - 0.5, roofY - 0.34, -W / 2 + 0.26, 0.09, 8, 'silverPipe', false, false);
    b.pipe(0.5, roofY - 0.44, -W / 2 + 0.44, len - 0.5, roofY - 0.44, -W / 2 + 0.44, 0.055, 8, 'cyanPipe', false, false);
    // dark curtain caps at each end (mask loop wrap, read as airlocks)
    for (const ex of [0.22, len - 0.22]) {
      b.boxAt(0.16, h, W, 'graphite', ex, (floorY + roofY) / 2, 0);
      b.boxAt(0.1, h - 0.9, W - 0.7, 'black', ex + (ex < len / 2 ? 0.12 : -0.12), (floorY + roofY) / 2 + 0.1, 0, 0, 0, 0, false, false);
      b.boxAt(0.26, 0.36, W + 0.2, accent, ex, roofY + 0.02, 0);
    }
    b.flush();
    // glass side walls + glass skylight roof (slightly blue, see-through from above)
    const gm = mats.glass.clone(); gm.opacity = 0.14; gm.color.set(0xaed9ee); gm.depthWrite = false;
    const glassH = h - 0.55;
    for (const sz of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(len - 2.2, glassH), gm);
      wall.position.set(len / 2, floorY + 0.14 + glassH / 2, sz * (W / 2 - 0.04));
      wall.renderOrder = 1; bg.add(wall);
    }
    const gmRoof = mats.glass.clone(); gmRoof.opacity = 0.11; gmRoof.color.set(0xbfe3f4); gmRoof.depthWrite = false;
    const roofGlass = new THREE.Mesh(new THREE.PlaneGeometry(len - 1.0, W - 0.5), gmRoof);
    roofGlass.rotation.x = -Math.PI / 2; roofGlass.position.set(len / 2, roofY + 0.02, 0); bg.add(roofGlass);
    // support columns + footings + cross ties (world vertical, local coords)
    const sb = new StaticBatch(bg, mats);
    for (const s of supportS) {
      for (const sz of [-1, 1]) {
        const pz = sz * (W / 2 + 0.38);
        sb.boxAt(0.5, roofY - 0.3, 0.5, 'steelBlue', s, (roofY - 0.3) / 2 + 0.24, pz);
        sb.boxAt(0.4, 0.3, 0.4, accent, s, roofY - 0.42, pz);
        sb.boxAt(1.4, 0.34, 1.4, 'concreteDark', s, 0.17, pz);
        sb.beam(s, roofY - 1.2, pz, s, roofY - 0.15, sz * (W / 2), 0.18, 0.18, 'steelBlue');
      }
      sb.boxAt(0.24, 0.24, W + 1.2, 'steelBlue', s, 0.55, 0);
      sb.beam(s, 0.6, W / 2 + 0.38, s, roofY - 1.0, W / 2 + 0.38, 0.16, 0.16, 'steelBlue');
    }
    sb.flush();
    // sign board above roof mid-span facing camera
    if (label) {
      const sign = makeSignPlane({ w: Math.min(15, len * 0.6), h: 2.15, lines: [
        { text: label, size: 0.4, color: labelColor, weight: 800, align: 'center', gap: 0.045, font: FONT_CN },
        { text: sub, size: 0.115, color: 'rgba(214,232,246,.9)', weight: 600, align: 'center' },
      ], bg: 'rgba(8,15,23,0.92)', border: true, accent: '#ff6a2b', align: 'center' });
      sign.position.set(len / 2, roofY + 1.45, 0.25); bg.add(sign);
      for (const dxs of [-4.6, 4.6]) sb2(bg, mats, len / 2 + dxs * Math.min(1, len / 30), roofY + 0.3, 0.25);
    }
    return { bg, len, width: W, floorY, roofY, start, end, heading: bg.rotation.y };
  }
  const sb2 = (bg, mats, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), mats.steelDark); m.position.set(x, y, z); bg.add(m); };

  // ---------------------------------------------------------------- stamped-part builders
  function rrPath(w, h, r, cx = 0, cy = 0) {
    const p = new THREE.Path(); const x = cx - w / 2, y = cy - h / 2;
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
    p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
    p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); return p;
  }
  const sideFrameGeo = (() => {
    const s = new THREE.Shape();
    const rr = rrPath(3.9, 1.24, 0.16, 0, 0);
    s.curves = rr.curves; s.currentPoint = rr.currentPoint;
    s.holes.push(rrPath(0.95, 0.44, 0.1, 0.74, 0.18));
    s.holes.push(rrPath(0.84, 0.42, 0.1, -0.44, 0.18));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -0.045); return g;
  })();
  function makeStampedPart(kind) {
    const p = new THREE.Group();
    if (kind === 0) {
      const frame = new THREE.Mesh(sideFrameGeo, sheetMat); frame.castShadow = true; p.add(frame);
      for (const [bx, bw] of [[1.0, 0.86], [-0.9, 0.82]]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.075, 0.045), sheetDark); rib.position.set(bx, -0.33, 0.065); p.add(rib);
        const rib2 = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.9, 0.05, 0.035), sheetEdge); rib2.position.set(bx, -0.44, 0.05); p.add(rib2);
      }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.08, 0.12), sheetDark); sill.position.set(0, -0.54, 0.02); p.add(sill);
    } else if (kind === 1) {
      const door = new THREE.Mesh(new RoundedBoxGeometry(1.56, 1.18, 0.1, 2, 0.08), sheetMat); door.castShadow = true; p.add(door);
      const belt = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.07, 0.13, 2, 0.025), sheetDark); belt.position.set(0, 0.12, 0.01); p.add(belt);
      const recess = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.08, 0.14, 2, 0.03), sheetEdge); recess.position.set(0.36, 0.3, 0.01); p.add(recess);
      const lower = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.36, 0.12, 2, 0.05), sheetDark); lower.position.set(0, -0.32, 0.0); p.add(lower);
    } else {
      const hood = new THREE.Mesh(new RoundedBoxGeometry(1.75, 1.1, 0.09, 2, 0.08), sheetMat); hood.rotation.z = 0.12; hood.castShadow = true; p.add(hood);
      for (const dx of [-0.5, 0, 0.5]) {
        const crease = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.95, 0.11, 2, 0.04), sheetDark); crease.position.set(dx, -0.02, 0.0); crease.rotation.z = 0.12; p.add(crease);
      }
      const edge = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.09, 0.12), sheetEdge); edge.position.set(0.05, -0.52, 0); edge.rotation.z = 0.12; p.add(edge);
    }
    return p;
  }

  // ============================================================ 1) STAMPING → BODY (stamped parts sling conveyor)
  {
    const B = bridge({ start: [-268, 14], end: [-220, 14], width: 4.9, floorY: 7.25, roofY: 10.55, accent: 'stripeOrange', ribStep: 2.8, supportS: [17.5, 29.5], label: '冲压件空中输送廊  STAMPED PARTS → BODY', sub: 'SIDE FRAME / DOOR / HOOD  ·  JIT  16 pcs/min  ·  WIP 1,240' });
    const { bg, len, roofY } = B;
    // sling conveyor rail + trolleys + clamps holding the real stamped panels
    const bb = new StaticBatch(bg, mats);
    for (const sz of [-0.55, 0.55]) bb.boxAt(len - 2.2, 0.2, 0.2, 'steelBlue', len / 2, roofY - 0.55, sz); // rails: 10.0 (bottom 9.90)
    bb.boxAt(len - 2.2, 0.08, 0.1, 'stripeOrange', len / 2, roofY - 0.45, 0);
    bb.flush();
    const N = 9, loopLen = len - 3.4, s0 = 1.7, speed = 3.4;
    const TOP_BLOCK_Y = roofY - 0.65 - 0.12; // trolley block rides the rail underside at 9.78 (spans 9.66..9.90)
    const BAR_Y = 9.34;                      // sling spreader bar
    const parts = [];
    // each kind hangs centred below the bar with its top edge pinched by the two clamp jaws (jaw bottom 9.13, part top ≈ 9.24–9.28)
    const partDefs = [
      { make: () => makeAutoStamped('side'), off: [0.52, -0.99, -0.82], scale: 0.80, wrapY: 8.760 },
      { make: () => makeAutoStamped('door'), off: [-0.48, -0.905, -0.745], scale: 0.80, wrapY: 8.804 },
      { make: () => makeAutoStamped('hood'), off: [-1.655, -0.955, 0], scale: 0.80, wrapY: 8.584, rotateX: Math.PI / 2 },
    ];
    const wrapTemplates = partDefs.map((d) => {
      const inner = new THREE.Group();
      const p = d.make(); p.position.set(d.off[0], d.off[1], d.off[2]); inner.add(p);
      if (d.rotateX) inner.rotation.x = d.rotateX;
      const wrap = new THREE.Group(); wrap.add(inner); wrap.scale.setScalar(d.scale); wrap.position.set(0, d.wrapY, 0);
      return wrap;
    });
    for (let i = 0; i < N; i++) {
      const grp = new THREE.Group(); grp.userData.lodDynamic = true;
      const hg = new StaticBatch(grp, mats);
      hg.boxAt(0.62, 0.24, 0.56, 'machineDark', 0, TOP_BLOCK_Y, 0);            // trolley block under rail
      for (const dx of [-1.30, 1.30]) hg.boxAt(0.07, 0.36, 0.07, 'steelDark', dx, 9.56, 0); // hanger rods from block to bar (9.34..9.78)
      hg.boxAt(2.90, 0.12, 0.14, 'safetyYellow', 0, BAR_Y, 0);                 // sling bar
      for (const dx of [-0.55, 0.55]) hg.boxAt(0.24, 0.16, 0.20, 'machineDark', dx, BAR_Y - 0.13, 0); // clamp jaws on the panel top edge
      hg.flush();
      const part = wrapTemplates[i % 3].clone(true); grp.add(part);
      bg.add(grp); parts.push({ grp, s: 0 });
    }
    function update(t) {
      for (let i = 0; i < N; i++) {
        const s = s0 + ((t * speed + i * (loopLen / N)) % loopLen);
        parts[i].s = s;
        parts[i].grp.position.set(s, 0, 0);
        parts[i].grp.visible = s > 0.8 && s < len - 0.8; // enters/exits behind the dark airlock caps
      }
    }
    update(0); ctx.updatables.push(update);
    motion(ctx, 'flows', 'stamped_parts_sling[0].s', () => parts[0].s);
    motion(ctx, 'flows', 'stamped_parts_sling[3].s', () => parts[3].s);
  }

  // ============================================================ 2) BODY → PAINT (BIW shells on skillets)
  {
    const B = bridge({ start: [9, 32], end: [36, 32], width: 5.7, floorY: 0.1, roofY: 5.25, accent: 'stripeOrange', ribStep: 2.25, supportS: [], label: '白车身输送廊  BIW → PAINT', sub: 'SKILLET CONVEYOR  ·  58 JPH  ·  ±0.5 mm  ·  AIRLOCK' });
    const { bg, len } = B;
    const bb = new StaticBatch(bg, mats);
    for (const sz of [-0.85, 0.85]) { bb.boxAt(len - 1.6, 0.26, 0.3, 'steelBlue', len / 2, 0.28, sz); bb.boxAt(len - 1.6, 0.09, 0.38, 'safetyYellow', len / 2, 0.46, sz, 0, 0, 0, true, false); }
    for (let x = 2; x < len - 1; x += 2.2) bb.boxAt(0.2, 0.3, 2.5, 'steelDark', x, 0.19, 0);
    bb.flush();
    const N = 2, loopLen = 23.6, s0 = 5.3, speed = 2.6, visFrom = 5.6, visTo = 24.6;
    const movers = [];
    const colors = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      const grp = new THREE.Group(); grp.userData.lodDynamic = true;
      // real body-shop skid: runners rest on the yellow conveyor rails (top 0.505), floor-pan pads land on the underbody underside
      const skid = makeBiwSkid(); skid.position.y = 0.505; grp.add(skid);
      const bc = createBiwCar({ paint: null, glass: false, cast: true }); bc.setStage(5);
      bc.group.position.set(0, 0.455, 0); grp.add(bc.group); // 0.505 + BIW_SKID_CAR_Y(0.70) - BIW_SKID_BASE_Y(0.75)
      bg.add(grp); movers.push({ grp, s: 0 });
    }
    function update(t) {
      for (let i = 0; i < N; i++) {
        const s = s0 + ((t * speed + i * (loopLen / N)) % loopLen);
        movers[i].s = s;
        movers[i].grp.position.set(s, 0, 0);
        movers[i].grp.visible = s > visFrom && s < visTo;
      }
    }
    update(0); ctx.updatables.push(update);
    motion(ctx, 'flows', 'biw_to_paint_shell[0].s', () => movers[0].s);
  }

  // ============================================================ 3) PAINT → ASSEMBLY (painted bodies on hangers, diagonal sky-bridge)
  {
    const start = [219.6, 32], end = [251.8, 17.8];
    const B = bridge({ start, end, width: 5.1, floorY: 1.05, roofY: 5.95, accent: 'stripeCyan', ribStep: 2.3, supportS: [5.6, 11.0], label: '漆后车身输送廊  PAINTED BODY → ASSEMBLY', sub: 'OVERHEAD HANGER  ·  58 JPH  ·  6 COLOURS SEQUENCED', labelColor: '#bfefff' });
    const { bg, len, roofY } = B;
    const bb = new StaticBatch(bg, mats);
    for (const sz of [-0.6, 0.6]) bb.boxAt(len - 1.8, 0.24, 0.24, 'steelBlue', len / 2, roofY - 0.7, sz);
    bb.boxAt(len - 1.8, 0.08, 0.12, 'stripeCyan', len / 2, roofY - 0.58, 0);
    for (let x = 1.2; x < len - 0.8; x += 3.4) bb.boxAt(0.16, 0.7, 2.0, 'steelDark', x, roofY - 0.35, 0);
    bb.flush();
    const N = 2, loopLen = len - 4.4, s0 = 2.4, speed = 2.3, visFrom = 2.2, visTo = len - 2.5;
    const colors = [CAR_COLORS[0].hex, CAR_COLORS[3].hex, CAR_COLORS[1].hex, CAR_COLORS[5].hex, CAR_COLORS[4].hex, CAR_COLORS[2].hex];
    const movers = [];
    for (let i = 0; i < N; i++) {
      const grp = new THREE.Group(); grp.userData.lodDynamic = true;
      const hg = new StaticBatch(grp, mats);
      // rail-riding trolley (bridge rails at y 5.13..5.37, z ±0.6)
      hg.boxAt(0.58, 0.10, 1.46, 'steelBlue', 0, 5.43, 0);       // carriage plate across both rails
      for (const cx of [-0.20, 0.20]) for (const cz of [-0.6, 0.6]) hg.boxAt(0.15, 0.10, 0.18, 'machineDark', cx, 5.39, cz); // wheel blocks on rail head
      hg.boxAt(0.28, 0.52, 0.22, 'steelBlue', 0, 5.16, 0);       // drop arm between rails
      hg.boxAt(0.52, 0.26, 0.42, 'machineDark', 0, 4.82, 0);     // hoist housing
      for (const cx of [-0.42, 0.42]) hg.boxAt(0.08, 0.62, 0.08, 'steelDark', cx, 4.38, 0); // hoist rods (4.07..4.69)
      // rectangular spreader frame above the body roof (body top 3.81)
      for (const sx of [-1.35, 1.35]) hg.boxAt(0.16, 0.14, 2.10, 'safetyYellow', sx, 4.05, 0);
      for (const sz of [-0.97, 0.97]) hg.boxAt(2.84, 0.14, 0.12, 'safetyYellow', 0, 4.05, sz);
      // four drop rods outside the outer skin + clamp heads pinching the real rocker/sill flange (world y 2.53..2.68)
      for (const sx of [-1.35, 1.35]) for (const sz of [-1, 1]) {
        hg.boxAt(0.08, 1.34, 0.08, 'steelDark', sx, 3.33, sz * 1.02);
        hg.boxAt(0.30, 0.18, 0.24, 'machineDark', sx, 2.60, sz * 0.955);
      }
      hg.flush();
      const pc = createBiwCar({ paint: colors[i % colors.length], glass: false, cast: true }); pc.setStage(5);
      pc.group.position.set(0, 2.18, 0); grp.add(pc.group);
      bg.add(grp); movers.push({ grp, s: 0 });
    }
    function update(t) {
      for (let i = 0; i < N; i++) {
        const s = s0 + ((t * speed + i * (loopLen / N)) % loopLen);
        movers[i].s = s;
        movers[i].grp.position.set(s, 0, 0);
        movers[i].grp.visible = s > visFrom && s < visTo;
      }
    }
    update(0); ctx.updatables.push(update);
    motion(ctx, 'flows', 'painted_body_to_assembly[0].s', () => movers[0].s);
  }

  // ============================================================ 4) ASSEMBLY → QUALITY (roll-out glass tunnel)
  {
    const B = bridge({ start: [452, 18.4], end: [496, 18.4], width: 4.8, floorY: 0.1, roofY: 4.98, accent: 'safetyYellow', ribStep: 2.2, supportS: [22.3, 34.3], label: '整车下线输送廊  EOL → QUALITY CENTER', sub: 'ROLL-OUT TUNNEL  ·  12 类 / 86 项检测  ·  ZERO-DEFECT OUT', labelColor: '#ffe9a8' });
    const { bg, len, roofY } = B;
    const bb = new StaticBatch(bg, mats);
    bb.boxAt(len - 1.6, 0.08, 3.3, 'machineDark', len / 2, 0.12, 0); // belt top 0.16 = car tyre contact (grp 0.14 + car 0.02)
    for (const sz of [-1.68, 1.68]) bb.boxAt(len - 1.6, 0.24, 0.22, 'steelBlue', len / 2, 0.2, sz);
    for (let k = 0; k < 9; k++) bb.boxAt(0.1, 0.04, 3.0, 'lampCool', 6 + k * 4.2, roofY - 0.16, 0, 0, 0, 0, false, false);
    bb.flush();
    const N = 3, loopLen = len - 10.8, s0 = 6.7, speed = 3.1, visFrom = 7.2, visTo = 36.4;
    const colors = [CAR_COLORS[0].hex, CAR_COLORS[1].hex, CAR_COLORS[3].hex, CAR_COLORS[5].hex];
    const movers = [];
    for (let i = 0; i < N; i++) {
      const grp = new THREE.Group(); grp.userData.lodDynamic = true;
      const car = createCar({ variant: 'full', color: colors[i % colors.length], cast: false }); car.position.set(0, 0.02, 0); grp.add(car);
      bg.add(grp); movers.push({ grp, s: 0 });
    }
    function update(t) {
      for (let i = 0; i < N; i++) {
        const s = s0 + ((t * speed + i * (loopLen / N)) % loopLen);
        movers[i].s = s;
        movers[i].grp.position.set(s, 0.14, 0);
        movers[i].grp.visible = s > visFrom && s < visTo;
      }
    }
    update(0); ctx.updatables.push(update);
    motion(ctx, 'flows', 'eol_to_quality_car[0].s', () => movers[0].s);
  }

  return { group: g };
}
