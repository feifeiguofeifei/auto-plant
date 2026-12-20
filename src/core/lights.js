import * as THREE from 'three';

const C = (hex) => new THREE.Color(hex);
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export const TIME_PRESETS = {
  day: {
    label: '日间',
    sunDir: V(-0.40, 0.70, 0.59), sunColor: C(0xfff2de), sunIntensity: 2.45,
    hemiSky: C(0xbdd8ff), hemiGround: C(0x7a7566), hemiI: 0.62, ambI: 0.12,
    skyTop: C(0x2a65bd), skyHorizon: C(0xcfe3f6), skyBottom: C(0xa6c2da), skySun: C(0xfff1d4), cloudColor: C(0xffffff),
    night: 0.0, cloud: 1.0, fog: C(0xc7dcf0), fogNear: 950, fogFar: 5200,
    exposure: 0.95, bloom: 0.22, env: 0.55, lampFactor: 0.25,
  },
  dusk: {
    label: '黄昏',
    sunDir: V(-0.84, 0.15, 0.49), sunColor: C(0xffa45c), sunIntensity: 2.7,
    hemiSky: C(0x8d95d8), hemiGround: C(0x644c44), hemiI: 0.62, ambI: 0.14,
    skyTop: C(0x1b2b5b), skyHorizon: C(0xff9b5e), skyBottom: C(0x5a4960), skySun: C(0xffb163), cloudColor: C(0xffb68c),
    night: 0.18, cloud: 1.0, fog: C(0xdf9f7e), fogNear: 900, fogFar: 4600,
    exposure: 1.0, bloom: 0.5, env: 0.4, lampFactor: 0.85,
  },
  night: {
    label: '夜间',
    sunDir: V(0.32, 0.55, 0.48), sunColor: C(0x94b7ff), sunIntensity: 0.56,
    hemiSky: C(0x33497a), hemiGround: C(0x14161f), hemiI: 0.46, ambI: 0.12,
    skyTop: C(0x02050e), skyHorizon: C(0x0c1a33), skyBottom: C(0x070e1a), skySun: C(0xc4d8ff), cloudColor: C(0x1a2740),
    night: 1.0, cloud: 0.6, fog: C(0x0a162b), fogNear: 850, fogFar: 4400,
    exposure: 1.18, bloom: 0.92, env: 0.26, lampFactor: 1.0,
  },
};

function snapshot(p) {
  return {
    sunDir: p.sunDir.clone(), sunColor: p.sunColor.clone(), sunIntensity: p.sunIntensity,
    hemiSky: p.hemiSky.clone(), hemiGround: p.hemiGround.clone(), hemiI: p.hemiI, ambI: p.ambI,
    skyTop: p.skyTop.clone(), skyHorizon: p.skyHorizon.clone(), skyBottom: p.skyBottom.clone(), skySun: p.skySun.clone(), cloudColor: p.cloudColor.clone(),
    night: p.night, cloud: p.cloud, fog: p.fog.clone(), fogNear: p.fogNear, fogFar: p.fogFar,
    exposure: p.exposure, bloom: p.bloom, env: p.env, lampFactor: p.lampFactor,
  };
}
function lerpSnap(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) {
    const va = a[k], vb = b[k];
    if (va && va.isColor) out[k] = va.clone().lerp(vb, t);
    else if (va && va.isVector3) out[k] = va.clone().lerp(vb, t).normalize();
    else out[k] = va + (vb - va) * t;
  }
  return out;
}

export function createLighting({ scene, renderer, sky, mats, composer, center = new THREE.Vector3(70, 0, -10), shadowSize = 2048 }) {
  const sun = new THREE.DirectionalLight(0xfff2de, 3.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.camera.left = -760; sun.shadow.camera.right = 760;
  sun.shadow.camera.top = 640; sun.shadow.camera.bottom = -640;
  sun.shadow.camera.near = 80; sun.shadow.camera.far = 2800;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.55;
  sun.target.position.copy(center);
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xbdd8ff, 0x807b6a, 0.95);
  const amb = new THREE.AmbientLight(0xffffff, 0.16);
  scene.add(hemi, amb);

  const fog = new THREE.Fog(0xc7dcf0, 1100, 5600);
  scene.fog = fog;

  // Collect all emissive mats registered with levels
  const emissives = [];
  for (const key of Object.keys(mats)) {
    const m = mats[key];
    if (m && m.isMaterial && m.userData && m.userData.levels) emissives.push({ mat: m, levels: m.userData.levels });
  }

  const pointLights = [];
  function addPointLight(pos, color, intensity, distance = 140, decay = 1.6) {
    const l = new THREE.PointLight(color, 0, distance, decay);
    l.position.copy(pos);
    scene.add(l);
    const entry = { light: l, intensity, levels: [0.05, 0.75, 1.0], cur: 0 };
    pointLights.push(entry);
    const idx = mode === 'day' ? 0 : mode === 'dusk' ? 1 : 2;
    plCur.push(0); plFrom.push(0); plTo.push(entry.levels[idx] * intensity);
    return entry;
  }

  let current = snapshot(TIME_PRESETS.day);
  let from = snapshot(TIME_PRESETS.day);
  let to = snapshot(TIME_PRESETS.day);
  let emCur = emissives.map(e => 0), emFrom = emissives.map(e => 0), emTo = emissives.map(e => 0);
  let plCur = [], plFrom = [], plTo = [];
  let t = 1;
  let mode = 'day';
  const bloomPass = composer && composer.__bloomPass;

  function targetEmissive(levelIndex) {
    emTo = emissives.map(e => e.levels[levelIndex]);
    plTo = pointLights.map(p => p.levels[levelIndex] * p.intensity);
  }

  function applyLighting() {
    const p = current;
    const dir = p.sunDir;
    sun.position.copy(center).addScaledVector(dir, 1500);
    sun.target.position.copy(center);
    sun.color.copy(p.sunColor); sun.intensity = p.sunIntensity;
    hemi.color.copy(p.hemiSky); hemi.groundColor.copy(p.hemiGround); hemi.intensity = p.hemiI;
    amb.intensity = p.ambI;
    fog.color.copy(p.fog); fog.near = p.fogNear; fog.far = p.fogFar;
    const u = sky.uniforms;
    u.uTop.value.copy(p.skyTop); u.uHorizon.value.copy(p.skyHorizon); u.uBottom.value.copy(p.skyBottom);
    u.uSunColor.value.copy(p.skySun); u.uSunDir.value.copy(dir); u.uNight.value = p.night; u.uCloudColor.value.copy(p.cloudColor);
    renderer.toneMappingExposure = p.exposure;
    scene.environmentIntensity = p.env;
    if (bloomPass) bloomPass.strength = p.bloom;
    emissives.forEach((e, i) => { e.mat.emissiveIntensity = emCur[i]; });
    pointLights.forEach((pl, i) => { pl.light.intensity = plCur[i]; });
  }

  function setMode(newMode, instant = false) {
    if (!TIME_PRESETS[newMode]) return;
    mode = newMode;
    from = snapshot(current); to = snapshot(TIME_PRESETS[newMode]);
    emFrom = emCur.slice();
    const idx = newMode === 'day' ? 0 : newMode === 'dusk' ? 1 : 2;
    targetEmissive(idx);
    plFrom = plCur.slice(); plTo = pointLights.map(p => p.levels[idx] * p.intensity);
    t = instant ? 1 : 0;
    if (instant) {
      current = snapshot(TIME_PRESETS[newMode]);
      emCur = emTo.slice(); plCur = plTo.slice();
      applyLighting();
    }
  }

  function update(dt) {
    sky.time += dt;
    sky.uniforms.uTime.value = sky.time;
    if (t < 1) {
      t = Math.min(1, t + dt / 2.2);
      const k = t * t * (3 - 2 * t);
      current = lerpSnap(from, to, k);
      emCur = emFrom.map((v, i) => v + (emTo[i] - v) * k);
      plCur = plFrom.map((v, i) => v + (plTo[i] - v) * k);
    }
    applyLighting();
  }

  // initialize with given or day
  setMode('day', true);
  return {
    setMode, update, addPointLight, sun, hemi, amb, fog, emissives,
    get mode() { return mode; }, get params() { return current; },
    refreshEmissiveTargets() {
      // call after adding point lights later
      const idx = mode === 'day' ? 0 : mode === 'dusk' ? 1 : 2;
      plTo = pointLights.map(p => p.levels[idx] * p.intensity);
      if (t >= 1) { plCur = plTo.slice(); }
    },
  };
}
