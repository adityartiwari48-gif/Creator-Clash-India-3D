import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Camera,
  Crown,
  Flame,
  Globe,
  HelpCircle,
  Music,
  Settings,
  Shuffle,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MISSIONS, SHOWDOWN_ARENAS, YOUTUBER_ROSTER } from '../data/presets';
import {
  AIDifficulty,
  ArenaId,
  FighterConfig,
  FighterId,
  MatchMode,
  ProgressionState,
} from '../types/game';
import { soundManager } from '../audio/soundEngine';
import { useFighterPortraitUrl } from '../utils/facePortrait';

function RosterSquareTile({
  fighter,
  isP1,
  isP2,
  p2BadgeLabel,
  onClick,
}: {
  fighter: FighterConfig;
  isP1: boolean;
  isP2: boolean;
  p2BadgeLabel: string;
  onClick: () => void;
}) {
  const portraitUrl = useFighterPortraitUrl(fighter);
  const rawPhotoUrl = fighter.hudPortrait?.imageUrl ?? fighter.realFaceCrop?.imageUrl;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative aspect-square w-full overflow-hidden rounded-lg border-2 bg-[#161820] text-left transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] cursor-pointer ${
        isP1 && isP2
          ? 'border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
          : isP1
            ? 'border-amber-400 shadow-[0_0_14px_rgba(245,158,11,0.45)]'
            : isP2
              ? 'border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.45)]'
              : 'border-white/20 hover:border-amber-300/70'
      }`}
      title={`${fighter.name} — SHAKTI: ${fighter.superName}`}
    >
      <img
        src={portraitUrl}
        alt={fighter.name}
        referrerPolicy="no-referrer"
        onError={(e) => {
          if (rawPhotoUrl && e.currentTarget.src !== new URL(rawPhotoUrl, window.location.href).href) {
            e.currentTarget.src = rawPhotoUrl;
          }
        }}
        className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
      />

      {/* Dark scrim at bottom for readable uppercase fighter name */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-1 pb-1 pt-4 text-center">
        <span className="font-display block truncate text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-white">
          {fighter.name}
        </span>
      </div>

      {/* Top Corner 1P / CPU Badges */}
      {(isP1 || isP2) && (
        <div className="pointer-events-none absolute inset-x-1 top-1 flex items-center justify-between gap-1">
          {isP1 ? (
            <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-slate-950 shadow">
              1P
            </span>
          ) : (
            <span />
          )}
          {isP2 && (
            <span className="rounded bg-sky-500 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-slate-950 shadow">
              {p2BadgeLabel}
            </span>
          )}
        </div>
      )}
    </button>
  );
}

interface CharacterSelectScreenProps {
  p1: FighterConfig;
  p2: FighterConfig;
  arenaId: ArenaId;
  mode: MatchMode;
  difficulty: AIDifficulty;
  randomCpu: boolean;
  faceZoom: boolean;
  modalOpen?: boolean;
  progression: ProgressionState;
  sfxMuted: boolean;
  musicMuted: boolean;
  onSelectP1: (id: FighterId) => void;
  onSelectP2: (id: FighterId) => void;
  onRandomizeCpu: () => void;
  onToggleRandomCpu: () => void;
  onToggleFaceZoom: () => void;
  onBackToTitle: () => void;
  onSelectArena: (id: ArenaId) => void;
  onSelectMode: (mode: 'versus_ai' | 'training') => void;
  onSelectDifficulty: (diff: AIDifficulty) => void;
  onOpenMissions: () => void;
  onOpenTournament: () => void;
  onOpenTrophyShelf: () => void;
  onOpenSettings: () => void;
  onToggleDiamondSkin: () => void;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onFindMatch: () => void;
  onPlayWithFriend: () => void;
  onStartClash: () => void;
}

const ARENA_SHORT_LABELS: Record<ArenaId, string> = {
  mumbai_rooftop: 'FAN FEST',
  creator_studio: 'STUDIO',
  gaming_expo: 'LAN EXPO',
};

export function CharacterSelectScreen({
  p1,
  p2,
  arenaId,
  mode,
  difficulty,
  randomCpu,
  faceZoom,
  modalOpen = false,
  progression,
  sfxMuted,
  musicMuted,
  onSelectP1,
  onSelectP2,
  onRandomizeCpu,
  onToggleRandomCpu,
  onToggleFaceZoom,
  onBackToTitle,
  onSelectArena,
  onSelectMode,
  onSelectDifficulty,
  onOpenMissions,
  onOpenTournament,
  onOpenTrophyShelf,
  onOpenSettings,
  onToggleDiamondSkin,
  onToggleSfx,
  onToggleMusic,
  onFindMatch,
  onPlayWithFriend,
  onStartClash,
}: CharacterSelectScreenProps) {
  const [pickTarget, setPickTarget] = useState<'p1' | 'p2'>('p1');
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const p1PortraitUrl = useFighterPortraitUrl(p1);
  const p2PortraitUrl = useFighterPortraitUrl(p2);

  const p2RoleLabel = mode === 'training' ? 'DUMMY' : 'CPU';

  const missionUnlockedMap = {
    silver: progression.unlockedSilver,
    gold: progression.unlockedGold,
    diamond: progression.unlockedDiamond,
    ruby: progression.unlockedRuby,
    red_diamond: progression.unlockedRedDiamond,
    tigers_eye: progression.unlockedTigersEye,
    emerald_crown: progression.unlockedEmeraldCrown,
  };
  const activeMissionCount = MISSIONS.length;
  const earnedPlayButtons = MISSIONS.filter((m) => missionUnlockedMap[m.id]).length;

  // Keyboard shortcuts: A/D P1 · W/S CPU/P2 · T Stage · 1/2/3 Difficulty · Enter Fight
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpen) return;
      if (showHowToPlay) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setShowHowToPlay(false);
        }
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        const idx = YOUTUBER_ROSTER.findIndex((f) => f.id === p1.id);
        const prev = YOUTUBER_ROSTER[(idx - 1 + YOUTUBER_ROSTER.length) % YOUTUBER_ROSTER.length];
        soundManager.unlock();
        onSelectP1(prev.id);
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        const idx = YOUTUBER_ROSTER.findIndex((f) => f.id === p1.id);
        const next = YOUTUBER_ROSTER[(idx + 1) % YOUTUBER_ROSTER.length];
        soundManager.unlock();
        onSelectP1(next.id);
      } else if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        const idx = YOUTUBER_ROSTER.findIndex((f) => f.id === p2.id);
        const prev = YOUTUBER_ROSTER[(idx - 1 + YOUTUBER_ROSTER.length) % YOUTUBER_ROSTER.length];
        soundManager.unlock();
        onSelectP2(prev.id);
      } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        e.preventDefault();
        const idx = YOUTUBER_ROSTER.findIndex((f) => f.id === p2.id);
        const next = YOUTUBER_ROSTER[(idx + 1) % YOUTUBER_ROSTER.length];
        soundManager.unlock();
        onSelectP2(next.id);
      } else if (e.code === 'KeyT') {
        const idx = SHOWDOWN_ARENAS.findIndex((a) => a.id === arenaId);
        const next = SHOWDOWN_ARENAS[(idx + 1) % SHOWDOWN_ARENAS.length];
        soundManager.playUiSelect();
        onSelectArena(next.id);
      } else if (e.code === 'Digit1') {
        soundManager.playUiSelect();
        onSelectDifficulty('easy');
      } else if (e.code === 'Digit2') {
        soundManager.playUiSelect();
        onSelectDifficulty('medium');
      } else if (e.code === 'Digit3') {
        soundManager.playUiSelect();
        onSelectDifficulty('hard');
      } else if (e.code === 'Enter') {
        soundManager.playUiSelect();
        onStartClash();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    modalOpen,
    showHowToPlay,
    p1.id,
    p2.id,
    arenaId,
    onSelectP1,
    onSelectP2,
    onSelectArena,
    onSelectDifficulty,
    onStartClash,
  ]);

  const handleRandomTile = () => {
    soundManager.unlock();
    soundManager.playUiSelect();
    if (pickTarget === 'p1') {
      const pool = YOUTUBER_ROSTER.filter((f) => f.id !== p1.id);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) onSelectP1(pick.id);
    } else {
      onRandomizeCpu();
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between overflow-hidden">
      {/* Top Row: Left Quick Stack · Center Headline · Right Trophy & Settings Cluster */}
      <div className="relative flex shrink-0 items-start [@media(max-height:540px)]:items-center justify-between px-3 pt-2.5 sm:px-5 sm:pt-3 [@media(max-height:540px)]:px-2 [@media(max-height:540px)]:pt-1.5 [@media(max-height:540px)]:pb-0.5">
        {/* Top-Left Utility Column */}
        <div className="pointer-events-auto flex flex-col [@media(max-height:540px)]:flex-row items-start [@media(max-height:540px)]:items-center gap-1.5 z-20">
          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onBackToTitle();
            }}
            className="flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-black/65 px-3 py-1 text-xs font-bold text-amber-100 hover:bg-black/85 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-amber-300" />
            <span>Creator Clash</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              setShowHowToPlay(true);
            }}
            className="flex items-center gap-1.5 rounded-full border border-white/25 bg-black/65 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white hover:bg-black/85 whitespace-nowrap cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5 text-amber-300" />
            <span>How To Play</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onOpenMissions();
            }}
            className="flex items-center gap-1.5 rounded-full border border-rose-300/50 bg-gradient-to-r from-rose-700 to-red-600 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white shadow hover:brightness-110 whitespace-nowrap cursor-pointer"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-200" />
            <span className="[@media(max-height:480px)]:hidden">Play Buttons</span>
            <span className="rounded bg-amber-300 px-1 py-0.5 text-[10px] font-black text-slate-950">
              {earnedPlayButtons}/{activeMissionCount}
            </span>
          </button>
        </div>

        {/* Top-Center Stylized Header */}
        <div className="pointer-events-none absolute inset-x-0 top-2 [@media(max-height:540px)]:top-1.5 flex flex-col items-center text-center">
          <h1
            className="font-display italic font-bold uppercase tracking-wide bg-gradient-to-b from-amber-50 via-amber-200 to-orange-400 bg-clip-text text-transparent text-[clamp(1.35rem,3.1vw,2.55rem)] [@media(max-height:540px)]:text-base leading-none px-4"
            style={{
              filter:
                'drop-shadow(0 4px 0 rgba(15, 10, 8, 0.92)) drop-shadow(0 8px 18px rgba(0,0,0,0.75))',
            }}
          >
            SELECT YOUR CREATOR
          </h1>
        </div>

        {/* Top-Right Trophy Shelf, Title & Settings Cluster */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 z-20">
          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onOpenTrophyShelf();
            }}
            title="Open Trophy Shelf"
            className="flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-black/65 px-3 py-1 text-xs font-extrabold text-amber-200 hover:bg-black/85 whitespace-nowrap cursor-pointer"
          >
            <Award className="h-3.5 w-3.5 text-amber-400" />
            <span>{earnedPlayButtons}/{activeMissionCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onOpenTournament();
            }}
            className="hidden sm:flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-black/65 px-3 py-1 text-xs font-bold text-emerald-200 hover:bg-black/85 whitespace-nowrap cursor-pointer"
          >
            <Crown className="h-3.5 w-3.5 text-amber-300" />
            <span className="max-w-[140px] truncate">Aaj Ka Hungama</span>
          </button>

          <button
            type="button"
            onClick={onToggleSfx}
            aria-label="Toggle SFX"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white hover:bg-black/85 cursor-pointer"
          >
            {sfxMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            aria-label="Toggle Music"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white hover:bg-black/85 cursor-pointer"
          >
            <Music className={`h-3.5 w-3.5 ${musicMuted ? 'text-rose-400' : 'text-sky-400'}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onOpenSettings();
            }}
            aria-label="Settings"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/45 bg-black/65 text-amber-200 hover:bg-black/85 cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Center Selector Box Floating Between the Two Live 3D Creators */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto px-3 py-2 [@media(max-height:540px)]:px-2 [@media(max-height:540px)]:py-1">
        {/* Stylized VS emblem centered behind/above the selector panel */}
        <div
          aria-hidden="true"
          className="pointer-events-none mt-auto -mb-3 select-none font-display italic font-black text-4xl sm:text-5xl [@media(max-height:540px)]:hidden tracking-tighter text-orange-500/90"
          style={{
            textShadow: '0 4px 0 #1e0b05, 0 10px 24px rgba(0,0,0,0.85)',
          }}
        >
          VS
        </div>

        <div className="pointer-events-auto mb-auto [@media(max-height:540px)]:my-auto w-full max-w-[540px] [@media(max-height:540px)]:max-w-[650px] rounded-2xl border border-amber-500/45 bg-[#120e0b]/92 p-3 sm:p-3.5 [@media(max-height:540px)]:p-2 shadow-[0_24px_60px_rgba(0,0,0,0.82)]">
          {/* Compact P1 vs CPU summary shown only on short landscape phones where corner nameplates hide */}
          <div className="hidden [@media(max-height:540px)]:flex items-center justify-between gap-2 mb-1.5 px-1 text-[10px] font-extrabold uppercase tracking-wide">
            <span className="truncate text-amber-300">1P: {p1.name}</span>
            <span className="text-orange-400">VS</span>
            <span className="flex items-center gap-1.5 truncate text-sky-300">
              <span>{p2RoleLabel}: {p2.name}</span>
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onRandomizeCpu();
                }}
                aria-label="Shuffle opponent"
                className="rounded border border-sky-400/50 bg-sky-500/15 px-1.5 py-0.5 text-[9px] text-sky-200 cursor-pointer"
              >
                <Shuffle className="inline h-2.5 w-2.5" />
              </button>
            </span>
          </div>

          {/* 1P PLAY AS | CPU FIGHT AGAINST Switcher Tabs */}
          <div className="grid grid-cols-2 gap-2 [@media(max-height:540px)]:gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                setPickTarget('p1');
              }}
              className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-1.5 [@media(max-height:540px)]:py-1 text-xs sm:text-sm [@media(max-height:540px)]:text-[11px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                pickTarget === 'p1'
                  ? 'border-amber-400 bg-amber-500/20 text-white shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                  : 'border-white/15 bg-white/[0.04] text-slate-400 hover:text-white'
              }`}
            >
              <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                1P
              </span>
              <span>PLAY AS</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                setPickTarget('p2');
              }}
              className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-1.5 [@media(max-height:540px)]:py-1 text-xs sm:text-sm [@media(max-height:540px)]:text-[11px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                pickTarget === 'p2'
                  ? 'border-sky-400 bg-sky-500/20 text-white shadow-[0_0_16px_rgba(56,189,248,0.3)]'
                  : 'border-white/15 bg-white/[0.04] text-slate-400 hover:text-white'
              }`}
            >
              <span className="rounded bg-sky-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                {p2RoleLabel}
              </span>
              <span>FIGHT AGAINST</span>
            </button>
          </div>

          {/* Section Caption */}
          <div className="mt-2 mb-1.5 [@media(max-height:540px)]:mt-1 [@media(max-height:540px)]:mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/80">
            <span>CREATOR CLASH · 11 FIGHTERS</span>
            <button
              type="button"
              onClick={onToggleRandomCpu}
              className={`cursor-pointer ${
                randomCpu ? 'text-amber-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {randomCpu ? 'CPU: AUTO-RANDOM' : 'CPU: MANUAL'}
            </button>
          </div>

          {/* Clean Square Portrait Grid (11 Final Creators + ? RANDOM Tile = 12 tiles, exact 2x6 on landscape phones) */}
          <div className="grid grid-cols-4 sm:grid-cols-5 [@media(max-height:540px)]:grid-cols-6 gap-1.5 sm:gap-2 [@media(max-height:540px)]:gap-1 max-h-[38vh] [@media(max-height:540px)]:max-h-[42vh] overflow-y-auto pr-0.5">
            {YOUTUBER_ROSTER.map((fighter) => (
              <RosterSquareTile
                key={fighter.id}
                fighter={fighter}
                isP1={fighter.id === p1.id}
                isP2={fighter.id === p2.id}
                p2BadgeLabel={p2RoleLabel}
                onClick={() => {
                  soundManager.unlock();
                  if (pickTarget === 'p1') onSelectP1(fighter.id);
                  else onSelectP2(fighter.id);
                }}
              />
            ))}

            {/* 12th Tile: ? RANDOM */}
            <button
              type="button"
              onClick={handleRandomTile}
              className="group relative aspect-square w-full overflow-hidden rounded-lg border-2 border-dashed border-amber-400/50 bg-[#1a1512] flex flex-col items-center justify-center gap-0.5 text-amber-200 hover:border-amber-300 hover:bg-amber-500/15 transition-colors cursor-pointer"
              title={`Pick Random ${pickTarget === 'p1' ? 'P1' : p2RoleLabel}`}
            >
              <span className="font-display text-2xl font-black leading-none text-amber-300 group-hover:scale-110 transition-transform">
                ?
              </span>
              <span className="font-display text-[10px] font-bold uppercase tracking-wider text-white">
                RANDOM
              </span>
            </button>
          </div>

          {/* Stage + Mode + CPU Difficulty Rows */}
          <div className="mt-2.5 [@media(max-height:540px)]:mt-1.5 flex flex-wrap items-center justify-center gap-1.5 [@media(max-height:540px)]:gap-1 text-[11px] [@media(max-height:540px)]:text-[10px] font-extrabold uppercase tracking-wider">
            <span className="text-slate-400 mr-1 [@media(max-height:540px)]:mr-0.5">STAGE</span>
            {SHOWDOWN_ARENAS.map((a) => {
              const active = arenaId === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    soundManager.playUiSelect();
                    onSelectArena(a.id);
                  }}
                  className={`rounded-md border px-2.5 py-1 [@media(max-height:540px)]:px-2 [@media(max-height:540px)]:py-0.5 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-white/[0.04] text-slate-300 hover:text-white'
                  }`}
                >
                  {ARENA_SHORT_LABELS[a.id]}
                </button>
              );
            })}
          </div>

          {/* Mode + CPU Difficulty Row */}
          <div className="mt-1.5 [@media(max-height:540px)]:mt-1 flex flex-wrap items-center justify-center gap-2 [@media(max-height:540px)]:gap-1.5 text-[11px] [@media(max-height:540px)]:text-[10px] font-extrabold uppercase tracking-wider">
            <div className="flex items-center gap-1">
              <span className="text-slate-400 mr-0.5">MODE</span>
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onSelectMode('versus_ai');
                }}
                className={`rounded-md border px-2 py-0.5 cursor-pointer ${
                  mode === 'versus_ai' || mode === 'mission' || mode === 'online_2p'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-white/[0.04] text-slate-300 hover:text-white'
                }`}
              >
                1P VS CPU
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onSelectMode('training');
                }}
                className={`rounded-md border px-2 py-0.5 cursor-pointer ${
                  mode === 'training'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/15 bg-white/[0.04] text-slate-300 hover:text-white'
                }`}
              >
                COMBO DOJO
              </button>
            </div>

            {mode !== 'training' && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-slate-400 mr-0.5">CPU</span>
                {(['easy', 'medium', 'hard', 'impossible'] as AIDifficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      soundManager.playUiSelect();
                      onSelectDifficulty(d);
                    }}
                    className={`rounded-md border px-2 py-0.5 uppercase cursor-pointer ${
                      difficulty === d
                        ? d === 'impossible'
                          ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                          : 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/15 bg-white/[0.04] text-slate-300 hover:text-white'
                    }`}
                  >
                    {d === 'medium' ? 'NORMAL' : d}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bottom 3 Arcade Action Buttons matching reference: FIND MATCH | PLAY WITH A FRIEND | FIGHT! */}
          <div className="mt-3 [@media(max-height:540px)]:mt-1.5 grid grid-cols-3 gap-2 [@media(max-height:540px)]:gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundManager.unlock();
                soundManager.playUiSelect();
                onFindMatch();
              }}
              className="font-display flex items-center justify-center gap-1.5 rounded-xl border-2 border-amber-100/80 bg-gradient-to-b from-amber-400 via-orange-500 to-orange-600 px-2 py-2.5 [@media(max-height:540px)]:py-1.5 text-xs sm:text-base [@media(max-height:540px)]:text-xs font-black uppercase tracking-wide text-white shadow-[0_4px_0_rgba(124,45,18,0.85)] hover:brightness-110 active:translate-y-0.5 whitespace-nowrap cursor-pointer"
              style={{ textShadow: '0 2px 4px rgba(0,0,0,0.45)' }}
            >
              <Swords className="h-4 w-4 [@media(max-height:540px)]:h-3.5 [@media(max-height:540px)]:w-3.5 shrink-0" />
              <span className="truncate">FIND MATCH</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundManager.unlock();
                soundManager.playUiSelect();
                onPlayWithFriend();
              }}
              className="font-display flex items-center justify-center gap-1.5 rounded-xl border-2 border-sky-200/80 bg-gradient-to-b from-sky-400 via-blue-500 to-blue-700 px-2 py-2.5 [@media(max-height:540px)]:py-1.5 text-xs sm:text-sm [@media(max-height:540px)]:text-[11px] font-black uppercase tracking-wide text-white shadow-[0_4px_0_rgba(23,37,84,0.85)] hover:brightness-110 active:translate-y-0.5 whitespace-nowrap cursor-pointer"
              style={{ textShadow: '0 2px 4px rgba(0,0,0,0.45)' }}
            >
              <Globe className="h-4 w-4 [@media(max-height:540px)]:h-3.5 [@media(max-height:540px)]:w-3.5 shrink-0" />
              <span className="truncate">PLAY WITH A FRIEND</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundManager.unlock();
                soundManager.playUiSelect();
                onStartClash();
              }}
              className={`font-display flex items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-2.5 [@media(max-height:540px)]:py-1.5 text-base sm:text-xl [@media(max-height:540px)]:text-sm font-black uppercase tracking-wider text-white shadow-[0_4px_0_rgba(124,45,18,0.85)] hover:brightness-110 active:translate-y-0.5 whitespace-nowrap cursor-pointer ${
                mode === 'training'
                  ? 'border-emerald-100/80 bg-gradient-to-b from-emerald-400 to-teal-600 shadow-[0_4px_0_rgba(17,94,89,0.85)]'
                  : 'border-amber-100/80 bg-gradient-to-b from-amber-400 via-orange-500 to-orange-600'
              }`}
              style={{ textShadow: '0 2px 4px rgba(0,0,0,0.45)' }}
            >
              {mode === 'training' ? 'TRAIN!' : 'FIGHT!'}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Corner Nameplate Banners (hidden on short landscape phones to keep all selector buttons visible) */}
      <div className="flex shrink-0 [@media(max-height:540px)]:hidden items-end justify-between gap-3 px-0 pb-0">
        {/* Bottom-Left P1 Nameplate + Quick Toggles */}
        <div className="pointer-events-auto flex flex-col items-start max-w-[44%] sm:max-w-[380px]">
          <div className="mb-1.5 ml-3 flex flex-wrap items-center gap-1.5">
            {progression.unlockedDiamond && (
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onToggleDiamondSkin();
                }}
                className={`flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide cursor-pointer ${
                  progression.diamondSkinsEnabled
                    ? 'border-sky-300 bg-sky-500/30 text-sky-100'
                    : 'border-amber-400/50 bg-black/75 text-amber-200 hover:bg-black/90'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>Diamond Skin: {progression.diamondSkinsEnabled ? 'ON' : 'OFF'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                onToggleFaceZoom();
              }}
              className={`hidden sm:flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide cursor-pointer ${
                faceZoom
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-white/25 bg-black/75 text-slate-200 hover:text-white'
              }`}
            >
              <Camera className="h-3 w-3" />
              <span>{faceZoom ? 'Full Stage' : '3D Close-Up'}</span>
            </button>
          </div>

          <div className="flex w-full items-center gap-3 bg-gradient-to-r from-[#0a0f1a]/95 via-[#0f1626]/85 to-transparent border-t border-r border-amber-500/35 px-3.5 py-2.5 sm:px-4 sm:py-3">
            <div
              className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 overflow-hidden rounded-lg border-2 border-amber-400 shadow-lg"
              style={{ backgroundColor: p1.primaryColor }}
            >
              <img
                src={p1PortraitUrl}
                alt={p1.name}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const fallback = p1.hudPortrait?.imageUrl ?? p1.realFaceCrop?.imageUrl;
                  if (fallback && e.currentTarget.src !== new URL(fallback, window.location.href).href) {
                    e.currentTarget.src = fallback;
                  }
                }}
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-widest text-amber-400 truncate">
                1P · {p1.handle}
              </div>
              <div className="font-display italic font-bold uppercase text-xl sm:text-3xl leading-tight text-white truncate">
                {p1.name}
              </div>
              <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-300 truncate">
                SHAKTI · {p1.superName}
              </div>
              <div className="hidden sm:block text-[11px] text-slate-300 truncate">
                “{p1.superLine}”
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Right P2/CPU Nameplate + Quick Shuffle */}
        <div className="pointer-events-auto flex flex-col items-end text-right max-w-[44%] sm:max-w-[380px]">
          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onRandomizeCpu();
            }}
            className="mb-1.5 mr-3 flex items-center gap-1 rounded-full border border-sky-400/50 bg-black/75 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-200 hover:bg-black/90 cursor-pointer"
          >
            <Shuffle className="h-3 w-3" />
            <span>Shuffle {p2RoleLabel}</span>
          </button>

          <div className="flex w-full items-center gap-3 bg-gradient-to-l from-[#0a0f1a]/95 via-[#0f1626]/85 to-transparent border-t border-l border-sky-500/35 px-3.5 py-2.5 sm:px-4 sm:py-3">
            <div className="min-w-0 flex-1">
              <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-widest text-sky-400 truncate">
                {p2RoleLabel} · {p2.handle}
              </div>
              <div className="font-display italic font-bold uppercase text-xl sm:text-3xl leading-tight text-white truncate">
                {p2.name}
              </div>
              <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-300 truncate">
                SHAKTI · {p2.superName}
              </div>
              <div className="hidden sm:block text-[11px] text-slate-300 truncate">
                “{p2.superLine}”
              </div>
            </div>
            <div
              className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 overflow-hidden rounded-lg border-2 border-sky-400 shadow-lg"
              style={{ backgroundColor: p2.primaryColor }}
            >
              <img
                src={p2PortraitUrl}
                alt={p2.name}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const fallback = p2.hudPortrait?.imageUrl ?? p2.realFaceCrop?.imageUrl;
                  if (fallback && e.currentTarget.src !== new URL(fallback, window.location.href).href) {
                    e.currentTarget.src = fallback;
                  }
                }}
                className="h-full w-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </div>

      {/* How To Play Modal */}
      {showHowToPlay && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-amber-400/40 bg-[#10131c] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-amber-400" />
                <h2 className="font-display text-xl font-bold uppercase text-white">
                  How To Play Creator Clash
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowHowToPlay(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-slate-200">
              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
                <div className="font-bold uppercase tracking-wider text-amber-300 mb-1.5">
                  Controls (Laptop Keyboard · Auto Joystick on Phones)
                </div>
                <div className="grid grid-cols-2 gap-y-1.5 gap-x-3">
                  <div><strong className="text-white">A / D or ← / →</strong> — Move (Back = Guard)</div>
                  <div><strong className="text-white">W or ↑</strong> — Jump / Air Attacks</div>
                  <div><strong className="text-white">S or ↓</strong> — Crouch (+ F Punch / + G Sweep)</div>
                  <div><strong className="text-white">F</strong> — Punch (x3 Combo)</div>
                  <div><strong className="text-white">G</strong> — Kick / Flying Kick</div>
                  <div><strong className="text-emerald-300">Q</strong> — Grab (Kick→Punch / 3× Slam)</div>
                  <div><strong className="text-amber-300">H / Space</strong> — SHAKTI Super Move</div>
                </div>
                <p className="mt-2 text-[11px] text-slate-300">
                  On Android &amp; mobile phones, the virtual analog joystick and arcade buttons appear automatically during matches.
                </p>
              </div>

              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
                <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-sky-300 mb-1">
                  <Globe className="h-3.5 w-3.5" />
                  <span>Online Multiplayer</span>
                </div>
                <p className="text-slate-300">
                  Tap <strong>FIND MATCH</strong> to match with another online player, or{' '}
                  <strong>PLAY WITH A FRIEND</strong> to host a room and share the room code.
                </p>
              </div>

              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
                <div className="font-bold uppercase tracking-wider text-emerald-300 mb-1">
                  Roster Shortcuts
                </div>
                <p className="text-slate-300">
                  <strong>A / D</strong> Cycle 1P · <strong>W / S</strong> Cycle CPU ·{' '}
                  <strong>T</strong> Switch Stage · <strong>1 / 2 / 3</strong> Difficulty ·{' '}
                  <strong>Enter</strong> Fight!
                </p>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHowToPlay(false)}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
