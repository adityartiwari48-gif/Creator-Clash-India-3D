import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { ActionState } from '../types/game';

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
  diamondTint?: string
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

  // Setup AnimationMixer with built-in IdleV4.2(maya_head) clip
  const mixer = new THREE.AnimationMixer(model);
  const anims = gltf.animations ?? [];
  const idleClip =
    THREE.AnimationClip.findByName(anims, 'IdleV4.2(maya_head)') ||
    anims.find((c) => c.name.toLowerCase().includes('idle')) ||
    anims[0];

  let idleAction: THREE.AnimationAction | null = null;
  if (idleClip) {
    idleAction = mixer.clipAction(idleClip);
    idleAction.setLoop(THREE.LoopRepeat, Infinity);
    idleAction.play();
  }

  let idleWeight = 1;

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

  const applyAdditiveOnIdle = (
    name: string,
    rx: number,
    ry: number,
    rz: number,
    strength = 1
  ) => {
    const bone = bones.get(name);
    if (!bone) return;
    _euler.set(rx * strength, ry * strength, rz * strength, 'XYZ');
    _deltaQuat.setFromEuler(_euler);
    bone.quaternion.multiply(_deltaQuat);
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
    // Action-aware blending: silky transitions between stances, snappy attack & hit reactions
    const blendRate =
      action === 'hitstun' || action === 'knockdown'
        ? 25
        : action === 'punch1' ||
            action === 'punch2' ||
            action === 'punch3' ||
            action === 'kick' ||
            action === 'sweep'
          ? 21
          : 12;
    const blend = Math.min(1, dt * blendRate);
    const isIdle = action === 'idle';
    idleWeight = isIdle
      ? Math.min(1, idleWeight + dt * 6.5)
      : Math.max(0, idleWeight - dt * 10);

    // Advance built-in IdleV4.2(maya_head) when idling or blending in/out
    if (idleAction && (isIdle || idleWeight > 0.02)) {
      idleAction.setEffectiveWeight(1);
      mixer.update(dt);
    }

    // In IdleV4.2(maya_head), Hips tilts ~-0.55 rad around Y; keep facing opponent cleanly on P2 side
    const targetWrapperYaw = isIdle && idleAction && rootRotY < -0.15 ? 0.42 : 0;
    wrapper.rotation.y = THREE.MathUtils.lerp(wrapper.rotation.y, targetWrapperYaw, blend);

    if (isIdle && idleAction) {
      // Keep IdleV4.2 breathing/head motion while lifting arms into an active fighting guard
      const guardBob = Math.cos(elapsed * 4.8) * 0.06;
      const b = Math.sin(elapsed * 4.8) * 0.04;

      applyAdditiveOnIdle('LeftArm', -0.44 + guardBob, 0.28, 0.64 + b);
      applyAdditiveOnIdle('LeftForeArm', 0.06, 0.12, 1.32 + b * 0.8);
      applyAdditiveOnIdle('RightArm', -0.48 - guardBob, -0.28, -0.68 - b);
      applyAdditiveOnIdle('RightForeArm', 0.06, -0.12, -1.38 - b * 0.8);

      // Slight combat knee bend + curled fighting fists
      applyAdditiveOnIdle('LeftUpLeg', 0.12, 0, 0.04);
      applyAdditiveOnIdle('LeftLeg', -0.16, 0, 0);
      applyAdditiveOnIdle('RightUpLeg', -0.06, 0, -0.04);
      applyAdditiveOnIdle('RightLeg', -0.12, 0, 0);

      for (const fName of FINGER_BONES) {
        applyAdditiveOnIdle(fName, 0.85, 0, 0);
      }

      bodyPivot.position.y = THREE.MathUtils.lerp(bodyPivot.position.y, 0, blend);
      bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, 0, blend);
      return;
    }

    // Procedural skeletal combat animations from clean rest pose
    let bodyY = 0;
    let bodyRotX = 0;
    let spineX = 0.08;
    let spineY = -0.12;

    // Active fighter guard defaults (arms bent & raised)
    let lArmX = 0.72;
    let lArmY = 0.24;
    let lArmZ = 0.66;
    let lForeZ = 1.44;

    let rArmX = 0.72;
    let rArmY = -0.24;
    let rArmZ = -0.68;
    let rForeZ = -1.48;

    let lUpLegX = 0.18;
    let lUpLegZ = 0.06;
    let lKneeX = -0.34;
    let rUpLegX = -0.14;
    let rUpLegZ = -0.06;
    let rKneeX = -0.26;

    const pSin = Math.sin(progress * Math.PI);

    if (isIdle) {
      // Procedural fighting-guard idle stance for models without embedded animation clips (e.g. Fleetu)
      const b = Math.sin(elapsed * 4.8);
      const guardBob = Math.cos(elapsed * 4.8);
      bodyY = -0.04 + b * 0.032;
      spineX = 0.1 + b * 0.03;
      spineY = -0.18 + Math.sin(elapsed * 2.4) * 0.06;

      lArmX = 0.72 + guardBob * 0.08;
      lArmY = 0.24;
      lArmZ = 0.68 + b * 0.05;
      lForeZ = 1.48 + b * 0.06;

      rArmX = 0.72 - guardBob * 0.08;
      rArmY = -0.24;
      rArmZ = -0.7 - b * 0.05;
      rForeZ = -1.52 - b * 0.06;

      lUpLegX = 0.22 + b * 0.04;
      lUpLegZ = 0.06;
      lKneeX = -0.38 - b * 0.05;
      rUpLegX = -0.16 - b * 0.04;
      rUpLegZ = -0.06;
      rKneeX = -0.28 + b * 0.05;
    } else if (action === 'move') {
      // Wide-stance arcade boxer shuffle: upright guard, flared knees, crisp alternating steps
      const amp = Math.max(0.55, Math.min(1.0, speedRatio));
      const stride = elapsed * (9.2 + amp * 2.4);
      const s = Math.sin(stride);
      const c = Math.cos(stride);

      bodyY = -0.11 + Math.abs(s) * 0.045 * amp;
      spineX = 0.08 * amp;
      spineY = -0.18 - s * 0.12 * amp;

      lUpLegX = s * 0.44 * amp + 0.2;
      rUpLegX = -s * 0.44 * amp + 0.12;
      lUpLegZ = 0.13;
      rUpLegZ = -0.13;
      // Springy bent knees with clean step lift during pass-through
      lKneeX = -(0.28 + Math.max(0, c) * 0.42 * amp);
      rKneeX = -(0.28 + Math.max(0, -c) * 0.42 * amp);

      // Keep fighting guard raised near chest/chin with tight rhythmic bounce
      lArmX = 0.72 + Math.cos(stride) * 0.08 * amp;
      rArmX = 0.72 - Math.cos(stride) * 0.08 * amp;
      lArmZ = 0.68;
      rArmZ = -0.7;
      lForeZ = 1.48 + Math.max(0, -s) * 0.12 * amp;
      rForeZ = -1.52 - Math.max(0, s) * 0.12 * amp;
    } else if (action === 'crouch') {
      // Deep grounded one-knee fighting crouch matching video (front foot planted, back knee low)
      bodyY = -0.42;
      spineX = 0.28;
      lUpLegX = 1.02;
      lKneeX = -1.62;
      rUpLegX = 0.62;
      rKneeX = -1.18;
      lArmX = 0.72;
      rArmX = 0.72;
      lArmZ = 0.72;
      rArmZ = -0.72;
      lForeZ = 1.54;
      rForeZ = -1.54;
    } else if (action === 'jump') {
      bodyY = 0.04;
      spineX = 0.16;
      lUpLegX = 0.58;
      lKneeX = -0.98;
      rUpLegX = 0.34;
      rKneeX = -0.7;
      lArmX = 0.35;
      rArmX = 0.35;
      lArmZ = 0.78;
      rArmZ = -0.78;
      lForeZ = 1.05;
      rForeZ = -1.05;
    } else if (action === 'dash') {
      spineX = 0.42;
      bodyY = -0.08;
      lArmX = 0.95;
      rArmX = 0.95;
      lArmZ = -0.45;
      rArmZ = 0.45;
      lForeZ = 0.48;
      rForeZ = -0.48;
      lUpLegX = 0.44;
      rUpLegX = -0.52;
      lKneeX = -0.62;
      rKneeX = -0.34;
    } else if (action === 'punch1') {
      spineY = -0.52 * pSin;
      spineX = 0.22 * pSin;
      rArmX = THREE.MathUtils.lerp(0.72, 0.22, pSin);
      rArmZ = THREE.MathUtils.lerp(-0.68, -1.48, pSin);
      rForeZ = THREE.MathUtils.lerp(-1.48, -0.08, pSin);
      lArmX = 0.74;
      lArmZ = 0.76;
      lForeZ = 1.56;
      lUpLegX = 0.34 * pSin + 0.12;
      lKneeX = -(0.52 * pSin + 0.25);
    } else if (action === 'punch2') {
      spineY = 0.56 * pSin;
      spineX = 0.26 * pSin;
      lArmX = THREE.MathUtils.lerp(0.72, 0.22, pSin);
      lArmZ = THREE.MathUtils.lerp(0.68, 1.48, pSin);
      lForeZ = THREE.MathUtils.lerp(1.48, 0.08, pSin);
      rArmX = 0.74;
      rArmZ = -0.76;
      rForeZ = -1.56;
      rUpLegX = 0.36 * pSin + 0.12;
      rKneeX = -(0.56 * pSin + 0.25);
    } else if (action === 'punch3') {
      if (isCrouching) {
        // Deep crouch knee-drop windup exploding into a high vertical rising uppercut!
        const rise = THREE.MathUtils.clamp((progress - 0.18) / 0.45, 0, 1);
        const launch = Math.sin(rise * Math.PI);
        bodyY = THREE.MathUtils.lerp(-0.5, 0.16, rise);
        spineY = -0.52 * Math.sin(progress * Math.PI);
        spineX = THREE.MathUtils.lerp(0.36, -0.22, rise);
        rArmX = THREE.MathUtils.lerp(0.92, -1.24, launch);
        rArmZ = THREE.MathUtils.lerp(-0.52, -0.56, launch);
        rForeZ = THREE.MathUtils.lerp(-1.58, -0.2, launch);
        lArmX = 0.74;
        lArmZ = 0.76;
        lForeZ = 1.54;
        lUpLegX = THREE.MathUtils.lerp(1.02, 0.24, rise);
        rUpLegX = THREE.MathUtils.lerp(0.92, 0.14, rise);
        lKneeX = THREE.MathUtils.lerp(-1.58, -0.4, rise);
        rKneeX = THREE.MathUtils.lerp(-1.42, -0.26, rise);
      } else {
        bodyY = 0.2 * pSin;
        spineY = -0.46 * pSin;
        spineX = 0.12 * pSin;
        rArmX = THREE.MathUtils.lerp(0.78, -0.46, pSin);
        rArmZ = THREE.MathUtils.lerp(-0.6, -1.32, pSin);
        rForeZ = THREE.MathUtils.lerp(-1.5, -0.75, pSin);
        lArmX = 0.78;
        lArmZ = 0.65;
        lForeZ = 1.58;
        lUpLegX = 0.38 * pSin;
        lKneeX = -(0.62 * pSin + 0.22);
      }
    }
    if (isCrouching && (action === 'punch1' || action === 'punch2')) {
      bodyY = -0.38;
      spineX += 0.24;
      lUpLegX = 0.86;
      rUpLegX = 0.82;
      lKneeX = -1.34;
      rKneeX = -1.3;
    } else if (isAirborne && (action === 'punch1' || action === 'punch2' || action === 'punch3')) {
      // Mid-air diving punch with tight tucked knees and snapped forward fist
      bodyY = 0.08;
      spineX = 0.44 * pSin + 0.12;
      spineY = -0.38 * pSin;
      lUpLegX = 0.96;
      rUpLegX = 0.64;
      lKneeX = -1.42;
      rKneeX = -1.08;
      rArmX = THREE.MathUtils.lerp(0.65, 0.26, pSin);
      rArmZ = THREE.MathUtils.lerp(-0.62, -1.56, pSin);
      rForeZ = THREE.MathUtils.lerp(-1.42, -0.05, pSin);
      lArmX = 0.74;
      lArmZ = 0.86;
      lForeZ = 1.48;
    } else if (action === 'kick') {
      if (isAirborne) {
        // High flying arcade side kick matching video: leaning back horizontally with straight lead leg & tucked rear knee
        bodyY = 0.12 * pSin + 0.04;
        spineX = -0.72 * pSin;
        spineY = -0.48 * pSin;
        rUpLegX = THREE.MathUtils.lerp(0.48, 1.92, pSin);
        rKneeX = THREE.MathUtils.lerp(-0.72, -0.02, pSin);
        lUpLegX = 1.16;
        lKneeX = -1.56;
        lArmX = 0.56;
        lArmZ = 0.96;
        rArmX = 0.64;
        rArmZ = -0.74;
        lForeZ = 1.32;
        rForeZ = -1.2;
      } else {
        // Crisp high straight lean-back arcade side kick
        bodyY = 0.12 * pSin;
        spineX = -0.68 * pSin;
        spineY = -0.58 * pSin;
        rUpLegX = THREE.MathUtils.lerp(0.2, 2.16, pSin);
        rKneeX = THREE.MathUtils.lerp(-0.42, -0.02, pSin);
        lUpLegX = -0.18 * pSin;
        lKneeX = -0.14;
        lArmX = 0.62;
        lArmZ = 0.9;
        lForeZ = 1.44;
        rArmX = 0.68;
        rArmZ = -0.66;
        rForeZ = -1.16;
      }
    } else if (action === 'sweep') {
      // Deep grounded kneel with straight horizontal lead-leg floor sweep matching video 0:03
      bodyY = -0.58 * pSin;
      spineX = -0.36 * pSin;
      spineY = -0.74 * pSin;
      lUpLegX = 1.08 * pSin;
      lKneeX = -1.66 * pSin;
      rUpLegX = 1.72 * pSin;
      rKneeX = -0.02;
      lArmX = 0.58;
      lArmZ = 1.02 * pSin + 0.22;
      rArmX = 0.64;
      rArmZ = -0.94 * pSin - 0.22;
      lForeZ = 1.02;
      rForeZ = -1.02;
    } else if (action === 'grab') {
      // Exact locked-arm wrestling whip: 0 = bent low slamming mat, 0.5 = chest lock, 1 = straight overhead lift
      const e = THREE.MathUtils.clamp(grabElevation, 0, 1);
      bodyY = THREE.MathUtils.lerp(-0.42, 0.04, e);
      spineX = THREE.MathUtils.lerp(0.72, -0.18, e);
      spineY = 0;
      lArmX = THREE.MathUtils.lerp(0.88, -1.05, e);
      rArmX = THREE.MathUtils.lerp(0.88, -1.05, e);
      lArmZ = THREE.MathUtils.lerp(1.18, 0.85, e);
      rArmZ = THREE.MathUtils.lerp(-1.18, -0.85, e);
      lForeZ = 0.08;
      rForeZ = -0.08;
      lUpLegX = THREE.MathUtils.lerp(0.78, 0.28, e);
      rUpLegX = THREE.MathUtils.lerp(0.58, 0.16, e);
      lUpLegZ = 0.24;
      rUpLegZ = -0.24;
      lKneeX = THREE.MathUtils.lerp(-1.18, -0.44, e);
      rKneeX = THREE.MathUtils.lerp(-0.92, -0.28, e);
    } else if (action === 'block') {
      bodyY = -0.12;
      spineX = 0.16;
      lArmX = 0.52;
      rArmX = 0.52;
      lArmZ = 1.04;
      rArmZ = -1.04;
      lForeZ = 1.72;
      rForeZ = -1.72;
      lUpLegX = 0.3;
      rUpLegX = -0.24;
      lKneeX = -0.48;
      rKneeX = -0.44;
    } else if (action === 'hitstun' || action === 'grabbed') {
      if (action === 'grabbed') {
        // Outstretched arms meeting attacker's hands during Great Patki! whip slam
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
        // Directional hit recoil: high uppercut snaps torso/head back, low hit hunches forward, mid pushes back
        if (hitKind === 'high') {
          spineX = -0.68;
          spineY = -0.18;
          bodyRotX = -0.22;
          bodyY = 0.06;
          lArmX = 0.25;
          rArmX = 0.25;
          lArmZ = -0.62;
          rArmZ = 0.62;
          lForeZ = 0.36;
          rForeZ = -0.36;
        } else if (hitKind === 'low') {
          spineX = 0.52;
          spineY = 0.14;
          bodyRotX = 0.08;
          bodyY = -0.18;
          lArmX = 0.68;
          rArmX = 0.68;
          lArmZ = 0.42;
          rArmZ = -0.42;
          lForeZ = 1.25;
          rForeZ = -1.25;
        } else {
          spineX = -0.44;
          bodyRotX = -0.14;
          bodyY = -0.05;
          lArmX = 0.48;
          rArmX = 0.48;
          lArmZ = -0.45;
          rArmZ = 0.45;
          lForeZ = 0.42;
          rForeZ = -0.42;
        }
        lUpLegX = 0.22;
        rUpLegX = -0.28;
        lKneeX = -0.48;
        rKneeX = -0.38;
      }
    } else if (action === 'knockdown') {
      bodyY = 0.24;
      bodyRotX = -Math.PI / 2 + 0.14;
      spineX = 0;
      spineY = 0;
      lArmX = 0.96;
      rArmX = 0.96;
      lArmZ = -0.22;
      rArmZ = 0.22;
      lForeZ = 0.28;
      rForeZ = -0.28;
      lUpLegX = 0.12;
      rUpLegX = -0.1;
      lKneeX = -0.22;
      rKneeX = -0.34;
    } else if (action === 'super') {
      // Heroic ascending flying stance during 2.8s Vlogging Drone Swarm Super Power
      bodyY = Math.sin(elapsed * 7.5) * 0.12;
      bodyRotX = 0.22;
      spineX = -0.18;
      spineY = -0.22 * Math.cos(elapsed * 4.5);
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
    } else if (action === 'victory') {
      const style = ((victoryStyle % 6) + 6) % 6;
      if (style === 0) {
        // Champion double-fist bounce cheer
        const cheer = Math.abs(Math.sin(elapsed * 5.2));
        bodyY = cheer * 0.14;
        spineX = -0.08;
        lArmX = -0.58 + Math.sin(elapsed * 7) * 0.14;
        rArmX = -0.58 - Math.sin(elapsed * 7) * 0.14;
        lArmZ = 0.34;
        rArmZ = -0.34;
        lForeZ = 0.3;
        rForeZ = -0.3;
      } else if (style === 1) {
        // Confident arms-crossed hero nod
        bodyY = Math.sin(elapsed * 2.8) * 0.02;
        spineX = -0.06 + Math.sin(elapsed * 3.6) * 0.04;
        spineY = -0.18;
        lArmX = 0.62;
        rArmX = 0.66;
        lArmZ = 0.72;
        rArmZ = -0.72;
        lForeZ = 1.62;
        rForeZ = -1.62;
      } else if (style === 2) {
        // One-arm sky salute / crowd hype
        bodyY = Math.abs(Math.sin(elapsed * 4.2)) * 0.06;
        spineX = -0.12;
        spineY = 0.22;
        rArmX = -1.08 + Math.sin(elapsed * 6.5) * 0.08;
        rArmZ = -0.42;
        rForeZ = -0.12;
        lArmX = 0.74;
        lArmZ = 0.62;
        lForeZ = 1.48;
      } else if (style === 3) {
        // Wide power flex pose
        bodyY = -0.04 + Math.sin(elapsed * 3.4) * 0.03;
        spineX = -0.14;
        lArmX = 0.18;
        rArmX = 0.18;
        lArmZ = 1.24;
        rArmZ = -1.24;
        lForeZ = 1.56 + Math.sin(elapsed * 6) * 0.08;
        rForeZ = -1.56 - Math.sin(elapsed * 6) * 0.08;
        lUpLegX = 0.16;
        rUpLegX = -0.12;
        lUpLegZ = 0.14;
        rUpLegZ = -0.14;
      } else if (style === 4) {
        // Desi Bhangra Dance: alternating shoulder hop & high arms wave
        const beat = Math.sin(elapsed * 8.4);
        const hop = Math.abs(Math.sin(elapsed * 8.4));
        bodyY = hop * 0.15;
        spineX = -0.06;
        spineY = beat * 0.24;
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
        spineX = -0.05 + drop * 0.12;
        spineY = Math.sin(elapsed * 2.2) * 0.22;
        rArmX = THREE.MathUtils.lerp(-0.98, 0.32, drop);
        rArmZ = THREE.MathUtils.lerp(-0.35, -0.18, drop);
        rForeZ = THREE.MathUtils.lerp(-0.38, -0.08, drop);
        lArmX = 0.65;
        lArmZ = 0.52;
        lForeZ = 1.25;
        lUpLegX = 0.1;
        rUpLegX = -0.08;
      }
    }

    if (hipsBone) {
      hipsBone.position.lerp(
        _vec3.set(restHipsPos.x, restHipsPos.y, restHipsPos.z),
        blend
      );
    }

    applyBoneFromRest('Hips', 0, 0, 0, blend);
    applyBoneFromRest('Spine', spineX * 0.45, spineY * 0.45, 0, blend);
    applyBoneFromRest('Spine1', spineX * 0.3, spineY * 0.3, 0, blend);
    applyBoneFromRest('Spine2', spineX * 0.25, spineY * 0.25, 0, blend);
    applyBoneFromRest('Neck', -spineX * 0.35, -spineY * 0.3, 0, blend);
    applyBoneFromRest('Head', -spineX * 0.25, -spineY * 0.2, 0, blend);

    applyBoneFromRest('LeftArm', lArmX, lArmY, lArmZ, blend);
    applyBoneFromRest('LeftForeArm', 0, 0, lForeZ, blend);
    applyBoneFromRest('LeftHand', 0, 0, 0.08, blend);

    applyBoneFromRest('RightArm', rArmX, rArmY, rArmZ, blend);
    applyBoneFromRest('RightForeArm', 0, 0, rForeZ, blend);
    applyBoneFromRest('RightHand', 0, 0, -0.08, blend);

    applyBoneFromRest('LeftUpLeg', lUpLegX, 0, lUpLegZ, blend);
    applyBoneFromRest('LeftLeg', lKneeX, 0, 0, blend);
    applyBoneFromRest('LeftFoot', 0, 0, 0, blend);

    applyBoneFromRest('RightUpLeg', rUpLegX, 0, rUpLegZ, blend);
    applyBoneFromRest('RightLeg', rKneeX, 0, 0, blend);
    applyBoneFromRest('RightFoot', 0, 0, 0, blend);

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

