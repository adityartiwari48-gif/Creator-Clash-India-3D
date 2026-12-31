import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { FighterConfig, FighterId } from '../types/game';
import {
  ABHYU_AVATURN_GLB_URL,
  AJJU_AVATURN_GLB_URL,
  ASHU_AVATURN_GLB_URL,
  BHUVANU_AVATURN_GLB_URL,
  CARRY_AVATURN_GLB_URL,
  DHRUVU_AVATURN_GLB_URL,
  FLEETU_AVATURN_GLB_URL,
  FUKRU_AVATURN_GLB_URL,
  JOSHU_AVATURN_GLB_URL,
  MYTHU_AVATURN_GLB_URL,
  SAMAYU_AVATURN_GLB_URL,
  SCOUT_AVATURN_GLB_URL,
  TRIGU_AVATURN_GLB_URL,
  UJJWAL_AVATURN_GLB_URL,
  getLoadedAvaturnGlb,
  preloadAvaturnGlb,
} from './avaturnRig';

const FIGHTER_GLB_MAP: Partial<Record<FighterId, string>> = {
  sourav_joshi: JOSHU_AVATURN_GLB_URL,
  gamerfleet: FLEETU_AVATURN_GLB_URL,
  scout_sniper: SCOUT_AVATURN_GLB_URL,
  triggered_insaan: TRIGU_AVATURN_GLB_URL,
  techno_gamerz: UJJWAL_AVATURN_GLB_URL,
  total_gaming: AJJU_AVATURN_GLB_URL,
  mythpat: MYTHU_AVATURN_GLB_URL,
  carryminati: CARRY_AVATURN_GLB_URL,
  bb_ki_vines: BHUVANU_AVATURN_GLB_URL,
  dhruv_explainer: DHRUVU_AVATURN_GLB_URL,
  ashish_sketch: ASHU_AVATURN_GLB_URL,
  slayy_duo: ABHYU_AVATURN_GLB_URL,
  samay_chess: SAMAYU_AVATURN_GLB_URL,
  geeky_tech: FUKRU_AVATURN_GLB_URL,
};

export function getFighterGlbUrl(fighterId: FighterId): string | null {
  return FIGHTER_GLB_MAP[fighterId] ?? null;
}

const PORTRAIT_SIZE = 256;
const TARGET_HEIGHT = 2.15;

const PORTRAIT_STORAGE_PREFIX = 'cci_3d_portrait_v2_';

const cached3DPortraits = new Map<FighterId, string>();
const queuedSet = new Set<FighterId>();
const fetchingSet = new Set<FighterId>();
const failedAt = new Map<FighterId, number>();
const queue: FighterConfig[] = [];
const listeners = new Map<FighterId, Set<(url: string) => void>>();

let workerRunning = false;
let disposeIdleTimer: number | null = null;
let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedScene: THREE.Scene | null = null;
let sharedCamera: THREE.PerspectiveCamera | null = null;
let sharedEnvTex: THREE.Texture | null = null;

function readStoredPortrait(fighterId: FighterId): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PORTRAIT_STORAGE_PREFIX + fighterId);
    if (raw && raw.startsWith('data:image/')) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeStoredPortrait(fighterId: FighterId, url: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PORTRAIT_STORAGE_PREFIX + fighterId, url);
  } catch {
    // ignore quota errors
  }
}

function clampColor(hex: string, factor: number, alpha = 1): string {
  const clean = hex.replace('#', '');
  const norm = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
  const num = parseInt(norm, 16);
  const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((num & 0xff) * factor)));
  return alpha < 1 ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
}

function ensureOffscreenRig(): boolean {
  if (sharedRenderer && sharedScene && sharedCamera) return true;
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;

  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    renderer.setSize(PORTRAIT_SIZE, PORTRAIT_SIZE, false);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    sharedEnvTex = envTarget.texture;
    scene.environment = sharedEnvTex;
    scene.environmentIntensity = 0.72;
    pmrem.dispose();

    // Crisp 3-point arcade studio lighting (warm key, cool fill, bright rim)
    const hemi = new THREE.HemisphereLight(0xfff4e0, 0x3b4868, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    keyLight.position.set(1.8, 2.4, 3.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbcd8ff, 1.05);
    fillLight.position.set(-2.2, 1.4, 2.1);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.45);
    rimLight.position.set(-0.8, 2.8, -2.5);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 16);

    sharedRenderer = renderer;
    sharedScene = scene;
    sharedCamera = camera;
    return true;
  } catch {
    disposeOffscreenRig();
    return false;
  }
}

function disposeOffscreenRig(): void {
  if (disposeIdleTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(disposeIdleTimer);
    disposeIdleTimer = null;
  }
  if (sharedEnvTex) {
    sharedEnvTex.dispose();
    sharedEnvTex = null;
  }
  if (sharedRenderer) {
    try {
      sharedRenderer.dispose();
    } catch {
      // Ignore WebGL disposal errors
    }
    sharedRenderer = null;
  }
  sharedScene = null;
  sharedCamera = null;
}

function scheduleIdleDispose(): void {
  if (typeof window === 'undefined') return;
  if (disposeIdleTimer !== null) {
    window.clearTimeout(disposeIdleTimer);
  }
  disposeIdleTimer = window.setTimeout(() => {
    disposeIdleTimer = null;
    if (queue.length === 0 && !workerRunning) {
      disposeOffscreenRig();
    }
  }, 60_000);
}

function notifyListeners(fighterId: FighterId, url: string): void {
  const subs = listeners.get(fighterId);
  if (!subs) return;
  subs.forEach((cb) => {
    try {
      cb(url);
    } catch {
      // Ignore subscriber errors
    }
  });
}

function compositeBackdropAndSnapshot(
  glCanvas: HTMLCanvasElement,
  fighter: FighterConfig
): string | null {
  const out = document.createElement('canvas');
  out.width = PORTRAIT_SIZE;
  out.height = PORTRAIT_SIZE;
  const ctx = out.getContext('2d');
  if (!ctx) return null;

  // Rich studio portrait backdrop inspired by rounded arcade roster cards
  const bg = ctx.createLinearGradient(0, 0, PORTRAIT_SIZE * 0.25, PORTRAIT_SIZE);
  bg.addColorStop(0, clampColor(fighter.primaryColor, 0.72));
  bg.addColorStop(0.55, clampColor(fighter.secondaryColor, 0.62));
  bg.addColorStop(1, '#10131c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

  // Warm upper-center studio spotlight halo behind the character head
  const halo = ctx.createRadialGradient(
    PORTRAIT_SIZE * 0.5,
    PORTRAIT_SIZE * 0.38,
    PORTRAIT_SIZE * 0.05,
    PORTRAIT_SIZE * 0.5,
    PORTRAIT_SIZE * 0.42,
    PORTRAIT_SIZE * 0.6
  );
  halo.addColorStop(0, clampColor(fighter.accentColor, 1.0, 0.42));
  halo.addColorStop(0.48, clampColor(fighter.primaryColor, 0.9, 0.16));
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

  // Subtle top studio edge highlight
  const topSheen = ctx.createLinearGradient(0, 0, 0, PORTRAIT_SIZE * 0.3);
  topSheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
  topSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topSheen;
  ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE * 0.3);

  // Draw crisp 3D bust snapshot centered cleanly
  ctx.drawImage(glCanvas, 0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);

  // Subtle dark lower vignette so arcade name tags stay crisp
  const vig = ctx.createLinearGradient(0, PORTRAIT_SIZE * 0.68, 0, PORTRAIT_SIZE);
  vig.addColorStop(0, 'rgba(8, 10, 18, 0)');
  vig.addColorStop(1, 'rgba(8, 10, 18, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, PORTRAIT_SIZE * 0.68, PORTRAIT_SIZE, PORTRAIT_SIZE * 0.32);

  const webp = out.toDataURL('image/webp', 0.86);
  return webp.startsWith('data:image/webp') ? webp : out.toDataURL('image/png');
}

async function renderFighterPortrait(fighter: FighterConfig): Promise<string | null> {
  const glbUrl = getFighterGlbUrl(fighter.id);
  if (!glbUrl) return null;

  const gltf = await preloadAvaturnGlb(glbUrl);
  if (!gltf) return null;

  if (!ensureOffscreenRig() || !sharedRenderer || !sharedScene || !sharedCamera) {
    return null;
  }

  let clonedModel: THREE.Object3D | null = null;
  const clonedMaterials: THREE.Material[] = [];

  try {
    clonedModel = SkeletonUtils.clone(gltf.scene);
    clonedModel.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(clonedModel);
    const rawHeight = Math.max(0.1, rawBox.max.y - rawBox.min.y);
    const normScale = TARGET_HEIGHT / rawHeight;
    clonedModel.scale.setScalar(normScale);
    clonedModel.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(clonedModel);
    const centerX = (scaledBox.min.x + scaledBox.max.x) * 0.5;
    const centerZ = (scaledBox.min.z + scaledBox.max.z) * 0.5;
    clonedModel.position.set(-centerX, -scaledBox.min.y, -centerZ);

    // Subtle heroic 3/4 portrait angle matching arcade roster cards
    const pivot = new THREE.Group();
    pivot.add(clonedModel);
    pivot.rotation.y = -0.14;

    clonedModel.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          const c = m.clone();
          clonedMaterials.push(c);
          return c;
        });
      } else if (mesh.material) {
        const c = mesh.material.clone();
        clonedMaterials.push(c);
        mesh.material = c;
      }
    });

    sharedScene.add(pivot);
    pivot.updateMatrixWorld(true);

    // Locate head bone for tight bust framing (head + upper shoulders)
    const headBone =
      clonedModel.getObjectByName('Head') ??
      clonedModel.getObjectByName('mixamorigHead') ??
      clonedModel.getObjectByName('Neck') ??
      clonedModel.getObjectByName('mixamorigNeck');

    const focusPoint = new THREE.Vector3(0, TARGET_HEIGHT * 0.84, 0);
    if (headBone) {
      headBone.getWorldPosition(focusPoint);
      // Shift target slightly down/up to center head with clean headroom & shoulder crop
      focusPoint.y += 0.04;
    }

    const camDist = 1.24;
    sharedCamera.position.set(focusPoint.x, focusPoint.y + 0.03, focusPoint.z + camDist);
    sharedCamera.lookAt(focusPoint.x, focusPoint.y - 0.01, focusPoint.z);
    sharedCamera.updateMatrixWorld(true);

    sharedRenderer.clear();
    sharedRenderer.render(sharedScene, sharedCamera);

    const dataUrl = compositeBackdropAndSnapshot(sharedRenderer.domElement, fighter);
    sharedScene.remove(pivot);
    return dataUrl;
  } catch {
    if (clonedModel && clonedModel.parent) {
      sharedScene.remove(clonedModel.parent);
    }
    return null;
  } finally {
    // Only dispose our cloned material instances (never shared GLTF textures/geometries)
    for (const mat of clonedMaterials) {
      mat.dispose();
    }
  }
}

function kickNextLoads(): void {
  // Warm up to 2 pending GLBs at a time from the front of the queue without blocking ready renders
  if (fetchingSet.size >= 2) return;
  for (const fighter of queue) {
    if (fetchingSet.size >= 2) break;
    if (cached3DPortraits.has(fighter.id)) continue;
    if (fetchingSet.has(fighter.id)) continue;
    const glbUrl = getFighterGlbUrl(fighter.id);
    if (!glbUrl || getLoadedAvaturnGlb(glbUrl)) continue;
    fetchingSet.add(fighter.id);
    void preloadAvaturnGlb(glbUrl)
      .then((gltf) => {
        if (!gltf) {
          failedAt.set(fighter.id, Date.now());
          queuedSet.delete(fighter.id);
          const idx = queue.findIndex((f) => f.id === fighter.id);
          if (idx !== -1) queue.splice(idx, 1);
        }
      })
      .finally(() => {
        fetchingSet.delete(fighter.id);
        drainQueue();
      });
  }
}

function drainQueue(): void {
  if (workerRunning) return;

  // Always pick the highest-priority queued fighter whose GLB is ALREADY loaded in memory
  const readyIdx = queue.findIndex((f) => {
    const url = getFighterGlbUrl(f.id);
    return url !== null && getLoadedAvaturnGlb(url) !== null;
  });

  if (readyIdx === -1) {
    if (queue.length === 0) {
      scheduleIdleDispose();
    } else {
      kickNextLoads();
    }
    return;
  }

  const [next] = queue.splice(readyIdx, 1);
  if (!next) return;

  if (disposeIdleTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(disposeIdleTimer);
    disposeIdleTimer = null;
  }

  workerRunning = true;
  void renderFighterPortrait(next)
    .then((url) => {
      queuedSet.delete(next.id);
      if (url) {
        cached3DPortraits.set(next.id, url);
        writeStoredPortrait(next.id, url);
        failedAt.delete(next.id);
        notifyListeners(next.id, url);
      } else {
        failedAt.set(next.id, Date.now());
      }
    })
    .finally(() => {
      workerRunning = false;
      if (queue.length > 0 && typeof window !== 'undefined') {
        kickNextLoads();
        window.setTimeout(drainQueue, 12);
      } else {
        scheduleIdleDispose();
      }
    });
}

export function getCached3DPortrait(fighterId: FighterId): string | null {
  const mem = cached3DPortraits.get(fighterId);
  if (mem) return mem;
  const stored = readStoredPortrait(fighterId);
  if (stored) {
    cached3DPortraits.set(fighterId, stored);
    return stored;
  }
  return null;
}

export function request3DPortrait(fighter: FighterConfig, priority = false): void {
  if (getCached3DPortrait(fighter.id)) return;
  if (!getFighterGlbUrl(fighter.id)) return;

  if (queuedSet.has(fighter.id)) {
    if (priority) {
      const idx = queue.findIndex((f) => f.id === fighter.id);
      if (idx > 0) {
        const [item] = queue.splice(idx, 1);
        queue.unshift(item);
      }
      kickNextLoads();
      drainQueue();
    }
    return;
  }

  const lastFail = failedAt.get(fighter.id);
  if (!priority && lastFail && Date.now() - lastFail < 30_000) return;

  queuedSet.add(fighter.id);
  if (priority) {
    queue.unshift(fighter);
  } else {
    queue.push(fighter);
  }
  kickNextLoads();
  drainQueue();
}

export function subscribe3DPortrait(
  fighterId: FighterId,
  callback: (url: string) => void
): () => void {
  let set = listeners.get(fighterId);
  if (!set) {
    set = new Set();
    listeners.set(fighterId, set);
  }
  set.add(callback);
  return () => {
    set?.delete(callback);
    if (set && set.size === 0) {
      listeners.delete(fighterId);
    }
  };
}
