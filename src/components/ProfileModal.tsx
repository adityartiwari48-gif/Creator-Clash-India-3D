import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  Pencil,
  RefreshCw,
  Trophy,
  X,
} from 'lucide-react';
import {
  LeaderboardEntry,
  MatchCategory,
  MatchRecord,
  PlayerProfileData,
  RANK_TIERS,
  formatShortDate,
  getRankInfo,
  sanitizeCustomHandle,
} from '../data/ranks';
import { YOUTUBER_ROSTER, getFighterById } from '../data/presets';
import { FighterId } from '../types/game';
import { useFighterPortraitUrl } from '../utils/facePortrait';
import { fetchLeaderboardTop } from '../firebase/services';
import { soundManager } from '../audio/soundEngine';

export type ProfileTab = 'profile' | 'history' | 'leaderboard';

interface ProfileModalProps {
  profile: PlayerProfileData;
  history: MatchRecord[];
  isSignedIn: boolean;
  initialTab?: ProfileTab;
  onSaveProfile: (nextHandle: string, nextAvatarFighterId: FighterId) => Promise<void>;
  onClearHistory: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

function FighterCircleAvatar({
  fighterId,
  sizeClass = 'h-12 w-12',
  ringClass = 'border-amber-300/75',
}: {
  fighterId: FighterId;
  sizeClass?: string;
  ringClass?: string;
}) {
  const fighter = getFighterById(fighterId);
  const portraitUrl = useFighterPortraitUrl(fighter);
  const fallbackUrl = fighter.hudPortrait?.imageUrl ?? fighter.realFaceCrop?.imageUrl;

  return (
    <div className={`${sizeClass} shrink-0 overflow-hidden rounded-full border-2 ${ringClass} bg-[#1c140e]`}>
      <img
        src={portraitUrl}
        alt={fighter.name}
        referrerPolicy="no-referrer"
        onError={(e) => {
          if (fallbackUrl && e.currentTarget.src !== new URL(fallbackUrl, window.location.href).href) {
            e.currentTarget.src = fallbackUrl;
          }
        }}
        className="h-full w-full object-cover object-top"
      />
    </div>
  );
}

export function ProfileModal({
  profile,
  history,
  isSignedIn,
  initialTab = 'profile',
  onSaveProfile,
  onClearHistory,
  onSignOut,
  onClose,
}: ProfileModalProps) {
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const [historyFilter, setHistoryFilter] = useState<'all' | MatchCategory>('all');
  const [editing, setEditing] = useState(false);
  const [draftHandle, setDraftHandle] = useState(profile.handle);
  const [draftAvatar, setDraftAvatar] = useState<FighterId>(profile.avatarFighterId);
  const [savingEdit, setSavingEdit] = useState(false);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState<string | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<LeaderboardEntry | null>(null);

  useEffect(() => {
    setDraftHandle(profile.handle);
    setDraftAvatar(profile.avatarFighterId);
  }, [profile.handle, profile.avatarFighterId]);

  const loadLeaderboard = useCallback(async () => {
    setLbLoading(true);
    setLbError(null);
    try {
      const rows = await fetchLeaderboardTop(50);
      setLeaderboard(rows);
    } catch {
      setLbError('Could not load leaderboard right now. Please try again.');
    } finally {
      setLbLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'leaderboard') {
      void loadLeaderboard();
    }
  }, [tab, loadLeaderboard]);

  const rankInfo = useMemo(() => getRankInfo(profile.rp), [profile.rp]);
  const favFighter = getFighterById(profile.favFighterId || profile.avatarFighterId);
  const totalWinRate =
    profile.played > 0 ? Math.round((profile.won / profile.played) * 100) : 0;

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return history;
    return history.filter((m) => m.category === historyFilter);
  }, [history, historyFilter]);

  const filteredWon = filteredHistory.filter((m) => m.won).length;
  const filteredLost = filteredHistory.length - filteredWon;
  const filteredWinRate =
    filteredHistory.length > 0 ? Math.round((filteredWon / filteredHistory.length) * 100) : 0;

  const myLeaderboardRank = useMemo(() => {
    const idx = leaderboard.findIndex((e) => e.uid === profile.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboard, profile.uid]);

  const handleSaveEdit = async () => {
    const clean = sanitizeCustomHandle(draftHandle).trim();
    if (clean.length < 2) return;
    setSavingEdit(true);
    try {
      await onSaveProfile(clean, draftAvatar);
      soundManager.playUiSelect();
      setEditing(false);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Player Profile"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain touch-pan-y bg-black/78 select-text"
    >
      <div className="flex min-h-full items-start justify-center p-2.5 sm:items-center sm:p-4">
        <div className="relative my-2 w-full max-w-3xl rounded-3xl border-2 border-[#b88d4b]/70 bg-gradient-to-b from-[#1e140c] via-[#150e08] to-[#110b06] p-3.5 sm:p-5 shadow-[0_28px_72px_rgba(0,0,0,0.88)]">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display italic text-2xl sm:text-3xl font-black uppercase tracking-wide text-amber-300 leading-none">
                {tab === 'profile'
                  ? 'PROFILE'
                  : tab === 'history'
                    ? 'MATCH HISTORY'
                    : 'LEADERBOARD'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                onClose();
              }}
              aria-label="Close Profile"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#b88d4b]/60 bg-[#241910] text-amber-100 hover:bg-[#332316] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 3-Tab Pill Navigation */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {([
              ['profile', 'PROFILE'],
              ['history', 'MATCH HISTORY'],
              ['leaderboard', 'LEADERBOARD'],
            ] as const).map(([key, label]) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    soundManager.playUiSelect();
                    setTab(key);
                    setSelectedPlayer(null);
                  }}
                  className={`font-display flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs sm:text-sm font-black uppercase tracking-wider transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 text-[#1b0e05] shadow-[0_0_16px_rgba(245,158,11,0.45)] border border-amber-200/80'
                      : 'border border-[#9c7845]/55 bg-[#21170f] text-amber-100 hover:bg-[#2d2015]'
                  }`}
                >
                  {key === 'leaderboard' && (
                    <Trophy className={`h-3.5 w-3.5 ${active ? 'text-[#1b0e05]' : 'text-amber-400'}`} />
                  )}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: PROFILE */}
          {tab === 'profile' && (
            <div className="mt-4 space-y-3.5">
              {/* Player Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FighterCircleAvatar
                    fighterId={profile.avatarFighterId}
                    sizeClass="h-14 w-14 sm:h-16 sm:w-16"
                  />
                  <div className="min-w-0">
                    <div className="font-display truncate text-xl sm:text-2xl font-black uppercase tracking-wide text-amber-100">
                      @ {profile.handle}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-stone-300">
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>
                        {isSignedIn ? 'Signed in · progress saved' : 'Guest · saved on this device'}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playUiSelect();
                    setEditing((e) => !e);
                  }}
                  className="font-display flex items-center gap-1.5 rounded-xl border border-[#b88d4b]/60 bg-[#251a10] px-4 py-2 text-xs sm:text-sm font-black uppercase tracking-wider text-amber-100 hover:bg-[#352516] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-amber-300" />
                  <span>{editing ? 'CANCEL' : 'EDIT'}</span>
                </button>
              </div>

              {/* Inline Edit Drawer */}
              {editing && (
                <div className="rounded-2xl border border-amber-400/45 bg-black/45 p-3.5 space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-200">
                      Display Name (letters only)
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="font-display text-lg font-black text-amber-300">@</span>
                      <input
                        type="text"
                        value={draftHandle}
                        maxLength={24}
                        onChange={(e) => setDraftHandle(sanitizeCustomHandle(e.target.value))}
                        placeholder="Preeti Tiwari"
                        className="w-full rounded-xl border border-[#9c7845]/60 bg-[#1a120c] px-3 py-2 text-sm font-bold text-amber-50 focus:border-amber-300 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                      Choose Profile Avatar
                    </div>
                    <div className="mt-2 grid grid-cols-6 sm:grid-cols-11 gap-1.5">
                      {YOUTUBER_ROSTER.map((f) => {
                        const selected = draftAvatar === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              soundManager.playUiSelect();
                              setDraftAvatar(f.id);
                            }}
                            title={f.name}
                            className={`flex justify-center rounded-full p-0.5 transition cursor-pointer ${
                              selected ? 'ring-2 ring-amber-300 scale-105' : 'opacity-70 hover:opacity-100'
                            }`}
                          >
                            <FighterCircleAvatar
                              fighterId={f.id}
                              sizeClass="h-9 w-9 sm:h-10 sm:w-10"
                              ringClass={selected ? 'border-amber-300' : 'border-white/25'}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={savingEdit || draftHandle.trim().length < 2}
                      onClick={() => void handleSaveEdit()}
                      className="font-display flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
                    >
                      {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Save Profile</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Ranked Summary Card */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-400/45 bg-[#12161c]/92 p-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300">
                    RANKED
                  </div>
                  <div
                    className={`font-display mt-1.5 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-sm sm:text-base font-black uppercase tracking-wider ${rankInfo.tier.pillBgClass}`}
                  >
                    <span>{rankInfo.tier.badgeEmoji}</span>
                    <span>{rankInfo.fullLabel}</span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3 sm:gap-5 text-center">
                  <div>
                    <div className="font-display text-xl sm:text-3xl font-black text-amber-100 leading-none">
                      {profile.rp}
                    </div>
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      RP
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-xl sm:text-3xl font-black text-amber-100 leading-none">
                      {profile.wins}
                    </div>
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      WINS
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-xl sm:text-3xl font-black text-amber-100 leading-none">
                      {profile.losses}
                    </div>
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      LOSSES
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-xl sm:text-3xl font-black text-amber-100 leading-none">
                      {profile.bestRp}
                    </div>
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      BEST
                    </div>
                  </div>
                </div>
              </div>

              {/* Ranks Ladder */}
              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.22em] text-amber-200/70">
                  RANKS
                </div>
                <div className="space-y-1.5">
                  {RANK_TIERS.map((tier) => {
                    const isCurrent = rankInfo.tier.id === tier.id;
                    const rangeLabel =
                      tier.maxRp === null
                        ? `${tier.minRp}+ RP`
                        : tier.minRp === 0
                          ? `below ${tier.maxRp + 1} RP`
                          : `${tier.minRp}–${tier.maxRp} RP`;
                    return (
                      <div
                        key={tier.id}
                        className={`rounded-xl border px-3.5 py-2.5 transition ${
                          isCurrent
                            ? 'border-sky-200/75 bg-[#121c27]'
                            : 'border-white/10 bg-[#18110b]/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className={`font-display flex items-center gap-2 text-sm sm:text-base font-black uppercase tracking-wider ${tier.colorClass}`}>
                            <span>{tier.badgeEmoji}</span>
                            <span>{tier.name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-semibold text-stone-300">
                              {rangeLabel}
                            </span>
                            {tier.hasSubTiers && (
                              <div className="hidden sm:flex items-center gap-1">
                                {(['III', 'II', 'I'] as const).map((sub) => {
                                  const activeSub = isCurrent && rankInfo.subTier === sub;
                                  return (
                                    <span
                                      key={sub}
                                      className={`rounded border px-1.5 py-0.5 text-[10px] font-black ${
                                        activeSub
                                          ? 'border-white bg-slate-100 text-slate-900'
                                          : 'border-white/15 bg-black/30 text-stone-400'
                                      }`}
                                    >
                                      {sub}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>

                        {isCurrent && (
                          <div className="mt-2 flex flex-wrap items-center gap-2.5">
                            <span className="text-[11px] font-bold text-slate-200">
                              {rankInfo.nextLabel
                                ? `YOU · ${rankInfo.fullLabel} · ${rankInfo.rpToNext} RP to ${rankInfo.nextLabel}`
                                : `YOU · ${rankInfo.fullLabel} · MAX RANK`}
                            </span>
                            <div className="h-2 min-w-[100px] flex-1 overflow-hidden rounded-full bg-white/10">
                              <div
                                className={`h-full rounded-full ${tier.barColorClass}`}
                                style={{ width: `${rankInfo.progressPct}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Your Fights */}
              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.22em] text-amber-200/70">
                  YOUR FIGHTS
                </div>
                <div className="grid grid-cols-4 gap-2 rounded-2xl border border-[#8e6d3e]/35 bg-[#120d08]/90 p-3.5 text-center">
                  <div>
                    <div className="font-display text-xl sm:text-3xl font-black text-amber-100">
                      {profile.played}
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      PLAYED
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-xl sm:text-3xl font-black text-amber-100">
                      {profile.won}
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      WON
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-xl sm:text-3xl font-black text-amber-100">
                      {totalWinRate}%
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      WIN RATE
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-xl sm:text-3xl font-black text-amber-100">
                      {profile.bestStreak}
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      BEST STREAK
                    </div>
                  </div>
                </div>
              </div>

              {/* Favourite Fighter */}
              <div className="flex items-center gap-3 rounded-2xl border border-[#8e6d3e]/35 bg-[#120d08]/90 p-3.5">
                <FighterCircleAvatar fighterId={favFighter.id} sizeClass="h-12 w-12" />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
                    FAVOURITE FIGHTER
                  </div>
                  <div className="font-display text-base sm:text-lg font-black uppercase tracking-wide text-amber-100">
                    {favFighter.name} · {profile.favFighterCount}{' '}
                    {profile.favFighterCount === 1 ? 'fight' : 'fights'}
                  </div>
                </div>
              </div>

              {isSignedIn && (
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playUiSelect();
                    onSignOut();
                  }}
                  className="font-display rounded-xl border border-[#b88d4b]/60 bg-[#23180f] px-5 py-2 text-xs sm:text-sm font-black uppercase tracking-wider text-amber-100 hover:bg-rose-950/60 hover:border-rose-400/60 hover:text-rose-100 cursor-pointer"
                >
                  SIGN OUT
                </button>
              )}
            </div>
          )}

          {/* TAB 2: MATCH HISTORY */}
          {tab === 'history' && (
            <div className="mt-4 space-y-3.5">
              {/* Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {([
                  ['all', 'ALL'],
                  ['ranked', 'RANKED'],
                  ['friends', 'FRIENDS'],
                  ['cpu', 'VS CPU'],
                ] as const).map(([key, label]) => {
                  const active = historyFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        soundManager.playUiSelect();
                        setHistoryFilter(key);
                      }}
                      className={`font-display rounded-full px-3.5 py-1 text-xs font-black uppercase tracking-wider transition cursor-pointer ${
                        active
                          ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 text-[#1b0e05] border border-amber-200/80'
                          : 'border border-[#9c7845]/50 bg-[#21170f] text-amber-100 hover:bg-[#2d2015]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Filtered Summary */}
              <div className="grid grid-cols-4 gap-2 rounded-2xl border border-[#8e6d3e]/35 bg-[#120d08]/90 p-3.5 text-center">
                <div>
                  <div className="font-display text-xl sm:text-3xl font-black text-amber-100">
                    {filteredHistory.length}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    PLAYED
                  </div>
                </div>
                <div>
                  <div className="font-display text-xl sm:text-3xl font-black text-amber-100">
                    {filteredWon}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    WON
                  </div>
                </div>
                <div>
                  <div className="font-display text-xl sm:text-3xl font-black text-amber-100">
                    {filteredLost}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    LOST
                  </div>
                </div>
                <div>
                  <div className="font-display text-xl sm:text-3xl font-black text-amber-100">
                    {filteredWinRate}%
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    WIN RATE
                  </div>
                </div>
              </div>

              {filteredHistory.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/30 py-10 text-center text-xs font-semibold text-stone-400">
                  No matches recorded yet. Finish a match to see your history here!
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredHistory.map((m) => {
                    const p1 = getFighterById(m.p1FighterId);
                    const p2 = getFighterById(m.p2FighterId);
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#8e6d3e]/30 bg-[#120d08]/92 px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`font-display shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-black uppercase tracking-wider ${
                              m.won
                                ? 'bg-emerald-500/85 text-emerald-950'
                                : 'bg-rose-700/90 text-rose-50'
                            }`}
                          >
                            {m.won ? 'WIN' : 'LOSS'}
                          </span>

                          <div className="flex -space-x-2 shrink-0">
                            <FighterCircleAvatar fighterId={m.p1FighterId} sizeClass="h-9 w-9" />
                            <FighterCircleAvatar
                              fighterId={m.p2FighterId}
                              sizeClass="h-9 w-9"
                              ringClass="border-amber-100/60"
                            />
                          </div>

                          <div className="min-w-0">
                            <div className="font-display truncate text-xs sm:text-sm font-black uppercase tracking-wide text-amber-50">
                              {p1.name} <span className="text-amber-300/70">vs</span> {p2.name}
                            </div>
                            <div className="truncate text-[11px] text-stone-400">
                              {m.modeLabel} · {m.opponentLabel} · {m.p1Rounds}-{m.p2Rounds}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          {m.rpDelta !== 0 && (
                            <div
                              className={`font-display text-base sm:text-lg font-black leading-none ${
                                m.rpDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {m.rpDelta > 0 ? `+${m.rpDelta}` : m.rpDelta}
                            </div>
                          )}
                          <div className="mt-0.5 text-[10px] font-semibold text-stone-400">
                            {formatShortDate(m.createdAtMs)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playUiSelect();
                    onClearHistory();
                  }}
                  className="rounded-xl border border-amber-400/35 bg-[#20160d] px-4 py-2 text-xs font-bold text-amber-200 hover:bg-rose-950/60 hover:border-rose-400/50 cursor-pointer"
                >
                  Clear this device&apos;s history
                </button>
              )}
            </div>
          )}

          {/* TAB 3: LEADERBOARD */}
          {tab === 'leaderboard' && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-300">
                <span>Top 50 ranked players · signed in · tap a player to see their profile</span>
                <button
                  type="button"
                  disabled={lbLoading}
                  onClick={() => {
                    soundManager.playUiSelect();
                    void loadLeaderboard();
                  }}
                  className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-[#23180f] px-2.5 py-1 text-[10px] font-bold uppercase text-amber-200 hover:bg-[#322215] cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${lbLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {selectedPlayer && (
                <div className="rounded-2xl border border-amber-400/60 bg-[#1a130b] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FighterCircleAvatar fighterId={selectedPlayer.avatarFighterId} sizeClass="h-12 w-12" />
                      <div className="min-w-0">
                        <div className="font-display truncate text-lg font-black uppercase text-amber-100">
                          @ {selectedPlayer.handle}
                        </div>
                        <div className="text-[11px] font-bold text-amber-300">
                          {getRankInfo(selectedPlayer.rp).tier.badgeEmoji}{' '}
                          {getRankInfo(selectedPlayer.rp).fullLabel}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPlayer(null)}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-stone-200 hover:bg-white/15 cursor-pointer"
                    >
                      Back
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-black/35 p-2">
                      <div className="font-display text-lg font-black text-amber-200">{selectedPlayer.rp}</div>
                      <div className="text-[9px] uppercase text-stone-400">RP</div>
                    </div>
                    <div className="rounded-xl bg-black/35 p-2">
                      <div className="font-display text-lg font-black text-amber-200">{selectedPlayer.bestRp}</div>
                      <div className="text-[9px] uppercase text-stone-400">BEST</div>
                    </div>
                    <div className="rounded-xl bg-black/35 p-2">
                      <div className="font-display text-lg font-black text-amber-200">
                        {selectedPlayer.wins}W·{selectedPlayer.losses}L
                      </div>
                      <div className="text-[9px] uppercase text-stone-400">RANKED</div>
                    </div>
                    <div className="rounded-xl bg-black/35 p-2">
                      <div className="font-display text-lg font-black text-amber-200">
                        {selectedPlayer.bestStreak}
                      </div>
                      <div className="text-[9px] uppercase text-stone-400">STREAK</div>
                    </div>
                  </div>
                </div>
              )}

              {lbLoading && leaderboard.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-stone-300">
                  <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
                  <span>Loading global leaderboard...</span>
                </div>
              ) : lbError ? (
                <div className="rounded-xl border border-rose-400/45 bg-rose-950/40 p-4 text-center text-xs text-rose-200">
                  {lbError}
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/30 py-10 text-center text-xs font-semibold text-stone-400">
                  No ranked players yet. Win Online, Daily Fight, or CPU matches to take #1!
                </div>
              ) : (
                <div className="space-y-1.5">
                  {leaderboard.map((entry, idx) => {
                    const pos = idx + 1;
                    const entryRank = getRankInfo(entry.rp);
                    const isMe = entry.uid === profile.uid;
                    const medal =
                      pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : `#${pos}`;
                    return (
                      <button
                        key={entry.uid}
                        type="button"
                        onClick={() => {
                          soundManager.playUiSelect();
                          setSelectedPlayer(entry);
                        }}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition cursor-pointer ${
                          pos === 1
                            ? 'border-amber-400/55 bg-gradient-to-r from-[#3a2c10]/90 to-[#1f180b]'
                            : pos === 2
                              ? 'border-slate-300/40 bg-gradient-to-r from-[#2c2d31]/90 to-[#1a1816]'
                              : pos === 3
                                ? 'border-amber-700/55 bg-gradient-to-r from-[#342012]/90 to-[#1c130b]'
                                : isMe
                                  ? 'border-amber-300/65 bg-[#291e0f]'
                                  : 'border-white/10 bg-[#14100c]/90 hover:bg-[#1f1710]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`font-display w-9 shrink-0 text-center font-black ${
                              pos <= 3 ? 'text-2xl leading-none' : 'text-sm text-amber-100'
                            }`}
                          >
                            {medal}
                          </span>
                          <FighterCircleAvatar
                            fighterId={entry.avatarFighterId}
                            sizeClass="h-10 w-10"
                          />
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="font-display truncate text-sm sm:text-base font-black text-amber-50">
                              @ {entry.handle}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black uppercase text-amber-200 whitespace-nowrap">
                              <span>{entryRank.tier.badgeEmoji}</span>
                              <span>{entryRank.tier.name}</span>
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div className="font-display text-lg sm:text-xl font-black text-amber-100 leading-none">
                            {entry.rp}
                          </div>
                          <div className="mt-0.5 text-[10px] font-semibold text-stone-400">
                            {entry.wins}W · {entry.losses}L
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Bottom Player Position Summary Bar */}
              <div className="rounded-xl border border-amber-400/60 bg-gradient-to-r from-[#2e200d] to-[#1e150a] px-4 py-2.5 text-xs sm:text-sm font-black uppercase tracking-wide text-amber-300">
                YOU: {myLeaderboardRank ? `#${myLeaderboardRank}` : 'Unranked'} · @ {profile.handle} ·{' '}
                {profile.rp} RP · {profile.wins}W {profile.losses}L
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
