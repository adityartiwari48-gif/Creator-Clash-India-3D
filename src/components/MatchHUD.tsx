import { memo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Film,
  Flame,
  Music,
  Pause,
  RotateCcw,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from './Icons';
import {
  ActiveMissionRun,
  ActiveTournamentRun,
  DailyTournamentReward,
  MatchHudSnapshot,
  MatchMode,
  MissionId,
  OnlineReactionEvent,
  OnlineReactionId,
} from '../types/game';
import { COMBO_CHALLENGES, MISSIONS, getFighterById } from '../data/presets';
import { soundManager } from '../audio/soundEngine';
import { useFighterPortraitUrl } from '../utils/facePortrait';
import { MobileJoystickControls } from './MobileJoystickControls';

const HudFighterPortrait = memo(function HudFighterPortrait({
  fighterId,
  fighterName,
  borderClass,
}: {
  fighterId: MatchHudSnapshot['p1']['id'];
  fighterName: string;
  borderClass: string;
}) {
  const cfg = getFighterById(fighterId);
  const faceUrl = useFighterPortraitUrl(cfg);
  return (
    <div
      className={`flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 shadow-lg ring-1 ring-black/60 ${borderClass}`}
      style={{ backgroundColor: cfg.primaryColor }}
    >
      <img
        src={faceUrl}
        alt={fighterName}
        loading="eager"
        decoding="sync"
        draggable={false}
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-top"
      />
    </div>
  );
});

interface MatchHUDProps {
  hud: MatchHudSnapshot;
  matchMode: MatchMode;
  localPlayerIndex?: 0 | 1;
  onlineRoomCode?: string | null;
  opponentRematchReady?: boolean;
  opponentLeftMessage?: string | null;
  onlineReaction?: OnlineReactionEvent | null;
  onSendReaction?: (id: OnlineReactionId) => void;
  onOpenMoves?: () => void;
  missionRun: ActiveMissionRun | null;
  newlyUnlockedTier: MissionId | null;
  tournamentRun: ActiveTournamentRun | null;
  newlyUnlockedTournamentReward: DailyTournamentReward | null;
  liveFps: number;
  showFpsCounter: boolean;
  sfxMuted: boolean;
  musicMuted: boolean;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onOpenPauseMenu: () => void;
  onJoystickMove: (mx: number, mz: number, blocking: boolean) => void;
  onBlockChange: (blocking: boolean) => void;
  onCombatButton: (btn: 'punch' | 'kick' | 'grab' | 'super') => void;
  onResetTraining?: () => void;
  onSelectTrainingChallenge?: (index: number) => void;
  onAdvanceMission: () => void;
  onAdvanceTournament: () => void;
  onOpenTournamentBracket: () => void;
  onRematch: () => void;
  onExitToMenu: () => void;
  onPlayKoReplay?: () => void;
  lastMatchCoinReward?: number;
}

export function MatchHUD({
  hud,
  matchMode,
  localPlayerIndex = 0,
  onlineRoomCode,
  opponentRematchReady = false,
  opponentLeftMessage = null,
  onlineReaction = null,
  onSendReaction,
  onOpenMoves,
  missionRun,
  newlyUnlockedTier,
  tournamentRun,
  newlyUnlockedTournamentReward,
  liveFps,
  showFpsCounter,
  sfxMuted,
  musicMuted,
  onToggleSfx,
  onToggleMusic,
  onOpenPauseMenu,
  onJoystickMove,
  onBlockChange,
  onCombatButton,
  onResetTraining,
  onSelectTrainingChallenge,
  onAdvanceMission,
  onAdvanceTournament,
  onOpenTournamentBracket,
  onRematch,
  onExitToMenu,
  onPlayKoReplay,
  lastMatchCoinReward = 0,
}: MatchHUDProps) {
  const [dojoExpanded, setDojoExpanded] = useState(false);
  const p1Pct = Math.max(0, Math.min(100, (hud.p1.health / Math.max(1, hud.p1.maxHealth)) * 100));
  const p2Pct = Math.max(0, Math.min(100, (hud.p2.health / Math.max(1, hud.p2.maxHealth)) * 100));
  const localFighter = localPlayerIndex === 1 ? hud.p2 : hud.p1;

  const activeMission = missionRun
    ? MISSIONS.find((m) => m.id === missionRun.missionId) || null
    : null;

  const isMissionStageComplete =
    hud.phase === 'match_end' &&
    missionRun !== null &&
    hud.winnerIndex === 0 &&
    missionRun.stageIndex + 1 < (activeMission?.opponentsCount || 0);

  const isTournamentStageComplete =
    hud.phase === 'match_end' &&
    matchMode === 'tournament' &&
    tournamentRun !== null &&
    hud.winnerIndex === 0 &&
    tournamentRun.roundIndex < 3;

  const isTournamentChampion =
    hud.phase === 'match_end' &&
    matchMode === 'tournament' &&
    tournamentRun !== null &&
    hud.winnerIndex === 0 &&
    tournamentRun.roundIndex === 3;

  const activeSuperIdx = hud.fighterBubbles.findIndex((b) => b.visible && b.kind === 'special');
  const isSuperCinematic = activeSuperIdx !== -1;
  const victoryBubble = hud.fighterBubbles.find((b) => b.visible && b.kind === 'victory') || null;
  const isKoReplay = Boolean(hud.koReplayActive);
  const isCinematicBar = hud.isFinalBlow || isSuperCinematic || isKoReplay;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 md:p-4">
      {/* Cinematic Slow-Motion Final Blow, KO Replay & Super Power Letterbox Bars */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 z-30 bg-black transition-all duration-300 ${
          isCinematicBar ? 'h-8 md:h-11 opacity-95' : 'h-0 opacity-0'
        }`}
      />
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-black transition-all duration-300 flex items-center justify-center ${
          isCinematicBar ? 'h-8 md:h-11 opacity-95' : 'h-0 opacity-0'
        }`}
      >
        {isKoReplay ? (
          <span className="font-display text-xs md:text-sm font-extrabold uppercase tracking-[0.35em] text-sky-300">
            K.O. HIGHLIGHT REPLAY
          </span>
        ) : hud.isFinalBlow ? (
          <span className="font-display text-xs md:text-sm font-extrabold uppercase tracking-[0.35em] text-amber-400">
            FINAL BLOW · SLOW-MO K.O.
          </span>
        ) : null}
      </div>

      {/* Top HUD Group (keeps compact mobile Combo Dojo bar pinned directly beneath Menu & health bars) */}
      <div className="flex w-full flex-col items-center">
        {/* Classic Arcade Top Broadcast HUD */}
        <div className="mx-auto flex w-full max-w-6xl items-start justify-between gap-2 md:gap-3">
        {/* Player 1 Portrait + Slanted Health & Shakti Super */}
        <div className="pointer-events-auto flex flex-1 items-start gap-2 rounded-xl border border-white/15 bg-[#090c14]/90 p-2 shadow-xl">
          <HudFighterPortrait
            fighterId={hud.p1.id}
            fighterName={hud.p1.name}
            borderClass="border-amber-400"
          />

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 truncate">
                <span className="font-display text-sm md:text-base font-extrabold uppercase tracking-wide text-white drop-shadow truncate">
                  {hud.p1.name}
                </span>
                {matchMode === 'online_2p' && localPlayerIndex === 0 && (
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950 shrink-0">
                    YOU
                  </span>
                )}
                {hud.p1.isBlocking && (
                  <span className="rounded border border-cyan-300/70 bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-cyan-200 shrink-0">
                    GUARD
                  </span>
                )}
                {hud.p1.isInvulnerable && (
                  <span className="rounded border border-emerald-300/70 bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-200 shrink-0">
                    WAKEUP
                  </span>
                )}
                <span className="flex items-center gap-0.5" aria-label="P1 Rounds Won">
                  {[0, 1].map((idx) => (
                    <Star
                      key={idx}
                      className={`h-3.5 w-3.5 ${
                        idx < hud.p1.roundsWon
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-amber-300 shrink-0">
                {hud.p1.health}/{hud.p1.maxHealth}
              </span>
            </div>

            <div className="mt-1 h-5 w-full -skew-x-12 overflow-hidden border-2 border-amber-400 bg-rose-950/90 shadow-lg">
              <div
                className="ml-auto h-full bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-500 transition-all duration-100"
                style={{ width: `${p1Pct}%` }}
              />
            </div>

            <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
              <div className="flex flex-1 items-center gap-1.5">
                <span className="text-[10px] font-extrabold tracking-wider text-amber-400">
                  SHAKTI
                </span>
                <div className="h-2.5 flex-1 -skew-x-12 overflow-hidden border border-white/25 bg-slate-900">
                  <div
                    className={`h-full transition-all duration-100 ${
                      hud.p1.superMeter >= 100
                        ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500'
                        : 'bg-sky-500'
                    }`}
                    style={{ width: `${hud.p1.superMeter}%` }}
                  />
                </div>
                <span
                  className={`font-mono-tabular text-[10px] font-bold ${
                    hud.p1.superMeter >= 100 ? 'text-amber-300 font-black' : 'text-slate-200'
                  }`}
                >
                  {hud.p1.superMeter >= 100 ? 'READY!' : `${hud.p1.superMeter}%`}
                </span>
              </div>
              {hud.p1.combo > 1 && (
                <span className="font-display text-xs font-extrabold text-amber-400 drop-shadow">
                  {hud.p1.combo}x ({hud.p1.comboDamage} DMG)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center KO / Timer Badge */}
        <div className="pointer-events-auto flex flex-col items-center rounded-xl border-2 border-amber-400 bg-[#090c14]/92 px-3.5 py-1.5 text-center shadow-xl shrink-0">
          {matchMode === 'training' ? (
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
              COMBO DOJO
            </div>
          ) : matchMode === 'tournament' && tournamentRun ? (
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
              {tournamentRun.roundNames[tournamentRun.roundIndex]} · {tournamentRun.roundIndex + 1}/4
            </div>
          ) : activeMission && missionRun ? (
            <div className="text-[10px] font-bold text-amber-400">
              {activeMission.tierName} · {missionRun.stageIndex + 1}/{activeMission.opponentsCount}
            </div>
          ) : (
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
              {hud.round >= 3 ? 'FINAL RD' : `RD ${hud.round}`} · {matchMode === 'online_2p' ? (onlineRoomCode ? `LIVE ${onlineRoomCode}` : 'ONLINE') : 'KO'}
            </div>
          )}
          <div className="font-display font-mono-tabular text-2xl md:text-3xl font-extrabold leading-none text-white mt-0.5">
            {matchMode === 'training' ? '∞' : hud.timerSeconds}
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                onOpenPauseMenu();
              }}
              className="flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <Pause className="h-2.5 w-2.5" />
              <span>Menu</span>
            </button>
            {showFpsCounter && (
              <span className="font-mono-tabular text-[10px] font-bold text-emerald-400">
                {liveFps > 0 ? `${liveFps} FPS` : '-- FPS'}
              </span>
            )}
          </div>
        </div>

        {/* Player 2 / Boss Portrait + Slanted Health & Shakti + Top-Right SFX [N] / BGM [M] */}
        <div className="pointer-events-auto flex flex-1 items-start gap-2 rounded-xl border border-white/15 bg-[#090c14]/90 p-2 shadow-xl">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="font-mono-tabular text-xs font-bold text-amber-300 shrink-0">
                {hud.p2.health}/{hud.p2.maxHealth}
              </span>
              <div className="flex items-center gap-1.5 truncate">
                {matchMode === 'training' ? (
                  <span className="text-[10px] font-extrabold text-emerald-400">DUMMY</span>
                ) : (
                  hud.p2.isBoss && (
                    <span className="text-[10px] font-extrabold text-rose-400">BOSS</span>
                  )
                )}
                <span className="flex items-center gap-0.5" aria-label="P2 Rounds Won">
                  {[0, 1].map((idx) => (
                    <Star
                      key={idx}
                      className={`h-3.5 w-3.5 ${
                        idx < hud.p2.roundsWon
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </span>
                {matchMode === 'online_2p' && localPlayerIndex === 1 && (
                  <span className="rounded bg-sky-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950 shrink-0">
                    YOU
                  </span>
                )}
                {hud.p2.isInvulnerable && (
                  <span className="rounded border border-emerald-300/70 bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-200 shrink-0">
                    WAKEUP
                  </span>
                )}
                {hud.p2.isBlocking && (
                  <span className="rounded border border-cyan-300/70 bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-cyan-200 shrink-0">
                    GUARD
                  </span>
                )}
                <span className="font-display text-sm md:text-base font-extrabold uppercase tracking-wide text-white drop-shadow truncate">
                  {hud.p2.name}
                </span>
              </div>
            </div>

            <div className="mt-1 h-5 w-full skew-x-12 overflow-hidden border-2 border-amber-400 bg-rose-950/90 shadow-lg">
              <div
                className="h-full bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 transition-all duration-100"
                style={{ width: `${p2Pct}%` }}
              />
            </div>

            <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
                  onClick={onToggleSfx}
                  className="flex items-center gap-1 rounded border border-white/15 bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:text-white cursor-pointer"
                >
                  {sfxMuted ? (
                    <VolumeX className="h-3 w-3 text-rose-400" />
                  ) : (
                    <Volume2 className="h-3 w-3 text-emerald-400" />
                  )}
                  N
                </button>
                <button
                  type="button"
                  aria-label={musicMuted ? 'Unmute Music' : 'Mute Music'}
                  onClick={onToggleMusic}
                  className="flex items-center gap-1 rounded border border-white/15 bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:text-white cursor-pointer"
                >
                  <Music className={`h-3 w-3 ${musicMuted ? 'text-rose-400' : 'text-sky-400'}`} />
                  M
                </button>
              </div>
              <div className="flex flex-1 items-center gap-1.5">
                <div className="h-2.5 flex-1 skew-x-12 overflow-hidden border border-white/25 bg-slate-900">
                  <div
                    className={`ml-auto h-full transition-all duration-100 ${
                      hud.p2.superMeter >= 100
                        ? 'bg-gradient-to-l from-amber-300 via-orange-400 to-rose-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${hud.p2.superMeter}%` }}
                  />
                </div>
                <span className="text-[10px] font-extrabold tracking-wider text-amber-400">
                  SHAKTI
                </span>
              </div>
            </div>
          </div>

          <HudFighterPortrait
            fighterId={hud.p2.id}
            fighterName={hud.p2.name}
            borderClass="border-rose-500"
          />
        </div>
        </div>

        {/* Mobile / Short Landscape Compact Combo Dojo Strip — always directly BELOW Menu & health bars, never covers Menu or joystick */}
        {matchMode === 'training' && hud.training && (() => {
          const chIdx = hud.training.challengeIndex;
          const ch = COMBO_CHALLENGES[chIdx] || COMBO_CHALLENGES[0];
          const isCleared = hud.training.completedIds.includes(ch.id);
          return (
            <div className="pointer-events-auto relative z-20 mt-1.5 w-[min(94vw,460px)] rounded-lg border border-emerald-400/50 bg-[#090c14]/92 px-2.5 py-1.5 shadow-xl lg:hidden [@media(min-height:640px)]:hidden">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDojoExpanded((v) => !v)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
                >
                  <Flame className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="font-display shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                    {chIdx + 1}/{COMBO_CHALLENGES.length}
                  </span>
                  {isCleared && (
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                  )}
                  <span className="truncate font-mono-tabular text-[10px] font-bold text-amber-200">
                    {ch.sequenceLabels.join(' → ')}
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-amber-300">
                    {hud.p1.combo}/{ch.targetHits}
                  </span>
                  <button
                    type="button"
                    aria-label="Previous Combo Challenge"
                    onClick={() =>
                      onSelectTrainingChallenge?.(
                        (chIdx - 1 + COMBO_CHALLENGES.length) % COMBO_CHALLENGES.length
                      )
                    }
                    className="rounded border border-white/15 bg-white/5 p-0.5 text-slate-300 hover:bg-white/15 cursor-pointer"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next Combo Challenge"
                    onClick={() =>
                      onSelectTrainingChallenge?.((chIdx + 1) % COMBO_CHALLENGES.length)
                    }
                    className="rounded border border-white/15 bg-white/5 p-0.5 text-slate-300 hover:bg-white/15 cursor-pointer"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Reset Dummy"
                    onClick={() => onResetTraining?.()}
                    className="rounded border border-sky-400/45 bg-sky-500/15 p-0.5 text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                  {onOpenMoves && (
                    <button
                      type="button"
                      aria-label="Moves"
                      onClick={() => {
                        soundManager.playUiSelect();
                        onOpenMoves();
                      }}
                      className="rounded border border-amber-400/45 bg-amber-500/15 p-0.5 text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                    >
                      <BookOpen className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              {hud.training.justCompletedTitle && (
                <div className="mt-1 rounded border border-emerald-400 bg-emerald-500/20 px-2 py-0.5 text-center text-[10px] font-extrabold text-emerald-200">
                  CLEARED: {hud.training.justCompletedTitle}!
                </div>
              )}
              {dojoExpanded && (
                <div className="mt-1.5 border-t border-white/10 pt-1.5 text-[10px]">
                  <div className="font-display font-bold text-white">{ch.title}</div>
                  <div className="text-slate-300">{ch.hint}</div>
                  <div className="mt-1 flex items-center justify-between font-mono-tabular text-slate-200">
                    <span>DMG {hud.p1.comboDamage}/{ch.targetDamage}</span>
                    <span>Last {hud.training.lastHitDamage}</span>
                    <span className="text-sky-300">Best {hud.training.bestCombo}x · {hud.training.bestDamage}</span>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Floating 3D-Projected In-Match Speech Bubbles + Top-Anchored Super Dialogue Banner */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        {hud.fighterBubbles.map((b, idx) => {
          if (!b.visible || !b.text) return null;
          const isSpecial = b.kind === 'special';
          if (isSpecial) {
            const isLeft = idx === 0;
            const caster = isLeft ? hud.p1 : hud.p2;
            return (
              <div
                key={`${idx}-${b.kind}`}
                className={`fixed top-[92px] md:top-[104px] z-30 w-[min(44vw,320px)] ${
                  isLeft ? 'left-2.5 md:left-5' : 'right-2.5 md:right-5'
                }`}
              >
                <div
                  className={`flex items-center gap-2.5 rounded-xl border-2 border-amber-400 px-2.5 py-1.5 shadow-[0_0_24px_rgba(251,191,36,0.4),0_10px_24px_rgba(0,0,0,0.82)] ${
                    isLeft
                      ? 'flex-row bg-gradient-to-r from-[#090d16]/95 via-[#2a1503]/92 to-[#090d16]/85'
                      : 'flex-row-reverse bg-gradient-to-l from-[#090d16]/95 via-[#2a1503]/92 to-[#090d16]/85'
                  }`}
                >
                  <HudFighterPortrait
                    fighterId={caster.id}
                    fighterName={caster.name}
                    borderClass="border-amber-400"
                  />
                  <div className={`min-w-0 flex-1 ${isLeft ? 'text-left' : 'text-right'}`}>
                    <div
                      className={`flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.14em] text-amber-300 ${
                        isLeft ? 'justify-start' : 'justify-end'
                      }`}
                    >
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] text-slate-950 leading-none">
                        SHAKTI
                      </span>
                      <span className="truncate">{b.speakerName}</span>
                    </div>
                    {b.superTitle && (
                      <div className="font-display italic text-xs md:text-sm font-black uppercase leading-tight text-amber-300 drop-shadow truncate">
                        {b.superTitle}
                      </div>
                    )}
                    <div className="font-display text-[11px] md:text-xs font-bold leading-snug text-white break-words">
                      “{b.text}”
                    </div>
                  </div>
                </div>
              </div>
            );
          }
          if (b.kind === 'victory') {
            // Victory dialogue renders cleanly at the bottom edge so it never covers the winning fighter's emote/taunt
            return null;
          }
          return (
            <div
              key={`${idx}-${b.kind}`}
              className="absolute flex flex-col items-center transition-[left,top] duration-75"
              style={{
                left: `clamp(118px, ${b.xPct}%, calc(100vw - 118px))`,
                top: `clamp(102px, calc(${b.yPct}% - 78px), 44vh)`,
                transform: 'translateX(-50%)',
                maxWidth: '240px',
              }}
            >
              <div
                className="relative w-full rounded-2xl border-2 bg-white px-3.5 py-2 text-slate-950 shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
                style={{ borderColor: b.accentColor }}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                  <span className="truncate">{b.speakerName}</span>
                </div>
                <div className="font-display mt-0.5 text-xs md:text-sm font-extrabold leading-snug text-slate-950">
                  “{b.text}”
                </div>
                {/* Comic Bubble Tail */}
                <div
                  className="absolute -bottom-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 bg-white"
                  style={{ borderColor: b.accentColor }}
                />
              </div>
            </div>
          );
        })}

        {/* Floating Arcade Move & Patki Comic Callouts (open floating text, no box) */}
        {hud.floatingCallouts?.map((fc) => {
          const isBig = fc.kind === 'patki' || fc.kind === 'super';
          return (
            <div
              key={fc.id}
              className="pointer-events-none absolute"
              style={{
                left: `clamp(84px, ${fc.xPct}%, calc(100vw - 84px))`,
                top: `clamp(108px, ${fc.yPct}%, 72vh)`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <div
                className={`animate-floating-callout font-display whitespace-nowrap italic font-black uppercase tracking-wider ${
                  isBig
                    ? 'comic-text-stroke-lg text-2xl sm:text-3xl md:text-4xl'
                    : 'comic-text-stroke text-base sm:text-lg md:text-xl'
                }`}
                style={{ color: fc.color }}
              >
                {fc.text}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Side-of-Screen Classic Arcade Combo Counters (clean outlined text, no box) */}
      {hud.phase === 'fighting' && hud.p1.combo >= 2 && (
        <div
          key={`p1-combo-${hud.p1.combo}`}
          className="pointer-events-none fixed left-3 md:left-6 top-[32%] md:top-[30%] z-25 -translate-y-1/2"
        >
          <div className="animate-combo-pop -skew-x-12">
            <div className="font-display comic-text-stroke-lg text-3xl sm:text-4xl md:text-5xl font-black italic leading-none text-amber-300">
              {hud.p1.combo} HITS!
            </div>
            <div className="mt-0.5 font-mono-tabular comic-text-stroke text-xs sm:text-sm font-black uppercase tracking-wider text-white">
              {hud.p1.comboDamage} DMG
            </div>
          </div>
        </div>
      )}
      {hud.phase === 'fighting' && hud.p2.combo >= 2 && (
        <div
          key={`p2-combo-${hud.p2.combo}`}
          className="pointer-events-none fixed right-3 md:right-6 top-[32%] md:top-[30%] z-25 -translate-y-1/2 text-right"
        >
          <div className="animate-combo-pop skew-x-12">
            <div className="font-display comic-text-stroke-lg text-3xl sm:text-4xl md:text-5xl font-black italic leading-none text-rose-300">
              {hud.p2.combo} HITS!
            </div>
            <div className="mt-0.5 font-mono-tabular comic-text-stroke text-xs sm:text-sm font-black uppercase tracking-wider text-white">
              {hud.p2.comboDamage} DMG
            </div>
          </div>
        </div>
      )}

      {/* Cinematic 0.6s SHAKTI Freeze-Frame Comic Title (open floating text, no box) */}
      {hud.superFreezeActive && (
        <div className="pointer-events-none fixed inset-x-0 top-[92px] md:top-[108px] z-30 flex justify-center px-3">
          <div className="animate-super-comic text-center max-w-[92vw]">
            <div className="comic-text-stroke text-[11px] sm:text-xs font-black uppercase tracking-[0.32em] text-amber-300">
              SHAKTI SUPER
            </div>
            <div
              className="font-display comic-text-stroke-lg text-3xl sm:text-5xl md:text-6xl font-black italic uppercase tracking-wide leading-tight"
              style={{ color: hud.superBannerAccent || '#fbbf24' }}
            >
              {hud.superBannerTitle || 'SHAKTI SUPER!'}
            </div>
          </div>
        </div>
      )}

      {/* Combo Challenge Training Overlay: Full side-docked card on tall desktop screens only (mobile strip is anchored directly under top HUD above) */}
      {matchMode === 'training' && hud.training && (() => {
        const chIdx = hud.training.challengeIndex;
        const ch = COMBO_CHALLENGES[chIdx] || COMBO_CHALLENGES[0];
        const isCleared = hud.training.completedIds.includes(ch.id);
        return (
            <div className="pointer-events-auto fixed left-3 top-[108px] z-20 hidden w-[300px] rounded-xl border border-emerald-400/50 bg-[#090c14]/92 p-3 shadow-2xl lg:block [@media(max-height:639px)]:hidden">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex items-center gap-1.5">
                  <Flame className="h-4 w-4 text-emerald-400" />
                  <span className="font-display text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    Trial {chIdx + 1}/{COMBO_CHALLENGES.length}
                  </span>
                  {isCleared && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous Combo Challenge"
                    onClick={() =>
                      onSelectTrainingChallenge?.(
                        (chIdx - 1 + COMBO_CHALLENGES.length) % COMBO_CHALLENGES.length
                      )
                    }
                    className="rounded border border-white/15 bg-white/5 p-1 text-slate-300 hover:bg-white/15 hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next Combo Challenge"
                    onClick={() =>
                      onSelectTrainingChallenge?.((chIdx + 1) % COMBO_CHALLENGES.length)
                    }
                    className="rounded border border-white/15 bg-white/5 p-1 text-slate-300 hover:bg-white/15 hover:text-white cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-2">
                <div className="font-display text-sm font-bold text-white">{ch.title}</div>
                <div className="text-[11px] text-slate-300">{ch.subtitle}</div>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1">
                {ch.sequenceLabels.map((step, sIdx) => (
                  <span key={`${step}-${sIdx}`} className="flex items-center gap-1">
                    <span className="rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-amber-200">
                      {step}
                    </span>
                    {sIdx < ch.sequenceLabels.length - 1 && (
                      <span className="text-[10px] text-slate-500">→</span>
                    )}
                  </span>
                ))}
              </div>

              <div className="mt-1.5 text-[10px] text-slate-400">{ch.hint}</div>

              {hud.training.justCompletedTitle && (
                <div className="mt-2 rounded-lg border border-emerald-400 bg-emerald-500/20 px-2.5 py-1 text-center text-[11px] font-extrabold text-emerald-200">
                  TRIAL CLEARED: {hud.training.justCompletedTitle}!
                </div>
              )}

              <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] p-2 font-mono-tabular text-[11px]">
                <div>
                  <div className="text-[9px] uppercase text-slate-400">Combo Hits</div>
                  <div className="font-bold text-amber-300">
                    {hud.p1.combo} / {ch.targetHits}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-slate-400">Chain Damage</div>
                  <div className="font-bold text-emerald-300">
                    {hud.p1.comboDamage} / {ch.targetDamage}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-slate-400">Last Hit</div>
                  <div className="font-bold text-slate-200">{hud.training.lastHitDamage} DMG</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-slate-400">Session Best</div>
                  <div className="font-bold text-sky-300">
                    {hud.training.bestCombo}x · {hud.training.bestDamage}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onResetTraining?.()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/15 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset [R]
                </button>
                {onOpenMoves && (
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playUiSelect();
                      onOpenMoves();
                    }}
                    className="flex items-center justify-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                  >
                    <BookOpen className="h-3 w-3" />
                    Moves
                  </button>
                )}
              </div>
            </div>
        );
      })()}

      {/* Online Quick Reaction Toast */}
      {matchMode === 'online_2p' && onlineReaction && (
        <div
          key={onlineReaction.seq}
          className="pointer-events-none fixed left-1/2 top-[118px] z-35 -translate-x-1/2"
        >
          <div className="rounded-full border border-emerald-400/70 bg-slate-950/92 px-4 py-1 text-xs font-extrabold text-emerald-200 shadow-xl">
            {onlineReaction.fromRole === (localPlayerIndex === 1 ? 'guest' : 'host') ? 'You: ' : 'Opponent: '}
            <span className="text-white">{onlineReaction.text}</span>
          </div>
        </div>
      )}

      {/* Top-Anchored SHAKTI / DEMONITIZED / Combat Callout Pill (top: 75px) — Keeps Center 3D Arena Clear */}
      {hud.hitCallout && !isSuperCinematic && hud.phase === 'fighting' && (
        <div
          key={hud.hitCallout.id}
          className="pointer-events-none fixed left-1/2 top-[75px] z-25 -translate-x-1/2"
        >
          <div
            className="font-display whitespace-nowrap rounded-full border border-amber-400/75 bg-gradient-to-r from-slate-950/85 via-amber-950/75 to-slate-950/85 px-5 py-1 text-sm md:text-lg font-extrabold uppercase tracking-wider shadow-[0_4px_18px_rgba(0,0,0,0.65)]"
            style={{ color: hud.hitCallout.color }}
          >
            {hud.hitCallout.text}
          </div>
        </div>
      )}

      {/* Center Intro Countdown (open floating text, no box) */}
      {hud.phase === 'intro' && (
        <div className="pointer-events-none fixed inset-0 z-25 flex flex-col items-center justify-center px-4">
          <div
            key={hud.bannerText}
            className="animate-arcade-banner font-display comic-text-stroke-lg text-4xl sm:text-6xl md:text-7xl font-black italic uppercase tracking-wider text-amber-300 text-center leading-none"
          >
            {hud.bannerText}
          </div>
        </div>
      )}

      {/* Dramatic Slow-Mo KO Outcome Banner ("YOU WIN!" / "YOU LOSE!") — open floating text, no box */}
      {(hud.isFinalBlow || (hud.phase === 'match_end' && hud.showMatchSummary === false)) &&
        hud.koOutcomeLabel && (
          <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center px-4">
            <div key={hud.koOutcomeLabel} className="animate-arcade-banner text-center">
              <div className="comic-text-stroke text-sm sm:text-base font-black uppercase tracking-[0.38em] text-white">
                {hud.winReason === 'TIME' ? 'TIME OVER' : 'K.O.!'}
              </div>
              <div
                className={`font-display comic-text-stroke-lg text-5xl sm:text-6xl md:text-7xl font-black italic uppercase tracking-wider leading-none mt-1 ${
                  hud.koOutcomeLabel === 'YOU WIN!'
                    ? 'text-amber-300'
                    : 'text-rose-400'
                }`}
              >
                {hud.koOutcomeLabel}
              </div>
            </div>
          </div>
        )}

      {/* Top-Docked Round End Banner */}
      {hud.phase === 'round_end' && (
        <>
          <div className="pointer-events-none fixed left-1/2 top-[78px] md:top-[90px] z-25 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]">
            <div className="font-display whitespace-nowrap rounded-full border border-amber-400/80 bg-slate-950/88 px-4 py-1 text-sm sm:text-lg md:text-xl font-extrabold uppercase tracking-wide text-amber-400 shadow-[0_6px_20px_rgba(0,0,0,0.75)]">
              {hud.bannerText}
            </div>
          </div>

          {victoryBubble && (
            <div className="pointer-events-none fixed inset-x-0 bottom-4 md:bottom-6 z-25 flex justify-center px-3">
              <div
                className="max-w-lg rounded-full border-2 bg-slate-950/88 px-5 py-1.5 text-center shadow-[0_8px_28px_rgba(0,0,0,0.75)]"
                style={{ borderColor: victoryBubble.accentColor }}
              >
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 mr-2">
                  {victoryBubble.speakerName}
                </span>
                <span className="font-display text-xs sm:text-sm font-bold text-white">
                  “{victoryBubble.text}”
                </span>
              </div>
            </div>
          )}
        </>
      )}

      {/* Bottom-Docked Match End Card — Leaves Center 3D Winner & Emote/Taunt Completely Unobstructed */}
      <div className="flex flex-col items-center justify-center">
        {hud.phase === 'match_end' && !isKoReplay && hud.showMatchSummary !== false && (
          <div className="pointer-events-auto fixed inset-x-0 bottom-3 md:bottom-5 z-30 flex justify-center px-3">
            <div className="w-full max-w-2xl rounded-2xl border-2 border-amber-400/90 bg-[#0b0d13]/94 px-5 py-3.5 text-center shadow-[0_12px_40px_rgba(0,0,0,0.85)]">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-slate-950">
                  {hud.winReason === 'TIME' ? 'TIME OVER' : 'K.O.!'}
                </span>
                <span className="font-display text-xl sm:text-2xl md:text-3xl font-bold text-white leading-none">
                  {hud.bannerText}
                </span>
              </div>

              {victoryBubble && (
                <div className="mt-1.5 font-display text-xs sm:text-sm font-bold italic text-amber-100/95">
                  “{victoryBubble.text}”
                </div>
              )}

              {lastMatchCoinReward > 0 && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-0.5 text-xs font-black text-amber-200">
                  <Coins className="h-3.5 w-3.5 text-amber-400" />
                  <span>+{lastMatchCoinReward} Coins Earned!</span>
                </div>
              )}

            {newlyUnlockedTier && (
              <div className="mt-3 rounded-lg border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-300 flex items-center justify-center gap-2">
                <Trophy className="h-4 w-4 shrink-0" />
                <span>
                  Unlocked {newlyUnlockedTier.toUpperCase()} Play Button Trophy!
                </span>
              </div>
            )}

            {isTournamentChampion && newlyUnlockedTournamentReward && (
              <div className="mt-3 rounded-lg border border-amber-400/60 bg-gradient-to-r from-amber-500/20 to-sky-500/20 px-4 py-3 text-xs text-amber-200">
                <div className="flex items-center justify-center gap-1.5 font-extrabold uppercase tracking-wider text-amber-300">
                  <Crown className="h-4 w-4" />
                  Aaj Ka Hungama Champion!
                </div>
              </div>
            )}

            {missionRun &&
              activeMission &&
              hud.winnerIndex === 0 &&
              !isMissionStageComplete &&
              !newlyUnlockedTier &&
              activeMission.requiredSupers > 0 && (
                <div className="mt-2 text-xs text-rose-300">
                  Mission Requirement: Land at least {activeMission.requiredSupers} Super Moves
                  across the run (Landed {missionRun.supersLanded + hud.missionSupersLanded}).
                </div>
              )}

            {opponentLeftMessage && (
              <div className="mt-3 rounded-lg border border-rose-400/50 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                {opponentLeftMessage}
              </div>
            )}

            {opponentRematchReady && !opponentLeftMessage && (
              <div className="mt-3 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200">
                Opponent is ready for a rematch!
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {isTournamentStageComplete && tournamentRun ? (
                <button
                  type="button"
                  onClick={onAdvanceTournament}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  Next Bracket ({tournamentRun.roundNames[tournamentRun.roundIndex + 1]}){' '}
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : isTournamentChampion ? (
                <button
                  type="button"
                  onClick={onOpenTournamentBracket}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  <Crown className="h-4 w-4" /> View Aaj Ka Hungama
                </button>
              ) : isMissionStageComplete ? (
                <button
                  type="button"
                  onClick={onAdvanceMission}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  Next Opponent <ArrowRight className="h-4 w-4" />
                </button>
              ) : !opponentLeftMessage ? (
                <button
                  type="button"
                  onClick={onRematch}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" /> Rematch
                </button>
              ) : null}
              {onPlayKoReplay && (
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playUiSelect();
                    onPlayKoReplay();
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 px-4 py-2.5 text-sm font-bold text-sky-100 hover:bg-sky-500/25 cursor-pointer"
                >
                  <Film className="h-4 w-4 text-sky-300" /> KO Replay
                </button>
              )}
              <button
                type="button"
                onClick={onExitToMenu}
                className="rounded-lg border border-white/15 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                {matchMode === 'online_2p'
                  ? 'Roster Menu'
                  : matchMode === 'daily_fight'
                    ? 'Back to Quests'
                    : 'Quick Swap'}
              </button>
            </div>

            {matchMode === 'online_2p' && onSendReaction && !opponentLeftMessage && (
              <div className="mt-4 border-t border-white/10 pt-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Send Reaction
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {(
                    [
                      { id: 'gg', label: 'GG!' },
                      { id: 'nice_kick', label: 'Nice kick!' },
                      { id: 'one_more', label: 'One more!' },
                      { id: 'wow', label: 'Whoa!' },
                    ] as Array<{ id: OnlineReactionId; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        soundManager.playUiSelect();
                        onSendReaction(item.id);
                      }}
                      className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            </div>
          </div>
        )}
      </div>

      {/* Opponent left banner if disconnected mid-match */}
      {opponentLeftMessage && hud.phase !== 'match_end' && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="max-w-sm rounded-2xl border-2 border-amber-400/70 bg-[#0b0d13]/96 p-6 text-center shadow-2xl">
            <div className="font-display text-2xl font-bold uppercase text-white">
              Match Ended
            </div>
            <p className="mt-2 text-sm text-rose-200">{opponentLeftMessage}</p>
            <button
              type="button"
              onClick={onExitToMenu}
              className="mt-5 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              Back to Roster
            </button>
          </div>
        </div>
      )}

      {/* Auto-Detected Mobile Virtual Joystick (hidden completely on laptops/desktops) + Breaking News Ticker */}
      <div className={`flex flex-col gap-2 transition-opacity duration-200 ${hud.isFinalBlow ? 'opacity-0' : 'opacity-100'}`}>
        <MobileJoystickControls
          superMeter={localFighter.superMeter}
          onJoystickMove={onJoystickMove}
          onCombatButton={onCombatButton}
          onBlockChange={onBlockChange}
        />

        {/* Prime-Time Showdown Breaking News + Troll Army Live Feed */}
        <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-1.5 md:grid-cols-12 [@media(max-height:480px)]:hidden">
          <div className="flex items-center overflow-hidden rounded border border-amber-500/40 bg-[#0b0d13]/94 text-xs shadow-lg md:col-span-7">
            <span className="bg-rose-600 px-3 py-1 font-display font-extrabold uppercase tracking-wider text-white shrink-0">
              BREAKING NEWS
            </span>
            <span className="px-3 py-1 font-semibold text-amber-300 truncate">
              {hud.liveTicker}
            </span>
          </div>
          <div className="flex items-center overflow-hidden rounded border border-sky-400/35 bg-[#0b0d13]/94 text-xs shadow-lg md:col-span-5">
            <span className="bg-sky-600 px-2.5 py-1 font-display font-extrabold uppercase tracking-wider text-white shrink-0">
              TROLL ARMY
            </span>
            <span className="px-2.5 py-1 font-medium text-slate-200 truncate">
              {hud.trollComment}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
