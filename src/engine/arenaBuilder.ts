import * as THREE from 'three';
import { ArenaId, FighterConfig } from '../types/game';
import { SHOWDOWN_ARENAS, YOUTUBER_ROSTER } from '../data/presets';
import {
  createArenaGroundTexture,
  createArenaNormalMap,
  createArenaRoughnessMap,
  createCreatorStudioScreenTexture,
  createDynamicFanPosterTexture,
  createFanFestScreenTexture,
  createSkyDomeTexture,
  createSkyscraperFacadeTexture,
} from './textures';

export interface CrowdMemberEntry {
  group: THREE.Group;
  baseY: number;
  phase: number;
  team: 'p1' | 'p2';
  posterMesh?: THREE.Mesh;
  glowStick?: THREE.Mesh;
}

export interface ShowdownArena {
  id: ArenaId;
  halfWidth: number;
  group: THREE.Group;
  spotBeams: THREE.Mesh[];
  crowdMembers: THREE.Group[];
  updateCrowdMatchup: (p1: FighterConfig, p2: FighterConfig) => void;
  updateCrowd: (
    elapsed: number,
    excitement: number,
    cheerTeam: 'both' | 'p1' | 'p2',
    koFlash?: number
  ) => void;
  setSuperDarkening: (amount: number) => void;
  setShadowsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

function buildTripod(height: number, legColor = '#1e293b'): THREE.Group {
  const tripod = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: legColor, metalness: 0.7, roughness: 0.35 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, height, 8), mat);
  stem.position.y = height * 0.5 + 0.45;
  tripod.add(stem);

  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 1.05, 6), mat);
    leg.position.set(Math.cos(ang) * 0.28, 0.44, Math.sin(ang) * 0.28);
    leg.rotation.z = Math.cos(ang) * 0.46;
    leg.rotation.x = -Math.sin(ang) * 0.46;
    tripod.add(leg);
  }
  return tripod;
}

export function buildShowdownArena(
  arenaId: ArenaId,
  scene: THREE.Scene,
  maxAnisotropy: number,
  _isSoftwareGl = false
): ShowdownArena {
  const cfg = SHOWDOWN_ARENAS.find((a) => a.id === arenaId) || SHOWDOWN_ARENAS[0];
  const halfWidth = 10.5;
  const group = new THREE.Group();
  const spotBeams: THREE.Mesh[] = [];
  const crowdMembers: THREE.Group[] = [];
  const crowdEntries: CrowdMemberEntry[] = [];
  const cameraFlashes: THREE.Mesh[] = [];

  const baseSkyColor = new THREE.Color(cfg.skyColor);
  const darkSkyColor = new THREE.Color('#04060e');
  const baseFogColor = new THREE.Color(cfg.fogColor);
  const darkFogColor = new THREE.Color('#050814');

  scene.background = baseSkyColor.clone();
  const fog = new THREE.FogExp2(cfg.fogColor, 0.0068);
  scene.fog = fog;

  // 3D Atmospheric Daylight Sky Dome
  const skyDomeTex = createSkyDomeTexture(arenaId, maxAnisotropy);
  const skyDomeMat = new THREE.MeshBasicMaterial({
    map: skyDomeTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    color: new THREE.Color('#ffffff'),
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 24), skyDomeMat);
  skyDome.rotation.y = -Math.PI / 2;
  group.add(skyDome);

  const isFanFest = arenaId === 'mumbai_rooftop';
  const isStudio = arenaId === 'creator_studio';
  const extraTextures: THREE.Texture[] = [];

  const baseHemiIntensity = isFanFest ? 0.96 : isStudio ? 1.0 : 0.94;
  const hemi = new THREE.HemisphereLight(
    isFanFest ? 0xd8b4fe : isStudio ? 0xffe4b5 : 0xdbeafe,
    isFanFest ? 0x312e81 : isStudio ? 0x4a1525 : 0x93c5fd,
    baseHemiIntensity
  );
  group.add(hemi);

  const baseKeyIntensity = isFanFest ? 2.15 : isStudio ? 2.25 : 2.2;
  const keyLight = new THREE.DirectionalLight(
    isFanFest ? 0xf8fafc : isStudio ? 0xfffbeb : 0xf8fafc,
    baseKeyIntensity
  );
  keyLight.position.set(isFanFest ? -6 : 7, 17, 13);
  keyLight.castShadow = false;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 42;
  keyLight.shadow.camera.left = -13;
  keyLight.shadow.camera.right = 13;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(
    isFanFest ? 0x22d3ee : isStudio ? 0xfbbf24 : 0xa5f3fc,
    isFanFest || isStudio ? 1.05 : 0.72
  );
  rimLight.position.set(-11, 10, -10);
  group.add(rimLight);

  if (isFanFest) {
    const magentaFill = new THREE.DirectionalLight(0xf472b6, 0.78);
    magentaFill.position.set(12, 9, -8);
    group.add(magentaFill);
  } else if (isStudio) {
    const crimsonFill = new THREE.DirectionalLight(0xf43f5e, 0.8);
    crimsonFill.position.set(12, 9, -8);
    group.add(crimsonFill);
  }

  // Patterned Arena Floor (Sleek Gold/Crimson Broadcast Deck vs Cyan/Magenta Neon Grid)
  const groundTex = createArenaGroundTexture(arenaId, maxAnisotropy);
  const groundRoughnessMap = createArenaRoughnessMap(arenaId);
  const groundNormalMap = createArenaNormalMap(arenaId);
  const isSleekArena = isFanFest || isStudio;
  const stageDeck = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2 + 2.4, 1.2, 10.6),
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughnessMap: groundRoughnessMap,
      normalMap: groundNormalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: isSleekArena ? 0.34 : 0.72,
      metalness: isSleekArena ? 0.32 : 0.06,
      envMapIntensity: isSleekArena ? 0.65 : 0.36,
    })
  );
  stageDeck.position.y = -0.6;
  group.add(stageDeck);

  // Stage Apron Rim & 4 Corner Posts
  const apronMat = new THREE.MeshStandardMaterial({
    color: isFanFest ? '#1e293b' : isStudio ? '#27171c' : '#64748b',
    metalness: isSleekArena ? 0.76 : 0.45,
    roughness: isSleekArena ? 0.26 : 0.56,
  });
  const stageApron = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2 + 2.64, 0.18, 10.82),
    apronMat
  );
  stageApron.position.y = -0.1;
  group.add(stageApron);

  if (isSleekArena) {
    // Glowing LED neon strips lining the stage edge (Cyan/Pink for Fan Fest, Gold/Crimson for Studio)
    const topStrip = new THREE.Mesh(
      new THREE.BoxGeometry(halfWidth * 2 + 2.72, 0.075, 0.08),
      new THREE.MeshBasicMaterial({ color: isFanFest ? '#22d3ee' : '#facc15' })
    );
    topStrip.position.set(0, -0.02, 5.42);
    group.add(topStrip);

    const botStrip = new THREE.Mesh(
      new THREE.BoxGeometry(halfWidth * 2 + 2.72, 0.065, 0.08),
      new THREE.MeshBasicMaterial({ color: isFanFest ? '#ec4899' : '#ef4444' })
    );
    botStrip.position.set(0, -0.19, 5.42);
    group.add(botStrip);
  }

  const postMat = new THREE.MeshStandardMaterial({
    color: isFanFest ? '#94a3b8' : isStudio ? '#f59e0b' : '#cbd5e1',
    metalness: isSleekArena ? 0.82 : 0.45,
    roughness: isSleekArena ? 0.24 : 0.36,
  });
  const turnbuckleCapMat = new THREE.MeshStandardMaterial({
    color: isFanFest ? '#22d3ee' : isStudio ? '#facc15' : '#22d3ee',
    emissive: isFanFest ? '#ec4899' : isStudio ? '#dc2626' : '#0891b2',
    emissiveIntensity: isSleekArena ? 0.85 : 0.18,
    roughness: 0.28,
    metalness: 0.4,
  });
  [
    [-11.2, -4.9],
    [11.2, -4.9],
    [-11.2, 4.9],
    [11.2, 4.9],
  ].forEach(([px, pz], idx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.35, 12), postMat);
    post.position.set(px, 0.67, pz);
    group.add(post);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.125, 0.14, 12),
      isFanFest
        ? new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? '#22d3ee' : '#ec4899' })
        : isStudio
          ? new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? '#facc15' : '#ef4444' })
          : turnbuckleCapMat
    );
    cap.position.set(px, 1.36, pz);
    group.add(cap);
  });

  // Outer Floor (Dark Rooftop Deck vs Dark Obsidian Broadcast Floor)
  const outerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({
      color: isFanFest ? '#0e1124' : isStudio ? '#160d11' : '#64748b',
      roughness: isSleekArena ? 0.36 : 0.84,
      metalness: isSleekArena ? 0.3 : 0.05,
    })
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -1.2;
  group.add(outerFloor);

  // =========================================================================
  // DISTINCT BACKDROPS:
  //   - creator_studio: Gold & Crimson Live Broadcast Awards Arena (Curved Arch + LED Wall + Warm Skyline)
  //   - mumbai_rooftop: Neon Mumbai Rooftop Concert Stage (Flat Truss Arch + Cyan/Pink LED Wall + Night Skyline)
  // =========================================================================
  if (isFanFest) {
    // 1. Illuminated Mumbai Skyscraper Skyline behind the rooftop edge
    const facadeTexA = createSkyscraperFacadeTexture(0);
    const facadeTexB = createSkyscraperFacadeTexture(1);
    const facadeTexC = createSkyscraperFacadeTexture(2);
    extraTextures.push(facadeTexA, facadeTexB, facadeTexC);
    const buildingTexList = [facadeTexA, facadeTexB, facadeTexC];
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#fb7185' });

    const towers: { x: number; z: number; w: number; h: number; d: number; edgeColor: string }[] = [
      { x: -24, z: -26, w: 4.5, h: 16, d: 4.2, edgeColor: '#22d3ee' },
      { x: -18.5, z: -23, w: 4.2, h: 22, d: 4.2, edgeColor: '#a855f7' },
      { x: -13.5, z: -28, w: 4.8, h: 14, d: 4.5, edgeColor: '#ec4899' },
      { x: -8.5, z: -25, w: 3.8, h: 25, d: 3.8, edgeColor: '#38bdf8' },
      { x: -4.0, z: -29, w: 4.6, h: 19, d: 4.2, edgeColor: '#facc15' },
      { x: 1.5, z: -27, w: 5.0, h: 27, d: 4.6, edgeColor: '#ec4899' },
      { x: 7.2, z: -25, w: 4.0, h: 21, d: 4.0, edgeColor: '#22d3ee' },
      { x: 12.6, z: -28, w: 4.6, h: 16, d: 4.4, edgeColor: '#a855f7' },
      { x: 18.0, z: -23.5, w: 4.4, h: 24, d: 4.2, edgeColor: '#f43f5e' },
      { x: 24.0, z: -26, w: 5.0, h: 17, d: 4.6, edgeColor: '#22d3ee' },
    ];

    towers.forEach((t, idx) => {
      const tex = buildingTexList[idx % buildingTexList.length];
      const mat = new THREE.MeshStandardMaterial({
        color: '#1e1b4b',
        map: tex,
        emissiveMap: tex,
        emissive: '#ffffff',
        emissiveIntensity: 0.72,
        roughness: 0.55,
        metalness: 0.2,
      });
      const tower = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), mat);
      tower.position.set(t.x, t.h * 0.5 - 1.2, t.z);
      group.add(tower);

      const roofNeon = new THREE.Mesh(
        new THREE.BoxGeometry(t.w + 0.14, 0.22, t.d + 0.14),
        new THREE.MeshBasicMaterial({ color: t.edgeColor })
      );
      roofNeon.position.set(t.x, t.h - 1.1, t.z);
      group.add(roofNeon);

      if (idx % 2 === 1) {
        const antenna = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.08, 2.2, 6),
          new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.7 })
        );
        antenna.position.set(t.x, t.h - 0.1, t.z);
        group.add(antenna);

        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), beaconMat);
        beacon.position.set(t.x, t.h + 1.05, t.z);
        group.add(beacon);
      }
    });

    // 2. Massive Steel Concert Lighting Truss Arch framing the entire stage
    const trussSteelMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      metalness: 0.82,
      roughness: 0.28,
    });
    const trussAccentCyan = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    const trussAccentPink = new THREE.MeshBasicMaterial({ color: '#ec4899' });

    [-12.2, 12.2].forEach((tx, idx) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 10.6, 0.85), trussSteelMat);
      pillar.position.set(tx, 4.1, -9.8);
      group.add(pillar);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 10.2, 0.92),
        idx === 0 ? trussAccentCyan : trussAccentPink
      );
      strip.position.set(tx, 4.1, -9.8);
      group.add(strip);
    });

    const overheadBeam = new THREE.Mesh(new THREE.BoxGeometry(25.4, 0.78, 0.85), trussSteelMat);
    overheadBeam.position.set(0, 9.2, -9.8);
    group.add(overheadBeam);

    const beamNeonTop = new THREE.Mesh(new THREE.BoxGeometry(25.5, 0.14, 0.92), trussAccentCyan);
    beamNeonTop.position.set(0, 9.6, -9.8);
    group.add(beamNeonTop);
    const beamNeonBot = new THREE.Mesh(new THREE.BoxGeometry(25.5, 0.14, 0.92), trussAccentPink);
    beamNeonBot.position.set(0, 8.8, -9.8);
    group.add(beamNeonBot);

    // 3. Widescreen Glowing LED "FAN FEST LIVE" Stage Screen directly behind the crowd
    const screenTex = createFanFestScreenTexture(maxAnisotropy);
    extraTextures.push(screenTex);
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(16.6, 6.2, 0.35), trussSteelMat);
    screenFrame.position.set(0, 5.4, -10.5);
    group.add(screenFrame);

    const ledScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(15.8, 5.55),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    ledScreen.position.set(0, 5.4, -10.3);
    group.add(ledScreen);

    // 4. Rooftop Parapet Railings flanking the concert sides
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(44, 0.7, 0.4),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.4 })
    );
    parapet.position.set(0, -0.85, -14.8);
    group.add(parapet);
  } else {
    // Creator Studio Live: Warm Gold & Crimson Broadcast Awards Arena
    // 1. Sleek Glass Broadcast City Skyline glowing in warm amber, gold & ruby
    const studioTexA = createSkyscraperFacadeTexture(10, true);
    const studioTexB = createSkyscraperFacadeTexture(11, true);
    const studioTexC = createSkyscraperFacadeTexture(12, true);
    extraTextures.push(studioTexA, studioTexB, studioTexC);
    const studioTexList = [studioTexA, studioTexB, studioTexC];
    const warmBeaconMat = new THREE.MeshBasicMaterial({ color: '#facc15' });

    const studioTowers: { x: number; z: number; w: number; h: number; d: number; edgeColor: string }[] = [
      { x: -24.5, z: -26.5, w: 4.8, h: 17, d: 4.4, edgeColor: '#facc15' },
      { x: -18.8, z: -24, w: 4.2, h: 21, d: 4.0, edgeColor: '#ef4444' },
      { x: -13.2, z: -28.5, w: 5.0, h: 15, d: 4.4, edgeColor: '#f59e0b' },
      { x: -7.8, z: -25.5, w: 4.0, h: 24, d: 3.8, edgeColor: '#facc15' },
      { x: -2.0, z: -29.5, w: 4.8, h: 18, d: 4.2, edgeColor: '#ef4444' },
      { x: 3.2, z: -28, w: 4.8, h: 22, d: 4.4, edgeColor: '#facc15' },
      { x: 8.6, z: -25, w: 4.0, h: 25, d: 4.0, edgeColor: '#f59e0b' },
      { x: 14.0, z: -28, w: 4.8, h: 16, d: 4.4, edgeColor: '#ef4444' },
      { x: 19.2, z: -24, w: 4.2, h: 22, d: 4.2, edgeColor: '#facc15' },
      { x: 24.8, z: -26.5, w: 5.0, h: 17, d: 4.4, edgeColor: '#f59e0b' },
    ];

    studioTowers.forEach((t, idx) => {
      const tex = studioTexList[idx % studioTexList.length];
      const mat = new THREE.MeshStandardMaterial({
        color: '#2b141a',
        map: tex,
        emissiveMap: tex,
        emissive: '#ffffff',
        emissiveIntensity: 0.72,
        roughness: 0.45,
        metalness: 0.35,
      });
      const tower = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), mat);
      tower.position.set(t.x, t.h * 0.5 - 1.2, t.z);
      group.add(tower);

      const roofTrim = new THREE.Mesh(
        new THREE.BoxGeometry(t.w + 0.16, 0.24, t.d + 0.16),
        new THREE.MeshBasicMaterial({ color: t.edgeColor })
      );
      roofTrim.position.set(t.x, t.h - 1.1, t.z);
      group.add(roofTrim);

      if (idx % 2 === 0) {
        const mast = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.09, 2.6, 8),
          new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8, roughness: 0.25 })
        );
        mast.position.set(t.x, t.h + 0.1, t.z);
        group.add(mast);

        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), warmBeaconMat);
        beacon.position.set(t.x, t.h + 1.45, t.z);
        group.add(beacon);
      }
    });

    // 2. Iconic Curved Golden Awards Arch + Angled Broadcast Steel Rig (Totally distinct silhouette!)
    const studioMetalMat = new THREE.MeshStandardMaterial({
      color: '#3f2e32',
      metalness: 0.82,
      roughness: 0.24,
    });
    const studioGoldMetalMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      metalness: 0.88,
      roughness: 0.22,
    });
    const neonGoldMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
    const neonCrimsonMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

    // Twin main vertical steel truss towers with gold & crimson vertical strips
    [-12.4, 12.4].forEach((tx, idx) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 10.6, 0.92), studioMetalMat);
      pillar.position.set(tx, 4.1, -9.8);
      group.add(pillar);

      const frontStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 10.1, 0.98),
        idx === 0 ? neonGoldMat : neonCrimsonMat
      );
      frontStrip.position.set(tx, 4.1, -9.8);
      group.add(frontStrip);

      const crownCap = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.3, 1.16), studioGoldMetalMat);
      crownCap.position.set(tx, 9.48, -9.8);
      group.add(crownCap);
    });

    // Sweeping Curved Golden Arch crowning the entire Studio Arena
    const outerArch = new THREE.Mesh(
      new THREE.TorusGeometry(12.6, 0.34, 12, 56, Math.PI),
      studioGoldMetalMat
    );
    outerArch.scale.set(1, 0.36, 1);
    outerArch.position.set(0, 8.95, -9.8);
    group.add(outerArch);

    const innerGlowArch = new THREE.Mesh(
      new THREE.TorusGeometry(11.95, 0.13, 8, 56, Math.PI),
      neonCrimsonMat
    );
    innerGlowArch.scale.set(1, 0.35, 1);
    innerGlowArch.position.set(0, 8.95, -9.62);
    group.add(innerGlowArch);

    // Overhead straight lighting bridge right below the sweeping arch
    const bridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(25.6, 0.68, 0.86), studioMetalMat);
    bridgeBeam.position.set(0, 9.0, -9.8);
    group.add(bridgeBeam);

    const bridgeGoldTop = new THREE.Mesh(new THREE.BoxGeometry(25.7, 0.13, 0.94), neonGoldMat);
    bridgeGoldTop.position.set(0, 9.36, -9.8);
    group.add(bridgeGoldTop);
    const bridgeRedBot = new THREE.Mesh(new THREE.BoxGeometry(25.7, 0.13, 0.94), neonCrimsonMat);
    bridgeRedBot.position.set(0, 8.64, -9.8);
    group.add(bridgeRedBot);

    // 3. Widescreen Glowing LED "CREATOR STUDIO" Video Wall + Angled Side Wing LED Banners
    const studioScreenTex = createCreatorStudioScreenTexture(maxAnisotropy);
    extraTextures.push(studioScreenTex);
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(15.6, 5.95, 0.38), studioMetalMat);
    screenFrame.position.set(0, 5.35, -10.5);
    group.add(screenFrame);

    const screenGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(15.88, 6.2, 0.24), studioGoldMetalMat);
    screenGoldTrim.position.set(0, 5.35, -10.62);
    group.add(screenGoldTrim);

    const studioLedScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(14.85, 5.35),
      new THREE.MeshBasicMaterial({ map: studioScreenTex })
    );
    studioLedScreen.position.set(0, 5.35, -10.29);
    group.add(studioLedScreen);

    // Angled flanking vertical LED Award Wing Panels (gives true TV awards studio depth!)
    [-9.85, 9.85].forEach((wx, idx) => {
      const wingGroup = new THREE.Group();
      wingGroup.position.set(wx, 5.25, -9.95);
      wingGroup.rotation.y = idx === 0 ? 0.36 : -0.36;

      const wingBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.4, 0.28), studioMetalMat);
      wingGroup.add(wingBack);

      const wingInner = new THREE.Mesh(
        new THREE.PlaneGeometry(2.24, 4.95),
        new THREE.MeshBasicMaterial({ color: idx === 0 ? '#991b1b' : '#7c2d12' })
      );
      wingInner.position.z = 0.15;
      wingGroup.add(wingInner);

      // Glowing gold equalizer-style horizontal light bars on each wing panel
      for (let b = 0; b < 5; b++) {
        const barW = 1.6 - (b % 2) * 0.45;
        const bar = new THREE.Mesh(
          new THREE.PlaneGeometry(barW, 0.22),
          b % 2 === 0 ? neonGoldMat : neonCrimsonMat
        );
        bar.position.set(0, -1.6 + b * 0.8, 0.165);
        wingGroup.add(bar);
      }

      group.add(wingGroup);
    });

    // 4. Low Broadcast Studio Balustrade Wall behind the stands
    const studioWall = new THREE.Mesh(
      new THREE.BoxGeometry(44, 0.72, 0.4),
      new THREE.MeshStandardMaterial({ color: '#27171c', roughness: 0.55, metalness: 0.5 })
    );
    studioWall.position.set(0, -0.84, -14.8);
    group.add(studioWall);
  }

  // =========================================================================
  // Stadium Audience Stands + Cheering Crowd & Posters
  // =========================================================================
  const standTrimColor = isFanFest ? '#22d3ee' : isStudio ? '#facc15' : '#38bdf8';
  const standDeckMat = new THREE.MeshStandardMaterial({
    color: isFanFest ? '#1e293b' : isStudio ? '#24181c' : '#475569',
    roughness: isSleekArena ? 0.5 : 0.78,
    metalness: isSleekArena ? 0.36 : 0.05,
  });
  const standRiserMat = new THREE.MeshStandardMaterial({
    color: isFanFest ? '#0f172a' : isStudio ? '#160d10' : '#334155',
    roughness: 0.72,
  });
  const standTrimMat = new THREE.MeshStandardMaterial({
    color: standTrimColor,
    emissive: isFanFest ? '#ec4899' : isStudio ? '#ef4444' : standTrimColor,
    emissiveIntensity: isSleekArena ? 0.92 : 0.16,
    roughness: 0.32,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: isFanFest ? '#67e8f9' : isStudio ? '#fde047' : '#cbd5e1',
    metalness: 0.62,
    roughness: 0.32,
  });

  const tiers = [
    { y: 0.25, z: -6.0, h: 0.48 },
    { y: 0.65, z: -7.25, h: 1.12 },
    { y: 1.05, z: -8.5, h: 1.76 },
  ];

  tiers.forEach((tier) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(25.2, tier.h, 1.28), standDeckMat);
    step.position.set(0, tier.h * 0.5 - 0.15, tier.z);
    group.add(step);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(25.24, 0.08, 0.08), standTrimMat);
    trim.position.set(0, tier.h - 0.16, tier.z + 0.64);
    group.add(trim);
  });

  const standBackWall = new THREE.Mesh(new THREE.BoxGeometry(25.4, 1.9, 0.32), standRiserMat);
  standBackWall.position.set(0, 0.8, -9.2);
  group.add(standBackWall);

  [-12.4, 12.4].forEach((sx) => {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.1, 4.0), standRiserMat);
    sideWall.position.set(sx, 0.9, -7.25);
    group.add(sideWall);
  });

  const frontRailBar = new THREE.Mesh(new THREE.BoxGeometry(25.0, 0.07, 0.07), railMat);
  frontRailBar.position.set(0, 0.96, -5.36);
  group.add(frontRailBar);

  for (let px = -11; px <= 11; px += 2.2) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.98, 6), railMat);
    post.position.set(px, 0.48, -5.36);
    group.add(post);
  }

  const defaultP1 = YOUTUBER_ROSTER[0];
  const defaultP2 = YOUTUBER_ROSTER[7];
  let posterTextures: {
    p1A: THREE.CanvasTexture;
    p1B: THREE.CanvasTexture;
    p2A: THREE.CanvasTexture;
    p2B: THREE.CanvasTexture;
  } = {
    p1A: createDynamicFanPosterTexture(defaultP1, 0),
    p1B: createDynamicFanPosterTexture(defaultP1, 1),
    p2A: createDynamicFanPosterTexture(defaultP2, 0),
    p2B: createDynamicFanPosterTexture(defaultP2, 1),
  };

  const makePosterMat = (tex: THREE.CanvasTexture) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: '#ffffff',
      emissiveIntensity: 0.1,
      roughness: 0.56,
    });

  const posterMaterials = {
    p1A: makePosterMat(posterTextures.p1A),
    p1B: makePosterMat(posterTextures.p1B),
    p2A: makePosterMat(posterTextures.p2A),
    p2B: makePosterMat(posterTextures.p2B),
  };

  const p1GlowMat = new THREE.MeshBasicMaterial({ color: defaultP1.accentColor });
  const p2GlowMat = new THREE.MeshBasicMaterial({ color: defaultP2.accentColor });
  const p1ShirtMat = new THREE.MeshStandardMaterial({ color: defaultP1.primaryColor, roughness: 0.72 });
  const p2ShirtMat = new THREE.MeshStandardMaterial({ color: defaultP2.primaryColor, roughness: 0.72 });

  const shirtColors = ['#ea580c', '#dc2626', '#2563eb', '#16a34a', '#7c3aed', '#d97706', '#0284c7'];
  const skinTones = ['#d4a373', '#c68b59', '#d8a67b', '#a87049'];
  const neutralShirtMats = shirtColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 })
  );
  const skinMats = skinTones.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.56 })
  );
  const hairMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.78 });

  const fanTorsoGeo = new THREE.CapsuleGeometry(0.2, 0.44, 5, 8);
  const fanHeadGeo = new THREE.SphereGeometry(0.16, 8, 7);
  const fanHairGeo = new THREE.SphereGeometry(0.168, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const fanArmGeo = new THREE.CapsuleGeometry(0.055, 0.32, 4, 6);
  const stickGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.44, 6);
  const posterGeo = new THREE.BoxGeometry(0.84, 1.04, 0.04);
  const flashGeo = new THREE.CircleGeometry(0.28, 12);

  // 3 tiers × 22 seats = 66 cheering stadium spectators
  let fanCounter = 0;
  tiers.forEach((tier, tierIdx) => {
    const seats = 22;
    for (let s = 0; s < seats; s++) {
      const xOffset = (s - (seats - 1) / 2) * 1.07 + (tierIdx % 2 === 0 ? 0.22 : -0.22);
      const fan = new THREE.Group();
      const team: 'p1' | 'p2' = s < seats / 2 ? 'p1' : 'p2';
      const shirtMat =
        fanCounter % 2 === 0
          ? team === 'p1'
            ? p1ShirtMat
            : p2ShirtMat
          : neutralShirtMats[fanCounter % neutralShirtMats.length];
      const headMat = skinMats[fanCounter % skinMats.length];

      const body = new THREE.Mesh(fanTorsoGeo, shirtMat);
      body.position.y = 0.43;
      fan.add(body);

      const head = new THREE.Mesh(fanHeadGeo, headMat);
      head.position.y = 0.94;
      fan.add(head);

      const hair = new THREE.Mesh(fanHairGeo, hairMat);
      hair.position.y = 0.96;
      fan.add(hair);

      [-1, 1].forEach((side) => {
        const arm = new THREE.Mesh(fanArmGeo, shirtMat);
        arm.position.set(side * 0.23, 0.8, 0.08);
        arm.rotation.z = side * -0.45;
        arm.rotation.x = -0.35;
        fan.add(arm);
      });

      let posterMesh: THREE.Mesh | undefined;
      let glowStick: THREE.Mesh | undefined;

      const hasPoster = (fanCounter + tierIdx) % 2 === 0 || (tierIdx === 1 && s % 3 === 1);
      if (hasPoster) {
        const posterMat =
          team === 'p1'
            ? fanCounter % 2 === 0
              ? posterMaterials.p1A
              : posterMaterials.p1B
            : fanCounter % 2 === 0
              ? posterMaterials.p2A
              : posterMaterials.p2B;
        posterMesh = new THREE.Mesh(posterGeo, posterMat);
        posterMesh.position.set(0, 1.5, 0.24);
        posterMesh.rotation.x = -0.06;
        fan.add(posterMesh);
      } else {
        glowStick = new THREE.Mesh(stickGeo, team === 'p1' ? p1GlowMat : p2GlowMat);
        glowStick.position.set(0.3, 1.14, 0.14);
        glowStick.rotation.z = -0.25;
        fan.add(glowStick);
      }

      if (fanCounter % 4 === 1 && cameraFlashes.length < 18) {
        const flashMat = new THREE.MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const flashMesh = new THREE.Mesh(flashGeo, flashMat);
        flashMesh.position.set(xOffset + 0.14, tier.h + 0.88, tier.z + 0.34);
        flashMesh.visible = false;
        group.add(flashMesh);
        cameraFlashes.push(flashMesh);
      }

      const baseY = tier.h - 0.16;
      fan.position.set(xOffset, baseY, tier.z + 0.08);
      fan.userData.baseY = baseY;
      group.add(fan);
      crowdMembers.push(fan);
      crowdEntries.push({
        group: fan,
        baseY,
        phase: fanCounter * 0.67 + tierIdx * 1.1,
        team,
        posterMesh,
        glowStick,
      });
      fanCounter += 1;
    }
  });

  const beamMatA = new THREE.MeshBasicMaterial({
    color: isFanFest ? '#22d3ee' : isStudio ? '#facc15' : '#38bdf8',
    transparent: true,
    opacity: isSleekArena ? 0.105 : 0.045,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMatB = new THREE.MeshBasicMaterial({
    color: isFanFest ? '#ec4899' : isStudio ? '#f43f5e' : '#fde68a',
    transparent: true,
    opacity: isSleekArena ? 0.105 : 0.045,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  if (arenaId === 'creator_studio') {
    // Creator Studio Live: Gold & Crimson Acoustic Speaker Towers crowned with Play-Button Crests
    const spkCabinetMat = new THREE.MeshStandardMaterial({ color: '#1f1216', roughness: 0.4, metalness: 0.52 });
    const spkRingGold = new THREE.MeshBasicMaterial({ color: '#facc15' });
    const spkRingRed = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    const crestFrameMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.3, metalness: 0.45 });
    const crestTrimMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.24, metalness: 0.85 });

    [-11.4, 11.4].forEach((sx, idx) => {
      const stack = new THREE.Group();
      stack.position.set(sx, 0, -3.55);
      stack.rotation.y = idx === 0 ? 0.38 : -0.38;

      for (let tier = 0; tier < 4; tier++) {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.98, 1.12), spkCabinetMat);
        cab.position.y = 0.52 + tier * 1.03;
        stack.add(cab);

        const trimBar = new THREE.Mesh(
          new THREE.BoxGeometry(1.66, 0.06, 1.16),
          (tier + idx) % 2 === 0 ? spkRingGold : spkRingRed
        );
        trimBar.position.y = 1.01 + tier * 1.03;
        stack.add(trimBar);

        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.32, 0.045, 8, 20),
          (tier + idx) % 2 === 0 ? spkRingGold : spkRingRed
        );
        rim.position.set(0, 0.52 + tier * 1.03, 0.58);
        stack.add(rim);

        const cone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25, 0.25, 0.12, 14),
          new THREE.MeshStandardMaterial({ color: '#27171c', roughness: 0.38, metalness: 0.68 })
        );
        cone.rotation.x = Math.PI / 2;
        cone.position.set(0, 0.52 + tier * 1.03, 0.54);
        stack.add(cone);
      }

      // Glowing miniature Play-Button Trophy Crest crowning each studio speaker tower
      const crestGroup = new THREE.Group();
      crestGroup.position.set(0, 4.9, 0.1);
      const crestBack = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.86, 0.18), crestFrameMat);
      crestGroup.add(crestBack);
      const crestRim = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.94, 0.1), crestTrimMat);
      crestRim.position.z = -0.05;
      crestGroup.add(crestRim);
      const playTri = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.42, 3),
        new THREE.MeshBasicMaterial({ color: '#fffbeb' })
      );
      playTri.rotation.z = -Math.PI / 2;
      playTri.position.set(0.03, 0, 0.12);
      crestGroup.add(playTri);
      stack.add(crestGroup);

      group.add(stack);
    });

    // Sleek Broadcast Studio Ring Lights & Cinema Cameras tucked on the front wings
    [-9.55, 9.55].forEach((rx, idx) => {
      const ringStand = buildTripod(2.05, '#52525b');
      ringStand.position.set(rx, 0, -4.2);
      ringStand.rotation.y = idx === 0 ? 0.44 : -0.44;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.48, 0.068, 10, 28),
        new THREE.MeshBasicMaterial({ color: idx === 0 ? '#fef08a' : '#fffbeb' })
      );
      ring.position.y = 2.95;
      ringStand.add(ring);
      group.add(ringStand);
    });

    [-7.85, 7.85].forEach((cx, idx) => {
      const camRig = buildTripod(1.28, '#3f3f46');
      camRig.position.set(cx, 0, -4.45);
      camRig.rotation.y = idx === 0 ? 0.48 : -0.48;
      const camMat = new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.55, roughness: 0.34 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.26, 0.5), camMat);
      body.position.y = 1.82;
      camRig.add(body);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.28, 12), camMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 1.82, 0.32);
      camRig.add(lens);
      const recDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      recDot.position.set(0.14, 1.92, 0.22);
      camRig.add(recDot);
      group.add(camRig);
    });

    // 6 overhead Gold & Crimson studio beam spotlights sweeping across the dusk sky
    [-9.5, -5.8, -2.0, 2.0, 5.8, 9.5].forEach((lx, idx) => {
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.45, 0.55),
        new THREE.MeshStandardMaterial({ color: '#27171c', metalness: 0.72, roughness: 0.28 })
      );
      housing.position.set(lx, 8.48, -9.4);
      group.add(housing);

      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.2, 12),
        new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? '#facc15' : '#f43f5e' })
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(lx, 8.24, -9.4);
      group.add(lens);

      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(2.05, 14.5, 16, 1, true),
        idx % 2 === 0 ? beamMatA : beamMatB
      );
      beam.geometry.translate(0, -7.25, 0);
      beam.position.set(lx, 8.28, -9.4);
      beam.rotation.z = (idx % 2 === 0 ? -1 : 1) * 0.26;
      beam.rotation.x = 0.28;
      group.add(beam);
      spotBeams.push(beam);
    });
  } else if (arenaId === 'gaming_expo') {
    // Esports Grand Arena: Flanking Tournament Pylons & Stage Beams
    const pylonMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.55, roughness: 0.34 });
    const ledPurple = new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 0.45 });
    const ledCyan = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#0891b2', emissiveIntensity: 0.45 });

    [-11.2, 11.2].forEach((px, idx) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.4, 1.1), pylonMat);
      pillar.position.set(px, 3.1, -4.6);
      group.add(pillar);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.0, 1.16), idx % 2 === 0 ? ledCyan : ledPurple);
      strip.position.set(px, 3.1, -4.6);
      group.add(strip);
    });

    [-5, 0, 5].forEach((sx, idx) => {
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(1.8, 9.8, 16, 1, true),
        idx % 2 === 0 ? beamMatA : beamMatB
      );
      beam.position.set(sx, 3.4, -2.8);
      group.add(beam);
      spotBeams.push(beam);
    });
  } else {
    // Fan Fest Open Stage: Towering Neon Speaker Stacks & Sweeping Concert Lasers
    const spkCabinetMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.4 });
    const spkConeCyan = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
    const spkConePink = new THREE.MeshBasicMaterial({ color: '#ec4899' });
    [-11.4, 11.4].forEach((sx, idx) => {
      const stack = new THREE.Group();
      stack.position.set(sx, 0, -3.5);
      stack.rotation.y = idx === 0 ? 0.36 : -0.36;
      for (let tier = 0; tier < 4; tier++) {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.05, 1.2), spkCabinetMat);
        cab.position.y = 0.56 + tier * 1.1;
        stack.add(cab);
        [-0.4, 0.4].forEach((wx) => {
          const rim = new THREE.Mesh(
            new THREE.TorusGeometry(0.3, 0.045, 8, 18),
            (tier + idx) % 2 === 0 ? spkConeCyan : spkConePink
          );
          rim.position.set(wx, 0.56 + tier * 1.1, 0.62);
          stack.add(rim);
          const cone = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.24, 0.12, 12),
            new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.6 })
          );
          cone.rotation.x = Math.PI / 2;
          cone.position.set(wx, 0.56 + tier * 1.1, 0.58);
          stack.add(cone);
        });
      }
      group.add(stack);
    });

    // 6 overhead concert spotlights sweeping across the night sky
    [-9.5, -5.8, -2.0, 2.0, 5.8, 9.5].forEach((lx, idx) => {
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.45, 0.55),
        new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.3 })
      );
      housing.position.set(lx, 8.65, -9.4);
      group.add(housing);

      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.2, 12),
        new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? '#22d3ee' : '#ec4899' })
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(lx, 8.41, -9.4);
      group.add(lens);

      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(2.1, 14.5, 16, 1, true),
        idx % 2 === 0 ? beamMatA : beamMatB
      );
      beam.geometry.translate(0, -7.25, 0);
      beam.position.set(lx, 8.45, -9.4);
      beam.rotation.z = (idx % 2 === 0 ? -1 : 1) * 0.26;
      beam.rotation.x = 0.28;
      group.add(beam);
      spotBeams.push(beam);
    });
  }

  scene.add(group);

  let lastMatchupKey = `${defaultP1.id}|${defaultP2.id}`;

  const updateCrowdMatchup = (p1: FighterConfig, p2: FighterConfig) => {
    const key = `${p1.id}|${p2.id}`;
    if (key === lastMatchupKey) return;
    lastMatchupKey = key;

    const old = posterTextures;
    posterTextures = {
      p1A: createDynamicFanPosterTexture(p1, 0),
      p1B: createDynamicFanPosterTexture(p1, 1),
      p2A: createDynamicFanPosterTexture(p2, 0),
      p2B: createDynamicFanPosterTexture(p2, 1),
    };

    const applyTex = (mat: THREE.MeshStandardMaterial, tex: THREE.CanvasTexture) => {
      mat.map = tex;
      mat.emissiveMap = tex;
      mat.needsUpdate = true;
    };
    applyTex(posterMaterials.p1A, posterTextures.p1A);
    applyTex(posterMaterials.p1B, posterTextures.p1B);
    applyTex(posterMaterials.p2A, posterTextures.p2A);
    applyTex(posterMaterials.p2B, posterTextures.p2B);

    p1GlowMat.color.set(p1.accentColor);
    p2GlowMat.color.set(p2.accentColor);
    p1ShirtMat.color.set(p1.primaryColor);
    p2ShirtMat.color.set(p2.primaryColor);

    Object.values(old).forEach((t) => t.dispose());
  };

  const baseBeamColorA = new THREE.Color(isFanFest ? '#22d3ee' : isStudio ? '#facc15' : '#38bdf8');
  const baseBeamColorB = new THREE.Color(isFanFest ? '#ec4899' : isStudio ? '#f43f5e' : '#fde68a');
  const koGold = new THREE.Color('#facc15');
  const koCrimson = new THREE.Color('#ef4444');
  const baseBeamOpacity = isSleekArena ? 0.105 : 0.045;

  const updateCrowd = (
    elapsed: number,
    excitement: number,
    cheerTeam: 'both' | 'p1' | 'p2',
    koFlash = 0
  ) => {
    const freq = 4.6 + excitement * 6.8 + koFlash * 4.0;
    const baseAmp = 0.14 + excitement * 0.22 + koFlash * 0.1;

    for (let i = 0; i < crowdEntries.length; i++) {
      const c = crowdEntries[i];
      const teamBoost = cheerTeam === 'both' || cheerTeam === c.team ? 1 + excitement * 0.45 : 1;
      const bounce = Math.abs(Math.sin(elapsed * freq + c.phase));
      c.group.position.y = c.baseY + bounce * baseAmp * teamBoost;

      const wave = Math.sin(elapsed * (freq * 1.15) + c.phase * 1.4);
      if (c.posterMesh) {
        c.posterMesh.rotation.z = wave * (0.08 + excitement * 0.24);
        c.posterMesh.position.y = 1.5 + bounce * excitement * 0.14;
      }
      if (c.glowStick) {
        c.glowStick.rotation.z = -0.25 + wave * (0.35 + excitement * 0.55);
      }
    }

    const showFlashes = excitement > 0.12 || koFlash > 0.05;
    for (let i = 0; i < cameraFlashes.length; i++) {
      const f = cameraFlashes[i];
      if (!showFlashes) {
        f.visible = false;
        continue;
      }
      const pulse = Math.sin(elapsed * (22 + koFlash * 14) + i * 3.7) * Math.cos(elapsed * 13.3 + i * 2.1);
      if (pulse > 0.55 - excitement * 0.35 - koFlash * 0.45) {
        f.visible = true;
        const s = 0.65 + (pulse - 0.2) * (1.4 * excitement + 1.1 * koFlash);
        f.scale.setScalar(s);
        (f.material as THREE.MeshBasicMaterial).opacity = Math.min(1, Math.max(excitement, koFlash) * 0.98);
      } else {
        f.visible = false;
      }
    }

    if ((isFanFest || isStudio) && spotBeams.length > 0) {
      const swaySpeed = (isFanFest ? 0.85 : 0.62) + excitement * 0.6 + koFlash * 1.8;
      const swayAmp = isFanFest ? 0.34 : 0.28;
      for (let i = 0; i < spotBeams.length; i++) {
        const dir = i % 2 === 0 ? -1 : 1;
        spotBeams[i].rotation.z = dir * 0.2 + Math.sin(elapsed * swaySpeed + i * 1.1) * swayAmp;
        spotBeams[i].rotation.x = 0.24 + Math.cos(elapsed * (swaySpeed * 0.7) + i * 0.8) * 0.11;
      }
      if (koFlash > 0.02) {
        const strobe = 0.5 + 0.5 * Math.sin(elapsed * 16);
        beamMatA.color.copy(baseBeamColorA).lerp(strobe > 0.5 ? koGold : koCrimson, koFlash);
        beamMatB.color.copy(baseBeamColorB).lerp(strobe > 0.5 ? koCrimson : koGold, koFlash);
        beamMatA.opacity = baseBeamOpacity + koFlash * 0.16;
        beamMatB.opacity = baseBeamOpacity + koFlash * 0.16;
      } else {
        beamMatA.color.copy(baseBeamColorA);
        beamMatB.color.copy(baseBeamColorB);
        beamMatA.opacity = baseBeamOpacity + excitement * 0.05;
        beamMatB.opacity = baseBeamOpacity + excitement * 0.05;
      }
    }
  };

  const skyWhite = new THREE.Color('#ffffff');
  const skyDark = new THREE.Color('#161b2e');

  const setSuperDarkening = (amount: number) => {
    const a = THREE.MathUtils.clamp(amount, 0, 1);
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(baseSkyColor).lerp(darkSkyColor, a * 0.48);
    }
    skyDomeMat.color.copy(skyWhite).lerp(skyDark, a * 0.46);
    fog.color.copy(baseFogColor).lerp(darkFogColor, a * 0.45);
    hemi.intensity = baseHemiIntensity * (1 - a * 0.28);
    keyLight.intensity = baseKeyIntensity * (1 - a * 0.2);
  };

  const setShadowsEnabled = (enabled: boolean) => {
    keyLight.castShadow = enabled;
    stageDeck.receiveShadow = enabled;
    outerFloor.receiveShadow = enabled;
  };

  const dispose = () => {
    scene.remove(group);
    skyDomeTex.dispose();
    groundTex.dispose();
    groundRoughnessMap.dispose();
    groundNormalMap.dispose();
    extraTextures.forEach((t) => t.dispose());
    Object.values(posterTextures).forEach((t) => t.dispose());
    beamMatA.dispose();
    beamMatB.dispose();
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (!disposedGeos.has(m.geometry)) {
          disposedGeos.add(m.geometry);
          m.geometry.dispose();
        }
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (!disposedMats.has(mat)) {
            disposedMats.add(mat);
            mat.dispose();
          }
        });
      }
    });
  };

  return {
    id: arenaId,
    halfWidth,
    group,
    spotBeams,
    crowdMembers,
    updateCrowdMatchup,
    updateCrowd,
    setSuperDarkening,
    setShadowsEnabled,
    dispose,
  };
}
