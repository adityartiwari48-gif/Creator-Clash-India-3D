import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { ActionState, FighterId } from '../types/game';

export type FightingStyle =
  | 'tiger_kungfu'
  | 'taekwondo'
  | 'boxer'
  | 'muay_thai'
  | 'brawler';

export function getFighterFightingStyle(id: FighterId): FightingStyle {
  switch (id) {
    case 'triggered_insaan':
    case 'mythpat':
    case 'samay_chess':
      return 'tiger_kungfu';
    case 'sourav_joshi':
    case 'techno_gamerz':
    case 'dhruv_explainer':
    case 'slayy_duo':
      return 'taekwondo';
    case 'scout_sniper':
    case 'ashish_sketch':
    case 'mortal_clutch':
      return 'boxer';
    case 'gamerfleet':
    case 'bb_ki_vines':
    case 'geeky_tech':
      return 'muay_thai';
    case 'total_gaming':
    case 'carryminati':
    case 'round2_squad':
      return 'brawler';
  }
}

export const JOSHU_AVATURN_GLB_URL = 'https://files.catbox.moe/bj2fat.glb';
export const FLEETU_AVATURN_GLB_URL = 'https://files.catbox.moe/4xks1g.glb';
export const SCOUT_AVATURN_GLB_URL = 'https://files.catbox.moe/2zwy81.glb';
export const TRIGU_AVATURN_GLB_URL = 'https://files.catbox.moe/bq6ifw.glb';
export const UJJWAL_AVATURN_GLB_URL = 'https://files.catbox.moe/srng1h.glb';
export const AJJU_AVATURN_GLB_URL = 'https://files.catbox.moe/afgiui.glb';
export const MYTHU_AVATURN_GLB_URL = 'https://files.catbox.moe/o23c7f.glb';
export const CARRY_AVATURN_GLB_URL = 'https://files.catbox.moe/2r4hn8.glb';
export const BHUVANU_AVATURN_GLB_URL = 'https://files.catbox.moe/wp3axa.glb';
export const DHRUVU_AVATURN_GLB_URL = 'https://files.catbox.moe/v25ufp.glb';
export const ASHU_AVATURN_GLB_URL = 'https://files.catbox.moe/l1b5tt.glb';
export const ABHYU_AVATURN_GLB_URL = 'https://files.catbox.moe/qbw52p.glb';
export const SAMAYU_AVATURN_GLB_URL = 'https://files.catbox.moe/61iz38.glb';
export const FUKRU_AVATURN_GLB_URL = 'https://files.catbox.moe/q42ecz.glb';

const TARGET_MODEL_HEIGHT = 2.15;

const cachedGlbPromises = new Map<string, Promise<GLTF | null>>();
const loadedGlbCache = new Map<string, GLTF>();

const GLB_CACHE_NAME = 'creator-clash-glbs-v1';
let proxyDisabledUntil = 0;

function getGlbCandidateUrls(url: string): string[] {
  if (typeof window === 'undefined') return [url];
  try {
    const fileName = url.split('/').pop();
    if (fileName && /^[a-z0-9_-]+\.glb$/i.test(fileName)) {
      if (Date.now() < proxyDisabledUntil) {
        return [url];
      }
      // Try direct CDN URL first AND race the same-origin proxy in parallel.
      return [url, `/api/glb/${fileName}`];
    }
  } catch {
    // Fallback to direct URL
  }
  return [url];
}

function isValidGlbBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 28) return false;
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  const declaredLength = view.getUint32(8, true);
  return magic === 0x46546c67 && buffer.byteLength >= declaredLength;
}

function parseGlbBuffer(buffer: ArrayBuffer): Promise<GLTF | null> {
  const loader = new GLTFLoader();
  loader.setCrossOrigin('anonymous');
  return new Promise<GLTF | null>((resolve) => {
    loader.parse(
      buffer,
      '',
      (gltf) => resolve(gltf),
      () => resolve(null)
    );
  });
}

async function readCachedGlbBuffer(url: string): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await window.caches.open(GLB_CACHE_NAME);
    const match = await cache.match(url);
    if (!match) return null;
    const buffer = await match.arrayBuffer();
    if (!isValidGlbBuffer(buffer)) {
      await cache.delete(url);
      return null;
    }
    return buffer;
  } catch {
    return null;
  }
}

function writeCachedGlbBuffer(url: string, buffer: ArrayBuffer): void {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const copy = buffer.slice(0);
    void window.caches
      .open(GLB_CACHE_NAME)
      .then((cache) =>
        cache.put(
          url,
          new Response(copy, {
            headers: { 'Content-Type': 'model/gltf-binary' },
          })
        )
      )
      .catch(() => {
        // Ignore storage quota or private-browsing cache errors
      });
  } catch {
    // Ignore cache errors
  }
}

async function fetchValidGlbBuffer(
  targetUrl: string,
  externalSignal?: AbortSignal
): Promise<ArrayBuffer | null> {
  const isSameOrigin = targetUrl.startsWith('/');
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onExternalAbort = () => controller?.abort();
  if (externalSignal?.aborted) return null;
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const timeoutMs = isSameOrigin ? 5000 : 9000;
  const timeoutId =
    controller && typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;
  try {
    const response = await fetch(targetUrl, {
      mode: isSameOrigin ? 'same-origin' : 'cors',
      credentials: 'omit',
      cache: 'force-cache',
      signal: controller?.signal,
    });
    if (!response.ok) {
      if (isSameOrigin && response.status >= 500) {
        proxyDisabledUntil = Date.now() + 5 * 60 * 1000;
      }
      return null;
    }

    const buffer = await response.arrayBuffer();
    if (!isValidGlbBuffer(buffer)) return null;
    return buffer;
  } catch {
    if (isSameOrigin && !externalSignal?.aborted) {
      proxyDisabledUntil = Date.now() + 5 * 60 * 1000;
    }
    return null;
  } finally {
    if (timeoutId !== null) window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function raceGlbCandidates(candidates: string[]): Promise<ArrayBuffer | null> {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) {
    return fetchValidGlbBuffer(candidates[0]);
  }

  const controllers = candidates.map(() =>
    typeof AbortController !== 'undefined' ? new AbortController() : null
  );

  return new Promise<ArrayBuffer | null>((resolve) => {
    let settled = false;
    let remaining = candidates.length;

    candidates.forEach((candidate, idx) => {
      void fetchValidGlbBuffer(candidate, controllers[idx]?.signal).then((buf) => {
        if (settled) return;
        if (buf) {
          settled = true;
          controllers.forEach((c, cIdx) => {
            if (cIdx !== idx) c?.abort();
          });
          resolve(buf);
          return;
        }
        remaining -= 1;
        if (remaining <= 0) {
          settled = true;
          resolve(null);
        }
      });
    });
  });
}

async function fetchAndParseGlb(url: string): Promise<GLTF | null> {
  // 1. Instant hit from persistent browser Cache API (survives page reloads)
  const cachedBuf = await readCachedGlbBuffer(url);
  if (cachedBuf) {
    const cachedGltf = await parseGlbBuffer(cachedBuf);
    if (cachedGltf) return cachedGltf;
  }

  // 2. Race direct CDN and /api/glb/ proxy (auto-disabled if proxy returns 5xx/times out)
  const candidates = getGlbCandidateUrls(url);
  for (let round = 0; round < 2; round++) {
    const buf = await raceGlbCandidates(candidates);
    if (buf) {
      // Save copy BEFORE loader.parse (Three.js may inspect/detach buffers)
      writeCachedGlbBuffer(url, buf);
      const parsed = await parseGlbBuffer(buf);
      if (parsed) return parsed;
    }
    if (round < 1) {
      await new Promise((r) => setTimeout(r, 220));
    }
  }
  return null;
}

export function getLoadedAvaturnGlb(url: string): GLTF | null {
  return loadedGlbCache.get(url) ?? null;
}

export function preloadAvaturnGlb(url: string): Promise<GLTF | null> {
  const ready = loadedGlbCache.get(url);
  if (ready) return Promise.resolve(ready);

  const existing = cachedGlbPromises.get(url);
  if (existing) return existing;

  const promise = fetchAndParseGlb(url).then((gltf) => {
    if (gltf) {
      loadedGlbCache.set(url, gltf);
    } else {
      // Never permanently cache a failed fetch so characters can always recover to real 3D
      cachedGlbPromises.delete(url);
    }
    return gltf;
  });

  cachedGlbPromises.set(url, promise);
  return promise;
}

let bgGlbQueueRunning = false;

export function queuePreloadAvaturnGlbs(urls: string[]): void {
  if (bgGlbQueueRunning) return;
  const unique = Array.from(new Set(urls.filter((u) => !loadedGlbCache.has(u))));
  if (unique.length === 0) return;
  bgGlbQueueRunning = true;
  const runNext = () => {
    const batch = unique.splice(0, 2);
    if (batch.length === 0) {
      bgGlbQueueRunning = false;
      return;
    }
    void Promise.all(batch.map((u) => preloadAvaturnGlb(u))).finally(() => {
      if (unique.length > 0 && typeof window !== 'undefined') {
        window.setTimeout(runNext, 120);
      } else {
        bgGlbQueueRunning = false;
      }
    });
  };
  runNext();
}

export function preloadJoshuAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(JOSHU_AVATURN_GLB_URL);
}

export function preloadFleetuAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(FLEETU_AVATURN_GLB_URL);
}

export function preloadScoutAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(SCOUT_AVATURN_GLB_URL);
}

export function preloadTriguAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(TRIGU_AVATURN_GLB_URL);
}

export function preloadUjjwalAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(UJJWAL_AVATURN_GLB_URL);
}

export function preloadAjjuAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(AJJU_AVATURN_GLB_URL);
}

export function preloadMythuAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(MYTHU_AVATURN_GLB_URL);
}

export function preloadCarryAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(CARRY_AVATURN_GLB_URL);
}

export function preloadBhuvanuAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(BHUVANU_AVATURN_GLB_URL);
}

export function preloadDhruvuAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(DHRUVU_AVATURN_GLB_URL);
}

export function preloadAshuAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(ASHU_AVATURN_GLB_URL);
}

export function preloadAbhyuAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(ABHYU_AVATURN_GLB_URL);
}

export function preloadSamayuAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(SAMAYU_AVATURN_GLB_URL);
}

export function preloadFukruAvaturnGlb(): Promise<GLTF | null> {
  return preloadAvaturnGlb(FUKRU_AVATURN_GLB_URL);
}

const _euler = new THREE.Euler();
const _deltaQuat = new THREE.Quaternion();
const _targetQuat = new THREE.Quaternion();
const _vec3 = new THREE.Vector3();

const BONE_NAMES = [
  'Hips',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightShoulder',
  'RightArm',
  'RightForeArm',
  'RightHand',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
] as const;

const FINGER_BONES = [
  'LeftHandIndex1',
  'LeftHandIndex2',
  'LeftHandMiddle1',
  'LeftHandMiddle2',
  'LeftHandRing1',
  'LeftHandRing2',
  'LeftHandPinky1',
  'LeftHandPinky2',
  'RightHandIndex1',
  'RightHandIndex2',
  'RightHandMiddle1',
  'RightHandMiddle2',
  'RightHandRing1',
  'RightHandRing2',
  'RightHandPinky1',
  'RightHandPinky2',
] as const;

export interface AvaturnRigInstance {
  wrapper: THREE.Group;
  model: THREE.Object3D;
  materials: THREE.MeshStandardMaterial[];
  update: (
    action: ActionState,
    progress: number,
    speedRatio: number,
    elapsed: number,
    dt: number,
    rootRotY: number,
    bodyPivot: THREE.Group,
    isCrouching?: boolean,
    isAirborne?: boolean,
    grabElevation?: number,
    hitKind?: 'high' | 'mid' | 'low',
    victoryStyle?: number
  ) => void;
  dispose: () => void;
}

export function buildAvaturnRigInstance(
  gltf: GLTF,
  diamondTint?: string,
  fightingStyle: FightingStyle = 'taekwondo'
): AvaturnRigInstance {
  const wrapper = new THREE.Group();
  const model = SkeletonUtils.clone(gltf.scene);
  model.updateMatrixWorld(true);

  // Measure height in bind pose and normalize cleanly to 2.15 units with feet at y = 0
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawHeight = Math.max(0.1, rawBox.max.y - rawBox.min.y);
  const normScale = TARGET_MODEL_HEIGHT / rawHeight;
  model.scale.setScalar(normScale);
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const centerX = (scaledBox.min.x + scaledBox.max.x) * 0.5;
  const centerZ = (scaledBox.min.z + scaledBox.max.z) * 0.5;
  model.position.set(-centerX, -scaledBox.min.y, -centerZ);
  wrapper.add(model);

  const materials: THREE.MeshStandardMaterial[] = [];
  const clonedTextures = new Set<THREE.Texture>();

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      // SkinnedMesh animations (super flight, high kicks, knockdowns) must not frustum-cull
      mesh.frustumCulled = false;

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          const cloned = m.clone();
          if ((cloned as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const std = cloned as THREE.MeshStandardMaterial;
            if (diamondTint) {
              std.color.lerp(new THREE.Color(diamondTint), 0.35);
              std.metalness = Math.max(std.metalness, 0.45);
              std.roughness = Math.min(std.roughness, 0.25);
            }
            if (std.map) clonedTextures.add(std.map);
            materials.push(std);
          }
          return cloned;
        });
      } else if (mesh.material) {
        const cloned = mesh.material.clone();
        if ((cloned as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const std = cloned as THREE.MeshStandardMaterial;
          if (diamondTint) {
            std.color.lerp(new THREE.Color(diamondTint), 0.35);
            std.metalness = Math.max(std.metalness, 0.45);
            std.roughness = Math.min(std.roughness, 0.25);
          }
          if (std.map) clonedTextures.add(std.map);
          materials.push(std);
        }
        mesh.material = cloned;
      }
    }
  });

  const bones = new Map<string, THREE.Object3D>();
  const restQuats = new Map<string, THREE.Quaternion>();

  for (const name of [...BONE_NAMES, ...FINGER_BONES]) {
    const bone = model.getObjectByName(name);
    if (bone) {
      bones.set(name, bone);
      restQuats.set(name, bone.quaternion.clone());
    }
  }

  const hipsBone = bones.get('Hips');
  const restHipsPos = hipsBone ? hipsBone.position.clone() : new THREE.Vector3(0, 0.98, 0);

  // Keep AnimationMixer instance for clean disposal; drive combat & idle via procedural martial-arts rig
  const mixer = new THREE.AnimationMixer(model);

  const applyBoneFromRest = (
    name: string,
    rx: number,
    ry: number,
    rz: number,
    blend: number
  ) => {
    const bone = bones.get(name);
    const rest = restQuats.get(name);
    if (!bone || !rest) return;
    _euler.set(rx, ry, rz, 'XYZ');
    _deltaQuat.setFromEuler(_euler);
    _targetQuat.copy(rest).multiply(_deltaQuat);
    bone.quaternion.slerp(_targetQuat, blend);
  };

  const update = (
    action: ActionState,
    progress: number,
    speedRatio: number,
    elapsed: number,
    dt: number,
    rootRotY: number,
    bodyPivot: THREE.Group,
    isCrouching = false,
    isAirborne = false,
    grabElevation = 0.5,
    hitKind: 'high' | 'mid' | 'low' = 'mid',
    victoryStyle = 0
  ) => {
    void rootRotY;
    // Action-aware blending: tight athletic transitions, razor-sharp strike & impact snaps
    const blendRate =
      action === 'hitstun' || action === 'knockdown'
        ? 30
        : action === 'punch1' ||
            action === 'punch2' ||
            action === 'punch3' ||
            action === 'kick' ||
            action === 'sweep'
          ? 26
          : 14;
    const blend = Math.min(1, dt * blendRate);
    const isIdle = action === 'idle';
    wrapper.rotation.y = THREE.MathUtils.lerp(wrapper.rotation.y, 0, blend);

    // Procedural skeletal combat animations from clean rest pose
    // Asymmetric martial-arts snap curve: quick wind-up coil -> explosive strike -> brief impact hold -> crisp retract
    const snapCurve = (p: number): number => {
      const t = THREE.MathUtils.clamp(p, 0, 1);
      if (t < 0.14) return (t / 0.14) * -0.18;
      if (t < 0.28) {
        const k = (t - 0.14) / 0.14;
        return THREE.MathUtils.lerp(-0.18, 1.0, 1 - Math.pow(1 - k, 3));
      }
      if (t < 0.56) return 1.0 - (t - 0.28) * 0.14;
      const r = (t - 0.56) / 0.44;
      return 0.96 * (1 - r * r * (3 - 2 * r));
    };

    // Chambered martial-arts kick curve: knee lifts high -> shin whips straight out -> brief hold -> knee re-chambers
    const chamberCurve = (p: number): { chamber: number; extend: number } => {
      const t = THREE.MathUtils.clamp(p, 0, 1);
      if (t < 0.18) {
        const k = t / 0.18;
        return { chamber: k * k, extend: 0 };
      }
      if (t < 0.33) {
        const k = (t - 0.18) / 0.15;
        return { chamber: 1, extend: 1 - Math.pow(1 - k, 3) };
      }
      if (t < 0.62) {
        return { chamber: 1, extend: 1 };
      }
      if (t < 0.8) {
        const k = (t - 0.62) / 0.18;
        return { chamber: 1 - k * 0.28, extend: 1 - k };
      }
      const k = (t - 0.8) / 0.2;
      return { chamber: 0.72 * (1 - k), extend: 0 };
    };

    let bodyY = 0;
    let bodyRotX = 0;
    let hipsX = 0.04;
    let hipsY = -0.16;
    let hipsZ = 0;
    let spineX = 0.1;
    let spineY = -0.14;
    let headSnapX = 0;
    let headSnapY = 0;

    // Active martial-arts fighter guard defaults (tight high-guard hands protecting chin & ribs)
    let lArmX = 0.68;
    let lArmY = 0.28;
    let lArmZ = 0.72;
    let lForeZ = 1.58;

    let rArmX = 0.72;
    let rArmY = -0.28;
    let rArmZ = -0.74;
    let rForeZ = -1.62;

    let lUpLegX = 0.22;
    let lUpLegZ = 0.08;
    let lKneeX = -0.38;
    let rUpLegX = -0.16;
    let rUpLegZ = -0.08;
    let rKneeX = -0.28;

    let autoFlattenLeftFoot = true;
    let autoFlattenRightFoot = true;
    let lFootX = 0;
    let rFootX = 0;

    const pSnap = snapCurve(progress);
    const pPos = Math.max(0, pSnap);

    if (isIdle) {
      if (fightingStyle === 'tiger_kungfu') {
        // Low wide Kung-Fu tiger stance: deep front lunge, curved high front claw guard, tucked rear hand
        const b = Math.sin(elapsed * 3.6);
        const sway = Math.sin(elapsed * 1.9);
        bodyY = -0.22 + b * 0.025;
        hipsX = 0.14;
        hipsY = -0.34 + sway * 0.08;
        hipsZ = sway * 0.04;
        spineX = 0.16 + b * 0.025;
        spineY = -0.16 - sway * 0.04;
        lArmX = 0.42 + b * 0.05;
        lArmY = 0.38;
        lArmZ = 1.06 + sway * 0.05;
        lForeZ = 1.56 + b * 0.05;
        rArmX = 0.88 - b * 0.05;
        rArmY = -0.24;
        rArmZ = -0.44;
        rForeZ = -1.48;
        lUpLegX = 0.68 + b * 0.04;
        lUpLegZ = 0.16;
        lKneeX = -1.04 - b * 0.05;
        rUpLegX = -0.24 - b * 0.03;
        rUpLegZ = -0.16;
        rKneeX = -0.28;
      } else if (fightingStyle === 'boxer') {
        // Compact peek-a-boo boxing guard: head-bobbing weave, tight vertical forearms protecting chin & cheeks
        const bob = Math.sin(elapsed * 5.2);
        const weave = Math.sin(elapsed * 2.6);
        bodyY = -0.15 + Math.abs(bob) * 0.035;
        hipsX = 0.14;
        hipsY = -0.28 + weave * 0.12;
        hipsZ = weave * 0.055;
        spineX = 0.22 + bob * 0.04;
        spineY = -0.14 - weave * 0.08;
        headSnapX = 0.1;
        lArmX = 0.48 + bob * 0.05;
        lArmY = 0.36;
        lArmZ = 1.02;
        lForeZ = 1.88;
        rArmX = 0.5 - bob * 0.05;
        rArmY = -0.36;
        rArmZ = -1.0;
        rForeZ = -1.86;
        lUpLegX = 0.38 + Math.abs(bob) * 0.04;
        lUpLegZ = 0.12;
        lKneeX = -0.58;
        rUpLegX = -0.24;
        rUpLegZ = -0.12;
        rKneeX = -0.4;
      } else if (fightingStyle === 'muay_thai') {
        // Tall upright Muay Thai rhythm march: square shoulders, high flared elbows, front knee pulse
        const march = Math.sin(elapsed * 4.8);
        const pulse = Math.max(0, march);
        bodyY = -0.04 + pulse * 0.025;
        hipsX = 0.04;
        hipsY = -0.1 + Math.sin(elapsed * 2.4) * 0.05;
        spineX = 0.06;
        spineY = -0.06;
        lArmX = 0.44 + march * 0.05;
        lArmY = 0.22;
        lArmZ = 0.92;
        lForeZ = 1.18 + march * 0.08;
        rArmX = 0.52 - march * 0.05;
        rArmY = -0.26;
        rArmZ = -0.88;
        rForeZ = -1.56;
        lUpLegX = 0.2 + pulse * 0.18;
        lUpLegZ = 0.11;
        lKneeX = -0.28 - pulse * 0.24;
        rUpLegX = -0.1;
        rUpLegZ = -0.11;
        rKneeX = -0.2;
      } else if (fightingStyle === 'brawler') {
        // Heavy wide Desi akhada / street brawler stance: heavy planted legs, hunched shoulders, low coiled fists
        const b = Math.sin(elapsed * 3.8);
        const rock = Math.sin(elapsed * 1.9);
        bodyY = -0.12 + b * 0.025;
        hipsX = 0.12;
        hipsY = -0.22 + rock * 0.09;
        spineX = 0.18 + b * 0.03;
        spineY = -0.12 + rock * 0.06;
        lArmX = 0.78 + b * 0.05;
        lArmY = 0.22;
        lArmZ = 0.62;
        lForeZ = 1.32;
        rArmX = 0.86 - b * 0.05;
        rArmY = -0.22;
        rArmZ = -0.58;
        rForeZ = -1.42;
        lUpLegX = 0.34;
        lUpLegZ = 0.16;
        lKneeX = -0.5;
        rUpLegX = -0.2;
        rUpLegZ = -0.16;
        rKneeX = -0.36;
      } else {
        // Tall bouncy Taekwondo / kickboxer stance: proud chest, high chin, light rapid bounce, diagonal guard
        const b = Math.sin(elapsed * 5.8);
        const sway = Math.sin(elapsed * 2.9);
        bodyY = -0.01 + Math.abs(b) * 0.04;
        hipsX = 0.03;
        hipsY = -0.14 + sway * 0.06;
        hipsZ = sway * 0.025;
        spineX = 0.04 + b * 0.025;
        spineY = -0.1 - sway * 0.04;
        headSnapX = -0.04;
        lArmX = 0.72 + b * 0.07;
        lArmY = 0.28;
        lArmZ = 0.62;
        lForeZ = 1.38 + b * 0.08;
        rArmX = 0.78 - b * 0.07;
        rArmY = -0.26;
        rArmZ = -0.58;
        rForeZ = -1.36 - b * 0.08;
        lUpLegX = 0.22 + b * 0.04;
        lUpLegZ = 0.08;
        lKneeX = -0.32 - b * 0.05;
        rUpLegX = -0.16 - b * 0.04;
        rUpLegZ = -0.08;
        rKneeX = -0.22 + b * 0.04;
      }
    } else if (action === 'move') {
      // Style-matched footwork shuffle
      const amp = Math.max(0.55, Math.min(1.0, speedRatio));
      const freq = fightingStyle === 'taekwondo' ? 10.6 : fightingStyle === 'tiger_kungfu' ? 8.2 : 9.2;
      const stride = elapsed * (freq + amp * 2.4);
      const s = Math.sin(stride);
      const c = Math.cos(stride);

      const baseDrop =
        fightingStyle === 'tiger_kungfu'
          ? -0.24
          : fightingStyle === 'boxer'
            ? -0.17
            : fightingStyle === 'brawler'
              ? -0.14
              : fightingStyle === 'muay_thai'
                ? -0.06
                : -0.04;

      bodyY = baseDrop + Math.abs(s) * (fightingStyle === 'taekwondo' ? 0.06 : 0.038) * amp;
      hipsX = fightingStyle === 'boxer' || fightingStyle === 'tiger_kungfu' ? 0.14 : 0.08;
      hipsY = -0.1 - s * 0.1 * amp;
      hipsZ = s * 0.045 * amp;
      spineX = (fightingStyle === 'boxer' ? 0.18 : 0.1) * amp;
      spineY = -0.12 + s * 0.08 * amp;

      lUpLegX = s * 0.42 * amp + (fightingStyle === 'tiger_kungfu' ? 0.44 : 0.22);
      rUpLegX = -s * 0.42 * amp + (fightingStyle === 'tiger_kungfu' ? 0.18 : 0.14);
      lUpLegZ = fightingStyle === 'brawler' || fightingStyle === 'tiger_kungfu' ? 0.16 : 0.12;
      rUpLegZ = -lUpLegZ;
      lKneeX = -((fightingStyle === 'tiger_kungfu' ? 0.56 : 0.3) + Math.max(0, c) * 0.42 * amp);
      rKneeX = -((fightingStyle === 'tiger_kungfu' ? 0.48 : 0.3) + Math.max(0, -c) * 0.42 * amp);

      lArmX = fightingStyle === 'tiger_kungfu' || fightingStyle === 'muay_thai' ? 0.48 + c * 0.07 : 0.64 + c * 0.07 * amp;
      rArmX = fightingStyle === 'boxer' ? 0.52 - c * 0.07 : 0.74 - c * 0.07 * amp;
      lArmZ = fightingStyle === 'tiger_kungfu' ? 0.98 : fightingStyle === 'boxer' ? 1.0 : 0.72;
      rArmZ = fightingStyle === 'boxer' ? -1.0 : -0.7;
      lForeZ = fightingStyle === 'boxer' ? 1.86 : 1.56 + Math.max(0, -s) * 0.1 * amp;
      rForeZ = fightingStyle === 'boxer' ? -1.86 : -1.56 - Math.max(0, s) * 0.1 * amp;
    } else if (action === 'crouch') {
      // Deep grounded tiger/martial-arts low stance: front foot flat, back knee dropped low, crisp split guard
      const sway = Math.sin(elapsed * 3.8) * 0.03;
      bodyY = -0.45 + sway * 0.4;
      hipsX = 0.2;
      hipsY = -0.28 + sway;
      spineX = 0.24;
      spineY = -0.14;
      lUpLegX = 1.06;
      lUpLegZ = 0.14;
      lKneeX = -1.68;
      rUpLegX = 0.56;
      rUpLegZ = -0.14;
      rKneeX = -1.16;
      // High curved front hand + tight lower flank guard
      lArmX = 0.54;
      lArmY = 0.34;
      lArmZ = 0.92;
      lForeZ = 1.56 + sway;
      rArmX = 0.78;
      rArmY = -0.28;
      rArmZ = -0.66;
      rForeZ = -1.48;
    } else if (action === 'jump') {
      autoFlattenLeftFoot = false;
      autoFlattenRightFoot = false;
      bodyY = 0.04;
      hipsX = 0.08;
      spineX = 0.16;
      lUpLegX = 0.64;
      lKneeX = -1.04;
      rUpLegX = 0.32;
      rKneeX = -0.74;
      lFootX = -0.18;
      rFootX = -0.22;
      lArmX = 0.38;
      rArmX = 0.38;
      lArmZ = 0.84;
      rArmZ = -0.84;
      lForeZ = 1.18;
      rForeZ = -1.18;
    } else if (action === 'dash') {
      autoFlattenRightFoot = false;
      hipsX = 0.18;
      hipsY = -0.18;
      spineX = 0.38;
      bodyY = -0.12;
      lArmX = 0.92;
      rArmX = 0.92;
      lArmZ = -0.44;
      rArmZ = 0.44;
      lForeZ = 0.52;
      rForeZ = -0.52;
      lUpLegX = 0.52;
      rUpLegX = -0.56;
      lKneeX = -0.68;
      rKneeX = -0.26;
      rFootX = -0.24;
    } else if (action === 'punch1') {
      // Style-flavored lead jab (haymaker hook for brawler, whipping palm for tiger_kungfu, laser jab for boxer/tkd)
      const isBrawler = fightingStyle === 'brawler';
      const isKungFu = fightingStyle === 'tiger_kungfu';
      bodyY = (isKungFu ? -0.16 : -0.06) - pPos * 0.03;
      hipsX = (isBrawler ? 0.16 : 0.1) + 0.08 * pPos;
      hipsY = (isBrawler ? -0.44 : isKungFu ? -0.36 : -0.28) * pSnap - 0.12;
      spineY = (isBrawler ? -0.62 : -0.48) * pSnap;
      spineX = (isBrawler ? 0.26 : 0.18) * pPos;
      headSnapY = 0.2 * pPos;
      headSnapX = -0.06 * pPos;
      rArmX = THREE.MathUtils.lerp(0.72, isBrawler ? 0.06 : 0.18, pPos);
      rArmY = THREE.MathUtils.lerp(-0.28, isBrawler ? -0.38 : -0.08, pPos);
      rArmZ = THREE.MathUtils.lerp(-0.74, isBrawler ? -1.42 : -1.56, pPos);
      rForeZ = THREE.MathUtils.lerp(-1.62, isBrawler ? -0.62 : -0.05, pPos);
      lArmX = 0.54;
      lArmY = 0.36;
      lArmZ = 0.96;
      lForeZ = 1.78;
      lUpLegX = (isKungFu ? 0.52 : 0.38) * pPos + 0.18;
      lKneeX = -((isKungFu ? 0.72 : 0.54) * pPos + 0.3);
      rUpLegX = -0.28 * pPos - 0.14;
      rKneeX = -0.18;
    } else if (action === 'punch2') {
      // Heavy rear cross / wide brawler hook
      const isBrawler = fightingStyle === 'brawler';
      const isKungFu = fightingStyle === 'tiger_kungfu';
      bodyY = (isKungFu ? -0.17 : -0.07) - pPos * 0.04;
      hipsX = (isBrawler ? 0.18 : 0.12) + 0.1 * pPos;
      hipsY = (isBrawler ? 0.5 : 0.38) * pSnap;
      spineY = (isBrawler ? 0.66 : 0.54) * pSnap;
      spineX = (isBrawler ? 0.28 : 0.24) * pPos;
      headSnapY = -0.24 * pPos;
      headSnapX = -0.08 * pPos;
      lArmX = THREE.MathUtils.lerp(0.68, isBrawler ? 0.08 : 0.16, pPos);
      lArmY = THREE.MathUtils.lerp(0.28, isBrawler ? 0.38 : 0.06, pPos);
      lArmZ = THREE.MathUtils.lerp(0.72, isBrawler ? 1.4 : 1.56, pPos);
      lForeZ = THREE.MathUtils.lerp(1.58, isBrawler ? 0.58 : 0.04, pPos);
      rArmX = 0.56;
      rArmY = -0.34;
      rArmZ = -0.96;
      rForeZ = -1.78;
      rUpLegX = (isKungFu ? 0.54 : 0.42) * pPos + 0.16;
      rKneeX = -((isKungFu ? 0.72 : 0.58) * pPos + 0.28);
      lUpLegX = -0.24 * pPos - 0.1;
      lKneeX = -0.2;
    } else if (action === 'punch3') {
      if (isCrouching) {
        // Explosive rising uppercut from deep squat: dips low, drives straight up through hips & fist
        const dip = THREE.MathUtils.clamp(progress / 0.2, 0, 1);
        const riseRaw = THREE.MathUtils.clamp((progress - 0.18) / 0.26, 0, 1);
        const rise = 1 - Math.pow(1 - riseRaw, 3);
        const recover = THREE.MathUtils.clamp((progress - 0.68) / 0.32, 0, 1);
        const ext = rise * (1 - recover * recover);

        bodyY = THREE.MathUtils.lerp(-0.44 - dip * 0.1, 0.18, rise) * (1 - recover * 0.6);
        hipsX = THREE.MathUtils.lerp(0.26, -0.1, rise);
        hipsY = THREE.MathUtils.lerp(0.22, -0.44, rise) * (1 - recover * 0.6);
        spineY = -0.34 * ext;
        spineX = THREE.MathUtils.lerp(0.32, -0.24, rise) * (1 - recover * 0.6);
        headSnapX = -0.12 * ext;
        rArmX = THREE.MathUtils.lerp(0.98, -1.32, ext);
        rArmY = THREE.MathUtils.lerp(-0.22, -0.08, ext);
        rArmZ = THREE.MathUtils.lerp(-0.56, -0.46, ext);
        rForeZ = THREE.MathUtils.lerp(-1.62, -0.18, ext);
        lArmX = 0.62;
        lArmZ = 0.9;
        lForeZ = 1.72;
        lUpLegX = THREE.MathUtils.lerp(1.06, 0.22, rise);
        rUpLegX = THREE.MathUtils.lerp(0.96, 0.12, rise);
        lKneeX = THREE.MathUtils.lerp(-1.62, -0.32, rise);
        rKneeX = THREE.MathUtils.lerp(-1.46, -0.2, rise);
        if (rise > 0.65) {
          autoFlattenRightFoot = false;
          rFootX = -0.26 * (1 - recover);
        }
      } else {
        // Standing power uppercut with athletic hip coil and vertical drive
        bodyY = -0.12 * Math.max(0, 1 - progress * 5) + 0.16 * pPos;
        hipsX = 0.14 - 0.18 * pPos;
        hipsY = -0.34 * pSnap;
        spineY = -0.42 * pSnap;
        spineX = THREE.MathUtils.lerp(0.2, -0.18, pPos);
        headSnapX = -0.1 * pPos;
        rArmX = THREE.MathUtils.lerp(0.84, -1.04, pPos);
        rArmZ = THREE.MathUtils.lerp(-0.58, -0.68, pPos);
        rForeZ = THREE.MathUtils.lerp(-1.6, -0.32, pPos);
        lArmX = 0.64;
        lArmZ = 0.88;
        lForeZ = 1.72;
        lUpLegX = 0.36 * pPos + 0.14;
        lKneeX = -(0.54 * pPos + 0.22);
      }
    }

    if (isCrouching && (action === 'punch1' || action === 'punch2')) {
      bodyY = -0.4;
      hipsX = 0.22;
      spineX += 0.18;
      lUpLegX = 0.92;
      rUpLegX = 0.84;
      lKneeX = -1.42;
      rKneeX = -1.32;
    } else if (isAirborne && (action === 'punch1' || action === 'punch2' || action === 'punch3')) {
      autoFlattenLeftFoot = false;
      autoFlattenRightFoot = false;
      bodyY = 0.06;
      hipsX = 0.16;
      hipsY = -0.24 * pSnap;
      spineX = 0.38 * pPos + 0.1;
      spineY = -0.32 * pSnap;
      lUpLegX = 1.02;
      rUpLegX = 0.64;
      lKneeX = -1.48;
      rKneeX = -1.08;
      lFootX = -0.2;
      rFootX = -0.2;
      rArmX = THREE.MathUtils.lerp(0.65, 0.22, pPos);
      rArmZ = THREE.MathUtils.lerp(-0.62, -1.56, pPos);
      rForeZ = THREE.MathUtils.lerp(-1.42, -0.05, pPos);
      lArmX = 0.64;
      lArmZ = 0.9;
      lForeZ = 1.68;
    } else if (action === 'kick') {
      const { chamber, extend } = chamberCurve(progress);
      autoFlattenRightFoot = false;
      if (isAirborne) {
        // High flying martial-arts kick aimed straight along facing vector toward opponent
        autoFlattenLeftFoot = false;
        bodyY = 0.1 * chamber + 0.04;
        hipsX = -0.22 * extend;
        hipsY = 0;
        spineX = -0.58 * extend;
        spineY = -0.18 * chamber;
        rUpLegX = THREE.MathUtils.lerp(0.55, 1.38, chamber) + 0.58 * extend;
        rKneeX = THREE.MathUtils.lerp(-1.45, -0.02, extend) * chamber - 0.52 * (1 - chamber);
        rFootX = -0.32 * extend;
        lUpLegX = 1.2;
        lKneeX = -1.58;
        lFootX = -0.24;
        lArmX = 0.52;
        lArmZ = 0.98;
        lForeZ = 1.48;
        rArmX = 0.64;
        rArmZ = -0.78;
        rForeZ = -1.42;
      } else {
        // Style-tuned grounded kick aimed straight toward the opponent on the 2.5D plane
        const kickLift =
          fightingStyle === 'taekwondo'
            ? 2.34
            : fightingStyle === 'muay_thai'
              ? 2.18
              : fightingStyle === 'brawler'
                ? 1.9
                : 2.12;
        const leanBack = fightingStyle === 'taekwondo' ? -0.74 : fightingStyle === 'muay_thai' ? -0.46 : -0.58;
        bodyY = 0.1 * extend - 0.04 * chamber * (1 - extend);
        hipsX = -0.2 * extend;
        hipsY = 0;
        spineX = leanBack * extend;
        spineY = -0.2 * chamber;
        headSnapX = 0.2 * extend;
        headSnapY = 0.18 * chamber;
        rUpLegX = THREE.MathUtils.lerp(0.22, kickLift * 0.66, chamber) + kickLift * 0.34 * extend;
        rKneeX =
          chamber < 0.02
            ? -0.34
            : THREE.MathUtils.lerp(-1.68, -0.02, extend);
        rFootX = THREE.MathUtils.lerp(0.18, -0.32, extend);
        lUpLegX = -0.18 * extend + 0.14 * (1 - extend);
        lKneeX = -0.12 - 0.18 * (1 - extend);
        lArmX = fightingStyle === 'muay_thai' ? 0.38 : 0.56;
        lArmZ = 0.96;
        lForeZ = 1.56;
        rArmX = 0.64;
        rArmZ = fightingStyle === 'muay_thai' ? -1.06 : -0.72;
        rForeZ = -1.28;
      }
    } else if (action === 'sweep') {
      // Deep grounded floor sweep aimed straight across the mat into the opponent's legs
      const { chamber, extend } = chamberCurve(progress);
      const drop = Math.max(chamber * 0.85, extend);
      autoFlattenRightFoot = false;
      bodyY = -0.58 * drop;
      hipsX = 0.18 * drop;
      hipsY = 0;
      spineX = -0.3 * extend;
      spineY = -0.22 * drop;
      lUpLegX = 1.12 * drop + 0.18 * (1 - drop);
      lKneeX = -1.72 * drop - 0.32 * (1 - drop);
      rUpLegX = THREE.MathUtils.lerp(0.2, 1.68, extend);
      rKneeX = THREE.MathUtils.lerp(-0.4, -0.02, extend);
      rFootX = -0.25 * extend;
      // Wide low balance arms braced toward mat
      lArmX = 0.62;
      lArmZ = 1.12 * drop + 0.42;
      rArmX = 0.68;
      rArmZ = -1.04 * drop - 0.42;
      lForeZ = 0.92;
      rForeZ = -0.92;
    } else if (action === 'grab') {
      // Locked-arm wrestling whip: 0 = bent low slamming mat, 0.5 = chest lock, 1 = straight overhead lift
      const e = THREE.MathUtils.clamp(grabElevation, 0, 1);
      bodyY = THREE.MathUtils.lerp(-0.44, 0.04, e);
      hipsX = THREE.MathUtils.lerp(0.32, -0.08, e);
      hipsY = 0;
      spineX = THREE.MathUtils.lerp(0.56, -0.18, e);
      spineY = 0;
      lArmX = THREE.MathUtils.lerp(0.88, -1.05, e);
      rArmX = THREE.MathUtils.lerp(0.88, -1.05, e);
      lArmZ = THREE.MathUtils.lerp(1.18, 0.85, e);
      rArmZ = THREE.MathUtils.lerp(-1.18, -0.85, e);
      lForeZ = 0.08;
      rForeZ = -0.08;
      lUpLegX = THREE.MathUtils.lerp(0.82, 0.28, e);
      rUpLegX = THREE.MathUtils.lerp(0.62, 0.16, e);
      lUpLegZ = 0.24;
      rUpLegZ = -0.24;
      lKneeX = THREE.MathUtils.lerp(-1.24, -0.44, e);
      rKneeX = THREE.MathUtils.lerp(-0.96, -0.28, e);
    } else if (action === 'block') {
      // Style-specific guard block: double-forearm shell, curved palm frame, or elbow shield
      const isKungFu = fightingStyle === 'tiger_kungfu';
      const isMuay = fightingStyle === 'muay_thai';
      bodyY = isKungFu ? -0.22 : -0.14;
      hipsX = 0.16;
      hipsY = isMuay ? -0.12 : -0.28;
      spineX = 0.2;
      spineY = -0.1;
      headSnapX = 0.18;
      lArmX = isMuay ? 0.32 : isKungFu ? 0.48 : 0.42;
      lArmY = isKungFu ? 0.42 : 0.36;
      lArmZ = isMuay ? 1.28 : 1.18;
      lForeZ = isKungFu ? 1.62 : 1.9;
      rArmX = isMuay ? 0.34 : 0.44;
      rArmY = -0.36;
      rArmZ = isMuay ? -1.26 : -1.16;
      rForeZ = isKungFu ? -1.66 : -1.88;
      lUpLegX = isKungFu ? 0.52 : 0.34;
      rUpLegX = -0.28;
      lKneeX = isKungFu ? -0.78 : -0.52;
      rKneeX = -0.44;
    } else if (action === 'hitstun' || action === 'grabbed') {
      if (action === 'grabbed') {
        autoFlattenLeftFoot = false;
        autoFlattenRightFoot = false;
        hipsX = -0.08;
        hipsY = 0;
        spineX = -0.22;
        bodyRotX = 0;
        bodyY = 0;
        lArmX = 0.35;
        rArmX = 0.35;
        lArmZ = 1.38;
        rArmZ = -1.38;
        lForeZ = 0.08;
        rForeZ = -0.08;
        lUpLegX = 0.18;
        rUpLegX = -0.12;
        lKneeX = -0.3;
        rKneeX = -0.26;
      } else {
        // Sharp decaying directional hit stagger with real hip recoil & whiplash neck snap
        const decay = 1 - Math.pow(THREE.MathUtils.clamp(progress, 0, 1), 1.6);
        const recoil = Math.max(0.28, decay);
        if (hitKind === 'high') {
          hipsX = -0.22 * recoil;
          hipsY = -0.24 * recoil;
          spineX = -0.62 * recoil;
          spineY = -0.18 * recoil;
          headSnapX = -0.32 * recoil;
          bodyRotX = -0.22 * recoil;
          bodyY = 0.06 * recoil;
          lArmX = 0.25;
          rArmX = 0.25;
          lArmZ = -0.64;
          rArmZ = 0.64;
          lForeZ = 0.36;
          rForeZ = -0.36;
        } else if (hitKind === 'low') {
          hipsX = 0.26 * recoil;
          hipsY = 0.18 * recoil;
          spineX = 0.5 * recoil;
          spineY = 0.14 * recoil;
          headSnapX = 0.22 * recoil;
          bodyRotX = 0.08 * recoil;
          bodyY = -0.2 * recoil;
          lArmX = 0.72;
          rArmX = 0.72;
          lArmZ = 0.42;
          rArmZ = -0.42;
          lForeZ = 1.28;
          rForeZ = -1.28;
        } else {
          hipsX = -0.16 * recoil;
          hipsY = -0.2 * recoil;
          spineX = -0.44 * recoil;
          headSnapX = -0.2 * recoil;
          bodyRotX = -0.14 * recoil;
          bodyY = -0.06 * recoil;
          lArmX = 0.48;
          rArmX = 0.48;
          lArmZ = -0.48;
          rArmZ = 0.48;
          lForeZ = 0.44;
          rForeZ = -0.44;
        }
        lUpLegX = 0.26;
        rUpLegX = -0.3 * recoil - 0.1;
        lKneeX = -0.5;
        rKneeX = -0.38;
      }
    } else if (action === 'knockdown') {
      // Clean arcade knockdown: smooth backward arc in air, crisp bounce on mat, completely flat on back when down/KO'd
      autoFlattenLeftFoot = false;
      autoFlattenRightFoot = false;
      const t = THREE.MathUtils.clamp(progress, 0, 1);
      if (isAirborne) {
        // Arc smoothly backward toward horizontal without flipping upside-down head-first into the floor
        const arc = Math.min(1, t * 2.1);
        const eased = 1 - Math.pow(1 - arc, 2);
        bodyRotX = THREE.MathUtils.lerp(-0.56, -1.48, eased);
        bodyY = 0.16;
        hipsX = -0.06;
        hipsY = 0.08 * Math.sin(elapsed * 5.0);
        spineX = -0.14;
        spineY = 0.06;
        headSnapX = 0.14;
        lArmX = 0.24;
        rArmX = 0.18;
        lArmZ = -0.92;
        rArmZ = 0.92;
        lForeZ = 0.42;
        rForeZ = -0.42;
        lUpLegX = 0.56;
        rUpLegX = 0.34;
        lKneeX = -0.92;
        rKneeX = -0.58;
      } else if (t < 0.18) {
        // Fast mat slam flat onto back with a tight low bounce
        const k = t / 0.18;
        const slam = 1 - Math.pow(1 - k, 2);
        const bounce = Math.sin(k * Math.PI);
        bodyRotX = THREE.MathUtils.lerp(-1.12, -Math.PI / 2, slam) + bounce * 0.12;
        bodyY = 0.16 + bounce * 0.09;
        hipsX = 0;
        hipsY = 0.04;
        spineX = 0.04;
        spineY = 0.03;
        headSnapX = 0.14;
        lArmX = 0.26;
        rArmX = 0.2;
        lArmZ = -1.04;
        rArmZ = 1.04;
        lForeZ = 0.28;
        rForeZ = -0.28;
        lUpLegX = 0.38;
        rUpLegX = 0.16;
        lKneeX = -0.68;
        rKneeX = -0.28;
      } else {
        // Lie completely flat on the mat (stays flat for both downed recovery and full KO screen)
        const breath = Math.sin(elapsed * 3.4) * 0.015;
        bodyRotX = -Math.PI / 2;
        bodyY = 0.16;
        hipsX = 0;
        hipsY = 0.03;
        spineX = 0.02 + breath;
        spineY = 0.02;
        headSnapX = 0.14;
        lArmX = 0.18;
        rArmX = 0.14;
        lArmZ = -1.12;
        rArmZ = 1.12;
        lForeZ = 0.22;
        rForeZ = -0.24;
        lUpLegX = 0.24;
        rUpLegX = 0.05;
        lKneeX = -0.46;
        rKneeX = -0.12;
      }
      lFootX = -0.2;
      rFootX = -0.2;
    } else if (action === 'super') {
      autoFlattenLeftFoot = false;
      autoFlattenRightFoot = false;
      bodyY = Math.sin(elapsed * 7.5) * 0.12;
      bodyRotX = 0.22;
      hipsX = -0.06;
      hipsY = -0.18 * Math.cos(elapsed * 4.5);
      spineX = -0.16;
      spineY = -0.18 * Math.cos(elapsed * 4.5);
      rArmX = -0.46 + Math.sin(elapsed * 9) * 0.08;
      rArmZ = -1.16;
      rForeZ = -0.22;
      lArmX = 0.24 - Math.sin(elapsed * 9) * 0.1;
      lArmZ = -0.34;
      lForeZ = 0.54;
      lUpLegX = 0.28;
      lKneeX = -0.54;
      rUpLegX = 0.54;
      rKneeX = -0.92;
      lFootX = -0.2;
      rFootX = -0.2;
    } else if (action === 'victory') {
      const style = ((victoryStyle % 6) + 6) % 6;
      if (style === 0) {
        // Wide triumphant lunge with open raised victory arms
        const cheer = Math.sin(elapsed * 4.8);
        bodyY = -0.1 + Math.abs(cheer) * 0.04;
        hipsX = 0.08;
        hipsY = -0.18;
        spineX = -0.14;
        headSnapX = -0.08;
        lArmX = -0.82 + cheer * 0.08;
        rArmX = -0.82 - cheer * 0.08;
        lArmZ = 1.06;
        rArmZ = -1.06;
        lForeZ = 0.34;
        rForeZ = -0.34;
        lUpLegX = 0.52;
        lUpLegZ = 0.16;
        lKneeX = -0.86;
        rUpLegX = -0.24;
        rUpLegZ = -0.14;
        rKneeX = -0.24;
      } else if (style === 1) {
        // Confident arms-crossed hero nod
        bodyY = Math.sin(elapsed * 2.8) * 0.02;
        hipsY = -0.16;
        spineX = -0.06 + Math.sin(elapsed * 3.6) * 0.04;
        spineY = -0.14;
        lArmX = 0.62;
        rArmX = 0.66;
        lArmZ = 0.72;
        rArmZ = -0.72;
        lForeZ = 1.62;
        rForeZ = -1.62;
      } else if (style === 2) {
        // One-arm sky salute / crowd hype
        bodyY = Math.abs(Math.sin(elapsed * 4.2)) * 0.06;
        hipsY = 0.16;
        spineX = -0.12;
        spineY = 0.18;
        rArmX = -1.08 + Math.sin(elapsed * 6.5) * 0.08;
        rArmZ = -0.42;
        rForeZ = -0.12;
        lArmX = 0.74;
        lArmZ = 0.62;
        lForeZ = 1.48;
      } else if (style === 3) {
        // Wide power flex pose
        bodyY = -0.04 + Math.sin(elapsed * 3.4) * 0.03;
        hipsY = -0.12;
        spineX = -0.14;
        lArmX = 0.18;
        rArmX = 0.18;
        lArmZ = 1.24;
        rArmZ = -1.24;
        lForeZ = 1.56 + Math.sin(elapsed * 6) * 0.08;
        rForeZ = -1.56 - Math.sin(elapsed * 6) * 0.08;
        lUpLegX = 0.22;
        rUpLegX = -0.16;
        lUpLegZ = 0.16;
        rUpLegZ = -0.16;
      } else if (style === 4) {
        // Desi Bhangra Dance: alternating shoulder hop & high arms wave
        const beat = Math.sin(elapsed * 8.4);
        const hop = Math.abs(Math.sin(elapsed * 8.4));
        bodyY = hop * 0.15;
        hipsY = beat * 0.18;
        spineX = -0.06;
        spineY = beat * 0.2;
        lArmX = -0.92 + beat * 0.28;
        rArmX = -0.92 - beat * 0.28;
        lArmZ = 0.58 + beat * 0.18;
        rArmZ = -0.58 + beat * 0.18;
        lForeZ = 0.85 - beat * 0.24;
        rForeZ = -0.85 - beat * 0.24;
        lUpLegX = Math.max(0, beat) * 0.28;
        rUpLegX = Math.max(0, -beat) * 0.28;
        lKneeX = -Math.max(0, beat) * 0.45;
        rKneeX = -Math.max(0, -beat) * 0.45;
      } else {
        // Mic Drop Bounce: lift arm high, drop sharply, groove swagger nod
        const cycle = (elapsed * 1.1) % 1;
        const drop = cycle > 0.45 ? Math.min(1, (cycle - 0.45) / 0.16) : 0;
        bodyY = Math.abs(Math.sin(elapsed * 4.5)) * 0.05;
        hipsY = Math.sin(elapsed * 2.2) * 0.14;
        spineX = -0.05 + drop * 0.12;
        spineY = Math.sin(elapsed * 2.2) * 0.18;
        rArmX = THREE.MathUtils.lerp(-0.98, 0.32, drop);
        rArmZ = THREE.MathUtils.lerp(-0.35, -0.18, drop);
        rForeZ = THREE.MathUtils.lerp(-0.38, -0.08, drop);
        lArmX = 0.65;
        lArmZ = 0.52;
        lForeZ = 1.25;
        lUpLegX = 0.14;
        rUpLegX = -0.1;
      }
    }

    // Keep planted feet flat on the arena mat by counter-rotating ankle pitch against hip/thigh/knee chain
    if (autoFlattenLeftFoot) {
      lFootX = THREE.MathUtils.clamp(-(hipsX + lUpLegX + lKneeX), -0.52, 0.72);
    }
    if (autoFlattenRightFoot) {
      rFootX = THREE.MathUtils.clamp(-(hipsX + rUpLegX + rKneeX), -0.52, 0.72);
    }

    if (hipsBone) {
      hipsBone.position.lerp(
        _vec3.set(restHipsPos.x, restHipsPos.y, restHipsPos.z),
        blend
      );
    }

    applyBoneFromRest('Hips', hipsX, hipsY, hipsZ, blend);
    applyBoneFromRest('Spine', spineX * 0.45, spineY * 0.45, 0, blend);
    applyBoneFromRest('Spine1', spineX * 0.3, spineY * 0.3, 0, blend);
    applyBoneFromRest('Spine2', spineX * 0.25, spineY * 0.25, 0, blend);
    applyBoneFromRest(
      'Neck',
      -spineX * 0.35 + headSnapX * 0.45,
      -spineY * 0.3 + headSnapY * 0.45,
      0,
      blend
    );
    applyBoneFromRest(
      'Head',
      -spineX * 0.25 + headSnapX * 0.55,
      -spineY * 0.2 + headSnapY * 0.55,
      0,
      blend
    );

    applyBoneFromRest('LeftArm', lArmX, lArmY, lArmZ, blend);
    applyBoneFromRest('LeftForeArm', 0, 0, lForeZ, blend);
    applyBoneFromRest('LeftHand', 0, 0, 0.08, blend);

    applyBoneFromRest('RightArm', rArmX, rArmY, rArmZ, blend);
    applyBoneFromRest('RightForeArm', 0, 0, rForeZ, blend);
    applyBoneFromRest('RightHand', 0, 0, -0.08, blend);

    applyBoneFromRest('LeftUpLeg', lUpLegX, 0, lUpLegZ, blend);
    applyBoneFromRest('LeftLeg', lKneeX, 0, 0, blend);
    applyBoneFromRest('LeftFoot', lFootX, 0, 0, blend);

    applyBoneFromRest('RightUpLeg', rUpLegX, 0, rUpLegZ, blend);
    applyBoneFromRest('RightLeg', rKneeX, 0, 0, blend);
    applyBoneFromRest('RightFoot', rFootX, 0, 0, blend);

    for (const fName of FINGER_BONES) {
      applyBoneFromRest(fName, 1.05, 0, 0, blend);
    }

    bodyPivot.position.y = THREE.MathUtils.lerp(bodyPivot.position.y, bodyY, blend);
    bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, bodyRotX, blend);
  };

  const dispose = () => {
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    model.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    clonedTextures.clear();
    bones.clear();
    restQuats.clear();
  };

  return {
    wrapper,
    model,
    materials,
    update,
    dispose,
  };
}

