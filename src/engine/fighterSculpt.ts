import * as THREE from 'three';
import { ActionState, FighterId } from '../types/game';

export interface FighterSculptProfile {
  headScale: number;
  faceWidth: number;
  faceHeight: number;
  jawWidth: number;
  jawSquareness: number;
  chinPoint: number;
  chinLength: number;
  cheekFullness: number;
  browRidge: number;
  browAngle: number; // + = upbeat/cheerful, - = fierce/intense
  eyeScale: number;
  irisColor: string;
  noseWidth: number;
  noseLength: number;
  mouthWidth: number;
  mouthSmile: number; // 0..1
  openGrin: boolean;
  bodyWidth: number;
  armBulk: number;
  legBulk: number;
}

export interface ExpressionRefs {
  group: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  leftPupilGroup: THREE.Group;
  rightPupilGroup: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  defaultMouthGroup: THREE.Group;
  shockMouthGroup: THREE.Group;
  happyMouthGroup: THREE.Group;
  speakingMouthGroup: THREE.Group;
  speakingLowerJaw: THREE.Group;
  baseBrowAngle: number;
  baseEyeScale: number;
  hasOpaqueEyewear: boolean;
}

const PROFILES: Record<FighterId, FighterSculptProfile> = {
  sourav_joshi: {
    headScale: 1.0,
    faceWidth: 0.96,
    faceHeight: 1.02,
    jawWidth: 0.78,
    jawSquareness: 0.2,
    chinPoint: 0.72,
    chinLength: 0.3,
    cheekFullness: 0.88,
    browRidge: 0.55,
    browAngle: 0.1,
    eyeScale: 1.02,
    irisColor: '#2d1a10',
    noseWidth: 0.94,
    noseLength: 0.94,
    mouthWidth: 1.06,
    mouthSmile: 0.92,
    openGrin: true,
    bodyWidth: 0.96,
    armBulk: 0.94,
    legBulk: 0.96,
  },
  gamerfleet: {
    headScale: 1.0,
    faceWidth: 0.98,
    faceHeight: 1.0,
    jawWidth: 0.84,
    jawSquareness: 0.52,
    chinPoint: 0.8,
    chinLength: 0.32,
    cheekFullness: 0.78,
    browRidge: 0.85,
    browAngle: -0.08,
    eyeScale: 1.0,
    irisColor: '#164e63',
    noseWidth: 0.96,
    noseLength: 0.94,
    mouthWidth: 1.0,
    mouthSmile: 0.58,
    openGrin: false,
    bodyWidth: 1.02,
    armBulk: 1.02,
    legBulk: 1.01,
  },
  scout_sniper: {
    headScale: 0.99,
    faceWidth: 0.96,
    faceHeight: 1.03,
    jawWidth: 0.84,
    jawSquareness: 0.65,
    chinPoint: 0.82,
    chinLength: 0.34,
    cheekFullness: 0.68,
    browRidge: 0.98,
    browAngle: -0.24,
    eyeScale: 0.96,
    irisColor: '#0f172a',
    noseWidth: 0.92,
    noseLength: 0.98,
    mouthWidth: 0.94,
    mouthSmile: 0.2,
    openGrin: false,
    bodyWidth: 1.0,
    armBulk: 1.0,
    legBulk: 1.0,
  },
  triggered_insaan: {
    headScale: 1.0,
    faceWidth: 0.95,
    faceHeight: 1.03,
    jawWidth: 0.76,
    jawSquareness: 0.24,
    chinPoint: 0.76,
    chinLength: 0.34,
    cheekFullness: 0.8,
    browRidge: 0.6,
    browAngle: 0.12,
    eyeScale: 1.04,
    irisColor: '#331d11',
    noseWidth: 0.9,
    noseLength: 0.96,
    mouthWidth: 1.02,
    mouthSmile: 0.76,
    openGrin: false,
    bodyWidth: 0.96,
    armBulk: 0.95,
    legBulk: 0.96,
  },
  techno_gamerz: {
    headScale: 1.0,
    faceWidth: 0.98,
    faceHeight: 1.02,
    jawWidth: 0.82,
    jawSquareness: 0.56,
    chinPoint: 0.8,
    chinLength: 0.34,
    cheekFullness: 0.74,
    browRidge: 0.84,
    browAngle: -0.1,
    eyeScale: 1.0,
    irisColor: '#25170f',
    noseWidth: 0.94,
    noseLength: 0.96,
    mouthWidth: 0.96,
    mouthSmile: 0.54,
    openGrin: false,
    bodyWidth: 1.04,
    armBulk: 1.03,
    legBulk: 1.02,
  },
  total_gaming: {
    headScale: 1.02,
    faceWidth: 0.97,
    faceHeight: 1.02,
    jawWidth: 0.82,
    jawSquareness: 0.52,
    chinPoint: 0.76,
    chinLength: 0.32,
    cheekFullness: 0.7,
    browRidge: 0.94,
    browAngle: -0.18,
    eyeScale: 0.98,
    irisColor: '#f59e0b',
    noseWidth: 0.94,
    noseLength: 0.96,
    mouthWidth: 0.92,
    mouthSmile: 0.3,
    openGrin: false,
    bodyWidth: 1.03,
    armBulk: 1.04,
    legBulk: 1.02,
  },
  mythpat: {
    headScale: 1.0,
    faceWidth: 0.98,
    faceHeight: 1.01,
    jawWidth: 0.8,
    jawSquareness: 0.3,
    chinPoint: 0.68,
    chinLength: 0.3,
    cheekFullness: 0.88,
    browRidge: 0.62,
    browAngle: 0.14,
    eyeScale: 1.15,
    irisColor: '#311b10',
    noseWidth: 0.96,
    noseLength: 0.92,
    mouthWidth: 1.04,
    mouthSmile: 0.85,
    openGrin: true,
    bodyWidth: 1.0,
    armBulk: 0.99,
    legBulk: 1.0,
  },
  carryminati: {
    headScale: 1.0,
    faceWidth: 0.97,
    faceHeight: 1.03,
    jawWidth: 0.84,
    jawSquareness: 0.64,
    chinPoint: 0.84,
    chinLength: 0.36,
    cheekFullness: 0.7,
    browRidge: 0.94,
    browAngle: -0.18,
    eyeScale: 0.96,
    irisColor: '#29170e',
    noseWidth: 0.96,
    noseLength: 0.98,
    mouthWidth: 0.98,
    mouthSmile: 0.48,
    openGrin: false,
    bodyWidth: 1.02,
    armBulk: 1.03,
    legBulk: 1.02,
  },
  dhruv_explainer: {
    headScale: 0.98,
    faceWidth: 0.96,
    faceHeight: 1.03,
    jawWidth: 0.78,
    jawSquareness: 0.36,
    chinPoint: 0.74,
    chinLength: 0.32,
    cheekFullness: 0.76,
    browRidge: 0.68,
    browAngle: 0.06,
    eyeScale: 1.02,
    irisColor: '#2a1810',
    noseWidth: 0.9,
    noseLength: 0.96,
    mouthWidth: 0.98,
    mouthSmile: 0.78,
    openGrin: true,
    bodyWidth: 0.98,
    armBulk: 0.95,
    legBulk: 0.98,
  },
  bb_ki_vines: {
    headScale: 1.0,
    faceWidth: 0.98,
    faceHeight: 1.02,
    jawWidth: 0.82,
    jawSquareness: 0.48,
    chinPoint: 0.74,
    chinLength: 0.34,
    cheekFullness: 0.76,
    browRidge: 0.84,
    browAngle: 0.14,
    eyeScale: 1.03,
    irisColor: '#361f12',
    noseWidth: 0.96,
    noseLength: 0.96,
    mouthWidth: 1.0,
    mouthSmile: 0.68,
    openGrin: false,
    bodyWidth: 1.0,
    armBulk: 0.99,
    legBulk: 1.0,
  },
  ashish_sketch: {
    headScale: 1.01,
    faceWidth: 1.0,
    faceHeight: 1.0,
    jawWidth: 0.84,
    jawSquareness: 0.36,
    chinPoint: 0.72,
    chinLength: 0.3,
    cheekFullness: 0.9,
    browRidge: 0.66,
    browAngle: 0.12,
    eyeScale: 1.04,
    irisColor: '#2c180f',
    noseWidth: 0.98,
    noseLength: 0.94,
    mouthWidth: 1.08,
    mouthSmile: 0.95,
    openGrin: true,
    bodyWidth: 1.04,
    armBulk: 1.02,
    legBulk: 1.02,
  },
  round2_squad: {
    headScale: 1.0,
    faceWidth: 0.96,
    faceHeight: 1.03,
    jawWidth: 0.83,
    jawSquareness: 0.62,
    chinPoint: 0.8,
    chinLength: 0.34,
    cheekFullness: 0.72,
    browRidge: 0.9,
    browAngle: -0.14,
    eyeScale: 1.0,
    irisColor: '#1f120b',
    noseWidth: 0.96,
    noseLength: 0.96,
    mouthWidth: 0.98,
    mouthSmile: 0.48,
    openGrin: false,
    bodyWidth: 1.02,
    armBulk: 1.03,
    legBulk: 1.02,
  },
  mortal_clutch: {
    headScale: 1.0,
    faceWidth: 0.97,
    faceHeight: 1.02,
    jawWidth: 0.82,
    jawSquareness: 0.44,
    chinPoint: 0.74,
    chinLength: 0.32,
    cheekFullness: 0.78,
    browRidge: 0.72,
    browAngle: 0.04,
    eyeScale: 1.02,
    irisColor: '#25150c',
    noseWidth: 0.94,
    noseLength: 0.95,
    mouthWidth: 0.98,
    mouthSmile: 0.66,
    openGrin: false,
    bodyWidth: 1.01,
    armBulk: 1.0,
    legBulk: 1.0,
  },
  slayy_duo: {
    headScale: 1.0,
    faceWidth: 0.96,
    faceHeight: 1.02,
    jawWidth: 0.78,
    jawSquareness: 0.28,
    chinPoint: 0.74,
    chinLength: 0.32,
    cheekFullness: 0.84,
    browRidge: 0.62,
    browAngle: 0.12,
    eyeScale: 1.04,
    irisColor: '#2e1a12',
    noseWidth: 0.9,
    noseLength: 0.94,
    mouthWidth: 1.04,
    mouthSmile: 0.84,
    openGrin: true,
    bodyWidth: 0.96,
    armBulk: 0.94,
    legBulk: 0.96,
  },
  samay_chess: {
    headScale: 1.01,
    faceWidth: 1.01,
    faceHeight: 1.0,
    jawWidth: 0.86,
    jawSquareness: 0.48,
    chinPoint: 0.72,
    chinLength: 0.32,
    cheekFullness: 0.9,
    browRidge: 0.74,
    browAngle: 0.06,
    eyeScale: 1.03,
    irisColor: '#1e1109',
    noseWidth: 0.98,
    noseLength: 0.95,
    mouthWidth: 1.06,
    mouthSmile: 0.86,
    openGrin: true,
    bodyWidth: 1.07,
    armBulk: 1.05,
    legBulk: 1.05,
  },
  geeky_tech: {
    headScale: 1.0,
    faceWidth: 0.98,
    faceHeight: 1.02,
    jawWidth: 0.82,
    jawSquareness: 0.56,
    chinPoint: 0.76,
    chinLength: 0.34,
    cheekFullness: 0.76,
    browRidge: 0.78,
    browAngle: -0.04,
    eyeScale: 1.0,
    irisColor: '#27170e',
    noseWidth: 0.94,
    noseLength: 0.96,
    mouthWidth: 1.0,
    mouthSmile: 0.68,
    openGrin: true,
    bodyWidth: 1.03,
    armBulk: 1.02,
    legBulk: 1.02,
  },
};

export function getSculptProfile(id: FighterId): FighterSculptProfile {
  return PROFILES[id] || PROFILES.sourav_joshi;
}

function gauss2(dx: number, dy: number, sx: number, sy: number): number {
  const a = dx / sx;
  const b = dy / sy;
  return Math.exp(-0.5 * (a * a + b * b));
}

/**
 * Smooth stylized cartoon 3D head (Subway Surfers / Stumble Guys aesthetic):
 * Soft rounded cranium, friendly plump cheeks, clean tapered jaw, zero jagged creases.
 */
export function createStylizedCartoonHeadGeometry(
  profile: FighterSculptProfile,
  uSegs = 28,
  vSegs = 22
): THREE.BufferGeometry {
  const baseR = 0.205;
  const cols = uSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let iy = 0; iy <= vSegs; iy++) {
    const theta = (iy / vSegs) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let ix = 0; ix <= uSegs; ix++) {
      const u = ix / uSegs;
      const phi = (u - 0.5) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const nx = sinT * sinP;
      const ny = cosT;
      const nz = sinT * cosP;

      const front = THREE.MathUtils.smoothstep(nz, 0.05, 0.65);

      let x = nx * baseR * 0.94 * profile.faceWidth;
      let y = ny * baseR * 1.06 * profile.faceHeight;
      let z = nz * baseR * 0.95;

      // Soft friendly cheek rounding
      const cheek = gauss2(Math.abs(nx) - 0.48, ny + 0.12, 0.26, 0.22) * front;
      x += Math.sign(nx) * cheek * 0.012 * profile.cheekFullness;
      z += cheek * 0.011 * profile.cheekFullness;

      // Subtle brow shelf & clean cartoon jaw taper
      const brow = gauss2(nx, ny - 0.28, 0.52, 0.14) * front;
      z += brow * 0.008 * profile.browRidge;

      if (ny < -0.08) {
        const jawT = THREE.MathUtils.clamp((-ny - 0.08) / 0.85, 0, 1);
        const taper = THREE.MathUtils.lerp(1.0, Math.max(0.8, profile.jawWidth), jawT * jawT);
        x *= taper;
        const chin = gauss2(nx, ny + 0.82, 0.32, 0.22);
        z += chin * 0.011 * profile.chinPoint * (0.4 + 0.6 * front);
        y -= chin * 0.008 * profile.chinLength;
      }

      const idx = iy * cols + ix;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - iy / vSegs;
    }
  }

  const indices: number[] = [];
  for (let iy = 0; iy < vSegs; iy++) {
    for (let ix = 0; ix < uSegs; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      if (iy !== 0) indices.push(a, c, b);
      if (iy !== vSegs - 1) indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createSculptedHeadGeometry(
  profile: FighterSculptProfile,
  uSegs = 28,
  vSegs = 22
): THREE.BufferGeometry {
  return createStylizedCartoonHeadGeometry(profile, uSegs, vSegs);
}

export function createAnatomicalTorsoGeometry(
  widthScale = 1.0,
  uSegs = 36,
  vSegs = 24
): THREE.BufferGeometry {
  const height = 0.58;
  const cols = uSegs + 1;
  const rows = vSegs + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  // [tHeight, halfWidth, halfDepth]
  const profileCurve: [number, number, number][] = [
    [0.0, 0.148, 0.108],
    [0.18, 0.155, 0.112],
    [0.42, 0.188, 0.128],
    [0.68, 0.228, 0.14],
    [0.84, 0.248, 0.126],
    [0.94, 0.132, 0.1],
    [1.0, 0.074, 0.072],
  ];

  const sampleCurve = (t: number): [number, number] => {
    for (let i = 0; i < profileCurve.length - 1; i++) {
      const [t0, w0, d0] = profileCurve[i];
      const [t1, w1, d1] = profileCurve[i + 1];
      if (t >= t0 && t <= t1) {
        const k = (t - t0) / Math.max(0.0001, t1 - t0);
        const s = k * k * (3 - 2 * k);
        return [THREE.MathUtils.lerp(w0, w1, s), THREE.MathUtils.lerp(d0, d1, s)];
      }
    }
    const last = profileCurve[profileCurve.length - 1];
    return [last[1], last[2]];
  };

  for (let iy = 0; iy <= vSegs; iy++) {
    const v = iy / vSegs;
    const y = v * height;
    const [rw, rd] = sampleCurve(v);

    for (let ix = 0; ix <= uSegs; ix++) {
      const u = ix / uSegs;
      const phi = (u - 0.5) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      let x = sinP * rw * widthScale;
      let z = cosP * rd;

      const isFront = Math.max(0, cosP);
      const isBack = Math.max(0, -cosP);

      // Pectoral muscle swell flanking sternum + subtle chest contour
      const pecSide = gauss2(Math.abs(sinP) - 0.44, v - 0.72, 0.26, 0.13) * isFront;
      const sternumDip = gauss2(sinP, v - 0.72, 0.12, 0.12) * isFront;
      z += pecSide * 0.017 - sternumDip * 0.008;

      // Upper back shoulder blades & subtle spine groove
      const scapula = gauss2(Math.abs(sinP) - 0.42, v - 0.74, 0.22, 0.14) * isBack;
      const spine = gauss2(sinP, v - 0.62, 0.1, 0.34) * isBack;
      z -= scapula * 0.012 - spine * 0.007;

      // Subtle natural fabric waist drape / crease near bottom hem
      const drapeWave = Math.sin(phi * 5.0) * 0.003 * (1 - v);
      x += sinP * drapeWave;
      z += cosP * drapeWave;

      const idx = iy * cols + ix;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      // Flip u so front chest center aligns to u = 0.5
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let iy = 0; iy < vSegs; iy++) {
    for (let ix = 0; ix < uSegs; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeTangents();
  return geo;
}

export function createTaperedHairLockGeometry(
  points: THREE.Vector3[],
  widthStart: number,
  widthEnd: number,
  thicknessStart: number,
  thicknessEnd: number,
  lengthSegs = 12,
  radialSegs = 8
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const cols = radialSegs + 1;
  const rows = lengthSegs + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);

  const upFallback = new THREE.Vector3(0, 1, 0);
  const altFallback = new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    curve.getPoint(t, pt);
    curve.getTangent(t, tangent).normalize();

    const ref = Math.abs(tangent.dot(upFallback)) > 0.92 ? altFallback : upFallback;
    binormal.crossVectors(tangent, ref).normalize();
    normal.crossVectors(binormal, tangent).normalize();

    const taper = Math.sin(Math.min(1, t * 0.9 + 0.1) * Math.PI * 0.5);
    const w = THREE.MathUtils.lerp(widthStart, widthEnd, t * t) * (0.85 + 0.25 * taper);
    const th = THREE.MathUtils.lerp(thicknessStart, thicknessEnd, t * t);

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const ridge = 1 + 0.14 * Math.cos(ang * 2);
      const localX = cosA * w * ridge;
      const localY = sinA * th;

      const vx = pt.x + binormal.x * localX + normal.x * localY;
      const vy = pt.y + binormal.y * localX + normal.y * localY;
      const vz = pt.z + binormal.z * localX + normal.z * localY;

      const idx = i * cols + j;
      positions[idx * 3] = vx;
      positions[idx * 3 + 1] = vy;
      positions[idx * 3 + 2] = vz;
      uvs[idx * 2] = j / radialSegs;
      uvs[idx * 2 + 1] = t;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createHairCapGeometry(
  profile: FighterSculptProfile,
  coverageBottomY = -0.18
): THREE.BufferGeometry {
  const baseR = 0.195;
  const uSegs = 28;
  const vSegs = 16;
  const cols = uSegs + 1;
  const rows = vSegs + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);

  for (let iy = 0; iy <= vSegs; iy++) {
    const t = iy / vSegs;
    for (let ix = 0; ix <= uSegs; ix++) {
      const u = ix / uSegs;
      const phi = (u - 0.5) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const frontBias = Math.max(0, cosP);
      const backBias = Math.max(0, -cosP);
      const maxTheta =
        Math.PI * (0.46 - frontBias * 0.18 + backBias * 0.22);
      const theta = t * maxTheta;

      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const x = sinT * sinP * baseR * 0.94 * profile.faceWidth;
      let y = cosT * baseR * 1.11 * profile.faceHeight + 0.012;
      const z = sinT * cosP * baseR * 1.0 - 0.01;

      if (y < coverageBottomY) y = coverageBottomY;

      const idx = iy * cols + ix;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - t;
    }
  }

  const indices: number[] = [];
  for (let iy = 0; iy < vSegs; iy++) {
    for (let ix = 0; ix < uSegs; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      if (iy !== 0) indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createSculptedBeardGeometry(
  profile: FighterSculptProfile
): THREE.BufferGeometry {
  const baseR = 0.201;
  const uSegs = 26;
  const vSegs = 12;
  const cols = uSegs + 1;
  const rows = vSegs + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);

  for (let iy = 0; iy <= vSegs; iy++) {
    const t = iy / vSegs;
    const ny = THREE.MathUtils.lerp(-0.18, -0.96, t);
    const theta = Math.acos(THREE.MathUtils.clamp(ny, -1, 1));
    const sinT = Math.sin(theta);

    for (let ix = 0; ix <= uSegs; ix++) {
      const u = ix / uSegs;
      const phi = (u - 0.5) * Math.PI * 1.18;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const nx = sinT * sinP;
      const nz = sinT * cosP;

      let x = nx * baseR * 0.94 * profile.faceWidth;
      let y = ny * baseR * 1.1 * profile.faceHeight;
      let z = nz * baseR * 1.01;

      const jawT = THREE.MathUtils.clamp((-ny - 0.1) / 0.82, 0, 1);
      x *= THREE.MathUtils.lerp(1.0, profile.jawWidth, jawT * jawT);

      const mouthClear = gauss2(nx, ny + 0.45, 0.22, 0.12);
      z -= mouthClear * 0.016;

      const chin = gauss2(nx, ny + 0.84, 0.28, 0.22);
      z += chin * 0.022;
      y -= chin * 0.014;

      const idx = iy * cols + ix;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = t;
    }
  }

  const indices: number[] = [];
  for (let iy = 0; iy < vSegs; iy++) {
    for (let ix = 0; ix < uSegs; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildSculptedEar(
  side: -1 | 1,
  skinMat: THREE.Material,
  innerShadowMat: THREE.Material
): THREE.Group {
  const ear = new THREE.Group();

  const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), skinMat);
  lobe.scale.set(0.44, 1.22, 0.78);
  ear.add(lobe);

  const helix = new THREE.Mesh(
    new THREE.TorusGeometry(0.029, 0.008, 8, 16, Math.PI * 1.45),
    skinMat
  );
  helix.rotation.y = side * (Math.PI * 0.44);
  helix.rotation.z = -0.35;
  helix.position.set(side * 0.004, 0.006, 0.002);
  ear.add(helix);

  const concha = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), innerShadowMat);
  concha.scale.set(0.35, 0.9, 0.65);
  concha.position.set(side * 0.008, 0, 0.004);
  ear.add(concha);

  return ear;
}

export function buildSculptedHand(
  skinMat: THREE.Material,
  customGloveMat?: THREE.Material
): THREE.Group {
  const hand = new THREE.Group();
  const mat = customGloveMat || skinMat;

  // Sculpted wrist joint & palm
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.03, 10), mat);
  wrist.position.set(0, 0.036, 0);
  hand.add(wrist);

  const palmShape = new THREE.Shape();
  palmShape.moveTo(-0.036, -0.036);
  palmShape.lineTo(0.036, -0.036);
  palmShape.quadraticCurveTo(0.042, 0.012, 0.034, 0.04);
  palmShape.lineTo(-0.034, 0.04);
  palmShape.quadraticCurveTo(-0.042, 0.012, -0.036, -0.036);

  const palmGeo = new THREE.ExtrudeGeometry(palmShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  palmGeo.center();
  palmGeo.computeVertexNormals();

  const palm = new THREE.Mesh(palmGeo, mat);
  palm.castShadow = true;
  hand.add(palm);

  // Articulated 4 individual human fingers with natural length gradation & slight fist curl
  const fingerSpecs = [
    { x: -0.026, len: 0.042, r: 0.0082, curl: 0.34 },
    { x: -0.009, len: 0.048, r: 0.0086, curl: 0.38 },
    { x: 0.009, len: 0.044, r: 0.0082, curl: 0.42 },
    { x: 0.026, len: 0.035, r: 0.0072, curl: 0.46 },
  ];
  for (const f of fingerSpecs) {
    const fGroup = new THREE.Group();
    fGroup.position.set(f.x, -0.038, 0.004);
    fGroup.rotation.x = f.curl;

    const proximal = new THREE.Mesh(
      new THREE.CapsuleGeometry(f.r, f.len * 0.55, 4, 6),
      mat
    );
    proximal.position.y = -f.len * 0.28;
    proximal.castShadow = true;
    fGroup.add(proximal);

    const distal = new THREE.Mesh(
      new THREE.CapsuleGeometry(f.r * 0.85, f.len * 0.45, 4, 6),
      mat
    );
    distal.position.set(0, -f.len * 0.68, 0.007);
    distal.rotation.x = 0.48;
    fGroup.add(distal);

    hand.add(fGroup);
  }

  // Articulated opposable thumb
  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(0.036, -0.002, 0.012);
  thumbGroup.rotation.set(0.42, 0.18, -0.58);
  const thumbMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.034, 4, 6), mat);
  thumbMesh.position.y = -0.018;
  thumbMesh.castShadow = true;
  thumbGroup.add(thumbMesh);
  hand.add(thumbGroup);

  return hand;
}

export function buildSculptedSneaker(options: {
  upperColor: string;
  soleColor: string;
  accentColor: string;
  isJordanStyle: boolean;
  diamondSkin: boolean;
}): THREE.Group {
  const shoe = new THREE.Group();

  const upperMat = new THREE.MeshStandardMaterial({
    color: options.diamondSkin ? '#7dd3fc' : options.upperColor,
    roughness: options.diamondSkin ? 0.18 : 0.42,
    metalness: options.diamondSkin ? 0.5 : 0.06,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: options.soleColor,
    roughness: 0.58,
    metalness: 0.04,
  });
  const detailMat = new THREE.MeshStandardMaterial({
    color: options.isJordanStyle ? '#18181b' : options.accentColor,
    roughness: 0.48,
    metalness: 0.1,
  });

  const upperShape = new THREE.Shape();
  upperShape.moveTo(-0.095, 0);
  upperShape.lineTo(0.148, 0);
  upperShape.quadraticCurveTo(0.17, 0.01, 0.155, 0.04);
  upperShape.lineTo(0.055, 0.07);
  upperShape.lineTo(0.005, 0.104);
  upperShape.lineTo(-0.055, 0.098);
  upperShape.lineTo(-0.095, 0.075);
  upperShape.closePath();

  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: 0.098,
    bevelEnabled: true,
    bevelThickness: 0.013,
    bevelSize: 0.011,
    bevelSegments: 2,
  });
  upperGeo.rotateY(-Math.PI / 2);
  upperGeo.translate(0.049, 0.024, 0.02);
  upperGeo.computeVertexNormals();
  const upperMesh = new THREE.Mesh(upperGeo, upperMat);
  upperMesh.castShadow = true;
  shoe.add(upperMesh);

  // Rounded sneaker toe vamp & collar cuff
  const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), upperMat);
  toeCap.scale.set(1.02, 0.62, 1.32);
  toeCap.position.set(0, 0.042, 0.13);
  toeCap.castShadow = true;
  shoe.add(toeCap);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.062, 0.048, 14),
    detailMat
  );
  collar.position.set(0, 0.108, -0.012);
  shoe.add(collar);

  // Midsole + Rubber Outsole tread
  const soleShape = new THREE.Shape();
  soleShape.moveTo(-0.102, 0);
  soleShape.lineTo(0.16, 0);
  soleShape.quadraticCurveTo(0.172, 0.015, 0.158, 0.032);
  soleShape.lineTo(-0.098, 0.032);
  soleShape.closePath();

  const soleGeo = new THREE.ExtrudeGeometry(soleShape, {
    depth: 0.108,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  soleGeo.rotateY(-Math.PI / 2);
  soleGeo.translate(0.054, 0.0, 0.02);
  soleGeo.computeVertexNormals();
  const soleMesh = new THREE.Mesh(soleGeo, soleMat);
  shoe.add(soleMesh);

  const outsoleTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.122, 0.012, 0.272),
    new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.78 })
  );
  outsoleTrim.position.set(0, 0.006, 0.048);
  shoe.add(outsoleTrim);

  // Tongue + Lace straps
  const lacePanel = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.092), detailMat);
  lacePanel.position.set(0, 0.088, 0.068);
  lacePanel.rotation.x = 0.42;
  shoe.add(lacePanel);

  const laceMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });
  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.006, 0.008), laceMat);
    lace.position.set(0, 0.098 - i * 0.01, 0.052 + i * 0.022);
    lace.rotation.x = 0.42;
    shoe.add(lace);
  }

  if (options.isJordanStyle) {
    [-0.058, 0.058].forEach((sx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.042, 0.058), detailMat);
      wing.position.set(sx, 0.075, 0.015);
      wing.rotation.x = -0.35;
      shoe.add(wing);
    });
    const heelTab = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.046, 0.016), detailMat);
    heelTab.position.set(0, 0.082, -0.078);
    shoe.add(heelTab);
  }

  return shoe;
}

function addFullBeardAndStache(
  target: THREE.Group,
  profile: FighterSculptProfile,
  hairMat: THREE.Material
): void {
  const beard = new THREE.Mesh(createSculptedBeardGeometry(profile), hairMat);
  beard.scale.setScalar(1.06);
  target.add(beard);

  [-1, 1].forEach((side) => {
    const stacheGeo = createTaperedHairLockGeometry(
      [
        new THREE.Vector3(0, -0.072, 0.198),
        new THREE.Vector3(side * 0.036, -0.076, 0.19),
        new THREE.Vector3(side * 0.064, -0.094, 0.17),
      ],
      0.015,
      0.005,
      0.012,
      0.004,
      8,
      6
    );
    target.add(new THREE.Mesh(stacheGeo, hairMat));
  });
}

function addHeadphones(
  target: THREE.Group,
  accentMat: THREE.Material,
  hasBoomMic: boolean,
  neonGlow = false,
  goldBand = false
): void {
  const bandMat = new THREE.MeshStandardMaterial({
    color: goldBand ? '#18181b' : '#111827',
    roughness: 0.3,
    metalness: 0.55,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.72,
  });
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.236, 0.024, 10, 24, Math.PI),
    bandMat
  );
  band.position.y = 0.042;
  target.add(band);

  if (goldBand) {
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.242, 0.009, 8, 24, Math.PI * 0.85),
      accentMat
    );
    trim.position.y = 0.044;
    trim.rotation.z = Math.PI * 0.075;
    target.add(trim);
  }

  [-1, 1].forEach((side) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.034, 16), padMat);
    pad.rotation.z = Math.PI / 2;
    pad.position.set(side * 0.214, 0.006, 0);
    target.add(pad);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.044, 16), accentMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 0.24, 0.006, 0);
    target.add(cup);

    if (neonGlow) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.056, 0.0085, 8, 18),
        new THREE.MeshBasicMaterial({ color: '#22d3ee' })
      );
      ring.rotation.y = Math.PI / 2;
      ring.position.set(side * 0.264, 0.006, 0);
      target.add(ring);
    }
  });

  if (hasBoomMic) {
    const boomCurve = createTaperedHairLockGeometry(
      [
        new THREE.Vector3(-0.24, -0.02, 0.02),
        new THREE.Vector3(-0.19, -0.076, 0.13),
        new THREE.Vector3(-0.085, -0.105, 0.2),
      ],
      0.0065,
      0.005,
      0.0065,
      0.005,
      8,
      6
    );
    target.add(new THREE.Mesh(boomCurve, bandMat));
  }
}

export function buildYouTuberHair(
  fighterId: FighterId,
  profile: FighterSculptProfile,
  hairMat: THREE.Material,
  hoodMat: THREE.Material,
  accentMat: THREE.Material,
  _hasCustomFace = false
): THREE.Group {
  const hairGroup = new THREE.Group();

  // Ajju (total_gaming): Mysterious dark hoodie with hood UP
  if (fighterId === 'total_gaming') {
    const darkHoodMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.78,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const orangeTrimMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      roughness: 0.45,
      metalness: 0.18,
    });

    const outerHood = new THREE.Mesh(
      new THREE.SphereGeometry(0.248, 22, 18, Math.PI * 0.14, Math.PI * 1.72, 0, Math.PI * 0.86),
      darkHoodMat
    );
    outerHood.rotation.y = Math.PI * 0.5;
    outerHood.position.set(0, 0.015, -0.022);
    hairGroup.add(outerHood);

    // Sculpted forward hood rim framing the face
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.215, 0.036, 10, 24, Math.PI * 1.48),
      darkHoodMat
    );
    rim.position.set(0, 0.018, 0.092);
    rim.rotation.z = -Math.PI * 0.24;
    hairGroup.add(rim);

    const accentStrip = new THREE.Mesh(
      new THREE.TorusGeometry(0.228, 0.009, 8, 24, Math.PI * 1.32),
      orangeTrimMat
    );
    accentStrip.position.set(0, 0.022, 0.098);
    accentStrip.rotation.z = -Math.PI * 0.16;
    hairGroup.add(accentStrip);

    return hairGroup;
  }

  // Smooth base cranial hair cap sized cleanly around the stylized cartoon head
  const cap = new THREE.Mesh(
    createHairCapGeometry(profile, -0.17),
    hairMat
  );
  cap.scale.setScalar(1.075);
  hairGroup.add(cap);

  if (fighterId === 'sourav_joshi') {
    // Messy black 3D cartoon hair: chunky overlapping tousled bangs & crown locks
    for (let i = -3; i <= 3; i++) {
      const sideBias = i < 0 ? -0.02 : 0.04;
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(i * 0.028, 0.205, 0.03),
          new THREE.Vector3(i * 0.04 + sideBias * 0.4, 0.248 - Math.abs(i) * 0.008, 0.125),
          new THREE.Vector3(i * 0.046 + sideBias, 0.165 + (i % 2 === 0 ? 0.024 : -0.008), 0.188),
        ],
        0.04,
        0.009,
        0.026,
        0.006,
        10,
        8
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
    for (let c = -2; c <= 2; c++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), hairMat);
      puff.scale.set(1.2, 0.85, 1.1);
      puff.position.set(c * 0.055, 0.225 + (c % 2) * 0.015, 0.04 - Math.abs(c) * 0.01);
      hairGroup.add(puff);
    }
  } else if (fighterId === 'gamerfleet') {
    // Neat dark hair + gamer headset with glowing cyan LEDs
    for (let i = -3; i <= 3; i++) {
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(i * 0.032, 0.204, 0.04),
          new THREE.Vector3(i * 0.038, 0.218, 0.135),
          new THREE.Vector3(i * 0.042 + 0.018, 0.158, 0.178),
        ],
        0.038,
        0.01,
        0.022,
        0.006,
        8,
        8
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
    addHeadphones(hairGroup, accentMat, true, true, false);
  } else if (fighterId === 'scout_sniper') {
    // Short neat tactical crop + sleek tactical headband with rear ties
    for (let i = -3; i <= 3; i++) {
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(i * 0.03, 0.215, 0.035),
          new THREE.Vector3(i * 0.036, 0.242 - Math.abs(i) * 0.006, 0.115),
          new THREE.Vector3(i * 0.038, 0.195, 0.165),
        ],
        0.036,
        0.012,
        0.022,
        0.007,
        8,
        6
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
    const bandMat = new THREE.MeshStandardMaterial({
      color: '#0f766e',
      roughness: 0.55,
      metalness: 0.12,
    });
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.208, 0.206, 0.056, 24, 1, true),
      bandMat
    );
    band.position.set(0, 0.115, 0.005);
    band.rotation.x = -0.06;
    hairGroup.add(band);

    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.032, 0.018), accentMat);
    emblem.position.set(0, 0.118, 0.208);
    hairGroup.add(emblem);

    [-1, 1].forEach((side) => {
      const tailGeo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(0, 0.11, -0.202),
          new THREE.Vector3(side * 0.05, 0.06, -0.24),
          new THREE.Vector3(side * 0.11, -0.01, -0.27),
        ],
        0.022,
        0.01,
        0.006,
        0.004,
        6,
        6
      );
      hairGroup.add(new THREE.Mesh(tailGeo, bandMat));
    });
  } else if (fighterId === 'triggered_insaan') {
    // Neat dark hair with smooth side-swept fringe
    for (let i = -3; i <= 3; i++) {
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(-0.04 + i * 0.026, 0.212, 0.03),
          new THREE.Vector3(i * 0.036 + 0.022, 0.202, 0.135),
          new THREE.Vector3(i * 0.042 + 0.034, 0.148, 0.175),
        ],
        0.036,
        0.01,
        0.02,
        0.006,
        8,
        8
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
  } else if (fighterId === 'techno_gamerz') {
    // Stylish side-swept hair + sleek black-and-gold gaming headset
    for (let i = -3; i <= 3; i++) {
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(i * 0.032, 0.185, 0.13),
          new THREE.Vector3(i * 0.036 + 0.024, 0.262 + (1 - Math.abs(i) / 4) * 0.024, 0.08),
          new THREE.Vector3(i * 0.038 + 0.038, 0.228, -0.06),
        ],
        0.038,
        0.012,
        0.024,
        0.008,
        8,
        8
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
    addHeadphones(hairGroup, accentMat, true, false, true);
  } else if (fighterId === 'mythpat') {
    // Spiky casual cartoon hair
    for (let i = -3; i <= 3; i++) {
      const hBoost = (1 - Math.abs(i) / 4) * 0.032;
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(i * 0.034, 0.188, 0.055),
          new THREE.Vector3(i * 0.044, 0.262 + hBoost, 0.11),
          new THREE.Vector3(i * 0.054 + (i % 2 ? 0.015 : -0.015), 0.285 + hBoost, 0.158),
        ],
        0.042,
        0.007,
        0.026,
        0.005,
        8,
        8
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
  } else if (fighterId === 'carryminati') {
    // Spiky styled 3D hair + trimmed beard & stubble
    for (let i = -3; i <= 3; i++) {
      const hBoost = (1 - Math.abs(i) / 4) * 0.028;
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(i * 0.032, 0.19, 0.085),
          new THREE.Vector3(i * 0.04, 0.278 + hBoost, 0.1),
          new THREE.Vector3(i * 0.046, 0.308 + hBoost, 0.045),
        ],
        0.04,
        0.006,
        0.026,
        0.005,
        8,
        8
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
    addFullBeardAndStache(hairGroup, profile, hairMat);
  } else if (fighterId === 'dhruv_explainer' || fighterId === 'slayy_duo') {
    // Neat parted / short styled hair
    for (let i = -3; i <= 3; i++) {
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(-0.055 + i * 0.026, 0.214, 0.035),
          new THREE.Vector3(i * 0.034 + 0.022, 0.206, 0.135),
          new THREE.Vector3(i * 0.038 + 0.034, 0.162, 0.172),
        ],
        0.036,
        0.011,
        0.02,
        0.007,
        8,
        8
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
  } else if (fighterId === 'bb_ki_vines') {
    // Tousled wavy cartoon hair (chunky layered curls & waves)
    for (let i = -3; i <= 3; i++) {
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(i * 0.034, 0.215, 0.02),
          new THREE.Vector3(i * 0.042 + (i % 2 === 0 ? 0.018 : -0.014), 0.212, 0.135),
          new THREE.Vector3(i * 0.046 + (i % 2 === 0 ? -0.016 : 0.018), 0.152, 0.176),
        ],
        0.038,
        0.01,
        0.024,
        0.008,
        10,
        8
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
    for (let c = 0; c < 6; c++) {
      const ang = (c / 5 - 0.5) * Math.PI * 0.82;
      const wave = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), hairMat);
      wave.scale.set(1.15, 0.85, 1.1);
      wave.position.set(
        Math.sin(ang) * 0.135,
        0.218 + (c % 2) * 0.014,
        Math.cos(ang) * 0.115 + 0.015
      );
      hairGroup.add(wave);
    }
  } else if (fighterId === 'ashish_sketch') {
    // Styled tall quiff hair
    for (let i = -3; i <= 3; i++) {
      const peak = (1 - Math.abs(i) / 4) * 0.048;
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(i * 0.03, 0.188, 0.135),
          new THREE.Vector3(i * 0.036, 0.272 + peak, 0.115),
          new THREE.Vector3(i * 0.04, 0.242 + peak * 0.4, -0.04),
        ],
        0.042,
        0.014,
        0.028,
        0.008,
        8,
        8
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
  } else if (fighterId === 'samay_chess') {
    // Fluffy curly 3D hair cluster
    for (let c = 0; c < 18; c++) {
      const ang = (c / 18) * Math.PI * 2;
      const ring = c < 10 ? 0.14 : 0.082;
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), hairMat);
      curl.position.set(
        Math.cos(ang) * ring,
        0.212 + (c < 10 ? 0 : 0.038) + (c % 2) * 0.014,
        Math.sin(ang) * ring + 0.012
      );
      hairGroup.add(curl);
    }
  } else if (fighterId === 'geeky_tech') {
    // Stylish volume hair
    for (let i = -3; i <= 3; i++) {
      const lift = (1 - Math.abs(i) / 4) * 0.04;
      const geo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(i * 0.032, 0.185, 0.125),
          new THREE.Vector3(i * 0.038, 0.268 + lift, 0.095),
          new THREE.Vector3(i * 0.04, 0.238, -0.065),
        ],
        0.04,
        0.012,
        0.026,
        0.008,
        8,
        8
      );
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    }
  } else {
    // Default stylized crop (mortal_clutch / round2_squad)
    const fadeTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.168, 0.178, 0.1, 16),
      hoodMat
    );
    fadeTop.position.set(0, 0.228, 0.004);
    hairGroup.add(fadeTop);
  }

  return hairGroup;
}

export function buildSculptedFaceFeatures(
  fighterId: FighterId,
  profile: FighterSculptProfile,
  skinMat: THREE.Material,
  hairMat: THREE.Material,
  lipMat: THREE.Material
): ExpressionRefs {
  const faceGroup = new THREE.Group();

  const scleraMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.18 });
  const irisMat = new THREE.MeshStandardMaterial({
    color: profile.irisColor,
    roughness: 0.22,
    metalness: 0.06,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#09090b' });
  const gleamMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const lashMat = new THREE.MeshBasicMaterial({ color: '#18181b' });

  const eyeX = 0.072 * profile.faceWidth;
  const eyeY = 0.028 * profile.faceHeight;
  const eyeZ = 0.174;

  const eyeGroups: THREE.Group[] = [];
  const pupilGroups: THREE.Group[] = [];
  const browMeshes: THREE.Mesh[] = [];

  ([-1, 1] as const).forEach((side) => {
    const ex = side * eyeX;
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(ex, eyeY, eyeZ);
    eyeGroup.scale.setScalar(profile.eyeScale);
    faceGroup.add(eyeGroup);
    eyeGroups.push(eyeGroup);

    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.033, 16, 12), scleraMat);
    eyeball.scale.set(1.12, 0.94, 0.68);
    eyeGroup.add(eyeball);

    const pupilGroup = new THREE.Group();
    eyeGroup.add(pupilGroup);
    pupilGroups.push(pupilGroup);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0195, 14, 10), irisMat);
    iris.scale.set(1, 1, 0.52);
    iris.position.z = 0.016;
    pupilGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0108, 10, 8), pupilMat);
    pupil.scale.set(1, 1, 0.5);
    pupil.position.z = 0.022;
    pupilGroup.add(pupil);

    const gleam = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 8, 6), gleamMat);
    gleam.position.set(-0.0055, 0.006, 0.026);
    pupilGroup.add(gleam);

    const upperLash = new THREE.Mesh(
      new THREE.TorusGeometry(0.031, 0.0045, 6, 14, Math.PI),
      lashMat
    );
    upperLash.position.set(0, 0.003, 0.014);
    upperLash.rotation.z = -side * profile.browAngle * 0.35;
    eyeGroup.add(upperLash);

    const browGeo = createTaperedHairLockGeometry(
      [
        new THREE.Vector3(-0.032, -0.003, 0),
        new THREE.Vector3(0, 0.006, 0.004),
        new THREE.Vector3(0.032, -0.003, 0),
      ],
      0.011,
      0.005,
      0.009,
      0.004,
      6,
      6
    );
    const browMesh = new THREE.Mesh(browGeo, hairMat);
    browMesh.position.set(0, 0.046, 0.018);
    browMesh.rotation.z = -side * profile.browAngle * 0.85;
    eyeGroup.add(browMesh);
    browMeshes.push(browMesh);
  });

  // Smooth Stylized Cartoon Nose
  if (fighterId !== 'total_gaming') {
    const noseTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.024 * profile.noseWidth, 12, 10),
      skinMat
    );
    noseTip.scale.set(1.04, 0.88, 1.0);
    noseTip.position.set(0, -0.024, 0.206 * profile.noseLength);
    faceGroup.add(noseTip);
  }

  // Expressive Cartoon Mouth States
  const mouthY = -0.088 * profile.faceHeight;
  const mouthZ = 0.184;
  const halfW = 0.04 * profile.mouthWidth;
  const cornerLift = profile.mouthSmile * 0.018;
  const isSmirker =
    fighterId === 'triggered_insaan' ||
    fighterId === 'bb_ki_vines' ||
    fighterId === 'carryminati';

  const defaultMouthGroup = new THREE.Group();
  const shockMouthGroup = new THREE.Group();
  const happyMouthGroup = new THREE.Group();
  const speakingMouthGroup = new THREE.Group();
  const speakingLowerJaw = new THREE.Group();
  shockMouthGroup.visible = false;
  happyMouthGroup.visible = false;
  speakingMouthGroup.visible = false;

  if (fighterId !== 'total_gaming') {
    if (profile.openGrin) {
      const cavity = new THREE.Mesh(
        new THREE.BoxGeometry(halfW * 1.68, 0.028, 0.022),
        new THREE.MeshBasicMaterial({ color: '#451218' })
      );
      cavity.position.set(0, mouthY - 0.004, mouthZ - 0.005);
      defaultMouthGroup.add(cavity);

      const teethGeo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(-halfW * 0.88, mouthY + 0.003 + cornerLift * 0.35, mouthZ - 0.004),
          new THREE.Vector3(0, mouthY - 0.001, mouthZ + 0.008),
          new THREE.Vector3(halfW * 0.88, mouthY + 0.003 + cornerLift * 0.35, mouthZ - 0.004),
        ],
        0.01,
        0.01,
        0.007,
        0.007,
        6,
        6
      );
      defaultMouthGroup.add(
        new THREE.Mesh(
          teethGeo,
          new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 })
        )
      );

      const smileBorderGeo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(-halfW, mouthY + cornerLift, mouthZ - 0.008),
          new THREE.Vector3(0, mouthY - 0.022, mouthZ + 0.006),
          new THREE.Vector3(halfW, mouthY + cornerLift, mouthZ - 0.008),
        ],
        0.006,
        0.006,
        0.007,
        0.007,
        8,
        6
      );
      defaultMouthGroup.add(new THREE.Mesh(smileBorderGeo, lipMat));
    } else if (isSmirker) {
      // Playful cartoon smirk (asymmetrical raised right corner)
      const smirkGeo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(-halfW * 0.78, mouthY - 0.004, mouthZ - 0.006),
          new THREE.Vector3(0, mouthY - 0.006, mouthZ + 0.007),
          new THREE.Vector3(halfW * 0.96, mouthY + cornerLift * 1.15, mouthZ - 0.008),
        ],
        0.0065,
        0.007,
        0.007,
        0.007,
        8,
        6
      );
      defaultMouthGroup.add(new THREE.Mesh(smirkGeo, lipMat));
    } else {
      const upperLipGeo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(-halfW, mouthY + cornerLift * 0.6, mouthZ - 0.008),
          new THREE.Vector3(0, mouthY + 0.004, mouthZ + 0.007),
          new THREE.Vector3(halfW, mouthY + cornerLift * 0.6, mouthZ - 0.008),
        ],
        0.006,
        0.006,
        0.007,
        0.007,
        8,
        6
      );
      defaultMouthGroup.add(new THREE.Mesh(upperLipGeo, lipMat));
    }

    // Shocked O-mouth
    const shockCavity = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 12, 10),
      new THREE.MeshBasicMaterial({ color: '#3b0d11' })
    );
    shockCavity.scale.set(0.95, 1.25, 0.55);
    shockCavity.position.set(0, mouthY - 0.006, mouthZ - 0.004);
    shockMouthGroup.add(shockCavity);
    const shockRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.023, 0.0065, 8, 16),
      lipMat
    );
    shockRim.scale.set(0.95, 1.22, 1);
    shockRim.position.set(0, mouthY - 0.006, mouthZ + 0.004);
    shockMouthGroup.add(shockRim);

    // Wide Victory Grin
    const winCavity = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2.05, 0.036, 0.024),
      new THREE.MeshBasicMaterial({ color: '#3f1215' })
    );
    winCavity.position.set(0, mouthY, mouthZ - 0.004);
    happyMouthGroup.add(winCavity);
    const winTeeth = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 1.9, 0.015, 0.022),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 })
    );
    winTeeth.position.set(0, mouthY + 0.008, mouthZ + 0.002);
    happyMouthGroup.add(winTeeth);

    // Animated Speaking Mouth
    const speakCavity = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 1.9, 0.036, 0.024),
      new THREE.MeshBasicMaterial({ color: '#3b0d11' })
    );
    speakCavity.position.set(0, mouthY - 0.004, mouthZ - 0.004);
    speakingMouthGroup.add(speakCavity);

    const speakUpperTeeth = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 1.7, 0.011, 0.018),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 })
    );
    speakUpperTeeth.position.set(0, mouthY + 0.01, mouthZ + 0.003);
    speakingMouthGroup.add(speakUpperTeeth);

    const speakTongue = new THREE.Mesh(
      new THREE.SphereGeometry(0.017, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.45 })
    );
    speakTongue.scale.set(1.25, 0.55, 0.7);
    speakTongue.position.set(0, mouthY - 0.015, mouthZ + 0.001);
    speakingLowerJaw.add(speakTongue);

    const speakLowerLipGeo = createTaperedHairLockGeometry(
      [
        new THREE.Vector3(-halfW * 0.9, mouthY - 0.004, mouthZ - 0.008),
        new THREE.Vector3(0, mouthY - 0.024, mouthZ + 0.007),
        new THREE.Vector3(halfW * 0.9, mouthY - 0.004, mouthZ - 0.008),
      ],
      0.007,
      0.007,
      0.008,
      0.008,
      8,
      6
    );
    speakingLowerJaw.add(new THREE.Mesh(speakLowerLipGeo, lipMat));
    speakingMouthGroup.add(speakingLowerJaw);
  }

  faceGroup.add(defaultMouthGroup, shockMouthGroup, happyMouthGroup, speakingMouthGroup);

  // Glasses: Joshu Ji (black-framed), Trigu (rectangular), Binod Ji (quirky retro)
  if (
    fighterId === 'sourav_joshi' ||
    fighterId === 'triggered_insaan' ||
    fighterId === 'slayy_duo'
  ) {
    const isRetro = fighterId === 'slayy_duo';
    const isRect = fighterId === 'triggered_insaan';
    const frameMat = new THREE.MeshStandardMaterial({
      color: isRetro ? '#f59e0b' : '#141418',
      roughness: 0.25,
      metalness: 0.35,
    });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: isRetro ? '#fef3c7' : '#e0f2fe',
      transparent: true,
      opacity: 0.22,
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
    });

    const lensW = isRetro ? 0.082 : isRect ? 0.082 : 0.078;
    const lensH = isRetro ? 0.066 : isRect ? 0.046 : 0.056;
    const frameZ = 0.214;

    [-eyeX, eyeX].forEach((lx) => {
      if (isRetro) {
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.042, 0.0085, 8, 20),
          frameMat
        );
        rim.position.set(lx, eyeY - 0.001, frameZ);
        faceGroup.add(rim);

        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.039, 18), lensMat);
        glass.position.set(lx, eyeY - 0.001, frameZ + 0.002);
        faceGroup.add(glass);
      } else {
        const outer = new THREE.Shape();
        const hw = lensW * 0.56;
        const hh = lensH * 0.56;
        outer.moveTo(-hw, hh);
        outer.lineTo(hw, hh);
        outer.lineTo(hw, -hh * 0.5);
        outer.quadraticCurveTo(hw, -hh, 0, -hh);
        outer.quadraticCurveTo(-hw, -hh, -hw, -hh * 0.5);
        outer.closePath();

        const hole = new THREE.Path();
        const ihw = lensW * 0.44;
        const ihh = lensH * 0.42;
        hole.moveTo(-ihw, ihh);
        hole.lineTo(ihw, ihh);
        hole.lineTo(ihw, -ihh * 0.45);
        hole.quadraticCurveTo(ihw, -ihh, 0, -ihh);
        hole.quadraticCurveTo(-ihw, -ihh, -ihw, -ihh * 0.45);
        hole.closePath();
        outer.holes.push(hole);

        const rimGeo = new THREE.ExtrudeGeometry(outer, {
          depth: 0.011,
          bevelEnabled: true,
          bevelThickness: 0.0025,
          bevelSize: 0.002,
          bevelSegments: 2,
        });
        rimGeo.computeVertexNormals();
        const rim = new THREE.Mesh(rimGeo, frameMat);
        rim.position.set(lx, eyeY - 0.002, frameZ);
        faceGroup.add(rim);

        const glass = new THREE.Mesh(new THREE.PlaneGeometry(lensW * 0.88, lensH * 0.84), lensMat);
        glass.position.set(lx, eyeY - 0.002, frameZ + 0.005);
        faceGroup.add(glass);
      }
    });

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.01, 0.014), frameMat);
    bridge.position.set(0, eyeY + 0.012, frameZ + 0.005);
    faceGroup.add(bridge);

    [-1, 1].forEach((side) => {
      const armGeo = createTaperedHairLockGeometry(
        [
          new THREE.Vector3(side * (eyeX + lensW * 0.52), eyeY + 0.012, frameZ + 0.002),
          new THREE.Vector3(side * 0.16, eyeY + 0.01, 0.105),
          new THREE.Vector3(side * 0.188, eyeY + 0.005, -0.01),
        ],
        0.006,
        0.004,
        0.006,
        0.005,
        6,
        6
      );
      faceGroup.add(new THREE.Mesh(armGeo, frameMat));
    });
  }

  // Sunglasses: Carry Ji (dark aviators) & Fukru (trendy pink/white sunglasses)
  const hasOpaqueEyewear =
    fighterId === 'carryminati' ||
    fighterId === 'geeky_tech' ||
    fighterId === 'total_gaming';

  if (fighterId === 'carryminati' || fighterId === 'geeky_tech') {
    const isCarry = fighterId === 'carryminati';
    const shadesMat = new THREE.MeshPhysicalMaterial({
      color: isCarry ? '#09090b' : '#18181b',
      roughness: 0.08,
      metalness: 0.78,
      clearcoat: 1.0,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: isCarry ? '#facc15' : '#f472b6',
      metalness: isCarry ? 0.85 : 0.45,
      roughness: 0.25,
    });
    [-eyeX, eyeX].forEach((lx) => {
      const lens = isCarry
        ? new THREE.Mesh(new THREE.CircleGeometry(0.052, 16), shadesMat)
        : new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.058, 0.018), shadesMat);
      if (isCarry) {
        lens.scale.set(1.05, 0.92, 1);
      }
      lens.position.set(lx, eyeY - (isCarry ? 0.006 : 0), 0.218);
      faceGroup.add(lens);

      const topRim = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.009, 0.022), rimMat);
      topRim.position.set(lx, eyeY + 0.032, 0.218);
      faceGroup.add(topRim);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.01, 0.02), rimMat);
    bridge.position.set(0, eyeY + 0.022, 0.22);
    faceGroup.add(bridge);
  }

  // Ajju (total_gaming): Glowing golden cyber-mask / visor under dark hood
  if (fighterId === 'total_gaming') {
    const goldMaskMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.38,
      metalness: 0.82,
      roughness: 0.2,
    });
    const visorGlowMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    const lowerPlateMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      metalness: 0.4,
      roughness: 0.4,
    });

    const visorShield = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.072, 0.04), goldMaskMat);
    visorShield.position.set(0, eyeY + 0.002, 0.21);
    faceGroup.add(visorShield);

    const visorStrip = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.022, 0.044), visorGlowMat);
    visorStrip.position.set(0, eyeY + 0.002, 0.214);
    faceGroup.add(visorStrip);

    const lowerMask = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.145, 6), lowerPlateMat);
    lowerMask.rotation.x = Math.PI;
    lowerMask.scale.set(1.1, 1, 0.65);
    lowerMask.position.set(0, -0.1, 0.175);
    faceGroup.add(lowerMask);
  }

  return {
    group: faceGroup,
    leftEye: eyeGroups[0],
    rightEye: eyeGroups[1],
    leftPupilGroup: pupilGroups[0],
    rightPupilGroup: pupilGroups[1],
    leftBrow: browMeshes[0],
    rightBrow: browMeshes[1],
    defaultMouthGroup,
    shockMouthGroup,
    happyMouthGroup,
    speakingMouthGroup,
    speakingLowerJaw,
    baseBrowAngle: profile.browAngle,
    baseEyeScale: profile.eyeScale,
    hasOpaqueEyewear,
  };
}

export function updateFighterExpression(
  exp: ExpressionRefs,
  action: ActionState,
  elapsed: number,
  lookX: number,
  lookY: number,
  isSpeaking: boolean
): void {
  const isShocked = action === 'hitstun' || action === 'grabbed' || action === 'knockdown';
  const isVictory = action === 'victory';
  const isSuper = action === 'super';
  const isAttacking =
    action === 'punch1' ||
    action === 'punch2' ||
    action === 'punch3' ||
    action === 'kick' ||
    action === 'sweep' ||
    action === 'grab';

  // Switch facial mouth state
  exp.shockMouthGroup.visible = isShocked;
  exp.happyMouthGroup.visible = !isShocked && (isVictory || isSuper);
  exp.speakingMouthGroup.visible = !isShocked && !isVictory && !isSuper && isSpeaking;
  exp.defaultMouthGroup.visible = !isShocked && !isVictory && !isSuper && !isSpeaking;

  if (exp.speakingMouthGroup.visible) {
    exp.speakingLowerJaw.position.y = Math.abs(Math.sin(elapsed * 18)) * -0.014;
  }

  // Natural blinking & opponent eye tracking
  if (!exp.hasOpaqueEyewear) {
    const blinkCycle = elapsed % 3.6;
    const blinkScale = blinkCycle > 3.48 ? 0.12 : 1.0;
    const eyeYScale = exp.baseEyeScale * (isShocked ? 1.16 : blinkScale);
    exp.leftEye.scale.set(exp.baseEyeScale, eyeYScale, exp.baseEyeScale);
    exp.rightEye.scale.set(exp.baseEyeScale, eyeYScale, exp.baseEyeScale);

    const px = THREE.MathUtils.clamp(lookX * 1.1, -0.008, 0.008);
    const py = THREE.MathUtils.clamp(lookY * 1.1, -0.005, 0.005);
    exp.leftPupilGroup.position.set(px, py, 0);
    exp.rightPupilGroup.position.set(px, py, 0);
  }

  // Expressive eyebrows
  const browTilt = isShocked
    ? 0.24
    : isAttacking || isSuper
      ? -0.26
      : isVictory
        ? 0.16
        : exp.baseBrowAngle;
  const browLift = isShocked ? 0.056 : isVictory ? 0.052 : 0.046;
  exp.leftBrow.rotation.z = browTilt * 0.85;
  exp.rightBrow.rotation.z = -browTilt * 0.85;
  exp.leftBrow.position.y = browLift;
  exp.rightBrow.position.y = browLift;
}
