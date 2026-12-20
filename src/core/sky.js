import * as THREE from 'three';

// Procedural atmosphere: gradient dome + sun disc/halo + fbm clouds + hash stars
export function createSky() {
  const uniforms = {
    uTop: { value: new THREE.Color(0x2d6cc4) },
    uHorizon: { value: new THREE.Color(0xd6e7f7) },
    uBottom: { value: new THREE.Color(0xaac6dd) },
    uSunColor: { value: new THREE.Color(0xfff0cf) },
    uCloudColor: { value: new THREE.Color(0xffffff) },
    uSunDir: { value: new THREE.Vector3(-0.42, 0.68, 0.60).normalize() },
    uNight: { value: 0 },
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform vec3 uTop, uHorizon, uBottom, uSunColor, uCloudColor, uSunDir;
      uniform float uNight, uTime;
      varying vec3 vDir;

      float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = rot * p * 2.03 + 11.7; a *= 0.5; }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        float up = clamp(h, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(up, 0.52));
        col = mix(col, uBottom, smoothstep(0.0, -0.22, h));

        vec3 sd3 = normalize(uSunDir);
        float sd = max(dot(d, sd3), 0.0);
        float sunDisc = smoothstep(0.99955, 0.99986, sd);
        col += uSunColor * sunDisc * 5.0;
        col += uSunColor * (pow(sd, 160.0) * 0.55 + pow(sd, 18.0) * 0.22 + pow(sd, 4.0) * 0.08);

        if (h > 0.012) {
          vec2 uv = d.xz / (h + 0.17) * 1.15 + vec2(uTime * 0.0035, uTime * 0.0012);
          float f = fbm(uv * 1.25 + 3.1);
          float f2 = fbm(uv * 3.4 + 8.4);
          float m = smoothstep(0.47, 0.76, f * 0.72 + f2 * 0.28);
          float fade = smoothstep(0.012, 0.17, h);
          vec3 cl = mix(uCloudColor * 0.68, uCloudColor * 1.14, smoothstep(0.40, 0.88, f));
          cl += uSunColor * pow(sd, 6.0) * 0.25;
          col = mix(col, cl, m * fade * 0.82);
        }

        if (uNight > 0.01 && h > 0.0) {
          vec2 sp = d.xz / (abs(d.y) + 0.38) * 190.0;
          vec2 ip = floor(sp), fp = fract(sp) - 0.5;
          float rnd = hash21(ip);
          vec2 offset = (vec2(hash21(ip + 1.7), hash21(ip + 7.3)) - 0.5) * 0.72;
          float core = smoothstep(0.10, 0.0, length(fp + offset));
          float star = core * step(0.962, rnd);
          float tw = 0.55 + 0.45 * sin(uTime * 1.6 + rnd * 55.0);
          col += vec3(0.82, 0.9, 1.0) * star * tw * uNight * smoothstep(0.0, 0.18, h) * 1.6;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(6000, 48, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  mesh.name = 'SkyDome';
  return { mesh, uniforms, time: 0 };
}
