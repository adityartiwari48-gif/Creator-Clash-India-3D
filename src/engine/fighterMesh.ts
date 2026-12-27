import * as THREE from 'three';
import { ActionState, FighterConfig, RealFaceCrop } from '../types/game';
import {
  createCheckeredFabricTexture,
  createDualToneFabricTexture,
  createFabricRoughnessMap,
  createFabricTexture,
  createProceduralNormalMap,
} from './textures';
import {
  ExpressionRefs,
  buildSculptedEar,
  buildSculptedFaceFeatures,
  buildSculptedHand,
  buildSculptedSneaker,
  buildYouTuberHair,
  createAnatomicalTorsoGeometry,
  createStylizedCartoonHeadGeometry,
  getSculptProfile,
  updateFighterExpression,
} from './fighterSculpt';

import {
  AvaturnRigInstance,
  FightingStyle,
  FLEETU_AVATURN_GLB_URL,
  JOSHU_AVATURN_GLB_URL,
  SCOUT_AVATURN_GLB_URL,
  TRIGU_AVATURN_GLB_URL,
  UJJWAL_AVATURN_GLB_URL,
  AJJU_AVATURN_GLB_URL,
  MYTHU_AVATURN_GLB_URL,
  CARRY_AVATURN_GLB_URL,
  BHUVANU_AVATURN_GLB_URL,
  DHRUVU_AVATURN_GLB_URL,
  ASHU_AVATURN_GLB_URL,
  ABHYU_AVATURN_GLB_URL,
  SAMAYU_AVATURN_GLB_URL,
  FUKRU_AVATURN_GLB_URL,
  buildAvaturnRigInstance,
  getFighterFightingStyle,
  preloadAvaturnGlb,
} from './avaturnRig';

export interface FighterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  headMesh: THREE.Mesh;
  headBaseScale: number;
  expressions: ExpressionRefs;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  contactShadow: THREE.Mesh;
  flightThrusterGroup: THREE.Group;
  superAuraGroup: THREE.Group;
  capeMesh?: THREE.Mesh;
  avaturn?: AvaturnRigInstance;
  fightingStyle: FightingStyle;
  loadingRingGroup?: THREE.Group;
  shadowsEnabled?: boolean;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

function createContouredProfile(
  radii: [number, number][],
  segments = 24
): THREE.LatheGeometry {
  const pts = radii.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth continuous limb geometry centered at pivot y = 0 with a
 * hemispherical top dome (+rTop -> 0) and bottom joint dome (-length -> -length - rBot),
 * eliminating segmented ball-joint gaps at shoulders, elbows, hips, and knees.
 */
function createSeamlessLimbGeometry(
  rTop: number,
  rMid: number,
  rBot: number,
  length: number,
  segments = 24
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  // Top hemisphere centered at y = 0
  const capSteps = 5;
  for (let i = 0; i <= capSteps; i++) {
    const a = (i / capSteps) * (Math.PI * 0.5);
    pts.push(new THREE.Vector2(Math.sin(a) * rTop, Math.cos(a) * rTop));
  }
  // Smooth organic muscle/garment contour along shaft
  pts.push(new THREE.Vector2(rTop * 0.96, -length * 0.18));
  pts.push(new THREE.Vector2(rMid, -length * 0.48));
  pts.push(new THREE.Vector2(THREE.MathUtils.lerp(rMid, rBot, 0.55), -length * 0.8));
  // Bottom hemisphere centered at y = -length
  for (let i = 0; i <= capSteps; i++) {
    const a = (i / capSteps) * (Math.PI * 0.5);
    pts.push(new THREE.Vector2(Math.cos(a) * rBot, -length - Math.sin(a) * rBot));
  }
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

function createBeveledPanelGeometry(
  w: number,
  h: number,
  depth: number,
  radius = 0.024
): THREE.ExtrudeGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

export type FighterSkinVariant = boolean | 'diamond' | 'red_diamond' | 'emerald_crown';

export function createFighterRig(
  config: FighterConfig,
  shadowTex: THREE.Texture,
  skinVariant: FighterSkinVariant = false,
  maxAnisotropy = 4,
  _realFaceCrop: RealFaceCrop | undefined = config.realFaceCrop
): FighterRig {
  const isRedDiamond = skinVariant === 'red_diamond';
  const isEmerald = skinVariant === 'emerald_crown';
  const diamondSkin = Boolean(skinVariant);
  const gemTint = isRedDiamond ? '#fda4af' : isEmerald ? '#6ee7b7' : '#bae6fd';
  const gemPrimary = isRedDiamond ? '#fb7185' : isEmerald ? '#34d399' : '#38bdf8';
  const gemBody = isRedDiamond ? '#f43f5e' : isEmerald ? '#10b981' : '#7dd3fc';
  const gemAccent = isRedDiamond ? '#ffe4e6' : isEmerald ? '#d1fae5' : '#e0f2fe';

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const proceduralGroup = new THREE.Group();
  bodyPivot.add(proceduralGroup);

  const profile = getSculptProfile(config.id);

  const isCheckered = config.id === 'samay_chess' && !diamondSkin;
  const isDualTone = config.id === 'slayy_duo' && !diamondSkin;

  const primaryTex = isCheckered
    ? createCheckeredFabricTexture('#18181b', '#f8fafc', maxAnisotropy)
    : isDualTone
      ? createDualToneFabricTexture('#0d9488', '#facc15', maxAnisotropy)
      : createFabricTexture(
          diamondSkin ? gemPrimary : config.primaryColor,
          config.id === 'total_gaming' || config.id === 'mortal_clutch' || config.id === 'round2_squad'
            ? config.accentColor
            : undefined,
          config.id === 'triggered_insaan'
            ? 'LOL!'
            : config.id === 'ashish_sketch'
              ? 'ACTION!'
              : undefined,
          maxAnisotropy
        );

  const secondaryTex = createFabricTexture(
    diamondSkin ? gemAccent : config.secondaryColor,
    undefined,
    undefined,
    maxAnisotropy
  );

  const isLeatherPrimary =
    config.id === 'techno_gamerz' ||
    config.id === 'scout_sniper' ||
    config.id === 'bb_ki_vines';

  const garmentNormalMap = createProceduralNormalMap('fabric', 2, 2);
  const garmentRoughnessMap = createFabricRoughnessMap(
    isLeatherPrimary ? 'leather' : 'fabric',
    2,
    2
  );

  // Clean stylized cartoon skin material (Subway Surfers / Stumble Guys satin finish)
  const skinMat = new THREE.MeshStandardMaterial({
    color: diamondSkin ? gemTint : config.skinColor,
    roughness: diamondSkin ? 0.18 : 0.48,
    metalness: diamondSkin ? 0.55 : 0.02,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: diamondSkin ? gemPrimary : config.hairColor,
    roughness: diamondSkin ? 0.2 : 0.62,
    metalness: diamondSkin ? 0.45 : 0.05,
  });

  const lipMat = new THREE.MeshStandardMaterial({
    color: '#8f3f3c',
    roughness: 0.42,
    metalness: 0.02,
  });

  const earShadowMat = new THREE.MeshStandardMaterial({
    color: '#a3684a',
    roughness: 0.72,
    metalness: 0.02,
  });

  const primaryMat = diamondSkin
    ? new THREE.MeshStandardMaterial({
        map: primaryTex,
        color: gemBody,
        roughness: 0.14,
        metalness: 0.62,
      })
    : new THREE.MeshStandardMaterial({
        map: primaryTex,
        normalMap: garmentNormalMap,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: garmentRoughnessMap,
        roughness: isLeatherPrimary ? 0.46 : 0.72,
        metalness: isLeatherPrimary ? 0.14 : 0.04,
      });

  const secondaryMat = new THREE.MeshStandardMaterial({
    map: secondaryTex,
    normalMap: garmentNormalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughnessMap: garmentRoughnessMap,
    roughness: 0.76,
    metalness: diamondSkin ? 0.55 : 0.04,
  });

  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: diamondSkin ? gemAccent : '#f8fafc',
    roughness: 0.64,
    metalness: 0.04,
  });

  const blackTrimMat = new THREE.MeshStandardMaterial({
    color: diamondSkin ? gemPrimary : '#18181b',
    roughness: 0.66,
    metalness: 0.06,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    emissive: config.accentColor,
    emissiveIntensity: 0.22,
    roughness: 0.26,
    metalness: 0.65,
  });

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [
    skinMat,
    hairMat,
    primaryMat,
    secondaryMat,
    whiteTrimMat,
    blackTrimMat,
  ];

  const torsoWidthScale = profile.bodyWidth;

  // Smooth Continuous Pelvis / Waist bridging trousers & jacket hem
  const pelvisGeo = createContouredProfile([
    [0.09, 0],
    [0.185, 0.075],
    [0.194, 0.18],
    [0.168, 0.275],
    [0.125, 0.295],
  ]);
  const pelvis = new THREE.Mesh(pelvisGeo, secondaryMat);
  pelvis.position.y = 0.84;
  pelvis.scale.set(torsoWidthScale, 1, 0.8);
  proceduralGroup.add(pelvis);

  // Tailored Sculpted Anatomical Torso Group
  const torso = new THREE.Group();
  torso.position.y = 1.07;
  proceduralGroup.add(torso);

  const chest = new THREE.Mesh(
    createAnatomicalTorsoGeometry(torsoWidthScale, 32, 22),
    primaryMat
  );
  torso.add(chest);

  // Smooth garment waist hem / belt overlap so torso flows naturally over trousers
  const waistHem = new THREE.Mesh(
    createContouredProfile([
      [0.162, -0.04],
      [0.172, 0.02],
      [0.162, 0.09],
    ]),
    primaryMat
  );
  waistHem.scale.set(torsoWidthScale * 1.02, 1, 0.8);
  torso.add(waistHem);

  let capeMesh: THREE.Mesh | undefined;

  // Outfit Accents by Fighter
  if (
    config.id === 'sourav_joshi' ||
    config.id === 'gamerfleet' ||
    config.id === 'triggered_insaan' ||
    config.id === 'carryminati' ||
    config.id === 'samay_chess'
  ) {
    const hoodCollarMat =
      config.id === 'gamerfleet' || config.id === 'carryminati'
        ? blackTrimMat
        : config.id === 'triggered_insaan'
          ? whiteTrimMat
          : primaryMat;
    const pocketMat =
      config.id === 'gamerfleet' || config.id === 'carryminati'
        ? blackTrimMat
        : primaryMat;

    const hoodRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.148, 0.056, 12, 22),
      hoodCollarMat
    );
    hoodRing.rotation.x = Math.PI / 2 + 0.24;
    hoodRing.position.set(0, 0.568, -0.048);
    torso.add(hoodRing);

    const kangarooPocket = new THREE.Mesh(
      createBeveledPanelGeometry(0.27, 0.15, 0.036, 0.035),
      pocketMat
    );
    kangarooPocket.position.set(0, 0.14, 0.142);
    torso.add(kangarooPocket);

    [-0.045, 0.045].forEach((dx) => {
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0085, 0.0085, 0.18, 8),
        whiteTrimMat
      );
      cord.position.set(dx, 0.42, 0.162);
      torso.add(cord);
    });
  } else if (config.id === 'scout_sniper') {
    const vestMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.65,
      metalness: 0.25,
    });
    const vestPlate = new THREE.Mesh(
      createBeveledPanelGeometry(0.37, 0.34, 0.29, 0.035),
      vestMat
    );
    vestPlate.position.set(0, 0.34, 0);
    torso.add(vestPlate);

    [-0.1, 0.1].forEach((sx) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.3), vestMat);
      strap.position.set(sx, 0.45, 0);
      torso.add(strap);
    });

    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.025), accentMat);
    badge.position.set(0, 0.38, 0.16);
    torso.add(badge);
  } else if (config.id === 'techno_gamerz') {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.132, 0.095, 18),
      accentMat
    );
    collar.position.set(0, 0.57, 0);
    torso.add(collar);

    const goldMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      metalness: 0.92,
      roughness: 0.18,
    });
    const zipper = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.46, 0.02),
      goldMat
    );
    zipper.position.set(0, 0.3, 0.145);
    torso.add(zipper);

    const goldChain = new THREE.Mesh(
      new THREE.TorusGeometry(0.105, 0.015, 10, 24, Math.PI * 1.25),
      goldMat
    );
    goldChain.position.set(0, 0.5, 0.09);
    goldChain.rotation.set(0.55, 0, Math.PI * 0.88);
    torso.add(goldChain);

    const medallion = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), goldMat);
    medallion.position.set(0, 0.4, 0.16);
    torso.add(medallion);
  } else if (config.id === 'total_gaming') {
    const orangeMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      roughness: 0.45,
      metalness: 0.12,
    });
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.128, 0.038, 10, 20),
      orangeMat
    );
    collar.rotation.x = Math.PI / 2 + 0.18;
    collar.position.set(0, 0.56, -0.02);
    torso.add(collar);

    const chestV = new THREE.Mesh(
      createBeveledPanelGeometry(0.32, 0.12, 0.03, 0.02),
      orangeMat
    );
    chestV.position.set(0, 0.38, 0.145);
    torso.add(chestV);

    const capeGeo = new THREE.BoxGeometry(0.54, 0.96, 0.03);
    capeGeo.translate(0, -0.48, 0);
    capeMesh = new THREE.Mesh(
      capeGeo,
      new THREE.MeshStandardMaterial({
        color: '#ea580c',
        roughness: 0.72,
        side: THREE.DoubleSide,
      })
    );
    capeMesh.position.set(0, 0.54, -0.16);
    capeMesh.rotation.x = 0.16;
    torso.add(capeMesh);
  } else if (config.id === 'bb_ki_vines') {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.132, 0.09, 18),
      blackTrimMat
    );
    collar.position.set(0, 0.565, 0);
    torso.add(collar);

    const zipper = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.46, 0.02),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.75, roughness: 0.25 })
    );
    zipper.position.set(0, 0.3, 0.145);
    torso.add(zipper);
  } else if (config.id === 'ashish_sketch' || config.id === 'geeky_tech') {
    const trimCollarMat = config.id === 'ashish_sketch' ? blackTrimMat : whiteTrimMat;
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.125, 0.032, 10, 20),
      trimCollarMat
    );
    collar.rotation.x = Math.PI / 2 + 0.16;
    collar.position.set(0, 0.565, 0);
    torso.add(collar);

    const varsityHem = new THREE.Mesh(
      createContouredProfile([
        [0.165, -0.04],
        [0.176, 0.015],
        [0.166, 0.06],
      ]),
      trimCollarMat
    );
    varsityHem.scale.set(torsoWidthScale * 1.04, 1, 0.82);
    torso.add(varsityHem);
  } else if (config.id === 'dhruv_explainer') {
    [-1, 1].forEach((side) => {
      const collarWing = new THREE.Mesh(
        createBeveledPanelGeometry(0.075, 0.072, 0.022, 0.01),
        primaryMat
      );
      collarWing.position.set(side * 0.07, 0.555, 0.08);
      collarWing.rotation.set(0.35, side * -0.2, side * -0.45);
      torso.add(collarWing);
    });
    const placket = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.22, 0.02),
      whiteTrimMat
    );
    placket.position.set(0, 0.43, 0.15);
    torso.add(placket);
  } else if (config.id === 'mythpat' || config.id === 'slayy_duo') {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.028, 8, 18),
      config.id === 'mythpat' ? whiteTrimMat : accentMat
    );
    collar.rotation.x = Math.PI / 2 + 0.16;
    collar.position.set(0, 0.56, 0.01);
    torso.add(collar);
  }

  // =========================================================================
  // Stylized 3D Cartoon Head (Subway Surfers / Stumble Guys Style)
  // =========================================================================
  const headBaseScale = profile.headScale * 1.18;
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.72;
  headGroup.scale.setScalar(headBaseScale);
  torso.add(headGroup);

  const neck = new THREE.Mesh(
    createContouredProfile([
      [0.076, 0],
      [0.064, 0.065],
      [0.06, 0.12],
    ]),
    skinMat
  );
  neck.position.set(0, -0.18, -0.01);
  headGroup.add(neck);

  const headGeo = createStylizedCartoonHeadGeometry(profile);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.position.set(0, 0.045, 0);
  headMesh.rotation.set(0, 0, 0);
  headGroup.add(headMesh);

  // Stylized Cartoon Ears
  const leftEar = buildSculptedEar(-1, skinMat, earShadowMat);
  leftEar.position.set(-0.188 * profile.faceWidth, -0.008, -0.008);
  leftEar.scale.setScalar(1.06);
  headMesh.add(leftEar);

  const rightEar = buildSculptedEar(1, skinMat, earShadowMat);
  rightEar.position.set(0.188 * profile.faceWidth, -0.008, -0.008);
  rightEar.scale.setScalar(1.06);
  headMesh.add(rightEar);

  // Bespoke 3D Hair & Headgear per Creator
  const hairGroup = buildYouTuberHair(
    config.id,
    profile,
    hairMat,
    primaryMat,
    accentMat,
    false
  );
  headMesh.add(hairGroup);

  // Expressive Stylized Eyes, Brows, Mouth & Signature Eyewear/Masks
  const expressions = buildSculptedFaceFeatures(
    config.id,
    profile,
    skinMat,
    hairMat,
    lipMat
  );
  headMesh.add(expressions.group);

  // =========================================================================
  // Smooth Continuous Anatomical Arms & Hands
  // =========================================================================
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (0.245 * torsoWidthScale), 0.475, 0);
    torso.add(shoulder);

    const sleeveMat =
      config.id === 'triggered_insaan' ||
      config.id === 'mythpat' ||
      config.id === 'geeky_tech'
        ? whiteTrimMat
        : config.id === 'ashish_sketch'
          ? blackTrimMat
          : primaryMat;
    const bulk = profile.armBulk;
    const shortSleeve =
      config.id === 'dhruv_explainer' || config.id === 'samay_chess';

    if (shortSleeve) {
      // Tailored short sleeve over smooth bare bicep/elbow so forearm bends seamlessly
      const upperSleeveGeo = createSeamlessLimbGeometry(
        0.072 * bulk,
        0.068 * bulk,
        0.062 * bulk,
        0.165,
        22
      );
      const upperSleeve = new THREE.Mesh(upperSleeveGeo, sleeveMat);
      shoulder.add(upperSleeve);

      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.063 * bulk, 0.011, 8, 18),
        sleeveMat
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.17;
      shoulder.add(cuff);

      const lowerBicep = new THREE.Mesh(
        createSeamlessLimbGeometry(0.056 * bulk, 0.053 * bulk, 0.05 * bulk, 0.165, 22),
        skinMat
      );
      lowerBicep.position.y = -0.145;
      shoulder.add(lowerBicep);
    } else {
      const upperArmGeo = createSeamlessLimbGeometry(
        0.074 * bulk,
        0.066 * bulk,
        0.054 * bulk,
        0.31,
        24
      );
      const upperArm = new THREE.Mesh(upperArmGeo, sleeveMat);
      shoulder.add(upperArm);

      if (config.id === 'gamerfleet' || config.id === 'scout_sniper') {
        const pad = new THREE.Mesh(
          createBeveledPanelGeometry(0.135, 0.115, 0.135, 0.032),
          config.id === 'gamerfleet' ? accentMat : sleeveMat
        );
        pad.position.set(side * 0.015, 0.01, 0);
        shoulder.add(pad);
      }
    }

    const elbow = new THREE.Group();
    elbow.position.y = -0.31;
    shoulder.add(elbow);

    const forearmMat = shortSleeve ? skinMat : sleeveMat;
    const forearmGeo = createSeamlessLimbGeometry(
      shortSleeve ? 0.05 * bulk : 0.054 * bulk,
      shortSleeve ? 0.045 * bulk : 0.051 * bulk,
      shortSleeve ? 0.036 * bulk : 0.042 * bulk,
      0.275,
      22
    );
    const forearm = new THREE.Mesh(forearmGeo, forearmMat);
    elbow.add(forearm);

    if (!shortSleeve) {
      const wristCuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.042 * bulk, 0.009, 8, 16),
        sleeveMat
      );
      wristCuff.rotation.x = Math.PI / 2;
      wristCuff.position.y = -0.265;
      elbow.add(wristCuff);
    }

    const hand = buildSculptedHand(skinMat);
    hand.position.y = -0.305;
    if (side === -1) hand.scale.x = -1;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const propDarkMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    metalness: 0.45,
    roughness: 0.35,
  });

  // Handheld Props for Signature Fighters
  if (config.id === 'sourav_joshi') {
    // Vlogging Camera Rig on Selfie Stick
    const rigProp = new THREE.Group();
    rigProp.position.set(0, -0.31, 0.05);
    rigProp.rotation.x = Math.PI / 2;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 8), propDarkMat);
    stick.position.y = 0.14;
    rigProp.add(stick);
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.095, 0.08), propDarkMat);
    camBody.position.y = 0.31;
    rigProp.add(camBody);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.05, 12),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', metalness: 0.8, roughness: 0.15 })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.31, 0.05);
    rigProp.add(lens);
    const micFluff = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.95 })
    );
    micFluff.position.set(0, 0.38, 0);
    rigProp.add(micFluff);
    rightArm.elbow.add(rigProp);
  } else if (config.id === 'gamerfleet') {
    const sword = new THREE.Group();
    sword.position.set(0, -0.32, 0.04);
    sword.rotation.x = Math.PI / 2;
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), secondaryMat);
    sword.add(hilt);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.72, 0.025),
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#0891b2',
        emissiveIntensity: 0.45,
        metalness: 0.6,
        roughness: 0.15,
      })
    );
    blade.position.y = 0.38;
    sword.add(blade);
    rightArm.elbow.add(sword);
  } else if (config.id === 'carryminati' || config.id === 'triggered_insaan') {
    const mic = new THREE.Group();
    mic.position.set(0, -0.32, 0.04);
    mic.rotation.x = Math.PI / 2;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.24, 10), propDarkMat);
    handle.position.y = 0.08;
    mic.add(handle);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), accentMat);
    bulb.position.y = 0.22;
    mic.add(bulb);
    rightArm.elbow.add(mic);
  } else if (config.id === 'dhruv_explainer') {
    // Pointer Stick
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.016, 0.68, 8),
      accentMat
    );
    stick.position.set(0, -0.31, 0.28);
    stick.rotation.x = Math.PI / 2;
    rightArm.elbow.add(stick);
  } else if (config.id === 'ashish_sketch') {
    // Movie Clapperboard
    const clap = new THREE.Group();
    clap.position.set(0, -0.32, 0.08);
    clap.rotation.x = Math.PI / 2;
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.025), propDarkMat);
    board.position.y = 0.1;
    clap.add(board);
    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.04, 0.028),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
    );
    topBar.position.set(0, 0.21, 0);
    topBar.rotation.z = 0.22;
    clap.add(topBar);
    rightArm.elbow.add(clap);
  } else if (config.id === 'round2_squad') {
    // Boombox held in right hand
    const boombox = new THREE.Group();
    boombox.position.set(0.04, -0.32, 0.06);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.34), propDarkMat);
    boombox.add(box);
    [-0.09, 0.09].forEach((sz) => {
      const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), accentMat);
      spk.rotation.z = Math.PI / 2;
      spk.position.set(0.11, 0, sz);
      boombox.add(spk);
    });
    rightArm.elbow.add(boombox);
  } else if (config.id === 'mortal_clutch') {
    // Esports Controller
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.11), propDarkMat);
    pad.position.set(0, -0.31, 0.06);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.04), accentMat);
    glow.position.set(0, -0.285, 0.06);
    rightArm.elbow.add(pad, glow);
  } else if (config.id === 'slayy_duo') {
    // Megaphone
    const mega = new THREE.Group();
    mega.position.set(0, -0.31, 0.08);
    mega.rotation.x = Math.PI / 2;
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.035, 0.24, 14), accentMat);
    cone.position.y = 0.12;
    mega.add(cone);
    rightArm.elbow.add(mega);
  } else if (config.id === 'samay_chess') {
    // Giant 3D Chess Rook
    const rook = new THREE.Group();
    rook.position.set(0, -0.32, 0.06);
    rook.rotation.x = Math.PI / 2;
    const rookMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.32,
      metalness: 0.2,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 12), rookMat);
    base.position.y = 0.06;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.095, 0.42, 12), rookMat);
    shaft.position.y = 0.28;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.11, 8), rookMat);
    crown.position.y = 0.52;
    rook.add(base, shaft, crown);
    rightArm.elbow.add(rook);
  }

  // =========================================================================
  // Smooth Continuous Anatomical Legs & Detailed Sneakers
  // =========================================================================
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.118 * torsoWidthScale, 0.875, 0);
    proceduralGroup.add(hip);

    const legBulk = profile.legBulk;
    const pantsMat =
      config.id === 'bb_ki_vines'
        ? new THREE.MeshStandardMaterial({
            color: '#1e3a8a',
            normalMap: garmentNormalMap,
            normalScale: new THREE.Vector2(0.35, 0.35),
            roughness: 0.8,
          })
        : secondaryMat;

    const thighGeo = createSeamlessLimbGeometry(
      0.095 * legBulk,
      0.088 * legBulk,
      0.066 * legBulk,
      0.415,
      24
    );
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.415;
    hip.add(knee);

    const shinGeo = createSeamlessLimbGeometry(
      0.064 * legBulk,
      0.058 * legBulk,
      0.048 * legBulk,
      0.375,
      24
    );
    const shin = new THREE.Mesh(shinGeo, pantsMat);
    knee.add(shin);

    const trouserCuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.05 * legBulk, 0.011, 8, 16),
      pantsMat
    );
    trouserCuff.rotation.x = Math.PI / 2;
    trouserCuff.position.y = -0.365;
    knee.add(trouserCuff);

    const isSourav = config.id === 'sourav_joshi';
    const sneaker = buildSculptedSneaker({
      upperColor: isSourav
        ? '#facc15'
        : config.id === 'carryminati'
          ? '#dc2626'
          : config.id === 'total_gaming'
            ? '#e11d48'
            : '#f8fafc',
      soleColor: '#f8fafc',
      accentColor: config.accentColor,
      isJordanStyle: isSourav || config.id === 'total_gaming',
      diamondSkin,
    });
    sneaker.position.set(0, -0.46, 0.01);
    knee.add(sneaker);

    return { hip, knee };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.66, 1.32),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.022;
  root.add(contactShadow);

  // Anti-Gravity Foot Thrusters & Hover Rings (visible during flight/hover/Super)
  const flightThrusterGroup = new THREE.Group();
  const thrusterMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const thrusterCoreMat = new THREE.MeshBasicMaterial({
    color: '#fef08a',
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  [-0.16, 0.16].forEach((fx) => {
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 10), thrusterMat);
    jet.rotation.x = Math.PI;
    jet.position.set(fx, -0.22, 0);
    flightThrusterGroup.add(jet);

    const core = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.32, 8), thrusterCoreMat);
    core.rotation.x = Math.PI;
    core.position.set(fx, -0.16, 0);
    flightThrusterGroup.add(core);
  });
  const hoverRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.032, 8, 28),
    thrusterCoreMat
  );
  hoverRing.rotation.x = Math.PI / 2;
  hoverRing.position.y = -0.08;
  flightThrusterGroup.add(hoverRing);
  flightThrusterGroup.visible = false;
  bodyPivot.add(flightThrusterGroup);

  // Golden Lightning Super Aura (visible for full 2.8s Super Power)
  const superAuraGroup = new THREE.Group();
  superAuraGroup.position.y = 1.05;
  const auraShellMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    transparent: true,
    opacity: 0.24,
    wireframe: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraShell = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 1), auraShellMat);
  superAuraGroup.add(auraShell);

  const lightningBoltMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let b = 0; b < 8; b++) {
    const ang = (b / 8) * Math.PI * 2;
    const rad = 0.56 + (b % 2) * 0.16;
    const bolt = new THREE.Group();
    bolt.position.set(Math.cos(ang) * rad, ((b % 3) - 1) * 0.34, Math.sin(ang) * rad);
    bolt.rotation.y = -ang;
    const segA = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.34, 0.038), lightningBoltMat);
    segA.rotation.z = 0.42;
    segA.position.y = 0.14;
    const segB = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.32, 0.034), lightningBoltMat);
    segB.rotation.z = -0.45;
    segB.position.set(0.08, -0.1, 0);
    bolt.add(segA, segB);
    superAuraGroup.add(bolt);
  }
  for (let r = 0; r < 2; r++) {
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.72 + r * 0.18, 0.036, 8, 32),
      lightningBoltMat
    );
    auraRing.rotation.x = r === 0 ? Math.PI / 2 + 0.32 : Math.PI / 2 - 0.32;
    superAuraGroup.add(auraRing);
  }
  superAuraGroup.visible = false;
  bodyPivot.add(superAuraGroup);

  let disposed = false;

  const dispose = () => {
    disposed = true;
    if (rig.avaturn) {
      bodyPivot.remove(rig.avaturn.wrapper);
      rig.avaturn.dispose();
      rig.avaturn = undefined;
    }
    primaryTex.dispose();
    secondaryTex.dispose();
    garmentNormalMap.dispose();
    garmentRoughnessMap.dispose();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material.dispose();
        }
      }
    });
  };

  const rig: FighterRig = {
    root,
    bodyPivot,
    torso,
    headGroup,
    headMesh,
    headBaseScale,
    expressions,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    contactShadow,
    flightThrusterGroup,
    superAuraGroup,
    capeMesh,
    fightingStyle: getFighterFightingStyle(config.id),
    hitFlashMaterials,
    dispose,
  };

  const avaturnGlbUrl =
    config.id === 'sourav_joshi'
      ? JOSHU_AVATURN_GLB_URL
      : config.id === 'gamerfleet'
        ? FLEETU_AVATURN_GLB_URL
        : config.id === 'scout_sniper'
          ? SCOUT_AVATURN_GLB_URL
          : config.id === 'triggered_insaan'
            ? TRIGU_AVATURN_GLB_URL
            : config.id === 'techno_gamerz'
              ? UJJWAL_AVATURN_GLB_URL
              : config.id === 'total_gaming'
                ? AJJU_AVATURN_GLB_URL
                : config.id === 'mythpat'
                  ? MYTHU_AVATURN_GLB_URL
                  : config.id === 'carryminati'
                    ? CARRY_AVATURN_GLB_URL
                    : config.id === 'bb_ki_vines'
                      ? BHUVANU_AVATURN_GLB_URL
                      : config.id === 'dhruv_explainer'
                        ? DHRUVU_AVATURN_GLB_URL
                        : config.id === 'ashish_sketch'
                          ? ASHU_AVATURN_GLB_URL
                          : config.id === 'slayy_duo'
                            ? ABHYU_AVATURN_GLB_URL
                            : config.id === 'samay_chess'
                              ? SAMAYU_AVATURN_GLB_URL
                              : config.id === 'geeky_tech'
                                ? FUKRU_AVATURN_GLB_URL
                                : null;

  if (avaturnGlbUrl) {
    // NEVER show the old cartoon procedural body for characters with real 3D GLB models
    proceduralGroup.visible = false;

    const loadingRingGroup = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: config.accentColor,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.032, 8, 32), ringMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.08;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.022, 8, 28), ringMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.95;
    const beamMat = new THREE.MeshBasicMaterial({
      color: config.accentColor,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 1.95, 16, 1, true), beamMat);
    beam.position.y = 0.98;
    loadingRingGroup.add(outerRing, innerRing, beam);
    bodyPivot.add(loadingRingGroup);
    rig.loadingRingGroup = loadingRingGroup;

    const attachRealGlb = (attempt: number) => {
      if (disposed || rig.avaturn) return;
      void preloadAvaturnGlb(avaturnGlbUrl).then((gltf) => {
        if (disposed || rig.avaturn) return;
        if (!gltf) {
          if (attempt < 6 && typeof window !== 'undefined') {
            window.setTimeout(
              () => attachRealGlb(attempt + 1),
              Math.min(3000, 500 * (attempt + 1))
            );
          }
          return;
        }
        try {
          const avaturn = buildAvaturnRigInstance(
            gltf,
            diamondSkin ? gemTint : undefined,
            rig.fightingStyle
          );
          bodyPivot.add(avaturn.wrapper);
          proceduralGroup.visible = false;
          loadingRingGroup.visible = false;
          rig.avaturn = avaturn;
          hitFlashMaterials.push(...avaturn.materials);
          if (rig.shadowsEnabled) {
            avaturn.wrapper.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              if (mesh.isMesh) mesh.castShadow = true;
            });
          }
        } catch {
          if (attempt < 6 && typeof window !== 'undefined') {
            window.setTimeout(
              () => attachRealGlb(attempt + 1),
              Math.min(3000, 600 * (attempt + 1))
            );
          }
        }
      });
    };
    attachRealGlb(0);
  }

  return rig;
}

export function setRigShadowsEnabled(rig: FighterRig, enabled: boolean): void {
  rig.shadowsEnabled = enabled;
  rig.root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh !== rig.contactShadow) {
      mesh.castShadow = enabled;
    }
  });
}

export function animateFighterRig(
  rig: FighterRig,
  action: ActionState,
  progress: number,
  speedRatio: number,
  elapsed: number,
  hitFlashTimer: number,
  dt: number,
  lookX = 0,
  lookY = 0,
  isSpeaking = false,
  isHovering = false,
  isCrouching = false,
  isAirborne = false,
  grabElevation = 0.5,
  hitKind: 'high' | 'mid' | 'low' = 'mid',
  victoryStyle = 0
): void {
  const blend = Math.min(1, dt * 22);

  const flashIntensity = hitFlashTimer > 0 ? Math.min(1, hitFlashTimer * 6) : 0;
  for (const mat of rig.hitFlashMaterials) {
    mat.emissive.setHex(flashIntensity > 0.05 ? 0xff4500 : 0x000000);
    mat.emissiveIntensity = flashIntensity * 0.8;
  }

  if (rig.avaturn) {
    rig.avaturn.update(
      action,
      progress,
      speedRatio,
      elapsed,
      dt,
      rig.root.rotation.y,
      rig.bodyPivot,
      isCrouching,
      isAirborne,
      grabElevation,
      hitKind,
      victoryStyle
    );
  } else if (rig.loadingRingGroup && rig.loadingRingGroup.visible) {
    rig.loadingRingGroup.rotation.y += dt * 3.8;
    const pulse = 0.92 + Math.sin(elapsed * 7) * 0.1;
    rig.loadingRingGroup.scale.set(pulse, 1, pulse);
    const inner = rig.loadingRingGroup.children[1];
    if (inner) {
      inner.position.y = 0.95 + Math.sin(elapsed * 4.5) * 0.55;
    }
  } else {

  let bodyY = 0;
  let bodyRotX = 0;
  let torsoX = 0.08;
  let torsoY = -0.14;

  let lShX = -1.05;
  let lShZ = -0.18;
  let lElX = -1.42;
  let rShX = -1.16;
  let rShZ = 0.18;
  let rElX = -1.52;

  let lHipX = -0.22;
  let lKneeX = 0.36;
  let rHipX = 0.16;
  let rKneeX = 0.24;

  const snapCurve = (p: number): number => {
    const t = THREE.MathUtils.clamp(p, 0, 1);
    if (t < 0.14) return (t / 0.14) * -0.18;
    if (t < 0.28) {
      const k = (t - 0.14) / 0.14;
      return THREE.MathUtils.lerp(-0.18, 1.0, 1 - Math.pow(1 - k, 3));
    }
    if (t < 0.56) return 1.0 - (t - 0.28) * 0.14;
    const r = (t - 0.56) / 0.44;
    return 0.96 * (1 - r * r * (3 - 2 * r));
  };
  const chamberCurve = (p: number): { chamber: number; extend: number } => {
    const t = THREE.MathUtils.clamp(p, 0, 1);
    if (t < 0.18) {
      const k = t / 0.18;
      return { chamber: k * k, extend: 0 };
    }
    if (t < 0.33) {
      const k = (t - 0.18) / 0.15;
      return { chamber: 1, extend: 1 - Math.pow(1 - k, 3) };
    }
    if (t < 0.62) return { chamber: 1, extend: 1 };
    if (t < 0.8) {
      const k = (t - 0.62) / 0.18;
      return { chamber: 1 - k * 0.28, extend: 1 - k };
    }
    const k = (t - 0.8) / 0.2;
    return { chamber: 0.72 * (1 - k), extend: 0 };
  };
  const pSnap = snapCurve(progress);
  const pPos = Math.max(0, pSnap);

  if (action === 'idle') {
    const fs = rig.fightingStyle;
    const freq = fs === 'taekwondo' ? 5.8 : fs === 'boxer' ? 5.2 : fs === 'tiger_kungfu' ? 3.6 : 4.4;
    const b = Math.sin(elapsed * freq);
    const guardBob = Math.cos(elapsed * freq);
    bodyY =
      (fs === 'tiger_kungfu' ? -0.22 : fs === 'boxer' ? -0.15 : fs === 'brawler' ? -0.12 : -0.02) +
      b * 0.032;
    torsoX = (fs === 'boxer' ? 0.22 : fs === 'tiger_kungfu' ? 0.16 : 0.08) + b * 0.03;
    torsoY = (fs === 'tiger_kungfu' ? -0.3 : fs === 'muay_thai' ? -0.1 : -0.22) + Math.sin(elapsed * 2.2) * 0.07;
    lShX = (fs === 'tiger_kungfu' || fs === 'muay_thai' ? -1.24 : -1.04) + guardBob * 0.08;
    rShX = (fs === 'tiger_kungfu' ? -0.82 : -1.2) - guardBob * 0.08;
    lShZ = fs === 'boxer' ? -0.34 : -0.22;
    rShZ = fs === 'boxer' ? 0.34 : 0.22;
    lElX = (fs === 'boxer' ? -1.86 : -1.56) + b * 0.06;
    rElX = (fs === 'boxer' ? -1.86 : -1.6) - b * 0.06;
    lHipX = (fs === 'tiger_kungfu' ? -0.68 : -0.28) + b * 0.04;
    lKneeX = (fs === 'tiger_kungfu' ? 1.04 : 0.44) - b * 0.05;
    rHipX = (fs === 'tiger_kungfu' ? 0.24 : 0.18) - b * 0.04;
    rKneeX = 0.32 + b * 0.04;
  } else if (action === 'move') {
    // Wide-stance arcade boxer shuffle: upright guard, crisp springy steps
    const amp = Math.max(0.55, Math.min(1.0, speedRatio));
    const stride = elapsed * (9.2 + amp * 2.4);
    const s = Math.sin(stride);
    const c = Math.cos(stride);
    bodyY = -0.12 + Math.abs(s) * 0.042 * amp;
    torsoX = 0.1 * amp;
    torsoY = -0.2 - s * 0.12 * amp;
    lHipX = -s * 0.42 * amp - 0.22;
    rHipX = s * 0.42 * amp - 0.14;
    lKneeX = 0.3 + Math.max(0, c) * 0.4 * amp;
    rKneeX = 0.3 + Math.max(0, -c) * 0.4 * amp;
    lShX = -1.06 + c * 0.08 * amp;
    rShX = -1.18 - c * 0.08 * amp;
    lElX = -1.56;
    rElX = -1.6;
  } else if (action === 'crouch') {
    bodyY = -0.4;
    torsoX = 0.28;
    torsoY = -0.18;
    lHipX = -0.96;
    rHipX = -0.64;
    lKneeX = 1.56;
    rKneeX = 1.18;
    lShX = -1.14;
    rShX = -1.04;
    lElX = -1.58;
    rElX = -1.48;
  } else if (action === 'jump') {
    if (isHovering) {
      bodyY = Math.sin(elapsed * 8) * 0.08;
      bodyRotX = 0.16;
      torsoX = 0.16;
      lHipX = -0.32;
      lKneeX = 0.58;
      rHipX = -0.2;
      rKneeX = 0.42;
      lShX = -0.78;
      rShX = -0.78;
      lShZ = -0.52;
      rShZ = 0.52;
      lElX = -0.7;
      rElX = -0.7;
    } else {
      bodyY = 0.05;
      torsoX = 0.18;
      lHipX = -0.64;
      lKneeX = 1.02;
      rHipX = -0.36;
      rKneeX = 0.72;
      lShX = -1.25;
      rShX = -1.25;
      lElX = -0.9;
      rElX = -0.9;
    }
  } else if (action === 'dash') {
    torsoX = 0.48;
    bodyY = -0.12;
    lShX = 0.72;
    rShX = 0.72;
    lElX = -0.45;
    rElX = -0.45;
    lHipX = -0.48;
    rHipX = 0.56;
    lKneeX = 0.68;
    rKneeX = 0.3;
  } else if (action === 'punch1') {
    // Crisp lead jab with asymmetric snap timing & tight opposite-hand chin guard
    bodyY = -0.06 - pPos * 0.03;
    torsoY = -0.68 * pSnap;
    torsoX = 0.24 * pPos;
    rShX = THREE.MathUtils.lerp(-0.98, -1.78, pPos);
    rElX = THREE.MathUtils.lerp(-1.55, -0.04, pPos);
    lShX = -1.04;
    lElX = -1.72;
    lHipX = -0.38 * pPos - 0.16;
    lKneeX = 0.58 * pPos + 0.28;
    rHipX = 0.24 * pPos + 0.1;
  } else if (action === 'punch2') {
    // Power rear cross with deep counter-rotation snap
    bodyY = -0.07 - pPos * 0.04;
    torsoY = 0.76 * pSnap;
    torsoX = 0.28 * pPos;
    lShX = THREE.MathUtils.lerp(-0.98, -1.84, pPos);
    lElX = THREE.MathUtils.lerp(-1.55, -0.04, pPos);
    rShX = -1.04;
    rElX = -1.74;
    rHipX = -0.42 * pPos - 0.16;
    rKneeX = 0.62 * pPos + 0.28;
    lHipX = 0.22 * pPos + 0.08;
  } else if (action === 'punch3') {
    if (isCrouching) {
      // Deep crouch knee-drop windup exploding straight upward into a rising uppercut
      const dip = THREE.MathUtils.clamp(progress / 0.2, 0, 1);
      const riseRaw = THREE.MathUtils.clamp((progress - 0.18) / 0.26, 0, 1);
      const rise = 1 - Math.pow(1 - riseRaw, 3);
      const recover = THREE.MathUtils.clamp((progress - 0.68) / 0.32, 0, 1);
      const ext = rise * (1 - recover * recover);
      bodyY = THREE.MathUtils.lerp(-0.46 - dip * 0.08, 0.16, rise) * (1 - recover * 0.6);
      torsoY = -0.58 * ext;
      torsoX = THREE.MathUtils.lerp(0.36, -0.22, rise) * (1 - recover * 0.6);
      rShX = THREE.MathUtils.lerp(-0.68, -2.98, ext);
      rElX = THREE.MathUtils.lerp(-1.62, -0.18, ext);
      lShX = -1.02;
      lElX = -1.68;
      lHipX = THREE.MathUtils.lerp(-0.98, -0.22, rise);
      rHipX = THREE.MathUtils.lerp(-0.92, -0.12, rise);
      lKneeX = THREE.MathUtils.lerp(1.52, 0.34, rise);
      rKneeX = THREE.MathUtils.lerp(1.42, 0.22, rise);
    } else {
      // Explosive standing rising uppercut with athletic coil & snap
      bodyY = -0.1 * Math.max(0, 1 - progress * 5) + 0.22 * pPos;
      torsoY = -0.62 * pSnap;
      torsoX = THREE.MathUtils.lerp(0.18, -0.16, pPos);
      rShX = THREE.MathUtils.lerp(-0.82, -2.72, pPos);
      rElX = THREE.MathUtils.lerp(-1.58, -0.22, pPos);
      lShX = -0.96;
      lElX = -1.7;
      lHipX = -0.4 * pPos - 0.14;
      lKneeX = 0.62 * pPos + 0.24;
    }
  }
  if (isCrouching && (action === 'punch1' || action === 'punch2')) {
    bodyY = -0.4;
    torsoX += 0.24;
    lHipX = -0.92;
    rHipX = -0.84;
    lKneeX = 1.44;
    rKneeX = 1.32;
  } else if (isAirborne && (action === 'punch1' || action === 'punch2' || action === 'punch3')) {
    bodyY = 0.04;
    torsoX = 0.36 * pPos + 0.1;
    lHipX = -0.86;
    rHipX = -0.56;
    lKneeX = 1.32;
    rKneeX = 0.96;
    rShX = THREE.MathUtils.lerp(-0.95, -1.88, pPos);
    rElX = THREE.MathUtils.lerp(-1.45, -0.06, pPos);
  } else if (action === 'kick') {
    const { chamber, extend } = chamberCurve(progress);
    if (isAirborne) {
      // Chambered high flying kick aimed straight at opponent
      bodyY = 0.08 * chamber + 0.04;
      torsoX = -0.56 * extend;
      torsoY = -0.14 * chamber;
      rHipX = THREE.MathUtils.lerp(-0.48, -1.42, chamber) - 0.56 * extend;
      rKneeX = THREE.MathUtils.lerp(1.42, 0.02, extend) * chamber + 0.45 * (1 - chamber);
      lHipX = -1.04;
      lKneeX = 1.48;
      lShX = -1.24;
      rShX = -0.78;
      lElX = -1.52;
      rElX = -1.36;
    } else {
      // Crisp chambered high kick aimed straight at opponent
      bodyY = 0.08 * extend - 0.04 * chamber * (1 - extend);
      torsoX = -0.62 * extend;
      torsoY = -0.18 * chamber;
      rHipX = THREE.MathUtils.lerp(-0.22, -1.48, chamber) - 0.72 * extend;
      rKneeX = chamber < 0.02 ? 0.34 : THREE.MathUtils.lerp(1.62, 0.02, extend);
      lHipX = 0.18 * extend - 0.12 * (1 - extend);
      lKneeX = 0.14;
      lShX = -1.22;
      rShX = -0.76;
      lElX = -1.56;
      rElX = -1.36;
    }
  } else if (action === 'sweep') {
    const { chamber, extend } = chamberCurve(progress);
    const drop = Math.max(chamber * 0.85, extend);
    bodyY = -0.56 * drop;
    torsoX = -0.34 * extend;
    torsoY = -0.22 * drop;
    lHipX = -1.06 * drop - 0.18 * (1 - drop);
    lKneeX = 1.56 * drop + 0.32 * (1 - drop);
    rHipX = THREE.MathUtils.lerp(-0.2, -1.68, extend);
    rKneeX = THREE.MathUtils.lerp(0.4, 0.02, extend);
    lShX = -0.85;
    rShX = -0.72;
    lElX = -0.9;
    rElX = -0.9;
  } else if (action === 'grab') {
    const e = THREE.MathUtils.clamp(grabElevation, 0, 1);
    bodyY = THREE.MathUtils.lerp(-0.42, 0.04, e);
    torsoX = THREE.MathUtils.lerp(0.7, -0.2, e);
    torsoY = 0;
    lShX = THREE.MathUtils.lerp(-0.78, -2.75, e);
    rShX = THREE.MathUtils.lerp(-0.78, -2.75, e);
    lElX = -0.08;
    rElX = -0.08;
    lHipX = THREE.MathUtils.lerp(-0.78, -0.28, e);
    rHipX = THREE.MathUtils.lerp(-0.58, -0.16, e);
    lKneeX = THREE.MathUtils.lerp(1.18, 0.44, e);
    rKneeX = THREE.MathUtils.lerp(0.92, 0.28, e);
  } else if (action === 'super') {
    bodyY = Math.sin(elapsed * 7.5) * 0.14;
    bodyRotX = 0.24;
    torsoX = -0.2;
    torsoY = -0.26 * Math.cos(elapsed * 4.5);
    rShX = -2.82 + Math.sin(elapsed * 9) * 0.1;
    lShX = -1.78 - Math.sin(elapsed * 9) * 0.14;
    lShZ = -0.52;
    rShZ = 0.36;
    lElX = -0.55;
    rElX = -0.14;
    lHipX = -0.28;
    lKneeX = 0.56;
    rHipX = -0.52;
    rKneeX = 0.94;
  } else if (action === 'block') {
    // Tight high-guard boxer shell protecting chin and temples
    bodyY = -0.15;
    torsoX = 0.2;
    torsoY = -0.16;
    lShX = -1.36;
    rShX = -1.36;
    lShZ = -0.56;
    rShZ = 0.56;
    lElX = -1.78;
    rElX = -1.78;
    lHipX = -0.34;
    rHipX = 0.28;
    lKneeX = 0.52;
    rKneeX = 0.46;
  } else if (action === 'hitstun' || action === 'grabbed') {
    if (action === 'grabbed') {
      torsoX = -0.22;
      bodyRotX = 0;
      bodyY = 0;
      lShX = -1.55;
      rShX = -1.55;
      lElX = -0.08;
      rElX = -0.08;
      lHipX = -0.18;
      rHipX = 0.14;
      lKneeX = 0.3;
      rKneeX = 0.26;
    } else {
      const decay = 1 - Math.pow(THREE.MathUtils.clamp(progress, 0, 1), 1.6);
      const recoil = Math.max(0.28, decay);
      if (hitKind === 'high') {
        torsoX = -0.68 * recoil;
        bodyRotX = -0.22 * recoil;
        bodyY = 0.04 * recoil;
      } else if (hitKind === 'low') {
        torsoX = 0.52 * recoil;
        bodyRotX = 0.08 * recoil;
        bodyY = -0.18 * recoil;
      } else {
        torsoX = -0.52 * recoil;
        bodyRotX = -0.16 * recoil;
        bodyY = -0.06 * recoil;
      }
      lShX = 0.5;
      rShX = 0.5;
      lShZ = -0.6;
      rShZ = 0.6;
      lElX = -0.35;
      rElX = -0.35;
      lHipX = -0.24;
      rHipX = 0.3 * recoil + 0.08;
      lKneeX = 0.52;
      rKneeX = 0.42;
    }
  } else if (action === 'knockdown') {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    if (isAirborne) {
      const arc = Math.min(1, t * 2.1);
      const eased = 1 - Math.pow(1 - arc, 2);
      bodyRotX = THREE.MathUtils.lerp(-0.56, -1.48, eased);
      bodyY = 0.16;
      torsoX = -0.14;
      lShX = 0.24;
      rShX = 0.18;
      lShZ = -0.82;
      rShZ = 0.82;
      lHipX = -0.56;
      lKneeX = 0.92;
      rHipX = -0.34;
      rKneeX = 0.58;
    } else if (t < 0.18) {
      const k = t / 0.18;
      const slam = 1 - Math.pow(1 - k, 2);
      const bounce = Math.sin(k * Math.PI);
      bodyRotX = THREE.MathUtils.lerp(-1.12, -Math.PI / 2, slam) + bounce * 0.12;
      bodyY = 0.16 + bounce * 0.09;
      torsoX = 0.04;
      lShX = 0.2;
      rShX = 0.16;
      lShZ = -0.92;
      rShZ = 0.92;
      lHipX = -0.38;
      lKneeX = 0.68;
      rHipX = -0.16;
      rKneeX = 0.28;
    } else {
      bodyRotX = -Math.PI / 2;
      bodyY = 0.16;
      torsoX = 0.02 + Math.sin(elapsed * 3.4) * 0.015;
      lShX = 0.12;
      rShX = 0.1;
      lShZ = -0.98;
      rShZ = 0.98;
      lElX = -0.2;
      rElX = -0.2;
      lHipX = -0.22;
      lKneeX = 0.44;
      rHipX = -0.05;
      rKneeX = 0.12;
    }
  } else if (action === 'victory') {
    const style = ((victoryStyle % 6) + 6) % 6;
    if (style === 0) {
      // Wide triumphant lunge with open raised victory arms
      const cheer = Math.sin(elapsed * 4.8);
      bodyY = -0.08 + Math.abs(cheer) * 0.05;
      torsoX = -0.14;
      lShX = -2.42 + cheer * 0.1;
      rShX = -2.42 - cheer * 0.1;
      lShZ = -0.82;
      rShZ = 0.82;
      lElX = -0.28;
      rElX = -0.28;
      lHipX = -0.48;
      lKneeX = 0.82;
      rHipX = 0.24;
      rKneeX = 0.22;
    } else if (style === 1) {
      // Confident arms-crossed hero nod
      bodyY = Math.sin(elapsed * 2.8) * 0.02;
      torsoX = -0.05 + Math.sin(elapsed * 3.6) * 0.04;
      torsoY = -0.18;
      lShX = -1.05;
      rShX = -1.05;
      lShZ = 0.42;
      rShZ = -0.42;
      lElX = -1.45;
      rElX = -1.45;
    } else if (style === 2) {
      // One-arm sky salute / crowd hype
      bodyY = Math.abs(Math.sin(elapsed * 4.2)) * 0.08;
      torsoX = -0.12;
      torsoY = 0.22;
      rShX = -2.85 + Math.sin(elapsed * 6.5) * 0.14;
      rShZ = 0.36;
      rElX = -0.15;
      lShX = -0.95;
      lShZ = 0.45;
      lElX = -1.25;
    } else if (style === 3) {
      // Wide power flex pose
      bodyY = -0.03 + Math.sin(elapsed * 3.4) * 0.03;
      torsoX = -0.14;
      lShX = -1.2;
      rShX = -1.2;
      lShZ = -1.05;
      rShZ = 1.05;
      lElX = -1.65 + Math.sin(elapsed * 6) * 0.12;
      rElX = -1.65 - Math.sin(elapsed * 6) * 0.12;
      lHipX = -0.16;
      rHipX = 0.12;
    } else if (style === 4) {
      // Desi Bhangra Dance
      const beat = Math.sin(elapsed * 8.4);
      const hop = Math.abs(Math.sin(elapsed * 8.4));
      bodyY = hop * 0.16;
      torsoX = -0.06;
      torsoY = beat * 0.26;
      lShX = -2.65 + beat * 0.36;
      rShX = -2.65 - beat * 0.36;
      lShZ = -0.48 + beat * 0.2;
      rShZ = 0.48 + beat * 0.2;
      lElX = -0.55 - beat * 0.25;
      rElX = -0.55 + beat * 0.25;
      lHipX = -Math.max(0, beat) * 0.36;
      rHipX = -Math.max(0, -beat) * 0.36;
      lKneeX = Math.max(0, beat) * 0.55;
      rKneeX = Math.max(0, -beat) * 0.55;
    } else {
      // Mic Drop Bounce
      const cycle = (elapsed * 1.1) % 1;
      const drop = cycle > 0.45 ? Math.min(1, (cycle - 0.45) / 0.16) : 0;
      bodyY = Math.abs(Math.sin(elapsed * 4.5)) * 0.06;
      torsoX = -0.06 + drop * 0.14;
      torsoY = Math.sin(elapsed * 2.2) * 0.24;
      rShX = THREE.MathUtils.lerp(-2.55, -0.45, drop);
      rShZ = THREE.MathUtils.lerp(0.32, 0.16, drop);
      rElX = THREE.MathUtils.lerp(-0.35, -0.1, drop);
      lShX = -0.95;
      lShZ = 0.36;
      lElX = -1.2;
    }
  }

  rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, bodyY, blend);
  rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, bodyRotX, blend);
  rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, torsoX, blend);
  rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, torsoY, blend);

  rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, lShX, blend);
  rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, lShZ, blend);
  rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, lElX, blend);

  rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, rShX, blend);
  rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, rShZ, blend);
  rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, rElX, blend);

  rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, lHipX, blend);
  rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, lKneeX, blend);
  rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, rHipX, blend);
  rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, rKneeX, blend);

  if (rig.capeMesh) {
    const capeLift =
      action === 'move' || action === 'dash' || action === 'jump' || action === 'super'
        ? 0.55 + Math.sin(elapsed * 12) * 0.14
        : 0.18 + Math.sin(elapsed * 3.5) * 0.05;
    rig.capeMesh.rotation.x = THREE.MathUtils.lerp(rig.capeMesh.rotation.x, capeLift, blend);
  }

  // Clean photo head card anchored to neck: keep headMesh.rotation.z = 0 relative to body
  // so it only tilts naturally when the fighter falls or gets knocked down.
  const pSin = Math.sin(progress * Math.PI);
  let headRotX = 0;
  let headRotY = THREE.MathUtils.clamp(lookX * 1.4, -0.16, 0.16);
  let headScaleMul = 1;

  if (action === 'idle') {
    headRotX = Math.sin(elapsed * 4.8) * 0.03 - 0.02;
  } else if (action === 'move') {
    const moveFactor = Math.max(0.55, Math.min(1, speedRatio + 0.35));
    headRotX = -0.09 * moveFactor;
  } else if (action === 'crouch') {
    headRotX = -0.14;
  } else if (action === 'jump' || action === 'dash') {
    headRotX = action === 'dash' ? -0.2 : -0.06;
  } else if (action === 'punch1' || action === 'punch2') {
    headRotX = -0.1 * pSin;
    headRotY += (action === 'punch1' ? 0.14 : -0.14) * pSin;
    headScaleMul = 1 + pSin * 0.04;
  } else if (action === 'punch3') {
    headRotX = -0.18 * pSin;
    headScaleMul = 1 + pSin * 0.06;
  } else if (action === 'kick' || action === 'sweep') {
    headRotX = 0.12 * pSin;
  } else if (action === 'super') {
    headRotX = -0.12 + Math.sin(elapsed * 9) * 0.05;
    headScaleMul = 1.1 + Math.sin(elapsed * 12) * 0.035;
  } else if (action === 'hitstun' || action === 'grabbed') {
    headRotX = -0.28;
  } else if (action === 'knockdown') {
    headRotX = 0;
    headRotY = 0;
  } else if (action === 'victory') {
    headRotX = -0.08 + Math.sin(elapsed * 5.2) * 0.05;
    headScaleMul = 1.05;
  }

  if (action !== 'knockdown') {
    headRotX += THREE.MathUtils.clamp(-lookY * 1.1, -0.12, 0.12);
    if (isSpeaking) {
      headRotX += Math.sin(elapsed * 16) * 0.05;
    }
  }

  const targetHeadScale = rig.headBaseScale * headScaleMul;
  rig.headMesh.rotation.set(0, 0, 0);
  rig.headGroup.rotation.x = THREE.MathUtils.lerp(rig.headGroup.rotation.x, headRotX, blend);
  rig.headGroup.rotation.y = THREE.MathUtils.lerp(rig.headGroup.rotation.y, headRotY, blend);
  rig.headGroup.rotation.z = 0;
  rig.headGroup.scale.setScalar(
    THREE.MathUtils.lerp(rig.headGroup.scale.x, targetHeadScale, blend)
  );
  updateFighterExpression(rig.expressions, action, elapsed, lookX, lookY, isSpeaking);
  }

  // Fast crisp contact shadow disc beneath fighter feet
  const altitude = Math.max(0, rig.root.position.y);
  rig.contactShadow.position.y = -altitude + 0.02;
  const shadowScale = Math.max(0.45, 1 - altitude * 0.14);
  rig.contactShadow.scale.setScalar(shadowScale);
  (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
    0.12,
    0.66 - altitude * 0.15
  );

  // Anti-gravity foot thrusters & hover glow
  const showThrusters = action === 'super' || isHovering;
  rig.flightThrusterGroup.visible = showThrusters;
  if (showThrusters) {
    const pulse = 0.85 + Math.sin(elapsed * 28) * 0.25;
    rig.flightThrusterGroup.scale.set(1, pulse, 1);
    rig.flightThrusterGroup.rotation.y += dt * 4.5;
  }

  // Crackling golden lightning aura during 2.8s Super Power
  const showSuperAura = action === 'super';
  rig.superAuraGroup.visible = showSuperAura;
  if (showSuperAura) {
    rig.superAuraGroup.rotation.y += dt * 6.2;
    rig.superAuraGroup.children.forEach((child, idx) => {
      if (idx === 0) {
        const s = 1.0 + Math.sin(elapsed * 22) * 0.14;
        child.scale.setScalar(s);
        child.rotation.z -= dt * 3.5;
      } else if (idx <= 8) {
        child.scale.y = 0.75 + Math.abs(Math.sin(elapsed * 32 + idx * 1.7)) * 0.65;
      } else {
        child.rotation.z += dt * (idx % 2 === 0 ? 5.5 : -5.5);
      }
    });
  }
}
