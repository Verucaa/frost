import * as THREE from 'three';
import { mulberry32, terrainHeight } from './noise.js';

export function createSnow(count = 2200) {
  const rnd = mulberry32(0x5a0f);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = -34 + rnd() * 88;
    positions[i * 3 + 1] = rnd() * 36;
    positions[i * 3 + 2] = -42 + rnd() * 68;
    seeds[i * 3] = 0.35 + rnd() * 1.1;
    seeds[i * 3 + 1] = rnd();
    seeds[i * 3 + 2] = rnd();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uHeight: { value: 36 },
      uPixelRatio: { value: 1 },
      uOpacity: { value: 0.85 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uHeight;
      uniform float uPixelRatio;
      attribute vec3 aSeed;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float speed = 0.45 + aSeed.x * 1.25;
        float fall = mod(p.y - uTime * speed, uHeight);
        p.y = fall;
        p.x += sin(uTime * 0.55 + aSeed.y * 6.2831) * 1.1 + sin(uTime * 0.21 + p.z * 0.11) * 1.4;
        p.z += cos(uTime * 0.42 + aSeed.y * 4.7) * 0.8;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + aSeed.z * 6.0) * uPixelRatio * (14.0 / max(1.0, -mv.z));
        gl_PointSize = clamp(gl_PointSize, 1.0, 26.0);

        vAlpha = smoothstep(0.0, 1.5, fall) * smoothstep(uHeight, uHeight - 5.0, fall);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        float a = smoothstep(0.5, 0.08, d);
        gl_FragColor = vec4(vec3(0.93, 0.97, 1.0), a * vAlpha * uOpacity);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return points;
}

function makeMistTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(235, 244, 255, 0.55)');
  g.addColorStop(0.45, 'rgba(225, 238, 255, 0.22)');
  g.addColorStop(1, 'rgba(220, 235, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMist() {
  const group = new THREE.Group();
  const tex = makeMistTexture();
  const rnd = mulberry32(0xbeef);
  const banks = [];

  for (let i = 0; i < 10; i++) {
    const angle = i * 2.35 + 0.4;
    const radius = 13 + rnd() * 22;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 3;
    const y = terrainHeight(x, z) + 2.4 + rnd() * 2.2;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.08 + rnd() * 0.08,
      depthWrite: false,
      color: 0xe6f1ff,
      fog: false,
      rotation: (rnd() - 0.5) * 0.6,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    const w = 22 + rnd() * 24;
    sprite.scale.set(w, w * 0.34, 1);
    sprite.renderOrder = 4;
    group.add(sprite);
    banks.push({ sprite, baseX: x, baseZ: z, phase: rnd() * 6.28, speed: 0.04 + rnd() * 0.05, amp: 1.2 + rnd() * 1.6 });
  }

  return {
    group,
    update(time) {
      for (const b of banks) {
        b.sprite.position.x = b.baseX + Math.sin(time * b.speed + b.phase) * b.amp;
        b.sprite.position.z = b.baseZ + Math.cos(time * b.speed * 0.7 + b.phase) * b.amp * 0.6;
      }
    },
  };
}
