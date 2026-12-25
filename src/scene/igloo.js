import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry32, terrainHeight } from './noise.js';

function makeIceMaterials() {
  const tints = [
    { color: '#e8f3ff', roughness: 0.2, emissive: 0x16324f, emissiveIntensity: 0.28 },
    { color: '#cfe6ff', roughness: 0.27, emissive: 0x123a5c, emissiveIntensity: 0.36 },
    { color: '#f5f9ff', roughness: 0.17, emissive: 0x1a3a5c, emissiveIntensity: 0.24 },
  ];
  return tints.map(
    (t) =>
      new THREE.MeshPhysicalMaterial({
        color: t.color,
        roughness: t.roughness,
        metalness: 0.02,
        clearcoat: 1,
        clearcoatRoughness: 0.16,
        envMapIntensity: 1.15,
        emissive: t.emissive,
        emissiveIntensity: t.emissiveIntensity,
      }),
  );
}

export function createIgloo() {
  const group = new THREE.Group();
  const rnd = mulberry32(20260214);
  const iceMats = makeIceMaterials();

  const R = 3.6;
  const rows = 8;
  const thetaMin = 0.18;
  const thetaMax = 1.38;
  const dTheta = (thetaMax - thetaMin) / rows;
  const platformTop = 0.2;
  const blockH = R * dTheta * 0.9;
  const thetaLast = thetaMin + (rows - 0.5) * dTheta;
  const centerY = platformTop + blockH / 2 + 0.015 - R * Math.cos(thetaLast);

  const buckets = [[], [], []];
  const q = new THREE.Quaternion();
  const basis = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const xAxis = new THREE.Vector3();
  const scale = new THREE.Vector3();

  for (let r = 0; r < rows; r++) {
    const theta = thetaMin + (r + 0.5) * dTheta;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const ringR = R * sinT;
    const n = Math.max(5, Math.round((2 * Math.PI * ringR) / 0.92));
    const offset = (r % 2) * (Math.PI / n);

    for (let k = 0; k < n; k++) {
      const az = (k / n) * Math.PI * 2 + offset;
      const dAz = Math.atan2(Math.sin(az - Math.PI / 2), Math.cos(az - Math.PI / 2));
      if (theta > 1.0 && Math.abs(dAz) < 0.37) continue;

      normal.set(sinT * Math.cos(az), cosT, sinT * Math.sin(az));
      pos.copy(normal).multiplyScalar(R);
      pos.y += centerY;

      tangent.set(cosT * Math.cos(az), -sinT, cosT * Math.sin(az)).normalize();
      xAxis.crossVectors(tangent, normal);
      basis.makeBasis(xAxis, tangent, normal);
      q.setFromRotationMatrix(basis);

      const arc = (2 * Math.PI * ringR) / n;
      scale.set(arc * 0.93 * (0.96 + rnd() * 0.04), blockH * 0.92, 0.6);

      const m = new THREE.Matrix4().compose(pos, q, scale);
      const pick = rnd();
      const bucket = pick < 0.5 ? 0 : pick < 0.8 ? 1 : 2;
      buckets[bucket].push(m);
    }
  }

  const blockGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.1);
  buckets.forEach((list, idx) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(blockGeo, iceMats[idx], list.length);
    list.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  });

  // Top cap closes the small hole at the crown of the dome.
  const topY = centerY + R * Math.cos(thetaMin);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(1.02, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    iceMats[2],
  );
  cap.scale.set(1, 0.48, 1);
  cap.position.set(0, topY - 0.2, 0);
  cap.castShadow = true;
  cap.receiveShadow = true;
  group.add(cap);

  // Inner shell keeps gaps between blocks from showing the sky.
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(R * 0.9, 40, 20),
    new THREE.MeshStandardMaterial({
      color: 0x122440,
      roughness: 0.95,
      metalness: 0,
      side: THREE.BackSide,
      emissive: 0x081a30,
      emissiveIntensity: 0.6,
    }),
  );
  shell.position.y = centerY;
  group.add(shell);

  // Warm light source inside the igloo.
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffbe78, fog: false }),
  );
  lantern.position.set(0, 0.98, 0.1);
  group.add(lantern);

  const warmLight = new THREE.PointLight(0xffa85c, 15, 16, 2);
  warmLight.position.set(0, 1.12, 1.0);
  group.add(warmLight);

  const spillLight = new THREE.PointLight(0xffa85c, 4, 8, 2);
  spillLight.position.set(0, 1.0, 4.2);
  group.add(spillLight);

  // Ice base platform.
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(4.35, 4.85, 0.4, 72),
    new THREE.MeshPhysicalMaterial({
      color: 0xc4def7,
      roughness: 0.22,
      metalness: 0.02,
      clearcoat: 1,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.1,
      emissive: 0x122a45,
      emissiveIntensity: 0.25,
    }),
  );
  platform.position.y = 0;
  platform.castShadow = true;
  platform.receiveShadow = true;
  group.add(platform);

  // Tunnel ribs leading into the doorway.
  const ribGeo = new THREE.TorusGeometry(1.08, 0.21, 10, 30, Math.PI);
  for (const z of [3.15, 3.7, 4.25, 4.8]) {
    const rib = new THREE.Mesh(ribGeo, iceMats[1]);
    rib.position.set(0, 0.2, z);
    rib.castShadow = true;
    rib.receiveShadow = true;
    group.add(rib);
  }

  // A few crystal shards framing the clearing.
  const crystalGeo = new THREE.ConeGeometry(0.5, 1, 5);
  crystalGeo.translate(0, 0.5, 0);
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xc4e6ff,
    roughness: 0.08,
    metalness: 0.02,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.5,
    emissive: 0x256a9c,
    emissiveIntensity: 0.14,
    flatShading: true,
  });

  const clusters = [
    [-5.9, 3.0],
    [-7.6, -2.4],
    [-4.2, -7.0],
    [4.9, -5.6],
    [-9.6, 5.4],
    [12.6, -11.4],
    [-3.4, 7.6],
    [-12.2, -0.6],
    [7.4, -9.2],
    [15.6, 6.4],
  ];

  const shardMatrices = [];
  for (const [cx, cz] of clusters) {
    const baseY = terrainHeight(cx, cz);
    const count = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < count; i++) {
      const ox = cx + (rnd() - 0.5) * 1.3;
      const oz = cz + (rnd() - 0.5) * 1.3;
      const h = 0.7 + rnd() * 1.7;
      const w = 0.22 + rnd() * 0.32;
      const px = ox;
      const pz = oz;
      const py = terrainHeight(px, pz) - 0.08;
      const quat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler((rnd() - 0.5) * 0.5, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.5),
      );
      shardMatrices.push(new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), quat, new THREE.Vector3(w, h, w)));
    }
  }

  const shards = new THREE.InstancedMesh(crystalGeo, crystalMat, shardMatrices.length);
  shardMatrices.forEach((m, i) => shards.setMatrixAt(i, m));
  shards.instanceMatrix.needsUpdate = true;
  shards.castShadow = true;
  shards.receiveShadow = true;
  group.add(shards);

  return group;
}
