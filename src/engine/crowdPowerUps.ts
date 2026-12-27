import * as THREE from 'three';

export type PowerUpType = 'chai' | 'shakti';

export interface ActivePowerUp {
  type: PowerUpType;
  group: THREE.Group;
  ring: THREE.Mesh;
  spinPart: THREE.Object3D;
  startPos: THREE.Vector3;
  landPos: THREE.Vector3;
  pos: THREE.Vector3;
  flightElapsed: number;
  flightDuration: number;
  age: number;
  maxAge: number;
  phase: 'air' | 'idle';
}

export interface PowerUpPickupEvent {
  type: PowerUpType;
  pickerIndex: 0 | 1;
  pos: THREE.Vector3;
}

const DEFAULT_MAX_ACTIVE_DROPS = 2;
const DEFAULT_DROP_COOLDOWN_SEC = 10.5;
const PICKUP_RADIUS = 1.12;
const DROP_LIFETIME_SEC = 10.5;

export class CrowdPowerUpManager {
  private readonly scene: THREE.Scene;
  private readonly drops: ActivePowerUp[] = [];
  private maxActiveDrops = DEFAULT_MAX_ACTIVE_DROPS;
  private dropCooldownSec = DEFAULT_DROP_COOLDOWN_SEC;
  private cooldown = 3.0;
  private lastDropType: PowerUpType | null = null;
  private elapsed = 0;

  // Shared geometries & materials for clean zero-allocation runtime and full disposal
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly geoRing: THREE.RingGeometry;
  private readonly matRingChai: THREE.MeshBasicMaterial;
  private readonly matRingShakti: THREE.MeshBasicMaterial;

  // Chai shared geometries & materials
  private readonly geoKulhad: THREE.CylinderGeometry;
  private readonly geoTea: THREE.CylinderGeometry;
  private readonly geoSaucer: THREE.CylinderGeometry;
  private readonly geoRim: THREE.TorusGeometry;
  private readonly geoSteam: THREE.TorusGeometry;
  private readonly matClay: THREE.MeshStandardMaterial;
  private readonly matTea: THREE.MeshStandardMaterial;
  private readonly matBrass: THREE.MeshStandardMaterial;
  private readonly matSteam: THREE.MeshBasicMaterial;

  // Shakti orb shared geometries & materials
  private readonly geoOrbCore: THREE.SphereGeometry;
  private readonly geoOrbRing: THREE.TorusGeometry;
  private readonly geoOrbCap: THREE.OctahedronGeometry;
  private readonly matOrbCore: THREE.MeshStandardMaterial;
  private readonly matOrbCage: THREE.MeshStandardMaterial;

  private readonly _tmpPos = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.geoRing = this.trackGeo(new THREE.RingGeometry(0.42, 0.62, 28));
    this.geoRing.rotateX(-Math.PI / 2);
    this.matRingChai = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.matRingShakti = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    // Masala Chai Cup (kulhad + saucer + rim + tea surface + steam wisp)
    this.geoKulhad = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.16, 0.42, 16));
    this.geoTea = this.trackGeo(new THREE.CylinderGeometry(0.215, 0.215, 0.03, 16));
    this.geoSaucer = this.trackGeo(new THREE.CylinderGeometry(0.32, 0.26, 0.05, 18));
    this.geoRim = this.trackGeo(new THREE.TorusGeometry(0.24, 0.025, 8, 20));
    this.geoRim.rotateX(Math.PI / 2);
    this.geoSteam = this.trackGeo(new THREE.TorusGeometry(0.11, 0.018, 6, 16));
    this.geoSteam.rotateX(Math.PI / 2);

    this.matClay = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc26a3c,
        roughness: 0.82,
        metalness: 0.06,
      })
    );
    this.matTea = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd99b52,
        emissive: 0x5c3208,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.08,
      })
    );
    this.matBrass = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0x78350f,
        emissiveIntensity: 0.22,
        roughness: 0.26,
        metalness: 0.86,
      })
    );
    this.matSteam = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );

    // Shakti Orb Drop
    this.geoOrbCore = this.trackGeo(new THREE.SphereGeometry(0.21, 18, 16));
    this.geoOrbRing = this.trackGeo(new THREE.TorusGeometry(0.32, 0.03, 10, 24));
    this.geoOrbCap = this.trackGeo(new THREE.OctahedronGeometry(0.09, 0));

    this.matOrbCore = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.15,
        roughness: 0.14,
        metalness: 0.25,
      })
    );
    this.matOrbCage = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.55,
        roughness: 0.22,
        metalness: 0.9,
      })
    );
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private buildMesh(type: PowerUpType): {
    group: THREE.Group;
    ring: THREE.Mesh;
    spinPart: THREE.Object3D;
  } {
    const group = new THREE.Group();
    const spinPart = new THREE.Group();
    group.add(spinPart);

    const ringMat = type === 'chai' ? this.matRingChai : this.matRingShakti;
    const ring = new THREE.Mesh(this.geoRing, ringMat);
    ring.position.y = 0.03;
    group.add(ring);

    if (type === 'chai') {
      const saucer = new THREE.Mesh(this.geoSaucer, this.matBrass);
      saucer.position.y = 0.04;
      spinPart.add(saucer);

      const cup = new THREE.Mesh(this.geoKulhad, this.matClay);
      cup.position.y = 0.27;
      spinPart.add(cup);

      const rim = new THREE.Mesh(this.geoRim, this.matBrass);
      rim.position.y = 0.48;
      spinPart.add(rim);

      const tea = new THREE.Mesh(this.geoTea, this.matTea);
      tea.position.y = 0.46;
      spinPart.add(tea);

      const steam1 = new THREE.Mesh(this.geoSteam, this.matSteam);
      steam1.position.y = 0.62;
      spinPart.add(steam1);

      const steam2 = new THREE.Mesh(this.geoSteam, this.matSteam);
      steam2.position.y = 0.78;
      steam2.scale.setScalar(0.75);
      spinPart.add(steam2);
    } else {
      const core = new THREE.Mesh(this.geoOrbCore, this.matOrbCore);
      core.position.y = 0.46;
      spinPart.add(core);

      const ringA = new THREE.Mesh(this.geoOrbRing, this.matOrbCage);
      ringA.position.y = 0.46;
      ringA.rotation.x = Math.PI * 0.35;
      spinPart.add(ringA);

      const ringB = new THREE.Mesh(this.geoOrbRing, this.matOrbCage);
      ringB.position.y = 0.46;
      ringB.rotation.y = Math.PI * 0.5;
      ringB.rotation.x = -Math.PI * 0.3;
      spinPart.add(ringB);

      const capTop = new THREE.Mesh(this.geoOrbCap, this.matOrbCore);
      capTop.position.y = 0.84;
      spinPart.add(capTop);

      const capBot = new THREE.Mesh(this.geoOrbCap, this.matOrbCore);
      capBot.position.y = 0.12;
      capBot.scale.setScalar(0.8);
      spinPart.add(capBot);
    }

    return { group, ring, spinPart };
  }

  private pickDropType(needHealBoost: boolean): PowerUpType {
    const pool: PowerUpType[] = needHealBoost
      ? ['chai', 'chai', 'shakti']
      : ['chai', 'shakti'];
    const filtered = pool.filter((t) => t !== this.lastDropType);
    const choices = filtered.length > 0 ? filtered : pool;
    const picked = choices[Math.floor(Math.random() * choices.length)];
    this.lastDropType = picked;
    return picked;
  }

  public configureChaos(maxDrops: number, cooldownSec: number): void {
    this.maxActiveDrops = Math.max(1, Math.min(4, Math.floor(maxDrops)));
    this.dropCooldownSec = Math.max(2.5, cooldownSec);
    if (this.cooldown > this.dropCooldownSec) {
      this.cooldown = Math.min(this.cooldown, 1.8);
    }
  }

  public trySpawnFromCrowd(
    p1X: number,
    p2X: number,
    needHealBoost: boolean
  ): PowerUpType | null {
    if (this.cooldown > 0 || this.drops.length >= this.maxActiveDrops) {
      return null;
    }

    const type = this.pickDropType(needHealBoost);
    const midX = (p1X + p2X) * 0.5;
    const targetOffset = (Math.random() < 0.5 ? -1 : 1) * (1.1 + Math.random() * 1.9);
    const landX = THREE.MathUtils.clamp(midX + targetOffset, -4.4, 4.4);
    const startX = THREE.MathUtils.clamp(landX + (Math.random() - 0.5) * 3.0, -5.2, 5.2);

    const { group, ring, spinPart } = this.buildMesh(type);
    const startPos = new THREE.Vector3(startX, 3.1, -3.9);
    const landPos = new THREE.Vector3(landX, 0, 0);
    group.position.copy(startPos);
    this.scene.add(group);

    this.drops.push({
      type,
      group,
      ring,
      spinPart,
      startPos,
      landPos,
      pos: startPos.clone(),
      flightElapsed: 0,
      flightDuration: 0.72,
      age: 0,
      maxAge: DROP_LIFETIME_SEC,
      phase: 'air',
    });

    this.cooldown = this.dropCooldownSec;
    return type;
  }

  public update(
    dt: number,
    p1Pos: THREE.Vector3 | null,
    p2Pos: THREE.Vector3 | null
  ): PowerUpPickupEvent[] {
    this.elapsed += dt;
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
    }

    const picked: PowerUpPickupEvent[] = [];

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      drop.age += dt;

      if (drop.phase === 'air') {
        drop.flightElapsed += dt;
        const t = Math.min(1, drop.flightElapsed / drop.flightDuration);
        const arcHeight = Math.sin(t * Math.PI) * 2.15;
        drop.pos.lerpVectors(drop.startPos, drop.landPos, t);
        drop.pos.y += arcHeight;
        drop.group.position.copy(drop.pos);
        drop.spinPart.rotation.y += dt * 5.2;
        drop.ring.visible = t > 0.65;

        if (t >= 1) {
          drop.phase = 'idle';
          drop.pos.copy(drop.landPos);
          drop.group.position.copy(drop.landPos);
          drop.ring.visible = true;
        }
      } else {
        const hover = 0.08 + Math.sin(this.elapsed * 3.8 + i * 1.9) * 0.07;
        drop.spinPart.position.y = hover;
        drop.spinPart.rotation.y += dt * 1.9;

        const ringPulse = 0.94 + Math.sin(this.elapsed * 5.5 + i) * 0.14;
        drop.ring.scale.setScalar(ringPulse);

        // Shrink smoothly in the final 1.2s before auto-despawn
        const remaining = drop.maxAge - drop.age;
        if (remaining < 1.2) {
          const shrink = Math.max(0.01, remaining / 1.2);
          drop.group.scale.setScalar(shrink);
        }

        // Check pickup by either fighter
        let picker: 0 | 1 | null = null;
        if (p1Pos) {
          const dx = p1Pos.x - drop.landPos.x;
          const dy = p1Pos.y - drop.landPos.y;
          if (Math.abs(dx) < PICKUP_RADIUS && Math.abs(dy) < 1.65) {
            picker = 0;
          }
        }
        if (picker === null && p2Pos) {
          const dx = p2Pos.x - drop.landPos.x;
          const dy = p2Pos.y - drop.landPos.y;
          if (Math.abs(dx) < PICKUP_RADIUS && Math.abs(dy) < 1.65) {
            picker = 1;
          }
        }

        if (picker !== null) {
          this._tmpPos.copy(drop.landPos);
          this._tmpPos.y = 0.6;
          picked.push({
            type: drop.type,
            pickerIndex: picker,
            pos: this._tmpPos.clone(),
          });
          this.removeAt(i);
          continue;
        }
      }

      if (drop.age >= drop.maxAge) {
        this.removeAt(i);
      }
    }

    return picked;
  }

  private removeAt(index: number): void {
    const drop = this.drops[index];
    this.scene.remove(drop.group);
    this.drops.splice(index, 1);
  }

  public clear(): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      this.removeAt(i);
    }
    this.cooldown = 3.0;
  }

  public dispose(): void {
    this.clear();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
