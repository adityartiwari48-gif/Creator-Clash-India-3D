import * as THREE from 'three';
import { ArenaId, FighterConfig, FighterId, RealFaceCrop } from '../types/game';
import { getFighterAvatarUrl } from '../utils/facePortrait';
import { EMBEDDED_FIGHTER_PORTRAITS } from '../data/fighterPortraits';
import { getSculptProfile } from './fighterSculpt';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createCroppedFaceTexture(
  crop: RealFaceCrop,
  fallbackSkinHex: string,
  anisotropy = 4,
  onSkinColorSampled?: (hex: string) => void
): THREE.CanvasTexture {
  const outW = 512;
  const outH = 512;
  const [canvas, ctx] = createCanvas(outW, outH);
  ctx.fillStyle = fallbackSkinHex;
  ctx.fillRect(0, 0, outW, outH);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;

  const img = new Image();
  if (crop.imageUrl.startsWith('http')) {
    img.crossOrigin = 'anonymous';
  }
  img.onload = () => {
    const px = Math.max(0, crop.sx * img.width);
    const py = Math.max(0, crop.sy * img.height);
    const pw = Math.max(8, Math.min(img.width - px, crop.size * img.width));
    const ph = Math.max(8, Math.min(img.height - py, crop.size * img.height));

    // Draw cropped portrait onto an offscreen canvas so we can sample real cheek/forehead skin tones
    const [faceCanvas, faceCtx] = createCanvas(outW, outH);
    faceCtx.imageSmoothingEnabled = true;
    faceCtx.imageSmoothingQuality = 'high';
    faceCtx.filter = 'contrast(1.04) saturate(1.04) brightness(1.02)';
    faceCtx.drawImage(img, px, py, pw, ph, 0, 0, outW, outH);
    faceCtx.filter = 'none';

    let sampledHex = fallbackSkinHex;
    try {
      const samplePts: [number, number][] = [
        [0.31, 0.56],
        [0.69, 0.56],
        [0.5, 0.25],
      ];
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;
      for (const [fx, fy] of samplePts) {
        const sx = Math.round(fx * outW);
        const sy = Math.round(fy * outH);
        const data = faceCtx.getImageData(sx - 6, sy - 6, 12, 12).data;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] > 200) {
            rSum += data[i];
            gSum += data[i + 1];
            bSum += data[i + 2];
            count++;
          }
        }
      }
      if (count > 0) {
        const r = Math.round(rSum / count);
        const g = Math.round(gSum / count);
        const b = Math.round(bSum / count);
        sampledHex = `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
        onSkinColorSampled?.(sampledHex);
      }
    } catch {
      // Ignore pixel read failure on tainted canvas
    }

    // Feather outer oval edge of face canvas so jaw/ears/temples blend smoothly into sculpted 3D skin
    faceCtx.globalCompositeOperation = 'destination-in';
    const mask = faceCtx.createRadialGradient(
      outW * 0.5,
      outH * 0.5,
      outW * 0.34,
      outW * 0.5,
      outH * 0.5,
      outW * 0.49
    );
    mask.addColorStop(0, 'rgba(255,255,255,1)');
    mask.addColorStop(0.74, 'rgba(255,255,255,0.92)');
    mask.addColorStop(0.92, 'rgba(255,255,255,0.35)');
    mask.addColorStop(1, 'rgba(255,255,255,0)');
    faceCtx.fillStyle = mask;
    faceCtx.fillRect(0, 0, outW, outH);
    faceCtx.globalCompositeOperation = 'source-over';

    // Fill full texture base with sampled skin hex and composite feathered photo centered
    ctx.fillStyle = sampledHex;
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(faceCanvas, 0, 0, outW, outH);

    tex.needsUpdate = true;
  };
  img.src = crop.imageUrl;

  return tex;
}

export function createFanPosterTexture(
  kind: 'sourav' | 'carry' | 'sourav_cheer' | 'carry_cheer'
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 320);

  if (kind === 'sourav' || kind === 'sourav_cheer') {
    const grad = ctx.createLinearGradient(0, 0, 0, 320);
    grad.addColorStop(0, '#facc15');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 320);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 304);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(16, 20, 224, 50);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(kind === 'sourav' ? 'SOURAV JOSHI' : 'TEAM SOURAV', 128, 54);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(24, 244, 208, 52);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(kind === 'sourav' ? 'VLOG ARMY #1' : 'PIYUSH OP!!', 128, 278);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const img = new Image();
    img.onload = () => {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(42, 82, 172, 152, 16);
      ctx.clip();
      const sx = 0.39 * img.width;
      const sy = 0.075 * img.height;
      const sz = 0.13 * img.width;
      ctx.drawImage(img, sx, sy, sz, sz, 42, 82, 172, 152);
      ctx.restore();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(42, 82, 172, 152, 16);
      ctx.stroke();
      tex.needsUpdate = true;
    };
    img.src = '/assets/aistudio/image_4395cf6f.png';
    return tex;
  }

  // CarryMinati Fan Poster
  const grad = ctx.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, '#dc2626');
  grad.addColorStop(1, '#18181b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 304);

  ctx.fillStyle = '#09090b';
  ctx.fillRect(16, 20, 224, 52);
  ctx.fillStyle = '#f97316';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ROAST SULTAN', 128, 55, 210);

  // Stylized Sunglasses + Flame Emblem
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(128, 156, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#09090b';
  ctx.fillRect(82, 134, 38, 24);
  ctx.fillRect(136, 134, 38, 24);
  ctx.fillRect(120, 142, 16, 6);
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 174, 24, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(kind === 'carry' ? 'YALGAAR KING!' : 'ROAST MODE ON', 128, 272);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const CROWD_CHEER_META: Record<
  FighterId,
  { cheerName: string; sloganA: string; sloganB: string }
> = {
  sourav_joshi: { cheerName: 'VLOG KING', sloganA: 'VLOG ARMY #1!', sloganB: 'PIYUSH OP!!' },
  gamerfleet: { cheerName: 'BEDWARS RAJA', sloganA: 'LOBBY WIPE!', sloganB: 'BEDWARS KING!' },
  scout_sniper: { cheerName: 'HEADSHOT MASTER', sloganA: 'CHICKEN DINNER!', sloganB: 'SCOPE ON OP!' },
  triggered_insaan: { cheerName: 'CRINGE KING', sloganA: 'ROAST KING!', sloganB: 'NO CRINGE!' },
  techno_gamerz: { cheerName: 'SUPERCAR DON', sloganA: 'RESPECT +100!', sloganB: 'SUPERCAR OP!' },
  total_gaming: { cheerName: 'BOOYAH BOSS', sloganA: 'BOOYAH ARMY!', sloganB: 'MASK POWER!' },
  mythpat: { cheerName: 'MIMICRY BABA', sloganA: 'VOICE GOD OP!', sloganB: 'MIMICRY KING!' },
  carryminati: { cheerName: 'ROAST SULTAN', sloganA: 'YALGAAR HO!', sloganB: 'ROAST MODE ON!' },
  dhruv_explainer: { cheerName: 'FACT BHAI', sloganA: 'FACT CHECK!', sloganB: 'LOGIC OP!!' },
  bb_ki_vines: { cheerName: 'TITU MAMA', sloganA: 'PARIVAAR OP!', sloganB: 'SAMEER ENTRY!' },
  ashish_sketch: { cheerName: 'BIJLI RAJA', sloganA: 'BIJLI STRIKE!', sloganB: 'BLOCKBUSTER!' },
  round2_squad: { cheerName: 'R2H SQUAD', sloganA: 'PLOT TWIST!', sloganB: 'PAISA VASOOL!' },
  mortal_clutch: { cheerName: 'MORTAL JI', sloganA: 'CLUTCH GOD!', sloganB: '1v4 NADE OP!' },
  slayy_duo: { cheerName: 'MEME GURU', sloganA: 'TRENDING #1!', sloganB: 'VIRAL MEME!' },
  samay_chess: { cheerName: 'SUPREME LEADER', sloganA: 'CHECKMATE!', sloganB: 'GM MOVES OP!' },
  geeky_tech: { cheerName: '24-HOUR KING', sloganA: 'MYSTERY BOX!', sloganB: '24 HR SURVIVE!' },
};

export function createDynamicFanPosterTexture(
  fighter: FighterConfig,
  variant: 0 | 1
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 320);
  const meta = CROWD_CHEER_META[fighter.id] || {
    cheerName: fighter.name.toUpperCase(),
    sloganA: 'SHOWDOWN OP!',
    sloganB: 'FULL SUPPORT!',
  };

  const grad = ctx.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, variant === 0 ? fighter.primaryColor : fighter.accentColor);
  grad.addColorStop(1, fighter.secondaryColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 304);

  // Top Cheer Nickname Banner
  ctx.fillStyle = '#090d16';
  ctx.fillRect(16, 18, 224, 52);
  ctx.fillStyle = fighter.accentColor;
  ctx.font = meta.cheerName.length > 12 ? 'bold 21px sans-serif' : 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.cheerName, 128, 45, 210);

  // Bottom Slogan Banner
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(20, 246, 216, 52);
  ctx.fillStyle = '#090d16';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(variant === 0 ? meta.sloganA : meta.sloganB, 128, 273);

  // Center Portrait Frame placeholder before image loads
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(42, 82, 172, 152, 16);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const embedded = EMBEDDED_FIGHTER_PORTRAITS[fighter.id];
  const crop = fighter.hudPortrait ?? fighter.realFaceCrop;
  const img = new Image();
  if (!embedded && crop && crop.imageUrl.startsWith('http')) {
    img.crossOrigin = 'anonymous';
  }
  img.onload = () => {
    if (img.naturalWidth <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(42, 82, 172, 152, 16);
    ctx.clip();
    if (!embedded && crop) {
      const sx = (crop.portraitSx ?? crop.sx) * img.width;
      const sy = (crop.portraitSy ?? crop.sy) * img.height;
      const sz = (crop.portraitSize ?? crop.size) * img.width;
      ctx.drawImage(img, sx, sy, sz, sz, 42, 82, 172, 152);
    } else {
      ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 42, 82, 172, 152);
    }
    ctx.restore();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(42, 82, 172, 152, 16);
    ctx.stroke();
    tex.needsUpdate = true;
  };
  img.onerror = () => {
    const fallbackUrl = getFighterAvatarUrl(fighter);
    if (img.src !== fallbackUrl) {
      img.src = fallbackUrl;
    }
  };

  img.src = embedded ?? (crop ? crop.imageUrl : getFighterAvatarUrl(fighter));
  return tex;
}

export function createProceduralNormalMap(
  kind: 'denim' | 'fabric' | 'hair' | 'skin',
  repeatX = 2,
  repeatY = 2
): THREE.DataTexture {
  const size = 128;
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0.5;
      if (kind === 'denim') {
        const twill = Math.sin((x + y) * 0.85) * 0.32 + Math.cos((x - y) * 0.4) * 0.12;
        const drapeFold = Math.sin(x * 0.098 + Math.sin(y * 0.049) * 2.1) * 0.22;
        h += twill * 0.26 + drapeFold;
      } else if (kind === 'fabric') {
        const weave = (Math.sin(x * 1.1) * 0.14 + Math.sin(y * 1.1) * 0.14) * 0.55;
        const clothFold =
          Math.sin(x * 0.147 + y * 0.049) * 0.16 +
          Math.cos(y * 0.098 - x * 0.049) * 0.12;
        h += weave + clothFold;
      } else if (kind === 'hair') {
        h += (Math.sin(x * 0.95) * 0.32 + Math.sin(x * 2.1 + y * 0.08) * 0.18) * 0.55;
      } else {
        // Subtle organic skin pore micro-relief
        const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        h += ((n - Math.floor(n)) - 0.5) * 0.14;
      }
      height[y * size + x] = h;
    }
  }

  const data = new Uint8Array(size * size * 4);
  const strength = kind === 'hair' ? 3.2 : kind === 'denim' ? 2.5 : kind === 'fabric' ? 2.0 : 0.75;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createDenimTexture(
  baseHex: string,
  stitchHex: string,
  anisotropy = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal denim twill weave & subtle faded wash
  for (let i = -256; i < 512; i += 4) {
    ctx.strokeStyle = i % 8 === 0 ? 'rgba(255,255,255,0.075)' : 'rgba(0,0,0,0.075)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }

  const wash = ctx.createRadialGradient(128, 128, 18, 128, 128, 130);
  wash.addColorStop(0, 'rgba(255,255,255,0.12)');
  wash.addColorStop(1, 'rgba(0,0,0,0.1)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 256, 256);

  // Top-stitching detail
  ctx.strokeStyle = stitchHex;
  ctx.globalAlpha = 0.5;
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSouravWhiteTeeTexture(anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle cotton knit grain
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(0, y, 256, 2);
  }

  // Crewneck collar shadow & soft fabric folds
  const foldGrad = ctx.createLinearGradient(0, 0, 256, 0);
  foldGrad.addColorStop(0, 'rgba(15,23,42,0.07)');
  foldGrad.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  foldGrad.addColorStop(1, 'rgba(15,23,42,0.07)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Front chest graphic inspired by the photo's white printed tee (centered on +Z chest)
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(88, 146, 80, 10);
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(128, 92, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 9.5;
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 105);
  ctx.lineTo(123, 132);
  ctx.lineTo(104, 145);
  ctx.moveTo(123, 132);
  ctx.lineTo(147, 145);
  ctx.moveTo(108, 116);
  ctx.lineTo(146, 113);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFabricTexture(
  baseHex: string,
  stripeHex?: string,
  graphicTag?: string,
  anisotropy = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, 0, 2, 256);
  }

  if (stripeHex) {
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, 196, 256, 22);
  }

  if (graphicTag) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(graphicTag, 128, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createDualToneFabricTexture(
  leftHex: string,
  rightHex: string,
  anisotropy = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = leftHex;
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = rightHex;
  ctx.fillRect(128, 0, 128, 256);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(124, 0, 8, 256);

  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCheckeredFabricTexture(
  darkHex: string,
  lightHex: string,
  anisotropy = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const cell = 32;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const isDark = ((x / cell + y / cell) | 0) % 2 === 0;
      ctx.fillStyle = isDark ? darkHex : lightHex;
      ctx.fillRect(x, y, cell, cell);
    }
  }
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-detail anatomical skin & facial contour texture aligned 1:1 with
 * createSculptedHeadGeometry's front-centered equirectangular UV projection
 * (u=0.5 dead center +Z, eyes at x=227/285 y=236, cheeks at x=214/298 y=286).
 */
export function createRealisticFaceTexture(
  fighterId: FighterId,
  skinHex: string,
  hairHex: string,
  anisotropy = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle dermal blood-flow warmth & forehead light falloff
  const forehead = ctx.createRadialGradient(256, 174, 10, 256, 174, 96);
  forehead.addColorStop(0, 'rgba(255, 232, 210, 0.24)');
  forehead.addColorStop(1, 'rgba(255, 232, 210, 0)');
  ctx.fillStyle = forehead;
  ctx.fillRect(140, 80, 232, 185);

  // Subtle cheekbone warmth & under-cheek contour
  [214, 298].forEach((cx) => {
    const blush = ctx.createRadialGradient(cx, 282, 4, cx, 282, 34);
    blush.addColorStop(0, 'rgba(182, 74, 58, 0.14)');
    blush.addColorStop(1, 'rgba(182, 74, 58, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 38, 244, 76, 76);

    const hollow = ctx.createRadialGradient(cx + (cx < 256 ? -12 : 12), 316, 4, cx, 316, 36);
    hollow.addColorStop(0, 'rgba(72, 34, 22, 0.14)');
    hollow.addColorStop(1, 'rgba(72, 34, 22, 0)');
    ctx.fillStyle = hollow;
    ctx.fillRect(cx - 42, 276, 84, 80);
  });

  // Eye socket ambient occlusion aligned to sculpted eye sockets (227, 236) & (285, 236)
  [227, 285].forEach((ex) => {
    const socket = ctx.createRadialGradient(ex, 236, 4, ex, 236, 25);
    socket.addColorStop(0, 'rgba(54, 24, 14, 0.36)');
    socket.addColorStop(0.65, 'rgba(72, 34, 20, 0.14)');
    socket.addColorStop(1, 'rgba(72, 34, 20, 0)');
    ctx.fillStyle = socket;
    ctx.fillRect(ex - 28, 208, 56, 56);
  });

  // Nose bridge highlight & philtrum shadow
  ctx.fillStyle = 'rgba(255, 238, 220, 0.2)';
  ctx.beginPath();
  ctx.ellipse(256, 256, 6, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Micro skin-pore stipple across T-zone & cheeks for photoreal close-up grain
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    const px = 165 + nextRand() * 182;
    const py = 140 + nextRand() * 240;
    const light = nextRand() > 0.5;
    ctx.fillStyle = light ? 'rgba(255,235,215,0.06)' : 'rgba(65,30,18,0.065)';
    ctx.fillRect(px, py, 1.5, 1.5);
  }

  // Character-specific realistic stippled facial hair & jawline shading
  const beardDensity =
    fighterId === 'techno_gamerz' || fighterId === 'geeky_tech'
      ? 0.56
      : fighterId === 'bb_ki_vines' || fighterId === 'carryminati' || fighterId === 'gamerfleet' || fighterId === 'samay_chess'
        ? 0.36
        : fighterId === 'mythpat' || fighterId === 'round2_squad'
          ? 0.2
          : 0;

  if (beardDensity > 0) {
    ctx.fillStyle = hairHex;
    ctx.globalAlpha = beardDensity * 0.42;
    ctx.beginPath();
    ctx.ellipse(256, 368, 82, 62, 0, 0, Math.PI);
    ctx.fill();

    // Realistic razor stubble follicle dots
    const dotCount = Math.round(1400 * beardDensity);
    for (let i = 0; i < dotCount; i++) {
      const ang = nextRand() * Math.PI;
      const rad = Math.sqrt(nextRand());
      const bx = 256 + Math.cos(ang) * 80 * rad;
      const by = 342 + Math.sin(ang) * 76 * rad;
      ctx.globalAlpha = (0.25 + nextRand() * 0.45) * beardDensity;
      ctx.fillRect(bx, by, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  }

  // Natural nasolabial contour lines flanking the 3D mouth
  ctx.strokeStyle = 'rgba(72, 30, 20, 0.22)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(226, 294);
  ctx.quadraticCurveTo(217, 320, 226, 344);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(286, 294);
  ctx.quadraticCurveTo(295, 320, 286, 344);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFabricRoughnessMap(
  kind: 'denim' | 'fabric' | 'leather',
  repeatX = 2,
  repeatY = 2
): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const noise = n - Math.floor(n);
      let r = 0.78;
      if (kind === 'denim') {
        const twill = Math.sin((x + y) * 0.85) * 0.08;
        r = 0.74 + twill + (noise - 0.5) * 0.08;
      } else if (kind === 'leather') {
        const cell = Math.sin(x * 0.45) * Math.cos(y * 0.45) * 0.06;
        r = 0.34 + cell + (noise - 0.5) * 0.1;
      } else {
        const weave = (Math.sin(x * 1.1) + Math.sin(y * 1.1)) * 0.045;
        r = 0.8 + weave + (noise - 0.5) * 0.06;
      }
      const byte = Math.max(0, Math.min(255, Math.round(r * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function drawRangoliMandala(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  palette: [string, string, string, string, string]
): void {
  const [c1, c2, c3, c4, c5] = palette;
  const rings: { r: number; petals: number; color: string; inner: number }[] = [
    { r: radius, petals: 16, color: c1, inner: radius * 0.68 },
    { r: radius * 0.84, petals: 16, color: c2, inner: radius * 0.52 },
    { r: radius * 0.66, petals: 12, color: c3, inner: radius * 0.36 },
    { r: radius * 0.48, petals: 12, color: c4, inner: radius * 0.22 },
  ];

  // Outer glowing gold boundary ring
  ctx.fillStyle = c5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.99, 0, Math.PI * 2);
  ctx.fill();

  for (let ri = 0; ri < rings.length; ri++) {
    const ring = rings[ri];
    ctx.fillStyle = ring.color;
    const step = (Math.PI * 2) / ring.petals;
    const rotOffset = (ri % 2) * (step * 0.5);
    for (let i = 0; i < ring.petals; i++) {
      const a0 = i * step + rotOffset;
      const aMid = a0 + step * 0.5;
      const a1 = a0 + step;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * ring.inner, cy + Math.sin(a0) * ring.inner);
      ctx.quadraticCurveTo(
        cx + Math.cos(a0 + step * 0.25) * ring.r * 0.96,
        cy + Math.sin(a0 + step * 0.25) * ring.r * 0.96,
        cx + Math.cos(aMid) * ring.r,
        cy + Math.sin(aMid) * ring.r
      );
      ctx.quadraticCurveTo(
        cx + Math.cos(a1 - step * 0.25) * ring.r * 0.96,
        cy + Math.sin(a1 - step * 0.25) * ring.r * 0.96,
        cx + Math.cos(a1) * ring.inner,
        cy + Math.sin(a1) * ring.inner
      );
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 250, 235, 0.72)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // Center lotus core
  ctx.fillStyle = c5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.12, 0, Math.PI * 2);
  ctx.fill();
}

export function createArenaGroundTexture(
  arenaId: ArenaId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 1024);

  let seed = arenaId === 'creator_studio' ? 101 : arenaId === 'gaming_expo' ? 202 : 303;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (arenaId === 'creator_studio') {
    // Creator Studio Live: Sleek glossy espresso-obsidian broadcast deck with Gold & Crimson rings and Play-Button medallion
    ctx.fillStyle = '#181115';
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle brushed dark studio floor panels
    const tileSize = 128;
    for (let ty = 0; ty < 1024; ty += tileSize) {
      for (let tx = 0; tx < 1024; tx += tileSize) {
        const isAlt = ((tx / tileSize + ty / tileSize) | 0) % 2 === 0;
        const delta = Math.round((rand() - 0.5) * 6);
        ctx.fillStyle = isAlt
          ? `rgb(${31 + delta}, ${21 + delta}, ${26 + delta})`
          : `rgb(${22 + delta}, ${15 + delta}, ${19 + delta})`;
        ctx.fillRect(tx + 3, ty + 3, tileSize - 6, tileSize - 6);
      }
    }

    // Crisp recessed warm gold floor grid seams
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.lineWidth = 3;
    for (let pos = 0; pos <= 1024; pos += tileSize) {
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(1024, pos);
      ctx.stroke();
    }

    // Warm dual spotlight floor pools (gold left, crimson right)
    const leftPool = ctx.createRadialGradient(256, 512, 24, 256, 512, 340);
    leftPool.addColorStop(0, 'rgba(250, 204, 21, 0.28)');
    leftPool.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = leftPool;
    ctx.fillRect(0, 0, 1024, 1024);

    const rightPool = ctx.createRadialGradient(768, 512, 24, 768, 512, 340);
    rightPool.addColorStop(0, 'rgba(239, 68, 68, 0.28)');
    rightPool.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = rightPool;
    ctx.fillRect(0, 0, 1024, 1024);

    // Center Broadcast Medallion: Concentric Gold & Crimson rings + Play-Button emblem
    const cx = 512;
    const cy = 512;
    const centerGlow = ctx.createRadialGradient(cx, cy, 30, cx, cy, 295);
    centerGlow.addColorStop(0, 'rgba(239, 68, 68, 0.28)');
    centerGlow.addColorStop(0.55, 'rgba(245, 158, 11, 0.14)');
    centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = centerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, 295, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, 292, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 8;
    ctx.setLineDash([42, 20]);
    ctx.beginPath();
    ctx.arc(cx, cy, 250, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 208, 0, Math.PI * 2);
    ctx.stroke();

    // Rounded Play-Button crest in center stage
    ctx.fillStyle = 'rgba(220, 38, 38, 0.78)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(cx - 122, cy - 86, 244, 172, 38);
    ctx.fill();
    ctx.stroke();

    // Inner crisp white-gold play triangle
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy - 50);
    ctx.lineTo(cx + 58, cy);
    ctx.lineTo(cx - 38, cy + 50);
    ctx.closePath();
    ctx.fill();

    // Stage apron bold gold & crimson framing borders
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 18;
    ctx.strokeRect(18, 18, 988, 988);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 6;
    ctx.strokeRect(42, 42, 940, 940);

    // Side broadcast arrows pointing toward center stage
    [-1, 1].forEach((side) => {
      const baseX = side === -1 ? 105 : 919;
      ctx.strokeStyle = side === -1 ? '#facc15' : '#ef4444';
      ctx.lineWidth = 12;
      for (let k = 0; k < 2; k++) {
        const ox = baseX + side * (k * 42);
        ctx.beginPath();
        ctx.moveTo(ox, 442);
        ctx.lineTo(ox - side * 42, 512);
        ctx.lineTo(ox, 582);
        ctx.stroke();
      }
    });
  } else if (arenaId === 'gaming_expo') {
    // Bright daylight esports stadium stone checkerboard with vivid cyan/magenta/gold rings
    ctx.fillStyle = '#dbe7f3';
    ctx.fillRect(0, 0, 1024, 1024);

    const tileSize = 128;
    for (let ty = 0; ty < 1024; ty += tileSize) {
      for (let tx = 0; tx < 1024; tx += tileSize) {
        const isLight = ((tx / tileSize + ty / tileSize) | 0) % 2 === 0;
        const delta = Math.round((rand() - 0.5) * 8);
        ctx.fillStyle = isLight
          ? `rgb(${236 + delta}, ${242 + delta}, ${249 + delta})`
          : `rgb(${198 + delta}, ${212 + delta}, ${228 + delta})`;
        ctx.fillRect(tx + 2, ty + 2, tileSize - 4, tileSize - 4);
      }
    }

    drawRangoliMandala(ctx, 512, 512, 295, [
      '#0284c7',
      '#7c3aed',
      '#06b6d4',
      '#ec4899',
      '#f59e0b',
    ]);

    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 16;
    ctx.strokeRect(24, 24, 976, 976);
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 5;
    ctx.strokeRect(44, 44, 936, 936);
  } else {
    // Fan Fest Open Stage: Sleek obsidian concert deck with glowing cyan & magenta neon festival grid
    ctx.fillStyle = '#0f1324';
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle dark brushed metal panel grid
    const tileSize = 128;
    for (let ty = 0; ty < 1024; ty += tileSize) {
      for (let tx = 0; tx < 1024; tx += tileSize) {
        const isAlt = ((tx / tileSize + ty / tileSize) | 0) % 2 === 0;
        const delta = Math.round((rand() - 0.5) * 6);
        ctx.fillStyle = isAlt
          ? `rgb(${21 + delta}, ${26 + delta}, ${48 + delta})`
          : `rgb(${15 + delta}, ${19 + delta}, ${38 + delta})`;
        ctx.fillRect(tx + 3, ty + 3, tileSize - 6, tileSize - 6);
      }
    }

    // Crisp glowing neon floor seam grid
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
    ctx.lineWidth = 3;
    for (let pos = 0; pos <= 1024; pos += tileSize) {
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(1024, pos);
      ctx.stroke();
    }

    // Subtle ambient floor spotlight pools (cyan left, magenta right)
    const leftPool = ctx.createRadialGradient(256, 512, 20, 256, 512, 330);
    leftPool.addColorStop(0, 'rgba(34, 211, 238, 0.28)');
    leftPool.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = leftPool;
    ctx.fillRect(0, 0, 1024, 1024);

    const rightPool = ctx.createRadialGradient(768, 512, 20, 768, 512, 330);
    rightPool.addColorStop(0, 'rgba(236, 72, 153, 0.26)');
    rightPool.addColorStop(1, 'rgba(236, 72, 153, 0)');
    ctx.fillStyle = rightPool;
    ctx.fillRect(0, 0, 1024, 1024);

    // Neon center starburst arena medallion
    const cx = 512;
    const cy = 512;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 290, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 8;
    ctx.setLineDash([34, 18]);
    ctx.beginPath();
    ctx.arc(cx, cy, 252, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rotating 8-point concert star inside circle
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const rad = i % 2 === 0 ? 225 : 108;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.fill();

    // Inner bright ring
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.stroke();

    // Bold neon stage edge border
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 18;
    ctx.strokeRect(18, 18, 988, 988);
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 6;
    ctx.strokeRect(42, 42, 940, 940);

    // Side chevron arrows pointing into center stage
    [-1, 1].forEach((side) => {
      const baseX = side === -1 ? 105 : 919;
      ctx.strokeStyle = side === -1 ? '#22d3ee' : '#ec4899';
      ctx.lineWidth = 12;
      for (let k = 0; k < 2; k++) {
        const ox = baseX + side * (k * 42);
        ctx.beginPath();
        ctx.moveTo(ox, 442);
        ctx.lineTo(ox - side * 42, 512);
        ctx.lineTo(ox, 582);
        ctx.stroke();
      }
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createArenaRoughnessMap(arenaId: ArenaId): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const grit = (n - Math.floor(n)) - 0.5;
      const seam = x % 32 < 2 || y % 32 < 2;
      const base =
        arenaId === 'mumbai_rooftop'
          ? 0.3
          : arenaId === 'creator_studio'
            ? 0.28
            : arenaId === 'gaming_expo'
              ? 0.44
              : 0.56;
      const r = seam ? 0.78 : base + grit * 0.08;
      const byte = Math.max(18, Math.min(255, Math.round(r * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createArenaNormalMap(arenaId: ArenaId): THREE.DataTexture {
  const size = 256;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const grit = (n - Math.floor(n)) - 0.5;
      const seam = x % 32 === 0 || y % 32 === 0 ? -0.32 : 0;
      const isSleekStage = arenaId === 'mumbai_rooftop' || arenaId === 'creator_studio';
      const amp = isSleekStage ? 0.08 : 0.12;
      height[y * size + x] = 0.5 + grit * amp + seam;
    }
  }
  const data = new Uint8Array(size * size * 4);
  const strength = arenaId === 'mumbai_rooftop' || arenaId === 'creator_studio' ? 1.05 : 1.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const dz = 1.0;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSkyDomeTexture(
  arenaId: ArenaId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);

  if (arenaId === 'creator_studio') {
    // Golden-Hour Luxury Sunset / Awards Studio Dusk (Rich Burgundy -> Crimson -> Amber -> Gold Glow)
    skyGrad.addColorStop(0, '#12060c');
    skyGrad.addColorStop(0.26, '#310d1b');
    skyGrad.addColorStop(0.5, '#6e1427');
    skyGrad.addColorStop(0.68, '#b91c1c');
    skyGrad.addColorStop(0.81, '#ea580c');
    skyGrad.addColorStop(0.91, '#f59e0b');
    skyGrad.addColorStop(0.97, '#fde68a');
    skyGrad.addColorStop(1, '#261419');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Radiant golden studio sunset halo directly behind the arena arch
    const sunGlow = ctx.createRadialGradient(512, 375, 24, 512, 375, 390);
    sunGlow.addColorStop(0, 'rgba(255, 251, 235, 0.72)');
    sunGlow.addColorStop(0.32, 'rgba(251, 191, 36, 0.45)');
    sunGlow.addColorStop(0.68, 'rgba(220, 38, 38, 0.2)');
    sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(100, 30, 824, 482);

    // Soft warm-gold bokeh sparks across the upper studio dusk sky
    let sparkSeed = 4077;
    const sparkRand = () => {
      sparkSeed = (sparkSeed * 16807) % 2147483647;
      return (sparkSeed - 1) / 2147483646;
    };
    for (let i = 0; i < 120; i++) {
      const sx = sparkRand() * 1024;
      const sy = sparkRand() * 250;
      const r = 0.8 + sparkRand() * 1.9;
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(254, 240, 138, ${(0.28 + sparkRand() * 0.55).toFixed(2)})`
          : `rgba(255, 255, 255, ${(0.22 + sparkRand() * 0.48).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sleek warm sunset cloud bands framing the upper dome
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
    [
      [190, 220, 125, 20],
      [270, 212, 84, 15],
      [810, 205, 130, 22],
      [740, 218, 76, 14],
    ].forEach(([cx, cy, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (arenaId === 'gaming_expo') {
    // Bright afternoon sunlit blue stadium sky
    skyGrad.addColorStop(0, '#2563eb');
    skyGrad.addColorStop(0.45, '#60a5fa');
    skyGrad.addColorStop(0.72, '#bae6fd');
    skyGrad.addColorStop(1, '#fde68a');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 1024, 512);

    const sunGlow = ctx.createRadialGradient(512, 240, 20, 512, 240, 290);
    sunGlow.addColorStop(0, 'rgba(255, 251, 235, 0.75)');
    sunGlow.addColorStop(1, 'rgba(255, 251, 235, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(180, 0, 664, 420);
  } else {
    // Fan Fest Open Stage: Electric Mumbai twilight-night sky with stars & magenta-cyan horizon glow
    skyGrad.addColorStop(0, '#050616');
    skyGrad.addColorStop(0.28, '#130c36');
    skyGrad.addColorStop(0.54, '#2d1466');
    skyGrad.addColorStop(0.72, '#86198f');
    skyGrad.addColorStop(0.84, '#db2777');
    skyGrad.addColorStop(0.95, '#fb7185');
    skyGrad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle crisp starfield across the upper sky
    let starSeed = 9091;
    const starRand = () => {
      starSeed = (starSeed * 16807) % 2147483647;
      return (starSeed - 1) / 2147483646;
    };
    for (let i = 0; i < 160; i++) {
      const sx = starRand() * 1024;
      const sy = starRand() * 265;
      const r = 0.7 + starRand() * 1.4;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.35 + starRand() * 0.65).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dual festival horizon aura (cyan left, magenta right)
    const cyanGlow = ctx.createRadialGradient(280, 355, 20, 280, 355, 320);
    cyanGlow.addColorStop(0, 'rgba(34, 211, 238, 0.38)');
    cyanGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = cyanGlow;
    ctx.fillRect(0, 80, 720, 420);

    const pinkGlow = ctx.createRadialGradient(744, 355, 20, 744, 355, 320);
    pinkGlow.addColorStop(0, 'rgba(244, 63, 94, 0.34)');
    pinkGlow.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = pinkGlow;
    ctx.fillRect(300, 80, 724, 420);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createCreatorStudioScreenTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 384);

  // Luxury dark crimson -> obsidian -> warm amber broadcast studio backdrop
  const bg = ctx.createRadialGradient(512, 192, 40, 512, 192, 580);
  bg.addColorStop(0, '#991b1b');
  bg.addColorStop(0.45, '#450a0a');
  bg.addColorStop(0.78, '#1a0b0e');
  bg.addColorStop(1, '#0d0709');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);

  // Golden radial studio stage rays bursting from center
  ctx.save();
  ctx.translate(512, 192);
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.12)' : 'rgba(239, 68, 68, 0.08)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-34, -520);
    ctx.lineTo(34, -520);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Giant translucent center Play-Button crest behind the headline
  ctx.save();
  ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.38)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(352, 76, 320, 224, 48);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Symmetrical Gold & Crimson studio audio equalizer bars on both wings
  const barColors = ['#facc15', '#f59e0b', '#fb923c', '#ef4444', '#fde047'];
  for (let i = 0; i < 11; i++) {
    const h = 44 + Math.round(Math.abs(Math.sin(i * 0.85 + 0.6)) * 175);
    ctx.fillStyle = barColors[i % barColors.length];
    ctx.globalAlpha = 0.82;
    ctx.fillRect(30 + i * 19, 354 - h, 12, h);
    ctx.fillRect(1024 - 42 - i * 19, 354 - h, 12, h);
  }
  ctx.globalAlpha = 1;

  // Double gold & crimson broadcast frame border
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 364);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, 980, 340);

  // Top-left "LIVE" crimson broadcast indicator badge
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.roundRect(42, 36, 134, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(68, 56, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ON AIR', 84, 57);

  // Top-right "GOLD ARENA" badge
  ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(822, 36, 160, 40, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIVE AWARDS', 902, 57);

  // Main Headline
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#fffbeb';
  ctx.font = 'italic 900 94px sans-serif';
  ctx.fillText('CREATOR STUDIO', 512, 174);

  ctx.shadowColor = '#dc2626';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText('GOLD & CRIMSON BROADCAST ARENA', 512, 266);
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createFanFestScreenTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 384);
  const bg = ctx.createLinearGradient(0, 0, 1024, 384);
  bg.addColorStop(0, '#0a0826');
  bg.addColorStop(0.3, '#2e1065');
  bg.addColorStop(0.5, '#701a75');
  bg.addColorStop(0.7, '#1e1b4b');
  bg.addColorStop(1, '#082f49');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);

  // Diagonal concert light stripes
  ctx.save();
  ctx.globalAlpha = 0.22;
  for (let x = -200; x < 1200; x += 96) {
    ctx.fillStyle = x % 192 === 0 ? '#22d3ee' : '#ec4899';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 36, 0);
    ctx.lineTo(x - 104, 384);
    ctx.lineTo(x - 140, 384);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Left & Right glowing audio equalizer bars
  const barColors = ['#22d3ee', '#38bdf8', '#a855f7', '#ec4899', '#facc15'];
  for (let i = 0; i < 12; i++) {
    const h = 48 + Math.round(Math.abs(Math.sin(i * 0.9 + 0.4)) * 185);
    ctx.fillStyle = barColors[i % barColors.length];
    ctx.globalAlpha = 0.78;
    ctx.fillRect(28 + i * 18, 356 - h, 12, h);
    ctx.fillRect(1024 - 40 - i * 18, 356 - h, 12, h);
  }
  ctx.globalAlpha = 1;

  // Neon frame border
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 364);
  ctx.strokeStyle = '#ec4899';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, 980, 340);

  // Main Headline
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ec4899';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 112px sans-serif';
  ctx.fillText('FAN FEST LIVE', 512, 168);

  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('MUMBAI ROOFTOP ARENA', 512, 266);
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createSkyscraperFacadeTexture(
  seedOffset = 0,
  isWarmGold = false
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 256);
  ctx.fillStyle = isWarmGold ? '#170f12' : '#0d1024';
  ctx.fillRect(0, 0, 128, 256);

  let s = 3137 + seedOffset * 911;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const winPalette = isWarmGold
    ? ['#fde68a', '#facc15', '#fb923c', '#fca5a5', '#fffbeb', '#f59e0b']
    : ['#fef08a', '#bae6fd', '#f9a8d4', '#67e8f9', '#fde68a', '#ffffff'];
  for (let y = 12; y < 248; y += 16) {
    for (let x = 10; x < 118; x += 16) {
      if (rnd() > (isWarmGold ? 0.45 : 0.42)) {
        ctx.fillStyle = winPalette[Math.floor(rnd() * winPalette.length)];
        ctx.globalAlpha = 0.32 + rnd() * 0.56;
        ctx.fillRect(x, y, isWarmGold ? 11 : 9, isWarmGold ? 7 : 9);
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createMemeTexture(label: string, bgHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export const FIGHTER_FACE_SPRITE_PATHS: Record<FighterId, string> = {
  sourav_joshi: '/faces/joshu.png',
  gamerfleet: '/faces/fleetu.png',
  scout_sniper: '/faces/scoutu.png',
  triggered_insaan: '/faces/trigu.png',
  techno_gamerz: '/faces/ujjwal.png',
  total_gaming: '/faces/ajju.png',
  mythpat: '/faces/mythu.png',
  carryminati: '/faces/carry.png',
  dhruv_explainer: '/faces/dhruvu.png',
  bb_ki_vines: '/faces/bhuvanu.png',
  ashish_sketch: '/faces/ashu.png',
  round2_squad: '/faces/r2h.png',
  mortal_clutch: '/faces/mortal.png',
  slayy_duo: '/faces/binod.png',
  samay_chess: '/faces/samayu.png',
  geeky_tech: '/faces/fukru.png',
};

function drawCaricatureFaceCutout(
  ctx: CanvasRenderingContext2D,
  fighter: FighterConfig,
  size: number,
  skinHexOverride?: string
): void {
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  const s = size / 256;
  ctx.scale(s, s);

  const profile = getSculptProfile(fighter.id);
  const id = fighter.id;
  const skin = skinHexOverride || fighter.skinColor;
  const headW = 66 * profile.faceWidth;
  const headH = 82 * profile.faceHeight;
  const cx = 128;
  const cy = 136;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;

  // Back hair layer for fuller hairstyles
  if (
    id === 'mythpat' ||
    id === 'samay_chess' ||
    id === 'triggered_insaan' ||
    id === 'ashish_sketch' ||
    id === 'slayy_duo'
  ) {
    ctx.fillStyle = fighter.hairColor;
    ctx.beginPath();
    ctx.arc(cx, cy - 14, headW + 16, Math.PI * 0.88, Math.PI * 2.12);
    ctx.fill();
  }

  // Ears
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  [-1, 1].forEach((side) => {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(cx + side * (headW + 4), cy + 6, 12, 20, side * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Head contour
  const jawScale = 0.76 + profile.jawSquareness * 0.2;
  ctx.fillStyle = skin;
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx - headW, cy - 16);
  ctx.bezierCurveTo(cx - headW, cy - headH, cx + headW, cy - headH, cx + headW, cy - 16);
  ctx.bezierCurveTo(
    cx + headW * jawScale,
    cy + headH * 0.72,
    cx + headW * 0.45,
    cy + headH,
    cx,
    cy + headH
  );
  ctx.bezierCurveTo(
    cx - headW * 0.45,
    cy + headH,
    cx - headW * jawScale,
    cy + headH * 0.72,
    cx - headW,
    cy - 16
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rosy cheek warmth
  [-1, 1].forEach((side) => {
    const blush = ctx.createRadialGradient(cx + side * 38, cy + 20, 2, cx + side * 38, cy + 20, 22);
    blush.addColorStop(0, 'rgba(235, 92, 74, 0.32)');
    blush.addColorStop(1, 'rgba(235, 92, 74, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx + side * 38, cy + 20, 22, 0, Math.PI * 2);
    ctx.fill();
  });

  // Beard / stubble
  if (id === 'techno_gamerz' || id === 'geeky_tech' || id === 'bb_ki_vines') {
    ctx.fillStyle = fighter.hairColor;
    ctx.globalAlpha = id === 'bb_ki_vines' ? 0.75 : 0.92;
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.92, cy + 10);
    ctx.quadraticCurveTo(cx - headW * 0.8, cy + headH + 5, cx, cy + headH + 6);
    ctx.quadraticCurveTo(cx + headW * 0.8, cy + headH + 5, cx + headW * 0.92, cy + 10);
    ctx.quadraticCurveTo(cx + headW * 0.52, cy + 32, cx, cy + 30);
    ctx.quadraticCurveTo(cx - headW * 0.52, cy + 32, cx - headW * 0.92, cy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Eyes & eyebrows
  const eyeOffsetX = 25 * profile.faceWidth;
  const eyeY = cy - 6;
  const eyeScale = profile.eyeScale;
  [-1, 1].forEach((side) => {
    const ex = cx + side * eyeOffsetX;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 12.5 * eyeScale, 9.6 * eyeScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = profile.irisColor;
    ctx.beginPath();
    ctx.arc(ex + side * 0.8, eyeY + 0.5, 6.8 * eyeScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(ex + side * 0.8, eyeY + 0.5, 3.6 * eyeScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2, eyeY - 2.4, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(ex, eyeY - 17);
    ctx.rotate(-side * profile.browAngle * 0.75);
    ctx.strokeStyle = fighter.hairColor;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-13, 1);
    ctx.quadraticCurveTo(0, -4, 13, 1);
    ctx.stroke();
    ctx.restore();
  });

  // Nose
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.moveTo(cx, eyeY + 4);
  ctx.quadraticCurveTo(cx + 8, eyeY + 22, cx, eyeY + 28);
  ctx.quadraticCurveTo(cx - 7, eyeY + 26, cx - 5, eyeY + 21);
  ctx.fill();

  // Mouth / Mask
  const mouthY = cy + 40;
  if (id === 'total_gaming') {
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.94, cy + 10);
    ctx.quadraticCurveTo(cx, cy + 24, cx + headW * 0.94, cy + 10);
    ctx.quadraticCurveTo(cx + headW * 0.78, cy + headH + 4, cx, cy + headH + 6);
    ctx.quadraticCurveTo(cx - headW * 0.78, cy + headH + 4, cx - headW * 0.94, cy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 24, mouthY + 4);
    ctx.lineTo(cx, mouthY - 6);
    ctx.lineTo(cx + 24, mouthY + 4);
    ctx.stroke();
  } else if (profile.openGrin) {
    const mw = 25 * profile.mouthWidth;
    ctx.fillStyle = '#450a0a';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx - mw, mouthY - 4);
    ctx.quadraticCurveTo(cx, mouthY + 3, cx + mw, mouthY - 4);
    ctx.quadraticCurveTo(cx + mw * 0.7, mouthY + 20, cx, mouthY + 20);
    ctx.quadraticCurveTo(cx - mw * 0.7, mouthY + 20, cx - mw, mouthY - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - mw * 0.85, mouthY - 2);
    ctx.quadraticCurveTo(cx, mouthY + 2, cx + mw * 0.85, mouthY - 2);
    ctx.lineTo(cx + mw * 0.72, mouthY + 7);
    ctx.lineTo(cx - mw * 0.72, mouthY + 7);
    ctx.closePath();
    ctx.fill();
  } else {
    const mw = 20 * profile.mouthWidth;
    ctx.strokeStyle = '#3f1215';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - mw, mouthY);
    ctx.quadraticCurveTo(cx, mouthY + 5 + profile.mouthSmile * 8, cx + mw, mouthY - 2);
    ctx.stroke();
  }

  // Eyewear
  if (id === 'sourav_joshi' || id === 'triggered_insaan' || id === 'geeky_tech') {
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 4.5;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.22)';
    [-1, 1].forEach((side) => {
      const gx = cx + side * eyeOffsetX;
      ctx.beginPath();
      ctx.roundRect(gx - 19, eyeY - 14, 38, 27, 7);
      ctx.fill();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(cx - eyeOffsetX + 19, eyeY - 3);
    ctx.lineTo(cx + eyeOffsetX - 19, eyeY - 3);
    ctx.stroke();
  } else if (id === 'carryminati' || id === 'techno_gamerz') {
    const rim = id === 'techno_gamerz' ? '#facc15' : '#f97316';
    [-1, 1].forEach((side) => {
      const gx = cx + side * eyeOffsetX;
      ctx.fillStyle = 'rgba(9, 9, 11, 0.94)';
      ctx.strokeStyle = rim;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(gx - 21, eyeY - 14, 42, 28, 8);
      ctx.fill();
      ctx.stroke();
    });
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - eyeOffsetX + 21, eyeY - 4);
    ctx.lineTo(cx + eyeOffsetX - 21, eyeY - 4);
    ctx.stroke();
  } else if (id === 'scout_sniper') {
    ctx.fillStyle = 'rgba(45, 212, 191, 0.82)';
    ctx.strokeStyle = '#99f6e4';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(cx - 58, eyeY - 14, 116, 28, 10);
    ctx.fill();
    ctx.stroke();
  }

  // Hair / Beanie
  ctx.fillStyle = fighter.hairColor;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 3.5;
  if (id === 'bb_ki_vines') {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(cx, cy - 42, 68, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(cx - 72, cy - 62, 144, 24, 10);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy - 34, headW + 4, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(cx + 28, cy - 52, cx, cy - 46);
    ctx.quadraticCurveTo(cx - 28, cy - 52, cx - (headW + 4), cy - 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Headphones for Gaming Creators
  if (id === 'gamerfleet' || id === 'mythpat') {
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy - 12, headW + 14, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();
    [-1, 1].forEach((side) => {
      ctx.fillStyle = fighter.accentColor;
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cx + side * (headW + 10) - 11, cy - 26, 22, 50, 9);
      ctx.fill();
      ctx.stroke();
    });
  }

  ctx.restore();
}

function knockoutLightBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const total = width * height;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isNearWhite = (idx: number): boolean => {
    const o = idx * 4;
    const a = data[o + 3];
    if (a < 18) return true;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    return r > 225 && g > 225 && b > 225;
  };

  // Flood-fill from outer borders to remove connected white / light-grey square backgrounds
  for (let x = 0; x < width; x++) {
    const top = x;
    const bot = (height - 1) * width + x;
    if (!visited[top] && isNearWhite(top)) {
      visited[top] = 1;
      queue[tail++] = top;
    }
    if (!visited[bot] && isNearWhite(bot)) {
      visited[bot] = 1;
      queue[tail++] = bot;
    }
  }
  for (let y = 1; y < height - 1; y++) {
    const left = y * width;
    const right = y * width + (width - 1);
    if (!visited[left] && isNearWhite(left)) {
      visited[left] = 1;
      queue[tail++] = left;
    }
    if (!visited[right] && isNearWhite(right)) {
      visited[right] = 1;
      queue[tail++] = right;
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    isBg[idx] = 1;
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) {
      const n = idx - 1;
      if (!visited[n] && isNearWhite(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (x + 1 < width) {
      const n = idx + 1;
      if (!visited[n] && isNearWhite(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y > 0) {
      const n = idx - width;
      if (!visited[n] && isNearWhite(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y + 1 < height) {
      const n = idx + width;
      if (!visited[n] && isNearWhite(n)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Also clear any enclosed near-white/light-grey pockets outside the central eyes/mouth oval
  const cx = width * 0.5;
  const cy = height * 0.52;
  const innerRx = width * 0.21;
  const innerRy = height * 0.25;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (isBg[idx]) {
        data[idx * 4 + 3] = 0;
        continue;
      }
      const dx = (x - cx) / innerRx;
      const dy = (y - cy) / innerRy;
      if (dx * dx + dy * dy > 1 && isNearWhite(idx)) {
        isBg[idx] = 1;
        data[idx * 4 + 3] = 0;
      }
    }
  }

  // Smooth anti-aliased edge feathering along cutout boundaries
  const origAlpha = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    origAlpha[i] = data[i * 4 + 3];
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const a = origAlpha[idx];
      if (a === 0) continue;

      let bgNeighbors = 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (ox === 0 && oy === 0) continue;
          if (origAlpha[(y + oy) * width + (x + ox)] === 0) {
            bgNeighbors++;
          }
        }
      }

      if (bgNeighbors > 0) {
        const o = idx * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);
        const isLightFringe = minC > 195 && maxC - minC < 36;
        const edgeFade = isLightFringe
          ? Math.max(0, Math.min(1, (226 - minC) / 36)) * (1 - bgNeighbors * 0.08)
          : 1 - bgNeighbors * 0.06;
        data[o + 3] = Math.round(a * Math.max(0, Math.min(1, edgeFade)));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function drawCroppedPhotoHeadCutout(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  crop: RealFaceCrop,
  size: number,
  _accentHex?: string
): void {
  const [tmp, tctx] = createCanvas(size, size);
  const px = Math.max(0, crop.sx * img.width);
  const py = Math.max(0, crop.sy * img.height);
  const pw = Math.max(8, Math.min(img.width - px, crop.size * img.width));
  const ph = Math.max(8, Math.min(img.height - py, crop.size * img.width));

  const pad = Math.round(size * 0.06);
  const drawSize = size - pad * 2;
  const cx = size * 0.5;
  const cy = size * 0.5;

  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.filter = 'contrast(1.07) saturate(1.08) brightness(1.04)';
  tctx.drawImage(img, px, py, pw, ph, pad, pad, drawSize, drawSize);
  tctx.filter = 'none';

  // Automatic light/white background knockout with smooth anti-aliased edges
  knockoutLightBackground(tctx, size, size);

  // Soft head-shaped edge feather so outer portrait vignette/corners never form a square box
  tctx.globalCompositeOperation = 'destination-in';
  const rx = drawSize * 0.43;
  const ry = drawSize * 0.48;
  const maskGrad = tctx.createRadialGradient(cx, cy - size * 0.01, rx * 0.72, cx, cy, ry * 1.01);
  maskGrad.addColorStop(0, 'rgba(255,255,255,1)');
  maskGrad.addColorStop(0.8, 'rgba(255,255,255,0.97)');
  maskGrad.addColorStop(0.94, 'rgba(255,255,255,0.42)');
  maskGrad.addColorStop(1, 'rgba(255,255,255,0)');

  tctx.save();
  tctx.beginPath();
  tctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  tctx.clip();
  tctx.fillStyle = maskGrad;
  tctx.fillRect(0, 0, size, size);
  tctx.restore();
  tctx.globalCompositeOperation = 'source-over';

  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(tmp, 0, 0, size, size);
}

export function createSuperHeadGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const cx = 128;
  const cy = 128;

  const glow = ctx.createRadialGradient(cx, cy, 42, cx, cy, 124);
  glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  glow.addColorStop(0.55, 'rgba(250, 204, 21, 0.85)');
  glow.addColorStop(0.78, 'rgba(245, 158, 11, 0.45)');
  glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Crisp golden halo ring outline
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBillboardFaceTexture(
  fighter: FighterConfig,
  skinTintHex?: string,
  anisotropy = 4
): THREE.CanvasTexture {
  const outSize = 512;
  const [canvas, ctx] = createCanvas(outSize, outSize);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;

  let customFaceLoaded = false;

  const embeddedPortrait = EMBEDDED_FIGHTER_PORTRAITS[fighter.id];

  const loadPhotoFallback = () => {
    const crop = fighter.realFaceCrop ?? fighter.hudPortrait;
    if (!crop) {
      drawCaricatureFaceCutout(ctx, fighter, outSize, skinTintHex);
      tex.needsUpdate = true;
      return;
    }
    const srcUrl = embeddedPortrait ?? crop.imageUrl;
    const effectiveCrop: RealFaceCrop = embeddedPortrait
      ? { imageUrl: embeddedPortrait, sx: 0, sy: 0, size: 1 }
      : crop;
    const fallbackImg = new Image();
    if (srcUrl.startsWith('http')) {
      fallbackImg.crossOrigin = 'anonymous';
    }
    fallbackImg.onload = () => {
      if (customFaceLoaded || fallbackImg.naturalWidth <= 0) return;
      drawCroppedPhotoHeadCutout(ctx, fallbackImg, effectiveCrop, outSize, skinTintHex);
      tex.needsUpdate = true;
    };
    fallbackImg.onerror = () => {
      if (!customFaceLoaded) {
        drawCaricatureFaceCutout(ctx, fighter, outSize, skinTintHex);
        tex.needsUpdate = true;
      }
    };
    fallbackImg.src = srcUrl;
    if (fallbackImg.complete && fallbackImg.naturalWidth > 0) {
      drawCroppedPhotoHeadCutout(ctx, fallbackImg, effectiveCrop, outSize, skinTintHex);
      tex.needsUpdate = true;
    }
  };

  // Load crisp real photo cutout immediately (embedded base64 = 0 HTTP requests, instant display)
  loadPhotoFallback();

  return tex;
}

function sampleCanvasSkinColor(
  ctx: CanvasRenderingContext2D,
  size: number,
  fallbackHex: string
): string {
  try {
    const samplePts: [number, number][] = [
      [0.34, 0.56],
      [0.66, 0.56],
      [0.5, 0.28],
    ];
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;
    for (const [fx, fy] of samplePts) {
      const sx = Math.round(fx * size);
      const sy = Math.round(fy * size);
      const data = ctx.getImageData(sx - 5, sy - 5, 10, 10).data;
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // Ignore transparent pixels, very bright glare, and dark hair/glasses
        if (a > 210 && r > 90 && r + g + b > 240 && !(r > 228 && g > 228 && b > 228)) {
          rSum += r;
          gSum += g;
          bSum += b;
          count++;
        }
      }
    }
    if (count > 12) {
      const r = Math.round(rSum / count);
      const g = Math.round(gSum / count);
      const b = Math.round(bSum / count);
      return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
    }
  } catch {
    // Ignore tainted canvas reads
  }
  return fallbackHex;
}

/**
 * Projects `/faces/<id>.png` (or cropped real portrait fallback) cleanly onto
 * `createSculptedHeadGeometry`'s frontal planar UV map with sampled skin blending
 * so the 3D head turns in true side-profile and matches ears, neck, and hands.
 */
export function createProjected3DHeadTexture(
  fighter: FighterConfig,
  fallbackSkinHex: string,
  anisotropy = 4,
  onSkinColorSampled?: (hex: string) => void
): THREE.CanvasTexture {
  const outSize = 512;
  const [canvas, ctx] = createCanvas(outSize, outSize);

  const paintBaseAndCaricature = () => {
    ctx.fillStyle = fallbackSkinHex;
    ctx.fillRect(0, 0, outSize, outSize);
    const [tmp, tctx] = createCanvas(outSize, outSize);
    drawCaricatureFaceCutout(tctx, fighter, outSize, fallbackSkinHex);
    ctx.drawImage(tmp, 0, 0, outSize, outSize);
  };

  paintBaseAndCaricature();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;

  const finalizeProjectedFace = (srcCanvas: HTMLCanvasElement, srcCtx: CanvasRenderingContext2D) => {
    knockoutLightBackground(srcCtx, outSize, outSize);
    const sampledHex = sampleCanvasSkinColor(srcCtx, outSize, fallbackSkinHex);
    onSkinColorSampled?.(sampledHex);

    // Feather outer perimeter into sampled skin tone so temples/jaw/forehead blend seamlessly on 3D skull
    srcCtx.globalCompositeOperation = 'destination-in';
    const cx = outSize * 0.5;
    const cy = outSize * 0.5;
    const rx = outSize * 0.43;
    const ry = outSize * 0.46;
    const maskGrad = srcCtx.createRadialGradient(cx, cy, rx * 0.58, cx, cy, ry * 0.98);
    maskGrad.addColorStop(0, 'rgba(255,255,255,1)');
    maskGrad.addColorStop(0.7, 'rgba(255,255,255,0.95)');
    maskGrad.addColorStop(0.9, 'rgba(255,255,255,0.38)');
    maskGrad.addColorStop(1, 'rgba(255,255,255,0)');
    srcCtx.save();
    srcCtx.beginPath();
    srcCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    srcCtx.clip();
    srcCtx.fillStyle = maskGrad;
    srcCtx.fillRect(0, 0, outSize, outSize);
    srcCtx.restore();
    srcCtx.globalCompositeOperation = 'source-over';

    ctx.fillStyle = sampledHex;
    ctx.fillRect(0, 0, outSize, outSize);
    ctx.drawImage(srcCanvas, 0, 0, outSize, outSize);
    tex.needsUpdate = true;
  };

  const embeddedPortrait = EMBEDDED_FIGHTER_PORTRAITS[fighter.id];

  const loadPhotoFallback = () => {
    const crop = fighter.realFaceCrop ?? fighter.hudPortrait;
    const srcUrl = embeddedPortrait ?? crop?.imageUrl;
    if (!srcUrl) return;
    const fallbackImg = new Image();
    if (srcUrl.startsWith('http')) {
      fallbackImg.crossOrigin = 'anonymous';
    }
    fallbackImg.onload = () => {
      if (fallbackImg.naturalWidth <= 0) return;
      const [tmp, tctx] = createCanvas(outSize, outSize);
      const pad = Math.round(outSize * 0.04);
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = 'high';
      try {
        tctx.filter = 'contrast(1.06) saturate(1.06) brightness(1.03)';
      } catch {
        // ignore unsupported filter
      }
      if (embeddedPortrait || !crop) {
        tctx.drawImage(fallbackImg, 0, 0, fallbackImg.naturalWidth, fallbackImg.naturalHeight, pad, pad, outSize - pad * 2, outSize - pad * 2);
      } else {
        const px = Math.max(0, crop.sx * fallbackImg.width);
        const py = Math.max(0, crop.sy * fallbackImg.height);
        const pw = Math.max(8, Math.min(fallbackImg.width - px, crop.size * fallbackImg.width));
        const ph = Math.max(8, Math.min(fallbackImg.height - py, crop.size * fallbackImg.width));
        tctx.drawImage(fallbackImg, px, py, pw, ph, pad, pad, outSize - pad * 2, outSize - pad * 2);
      }
      try {
        tctx.filter = 'none';
      } catch {
        // ignore unsupported filter
      }
      finalizeProjectedFace(tmp, tctx);
    };
    fallbackImg.src = srcUrl;
  };

  loadPhotoFallback();

  return tex;
}
