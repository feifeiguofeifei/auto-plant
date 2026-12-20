import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cleanGeo, composeMatrix } from '../core/batch.js';

const gAt = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = geo.clone(); g.applyMatrix4(composeMatrix(x, y, z, rx, ry, rz)); return g; };
const merge = (list) => mergeGeometries(list.map(cleanGeo), false);

let RG = null;
let RM = null;

export function initRobots(mats) {
  if (RM && RM.base === mats) return;
  RM = { ...mats, base: mats };
  RM.toolDark = mats.graphite;
  RM.toolLight = mats.robotWhite;
  RG = buildRobotGeometries();
}

function buildRobotGeometries() {
  const base = merge([
    gAt(new THREE.CylinderGeometry(0.58, 0.64, 0.12, 24), 0, 0.06, 0),
    gAt(new THREE.CylinderGeometry(0.44, 0.52, 0.28, 22), 0, 0.26, 0),
    gAt(new THREE.BoxGeometry(0.82, 0.14, 0.74), 0, 0.14, 0),
  ]);
  const turret = merge([
    gAt(new THREE.CylinderGeometry(0.36, 0.42, 0.34, 22), 0, 0.17, 0),
    gAt(new THREE.CylinderGeometry(0.28, 0.28, 0.56, 18), 0, 0.58, 0, Math.PI / 2, 0, 0),
    gAt(new THREE.CylinderGeometry(0.20, 0.20, 0.66, 14), 0, 0.58, 0, Math.PI / 2, 0, 0),
  ]);
  const arm1 = merge([
    gAt(new THREE.CylinderGeometry(0.26, 0.26, 0.52, 18), 0, 0, 0, Math.PI / 2, 0, 0),
    gAt(new THREE.BoxGeometry(0.36, 0.92, 0.42), 0, 0.62, 0),
    gAt(new THREE.BoxGeometry(0.30, 0.40, 0.35), 0, 1.16, 0),
    gAt(new THREE.CylinderGeometry(0.23, 0.23, 0.46, 18), 0, 1.35, 0, Math.PI / 2, 0, 0),
  ]);
  const arm2 = merge([
    gAt(new THREE.CylinderGeometry(0.215, 0.215, 0.42, 18), 0, 0, 0, Math.PI / 2, 0, 0),
    gAt(new THREE.BoxGeometry(0.27, 0.82, 0.30), 0, 0.54, 0),
    gAt(new THREE.CylinderGeometry(0.17, 0.17, 0.36, 16), 0, 1.15, 0, Math.PI / 2, 0, 0),
  ]);
  const wrist = merge([
    gAt(new THREE.CylinderGeometry(0.14, 0.15, 0.22, 16), 0, 0.10, 0),
    gAt(new THREE.CylinderGeometry(0.17, 0.17, 0.055, 16), 0, 0.235, 0),
  ]);
  const wristLink = gAt(new THREE.BoxGeometry(0.19, 0.19, 0.22), 0, 0.085, 0);

  const toolGunBody = merge([
    gAt(new THREE.BoxGeometry(0.42, 0.36, 0.32), 0, 0.20, 0),
    gAt(new THREE.BoxGeometry(0.16, 0.16, 0.38), 0, 0.20, 0),
    gAt(new THREE.BoxGeometry(0.085, 0.56, 0.24), -0.18, 0.60, 0),
    gAt(new THREE.BoxGeometry(0.085, 0.56, 0.24), 0.18, 0.60, 0),
    gAt(new THREE.BoxGeometry(0.17, 0.09, 0.22), -0.11, 0.875, 0),
    gAt(new THREE.BoxGeometry(0.17, 0.09, 0.22), 0.11, 0.875, 0),
  ]);
  const toolGunTips = merge([
    gAt(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 12), -0.045, 0.875, 0, 0, 0, Math.PI / 2),
    gAt(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 12), 0.045, 0.875, 0, 0, 0, Math.PI / 2),
  ]);
  // suction frame (glass)
  const toolSucFrameParts = [gAt(new THREE.BoxGeometry(1.46, 0.11, 0.14), 0, 0.08, 0)];
  for (const sx of [-0.56, 0.56]) for (const sz of [-0.38, 0.38]) {
    toolSucFrameParts.push(gAt(new THREE.BoxGeometry(0.08, 0.2, 0.08), sx, 0.18, sz));
  }
  for (const sz of [-0.38, 0.38]) toolSucFrameParts.push(gAt(new THREE.BoxGeometry(1.2, 0.06, 0.06), 0, 0.12, sz));
  const toolSucFrame = merge(toolSucFrameParts);
  const toolSucCups = merge([-0.56, 0.56].flatMap(sx => [-0.38, 0.38].map(sz => gAt(new THREE.CylinderGeometry(0.12, 0.14, 0.07, 14), sx, 0.31, sz))));
  // spray atomiser
  const toolSprayBody = merge([
    gAt(new THREE.CylinderGeometry(0.13, 0.15, 0.30, 16), 0, 0.18, 0),
    gAt(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 18), 0, 0.35, 0),
    gAt(new THREE.BoxGeometry(0.2, 0.16, 0.28), 0, 0.08, 0),
  ]);
  const toolSprayBell = merge([
    gAt(new THREE.CylinderGeometry(0.035, 0.125, 0.16, 18, 1, true), 0, 0.46, 0),
    gAt(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), 0, 0.39, 0),
  ]);
  // gripper
  const toolGripBody = merge([
    gAt(new THREE.BoxGeometry(0.5, 0.26, 0.34), 0, 0.16, 0),
    gAt(new THREE.BoxGeometry(0.09, 0.50, 0.24), -0.21, 0.52, 0),
    gAt(new THREE.BoxGeometry(0.09, 0.50, 0.24), 0.21, 0.52, 0),
    gAt(new THREE.BoxGeometry(0.58, 0.08, 0.24), -0.12, 0.79, 0, 0, 0, 0),
    gAt(new THREE.BoxGeometry(0.58, 0.08, 0.24), 0.12, 0.79, 0, 0, 0, 0),
  ]);
  // torque nutrunner
  const toolTorqueBody = merge([
    gAt(new THREE.CylinderGeometry(0.13, 0.16, 0.32, 14), 0, 0.18, 0),
    gAt(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 10), 0, 0.42, 0),
  ]);
  // dress pack cable (local to J2)
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.12, 0.12, 0.20), new THREE.Vector3(-0.35, 0.34, 0.22),
    new THREE.Vector3(-0.38, 0.78, 0.20), new THREE.Vector3(-0.28, 1.14, 0.16), new THREE.Vector3(-0.14, 1.34, 0.14),
  ]);
  const cable = new THREE.TubeGeometry(cableCurve, 18, 0.055, 6, false);

  return { base, turret, arm1, arm2, wrist, wristLink, toolGunBody, toolGunTips, toolSucFrame, toolSucCups, toolSprayBody, toolSprayBell, toolGripBody, toolTorqueBody, cable };
}

// Motion presets: [base, amp, freq, phaseOffset]
const STYLES = {
  weld:      { j1: [0, 0.34, 0.85, 0], j2: [-1.30, 0.26, 1.0, 0.4], j3: [0.88, 0.30, 0.82, 1.2], j4: [0, 0.38, 0.7, 0.2], j5: [-0.82, 0.32, 1.25, 0.6], j6: [0, 0.4, 0.9, 0] },
  laser:     { j1: [0, 0.22, 0.65, 0.2], j2: [-1.22, 0.14, 0.75, 0.5], j3: [0.82, 0.18, 0.62, 1.0], j4: [0, 0.2, 0.6, 0], j5: [-0.92, 0.16, 0.85, 0.3], j6: [0, 0.3, 0.7, 0] },
  spray:     { j1: [0, 0.50, 0.72, 0.1], j2: [-1.05, 0.18, 0.68, 0.5], j3: [0.72, 0.26, 0.62, 1.0], j4: [0, 0.25, 0.5, 0], j5: [-0.78, 0.28, 0.84, 0.2], j6: [0, 0.5, 0.66, 0] },
  transfer:  { j1: [0, 0.75, 1.9, 0], j2: [-0.95, 0.42, 1.9, 0.3], j3: [1.45, 0.50, 1.9, 0.8], j4: [0, 0.3, 1.9, 0], j5: [0.45, 0.35, 1.9, 0.4], j6: [0, 0.3, 1.9, 0] },
  glass:     { j1: [0, 0.30, 0.62, 0], j2: [-0.82, 0.26, 0.62, 0.4], j3: [1.30, 0.28, 0.62, 0.9], j4: [0, 0.18, 0.5, 0], j5: [0.7, 0.22, 0.62, 0.4], j6: [0, 0.2, 0.62, 0] },
  gripper:   { j1: [0, 0.38, 0.76, 0.1], j2: [-0.95, 0.32, 0.76, 0.5], j3: [1.45, 0.36, 0.76, 1.1], j4: [0, 0.3, 0.6, 0], j5: [0.5, 0.3, 0.76, 0.3], j6: [0, 0.25, 0.7, 0] },
  pick:      { j1: [0, 0.55, 0.9, 0], j2: [-0.8, 0.4, 0.9, 0.3], j3: [1.25, 0.45, 0.9, 0.9], j4: [0, 0.2, 0.9, 0], j5: [0.45, 0.3, 0.9, 0.3], j6: [0, 0.2, 0.9, 0] },
  assembly:  { j1: [0, 0.20, 0.72, 0.1], j2: [-1.42, 0.15, 0.72, 0.4], j3: [0.58, 0.20, 0.72, 0.9], j4: [0, 0.25, 0.6, 0], j5: [-0.42, 0.20, 0.72, 0.3], j6: [0, 0.25, 0.72, 0] },
  idle:      { j1: [0, 0.25, 0.4, 0], j2: [-0.55, 0.18, 0.45, 0.4], j3: [0.95, 0.22, 0.45, 1.0], j4: [0, 0.15, 0.4, 0], j5: [0.4, 0.18, 0.5, 0.3], j6: [0, 0.2, 0.4, 0] },
};

/**
 * 6-axis industrial robot. Local forward = +X.
 * options: color (material key), tool, style, phase, scale, baseYaw, toolMat (base color material)
 */
export function createRobot({ color = 'robotOrange', tool = 'gun', style = 'weld', phase = 0, scale = 1, baseYaw = 0, tipMat = null } = {}) {
  const bodyMat = RM[color] || RM.robotOrange;
  const darkMat = RM.graphite;
  const g = new THREE.Group();
  const addMesh = (geo, mat, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = false; parent.add(m); return m; };

  addMesh(RG.base, bodyMat, g);
  const j1 = new THREE.Group(); j1.position.y = 0.38; g.add(j1);
  addMesh(RG.turret, bodyMat, j1);
  const j2 = new THREE.Group(); j2.position.set(0, 0.58, 0); j1.add(j2);
  addMesh(RG.arm1, bodyMat, j2);
  addMesh(RG.cable, darkMat, j2);
  const j3 = new THREE.Group(); j3.position.set(0, 1.35, 0); j2.add(j3);
  addMesh(RG.arm2, bodyMat, j3);
  const j4 = new THREE.Group(); j4.position.set(0, 1.15, 0); j3.add(j4);
  addMesh(RG.wrist, darkMat, j4);
  const j5 = new THREE.Group(); j5.position.set(0, 0.26, 0); j4.add(j5);
  addMesh(RG.wristLink, bodyMat, j5);
  const j6 = new THREE.Group(); j6.position.set(0, 0.18, 0); j5.add(j6);

  const tip = new THREE.Object3D();
  if (tool === 'gun' || tool === 'laser') {
    addMesh(RG.toolGunBody, tool === 'laser' ? RM.robotWhite : darkMat, j6);
    addMesh(RG.toolGunTips, tipMat || (tool === 'laser' ? RM.laserBlue : RM.copper), j6);
    tip.position.set(0, 0.90, 0);
  } else if (tool === 'suction') {
    addMesh(RG.toolSucFrame, RM.toolLight, j6);
    addMesh(RG.toolSucCups, darkMat, j6);
    tip.position.set(0, 0.36, 0);
  } else if (tool === 'spray') {
    addMesh(RG.toolSprayBody, RM.robotWhite, j6);
    addMesh(RG.toolSprayBell, RM.chrome, j6);
    tip.position.set(0, 0.56, 0);
  } else if (tool === 'gripper') {
    addMesh(RG.toolGripBody, RM.robotBlue, j6);
    tip.position.set(0, 0.84, 0);
  } else if (tool === 'torque') {
    addMesh(RG.toolTorqueBody, darkMat, j6);
    tip.position.set(0, 0.52, 0);
  }
  j6.add(tip);

  g.scale.setScalar(scale);
  g.userData.kind = 'robot';
  g.userData.j = { j1, j2, j3, j4, j5, j6, tip };
  g.userData.baseYaw = baseYaw;
  g.userData.phase = phase;
  g.userData.style = style;
  g.userData.tool = tool;
  g.userData.tipLen = tip.position.y;
  g.userData.speed = 1;
  g.userData.motion = { ...(STYLES[style] || STYLES.idle) };
  animateRobot(g, 0);
  return g;
}

export function setRobotBaseYaw(robot, yaw) { robot.userData.baseYaw = yaw; }

export function animateRobot(robot, t) {
  const u = robot.userData; const m = u.motion; const j = u.j; const ph = u.phase; const sp = u.speed;
  j.j1.rotation.y = u.baseYaw + m.j1[0] + Math.sin(t * m.j1[2] * sp + ph + m.j1[3]) * m.j1[1];
  j.j2.rotation.z = m.j2[0] + Math.sin(t * m.j2[2] * sp + ph * 1.3 + m.j2[3]) * m.j2[1];
  j.j3.rotation.z = m.j3[0] + Math.sin(t * m.j3[2] * sp + ph * 1.7 + m.j3[3]) * m.j3[1];
  j.j4.rotation.y = m.j4[0] + Math.sin(t * m.j4[2] * sp + ph + m.j4[3]) * m.j4[1];
  j.j5.rotation.z = m.j5[0] + Math.sin(t * m.j5[2] * sp + ph * 1.1 + m.j5[3]) * m.j5[1];
  j.j6.rotation.y = m.j6[0] + Math.sin(t * m.j6[2] * sp + ph + m.j6[3]) * m.j6[1];
}

export function getRobotTip(robot, out) {
  return robot.userData.j.tip.getWorldPosition(out);
}

export { STYLES as ROBOT_STYLES };


// =============================================================================
// ANALYTIC ARM-PLANE IK — drives the real tool tip onto a world-space target.
// Chain: j1 (yaw) -> j2 (shoulder) -> j3 (elbow) -> j5 (wrist bend); j4/j6 roll.
// The plane through the base vertical axis & the target contains links 1+2, so
// a 2-link solve + fixed wrist bend places the tool tip exactly on target.
// =============================================================================
const _ikV = new THREE.Vector3();
export function solveRobotIK(robot, targetWorld, opts = {}) {
  const u = robot.userData, j = u.j;
  const tipLen = u.tipLen ?? 0.9;
  const beta = opts.beta ?? -0.35;
  const elbow = opts.elbow ?? 1;
  robot.updateWorldMatrix(true, false);
  _ikV.copy(targetWorld);
  robot.worldToLocal(_ikV);
  const px = _ikV.x, py = _ikV.y, pz = _ikV.z;
  const r = Math.hypot(px, pz);
  const yaw = Math.atan2(-pz, px);
  const L1 = 1.35, Lw = 0.18 + tipLen;
  const L2 = Math.hypot(1.41 + Math.cos(beta) * Lw, Math.sin(beta) * Lw);
  const alpha = Math.atan2(Math.sin(beta) * Lw, 1.41 + Math.cos(beta) * Lw);
  let tx = r, ty = py - 0.96;
  let D = Math.hypot(tx, ty);
  const dMin = Math.abs(L1 - L2) + 0.03, dMax = (L1 + L2) * 0.992;
  if (D < 1e-4) { tx = dMin; ty = 0; D = dMin; }
  if (D > dMax) { const k = dMax / D; tx *= k; ty *= k; D = dMax; }
  if (D < dMin) { const k = dMin / Math.max(D, 1e-4); tx *= k; ty *= k; D = dMin; }
  let cosD = (D * D - L1 * L1 - L2 * L2) / (2 * L1 * L2);
  cosD = Math.max(-1, Math.min(1, cosD));
  const delta = elbow * Math.acos(cosD);
  const phi1 = Math.atan2(ty, tx) - Math.atan2(L2 * Math.sin(delta), L1 + L2 * Math.cos(delta));
  j.j1.rotation.y = yaw;
  j.j2.rotation.z = phi1 - Math.PI / 2;
  j.j3.rotation.z = delta - alpha;
  j.j4.rotation.y = opts.roll ?? 0;
  j.j5.rotation.z = beta;
  j.j6.rotation.y = opts.spin ?? 0;
  robot.updateMatrixWorld(true);
  return { yaw, r };
}

// convenience: IK robot with unit base yaw
export function createRobotIK({ color = 'robotOrange', tool = 'gun', scale = 1.3, tipMat = null, beta = -0.35 } = {}) {
  const rb = createRobot({ color, tool, style: 'idle', phase: 0, scale, baseYaw: 0, tipMat });
  rb.userData.ik = true; rb.userData.ikBeta = beta;
  return rb;
}