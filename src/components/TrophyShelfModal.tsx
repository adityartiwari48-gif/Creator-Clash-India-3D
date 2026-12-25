import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Award, X } from 'lucide-react';
import { MissionId, ProgressionState } from '../types/game';
import { soundManager } from '../audio/soundEngine';

interface TrophyShelfModalProps {
  progression: ProgressionState;
  onClose: () => void;
}

export function TrophyShelfModal({ progression, onClose }: TrophyShelfModalProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const w = container.clientWidth || 760;
    const h = container.clientHeight || 320;
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c101a');
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    camera.position.set(0, 1.55, 8.6);
    camera.lookAt(0, 0.25, 0);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.9);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff1d6, 2.1);
    key.position.set(4, 7, 5);
    scene.add(key);

    // Single centered cabinet shelf for the 4 active Play Buttons (Silver, Gold, Diamond, Ruby)
    const lowerShelf = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.3, 2.2),
      new THREE.MeshStandardMaterial({ color: '#171e2e', roughness: 0.38, metalness: 0.58 })
    );
    lowerShelf.position.set(0, -0.58, 0);
    scene.add(lowerShelf);

    const shelfTrim = new THREE.Mesh(
      new THREE.BoxGeometry(9.26, 0.06, 2.26),
      new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        emissive: '#b45309',
        emissiveIntensity: 0.3,
        roughness: 0.35,
        metalness: 0.7,
      })
    );
    shelfTrim.position.set(0, -0.45, 0);
    scene.add(shelfTrim);

    const createPlayButton = (
      x: number,
      y: number,
      z: number,
      unlocked: boolean,
      tier: MissionId
    ) => {
      const group = new THREE.Group();
      group.position.set(x, y, z);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.66, 0.22, 24),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.65 })
      );
      pedestal.position.y = -0.78;
      group.add(pedestal);

      let plaqueMat: THREE.Material;
      let triMat: THREE.Material;

      if (!unlocked) {
        plaqueMat = new THREE.MeshStandardMaterial({
          color: '#1e293b',
          roughness: 0.8,
          metalness: 0.15,
          transparent: true,
          opacity: 0.35,
          wireframe: true,
        });
        triMat = plaqueMat;
      } else if (tier === 'silver') {
        plaqueMat = new THREE.MeshPhysicalMaterial({
          color: '#e2e8f0',
          metalness: 0.94,
          roughness: 0.18,
          clearcoat: 0.6,
        });
        triMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, metalness: 0.85 });
      } else if (tier === 'gold') {
        plaqueMat = new THREE.MeshPhysicalMaterial({
          color: '#f59e0b',
          metalness: 0.95,
          roughness: 0.16,
          clearcoat: 0.8,
        });
        triMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.15, metalness: 0.9 });
      } else if (tier === 'diamond') {
        plaqueMat = new THREE.MeshPhysicalMaterial({
          color: '#7dd3fc',
          metalness: 0.35,
          roughness: 0.08,
          clearcoat: 1.0,
          iridescence: 1.0,
        });
        triMat = new THREE.MeshPhysicalMaterial({
          color: '#e0f2fe',
          metalness: 0.5,
          roughness: 0.05,
          clearcoat: 1.0,
        });
      } else if (tier === 'ruby') {
        plaqueMat = new THREE.MeshPhysicalMaterial({
          color: '#e11d48',
          metalness: 0.42,
          roughness: 0.1,
          clearcoat: 1.0,
          emissive: '#4c0519',
          emissiveIntensity: 0.35,
        });
        triMat = new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.12, metalness: 0.8 });
      } else if (tier === 'red_diamond') {
        plaqueMat = new THREE.MeshPhysicalMaterial({
          color: '#dc2626',
          metalness: 0.3,
          roughness: 0.06,
          clearcoat: 1.0,
          iridescence: 1.0,
          emissive: '#7f1d1d',
          emissiveIntensity: 0.4,
        });
        triMat = new THREE.MeshPhysicalMaterial({
          color: '#ffe4e6',
          metalness: 0.65,
          roughness: 0.06,
          clearcoat: 1.0,
        });
      } else if (tier === 'tigers_eye') {
        plaqueMat = new THREE.MeshPhysicalMaterial({
          color: '#b45309',
          metalness: 0.82,
          roughness: 0.22,
          clearcoat: 0.95,
          sheen: 1.0,
          sheenColor: new THREE.Color('#fcd34d'),
        });
        triMat = new THREE.MeshStandardMaterial({
          color: '#fde68a',
          roughness: 0.18,
          metalness: 0.9,
        });
      } else {
        // emerald_crown
        plaqueMat = new THREE.MeshPhysicalMaterial({
          color: '#10b981',
          metalness: 0.38,
          roughness: 0.08,
          clearcoat: 1.0,
          iridescence: 0.85,
          emissive: '#064e3b',
          emissiveIntensity: 0.42,
        });
        triMat = new THREE.MeshStandardMaterial({
          color: '#fbbf24',
          roughness: 0.14,
          metalness: 0.92,
        });
      }

      // Rounded plaque body
      const shape = new THREE.Shape();
      const pw = 0.78;
      const ph = 0.53;
      const r = 0.11;
      shape.moveTo(-pw + r, -ph);
      shape.lineTo(pw - r, -ph);
      shape.quadraticCurveTo(pw, -ph, pw, -ph + r);
      shape.lineTo(pw, ph - r);
      shape.quadraticCurveTo(pw, ph, pw - r, ph);
      shape.lineTo(-pw + r, ph);
      shape.quadraticCurveTo(-pw, ph, -pw, ph - r);
      shape.lineTo(-pw, -ph + r);
      shape.quadraticCurveTo(-pw, -ph, -pw + r, -ph);

      const plaqueGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.15,
        bevelEnabled: true,
        bevelSize: 0.028,
        bevelThickness: 0.028,
        bevelSegments: 3,
      });
      plaqueGeo.center();
      const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
      group.add(plaque);

      // Center play triangle
      const triShape = new THREE.Shape();
      triShape.moveTo(-0.18, -0.22);
      triShape.lineTo(0.26, 0);
      triShape.lineTo(-0.18, 0.22);
      triShape.closePath();
      const triGeo = new THREE.ExtrudeGeometry(triShape, {
        depth: 0.075,
        bevelEnabled: true,
        bevelSize: 0.014,
        bevelThickness: 0.014,
      });
      triGeo.center();
      const tri = new THREE.Mesh(triGeo, triMat);
      tri.position.z = 0.11;
      group.add(tri);

      scene.add(group);
      return group;
    };

    // Active 4 Play Button trophies (restore red_diamond, tigers_eye, emerald_crown on upper shelf when re-enabling all 7 missions)
    const trophies = [
      createPlayButton(-3.0, 0.48, 0, progression.unlockedSilver, 'silver'),
      createPlayButton(-1.0, 0.48, 0, progression.unlockedGold, 'gold'),
      createPlayButton(1.0, 0.48, 0, progression.unlockedDiamond, 'diamond'),
      createPlayButton(3.0, 0.48, 0, progression.unlockedRuby, 'ruby'),
    ];

    let frameId = 0;
    let disposed = false;
    const startTimeMs = performance.now();

    const tick = () => {
      if (disposed) return;
      const t = (performance.now() - startTimeMs) * 0.001;
      trophies.forEach((tr, i) => {
        tr.rotation.y = Math.sin(t * 1.1 + i * 0.7) * 0.42;
      });
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        frameId = window.setTimeout(tick, 90);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    progression.unlockedSilver,
    progression.unlockedGold,
    progression.unlockedDiamond,
    progression.unlockedRuby,
    progression.unlockedRedDiamond,
    progression.unlockedTigersEye,
    progression.unlockedEmeraldCrown,
  ]);

  const allItems = [
    {
      title: 'Silver Play Button',
      subs: '100K Subs',
      unlocked: progression.unlockedSilver,
      reward: 'Silver Trail Effect',
      color: 'text-slate-200',
    },
    {
      title: 'Gold Play Button',
      subs: '1M Subs',
      unlocked: progression.unlockedGold,
      reward: 'Golden Hit-Sparks',
      color: 'text-amber-400',
    },
    {
      title: 'Diamond Play Button',
      subs: '10M Subs',
      unlocked: progression.unlockedDiamond,
      reward: 'Diamond Fighter Skins',
      color: 'text-sky-300',
    },
    {
      title: 'Ruby Play Button',
      subs: '50M Subs',
      unlocked: progression.unlockedRuby,
      reward: 'Crimson Ruby Sparks',
      color: 'text-rose-400',
    },
    {
      title: 'Red Diamond Play Button',
      subs: '100M Subs',
      unlocked: progression.unlockedRedDiamond,
      reward: 'Red Diamond Skins',
      color: 'text-red-400',
    },
    {
      title: "Tiger's Eye Play Button",
      subs: '250M Subs',
      unlocked: progression.unlockedTigersEye,
      reward: 'Amber Dash Trail',
      color: 'text-amber-500',
    },
    {
      title: 'Emerald Crown Play Button',
      subs: '500M Subs',
      unlocked: progression.unlockedEmeraldCrown,
      reward: 'Emerald Aura & Skin',
      color: 'text-emerald-400',
    },
  ];
  // Keep the 4 active Play Button trophies shown; restore all 7 when re-enabling ALL_MISSIONS
  const items = allItems.slice(0, 4);
  const unlockedCount = items.filter((item) => item.unlocked).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-4xl rounded-xl border border-white/15 bg-[#0d111a] p-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold text-white">Creator Trophy Shelf</h2>
            <span className="rounded bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-xs font-extrabold text-amber-300">
              {unlockedCount}/{items.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          ref={mountRef}
          className="mt-4 h-72 w-full overflow-hidden rounded-lg border border-white/10 bg-[#090c14]"
        />

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <div
              key={item.title}
              className={`rounded-lg border p-3 ${
                item.unlocked
                  ? 'border-amber-500/40 bg-white/5'
                  : 'border-white/10 bg-white/[0.02] opacity-70'
              }`}
            >
              <div className={`font-display text-xs font-bold ${item.color}`}>{item.title}</div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                {item.subs} · {item.unlocked ? 'Unlocked' : 'Locked'}
              </div>
              <div className="mt-1 text-[11px] text-slate-300">Reward: {item.reward}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
