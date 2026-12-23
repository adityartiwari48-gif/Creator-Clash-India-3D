import { useEffect } from 'react';
import {
  Award,
  BarChart3,
  Crown,
  Flame,
  Gamepad2,
  Globe,
  Info,
  ListChecks,
  LogIn,
  Music,
  Settings,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundManager } from '../audio/soundEngine';
import { FighterId } from '../types/game';
import { getFighterById } from '../data/presets';
import { useFighterPortraitUrl } from '../utils/facePortrait';

interface TitleScreenProps {
  modalOpen?: boolean;
  sfxMuted: boolean;
  musicMuted: boolean;
  userDisplayName?: string | null;
  profileAvatarId?: FighterId;
  isSignedIn?: boolean;
  isOwnerAdmin?: boolean;
  showAuthControls?: boolean;
  onStartMode: (mode: 'versus_ai' | 'training') => void;
  onOpenPlayOnline: () => void;
  onOpenMissions: () => void;
  onOpenQuests: () => void;
  claimableQuestCount?: number;
  playerLevel?: number;
  onOpenTournament: () => void;
  onOpenTrophyShelf: () => void;
  onOpenSettings: () => void;
  onOpenRateUs: () => void;
  onOpenAboutOwner: () => void;
  onOpenOwnerStats: () => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
}

export function TitleScreen({
  modalOpen = false,
  sfxMuted,
  musicMuted,
  userDisplayName,
  profileAvatarId = 'sourav_joshi',
  isSignedIn = false,
  isOwnerAdmin = false,
  showAuthControls = false,
  onStartMode,
  onOpenPlayOnline,
  onOpenMissions,
  onOpenQuests,
  claimableQuestCount = 0,
  playerLevel = 1,
  onOpenTournament,
  onOpenTrophyShelf,
  onOpenSettings,
  onOpenRateUs,
  onOpenAboutOwner,
  onOpenOwnerStats,
  onOpenAuth,
  onOpenProfile,
  onToggleSfx,
  onToggleMusic,
}: TitleScreenProps) {
  const profileFighter = getFighterById(profileAvatarId);
  const profileAvatarUrl = useFighterPortraitUrl(profileFighter);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        soundManager.unlock();
        soundManager.playUiSelect();
        onStartMode('versus_ai');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, onStartMode]);

  const handlePrimaryStart = () => {
    soundManager.unlock();
    soundManager.playUiSelect();
    onStartMode('versus_ai');
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Subtle Top Utility Strip (keeps sky & stadium stage completely open) */}
      <header className="flex items-start justify-between gap-4 px-4 pt-3.5 sm:px-6 sm:pt-4">
        <div className="pointer-events-auto flex items-center gap-3 text-xs font-semibold text-white/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
          <span className="font-display text-sm sm:text-base font-bold tracking-wide text-white whitespace-nowrap shrink-0">
            Creator Clash India 3D
          </span>
        </div>

        <nav className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onOpenTournament();
            }}
            className="flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-black/55 px-2.5 py-1.5 text-amber-200 hover:bg-black/75 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Crown className="h-3.5 w-3.5 text-amber-400" />
            <span>Aaj Ka Hungama</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onOpenQuests();
            }}
            aria-label="Daily Quests and Achievements"
            className={`relative flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              claimableQuestCount > 0
                ? 'border-amber-300 bg-amber-500/25 text-amber-100 hover:bg-amber-500/35'
                : 'border-white/15 bg-black/50 text-slate-100 hover:bg-black/75'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">Quests</span>
            <span className="rounded bg-amber-400/20 px-1 text-[9px] font-black text-amber-300">
              LV{playerLevel}
            </span>
            {claimableQuestCount > 0 && (
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white">
                {claimableQuestCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onOpenMissions();
            }}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-slate-100 hover:bg-black/75 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Missions</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onOpenTrophyShelf();
            }}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-slate-100 hover:bg-black/75 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Award className="h-3.5 w-3.5 text-sky-300" />
            <span className="hidden md:inline">Trophies</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onOpenRateUs();
            }}
            aria-label="Rate Us"
            className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-black/55 px-2.5 py-1.5 text-amber-200 hover:bg-amber-500/20 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span className="hidden sm:inline">Rate Us</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onOpenAboutOwner();
            }}
            aria-label="About Owner"
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-slate-100 hover:bg-black/75 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Info className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden md:inline">About Owner</span>
          </button>
          {isOwnerAdmin && (
            <button
              type="button"
              onClick={() => {
                soundManager.unlock();
                soundManager.playUiSelect();
                onOpenOwnerStats();
              }}
              aria-label="Owner Stats"
              className="flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-950/65 px-2.5 py-1.5 text-emerald-200 hover:bg-emerald-900/75 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BarChart3 className="h-3.5 w-3.5 text-emerald-300" />
              <span className="hidden sm:inline">Owner Stats</span>
            </button>
          )}
          {showAuthControls &&
            (isSignedIn ? (
              <button
                type="button"
                onClick={() => {
                  soundManager.unlock();
                  soundManager.playUiSelect();
                  onOpenProfile();
                }}
                aria-label="Open Profile, Match History and Leaderboard"
                title={`@ ${userDisplayName || 'Player'} — Profile, Match History & Leaderboard`}
                className="flex items-center gap-1.5 rounded-full border border-amber-400/65 bg-[#1c130b]/90 pl-1 pr-3 py-1 text-amber-100 hover:bg-[#2c1e11] hover:border-amber-300 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_0_12px_rgba(245,158,11,0.2)]"
              >
                <img
                  src={profileAvatarUrl}
                  alt={userDisplayName || 'Player'}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded-full border border-amber-300/80 object-cover object-top"
                />
                <span className="max-w-[130px] truncate font-bold">
                  @ {userDisplayName || 'Player'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundManager.unlock();
                  soundManager.playUiSelect();
                  onOpenAuth();
                }}
                aria-label="Sign In"
                className="flex items-center gap-1.5 rounded-lg border border-sky-400/45 bg-black/55 px-2.5 py-1.5 text-sky-200 hover:bg-black/75 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5 text-sky-300" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            ))}
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onOpenSettings();
            }}
            aria-label="Open Settings"
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-slate-100 hover:bg-black/75 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5 text-sky-300" />
            <span className="hidden sm:inline">Settings</span>
          </button>
          <button
            type="button"
            onClick={onToggleSfx}
            aria-label="Toggle SFX"
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-slate-100 hover:bg-black/75 whitespace-nowrap shrink-0 cursor-pointer"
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
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-slate-100 hover:bg-black/75 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Music className={`h-3.5 w-3.5 ${musicMuted ? 'text-rose-400' : 'text-sky-400'}`} />
          </button>
        </nav>
      </header>

      {/* Center Open-Stage Hero Typography (flanked by live 3D creators) */}
      <div
        onClick={handlePrimaryStart}
        className="pointer-events-auto mx-auto flex max-w-4xl -translate-y-3 sm:-translate-y-4 flex-col items-center px-4 text-center cursor-pointer select-none"
      >
        <h1 className="font-display italic font-bold uppercase tracking-tight leading-[0.88]">
          <span
            className="block bg-gradient-to-b from-amber-50 via-amber-300 to-orange-400 bg-clip-text text-transparent text-[clamp(2.35rem,6.4vw,5.25rem)]"
            style={{ filter: 'drop-shadow(0 6px 0 rgba(10, 12, 20, 0.92)) drop-shadow(0 12px 24px rgba(0, 0, 0, 0.72))' }}
          >
            CREATOR CLASH
          </span>
          <span
            className="block bg-gradient-to-b from-white via-sky-300 to-blue-500 bg-clip-text text-transparent text-[clamp(2.35rem,6.4vw,5.25rem)]"
            style={{ filter: 'drop-shadow(0 6px 0 rgba(10, 12, 20, 0.92)) drop-shadow(0 12px 24px rgba(0, 0, 0, 0.72))' }}
          >
            INDIA -3D
          </span>
        </h1>

        <p
          className="font-display mt-3 text-sm sm:text-lg md:text-xl font-bold uppercase tracking-[0.34em] text-amber-200"
          style={{ textShadow: '0 3px 10px rgba(0,0,0,0.95), 0 1px 0 rgba(0,0,0,0.9)' }}
        >
          THE GREAT PLAY BUTTON FIGHT
        </p>
      </div>

      {/* Bottom Start Prompt & Quick Mode Controls over Scrim */}
      <div className="pointer-events-auto w-full bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-3.5 pt-10 [@media(max-height:540px)]:pb-2 [@media(max-height:540px)]:pt-4 text-center">
        <button
          type="button"
          onClick={handlePrimaryStart}
          className="font-display text-xl sm:text-3xl [@media(max-height:540px)]:text-lg font-bold uppercase tracking-[0.12em] text-white transition-transform hover:scale-[1.03] hover:text-amber-300 active:scale-[0.98] cursor-pointer"
          style={{ textShadow: '0 3px 12px rgba(0,0,0,0.98), 0 1px 0 rgba(0,0,0,0.95)' }}
        >
          PRESS ENTER / CLICK TO START
        </button>

        <p
          className="mx-auto mt-1 max-w-3xl text-xs sm:text-sm [@media(max-height:540px)]:text-[11px] font-semibold text-slate-100"
          style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}
        >
          A free 3D fighting game in your browser: pick from 11 creators, beat the CPU, battle a friend online, or enter Aaj Ka Hungama.
        </p>

        <div className="mt-3 [@media(max-height:540px)]:mt-2 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onStartMode('versus_ai');
            }}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            1P vs CPU
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onOpenTournament();
            }}
            className="flex items-center gap-1.5 rounded-lg border border-amber-400/55 bg-black/55 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Crown className="h-3.5 w-3.5 text-amber-400" />
            Aaj Ka Hungama
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onOpenQuests();
            }}
            className="flex items-center gap-1.5 rounded-lg border border-amber-300/45 bg-black/55 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-100 hover:bg-amber-500/20 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ListChecks className="h-3.5 w-3.5 text-amber-300" />
            Daily Quests
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onOpenPlayOnline();
            }}
            className="flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-black/55 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-sky-200 hover:bg-sky-500/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-sky-300" />
            Play Online
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.unlock();
              soundManager.playUiSelect();
              onStartMode('training');
            }}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-black/55 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Flame className="h-3.5 w-3.5 text-emerald-300" />
            Combo Trials
          </button>
        </div>

        <p className="mt-2 text-[11px] font-medium text-slate-300/80">
          Creator parody &amp; arcade satire. Not officially affiliated with or endorsed by any creator.
        </p>
      </div>
    </div>
  );
}
