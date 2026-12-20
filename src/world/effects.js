import * as THREE from 'three';

// ---------------------------------------------------------------------------
// GPU-friendly welding / laser sparks: a fixed pool rendered as a single Points
// ---------------------------------------------------------------------------
export class SparkSystem {
  constructor(scene, dotTex, { max = 900, size = 0.22, gravity = 11 } = {}) {
    this.max = max; this.gravity = gravity;
    this.cursor = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.tint = new Float32Array(max);
    this.baseSpeed = new Float32Array(max);
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -999;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5000);
    const mat = new THREE.PointsMaterial({
      size, map: dotTex, vertexColors: true, transparent: true, opacity: 1,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    this.points.name = 'SparkSystem';
    scene.add(this.points);
    this.geo = geo;
  }

  burst(p, count = 8, { speed = 4.2, up = 1.4, spread = 1, life = 0.55, tint = 0 } = {}) {
    for (let k = 0; k < count; k++) {
      const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
      const a = Math.random() * Math.PI * 2;
      const el = Math.random() * 0.9;
      const sp = speed * (0.35 + Math.random() * 0.85);
      const dx = Math.cos(a) * Math.cos(el) * spread, dz = Math.sin(a) * Math.cos(el) * spread, dy = Math.sin(el) * 0.85;
      this.pos[i * 3] = p.x + (Math.random() - 0.5) * 0.12;
      this.pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * 0.1;
      this.pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.12;
      this.vel[i * 3] = dx * sp;
      this.vel[i * 3 + 1] = dy * sp + up * (0.4 + Math.random() * 0.8);
      this.vel[i * 3 + 2] = dz * sp;
      this.maxLife[i] = life * (0.5 + Math.random() * 0.9);
      this.life[i] = this.maxLife[i];
      this.tint[i] = tint;
    }
  }

  update(dt) {
    const { pos, col, vel, life, maxLife, tint, gravity, max } = this;
    let any = false;
    for (let i = 0; i < max; i++) {
      const i3 = i * 3;
      if (life[i] <= 0) { if (pos[i3 + 1] !== -999) { pos[i3 + 1] = -999; col[i3] = col[i3 + 1] = col[i3 + 2] = 0; any = true; } continue; }
      any = true;
      life[i] -= dt;
      const t = Math.max(0, life[i] / maxLife[i]); // 1 -> 0
      vel[i3 + 1] -= gravity * dt;
      const drag = Math.pow(0.985, dt * 60);
      vel[i3] *= drag; vel[i3 + 1] *= drag; vel[i3 + 2] *= drag;
      pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      // bounce on floor once
      if (pos[i3 + 1] < 0.08 && pos[i3 + 1] > -50) { pos[i3 + 1] = 0.08; vel[i3 + 1] *= -0.35; vel[i3] *= 0.6; vel[i3 + 2] *= 0.6; }
      if (tint[i] > 0.5) {
        // cool white-blue laser sparks
        const k = t;
        col[i3] = 0.55 + 0.45 * k; col[i3 + 1] = 0.75 + 0.25 * k; col[i3 + 2] = 1.0;
      } else {
        // hot white -> yellow -> orange -> red
        const heat = Math.pow(t, 0.6);
        col[i3] = 1.0 * Math.min(1, heat * 1.6);
        col[i3 + 1] = Math.min(1, 0.25 + heat * 1.05) * (t > 0.12 ? 1 : t / 0.12);
        col[i3 + 2] = Math.max(0, (heat - 0.55) * 2.2) * (t > 0.15 ? 1 : 0);
      }
      if (life[i] <= 0) { pos[i3 + 1] = -999; col[i3] = col[i3 + 1] = col[i3 + 2] = 0; }
    }
    if (any) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
    }
  }
}

// ---------------------------------------------------------------------------
// Soft drifting particles for paint mist / water spray / steam
// ---------------------------------------------------------------------------
export class DriftParticles {
  constructor(scene, dotTex, { count = 320, size = 0.6, opacity = 0.35, blending = 'normal', color = [0.85, 0.93, 1.0] } = {}) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    this.base = new Float32Array(count * 3);
    this.zone = new Float32Array(count * 4); // x,y,z,r
    this.phase = new Float32Array(count);
    this.vel = new Float32Array(count * 3);
    this.color = color;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5000);
    const mat = new THREE.PointsMaterial({
      size, map: dotTex, vertexColors: true, transparent: true, opacity,
      depthWrite: false, blending: blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending,
      sizeAttenuation: true, toneMapped: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false; this.points.renderOrder = 6;
    scene.add(this.points);
    this.geo = geo; this.mat = mat;
  }

  // Adds a volumetric emitter zone with random static particles
  addZone(cx, cy, cz, sx, sy, sz, { count = 20, color = null, alpha = 0.5, drift = 0.25 } = {}) {
    for (let k = 0; k < count; k++) {
      const i = this.cursor || 0;
      this.cursor = (this.cursor + 1) % this.count;
      const x = cx + (Math.random() - 0.5) * sx, y = cy + (Math.random() - 0.5) * sy, z = cz + (Math.random() - 0.5) * sz;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.base[i * 3] = x; this.base[i * 3 + 1] = y; this.base[i * 3 + 2] = z;
      this.zone[i * 4] = cx; this.zone[i * 4 + 1] = cy; this.zone[i * 4 + 2] = cz;
      this.zone[i * 4 + 3] = Math.max(sx, sy, sz);
      this.phase[i] = Math.random() * 100;
      this.vel[i * 3] = (Math.random() - 0.5) * drift; this.vel[i * 3 + 1] = (Math.random() - 0.3) * drift * 0.6; this.vel[i * 3 + 2] = (Math.random() - 0.5) * drift;
      const c = color || this.color;
      this.col[i * 3] = c[0] * alpha; this.col[i * 3 + 1] = c[1] * alpha; this.col[i * 3 + 2] = c[2] * alpha;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }

  update(dt, t) {
    const n = this.count;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      if (this.col[i3] === 0 && this.col[i3 + 1] === 0 && this.col[i3 + 2] === 0) continue;
      const ph = this.phase[i];
      this.pos[i3] += (this.vel[i3] + Math.sin(t * 0.6 + ph) * 0.12) * dt;
      this.pos[i3 + 1] += (this.vel[i3 + 1] + Math.sin(t * 0.8 + ph * 1.3) * 0.08) * dt;
      this.pos[i3 + 2] += (this.vel[i3 + 2] + Math.cos(t * 0.5 + ph) * 0.12) * dt;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// Soft additive glow sprites (weld flash, lamps)
// ---------------------------------------------------------------------------
export function createGlowSprite(dotTex, color = 0xffb060, size = 4, opacity = 0.8) {
  const mat = new THREE.SpriteMaterial({ map: dotTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: true });
  const s = new THREE.Sprite(mat);
  s.scale.set(size, size, 1);
  s.renderOrder = 7;
  return s;
}

// ---------------------------------------------------------------------------
// Falling water droplets for rain-test booths / showers (real downward motion)
// ---------------------------------------------------------------------------
export class RainSpray {
  constructor(scene, dotTex, { x, z, halfX, halfZ, top, floor = 0.25, count = 180, speed = 8.5, size = 0.11, color = 0xd8efff, opacity = 0.75 } = {}) {
    this.count = count; this.top = top; this.floor = floor; this.speed = speed;
    this.pos = new Float32Array(count * 3);
    this.vy = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.pos[i * 3] = x + (Math.random() - 0.5) * halfX * 2;
      this.pos[i * 3 + 1] = floor + Math.random() * (top - floor);
      this.pos[i * 3 + 2] = z + (Math.random() - 0.5) * halfZ * 2;
      this.vy[i] = speed * (0.72 + Math.random() * 0.56);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, (top + floor) / 2, z), 30);
    const mat = new THREE.PointsMaterial({ size, map: dotTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.NormalBlending, sizeAttenuation: true, toneMapped: true });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false; this.points.renderOrder = 6; scene.add(this.points);
    this.geo = geo; this.x = x; this.z = z; this.halfX = halfX; this.halfZ = halfZ;
  }
  update(dt) {
    const p = this.pos, n = this.count;
    for (let i = 0; i < n; i++) {
      let y = p[i * 3 + 1] - this.vy[i] * dt;
      if (y < this.floor) {
        y = this.top + Math.random() * 0.2;
        p[i * 3] = this.x + (Math.random() - 0.5) * this.halfX * 2;
        p[i * 3 + 2] = this.z + (Math.random() - 0.5) * this.halfZ * 2;
      }
      p[i * 3 + 1] = y;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
  dropY() { return this.pos[1]; }
}
