import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cleanGeo, composeMatrix } from '../core/batch.js';
import { loftGeometry, polyGeometry, makeCanvasTexture, FONT_DISPLAY, FONT_CN } from '../core/helpers.js';
import { makePaintMaterial } from '../core/materials.js';
import { CAR_COLORS } from '../data/plant.js';

// =============================================================================
// AETHER E7 — procedural electric crossover. Units: metres. Forward = +X.
// =============================================================================
let V = null; // module-level materials set by initVehicles
export function initVehicles(mats) { V = { ...mats }; V._geo = null; V._paint = new Map(); }

function geoAt(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geo.clone();
  g.applyMatrix4(composeMatrix(x, y, z, rx, ry, rz, sx, sy, sz));
  return g;
}
function mergeAll(list) { return mergeGeometries(list.map(g => cleanGeo(g)), false); }

function ringSuper(x, cy, hh, hw, n, N = 22) {
  const ring = [];
  for (let j = 0; j < N; j++) {
    const t = -Math.PI + (j / N) * Math.PI * 2;
    const s = -Math.cos(t), c = Math.sin(t);
    const yy = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    const zz = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    ring.push(new THREE.Vector3(x, cy + hh * yy, hw * zz));
  }
  return ring;
}
function ringCabin(x, cy, hh, hwB, hwT, n, N = 22) {
  const ring = [];
  for (let j = 0; j < N; j++) {
    const t = -Math.PI + (j / N) * Math.PI * 2;
    const s = -Math.cos(t), c = Math.sin(t);
    const yy = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    const zz = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const f = Math.max(0, Math.min(1, (yy + 1) / 2));
    const hw = hwB + (hwT - hwB) * Math.pow(f, 1.15);
    ring.push(new THREE.Vector3(x, cy + hh * yy, hw * zz));
  }
  return ring;
}

function makeGrid(rows) {
  const pos = [];
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < rows[r].length - 1; c++) {
      const a = rows[r][c], b = rows[r][c + 1], d = rows[r + 1][c], e = rows[r + 1][c + 1];
      pos.push(a.x, a.y, a.z, d.x, d.y, d.z, b.x, b.y, b.z, b.x, b.y, b.z, d.x, d.y, d.z, e.x, e.y, e.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return cleanGeo(g);
}

export function getCarGeo() {
  if (V._geo) return V._geo;

  // ----- lower body (wide slab sides, tapered nose & tail)
  const bodyStations = [
    [-2.43, 0.74, 0.25, 0.68, 3.4],
    [-2.36, 0.78, 0.34, 0.84, 3.8],
    [-2.18, 0.80, 0.43, 0.925, 4.6],
    [-1.85, 0.80, 0.47, 0.95, 5.4],
    [-1.35, 0.78, 0.48, 0.955, 6.0],
    [-0.75, 0.76, 0.46, 0.95, 6.2],
    [0.0, 0.76, 0.46, 0.95, 6.2],
    [0.75, 0.76, 0.46, 0.95, 6.2],
    [1.3, 0.77, 0.47, 0.955, 6.0],
    [1.85, 0.76, 0.45, 0.945, 5.6],
    [2.18, 0.75, 0.39, 0.915, 4.8],
    [2.36, 0.73, 0.34, 0.85, 4.0],
    [2.43, 0.72, 0.25, 0.68, 3.4],
  ];
  const lower = loftGeometry(bodyStations.map(s => ringSuper(s[0], s[1], s[2], s[3], s[4])));

  // ----- greenhouse / cabin
  const cabStations = [
    [-1.86, 1.12, 0.035, 0.78, 0.70, 3.0],
    [-1.72, 1.21, 0.11, 0.84, 0.72, 3.2],
    [-1.42, 1.29, 0.23, 0.88, 0.71, 3.4],
    [-0.95, 1.34, 0.29, 0.895, 0.68, 3.5],
    [-0.30, 1.355, 0.305, 0.90, 0.665, 3.5],
    [0.25, 1.345, 0.305, 0.895, 0.665, 3.5],
    [0.62, 1.30, 0.27, 0.885, 0.70, 3.4],
    [0.98, 1.22, 0.18, 0.86, 0.735, 3.2],
    [1.22, 1.14, 0.07, 0.82, 0.74, 3.0],
    [1.32, 1.10, 0.025, 0.76, 0.72, 3.0],
  ];
  const cabin = loftGeometry(cabStations.map(s => ringCabin(s[0], s[1], s[2], s[3], s[4], s[5])));

  // ----- mirrors (body colour)
  const mirrorParts = [];
  for (const sgn of [1, -1]) {
    mirrorParts.push(geoAt(new THREE.BoxGeometry(0.19, 0.085, 0.20), 0.95, 1.235, sgn * 1.0, 0, sgn * -0.12, 0));
  }
  const shell = mergeAll([lower, cabin, ...mirrorParts]);

  // ----- glass (tinted, outside cabin surface)
  const glassParts = [];
  const sideZ = (x, y) => {
    const f = Math.max(0, Math.min(1, (y - 1.06) / 0.57));
    const xf = 1 - 0.14 * Math.max(0, Math.min(1, (-x - 0.95) / 0.75)) - 0.10 * Math.max(0, Math.min(1, (x - 0.65) / 0.5));
    return (0.895 + (0.668 - 0.895) * f) * xf + 0.014;
  };
  const dlo = [
    [-1.48, 1.215], [-1.32, 1.435], [-0.94, 1.545], [0.26, 1.553], [0.72, 1.44], [0.96, 1.205],
  ];
  for (const sgn of [1, -1]) {
    glassParts.push(polyGeometry(dlo.map(([x, y]) => new THREE.Vector3(x, y, sgn * sideZ(x, y)))));
    // black B-pillar garnish
    const bx = [-0.36, -0.26], by = [1.20, 1.556];
    const pillar = [];
    for (const [x, y] of [[bx[0], by[0]], [bx[1], by[0]], [bx[1], by[1]], [bx[0], by[1]]]) pillar.push(new THREE.Vector3(x, y, sgn * (sideZ(x, y) + 0.006)));
    glassParts.push(polyGeometry(pillar));
  }
  // windscreen
  const wsRows = [
    { x: 0.56, y: 1.585, hw: 0.62 },
    { x: 0.78, y: 1.49, hw: 0.675 },
    { x: 1.00, y: 1.385, hw: 0.715 },
    { x: 1.20, y: 1.275, hw: 0.74 },
    { x: 1.31, y: 1.195, hw: 0.70 },
  ];
  const ws = [];
  for (const r of wsRows) ws.push([-r.hw, -r.hw * 0.5, 0, r.hw * 0.5, r.hw].map(z => new THREE.Vector3(r.x, r.y, z)));
  const rearRows = [
    { x: -1.86, y: 1.205, hw: 0.48 },
    { x: -1.73, y: 1.30, hw: 0.585 },
    { x: -1.54, y: 1.43, hw: 0.64 },
    { x: -1.32, y: 1.535, hw: 0.62 },
  ];
  // make grid columns along z, rows stacked in x => transpose
  const wsGrid = [];
  for (let c = 0; c < 5; c++) wsGrid.push(ws.map(row => row[c]));
  glassParts.push(makeGrid(wsGrid));
  const rearGrid = [];
  const rgRows = rearRows.map(r => [-r.hw, -r.hw * 0.5, 0, r.hw * 0.5, r.hw].map(z => new THREE.Vector3(r.x, r.y, z)));
  for (let c = 0; c < 5; c++) rearGrid.push(rgRows.map(row => row[c]));
  glassParts.push(makeGrid(rearGrid));
  const glass = mergeAll(glassParts);

  // ----- wheels
  const wheelX = 1.47, wheelZ = 0.815, wheelR = 0.37, wheelW = 0.275;
  const tireParts = [], rimParts = [], slotParts = [];
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const x = sx * wheelX, z = sz * wheelZ;
    tireParts.push(geoAt(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 20), x, wheelR, z, Math.PI / 2, 0, 0));
    // aero rim disc + hub
    rimParts.push(geoAt(new THREE.CylinderGeometry(0.245, 0.245, wheelW + 0.012, 18), x, wheelR, z, Math.PI / 2, 0, 0));
    rimParts.push(geoAt(new THREE.CylinderGeometry(0.085, 0.085, wheelW + 0.04, 10), x, wheelR, z, Math.PI / 2, 0, 0));
    // dark aero slots on outer face
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      slotParts.push(geoAt(new THREE.BoxGeometry(0.065, 0.16, 0.02), x + Math.sin(a) * 0.16, wheelR + Math.cos(a) * 0.16, z + sz * (wheelW * 0.5 + 0.012), 0, 0, -a));
    }
  }
  const tires = mergeAll(tireParts);
  const rims = mergeAll(rimParts);

  // ----- black trim: arches, rockers, intake, diffuser, handles, seams, slots, mirror stalks
  const trimParts = [...slotParts];
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    // wheel arch (upper half torus)
    trimParts.push(geoAt(new THREE.TorusGeometry(0.43, 0.042, 4, 14, Math.PI), sx * wheelX, wheelR, sz * 0.94, 0, 0, 0, 1, 1, 1));
    trimParts.push(geoAt(new THREE.BoxGeometry(0.24, 0.035, 0.07), sx * 0.93, 1.23, sz * 0.97));
  }
  // rocker skirts
  trimParts.push(geoAt(new THREE.BoxGeometry(2.3, 0.10, 0.055), 0, 0.37, 0.885));
  trimParts.push(geoAt(new THREE.BoxGeometry(2.3, 0.10, 0.055), 0, 0.37, -0.885));
  // door handles (flush)
  for (const hx of [0.06, -0.86]) for (const sz of [1, -1]) {
    trimParts.push(geoAt(new THREE.BoxGeometry(0.22, 0.03, 0.035), hx, 1.02, sz * 0.905));
  }
  // front intake + rear diffuser
  trimParts.push(geoAt(new THREE.BoxGeometry(0.14, 0.17, 1.18), 2.39, 0.53, 0, 0, 0, 0));
  trimParts.push(geoAt(new THREE.BoxGeometry(0.14, 0.16, 1.18), -2.39, 0.53, 0, 0, 0, 0));
  // roof antenna fin
  trimParts.push(geoAt(new THREE.BoxGeometry(0.24, 0.045, 0.055), -1.22, 1.555, 0, 0, 0, 0.28));
  const trim = mergeAll(trimParts);

  // ----- lights
  const frontParts = [
    geoAt(new THREE.BoxGeometry(0.06, 0.052, 1.24), 2.352, 0.985, 0),
    geoAt(new THREE.BoxGeometry(0.05, 0.15, 0.05), 2.365, 0.87, 0.72, 0.25, 0, 0),
    geoAt(new THREE.BoxGeometry(0.05, 0.15, 0.05), 2.365, 0.87, -0.72, -0.25, 0, 0),
  ];
  const rearParts = [
    geoAt(new THREE.BoxGeometry(0.06, 0.056, 1.30), -2.352, 0.995, 0),
    geoAt(new THREE.BoxGeometry(0.05, 0.15, 0.05), -2.365, 0.89, 0.715),
    geoAt(new THREE.BoxGeometry(0.05, 0.15, 0.05), -2.365, 0.89, -0.715),
  ];
  const frontLight = mergeAll(frontParts);
  const rearLight = mergeAll(rearParts);

  V._geo = { shell, glass, tires, rims, trim, frontLight, rearLight };
  return V._geo;
}

export function getPaintMat(hex) {
  const key = typeof hex === 'number' ? hex : parseInt(hex, 16);
  if (!V._paint.has(key)) V._paint.set(key, makePaintMaterial(key));
  return V._paint.get(key);
}

// variant: 'full' | 'painted' | 'biw'
export function createCar({ color = 0xe9eaec, variant = 'full', cast = true } = {}) {
  const geo = getCarGeo();
  const g = new THREE.Group();
  const paintMat = variant === 'biw' ? V._biwPaint : getPaintMat(color);
  const shell = new THREE.Mesh(geo.shell, paintMat); g.add(shell);
  const glass = new THREE.Mesh(geo.glass, variant === 'biw' ? V.glassCarVoid : V.glassCarDark); g.add(glass);
  const parts = { shell, glass };
  if (variant !== 'biw') {
    const trim = new THREE.Mesh(geo.trim, V.trimBlack); g.add(trim); parts.trim = trim;
    if (variant === 'full') {
      const tires = new THREE.Mesh(geo.tires, V.tire); g.add(tires); parts.tires = tires;
      const rims = new THREE.Mesh(geo.rims, V.rimMat); g.add(rims); parts.rims = rims;
      const fl = new THREE.Mesh(geo.frontLight, V.headLight); g.add(fl); parts.frontLight = fl;
      const rl = new THREE.Mesh(geo.rearLight, V.tailLight); g.add(rl); parts.rearLight = rl;
    }
  }
  if (cast) shell.castShadow = true;
  g.userData.parts = parts;
  g.userData.kind = 'car';
  return g;
}

// Attach vehicle-specific materials (called once after createMaterials)
export function attachVehicleMaterials(mats) {
  V.glassCarDark = mats.glassCarDark;
  V.glassCarVoid = mats.glassCarVoid;
  V.headLight = mats.headLight;
  V.tailLight = mats.tailLight;
  V._biwPaint = new THREE.MeshStandardMaterial({ color: 0xaeb4b8, roughness: 0.36, metalness: 0.82, envMapIntensity: 1.1 });
  V.trimBlack = new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.45, metalness: 0.25 });
  V.tire = new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.93, metalness: 0.0 });
  V.rimMat = new THREE.MeshStandardMaterial({ color: 0xc9d1d8, roughness: 0.22, metalness: 0.92, envMapIntensity: 1.2 });
}

// Instanced parked cars (1 draw call per part)
export function createParkedCars(parent, placements) {
  const geo = getCarGeo();
  const n = placements.length;
  if (!n) return null;
  const paintInst = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.6, roughness: 0.27, clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.2 });
  const defs = [
    ['shell', geo.shell, paintInst, true],
    ['glass', geo.glass, V.glassCarDark, false],
    ['trim', geo.trim, V.trimBlack, false],
    ['tires', geo.tires, V.tire, false],
    ['rims', geo.rims, V.rimMat, false],
    ['frontLight', geo.frontLight, V.headLight, false],
    ['rearLight', geo.rearLight, V.tailLight, false],
  ];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const group = new THREE.Group();
  for (const [name, g, mat, useColor] of defs) {
    const im = new THREE.InstancedMesh(g, mat, n);
    im.name = 'parked:' + name;
    im.castShadow = false; im.receiveShadow = false;
    for (let i = 0; i < n; i++) {
      const p = placements[i];
      dummy.position.set(p.x, p.y ?? 0.06, p.z);
      dummy.rotation.set(0, p.ry ?? 0, 0);
      const s = p.s ?? 1;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (useColor) { col.setHex(p.color ?? 0xe9eaec); im.setColorAt(i, col); }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
  }
  parent.add(group);
  return group;
}

// =============================================================================
// Heavy truck — box trailer / car carrier / tanker
// =============================================================================
const signCache = new Map();
function trailerSideSign(text, sub, color = '#ff6a2b') {
  const key = text + sub + color;
  if (signCache.has(key)) return signCache.get(key);
  const tex = makeCanvasTexture(1024, 256, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = color; ctx.fillRect(0, 74, 14, 112);
    ctx.fillStyle = '#16202b'; ctx.font = '800 118px ' + FONT_DISPLAY; ctx.textBaseline = 'middle';
    ctx.fillText(text, 38, 118);
    ctx.fillStyle = '#51606f'; ctx.font = '600 42px ' + FONT_CN;
    ctx.fillText(sub, 40, 196);
  });
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: true });
  signCache.set(key, m);
  return m;
}

export function createTruck({ cabColor = 0xf2f4f5, accent = 0xff6426, trailer = 'box', brand = 'AETHER LOGISTICS', sub = '零碳供应链 · JIT 循环取货', cast = true } = {}) {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: cabColor, roughness: 0.32, metalness: 0.35, envMapIntensity: 1.1 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.42, metalness: 0.2 });
  const dark = V.trimBlack, silver = V.rimMat, tire = V.tire, glass = V.glassCarDark;
  const parts = [];
  // chassis rails
  parts.push(['chassis', mergeAll([geoAt(new THREE.BoxGeometry(15.6, 0.34, 1.0), -0.3, 1.02, 0), geoAt(new THREE.BoxGeometry(6.2, 0.28, 0.9), 5.4, 1.0, 0)]), dark]);
  // cab (forward +x)
  const cab = mergeAll([
    geoAt(new THREE.BoxGeometry(2.45, 2.35, 2.45), 6.95, 2.4, 0),
    geoAt(new THREE.BoxGeometry(0.9, 0.55, 2.45), 7.2, 3.82, 0, 0, 0, -0.22),
    geoAt(new THREE.BoxGeometry(2.3, 0.5, 2.3), 6.95, 1.38, 0),
    geoAt(new THREE.BoxGeometry(0.2, 0.62, 2.2), 8.2, 3.25, 0, 0, 0, -0.25),
  ]);
  // windscreen + side glass
  const cabGlass = mergeAll([
    geoAt(new THREE.PlaneGeometry(2.05, 1.02), 8.185, 3.02, 0, 0, Math.PI / 2, -0.13),
    geoAt(new THREE.PlaneGeometry(1.2, 0.82), 6.95, 3.05, 1.232, 0, 0, 0),
    geoAt(new THREE.PlaneGeometry(1.2, 0.82), 6.95, 3.05, -1.232, 0, 0, 0),
  ]);
  // grille, bumper, deflector, fuel tanks, lights
  const blackParts = mergeAll([
    geoAt(new THREE.BoxGeometry(0.16, 0.75, 1.85), 8.21, 1.92, 0),
    geoAt(new THREE.BoxGeometry(0.3, 0.52, 2.5), 8.2, 1.22, 0),
    geoAt(new THREE.BoxGeometry(2.2, 0.45, 1.6), 6.4, 4.12, 0),
    geoAt(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 14), 4.8, 0.86, 1.05, 0, 0, Math.PI / 2),
    geoAt(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 14), 4.8, 0.86, -1.05, 0, 0, Math.PI / 2),
    geoAt(new THREE.BoxGeometry(0.05, 0.08, 1.9), 6.7, 4.44, 0.95, 0, 0, 0),
  ]);
  // wheels (10): 2 front, 4 tractor rear, 4 trailer
  const wheelSpec = [[7.15, 1.12], [7.15, -1.12], [4.9, 1.12], [4.9, -1.12], [3.65, 1.12], [3.65, -1.12], [-5.6, 1.12], [-5.6, -1.12], [-6.75, 1.12], [-6.75, -1.12], [-7.9, 1.12], [-7.9, -1.12]];
  const tireParts = [], rimParts = [];
  for (const [wx, wz] of wheelSpec) {
    tireParts.push(geoAt(new THREE.CylinderGeometry(0.52, 0.52, 0.42, 22), wx, 0.52, wz, Math.PI / 2, 0, 0));
    rimParts.push(geoAt(new THREE.CylinderGeometry(0.29, 0.29, 0.435, 18), wx, 0.52, wz, Math.PI / 2, 0, 0));
  }
  // front lights
  const headParts = [geoAt(new THREE.BoxGeometry(0.06, 0.2, 0.5), 8.37, 1.45, 0.98), geoAt(new THREE.BoxGeometry(0.06, 0.2, 0.5), 8.37, 1.45, -0.98)];
  const tailParts = [geoAt(new THREE.BoxGeometry(0.06, 0.16, 0.5), -8.32, 1.42, 0.95), geoAt(new THREE.BoxGeometry(0.06, 0.16, 0.5), -8.32, 1.42, -0.95)];

  // trailer superstructure
  let trailerBody = null, trailerTop = null;
  if (trailer === 'box') {
    trailerBody = mergeAll([geoAt(new THREE.BoxGeometry(12.6, 3.0, 2.56), -1.9, 2.85, 0)]);
    trailerTop = mergeAll([geoAt(new THREE.BoxGeometry(12.66, 0.12, 2.6), -1.9, 4.4, 0)]); // accent stripe
  } else if (trailer === 'carrier') {
    // open double-deck car carrier frame
    trailerBody = mergeAll([
      geoAt(new THREE.BoxGeometry(12.6, 0.22, 2.5), -1.9, 1.35, 0),
      geoAt(new THREE.BoxGeometry(12.4, 0.20, 0.16), -1.9, 2.85, 1.15),
      geoAt(new THREE.BoxGeometry(12.4, 0.20, 0.16), -1.9, 2.85, -1.15),
      geoAt(new THREE.BoxGeometry(12.4, 0.2, 0.16), -1.9, 4.35, 1.15),
      geoAt(new THREE.BoxGeometry(12.4, 0.2, 0.16), -1.9, 4.35, -1.15),
      geoAt(new THREE.BoxGeometry(0.18, 3.1, 0.18), 4.2, 2.95, 1.15),
      geoAt(new THREE.BoxGeometry(0.18, 3.1, 0.18), 4.2, 2.95, -1.15),
      geoAt(new THREE.BoxGeometry(0.18, 3.1, 0.18), -8.05, 2.95, 1.15),
      geoAt(new THREE.BoxGeometry(0.18, 3.1, 0.18), -8.05, 2.95, -1.15),
      geoAt(new THREE.BoxGeometry(0.14, 3.1, 0.14), -1.9, 2.95, 1.15),
      geoAt(new THREE.BoxGeometry(0.14, 3.1, 0.14), -1.9, 2.95, -1.15),
    ]);
  } else { // tanker
    trailerBody = mergeAll([geoAt(new THREE.CylinderGeometry(1.25, 1.25, 11.6, 24), -1.9, 2.85, 0, 0, 0, Math.PI / 2)]);
  }

  const meshDefs = [
    ['chassis', mergeAll([parts[0][1], blackParts]), dark],
    ['cab', cab, cabMat],
    ['cabAccent', mergeAll([geoAt(new THREE.BoxGeometry(2.5, 0.24, 2.48), 6.95, 2.06, 0), geoAt(new THREE.BoxGeometry(2.46, 0.18, 2.46), 6.95, 3.55, 0)]), accentMat],
    ['cabGlass', cabGlass, glass],
    ['tires', mergeAll(tireParts), tire],
    ['rims', mergeAll(rimParts), silver],
    ['head', mergeAll(headParts), V.headLight],
    ['tail', mergeAll(tailParts), V.tailLight],
  ];
  if (trailerBody) meshDefs.push(['trailer', trailerBody, trailer === 'box' ? new THREE.MeshStandardMaterial({ color: 0xf0f1f2, roughness: 0.42, metalness: 0.25 }) : (trailer === 'tanker' ? silver : dark)]);
  if (trailerTop) meshDefs.push(['trailerAccent', trailerTop, accentMat]);

  for (const [name, geo, mat] of meshDefs) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast; m.receiveShadow = false; m.name = 'truck:' + name;
    g.add(m);
  }
  if (trailer === 'box') {
    for (const sz of [1, -1]) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 2.45), trailerSideSign(brand, sub));
      sign.position.set(-1.9, 2.85, sz * 1.292);
      sign.rotation.y = sz > 0 ? 0 : Math.PI;
      g.add(sign);
    }
  }
  g.userData.kind = 'truck';
  g.userData.trailer = trailer;
  return g;
}

// =============================================================================
// AGV — low-profile SLAM tug with swappable payload. Forward +X.
// =============================================================================
let AGV_GEO = null;
function getAgvGeo() {
  if (AGV_GEO) return AGV_GEO;
  const chassis = mergeAll([
    geoAt(new THREE.BoxGeometry(3.1, 0.24, 1.55), 0, 0.27, 0),
    geoAt(new THREE.BoxGeometry(2.9, 0.16, 1.4), 0, 0.47, 0),
    geoAt(new THREE.BoxGeometry(0.12, 0.16, 1.5), 1.56, 0.25, 0),
    geoAt(new THREE.BoxGeometry(0.12, 0.16, 1.5), -1.56, 0.25, 0),
    geoAt(new THREE.CylinderGeometry(0.075, 0.09, 0.10, 12), 1.05, 0.62, 0),
    geoAt(new THREE.BoxGeometry(0.05, 0.3, 0.05), -1.25, 0.72, 0.55),
  ]);
  const wheels = [];
  for (const sx of [0.95, -0.95]) for (const sz of [0.72, -0.72]) wheels.push(geoAt(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 16), sx, 0.17, sz, Math.PI / 2, 0, 0));
  const top = mergeAll([
    geoAt(new THREE.BoxGeometry(2.7, 0.06, 1.28), 0, 0.57, 0),
    geoAt(new THREE.BoxGeometry(0.06, 0.12, 1.2), 1.47, 0.36, 0),
    geoAt(new THREE.BoxGeometry(0.06, 0.12, 1.2), -1.47, 0.36, 0),
  ]);
  const led = mergeAll([
    geoAt(new THREE.BoxGeometry(0.035, 0.055, 1.05), 1.585, 0.34, 0),
    geoAt(new THREE.BoxGeometry(0.035, 0.055, 1.05), -1.585, 0.34, 0),
    geoAt(new THREE.BoxGeometry(0.03, 0.05, 0.6), 1.42, 0.60, 0),
  ]);
  const beacon = mergeAll([geoAt(new THREE.CylinderGeometry(0.055, 0.055, 0.09, 10), -1.25, 0.9, 0.55)]);
  AGV_GEO = { chassis, wheels: mergeAll(wheels), top, led, beacon };
  return AGV_GEO;
}
let agvMats = null;
export function createAGV({ payload = 'crate', accent = 0xff6426, led = 'ledCyan' } = {}) {
  if (!agvMats) {
    agvMats = {
      dark: new THREE.MeshStandardMaterial({ color: 0x222a33, roughness: 0.5, metalness: 0.5 }),
      white: new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.35, metalness: 0.25 }),
      tire: V.tire, rim: V.rimMat,
      accent: {}, payloads: {},
    };
  }
  if (!agvMats.accent[accent]) agvMats.accent[accent] = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.4, metalness: 0.25 });
  const geo = getAgvGeo();
  const g = new THREE.Group();
  const m1 = new THREE.Mesh(geo.chassis, agvMats.dark); g.add(m1);
  const m2 = new THREE.Mesh(geo.top, agvMats.accent[accent]); g.add(m2);
  const m3 = new THREE.Mesh(geo.wheels, agvMats.tire); g.add(m3);
  const m4 = new THREE.Mesh(geo.led, (V[led] || V.ledCyan)); g.add(m4);
  const m5 = new THREE.Mesh(geo.beacon, V.ledAmber); g.add(m5);
  // payload
  let pg = null;
  const key = payload;
  if (payload === 'battery') {
    pg = mergeAll([
      geoAt(new THREE.BoxGeometry(2.3, 0.16, 1.42), 0, 0.68, 0),   // bottom on AGV deck top 0.60, top 0.76
      geoAt(new THREE.BoxGeometry(2.16, 0.14, 1.28), 0, 0.83, 0),   // bottom 0.76, top 0.90
      geoAt(new THREE.BoxGeometry(0.1, 0.1, 0.4), 1.16, 0.73, 0.45),
    ]);
    const mat = agvMats.payloads[key] || (agvMats.payloads[key] = new THREE.MeshStandardMaterial({ color: 0xaeb7be, roughness: 0.35, metalness: 0.7 }));
    const mesh = new THREE.Mesh(pg, mat); g.add(mesh);
    const mod = new THREE.Mesh(mergeAll([geoAt(new THREE.BoxGeometry(1.9, 0.06, 1.12), 0, 0.93, 0)]), V.black); g.add(mod);
  } else if (payload === 'crate') {
    if (!agvMats.payloads.crate) agvMats.payloads.crate = new THREE.MeshStandardMaterial({ color: 0x3e6f9e, roughness: 0.55, metalness: 0.1 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 1.1), agvMats.payloads.crate); c1.position.set(0.48, 1.02, 0); g.add(c1);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.65, 1.0), agvMats.payloads.crate); c2.position.set(-0.75, 0.92, 0); g.add(c2);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 1.02), V.steelLight); lid.position.set(-0.75, 1.27, 0); g.add(lid);
  } else if (payload === 'drive') {
    const mot = new THREE.Mesh(mergeAll([
      geoAt(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 18), -0.25, 1.0, 0, 0, 0, Math.PI / 2),
      geoAt(new THREE.BoxGeometry(0.8, 0.62, 0.72), 0.62, 0.95, 0),
      geoAt(new THREE.BoxGeometry(2.0, 0.14, 1.15), 0, 0.67, 0),
    ]), V.rimMat); g.add(mot);
    const inv = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.55), V.robotOrange); inv.position.set(0.62, 1.36, 0); g.add(inv);
  } else if (payload === 'pallet') {
    const pal = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.25), V.wood); pal.position.y = 0.67; g.add(pal); // deck 0.60..0.74
    const cols = [0x3e6f9e, 0xe8e3d8, 0x6d8a5c, 0xc36a32];
    for (let i = 0; i < 4; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 0.54), getSimpleColoredMat(cols[i]));
      box.position.set(i % 2 ? 0.52 : -0.52, 1.05, i < 2 ? 0.31 : -0.31); g.add(box); // bottom 0.74 on pallet
    }
  } else if (payload === 'seat') {
    const rack = new THREE.Mesh(mergeAll([
      geoAt(new THREE.BoxGeometry(2.2, 0.1, 1.2), 0, 0.65, 0),       // base plate on deck 0.60..0.70
      geoAt(new THREE.BoxGeometry(2.2, 0.08, 0.08), 0, 1.45, 0.55),
      geoAt(new THREE.BoxGeometry(2.2, 0.08, 0.08), 0, 1.45, -0.55),
      geoAt(new THREE.BoxGeometry(0.08, 0.75, 0.08), 1.05, 1.075, 0.55),
      geoAt(new THREE.BoxGeometry(0.08, 0.75, 0.08), -1.05, 1.075, 0.55),
      geoAt(new THREE.BoxGeometry(0.08, 0.75, 0.08), 1.05, 1.075, -0.55),
      geoAt(new THREE.BoxGeometry(0.08, 0.75, 0.08), -1.05, 1.075, -0.55),
    ]), V.steelDark); g.add(rack);
    for (let i = 0; i < 2; i++) {
      const seat = new THREE.Mesh(mergeAll([
        geoAt(new THREE.BoxGeometry(0.52, 0.16, 0.55), 0, 0.78, 0), // cushion bottom rests on rack base 0.70
        geoAt(new THREE.BoxGeometry(0.18, 0.62, 0.55), -0.27, 1.12, 0, 0, 0, 0.12),
        geoAt(new THREE.BoxGeometry(0.2, 0.14, 0.36), -0.3, 1.54, 0),
      ]), V.black); seat.position.x = i ? 0.55 : -0.55; g.add(seat);
    }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  g.userData.kind = 'agv';
  return g;
}

const _simpleMats = new Map();
export function getSimpleColoredMat(hex, o = {}) {
  const key = hex + JSON.stringify(o);
  if (!_simpleMats.has(key)) _simpleMats.set(key, new THREE.MeshStandardMaterial({ color: hex, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0.1 }));
  return _simpleMats.get(key);
}

export { CAR_COLORS };
