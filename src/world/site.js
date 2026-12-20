import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { StaticBatch, composeMatrix } from '../core/batch.js';
import { makeRng, frac, smoothstep } from '../core/rng.js';
import { makeSignPlane, makeCanvasTexture, FONT_CN, FONT_DISPLAY, FONT_MONO } from '../core/helpers.js';
import { createShopShell, createOfficeBlock, addSolarArray } from './shell.js';
import { createCar, createTruck, createParkedCars, CAR_COLORS } from './vehicles.js';
import { createWorker, animateWorker } from './people.js';
import { motion } from '../core/motion.js';

// =============================================================================
// SITE MASTERPLAN — campus, roads, landscape, gates, parking, offices, yards
// Units: metres. X = east, Z = south, Y = up.
// =============================================================================
export function buildSite(ctx) {
  const { root, mats, T } = ctx;
  const g = new THREE.Group(); g.name = 'Site';
  root.add(g);
  const rng = makeRng(20261219);
  const b = new StaticBatch(g, mats);      // static structures, fences, markings
  const bNoShadow = new StaticBatch(g, mats); // paints on ground
  const trees = [];                        // {x,z,s,c}
  const parked = [];                       // instanced cars
  const flags = [];                        // waving flag cloths
  const colorPick = () => CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)].hex;

  // ---------------------------------------------------------------- GROUND PATCHES
  const groundLists = { asphalt: [], grass: [], plaza: [], concrete: [] };
  const GSCALE = { asphalt: 11, grass: 15, plaza: 6, concrete: 8 };
  const patch = (type, x0, z0, x1, z1, y = 0.03) => {
    const w = Math.abs(x1 - x0), d = Math.abs(z1 - z0);
    const geo = new THREE.PlaneGeometry(w, d);
    const uv = geo.attributes.uv, sc = GSCALE[type];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / sc, uv.getY(i) * d / sc);
    geo.rotateX(-Math.PI / 2);
    geo.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    groundLists[type].push(geo);
  };

  // ---- Asphalt roads & lots
  // ring roads
  patch('asphalt', -578, 348, 772, 364, 0.032);      // south perimeter road
  patch('asphalt', -578, -376, 772, -360, 0.032);    // north perimeter road
  patch('asphalt', -574, -376, -558, 348, 0.032);    // west road
  patch('asphalt', 754, -376, 770, 348, 0.032);      // east road
  // internal spine roads
  patch('asphalt', -558, 96, 754, 112, 0.032);       // inner south road
  patch('asphalt', -558, -120, 754, -104, 0.032);    // inner north service road
  patch('asphalt', -422, 112, -398, 348, 0.032);     // AETHER boulevard
  // outer public approach road (outside fence)
  patch('asphalt', -1100, 396, 1300, 418, 0.02);
  // logistics dock yard + connector lane + north parking
  patch('asphalt', -398, -360, -132, -252, 0.032);
  patch('asphalt', -398, -252, 486, -240, 0.032);
  patch('asphalt', -120, -350, 476, -256, 0.032);
  // EV truck charging depot
  patch('asphalt', 486, -250, 596, -120, 0.032);
  // finished vehicle yard
  patch('asphalt', 600, -120, 752, 100, 0.032);
  // employee parking
  patch('asphalt', -238, 150, 238, 306, 0.032);

  // ---- Grass & landscape
  patch('grass', 280, 132, 756, 346, 0.036);          // proving ground field
  patch('grass', -412, 124, -408, 344, 0.044);        // boulevard median
  patch('grass', -558, 114, -424, 148, 0.036);        // campus front lawn (west of boulevard)
  patch('grass', -396, 114, 246, 148, 0.036);         // campus front lawn (east of boulevard)
  patch('grass', -558, 246, -436, 254, 0.036);
  patch('grass', -120, -354, 480, -350, 0.036);
  patch('grass', 476, -250, 486, -120, 0.036);
  patch('grass', 596, -120, 600, 100, 0.036);
  patch('grass', -238, 306, 238, 310, 0.036);

  // ---- Plazas, sidewalks, hardstands
  patch('concrete', -558, 90, 760, 96, 0.045);        // spine south apron
  patch('concrete', -558, -104, 760, -100, 0.045);    // spine north apron
  patch('concrete', -558, -126, 760, -120, 0.045);    // north shops apron
  patch('concrete', -558, 112, -424, 116, 0.045);     // south road sidewalk (west)
  patch('concrete', -396, 112, 758, 116, 0.045);      // south road sidewalk (east)
  patch('concrete', -558, 148, -424, 152, 0.045);     // campus edge walk (west)
  patch('concrete', -396, 148, 240, 152, 0.045);      // campus edge walk (east)
  // campus plazas
  patch('plaza', -558, 242, -434, 346, 0.046);        // visitor plaza
  patch('plaza', -398, 246, -252, 306, 0.046);        // commons forecourt
  patch('plaza', -436, 338, -380, 348, 0.052);        // gate plaza
  patch('concrete', -452, 346, -370, 392, 0.05);      // gate driveway apron
  // R&D / supplier / battery plazas
  patch('concrete', -560, -252, -396, -240, 0.036);
  // parking strip south
  patch('grass', -236, 268, 236, 304, 0.04);          // leave part of lot as landscape? placed under markings
  // NOTE: parking lot asphalt is drawn before this grass overlay on south strip? keep lot clear:
  groundLists.grass.pop();

  // flush ground patches
  const baseMats = {
    asphalt: new THREE.MeshStandardMaterial({ map: T.asphalt, roughness: 0.9, metalness: 0.03 }),
    grass: new THREE.MeshStandardMaterial({ map: T.grass, roughness: 0.97, metalness: 0.0, color: 0xd2d9ca }),
    plaza: new THREE.MeshStandardMaterial({ map: T.plaza, roughness: 0.86, metalness: 0.02 }),
    concrete: new THREE.MeshStandardMaterial({ map: T.concrete, roughness: 0.88, metalness: 0.03, color: 0xd3d6d7 }),
  };
  for (const key of Object.keys(groundLists)) {
    if (!groundLists[key].length) continue;
    const merged = mergeGeometries(groundLists[key], false);
    const m = new THREE.Mesh(merged, baseMats[key]);
    m.receiveShadow = true; m.castShadow = false; m.name = 'ground:' + key;
    g.add(m);
  }

  // ---- Huge base terrain (grass) + distant horizons
  {
    const geo = new THREE.PlaneGeometry(12000, 12000);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 760, uv.getY(i) * 760);
    geo.rotateX(-Math.PI / 2); geo.translate(100, -0.09, 20);
    const terrainMat = new THREE.MeshStandardMaterial({ map: T.grass, roughness: 0.98, metalness: 0, color: 0x9ca898 });
    const m = new THREE.Mesh(geo, terrainMat); m.receiveShadow = true; m.name = 'TerrainBase'; g.add(m);
  }

  // ---------------------------------------------------------------- ROAD MARKINGS
  const dashX = (x0, x1, z, mat = 'markWhite', dash = 3, gap = 6, w = 0.18, y = 0.07) => {
    for (let x = x0; x < x1; x += dash + gap) bNoShadow.boxAt(Math.min(dash, x1 - x), 0.025, w, mat, x + dash / 2, y, z, 0, 0, 0, false, false);
  };
  const dashZ = (z0, z1, x, mat = 'markWhite', dash = 3, gap = 6, w = 0.18, y = 0.07) => {
    for (let z = z0; z < z1; z += dash + gap) bNoShadow.boxAt(w, 0.025, Math.min(dash, z1 - z), mat, x, y, z + dash / 2, 0, 0, 0, false, false);
  };
  const solidX = (x0, x1, z, mat = 'markWhite', w = 0.16, y = 0.07) => bNoShadow.boxAt(x1 - x0, 0.025, w, mat, (x0 + x1) / 2, y, z, 0, 0, 0, false, false);
  const solidZ = (z0, z1, x, mat = 'markWhite', w = 0.16, y = 0.07) => bNoShadow.boxAt(w, 0.025, z1 - z0, mat, x, y, (z0 + z1) / 2, 0, 0, 0, false, false);
  // south perimeter road (center 356, 16m wide)
  dashX(-560, 750, 356);
  solidX(-560, 760, 350, 'markWhite'); solidX(-560, 760, 362, 'markWhite');
  // north perimeter road (center -368)
  dashX(-550, 740, -368);
  // inner roads
  dashX(-550, 740, 104); solidX(-550, 750, 99.2); solidX(-550, 750, 109.2);
  dashX(-550, 740, -112); solidX(-550, 750, -117.2); solidX(-550, 750, -107.2);
  // boulevard center double yellow + lanes
  solidZ(122, 340, -411, 'markYellow', 0.14); solidZ(122, 340, -409, 'markYellow', 0.14);
  dashZ(124, 338, -404.5); dashZ(124, 338, -415.5);
  solidZ(120, 342, -420.5); solidZ(120, 342, -399.5);
  // public road center
  dashX(-1080, 1280, 407, 'markYellow', 4, 6, 0.22, 0.05);
  // zebra crossings
  const zebraX = (xc, z0, z1, y = 0.075, w = 0.55, gap = 0.55) => { for (let z = z0; z < z1; z += w + gap) bNoShadow.boxAt(3.4, 0.028, w, 'markWhite', xc, y, z + w / 2, 0, 0, 0, false, false); };
  const zebraZ = (zc, x0, x1, y = 0.075, w = 0.55, gap = 0.55) => { for (let x = x0; x < x1; x += w + gap) bNoShadow.boxAt(w, 0.028, 3.4, 'markWhite', x + w / 2, y, zc, 0, 0, 0, false, false); };
  zebraX(-410, 349, 363);          // across south ring at gate
  zebraZ(122, -421, -399);         // across boulevard just south of junction
  zebraX(-300, 97.5, 110.5);       // crossings over inner south road
  zebraX(-100, 97.5, 110.5);
  zebraX(70, 97.5, 110.5);
  zebraX(-80, -118.5, -105.5);     // crossings over inner north road
  zebraX(130, -118.5, -105.5);
  // stopped lines & arrows (simple chevrons)
  const arrowX = (x, z, mat = 'markWhite') => {
    bNoShadow.boxAt(2.4, 0.028, 0.3, mat, x, 0.072, z, 0, 0, 0, false, false);
    bNoShadow.boxAt(1.0, 0.028, 0.28, mat, x + 1.1, 0.072, z + 0.34, 0, 0.72, 0, false, false);
    bNoShadow.boxAt(1.0, 0.028, 0.28, mat, x + 1.1, 0.072, z - 0.34, 0, -0.72, 0, false, false);
  };
  arrowX(-395, 355); arrowX(-425, 357); arrowX(-407, -111); arrowX(300, 102); arrowX(300, -114);

  // ---------------------------------------------------------------- MAIN GATE (SOUTH)
  {
    const gx = -410, gz = 376;
    // pylons
    for (const px of [-444, -376]) {
      b.boxAt(4.6, 9.6, 3.6, 'wallTrim', px, 4.8, gz);
      b.boxAt(4.9, 1.1, 3.9, 'stripeOrange', px, 8.6, gz);
      b.boxAt(5.2, 0.6, 4.2, 'concreteLight', px, 0.3, gz);
      b.boxAt(0.45, 6.4, 3.75, 'lampWarm', px + (px < gx ? 2.15 : -2.15), 5.0, gz);
    }
    // top beam
    b.boxAt(76, 2.6, 4.0, 'wallTrim', gx, 9.8, gz);
    b.boxAt(77, 0.38, 4.2, 'stripeOrange', gx, 11.3, gz);
    b.boxAt(77, 0.38, 4.2, 'steelDark', gx, 8.35, gz);
    // crest sign on beam facing south (+z)
    const back = new THREE.Mesh(new THREE.PlaneGeometry(52, 3.4), new THREE.MeshStandardMaterial({ color: 0x0f161e, roughness: 0.4, metalness: 0.4 }));
    back.position.set(gx, 9.75, gz + 2.06); g.add(back);
    const sg = makeSignPlane({ w: 52, h: 3.4, lines: [
      { text: 'AETHER MOTORS', size: 0.6, color: '#ffffff', weight: 800, align: 'center', gap: 0.02 },
      { text: '曜驰智造  ·  华东零碳旗舰工厂  ·  PLANT 01', size: 0.14, color: '#ff8a4d', weight: 600, align: 'center', font: FONT_CN },
    ], bg: 'rgba(0,0,0,0)' });
    sg.position.set(gx, 9.75, gz + 2.1); g.add(sg);
    // guardhouse
    b.boxAt(7.4, 0.35, 5.4, 'white', -386, 3.6, 366);
    b.boxAt(6.8, 2.9, 4.8, 'glassBlueOpaque', -386, 1.8, 366);
    b.boxAt(7.0, 0.5, 5.0, 'wallTrim', -386, 0.4, 366);
    b.boxAt(7.6, 0.16, 5.6, 'stripeOrange', -386, 3.36, 366);
    // barrier arms across entry lanes
    for (const bx of [-417, -403]) {
      b.cylAt(0.14, 0.16, 1.2, 10, 'steelDark', bx - 3.1, 0.65, 366.5);
      b.boxAt(5.6, 0.16, 0.16, 'white', bx, 1.2, 366.5);
      b.boxAt(0.9, 0.17, 0.17, 'red', bx - 2.0, 1.2, 366.5);
      b.boxAt(0.9, 0.17, 0.17, 'red', bx + 0.2, 1.2, 366.5);
      b.boxAt(0.9, 0.17, 0.17, 'red', bx + 2.1, 1.2, 366.5);
    }
    // visitor lane sign
    b.boxAt(1.6, 2.4, 0.3, 'stripeCyan', gx + 22, 2.8, gz - 2.6, 0, 0, 0);
    b.boxAt(1.6, 2.4, 0.3, 'stripeOrange', gx - 22, 2.8, gz - 2.6, 0, 0, 0);
    // low feature walls / hedges
    for (const sx of [-1, 1]) {
      b.boxAt(20, 1.0, 1.6, 'planter', gx + sx * 42, 0.5, gz);
      b.boxAt(18.5, 0.75, 1.1, 'leafB', gx + sx * 42, 1.25, gz);
    }
  }

  // ---------------------------------------------------------------- CAMPUS: VISITOR / EXPERIENCE CENTER
  {
    const z0 = 154, z1 = 236, x0 = -552, x1 = -460;
    createOfficeBlock({
      parent: g, mats, T, x0, x1, z0, z1, floors: 2, floorH: 5.3, baseY: 0.1,
      glassMat: 'glass', palette: 'white', solar: false, name: 'VisitorCenter',
      sign: { w: Math.min((x1 - x0) * 0.62, 54), h: 4.7, x: (x0 + x1) / 2, y: 7.55, lines: [
        { text: 'AETHER  ·  EXPERIENCE CENTER', size: 0.15, color: '#ff7a3d', weight: 700, gap: 0.085 },
        { text: '品牌体验中心', size: 0.44, color: '#ffffff', weight: 700, font: FONT_CN, gap: 0.02 },
        { text: 'VISITOR & DELIVERY CENTER  ·  PLANT 01', size: 0.14, color: 'rgba(224,236,248,0.86)', weight: 600 },
      ] },
    });
    // solar canopy over west wing roof (avoid central sign/plant)
    // (small array on east wing)
    addSolarArray(g, T, { x0: x1 - 34, x1: x1 - 6, z0: z0 + 8, z1: z1 - 8, baseY: 10.1 + 0.35, panelW: 3.0, panelD: 1.9 });
    // long cantilever roof feature
    b.boxAt(100, 0.5, 12, 'white', -506, 11.1, 240.5);
    b.boxAt(98, 0.22, 0.4, 'stripeOrange', -506, 10.82, 246.2);
    for (const px of [-548, -508, -468]) b.boxAt(0.5, 10.8, 0.5, 'steelDark', px, 5.4, 243);
    // water feature
    b.boxAt(62, 0.6, 28, 'planter', -527, 0.35, 302);
    b.boxAt(58.5, 0.25, 24.5, 'water', -527, 0.66, 302);
    for (const fx of [-547, -533, -519, -505]) b.cylAt(0.18, 0.26, 0.9, 10, 'chrome', fx, 0.95, 302);
    // AETHER monument pylon
    b.boxAt(3.2, 7.2, 1.2, 'wallTrim', -447, 3.7, 330);
    b.boxAt(3.5, 0.34, 1.4, 'stripeOrange', -447, 7.4, 330);
    b.boxAt(5.2, 0.5, 3.2, 'concreteLight', -447, 0.25, 330);
    const mon = makeSignPlane({ w: 2.8, h: 5.8, bg: 'rgba(0,0,0,0)', lines: [
      { text: 'AETHER', size: 0.19, color: '#ffffff', weight: 800, align: 'center', gap: 0.03 },
      { text: '曜驰智造', size: 0.14, color: '#ff8a4d', weight: 700, font: FONT_CN, align: 'center', gap: 0.07 },
      { text: 'ZERO CARBON', size: 0.075, color: 'rgba(210,224,238,0.85)', weight: 600, align: 'center', gap: 0.015 },
      { text: 'PLANT 01', size: 0.075, color: 'rgba(210,224,238,0.85)', weight: 600, align: 'center' },
    ] });
    mon.position.set(-447, 3.75, 330.63); g.add(mon);
    // flag poles with animated cloth flags
    for (let i = 0; i < 3; i++) {
      const fx = -488 + i * 7, fz = 340;
      b.cylAt(0.08, 0.11, 12, 8, 'steelLight', fx, 6.1, fz);
      b.cylAt(0.15, 0.15, 0.12, 10, 'steelDark', fx, 12.14, fz);
      b.cylAt(0.55, 0.65, 0.35, 12, 'concreteLight', fx, 0.25, fz);
      const tex = makeCanvasTexture(256, 160, (ctx, W, H) => {
        ctx.fillStyle = i === 1 ? '#ff6a2b' : '#f2f3ef'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = i === 1 ? '#f5f1e6' : '#ff6a2b';
        ctx.fillRect(0, H * 0.68, W, H * 0.15);
        ctx.fillStyle = i === 1 ? '#18222c' : '#18222c';
        ctx.font = '800 74px ' + FONT_DISPLAY; ctx.textBaseline = 'middle'; ctx.fillText('AETHER', 18, H * 0.38);
        ctx.fillStyle = i === 1 ? '#f5f1e6' : '#ff6a2b'; ctx.font = '700 23px ' + FONT_DISPLAY; ctx.fillText('ZERO CARBON · PLANT 01', 20, H * 0.86);
      });
      const geo = new THREE.PlaneGeometry(2.9, 1.78, 12, 5); geo.translate(1.45, 0, 0);
      const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.68, metalness: 0.0 });
      const mesh = new THREE.Mesh(geo, mat); mesh.position.set(fx + 0.05, 11.15, fz); mesh.castShadow = true; g.add(mesh);
      flags.push({ mesh, geo, phase: i * 1.7, baseX: fx + 0.05, baseZ: fz });
    }
    // drop-off canopy cars (2 parked premium cars)
    parked.push({ x: -470, z: 250, ry: -Math.PI / 2, color: 0x17386b });
    parked.push({ x: -458, z: 250, ry: -Math.PI / 2, color: 0x3d4650 });
  }

  // ---------------------------------------------------------------- CAMPUS: EMPLOYEE COMMONS
  {
    const x0 = -388, x1 = -262, z0 = 154, z1 = 246;
    createOfficeBlock({
      parent: g, mats, T, x0, x1, z0, z1, floors: 3, floorH: 4.3, baseY: 0.1,
      glassMat: 'glass', palette: 'wood', solar: false, name: 'Commons',
      sign: { w: 48, h: 4.8, x: (x0 + x1) / 2, y: 11.2, lines: [
        { text: 'AETHER COMMONS', size: 0.16, color: '#ff7a3d', weight: 700, gap: 0.075 },
        { text: '员工中心 · 餐厅 · 健身', size: 0.36, color: '#ffffff', weight: 700, font: FONT_CN, gap: 0.03 },
        { text: 'PEOPLE FIRST  ·  WELLBEING CAMPUS', size: 0.115, color: 'rgba(224,236,248,0.85)', weight: 600 },
      ] },
    });
    addSolarArray(g, T, { x0: x0 + 8, x1: x0 + 48, z0: z0 + 10, z1: z1 - 10, baseY: 13.0 + 0.3, panelW: 3.0, panelD: 1.9 });
    // outdoor terrace umbrellas + tables
    const umbCols = ['stripeOrange', 'white', 'stripeCyan', 'stripeOrange', 'white'];
    for (let i = 0; i < 5; i++) {
      const ux = -384 + i * 17, uz = 262;
      b.cylAt(0.07, 0.07, 2.6, 8, 'steelDark', ux, 1.35, uz);
      b.coneAt(2.5, 0.7, 10, umbCols[i], ux, 2.75, uz, 0, 0, 0, 0.12);
      b.cylAt(0.75, 0.75, 0.08, 14, 'white', ux, 0.86, uz);
      b.cylAt(0.1, 0.18, 0.82, 8, 'steelDark', ux, 0.45, uz);
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; b.boxAt(0.5, 0.5, 0.5, 'wood', ux + Math.cos(a) * 1.45, 0.3, uz + Math.sin(a) * 1.45); }
    }
    // reflection pool / lawn edge near commons
    b.boxAt(70, 0.2, 1.2, 'planter', -320, 0.3, 300);
    b.boxAt(68, 0.6, 0.9, 'leafA', -320, 0.75, 300);
    for (let i = 0; i < 12; i++) {
      const fx = -390 + i * 12;
      b.boxAt(6, 0.45, 1.6, 'planter', fx, 0.25, 244);
      b.boxAt(5.4, 0.5, 1.2, i % 3 === 0 ? 'flowerRed' : 'leafB', fx, 0.72, 244);
    }
  }

  // ---------------------------------------------------------------- EMPLOYEE PARKING + SOLAR CARPORT
  const bayStep = 3.3, bayX0 = -216; // 132 bays -> centers -216 + 3.3*i
  {
    const rows = [
      { z: 170, ry: -Math.PI / 2, canopy: true },
      { z: 210, ry: Math.PI / 2, canopy: false },
      { z: 250, ry: -Math.PI / 2, canopy: true },
    ];
    for (const row of rows) {
      for (let i = 0; i <= 132; i++) {
        // bay separator lines
        bNoShadow.boxAt(0.14, 0.025, 5.6, 'markWhite', bayX0 - 1.65 + i * bayStep, 0.07, row.z, 0, 0, 0, false, false);
      }
      for (let i = 0; i < 132; i++) {
        if (rng() > 0.14) continue;
        const cx = bayX0 + i * bayStep + (rng() - 0.5) * 0.25;
        parked.push({ x: cx, z: row.z + (rng() - 0.5) * 0.35, ry: row.ry + (rng() - 0.5) * 0.035, color: colorPick() });
      }
    }
    // EV chargers on row 1, bays 96..111
    for (let i = 96; i < 112; i++) {
      if (i % 2) continue;
      const cx = bayX0 + i * bayStep + bayStep * 0.5;
      b.boxAt(0.34, 1.7, 0.3, 'white', cx, 0.9, 162.7);
      b.boxAt(0.2, 0.3, 0.08, 'ledGreen', cx, 1.35, 162.9);
      b.boxAt(0.24, 0.32, 0.5, 'stripeCyan', cx, 1.55, 162.75);
    }
    // solar carport portals for rows 1 & 3
    for (const row of rows.filter(r => r.canopy)) {
      const zc = row.z;
      // cross beams
      for (const bz of [zc - 6.2, zc + 6.2]) {
        b.boxAt(452, 0.34, 0.38, 'steelBlue', -4, 5.1, bz);
        b.boxAt(452, 0.16, 0.5, 'stripeCyan', -4, 5.36, bz);
      }
      for (let k = 0; k <= 22; k++) {
        const px = -220 + k * 19.8;
        for (const pz of [zc - 6.2, zc + 6.2]) {
          b.boxAt(0.42, 5.1, 0.42, 'steelBlue', px, 2.55, pz);
          b.boxAt(0.9, 0.35, 0.9, 'concreteDark', px, 0.2, pz);
        }
        b.beam(px, 5.2, zc - 6.2, px, 5.7, zc + 6.2, 0.26, 0.26, 'steelBlue');
        b.beam(px, 5.7, zc - 6.2, px, 5.2, zc + 6.2, 0.26, 0.26, 'steelBlue');
      }
      // inverter cabinets at ends
      for (const ix of [-226, 220]) {
        b.boxAt(1.5, 2.0, 1.0, 'white', ix, 1.1, zc + 8.4);
        b.boxAt(0.5, 0.36, 0.06, 'ledGreen', ix, 1.5, zc + 8.93);
      }
      addSolarArray(g, T, { x0: -222, x1: 222, z0: zc - 4.4, z1: zc + 4.4, baseY: 5.35, panelW: 3.25, panelD: 2.05, gapX: 0.22, rowGap: 1.6, tilt: 0.3 });
    }
    // south landscape strip trees
    for (let k = 0; k < 22; k++) trees.push({ x: -226 + k * 21.6 + (rng() - 0.5) * 2, z: 286 + (rng() - 0.5) * 4, s: 0.82 + rng() * 0.2, c: k % 3 });
    // solar info totem
    b.boxAt(1.0, 2.2, 0.24, 'wallTrim', 108, 1.3, 154.2);
    const totem = makeSignPlane({ w: 1.0, h: 2.2, lines: [
      { text: '4.4', size: 0.34, color: '#3ee6a6', weight: 800, align: 'center', font: FONT_DISPLAY },
      { text: 'MWp', size: 0.15, color: '#ffffff', weight: 700, align: 'center', font: FONT_DISPLAY },
      { text: '光伏车棚', size: 0.11, color: '#cfdae5', weight: 600, align: 'center', font: FONT_CN },
    ], bg: 'rgba(12,18,26,0.92)' });
    totem.position.set(108, 1.34, 154.34); g.add(totem);
  }

  // ---------------------------------------------------------------- R&D CENTER (always solid)
  {
    const x0 = -128, x1 = 32, z0 = -236, z1 = -126;
    createOfficeBlock({
      parent: g, mats, T, x0, x1, z0, z1, floors: 4, floorH: 4.25, baseY: 0.1,
      glassMat: 'glass', palette: 'white', solar: false, name: 'R&D Center',
      sign: { w: 58, h: 5.4, x: (x0 + x1) / 2, y: 14.9, lines: [
        { text: 'AETHER  R&D  CENTER', size: 0.16, color: '#ff7a3d', weight: 700, gap: 0.08 },
        { text: '研发验证中心', size: 0.42, color: '#ffffff', weight: 700, font: FONT_CN, gap: 0.03 },
        { text: 'ELECTRIC  ·  INTELLIGENT  ·  ZERO CARBON', size: 0.115, color: 'rgba(224,236,248,0.86)', weight: 600 },
      ] },
    });
    // solar bands left & right of plant
    addSolarArray(g, T, { x0: x0 + 5, x1: x0 + 46, z0: z0 + 8, z1: z1 - 8, baseY: 17.3 + 0.35, panelW: 3.1, panelD: 1.95 });
    addSolarArray(g, T, { x0: x1 - 46, x1: x1 - 5, z0: z0 + 8, z1: z1 - 8, baseY: 17.3 + 0.35, panelW: 3.1, panelD: 1.95 });
    // plaza feature: 'E=MC²' style EV sculpture (stylized charging bolt arch)
    b.boxAt(8, 0.5, 3.0, 'planter', -48, 0.3, -122.5);
    b.boxAt(7.2, 0.5, 2.2, 'leafB', -48, 0.65, -122.5);
    // R&D north parking (2 double rows)
    const parkRows = [{ z: -334, ry: Math.PI / 2 }, { z: -328, ry: -Math.PI / 2 }, { z: -292, ry: Math.PI / 2 }, { z: -286, ry: -Math.PI / 2 }];
    for (const row of parkRows) {
      for (let x = -114; x <= 150; x += 3.3) bNoShadow.boxAt(0.14, 0.025, 5.3, 'markWhite', x, 0.07, row.z, 0, 0, 0, false, false);
      for (let x = -112.3; x < 148.6; x += 3.3) {
        if (rng() > 0.13) continue;
        parked.push({ x: x + (rng() - 0.5) * 0.25, z: row.z, ry: row.ry + (rng() - 0.5) * 0.03, color: colorPick() });
      }
    }
    // EV chargers for R&D lot
    for (let k = 0; k < 8; k++) {
      const cx = -95 + k * 3.3;
      b.boxAt(0.32, 1.65, 0.3, 'white', cx, 0.9, -336.6);
      b.boxAt(0.18, 0.28, 0.07, 'ledGreen', cx, 1.32, -336.42);
    }
  }

  // ---------------------------------------------------------------- SUPPLIER PARK (3 industrial units)
  {
    const units = [
      { x0: 228, x1: 302, name: 'SEATECH', cn: '座椅系统', en: 'SEATECH  ·  SEATING SYSTEMS', color: 'stripeOrange', tint: 0xf1f2f0 },
      { x0: 310, x1: 384, name: 'VOLTAX', cn: '电驱科技', en: 'VOLTAX  ·  E-DRIVE TECHNOLOGY', color: 'stripeCyan', tint: 0xe9edf0 },
      { x0: 392, x1: 466, name: 'LUMEN', cn: '汽车玻璃', en: 'LUMEN  ·  AUTOMOTIVE GLAZING', color: 'stripeOrange', tint: 0xf1f2f0 },
    ];
    const z0 = -236, z1 = -126;
    for (const u of units) {
      const W = u.x1 - u.x0, cx = (u.x0 + u.x1) / 2, cz = (z0 + z1) / 2;
      // body + lower band
      b.boxAt(W - 4, 11.2, 106, 'wallPanel', cx, 5.7, cz);
      b.boxAt(W - 3.4, 3.8, 106.8, 'wallLower', cx, 1.9, cz);
      b.boxAt(W - 3.0, 0.42, 107.2, u.color, cx, 3.45, cz);
      b.boxAt(W - 1.0, 0.7, 109.2, 'parapet', cx, 11.55, cz);
      b.boxAt(W - 1.2, 0.16, 109.4, u.color, cx, 11.25, cz);
      // facade pilasters & ribbon windows
      for (let x = u.x0 + 5; x < u.x1 - 3; x += 9) {
        b.boxAt(0.42, 7.2, 0.3, 'wallTrim', x, 7.5, z1 - 1.85);
        b.boxAt(0.42, 7.2, 0.3, 'wallTrim', x, 7.5, z0 + 1.85);
      }
      b.boxAt(W - 12, 1.5, 0.1, 'glassBlueOpaque', cx, 6.4, z1 - 1.72);
      // dark entrance
      b.boxAt(13, 3.2, 0.14, 'wallTrim', cx + 12, 1.7, z1 - 1.8);
      b.boxAt(12.2, 2.7, 0.08, 'glassBlueOpaque', cx + 12, 1.65, z1 - 1.92);
      // roof plant + solar
      b.boxAt(16, 2.0, 7, 'wallPanelGrey', cx - 14, 12.7, cz - 22);
      addSolarArray(g, T, { x0: u.x0 + 5, x1: u.x1 - 5, z0: z0 + 10, z1: z1 - 22, baseY: 11.75, panelW: 3.1, panelD: 1.95, tilt: 0.3 });
      // sign board on south facade
      const back = new THREE.Mesh(new THREE.PlaneGeometry(38, 6.0), new THREE.MeshStandardMaterial({ color: 0x101821, roughness: 0.42, metalness: 0.4 }));
      back.position.set(cx, 8.8, z1 - 1.62); g.add(back);
      const sp = makeSignPlane({ w: 38, h: 6.0, bg: 'rgba(0,0,0,0)', lines: [
        { text: u.en, size: 0.13, color: '#ff7a3d', weight: 700, gap: 0.085 },
        { text: u.name, size: 0.46, color: '#ffffff', weight: 800, gap: 0.02 },
        { text: u.cn + '  ·  AETHER SUPPLIER PARK', size: 0.16, color: 'rgba(224,236,248,0.86)', weight: 600, font: FONT_CN },
      ] });
      sp.position.set(cx, 8.8, z1 - 1.58); g.add(sp);
      // roof logo edge
      b.boxAt(W - 6, 0.35, 0.5, u.color, cx, 12.05, z1 - 2.2);
      // north docks
      for (let k = 0; k < 3; k++) {
        const dx = u.x0 + 16 + k * 20;
        b.boxAt(7.5, 3.2, 0.16, 'wallTrim', dx, 1.8, z0 + 1.75);
        b.boxAt(6.7, 2.7, 0.1, 'machineGrey', dx, 1.75, z0 + 1.66);
        b.boxAt(8.0, 0.28, 0.3, u.color, dx, 3.55, z0 + 1.6);
      }
    }
    // supplier park sign at lane
    b.boxAt(30, 0.5, 1.2, 'parapet', 348, 3.0, -240.5);
    for (const px of [334, 362]) b.boxAt(0.6, 3.0, 0.6, 'steelDark', px, 1.5, -240.5);
    // small delivery vans parked at docks (simple boxes)
    for (let k = 0; k < 5; k++) {
      const vx = 244 + k * 46;
      b.boxAt(6.2, 2.4, 2.3, 'white', vx, 1.75, -245.5);
      b.boxAt(2.0, 1.7, 2.1, 'white', vx + 3.9, 1.4, -245.5);
      b.boxAt(0.15, 0.8, 1.9, 'glassCarDark', vx + 4.83, 1.8, -245.5);
      b.boxAt(6.25, 0.55, 2.34, k % 2 ? 'stripeOrange' : 'stripeCyan', vx, 1.25, -245.5);
    }
  }

  // ---------------------------------------------------------------- EV TRUCK CHARGING DEPOT
  {
    const x0 = 486, x1 = 596, z0 = -250, z1 = -120;
    // canopy columns & beams
    for (let k = 0; k <= 5; k++) {
      const px = 494 + k * 19;
      for (const pz of [-238, -132]) {
        b.boxAt(0.55, 7.0, 0.55, 'steelBlue', px, 3.5, pz);
        b.boxAt(1.0, 0.4, 1.0, 'concreteDark', px, 0.2, pz);
      }
      b.boxAt(0.36, 0.42, 106, 'steelBlue', px, 6.9, -185);
    }
    for (const bz of [-238, -211, -185, -159, -132]) b.boxAt(100, 0.36, 0.34, 'steelBlue', 541, 7.0, bz);
    // roof solar (2 rows along x) - two long bands
    addSolarArray(g, T, { x0: 492, x1: 590, z0: -236, z1: -222, baseY: 7.25, panelW: 3.2, panelD: 2.0, tilt: 0.28 });
    addSolarArray(g, T, { x0: 492, x1: 590, z0: -198, z1: -184, baseY: 7.25, panelW: 3.2, panelD: 2.0, tilt: 0.28 });
    addSolarArray(g, T, { x0: 492, x1: 590, z0: -160, z1: -146, baseY: 7.25, panelW: 3.2, panelD: 2.0, tilt: 0.28 });
    // chargers & signs
    const cabCols = [0xf3f5f6, 0xdce7e4, 0xf3f5f6, 0xcdd9e3, 0xe9eef0];
    const bays = [502, 522, 542, 562, 582];
    bays.forEach((bx, i) => {
      // charger post
      b.boxAt(1.2, 2.4, 0.8, 'white', bx + 2.6, 1.25, -168.5);
      b.boxAt(0.75, 0.55, 0.06, 'ledGreen', bx + 2.6, 1.65, -168.08);
      b.boxAt(0.1, 2.0, 0.1, 'steelDark', bx + 2.3, 3.3, -168.5);
      b.boxAt(0.7, 0.58, 0.14, 'graphite', bx + 2.6, 4.42, -168.42);
      // truck parked facing +z, centered z=-200
      if (i < 4) {
        const tr = createTruck({ cabColor: cabCols[i], trailer: i === 3 ? 'tanker' : 'box', brand: 'AETHER ZERO', sub: '纯电重卡 · 厂内零碳配送', accent: 0x2fc7d8 });
        tr.position.set(bx, 0.06, -200); tr.rotation.y = -Math.PI / 2; g.add(tr);
      }
    });
    // depot totem
    b.boxAt(1.6, 3.2, 0.4, 'wallTrim', 590, 2.0, -128.5);
    const t = makeSignPlane({ w: 1.6, h: 3.2, lines: [
      { text: 'EV', size: 0.3, color: '#3ee6a6', weight: 800, align: 'center' },
      { text: 'TRUCK CHARGE', size: 0.1, color: '#ffffff', weight: 700, align: 'center' },
      { text: '零碳重卡充电站', size: 0.095, color: '#cfdae5', weight: 600, align: 'center', font: FONT_CN },
    ], bg: 'rgba(10,16,24,0.94)' });
    t.position.set(590, 2.02, -128.28); g.add(t);
  }

  // ---------------------------------------------------------------- LOGISTICS DOCKS + PARKED TRUCKS
  {
    // 6 dock positions along logistics north wall z=-252
    const dockXs = [-370, -338, -306, -274, -242, -210];
    dockXs.forEach((dx, i) => {
      b.boxAt(8.5, 3.6, 0.2, 'wallTrim', dx, 2.0, -252.06);
      b.boxAt(7.5, 3.1, 0.12, 'machineGrey', dx, 2.0, -251.95);
      for (let k = 0; k < 5; k++) b.boxAt(7.3, 0.1, 0.08, 'steelDark', dx, 0.8 + k * 0.56, -251.86);
      b.boxAt(9.0, 0.3, 0.36, 'stripeOrange', dx, 4.0, -251.9);
      b.boxAt(0.6, 0.6, 0.3, 'ledGreen', dx + 4.3, 3.6, -251.85);
    });
    // 4 trucks backed into docks
    const dockTrucks = [[-370, 0xf3f5f6], [-306, 0x2d6aa8], [-242, 0xf3f5f6], [-210, 0xe8edf0]];
    dockTrucks.forEach(([dx, col], i) => {
      const tr = createTruck({ cabColor: col, trailer: 'box', brand: i % 2 ? 'VOLTARA SUPPLY' : 'AETHER LOGISTICS', sub: i % 2 ? 'TIER-1 同步供货 · JIT' : '零碳供应链 · 循环取货', cast: true });
      tr.position.set(dx, 0.06, -260.4); tr.rotation.y = Math.PI / 2; g.add(tr);
    });
    // two more parked tractors along dock yard east
    const t3 = createTruck({ cabColor: 0xff6426, trailer: 'box', brand: 'AETHER LOGISTICS', sub: '零碳供应链 · 循环取货' });
    t3.position.set(-152, 0.06, -295); t3.rotation.y = 0; g.add(t3);
    const t4 = createTruck({ cabColor: 0xeef1f2, trailer: 'tanker', accent: 0x2fc7d8 });
    t4.position.set(-152, 0.06, -322); t4.rotation.y = 0; g.add(t4);
  }

  // ---------------------------------------------------------------- FINISHED VEHICLE YARD + CAR CARRIERS
  {
    const yardRows = [618, 634, 664, 680, 712];
    for (let r = 0; r < yardRows.length; r++) {
      const x = yardRows[r];
      for (let z = -108; z <= 88; z += 3.15) bNoShadow.boxAt(5.4, 0.026, 0.13, 'markWhite', x, 0.068, z, 0, 0, 0, false, false);
      for (let z = -106.4; z < 86; z += 3.15) {
        if (rng() > 0.21) continue;
        parked.push({ x: x + (rng() - 0.5) * 0.3, z: z + (rng() - 0.5) * 0.2, ry: (rng() - 0.5) * 0.04, color: colorPick() });
      }
    }
    // drive aisles
    dashZ(-110, 92, 650, 'markYellow', 3, 5, 0.16, 0.068);
    dashZ(-110, 92, 696, 'markYellow', 3, 5, 0.16, 0.068);
    // lighting masts
    for (const [mx, mz] of [[606, -112], [606, 4], [606, 92], [746, -112], [746, 92]]) {
      b.cylAt(0.16, 0.24, 16, 8, 'steelLight', mx, 8.1, mz);
      b.boxAt(3.0, 0.3, 0.8, 'steelDark', mx, 16.1, mz);
      b.boxAt(2.6, 0.12, 0.6, 'lampCool', mx, 15.92, mz);
    }
    // FVL office / handover pavilion
    b.boxAt(10, 4.2, 8, 'white', 744, 2.2, 92);
    b.boxAt(10.4, 0.4, 8.4, 'stripeOrange', 744, 4.45, 92);
    b.boxAt(8.6, 1.9, 0.15, 'glassBlueOpaque', 744, 2.5, 96.08);
    // two loaded car-carrier trucks near yard west edge
    for (let k = 0; k < 2; k++) {
      const carrier = createTruck({ cabColor: k ? 0xff6426 : 0xf3f5f6, trailer: 'carrier', accent: 0xff6426 });
      const spots = [[-5.5, 1.47, 0], [-0.2, 1.47, 0], [-5.4, 4.46, 0], [0.1, 4.46, 0]];
      spots.forEach(([cx, cy, cz], j) => {
        const car = createCar({ color: colorPick(), variant: 'full', cast: true });
        car.position.set(cx, cy, cz); car.rotation.y = 0; carrier.add(car);
      });
      carrier.position.set(612 + k * 46, 0.06, -114); carrier.rotation.y = k ? Math.PI * 0.0 : 0;
      // rotation 0 makes them 17m long toward +x from x=612... but yard starts 600; place along z lane at x=612 facing east
      carrier.position.set(608, 0.06, k ? -22 : -58);
      g.add(carrier);
      // adjust: trucks face +x and occupy z ~ -58/-22, inside yard; rotate to sit along x
    }
  }

  // ---------------------------------------------------------------- MOVING TRUCKS ON NORTH ROAD
  const movers = [];
  {
    const specs = [
      { x: -420, z: -371, dir: 1, speed: 10.5, color: 0xf3f5f6, brand: 'AETHER LOGISTICS', sub: '零碳供应链 · 循环取货' },
      { x: 300, z: -363, dir: -1, speed: 9.5, color: 0x2d6aa8, brand: 'VOLTARA SUPPLY', sub: 'TIER-1 同步供货 · JIT' },
    ];
    for (const s of specs) {
      const tr = createTruck({ cabColor: s.color, trailer: 'box', brand: s.brand, sub: s.sub, cast: true });
      tr.position.set(s.x, 0.06, s.z);
      tr.rotation.y = s.dir > 0 ? 0 : Math.PI;
      g.add(tr);
      movers.push({ obj: tr, dir: s.dir, speed: s.speed, x: s.x, z: s.z, min: -540, max: 742 });
    }
    ctx.updatables.push((t, dt) => {
      for (const m of movers) {
        m.x += m.dir * m.speed * dt;
        if (m.x > m.max) m.x = m.min;
        if (m.x < m.min) m.x = m.max;
        m.obj.position.x = m.x;
      }
    });
  }

  // ---------------------------------------------------------------- PERIMETER FENCE + GATES
  {
    const fenceMat = mats.fenceMat;
    const addFence = (x0, z0, x1, z1, h = 2.5) => {
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
      const geo = new THREE.PlaneGeometry(len, h);
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 2.5, uv.getY(i) * h / 2.5);
      const m = new THREE.Mesh(geo, fenceMat);
      m.position.set((x0 + x1) / 2, 0.2 + h / 2, (z0 + z1) / 2);
      m.rotation.y = Math.atan2(-dz, dx);
      m.castShadow = false; m.receiveShadow = false; g.add(m);
      const n = Math.round(len / 6);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        b.boxAt(0.18, h + 0.55, 0.18, 'steelDark', x0 + dx * t, 0.2 + (h + 0.55) / 2, z0 + dz * t, 0, 0, 0, false, false);
      }
    };
    // South fence: opening at gate x[-434,-386]
    addFence(-578, 384, -438, 384); addFence(-382, 384, 774, 384);
    // East fence: gate opening z[-70,40]
    addFence(774, -386, 774, -72); addFence(774, 42, 774, 384);
    // North fence
    addFence(-578, -386, 774, -386);
    // West fence: logistics gate opening z[-330,-288]
    addFence(-578, -386, -578, -332); addFence(-578, -286, -578, 384);
    // East gate guard booth & arm
    b.boxAt(4.5, 3.0, 3.6, 'white', 762, 1.65, 46, 0, 0, 0);
    b.boxAt(3.8, 1.4, 0.12, 'glassBlueOpaque', 762, 2.05, 47.84, 0, 0, 0);
    b.boxAt(4.8, 0.22, 3.9, 'stripeOrange', 762, 3.3, 46, 0, 0, 0);
    b.boxAt(0.2, 0.2, 7.5, 'white', 758.8, 1.25, 24, 0, 0, 0);
    b.boxAt(0.22, 0.22, 1.2, 'red', 758.8, 1.25, 21, 0, 0, 0);
    b.boxAt(0.22, 0.22, 1.2, 'red', 758.8, 1.25, 25, 0, 0, 0);
    // west logistics gate arch
    for (const pz of [-342, -276]) b.boxAt(2.6, 6.8, 2.6, 'wallTrim', -574, 3.5, pz, 0, 0, 0);
    b.boxAt(3.0, 1.6, 74, 'stripeOrange', -574, 7.0, -309, 0, 0, 0);
  }

  // ---------------------------------------------------------------- TREES (instanced)
  const addTreeRow = (x0, z0, x1, z1, count, s = 1, jitter = 1.6) => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      trees.push({ x: x0 + (x1 - x0) * t + (rng() - 0.5) * jitter * 2, z: z0 + (z1 - z0) * t + (rng() - 0.5) * jitter * 2, s: s * (0.85 + rng() * 0.32), c: Math.floor(rng() * 3) });
    }
  };
  // boulevard median
  addTreeRow(-410, 136, -410, 336, 13, 0.62, 0.5);
  // south lawn strip between road & campus/parking
  addTreeRow(-548, 134, -444, 134, 7, 0.82, 2.2);
  addTreeRow(-236, 136, 236, 136, 27, 0.86, 2.5);
  // parking south landscape
  addTreeRow(-228, 290, 228, 290, 20, 0.84, 2.8);
  // lawn strip between road & proving ground
  addTreeRow(292, 124, 744, 124, 16, 0.86, 2.2);
  // infield corner groves
  addTreeRow(344, 196, 356, 288, 4, 0.8, 1.5);
  addTreeRow(686, 196, 678, 288, 4, 0.8, 1.5);
  addTreeRow(380, 178, 410, 182, 2, 0.72, 1.2);
  addTreeRow(640, 300, 670, 300, 2, 0.72, 1.2);
  // between R&D/parking & north road
  addTreeRow(-100, -355.5, 470, -355.5, 22, 0.8, 2.2);
  // supplier park / EV depot buffer
  addTreeRow(482, -244, 482, -132, 6, 0.68, 1.2);
  // finished yard buffer
  addTreeRow(597, -104, 597, 84, 8, 0.72, 1.0);
  // logistics yard edges
  addTreeRow(-392, -344, -392, -300, 2, 0.85, 1.5);
  // outer public road trees + background clusters
  addTreeRow(-880, 426, 1120, 426, 46, 1.35, 3.5);
  addTreeRow(-560, 438, 1000, 438, 28, 1.2, 5.0);
  addTreeRow(-640, -430, 840, -430, 32, 1.5, 4.5);
  addTreeRow(-630, -300, -630, 300, 14, 1.4, 4.0);
  addTreeRow(830, -300, 830, 330, 14, 1.35, 4.0);
  // campus accent trees
  addTreeRow(-556, 256, -556, 336, 4, 0.72, 0.8);
  addTreeRow(-556, 148, -456, 148, 5, 0.78, 1.5); // in front of visitor center? keep small
  addTreeRow(-398, 252, -398, 300, 3, 0.72, 0.8);
  // random clusters outside fence
  for (let i = 0; i < 55; i++) {
    const side = i % 3;
    let x, z;
    if (side === 0) { x = -900 + rng() * 2000; z = -600 - rng() * 220; }
    else if (side === 1) { x = -820 - rng() * 200; z = -520 + rng() * 980; }
    else { x = 1000 + rng() * 220; z = -480 + rng() * 900; }
    trees.push({ x, z, s: 1.25 + rng() * 0.55, c: Math.floor(rng() * 3) });
  }
  buildTrees(g, mats, trees);

  // ---------------------------------------------------------------- FLUSH STATIC BATCHES & INSTANCED CARS
  b.flush(); bNoShadow.flush();
  createParkedCars(g, parked);

  // ---------------------------------------------------------------- LIVE CAMPUS: shuttles, moving cars, walking people, waving flags, fountain mist
  const shuttles = [];
  {
    const sA = buildShuttle(mats); sA.position.set(-417.0, 0.08, 300); g.add(sA);
    const sB = buildShuttle(mats); sB.position.set(-403.0, 0.08, 160); g.add(sB);
    shuttles.push({ g: sA, dir: 1, phase: 0.15, x: -417.0, z: 0 });   // southbound (+z), west lane
    shuttles.push({ g: sB, dir: -1, phase: 0.62, x: -403.0, z: 0 });  // northbound (-z), east lane
  }
  const campusCars = [];
  {
    const specs = [
      { x: -210, z: 190.5, dir: 1, speed: 3.4, color: 0x17386b, min: -228, max: 230, kind: 'parking' },
      { x: 120, z: 230.5, dir: -1, speed: 3.1, color: 0xe9eaec, min: -228, max: 230, kind: 'parking' },
      { x: -520, z: 108.5, dir: 1, speed: 8.0, color: 0xb4202c, min: -552, max: 748, kind: 'road' },
      { x: 380, z: 100.0, dir: -1, speed: 8.8, color: 0x3d4650, min: -552, max: 748, kind: 'road' },
    ];
    for (const sp of specs) {
      const car = createCar({ variant: 'full', color: sp.color, cast: true });
      car.position.set(sp.x, 0.06, sp.z); car.rotation.y = sp.dir > 0 ? 0 : Math.PI; g.add(car);
      campusCars.push({ car, ...sp });
    }
  }
  const walkers = [];
  {
    const w1 = createWorker({ pose: 'walk', suit: 0x2e65ad, helmet: 0xffffff });
    const w2 = createWorker({ pose: 'walk', suit: 0x245a92, helmet: 0xf2b90f });
    const w3 = createWorker({ pose: 'walk', suit: 0x355c8f, helmet: 0xffffff });
    g.add(w1, w2, w3);
    walkers.push({ w: w1, kind: 'blvd', phase: 0.1, x: -393.4, z: 300 });
    walkers.push({ w: w2, kind: 'lawn', phase: 0.35, x: -300, z: 150.2 });
    walkers.push({ w: w3, kind: 'plaza', phase: 0.7, x: -500, z: 336.2 });
  }
  if (ctx.drift) {
    ctx.drift.addZone(-527, 1.5, 302, 46, 0.8, 15, { count: 16, color: [0.8, 0.93, 1.0], alpha: 0.34, drift: 0.35 });
  }
  ctx.updatables.push((t, dt) => {
    // shuttles on AETHER boulevard
    for (const sh of shuttles) {
      const ph = frac(t / 56 + sh.phase);
      const z = sh.dir > 0 ? 116 + ph * 230 : 346 - ph * 230;
      sh.z = z; sh.g.position.set(sh.x, 0.08, z);
      sh.g.rotation.y = sh.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      sh.g.visible = z > 126 && z < 338;
    }
    // moving cars on parking aisles and campus avenues
    for (const c of campusCars) {
      const span = c.max - c.min;
      const ph = frac(t * c.speed / span + (c.kind === 'parking' ? (c.dir > 0 ? 0.0 : 0.45) : (c.dir > 0 ? 0.22 : 0.7)));
      const x = c.dir > 0 ? c.min + ph * span : c.max - ph * span;
      c.car.position.x = x;
      c.car.visible = c.kind === 'parking' ? (x > c.min + 4 && x < c.max - 4) : (x > c.min + 8 && x < c.max - 8);
    }
    // campus walkers
    for (const wk of walkers) {
      if (wk.kind === 'blvd') {
        const ph = frac(t / 92 + wk.phase);
        wk.z = 338 - ph * 214; wk.x = -393.4; wk.w.position.set(wk.x, 0.08, wk.z); wk.w.rotation.y = Math.PI / 2; wk.w.visible = wk.z > 130 && wk.z < 334;
      } else if (wk.kind === 'lawn') {
        const ph = frac(t / 68 + wk.phase);
        wk.x = -388 + ph * 134; wk.z = 150.2; wk.w.position.set(wk.x, 0.08, wk.z); wk.w.rotation.y = 0; wk.w.visible = wk.x > -384 && wk.x < -258;
      } else {
        const ph = frac(t / 60 + wk.phase);
        wk.x = -548 + ph * 108; wk.z = 336.2; wk.w.position.set(wk.x, 0.08, wk.z); wk.w.rotation.y = 0; wk.w.visible = wk.x > -542 && wk.x < -444;
      }
      animateWorker(wk.w, t, 3 + wk.phase * 5);
    }
    // waving flags (vertex displacement)
    for (const f of flags) {
      const pos = f.geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), k = Math.max(0, Math.min(1, x / 2.9));
        const z = (Math.sin(x * 2.45 - t * 5.4 + f.phase) * 0.17 + Math.sin(x * 4.3 - t * 8.1 + f.phase * 2.0) * 0.045) * k;
        pos.setZ(i, z);
      }
      pos.needsUpdate = true;
    }
  });
  // live-motion audit probes for the campus / site logistics
  motion(ctx, 'site', 'north_ring_truck_0_x', () => movers[0].x);
  motion(ctx, 'site', 'north_ring_truck_1_x', () => movers[1].x);
  motion(ctx, 'site', 'boulevard_shuttle_0_z', () => shuttles[0].z);
  motion(ctx, 'site', 'boulevard_shuttle_1_z', () => shuttles[1].z);
  motion(ctx, 'site', 'parking_aisle_car_0_x', () => campusCars[0].car.position.x);
  motion(ctx, 'site', 'campus_avenue_car_2_x', () => campusCars[2].car.position.x);
  motion(ctx, 'site', 'campus_walker_0_z', () => walkers[0].z);
  motion(ctx, 'site', 'flag_vertex_wave_z', () => flags[0].geo.attributes.position.getZ(20));

  // ---------------------------------------------------------------- NIGHT POINT LIGHTS
  if (ctx.lighting) {
    ctx.lighting.addPointLight(new THREE.Vector3(-410, 11, 372), 0xffe2bb, 180, 130, 1.6);
    ctx.lighting.addPointLight(new THREE.Vector3(-500, 10, 280), 0xffd6a4, 150, 140, 1.6);
    ctx.lighting.addPointLight(new THREE.Vector3(-320, 11, 262), 0xffd6a4, 130, 130, 1.6);
    ctx.lighting.addPointLight(new THREE.Vector3(-50, 14, 180), 0xffe2bb, 120, 150, 1.6);
    ctx.lighting.addPointLight(new THREE.Vector3(680, 16, -20), 0xffe2bb, 150, 170, 1.6);
  }
  return { group: g, trees: trees.length, parked: parked.length };
}

function buildTrees(parent, mats, trees) {
  const n = trees.length;
  if (!n) return;
  const trunkGeo = new THREE.CylinderGeometry(0.20, 0.34, 4.0, 6); trunkGeo.translate(0, 2.0, 0);
  const leafGeo = new THREE.IcosahedronGeometry(1, 1);
  const trunkIM = new THREE.InstancedMesh(trunkGeo, mats.trunk, n);
  const buckets = [[], [], []];
  const dummy = new THREE.Object3D();
  trees.forEach((t, i) => {
    dummy.position.set(t.x, 0.02, t.z);
    dummy.rotation.set(0, (i * 1.37) % 6.283, 0);
    dummy.scale.set(t.s, t.s, t.s);
    dummy.updateMatrix();
    trunkIM.setMatrixAt(i, dummy.matrix);
    buckets[t.c % 3].push(t);
  });
  trunkIM.instanceMatrix.needsUpdate = true; trunkIM.castShadow = true; trunkIM.receiveShadow = false;
  trunkIM.computeBoundingSphere();
  parent.add(trunkIM);
  const leafMats = [mats.leafA, mats.leafB, mats.leafC];
  for (let k = 0; k < 3; k++) {
    const list = buckets[k]; if (!list.length) continue;
    const im = new THREE.InstancedMesh(leafGeo, leafMats[k], list.length);
    list.forEach((t, i) => {
      dummy.position.set(t.x, 0.02 + 5.0 * t.s, t.z);
      dummy.rotation.set(0, (i * 2.11 + k) % 6.283, 0);
      dummy.scale.set(2.35 * t.s, 2.55 * t.s, 2.35 * t.s);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true; im.castShadow = true; im.receiveShadow = false;
    im.computeBoundingSphere();
    parent.add(im);
  }
}

// ----------------------------------------------------------------------------- campus electric shuttle
function buildShuttle(mats) {
  const g = new THREE.Group();
  const b = new StaticBatch(g, mats);
  // low-floor electric shuttle, 6.2 m long, forward +X, origin at ground
  b.add(new RoundedBoxGeometry(6.2, 1.25, 2.28, 2, 0.24), 'white', 0, 1.32, 0);
  b.add(new RoundedBoxGeometry(5.9, 1.55, 2.24, 2, 0.28), 'white', -0.08, 2.48, 0);
  b.add(new RoundedBoxGeometry(6.0, 0.28, 2.16, 2, 0.1), 'graphite', 0, 0.62, 0);
  b.boxAt(6.24, 0.34, 2.34, 'stripeOrange', 0, 1.55, 0);
  b.boxAt(6.25, 0.12, 2.35, 'stripeCyan', 0, 1.8, 0, 0, 0, 0, true, false);
  // panoramic dark windows + door seams
  for (const sz of [-1.135, 1.135]) {
    b.boxAt(4.9, 0.74, 0.06, 'glassCarDark', -0.05, 2.52, sz);
    b.boxAt(0.07, 1.25, 2.2, 'steelDark', 0.65, 2.38, 0, 0, 0, 0, true, false);
    b.boxAt(0.07, 1.25, 2.2, 'steelDark', -0.45, 2.38, 0, 0, 0, 0, true, false);
    b.boxAt(0.26, 0.34, 0.1, 'glassCarDark', 2.35, 2.12, sz > 0 ? 1.3 : -1.3);
  }
  b.boxAt(0.08, 0.86, 1.95, 'glassCarDark', 2.9, 2.42, 0, 0, 0, 0, true, false);
  b.boxAt(0.08, 0.8, 1.9, 'glassCarDark', -3.0, 2.46, 0, 0, 0, 0, true, false);
  b.boxAt(2.6, 0.26, 1.75, 'white', -0.4, 3.42, 0);
  b.boxAt(1.2, 0.14, 0.8, 'lampCool', 0.2, 3.58, 0, 0, 0, 0, false, false);
  for (const sx of [-1.95, 1.95]) for (const sz of [-1.04, 1.04]) {
    b.cylAt(0.48, 0.48, 0.32, 18, 'rubber', sx, 0.5, sz, Math.PI / 2, 0, 0);
    b.cylAt(0.26, 0.26, 0.34, 14, 'rimMat', sx, 0.5, sz, Math.PI / 2, 0, 0);
  }
  // lights + destination display
  for (const sz of [-0.74, 0.74]) { b.boxAt(0.07, 0.18, 0.42, 'headLight', 3.1, 1.12, sz); b.boxAt(0.07, 0.18, 0.42, 'tailLight', -3.1, 1.2, sz); }
  b.boxAt(0.06, 0.34, 1.55, 'screenAmber', 2.94, 2.96, 0, 0, 0, 0, false, false);
  b.cylAt(0.1, 0.1, 0.16, 8, 'ledAmber', 2.0, 3.54, 0, 0, 0, 0, false, false);
  b.flush();
  return g;
}
