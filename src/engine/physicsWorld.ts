import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { ArenaId } from '../types/game';

interface SparkParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  ownsMaterial?: boolean;
  expand?: boolean;
}

export const ARENA_GRAVITY = 28;

export class ArenaPhysicsWorld {
  public world: CANNON.World;
  public fighterMat: CANNON.Material;
  public floorMat: CANNON.Material;
  public wallMat: CANNON.Material;

  private floorContact: CANNON.ContactMaterial;
  private scene: THREE.Scene;
  private sparks: SparkParticle[] = [];
  private trails: SparkParticle[] = [];
  private sparkGeo = new THREE.OctahedronGeometry(0.085, 0);
  private trailGeo = new THREE.SphereGeometry(0.08, 6, 6);
  private hitRingGeo = new THREE.RingGeometry(0.24, 0.36, 20);
  private sparkMats = new Map<number, THREE.MeshBasicMaterial>();
  private dustMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.48,
  });

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -ARENA_GRAVITY, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = false;

    const solver = this.world.solver as CANNON.GSSolver;
    if (solver && typeof solver.iterations === 'number') {
      solver.iterations = 12;
    }
    this.world.defaultContactMaterial.contactEquationStiffness = 1e7;
    this.world.defaultContactMaterial.contactEquationRelaxation = 3;

    this.fighterMat = new CANNON.Material('fighter');
    this.floorMat = new CANNON.Material('floor');
    this.wallMat = new CANNON.Material('wall');

    this.floorContact = new CANNON.ContactMaterial(this.floorMat, this.fighterMat, {
      friction: 0.36,
      restitution: 0.03,
      contactEquationStiffness: 1e7,
      contactEquationRelaxation: 3,
    });
    this.world.addContactMaterial(this.floorContact);

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.wallMat, this.fighterMat, {
        friction: 0.08,
        restitution: 0.45,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.fighterMat, this.fighterMat, {
        friction: 0.35,
        restitution: 0.05,
      })
    );
  }

  public setArenaSurface(arenaId: ArenaId): void {
    if (arenaId === 'gaming_expo') {
      // Polished anodized LAN deck: crisper slide & slight bounce
      this.floorContact.friction = 0.28;
      this.floorContact.restitution = 0.05;
    } else if (arenaId === 'mumbai_rooftop') {
      // Textured concrete rooftop: high boot traction, low bounce
      this.floorContact.friction = 0.44;
      this.floorContact.restitution = 0.02;
    } else {
      // Creator Studio slate stage
      this.floorContact.friction = 0.36;
      this.floorContact.restitution = 0.03;
    }
  }

  public setGravityScale(scale: number): void {
    const safe = Math.max(0.35, Math.min(1.5, scale));
    this.world.gravity.set(0, -ARENA_GRAVITY * safe, 0);
  }

  public setupStage(halfWidth: number, masses: [number, number]): [CANNON.Body, CANNON.Body] {
    this.clearBodies();

    const GROUP_WORLD = 1;
    const GROUP_FIGHTER = 2;

    const floorBody = new CANNON.Body({
      mass: 0,
      material: this.floorMat,
      shape: new CANNON.Box(new CANNON.Vec3(halfWidth + 2.0, 0.6, 5)),
      collisionFilterGroup: GROUP_WORLD,
      collisionFilterMask: GROUP_FIGHTER,
    });
    floorBody.position.set(0, -0.6, 0);
    this.world.addBody(floorBody);

    // Left & Right 2.5D stage boundary barriers aligned with fighter sphere radius (0.425)
    [-1, 1].forEach((side) => {
      const wall = new CANNON.Body({
        mass: 0,
        material: this.wallMat,
        shape: new CANNON.Box(new CANNON.Vec3(0.45, 5, 5)),
        collisionFilterGroup: GROUP_WORLD,
        collisionFilterMask: GROUP_FIGHTER,
      });
      wall.position.set(side * (halfWidth + 0.425 + 0.45), 4, 0);
      this.world.addBody(wall);
    });

    const makeFighterBody = (x: number, mass: number) => {
      const body = new CANNON.Body({
        mass,
        material: this.fighterMat,
        fixedRotation: true,
        linearDamping: 0.14,
        // Collide only with floor & walls so a jumping fighter can NEVER stand on top of the opponent's head
        collisionFilterGroup: GROUP_FIGHTER,
        collisionFilterMask: GROUP_WORLD,
      });
      // Lower sphere sits flush with y = 0 when body.position.y === 0
      body.addShape(new CANNON.Sphere(0.425), new CANNON.Vec3(0, 0.425, 0));
      body.addShape(new CANNON.Sphere(0.4), new CANNON.Vec3(0, 1.24, 0));
      body.position.set(x, 0.02, 0);
      this.world.addBody(body);
      return body;
    };

    const b1 = makeFighterBody(-3.4, masses[0]);
    const b2 = makeFighterBody(3.4, masses[1]);
    return [b1, b2];
  }

  public applyImpactImpulse(body: CANNON.Body, impulseX: number, impulseY: number): void {
    body.wakeUp();
    body.applyImpulse(new CANNON.Vec3(impulseX, impulseY, 0));
  }

  public spawnHitSparks(
    origin: THREE.Vector3,
    goldenUnlocked: boolean,
    count = 12,
    sparkTint?: number,
    dirX = 0
  ): void {
    const color = sparkTint ?? (goldenUnlocked ? 0xfbbf24 : 0x38bdf8);
    let mat = this.sparkMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.sparkMats.set(color, mat);
    }
    const maxSparks = 96;
    const spawnCount = Math.min(count, Math.max(0, maxSparks - this.sparks.length));
    const hasDir = Math.abs(dirX) > 0.1;
    const normDir = hasDir ? Math.sign(dirX) : 0;
    for (let i = 0; i < spawnCount; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(origin);
      const isHotCore = i % 3 === 0;
      const baseScale = goldenUnlocked || sparkTint !== undefined ? 1.28 : isHotCore ? 1.15 : 0.92;
      mesh.scale.set(baseScale * (hasDir ? 1.4 : 1.0), baseScale * 0.85, baseScale * 0.85);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        velocity: new THREE.Vector3(
          hasDir
            ? normDir * (4.2 + Math.random() * 8.2) + (Math.random() - 0.5) * 3.0
            : (Math.random() - 0.5) * 11.2,
          2.2 + Math.random() * 6.4,
          (Math.random() - 0.5) * 5.8
        ),
        life: 0,
        maxLife: goldenUnlocked || sparkTint !== undefined ? 0.54 : 0.4,
      });
    }
  }

  public spawnCustomHitEffect(
    origin: THREE.Vector3,
    hexColors: string[],
    count: number,
    ringHex: string,
    scaleBoost = 1.0,
    dirX = 0
  ): void {
    const palette = hexColors.length > 0 ? hexColors : ['#38bdf8', '#facc15'];
    const maxSparks = 110;
    const spawnCount = Math.min(count, Math.max(0, maxSparks - this.sparks.length));
    const hasDir = Math.abs(dirX) > 0.1;
    const normDir = hasDir ? Math.sign(dirX) : 0;

    for (let i = 0; i < spawnCount; i++) {
      const hexStr = palette[i % palette.length];
      const numeric = parseInt(hexStr.replace('#', ''), 16);
      let mat = this.sparkMats.get(numeric);
      if (!mat) {
        mat = new THREE.MeshBasicMaterial({ color: numeric });
        this.sparkMats.set(numeric, mat);
      }
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(origin);
      const s = (0.95 + Math.random() * 0.45) * scaleBoost;
      mesh.scale.set(s * (hasDir ? 1.5 : 1.0), s * 0.9, s * 0.9);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        velocity: new THREE.Vector3(
          hasDir
            ? normDir * (4.4 + Math.random() * 8.6) + (Math.random() - 0.5) * 3.4
            : (Math.random() - 0.5) * 12.2,
          2.1 + Math.random() * 6.8,
          (Math.random() - 0.5) * 6.2
        ),
        life: 0,
        maxLife: 0.48 + Math.random() * 0.16,
      });
    }

    if (this.trails.length < 68) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: ringHex,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(this.hitRingGeo, ringMat);
      ring.position.set(origin.x, origin.y, origin.z + 0.15);
      ring.scale.setScalar(0.55 * scaleBoost);
      this.scene.add(ring);
      this.trails.push({
        mesh: ring,
        velocity: new THREE.Vector3(0, 0, 0),
        life: 0,
        maxLife: 0.28,
        ownsMaterial: true,
        expand: true,
      });
    }
  }

  public spawnSilverTrail(origin: THREE.Vector3, trailColor = 0xe2e8f0): void {
    if (this.trails.length >= 60) return;
    const mat = new THREE.MeshBasicMaterial({
      color: trailColor,
      transparent: true,
      opacity: 0.65,
    });
    const mesh = new THREE.Mesh(this.trailGeo, mat);
    mesh.position.set(
      origin.x + (Math.random() - 0.5) * 0.28,
      origin.y + 0.4 + Math.random() * 0.7,
      origin.z + (Math.random() - 0.5) * 0.25
    );
    this.scene.add(mesh);
    this.trails.push({
      mesh,
      velocity: new THREE.Vector3(0, 0.85, 0),
      life: 0,
      maxLife: 0.35,
      ownsMaterial: true,
    });
  }

  public spawnLandingDust(origin: THREE.Vector3, count = 10): void {
    const spawnCount = Math.min(count, Math.max(0, 60 - this.trails.length));
    for (let i = 0; i < spawnCount; i++) {
      const ang = (i / Math.max(1, spawnCount)) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = 1.9 + Math.random() * 2.6;
      const mesh = new THREE.Mesh(this.trailGeo, this.dustMat);
      mesh.position.set(
        origin.x + Math.cos(ang) * 0.22,
        0.08,
        origin.z + Math.sin(ang) * 0.22
      );
      this.scene.add(mesh);
      this.trails.push({
        mesh,
        velocity: new THREE.Vector3(
          Math.cos(ang) * spd,
          0.65 + Math.random() * 0.95,
          Math.sin(ang) * spd * 0.6
        ),
        life: 0,
        maxLife: 0.44,
        ownsMaterial: false,
      });
    }
  }

  public spawnDustRing(origin: THREE.Vector3, count = 24, radius = 0.35, outwardSpeed = 5.4): void {
    const spawnCount = Math.min(count, Math.max(0, 76 - this.trails.length));
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    for (let i = 0; i < spawnCount; i++) {
      const ang = (i / Math.max(1, spawnCount)) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const spd = outwardSpeed * (0.85 + Math.random() * 0.32);
      const mesh = new THREE.Mesh(this.trailGeo, ringMat.clone());
      mesh.position.set(
        origin.x + Math.cos(ang) * radius,
        0.1 + (i % 2) * 0.06,
        origin.z + Math.sin(ang) * radius
      );
      const initScale = 1.15 + Math.random() * 0.55;
      mesh.scale.setScalar(initScale);
      this.scene.add(mesh);
      this.trails.push({
        mesh,
        velocity: new THREE.Vector3(
          Math.cos(ang) * spd,
          0.95 + Math.random() * 1.15,
          Math.sin(ang) * spd * 0.85
        ),
        life: 0,
        maxLife: 0.58 + Math.random() * 0.16,
        ownsMaterial: true,
      });
    }
    ringMat.dispose();
  }

  public spawnSkidDust(origin: THREE.Vector3, dirX: number): void {
    if (this.trails.length >= 60) return;
    const mesh = new THREE.Mesh(this.trailGeo, this.dustMat);
    mesh.position.set(
      origin.x - dirX * 0.16 + (Math.random() - 0.5) * 0.18,
      0.07,
      (Math.random() - 0.5) * 0.22
    );
    this.scene.add(mesh);
    this.trails.push({
      mesh,
      velocity: new THREE.Vector3(-dirX * (1.1 + Math.random() * 1.4), 0.55 + Math.random() * 0.6, (Math.random() - 0.5) * 0.7),
      life: 0,
      maxLife: 0.3,
      ownsMaterial: false,
    });
  }

  public step(dt: number): void {
    const clamped = Math.min(dt, 0.05);
    if (clamped <= 0.0001) return;
    this.world.step(1 / 60, clamped, 4);

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += clamped;
      s.velocity.y -= 20 * clamped;
      s.mesh.position.addScaledVector(s.velocity, clamped);
      // Bounce sparks realistically off the stadium floor
      if (s.mesh.position.y < 0.04 && s.velocity.y < 0) {
        s.mesh.position.y = 0.04;
        s.velocity.y = Math.abs(s.velocity.y) * 0.44;
        s.velocity.x *= 0.74;
        s.velocity.z *= 0.74;
      }
      s.mesh.scale.setScalar(Math.max(0.01, 1 - s.life / s.maxLife));
      if (s.life >= s.maxLife) {
        this.scene.remove(s.mesh);
        this.sparks.splice(i, 1);
      }
    }

    for (let i = this.trails.length - 1; i >= 0; i--) {
      const t = this.trails[i];
      t.life += clamped;
      if (t.expand) {
        const p = Math.min(1, t.life / t.maxLife);
        const eased = 1 - Math.pow(1 - p, 3);
        t.mesh.scale.setScalar(0.55 + eased * 2.8);
        if (t.ownsMaterial) {
          (t.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.92 * (1 - p));
        }
      } else {
        t.mesh.position.addScaledVector(t.velocity, clamped);
        t.velocity.multiplyScalar(Math.max(0, 1 - 2.8 * clamped));
        const ratio = Math.max(0.01, 1 - t.life / t.maxLife);
        t.mesh.scale.setScalar(ratio);
        if (t.ownsMaterial) {
          (t.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.65;
        }
      }
      if (t.life >= t.maxLife) {
        this.scene.remove(t.mesh);
        if (t.ownsMaterial) {
          (t.mesh.material as THREE.Material).dispose();
        }
        this.trails.splice(i, 1);
      }
    }
  }

  public clearBodies(): void {
    for (const s of this.sparks) this.scene.remove(s.mesh);
    this.sparks = [];
    for (const t of this.trails) {
      this.scene.remove(t.mesh);
      if (t.ownsMaterial) {
        (t.mesh.material as THREE.Material).dispose();
      }
    }
    this.trails = [];
    while (this.world.bodies.length > 0) {
      this.world.removeBody(this.world.bodies[0]);
    }
  }

  public dispose(): void {
    this.clearBodies();
    this.sparkGeo.dispose();
    this.trailGeo.dispose();
    this.hitRingGeo.dispose();
    this.sparkMats.forEach((m) => m.dispose());
    this.sparkMats.clear();
    this.dustMat.dispose();
  }
}
