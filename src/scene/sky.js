import * as THREE from 'three';

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uGlow;
  uniform vec2 uGlowDir;
  uniform vec3 uMoonDir;
  varying vec3 vDir;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec3 d = normalize(vDir);
    float y = clamp(d.y, -0.25, 1.0);

    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.26, y));
    col = mix(col, uTop, smoothstep(0.16, 0.82, y));

    // Warm dusk glow hugging the horizon.
    float g = max(dot(normalize(d.xz + 1e-5), uGlowDir), 0.0);
    float band = exp(-abs(d.y) * 8.5);
    col = mix(col, uGlow, pow(g, 3.2) * band * 0.5);

    // Moon halo.
    float m = max(dot(d, uMoonDir), 0.0);
    col += vec3(0.6, 0.71, 0.9) * (pow(m, 900.0) * 2.2 + pow(m, 26.0) * 0.2);

    // Sparse stars high up.
    if (d.y > 0.22) {
      vec2 sp = d.xz / (0.4 + d.y) * 42.0;
      vec2 cell = floor(sp);
      vec2 f = fract(sp) - 0.5;
      float rnd = hash21(cell);
      float twinkle = 0.75 + 0.25 * sin(rnd * 90.0);
      float star = smoothstep(0.075, 0.0, length(f)) * step(0.94, rnd) * smoothstep(0.22, 0.55, d.y);
      col += vec3(0.82, 0.9, 1.0) * star * twinkle * 0.85;
    }

    // Ground haze below the horizon.
    col = mix(col, uHorizon * 0.84, smoothstep(0.0, -0.2, d.y));

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSky() {
  const moonDir = new THREE.Vector3(-0.36, 0.3, -0.88).normalize();
  const glowDir = new THREE.Vector2(-0.55, -0.83).normalize();

  const uniforms = {
    uTop: { value: new THREE.Color('#141f3c') },
    uMid: { value: new THREE.Color('#5d79a8') },
    uHorizon: { value: new THREE.Color('#c3d4e6') },
    uGlow: { value: new THREE.Color('#ffd2a6') },
    uGlowDir: { value: glowDir },
    uMoonDir: { value: moonDir },
  };

  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader,
    fragmentShader,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(360, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(4.6, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xf6faff, fog: false }),
  );
  moon.position.copy(moonDir).multiplyScalar(330);
  moon.frustumCulled = false;

  return { mesh, moon, uniforms };
}

export function createEnvironment(renderer) {
  const envScene = new THREE.Scene();

  const envMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#26355e') },
      uMid: { value: new THREE.Color('#7f9bc6') },
      uHorizon: { value: new THREE.Color('#e3edf8') },
      uGlow: { value: new THREE.Color('#ffe0bd') },
      uGlowDir: { value: new THREE.Vector2(-0.55, -0.83).normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.36, 0.3, -0.88).normalize() },
    },
    vertexShader,
    fragmentShader,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), envMat);
  envScene.add(dome);

  // A few soft light cards so ice picks up distinct highlights.
  const cardMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const cardA = new THREE.Mesh(new THREE.PlaneGeometry(18, 8), cardMat);
  cardA.position.set(0, 22, -30);
  cardA.lookAt(0, 0, 0);
  envScene.add(cardA);

  const cardB = new THREE.Mesh(new THREE.PlaneGeometry(10, 14), new THREE.MeshBasicMaterial({ color: 0xffd0a0, side: THREE.DoubleSide }));
  cardB.position.set(-30, 4, -20);
  cardB.lookAt(0, 0, 0);
  envScene.add(cardB);

  const cardC = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, side: THREE.DoubleSide }));
  cardC.position.set(26, 10, 20);
  cardC.lookAt(0, 0, 0);
  envScene.add(cardC);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target = pmrem.fromScene(envScene, 0.04, 0.1, 200);
  pmrem.dispose();

  dome.geometry.dispose();
  envMat.dispose();
  cardA.geometry.dispose();
  cardB.geometry.dispose();
  cardC.geometry.dispose();
  cardMat.dispose();

  return target.texture;
}
