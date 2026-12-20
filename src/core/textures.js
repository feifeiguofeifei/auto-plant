import * as THREE from 'three';
import { makeRng } from './rng.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function texFromCanvas(c, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

function noiseFill(ctx, w, h, base, amp, rng, alpha = 1) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * 2 * amp;
    d[i] = Math.max(0, Math.min(255, base[0] + n));
    d[i + 1] = Math.max(0, Math.min(255, base[1] + n));
    d[i + 2] = Math.max(0, Math.min(255, base[2] + n));
    d[i + 3] = 255 * alpha;
  }
  ctx.putImageData(img, 0, 0);
}

export function createTextures(maxAniso = 8) {
  const a = Math.min(maxAniso, 16);
  const T = {};

  // ---- Concrete industrial floor (tile represents ~12m x 12m)
  {
    const S = 1024, c = canvas(S, S), ctx = c.getContext('2d'), rng = makeRng(11);
    noiseFill(ctx, S, S, [186, 189, 190], 9, rng);
    // soft large stains
    for (let i = 0; i < 26; i++) {
      const x = rng() * S, y = rng() * S, r = 40 + rng() * 150;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      const dark = rng() > 0.35;
      g.addColorStop(0, dark ? 'rgba(60,64,66,0.10)' : 'rgba(255,255,255,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // tyre scuffs
    for (let i = 0; i < 14; i++) {
      ctx.save();
      ctx.translate(rng() * S, rng() * S); ctx.rotate(rng() * Math.PI);
      ctx.strokeStyle = 'rgba(30,32,34,0.07)'; ctx.lineWidth = 6 + rng() * 10;
      ctx.beginPath(); ctx.moveTo(-120, 0); ctx.bezierCurveTo(-40, rng() * 30 - 15, 40, rng() * 30 - 15, 120, 0); ctx.stroke();
      ctx.restore();
    }
    // expansion joints (texture tile = 12m, 2x2 joints)
    ctx.strokeStyle = 'rgba(52,56,60,0.42)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(S, 2); ctx.moveTo(2, 0); ctx.lineTo(2, S); ctx.stroke();
    ctx.strokeStyle = 'rgba(50,54,58,0.20)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, S / 2); ctx.lineTo(S, S / 2); ctx.moveTo(S / 2, 0); ctx.lineTo(S / 2, S); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(S, 8); ctx.moveTo(8, 0); ctx.lineTo(8, S); ctx.stroke();
    T.concrete = texFromCanvas(c, { aniso: a });
  }

  // ---- Asphalt
  {
    const S = 512, c = canvas(S, S), ctx = c.getContext('2d'), rng = makeRng(21);
    noiseFill(ctx, S, S, [62, 66, 70], 10, rng);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(170,175,180,0.16)' : 'rgba(20,22,25,0.22)';
      const r = 0.6 + rng() * 1.6;
      ctx.fillRect(rng() * S, rng() * S, r, r);
    }
    T.asphalt = texFromCanvas(c, { aniso: a });
  }

  // ---- Roof membrane
  {
    const S = 512, c = canvas(S, S), ctx = c.getContext('2d'), rng = makeRng(31);
    noiseFill(ctx, S, S, [205, 207, 206], 5, rng);
    for (let x = 0; x < S; x += 128) {
      ctx.fillStyle = 'rgba(70,76,82,0.30)'; ctx.fillRect(x, 0, 3, S);
      ctx.fillStyle = 'rgba(255,255,255,0.30)'; ctx.fillRect(x + 3, 0, 2, S);
    }
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = 'rgba(80,86,90,0.06)';
      ctx.beginPath(); ctx.ellipse(rng() * S, rng() * S, 20 + rng() * 60, 10 + rng() * 25, rng() * 3, 0, 7); ctx.fill();
    }
    T.roof = texFromCanvas(c, { aniso: a });
  }

  // ---- Corrugated metal cladding
  {
    const S = 256, c = canvas(S, S), ctx = c.getContext('2d');
    for (let x = 0; x < S; x++) {
      const p = (x % 16) / 16;
      const v = 0.5 + 0.5 * Math.sin(p * Math.PI * 2 - Math.PI / 2);
      const g = 196 + v * 42 - (p > 0.88 ? 30 : 0);
      ctx.fillStyle = 'rgb(' + g + ',' + (g + 1) + ',' + (g + 2) + ')';
      ctx.fillRect(x, 0, 1, S);
    }
    ctx.fillStyle = 'rgba(60,66,72,0.10)';
    for (let y = 0; y < S; y += 64) ctx.fillRect(0, y, S, 2);
    T.corrugated = texFromCanvas(c, { aniso: a });
  }

  // ---- Grass / landscape
  {
    const S = 512, c = canvas(S, S), ctx = c.getContext('2d'), rng = makeRng(41);
    noiseFill(ctx, S, S, [87, 104, 79], 12, rng);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(122,140,96,0.14)' : 'rgba(54,72,52,0.16)';
      ctx.beginPath(); ctx.ellipse(rng() * S, rng() * S, 8 + rng() * 26, 5 + rng() * 14, rng() * 3, 0, 7); ctx.fill();
    }
    T.grass = texFromCanvas(c, { aniso: a });
  }

  // ---- Solar panel (cell grid)
  {
    const W = 256, H = 384, c = canvas(W, H), ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#10264c'); g.addColorStop(0.5, '#18386e'); g.addColorStop(1, '#0d2142');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(170,210,255,0.55)'; ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(190,220,255,0.42)'; ctx.lineWidth = 1.5;
    for (let y = 0; y <= H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // busbars
    ctx.strokeStyle = 'rgba(220,235,255,0.25)'; ctx.lineWidth = 1;
    for (let x = 6; x < W; x += 8) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    ctx.strokeStyle = '#c8d2dc'; ctx.lineWidth = 10; ctx.strokeRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.7, 0); ctx.lineTo(0, H * 0.55); ctx.closePath(); ctx.fill();
    T.solar = texFromCanvas(c, { repeat: false, aniso: a });
  }

  // ---- Hazard stripes
  {
    const S = 128, c = canvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = '#f2b90f'; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#17191c'; ctx.lineWidth = 20;
    for (let i = -S; i < S * 2; i += 42) { ctx.beginPath(); ctx.moveTo(i, S + 10); ctx.lineTo(i + S, -10); ctx.stroke(); }
    T.hazard = texFromCanvas(c, { aniso: a });
  }

  // ---- Safety fence mesh (RGBA, alpha tested)
  {
    const S = 128, c = canvas(S, S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(216,222,228,1)'; ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, S - 4, S - 4);
    ctx.lineWidth = 2.2;
    for (let i = -S; i < S * 2; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + S, 0); ctx.lineTo(i, S); ctx.stroke();
    }
    T.fence = texFromCanvas(c, { repeat: true, srgb: true, aniso: a });
  }

  // ---- Soft dot / glow sprites (non-color data)
  {
    const S = 64, c = canvas(S, S), ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    T.dot = texFromCanvas(c, { repeat: false, srgb: false, aniso: 1 });
  }

  // ---- Painted concrete / plaza pavers
  {
    const S = 512, c = canvas(S, S), ctx = c.getContext('2d'), rng = makeRng(55);
    noiseFill(ctx, S, S, [205, 201, 192], 6, rng);
    ctx.strokeStyle = 'rgba(120,112,100,0.35)'; ctx.lineWidth = 3;
    for (let i = 0; i <= S; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
    }
    T.plaza = texFromCanvas(c, { aniso: a });
  }

  // ---- Water normal-like ripple (used with basic color)
  {
    const S = 256, c = canvas(S, S), ctx = c.getContext('2d'), rng = makeRng(77);
    noiseFill(ctx, S, S, [40, 122, 160], 6, rng);
    for (let i = 4; i < S; i += 8) {
      ctx.strokeStyle = 'rgba(180,230,250,' + (0.04 + rng() * 0.12) + ')'; ctx.lineWidth = 1 + rng() * 1.5;
      ctx.beginPath();
      for (let x = 0; x <= S; x += 8) { const y = i + Math.sin(x * 0.08 + i) * 2.5; if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
    T.water = texFromCanvas(c, { aniso: 4 });
  }

  return T;
}

// Create a wall/floor material using a shared texture with metre-scaled repeats
export function scaledMaterial(baseMat, tex, w, h, repX, repY, key) {
  const t = tex.clone(); t.needsUpdate = true; t.repeat.set(repX, repY);
  const m = baseMat.clone(); m.map = t;
  if (m.emissiveMap) m.emissiveMap = t;
  return m;
}

export { canvas, texFromCanvas };
