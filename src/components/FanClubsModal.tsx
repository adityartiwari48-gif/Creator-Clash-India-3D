import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CalendarDays, Check, Coins, Crown, Loader2, RefreshCw, Shield, Trophy, X } from 'lucide-react';
import {
  ClubYearHistoryEntry,
  FanClubStanding,
  MetaSaveData,
  MonthlyClubChampion,
  YEARLY_CLUB_PRIZES,
  computeYearlyClubStandings,
  formatMonthLabel,
  formatShortMonthLabel,
  getClubName,
  getCurrentSeasonInfo,
  getDaysUntilNextYear,
  getPreviousMonthKey,
} from '../data/features';
import { YOUTUBER_ROSTER, getFighterById } from '../data/presets';
import { FighterId } from '../types/game';
import {
  CLUB_WEEKLY_MILESTONES,
  EngagementSaveData,
} from '../data/engagement';
import { fetchClubYearHistory, fetchCreatorWarStandings } from '../firebase/services';
import { useFighterPortraitUrl } from '../utils/facePortrait';
import { soundManager } from '../audio/soundEngine';

interface FanClubsModalProps {
  meta: MetaSaveData;
  engagement?: EngagementSaveData;
  onClaimClubMilestone?: (milestoneId: string, coins: number) => void;
  onJoinClub: (clubId: FighterId) => void;
  onClose: () => void;
}

type ClubTab = 'monthly' | 'yearly';

function ClubAvatar({ fighterId, sizeClass = 'h-10 w-10' }: { fighterId: FighterId; sizeClass?: string }) {
  const cfg = getFighterById(fighterId);
  const url = useFighterPortraitUrl(cfg);
  return (
    <img
      src={url}
      alt={cfg.name}
      referrerPolicy="no-referrer"
      className={`${sizeClass} shrink-0 rounded-full border-2 border-amber-300/70 object-cover object-top`}
    />
  );
}

export function FanClubsModal({
  meta,
  engagement,
  onClaimClubMilestone,
  onJoinClub,
  onClose,
}: FanClubsModalProps) {
  const season = getCurrentSeasonInfo();
  const monthKey = season.seasonKey;
  const monthLabel = formatMonthLabel(monthKey);
  const prevMonthKey = getPreviousMonthKey();
  const prevMonthLabel = formatMonthLabel(prevMonthKey);
  const currentYear = new Date().getFullYear();
  const daysLeftInYear = getDaysUntilNextYear();

  const [activeTab, setActiveTab] = useState<ClubTab>('monthly');
  const [standings, setStandings] = useState<FanClubStanding[]>([]);
  const [prevChampion, setPrevChampion] = useState<MonthlyClubChampion | null>(null);
  const [yearHistory, setYearHistory] = useState<ClubYearHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [yearLoading, setYearLoading] = useState(false);

  const loadStandings = useCallback(async () => {
    setLoading(true);
    try {
      const { standings: rows, prevChampion: champ } = await fetchCreatorWarStandings(
        monthKey,
        prevMonthKey
      );
      setPrevChampion(champ);
      const map = new Map<FighterId, number>();
      for (const r of rows) {
        map.set(r.clubId, r.points);
      }
      if (meta.clubId && meta.clubWeekKey === monthKey && meta.clubPointsThisWeek > 0) {
        map.set(meta.clubId, Math.max(map.get(meta.clubId) ?? 0, meta.clubPointsThisWeek));
      }
      const full: FanClubStanding[] = YOUTUBER_ROSTER.map((f) => ({
        clubId: f.id,
        clubName: getClubName(f.id),
        points: map.get(f.id) ?? 0,
        weekKey: monthKey,
      })).sort((a, b) => b.points - a.points);
      setStandings(full);
    } finally {
      setLoading(false);
    }
  }, [monthKey, prevMonthKey, meta.clubId, meta.clubWeekKey, meta.clubPointsThisWeek]);

  const loadYearHistory = useCallback(async () => {
    setYearLoading(true);
    try {
      const items = await fetchClubYearHistory(currentYear);
      setYearHistory(items);
    } finally {
      setYearLoading(false);
    }
  }, [currentYear]);

  useEffect(() => {
    void loadStandings();
  }, [loadStandings]);

  useEffect(() => {
    if (activeTab === 'yearly') {
      void loadYearHistory();
    }
  }, [activeTab, loadYearHistory]);

  const mergedYearEntries = useMemo(() => {
    const map = new Map<string, ClubYearHistoryEntry>();
    for (const item of yearHistory) {
      map.set(item.monthKey, item);
    }
    // Include last month's live champion if it belongs to this year and wasn't archived yet
    if (
      prevChampion &&
      prevChampion.points > 0 &&
      prevChampion.monthKey.startsWith(`${currentYear}-`) &&
      !map.has(prevChampion.monthKey)
    ) {
      map.set(prevChampion.monthKey, {
        monthKey: prevChampion.monthKey,
        year: currentYear,
        winnerClubId: prevChampion.clubId,
        winnerPoints: prevChampion.points,
      });
    }
    return Array.from(map.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  }, [yearHistory, prevChampion, currentYear]);

  const yearlyStandings = useMemo(
    () => computeYearlyClubStandings(mergedYearEntries),
    [mergedYearEntries]
  );

  const topPoints = Math.max(10, standings[0]?.points ?? 10);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Creator Fan Clubs and Yearly Club Leaderboard"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain touch-pan-y bg-black/80"
    >
      <div className="flex min-h-full items-start justify-center p-2.5 sm:items-center sm:p-4">
        <div className="relative my-2 w-full max-w-2xl rounded-3xl border-2 border-sky-400/60 bg-gradient-to-b from-[#0d1629] via-[#0e101c] to-[#080b12] p-4 sm:p-5 shadow-[0_28px_72px_rgba(0,0,0,0.88)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display italic text-2xl sm:text-3xl font-black uppercase tracking-wide text-sky-200 leading-none flex items-center gap-2">
                <Shield className="h-6 w-6 text-sky-400" />
                Creator Fan Clubs
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                {activeTab === 'monthly' ? (
                  <>
                    <strong className="text-sky-200">{monthLabel}</strong> · Monthly winner announced in{' '}
                    <strong className="text-amber-300">{season.daysLeft}d</strong> (1st of every month)!
                  </>
                ) : (
                  <>
                    <strong className="text-amber-200">{currentYear} Club Leaderboard</strong> · Year ends in{' '}
                    <strong className="text-amber-300">{daysLeftInYear}d</strong> (Jan 1)
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close Fan Clubs"
              onClick={() => {
                soundManager.playUiSelect();
                onClose();
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white hover:bg-white/15 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Tab Switcher */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                setActiveTab('monthly');
              }}
              className={`font-display inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-wider transition cursor-pointer ${
                activeTab === 'monthly'
                  ? 'border border-sky-200/80 bg-gradient-to-b from-sky-300 to-sky-500 text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.4)]'
                  : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              This Month
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                setActiveTab('yearly');
              }}
              className={`font-display inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-wider transition cursor-pointer ${
                activeTab === 'yearly'
                  ? 'border border-amber-200/80 bg-gradient-to-b from-amber-300 via-amber-500 to-orange-500 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                  : 'border border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              Yearly Leaderboard
            </button>
          </div>

          {activeTab === 'monthly' ? (
            <>
              {prevChampion && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400/75 bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-amber-500/10 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ClubAvatar fighterId={prevChampion.clubId} sizeClass="h-10 w-10" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-300">
                        <Crown className="h-3.5 w-3.5" />
                        <span>Winner of {prevMonthLabel}</span>
                      </div>
                      <div className="font-display truncate text-sm sm:text-base font-black uppercase text-white">
                        {getClubName(prevChampion.clubId)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-tabular text-sm font-black text-amber-200">
                      {prevChampion.points} pts
                    </div>
                    {meta.clubId === prevChampion.clubId && (
                      <div className="text-[10px] font-bold uppercase text-emerald-300">
                        Your club won!
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/35 bg-sky-500/10 px-3 py-2 text-xs">
                <span className="font-semibold text-sky-100">
                  {meta.clubId ? (
                    <>
                      Your Club: <strong className="text-amber-300">{getClubName(meta.clubId)}</strong> · Your pts this month:{' '}
                      <strong className="text-emerald-300">
                        {meta.clubWeekKey === monthKey ? meta.clubPointsThisWeek : 0}
                      </strong>
                      {' '}· Only <strong className="text-amber-300">#1</strong> wins monthly (+100 coins automatically). 1st, 2nd &amp; 3rd prizes are yearly only!
                    </>
                  ) : (
                    'Only the #1 club wins each month (+100 coins automatically). 1st, 2nd & 3rd place prizes are for the Yearly Leaderboard only!'
                  )}
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    soundManager.playUiSelect();
                    void loadStandings();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-black/35 px-2.5 py-1 text-[10px] font-bold uppercase text-sky-200 hover:bg-sky-500/20 cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {/* Weekly Personal Club Milestones */}
              {engagement && (
                <div className="mt-2.5 rounded-xl border border-amber-400/35 bg-black/35 p-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="uppercase tracking-wider text-amber-200">
                      Your Weekly Club Milestones
                    </span>
                    <span className="font-mono-tabular text-sky-200">
                      {engagement.clubWeeklyPoints} pts this week
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {CLUB_WEEKLY_MILESTONES.map((m) => {
                      const claimed = engagement.clubWeeklyMilestonesClaimed.includes(m.id);
                      const ready = !claimed && engagement.clubWeeklyPoints >= m.points;
                      return (
                        <div
                          key={m.id}
                          className={`rounded-lg border px-2 py-1.5 text-center ${
                            claimed
                              ? 'border-emerald-400/45 bg-emerald-950/25'
                              : ready
                                ? 'border-amber-300 bg-amber-500/20'
                                : 'border-white/10 bg-white/[0.03]'
                          }`}
                        >
                          <div className="text-[10px] font-black uppercase text-white">
                            {m.points} pts
                          </div>
                          <div className="text-[10px] font-bold text-amber-200">
                            +{m.coinReward}🪙
                          </div>
                          {claimed ? (
                            <div className="mt-1 text-[9px] font-black uppercase text-emerald-300">
                              Claimed ✓
                            </div>
                          ) : ready && onClaimClubMilestone ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playUnlockFanfare('gold');
                                onClaimClubMilestone(m.id, m.coinReward);
                              }}
                              className="mt-1 w-full rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950 hover:bg-amber-300 cursor-pointer"
                            >
                              Claim
                            </button>
                          ) : (
                            <div className="mt-1 text-[9px] text-slate-400">{m.label}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-300">
                  <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
                  <span>Loading Monthly Creator War standings...</span>
                </div>
              ) : (
                <div className="mt-3 space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                  {standings.map((club, idx) => {
                    const pos = idx + 1;
                    const joined = meta.clubId === club.clubId;
                    const pct = Math.min(100, Math.round((club.points / topPoints) * 100));
                    return (
                      <div
                        key={club.clubId}
                        className={`flex items-center gap-3 rounded-2xl border p-2.5 ${
                          joined
                            ? 'border-amber-400/75 bg-amber-500/12'
                            : pos === 1
                              ? 'border-sky-300/60 bg-sky-950/35'
                              : 'border-white/10 bg-black/35'
                        }`}
                      >
                        <div className="font-display w-7 shrink-0 text-center text-sm font-black text-amber-200">
                          {pos === 1 ? <Trophy className="mx-auto h-4 w-4 text-amber-300" /> : `#${pos}`}
                        </div>
                        <ClubAvatar fighterId={club.clubId} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display truncate text-sm font-black uppercase text-white flex items-center gap-1.5">
                              {club.clubName}
                              {pos === 1 && club.points > 0 && (
                                <span className="inline-flex items-center gap-0.5 rounded border border-amber-400/60 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-200">
                                  <Coins className="h-2.5 w-2.5 text-amber-300" />
                                  100
                                </span>
                              )}
                            </span>
                            <span className="font-mono-tabular shrink-0 text-xs font-black text-sky-200">
                              {club.points} pts
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className={`h-full rounded-full ${
                                joined
                                  ? 'bg-gradient-to-r from-amber-400 to-orange-400'
                                  : 'bg-gradient-to-r from-sky-400 to-cyan-300'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {joined ? (
                          <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1.5 text-[10px] font-black uppercase text-emerald-200">
                            <Check className="h-3 w-3" /> Joined
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              soundManager.playUiSelect();
                              onJoinClub(club.clubId);
                            }}
                            className="shrink-0 rounded-lg border border-sky-400/50 bg-sky-500/20 px-3 py-1.5 text-[10px] font-black uppercase text-sky-100 hover:bg-sky-500/35 cursor-pointer"
                          >
                            Join
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Yearly Grand Prize Banner */}
              <div className="mt-3 rounded-2xl border-2 border-amber-400/65 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-200">
                    <Crown className="h-4 w-4 text-amber-300" />
                    <span>Year-End Club Rewards ({currentYear})</span>
                  </div>
                  <button
                    type="button"
                    disabled={yearLoading}
                    onClick={() => {
                      soundManager.playUiSelect();
                      void loadYearHistory();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-black/35 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-200 hover:bg-amber-500/20 cursor-pointer"
                  >
                    <RefreshCw className={`h-3 w-3 ${yearLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  {YEARLY_CLUB_PRIZES.map((prize, idx) => (
                    <div
                      key={prize}
                      className={`rounded-xl border px-2 py-1.5 ${
                        idx === 0
                          ? 'border-amber-300/70 bg-amber-500/20'
                          : idx === 1
                            ? 'border-slate-300/50 bg-slate-400/15'
                            : 'border-orange-500/55 bg-orange-500/15'
                      }`}
                    >
                      <div className="text-[10px] font-black uppercase text-white">
                        {idx === 0 ? '1st Place' : idx === 1 ? '2nd Place' : '3rd Place'}
                      </div>
                      <div className="font-mono-tabular mt-0.5 inline-flex items-center justify-center gap-1 text-xs sm:text-sm font-black text-amber-200">
                        <Coins className="h-3 w-3 text-amber-300" />
                        {prize.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-slate-300">
                  The club that wins the most months in <strong className="text-amber-200">{currentYear}</strong> takes #1! Rewards are granted automatically at year end to members of the top 3 clubs.
                </p>
              </div>

              {yearLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-300">
                  <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
                  <span>Loading {currentYear} club rankings...</span>
                </div>
              ) : (
                <div className="mt-3 space-y-2 max-h-[48vh] overflow-y-auto pr-1">
                  {yearlyStandings.map((club, idx) => {
                    const pos = idx + 1;
                    const joined = meta.clubId === club.clubId;
                    const scheduledPrize = idx < YEARLY_CLUB_PRIZES.length ? YEARLY_CLUB_PRIZES[idx] : 0;
                    const rankEmoji =
                      pos === 1 ? '1st' : pos === 2 ? '2nd' : pos === 3 ? '3rd' : `#${pos}`;
                    return (
                      <div
                        key={club.clubId}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-2.5 ${
                          joined
                            ? 'border-amber-400/80 bg-amber-500/15'
                            : pos === 1 && club.monthsWon > 0
                              ? 'border-amber-300/65 bg-amber-950/35'
                              : pos === 2 && club.monthsWon > 0
                                ? 'border-slate-300/45 bg-slate-800/35'
                                : pos === 3 && club.monthsWon > 0
                                  ? 'border-orange-500/50 bg-orange-950/25'
                                  : 'border-white/10 bg-black/35'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div
                            className={`font-display w-9 shrink-0 text-center text-xs font-black uppercase ${
                              pos === 1
                                ? 'text-amber-300'
                                : pos === 2
                                  ? 'text-slate-200'
                                  : pos === 3
                                    ? 'text-orange-300'
                                    : 'text-slate-400'
                            }`}
                          >
                            {rankEmoji}
                          </div>
                          <ClubAvatar fighterId={club.clubId} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display truncate text-sm font-black uppercase text-white">
                                {club.clubName}
                              </span>
                              {joined && (
                                <span className="text-[10px] font-black uppercase text-emerald-300">
                                  (Your Club)
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-slate-300">
                              <span className="font-bold text-sky-200">
                                {club.monthsWon} {club.monthsWon === 1 ? 'month' : 'months'} won
                              </span>
                              {club.winningMonths.length > 0 && (
                                <span className="text-slate-400">
                                  ({club.winningMonths.map(formatShortMonthLabel).join(', ')})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          {scheduledPrize > 0 ? (
                            <div className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-[11px] font-black text-amber-200">
                              <Coins className="h-3 w-3 text-amber-300" />
                              {scheduledPrize.toLocaleString()}
                            </div>
                          ) : (
                            <span className="text-[10px] font-semibold text-slate-500">
                              No prize
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {mergedYearEntries.length === 0 && (
                    <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-center text-[11px] text-slate-400">
                      No completed months recorded yet for {currentYear}. Win this month to take the #1 spot on the yearly board!
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
