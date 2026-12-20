import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import './styles.css';

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';


import { createTextures } from './core/textures.js';
import { createMaterials } from './core/materials.js';
import { createSky } from './core/sky.js';
import { createLighting } from './core/lights.js';
import { easeInOutCubic, lerp, clamp } from './core/rng.js';
import { createAmbientAudio } from './core/audio.js';
import { initVehicles, attachVehicleMaterials } from './world/vehicles.js';
import { initRobots } from './world/robotics.js';
import { SparkSystem, DriftParticles } from './world/effects.js';
import { buildWorld } from './world/index.js';
import { ZONE_LIST, ZONE_MAP, OVERVIEW_BEACONS } from './data/plant.js';
import { Hud } from './ui/hud.js';

// Solid exterior camera per shop (used when the user switches to real-world view inside a zone)
const SOLID_VIEWS = {
  stamping: { pos: [-172, 82, 152], target: [-340, 8, -12], fov: 42 },
  body: { pos: [82, 84, 172], target: [-108, 7, -5], fov: 42 },
  paint: { pos: [292, 88, 162], target: [127, 9, -5], fov: 42 },
  assembly: { pos: [566, 80, 150], target: [354, 7, -5], fov: 42 },
  battery: { pos: [268, 74, 22], target: [130, 5, -181], fov: 42 },
  logistics: { pos: [-42, 88, -28], target: [-263, 12, -189], fov: 42 },
  quality: { pos: [676, 76, 146], target: [539, 5, -5], fov: 42 },
  energy: { pos: [-292, 78, -20], target: [-479, 7, -186], fov: 42 },
};

// Loop-free edge AA (7 taps, no dynamic loops → no D3D shader-info warnings, ~0.3 ms on iGPU).
// Replaces costly 4x MSAA on the HDR target; softens high-contrast silhouette edges only.
const LiteAAShader = {
  uniforms: { tDiffuse: { value: null }, resolution: { value: new THREE.Vector2(1 / 1600, 1 / 900) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: [
    'uniform sampler2D tDiffuse; uniform vec2 resolution; varying vec2 vUv;',
    'float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }',
    'void main() {',
    '  vec2 px = resolution;',
    '  vec3 c = texture2D(tDiffuse, vUv).rgb;',
    '  vec3 l = texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb;',
    '  vec3 r = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb;',
    '  vec3 d = texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;',
    '  vec3 u = texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb;',
    '  float lc = lum(c), ll = lum(l), lr = lum(r), ld = lum(d), lu = lum(u);',
    '  float ex = abs(ll + lr - 2.0 * lc);',
    '  float ey = abs(ld + lu - 2.0 * lc);',
    '  float edge = max(ex, ey) + 0.5 * min(ex, ey);',
    '  vec2 dir = vec2(lr - ll, lu - ld);',
    '  float dl = max(length(dir), 1e-4);',
    '  dir /= dl;',
    '  vec2 o1 = vec2(-dir.y, dir.x) * px * 1.25;',
    '  vec3 s1 = texture2D(tDiffuse, vUv + o1).rgb;',
    '  vec3 s2 = texture2D(tDiffuse, vUv - o1).rgb;',
    '  vec3 s3 = (s1 + s2) * 0.5;',
    '  float w = clamp((edge - 0.035) * 2.4, 0.0, 0.55);',
    '  gl_FragColor = vec4(mix(c, s3, w), 1.0);',
    '}',
  ].join('\n'),
};

const state = {
  zone: 'overview', equip: null, cutaway: true, time: 'day',
  started: false, soundOn: false,
  tour: { active: false, idx: 0, t: 0, dur: 11, order: ZONE_LIST.map((z) => z.key) },
  tween: null, worldTime: 0, lowPower: false,
};

let renderer, scene, camera, controls, composer, bloom, lighting, sky, mats, T, world, ctx, sparks, drift, audio, hud;
let frameWin = { t: 0, n: 0, level: 0 };
let shadowClock = 1, shadowFrame = 0, shadowForced = true;
let lodDetailOn = true; const lodObjects = [];
let timeToastTimer = 0;
let pixelRatio = 1;

// ----------------------------------------------------------------------------- HUD handlers
const handlers = {
  onZone: (key, opts = {}) => applyZone(key, opts),
  onEquip: (zoneKey, id) => selectEquip(zoneKey, id),
  onClearEquip: () => clearEquip(),
  onFocusEquip: (zoneKey, id) => { const eq = ZONE_MAP[zoneKey]?.equipment?.[id]; if (eq) flyTo(eq.cam, { duration: 1.25 }); },
  onToggleMode: () => toggleMode(),
  onCycleTime: () => cycleTime(),
  onToggleTour: () => { state.tour.active ? stopTour(true) : startTour(); },
  onExitTour: () => stopTour(true),
  onToggleSound: () => toggleSound(),
};

function closeDrawers() { document.body.classList.remove('nav-open', 'panel-open'); }

// Shift the projection centre left on desktop so the 3D scene is centred inside the free area between HUD panels
function updateViewOffset() {
  if (!camera) return;
  const w = innerWidth, h = innerHeight;
  const off = w >= 1240 ? 66 : (w >= 1040 ? 44 : 0);
  if (off > 0) camera.setViewOffset(w + off * 2, h, off, 0, w, h);
  else camera.clearViewOffset();
  camera.aspect = (w + off * 2) / h;
  camera.updateProjectionMatrix();
}

// Portrait screens (phones / vertical tablets) need a wider lens and a pulled-back camera
// so the same plant scene still reads well inside a narrow horizontal field of view.
function adaptPresetForAspect(preset) {
  const aspect = innerWidth / innerHeight;
  const target = preset.target, pos = preset.pos;
  let fov = preset.fov ?? 42, outPos = pos;
  if (aspect < 0.8) {
    const isOverview = state.zone === 'overview' || (preset === ZONE_MAP.overview.camera);
    const scale = isOverview ? 1.46 : 1.56;
    outPos = [target[0] + (pos[0] - target[0]) * scale, target[1] + (pos[1] - target[1]) * scale, target[2] + (pos[2] - target[2]) * scale];
    fov = Math.min(82, fov * (isOverview ? 1.44 : 1.56));
  } else if (aspect < 1.05) {
    outPos = [target[0] + (pos[0] - target[0]) * 1.22, target[1] + (pos[1] - target[1]) * 1.22, target[2] + (pos[2] - target[2]) * 1.22];
    fov = Math.min(74, fov * 1.22);
  }
  return { pos: outPos, target, fov };
}

function makeTween(preset, { duration = 1.9, onDone = null, intro = false } = {}) {
  const adapted = adaptPresetForAspect(preset);
  const toPos = new THREE.Vector3().fromArray(adapted.pos);
  const toTarget = new THREE.Vector3().fromArray(adapted.target);
  state.tween = {
    t: 0, dur: duration, intro,
    fromPos: camera.position.clone(), toPos,
    fromTarget: controls.target.clone(), toTarget,
    fromFov: camera.fov, toFov: adapted.fov,
    onDone,
  };
  controls.enabled = false;
}
function flyTo(preset, opts = {}) { makeTween(preset, opts); }

// ----------------------------------------------------------------------------- cutaway & zones
// Focus rendering: while inside a cutaway shop, only that shop (+ optional scenic neighbours) is drawn.
// This keeps background sight-lines clean and cuts draw calls dramatically.
function updateZoneVisibility(forceAll = false) {
  if (!world || !world.zones) return;
  const z = state.zone;
  const focus = !forceAll && z !== 'overview' && state.cutaway;
  for (const k of Object.keys(world.zones)) {
    const keep = !focus || k === z || (z === 'logistics' && k === 'energy');
    world.zones[k].group.visible = keep;
  }
}
function showAllZones() { if (world && world.zones) for (const k of Object.keys(world.zones)) world.zones[k].group.visible = true; }

function setCutaway(cut) {
  shadowForced = true;
  state.cutaway = cut;
  world.setCutaway(cut);
  hud.setMode(cut);
  updateZoneVisibility();
}

function applyZone(key, opts = {}) {
  const zone = ZONE_MAP[key]; if (!zone) return;
  if (state.tour.active && !opts.fromTour) stopTour(false);
  closeDrawers();
  const prevZone = state.zone;
  state.zone = key; state.equip = null;
  hud.clearEquip();
  const wantCut = key === 'overview' ? !!opts.initial : true;
  setCutaway(wantCut);
  hud.setZone(zone);
  // When flying from the overview into a shop, keep the whole campus visible during the flight,
  // then switch to focused rendering on arrival so the transition feels continuous.
  const deferFocus = prevZone === 'overview' && key !== 'overview' && wantCut;
  if (deferFocus) showAllZones();
  const userDone = opts.onDone || null;
  makeTween(zone.camera, {
    duration: opts.duration ?? (opts.fromEquip ? 1.6 : 2.0),
    onDone: () => {
      if (deferFocus) updateZoneVisibility();
      if (userDone) userDone();
    },
  });
  if (opts.fromTour) state.tour.t = 0;
}

function selectEquip(zoneKey, id) {
  const zone = ZONE_MAP[zoneKey], eq = zone?.equipment?.[id]; if (!eq) return;
  if (state.tour.active) stopTour(false);
  closeDrawers();
  if (!state.cutaway) setCutaway(true);
  state.zone = zoneKey; state.equip = id;
  hud.setEquip(zone, id);
  makeTween(eq.cam, { duration: 1.55 });
}

function clearEquip() {
  state.equip = null;
  hud.clearEquip();
}

function toggleMode() {
  if (state.tour.active) stopTour(false);
  const next = !state.cutaway;
  if (state.tour.active) stopTour(false);
  closeDrawers();
  if (!state.started) { setCutaway(next); return; }
  if (next) {
    // cutaway
    if (state.equip) clearEquip();
    setCutaway(true);
    if (state.zone !== 'overview') {
      makeTween(ZONE_MAP[state.zone].camera, { duration: 1.9 });
      hud.toast('剖视模式 · 隐藏屋面与围护，直达车间内部工艺装备', 3200);
    } else {
      hud.toast('剖视模式 · 厂房屋面已隐去，车间内部产线一览无余', 3200);
    }
  } else {
    if (state.equip) clearEquip();
    setCutaway(false);
    const cam = state.zone === 'overview' ? ZONE_MAP.overview.camera : (SOLID_VIEWS[state.zone] || ZONE_MAP.overview.camera);
    makeTween(cam, { duration: 2.0 });
    hud.toast('实景模式 · 完整呈现厂房立面、光伏屋顶与园区环境', 3200);
  }
}

function setTime(mode) {
  shadowForced = true;
  state.time = mode;
  lighting.setMode(mode);
  hud.setTime(mode);
}
function cycleTime() {
  const order = ['day', 'dusk', 'night'];
  const next = order[(order.indexOf(state.time) + 1) % order.length];
  setTime(next);
  const msg = { day: '时间：日间 · 晴朗午后 15:40', dusk: '时间：黄昏 · 金色时刻 18:25 · 泛光照明渐次点亮', night: '时间：夜间 · 全厂泛光、设备指示灯与车辆灯光已点亮' }[next];
  hud.toast(msg, 3200);
}

function toggleSound() {
  if (!audio) return;
  const on = audio.toggle();
  state.soundOn = on === true;
  hud.setSound(state.soundOn);
  hud.toast(state.soundOn ? '工厂环境音已开启 · Web Audio 实时合成' : '工厂环境音已关闭', 2200);
}

// ----------------------------------------------------------------------------- auto tour
function startTour() {
  if (state.tour.active) return;
  if (state.tour.active) stopTour(false);
  state.tour.active = true; state.tour.idx = -1; state.tour.t = 0;
  hud.setTourActive(true);
  if (state.equip) clearEquip();
  state.tour.idx = 0;
  const zone = ZONE_MAP[state.tour.order[0]];
  state.tour.dur = 10.5;
  hud.updateTour(0, state.tour.order.length, zone, 0);
  applyZone(zone.key, { fromTour: true, duration: 2.3, silent: true });
  requestAnimationFrame(() => { // re-assert active state (applyZone calls with fromTour don't stop)
    state.tour.active = true; hud.setTourActive(true);
  });
}
function nextTourStep() {
  if (!state.tour.active) return;
  state.tour.idx = (state.tour.idx + 1) % state.tour.order.length;
  state.tour.t = 0;
  const zone = ZONE_MAP[state.tour.order[state.tour.idx]];
  state.tour.dur = state.tour.idx === 0 ? 10.5 : 11.4;
  hud.updateTour(state.tour.idx, state.tour.order.length, zone, 0);
  applyZone(zone.key, { fromTour: true, duration: 2.4, silent: true });
  state.tour.active = true; hud.setTourActive(true);
}
function stopTour(user = true) {
  if (!state.tour.active) return;
  state.tour.active = false;
  hud.setTourActive(false);
  if (user) hud.toast('已退出自动巡览 · 可自由探索工厂', 2400);
}

// ----------------------------------------------------------------------------- boot
async function boot() {
  hud = new Hud(handlers);
  hud.loaderProgress('初始化渲染内核 · WebGL 2 / ACES / PBR', 2);
  await new Promise((r) => requestAnimationFrame(r));

  const canvas = document.getElementById('scene');
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  } catch (e) {
    hud.loaderFail('WebGL 2 初始化失败：' + (e && e.message ? e.message : e));
    return;
  }
  const isHandheld = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(innerWidth, innerHeight) < 800);
  pixelRatio = Math.min(window.devicePixelRatio || 1, isHandheld ? 1.25 : 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // The sun is static and the shadow frustum covers the whole plant: re-render the 2048 shadow map
  // at ~7 Hz (faster during time-of-day cross-fades) instead of rendering every caster twice per frame.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(44, innerWidth / innerHeight, 0.35, 14000);
  updateViewOffset();
  camera.position.set(560, 760, 1700);
  controls = new OrbitControls(camera, canvas);
  controls.target.set(90, 0, -10);
  controls.enableDamping = true; controls.dampingFactor = 0.075;
  controls.minDistance = 9; controls.maxDistance = 2300;
  controls.maxPolarAngle = Math.PI * 0.492;
  controls.screenSpacePanning = true; controls.zoomSpeed = 0.95; controls.rotateSpeed = 0.55; controls.panSpeed = 0.85;
  controls.enabled = false;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  sky = createSky(); scene.add(sky.mesh);
  T = createTextures(renderer.capabilities.getMaxAnisotropy());
  mats = createMaterials(T);

  // HDR half-float target WITHOUT MSAA: multisampled HalfFloat targets were the single biggest GPU cost
  // (assembly 29→57 fps, quality 37→60 fps in headless Edge/iGPU tests). Edges are anti-aliased by cheap FXAA below.
  const samples = 0;
  const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.55, 1.02);
  // UnrealBloomPass already works at half res internally; run its blur chain at half of that (quarter-res)
  // so the bloom stays visually identical at 1080p while cutting bloom pixel cost 4x.
  { const bloomSetSize = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bloomSetSize(Math.max(2, Math.round(w * 0.5)), Math.max(2, Math.round(h * 0.5))); }
  composer.__bloomPass = bloom;
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const fxaaPass = new ShaderPass(LiteAAShader);
  fxaaPass.material.uniforms.resolution.value.set(1 / (innerWidth * pixelRatio), 1 / (innerHeight * pixelRatio));
  composer.addPass(fxaaPass);
  composer.__fxaa = fxaaPass;

  lighting = createLighting({ scene, renderer, sky, mats, composer, center: new THREE.Vector3(70, 0, -10), shadowSize: isHandheld ? 1024 : 2048 });

  initVehicles(mats); attachVehicleMaterials(mats); initRobots(mats);
  sparks = new SparkSystem(scene, T.dot, { max: 1100, size: 0.3 });
  drift = new DriftParticles(scene, T.dot, { count: 560, size: 0.68, opacity: 0.52 });

  const root = new THREE.Group(); root.name = 'AetherPlant01'; scene.add(root);
  ctx = { root, mats, T, lighting, updatables: [], sparks, drift, motions: [] };

  try {
    const bootT = performance.now(); let stepT = bootT; window.__bootlog = [];
    world = await buildWorld(ctx, (label, pct) => { const now = performance.now(); window.__bootlog.push([label.slice(0, 16), Math.round(now - stepT)]); stepT = now; hud.loaderProgress(label, pct); });
    window.__bootlog.push(['world total', Math.round(performance.now() - bootT)]);
  } catch (e) {
    console.error(e);
    hud.loaderFail('场景构建失败：' + (e && e.message ? e.message : e));
    return;
  }

  setupDetailLOD(root);
  camera.layers.set(0); lodDetailOn = false;
  audio = createAmbientAudio();
  lighting.setMode('day', true);
  hud.setTime('day');
  hud.setMode(true);
  hud.setZone(ZONE_MAP.overview);

  // initial frame then reveal
  lighting.update(0.016);
  sky.mesh.position.copy(camera.position);
  composer.render();
  await new Promise((r) => requestAnimationFrame(r));
  hud.loaderDone();
  await new Promise((r) => setTimeout(r, 360));

  // cinematic intro flight
  state.zone = 'overview'; state.equip = null; state.cutaway = true; state.started = false;
  world.setCutaway(true); hud.setMode(true);
  makeTween(ZONE_MAP.overview.camera, {
    duration: 3.2, intro: true,
    onDone: () => {
      state.started = true;
      window.__READY = true;
      hud.toast('已进入数字孪生工厂 · 当前「剖视模式」隐去屋顶以展示产线；点右上角「实景模式」或按 M 即可看到完整屋顶与光伏阵列', 6800);
    },
  });

  bindEvents();
  window.__plant = {
    applyZone, selectEquip, clearEquip, toggleMode, cycleTime, startTour, stopTour, setTime, flyTo,
    getState: () => ({ zone: state.zone, equip: state.equip, cutaway: state.cutaway, time: state.time, tour: state.tour.active, started: state.started, cam: camera.position.toArray(), target: controls.target.toArray(), fov: camera.fov }),
    renderer, composer, bloom, controls, camera, world, lighting, ctx,
    motions: () => ctx.motions.map((m) => { let v = null; try { v = m.probe(); } catch (e) { v = null; } return { zone: m.zone, name: m.name, value: typeof v === 'number' ? +v.toFixed(4) : v }; }),
  };
  lastTime = performance.now();
  requestAnimationFrame(tick);
}

// ----------------------------------------------------------------------------- events
let lastTime = performance.now();
function bindEvents() {
  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape') {
      if (state.tour.active) stopTour(true);
      else if (state.equip) clearEquip();
      else closeDrawers();
      return;
    }
    if (!state.started) return;
    if (e.key >= '1' && e.key <= '9') {
      const z = ZONE_LIST[Number(e.key) - 1]; if (z) applyZone(z.key);
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'm') toggleMode();
    else if (k === 't') cycleTime();
  });
  // manual camera interaction cancels tour
  const canvas = document.getElementById('scene');
  canvas.addEventListener('pointerdown', () => { if (state.tour.active) stopTour(false); }, { capture: true, passive: true });
  canvas.addEventListener('wheel', () => { if (state.tour.active) stopTour(false); }, { capture: true, passive: true });
}

function syncFXAA() {
  const fx = composer && composer.__fxaa; if (!fx) return;
  fx.material.uniforms.resolution.value.set(1 / Math.max(1, innerWidth * pixelRatio), 1 / Math.max(1, innerHeight * pixelRatio));
}
function onResize() {
  if (!renderer) return;
  const w = innerWidth, h = innerHeight;
  updateViewOffset();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  syncFXAA();
}

function applyRenderScale(pr) {
  if (!renderer) return;
  pixelRatio = pr;
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); syncFXAA();
  if (pr <= 1.01 && lighting && lighting.sun.shadow.mapSize.x > 1024) {
    lighting.sun.shadow.mapSize.set(1024, 1024);
    if (lighting.sun.shadow.map) { lighting.sun.shadow.map.dispose(); lighting.sun.shadow.map = null; }
    shadowForced = true;
  }
}
// Graduated adaptive resolution: steps down pixel ratio only while the average frame time stays above budget.
function degradeQuality() {
  if (!renderer) return;
  const pr = pixelRatio;
  if (pr <= 0.801) return;
  const next = pr > 1.02 ? Math.max(1.0, Math.round((pr - 0.25) * 100) / 100) : Math.max(0.8, Math.round((pr - 0.15) * 100) / 100);
  applyRenderScale(next);
  frameWin.level++;
  console.info('[AETHER] Adaptive quality: pixel ratio ' + pr + ' → ' + next);
}

// ----------------------------------------------------------------------------- projection + loop
const _v = new THREE.Vector3();
const _asmCenter = new THREE.Vector3(352, 2, 18);
const _campusFocus = new THREE.Vector3(80, 0, -10);
// Far-overview LOD: dynamic small objects live on render layer 1 only. The camera renders layer 0 alone
// from campus altitude (skipping ~2,000 detail draw calls and their shadow casters) and enables layer 1
// as soon as a shop is focused or the camera flies within ~430 m of the campus centre.
function setupDetailLOD(root) {
  const isLod = (o) => {
    const u = o.userData || {}; const k = u.kind;
    if (u.keepInOverviewLod) return false; // cheap lofted test-track cars stay visible as campus life even in far LOD
    if (k === 'robot' || k === 'worker' || k === 'agv' || k === 'seat' || k === 'car' || u.lodDynamic) return true;
    return o.name === 'AsmCarrier' || o.name === 'BiwCarrier' || o.name === 'BatteryPack' || o.name === 'eDrive' || o.name === 'moduleRackRow';
  };
  // keep campus life (site shuttles, campus cars, walkers, trucks) alive in the overview; LOD only zones & flows
  for (const k of ['stamping', 'body', 'paint', 'assembly', 'battery', 'logistics', 'quality', 'energy', 'flows']) {
    const zg = world.zones[k] && world.zones[k].group; if (!zg) continue;
    zg.traverse((o) => { if (isLod(o)) lodObjects.push(o); });
  }
  for (const o of lodObjects) o.traverse((c) => c.layers.set(1));
}
function updateDetailLOD() {
  const near = state.zone !== 'overview' || camera.position.distanceTo(_campusFocus) < 430;
  if (near !== lodDetailOn) {
    lodDetailOn = near;
    camera.layers.set(0);
    if (near) camera.layers.enable(1);
    shadowForced = true;
  }
  ctx.lodLite = state.zone === 'overview' && !near;
}
function projectPoint(pos, w, h) {
  _v.set(pos[0], pos[1], pos[2]);
  const dist = camera.position.distanceTo(_v);
  _v.project(camera);
  return { x: (_v.x * 0.5 + 0.5) * w, y: (-_v.y * 0.5 + 0.5) * h, z: _v.z, dist };
}

function updateOverlays() {
  const w = innerWidth, h = innerHeight;
  const zone = ZONE_MAP[state.zone];
  if (state.zone === 'overview' && state.cutaway === false || state.zone === 'overview') {
    // beacons visible in overview (both modes)
  }
  if (state.zone === 'overview') {
    const items = OVERVIEW_BEACONS.map((b) => {
      const p = projectPoint(b.pos, w, h);
      const onScreen = p.z < 1 && p.x > -20 && p.x < w + 20 && p.y > 70 && p.y < h - 20;
      return { key: b.key, x: p.x, y: p.y, dist: p.dist, visible: onScreen };
    });
    hud.updateBeacons(items);
    hud.updateHotspots([]);
  } else {
    const showHot = state.cutaway;
    const items = (zone.hotspots || []).map((id) => {
      const eq = zone.equipment[id];
      const p = projectPoint(eq.pos, w, h);
      const onScreen = showHot && p.z < 1 && p.x > 10 && p.x < w - 10 && p.y > 74 && p.y < h - 70;
      return { id, x: p.x, y: p.y, dist: p.dist, visible: onScreen };
    });
    hud.updateHotspots(items);
    hud.updateBeacons([]);
  }
}

function tick(now) {
  requestAnimationFrame(tick);
  const rawDt = (now - lastTime) / 1000; lastTime = now;
  const dt = clamp(rawDt || 0.016, 0.001, 0.05);
  state.worldTime += dt;

  // camera flight tween
  if (state.tween) {
    const tw = state.tween;
    tw.t = Math.min(1, tw.t + rawDt / tw.dur);
    const k = easeInOutCubic(tw.t);
    camera.position.lerpVectors(tw.fromPos, tw.toPos, k);
    controls.target.lerpVectors(tw.fromTarget, tw.toTarget, k);
    camera.fov = lerp(tw.fromFov, tw.toFov, k);
    camera.updateProjectionMatrix();
    camera.lookAt(controls.target);
    if (tw.t >= 1) {
      state.tween = null;
      controls.enabled = true;
      controls.update();
      const cb = tw.onDone; if (cb) cb();
    }
  } else {
    controls.update();
  }

  // auto tour timer
  if (state.tour.active) {
    state.tour.t += rawDt;
    const zone = ZONE_MAP[state.tour.order[state.tour.idx]];
    hud.updateTour(state.tour.idx, state.tour.order.length, zone, state.tour.t / state.tour.dur);
    if (state.tour.t >= state.tour.dur) nextTourStep();
  }

  // world animation
  // updatables share one convention: (absoluteTime, deltaTime)
  ctx.simT = state.worldTime;
  updateDetailLOD();
  for (const u of ctx.updatables) u(state.worldTime, dt);
  drift.update(dt, state.worldTime);
  sparks.update(dt);
  lighting.update(dt);
  sky.mesh.position.copy(camera.position);

  updateOverlays();
  // Shadow map throttling: refresh at ~7 Hz (or 20 Hz while the sun/time-of-day or camera preset is transitioning)
  // Frame-count based throttling avoids the death-spiral where a low fps made the shadow map re-render every second frame.
  shadowClock += rawDt; shadowFrame++;
  const shadowEvery = state.tween ? 2 : 6;
  if (shadowForced || shadowFrame >= shadowEvery || shadowClock > 0.5) { renderer.shadowMap.needsUpdate = true; shadowFrame = 0; shadowClock = 0; shadowForced = false; }
  composer.render();

  // adaptive quality (only after intro): keep interaction smooth on weaker GPUs / high-DPR displays
  if (state.started && frameWin.level < 5 && rawDt < 0.5) {
    frameWin.t += rawDt; frameWin.n++;
    if (frameWin.t > 2.4) {
      const avg = frameWin.t / Math.max(1, frameWin.n);
      if (avg > 0.034) degradeQuality();
      frameWin.t = 0; frameWin.n = 0;
    }
  }
}

// expose lightweight debug info for QA/benchmarks
window.__info = () => {
  if (!renderer) return null;
  const info = renderer.info;
  return {
    zones: ZONE_LIST.map((z) => z.key), state: window.__plant ? window.__plant.getState() : null,
    calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures,
  };
};

boot().catch((e) => {
  console.error(e);
  if (hud) hud.loaderFail(e && e.message ? e.message : String(e));
});
