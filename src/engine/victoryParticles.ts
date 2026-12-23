import * as THREE from 'three';

interface ConfettiPiece {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  flutterPhase: number;
  flutterFreq: number;
  scale: number;
  life: number;
  maxLife: number;
  settled: boolean;
}

interface BurstSpark {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
}

interface VictoryRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

const MAX_CONFETTI = 240;
const MAX_BURST = 220;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _accent = new THREE.Color();
const _primary = new THREE.Color();

function createSparkGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 248, 210, 0.92)');
  grad.addColorStop(0.62, 'rgba(255, 210, 110, 0.35)');
  grad.addColorStop(1, 'rgba(255, 180, 60, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle 4-point star flare in the center
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(32, 32, 22, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(32, 32, 2.6, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class VictoryParticleSystem {
  private scene: THREE.Scene;

  private confettiGeo: THREE.PlaneGeometry;
  private confettiMat: THREE.MeshStandardMaterial;
  private confettiMesh: THREE.InstancedMesh;
  private confettiPool: ConfettiPiece[] = [];
  private confettiCursor = 0;

  private burstTex: THREE.CanvasTexture;
  private burstGeo: THREE.BufferGeometry;
  private burstPositions: Float32Array;
  private burstColors: Float32Array;
  private burstMat: THREE.PointsMaterial;
  private burstPoints: THREE.Points;
  private burstPool: BurstSpark[] = [];
  private burstCursor = 0;

  private rings: VictoryRing[] = [];
  private ringGeo: THREE.TorusGeometry;

  private isMatchVictoryActive = false;
  private matchBurstTimer = 0;
  private matchWinnerPos = new THREE.Vector3();
  private matchAccentHex = '#facc15';
  private matchPrimaryHex = '#f97316';

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 1. 3D Tumbling Confetti Ribbons (InstancedMesh)
    this.confettiGeo = new THREE.PlaneGeometry(0.16, 0.085);
    this.confettiMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.28,
      emissive: 0x222222,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    });
    this.confettiMesh = new THREE.InstancedMesh(
      this.confettiGeo,
      this.confettiMat,
      MAX_CONFETTI
    );
    this.confettiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.confettiMesh.frustumCulled = false;
    this.confettiMesh.visible = false;

    for (let i = 0; i < MAX_CONFETTI; i++) {
      this.confettiPool.push({
        active: false,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        flutterPhase: 0,
        flutterFreq: 6,
        scale: 0,
        life: 0,
        maxLife: 1,
        settled: false,
      });
      _dummy.position.set(0, -20, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, _dummy.matrix);
      this.confettiMesh.setColorAt(i, _color.setHex(0xfacc15));
    }
    this.confettiMesh.instanceMatrix.needsUpdate = true;
    if (this.confettiMesh.instanceColor) {
      this.confettiMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.confettiMesh);

    // 2. Radial Victory Particle Burst & Fireworks (Additive Points)
    this.burstTex = createSparkGlowTexture();
    this.burstPositions = new Float32Array(MAX_BURST * 3);
    this.burstColors = new Float32Array(MAX_BURST * 3);
    this.burstGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.burstPositions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(this.burstColors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    this.burstGeo.setAttribute('position', posAttr);
    this.burstGeo.setAttribute('color', colAttr);

    this.burstMat = new THREE.PointsMaterial({
      size: 0.42,
      map: this.burstTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.burstPoints = new THREE.Points(this.burstGeo, this.burstMat);
    this.burstPoints.frustumCulled = false;
    this.burstPoints.visible = false;

    for (let i = 0; i < MAX_BURST; i++) {
      this.burstPool.push({
        active: false,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        r: 1,
        g: 0.85,
        b: 0.2,
        life: 0,
        maxLife: 1,
        gravity: 6.5,
        drag: 1.8,
      });
      this.burstPositions[i * 3 + 1] = -20;
    }
    this.scene.add(this.burstPoints);

    this.ringGeo = new THREE.TorusGeometry(0.9, 0.08, 10, 36);
  }

  public triggerRoundWin(
    winnerPos: THREE.Vector3,
    accentHex: string,
    primaryHex: string,
    isFinalVictory: boolean
  ): void {
    this.matchWinnerPos.copy(winnerPos);
    this.matchAccentHex = accentHex;
    this.matchPrimaryHex = primaryHex;
    this.isMatchVictoryActive = isFinalVictory;
    this.matchBurstTimer = isFinalVictory ? 0.48 : 0;

    // Central victory particle burst right around the winner
    this.spawnRadialBurst(
      winnerPos.x,
      Math.max(0.6, winnerPos.y) + 1.35,
      0.2,
      accentHex,
      primaryHex,
      isFinalVictory ? 88 : 54,
      isFinalVictory ? 9.5 : 7.4
    );

    // Expanding victory aura rings
    this.spawnRing(winnerPos.x, 0.25, accentHex, isFinalVictory ? 4.4 : 3.2, 0.85);
    if (isFinalVictory) {
      this.spawnRing(winnerPos.x, 1.35, '#facc15', 3.8, 1.05);
    }

    // Twin side confetti cannons + overhead celebratory shower
    const cannonCount = isFinalVictory ? 48 : 30;
    this.spawnConfettiCannon(
      winnerPos.x - 2.6,
      0.35,
      0.5,
      1,
      accentHex,
      primaryHex,
      cannonCount,
      isFinalVictory ? 5.2 : 2.8
    );
    this.spawnConfettiCannon(
      winnerPos.x + 2.6,
      0.35,
      0.5,
      -1,
      accentHex,
      primaryHex,
      cannonCount,
      isFinalVictory ? 5.2 : 2.8
    );
    this.spawnOverheadConfetti(
      winnerPos.x,
      accentHex,
      primaryHex,
      isFinalVictory ? 60 : 34,
      isFinalVictory ? 5.6 : 2.9
    );

    // Extra side bursts for the Victory Screen
    if (isFinalVictory) {
      this.spawnRadialBurst(
        winnerPos.x - 2.4,
        3.2,
        -0.4,
        '#facc15',
        accentHex,
        42,
        7.8
      );
      this.spawnRadialBurst(
        winnerPos.x + 2.4,
        3.4,
        -0.4,
        primaryHex,
        '#38bdf8',
        42,
        7.8
      );
    }
  }

  public triggerImpactFinisherBurst(
    impactPos: THREE.Vector3,
    accentHex: string,
    primaryHex: string,
    isMatchWin: boolean
  ): void {
    const iy = Math.max(0.55, impactPos.y);
    this.spawnRadialBurst(
      impactPos.x,
      iy,
      impactPos.z + 0.12,
      '#facc15',
      accentHex,
      isMatchWin ? 96 : 52,
      isMatchWin ? 11.4 : 8.2
    );
    this.spawnRadialBurst(
      impactPos.x,
      iy + 0.28,
      impactPos.z + 0.18,
      primaryHex,
      '#ffffff',
      isMatchWin ? 48 : 24,
      isMatchWin ? 8.6 : 6.2
    );

    // Expanding vertical impact shockwave facing camera + floor shockwave ring
    this.spawnRing(impactPos.x, iy, '#facc15', isMatchWin ? 4.2 : 2.8, isMatchWin ? 0.95 : 0.65, false);
    this.spawnRing(impactPos.x, 0.16, accentHex, isMatchWin ? 4.6 : 3.0, isMatchWin ? 1.0 : 0.7, true);

    if (isMatchWin) {
      this.spawnConfettiCannon(
        impactPos.x,
        iy,
        0.2,
        1,
        accentHex,
        primaryHex,
        24,
        3.6
      );
      this.spawnConfettiCannon(
        impactPos.x,
        iy,
        0.2,
        -1,
        accentHex,
        primaryHex,
        24,
        3.6
      );
    }
  }

  private spawnConfettiCannon(
    ox: number,
    oy: number,
    oz: number,
    inwardDir: number,
    accentHex: string,
    primaryHex: string,
    count: number,
    maxLife: number
  ): void {
    const palette = this.buildPalette(accentHex, primaryHex);
    this.confettiMesh.visible = true;

    for (let i = 0; i < count; i++) {
      const idx = this.confettiCursor;
      this.confettiCursor = (this.confettiCursor + 1) % MAX_CONFETTI;
      const p = this.confettiPool[idx];

      p.active = true;
      p.settled = false;
      p.life = 0;
      p.maxLife = maxLife * (0.78 + Math.random() * 0.45);
      p.x = ox + (Math.random() - 0.5) * 0.4;
      p.y = oy + Math.random() * 0.4;
      p.z = oz + (Math.random() - 0.5) * 0.9;

      p.vx = inwardDir * (2.2 + Math.random() * 4.4) + (Math.random() - 0.5) * 1.4;
      p.vy = 6.8 + Math.random() * 6.2;
      p.vz = (Math.random() - 0.5) * 3.6;

      p.rx = Math.random() * Math.PI * 2;
      p.ry = Math.random() * Math.PI * 2;
      p.rz = Math.random() * Math.PI * 2;
      p.vrx = (Math.random() - 0.5) * 12;
      p.vry = (Math.random() - 0.5) * 12;
      p.vrz = (Math.random() - 0.5) * 10;
      p.flutterPhase = Math.random() * Math.PI * 2;
      p.flutterFreq = 5 + Math.random() * 5;
      p.scale = 0.75 + Math.random() * 0.65;

      const hex = palette[i % palette.length];
      this.confettiMesh.setColorAt(idx, _color.setHex(hex));
    }
    if (this.confettiMesh.instanceColor) {
      this.confettiMesh.instanceColor.needsUpdate = true;
    }
  }

  private spawnOverheadConfetti(
    centerX: number,
    accentHex: string,
    primaryHex: string,
    count: number,
    maxLife: number
  ): void {
    const palette = this.buildPalette(accentHex, primaryHex);
    this.confettiMesh.visible = true;

    for (let i = 0; i < count; i++) {
      const idx = this.confettiCursor;
      this.confettiCursor = (this.confettiCursor + 1) % MAX_CONFETTI;
      const p = this.confettiPool[idx];

      p.active = true;
      p.settled = false;
      p.life = 0;
      p.maxLife = maxLife * (0.8 + Math.random() * 0.45);
      p.x = centerX + (Math.random() - 0.5) * 8.5;
      p.y = 4.6 + Math.random() * 2.8;
      p.z = (Math.random() - 0.5) * 3.2;

      p.vx = (Math.random() - 0.5) * 1.8;
      p.vy = -0.5 - Math.random() * 1.6;
      p.vz = (Math.random() - 0.5) * 1.2;

      p.rx = Math.random() * Math.PI * 2;
      p.ry = Math.random() * Math.PI * 2;
      p.rz = Math.random() * Math.PI * 2;
      p.vrx = (Math.random() - 0.5) * 9;
      p.vry = (Math.random() - 0.5) * 9;
      p.vrz = (Math.random() - 0.5) * 8;
      p.flutterPhase = Math.random() * Math.PI * 2;
      p.flutterFreq = 4.5 + Math.random() * 4.5;
      p.scale = 0.8 + Math.random() * 0.6;

      const hex = palette[i % palette.length];
      this.confettiMesh.setColorAt(idx, _color.setHex(hex));
    }
    if (this.confettiMesh.instanceColor) {
      this.confettiMesh.instanceColor.needsUpdate = true;
    }
  }

  private spawnRadialBurst(
    ox: number,
    oy: number,
    oz: number,
    accentHex: string,
    primaryHex: string,
    count: number,
    speed: number
  ): void {
    const palette = this.buildPalette(accentHex, primaryHex);
    this.burstPoints.visible = true;

    for (let i = 0; i < count; i++) {
      const idx = this.burstCursor;
      this.burstCursor = (this.burstCursor + 1) % MAX_BURST;
      const s = this.burstPool[idx];

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const mag = speed * (0.45 + Math.random() * 0.72);

      s.active = true;
      s.life = 0;
      s.maxLife = 0.75 + Math.random() * 0.75;
      s.x = ox + (Math.random() - 0.5) * 0.2;
      s.y = oy + (Math.random() - 0.5) * 0.2;
      s.z = oz + (Math.random() - 0.5) * 0.2;
      s.vx = Math.sin(phi) * Math.cos(theta) * mag;
      s.vy = Math.cos(phi) * mag + 2.4;
      s.vz = Math.sin(phi) * Math.sin(theta) * mag * 0.65;
      s.gravity = 5.6 + Math.random() * 2.5;
      s.drag = 1.6 + Math.random() * 0.8;

      _color.setHex(palette[i % palette.length]);
      s.r = _color.r;
      s.g = _color.g;
      s.b = _color.b;
    }
  }

  private spawnRing(
    x: number,
    y: number,
    colorHex: string,
    maxScale: number,
    maxLife: number,
    horizontal = true
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = horizontal ? Math.PI / 2 : 0;
    mesh.position.set(x, y, 0);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: 0, maxLife, maxScale });
  }

  private buildPalette(accentHex: string, primaryHex: string): number[] {
    _accent.set(accentHex);
    _primary.set(primaryHex);
    return [
      _accent.getHex(),
      _primary.getHex(),
      0xfacc15, // gold
      0xfb923c, // saffron orange
      0x10b981, // emerald
      0x38bdf8, // sky cyan
      0xec4899, // hot pink
      0xffffff, // sparkle white
    ];
  }

  public update(dt: number): void {
    const clamped = Math.min(dt, 0.05);

    // Periodic celebratory fireworks & confetti shower while on Victory Screen
    if (this.isMatchVictoryActive) {
      this.matchBurstTimer -= clamped;
      if (this.matchBurstTimer <= 0) {
        this.matchBurstTimer = 1.05;
        const offsetX = (Math.random() - 0.5) * 6.5;
        const burstY = 2.4 + Math.random() * 2.1;
        this.spawnRadialBurst(
          this.matchWinnerPos.x + offsetX,
          burstY,
          (Math.random() - 0.5) * 1.4,
          this.matchAccentHex,
          this.matchPrimaryHex,
          44,
          7.2
        );
        this.spawnOverheadConfetti(
          this.matchWinnerPos.x,
          this.matchAccentHex,
          this.matchPrimaryHex,
          26,
          4.2
        );
      }
    }

    // Update Confetti InstancedMesh
    if (this.confettiMesh.visible) {
      let anyConfettiActive = false;
      for (let i = 0; i < MAX_CONFETTI; i++) {
        const p = this.confettiPool[i];
        if (!p.active) continue;
        anyConfettiActive = true;

        p.life += clamped;
        if (p.life >= p.maxLife) {
          p.active = false;
          _dummy.position.set(0, -20, 0);
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          this.confettiMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }

        if (!p.settled) {
          p.vy -= 8.4 * clamped;
          // Terminal fall velocity + flutter drag
          const dragFactor = Math.exp(-2.1 * clamped);
          p.vx *= dragFactor;
          p.vz *= dragFactor;
          if (p.vy < -2.35) {
            p.vy = THREE.MathUtils.lerp(p.vy, -2.1, Math.min(1, clamped * 6));
          }

          p.flutterPhase += clamped * p.flutterFreq;
          const swayX = Math.cos(p.flutterPhase) * 1.15 * clamped;
          const swayZ = Math.sin(p.flutterPhase * 0.85) * 0.75 * clamped;

          p.x += p.vx * clamped + swayX;
          p.y += p.vy * clamped;
          p.z += p.vz * clamped + swayZ;

          p.rx += p.vrx * clamped;
          p.ry += p.vry * clamped;
          p.rz += p.vrz * clamped;

          if (p.y <= 0.04) {
            p.y = 0.04;
            p.settled = true;
            p.rx = Math.PI / 2;
            p.rz = Math.random() * Math.PI * 2;
          }
        }

        const fadeRatio = p.life > p.maxLife * 0.75
          ? Math.max(0, 1 - (p.life - p.maxLife * 0.75) / (p.maxLife * 0.25))
          : 1;

        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.rx, p.ry, p.rz);
        _dummy.scale.setScalar(p.scale * fadeRatio);
        _dummy.updateMatrix();
        this.confettiMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.confettiMesh.instanceMatrix.needsUpdate = true;
      if (!anyConfettiActive) {
        this.confettiMesh.visible = false;
      }
    }

    // Update Radial Particle Burst (Points)
    if (this.burstPoints.visible) {
      let anyBurstActive = false;
      for (let i = 0; i < MAX_BURST; i++) {
        const s = this.burstPool[i];
        const i3 = i * 3;
        if (!s.active) {
          this.burstPositions[i3 + 1] = -20;
          continue;
        }
        anyBurstActive = true;
        s.life += clamped;
        if (s.life >= s.maxLife) {
          s.active = false;
          this.burstPositions[i3 + 1] = -20;
          this.burstColors[i3] = 0;
          this.burstColors[i3 + 1] = 0;
          this.burstColors[i3 + 2] = 0;
          continue;
        }

        const drag = Math.exp(-s.drag * clamped);
        s.vx *= drag;
        s.vz *= drag;
        s.vy = s.vy * drag - s.gravity * clamped;

        s.x += s.vx * clamped;
        s.y += s.vy * clamped;
        s.z += s.vz * clamped;

        if (s.y < 0.05) {
          s.y = 0.05;
          s.vy = Math.abs(s.vy) * 0.35;
        }

        const fade = Math.max(0, 1 - s.life / s.maxLife);
        const twinkle = 0.75 + 0.25 * Math.sin(s.life * 26 + i);
        const lum = fade * fade * twinkle;

        this.burstPositions[i3] = s.x;
        this.burstPositions[i3 + 1] = s.y;
        this.burstPositions[i3 + 2] = s.z;
        this.burstColors[i3] = s.r * lum;
        this.burstColors[i3 + 1] = s.g * lum;
        this.burstColors[i3 + 2] = s.b * lum;
      }

      (this.burstGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.burstGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      if (!anyBurstActive) {
        this.burstPoints.visible = false;
      }
    }

    // Update Expanding Shockwave Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += clamped;
      const t = Math.min(1, r.life / r.maxLife);
      const eased = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(0.6 + eased * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.92 * (1 - t));
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
      }
    }
  }

  public clear(): void {
    this.isMatchVictoryActive = false;
    this.matchBurstTimer = 0;

    for (let i = 0; i < MAX_CONFETTI; i++) {
      this.confettiPool[i].active = false;
      _dummy.position.set(0, -20, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.confettiMesh.instanceMatrix.needsUpdate = true;
    this.confettiMesh.visible = false;

    for (let i = 0; i < MAX_BURST; i++) {
      this.burstPool[i].active = false;
      this.burstPositions[i * 3 + 1] = -20;
    }
    (this.burstGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.burstPoints.visible = false;

    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    }
    this.rings = [];
  }

  public dispose(): void {
    this.clear();
    this.scene.remove(this.confettiMesh);
    this.scene.remove(this.burstPoints);
    this.confettiGeo.dispose();
    this.confettiMat.dispose();
    this.burstGeo.dispose();
    this.burstMat.dispose();
    this.burstTex.dispose();
    this.ringGeo.dispose();
  }
}
