import { useEffect, useState } from 'react';
import { FighterConfig, FighterId } from '../types/game';
import { EMBEDDED_FIGHTER_PORTRAITS } from '../data/fighterPortraits';
import { getSculptProfile } from '../engine/fighterSculpt';

const avatarCache = new Map<FighterId, string>();
const realAvatarCache = new Map<string, string>();

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((num & 0xff) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function renderIllustratedAvatar(fighter: FighterConfig): string {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const profile = getSculptProfile(fighter.id);
  const id = fighter.id;

  // 1. Vibrant Arcade Gradient Backdrop + Speed Rays
  const bg = ctx.createRadialGradient(128, 108, 14, 128, 128, 165);
  bg.addColorStop(0, fighter.accentColor);
  bg.addColorStop(0.52, fighter.primaryColor);
  bg.addColorStop(1, '#090d16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128, 118);
    ctx.lineTo(128 + Math.cos(a - 0.08) * 200, 118 + Math.sin(a - 0.08) * 200);
    ctx.lineTo(128 + Math.cos(a + 0.08) * 200, 118 + Math.sin(a + 0.08) * 200);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Subtle dark vignette at bottom for outfit contrast
  const vig = ctx.createLinearGradient(0, 130, 0, 256);
  vig.addColorStop(0, 'rgba(9,13,22,0)');
  vig.addColorStop(1, 'rgba(9,13,22,0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 130, size, 126);

  // 2. Signature Outfit & Shoulders
  ctx.save();
  ctx.fillStyle = id === 'slayy_duo' ? fighter.primaryColor : fighter.primaryColor;
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(28, 256);
  ctx.quadraticCurveTo(42, 186, 128, 184);
  ctx.quadraticCurveTo(214, 186, 228, 256);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (id === 'slayy_duo') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(128, 180, 128, 80);
    ctx.clip();
    ctx.fillStyle = fighter.secondaryColor;
    ctx.beginPath();
    ctx.moveTo(28, 256);
    ctx.quadraticCurveTo(42, 186, 128, 184);
    ctx.quadraticCurveTo(214, 186, 228, 256);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(125, 185, 6, 71);
  }

  // Outfit-specific collar / jacket / scarf / armor details
  if (id === 'sourav_joshi' || id === 'gamerfleet' || id === 'triggered_insaan') {
    // Hoodie collar & drawstrings
    ctx.fillStyle = shadeHex(fighter.primaryColor, 0.8);
    ctx.beginPath();
    ctx.ellipse(128, 194, 48, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(106, 200);
    ctx.lineTo(104, 240);
    ctx.moveTo(150, 200);
    ctx.lineTo(152, 240);
    ctx.stroke();
  } else if (id === 'techno_gamerz') {
    // Black jacket zipper + thick gold chain
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(125, 195, 6, 61);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 185, 38, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(128, 227, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'scout_sniper') {
    // Tactical vest plates & strap
    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, 74, 196, 108, 60, 12);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = fighter.accentColor;
    ctx.fillRect(108, 212, 40, 12);
  } else if (id === 'carryminati') {
    // Denim jacket lapels & black inner tee
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.moveTo(100, 186);
    ctx.lineTo(156, 186);
    ctx.lineTo(128, 246);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'total_gaming') {
    // Crimson cape collar
    ctx.fillStyle = '#881337';
    ctx.beginPath();
    ctx.moveTo(64, 196);
    ctx.lineTo(128, 180);
    ctx.lineTo(192, 196);
    ctx.lineTo(166, 228);
    ctx.lineTo(90, 228);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'bb_ki_vines') {
    // Mustard knit scarf
    ctx.fillStyle = '#f59e0b';
    drawRoundedRect(ctx, 84, 182, 88, 28, 12);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 90, 198, 26, 56, 8);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'dhruv_explainer' || id === 'geeky_tech') {
    // Crisp shirt collar & button placket
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(100, 186);
    ctx.lineTo(128, 208);
    ctx.lineTo(156, 186);
    ctx.lineTo(148, 222);
    ctx.lineTo(128, 208);
    ctx.lineTo(108, 222);
    ctx.closePath();
    ctx.fill();
    if (id === 'geeky_tech') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(56, 232);
      ctx.lineTo(94, 232);
      ctx.lineTo(108, 218);
      ctx.stroke();
    }
  } else if (id === 'samay_chess') {
    // White chess rook emblem on black tee
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(114, 212, 28, 30);
    ctx.fillRect(108, 204, 10, 10);
    ctx.fillRect(123, 204, 10, 10);
    ctx.fillRect(138, 204, 10, 10);
  }
  ctx.restore();

  // 3. Neck & Ears
  ctx.fillStyle = shadeHex(fighter.skinColor, 0.88);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3.5;
  drawRoundedRect(ctx, 108, 152, 40, 44, 12);
  ctx.fill();
  ctx.stroke();

  const headW = 54 * profile.faceWidth;
  const headH = 66 * profile.faceHeight;
  const headCenterY = 114;

  // Ears
  [-1, 1].forEach((side) => {
    ctx.fillStyle = fighter.skinColor;
    ctx.beginPath();
    ctx.ellipse(128 + side * (headW + 4), headCenterY + 6, 11, 17, side * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = shadeHex(fighter.skinColor, 0.78);
    ctx.beginPath();
    ctx.ellipse(128 + side * (headW + 4), headCenterY + 7, 5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Back hair silhouette behind head for fuller hair styles
  if (id === 'mythpat' || id === 'samay_chess' || id === 'triggered_insaan' || id === 'ashish_sketch' || id === 'slayy_duo') {
    ctx.fillStyle = fighter.hairColor;
    ctx.beginPath();
    ctx.arc(128, headCenterY - 12, headW + 14, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
  }

  // 4. Sculpted Cartoon Head Contour
  const jawScale = 0.76 + profile.jawSquareness * 0.2;
  ctx.save();
  const skinGrad = ctx.createRadialGradient(120, 94, 10, 128, headCenterY, headH + 14);
  skinGrad.addColorStop(0, shadeHex(fighter.skinColor, 1.1));
  skinGrad.addColorStop(0.75, fighter.skinColor);
  skinGrad.addColorStop(1, shadeHex(fighter.skinColor, 0.85));
  ctx.fillStyle = skinGrad;
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128 - headW, headCenterY - 14);
  ctx.bezierCurveTo(
    128 - headW,
    headCenterY - headH,
    128 + headW,
    headCenterY - headH,
    128 + headW,
    headCenterY - 14
  );
  ctx.bezierCurveTo(
    128 + headW * jawScale,
    headCenterY + headH * 0.72,
    128 + headW * 0.45,
    headCenterY + headH,
    128,
    headCenterY + headH
  );
  ctx.bezierCurveTo(
    128 - headW * 0.45,
    headCenterY + headH,
    128 - headW * jawScale,
    headCenterY + headH * 0.72,
    128 - headW,
    headCenterY - 14
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rosy caricatured cheek highlights
  [-1, 1].forEach((side) => {
    const blush = ctx.createRadialGradient(
      128 + side * 31,
      headCenterY + 18,
      2,
      128 + side * 31,
      headCenterY + 18,
      18
    );
    blush.addColorStop(0, 'rgba(235, 92, 74, 0.34)');
    blush.addColorStop(1, 'rgba(235, 92, 74, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(128 + side * 31, headCenterY + 18, 18, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // 5. Beard / Mask (Lower Face)
  if (id === 'techno_gamerz' || id === 'geeky_tech' || id === 'bb_ki_vines') {
    ctx.fillStyle = fighter.hairColor;
    ctx.globalAlpha = id === 'bb_ki_vines' ? 0.72 : 0.92;
    ctx.beginPath();
    ctx.moveTo(128 - headW * 0.92, headCenterY + 8);
    ctx.quadraticCurveTo(128 - headW * 0.8, headCenterY + headH + 5, 128, headCenterY + headH + 6);
    ctx.quadraticCurveTo(128 + headW * 0.8, headCenterY + headH + 5, 128 + headW * 0.92, headCenterY + 8);
    ctx.quadraticCurveTo(128 + headW * 0.52, headCenterY + 28, 128, headCenterY + 26);
    ctx.quadraticCurveTo(128 - headW * 0.52, headCenterY + 28, 128 - headW * 0.92, headCenterY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (id === 'carryminati' || id === 'gamerfleet' || id === 'samay_chess') {
    // Goatee / light stubble
    ctx.fillStyle = fighter.hairColor;
    ctx.globalAlpha = id === 'samay_chess' ? 0.32 : 0.75;
    ctx.beginPath();
    ctx.ellipse(128, headCenterY + headH - 12, 18, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 6. Eyes & Expressive Eyebrows
  const eyeOffsetX = 21 * profile.faceWidth;
  const eyeY = headCenterY - 4;
  const eyeScale = profile.eyeScale;

  [-1, 1].forEach((side) => {
    const ex = 128 + side * eyeOffsetX;
    // Sclera
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 10.5 * eyeScale, 8.2 * eyeScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Iris + Pupil + Specular Gleam
    ctx.fillStyle = profile.irisColor;
    ctx.beginPath();
    ctx.arc(ex + side * 0.8, eyeY + 0.5, 5.8 * eyeScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(ex + side * 0.8, eyeY + 0.5, 3.2 * eyeScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 1.8, eyeY - 2.2, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Eyebrow
    ctx.save();
    ctx.translate(ex, eyeY - 14);
    ctx.rotate(-side * profile.browAngle * 0.75);
    ctx.strokeStyle = fighter.hairColor;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, 1);
    ctx.quadraticCurveTo(0, -3, 11, 1);
    ctx.stroke();
    ctx.restore();
  });

  // 7. Sculpted Cartoon Nose
  ctx.fillStyle = shadeHex(fighter.skinColor, 0.84);
  ctx.strokeStyle = shadeHex(fighter.skinColor, 0.62);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(128, eyeY + 3);
  ctx.quadraticCurveTo(135 * (profile.noseWidth > 1 ? 1.01 : 1), eyeY + 18, 128, eyeY + 23);
  ctx.quadraticCurveTo(121, eyeY + 22, 123, eyeY + 18);
  ctx.fill();
  ctx.stroke();

  // 8. Expressive Mouth (or Tactical Mask for Ajju Mask)
  const mouthY = headCenterY + 34;
  if (id === 'total_gaming') {
    // Sleek dark ninja half-mask + glowing orange chevron
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128 - headW * 0.94, headCenterY + 8);
    ctx.quadraticCurveTo(128, headCenterY + 20, 128 + headW * 0.94, headCenterY + 8);
    ctx.quadraticCurveTo(128 + headW * 0.78, headCenterY + headH + 4, 128, headCenterY + headH + 6);
    ctx.quadraticCurveTo(128 - headW * 0.78, headCenterY + headH + 4, 128 - headW * 0.94, headCenterY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(106, mouthY + 4);
    ctx.lineTo(128, mouthY - 5);
    ctx.lineTo(150, mouthY + 4);
    ctx.stroke();
  } else if (profile.openGrin) {
    const mw = 21 * profile.mouthWidth;
    ctx.fillStyle = '#450a0a';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(128 - mw, mouthY - 4);
    ctx.quadraticCurveTo(128, mouthY + 2, 128 + mw, mouthY - 4);
    ctx.quadraticCurveTo(128 + mw * 0.7, mouthY + 18, 128, mouthY + 18);
    ctx.quadraticCurveTo(128 - mw * 0.7, mouthY + 18, 128 - mw, mouthY - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // White upper teeth
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(128 - mw * 0.85, mouthY - 2);
    ctx.quadraticCurveTo(128, mouthY + 2, 128 + mw * 0.85, mouthY - 2);
    ctx.lineTo(128 + mw * 0.72, mouthY + 6);
    ctx.lineTo(128 - mw * 0.72, mouthY + 6);
    ctx.closePath();
    ctx.fill();
  } else {
    const mw = 17 * profile.mouthWidth;
    ctx.strokeStyle = '#3f1215';
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128 - mw, mouthY);
    ctx.quadraticCurveTo(128, mouthY + 4 + profile.mouthSmile * 8, 128 + mw, mouthY - (profile.mouthSmile < 0.45 ? 3 : 0));
    ctx.stroke();
  }

  // Mustache for bearded fighters
  if (id === 'techno_gamerz' || id === 'geeky_tech' || id === 'bb_ki_vines') {
    ctx.strokeStyle = fighter.hairColor;
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(106, mouthY - 6);
    ctx.quadraticCurveTo(128, mouthY - 14, 150, mouthY - 6);
    ctx.stroke();
  }

  // 9. Eyewear: Glasses, Aviators, Tactical Visor
  if (
    id === 'sourav_joshi' ||
    id === 'triggered_insaan' ||
    id === 'mortal_clutch' ||
    id === 'geeky_tech'
  ) {
    ctx.strokeStyle = id === 'mortal_clutch' ? '#1e293b' : '#09090b';
    ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.22)';
    [-1, 1].forEach((side) => {
      const gx = 128 + side * eyeOffsetX;
      drawRoundedRect(ctx, gx - 16, eyeY - 12, 32, 23, 6);
      ctx.fill();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(128 - eyeOffsetX + 16, eyeY - 3);
    ctx.lineTo(128 + eyeOffsetX - 16, eyeY - 3);
    ctx.stroke();
  } else if (id === 'carryminati' || id === 'techno_gamerz') {
    const rim = id === 'techno_gamerz' ? '#facc15' : '#f97316';
    [-1, 1].forEach((side) => {
      const gx = 128 + side * eyeOffsetX;
      ctx.fillStyle = 'rgba(9, 9, 11, 0.92)';
      ctx.strokeStyle = rim;
      ctx.lineWidth = 3.5;
      drawRoundedRect(ctx, gx - 18, eyeY - 12, 36, 24, 7);
      ctx.fill();
      ctx.stroke();
      // Lens reflection streak
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(gx - 10, eyeY - 6);
      ctx.lineTo(gx - 2, eyeY + 6);
      ctx.stroke();
    });
    ctx.strokeStyle = rim;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(128 - eyeOffsetX + 18, eyeY - 4);
    ctx.lineTo(128 + eyeOffsetX - 18, eyeY - 4);
    ctx.stroke();
  } else if (id === 'scout_sniper') {
    const visorGrad = ctx.createLinearGradient(76, eyeY - 12, 180, eyeY + 12);
    visorGrad.addColorStop(0, 'rgba(45, 212, 191, 0.85)');
    visorGrad.addColorStop(1, 'rgba(15, 118, 110, 0.78)');
    ctx.fillStyle = visorGrad;
    ctx.strokeStyle = '#99f6e4';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, 76, eyeY - 12, 104, 24, 9);
    ctx.fill();
    ctx.stroke();
  }

  // 10. Signature Hairstyles & Headgear
  ctx.fillStyle = fighter.hairColor;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 3;

  if (id === 'sourav_joshi') {
    // Side-parted spiky hair
    ctx.beginPath();
    ctx.moveTo(72, 95);
    ctx.quadraticCurveTo(72, 34, 134, 34);
    ctx.quadraticCurveTo(188, 36, 184, 95);
    ctx.lineTo(170, 74);
    ctx.lineTo(156, 84);
    ctx.lineTo(140, 64);
    ctx.lineTo(122, 82);
    ctx.lineTo(104, 62);
    ctx.lineTo(88, 82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'gamerfleet') {
    // Messy gaming hair + cyan neon headset
    ctx.beginPath();
    ctx.moveTo(74, 92);
    ctx.lineTo(68, 58);
    ctx.lineTo(94, 46);
    ctx.lineTo(116, 32);
    ctx.lineTo(138, 44);
    ctx.lineTo(164, 34);
    ctx.lineTo(188, 60);
    ctx.lineTo(180, 92);
    ctx.quadraticCurveTo(128, 62, 74, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'scout_sniper' || id === 'geeky_tech') {
    // Crisp short crop
    ctx.beginPath();
    ctx.arc(128, 82, 55, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(154, 66, 128, 68);
    ctx.quadraticCurveTo(100, 66, 73, 82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'triggered_insaan') {
    // Wavy locks across forehead
    ctx.beginPath();
    ctx.arc(128, 76, 62, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(160, 86, 144, 68);
    ctx.quadraticCurveTo(126, 92, 108, 68);
    ctx.quadraticCurveTo(88, 88, 66, 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'techno_gamerz') {
    // Tall styled pompadour
    ctx.beginPath();
    ctx.moveTo(76, 92);
    ctx.quadraticCurveTo(72, 26, 134, 24);
    ctx.quadraticCurveTo(192, 28, 180, 92);
    ctx.quadraticCurveTo(148, 56, 76, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'total_gaming') {
    // Sharp spiky anime hair
    ctx.beginPath();
    ctx.moveTo(72, 92);
    ctx.lineTo(62, 52);
    ctx.lineTo(96, 48);
    ctx.lineTo(110, 20);
    ctx.lineTo(132, 42);
    ctx.lineTo(154, 22);
    ctx.lineTo(168, 50);
    ctx.lineTo(194, 54);
    ctx.lineTo(182, 92);
    ctx.quadraticCurveTo(128, 64, 72, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'mythpat' || id === 'samay_chess') {
    // Curly cluster crown
    for (let i = 0; i < 9; i++) {
      const ang = Math.PI + (i / 8) * Math.PI;
      const cx = 128 + Math.cos(ang) * 52;
      const cy = 78 + Math.sin(ang) * 42;
      ctx.beginPath();
      ctx.arc(cx, cy, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(128, 52, 48, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'carryminati') {
    // Tall fiery swept spikes
    ctx.beginPath();
    ctx.moveTo(74, 92);
    ctx.lineTo(80, 44);
    ctx.lineTo(104, 54);
    ctx.lineTo(124, 22);
    ctx.lineTo(144, 50);
    ctx.lineTo(168, 30);
    ctx.lineTo(182, 92);
    ctx.quadraticCurveTo(128, 62, 74, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'dhruv_explainer' || id === 'mortal_clutch') {
    // Neat side-part hair
    ctx.beginPath();
    ctx.moveTo(72, 94);
    ctx.quadraticCurveTo(78, 34, 134, 38);
    ctx.quadraticCurveTo(186, 40, 182, 94);
    ctx.quadraticCurveTo(154, 60, 112, 68);
    ctx.quadraticCurveTo(92, 74, 72, 94);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'bb_ki_vines') {
    // Mustard knitted beanie + peeking bangs
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(128 + i * 16, 76, 11, 14, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(128, 74, 58, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 68, 56, 120, 22, 10);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'ashish_sketch' || id === 'slayy_duo') {
    // Tousled energetic layered locks
    ctx.beginPath();
    ctx.moveTo(68, 94);
    ctx.quadraticCurveTo(70, 32, 128, 32);
    ctx.quadraticCurveTo(186, 32, 188, 94);
    ctx.lineTo(166, 68);
    ctx.lineTo(144, 82);
    ctx.lineTo(124, 62);
    ctx.lineTo(100, 82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'round2_squad') {
    // Crisp high-top fade
    drawRoundedRect(ctx, 80, 30, 96, 52, 10);
    ctx.fill();
    ctx.stroke();
  }

  // Over-Ear Headphones (GamerFleet & Mythpat)
  if (id === 'gamerfleet' || id === 'mythpat') {
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(128, 104, 68, Math.PI * 1.06, Math.PI * 1.94);
    ctx.stroke();

    [-1, 1].forEach((side) => {
      ctx.fillStyle = fighter.accentColor;
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, 128 + side * 66 - 10, 92, 20, 44, 9);
      ctx.fill();
      ctx.stroke();
      if (id === 'gamerfleet') {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(128 + side * 66 - 6, 98, 12, 32);
      }
    });
    if (id === 'gamerfleet') {
      // Boom mic
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(62, 126);
      ctx.quadraticCurveTo(72, 152, 108, 152);
      ctx.stroke();
    }
  }

  // 11. Signature Prop Badge Accent (Bottom-Right Corner)
  ctx.save();
  ctx.translate(212, 212);
  ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
  ctx.strokeStyle = fighter.accentColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = fighter.accentColor;
  ctx.strokeStyle = fighter.accentColor;
  if (id === 'sourav_joshi') {
    // Camera icon
    ctx.fillRect(-11, -7, 22, 14);
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'carryminati' || id === 'triggered_insaan') {
    // Studio mic
    ctx.beginPath();
    ctx.arc(0, -5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-2.5, 2, 5, 11);
  } else if (id === 'techno_gamerz') {
    // Crown/car wheel
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'ashish_sketch') {
    // Clapperboard
    ctx.fillRect(-11, -6, 22, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-11, -10, 22, 4);
  } else if (id === 'samay_chess') {
    // Mini rook
    ctx.fillRect(-7, -6, 14, 15);
    ctx.fillRect(-9, -10, 5, 4);
    ctx.fillRect(-2.5, -10, 5, 4);
    ctx.fillRect(4, -10, 5, 4);
  } else {
    // Signature star/lightning spark
    ctx.beginPath();
    ctx.moveTo(2, -12);
    ctx.lineTo(-7, 1);
    ctx.lineTo(0, 1);
    ctx.lineTo(-3, 12);
    ctx.lineTo(8, -2);
    ctx.lineTo(1, -2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  return canvas.toDataURL('image/png');
}

export function getFighterAvatarUrl(fighter: FighterConfig): string {
  const existing = avatarCache.get(fighter.id);
  if (existing) return existing;
  const url = renderIllustratedAvatar(fighter);
  avatarCache.set(fighter.id, url);
  return url;
}

const portraitInflight = new Map<string, Promise<string>>();

function getPortraitCrop(fighter: FighterConfig) {
  return fighter.hudPortrait ?? fighter.realFaceCrop ?? null;
}

function getPortraitCacheKey(fighter: FighterConfig): string {
  const crop = getPortraitCrop(fighter);
  if (!crop) return '';
  return `${fighter.id}:${crop.imageUrl}:${crop.portraitSx ?? crop.sx}:${crop.portraitSy ?? crop.sy}:${crop.portraitSize ?? crop.size}`;
}

export function loadCroppedFighterPortrait(fighter: FighterConfig): Promise<string> {
  const embedded = EMBEDDED_FIGHTER_PORTRAITS[fighter.id];
  if (embedded) return Promise.resolve(embedded);

  const crop = getPortraitCrop(fighter);
  const cacheKey = getPortraitCacheKey(fighter);
  if (!crop || !cacheKey) {
    return Promise.resolve(getFighterAvatarUrl(fighter));
  }
  const cached = realAvatarCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const existing = portraitInflight.get(cacheKey);
  if (existing) return existing;

  const promise = new Promise<string>((resolve) => {
    const attemptLoad = (attempt: number) => {
      const img = new Image();
      if (crop.imageUrl.startsWith('http')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        try {
          const imgW = img.naturalWidth || img.width;
          const imgH = img.naturalHeight || img.height;
          if (imgW <= 0 || imgH <= 0) {
            resolve(crop.imageUrl);
            return;
          }
          const size = 256;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(crop.imageUrl);
            return;
          }

          const sxFrac = crop.portraitSx ?? crop.sx;
          const syFrac = crop.portraitSy ?? crop.sy;
          const szFrac = crop.portraitSize ?? crop.size;

          const px = Math.max(0, Math.min(imgW - 8, sxFrac * imgW));
          const py = Math.max(0, Math.min(imgH - 8, syFrac * imgH));
          const desiredSide = Math.max(8, szFrac * imgW);
          const squareSide = Math.max(8, Math.min(imgW - px, imgH - py, desiredSide));

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          try {
            ctx.filter = 'contrast(1.06) saturate(1.08) brightness(1.04)';
          } catch {
            // ignore unsupported filter
          }
          ctx.drawImage(img, px, py, squareSide, squareSide, 0, 0, size, size);
          try {
            ctx.filter = 'none';
          } catch {
            // ignore unsupported filter
          }

          const vig = ctx.createLinearGradient(0, 178, 0, size);
          vig.addColorStop(0, 'rgba(9,13,22,0)');
          vig.addColorStop(1, 'rgba(9,13,22,0.42)');
          ctx.fillStyle = vig;
          ctx.fillRect(0, 178, size, 78);

          const dataUrl = canvas.toDataURL('image/png');
          realAvatarCache.set(cacheKey, dataUrl);
          resolve(dataUrl);
        } catch {
          resolve(crop.imageUrl);
        } finally {
          portraitInflight.delete(cacheKey);
        }
      };
      img.onerror = () => {
        if (attempt < 2) {
          window.setTimeout(() => attemptLoad(attempt + 1), 600 * (attempt + 1));
          return;
        }
        portraitInflight.delete(cacheKey);
        resolve(crop.imageUrl);
      };
      img.src = attempt === 0 ? crop.imageUrl : `${crop.imageUrl}${crop.imageUrl.includes('?') ? '&' : '?'}r=${attempt}`;
    };
    attemptLoad(0);
  });

  portraitInflight.set(cacheKey, promise);
  return promise;
}

let portraitPreloadStarted = false;

export function preloadAllFighterPortraits(fighters: FighterConfig[]): void {
  if (portraitPreloadStarted) return;
  portraitPreloadStarted = true;
  const remaining = fighters.filter((f) => !EMBEDDED_FIGHTER_PORTRAITS[f.id]);
  if (remaining.length === 0) return;
  const loadNext = () => {
    const batch = remaining.splice(0, 2);
    if (batch.length === 0) return;
    void Promise.all(batch.map((f) => loadCroppedFighterPortrait(f))).finally(() => {
      if (remaining.length > 0) {
        window.setTimeout(loadNext, 120);
      }
    });
  };
  loadNext();
}

export function useFighterPortraitUrl(fighter: FighterConfig): string {
  const embedded = EMBEDDED_FIGHTER_PORTRAITS[fighter.id];
  const crop = getPortraitCrop(fighter);
  const cacheKey = getPortraitCacheKey(fighter);
  const [url, setUrl] = useState<string>(() => {
    if (embedded) return embedded;
    if (cacheKey) {
      const cached = realAvatarCache.get(cacheKey);
      if (cached) return cached;
      if (crop?.imageUrl) return crop.imageUrl;
    }
    return getFighterAvatarUrl(fighter);
  });

  useEffect(() => {
    if (embedded) {
      setUrl(embedded);
      return;
    }
    if (!crop || !cacheKey) {
      setUrl(getFighterAvatarUrl(fighter));
      return;
    }
    const cached = realAvatarCache.get(cacheKey);
    if (cached) {
      setUrl(cached);
      return;
    }
    setUrl(crop.imageUrl);
    let cancelled = false;
    void loadCroppedFighterPortrait(fighter).then((resolved) => {
      if (!cancelled && resolved) {
        setUrl(resolved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fighter, embedded, crop, cacheKey]);

  return embedded ?? url;
}
