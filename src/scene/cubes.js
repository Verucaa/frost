import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function makeHaloTexture(hex) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `${hex}dd`);
  g.addColorStop(0.28, `${hex}66`);
  g.addColorStop(0.62, `${hex}1f`);
  g.addColorStop(1, `${hex}00`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProjectCube(project, index) {
  const group = new THREE.Group();
  const accent = new THREE.Color(project.accent);

  const size = 2.0;
  const glassGeo = new RoundedBoxGeometry(size, size, size, 4, 0.28);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#bfe4ff'),
    metalness: 0,
    roughness: 0.04,
    transmission: 1,
    thickness: 1.6,
    ior: 1.33,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.6,
    attenuationColor: accent.clone(),
    attenuationDistance: 2.9,
    specularIntensity: 1,
    specularColor: new THREE.Color('#ffffff'),
  });
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.castShadow = false;
  group.add(glass);

  // Thin wireframe cage floating just outside the glass.
  const frameGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size + 0.2, size + 0.2, size + 0.2));
  const frameMat = new THREE.LineBasicMaterial({
    color: accent.clone().lerp(new THREE.Color('#ffffff'), 0.55),
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const frame = new THREE.LineSegments(frameGeo, frameMat);
  group.add(frame);

  // Glowing crystal core.
  const crystalMat = new THREE.MeshBasicMaterial({ color: accent.clone(), toneMapped: false, fog: false });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), crystalMat);
  crystal.scale.set(0.82, 1.35, 0.82);
  group.add(crystal);

  // Orbiting ring.
  const ringMat = new THREE.MeshBasicMaterial({
    color: accent.clone(),
    transparent: true,
    opacity: 0.75,
    toneMapped: false,
    fog: false,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.011, 6, 72), ringMat);
  ring.rotation.set(Math.PI / 2.35, 0.5, 0);
  group.add(ring);

  const light = new THREE.PointLight(accent.clone(), 12, 10, 2);
  light.position.set(0, 0.15, 1.1);
  group.add(light);

  const haloMat = new THREE.SpriteMaterial({
    map: makeHaloTexture(project.accent),
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: accent.clone(),
    fog: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(5.4, 5.4, 1);
  group.add(halo);

  group.userData = {
    index,
    glass,
    crystal,
    ring,
    ringMat,
    crystalMat,
    light,
    halo,
    haloMat,
    frameMat,
    accent,
    phase: index * 2.2 + 0.4,
    hover: 0,
    baseY: 0,
    baseRotY: index === 0 ? -0.35 : 0.25,
  };

  return group;
}
