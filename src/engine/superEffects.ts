import * as THREE from 'three';
import { FighterId } from '../types/game';

interface ActiveSuperVfx {
  group: THREE.Group;
  elapsed: number;
  duration: number;
  updaters: ((t: number, dt: number) => void)[];
}

function addAdditiveGlowRing(
  group: THREE.Group,
  updaters: ((t: number, dt: number) => void)[],
  x: number,
  y: number,
  color: string,
  triggerTime: number,
  ringGeo: THREE.TorusGeometry,
  sphereGeo: THREE.SphereGeometry,
  maxScale = 4.6
): void {
  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, Math.max(0.22, y), 0);
  group.add(ring);

  const flashSphere = new THREE.Mesh(
    sphereGeo,
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  flashSphere.position.set(x, Math.max(1.0, y + 0.8), 0);
  group.add(flashSphere);

  updaters.push((t) => {
    const local = t - triggerTime;
    if (local < 0) {
      ring.visible = false;
      flashSphere.visible = false;
      return;
    }
    ring.visible = true;
    const p = Math.min(1, local / 0.85);
    ring.scale.setScalar(0.75 + p * (maxScale * 0.72));
    (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.78 * (1 - p));
    const fp = Math.min(1, local / 0.32);
    flashSphere.visible = local < 0.32;
    flashSphere.scale.setScalar(0.5 + fp * 1.1);
    (flashSphere.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.42 * (1 - fp));
  });
}

export class SuperEffectsManager {
  private scene: THREE.Scene;
  private activeEffects: ActiveSuperVfx[] = [];
  // Persistent lights prevent full-scene Three.js shader recompilation stalls when supers start/end
  private casterLight: THREE.PointLight;
  private targetLight: THREE.PointLight;
  private activeLightFx: ActiveSuperVfx | null = null;
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];

  private shockDiscGeo: THREE.CircleGeometry;
  private shockRingGeo: THREE.RingGeometry;
  private counterOuterGeo: THREE.RingGeometry;
  private counterInnerGeo: THREE.RingGeometry;
  private shieldRingGeo: THREE.RingGeometry;
  private shieldCoreGeo: THREE.CircleGeometry;
  private emberGeo: THREE.SphereGeometry;
  private emberMat: THREE.MeshBasicMaterial;
  private glowRingGeo: THREE.TorusGeometry;
  private flashSphereGeo: THREE.SphereGeometry;
  private droneBodyGeo: THREE.BoxGeometry;
  private droneLensGeo: THREE.SphereGeometry;
  private droneHaloGeo: THREE.TorusGeometry;
  private blockGeo: THREE.BoxGeometry;
  private tracerCoreGeo: THREE.CapsuleGeometry;
  private tracerAuraGeo: THREE.CapsuleGeometry;
  private tracerCoreMat: THREE.MeshBasicMaterial;
  private tracerTealMat: THREE.MeshBasicMaterial;
  private tracerGoldMat: THREE.MeshBasicMaterial;
  private orbGeo: THREE.SphereGeometry;
  private boltCoreGeo: THREE.BoxGeometry;
  private boltGlowGeo: THREE.BoxGeometry;
  private slabGeo: THREE.BoxGeometry;

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    g.userData.shared = true;
    this.sharedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    m.userData.shared = true;
    this.sharedMats.push(m);
    return m;
  }

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.casterLight = new THREE.PointLight('#f59e0b', 0, 12, 1.8);
    this.targetLight = new THREE.PointLight('#f59e0b', 0, 11, 1.8);
    this.scene.add(this.casterLight, this.targetLight);

    this.shockDiscGeo = this.trackGeo(new THREE.CircleGeometry(0.95, 24));
    this.shockRingGeo = this.trackGeo(new THREE.RingGeometry(0.76, 1.0, 28));
    this.counterOuterGeo = this.trackGeo(new THREE.RingGeometry(0.62, 0.78, 28));
    this.counterInnerGeo = this.trackGeo(new THREE.RingGeometry(0.32, 0.44, 24));
    this.shieldRingGeo = this.trackGeo(new THREE.RingGeometry(0.46, 0.62, 6));
    this.shieldCoreGeo = this.trackGeo(new THREE.CircleGeometry(0.46, 6));
    this.emberGeo = this.trackGeo(new THREE.SphereGeometry(0.065, 6, 6));
    this.emberMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#fef9c3',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.glowRingGeo = this.trackGeo(new THREE.TorusGeometry(0.95, 0.2, 10, 28));
    this.flashSphereGeo = this.trackGeo(new THREE.SphereGeometry(0.9, 12, 10));
    this.droneBodyGeo = this.trackGeo(new THREE.BoxGeometry(0.82, 0.24, 0.72));
    this.droneLensGeo = this.trackGeo(new THREE.SphereGeometry(0.22, 10, 8));
    this.droneHaloGeo = this.trackGeo(new THREE.TorusGeometry(0.56, 0.065, 8, 18));
    this.blockGeo = this.trackGeo(new THREE.BoxGeometry(0.98, 0.98, 0.98));
    this.tracerCoreGeo = this.trackGeo(new THREE.CapsuleGeometry(0.11, 1.35, 4, 8));
    this.tracerAuraGeo = this.trackGeo(new THREE.CapsuleGeometry(0.24, 1.55, 4, 8));
    this.tracerCoreMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    this.tracerTealMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#2dd4bf',
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.tracerGoldMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.orbGeo = this.trackGeo(new THREE.SphereGeometry(0.55, 12, 10));
    this.boltCoreGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 2.0, 0.32));
    this.boltGlowGeo = this.trackGeo(new THREE.BoxGeometry(0.85, 2.15, 0.85));
    this.slabGeo = this.trackGeo(new THREE.BoxGeometry(0.85, 0.55, 0.14));
  }

  public getSuperBannerTitle(fighterId: FighterId): string {
    const map: Record<FighterId, string> = {
      sourav_joshi: 'DRONE SWARM!',
      gamerfleet: 'BEDWARS DROP!',
      scout_sniper: 'M416 SPRAY!',
      triggered_insaan: 'CRINGE WAVE!',
      techno_gamerz: 'SUPERCAR RAMPAGE!',
      total_gaming: 'BOOYAH BEAM!',
      mythpat: 'SHADOW CLONE!',
      carryminati: 'ROAST TSUNAMI!',
      dhruv_explainer: 'FACT CHECK LASER!',
      bb_ki_vines: 'MULTI-ROLE BLITZ!',
      ashish_sketch: 'BIJLI THUNDER!',
      round2_squad: 'PLOT TWIST!',
      mortal_clutch: '1v4 CLUTCH!',
      slayy_duo: 'MEME RAIN!',
      samay_chess: 'GIANT ROOK!',
      geeky_tech: '24-HR MYSTERY BOX!',
    };
    return map[fighterId] || 'SHAKTI SUPER!';
  }

  public extendActiveDuration(newDuration: number): void {
    const latest = this.activeEffects[this.activeEffects.length - 1];
    if (latest) {
      latest.duration = Math.max(latest.duration, newDuration);
    }
  }

  public spawnGroundShockwave(
    x: number,
    color = '#facc15',
    maxScale = 3.2,
    duration = 0.52
  ): void {
    const group = new THREE.Group();
    const disc = new THREE.Mesh(
      this.shockDiscGeo,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 0.055, 0);

    const ring = new THREE.Mesh(
      this.shockRingGeo,
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.075, 0);
    group.add(disc, ring);

    const fxRef: ActiveSuperVfx = {
      group,
      elapsed: 0,
      duration,
      updaters: [
        (t) => {
          const p = Math.min(1, t / duration);
          const ease = 1 - Math.pow(1 - p, 2.2);
          const s = 0.45 + ease * maxScale;
          disc.scale.setScalar(s);
          ring.scale.setScalar(s * 1.04);
          (disc.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.42 * (1 - p));
          (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - p));
        },
      ],
    };

    this.scene.add(group);
    this.activeEffects.push(fxRef);
  }

  public spawnCounterRing(x: number, y = 1.15, duration = 0.36): void {
    const group = new THREE.Group();
    const outer = new THREE.Mesh(
      this.counterOuterGeo,
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    outer.position.set(x, y, 0.35);

    const inner = new THREE.Mesh(
      this.counterInnerGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    inner.position.set(x, y, 0.4);
    group.add(outer, inner);

    const fxRef: ActiveSuperVfx = {
      group,
      elapsed: 0,
      duration,
      updaters: [
        (t) => {
          const p = Math.min(1, t / duration);
          const ease = 1 - Math.pow(1 - p, 2.4);
          outer.scale.setScalar(0.55 + ease * 2.15);
          inner.scale.setScalar(0.45 + ease * 1.55);
          (outer.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.96 * (1 - p));
          (inner.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.98 * (1 - p));
        },
      ],
    };

    this.scene.add(group);
    this.activeEffects.push(fxRef);
  }

  public spawnBlockShield(x: number, y = 1.15, dirX = 1, duration = 0.28): void {
    const group = new THREE.Group();
    const shieldRing = new THREE.Mesh(
      this.shieldRingGeo,
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const shieldCore = new THREE.Mesh(
      this.shieldCoreGeo,
      new THREE.MeshBasicMaterial({
        color: '#bae6fd',
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    shieldRing.position.set(x + dirX * 0.36, y, 0.28);
    shieldCore.position.set(x + dirX * 0.36, y, 0.26);
    shieldRing.rotation.y = dirX * 0.55;
    shieldCore.rotation.y = dirX * 0.55;
    group.add(shieldCore, shieldRing);

    const fxRef: ActiveSuperVfx = {
      group,
      elapsed: 0,
      duration,
      updaters: [
        (t) => {
          const p = Math.min(1, t / duration);
          const ease = 1 - Math.pow(1 - p, 2.6);
          const s = 0.68 + ease * 1.15;
          shieldRing.scale.setScalar(s);
          shieldCore.scale.setScalar(s * 0.96);
          (shieldRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.94 * (1 - p));
          (shieldCore.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.36 * (1 - p));
        },
      ],
    };

    this.scene.add(group);
    this.activeEffects.push(fxRef);
  }

  public trigger(
    fighterId: FighterId,
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    durationSec = 4.6
  ): void {
    const group = new THREE.Group();
    
    const fxRef: ActiveSuperVfx = {
      group,
      elapsed: 0,
      duration: Math.max(4.4, durationSec),
      updaters: [],
    };
    const dirSign = targetPos.x >= casterPos.x ? 1 : -1;
    const hoverY = Math.min(2.35, Math.max(1.85, casterPos.y + 1.8));

    const accentHex =
      fighterId === 'gamerfleet' || fighterId === 'dhruv_explainer'
        ? '#38bdf8'
        : fighterId === 'scout_sniper'
          ? '#2dd4bf'
          : fighterId === 'carryminati' || fighterId === 'total_gaming'
            ? '#ef4444'
            : fighterId === 'mythpat'
              ? '#a855f7'
              : fighterId === 'samay_chess'
                ? '#e2e8f0'
                : fighterId === 'ashish_sketch'
                  ? '#facc15'
                  : '#f59e0b';

    // Reuse persistent scene lights so Three.js never recompiles arena/GLB shaders mid-match
    const casterLight = this.casterLight;
    const targetLight = this.targetLight;
    casterLight.color.set(accentHex);
    casterLight.position.set(casterPos.x, hoverY + 0.4, 1.6);
    casterLight.intensity = 4.5;
    targetLight.color.set(accentHex);
    targetLight.position.set(targetPos.x, 1.5, 1.8);
    targetLight.intensity = 0;
    this.activeLightFx = fxRef;

    // Bright dual-layer ground charge rings + rising volumetric plasma beam around hovering caster
    const chargeRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.16, 12, 42),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    chargeRing.rotation.x = Math.PI / 2;
    chargeRing.position.set(casterPos.x, 0.16, 0);
    group.add(chargeRing);

    const innerWaveRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.12, 10, 36),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    innerWaveRing.rotation.x = Math.PI / 2;
    innerWaveRing.position.set(casterPos.x, 0.22, 0);
    group.add(innerWaveRing);

    const flightBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.92, 4.2, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    flightBeam.position.set(casterPos.x, 2.1, 0);
    group.add(flightBeam);

    const coreBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.36, 4.3, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coreBeam.position.set(casterPos.x, 2.15, 0);
    group.add(coreBeam);

    // Subtle orbiting sparks that accentuate the caster without fogging the arena
    const emberCount = 10;
    const embers: THREE.Mesh[] = [];
    for (let ei = 0; ei < emberCount; ei++) {
      const m = new THREE.Mesh(this.emberGeo, this.emberMat);
      group.add(m);
      embers.push(m);
    }

    // Subtle shockwave dome around target so signature 3D props stay crisp & clear
    const impactDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 18, 14),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        wireframe: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    impactDome.position.set(targetPos.x, 1.1, 0);
    group.add(impactDome);

    fxRef.updaters.push((t) => {
      const dur = fxRef.duration;
      const fade = t > dur - 0.65 ? Math.max(0, (dur - t) / 0.65) : 1;
      const pulse = 0.9 + ((t * 0.9) % 1) * 1.45;
      chargeRing.scale.setScalar(pulse);
      innerWaveRing.scale.setScalar(0.75 + Math.sin(t * 14) * 0.15 + ((t * 1.15) % 1) * 0.95);
      (chargeRing.material as THREE.MeshBasicMaterial).opacity =
        (0.68 * (1 - ((t * 0.9) % 1) * 0.72)) * fade;
      (innerWaveRing.material as THREE.MeshBasicMaterial).opacity = 0.55 * fade;
      (flightBeam.material as THREE.MeshBasicMaterial).opacity =
        (0.14 + Math.sin(t * 16) * 0.04) * fade;
      (coreBeam.material as THREE.MeshBasicMaterial).opacity =
        (0.1 + Math.sin(t * 22) * 0.03) * fade;
      flightBeam.scale.set(1 + Math.sin(t * 11) * 0.08, 1, 1 + Math.cos(t * 11) * 0.08);
      casterLight.intensity = (4.5 + Math.sin(t * 18) * 1.5) * fade;

      const hitWave = Math.max(0, t - 0.72);
      if (hitWave > 0) {
        const cyc = (hitWave * 1.15) % 1;
        impactDome.visible = true;
        impactDome.scale.setScalar(0.7 + cyc * 1.75);
        (impactDome.material as THREE.MeshBasicMaterial).opacity = 0.16 * (1 - cyc) * fade;
        targetLight.intensity = (5.5 + Math.sin(t * 24) * 1.5) * fade;
      } else {
        impactDome.visible = false;
        targetLight.intensity = 0;
      }

      for (let ei = 0; ei < embers.length; ei++) {
        const angle = (ei / embers.length) * Math.PI * 2 + t * (4.2 + (ei % 3) * 0.8);
        const radius = 1.05 + Math.sin(t * 3 + ei) * 0.38;
        const height = ((t * 2.4 + ei * 0.31) % 4.6) + 0.15;
        embers[ei].position.set(
          casterPos.x + Math.cos(angle) * radius,
          height,
          Math.sin(angle) * radius * 0.7
        );
        embers[ei].scale.setScalar((0.75 + Math.sin(t * 12 + ei) * 0.3) * fade);
      }
    });

    const updaters = fxRef.updaters;

    if (fighterId === 'sourav_joshi') {
      // Giant Glowing Drone Swarm + Blinding Camera Flashes + Impact Burst
      const flash = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 18, 14),
        new THREE.MeshBasicMaterial({
          color: '#fef08a',
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flash.position.set(casterPos.x + dirSign * 0.6, hoverY + 0.4, 0.25);
      group.add(flash);
      updaters.push((t) => {
        const beat = (t % 0.85) / 0.85;
        flash.scale.setScalar(0.6 + beat * 1.9);
        (flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.35 * (1 - beat));
      });

      const droneMat = new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.4,
        metalness: 0.35,
        roughness: 0.3,
      });
      const glowMat = new THREE.MeshBasicMaterial({
        color: '#18181b',
      });
      const rotorMat = new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0.9,
      });
      for (let i = 0; i < 8; i++) {
        const drone = new THREE.Group();
        const body = new THREE.Mesh(this.droneBodyGeo, droneMat);
        const lens = new THREE.Mesh(this.droneLensGeo, glowMat);
        lens.position.set(0, -0.06, 0.3);
        const halo = new THREE.Mesh(this.droneHaloGeo, rotorMat);
        halo.rotation.x = Math.PI / 2;
        drone.add(body, lens, halo);
        group.add(drone);

        const phase = (i / 8) * Math.PI * 2;
        updaters.push((t) => {
          if (t < 0.9) {
            drone.position.set(
              casterPos.x + Math.cos(phase + t * 6.5) * (1.35 + t * 0.65),
              hoverY + 0.55 + Math.sin(phase * 2 + t * 5.5) * 0.5,
              Math.sin(phase + t * 6.5) * 0.95
            );
          } else {
            const p = Math.min(1, (t - 0.9) / 1.25);
            drone.position.set(
              THREE.MathUtils.lerp(casterPos.x, targetPos.x + (i - 3.5) * 0.48, p),
              THREE.MathUtils.lerp(hoverY + 0.45, 1.2 + (i % 2) * 0.55, p * p),
              Math.sin(phase + t * 9) * 0.6
            );
          }
          drone.rotation.y += 0.18;
        });
      }

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#facc15', 1.25, this.glowRingGeo, this.flashSphereGeo, 5.2);
    } else if (fighterId === 'gamerfleet') {
      // Giant Glowing Bedwars Portal + Massive Falling Emissive Blocks + Impact Burst
      const portal = new THREE.Mesh(
        new THREE.TorusGeometry(2.55, 0.34, 14, 36),
        new THREE.MeshBasicMaterial({
          color: '#22d3ee',
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      portal.rotation.x = Math.PI / 2;
      portal.position.set(targetPos.x, 0.25, 0);
      group.add(portal);

      const blockColors = ['#3b82f6', '#22d3ee', '#ef4444', '#10b981', '#facc15'];
      const blockMats = blockColors.map(
        (col) =>
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.95,
            roughness: 0.25,
          })
      );
      for (let i = 0; i < 10; i++) {
        const block = new THREE.Mesh(this.blockGeo, blockMats[i % blockMats.length]);
        const startY = 7.4 + (i % 4) * 1.25;
        const delay = i * 0.13;
        const bx = targetPos.x + ((i % 5) - 2) * 0.85;
        const bz = ((i % 2) - 0.5) * 0.5;
        block.position.set(bx, startY, bz);
        group.add(block);
        updaters.push((t) => {
          const local = Math.max(0, t - delay);
          const p = Math.min(1, local / 0.8);
          block.position.y = THREE.MathUtils.lerp(startY, 0.55, p * p);
          block.rotation.x += 0.09;
          block.rotation.y += 0.12;
          portal.rotation.z += 0.03;
        });
      }

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#22d3ee', 1.2, this.glowRingGeo, this.flashSphereGeo, 5.5);
    } else if (fighterId === 'scout_sniper') {
      // M416 Heavy Tracer Barrage + Glowing Muzzle Flare + Target Shockwaves
      const muzzle = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 14, 12),
        new THREE.MeshBasicMaterial({
          color: '#fde047',
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      muzzle.position.set(casterPos.x + dirSign * 0.65, hoverY + 1.05, 0);
      group.add(muzzle);
      updaters.push((t) => {
        muzzle.scale.setScalar(0.7 + Math.abs(Math.sin(t * 28)) * 1.4);
        (muzzle.material as THREE.MeshBasicMaterial).opacity = t > fxRef.duration - 0.45 ? 0 : 0.92;
      });

      for (let i = 0; i < 18; i++) {
        const tracerGroup = new THREE.Group();
        const core = new THREE.Mesh(this.tracerCoreGeo, this.tracerCoreMat);
        const aura = new THREE.Mesh(
          this.tracerAuraGeo,
          i % 2 === 0 ? this.tracerTealMat : this.tracerGoldMat
        );
        tracerGroup.add(core, aura);

        const delay = 0.2 + i * 0.09;
        const sx = casterPos.x + dirSign * 0.6;
        const sy = hoverY + 1.05 + ((i % 3) - 1) * 0.2;
        const tx = targetPos.x + ((i % 3) - 1) * 0.42;
        const ty = 0.8 + (i % 3) * 0.3;
        tracerGroup.position.set(sx, sy, ((i % 2) - 0.5) * 0.32);
        tracerGroup.rotation.z = Math.atan2(ty - sy, tx - sx) - Math.PI / 2;
        group.add(tracerGroup);
        updaters.push((t) => {
          const p = Math.min(1, Math.max(0, (t - delay) / 0.34));
          tracerGroup.visible = t >= delay && p < 1;
          tracerGroup.position.x = THREE.MathUtils.lerp(sx, tx, p);
          tracerGroup.position.y = THREE.MathUtils.lerp(sy, ty, p);
        });
      }

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#2dd4bf', 1.25, this.glowRingGeo, this.flashSphereGeo, 4.8);
    } else if (fighterId === 'triggered_insaan') {
      // Cringe Shockwave: Dual-Layer Massive Sonic Beam + 8 Bright Expanding Rings
      const sx = casterPos.x + dirSign * 0.5;
      const sy = hoverY + 1.1;
      const dx = targetPos.x - sx;
      const dy = 1.2 - sy;
      const len = Math.max(4.5, Math.hypot(dx, dy) + 2.2);

      const coreBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.72, len, 16),
        new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.95 })
      );
      const outerBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 1.1, len, 16),
        new THREE.MeshBasicMaterial({
          color: '#ef4444',
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const midX = (sx + targetPos.x) * 0.5;
      const midY = (sy + 1.2) * 0.5;
      const rotZ = Math.atan2(dy, dx) - Math.PI / 2;
      coreBeam.position.set(midX, midY, 0);
      coreBeam.rotation.z = rotZ;
      outerBeam.position.set(midX, midY, 0);
      outerBeam.rotation.z = rotZ;
      group.add(coreBeam, outerBeam);

      for (let i = 0; i < 8; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.85 + (i % 3) * 0.3, 0.18, 12, 32),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? '#ef4444' : '#fde047',
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const delay = i * 0.22;
        ring.position.set(sx, sy, 0);
        ring.rotation.y = Math.PI / 2;
        group.add(ring);
        updaters.push((t) => {
          const p = Math.min(1, Math.max(0, (t - delay) / 1.1));
          ring.visible = t >= delay;
          ring.position.x = THREE.MathUtils.lerp(sx, targetPos.x + dirSign * 0.9, p);
          ring.position.y = THREE.MathUtils.lerp(sy, 1.2, p);
          ring.scale.setScalar(0.95 + p * 3.1);
          (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 * (1 - p));
        });
      }

      updaters.push((t) => {
        const pulse = 1 + Math.sin(t * 20) * 0.18;
        const fade = t > fxRef.duration - 0.6 ? Math.max(0, (fxRef.duration - t) / 0.6) : 1;
        coreBeam.scale.set(pulse, 1, pulse);
        outerBeam.scale.set(pulse * 1.2, 1, pulse * 1.2);
        (coreBeam.material as THREE.MeshBasicMaterial).opacity = 0.92 * fade;
        (outerBeam.material as THREE.MeshBasicMaterial).opacity = 0.62 * fade;
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#ef4444', 1.25, this.glowRingGeo, this.flashSphereGeo, 5.2);
    } else if (fighterId === 'techno_gamerz') {
      // Giant Golden Supercar Drift Rampage + Neon Underglow + Exhaust Flame Trail
      const car = new THREE.Group();
      const chassis = new THREE.Mesh(
        new THREE.BoxGeometry(4.15, 0.88, 1.78),
        new THREE.MeshStandardMaterial({
          color: '#facc15',
          emissive: '#d97706',
          emissiveIntensity: 0.28,
          metalness: 0.55,
          roughness: 0.22,
        })
      );
      chassis.position.y = 0.66;
      car.add(chassis);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.58, 1.38),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      cabin.position.set(-0.2, 1.22, 0);
      car.add(cabin);

      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(3.9, 0.18, 1.72),
        new THREE.MeshBasicMaterial({ color: '#fde047' })
      );
      stripe.position.y = 0.72;
      car.add(stripe);

      const underglow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 2.2),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      underglow.rotation.x = Math.PI / 2;
      underglow.position.y = 0.08;
      car.add(underglow);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 2.1, 12),
        new THREE.MeshBasicMaterial({
          color: '#fb923c',
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flame.rotation.z = Math.PI / 2;
      flame.position.set(-2.7, 0.55, 0);
      car.add(flame);

      const wheelMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.8 });
      [
        [-1.18, -0.84],
        [1.18, -0.84],
        [-1.18, 0.84],
        [1.18, 0.84],
      ].forEach(([wx, wz]) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.28, 16), wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.4, wz);
        car.add(wheel);
      });

      const startX = casterPos.x - dirSign * 6.0;
      const endX = targetPos.x + dirSign * 6.0;
      car.position.set(startX, 0, 0);
      group.add(car);

      updaters.push((t) => {
        if (t < 1.35) {
          const p = Math.min(1, t / 1.22);
          car.position.x = THREE.MathUtils.lerp(startX, endX, p);
          car.rotation.y = dirSign > 0 ? 0.22 : Math.PI - 0.22;
        } else {
          const p = Math.min(1, (t - 1.35) / 1.22);
          car.position.x = THREE.MathUtils.lerp(endX, startX, p);
          car.rotation.y = dirSign > 0 ? Math.PI - 0.22 : 0.22;
        }
        flame.scale.set(1, 0.85 + Math.sin(t * 32) * 0.35, 1);
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#f59e0b', 0.65, this.glowRingGeo, this.flashSphereGeo, 5.0);
      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#38bdf8', 1.85, this.glowRingGeo, this.flashSphereGeo, 5.0);
    } else if (fighterId === 'total_gaming') {
      // Booyah Beam: Massive Twin-Layer Crimson/Gold Energy Beam + Huge Fireball
      const sx = casterPos.x + dirSign * 0.5;
      const sy = hoverY + 1.1;
      const dx = targetPos.x - sx;
      const dy = 1.2 - sy;
      const dist = Math.max(4.5, Math.hypot(dx, dy) + 1.6);

      const innerBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.65, dist, 16),
        new THREE.MeshBasicMaterial({ color: '#fff7ed', transparent: true, opacity: 0.96 })
      );
      const outerBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 1.12, dist, 16),
        new THREE.MeshBasicMaterial({
          color: '#fb923c',
          transparent: true,
          opacity: 0.36,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const mx = (sx + targetPos.x) * 0.5;
      const my = (sy + 1.2) * 0.5;
      const rotZ = Math.atan2(dy, dx) - Math.PI / 2;
      innerBeam.position.set(mx, my, 0);
      innerBeam.rotation.z = rotZ;
      outerBeam.position.set(mx, my, 0);
      outerBeam.rotation.z = rotZ;
      group.add(innerBeam, outerBeam);

      const fireball = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 20, 16),
        new THREE.MeshBasicMaterial({
          color: '#f43f5e',
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      fireball.position.set(sx, sy, 0);
      group.add(fireball);

      updaters.push((t) => {
        const p = Math.min(1, Math.max(0, (t - 0.3) / 1.3));
        fireball.position.x = THREE.MathUtils.lerp(sx, targetPos.x, p);
        fireball.position.y = THREE.MathUtils.lerp(sy, 1.2, p);
        fireball.scale.setScalar(1.0 + Math.sin(t * 16) * 0.25 + p * 1.35);
        const beamScale = t < 0.35 ? t / 0.35 : t > fxRef.duration - 0.6 ? Math.max(0, (fxRef.duration - t) / 0.6) : 1;
        innerBeam.scale.set(beamScale, 1, beamScale);
        outerBeam.scale.set(beamScale * 1.15, 1, beamScale * 1.15);
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#fb923c', 1.25, this.glowRingGeo, this.flashSphereGeo, 5.6);
    } else if (fighterId === 'mythpat') {
      // Shadow Swap / Warp Slam: Giant Neon Violet & Gold Shockwave Vortices + Orbiting Shadow Orbs
      for (let i = 0; i < 8; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.1 + (i % 3) * 0.45, 0.2, 12, 36),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? '#c084fc' : '#facc15',
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const delay = i * 0.21;
        ring.rotation.x = Math.PI / 2;
        ring.position.set(targetPos.x, 0.28 + (i % 3) * 0.45, 0);
        group.add(ring);
        updaters.push((t) => {
          const lt = Math.max(0, t - delay);
          ring.visible = t >= delay;
          ring.scale.setScalar(1 + lt * 4.2);
          (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - lt * 0.6);
        });
      }

      for (let c = 0; c < 4; c++) {
        const orb = new THREE.Mesh(
          this.orbGeo,
          new THREE.MeshBasicMaterial({
            color: c % 2 === 0 ? '#a855f7' : '#fde047',
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        group.add(orb);
        const phase = (c / 4) * Math.PI * 2;
        updaters.push((t) => {
          const radius = Math.max(0.25, 2.8 - t * 1.4);
          orb.position.set(
            targetPos.x + Math.cos(phase + t * 8) * radius,
            1.45 + Math.sin(t * 7 + c) * 0.55,
            Math.sin(phase + t * 8) * radius * 0.5
          );
          orb.visible = t < fxRef.duration - 0.4;
        });
      }

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#c084fc', 1.25, this.glowRingGeo, this.flashSphereGeo, 5.4);
    } else if (fighterId === 'carryminati') {
      // Roast Tsunami: Giant Flaming Mic Meteor + Blazing Crimson Tsunami Waves
      const micGroup = new THREE.Group();
      const micHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.28, 3.2, 14),
        new THREE.MeshStandardMaterial({
          color: '#3f3f46',
          emissive: '#dc2626',
          emissiveIntensity: 0.35,
          metalness: 0.7,
          roughness: 0.25,
        })
      );
      micHandle.position.y = 1.0;
      micGroup.add(micHandle);

      const micHead = new THREE.Mesh(
        new THREE.SphereGeometry(1.12, 18, 16),
        new THREE.MeshStandardMaterial({
          color: '#e5e7eb',
          emissive: '#ef4444',
          emissiveIntensity: 0.35,
          metalness: 0.8,
          roughness: 0.22,
        })
      );
      micHead.position.y = -0.45;
      micGroup.add(micHead);

      const flameAura = new THREE.Mesh(
        new THREE.ConeGeometry(1.5, 3.8, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#ef4444',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flameAura.position.y = 0.85;
      micGroup.add(flameAura);

      micGroup.position.set(targetPos.x, 8.6, 0);
      group.add(micGroup);

      const waves: THREE.Mesh[] = [];
      for (let w = 0; w < 5; w++) {
        const wave = new THREE.Mesh(
          new THREE.TorusGeometry(1.25, 0.34, 14, 36),
          new THREE.MeshBasicMaterial({
            color: w % 2 === 0 ? '#ef4444' : '#f97316',
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        wave.rotation.x = Math.PI / 2;
        wave.position.set(targetPos.x, 0.3 + w * 0.24, 0);
        group.add(wave);
        waves.push(wave);
      }

      updaters.push((t) => {
        const p = Math.min(1, t / 1.15);
        micGroup.position.y = THREE.MathUtils.lerp(8.6, 1.35, p * p);
        micGroup.rotation.y += 0.12;
        waves.forEach((wave, wi) => {
          const wt = Math.max(0, t - (0.65 + wi * 0.25));
          wave.visible = wt > 0;
          wave.scale.setScalar(1 + wt * 5.2);
          (wave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - wt * 0.52);
        });
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#ef4444', 1.15, this.glowRingGeo, this.flashSphereGeo, 5.8);
    } else if (fighterId === 'dhruv_explainer') {
      // Fact Check Laser: Blinding Dual-Core Orbital Cyan Laser + Double Spinning Gyro Halos
      const sx = casterPos.x + dirSign * 0.5;
      const sy = hoverY + 1.1;
      const dx = targetPos.x - sx;
      const dy = 1.2 - sy;
      const dist = Math.max(4.8, Math.hypot(dx, dy) + 1.6);

      const coreLaser = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, dist, 14),
        new THREE.MeshBasicMaterial({ color: '#ffffff' })
      );
      const auraLaser = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.56, dist, 14),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.38,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const mx = (sx + targetPos.x) * 0.5;
      const my = (sy + 1.2) * 0.5;
      const rotZ = Math.atan2(dy, dx) - Math.PI / 2;
      coreLaser.position.set(mx, my, 0);
      coreLaser.rotation.z = rotZ;
      auraLaser.position.set(mx, my, 0);
      auraLaser.rotation.z = rotZ;
      group.add(coreLaser, auraLaser);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.65, 0.18, 12, 36),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.set(targetPos.x, 1.4, 0);
      group.add(halo);

      const halo2 = new THREE.Mesh(
        new THREE.TorusGeometry(1.2, 0.14, 12, 32),
        new THREE.MeshBasicMaterial({
          color: '#bae6fd',
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo2.position.set(targetPos.x, 1.4, 0);
      group.add(halo2);

      updaters.push((t) => {
        const w = t > fxRef.duration - 0.6 ? Math.max(0.1, (fxRef.duration - t) * 2) : 1.15 + Math.sin(t * 24) * 0.4;
        coreLaser.scale.set(w, 1, w);
        auraLaser.scale.set(w * 1.25, 1, w * 1.25);
        halo.rotation.z += 0.18;
        halo2.rotation.x += 0.2;
        halo2.rotation.y += 0.15;
        halo.scale.setScalar(1 + Math.sin(t * 9) * 0.28);
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#38bdf8', 1.25, this.glowRingGeo, this.flashSphereGeo, 5.2);
    } else if (fighterId === 'bb_ki_vines') {
      // Multi-Character Blitz: 6 Large Glowing Golden Clones + Energy Trails Converging
      const cloneMat = new THREE.MeshStandardMaterial({
        color: '#fde047',
        emissive: '#f59e0b',
        emissiveIntensity: 1.15,
        transparent: true,
        opacity: 0.94,
      });

      [-1, 1, -0.9, 0.9, -1.1, 1.1].forEach((side, i) => {
        const clone = new THREE.Group();
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 0.36), cloneMat);
        torso.position.y = 1.4;
        clone.add(torso);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), cloneMat);
        head.position.y = 2.15;
        clone.add(head);

        const sx = targetPos.x + side * 6.0;
        const delay = i * 0.24;
        clone.position.set(sx, i >= 2 ? 2.8 : 0, (i - 2.5) * 0.25);
        group.add(clone);

        updaters.push((t) => {
          const p = Math.min(1, Math.max(0, (t - delay) / 0.95));
          clone.visible = t >= delay && t < fxRef.duration - 0.35;
          clone.position.x = THREE.MathUtils.lerp(sx, targetPos.x, p);
          if (i >= 2) clone.position.y = THREE.MathUtils.lerp(2.8, 0.2, p);
        });
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#f59e0b', 1.25, this.glowRingGeo, this.flashSphereGeo, 5.5);
    } else if (fighterId === 'ashish_sketch') {
      // Bijli Thunder Strike: Massive Jagged Sky Lightning Bolts + Blazing Discharge Rings
      const coreBoltMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      const glowBoltMat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const bolts: THREE.Group[] = [];
      for (let seg = 0; seg < 6; seg++) {
        const boltGroup = new THREE.Group();
        const core = new THREE.Mesh(this.boltCoreGeo, coreBoltMat);
        const aura = new THREE.Mesh(this.boltGlowGeo, glowBoltMat);
        boltGroup.add(core, aura);
        boltGroup.position.set(targetPos.x + (seg % 2 === 0 ? -0.42 : 0.42), 1.0 + seg * 1.45, 0);
        boltGroup.rotation.z = seg % 2 === 0 ? 0.36 : -0.36;
        group.add(boltGroup);
        bolts.push(boltGroup);
      }

      const impactRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.26, 12, 36),
        new THREE.MeshBasicMaterial({
          color: '#fb923c',
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      impactRing.rotation.x = Math.PI / 2;
      impactRing.position.set(targetPos.x, 0.24, 0);
      group.add(impactRing);

      updaters.push((t) => {
        const flicker = Math.sin(t * 42) > -0.3;
        bolts.forEach((b) => {
          b.visible = flicker && t < Math.max(2.8, fxRef.duration - 0.3);
        });
        impactRing.scale.setScalar(1 + (t % 0.8) * 4.8);
        (impactRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - (t % 0.8) * 1.15);
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#fde047', 1.2, this.glowRingGeo, this.flashSphereGeo, 5.6);
    } else if (fighterId === 'round2_squad') {
      // Plot Twist Uppercut: Colossal Twin-Core Emerald Energy Pillar + Boombox Shockwaves
      const corePillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.38, 9.5, 16),
        new THREE.MeshBasicMaterial({ color: '#d1fae5', transparent: true, opacity: 0.95 })
      );
      corePillar.position.set(targetPos.x, 4.5, 0);
      const outerPillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.85, 0.92, 9.5, 18),
        new THREE.MeshBasicMaterial({
          color: '#10b981',
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      outerPillar.position.set(targetPos.x, 4.5, 0);
      group.add(corePillar, outerPillar);

      updaters.push((t) => {
        const s = 1 + Math.sin(t * 8) * 0.35 + t * 0.22;
        const fade = t > 2.2 ? Math.max(0, (2.8 - t) / 0.6) : 1;
        corePillar.scale.set(s * 0.9, 1, s * 0.9);
        outerPillar.scale.set(s * 1.15, 1, s * 1.15);
        outerPillar.rotation.y += 0.22;
        (corePillar.material as THREE.MeshBasicMaterial).opacity = 0.92 * fade;
        (outerPillar.material as THREE.MeshBasicMaterial).opacity = 0.72 * fade;
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#10b981', 1.2, this.glowRingGeo, this.flashSphereGeo, 5.5);
    } else if (fighterId === 'mortal_clutch') {
      // 1v4 Nade Blast: 3 Glowing Arcing Grenades + Mega Fireball Explosion Dome
      const nades: THREE.Mesh[] = [];
      for (let n = 0; n < 3; n++) {
        const nade = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 14, 12),
          new THREE.MeshBasicMaterial({ color: n % 2 === 0 ? '#fb923c' : '#ef4444' })
        );
        nade.position.set(casterPos.x, hoverY + 1.0, 0);
        group.add(nade);
        nades.push(nade);
      }

      const boom = new THREE.Mesh(
        new THREE.SphereGeometry(1.6, 22, 16),
        new THREE.MeshBasicMaterial({
          color: '#f97316',
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      boom.position.set(targetPos.x, 1.15, 0);
      group.add(boom);

      updaters.push((t) => {
        nades.forEach((nade, ni) => {
          const delay = ni * 0.22;
          const local = t - delay;
          if (local >= 0 && local < 1.0) {
            nade.visible = true;
            const p = local / 1.0;
            nade.position.x = THREE.MathUtils.lerp(casterPos.x, targetPos.x + (ni - 1) * 0.45, p);
            nade.position.y =
              THREE.MathUtils.lerp(hoverY + 1.0, 1.0, p) + Math.sin(p * Math.PI) * 2.3;
          } else {
            nade.visible = false;
          }
        });
        if (t >= 1.0) {
          const bt = t - 1.0;
          boom.scale.setScalar(1 + bt * 3.1);
          (boom.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.94 - bt * 0.52);
        }
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#f97316', 1.1, this.glowRingGeo, this.flashSphereGeo, 5.8);
    } else if (fighterId === 'slayy_duo') {
      // Meme Rain / Viral Shockwave: Massive Dual-Tone Expanding Rings + Raining Glowing Meme Slabs
      for (let i = 0; i < 6; i++) {
        const wave = new THREE.Mesh(
          new THREE.TorusGeometry(1.15 + i * 0.4, 0.22, 12, 36),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? '#ec4899' : '#38bdf8',
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const delay = i * 0.24;
        wave.position.set(casterPos.x, hoverY + 1.0, 0);
        group.add(wave);
        updaters.push((t) => {
          const lt = Math.max(0, t - delay);
          wave.visible = t >= delay;
          wave.scale.setScalar(1 + lt * 4.8);
          (wave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 - lt * 0.55);
        });
      }

      const slabPinkMat = new THREE.MeshBasicMaterial({ color: '#f472b6' });
      const slabBlueMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
      for (let m = 0; m < 8; m++) {
        const slab = new THREE.Mesh(this.slabGeo, m % 2 === 0 ? slabPinkMat : slabBlueMat);
        const startY = 7.6 + (m % 3) * 1.2;
        const delay = m * 0.16;
        slab.position.set(targetPos.x + ((m % 5) - 2) * 0.78, startY, ((m % 2) - 0.5) * 0.45);
        group.add(slab);
        updaters.push((t) => {
          const lt = Math.max(0, t - delay);
          const p = Math.min(1, lt / 0.85);
          slab.position.y = THREE.MathUtils.lerp(startY, 0.45, p * p);
          slab.rotation.z += 0.08;
        });
      }

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#ec4899', 1.25, this.glowRingGeo, this.flashSphereGeo, 5.4);
    } else if (fighterId === 'samay_chess') {
      // Giant Rook Slam: Colossal 1.55x Glowing Chess Rook Meteor + Massive Shock Ring
      const rook = new THREE.Group();
      const rookMat = new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#f59e0b',
        emissiveIntensity: 0.18,
        roughness: 0.26,
        metalness: 0.25,
      });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.62, 4.5, 18), rookMat);
      rook.add(body);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.38, 1.15, 8), rookMat);
      crown.position.y = 2.7;
      rook.add(crown);
      const aura = new THREE.Mesh(
        new THREE.CylinderGeometry(1.95, 1.95, 5.2, 18, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#facc15',
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      rook.add(aura);

      rook.position.set(targetPos.x, 8.8, 0);
      group.add(rook);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.26, 12, 32),
        new THREE.MeshBasicMaterial({
          color: '#fde047',
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(targetPos.x, 0.24, 0);
      group.add(ring);

      updaters.push((t) => {
        const p = Math.min(1, t / 1.2);
        rook.position.y = THREE.MathUtils.lerp(8.8, 2.2, p * p);
        rook.rotation.y += 0.08;
        const rt = Math.max(0, t - 1.05);
        ring.visible = rt > 0;
        ring.scale.setScalar(1 + rt * 4.4);
        (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - rt * 0.6);
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#e2e8f0', 1.2, this.glowRingGeo, this.flashSphereGeo, 5.8);
    } else {
      // Geeky Tech — Giant Glowing Quantum Mystery Box + Expanding Wireframe Overload Orb
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(2.05, 2.05, 2.05),
        new THREE.MeshStandardMaterial({
          color: '#0f172a',
          emissive: '#14b8a6',
          emissiveIntensity: 1.25,
          metalness: 0.75,
          roughness: 0.18,
        })
      );
      box.position.set(targetPos.x, 2.35, 0);
      group.add(box);

      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.85, 1),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          wireframe: true,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      orb.position.set(targetPos.x, 1.65, 0);
      group.add(orb);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.24, 12, 36),
        new THREE.MeshBasicMaterial({
          color: '#14b8a6',
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(targetPos.x, 0.28, 0);
      group.add(ring);

      updaters.push((t) => {
        box.rotation.y += 0.2;
        box.rotation.x += 0.14;
        box.position.y = 2.05 + Math.sin(t * 7) * 0.35;
        orb.rotation.y += 0.28;
        orb.rotation.x += 0.2;
        orb.scale.setScalar(1 + Math.min(2.6, t * 1.15));
        ring.scale.setScalar(1 + t * 3.1);
      });

      addAdditiveGlowRing(group, updaters, targetPos.x, targetPos.y, '#14b8a6', 1.25, this.glowRingGeo, this.flashSphereGeo, 5.5);
    }

    this.scene.add(group);
    this.activeEffects.push(fxRef);
  }

  private disposeEffectGroup(group: THREE.Group): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (!m.geometry.userData.shared && !disposedGeos.has(m.geometry)) {
          disposedGeos.add(m.geometry);
          m.geometry.dispose();
        }
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (!mat.userData.shared && !disposedMats.has(mat)) {
            disposedMats.add(mat);
            mat.dispose();
          }
        });
      }
    });
  }

  public update(dt: number): void {
    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      const fx = this.activeEffects[i];
      fx.elapsed += dt;
      for (const fn of fx.updaters) fn(fx.elapsed, dt);
      if (fx.elapsed >= fx.duration) {
        this.scene.remove(fx.group);
        this.disposeEffectGroup(fx.group);
        this.activeEffects.splice(i, 1);
        if (this.activeLightFx === fx) {
          this.activeLightFx = null;
          this.casterLight.intensity = 0;
          this.targetLight.intensity = 0;
        }
      }
    }
  }

  public clear(): void {
    for (const fx of this.activeEffects) {
      this.scene.remove(fx.group);
      this.disposeEffectGroup(fx.group);
    }
    this.activeEffects = [];
    this.activeLightFx = null;
    this.casterLight.intensity = 0;
    this.targetLight.intensity = 0;
  }

  public dispose(): void {
    this.clear();
    this.scene.remove(this.casterLight, this.targetLight);
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
    this.sharedGeos = [];
    this.sharedMats = [];
  }
}
