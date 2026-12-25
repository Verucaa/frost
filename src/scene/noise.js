const fract = (v) => v - Math.floor(v);

const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453123);

const smooth = (t) => t * t * (3 - 2 * t);

export function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function valueNoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  const u = smooth(xf);
  const v = smooth(yf);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

export function fbm(x, y, octaves = 4, lacunarity = 2, gain = 0.5) {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}

function rawTerrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const flat = smoothstep(6, 16, r);
  const basin = smoothstep(2.5, 9, r);
  const drift = (fbm(x * 0.11 + 4.2, z * 0.11 - 2.6, 3) - 0.5) * 0.9;
  const hills = (fbm(x * 0.04 + 11.3, z * 0.04 + 5.7, 4) - 0.42) * 6.5;
  const ridgeN = fbm(x * 0.022 - 7.1, z * 0.022 + 3.4, 5);
  const peaks = Math.pow(Math.max(0, (ridgeN - 0.28) / 0.72), 1.6) * 46;
  const mountain = smoothstep(38, 105, r);
  return drift * (0.12 + 0.88 * basin) + flat * hills * 0.85 + mountain * peaks;
}

const ORIGIN_HEIGHT = rawTerrainHeight(0, 0);

export function terrainHeight(x, z) {
  return rawTerrainHeight(x, z) - ORIGIN_HEIGHT;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
