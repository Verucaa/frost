import * as THREE from 'three';
import { terrainHeight, fbm, smoothstep } from './noise.js';

export function createTerrain() {
  const size = 260;
  const segments = 188;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cLow = new THREE.Color('#7f97b9');
  const cMid = new THREE.Color('#c1d3ea');
  const cHigh = new THREE.Color('#f1f7ff');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);

    const t = smoothstep(-1.5, 9, h);
    tmp.copy(cLow).lerp(cMid, smoothstep(0.0, 0.55, t));
    if (t > 0.55) tmp.lerp(cHigh, (t - 0.55) / 0.45);

    const n = fbm(x * 0.07 + 2.0, z * 0.07 - 1.0, 3);
    tmp.offsetHSL(0, 0, (n - 0.5) * 0.05);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.93,
    metalness: 0,
    envMapIntensity: 0.3,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}
