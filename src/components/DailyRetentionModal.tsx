import { useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Flame,
  Gift,
  Link2,
  Lock,
  Share2,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  CARD_TIER_REWARDS,
  CardTier,
  ChaosModifierDef,
  DailyRetentionState,
  FRIEND_CHALLENGE_BONUS_COINS,
  FriendDailyChallenge,
  RIVAL_REVENGE_COINS,
  RIVAL_REVENGE_TITLE,
  RIVAL_REVENGE_XP,
  STREAK_REWARDS,
  buildFriendChallengeShareUrl,
  computeStreakClaimStatus,
  createFriendDailyChallenge,
  getActiveWeekendChaos,
  getCardProgress,
  getClaimableCardCount,
  getUnlockedCardTiers,
  getWeeklyRivalFighterId,
  parseFriendDailyChallenge,
} from '../data/dailyRetention';
import { SHOWDOWN_ARENAS, YOUTUBER_ROSTER, getFighterById } from '../data/presets';
import { getCurrentWeekKey } from '../data/features';
import { ArenaId, FighterConfig, FighterId } from '../types/game';
import { useFighterPortraitUrl } from '../utils/facePortrait';
import { soundManager } from '../audio/soundEngine';

export type RetentionTab = 'streak' | 'rival' | 'cards' | 'challenge';

interface DailyRetentionModalProps {
  initialTab?: RetentionTab;
  state: DailyRetentionState;
  playerHandle: string;
  defaultFighterId: FighterId;
  defaultArenaId: ArenaId;
  isOwnerAdmin: boolean;
  onClaimStreak: () => void;
  onStartRivalRevenge: (rivalId: FighterId) => void;
  onStartChaosMatch: (modifier: ChaosModifierDef) => void;
  onClaimCardTier: (fighterId: FighterId, tier: CardTier) => void;
  onStartFriendChallenge: (challenge: FriendDailyChallenge) => void;
  onClose: () => void;
}

function AlbumCardTile({
  fighter,
  state,
  isOwner,
  onClaimTier,
}: {
  fighter: FighterConfig;
  state: DailyRetentionState;
  isOwner: boolean;
  onClaimTier: (tier: CardTier) => void;
}) {
  const portraitUrl = useFighterPortraitUrl(fighter);
  const progress = getCardProgress(state, fighter.id);
  const unlocked = getUnlockedCardTiers(progress, isOwner);

  const highestTier: CardTier | 'locked' = unlocked.gold
    ? 'gold'
    : unlocked.silver
      ? 'silver'
      : unlocked.bronze
        ? 'bronze'
        : 'locked';

  const frameClass =
    highestTier === 'gold'
      ? 'border-amber-300 bg-gradient-to-br from-amber-500/25 via-yellow-400/15 to-orange-500/25 shadow-[0_0_16px_rgba(251,191,36,0.3)]'
      : highestTier === 'silver'
        ? 'border-sky-300 bg-gradient-to-br from-sky-400/25 via-indigo-400/15 to-cyan-300/20 shadow-[0_0_12px_rgba(56,189,248,0.22)]'
        : highestTier === 'bronze'
          ? 'border-orange-400/80 bg-gradient-to-br from-orange-700/25 via-amber-900/20 to-black/50'
          : 'border-white/15 bg-black/45';

  const tiers: { id: CardTier; label: string; hint: string; done: boolean; claimed: boolean }[] = [
    {
      id: 'bronze',
      label: 'Bronze',
      hint: '1 Win / 2 Plays',
      done: unlocked.bronze,
      claimed: progress.claimedTiers.includes('bronze'),
    },
    {
      id: 'silver',
      label: 'Silver Holo',
      hint: `${Math.min(3, progress.supers)}/3 Supers`,
      done: unlocked.silver,
      claimed: progress.claimedTiers.includes('silver'),
    },
    {
      id: 'gold',
      label: 'Gold Mythic',
      hint: `${Math.min(5, progress.wins)}/5 Wins or 5x Combo`,
      done: unlocked.gold,
      claimed: progress.claimedTiers.includes('gold'),
    },
  ];

  return (
    <div className={`rounded-xl border-2 p-2.5 transition ${frameClass}`}>
      <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-white/20 bg-slate-900">
        <img
          src={portraitUrl}
          alt={fighter.name}
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover object-top ${
            highestTier === 'locked' ? 'grayscale brightness-75' : ''
          }`}
        />
        {highestTier !== 'locked' && (
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-transparent" />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-1.5 pb-1 pt-4 text-center">
          <div className="font-display truncate text-[11px] font-black uppercase text-white">
            {fighter.name}
          </div>
        </div>
        <div className="absolute right-1 top-1">
          {highestTier === 'gold' ? (
            <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
              Gold
            </span>
          ) : highestTier === 'silver' ? (
            <span className="rounded bg-sky-300 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
              Holo
            </span>
          ) : highestTier === 'bronze' ? (
            <span className="rounded bg-orange-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
              Bronze
            </span>
          ) : (
            <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-black/70 text-slate-300">
              <Lock className="h-3 w-3" />
            </span>
          )}
        </div>
      </div>

      <div className="mt-2 space-y-1">
        {tiers.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between gap-1 text-[10px]"
          >
            <span className="truncate font-bold text-slate-200">{t.label}</span>
            {t.claimed ? (
              <span className="inline-flex items-center gap-0.5 font-black text-emerald-300">
                <CheckCircle2 className="h-3 w-3" /> Done
              </span>
            ) : t.done ? (
              <button
                type="button"
                onClick={() => {
                  soundManager.playUnlockFanfare('gold');
                  onClaimTier(t.id);
                }}
                className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                +{CARD_TIER_REWARDS[t.id]}🪙
              </button>
            ) : (
              <span className="text-[9px] text-slate-400 truncate">{t.hint}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DailyRetentionModal({
  initialTab = 'streak',
  state,
  playerHandle,
  defaultFighterId,
  defaultArenaId,
  isOwnerAdmin,
  onClaimStreak,
  onStartRivalRevenge,
  onStartChaosMatch,
  onClaimCardTier,
  onStartFriendChallenge,
  onClose,
}: DailyRetentionModalProps) {
  const [tab, setTab] = useState<RetentionTab>(initialTab);

  // Streak & Weekend Chaos
  const streakStatus = computeStreakClaimStatus(state);
  const weekendChaos = getActiveWeekendChaos();

  // Weekly Rival Revenge
  const weekNow = getCurrentWeekKey();
  const rivalInfo = getWeeklyRivalFighterId(state);
  const rivalFighter = getFighterById(rivalInfo.fighterId);
  const rivalImg = useFighterPortraitUrl(rivalFighter);
  const rivalDefeated = state.rivalDefeatedWeekKey === weekNow;

  // Card Album
  const claimableCards = getClaimableCardCount(state, isOwnerAdmin);
  const totalUnlockedCards = YOUTUBER_ROSTER.reduce((sum, f) => {
    const u = getUnlockedCardTiers(getCardProgress(state, f.id), isOwnerAdmin);
    return sum + (u.bronze ? 1 : 0) + (u.silver ? 1 : 0) + (u.gold ? 1 : 0);
  }, 0);
  const totalPossibleCards = YOUTUBER_ROSTER.length * 3;

  // Friend Daily Challenge builder
  const [chalFighter, setChalFighter] = useState<FighterId>(defaultFighterId);
  const [chalArena, setChalArena] = useState<ArenaId>(defaultArenaId);
  const [chalCombo, setChalCombo] = useState<3 | 4 | 5>(4);
  const [pasteInput, setPasteInput] = useState('');
  const [parseError, setParseError] = useState('');
  const [copiedKind, setCopiedKind] = useState<'code' | 'link' | null>(null);

  const generatedChallenge = createFriendDailyChallenge(
    chalFighter,
    chalArena,
    chalCombo,
    playerHandle
  );
  const generatedLink = buildFriendChallengeShareUrl(generatedChallenge);

  const copyText = (text: string, kind: 'code' | 'link') => {
    try {
      void navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    soundManager.playUiSelect();
    setCopiedKind(kind);
    window.setTimeout(() => setCopiedKind(null), 1800);
  };

  const handleAcceptPaste = () => {
    const parsed = parseFriendDailyChallenge(pasteInput);
    if (!parsed) {
      setParseError('Invalid challenge code. Paste a code starting with CCI- or a full link.');
      return;
    }
    setParseError('');
    soundManager.playUnlockFanfare('gold');
    onStartFriendChallenge(parsed);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Daily Rewards, Rival Revenge, Card Album and Friend Challenges"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain touch-pan-y bg-black/80"
    >
      <div className="flex min-h-full items-start justify-center p-2.5 sm:items-center sm:p-4">
        <div className="relative my-2 w-full max-w-3xl rounded-2xl border-2 border-amber-400/55 bg-gradient-to-b from-[#1e140c] via-[#130e09] to-[#0d0a07] p-4 sm:p-5 shadow-2xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display italic text-2xl font-black uppercase tracking-wide text-amber-300 leading-none">
                Daily Hub &amp; Rewards
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                7-Day Streak, Weekend Chaos, Rival Revenge, 3D Card Album &amp; Friend Challenges.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close Daily Hub"
              onClick={() => {
                soundManager.playUiSelect();
                onClose();
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-400/45 bg-[#241910] text-amber-100 hover:bg-[#332316] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 4-Tab Bar */}
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {(
              [
                {
                  id: 'streak',
                  label: 'Streak',
                  icon: Gift,
                  badge: streakStatus.canClaimToday ? 1 : 0,
                },
                {
                  id: 'rival',
                  label: 'Rival',
                  icon: Swords,
                  badge: rivalDefeated ? 0 : 1,
                },
                {
                  id: 'cards',
                  label: 'Cards',
                  icon: Award,
                  badge: claimableCards,
                },
                {
                  id: 'challenge',
                  label: 'Challenge',
                  icon: Share2,
                  badge: state.activeChallenge ? 1 : 0,
                },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundManager.playUiSelect();
                    setTab(t.id);
                  }}
                  className={`flex items-center justify-center gap-1 rounded-xl py-2 px-1 text-[11px] font-black uppercase tracking-wide transition cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.label}</span>
                  {t.badge > 0 && (
                    <span className="rounded-full bg-rose-600 px-1.5 text-[9px] text-white">
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab Body */}
          <div className="mt-4">
            {tab === 'streak' && (
              <div className="space-y-4">
                {/* 7-Day Login Streak Chests */}
                <div className="rounded-xl border border-amber-400/40 bg-black/40 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-display text-base font-black uppercase text-amber-200 flex items-center gap-1.5">
                        <Flame className="h-4 w-4 text-orange-400" />
                        7-Day Login Streak Chests
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">
                        {streakStatus.willUseFreeze
                          ? 'Your free Weekly Streak Freeze will protect your streak today!'
                          : streakStatus.willReset
                            ? 'Streak reset after missed days — claim Day 1 to start fresh!'
                            : 'Log in daily for escalating coins, Flame Fist FX & the Streak Legend title.'}
                      </div>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase ${
                        state.freezeAvailable
                          ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                          : 'border-white/15 bg-white/5 text-slate-400'
                      }`}
                    >
                      <Shield className="h-3 w-3" />
                      {state.freezeAvailable ? '1 Freeze Ready' : 'Freeze Used'}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {STREAK_REWARDS.map((r) => {
                      const claimed =
                        r.day <= state.streakDay &&
                        (!streakStatus.canClaimToday || !streakStatus.willReset);
                      const isNext = streakStatus.canClaimToday && r.day === streakStatus.nextDay;
                      return (
                        <div
                          key={r.day}
                          className={`rounded-xl border p-2 text-center transition ${
                            isNext
                              ? 'border-amber-300 bg-gradient-to-b from-amber-500/30 to-orange-500/15 shadow-[0_0_14px_rgba(251,191,36,0.35)]'
                              : claimed
                                ? 'border-emerald-400/45 bg-emerald-950/35 opacity-85'
                                : 'border-white/10 bg-white/[0.03]'
                          }`}
                        >
                          <div className="text-[10px] font-black uppercase text-slate-300">
                            {r.label}
                          </div>
                          <div className="my-1.5 flex justify-center">
                            {claimed ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-300" />
                            ) : r.day === 7 ? (
                              <Trophy className="h-5 w-5 text-amber-300" />
                            ) : r.day === 5 ? (
                              <Sparkles className="h-5 w-5 text-orange-400" />
                            ) : (
                              <Gift className={`h-5 w-5 ${isNext ? 'text-amber-300' : 'text-slate-400'}`} />
                            )}
                          </div>
                          <div className="text-[9px] font-extrabold text-amber-200 leading-tight">
                            {r.badgeText}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex justify-end">
                    {streakStatus.canClaimToday ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playUnlockFanfare('gold');
                          onClaimStreak();
                        }}
                        className="rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 px-5 py-2 text-xs font-black uppercase tracking-wide text-slate-950 shadow-lg hover:from-amber-200 hover:to-amber-400 cursor-pointer"
                      >
                        Claim Day {streakStatus.nextDay} Chest
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 py-2 text-xs font-black uppercase text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        Claimed Today · Streak {state.streakDay}/7
                      </span>
                    )}
                  </div>
                </div>

                {/* Weekend Double-Drop Chaos Card */}
                <div className="rounded-xl border border-purple-400/50 bg-gradient-to-r from-purple-950/55 via-fuchsia-950/35 to-black/50 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-purple-300">
                        <Zap className="h-3.5 w-3.5" />
                        <span>
                          {weekendChaos.isWeekend
                            ? 'Weekend Double-Drop Chaos · LIVE NOW!'
                            : 'Weekend Chaos Modifier (Preview / Practice)'}
                        </span>
                      </div>
                      <div className="font-display mt-0.5 text-lg font-black uppercase text-white">
                        {weekendChaos.activeModifier.title}
                      </div>
                      <p className="text-xs text-purple-100/85">
                        {weekendChaos.activeModifier.subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playUiSelect();
                        onStartChaosMatch(weekendChaos.activeModifier);
                      }}
                      className="rounded-xl bg-gradient-to-b from-purple-300 to-purple-500 px-4 py-2 text-xs font-black uppercase tracking-wide text-slate-950 shadow hover:from-purple-200 hover:to-purple-400 cursor-pointer whitespace-nowrap"
                    >
                      Play Chaos Match
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'rival' && (
              <div className="rounded-xl border border-rose-400/50 bg-gradient-to-r from-rose-950/55 via-[#1a0d12] to-black/60 p-4">
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div className="h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-rose-400 bg-black/50 shadow-xl">
                    <img
                      src={rivalImg}
                      alt={rivalFighter.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <div className="text-[11px] font-black uppercase tracking-widest text-rose-300">
                      {rivalInfo.isGrudgeLoss ? 'Grudge Rematch · Last Loss' : 'Weekly Featured Rival'}
                    </div>
                    <div className="font-display text-2xl font-black uppercase text-white">
                      {rivalFighter.name}
                    </div>
                    <p className="mt-1 text-xs text-slate-200">
                      {rivalInfo.isGrudgeLoss
                        ? `${rivalFighter.name} knocked you out recently and returned stronger (+18% HP)! Get your revenge.`
                        : `Take down ${rivalFighter.name} at Hard difficulty (+18% HP) to claim this week's grudge bounty!`}
                    </p>
                    <div className="mt-2.5 flex flex-wrap justify-center sm:justify-start gap-1.5 text-[10px] font-black">
                      <span className="inline-flex items-center gap-1 rounded bg-yellow-500/20 border border-yellow-400/50 px-2 py-0.5 text-yellow-200">
                        <Coins className="h-3 w-3" />+{RIVAL_REVENGE_COINS} Coins
                      </span>
                      <span className="rounded bg-amber-500/20 border border-amber-400/45 px-2 py-0.5 text-amber-200">
                        +{RIVAL_REVENGE_XP} XP
                      </span>
                      <span className="rounded bg-rose-500/20 border border-rose-400/45 px-2 py-0.5 text-rose-200">
                        Title: {RIVAL_REVENGE_TITLE}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {rivalDefeated ? (
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-4 py-2.5 text-xs font-black uppercase text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        Avenged!
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playUiSelect();
                          onStartRivalRevenge(rivalFighter.id);
                        }}
                        className="rounded-xl bg-gradient-to-b from-rose-400 to-rose-600 px-5 py-2.5 text-xs font-black uppercase tracking-wide text-white shadow-lg hover:from-rose-300 hover:to-rose-500 cursor-pointer"
                      >
                        Fight Rival
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === 'cards' && (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-amber-200">
                    Holographic 3D Card Album: {totalUnlockedCards}/{totalPossibleCards} tiers unlocked
                  </span>
                  {claimableCards > 0 && (
                    <span className="rounded bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-black uppercase text-amber-200">
                      {claimableCards} Ready to Claim
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[54vh] overflow-y-auto pr-1">
                  {YOUTUBER_ROSTER.map((fighter) => (
                    <AlbumCardTile
                      key={fighter.id}
                      fighter={fighter}
                      state={state}
                      isOwner={isOwnerAdmin}
                      onClaimTier={(tier) => onClaimCardTier(fighter.id, tier)}
                    />
                  ))}
                </div>
              </div>
            )}

            {tab === 'challenge' && (
              <div className="space-y-3">
                {/* Simple 3-Step Visual Guide */}
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-sky-400/35 bg-sky-950/25 p-2.5 text-center text-[11px]">
                  <div>
                    <div className="font-black uppercase text-sky-300">1. Pick Rules</div>
                    <div className="text-[10px] text-slate-300 mt-0.5">Choose opponent, stage &amp; combo</div>
                  </div>
                  <div>
                    <div className="font-black uppercase text-sky-300">2. Send Link</div>
                    <div className="text-[10px] text-slate-300 mt-0.5">Share the link or code on WhatsApp / chat</div>
                  </div>
                  <div>
                    <div className="font-black uppercase text-amber-300">3. Win +{FRIEND_CHALLENGE_BONUS_COINS}🪙</div>
                    <div className="text-[10px] text-slate-300 mt-0.5">Win the match &amp; land the combo target!</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* Create Challenge */}
                  <div className="rounded-xl border border-sky-400/45 bg-black/45 p-3.5 space-y-2.5">
                    <div className="font-display text-sm font-black uppercase text-sky-300 flex items-center gap-1.5">
                      <Share2 className="h-4 w-4" />
                      Create a Dare for Friends
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label className="block">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Opponent</span>
                        <select
                          value={chalFighter}
                          onChange={(e) => setChalFighter(e.target.value as FighterId)}
                          className="mt-0.5 w-full rounded-lg border border-white/15 bg-[#121622] px-2 py-1.5 text-xs font-bold text-white"
                        >
                          {YOUTUBER_ROSTER.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Stage</span>
                        <select
                          value={chalArena}
                          onChange={(e) => setChalArena(e.target.value as ArenaId)}
                          className="mt-0.5 w-full rounded-lg border border-white/15 bg-[#121622] px-2 py-1.5 text-xs font-bold text-white"
                        >
                          {SHOWDOWN_ARENAS.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                        Combo Needed to Win Bonus
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([3, 4, 5] as const).map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setChalCombo(n)}
                            className={`rounded-lg py-1.5 text-xs font-black uppercase cursor-pointer ${
                              chalCombo === n
                                ? 'bg-sky-400 text-slate-950'
                                : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            {n}× Combo
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-lg border border-sky-400/35 bg-sky-950/30 p-2.5 text-xs text-sky-100">
                      <span className="font-black uppercase text-sky-300">Goal: </span>
                      Beat <strong>{getFighterById(chalFighter).name}</strong> on{' '}
                      <strong>
                        {SHOWDOWN_ARENAS.find((a) => a.id === chalArena)?.name ?? chalArena}
                      </strong>{' '}
                      &amp; hit a <strong>{chalCombo}× combo</strong>!
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => copyText(generatedLink, 'link')}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-sky-500 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-sky-400 cursor-pointer"
                      >
                        {copiedKind === 'link' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                        {copiedKind === 'link' ? 'Link Copied!' : 'Copy Share Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(generatedChallenge.code, 'code')}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 text-xs font-black uppercase text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                      >
                        {copiedKind === 'code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedKind === 'code' ? 'Copied' : 'Code'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onStartFriendChallenge(generatedChallenge)}
                      className="w-full rounded-lg border border-emerald-400/50 bg-emerald-500/15 py-1.5 text-xs font-black uppercase text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      Play This Challenge Now
                    </button>
                  </div>

                  {/* Accept Friend Challenge */}
                  <div className="rounded-xl border border-amber-400/45 bg-black/45 p-3.5 flex flex-col justify-between gap-2.5">
                    <div className="space-y-2.5">
                      <div className="font-display text-sm font-black uppercase text-amber-300 flex items-center gap-1.5">
                        <Trophy className="h-4 w-4" />
                        Got a Link From a Friend?
                      </div>
                      <p className="text-[11px] text-slate-300">
                        Opening a friend&apos;s link loads it automatically — or paste their link/code below to win <strong>+{FRIEND_CHALLENGE_BONUS_COINS} Coins</strong>!
                      </p>
                      <textarea
                        rows={3}
                        value={pasteInput}
                        onChange={(e) => {
                          setPasteInput(e.target.value);
                          setParseError('');
                        }}
                        placeholder="Paste your friend's link or CCI-... code here"
                        className="w-full rounded-lg border border-white/15 bg-[#121622] px-2.5 py-2 font-mono text-[11px] text-white placeholder:text-slate-500"
                      />
                      {parseError && (
                        <div className="text-[10px] font-bold text-rose-300">{parseError}</div>
                      )}

                      {state.activeChallenge && (
                        <div className="rounded-lg border border-emerald-400/45 bg-emerald-950/30 p-2 text-[11px] text-emerald-100">
                          <div className="font-black uppercase text-emerald-300">
                            Ready: Dare from {state.activeChallenge.creatorHandle}
                          </div>
                          <div className="mt-0.5">
                            Beat {getFighterById(state.activeChallenge.fighterId).name} + hit a{' '}
                            {state.activeChallenge.comboTarget}× combo!
                          </div>
                          <button
                            type="button"
                            onClick={() => onStartFriendChallenge(state.activeChallenge!)}
                            className="mt-1.5 w-full rounded-lg bg-emerald-400 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-emerald-300 cursor-pointer"
                          >
                            Play Loaded Challenge
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleAcceptPaste}
                      className="w-full rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 py-2 text-xs font-black uppercase text-slate-950 hover:from-amber-200 hover:to-amber-400 cursor-pointer"
                    >
                      Accept &amp; Fight!
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
