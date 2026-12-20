import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cleanGeo } from './batch.js';

// ---------- geometry builders ----------
export function uvPlane(w, h, repX = 1, repY = 1) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repX, uv.getY(i) * repY);
  return g;
}

export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Closed ribbon along a curve (horizontal), returns non-indexed ready geometry with UVs
export function ribbonGeometry(curve, width, segments = 200, y = 0.06, offset = 0) {
  const pos = [], uv = [], nor = [], idx = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const nx = -tan.z, nz = tan.x;
    const nl = Math.hypot(nx, nz) || 1;
    const ox = (nx / nl) * offset, oz = (nz / nl) * offset;
    const pL = new THREE.Vector3(p.x + ox - (nx / nl) * width / 2, y, p.z + oz - (nz / nl) * width / 2);
    const pR = new THREE.Vector3(p.x + ox + (nx / nl) * width / 2, y, p.z + oz + (nz / nl) * width / 2);
    pos.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
    uv.push(0, t * segments * 0.25, 1, t * segments * 0.25);
    nor.push(0, 1, 0, 0, 1, 0);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    // L_i, R_i, L_i+1 ; R_i, R_i+1, L_i+1  (up-facing)
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Dashed line ribbons along a curve
export function dashedLineGeometries(curve, width, dash = 2.0, gap = 2.5, segments = 260, y = 0.09, offset = 0) {
  const out = [];
  const total = curve.getLength();
  let d = 0;
  while (d < total) {
    let t0 = d / total, t1 = Math.min((d + dash) / total, 1);
    if (t1 <= t0) break;
    const pts0 = [], pts1 = [];
    // simple: build short ribbon via sub-curve
    const sub = new THREE.CurvePath();
    // sample sub-curve
    const n = 3;
    const pL = [], pR = [];
    for (let k = 0; k <= n; k++) {
      const t = t0 + (t1 - t0) * (k / n);
      const p = curve.getPointAt(Math.min(t, 0.99999));
      const tan = curve.getTangentAt(Math.min(t, 0.99999));
      const nx = -tan.z, nz = tan.x, nl = Math.hypot(nx, nz) || 1;
      const ox = (nx / nl) * offset, oz = (nz / nl) * offset;
      pL.push([p.x + ox - (nx / nl) * width / 2, p.z + oz - (nz / nl) * width / 2]);
      pR.push([p.x + ox + (nx / nl) * width / 2, p.z + oz + (nz / nl) * width / 2]);
    }
    const pos = [], nor = [], uv = [], idx = [];
    for (let k = 0; k <= n; k++) {
      pos.push(pL[k][0], y, pL[k][1], pR[k][0], y, pR[k][1]);
      nor.push(0, 1, 0, 0, 1, 0); uv.push(0, k, 1, k);
    }
    for (let k = 0; k < n; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    out.push(g);
    d += dash + gap;
  }
  return out;
}

// Loft rings (array of arrays of Vector3, same count) into a smooth surface
export function loftGeometry(rings, { capStart = true, capEnd = true, closedProfile = true } = {}) {
  const R = rings.length, N = rings[0].length;
  const pos = [], idx = [];
  for (let r = 0; r < R; r++) {
    for (let n = 0; n < N; n++) { const p = rings[r][n]; pos.push(p.x, p.y, p.z); }
  }
  const segs = closedProfile ? N : N - 1;
  for (let r = 0; r < R - 1; r++) {
    for (let n = 0; n < segs; n++) {
      const a = r * N + n, b = r * N + ((n + 1) % N), c = (r + 1) * N + n, d = (r + 1) * N + ((n + 1) % N);
      // winding: ensure outward normals
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const g2 = g.toNonIndexed();
  // caps
  const parts = [g2];
  if (capStart) parts.push(capFan(rings[0], true));
  if (capEnd) parts.push(capFan(rings[R - 1], false));
  const merged = mergeGeometries(parts.map(cleanGeo), false);
  merged.computeVertexNormals();
  return merged;
}

function capFan(ring, flip) {
  const N = ring.length;
  const c = new THREE.Vector3();
  for (const p of ring) c.add(p); c.multiplyScalar(1 / N);
  const pos = [];
  for (let i = 0; i < N; i++) {
    const a = ring[i], b = ring[(i + 1) % N];
    if (flip) { pos.push(c.x, c.y, c.z, a.x, a.y, a.z, b.x, b.y, b.z); }
    else { pos.push(c.x, c.y, c.z, b.x, b.y, b.z, a.x, a.y, a.z); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return cleanGeo(g);
}

// Convex-ish polygon from 3D points (triangle fan)
export function polyGeometry(points, doubleSided = false) {
  const pos = [];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[0], b = points[i], c = points[i + 1];
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    if (doubleSided) pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return cleanGeo(g);
}

export function mergeGeos(list) {
  const cleaned = list.filter(Boolean).map(cleanGeo);
  return mergeGeometries(cleaned, false);
}

export function setShadow(obj, cast = true, receive = true) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
  return obj;
}

// ---------- canvas texture helpers ----------
export const FONT_DISPLAY = '"Barlow Condensed", "Bahnschrift", "DIN Alternate", "Microsoft YaHei", sans-serif';
export const FONT_CN = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Segoe UI", sans-serif';
export const FONT_MONO = '"JetBrains Mono", "Consolas", monospace';

export function makeCanvasTexture(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// Building / signage board: returns a plane mesh with crisp text
export function makeSignPlane({ w, h, lines, bg = 'rgba(0,0,0,0)', accent = '#ff6a2b', border = false, align = 'left', padding = 0.08 }) {
  const CW = 1024, CH = Math.max(128, Math.round(CW * (h / w)));
  const tex = makeCanvasTexture(CW, CH, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    if (bg && bg !== 'transparent') { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
    if (border) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 4; ctx.strokeRect(6, 6, W - 12, H - 12);
      ctx.fillStyle = accent; ctx.fillRect(0, 0, 14, H);
    }
    let totalH = 0;
    for (const ln of lines) totalH += (ln.size || 0.3) * H + (ln.gap || 0) * H;
    let y = (H - totalH) / 2;
    for (const ln of lines) {
      const fs = Math.round((ln.size || 0.3) * H);
      ctx.font = (ln.weight || 700) + ' ' + fs + 'px ' + (ln.font || FONT_DISPLAY);
      ctx.textBaseline = 'top';
      ctx.textAlign = ln.align || align;
      const x = ctx.textAlign === 'left' ? W * padding : ctx.textAlign === 'right' ? W * (1 - padding) : W / 2;
      ctx.fillStyle = ln.color || '#ffffff';
      if (ln.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; }
      ctx.fillText(ln.text, x, y);
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      y += fs + (ln.gap || 0) * H;
    }
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.renderOrder = 3;
  return mesh;
}

// Text on the floor (flat decal)
export function addFloorText(parent, { text, sub, x, z, w, h, color = '#f4f6f8', opacity = 0.82, rot = 0, weight = 800, y = 0.075, font = FONT_DISPLAY, subColor = null }) {
  const CW = 1024, CH = Math.max(96, Math.round(CW * (h / w)));
  const tex = makeCanvasTexture(CW, CH, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (sub) {
      ctx.font = '700 ' + Math.round(H * 0.42) + 'px ' + font; ctx.fillStyle = color;
      ctx.fillText(text, W / 2, H * 0.33);
      ctx.font = '600 ' + Math.round(H * 0.24) + 'px ' + FONT_CN; ctx.fillStyle = subColor || color;
      ctx.fillText(sub, W / 2, H * 0.76);
    } else {
      ctx.font = weight + ' ' + Math.round(H * 0.62) + 'px ' + font; ctx.fillStyle = color;
      ctx.fillText(text, W / 2, H * 0.52);
    }
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: true });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.rotation.x = -Math.PI / 2; m.rotation.z = rot;
  m.position.set(x, y, z);
  m.renderOrder = 2;
  parent.add(m);
  return m;
}

// Long floor text strip (plain single line, non stretched)
export function addFloorLabel(parent, text, x, z, w = 14, h = 1.6, color = '#ffffff', opacity = 0.7, rot = 0, weight = 700, y = 0.075) {
  return addFloorText(parent, { text, x, z, w, h, color, opacity, rot, weight, y });
}

// Canvas-painted status / data board (emissive-look screen)
export function makeBoard({ w = 6, h = 2.4, title = '', sub = '', rows = [], accent = '#37d5e6', bg = 'rgba(6,12,20,0.94)' }) {
  const CW = 768, CH = Math.round(CW * (h / w));
  const tex = makeCanvasTexture(CW, CH, (ctx, W, H) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(55,213,230,0.16)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,106,43,0.10)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, W - 8, H - 8);
    ctx.fillStyle = accent; ctx.fillRect(4, 4, W - 8, 8); ctx.fillRect(4, 4, 10, H - 8);
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    // auto-fit title so it never collides with the right-aligned station code
    const subW = sub ? ctx.measureText('ST-00').width + 0 : 0;
    let tfs = Math.round(H * 0.24);
    ctx.font = '700 ' + tfs + 'px ' + FONT_CN;
    const maxTitleW = W * 0.90 - (sub ? W * 0.15 : 0);
    while (tfs > 12 && ctx.measureText(title).width > maxTitleW) { tfs -= 2; ctx.font = '700 ' + tfs + 'px ' + FONT_CN; }
    ctx.fillStyle = '#ffffff'; ctx.fillText(title, W * 0.05, H * 0.115);
    if (sub) {
      ctx.textAlign = 'right'; ctx.fillStyle = accent; const sfs = Math.round(H * 0.12);
      ctx.font = '600 ' + sfs + 'px ' + FONT_MONO; ctx.fillText(sub, W * 0.95, H * 0.13);
    }
    ctx.textAlign = 'left';
    const startY = H * 0.47, rowH = (H * 0.47) / Math.max(rows.length, 1);
    rows.forEach((r, i) => {
      const y = startY + i * rowH;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(W * 0.05, y + rowH - 8, W * 0.9, 2);
      ctx.fillStyle = r.color || '#cfdae5'; ctx.font = '600 ' + Math.round(H * 0.14) + 'px ' + FONT_CN;
      ctx.fillText(r.label, W * 0.05, y);
      ctx.textAlign = 'right'; ctx.fillStyle = r.valueColor || '#ffffff'; ctx.font = '700 ' + Math.round(H * 0.17) + 'px ' + FONT_DISPLAY;
      ctx.fillText(r.value, W * 0.95, y - 2); ctx.textAlign = 'left';
    });
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: true });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}
