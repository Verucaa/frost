import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { terrainHeight, smoothstep } from './noise.js';
import { createSky, createEnvironment } from './sky.js';
import { createTerrain } from './terrain.js';
import { createIgloo } from './igloo.js';
import { createProjectCube } from './cubes.js';
import { createSnow, createMist } from './snow.js';

const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt));

const FinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 q = vUv - 0.5;
      float vig = smoothstep(0.86, 0.3, length(q));
      c *= mix(0.74, 1.0, vig);
      c = mix(c, c * vec3(0.975, 0.995, 1.03), 0.5);
      float g = hash(vUv * 800.0 + fract(uTime) * 17.0) - 0.5;
      c += g * 0.024;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

export class Experience {
  constructor(canvas, content, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.content = content;
    this.reduced = reducedMotion;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.isNarrow = this.width < 760;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.isNarrow ? 1.5 : 2);

    this.frozen = false;
    this.interactive = true;
    this.hovered = -1;
    this.pointer = new THREE.Vector2(-2, -2);
    this.pointerActive = false;

    this.smoothP = 0;
    this.targetP = 0;
    this.intro = 0;
    this.introTarget = 0;
    this.elapsed = 0;

    this.onHover = null;
    this.onSelect = null;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x9fb4cf, 0.0072);

    this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.1, 700);
    this.camera.position.set(0, 2.7, 18.8);

    this.scene.environment = createEnvironment(this.renderer);

    const sky = createSky();
    this.scene.add(sky.mesh, sky.moon);

    this.scene.add(createTerrain());
    this.scene.add(createIgloo());

    // Lights
    this.scene.add(new THREE.HemisphereLight(0xbcd4ff, 0x3a4d6a, 0.95));

    const moonLight = new THREE.DirectionalLight(0xdbe8ff, 2.3);
    moonLight.position.set(-24, 32, -18);
    moonLight.target.position.set(2, 0, -2);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(this.isNarrow ? 1024 : 2048, this.isNarrow ? 1024 : 2048);
    moonLight.shadow.camera.left = -28;
    moonLight.shadow.camera.right = 28;
    moonLight.shadow.camera.top = 28;
    moonLight.shadow.camera.bottom = -28;
    moonLight.shadow.camera.near = 1;
    moonLight.shadow.camera.far = 110;
    moonLight.shadow.camera.updateProjectionMatrix();
    moonLight.shadow.bias = -0.0004;
    moonLight.shadow.normalBias = 0.03;
    this.scene.add(moonLight, moonLight.target);

    const fillLight = new THREE.DirectionalLight(0x9fc4ff, 0.5);
    fillLight.position.set(14, 9, 22);
    this.scene.add(fillLight);

    // Portfolio cubes
    const placements = [
      { x: 9.6, z: -3.0 },
      { x: 17.2, z: -8.8 },
    ];
    this.cubes = content.projects.map((project, i) => {
      const group = createProjectCube(project, i);
      const spot = placements[i] ?? { x: 9.6 + i * 7.6, z: -3.0 - i * 5.8 };
      const y = terrainHeight(spot.x, spot.z) + 2.75;
      group.position.set(spot.x, y, spot.z);
      group.userData.baseY = y;
      this.scene.add(group);
      return group;
    });
    this.hitMeshes = this.cubes.map((g, i) => {
      g.userData.glass.userData.cubeIndex = i;
      return g.userData.glass;
    });

    // Snow and drifting mist
    const snowCount = this.isNarrow ? 900 : this.reduced ? 800 : 2200;
    this.snow = createSnow(snowCount);
    this.snow.material.uniforms.uPixelRatio.value = this.dpr;
    this.scene.add(this.snow);

    this.mist = createMist();
    this.scene.add(this.mist.group);

    // Post-processing
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(this.width, this.height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.24, 0.66, 0.85);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.finishPass = new ShaderPass(FinishShader);
    this.composer.addPass(this.finishPass);

    this.raycaster = new THREE.Raycaster();
    this.lastTime = 0;

    this.buildPath();
    this.resize();

    this._onPointerMove = (e) => {
      if (!this.interactive) return;
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.pointerActive = true;
    };
    this._onPointerLeave = () => {
      this.pointerActive = false;
      this.pointer.set(-2, -2);
    };
    this._onClick = () => {
      if (!this.interactive || this.frozen) return;
      if (this.hovered >= 0) this.onSelect?.(this.hovered);
    };
    this._onResize = () => this.resize();

    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    this.canvas.addEventListener('click', this._onClick);
    window.addEventListener('resize', this._onResize);
  }

  buildPath() {
    if (!this.cubes.length) return;
    const c0 = this.cubes[0].position;
    const c1 = (this.cubes[1] ?? this.cubes[0]).position;

    const rawPos = [
      [0, 2.7, 15.8],
      [5.0, 3.0, 11.4],
      [c0.x, c0.y + 0.45, c0.z + 7.1],
      [c1.x, c1.y + 0.45, c1.z + 7.3],
      [3.4, 6.9, 18.8],
    ];
    const rawTgt = [
      [0, 2.15, 0],
      [0.5, 2.0, -0.4],
      [c0.x, c0.y + 0.05, c0.z],
      [c1.x, c1.y + 0.05, c1.z],
      [5.2, 1.9, -2.6],
    ];

    const posPoints = rawPos.map((p, i) => {
      const tgt = new THREE.Vector3(...rawTgt[i]);
      const v = new THREE.Vector3(...p);
      if (this.isNarrow) {
        v.sub(tgt).multiplyScalar(1.22);
        v.add(tgt);
        v.y += 0.6;
      }
      return v;
    });
    const tgtPoints = rawTgt.map((p) => new THREE.Vector3(...p));

    this.posCurve = new THREE.CatmullRomCurve3(posPoints, false, 'centripetal', 0.5);
    this.tgtCurve = new THREE.CatmullRomCurve3(tgtPoints, false, 'centripetal', 0.5);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.width = w;
    this.height = h;
    this.isNarrow = w < 760;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.isNarrow ? 1.5 : 2);

    this.camera.aspect = w / Math.max(1, h);
    this.camera.fov = this.isNarrow ? 52 : 42;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(w, h);

    if (this.snow) this.snow.material.uniforms.uPixelRatio.value = this.dpr;

    this.buildPath();
  }

  setScroll(p) {
    if (this.frozen) return;
    this.targetP = Math.max(0, Math.min(1, p));
  }

  setFrozen(frozen) {
    this.frozen = frozen;
    if (frozen) {
      this.pointerActive = false;
      if (this.hovered !== -1) {
        this.hovered = -1;
        this.onHover?.(-1);
        this.canvas.style.cursor = '';
      }
    }
  }

  reveal() {
    this.introTarget = 1;
  }

  update() {
    const now = performance.now();
    const rawDt = this.lastTime ? (now - this.lastTime) / 1000 : 0.016;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    const pDt = Math.min(rawDt, 0.4);
    this.elapsed += dt;

    const smoothLambda = this.reduced ? 10 : 4.6;
    this.smoothP = damp(this.smoothP, this.targetP, smoothLambda, pDt);
    this.intro = damp(this.intro, this.introTarget, 1.9, pDt);

    const t = Math.max(0, Math.min(1, this.smoothP));
    const pos = this.posCurve.getPoint(t);
    const tgt = this.tgtCurve.getPoint(t);

    if (!this.reduced) pos.y += Math.sin(this.elapsed * 0.35) * 0.06;
    pos.z += (1 - this.intro) * 3.0;

    this.camera.position.copy(pos);
    this.camera.lookAt(tgt);

    // Hover raycast
    if (this.pointerActive && !this.frozen) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
      const next = hits.length ? hits[0].object.userData.cubeIndex : -1;
      if (next !== this.hovered) {
        this.hovered = next;
        this.onHover?.(next);
        this.canvas.style.cursor = next >= 0 ? 'pointer' : '';
      }
    }

    // Cubes
    const time = this.elapsed;
    for (let i = 0; i < this.cubes.length; i++) {
      const g = this.cubes[i];
      const ud = g.userData;
      ud.hover = damp(ud.hover, i === this.hovered ? 1 : 0, 8, dt);

      const s = 1 + ud.hover * 0.055;
      g.scale.setScalar(s);
      if (!this.reduced) {
        g.position.y = ud.baseY + Math.sin(time * 0.72 + ud.phase) * 0.13;
        g.rotation.y = ud.baseRotY + time * 0.15 + ud.hover * 0.35;
        g.rotation.x = Math.sin(time * 0.3 + ud.phase) * 0.08;
      } else {
        g.position.y = ud.baseY;
        g.rotation.y = ud.baseRotY + time * 0.05;
      }

      ud.crystal.rotation.y = time * (0.55 + ud.hover * 1.2) + i * 1.3;
      ud.crystal.rotation.z = time * 0.28;
      ud.ring.rotation.z = time * 0.5 + i * 0.8;
      ud.light.intensity = 12 + ud.hover * 18 + Math.sin(time * 2.1 + i * 1.7) * 2;
      ud.frameMat.opacity = 0.36 + ud.hover * 0.5;
      ud.haloMat.opacity = 0.13 + ud.hover * 0.15;
    }

    // Atmosphere
    this.snow.material.uniforms.uTime.value = time;
    if (!this.reduced) this.mist.update(time);
    this.finishPass.uniforms.uTime.value = time;

    this.composer.render();
  }

  getScrollProgress() {
    return this.smoothP;
  }

  getProjectViews() {
    const camPos = this.camera.position;
    const w = new THREE.Vector3();
    return this.cubes.map((g) => {
      w.set(g.position.x, g.position.y + 1.6, g.position.z);
      const dist = camPos.distanceTo(g.position);
      const ndc = w.project(this.camera);
      const inFront = ndc.z > -1 && ndc.z < 1;
      let opacity = 1 - smoothstep(9.8, 13.8, dist);
      if (!inFront || ndc.x < -1.08 || ndc.x > 1.08 || ndc.y < -1.15 || ndc.y > 1.15) opacity = 0;
      return {
        x: (ndc.x * 0.5 + 0.5) * this.width,
        y: (-ndc.y * 0.5 + 0.5) * this.height,
        opacity: Math.max(0, Math.min(1, opacity)),
      };
    });
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    this.canvas.removeEventListener('click', this._onClick);
    this.renderer.dispose();
  }
}
