import * as THREE from 'three';

// Emissive levels for [day, dusk, night] - consumed by lighting manager
const EMISSIVE_LEVELS = {
  lampWarm:     [0.25, 1.5, 3.2],
  lampCool:     [0.20, 1.4, 3.0],
  windowWarm:   [0.04, 0.9, 1.9],
  windowCool:   [0.05, 0.75, 1.6],
  ledCyan:      [0.55, 1.2, 2.3],
  ledGreen:     [0.65, 1.2, 2.0],
  ledRed:       [0.55, 1.0, 1.8],
  ledAmber:     [0.55, 1.1, 2.0],
  screenCyan:   [0.85, 1.1, 1.35],
  screenAmber:  [0.85, 1.1, 1.35],
  headLight:    [0.55, 1.4, 2.8],
  tailLight:    [0.45, 1.1, 2.2],
  laserBlue:    [1.1, 1.5, 2.2],
  ovenGlow:     [0.75, 1.05, 1.5],
  beaconRed:    [0.6, 1.2, 2.4],
  studioLight:  [1.15, 1.8, 2.6],
};

function std(color, o = {}) {
  const { rough = 0.6, metal = 0.0, emissive = null, eInt = 0, envInt = 1.0, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: envInt, ...rest });
  if (emissive !== null) { m.emissive.set(emissive); m.emissiveIntensity = eInt; }
  return m;
}
function phys(color, o = {}) {
  const { rough = 0.4, metal = 0.0, clearcoat = 0.6, clearcoatRough = 0.1, envInt = 1.0, ...rest } = o;
  return new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat, clearcoatRoughness: clearcoatRough, envMapIntensity: envInt, ...rest });
}
function em(key, color, baseInt = 1) {
  const m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: baseInt, roughness: 0.45, metalness: 0.0 });
  m.userData.baseIntensity = baseInt;
  m.userData.emKey = key;
  return m;
}

export function createMaterials(T) {
  const M = {};

  // ---------- Architecture / site
  M.concrete = std(0xb4b8b9, { rough: 0.9 });
  M.concreteDark = std(0x646b72, { rough: 0.92 });
  M.concreteLight = std(0xd9d9d4, { rough: 0.86 });
  M.curb = std(0xdcdcd6, { rough: 0.85 });
  M.wallLower = std(0x2b333d, { rough: 0.62, metal: 0.25 });
  M.wallLowerWarm = std(0x3b3f45, { rough: 0.66, metal: 0.2 });
  M.wallPanel = std(0xe9e8e3, { rough: 0.55, metal: 0.15 });
  M.wallPanelGrey = std(0xb9c0c6, { rough: 0.55, metal: 0.2 });
  M.wallTrim = std(0x1d242d, { rough: 0.5, metal: 0.35 });
  M.stripeOrange = std(0xff6426, { rough: 0.42, metal: 0.15 });
  M.stripeCyan = std(0x2fc7d8, { rough: 0.42, metal: 0.15 });
  M.stripeGreen = std(0x2fbf86, { rough: 0.42, metal: 0.15 });
  M.stripeBlue = std(0x3f8cff, { rough: 0.42, metal: 0.15 });
  M.roofSkin = std(0xe9ebea, { rough: 0.72, metal: 0.08 });
  M.roofDark = std(0x57636e, { rough: 0.7, metal: 0.15 });
  M.parapet = std(0xcdd2d4, { rough: 0.6, metal: 0.2 });
  M.steel = std(0x9ba5af, { rough: 0.38, metal: 0.78 });
  M.steelDark = std(0x49525c, { rough: 0.45, metal: 0.72 });
  M.steelBlue = std(0x2c4c70, { rough: 0.42, metal: 0.5 });
  M.steelLight = std(0xc9d0d6, { rough: 0.35, metal: 0.65 });
  M.graphite = std(0x222830, { rough: 0.5, metal: 0.45 });
  M.white = std(0xf0f2f3, { rough: 0.45, metal: 0.08 });
  M.offWhite = std(0xdfe2e2, { rough: 0.55, metal: 0.05 });
  M.cream = std(0xe9e2d3, { rough: 0.7, metal: 0.02 });
  M.black = std(0x0f1216, { rough: 0.6, metal: 0.2 });
  M.rubber = std(0x111316, { rough: 0.92, metal: 0.0 });
  M.chrome = std(0xd8dfe6, { rough: 0.14, metal: 0.96, envInt: 1.2 });
  M.rimMat = std(0xb8c1c9, { rough: 0.3, metal: 0.88, envInt: 1.1 });
  M.copper = std(0xc47a3c, { rough: 0.3, metal: 0.9 });
  M.brass = std(0xd8a743, { rough: 0.32, metal: 0.85 });
  M.wood = std(0xb0804f, { rough: 0.72, metal: 0.0 });
  M.woodDark = std(0x6d4c2f, { rough: 0.75 });
  M.red = std(0xc9382e, { rough: 0.45, metal: 0.2 });
  M.redPipe = std(0xd2382c, { rough: 0.4, metal: 0.45 });
  M.bluePipe = std(0x2467b3, { rough: 0.4, metal: 0.45 });
  M.cyanPipe = std(0x2b9fbe, { rough: 0.4, metal: 0.45 });
  M.silverPipe = std(0xbac1c8, { rough: 0.3, metal: 0.8 });
  M.orangePipe = std(0xe27b2d, { rough: 0.42, metal: 0.35 });

  // ---------- Equipment / machinery
  M.safetyYellow = std(0xf2b90f, { rough: 0.48, metal: 0.15 });
  M.safetyGreen = std(0x239a55, { rough: 0.55, metal: 0.1 });
  M.robotOrange = std(0xf2671f, { rough: 0.36, metal: 0.32 });
  M.robotOrangeDark = std(0xc95016, { rough: 0.4, metal: 0.35 });
  M.robotBlue = std(0x1769c6, { rough: 0.36, metal: 0.32 });
  M.robotWhite = std(0xe9eef2, { rough: 0.34, metal: 0.15 });
  M.robotYellow = std(0xf3b21a, { rough: 0.38, metal: 0.25 });
  M.rackBlue = std(0x1f5f9e, { rough: 0.48, metal: 0.4 });
  M.rackOrange = std(0xef7822, { rough: 0.48, metal: 0.3 });
  M.rackGrey = std(0x7c8791, { rough: 0.52, metal: 0.4 });
  M.machineGreen = std(0x3e7d63, { rough: 0.5, metal: 0.35 });
  M.machineBlue = std(0x245b9e, { rough: 0.42, metal: 0.45 });
  M.machineGrey = std(0x85909a, { rough: 0.48, metal: 0.5 });
  M.machineDark = std(0x2d3540, { rough: 0.46, metal: 0.55 });
  M.machineTeal = std(0x167b86, { rough: 0.42, metal: 0.45 });
  M.coolingTower = std(0xc9cdc8, { rough: 0.72, metal: 0.1 });
  M.primer = std(0x8b9196, { rough: 0.62, metal: 0.15 });
  M.boothFloor = std(0x9caebe, { rough: 0.42, metal: 0.12 });

  // ---------- Glass
  M.glass = new THREE.MeshPhysicalMaterial({
    color: 0xa9d1ea, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.26,
    envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide, clearcoat: 0.6, clearcoatRoughness: 0.05,
  });
  M.glassBooth = new THREE.MeshPhysicalMaterial({
    color: 0xcfe3ee, roughness: 0.1, metalness: 0.0, transparent: true, opacity: 0.16,
    envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide,
  });
  M.glassCarDark = std(0x0b1119, { rough: 0.07, metal: 0.85, envInt: 1.5, side: THREE.DoubleSide });
  M.glassCarVoid = std(0x05080c, { rough: 0.7, metal: 0.1, side: THREE.DoubleSide });
  M.glassBlueOpaque = std(0x3d7ba8, { rough: 0.12, metal: 0.6 });
  M.fenceMat = new THREE.MeshStandardMaterial({
    map: T.fence, transparent: false, alphaTest: 0.42, side: THREE.DoubleSide,
    color: 0xd6dce2, roughness: 0.5, metalness: 0.5, depthWrite: true,
  });

  // ---------- Landscape
  M.leafA = std(0x3f6c3d, { rough: 0.88 });
  M.leafB = std(0x557f46, { rough: 0.88 });
  M.leafC = std(0x2f5a3a, { rough: 0.88 });
  M.trunk = std(0x594433, { rough: 0.9 });
  M.planter = std(0x777c7e, { rough: 0.85 });
  M.markWhite = std(0xe9e9e2, { rough: 0.72, metal: 0.0 });
  M.markYellow = std(0xf0bd2a, { rough: 0.7, metal: 0.0 });
  M.pavingWarm = std(0xbfb6a6, { rough: 0.86 });
  M.flowerRed = std(0xd44a55, { rough: 0.85 });
  M.flowerYellow = std(0xe8b83c, { rough: 0.85 });
  M.flagOrange = std(0xff6426, { rough: 0.62 });
  M.flagWhite = std(0xf2f2ee, { rough: 0.62 });

  // ---------- Energy / fluids
  M.water = new THREE.MeshStandardMaterial({ color: 0x2c8db4, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.86, envMapIntensity: 1.2 });
  M.waterDark = new THREE.MeshStandardMaterial({ color: 0x1d5e7d, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.9, envMapIntensity: 1.2 });
  M.solarBlue = std(0x10264c, { rough: 0.18, metal: 0.55, envInt: 1.2 });

  // ---------- Emissive
  M.lampWarm = em('lampWarm', 0xfff0d2, 0.25);
  M.lampCool = em('lampCool', 0xe8f4ff, 0.20);
  M.lampWarm.color.set(0xe6ded2); M.lampCool.color.set(0xdde7ef);
  M.windowWarm = em('windowWarm', 0xffdca6, 0.04);
  M.windowCool = em('windowCool', 0xcfe4ff, 0.05);
  M.ledCyan = em('ledCyan', 0x23d7ee, 0.55);
  M.ledGreen = em('ledGreen', 0x2ee58f, 0.65);
  M.ledRed = em('ledRed', 0xff4636, 0.55);
  M.ledAmber = em('ledAmber', 0xffae2b, 0.55);
  M.screenCyan = em('screenCyan', 0x34d3e8, 0.85);
  M.screenAmber = em('screenAmber', 0xffa62e, 0.85);
  M.headLight = em('headLight', 0xfff6e3, 0.55);
  M.tailLight = em('tailLight', 0xff2c23, 0.45);
  M.laserBlue = em('laserBlue', 0x53b8ff, 1.1);
  M.ovenGlow = em('ovenGlow', 0xff8a3c, 0.75);
  M.beaconRed = em('beaconRed', 0xff3a2e, 0.6);
  M.studioLight = em('studioLight', 0xf2f9ff, 1.15);
  for (const key of Object.keys(EMISSIVE_LEVELS)) {
    if (M[key]) M[key].userData.levels = EMISSIVE_LEVELS[key];
  }

  // ---------- Screens (non-emissive keys used by canvas boards; material generated on demand)
  return M;
}

// A dynamic paint material helper (vehicles)
export function makePaintMaterial(color, o = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, metalness: o.metal ?? 0.62, roughness: o.rough ?? 0.26,
    clearcoat: o.clearcoat ?? 1.0, clearcoatRoughness: o.ccRough ?? 0.07,
    envMapIntensity: 1.25,
  });
}

export { EMISSIVE_LEVELS };
