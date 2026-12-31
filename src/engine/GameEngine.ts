import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AIDifficulty,
  ActionState,
  ArenaId,
  BubbleKind,
  FighterConfig,
  FighterSpeechBubble,
  FloatingMoveCallout,
  GameScreen,
  GameSettings,
  HitCalloutState,
  MatchHudSnapshot,
  MatchMode,
  OnlineActionType,
  OnlineFighterSync,
  OnlineRole,
  OnlineStateSync,
  ProgressionState,
} from '../types/game';
import { ShowdownArena, buildShowdownArena } from './arenaBuilder';
import {
  FighterRig,
  FighterSkinVariant,
  animateFighterRig,
  createFighterRig,
  setRigShadowsEnabled,
} from './fighterMesh';
import { COMBO_CHALLENGES } from '../data/presets';
import { ArenaPhysicsWorld, ARENA_GRAVITY } from './physicsWorld';
import { SuperEffectsManager } from './superEffects';
import { createContactShadowTexture } from './textures';
import { VictoryParticleSystem } from './victoryParticles';
import { CrowdPowerUpManager } from './crowdPowerUps';
import type { HitEffectDef } from '../data/shopEffects';
import { soundEngine } from '../audio/soundEngine';
import { triggerHaptic } from '../utils/haptics';

interface FighterActor {
  config: FighterConfig;
  rig: FighterRig;
  body: CANNON.Body | null;
  health: number;
  maxHealth: number;
  superMeter: number;
  superUsedThisRound: boolean;
  combo: number;
  comboDamage: number;
  comboResetTimer: number;
  roundsWon: number;
  punchComboStep: 0 | 1 | 2;
  punchChainWindow: number;
  action: ActionState;
  actionTimer: number;
  actionDuration: number;
  hasHitThisSwing: boolean;
  hitFlashTimer: number;
  facingYaw: number;
  isBlocking: boolean;
  isBackBlocking: boolean;
  isBoss: boolean;
  aiThinkTimer: number;
  aiDesiredX: number;
  aiWantsJump: boolean;
  aiWantsBlock: boolean;
  trailAccum: number;
  airJumpsRemaining: number;
  hoverFuel: number;
  isHovering: boolean;
  prevJumpHeld: boolean;
  wasAirborne: boolean;
  superHoverHeight: number;
  hasPlayedWhiff: boolean;
  lungeRemaining: number;
  lungeDir: number;
  prevVy: number;
  skidAccum: number;
  springY: number;
  springVy: number;
  wallBounceCooldown: number;
  isCrouchAttack: boolean;
  hitKind: 'high' | 'mid' | 'low';
  footstepAccum: number;
  invulnTimer: number;
  lastPunchPressAt: number;
  lastKickPressAt: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: MatchHudSnapshot) => void;
  onMatchFinished: (winnerIndex: 0 | 1, supersLandedByP1: number) => void;
  onCombatStat?: (
    stat: 'punch' | 'kick' | 'sweep' | 'uppercut' | 'air_attack' | 'super' | 'hit' | 'combo5'
  ) => void;
  onContextLostChange?: (lost: boolean) => void;
  onFpsUpdate?: (fps: number) => void;
  onOnlineSendInput?: (input: { x: number; jump: boolean; block: boolean }) => void;
  onOnlineSendAction?: (action: OnlineActionType) => void;
  onOnlineSendState?: (state: OnlineStateSync) => void;
}

const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _midPoint = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _lookVec = new THREE.Vector3();
const _headQuat = new THREE.Quaternion();

function emptyBubble(): FighterSpeechBubble {
  return {
    visible: false,
    kind: 'start',
    speakerName: '',
    superTitle: '',
    text: '',
    accentColor: '#f59e0b',
    xPct: 50,
    yPct: 30,
  };
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private shadowTex: THREE.Texture;

  private arena: ShowdownArena | null = null;
  private currentArenaId: ArenaId = 'creator_studio';
  private physics: ArenaPhysicsWorld;
  private superVfx: SuperEffectsManager;
  private victoryParticles: VictoryParticleSystem;

  private currentScreen: GameScreen = 'title';
  private matchMode: MatchMode = 'versus_ai';
  private aiDifficulty: AIDifficulty = 'medium';
  private progression: ProgressionState = {
    unlockedSilver: false,
    unlockedGold: false,
    unlockedDiamond: false,
    unlockedRuby: false,
    unlockedRedDiamond: false,
    unlockedTigersEye: false,
    unlockedEmeraldCrown: false,
    useSilverTrail: true,
    useGoldenSparks: true,
    diamondSkinsEnabled: false,
    useRubySparks: true,
    redDiamondSkinsEnabled: false,
    useTigersEyeTrail: true,
    useEmeraldAura: false,
  };

  private trainingChallengeIndex = 0;
  private trainingCompletedIds: string[] = [];
  private trainingBestCombo = 0;
  private trainingBestDamage = 0;
  private trainingLastHitDamage = 0;
  private trainingJustCompletedTitle: string | null = null;
  private trainingJustCompletedTimer = 0;
  private trainingDummyHealTimer = 0;
  private trainingSuperUsedInCombo = false;

  private menuPreviewP1: FighterRig | null = null;
  private menuPreviewP2: FighterRig | null = null;
  private p1HitEffect: HitEffectDef | null = null;
  private lastPreviewP1: FighterConfig | null = null;
  private lastPreviewP2: FighterConfig | null = null;
  private menuFaceZoom = false;
  private actors: [FighterActor | null, FighterActor | null] = [null, null];

  private matchPhase: MatchHudSnapshot['phase'] = 'intro';
  private round = 1;
  private roundEndTimer = 0;
  private introTimer = 2.4;
  private lastCountdownStep = '';
  private timerSeconds = 60;
  private bannerText = 'ROUND 1 · 3';
  private liveTicker = 'LIVE: Creators step into the Showdown Arena!';
  private trollComment = '@TrollArmy: Aaj asli tamasha shuru hone wala hai!';
  private winnerIndex: 0 | 1 | null = null;
  private lastRoundWinnerIndex: 0 | 1 | null = null;
  private winReason: MatchHudSnapshot['winReason'] = null;
  private matchReported = false;

  // Arcade juice: Hitstop, camera shake, Super zoom, Final Blow slow-mo, callouts, crowd & sky darkening
  private hitstopTimer = 0;
  private cameraShake = 0;
  private superCinematicTimer = 0;
  private superCinematicTotal = 4.2;
  private superFreezeTimer = 0;
  private superBannerTitle = '';
  private superBannerAccent = '#facc15';
  private superPendingVfx: {
    fighterId: FighterConfig['id'];
    casterPos: THREE.Vector3;
    targetPos: THREE.Vector3;
    durationSec: number;
  } | null = null;
  private superCasterIndex: 0 | 1 = 0;
  private superDarkenAmount = 0;
  private finalBlowActive = false;
  private finalBlowTimer = 0;
  private finalBlowDuration = 1.45;
  private finalBlowWinnerIdx: 0 | 1 = 0;
  private finalBlowLoserIdx: 0 | 1 = 1;
  private finalBlowDir = 1;
  private finalBlowImpactPos = new THREE.Vector3();
  private finalBlowVariant = 0;
  private finalBlowWasSuper = false;
  private finalBlowIsMatchWin = false;
  private finalBlowComboCount = 0;
  private finalBlowLoserCollapsed = false;
  private koOutcomeLabel = '';
  private matchSummaryDelayTimer = 0;
  private koReplayActive = false;
  private koReplayTimer = 0;
  private readonly koReplayDuration = 3.2;
  private winnerTauntName = '';
  private winnerTauntEmoji = '';
  private patkiBannerToggle = 0;
  private activeGrabSeq: {
    attackerIdx: 0 | 1;
    defenderIdx: 0 | 1;
    variant: 'patki_slam';
    timer: number;
    step: number;
    anchorX: number;
    dirX: number;
    defenderFlipZ?: number;
    grabElevation?: number;
    bannerName: string;
  } | null = null;
  private cameraFov = 37;
  private cameraRoll = 0;
  private cameraFovPunch = 0;
  private cameraRollPunch = 0;
  private exposurePulse = 0;
  private crowdExcitement = 0;
  private crowdCheerTeam: 'both' | 'p1' | 'p2' = 'both';
  private powerUps: CrowdPowerUpManager;
  private chaosSpeedMult = 1.0;
  private chaosGravityScale = 1.0;
  private p1MaxComboInMatch = 0;
  private lowHpGaspPlayed: [boolean, boolean] = [false, false];
  private missionSupersLanded = 0;
  private calloutId = 0;
  private calloutTimer = 0;
  private hitCallout: HitCalloutState | null = null;
  private floatingCallouts: Array<{
    id: number;
    text: string;
    color: string;
    kind: FloatingMoveCallout['kind'];
    worldX: number;
    worldY: number;
    life: number;
    maxLife: number;
    xPct: number;
    yPct: number;
  }> = [];
  private bubbleTimers: [number, number] = [0, 0];
  private tauntCooldowns: [number, number] = [0, 0];
  private fightElapsedInRound = 0;
  private roundTauntTurn: 0 | 1 = 0;
  private fighterBubbles: [FighterSpeechBubble, FighterSpeechBubble] = [
    emptyBubble(),
    emptyBubble(),
  ];

  private keys: Set<string> = new Set<string>();
  private virtualInput = {
    left: false,
    right: false,
    jump: false,
    moveX: 0,
    moveZ: 0,
    blocking: false,
  };
  private onlineRole: OnlineRole | null = null;
  private localPlayerIndex: 0 | 1 = 0;
  private remoteInput = { x: 0, jump: false, block: false };
  private onlineInputAccum = 0;
  private onlineStateAccum = 0;
  private lastSentInputKey = '';

  private lastFrameTimeMs = typeof performance !== 'undefined' ? performance.now() : 0;
  private elapsed = 0;
  private simElapsed = 0;
  private frameId = 0;
  private disposed = false;
  private paused = false;
  private hudAccum = 0;
  private fpsFrames = 0;
  private fpsSampleStart = typeof performance !== 'undefined' ? performance.now() : 0;
  private lastFrameRenderAt = 0;
  private settings: GameSettings = {
    sfxVolume: 85,
    musicVolume: 75,
    voiceVolume: 95,
    targetFps: 60,
    showFpsCounter: true,
    graphicsQuality: 'high',
    cameraShakeEnabled: true,
  };
  private callbacks: EngineCallbacks;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.shadowTex = createContactShadowTexture();

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.56;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(37, w / h, 0.1, 240);
    this.camera.position.set(0, 2.55, 11.4);

    this.physics = new ArenaPhysicsWorld(this.scene);
    this.physics.setArenaSurface(this.currentArenaId);
    this.superVfx = new SuperEffectsManager(this.scene);
    this.victoryParticles = new VictoryParticleSystem(this.scene);
    this.powerUps = new CrowdPowerUpManager(this.scene);
    this.arena = buildShowdownArena(
      this.currentArenaId,
      this.scene,
      this.maxAnisotropy,
      this.isSoftwareGl
    );

    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.startLoop();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLostChange?.(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLostChange?.(false);
  };

  public bindKeySet(keySet: Set<string>): void {
    this.keys = keySet;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    soundEngine.setPaused(paused);
    if (paused) {
      this.keys.clear();
      this.virtualInput.left = false;
      this.virtualInput.right = false;
      this.virtualInput.jump = false;
      this.virtualInput.blocking = false;
    } else {
      this.lastFrameTimeMs = performance.now();
    }
  }

  public updateSettings(next: GameSettings): void {
    this.settings = next;
    soundEngine.setSfxVolume(next.sfxVolume);
    soundEngine.setMusicVolume(next.musicVolume);
    soundEngine.setVoiceVolume(next.voiceVolume);

    const shadowsOn = !this.isSoftwareGl && next.graphicsQuality !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    if (shadowsOn) {
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    this.arena?.setShadowsEnabled(shadowsOn);
    for (const actor of this.actors) {
      if (actor) setRigShadowsEnabled(actor.rig, shadowsOn);
    }
    if (this.menuPreviewP1) setRigShadowsEnabled(this.menuPreviewP1, shadowsOn);
    if (this.menuPreviewP2) setRigShadowsEnabled(this.menuPreviewP2, shadowsOn);

    if (!this.isSoftwareGl) {
      const maxDpr = next.graphicsQuality === 'low' ? 1 : next.graphicsQuality === 'medium' ? 1.25 : 1.5;
      const pr = Math.min(window.devicePixelRatio || 1, maxDpr);
      this.renderer.setPixelRatio(pr);
      this.handleResize();
    }
  }

  public handleCodeDown(code: string, repeat = false): void {
    if (repeat || this.paused) return;
    if (
      this.currentScreen === 'match' &&
      this.matchPhase === 'fighting' &&
      this.superCinematicTimer <= 0 &&
      !this.finalBlowActive
    ) {
      soundEngine.unlock();
      const idx = this.localPlayerIndex;
      // Controls: A/D or ←/→ move (Back or Shift/B/E = Active Block Shield), W/↑ jump, S/↓ crouch (+F uppercut / +G sweep), F punch, G kick, F+G or Q = Patki throw, H/Space = SHAKTI
      if (code === 'KeyF') this.triggerCombatButton(idx, 'punch');
      if (code === 'KeyG') this.triggerCombatButton(idx, 'kick');
      if (code === 'KeyQ') this.triggerCombatButton(idx, 'grab');
      if (code === 'KeyH' || code === 'Space') this.triggerCombatButton(idx, 'super');
      if (code === 'KeyR' && this.matchMode === 'training') this.resetTrainingDummy();
    }
  }

  public setProgression(prog: ProgressionState): void {
    this.progression = prog;
  }

  public setArena(arenaId: ArenaId): void {
    if (this.currentArenaId === arenaId && this.arena) return;
    this.currentArenaId = arenaId;
    this.physics.setArenaSurface(arenaId);
    this.arena?.dispose();
    this.arena = buildShowdownArena(
      arenaId,
      this.scene,
      this.maxAnisotropy,
      this.isSoftwareGl
    );
    this.arena.setShadowsEnabled(!this.isSoftwareGl && this.settings.graphicsQuality !== 'low');
    if (this.lastPreviewP1 && this.lastPreviewP2) {
      this.arena.updateCrowdMatchup(this.lastPreviewP1, this.lastPreviewP2);
    }
  }

  public setMenuFaceZoom(zoomed: boolean): void {
    this.menuFaceZoom = zoomed;
  }

  public showTitlePreview(
    p1: FighterConfig,
    p2: FighterConfig,
    arenaId: ArenaId,
    progression: ProgressionState,
    showFighters = true
  ): void {
    this.showPreviewForScreen('title', p1, p2, arenaId, progression, showFighters);
  }

  public showMenuPreview(
    p1: FighterConfig,
    p2: FighterConfig,
    arenaId: ArenaId,
    progression: ProgressionState
  ): void {
    this.showPreviewForScreen('select', p1, p2, arenaId, progression, true);
  }

  private resolveP1SkinVariant(prog: ProgressionState): FighterSkinVariant {
    if (prog.unlockedRedDiamond && prog.redDiamondSkinsEnabled) return 'red_diamond';
    if (prog.unlockedDiamond && prog.diamondSkinsEnabled) return 'diamond';
    return false;
  }

  private showPreviewForScreen(
    targetScreen: 'title' | 'select',
    p1: FighterConfig,
    p2: FighterConfig,
    arenaId: ArenaId,
    progression: ProgressionState,
    showFighters = true
  ): void {
    this.currentScreen = targetScreen;
    this.progression = progression;
    this.lastPreviewP1 = p1;
    this.lastPreviewP2 = p2;
    this.setArena(arenaId);
    this.arena?.updateCrowdMatchup(p1, p2);
    this.crowdExcitement = 0.08;
    this.crowdCheerTeam = 'both';
    this.superDarkenAmount = 0;
    this.finalBlowActive = false;
    this.finalBlowTimer = 0;
    this.cameraFov = 37;
    this.cameraRoll = 0;
    this.camera.fov = 37;
    this.camera.updateProjectionMatrix();
    this.arena?.setSuperDarkening(0);
    soundEngine.stopFightMusic();
    this.clearActors();
    this.superVfx.clear();
    this.victoryParticles.clear();

    if (!showFighters) return;

    const p1Skin = this.resolveP1SkinVariant(progression);
    const isTitle = targetScreen === 'title';

    this.menuPreviewP1 = createFighterRig(
      p1,
      this.shadowTex,
      p1Skin,
      this.maxAnisotropy,
      p1.realFaceCrop
    );
    this.menuPreviewP1.root.position.set(isTitle ? -2.02 : -2.85, 0, isTitle ? 1.55 : 1.45);
    this.menuPreviewP1.root.rotation.y = isTitle ? 0.44 : 0.48;
    this.scene.add(this.menuPreviewP1.root);

    this.menuPreviewP2 = createFighterRig(
      p2,
      this.shadowTex,
      p1Skin,
      this.maxAnisotropy,
      p2.realFaceCrop
    );
    this.menuPreviewP2.root.position.set(isTitle ? 2.02 : 2.85, 0, isTitle ? 1.55 : 1.45);
    this.menuPreviewP2.root.rotation.y = isTitle ? -0.44 : -0.48;
    this.scene.add(this.menuPreviewP2.root);
  }

  public startMatch(options: {
    arenaId: ArenaId;
    p1: FighterConfig;
    p2: FighterConfig;
    mode: MatchMode;
    difficulty: AIDifficulty;
    isBossFight: boolean;
    bossHpMultiplier?: number;
    progression: ProgressionState;
    onlineRole?: OnlineRole;
  }): void {
    this.currentScreen = 'match';
    this.paused = false;
    soundEngine.setPaused(false);
    this.matchMode = options.mode;
    this.onlineRole = options.mode === 'online_2p' ? options.onlineRole ?? 'host' : null;
    this.localPlayerIndex = this.onlineRole === 'guest' ? 1 : 0;
    this.remoteInput = { x: 0, jump: false, block: false };
    this.onlineInputAccum = 0;
    this.onlineStateAccum = 0;
    this.lastSentInputKey = '';
    this.aiDifficulty = options.difficulty;
    this.progression = options.progression;
    this.lastPreviewP1 = options.p1;
    this.lastPreviewP2 = options.p2;
    this.setArena(options.arenaId);
    this.arena?.updateCrowdMatchup(options.p1, options.p2);

    this.clearActors();
    this.superVfx.clear();
    this.victoryParticles.clear();

    this.trainingDummyHealTimer = 0;
    this.trainingLastHitDamage = 0;
    this.trainingJustCompletedTitle = null;
    this.trainingJustCompletedTimer = 0;
    this.trainingSuperUsedInCombo = false;

    const p1Skin = this.resolveP1SkinVariant(options.progression);
    const p2Skin: FighterSkinVariant = options.isBossFight ? true : p1Skin;
    this.physics.setArenaSurface(options.arenaId);
    const bodies = this.physics.setupStage(6.5, [
      options.p1.stats.massKg,
      options.p2.stats.massKg,
    ]);

    const rig1 = createFighterRig(
      options.p1,
      this.shadowTex,
      p1Skin,
      this.maxAnisotropy,
      options.p1.realFaceCrop
    );
    const rig2 = createFighterRig(
      options.p2,
      this.shadowTex,
      p2Skin,
      this.maxAnisotropy,
      options.p2.realFaceCrop
    );
    if (options.isBossFight) {
      const s = options.mode === 'boss_event' ? 1.18 : 1.12;
      rig2.root.scale.setScalar(s);
    }
    this.scene.add(rig1.root);
    this.scene.add(rig2.root);

    const a1 = this.createActor(options.p1, rig1, bodies[0], Math.PI / 2, false);
    const a2 = this.createActor(
      options.p2,
      rig2,
      bodies[1],
      -Math.PI / 2,
      options.isBossFight,
      options.bossHpMultiplier
    );
    this.actors = [a1, a2];
    const shadowsOn = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    setRigShadowsEnabled(a1.rig, shadowsOn);
    setRigShadowsEnabled(a2.rig, shadowsOn);

    this.round = 1;
    this.roundEndTimer = 0;
    this.winnerIndex = null;
    this.winReason = null;
    this.matchReported = false;
    this.koReplayActive = false;
    this.koReplayTimer = 0;
    this.winnerTauntName = '';
    this.winnerTauntEmoji = '';
    this.missionSupersLanded = 0;
    this.p1MaxComboInMatch = 0;
    this.hitCallout = null;
    this.calloutTimer = 0;
    if (options.mode === 'training') {
      this.liveTicker = `TRAINING DOJO: ${options.p1.name} vs ${options.p2.name} Dummy — Chain combos & press [R] to reset!`;
      this.trollComment = `@ComboCoach: Light -> Cross -> Heavy Kick -> Shakti Super Cancel try karo!`;
    } else if (options.mode === 'tournament') {
      this.liveTicker = `AAJ KA HUNGAMA: ${options.p1.name} vs ${options.p2.name} — 4-Round Knockout!`;
      this.trollComment = `@HungamaWatch: Aaj Ka Hungama jeetne ke liye 4 rounds paar karne honge!`;
    } else if (options.mode === 'boss_event') {
      this.liveTicker = `WEEKLY BOSS EVENT: ${options.p1.name} challenges ${options.p2.name} BOSS! Win for bonus coins!`;
      this.trollComment = `@BossAlert: Giant Boss ${options.p2.name} stadium mein utar chuka hai!`;
    } else if (options.mode === 'daily_fight') {
      this.liveTicker = `DAILY CLASH: ${options.p1.name} vs ${options.p2.name} — Locked Matchup · IMPOSSIBLE CPU!`;
      this.trollComment = `@DailyArena: Yeh match characters lock hain — Boss CPU ko harana almost impossible hai!`;
    } else if (options.mode === 'online_2p') {
      this.liveTicker = `ONLINE SHOWDOWN: ${options.p1.name} vs ${options.p2.name} — Live Multiplayer!`;
      this.trollComment = `@LiveArena: Real players in the ring — may the best creator win!`;
    } else {
      this.liveTicker = `SHOWDOWN: ${options.p1.name} vs ${options.p2.name} — Best of 3 Rounds!`;
      this.trollComment = `@TrollArmy: ${options.p1.name} vs ${options.p2.name} — Paisa vasool clash incoming!`;
    }

    this.beginRound(
      options.mode === 'daily_fight'
        ? 'DAILY CLASH · BOSS ROUND 1 · 3'
        : options.mode === 'boss_event'
          ? 'BOSS EVENT · ROUND 1 · 3'
          : options.isBossFight
            ? 'BOSS FIGHT · ROUND 1 · 3'
            : 'ROUND 1 · 3'
    );
    soundEngine.startFightMusic();
    if (options.p1.superAudioUrl) void soundEngine.preloadVoiceSample(options.p1.superAudioUrl);
    if (options.p2.superAudioUrl) void soundEngine.preloadVoiceSample(options.p2.superAudioUrl);
  }

  public setPlayerHitEffect(effect: HitEffectDef | null): void {
    this.p1HitEffect = effect;
  }

  public setChaosModifier(
    modifier: {
      dropCooldownSec: number;
      maxDrops: number;
      gravityScale: number;
      speedMult: number;
    } | null
  ): void {
    if (!modifier) {
      this.chaosSpeedMult = 1.0;
      this.chaosGravityScale = 1.0;
      this.physics.setGravityScale(1.0);
      this.powerUps.configureChaos(2, 10.5);
      return;
    }
    this.chaosSpeedMult = modifier.speedMult;
    this.chaosGravityScale = modifier.gravityScale;
    this.physics.setGravityScale(modifier.gravityScale);
    this.powerUps.configureChaos(modifier.maxDrops, modifier.dropCooldownSec);
  }

  public getP1MaxComboInMatch(): number {
    return this.p1MaxComboInMatch;
  }

  public setVictoryTauntStyle(_styleIndex: number): void {
    // Victory taunts/emotes removed
  }

  public playKoReplay(): void {
    if (this.matchPhase !== 'match_end' || this.winnerIndex === null) return;
    this.koReplayActive = true;
    this.koReplayTimer = 0;
    this.emitHudSnapshot();
  }

  public resetTrainingDummy(): void {
    if (this.matchMode !== 'training') return;
    const a1 = this.actors[0];
    const a2 = this.actors[1];
    if (a1?.body) {
      a1.health = a1.maxHealth;
      a1.superMeter = 100;
      a1.combo = 0;
      a1.comboDamage = 0;
      a1.comboResetTimer = 0;
      a1.action = 'idle';
      a1.actionTimer = 0;
      a1.actionDuration = 0;
      a1.body.position.set(-2.0, 0.02, 0);
      a1.body.velocity.set(0, 0, 0);
      a1.facingYaw = Math.PI / 2;
    }
    if (a2?.body) {
      a2.health = a2.maxHealth;
      a2.superMeter = 0;
      a2.combo = 0;
      a2.comboDamage = 0;
      a2.comboResetTimer = 0;
      a2.action = 'idle';
      a2.actionTimer = 0;
      a2.actionDuration = 0;
      a2.body.position.set(2.0, 0.02, 0);
      a2.body.velocity.set(0, 0, 0);
      a2.facingYaw = -Math.PI / 2;
    }
    this.trainingDummyHealTimer = 0;
    this.trainingLastHitDamage = 0;
    this.trainingSuperUsedInCombo = false;
    this.cancelActiveSuper(true);
    this.pushCallout('DUMMY & SHAKTI RESET', '#38bdf8');
    this.emitHudSnapshot();
  }

  public setTrainingChallenge(index: number): void {
    const safeIdx = Math.max(0, Math.min(COMBO_CHALLENGES.length - 1, index));
    this.trainingChallengeIndex = safeIdx;
    this.trainingJustCompletedTitle = null;
    this.trainingJustCompletedTimer = 0;
    this.resetTrainingDummy();
  }

  private beginRound(initialBanner?: string): void {
    const a1 = this.actors[0];
    const a2 = this.actors[1];
    const isTraining = this.matchMode === 'training';
    if (a1 && a1.body) {
      a1.health = a1.maxHealth;
      a1.combo = 0;
      a1.comboDamage = 0;
      a1.superMeter = isTraining ? 100 : 0;
      a1.superUsedThisRound = false;
      a1.action = 'idle';
      a1.actionTimer = 0;
      a1.actionDuration = 0;
      a1.body.position.set(isTraining ? -2.0 : -3.4, 0.02, 0);
      a1.body.velocity.set(0, 0, 0);
      a1.facingYaw = Math.PI / 2;
    }
    if (a2 && a2.body) {
      a2.health = a2.maxHealth;
      a2.combo = 0;
      a2.comboDamage = 0;
      a2.superMeter = 0;
      a2.superUsedThisRound = false;
      a2.action = 'idle';
      a2.actionTimer = 0;
      a2.actionDuration = 0;
      a2.body.position.set(isTraining ? 2.0 : 3.4, 0.02, 0);
      a2.body.velocity.set(0, 0, 0);
      a2.facingYaw = -Math.PI / 2;
    }

    this.matchPhase = isTraining ? 'fighting' : 'intro';
    this.lastRoundWinnerIndex = null;
    this.winnerTauntName = '';
    this.winnerTauntEmoji = '';
    this.introTimer = isTraining ? 0 : 2.4;
    this.lastCountdownStep = isTraining ? 'FIGHT!' : '3';
    this.timerSeconds = isTraining ? 99 : 60;
    const roundLabel = this.round >= 3 ? 'FINAL ROUND' : `ROUND ${this.round}`;
    this.bannerText = isTraining ? '' : initialBanner || `${roundLabel} · 3`;
    this.hitstopTimer = 0;
    this.cameraShake = 0;
    this.cancelActiveSuper(true, true);
    this.finalBlowActive = false;
    this.finalBlowTimer = 0;
    this.finalBlowLoserCollapsed = false;
    this.koOutcomeLabel = '';
    this.matchSummaryDelayTimer = 0;
    this.activeGrabSeq = null;
    this.floatingCallouts = [];
    this.cameraFov = 37;
    this.cameraRoll = 0;
    this.cameraFovPunch = 0;
    this.cameraRollPunch = 0;
    this.exposurePulse = 0;
    this.renderer.toneMappingExposure = 1.02;
    this.camera.fov = 37;
    this.camera.updateProjectionMatrix();
    this.crowdExcitement = 0.25;
    this.crowdCheerTeam = 'both';
    this.lowHpGaspPlayed = [false, false];
    this.arena?.setSuperDarkening(0);
    this.arena?.setShadowsEnabled(!this.isSoftwareGl && this.settings.graphicsQuality !== 'low');
    this.victoryParticles.clear();
    this.powerUps.clear();
    if (a1) {
      a1.airJumpsRemaining = 1;
      a1.hoverFuel = 1.0;
      a1.isHovering = false;
      a1.prevJumpHeld = false;
      a1.wasAirborne = false;
      a1.hasPlayedWhiff = false;
      a1.lungeRemaining = 0;
      a1.prevVy = 0;
      a1.skidAccum = 0;
      a1.springY = 0;
      a1.springVy = 0;
      a1.wallBounceCooldown = 0;
      a1.isCrouchAttack = false;
    }
    if (a2) {
      a2.airJumpsRemaining = 1;
      a2.hoverFuel = 1.0;
      a2.isHovering = false;
      a2.prevJumpHeld = false;
      a2.wasAirborne = false;
      a2.hasPlayedWhiff = false;
      a2.lungeRemaining = 0;
      a2.prevVy = 0;
      a2.skidAccum = 0;
      a2.springY = 0;
      a2.springVy = 0;
      a2.wallBounceCooldown = 0;
      a2.isCrouchAttack = false;
    }
    this.fightElapsedInRound = 0;
    this.roundTauntTurn = this.round % 2 === 1 ? 0 : 1;
    this.tauntCooldowns = [3.6, 5.2];
    if (!isTraining) {
      this.showFighterBubble(0, 'start', 2.35);
      this.showFighterBubble(1, 'start', 2.35);
      soundEngine.setMusicClimax(false);
      soundEngine.playRoundAnnouncer(this.round);
      this.camera.position.set(0, 2.9, 10.6);
    } else {
      soundEngine.setMusicClimax(false);
      this.fighterBubbles[0].visible = false;
      this.fighterBubbles[1].visible = false;
      this.camera.position.set(0, 2.35, 9.2);
    }
    this.emitHudSnapshot();
  }

  private createActor(
    config: FighterConfig,
    rig: FighterRig,
    body: CANNON.Body,
    facingYaw: number,
    isBoss: boolean,
    bossHpMultiplier = 1.3
  ): FighterActor {
    const baseHp = 220;
    const maxHealth = isBoss ? Math.round(baseHp * bossHpMultiplier) : baseHp;
    return {
      config,
      rig,
      body,
      health: maxHealth,
      maxHealth,
      superMeter: 0,
      superUsedThisRound: false,
      combo: 0,
      comboDamage: 0,
      comboResetTimer: 0,
      roundsWon: 0,
      punchComboStep: 0,
      punchChainWindow: 0,
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      hasHitThisSwing: false,
      hitFlashTimer: 0,
      facingYaw,
      isBlocking: false,
      isBackBlocking: false,
      isBoss,
      aiThinkTimer: 0,
      aiDesiredX: 0,
      aiWantsJump: false,
      aiWantsBlock: false,
      trailAccum: 0,
      airJumpsRemaining: 1,
      hoverFuel: 1.0,
      isHovering: false,
      prevJumpHeld: false,
      wasAirborne: false,
      superHoverHeight: 2.85,
      hasPlayedWhiff: false,
      lungeRemaining: 0,
      lungeDir: 1,
      prevVy: 0,
      skidAccum: 0,
      springY: 0,
      springVy: 0,
      wallBounceCooldown: 0,
      isCrouchAttack: false,
      hitKind: 'mid',
      footstepAccum: 0,
      invulnTimer: 0,
      lastPunchPressAt: 0,
      lastKickPressAt: 0,
    };
  }

  private clearActors(): void {
    if (this.menuPreviewP1) {
      this.scene.remove(this.menuPreviewP1.root);
      this.menuPreviewP1.dispose();
      this.menuPreviewP1 = null;
    }
    if (this.menuPreviewP2) {
      this.scene.remove(this.menuPreviewP2.root);
      this.menuPreviewP2.dispose();
      this.menuPreviewP2 = null;
    }
    for (let i = 0; i < 2; i++) {
      const a = this.actors[i];
      if (a) {
        this.scene.remove(a.rig.root);
        a.rig.dispose();
        this.actors[i] = null;
      }
    }
    this.activeGrabSeq = null;
    this.physics.clearBodies();
  }

  private pushCallout(text: string, color: string): void {
    this.calloutId += 1;
    this.hitCallout = { text, color, id: this.calloutId };
    this.calloutTimer = 0.85;
  }

  private pushFloatingCallout(
    text: string,
    color: string,
    kind: FloatingMoveCallout['kind'],
    worldX: number,
    worldY = 2.05
  ): void {
    this.calloutId += 1;
    this.floatingCallouts.push({
      id: this.calloutId,
      text,
      color,
      kind,
      worldX,
      worldY,
      life: 0,
      maxLife: kind === 'patki' || kind === 'super' ? 1.15 : 0.88,
      xPct: 50,
      yPct: 35,
    });
    if (this.floatingCallouts.length > 6) {
      this.floatingCallouts.shift();
    }
  }

  private getMoveCalloutLabel(
    actor: FighterActor,
    act: ActionState,
    isCrouchUppercut: boolean,
    isAirAttack: boolean
  ): string {
    const id = actor.config.id;
    if (act === 'sweep') return 'SWEEP TRIP!';
    if (isCrouchUppercut) {
      if (id === 'sourav_joshi') return 'VLOG UPPERCUT!';
      if (id === 'carryminati') return 'ROAST UPPERCUT!';
      return 'LAUNCH UPPERCUT!';
    }
    if (isAirAttack && act === 'kick') return 'FLYING KICK!';
    if (isAirAttack) return 'AIR STRIKE!';
    if (act === 'kick') {
      if (id === 'total_gaming') return 'BOOYAH KICK!';
      if (id === 'dhruv_explainer') return 'FACT KICK!';
      return 'HEAVY KICK!';
    }
    if (act === 'punch3') {
      if (id === 'carryminati') return 'ROAST SMASH!';
      if (id === 'sourav_joshi') return 'VLOG UPPERCUT!';
      return 'POWER PUNCH!';
    }
    if (act === 'punch2') {
      if (id === 'mortal_clutch' || id === 'scout_sniper') return 'CLUTCH CROSS!';
      return 'DESI CROSS!';
    }
    if (id === 'carryminati' || id === 'triggered_insaan') return 'ROAST JAB!';
    return 'QUICK JAB!';
  }

  private tryExecutePatkiGrab(idx: 0 | 1): boolean {
    const actor = this.actors[idx];
    const opponent = this.actors[idx === 0 ? 1 : 0];
    if (!actor?.body || !opponent?.body) return false;
    if (['hitstun', 'grabbed', 'knockdown', 'super', 'grab'].includes(actor.action)) return false;

    const dx = opponent.body.position.x - actor.body.position.x;
    const dist = Math.hypot(dx, opponent.body.position.y - actor.body.position.y);
    const input = this.readMoveInput(idx);
    const isCpuActor = idx === 1 && this.matchMode !== 'online_2p' && this.matchMode !== 'training';
    const currentFacingSign = Math.sin(actor.facingYaw) >= 0 ? 1 : -1;
    const oppDir = Math.abs(dx) > 0.04 ? Math.sign(dx) : currentFacingSign;
    const dirX = isCpuActor
      ? oppDir
      : Math.abs(input.x) > 0.12
        ? Math.sign(input.x)
        : currentFacingSign;
    // Lock facing straight in the chosen grab direction (left or right)
    actor.facingYaw = dirX * (Math.PI / 2);
    const opponentInFront = Math.abs(dx) <= 0.25 || Math.sign(dx) === dirX;

    actor.isBlocking = false;
    actor.isBackBlocking = false;
    actor.isCrouchAttack = false;
    actor.punchComboStep = 0;

    // Out of range (< 1.6 units required) or facing away from opponent: quick forward grab-whiff in facing direction
    if (dist >= 1.6 || !opponentInFront || opponent.action === 'super' || opponent.invulnTimer > 0) {
      actor.action = 'grab';
      actor.actionTimer = 0;
      actor.actionDuration = 0.36;
      actor.hasHitThisSwing = true;
      actor.hasPlayedWhiff = true;
      actor.lungeRemaining = 0.28;
      actor.lungeDir = dirX;
      soundEngine.playWhiffWhoosh(false);
      this.pushFloatingCallout('GRAB WHIFF!', '#94a3b8', 'move', actor.body.position.x, 2.05);
      this.emitHudSnapshot();
      return true;
    }

    // In range: Lock BOTH fighters into the synchronized 3-Patki Triple Slam (bypasses block!)
    const bannerName = this.patkiBannerToggle % 2 === 0 ? 'DHOBI PATKI!' : 'ZAMEEN PATKI!';
    this.patkiBannerToggle += 1;
    actor.lungeRemaining = 0;
    opponent.isBlocking = false;
    opponent.isBackBlocking = false;
    opponent.action = 'grabbed';
    opponent.actionTimer = 0;
    opponent.actionDuration = 2.4;
    actor.action = 'grab';
    actor.actionTimer = 0;
    actor.actionDuration = 2.4;
    actor.hasHitThisSwing = true;
    actor.body.velocity.set(0, 0, 0);
    opponent.body.velocity.set(0, 0, 0);
    this.hitstopTimer = 0.05;
    this.cameraShake = 0.26;
    soundEngine.playGrab();
    this.pushFloatingCallout('LOCKED!', '#34d399', 'patki', opponent.body.position.x, 2.0);
    this.activeGrabSeq = {
      attackerIdx: idx,
      defenderIdx: idx === 0 ? 1 : 0,
      variant: 'patki_slam',
      timer: 0,
      step: 0,
      anchorX: THREE.MathUtils.clamp(actor.body.position.x, -4.6, 4.6),
      dirX,
      defenderFlipZ: 0,
      grabElevation: 0.42,
      bannerName,
    };
    this.emitHudSnapshot();
    return true;
  }

  private showFighterBubble(idx: 0 | 1, kind: BubbleKind, duration: number): void {
    const actor = this.actors[idx];
    if (!actor) return;
    const text =
      kind === 'start'
        ? actor.config.introLine
        : kind === 'taunt'
          ? actor.config.tauntLine
          : kind === 'victory'
            ? actor.config.koLine
            : actor.config.superLine;

    this.fighterBubbles[idx] = {
      visible: true,
      kind,
      speakerName: actor.config.name,
      superTitle: kind === 'special' ? actor.config.superName : '',
      text,
      accentColor: actor.config.accentColor,
      xPct: idx === 0 ? 28 : 72,
      yPct: 26,
    };
    this.bubbleTimers[idx] = duration;
  }

  public setVirtualMove(mx: number, mz: number, blocking: boolean): void {
    this.virtualInput.moveX = mx;
    this.virtualInput.moveZ = mz;
    this.virtualInput.blocking = blocking;
  }

  public setVirtualButton(btn: 'left' | 'right' | 'jump' | 'block', pressed: boolean): void {
    if (btn === 'left') this.virtualInput.left = pressed;
    else if (btn === 'right') this.virtualInput.right = pressed;
    else if (btn === 'jump') this.virtualInput.jump = pressed;
    else if (btn === 'block') this.virtualInput.blocking = pressed;
  }

  public getLocalPlayerIndex(): 0 | 1 {
    return this.localPlayerIndex;
  }

  public triggerLocalCombatButton(btn: 'punch' | 'kick' | 'grab' | 'super'): void {
    this.triggerCombatButton(this.localPlayerIndex, btn);
  }

  public setRemoteOnlineInput(input: { x: number; jump: boolean; block: boolean }): void {
    this.remoteInput = {
      x: THREE.MathUtils.clamp(input.x, -1, 1),
      jump: Boolean(input.jump),
      block: Boolean(input.block),
    };
  }

  public triggerRemoteOnlineAction(action: OnlineActionType): void {
    if (this.matchMode !== 'online_2p') return;
    const remoteIdx: 0 | 1 = this.localPlayerIndex === 0 ? 1 : 0;
    this.triggerCombatButton(remoteIdx, action, true);
  }

  public applyOnlineStateSync(state: OnlineStateSync): void {
    if (this.matchMode !== 'online_2p' || this.onlineRole !== 'guest') return;
    const a1 = this.actors[0];
    const a2 = this.actors[1];
    if (!a1 || !a2) return;

    const applyActor = (actor: FighterActor, s: OnlineFighterSync) => {
      if (actor.body) {
        const dx = s.x - actor.body.position.x;
        const dy = s.y - actor.body.position.y;
        // Snap if drifted far, otherwise smoothly blend
        if (Math.hypot(dx, dy) > 1.2) {
          actor.body.position.set(s.x, s.y, 0);
        } else {
          actor.body.position.x += dx * 0.45;
          actor.body.position.y += dy * 0.45;
        }
        actor.body.velocity.set(s.vx, s.vy, 0);
      }
      if (s.health < actor.health) {
        actor.hitFlashTimer = 0.14;
      }
      actor.health = s.health;
      actor.maxHealth = s.maxHealth;
      actor.superMeter = s.superMeter;
      actor.combo = s.combo;
      actor.comboDamage = s.comboDamage;
      actor.roundsWon = s.roundsWon;
      actor.isBlocking = s.isBlocking;
      actor.facingYaw = s.facingYaw;
      if (s.action === 'super' && actor.action !== 'super') {
        const opp = actor === a1 ? a2 : a1;
        this.superVfx.trigger(
          actor.config.id,
          new THREE.Vector3(s.x, s.y, 0),
          new THREE.Vector3(opp.body?.position.x ?? 0, opp.body?.position.y ?? 0, 0)
        );
      }
      actor.action = s.action;
      actor.actionTimer = s.actionTimer;
      actor.actionDuration = s.actionDuration;
    };

    applyActor(a1, state.p1);
    applyActor(a2, state.p2);

    this.matchPhase = state.phase;
    this.round = state.round;
    this.timerSeconds = state.timerSeconds;
    this.bannerText = state.bannerText;
    this.winnerIndex = state.winnerIndex;
    this.winReason = state.winReason;
    this.emitHudSnapshot();
  }

  public triggerCombatButton(
    idx: 0 | 1,
    btn: 'punch' | 'kick' | 'grab' | 'super',
    fromRemote = false
  ): void {
    if (this.currentScreen !== 'match' || this.matchPhase !== 'fighting') return;
    if (this.superCinematicTimer > 0 || this.finalBlowActive || this.activeGrabSeq) return;

    if (this.matchMode === 'online_2p' && !fromRemote && idx === this.localPlayerIndex) {
      this.callbacks.onOnlineSendAction?.(btn);
    }

    const actor = this.actors[idx];
    const opponent = this.actors[idx === 0 ? 1 : 0];
    if (!actor || !actor.body || !opponent || !opponent.body) return;

    const dirSign = Math.sin(actor.facingYaw) >= 0 ? 1 : -1;

    // SHAKTI Super activates whenever the meter reaches 100% (always ready in Training!)
    if (btn === 'super') {
      if (actor.superMeter < 100) return;
      if (['super', 'grabbed', 'knockdown'].includes(actor.action)) return;
      actor.superMeter = 0;
      actor.isBlocking = false;
      actor.isBackBlocking = false;
      actor.isCrouchAttack = false;
      this.hitstopTimer = 0;
      if (idx === this.localPlayerIndex) {
        this.callbacks.onCombatStat?.('super');
      }

      const cachedAudioDur = soundEngine.getVoiceSampleDuration(actor.config.superAudioUrl);
      const freezeDur = 0.6;
      const superDur = cachedAudioDur ? Math.max(4.4, cachedAudioDur + 0.5) : 4.6;

      actor.action = 'super';
      actor.actionTimer = 0;
      actor.actionDuration = superDur;
      actor.hasHitThisSwing = false;
      actor.hasPlayedWhiff = false;
      actor.lungeRemaining = 0;
      actor.isHovering = true;
      actor.wasAirborne = true;
      actor.superHoverHeight = actor.config.id === 'sourav_joshi' ? 1.68 : 1.75;
      actor.body.velocity.set(0, 0, 0);

      // Dramatic 0.6s comic freeze-frame before unleashing full-screen 3D super attack!
      this.superCasterIndex = idx;
      this.superFreezeTimer = freezeDur;
      this.superBannerTitle = this.superVfx.getSuperBannerTitle(actor.config.id);
      this.superBannerAccent = actor.config.accentColor;
      this.superCinematicTimer = superDur;
      this.superCinematicTotal = superDur;
      this.superDarkenAmount = 1;
      this.arena?.setSuperDarkening(1);
      this.crowdExcitement = 1.0;
      this.crowdCheerTeam = idx === 0 ? 'p1' : 'p2';
      this.showFighterBubble(idx, 'special', superDur + freezeDur);
      this.pushCallout(this.superBannerTitle, '#facc15');
      this.calloutTimer = Math.max(3.8, superDur - 0.15);
      this.liveTicker = `VIRAL MOMENT: ${actor.config.name} unleashes ${actor.config.superName}!`;
      this.trollComment = `@DesiMemePage: ${actor.config.name.toUpperCase()} NE SHAKTI FULL KAR DI!!`;
      soundEngine.playSuperFreezeFlash();
      soundEngine.playSuperActivate();
      soundEngine.speakCatchphrase(
        actor.config.superLine,
        actor.config.voicePitch,
        actor.config.voiceRate,
        actor.config.superAudioUrl,
        actor.config.id,
        'super',
        true,
        (durSec) => {
          const remainFromNow = Math.max(2.6, durSec + 0.65);
          const syncedDur = Math.max(4.4, actor.actionTimer + remainFromNow);
          if (this.superCinematicTimer > 0 && actor.action === 'super') {
            actor.actionDuration = Math.max(actor.actionDuration, syncedDur);
            this.superCinematicTimer = Math.max(this.superCinematicTimer, remainFromNow);
            this.superCinematicTotal = Math.max(this.superCinematicTotal, syncedDur);
            this.superVfx.extendActiveDuration(syncedDur);
            const otherOpp = this.actors[idx === 0 ? 1 : 0];
            if (otherOpp && otherOpp.action === 'knockdown') {
              const remain = Math.max(0, remainFromNow - 0.15);
              otherOpp.actionDuration = Math.max(
                otherOpp.actionDuration,
                otherOpp.actionTimer + remain
              );
            }
          }
          if (this.bubbleTimers[idx] > 0) {
            this.bubbleTimers[idx] = Math.max(this.bubbleTimers[idx], remainFromNow);
          }
          if (this.calloutTimer > 0) {
            this.calloutTimer = Math.max(this.calloutTimer, remainFromNow - 0.15);
          }
        }
      );

      this.superPendingVfx = {
        fighterId: actor.config.id,
        casterPos: new THREE.Vector3(actor.body.position.x, actor.body.position.y, 0),
        targetPos: new THREE.Vector3(opponent.body.position.x, opponent.body.position.y, 0),
        durationSec: superDur,
      };

      this.emitHudSnapshot();
      return;
    }

    if (btn === 'grab') {
      this.tryExecutePatkiGrab(idx);
      return;
    }

    if (
      ['hitstun', 'grabbed', 'knockdown', 'kick', 'sweep', 'grab', 'super'].includes(actor.action)
    ) {
      return;
    }

    const input = this.readMoveInput(idx);
    const isCpuActor = idx === 1 && this.matchMode !== 'online_2p' && this.matchMode !== 'training';
    const oppDir = opponent.body.position.x >= actor.body.position.x ? 1 : -1;
    // Human players can freely punch, kick, sweep, and jump-kick LEFT or RIGHT based on held input or current facing
    const lungeDir = isCpuActor
      ? oppDir
      : Math.abs(input.x) > 0.12
        ? Math.sign(input.x)
        : dirSign;
    actor.facingYaw = lungeDir * (Math.PI / 2);
    const isForward = Math.sign(input.x) === dirSign;

    if (btn === 'punch') {
      if (
        (actor.action === 'punch1' || actor.action === 'punch2') &&
        actor.actionTimer < actor.actionDuration * 0.52
      ) {
        return;
      }

      const isGroundedNow = actor.body.position.y <= 0.34;
      const isCrouchStrike = input.crouch && isGroundedNow;
      if (isCrouchStrike) {
        // Rising Crouch Uppercut (deep kneel -> high launching vertical fist)
        actor.punchComboStep = 0;
        actor.action = 'punch3';
        actor.isCrouchAttack = true;
        actor.actionTimer = 0;
        actor.actionDuration = 0.36;
        actor.punchChainWindow = 0.36;
        actor.hasHitThisSwing = false;
        actor.hasPlayedWhiff = false;
        actor.lungeRemaining = 0.32;
        actor.lungeDir = lungeDir;
        actor.body.velocity.x *= 0.25;
        return;
      }

      if (input.jump && isGroundedNow) {
        // Instant Up + Punch launches straight into a flying diving punch!
        actor.punchComboStep = 0;
        actor.isCrouchAttack = false;
        actor.action = 'punch3';
        actor.actionTimer = 0;
        actor.actionDuration = 0.36;
        actor.punchChainWindow = 0.28;
        actor.hasHitThisSwing = false;
        actor.hasPlayedWhiff = false;
        actor.lungeRemaining = 0.36;
        actor.lungeDir = lungeDir;
        actor.body.velocity.y = Math.max(actor.body.velocity.y, 9.6);
        actor.body.velocity.x = lungeDir * 4.2;
        soundEngine.playJumpDash();
        return;
      }

      actor.isCrouchAttack = false;
      if (isForward && actor.punchChainWindow <= 0) {
        // Signature Heavy Lunge Punch with 0.35-unit forward contact step
        actor.punchComboStep = 0;
        actor.action = 'punch3';
        actor.actionTimer = 0;
        actor.actionDuration = 0.34;
        actor.punchChainWindow = 0.3;
        actor.hasHitThisSwing = false;
        actor.hasPlayedWhiff = false;
        actor.lungeRemaining = 0.35;
        actor.lungeDir = lungeDir;
        this.pushCallout('POWER PUNCH!', '#38bdf8');
        return;
      }

      if (actor.punchChainWindow > 0 && actor.punchComboStep === 1) {
        actor.punchComboStep = 2;
        actor.action = 'punch2';
      } else if (actor.punchChainWindow > 0 && actor.punchComboStep === 2) {
        actor.punchComboStep = 0;
        actor.action = 'punch3';
      } else {
        actor.punchComboStep = 1;
        actor.action = 'punch1';
      }
      actor.actionTimer = 0;
      actor.actionDuration = actor.action === 'punch3' ? 0.32 : 0.24;
      actor.punchChainWindow = 0.55;
      actor.hasHitThisSwing = false;
      actor.hasPlayedWhiff = false;
      actor.lungeRemaining = 0.35;
      actor.lungeDir = lungeDir;
    } else if (btn === 'kick') {
      // Allow J + J + K combo chain from punch1/punch2!
      const chainingFromPunch =
        (actor.action === 'punch1' || actor.action === 'punch2') &&
        actor.actionTimer >= actor.actionDuration * 0.45;
      if (actor.action === 'punch3') return;
      if (!chainingFromPunch && (actor.action === 'punch1' || actor.action === 'punch2')) return;

      const isGroundedNow = actor.body.position.y <= 0.34;
      // Low Sweep Attack (Down + Kick)
      if (input.crouch && isGroundedNow) {
        actor.action = 'sweep';
        actor.isCrouchAttack = true;
        actor.actionTimer = 0;
        actor.actionDuration = 0.44;
        actor.hasHitThisSwing = false;
        actor.hasPlayedWhiff = false;
        actor.lungeRemaining = 0.42;
        actor.lungeDir = lungeDir;
        return;
      }

      // High Flying Jump Kick (Up + Kick from ground OR mid-air)
      const isUpKick = input.jump || !isGroundedNow;
      actor.isCrouchAttack = false;
      actor.action = 'kick';
      actor.actionTimer = 0;
      actor.actionDuration = isUpKick ? 0.46 : isForward ? 0.42 : 0.36;
      actor.hasHitThisSwing = false;
      actor.hasPlayedWhiff = false;
      actor.lungeRemaining = isUpKick ? 0.46 : 0.38;
      actor.lungeDir = lungeDir;
      if (input.jump && isGroundedNow) {
        actor.body.velocity.y = Math.max(actor.body.velocity.y, 10.6);
        actor.body.velocity.x = lungeDir * 4.6;
        soundEngine.playJumpDash();
      } else if (isForward && isGroundedNow) {
        actor.body.velocity.y = Math.max(actor.body.velocity.y, 3.4);
      }
    }
  }

  private readLocalMoveInput(): { x: number; jump: boolean; crouch: boolean; block: boolean } {
    let x = this.virtualInput.moveX;
    if (this.virtualInput.left) x -= 1;
    if (this.virtualInput.right) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const jump =
      this.virtualInput.jump ||
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      this.virtualInput.moveZ < -0.38;
    const crouch =
      this.virtualInput.moveZ > 0.24 ||
      this.keys.has('KeyS') ||
      this.keys.has('ArrowDown');
    const block =
      this.virtualInput.blocking ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has('KeyB') ||
      this.keys.has('KeyE');
    return { x: THREE.MathUtils.clamp(x, -1, 1), jump, crouch, block };
  }

  private readMoveInput(idx: 0 | 1): { x: number; jump: boolean; crouch: boolean; block: boolean } {
    if (this.matchMode === 'online_2p') {
      if (idx === this.localPlayerIndex) {
        return this.readLocalMoveInput();
      }
      return {
        x: this.remoteInput.x,
        jump: this.remoteInput.jump,
        crouch: false,
        block: this.remoteInput.block,
      };
    }

    if (idx === 0) {
      return this.readLocalMoveInput();
    }

    const ai = this.actors[1];
    if (!ai) return { x: 0, jump: false, crouch: false, block: false };
    return { x: ai.aiDesiredX, jump: ai.aiWantsJump, crouch: false, block: ai.aiWantsBlock };
  }

  private updateAI(dt: number): void {
    if (this.matchMode === 'training') {
      const ai = this.actors[1];
      if (ai) {
        ai.aiDesiredX = 0;
        ai.aiWantsJump = false;
        ai.aiWantsBlock = false;
      }
      return;
    }
    if (
      this.matchMode === 'online_2p' ||
      this.matchPhase !== 'fighting' ||
      this.finalBlowActive
    )
      return;
    const ai = this.actors[1];
    const p1 = this.actors[0];
    if (!ai?.body || !p1?.body) return;

    ai.aiThinkTimer -= dt;
    if (ai.aiThinkTimer > 0) return;

    const isImpossible =
      this.aiDifficulty === 'impossible' || ai.isBoss || this.matchMode === 'daily_fight';
    const isHard = this.aiDifficulty === 'hard';
    const isMed = this.aiDifficulty === 'medium';

    // Reaction interval: near-human-limit on Hard, lightning fast on Impossible/Boss/Daily, fair on Normal
    const thinkRate = isImpossible ? 0.025 : isHard ? 0.048 : isMed ? 0.2 : 0.38;
    ai.aiThinkTimer = thinkRate;

    const dx = p1.body.position.x - ai.body.position.x;
    const dist = Math.abs(dx);
    const dirX = dx >= 0 ? 1 : -1;

    // Instant SHAKTI punish when full (once per round, respected inside triggerCombatButton)
    if (
      ai.superMeter >= 100 &&
      dist < (isImpossible ? 6.2 : isHard ? 5.6 : 4.8) &&
      Math.random() < (isImpossible ? 1.0 : isHard ? 0.98 : isMed ? 0.65 : 0.28)
    ) {
      this.triggerCombatButton(1, 'super');
      return;
    }

    const p1Attacking = ['punch1', 'punch2', 'punch3', 'kick', 'sweep'].includes(p1.action);
    const p1Airborne = p1.body.position.y > 0.35;
    const blockChance = isImpossible ? 0.93 : isHard ? 0.84 : isMed ? 0.34 : 0.14;

    // Reactively guard close/mid incoming attacks (and evade/punish sweeps aggressively on Hard/Impossible)
    if (
      p1Attacking &&
      p1.action !== 'sweep' &&
      dist < (isImpossible ? 2.85 : isHard ? 2.65 : 2.35) &&
      (ai.action === 'idle' || ai.action === 'move' || ai.action === 'block') &&
      Math.random() < blockChance
    ) {
      ai.aiWantsBlock = true;
      ai.aiDesiredX = 0;
      ai.aiWantsJump = false;
      return;
    }
    ai.aiWantsBlock = false;

    // Punish whiffing opponent instantly on Hard / Impossible
    if (
      (isHard || isImpossible) &&
      p1Attacking &&
      !p1.hasHitThisSwing &&
      dist > 1.3 &&
      dist < 2.35 &&
      Math.random() < (isImpossible ? 0.82 : 0.62)
    ) {
      ai.aiDesiredX = dirX;
      this.triggerCombatButton(1, 'kick');
      return;
    }

    // Jump-in mixups when mid/far or cleanly jump over incoming low sweeps
    ai.aiWantsJump =
      (dist > (isImpossible ? 2.95 : isHard ? 3.2 : 3.6) &&
        Math.random() < (isImpossible ? 0.48 : isHard ? 0.34 : isMed ? 0.11 : 0.06)) ||
      (p1.action === 'sweep' &&
        dist < 2.25 &&
        Math.random() < (isImpossible ? 0.9 : isHard ? 0.72 : isMed ? 0.15 : 0.05));

    // Tight combo follow-up on hit (Hard chains like a real tournament player!)
    if (
      (ai.action === 'punch1' || ai.action === 'punch2') &&
      ai.hasHitThisSwing &&
      dist < 1.65 &&
      Math.random() < (isImpossible ? 0.99 : isHard ? 0.95 : isMed ? 0.52 : 0.25)
    ) {
      if (ai.action === 'punch2' && Math.random() < (isImpossible ? 0.72 : isHard ? 0.58 : 0.42)) {
        this.triggerCombatButton(1, 'kick');
      } else {
        this.triggerCombatButton(1, 'punch');
      }
      return;
    }

    // Anti-air punish when player jumps in close
    if (
      p1Airborne &&
      dist < (isImpossible ? 2.2 : isHard ? 1.98 : 1.65) &&
      Math.random() < (isImpossible ? 0.96 : isHard ? 0.84 : isMed ? 0.24 : 0.08)
    ) {
      this.triggerCombatButton(1, 'kick');
      return;
    }

    if (dist > 1.28) {
      ai.aiDesiredX = dirX;
      // Advancing kick / flying pressure
      if (
        dist < (isImpossible ? 2.55 : isHard ? 2.3 : 1.95) &&
        Math.random() < (isImpossible ? 0.65 : isHard ? 0.48 : isMed ? 0.11 : 0.04)
      ) {
        this.triggerCombatButton(1, 'kick');
      }
    } else {
      ai.aiDesiredX = dirX * (isImpossible ? 0.82 : isHard ? 0.72 : 0.24);
      const attackChance = isImpossible ? 0.99 : isHard ? 0.97 : isMed ? 0.66 : 0.42;
      if (Math.random() < attackChance) {
        if (
          p1.isBlocking &&
          Math.random() < (isImpossible ? 0.95 : isHard ? 0.88 : isMed ? 0.35 : 0.16)
        ) {
          this.triggerCombatButton(1, 'grab');
        } else if (Math.random() < (isImpossible ? 0.3 : isHard ? 0.24 : isMed ? 0.08 : 0.02)) {
          this.triggerCombatButton(1, 'grab');
        } else if (Math.random() < (isImpossible ? 0.52 : isHard ? 0.44 : isMed ? 0.26 : 0.2)) {
          this.triggerCombatButton(1, 'kick');
        } else {
          this.triggerCombatButton(1, 'punch');
        }
      }
    }
  }

  private resolveCombatHits(): void {
    if (this.finalBlowActive || this.activeGrabSeq) return;
    const a1 = this.actors[0];
    const a2 = this.actors[1];
    if (!a1?.body || !a2?.body) return;

    const pairs: [FighterActor, FighterActor, 0 | 1][] = [
      [a1, a2, 0],
      [a2, a1, 1],
    ];

    for (const [attacker, defender, attackerIdx] of pairs) {
      if (attacker.hasHitThisSwing) continue;
      const act = attacker.action;
      if (!['punch1', 'punch2', 'punch3', 'kick', 'sweep', 'super'].includes(act)) continue;
      if (!attacker.body || !defender.body) continue;
      if (defender.action === 'super' && act !== 'super') continue;
      if (defender.invulnTimer > 0 && act !== 'super') continue;

      const prog = attacker.actionTimer / Math.max(0.01, attacker.actionDuration);
      if (act === 'super') {
        if (prog < 0.12) continue;
      } else if (prog < 0.24 || prog > 0.85) {
        continue;
      }

      const dx = defender.body.position.x - attacker.body.position.x;
      const dy = Math.abs(defender.body.position.y - attacker.body.position.y);
      const distX = Math.abs(dx);

      // Strict melee hitboxes tuned to match flying jump kicks & low floor sweeps cleanly
      const isKickMove = act === 'kick' || act === 'sweep';
      const isAirKickCheck = act === 'kick' && attacker.body.position.y > 0.32;
      const maxDistX =
        act === 'super'
          ? 22.0
          : isAirKickCheck
            ? 1.65
            : act === 'sweep'
              ? 1.54
              : act === 'kick'
                ? 1.42
                : act === 'grab'
                  ? 1.32
                  : attacker.isCrouchAttack
                    ? 1.36
                    : 1.18;
      const maxDistY =
        act === 'super'
          ? 99.0
          : isAirKickCheck
            ? 1.65
            : isKickMove
              ? 1.25
              : 1.12;

      let canHit = distX <= maxDistX && dy <= maxDistY;
      // Low sweep misses high-jumping defenders
      if (act === 'sweep' && defender.body.position.y > 0.65) canHit = false;

      if (canHit && act !== 'super' && distX > 0.15) {
        const fx = Math.sin(attacker.facingYaw) >= 0 ? 1 : -1;
        if (Math.sign(dx) !== fx) canHit = false;
      }

      if (!canHit) {
        if (act !== 'super' && !attacker.hasPlayedWhiff && prog >= 0.48) {
          attacker.hasPlayedWhiff = true;
          soundEngine.playWhiffWhoosh(isKickMove);
        }
        continue;
      }

      attacker.hasHitThisSwing = true;

      const dirX = distX > 0.05 ? Math.sign(dx) : Math.sin(attacker.facingYaw) >= 0 ? 1 : -1;
      const defenderIdx: 0 | 1 = attackerIdx === 0 ? 1 : 0;

      const impactPos = new THREE.Vector3(
        (attacker.body.position.x + defender.body.position.x) * 0.5,
        Math.max(defender.body.position.y, 0) +
          (act === 'sweep' ? 0.35 : attacker.isCrouchAttack ? 0.62 : 1.1),
        0
      );

      const isGrab = false;
      const isSuper = act === 'super';
      const isSweep = act === 'sweep';
      const isCrouchUppercut = act === 'punch3' && attacker.isCrouchAttack;
      const isAirAttack =
        attacker.body.position.y > 0.32 &&
        (act === 'kick' || act === 'punch1' || act === 'punch2' || act === 'punch3');
      const isAirKick = isAirAttack && act === 'kick';
      // Standing/back block stops standing punches/kicks, while Grab & Super bypass block and Sweep trips standing block!
      const blocked =
        !isGrab &&
        !isSuper &&
        !isSweep &&
        (defender.isBlocking || defender.isBackBlocking);

      const isCounter =
        !isSuper &&
        !blocked &&
        ['punch1', 'punch2', 'punch3', 'kick', 'sweep', 'grab'].includes(defender.action);

      const powerFactor = 0.8 + attacker.config.stats.power * 0.05;
      const defenseFactor = Math.max(0.68, 1.12 - defender.config.stats.defense * 0.032);
      let dmg =
        act === 'super'
          ? 30
          : act === 'kick'
            ? 13
            : act === 'sweep'
              ? 11
              : act === 'punch3'
                ? isCrouchUppercut
                  ? 13
                  : 11
                : 6;
      dmg *= powerFactor * defenseFactor;
      const isImpossibleAttacker =
        attackerIdx === 1 &&
        this.matchMode !== 'online_2p' &&
        (this.aiDifficulty === 'impossible' || attacker.isBoss || this.matchMode === 'daily_fight');
      const isHardAttacker =
        attackerIdx === 1 &&
        this.matchMode !== 'online_2p' &&
        !isImpossibleAttacker &&
        this.aiDifficulty === 'hard';
      if (isImpossibleAttacker) dmg *= 1.26;
      else if (isHardAttacker) dmg *= 1.15;
      if (isCounter) dmg *= 1.2;
      // Active Block Shield reduces incoming damage by 85%
      if (blocked) dmg *= 0.15;

      const isTraining = this.matchMode === 'training';
      if (isTraining) {
        defender.health = Math.max(1, defender.health - dmg);
      } else {
        defender.health = Math.max(0, defender.health - dmg);
      }
      const isLethalHit = !isTraining && defender.health <= 0;

      if (isCounter) {
        this.superVfx.spawnCounterRing(impactPos.x, impactPos.y, 0.38);
      }

      if (isSuper) {
        soundEngine.playSuperImpact();
        soundEngine.playCrowdCheer(1.0);
        triggerHaptic('knockdown');
        this.hitstopTimer = 0.16;
        this.cameraShake = 0.9;
        if (attackerIdx === 0) this.missionSupersLanded += 1;
        if (!isLethalHit) {
          this.pushCallout(
            attacker.config.id === 'carryminati' ? 'ROASTED!' : 'SHAKTI KNOCKDOWN!',
            '#facc15'
          );
          this.calloutTimer = Math.max(this.calloutTimer, 2.2);
        }
      } else if (isGrab) {
        soundEngine.playGrab();
        triggerHaptic('heavy');
        this.hitstopTimer = 0.09;
        this.cameraShake = 0.42;
        this.pushCallout('GUARD BREAK!', '#34d399');
        this.liveTicker = `SLAM! ${attacker.config.name} breaks guard with a throw!`;
        this.trollComment = `@ChaiSuttaFan: ${defender.config.name} ka guard toot gaya bhai!`;
      } else if (blocked && !isLethalHit) {
        soundEngine.playBlock();
        triggerHaptic('block');
        this.hitstopTimer = 0.04;
        this.cameraShake = 0.1;
        this.superVfx.spawnBlockShield(
          defender.body.position.x,
          Math.max(defender.body.position.y, 0) + 1.15,
          -dirX
        );
        this.pushCallout('BLOCKED', '#38bdf8');
        this.pushFloatingCallout('BLOCK!', '#38bdf8', 'block', defender.body.position.x, 2.08);
        this.trollComment = `@KeyboardWarrior: Solid defence by ${defender.config.name}!`;
      } else if (isSweep) {
        soundEngine.playKick();
        soundEngine.playHeavyThud(1.05);
        triggerHaptic('knockdown');
        this.hitstopTimer = 0.08;
        this.cameraShake = 0.36;
        this.superVfx.spawnGroundShockwave(impactPos.x, '#facc15', 3.1, 0.5);
        this.physics.spawnDustRing(new THREE.Vector3(impactPos.x, 0, 0), 16, 0.28, 3.8);
        const callText = isCounter ? 'COUNTER!' : 'SWEEP TRIP!';
        this.pushCallout(callText, isCounter ? '#facc15' : '#fb923c');
        this.pushFloatingCallout(
          callText,
          isCounter ? '#facc15' : '#fb923c',
          isCounter ? 'counter' : 'move',
          attacker.body.position.x,
          2.1
        );
        this.liveTicker = `LOW SWEEP! ${attacker.config.name} trips ${defender.config.name}!`;
        this.trollComment = `@MemeBazar: BHAI SWEEP OP! Seedha zameen pe gira!`;
      } else if (act === 'kick') {
        soundEngine.playKick();
        soundEngine.playHeavyThud(isAirKick ? 1.18 : 0.92);
        triggerHaptic(isAirKick ? 'knockdown' : 'heavy');
        this.hitstopTimer = isAirKick ? 0.095 : 0.088;
        this.cameraShake = isAirKick ? 0.48 : 0.42;
        if (isAirKick) {
          this.superVfx.spawnCounterRing(impactPos.x, impactPos.y, 0.56);
          soundEngine.playCrowdCheer(0.82);
        }
        const moveLabel = this.getMoveCalloutLabel(attacker, act, isCrouchUppercut, isAirAttack);
        this.pushFloatingCallout(
          isCounter ? 'COUNTER!' : moveLabel,
          isCounter ? '#facc15' : '#fb923c',
          isCounter ? 'counter' : 'move',
          attacker.body.position.x,
          2.12
        );
        if (isCounter) {
          this.pushCallout('COUNTER!', '#facc15');
        } else if (isAirKick) {
          this.pushCallout('FLYING KICK!', '#f97316');
          this.trollComment = `@ShowdownLive: KYA FLYING KICK THA YAR!!`;
        } else {
          this.pushCallout(moveLabel, '#fb923c');
        }
      } else {
        const step = act === 'punch3' ? 3 : act === 'punch2' ? 2 : 1;
        soundEngine.playPunch(step);
        if (isCrouchUppercut || step === 3) {
          soundEngine.playHeavyThud(isCrouchUppercut ? 1.12 : 0.8);
          triggerHaptic(isCrouchUppercut ? 'knockdown' : 'medium');
        } else {
          triggerHaptic('light');
        }
        this.hitstopTimer = isCrouchUppercut ? 0.092 : step === 3 ? 0.075 : 0.042;
        this.cameraShake = isCrouchUppercut ? 0.44 : step === 3 ? 0.32 : 0.16;
        const moveLabel = this.getMoveCalloutLabel(attacker, act, isCrouchUppercut, isAirAttack);
        this.pushFloatingCallout(
          isCounter ? 'COUNTER!' : moveLabel,
          isCounter || isCrouchUppercut ? '#facc15' : '#38bdf8',
          isCounter ? 'counter' : 'move',
          attacker.body.position.x,
          2.08
        );
        if (isCrouchUppercut) {
          this.superVfx.spawnGroundShockwave(impactPos.x, '#facc15', 3.4, 0.56);
          this.physics.spawnLandingDust(new THREE.Vector3(attacker.body.position.x, 0, 0), 12);
          this.pushCallout(isCounter ? 'COUNTER!' : moveLabel, '#facc15');
        } else if (isCounter) {
          this.pushCallout('COUNTER!', '#facc15');
        } else if (step === 3) {
          this.pushCallout(moveLabel, '#f59e0b');
        }
      }

      if (isLethalHit) {
        triggerHaptic('ko');
      } else if (
        !isTraining &&
        defender.health / Math.max(1, defender.maxHealth) < 0.25 &&
        !this.lowHpGaspPlayed[defenderIdx]
      ) {
        this.lowHpGaspPlayed[defenderIdx] = true;
        soundEngine.playCrowdGasp();
        this.crowdExcitement = Math.max(this.crowdExcitement, 0.85);
      }

      const strikeDirX = defender.body.position.x >= attacker.body.position.x ? 1 : -1;
      if (!blocked || isLethalHit) {
        if (isLethalHit) {
          this.cameraFovPunch = Math.max(this.cameraFovPunch, 4.8);
          this.cameraRollPunch = -strikeDirX * 0.045;
          this.exposurePulse = Math.max(this.exposurePulse, 0.34);
        } else if (isSuper) {
          this.cameraFovPunch = Math.max(this.cameraFovPunch, 4.0);
          this.exposurePulse = Math.max(this.exposurePulse, 0.28);
        } else if (isCounter || isCrouchUppercut || isAirKick) {
          this.cameraFovPunch = Math.max(this.cameraFovPunch, 2.8);
          this.cameraRollPunch = -strikeDirX * 0.026;
          this.exposurePulse = Math.max(this.exposurePulse, 0.16);
        } else if (act === 'kick' || isSweep || act === 'punch3') {
          this.cameraFovPunch = Math.max(this.cameraFovPunch, 1.8);
          this.cameraRollPunch = -strikeDirX * 0.016;
          this.exposurePulse = Math.max(this.exposurePulse, 0.1);
        }
      }

      const useEmeraldSparks = this.progression.unlockedEmeraldCrown && this.progression.useEmeraldAura;
      const useRubySparks = this.progression.unlockedRuby && this.progression.useRubySparks;
      const useGold = this.progression.unlockedGold && this.progression.useGoldenSparks;
      const sparkTint = useEmeraldSparks ? 0x10b981 : useRubySparks ? 0xe11d48 : undefined;
      const baseSparkCount = isLethalHit ? 34 : isSuper ? 26 : blocked ? 6 : act === 'kick' || isCrouchUppercut ? 16 : 12;
      if (attackerIdx === this.localPlayerIndex && this.p1HitEffect) {
        this.physics.spawnCustomHitEffect(
          impactPos,
          this.p1HitEffect.colors,
          baseSparkCount + this.p1HitEffect.sparkCountBonus,
          this.p1HitEffect.ringColor,
          this.p1HitEffect.scaleBoost * (isLethalHit ? 1.25 : 1),
          blocked ? -strikeDirX * 0.45 : strikeDirX
        );
      } else {
        this.physics.spawnHitSparks(
          impactPos,
          useGold || isLethalHit,
          baseSparkCount,
          sparkTint,
          blocked ? -strikeDirX * 0.45 : strikeDirX
        );
      }

      if (!isSuper) {
        if (isTraining) {
          attacker.superMeter = Math.min(100, attacker.superMeter + 12);
        } else {
          const isHeavyStrike = act === 'kick' || isSweep || act === 'punch3' || isCrouchUppercut || isAirKick;
          const attackerGain = blocked ? 3 : isHeavyStrike ? 10 : 7;
          const defenderGain = blocked ? 1 : 3;
          this.awardCombatShakti(attacker, attackerIdx === this.localPlayerIndex, attackerGain);
          this.awardCombatShakti(defender, defenderIdx === this.localPlayerIndex, defenderGain);
        }
      } else if (!isTraining) {
        this.awardCombatShakti(defender, defenderIdx === this.localPlayerIndex, 4);
      }

      if (!blocked || isLethalHit) {
        if (attackerIdx === this.localPlayerIndex && !isTraining) {
          this.callbacks.onCombatStat?.('hit');
          if (isSweep) {
            this.callbacks.onCombatStat?.('sweep');
          } else if (isCrouchUppercut) {
            this.callbacks.onCombatStat?.('uppercut');
          } else if (isAirAttack) {
            this.callbacks.onCombatStat?.('air_attack');
          } else if (act === 'kick') {
            this.callbacks.onCombatStat?.('kick');
          } else if (act === 'punch1' || act === 'punch2' || act === 'punch3') {
            this.callbacks.onCombatStat?.('punch');
          }
        }
        const hitDmg = Math.round(dmg);
        attacker.combo += 1;
        if (attackerIdx === this.localPlayerIndex && !isTraining && attacker.combo === 5) {
          this.callbacks.onCombatStat?.('combo5');
        }
        attacker.comboDamage += hitDmg;
        attacker.comboResetTimer = isTraining ? 2.6 : 2.0;

        if (isTraining && attackerIdx === 0) {
          this.trainingLastHitDamage = hitDmg;
          this.trainingDummyHealTimer = 1.15;
          if (isSuper) this.trainingSuperUsedInCombo = true;
          this.trainingBestCombo = Math.max(this.trainingBestCombo, attacker.combo);
          this.trainingBestDamage = Math.max(this.trainingBestDamage, Math.round(attacker.comboDamage));

          const ch = COMBO_CHALLENGES[this.trainingChallengeIndex];
          if (
            ch &&
            attacker.combo >= ch.targetHits &&
            attacker.comboDamage >= ch.targetDamage &&
            (!ch.requiresSuper || this.trainingSuperUsedInCombo) &&
            this.trainingJustCompletedTimer <= 0
          ) {
            if (!this.trainingCompletedIds.includes(ch.id)) {
              this.trainingCompletedIds = [...this.trainingCompletedIds, ch.id];
            }
            this.trainingJustCompletedTitle = ch.title;
            this.trainingJustCompletedTimer = 2.6;
            soundEngine.playUnlockFanfare('gold');
            this.pushCallout(`TRIAL CLEARED: ${ch.title.toUpperCase()}!`, '#10b981');
            this.calloutTimer = 2.2;
          }
        }

        if (attacker.combo >= 2 || isSuper || isGrab || act === 'kick' || act === 'punch3' || isLethalHit) {
          this.crowdExcitement = Math.max(
            this.crowdExcitement,
            attacker.combo >= 3 || isSuper || isLethalHit ? 1.0 : 0.72
          );
          this.crowdCheerTeam = attackerIdx === 0 ? 'p1' : 'p2';
          if (attacker.combo === 3) {
            soundEngine.playCrowdCheer(0.75);
          }
        }
        if (attackerIdx === 0 && attacker.combo > this.p1MaxComboInMatch) {
          this.p1MaxComboInMatch = attacker.combo;
        }
        if (!isLethalHit && attacker.combo >= 3) {
          this.pushCallout(`CLUTCH ${attacker.combo}x!`, '#facc15');
          this.liveTicker = `TRENDING: ${attacker.config.name} lands a ${attacker.combo}x Combo!`;
          this.trollComment = `@SuperChatOP: ${attacker.combo}x COMBO!! ${attacker.config.name} ON FIRE!`;
          if (
            this.matchMode !== 'online_2p' &&
            this.matchPhase === 'fighting' &&
            this.actors[0]?.body &&
            this.actors[1]?.body
          ) {
            const needHeal =
              this.actors[0].health / Math.max(1, this.actors[0].maxHealth) < 0.55 ||
              this.actors[1].health / Math.max(1, this.actors[1].maxHealth) < 0.55;
            const spawned = this.powerUps.trySpawnFromCrowd(
              this.actors[0].body.position.x,
              this.actors[1].body.position.x,
              needHeal
            );
            if (spawned) {
              soundEngine.playCrowdCheer(0.65);
              if (spawned === 'chai') {
                this.pushCallout('CROWD THREW CHAI!', '#34d399');
              } else {
                this.pushCallout('SHAKTI ORB DROP!', '#facc15');
              }
            }
          }
        }
        const otherIdx: 0 | 1 = attackerIdx === 0 ? 1 : 0;
        if (
          !isLethalHit &&
          !isSuper &&
          this.superCinematicTimer <= 0 &&
          this.bubbleTimers[attackerIdx] <= 0 &&
          this.tauntCooldowns[attackerIdx] <= 0 &&
          (act === 'punch3' || act === 'kick' || act === 'sweep' || attacker.combo >= 2)
        ) {
          this.showFighterBubble(attackerIdx, 'taunt', 2.25);
          this.tauntCooldowns[attackerIdx] = 8.5;
          this.tauntCooldowns[otherIdx] = Math.max(this.tauntCooldowns[otherIdx], 3.2);
        }
        defender.hitFlashTimer = isLethalHit ? 0.36 : isSuper ? 0.34 : 0.22;
        defender.hitKind = isCrouchUppercut || isAirKick ? 'high' : isSweep || attacker.isCrouchAttack ? 'low' : 'mid';
        defender.action = isLethalHit
          ? 'hitstun'
          : isSuper
            ? 'knockdown'
            : isGrab
              ? 'grabbed'
              : isSweep || isCrouchUppercut || isAirKick || act === 'kick'
                ? 'knockdown'
                : 'hitstun';
        if (isSuper || isCrouchUppercut || isAirKick || isSweep) {
          defender.isBlocking = false;
          defender.isBackBlocking = false;
          defender.wasAirborne = true;
        }
        defender.actionTimer = 0;
        defender.actionDuration = isLethalHit
          ? 0.24
          : isSuper
            ? Math.max(1.85, this.superCinematicTimer - 0.15)
            : isAirKick
              ? 0.78
              : isCrouchUppercut
                ? 0.78
                : isSweep
                  ? 0.78
                  : isGrab
                    ? 0.52
                    : act === 'kick'
                      ? 0.68
                      : 0.26;
      }

      // Mass-aware Newtonian impact impulses (heavier fighters feel planted, heavy kicks carry heavy grounded drive & recoil)
      const attackerMass = attacker.config.stats.massKg || 72;
      const defenderMass = Math.max(48, defender.body.mass || 72);
      const massResistance = Math.pow(76 / defenderMass, 0.72);
      const attackerMomentum =
        0.92 + ((attackerMass - 68) / 135) + (attacker.config.stats.power - 5) * 0.028;

      let knockSpeed = isSuper
        ? 14.5
        : isGrab
          ? 10.0
          : isAirKick
            ? 9.8
            : isCrouchUppercut
              ? 4.2
              : isSweep
                ? 4.6
                : act === 'kick'
                  ? 7.8
                  : act === 'punch3'
                    ? 7.2
                    : blocked
                      ? 3.4
                      : 3.6;
      let liftY = isSuper
        ? 7.8
        : isGrab
          ? 5.3
          : isCrouchUppercut
            ? 9.4
            : isSweep
              ? 5.8
              : act === 'kick'
                ? isAirKick
                  ? 5.6
                  : 2.6
                : act === 'punch3'
                  ? isAirAttack
                    ? 3.2
                    : 2.15
                  : blocked
                    ? 0
                    : 0;

      if (isLethalHit) {
        knockSpeed = Math.max(knockSpeed, 10.6);
        liftY = Math.max(liftY, 5.4);
      }

      const targetVx = dirX * knockSpeed * attackerMomentum * massResistance;
      const dvx = targetVx - defender.body.velocity.x;
      const targetVy =
        liftY > 0
          ? Math.max(defender.body.velocity.y, liftY * (0.86 + 0.14 * massResistance))
          : defender.body.velocity.y;
      const dvy = Math.max(0, targetVy - defender.body.velocity.y);
      this.physics.applyImpactImpulse(defender.body, dvx * defenderMass, dvy * defenderMass);

      // Newton 3rd-law foot-plant recoil on heavy grounded strikes
      if (!isSuper && !isGrab && (act === 'punch3' || act === 'kick') && attacker.body.position.y <= 0.2) {
        const recoilScale = act === 'kick' ? 1.55 : 1.35;
        this.physics.applyImpactImpulse(attacker.body, -dirX * attackerMass * recoilScale, 0);
      }

      if (isLethalHit) {
        const isMatchWin = attacker.roundsWon + 1 >= 2;
        const finisherCombo = attacker.combo;
        this.finalBlowActive = true;
        this.finalBlowTimer = 0;
        this.finalBlowWinnerIdx = attackerIdx;
        this.finalBlowLoserIdx = attackerIdx === 0 ? 1 : 0;
        this.finalBlowDir = dirX;
        this.finalBlowImpactPos.copy(impactPos);
        this.finalBlowWasSuper = isSuper || this.superCinematicTimer > 0;
        this.finalBlowIsMatchWin = isMatchWin;
        this.finalBlowDuration = isMatchWin ? 1.55 : 1.3;
        this.finalBlowComboCount = finisherCombo;
        this.finalBlowLoserCollapsed = false;
        this.koOutcomeLabel =
          this.matchMode === 'training'
            ? ''
            : attackerIdx === this.localPlayerIndex
              ? 'YOU WIN!'
              : 'YOU LOSE!';
        this.finalBlowVariant =
          (this.round + finisherCombo + (act === 'kick' ? 1 : act === 'super' ? 2 : 0)) % 3;

        this.superCinematicTimer = 0;
        this.superFreezeTimer = 0;
        this.superPendingVfx = null;
        if (!this.finalBlowWasSuper) {
          soundEngine.stopActiveVoice();
        }
        this.hitstopTimer = isMatchWin ? 0.18 : 0.14;
        this.cameraShake = isMatchWin ? 0.96 : 0.85;
        this.bubbleTimers = [0, 0];
        this.fighterBubbles[0].visible = false;
        this.fighterBubbles[1].visible = false;

        this.victoryParticles.triggerImpactFinisherBurst(
          impactPos,
          attacker.config.accentColor,
          attacker.config.primaryColor,
          isMatchWin
        );
        if (isMatchWin) {
          if (attackerIdx === this.localPlayerIndex && this.p1HitEffect) {
            this.physics.spawnCustomHitEffect(
              impactPos,
              this.p1HitEffect.colors,
              40 + this.p1HitEffect.sparkCountBonus,
              this.p1HitEffect.ringColor,
              this.p1HitEffect.scaleBoost * 1.2
            );
          } else {
            this.physics.spawnHitSparks(impactPos, true, 40, sparkTint);
          }
        }

        const koLabel =
          isMatchWin && finisherCombo >= 2
            ? `${finisherCombo}x COMBO K.O.!!`
            : isMatchWin
              ? 'FINAL K.O.!!'
              : 'K.O.!!';
        this.pushCallout(koLabel, isMatchWin ? '#facc15' : '#ef4444');
        this.liveTicker = isMatchWin
          ? `MATCH FINISHER: ${attacker.config.name} lands a ${finisherCombo >= 2 ? `${finisherCombo}x combo ` : ''}knockout!`
          : `FINAL BLOW: ${attacker.config.name} delivers a cinematic knockout!`;
        this.trollComment = isMatchWin
          ? `@ReplayHD: ${finisherCombo >= 2 ? `${finisherCombo}x COMBO ` : ''}FINAL FINISH!! STADIUM HILA DIYA!!`
          : `@ReplayHD: SLOW-MO K.O.!! KYA SHOT MARA BHAI!!`;
        soundEngine.setMusicClimax(false);
        soundEngine.playFinalBlowImpact();
        this.emitHudSnapshot();
        break;
      }
    }
  }

  private triggerGrabLethalKo(
    attackerIdx: 0 | 1,
    defenderIdx: 0 | 1,
    impactPos: THREE.Vector3,
    dirX: number,
    moveKind: 'kick' | 'punch' | 'slam'
  ): void {
    const attacker = this.actors[attackerIdx];
    if (!attacker) return;
    const isMatchWin = attacker.roundsWon + 1 >= 2;
    const finisherCombo = attacker.combo;
    this.activeGrabSeq = null;
    this.finalBlowActive = true;
    this.finalBlowTimer = 0;
    this.finalBlowWinnerIdx = attackerIdx;
    this.finalBlowLoserIdx = defenderIdx;
    this.finalBlowDir = dirX;
    this.finalBlowImpactPos.copy(impactPos);
    this.finalBlowWasSuper = false;
    this.finalBlowIsMatchWin = isMatchWin;
    this.finalBlowDuration = isMatchWin ? 1.55 : 1.3;
    this.finalBlowComboCount = finisherCombo;
    this.finalBlowLoserCollapsed = false;
    this.koOutcomeLabel =
      this.matchMode === 'training'
        ? ''
        : attackerIdx === this.localPlayerIndex
          ? 'YOU WIN!'
          : 'YOU LOSE!';
    this.finalBlowVariant = (this.round + finisherCombo + (moveKind === 'slam' ? 2 : 1)) % 3;

    this.superCinematicTimer = 0;
    this.superFreezeTimer = 0;
    this.superPendingVfx = null;
    this.hitstopTimer = isMatchWin ? 0.18 : 0.14;
    this.cameraShake = isMatchWin ? 0.96 : 0.85;
    this.bubbleTimers = [0, 0];
    this.fighterBubbles[0].visible = false;
    this.fighterBubbles[1].visible = false;

    this.victoryParticles.triggerImpactFinisherBurst(
      impactPos,
      attacker.config.accentColor,
      attacker.config.primaryColor,
      isMatchWin
    );
    const useGold = this.progression.unlockedGold && this.progression.useGoldenSparks;
    if (isMatchWin || useGold) {
      if (attackerIdx === this.localPlayerIndex && this.p1HitEffect) {
        this.physics.spawnCustomHitEffect(
          impactPos,
          this.p1HitEffect.colors,
          36 + this.p1HitEffect.sparkCountBonus,
          this.p1HitEffect.ringColor,
          this.p1HitEffect.scaleBoost * 1.2
        );
      } else {
        this.physics.spawnHitSparks(impactPos, true, 36);
      }
    }
    const koLabel =
      moveKind === 'slam'
        ? isMatchWin
          ? 'SLAM K.O.!!'
          : 'PATAKI K.O.!!'
        : isMatchWin
          ? 'FINAL K.O.!!'
          : 'K.O.!!';
    this.pushCallout(koLabel, isMatchWin ? '#facc15' : '#ef4444');
    soundEngine.setMusicClimax(false);
    soundEngine.playFinalBlowImpact();
    this.emitHudSnapshot();
  }

  private awardCombatShakti(actor: FighterActor, isLocalPlayer: boolean, gain: number): void {
    if (this.matchMode === 'training') return;
    if (gain <= 0) return;
    const wasReady = actor.superMeter >= 100;
    actor.superMeter = Math.min(100, Math.round(actor.superMeter + gain));
    if (!wasReady && actor.superMeter >= 100 && actor.health > 0) {
      if (isLocalPlayer) {
        this.pushCallout('SHAKTI READY!', '#facc15');
      }
      this.liveTicker = `SHAKTI FULL: ${actor.config.name}'s Super is ready!`;
      this.trollComment = `@DesiMemePage: ${actor.config.name.toUpperCase()} KI SHAKTI FULL! AB GAME PALTEGA!`;
    }
  }

  private updateActiveGrabSequence(dt: number): void {
    const seq = this.activeGrabSeq;
    if (!seq) return;
    const attacker = this.actors[seq.attackerIdx];
    const defender = this.actors[seq.defenderIdx];
    if (!attacker?.body || !defender?.body) {
      this.activeGrabSeq = null;
      return;
    }

    seq.timer += dt;
    const t = seq.timer;
    const d = seq.dirX;

    attacker.body.position.set(seq.anchorX, 0.02, 0);
    attacker.body.velocity.set(0, 0, 0);

    // 3-PATKI Triple Slam Combo (3 x 0.78s = 2.34s total):
    // Each slam lifts overhead (0.00-0.28s), slams violently flat on back (0.28-0.48s),
    // and bounces on the mat (0.48-0.78s) before whipping right back up for the next slam.
    const SLAM_COUNT = 3;
    const SLAM_DUR = 0.78;
    const TOTAL_DUR = SLAM_COUNT * SLAM_DUR;
    const slamIndex = Math.min(SLAM_COUNT - 1, Math.floor(t / SLAM_DUR));
    const localT = t - slamIndex * SLAM_DUR;
    const isFinalSlam = slamIndex === SLAM_COUNT - 1;
    // Slight left/right alternation feel while keeping attacker locked squarely in anchor
    let dxOff = d * 0.72;
    let yPos = 0.04;
    let flipZ = 0;
    let grabElev = 0.45;

    if (localT < 0.28) {
      // Phase 1: Lift overhead
      const p = localT / 0.28;
      const easeOut = 1 - Math.pow(1 - p, 2.2);
      const startDx = slamIndex === 0 ? d * 0.74 : -d * 1.18;
      dxOff = THREE.MathUtils.lerp(startDx, 0, easeOut);
      yPos = THREE.MathUtils.lerp(0.08, isFinalSlam ? 2.55 : 2.28, easeOut);
      flipZ = THREE.MathUtils.lerp(
        slamIndex === 0 ? 0 : d * Math.PI * 0.5,
        d * Math.PI * 0.96,
        easeOut
      );
      grabElev = THREE.MathUtils.lerp(slamIndex === 0 ? 0.42 : 0.08, 1.0, easeOut);
    } else if (localT < 0.48) {
      // Phase 2: Violent slam down onto arena floor flat on their back
      const p = (localT - 0.28) / 0.2;
      const slamCurve = p * p;
      dxOff = THREE.MathUtils.lerp(0, -d * 1.18, p);
      yPos = THREE.MathUtils.lerp(isFinalSlam ? 2.55 : 2.28, 0.08, slamCurve);
      flipZ = THREE.MathUtils.lerp(d * Math.PI * 0.96, d * Math.PI * 0.5, p);
      grabElev = THREE.MathUtils.lerp(1.0, 0.0, slamCurve);
    } else {
      // Phase 3: Impact bounce & settle flat on back (or hold briefly before next lift)
      const p = Math.min(1, (localT - 0.48) / (SLAM_DUR - 0.48));
      dxOff = THREE.MathUtils.lerp(-d * 1.18, isFinalSlam ? -d * 1.28 : -d * 1.18, p);
      const bounceHeight = isFinalSlam ? 0.38 : 0.28;
      const bounce = p < 0.62 ? Math.sin((p / 0.62) * Math.PI) * bounceHeight : 0;
      yPos = 0.08 + bounce;
      flipZ = d * Math.PI * 0.5;
      grabElev = 0.0;
    }

    seq.defenderFlipZ = flipZ;
    seq.grabElevation = grabElev;
    defender.body.position.set(THREE.MathUtils.clamp(seq.anchorX + dxOff, -6.2, 6.2), yPos, 0);
    defender.body.velocity.set(0, 0, 0);
    defender.action = 'grabbed';
    attacker.action = 'grab';
    attacker.facingYaw =
      Math.abs(dxOff) > 0.14 ? (dxOff >= 0 ? Math.PI / 2 : -Math.PI / 2) : attacker.facingYaw;

    // Trigger each of the 3 patki impacts right as the defender slams flat on the mat
    const nextImpactTime = seq.step * SLAM_DUR + 0.48;
    if (seq.step < SLAM_COUNT && t >= nextImpactTime) {
      const hitNum = seq.step + 1;
      seq.step = hitNum;
      const isTraining = this.matchMode === 'training';
      const isLastHit = hitNum === SLAM_COUNT;
      const patkiDmg = isLastHit ? 12 : 10;
      defender.health = isTraining
        ? Math.max(1, defender.health - patkiDmg)
        : Math.max(0, defender.health - patkiDmg);

      attacker.combo += 1;
      attacker.comboDamage += patkiDmg;
      attacker.comboResetTimer = isTraining ? 2.6 : 2.2;
      if (attacker.combo > this.p1MaxComboInMatch && seq.attackerIdx === 0) {
        this.p1MaxComboInMatch = attacker.combo;
      }
      if (isTraining) {
        attacker.superMeter = Math.min(100, attacker.superMeter + (isLastHit ? 8 : 5));
      } else {
        this.awardCombatShakti(attacker, seq.attackerIdx === this.localPlayerIndex, isLastHit ? 6 : 4);
        this.awardCombatShakti(defender, seq.defenderIdx === this.localPlayerIndex, 2);
      }
      defender.hitFlashTimer = isLastHit ? 0.28 : 0.18;

      const impactPos = new THREE.Vector3(defender.body.position.x, 0.16, 0);
      soundEngine.playPatkiSlam();
      triggerHaptic(isLastHit ? 'knockdown' : 'heavy');
      this.hitstopTimer = isLastHit ? 0.09 : 0.055;
      this.cameraShake = isLastHit ? 0.94 : 0.56 + hitNum * 0.12;
      this.cameraFovPunch = Math.max(this.cameraFovPunch, isLastHit ? 3.6 : 2.0);
      this.exposurePulse = Math.max(this.exposurePulse, isLastHit ? 0.24 : 0.12);

      // Crisp 3D floor dust ring + shockwave scaled up for the 3rd finisher slam
      this.physics.spawnDustRing(
        new THREE.Vector3(impactPos.x, 0, 0),
        isLastHit ? 26 : 16,
        0.34,
        isLastHit ? 5.8 : 4.2
      );
      this.superVfx.spawnGroundShockwave(
        impactPos.x,
        isLastHit ? '#facc15' : '#fb923c',
        isLastHit ? 4.2 : 2.9,
        isLastHit ? 0.58 : 0.44
      );
      if (seq.attackerIdx === this.localPlayerIndex && this.p1HitEffect) {
        this.physics.spawnCustomHitEffect(
          impactPos,
          this.p1HitEffect.colors,
          (isLastHit ? 24 : 14) + this.p1HitEffect.sparkCountBonus,
          this.p1HitEffect.ringColor,
          this.p1HitEffect.scaleBoost,
          -d
        );
      } else {
        this.physics.spawnHitSparks(impactPos, true, isLastHit ? 24 : 14);
      }

      const slamLabel = isLastHit ? `TRIPLE ${seq.bannerName}` : `PATKI ${hitNum}!`;
      this.pushCallout(slamLabel, isLastHit ? '#facc15' : '#fb923c');
      this.pushFloatingCallout(slamLabel, isLastHit ? '#facc15' : '#fb923c', 'patki', impactPos.x, 2.25);
      this.liveTicker = isLastHit
        ? `${seq.bannerName} ${attacker.config.name} completes a 3-PATKI SLAM on ${defender.config.name} for 32 DMG!`
        : `PATKI ${hitNum}/3! ${attacker.config.name} slams ${defender.config.name} for ${patkiDmg} DMG!`;
      this.trollComment = isLastHit
        ? `@SansadFans: TEEN BAAR ZAMEEN PE PATAK DIYA!!`
        : `@SansadFans: ${hitNum}x PATKI!! RUK NHI RHA!!`;

      if (!isTraining && defender.health <= 0) {
        this.triggerGrabLethalKo(seq.attackerIdx, seq.defenderIdx, impactPos, -d, 'slam');
        return;
      }
      this.emitHudSnapshot();
    }

    // End sequence after all 3 slams (2.34s): thrown fighter stays knocked down on ground for 0.8s, then rolls up with invuln frames
    if (t >= TOTAL_DUR) {
      attacker.action = 'idle';
      attacker.actionTimer = 0;
      attacker.actionDuration = 0;
      defender.action = 'knockdown';
      defender.actionTimer = 0;
      defender.actionDuration = 0.8;
      defender.wasAirborne = false;
      defender.body.position.y = 0.02;
      defender.body.velocity.set(0, 0, 0);
      this.activeGrabSeq = null;
      this.emitHudSnapshot();
    }
  }

  private updateActors(dt: number): void {
    for (let i = 0; i < 2; i++) {
      const actor = this.actors[i as 0 | 1];
      const opp = this.actors[i === 0 ? 1 : 0];
      if (!actor || !actor.body) continue;

      actor.body.position.z = 0;
      actor.body.velocity.z = 0;
      actor.wallBounceCooldown = Math.max(0, actor.wallBounceCooldown - dt);

      // Damped spring corner-apron rebound when slammed hard into stadium ring boundaries
      const edgeLimit = 6.44;
      const inHitReaction =
        ['hitstun', 'knockdown', 'grabbed'].includes(actor.action) || actor.health <= 0;
      const wallMassScale = Math.pow(76 / Math.max(48, actor.body.mass), 0.55);
      const wallRestitution = THREE.MathUtils.clamp(0.32 + 0.08 * wallMassScale, 0.3, 0.44);
      if (actor.body.position.x >= edgeLimit) {
        actor.body.position.x = 6.44;
        if (inHitReaction && actor.body.velocity.x > 4.3 && actor.wallBounceCooldown <= 0) {
          const impactVx = actor.body.velocity.x;
          actor.body.velocity.x = -Math.min(6.2, impactVx * wallRestitution);
          actor.body.velocity.y = Math.max(actor.body.velocity.y, 1.55);
          actor.wallBounceCooldown = 0.25;
          if (actor.action === 'hitstun') {
            actor.actionTimer = Math.max(0, actor.actionTimer - 0.1);
          }
          this.cameraShake = Math.max(this.cameraShake, 0.26);
          soundEngine.playMatSlam(Math.min(1.15, impactVx / 6.2 + 0.3));
          this.physics.spawnLandingDust(new THREE.Vector3(6.35, 0, 0), 10);
          this.physics.spawnHitSparks(new THREE.Vector3(6.4, Math.max(0.7, actor.body.position.y + 0.8), 0), false, 8);
        } else if (actor.body.velocity.x > 0) {
          actor.body.velocity.x = 0;
        }
      } else if (actor.body.position.x <= -edgeLimit) {
        actor.body.position.x = -6.44;
        if (inHitReaction && actor.body.velocity.x < -4.3 && actor.wallBounceCooldown <= 0) {
          const impactVx = Math.abs(actor.body.velocity.x);
          actor.body.velocity.x = Math.min(6.2, impactVx * wallRestitution);
          actor.body.velocity.y = Math.max(actor.body.velocity.y, 1.55);
          actor.wallBounceCooldown = 0.25;
          if (actor.action === 'hitstun') {
            actor.actionTimer = Math.max(0, actor.actionTimer - 0.1);
          }
          this.cameraShake = Math.max(this.cameraShake, 0.26);
          soundEngine.playMatSlam(Math.min(1.15, impactVx / 6.2 + 0.3));
          this.physics.spawnLandingDust(new THREE.Vector3(-6.35, 0, 0), 10);
          this.physics.spawnHitSparks(new THREE.Vector3(-6.4, Math.max(0.7, actor.body.position.y + 0.8), 0), false, 8);
        } else if (actor.body.velocity.x < 0) {
          actor.body.velocity.x = 0;
        }
      }

      actor.hitFlashTimer = Math.max(0, actor.hitFlashTimer - dt);
      actor.invulnTimer = Math.max(0, actor.invulnTimer - dt);
      actor.punchChainWindow = Math.max(0, actor.punchChainWindow - dt);
      if (actor.comboResetTimer > 0) {
        actor.comboResetTimer -= dt;
        if (actor.comboResetTimer <= 0) {
          actor.combo = 0;
          actor.comboDamage = 0;
          if (this.matchMode === 'training' && i === 0) {
            this.trainingSuperUsedInCombo = false;
          }
        }
      }

      if (actor.actionTimer < actor.actionDuration) {
        actor.actionTimer += dt;
        if (actor.actionTimer >= actor.actionDuration) {
          if (actor.action === 'super') {
            // Immediately return caster to ground level (y = 0) & restore full controls right when Super ends
            actor.body.position.y = 0.02;
            actor.body.velocity.set(0, 0, 0);
            actor.action = 'idle';
            actor.isHovering = false;
            actor.wasAirborne = false;
            actor.airJumpsRemaining = 1;
            actor.hoverFuel = 1.0;
            this.cancelActiveSuper(false, false);
            this.physics.spawnLandingDust(new THREE.Vector3(actor.body.position.x, 0, 0), 10);
          } else if (
            actor.action === 'victory' &&
            (this.matchPhase === 'round_end' || this.matchPhase === 'match_end')
          ) {
            // Keep performing the victory emote/taunt continuously during celebration
            actor.actionTimer = 0;
          } else if (!(actor.action === 'knockdown' && actor.health <= 0)) {
            if (actor.health <= 0) {
              actor.action = 'knockdown';
            } else {
              if (actor.action === 'knockdown') {
                // Brief wakeup invulnerability frames after getting up from sweep/uppercut/patki!
                actor.invulnTimer = 0.6;
              }
              actor.action = actor.body.position.y > 0.2 ? 'jump' : 'idle';
            }
            actor.isHovering = false;
            actor.isCrouchAttack = false;
          }
        }
      }

      // Smooth 0.35-unit forward melee lunge while respecting chest-to-chest spacing
      if (actor.lungeRemaining > 0 && opp?.body) {
        const stepDist = Math.min(actor.lungeRemaining, 3.2 * dt);
        actor.lungeRemaining = Math.max(0, actor.lungeRemaining - stepDist);
        const nextX = THREE.MathUtils.clamp(
          actor.body.position.x + actor.lungeDir * stepDist,
          -6.5,
          6.5
        );
        const oppX = opp.body.position.x;
        const dyOpp = Math.abs(actor.body.position.y - opp.body.position.y);
        if (dyOpp < 1.2 && Math.abs(nextX - oppX) < 0.85) {
          actor.body.position.x = THREE.MathUtils.clamp(
            oppX - Math.sign(oppX - actor.body.position.x || actor.lungeDir) * 0.85,
            -6.5,
            6.5
          );
          actor.lungeRemaining = 0;
        } else {
          actor.body.position.x = nextX;
        }
      }

      const isGrounded = actor.body.position.y <= 0.14;
      if (isGrounded) {
        if (actor.wasAirborne && actor.body.velocity.y <= 0.5) {
          const slamSpeed = Math.max(0, -actor.prevVy);
          const isHeavyImpact =
            slamSpeed > 5.5 && (inHitReaction || actor.action === 'knockdown');
          // Compress landing knee-spring cleanly proportional to downward velocity
          actor.springVy -= Math.min(2.7, slamSpeed * 0.25);
          this.physics.spawnLandingDust(
            new THREE.Vector3(actor.body.position.x, 0, 0),
            isHeavyImpact ? 18 : 9
          );
          if (isHeavyImpact) {
            soundEngine.playMatSlam(Math.min(1.15, slamSpeed / 9.5));
            this.cameraShake = Math.max(this.cameraShake, 0.24);
            if ((actor.action === 'knockdown' || actor.health <= 0) && slamSpeed > 6.8) {
              actor.body.velocity.y = Math.min(1.6, slamSpeed * 0.16);
            }
          }
          actor.wasAirborne = false;
        }
        // Two-stage mass-aware boot-on-canvas velocity damping & Coulomb low-speed traction grab
        if (inHitReaction || actor.isBlocking) {
          const baseFriction =
            this.currentArenaId === 'mumbai_rooftop'
              ? 11.8
              : this.currentArenaId === 'gaming_expo'
                ? 7.2
                : 9.4;
          const massTraction = Math.pow(76 / Math.max(48, actor.body.mass), 0.32);
          const speedAbs = Math.abs(actor.body.velocity.x);
          const lowSpeedGrab = speedAbs < 4.2 ? 1.45 : 1.0;
          actor.body.velocity.x *= Math.exp(-baseFriction * massTraction * lowSpeedGrab * dt);
          if (speedAbs < 0.08) actor.body.velocity.x = 0;
          if (speedAbs > 3.6) {
            actor.skidAccum += dt;
            if (actor.skidAccum >= 0.045) {
              actor.skidAccum = 0;
              this.physics.spawnSkidDust(
                new THREE.Vector3(actor.body.position.x, 0, 0),
                Math.sign(actor.body.velocity.x)
              );
            }
          }
        }
        actor.airJumpsRemaining = 1;
        actor.hoverFuel = 1.0;
        if (actor.action !== 'super') {
          actor.isHovering = false;
        }
      } else {
        actor.wasAirborne = true;
        // Aerodynamic drag & grounded downward settle so arcs don't feel floaty
        if (actor.action !== 'super') {
          actor.body.velocity.x *= Math.exp(-1.25 * dt);
          if (actor.body.velocity.y < 0 && !actor.isHovering) {
            actor.body.velocity.y -= 3.2 * dt;
          }
        }
      }

      // Critically-damped landing/impact vertical spring (k=220, c=24)
      actor.springVy += (-220 * actor.springY - 24 * actor.springVy) * dt;
      actor.springY = THREE.MathUtils.clamp(actor.springY + actor.springVy * dt, -0.16, 0.08);

      // Spring-damper anti-gravity flight & smooth hovering during 2.8s Super Power
      if (actor.action === 'super') {
        actor.isHovering = true;
        const timeLeft = Math.max(0, actor.actionDuration - actor.actionTimer);
        const descendBlend = timeLeft < 0.3 ? 1 - timeLeft / 0.3 : 0;
        const hoverPeak = actor.superHoverHeight + Math.sin(this.simElapsed * 5.2 + i * 1.3) * 0.18;
        const targetHoverY = THREE.MathUtils.lerp(hoverPeak, 0.02, descendBlend);
        const errY = targetHoverY - actor.body.position.y;
        const springAccelY = errY * 62 - actor.body.velocity.y * 11 + ARENA_GRAVITY * this.chaosGravityScale;
        actor.body.velocity.y = THREE.MathUtils.clamp(
          actor.body.velocity.y + springAccelY * dt,
          -14,
          14
        );

        const dirToOpp = opp?.body
          ? opp.body.position.x >= actor.body.position.x
            ? 1
            : -1
          : 1;
        const flySpeed = actor.config.id === 'sourav_joshi' && actor.actionTimer > 1.0 ? 4.2 : 0.4;
        actor.body.velocity.x = THREE.MathUtils.lerp(
          actor.body.velocity.x,
          dirToOpp * flySpeed,
          Math.min(1, dt * 6)
        );
      }

      const canControl =
        this.matchPhase === 'fighting' &&
        this.superCinematicTimer <= 0 &&
        !this.finalBlowActive &&
        this.activeGrabSeq?.variant !== 'patki_slam' &&
        !['hitstun', 'grabbed', 'knockdown', 'dash', 'super'].includes(actor.action);

      const dirToOpp = opp?.body
        ? opp.body.position.x >= actor.body.position.x
          ? 1
          : -1
        : 1;

      if (canControl) {
        const input = this.readMoveInput(i as 0 | 1);
        const busyAttack = ['punch1', 'punch2', 'punch3', 'kick', 'sweep', 'grab', 'super'].includes(
          actor.action
        );

        if (!busyAttack) {
          actor.isBlocking = input.block && isGrounded;
          // Sansad Showdown / Street Fighter rule: Holding backward guards standing strikes!
          actor.isBackBlocking =
            isGrounded &&
            !input.block &&
            !input.crouch &&
            Math.sign(input.x) === -dirToOpp &&
            Math.abs(input.x) > 0.2;

          const freshJumpPress = input.jump && !actor.prevJumpHeld;

          if (actor.isBlocking) {
            actor.action = 'block';
            actor.isHovering = false;
          } else if (input.jump && isGrounded) {
            actor.body.velocity.y = 10.6;
            actor.action = 'jump';
            actor.isHovering = false;
            soundEngine.playJumpDash();
          } else if (!isGrounded && freshJumpPress && actor.airJumpsRemaining > 0) {
            // Mid-air Double Jump with burst puff
            actor.airJumpsRemaining -= 1;
            actor.body.velocity.y = 10.2;
            actor.action = 'jump';
            actor.isHovering = true;
            soundEngine.playJumpDash();
            this.physics.spawnLandingDust(
              new THREE.Vector3(actor.body.position.x, actor.body.position.y, 0),
              6
            );
          } else if (input.crouch && isGrounded) {
            actor.action = 'crouch';
            actor.body.velocity.x *= 0.7;
            actor.isHovering = false;
          } else {
            // Hold Jump while airborne to hover smoothly via anti-gravity thrusters
            if (!isGrounded && input.jump && actor.hoverFuel > 0 && actor.body.velocity.y < 2.2) {
              actor.isHovering = true;
              actor.hoverFuel = Math.max(0, actor.hoverFuel - dt);
              const desiredVy = 0.55 + Math.sin(this.elapsed * 10) * 0.22;
              actor.body.velocity.y =
                THREE.MathUtils.lerp(actor.body.velocity.y, desiredVy, Math.min(1, dt * 14)) +
                ARENA_GRAVITY * this.chaosGravityScale * dt * 0.88;
            } else {
              actor.isHovering = false;
            }

            const topSpeed =
              (9.0 + (actor.config.stats.speed - 5) * 0.22) *
              this.chaosSpeedMult;
            if (Math.abs(input.x) > 0.1) {
              actor.body.velocity.x = THREE.MathUtils.lerp(
                actor.body.velocity.x,
                input.x * topSpeed,
                Math.min(1, dt * (isGrounded ? 24 : 12))
              );
              actor.action = isGrounded ? 'move' : 'jump';
              if (isGrounded) {
                actor.footstepAccum += dt;
                if (actor.footstepAccum >= 0.29) {
                  actor.footstepAccum = 0;
                  soundEngine.playFootstep();
                }
              }

              const hasTrail =
                (this.progression.unlockedSilver && this.progression.useSilverTrail) ||
                (this.progression.unlockedTigersEye && this.progression.useTigersEyeTrail) ||
                (this.progression.unlockedEmeraldCrown && this.progression.useEmeraldAura);
              if (hasTrail) {
                actor.trailAccum += dt;
                if (actor.trailAccum >= 0.055) {
                  actor.trailAccum = 0;
                  const trailColor =
                    this.progression.unlockedEmeraldCrown && this.progression.useEmeraldAura
                      ? 0x10b981
                      : this.progression.unlockedTigersEye && this.progression.useTigersEyeTrail
                        ? 0xf59e0b
                        : 0xe2e8f0;
                  this.physics.spawnSilverTrail(
                    new THREE.Vector3(actor.body.position.x, actor.body.position.y, 0),
                    trailColor
                  );
                }
              }
            } else {
              if (isGrounded) {
                actor.body.velocity.x = THREE.MathUtils.lerp(
                  actor.body.velocity.x,
                  0,
                  Math.min(1, dt * 20)
                );
              } else {
                actor.body.velocity.x = THREE.MathUtils.lerp(
                  actor.body.velocity.x,
                  0,
                  Math.min(1, dt * 5)
                );
              }
              actor.action = isGrounded ? 'idle' : 'jump';
            }
          }
        } else {
          actor.isBlocking = false;
          actor.isBackBlocking = false;
          if (actor.action !== 'super') actor.isHovering = false;
        }
        actor.prevJumpHeld = input.jump;
      } else {
        actor.isBlocking = false;
        actor.isBackBlocking = false;
        if (actor.action !== 'super') actor.isHovering = false;
        actor.prevJumpHeld = false;
      }

      if (
        actor.action === 'victory' &&
        (this.matchPhase === 'round_end' || this.matchPhase === 'match_end')
      ) {
        // Turn the winner directly toward the camera so their emote & victory taunt are clearly visible
        let diff = -actor.facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        actor.facingYaw += diff * Math.min(1, dt * 8);
      } else if (actor.action !== 'knockdown' && opp?.body) {
        const isHumanFighter =
          i === this.localPlayerIndex || (this.matchMode === 'online_2p' && i !== this.localPlayerIndex);
        const isAttacking =
          actor.action === 'kick' ||
          actor.action === 'sweep' ||
          actor.action === 'punch1' ||
          actor.action === 'punch2' ||
          actor.action === 'punch3' ||
          actor.action === 'grab';
        const yawMag = isAttacking ? Math.PI / 2 : 1.48;
        let desiredDir: number | null = null;

        if (isHumanFighter && this.matchPhase === 'fighting' && !isAttacking) {
          const moveInput = this.readMoveInput(i as 0 | 1);
          if (actor.isBlocking) {
            // Keep shield turned toward the opponent when holding the Block button
            const dx = opp.body.position.x - actor.body.position.x;
            if (Math.abs(dx) > 0.15) desiredDir = dx >= 0 ? 1 : -1;
          } else if (Math.abs(moveInput.x) > 0.12) {
            // Turn freely left or right to match player movement direction
            desiredDir = moveInput.x > 0 ? 1 : -1;
          } else {
            // Keep facing the last direction the player turned
            desiredDir = Math.sin(actor.facingYaw) >= 0 ? 1 : -1;
          }
        } else if (isHumanFighter && isAttacking) {
          // Stay locked squarely in the direction of the current attack
          desiredDir = Math.sin(actor.facingYaw) >= 0 ? 1 : -1;
        } else {
          const dx = opp.body.position.x - actor.body.position.x;
          if (Math.abs(dx) > 0.15) desiredDir = dx >= 0 ? 1 : -1;
        }

        if (desiredDir !== null) {
          const targetYaw = desiredDir >= 0 ? yawMag : -yawMag;
          let diff = targetYaw - actor.facingYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          actor.facingYaw += diff * Math.min(1, dt * (isAttacking ? 26 : 18));
        }
      }

      actor.rig.root.position.set(actor.body.position.x, actor.body.position.y, 0);
      actor.rig.root.rotation.set(0, actor.facingYaw, 0);
      actor.rig.headMesh.rotation.set(0, 0, 0);
      actor.rig.headGroup.rotation.y = THREE.MathUtils.lerp(
        actor.rig.headGroup.rotation.y,
        actor.action === 'knockdown' || actor.action === 'victory'
          ? 0
          : -Math.sign(actor.facingYaw) * 0.28,
        Math.min(1, dt * 10)
      );
      actor.rig.headGroup.rotation.z = 0;

      let lookX = 0;
      let lookY = 0;
      if (opp?.body) {
        _lookVec.set(
          opp.body.position.x - actor.body.position.x,
          opp.body.position.y - actor.body.position.y,
          0
        );
        if (_lookVec.lengthSq() > 0.001) {
          _lookVec.normalize();
          actor.rig.headGroup.getWorldQuaternion(_headQuat);
          _headQuat.invert();
          _lookVec.applyQuaternion(_headQuat);
          lookX = _lookVec.x * 0.009;
          lookY = _lookVec.y * 0.006;
        }
      }

      const speedHoriz = Math.abs(actor.body.velocity.x);
      const progress = actor.actionDuration > 0 ? Math.min(1, actor.actionTimer / actor.actionDuration) : 0;
      const isEntrancePose = this.matchPhase === 'intro' && this.introTimer > 1.05;
      animateFighterRig(
        actor.rig,
        isEntrancePose ? 'victory' : actor.action,
        progress,
        Math.min(1, speedHoriz / 8.5),
        this.simElapsed + i * 1.1,
        actor.hitFlashTimer,
        dt,
        lookX,
        lookY,
        this.fighterBubbles[i as 0 | 1].visible,
        actor.isHovering || actor.action === 'super',
        actor.isCrouchAttack,
        actor.action === 'knockdown' ? actor.body.position.y > 0.55 : actor.body.position.y > 0.25,
        this.activeGrabSeq?.variant === 'patki_slam' && this.activeGrabSeq.attackerIdx === i
          ? (this.activeGrabSeq.grabElevation ?? 0.5)
          : 0.5,
        actor.hitKind,
        i
      );
      if (this.activeGrabSeq?.variant === 'patki_slam' && this.activeGrabSeq.defenderIdx === i) {
        actor.rig.root.rotation.set(0, 0, this.activeGrabSeq.defenderFlipZ ?? 0);
        actor.rig.bodyPivot.rotation.set(0, 0, 0);
        actor.rig.bodyPivot.position.y = 0;
        actor.rig.torso.position.y = 1.08;
      } else if (Math.abs(actor.springY) > 0.001) {
        actor.rig.bodyPivot.position.y += actor.springY * 0.45;
        actor.rig.torso.position.y = 1.08 + actor.springY * 0.55;
      } else {
        actor.rig.torso.position.y = 1.08;
      }
    }

    // Spring-damped horizontal pushbox spacing + clean airborne slide-off (prevents landing on opponent's head)
    const a1 = this.actors[0];
    const a2 = this.actors[1];
    if (a1?.body && a2?.body && this.activeGrabSeq?.variant !== 'patki_slam') {
      const yDiff = Math.abs(a1.body.position.y - a2.body.position.y);
      const dx = a2.body.position.x - a1.body.position.x;
      const absDx = Math.abs(dx);
      const minSep = 0.85;
      if (yDiff < 1.8 && absDx < minSep) {
        const a1Airborne = a1.body.position.y > 0.25 && a1.body.position.y > a2.body.position.y + 0.2;
        const a2Airborne = a2.body.position.y > 0.25 && a2.body.position.y > a1.body.position.y + 0.2;

        if (a1Airborne || a2Airborne) {
          // Slide the airborne fighter smoothly off to the side they're moving toward (or nearest edge)
          const jumper = a1Airborne ? a1 : a2;
          const jumperBody = a1Airborne ? a1.body : a2.body;
          const groundedBody = a1Airborne ? a2.body : a1.body;
          const relX = jumperBody.position.x - groundedBody.position.x;
          let slideDir = Math.abs(relX) > 0.08 ? Math.sign(relX) : Math.sign(jumperBody.velocity.x);
          if (slideDir === 0) slideDir = jumperBody.position.x >= 0 ? -1 : 1;
          // If grounded fighter is pinned near a wall, slide off toward arena center
          if (groundedBody.position.x > 5.4) slideDir = -1;
          else if (groundedBody.position.x < -5.4) slideDir = 1;

          const overlap = minSep - absDx;
          jumperBody.position.x = THREE.MathUtils.clamp(
            jumperBody.position.x + slideDir * Math.max(overlap * 0.6, 0.045),
            -6.5,
            6.5
          );
          if (jumperBody.velocity.y < 1.5) {
            jumperBody.velocity.x += slideDir * 0.55;
          }
          jumper.rig.root.position.x = jumperBody.position.x;
        } else {
          const pushSign = dx >= 0 ? 1 : -1;
          const overlap = minSep - absDx;
          const m1 = Math.max(48, a1.body.mass || 72);
          const m2 = Math.max(48, a2.body.mass || 72);
          const totalMass = m1 + m2;
          const share1 = m2 / totalMass;
          const share2 = m1 / totalMass;
          a1.body.position.x = THREE.MathUtils.clamp(a1.body.position.x - pushSign * overlap * share1, -6.5, 6.5);
          a2.body.position.x = THREE.MathUtils.clamp(a2.body.position.x + pushSign * overlap * share2, -6.5, 6.5);
          // Damp inward closing velocity cleanly so bodies settle chest-to-chest without jitter
          const relVx = a2.body.velocity.x - a1.body.velocity.x;
          if (relVx * pushSign < 0) {
            const dampImpulse = -relVx * 0.45;
            a1.body.velocity.x -= dampImpulse * share1;
            a2.body.velocity.x += dampImpulse * share2;
          }
          a1.rig.root.position.x = a1.body.position.x;
          a2.rig.root.position.x = a2.body.position.x;
        }
      }
    }
  }

  private updateMatchFlow(dt: number): void {
    if (this.currentScreen !== 'match') return;

    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) {
        this.hitCallout = null;
      }
    }

    if (this.matchPhase === 'intro') {
      this.introTimer -= dt;
      const step: '3' | '2' | '1' | 'FIGHT!' =
        this.introTimer > 1.7
          ? '3'
          : this.introTimer > 1.15
            ? '2'
            : this.introTimer > 0.65
              ? '1'
              : 'FIGHT!';
      if (step !== this.lastCountdownStep) {
        this.lastCountdownStep = step;
        const roundLabel = this.round >= 3 ? 'FINAL ROUND' : `ROUND ${this.round}`;
        this.bannerText = step === 'FIGHT!' ? `${roundLabel} — FIGHT!` : `${roundLabel}`;
        soundEngine.playCountdownTone(step);
        if (step === 'FIGHT!') {
          soundEngine.playFightCall(this.round);
        }
        this.emitHudSnapshot();
      }
      if (this.introTimer <= 0) {
        this.matchPhase = 'fighting';
        this.bannerText = '';
        this.emitHudSnapshot();
      }
      return;
    }

    if (this.matchPhase === 'match_end') {
      if (this.matchSummaryDelayTimer > 0) {
        this.matchSummaryDelayTimer = Math.max(0, this.matchSummaryDelayTimer - dt);
        if (this.matchSummaryDelayTimer <= 0) {
          this.emitHudSnapshot();
        }
      }
      return;
    }

    if (this.matchPhase === 'round_end') {
      this.roundEndTimer -= dt;
      if (this.roundEndTimer <= 0) {
        this.round += 1;
        this.beginRound();
      }
      return;
    }

    if (this.matchPhase === 'fighting') {
      if (this.finalBlowActive) {
        this.finalBlowTimer += dt;
        const loserActor = this.actors[this.finalBlowLoserIdx];
        if (this.finalBlowTimer >= 0.92 && !this.finalBlowLoserCollapsed) {
          this.finalBlowLoserCollapsed = true;
          if (loserActor) {
            loserActor.action = 'knockdown';
          }
        }
        if (this.finalBlowTimer >= 1.55 && this.hitCallout?.text !== 'DEMONETIZED!') {
          this.pushCallout('DEMONETIZED!', '#facc15');
        }
        if (this.finalBlowTimer >= this.finalBlowDuration) {
          this.finalBlowActive = false;
          this.finalBlowTimer = 0;
          this.finishRound(this.finalBlowWinnerIdx, 'KO');
        }
        return;
      }

      if (this.trainingJustCompletedTimer > 0) {
        this.trainingJustCompletedTimer = Math.max(0, this.trainingJustCompletedTimer - dt);
        if (this.trainingJustCompletedTimer <= 0) {
          this.trainingJustCompletedTitle = null;
        }
      }

      if (this.matchMode === 'training') {
        this.timerSeconds = 99;
        this.updateActiveGrabSequence(dt);
        this.resolveCombatHits();
        const a1 = this.actors[0];
        const a2 = this.actors[1];
        if (a1 && a2) {
          if (this.trainingDummyHealTimer > 0) {
            this.trainingDummyHealTimer = Math.max(0, this.trainingDummyHealTimer - dt);
          } else if (
            a1.combo === 0 &&
            a2.health < a2.maxHealth &&
            !['hitstun', 'grabbed', 'knockdown'].includes(a2.action)
          ) {
            a2.health = a2.maxHealth;
            a2.superMeter = 0;
            a1.superMeter = Math.max(a1.superMeter, 100);
          }
        }
        return;
      }

      this.timerSeconds = Math.max(0, this.timerSeconds - dt);
      this.fightElapsedInRound += dt;
      this.tauntCooldowns[0] = Math.max(0, this.tauntCooldowns[0] - dt);
      this.tauntCooldowns[1] = Math.max(0, this.tauntCooldowns[1] - dt);

      if (
        this.fightElapsedInRound >= 4.0 &&
        this.superCinematicTimer <= 0 &&
        this.tauntCooldowns[this.roundTauntTurn] <= 0 &&
        this.bubbleTimers[this.roundTauntTurn] <= 0
      ) {
        const idx = this.roundTauntTurn;
        const otherIdx: 0 | 1 = idx === 0 ? 1 : 0;
        this.showFighterBubble(idx, 'taunt', 2.25);
        this.tauntCooldowns[idx] = 9.0;
        this.tauntCooldowns[otherIdx] = Math.max(this.tauntCooldowns[otherIdx], 3.4);
        this.roundTauntTurn = otherIdx;
      }

      if (this.matchMode === 'online_2p' && this.onlineRole === 'guest') {
        // Guest mirrors host's authoritative HP, timer, round end & KO state via state_sync
        return;
      }

      this.updateActiveGrabSequence(dt);
      this.updateAI(dt);
      this.resolveCombatHits();

      if (this.finalBlowActive) {
        return;
      }

      const a1 = this.actors[0];
      const a2 = this.actors[1];
      if (!a1 || !a2) return;

      const lowHp =
        a1.health / a1.maxHealth < 0.25 || a2.health / a2.maxHealth < 0.25;
      soundEngine.setMusicClimax(lowHp);
      if (lowHp && !this.liveTicker.startsWith('FINAL CLIMAX')) {
        this.liveTicker = 'FINAL CLIMAX: One clean hit could decide the round!';
        this.trollComment = '@TrendingNow: DHADKAN TEZ HO GAYI! CLUTCH TIME!';
      }

      if (a1.health <= 0) {
        a1.action = 'knockdown';
        this.finishRound(1, 'KO');
      } else if (a2.health <= 0) {
        a2.action = 'knockdown';
        this.finishRound(0, 'KO');
      } else if (this.timerSeconds <= 0) {
        const roundWinner = a1.health / a1.maxHealth >= a2.health / a2.maxHealth ? 0 : 1;
        this.finishRound(roundWinner, 'TIME');
      }
    }
  }

  private cancelActiveSuper(clearVfx = true, stopVoice = true): void {
    this.superCinematicTimer = 0;
    this.superFreezeTimer = 0;
    this.superPendingVfx = null;
    this.superDarkenAmount = 0;
    this.arena?.setSuperDarkening(0);
    if (clearVfx) {
      this.superVfx.clear();
      if (stopVoice) {
        soundEngine.stopActiveVoice();
      }
    }
    for (const act of this.actors) {
      if (act?.body && act.action === 'super') {
        act.body.position.y = Math.min(act.body.position.y, 0.02);
        act.body.velocity.set(0, 0, 0);
        act.action = 'idle';
        act.actionTimer = 0;
        act.actionDuration = 0;
        act.isHovering = false;
        act.wasAirborne = false;
        act.airJumpsRemaining = 1;
        act.hoverFuel = 1.0;
      }
    }
  }

  private finishRound(roundWinner: 0 | 1, reason: 'KO' | 'TIME'): void {
    this.activeGrabSeq = null;
    this.cancelActiveSuper(true, false);
    const a1 = this.actors[0];
    const a2 = this.actors[1];
    const winnerActor = this.actors[roundWinner];
    if (!a1 || !a2 || !winnerActor) return;

    const loserIdx: 0 | 1 = roundWinner === 0 ? 1 : 0;
    const loserActor = this.actors[loserIdx];
    if (loserActor && loserActor.health <= 0) {
      loserActor.action = 'knockdown';
    }

    // Victory taunts/emotes removed — winner stands calmly facing the camera
    this.winnerTauntName = '';
    this.winnerTauntEmoji = '';

    winnerActor.roundsWon += 1;
    winnerActor.action = 'victory';
    winnerActor.actionTimer = 0;
    winnerActor.actionDuration = 1.6;
    winnerActor.isHovering = false;
    this.lastRoundWinnerIndex = roundWinner;
    this.crowdExcitement = 1.0;
    this.crowdCheerTeam = roundWinner === 0 ? 'p1' : 'p2';
    this.bubbleTimers[loserIdx] = 0;
    this.fighterBubbles[loserIdx].visible = false;
    this.showFighterBubble(roundWinner, 'victory', winnerActor.roundsWon >= 2 ? 18.0 : 3.25);

    const isFinalVictory = winnerActor.roundsWon >= 2;
    const winPos = winnerActor.body
      ? new THREE.Vector3(winnerActor.body.position.x, winnerActor.body.position.y, 0)
      : winnerActor.rig.root.position.clone();
    this.victoryParticles.triggerRoundWin(
      winPos,
      winnerActor.config.accentColor,
      winnerActor.config.primaryColor,
      isFinalVictory
    );

    if (isFinalVictory) {
      this.matchPhase = 'match_end';
      this.winnerIndex = roundWinner;
      this.winReason = reason;
      this.koOutcomeLabel =
        this.matchMode === 'training'
          ? ''
          : roundWinner === this.localPlayerIndex
            ? 'YOU WIN!'
            : 'YOU LOSE!';
      this.matchSummaryDelayTimer = 1.05;
      this.bannerText = `${winnerActor.config.name.toUpperCase()} WINS!`;
      this.liveTicker = `VICTORY: ${winnerActor.config.name} wins (${a1.roundsWon}-${a2.roundsWon})!`;
      this.trollComment = `@RoastMaster: ${winnerActor.config.name} ne match jeet kar stadium hila diya! GG!`;
      soundEngine.stopFightMusic();
      soundEngine.playGong(true);
      this.emitHudSnapshot();

      if (!this.matchReported) {
        this.matchReported = true;
        this.callbacks.onMatchFinished(roundWinner, this.missionSupersLanded);
      }
    } else {
      this.matchPhase = 'round_end';
      this.roundEndTimer = 3.25;
      const roundLabel = this.round >= 3 ? 'FINAL ROUND' : `ROUND ${this.round}`;
      this.bannerText = `${roundLabel} · ${winnerActor.config.name.toUpperCase()}!`;
      this.liveTicker = `${roundLabel} GOES TO ${winnerActor.config.name}!`;
      this.trollComment = `@DesiShowdown: ${winnerActor.config.name} takes the round!`;
      soundEngine.playGong(false);
      this.emitHudSnapshot();
    }
  }

  private updateCamera(dt: number): void {
    if (this.currentScreen === 'title') {
      _camDesired.set(0, 1.78, 7.25);
      _camTarget.set(0, 1.32, 1.15);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 6, dt);
      this.camera.lookAt(_camTarget);
      return;
    }

    if (this.currentScreen === 'select') {
      if (this.menuFaceZoom) {
        _camDesired.set(-2.5, 1.62, 3.05);
        _camTarget.set(-2.78, 1.5, 1.45);
      } else {
        _camDesired.set(0, 1.68, 7.25);
        _camTarget.set(0, 1.25, 1.15);
      }
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 6, dt);
      this.camera.lookAt(_camTarget);
      return;
    }

    const a1 = this.actors[0];
    const a2 = this.actors[1];
    if (!a1?.body || !a2?.body) return;

    if (this.koReplayActive && this.winnerIndex !== null) {
      this.koReplayTimer += dt;
      if (this.koReplayTimer >= this.koReplayDuration) {
        this.koReplayActive = false;
        this.emitHudSnapshot();
      } else {
        const p = this.koReplayTimer / this.koReplayDuration;
        const winnerActor = this.actors[this.winnerIndex];
        const loserActor = this.actors[this.winnerIndex === 0 ? 1 : 0];
        if (winnerActor?.body && loserActor?.body) {
          const wx = winnerActor.body.position.x;
          const lx = loserActor.body.position.x;
          const midX = THREE.MathUtils.lerp(lx, wx, THREE.MathUtils.clamp(p * 1.15, 0, 1));
          const orbitAngle = (p - 0.5) * 1.75;
          const radius = THREE.MathUtils.lerp(3.2, 4.9, Math.sin(p * Math.PI));
          _camDesired.set(
            THREE.MathUtils.clamp(midX + Math.sin(orbitAngle) * radius, -7.8, 7.8),
            THREE.MathUtils.lerp(1.05, 1.95, p),
            Math.max(2.4, Math.cos(orbitAngle) * radius)
          );
          _camTarget.set(midX, THREE.MathUtils.lerp(0.85, 1.28, p), 0);
          const replayFov = THREE.MathUtils.lerp(28, 37, p);
          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 8, dt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 8, dt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 8, dt);
          this.cameraFov = THREE.MathUtils.damp(this.cameraFov, replayFov, 7, dt);
          if (Math.abs(this.camera.fov - this.cameraFov) > 0.02) {
            this.camera.fov = this.cameraFov;
            this.camera.updateProjectionMatrix();
          }
          this.camera.lookAt(_camTarget);
          this.camera.rotateZ(Math.sin(p * Math.PI * 2) * 0.03);
          return;
        }
      }
    }

    if (this.finalBlowActive) {
      const winnerActor = this.actors[this.finalBlowWinnerIdx];
      const loserActor = this.actors[this.finalBlowLoserIdx];
      if (winnerActor?.body && loserActor?.body) {
        const t = this.finalBlowTimer;
        const dir = this.finalBlowDir;
        let targetFov = 42;
        let targetRoll = 0;
        let dampRate = 9;

        this.cameraShake = this.settings.cameraShakeEnabled
          ? Math.max(0, this.cameraShake - dt * 2.2)
          : 0;
        const shakeScale = t < 0.5 ? 0.45 : 0.12;
        const sx = (Math.random() - 0.5) * this.cameraShake * shakeScale;
        const sy = (Math.random() - 0.5) * this.cameraShake * shakeScale;

        const isComboFinisher = this.finalBlowIsMatchWin || this.finalBlowComboCount >= 2;
        if (t < 0.54) {
          // Angle 1: Dramatic tight Dutch-angle impact zoom close-up
          const ix = this.finalBlowImpactPos.x;
          const iy = Math.max(0.95, this.finalBlowImpactPos.y);
          _camDesired.set(
            THREE.MathUtils.clamp(ix - dir * (isComboFinisher ? 0.95 : 1.15), -7.8, 7.8) + sx,
            Math.max(0.86, iy - 0.12) + sy,
            isComboFinisher ? 3.05 : 3.65
          );
          _camTarget.set(ix + dir * 0.22, iy + 0.08, 0);
          targetFov = isComboFinisher ? 24 : 29;
          targetRoll = -dir * (isComboFinisher ? 0.11 : 0.09);
          dampRate = 18;
        } else if (t < 1.56) {
          // Angle 2: Contrasting slow-motion KO flight angle (cycles across 3 camera styles)
          const beatP = THREE.MathUtils.clamp((t - 0.54) / 1.02, 0, 1);
          const wx = winnerActor.body.position.x;
          const wy = Math.max(0, winnerActor.body.position.y);
          const lx = loserActor.body.position.x;
          const ly = Math.max(0, loserActor.body.position.y);

          if (this.finalBlowVariant === 0) {
            // Style A: Tekken-style low-angle orbiting arc around the flying loser
            const angle = -dir * (0.45 + beatP * 0.85);
            const radius = (isComboFinisher ? 3.9 : 4.35) + beatP * 0.8;
            _camDesired.set(
              THREE.MathUtils.clamp(lx + Math.sin(angle) * radius, -7.8, 7.8) + sx,
              0.78 + beatP * 0.34 + sy,
              Math.max(2.25, Math.cos(angle) * radius)
            );
            _camTarget.set(THREE.MathUtils.lerp(lx, wx, 0.26), Math.max(0.92, ly + 0.92), 0);
            targetFov = isComboFinisher ? 29 : 33;
            targetRoll = dir * 0.06;
          } else if (this.finalBlowVariant === 1) {
            // Style B: Over-the-shoulder attacker hero shot watching the loser soar across the ring
            _camDesired.set(
              THREE.MathUtils.clamp(wx - dir * 1.95, -7.8, 7.8) + sx,
              Math.max(1.55, wy + 1.65) + sy,
              (isComboFinisher ? 2.65 : 2.95) + beatP * 0.65
            );
            _camTarget.set(lx, Math.max(0.9, ly + 0.88), 0);
            targetFov = isComboFinisher ? 31 : 35;
            targetRoll = -dir * 0.05;
          } else {
            // Style C: Elevated 3/4 diagonal crane shot tracking the knockdown drop
            const midX = (wx + lx) * 0.5;
            _camDesired.set(
              THREE.MathUtils.clamp(midX + dir * (2.1 - beatP * 1.4), -7.8, 7.8) + sx,
              4.0 - beatP * 1.1 + sy,
              (isComboFinisher ? 4.0 : 4.45) + beatP * 0.85
            );
            _camTarget.set(THREE.MathUtils.lerp(lx, midX, 0.35), Math.max(0.65, ly + 0.72), 0);
            targetFov = isComboFinisher ? 32 : 36;
            targetRoll = dir * 0.05;
          }
          dampRate = 9.5;
        } else {
          // Angle 3: Low-angle mat slam & victorious hero reveal
          const beat3P = THREE.MathUtils.clamp(
            (t - 1.56) / Math.max(0.1, this.finalBlowDuration - 1.56),
            0,
            1
          );
          const wx = winnerActor.body.position.x;
          const wy = Math.max(0, winnerActor.body.position.y);
          const lx = loserActor.body.position.x;
          const midX = (wx + lx) * 0.5;
          const focusX = THREE.MathUtils.lerp(midX, wx, 0.58);
          _camDesired.set(
            THREE.MathUtils.clamp(focusX - dir * 0.85, -7.4, 7.4) + sx,
            1.38 + beat3P * 0.62 + sy,
            THREE.MathUtils.lerp(isComboFinisher ? 4.6 : 5.1, 6.6, beat3P)
          );
          _camTarget.set(focusX, 1.25 + wy * 0.32, 0);
          targetFov = THREE.MathUtils.lerp(isComboFinisher ? 31 : 34, 40, beat3P);
          targetRoll = 0;
          dampRate = 6.5;
        }

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, dampRate, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, dampRate, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, dampRate, dt);
        this.cameraFov = THREE.MathUtils.damp(this.cameraFov, targetFov, 9, dt);
        this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 7, dt);
        if (Math.abs(this.camera.fov - this.cameraFov) > 0.02) {
          this.camera.fov = this.cameraFov;
          this.camera.updateProjectionMatrix();
        }
        this.camera.lookAt(_camTarget);
        if (Math.abs(this.cameraRoll) > 0.0005) {
          this.camera.rotateZ(this.cameraRoll);
        }
        return;
      }
    }

    if (this.superCinematicTimer <= 0 && Math.abs(this.camera.fov - 37) > 0.02) {
      this.cameraFov = THREE.MathUtils.damp(this.cameraFov, 37, 8, dt);
      this.camera.fov = this.cameraFov;
      this.camera.updateProjectionMatrix();
    }
    this.cameraRoll = 0;

    if (this.superCinematicTimer > 0) {
      const caster = this.actors[this.superCasterIndex];
      const target = this.actors[this.superCasterIndex === 0 ? 1 : 0];
      if (caster?.body && target?.body) {
        const superElapsed = Math.max(0, this.superCinematicTotal - this.superCinematicTimer);
        const midX = (caster.body.position.x + target.body.position.x) * 0.5;
        const sepX = Math.abs(caster.body.position.x - target.body.position.x);
        if (superElapsed < 0.7) {
          // Phase 1: Punchy reveal framing BOTH the rising caster and the target
          const focusX = THREE.MathUtils.lerp(midX, caster.body.position.x, 0.35);
          this.cameraFov = THREE.MathUtils.damp(this.cameraFov, 39, 8.0, dt);
          this.camera.fov = this.cameraFov;
          this.camera.updateProjectionMatrix();
          _camDesired.set(
            focusX * 0.85,
            2.45,
            Math.max(10.6, 8.8 + sepX * 0.42)
          );
          _camTarget.set(focusX, 1.8, 0);
        } else {
          // Phase 2: Wide hero action shot so every beam, bolt, car, rook, and impact reads crystal clear
          const pullZ = Math.max(11.6, 9.6 + sepX * 0.45);
          this.cameraFov = THREE.MathUtils.damp(this.cameraFov, 41, 6.5, dt);
          this.camera.fov = this.cameraFov;
          this.camera.updateProjectionMatrix();
          this.cameraShake = this.settings.cameraShakeEnabled
            ? Math.max(0, this.cameraShake - dt * 2.0)
            : 0;
          const sx = (Math.random() - 0.5) * this.cameraShake * 0.55;
          const sy = (Math.random() - 0.5) * this.cameraShake * 0.55;
          _camDesired.set(midX * 0.78 + sx, 2.35 + sy, pullZ);
          _camTarget.set(midX, 1.65, 0);
        }
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 7.5, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 7.5, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 7.5, dt);
        this.camera.lookAt(_camTarget);
        return;
      }
    }

    if (
      (this.matchPhase === 'round_end' || this.matchPhase === 'match_end') &&
      this.lastRoundWinnerIndex !== null
    ) {
      const winnerActor = this.actors[this.lastRoundWinnerIndex];
      if (winnerActor?.body) {
        const winX = winnerActor.body.position.x;
        // Center directly on the winning fighter head-to-toe in the open viewport between top banner and bottom bar
        const zoomZ = this.matchPhase === 'match_end' ? 5.35 : 5.45;
        const camY = 1.55;
        const lookY = this.matchPhase === 'match_end' ? 0.85 : 0.98;
        _camDesired.set(
          THREE.MathUtils.clamp(winX * 0.95, -6.2, 6.2),
          camY,
          zoomZ
        );
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 5.2, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 5.2, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 5.2, dt);
        _midPoint.set(winX, lookY, 0);
        this.camera.lookAt(_midPoint);
        return;
      }
    }

    const midX = (a1.body.position.x + a2.body.position.x) * 0.5;
    const distX = Math.abs(a1.body.position.x - a2.body.position.x);
    const maxAirY = Math.max(0, a1.body.position.y, a2.body.position.y);
    const zoomZ = THREE.MathUtils.clamp(6.6 + distX * 0.58 + maxAirY * 0.25, 7.45, 13.0);
    const heightY = THREE.MathUtils.clamp(1.88 + distX * 0.11 + maxAirY * 0.28, 1.98, 3.25);

    this.cameraShake = this.settings.cameraShakeEnabled
      ? Math.max(0, this.cameraShake - dt * 2.6)
      : 0;
    this.cameraFovPunch = THREE.MathUtils.damp(this.cameraFovPunch, 0, 12, dt);
    this.cameraRollPunch = THREE.MathUtils.damp(this.cameraRollPunch, 0, 11, dt);
    this.exposurePulse = THREE.MathUtils.damp(this.exposurePulse, 0, 10, dt);
    const targetExp = 1.02 + this.exposurePulse;
    if (Math.abs(this.renderer.toneMappingExposure - targetExp) > 0.002) {
      this.renderer.toneMappingExposure = targetExp;
    }

    const desiredPlayFov = THREE.MathUtils.clamp(37 - this.cameraFovPunch, 30, 40);
    if (Math.abs(this.camera.fov - desiredPlayFov) > 0.03) {
      this.cameraFov = desiredPlayFov;
      this.camera.fov = desiredPlayFov;
      this.camera.updateProjectionMatrix();
    }

    const sx = (Math.random() - 0.5) * this.cameraShake * 0.65;
    const sy = (Math.random() - 0.5) * this.cameraShake * 0.65;
    const breathAmp = this.crowdExcitement > 0.5 ? 1.55 : 1.0;
    const breathX = Math.sin(this.elapsed * 0.9 * breathAmp) * 0.02 * breathAmp;
    const breathY = Math.cos(this.elapsed * 1.35 * breathAmp) * 0.013 * breathAmp;

    _camDesired.set(midX * 0.82 + sx + breathX, heightY + sy + breathY, zoomZ);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 7, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 7, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 7, dt);
    _midPoint.set(midX, 1.18 + maxAirY * 0.24, 0);
    this.camera.lookAt(_midPoint);
    if (this.settings.cameraShakeEnabled && Math.abs(this.cameraRollPunch) > 0.0006) {
      this.camera.rotateZ(this.cameraRollPunch);
    }
  }

  private toHudFighter(actor: FighterActor | null): MatchHudSnapshot['p1'] {
    if (!actor) {
      return {
        id: 'sourav_joshi',
        name: '',
        handle: '',
        health: 120,
        maxHealth: 120,
        superMeter: 0,
        combo: 0,
        comboDamage: 0,
        roundsWon: 0,
        action: 'idle',
        isBlocking: false,
        isBoss: false,
      };
    }
    return {
      id: actor.config.id,
      name: actor.config.name,
      handle: actor.config.handle,
      health: Math.ceil(actor.health),
      maxHealth: actor.maxHealth,
      superMeter: Math.round(actor.superMeter),
      combo: actor.combo,
      comboDamage: Math.round(actor.comboDamage),
      roundsWon: actor.roundsWon,
      action: actor.action,
      isBlocking: actor.isBlocking || actor.isBackBlocking,
      isInvulnerable: actor.invulnTimer > 0,
      isBoss: actor.isBoss,
    };
  }

  private updateBubblePositions(): void {
    for (let i = 0; i < 2; i++) {
      const idx = i as 0 | 1;
      const actor = this.actors[idx];
      const b = this.fighterBubbles[idx];
      if (!actor?.body || !b.visible) continue;
      _projVec.set(actor.body.position.x, actor.body.position.y + 2.02, 0);
      _projVec.project(this.camera);
      b.xPct = THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 14, 86);
      b.yPct = THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 18, 56);
    }
    if (this.fighterBubbles[0].visible && this.fighterBubbles[1].visible) {
      const dxPct = this.fighterBubbles[1].xPct - this.fighterBubbles[0].xPct;
      if (Math.abs(dxPct) < 28) {
        const mid = (this.fighterBubbles[0].xPct + this.fighterBubbles[1].xPct) * 0.5;
        if (dxPct >= 0) {
          this.fighterBubbles[0].xPct = THREE.MathUtils.clamp(mid - 15, 13, 87);
          this.fighterBubbles[1].xPct = THREE.MathUtils.clamp(mid + 15, 13, 87);
        } else {
          this.fighterBubbles[1].xPct = THREE.MathUtils.clamp(mid - 15, 13, 87);
          this.fighterBubbles[0].xPct = THREE.MathUtils.clamp(mid + 15, 13, 87);
        }
      }
    }
  }

  private emitHudSnapshot(): void {
    this.updateBubblePositions();
    for (const fc of this.floatingCallouts) {
      _projVec.set(fc.worldX, fc.worldY + (fc.life / Math.max(0.01, fc.maxLife)) * 0.45, 0);
      _projVec.project(this.camera);
      fc.xPct = THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 14, 86);
      fc.yPct = THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 62);
    }
    this.callbacks.onHudUpdate({
      phase: this.matchPhase,
      round: this.round,
      timerSeconds: Math.ceil(this.timerSeconds),
      bannerText: this.bannerText,
      liveTicker: this.liveTicker,
      trollComment: this.trollComment,
      winnerIndex: this.winnerIndex,
      winReason: this.winReason,
      p1: this.toHudFighter(this.actors[0]),
      p2: this.toHudFighter(this.actors[1]),
      fighterBubbles: [
        { ...this.fighterBubbles[0] },
        { ...this.fighterBubbles[1] },
      ],
      hitCallout: this.hitCallout ? { ...this.hitCallout } : null,
      floatingCallouts: this.floatingCallouts.map((fc) => ({
        id: fc.id,
        text: fc.text,
        color: fc.color,
        kind: fc.kind,
        xPct: fc.xPct,
        yPct: fc.yPct,
      })),
      superFreezeActive: this.superFreezeTimer > 0,
      superBannerTitle: this.superBannerTitle || undefined,
      superBannerAccent: this.superBannerAccent || undefined,
      superCasterIndex: this.superCasterIndex,
      koOutcomeLabel: this.koOutcomeLabel || undefined,
      showMatchSummary: this.matchPhase === 'match_end' && this.matchSummaryDelayTimer <= 0,
      missionSupersLanded: this.missionSupersLanded,
      isFinalBlow: this.finalBlowActive,
      koReplayActive: this.koReplayActive,
      winnerTauntName: this.winnerTauntName || undefined,
      winnerTauntEmoji: this.winnerTauntEmoji || undefined,
      training:
        this.matchMode === 'training'
          ? {
              challengeIndex: this.trainingChallengeIndex,
              completedIds: [...this.trainingCompletedIds],
              bestCombo: this.trainingBestCombo,
              bestDamage: this.trainingBestDamage,
              lastHitDamage: this.trainingLastHitDamage,
              justCompletedTitle: this.trainingJustCompletedTitle,
            }
          : undefined,
    });
  }

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;

      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (!this.isSoftwareGl && this.settings.targetFps < 120) {
        const minInterval = 1000 / this.settings.targetFps - 1.5;
        if (this.lastFrameRenderAt > 0 && now - this.lastFrameRenderAt < minInterval) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
      }
      this.lastFrameRenderAt = now;

      this.fpsFrames += 1;
      const fpsElapsed = now - this.fpsSampleStart;
      if (fpsElapsed >= 450) {
        const measuredFps = Math.max(1, Math.round((this.fpsFrames * 1000) / fpsElapsed));
        this.callbacks.onFpsUpdate?.(measuredFps);
        this.fpsFrames = 0;
        this.fpsSampleStart = now;
      }

      const dtNowMs = performance.now();
      const rawDt = Math.min(Math.max(0, (dtNowMs - this.lastFrameTimeMs) * 0.001), 0.05);
      this.lastFrameTimeMs = dtNowMs;
      const isMatchPaused = this.paused && this.currentScreen === 'match';
      const dt = isMatchPaused ? 0 : rawDt;
      this.elapsed += dt;

      let timeScale = 1.0;
      if (this.finalBlowActive) {
        const isMatchOrCombo = this.finalBlowIsMatchWin || this.finalBlowComboCount >= 2;
        if (this.finalBlowTimer < 0.54) {
          timeScale = isMatchOrCombo ? 0.09 : 0.14;
        } else if (this.finalBlowTimer < 1.56) {
          timeScale = isMatchOrCombo ? 0.17 : 0.22;
        } else {
          const ramp = THREE.MathUtils.clamp(
            (this.finalBlowTimer - 1.56) / Math.max(0.1, this.finalBlowDuration - 1.56),
            0,
            1
          );
          timeScale = THREE.MathUtils.lerp(0.2, 0.58, ramp);
        }
      }
      const simDt = dt * timeScale;
      this.simElapsed += simDt;

      if (this.arena && !isMatchPaused) {
        const darkTarget =
          this.superCinematicTimer > 0
            ? 1
            : this.finalBlowActive
              ? this.finalBlowWasSuper
                ? 0.92
                : 0.48
              : 0;
        this.superDarkenAmount = THREE.MathUtils.damp(this.superDarkenAmount, darkTarget, 8, dt);
        this.arena.setSuperDarkening(this.superDarkenAmount);

        const koFlash =
          this.finalBlowActive
            ? 1.0
            : this.superCinematicTimer > 0
              ? 0.65
              : this.matchPhase === 'match_end'
                ? 0.48
                : 0;
        const anyLowHp =
          this.matchMode !== 'training' &&
          this.matchPhase === 'fighting' &&
          this.actors.some((a) => a && a.health / Math.max(1, a.maxHealth) < 0.25);
        if (this.superCinematicTimer > 0 || this.finalBlowActive || this.matchPhase === 'match_end') {
          this.crowdExcitement = Math.max(this.crowdExcitement, 0.94);
        } else if (anyLowHp) {
          this.crowdExcitement = Math.max(this.crowdExcitement, 0.68);
        } else {
          this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.52);
        }
        this.arena.updateCrowd(this.elapsed, this.crowdExcitement, this.crowdCheerTeam, koFlash);
      }

      if (this.currentScreen === 'title' || this.currentScreen === 'select') {
        if (this.menuPreviewP1) {
          animateFighterRig(this.menuPreviewP1, 'idle', 0, 0, this.elapsed, 0, dt);
        }
        if (this.menuPreviewP2) {
          animateFighterRig(
            this.menuPreviewP2,
            this.currentScreen === 'title' ? 'victory' : 'idle',
            0,
            0,
            this.elapsed + 1.3,
            0,
            dt
          );
        }
      } else if (!isMatchPaused) {
        for (let fi = this.floatingCallouts.length - 1; fi >= 0; fi--) {
          this.floatingCallouts[fi].life += dt;
          if (this.floatingCallouts[fi].life >= this.floatingCallouts[fi].maxLife) {
            this.floatingCallouts.splice(fi, 1);
          }
        }

        if (this.superFreezeTimer > 0) {
          // 0.6s dramatic comic freeze-frame pause before unleashing the full-screen 3D super attack
          this.superFreezeTimer = Math.max(0, this.superFreezeTimer - dt);
          if (this.superFreezeTimer <= 0 && this.superPendingVfx) {
            const caster = this.actors[this.superCasterIndex];
            const dirSign = caster ? (Math.sin(caster.facingYaw) >= 0 ? 1 : -1) : 1;
            if (caster?.body) {
              caster.body.velocity.y = 8.8;
              caster.body.velocity.x =
                dirSign * (caster.config.id === 'sourav_joshi' ? 2.4 : 0.85);
            }
            this.superVfx.trigger(
              this.superPendingVfx.fighterId,
              this.superPendingVfx.casterPos,
              this.superPendingVfx.targetPos,
              this.superPendingVfx.durationSec
            );
            this.superPendingVfx = null;
            this.emitHudSnapshot();
          }
        } else {
          if (this.superCinematicTimer > 0) {
            const activeCaster = this.actors[this.superCasterIndex];
            if (!activeCaster?.body || activeCaster.action !== 'super' || activeCaster.health <= 0) {
              this.cancelActiveSuper(true, Boolean(activeCaster && activeCaster.health <= 0));
            } else {
              this.superCinematicTimer = Math.max(0, this.superCinematicTimer - dt);
              if (this.superCinematicTimer <= 0) {
                const casterX = activeCaster.body.position.x;
                this.cancelActiveSuper(true, false);
                this.physics.spawnLandingDust(new THREE.Vector3(casterX, 0, 0), 10);
              }
            }
          }
          for (let bi = 0; bi < 2; bi++) {
            if (this.bubbleTimers[bi] > 0) {
              this.bubbleTimers[bi] -= dt;
              if (this.bubbleTimers[bi] <= 0) {
                this.bubbleTimers[bi] = 0;
                this.fighterBubbles[bi].visible = false;
                this.emitHudSnapshot();
              }
            }
          }

          if (this.hitstopTimer > 0) {
            this.hitstopTimer -= dt;
          } else {
            for (const act of this.actors) {
              if (act?.body) act.prevVy = act.body.velocity.y;
            }
            this.physics.step(simDt);
            this.updateActors(simDt);
            this.updateMatchFlow(dt);
          }

          this.superVfx.update(simDt);
          this.victoryParticles.update(dt);
        }

        if (this.matchMode !== 'online_2p' && this.matchPhase === 'fighting') {
          const p1Body = this.actors[0]?.body;
          const p2Body = this.actors[1]?.body;
          if (this.crowdExcitement >= 0.88 && p1Body && p2Body) {
            const needHeal =
              (this.actors[0]?.health ?? 100) / Math.max(1, this.actors[0]?.maxHealth ?? 100) < 0.5 ||
              (this.actors[1]?.health ?? 100) / Math.max(1, this.actors[1]?.maxHealth ?? 100) < 0.5;
            const spawned = this.powerUps.trySpawnFromCrowd(p1Body.position.x, p2Body.position.x, needHeal);
            if (spawned) {
              soundEngine.playCrowdCheer(0.55);
              if (spawned === 'chai') {
                this.pushCallout('CROWD THREW CHAI!', '#34d399');
              } else {
                this.pushCallout('SHAKTI ORB DROP!', '#facc15');
              }
            }
          }
          const p1Pos = p1Body ? new THREE.Vector3(p1Body.position.x, p1Body.position.y, 0) : null;
          const p2Pos = p2Body ? new THREE.Vector3(p2Body.position.x, p2Body.position.y, 0) : null;
          const pickups = this.powerUps.update(simDt, p1Pos, p2Pos);
          for (const ev of pickups) {
            const picker = this.actors[ev.pickerIndex];
            if (!picker || picker.health <= 0) continue;
            if (ev.type === 'chai') {
              const healAmt = 18;
              picker.health = Math.min(picker.maxHealth, picker.health + healAmt);
              this.physics.spawnCustomHitEffect(ev.pos, ['#34d399', '#a7f3d0', '#fef08a'], 18, '#34d399', 1.15);
              soundEngine.playUiSelect();
              this.pushCallout(`${picker.config.name}: CHAI +${healAmt} HP!`, '#34d399');
            } else {
              const shaktiGain = 28;
              picker.superMeter = Math.min(100, picker.superMeter + shaktiGain);
              this.physics.spawnCustomHitEffect(ev.pos, ['#facc15', '#fef08a', '#f59e0b'], 22, '#facc15', 1.25);
              soundEngine.playSuperActivate();
              this.pushCallout(`${picker.config.name}: SHAKTI +${shaktiGain}!`, '#facc15');
            }
            this.calloutTimer = 1.6;
            this.emitHudSnapshot();
          }
        }

        if (this.matchMode === 'online_2p' && this.currentScreen === 'match') {
          this.onlineInputAccum += dt;
          const localMove = this.readLocalMoveInput();
          const inputKey = `${Math.round(localMove.x * 10)}:${localMove.jump ? 1 : 0}:${localMove.block ? 1 : 0}`;
          if (inputKey !== this.lastSentInputKey || this.onlineInputAccum >= 0.08) {
            this.lastSentInputKey = inputKey;
            this.onlineInputAccum = 0;
            this.callbacks.onOnlineSendInput?.({
              x: localMove.x,
              jump: localMove.jump,
              block: localMove.block,
            });
          }

          if (this.onlineRole === 'host' && this.actors[0] && this.actors[1]) {
            this.onlineStateAccum += dt;
            if (this.onlineStateAccum >= 0.065) {
              this.onlineStateAccum = 0;
              const pack = (a: FighterActor): OnlineFighterSync => ({
                x: a.body?.position.x ?? 0,
                y: a.body?.position.y ?? 0,
                vx: a.body?.velocity.x ?? 0,
                vy: a.body?.velocity.y ?? 0,
                health: a.health,
                maxHealth: a.maxHealth,
                superMeter: a.superMeter,
                combo: a.combo,
                comboDamage: a.comboDamage,
                roundsWon: a.roundsWon,
                action: a.action,
                actionTimer: a.actionTimer,
                actionDuration: a.actionDuration,
                isBlocking: a.isBlocking,
                facingYaw: a.facingYaw,
              });
              this.callbacks.onOnlineSendState?.({
                phase: this.matchPhase,
                round: this.round,
                timerSeconds: this.timerSeconds,
                bannerText: this.bannerText,
                winnerIndex: this.winnerIndex,
                winReason: this.winReason,
                p1: pack(this.actors[0]),
                p2: pack(this.actors[1]),
              });
            }
          }
        }

        this.hudAccum += dt;
        if (this.hudAccum >= 0.06) {
          this.hudAccum = 0;
          this.emitHudSnapshot();
        }
      }

      if (!isMatchPaused) {
        this.updateCamera(dt);
      }
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };

    if (this.isSoftwareGl) this.frameId = window.setTimeout(tick, 16);
    else this.frameId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearActors();
    soundEngine.stopFightMusic();
    this.superVfx.dispose();
    this.victoryParticles.dispose();
    this.powerUps.dispose();
    this.physics.dispose();
    this.arena?.dispose();
    this.shadowTex.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
