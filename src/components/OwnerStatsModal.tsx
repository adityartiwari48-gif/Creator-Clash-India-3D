import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Loader2,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Star,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { OwnerAnalyticsSnapshot, fetchOwnerAnalytics } from '../firebase/services';
import { soundManager } from '../audio/soundEngine';

interface OwnerStatsModalProps {
  onClose: () => void;
}

export function OwnerStatsModal({ onClose }: OwnerStatsModalProps) {
  const [data, setData] = useState<OwnerAnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'players' | 'guests' | 'ratings'>('overview');

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const snap = await fetchOwnerAnalytics();
      setData(snap);
    } catch {
      setErrorMsg('Access denied or could not load stats. Make sure you are signed in with the owner account.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const avgStars =
    data && data.recentRatings.length > 0
      ? (
          data.recentRatings.reduce((sum, r) => sum + r.stars, 0) /
          data.recentRatings.length
        ).toFixed(1)
      : '—';

  const starCounts = [5, 4, 3, 2, 1].map((s) => ({
    star: s,
    count: data ? data.recentRatings.filter((r) => r.stars === s).length : 0,
  }));

  const maxStarCount = Math.max(1, ...starCounts.map((c) => c.count));
  const guestPhoneCount = data ? data.recentGuests.filter((g) => g.platform === 'phone').length : 0;
  const guestDesktopCount = data ? data.recentGuests.filter((g) => g.platform === 'desktop').length : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Owner Private Stats"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain touch-pan-y bg-[#060911]/92 select-text"
    >
      <div className="flex min-h-full items-start justify-center p-2.5 sm:items-center sm:p-4">
        <div className="relative my-2 w-full max-w-2xl rounded-2xl border-2 border-emerald-400/55 bg-gradient-to-b from-[#0d1816] via-[#0f1320] to-[#0a0d16] p-3.5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.85)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.24em] text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Owner Only · Private</span>
              </div>
              <h2 className="font-display mt-0.5 text-xl sm:text-2xl font-black italic uppercase tracking-wide text-white">
                Player &amp; Rating Stats
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  soundManager.playUiSelect();
                  void load();
                }}
                aria-label="Refresh Stats"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onClose();
                }}
                aria-label="Close Owner Stats"
                className="flex h-8 w-8 items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Summary KPI row */}
          <div className="mt-3 sm:mt-4 grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-xl border border-sky-400/35 bg-sky-500/10 p-2.5 sm:p-3 text-center">
              <Users className="mx-auto h-4 w-4 text-sky-300" />
              <div className="font-display mt-1 text-xl sm:text-3xl font-black text-white">
                {data ? data.signedInCount : '—'}
              </div>
              <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-sky-200">
                Signed In
              </div>
            </div>
            <div className="rounded-xl border border-violet-400/35 bg-violet-500/10 p-2.5 sm:p-3 text-center">
              <UserRound className="mx-auto h-4 w-4 text-violet-300" />
              <div className="font-display mt-1 text-xl sm:text-3xl font-black text-white">
                {data ? data.guestCount : '—'}
              </div>
              <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-violet-200">
                Guests
              </div>
            </div>
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-2.5 sm:p-3 text-center">
              <Star className="mx-auto h-4 w-4 fill-amber-400 text-amber-400" />
              <div className="font-display mt-1 text-xl sm:text-3xl font-black text-white">
                {data ? data.ratingCount : '—'}
              </div>
              <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-amber-200">
                Ratings ({avgStars}★)
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-3 sm:mt-4 flex flex-wrap gap-1.5 border-b border-white/10 pb-2 text-xs font-bold">
            {([
              ['overview', 'Overview'],
              ['players', `Signed-In (${data ? data.signedInCount : '—'})`],
              ['guests', `Guests (${data ? data.guestCount : '—'})`],
              ['ratings', 'All Ratings'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  setActiveTab(key);
                }}
                className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${
                  activeTab === key
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                    : 'text-slate-300 hover:bg-white/5 border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-3">
            {loading && !data ? (
              <div className="flex py-10 items-center justify-center gap-2 text-sm text-slate-300">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
                <span>Loading private analytics...</span>
              </div>
            ) : errorMsg ? (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 p-4 text-center text-xs font-semibold text-rose-200">
                {errorMsg}
              </div>
            ) : activeTab === 'overview' && data ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-white/10 bg-black/35 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
                    <BarChart3 className="h-4 w-4 text-amber-400" />
                    <span>Rating Breakdown (latest {data.recentRatings.length})</span>
                  </div>
                  <div className="mt-2.5 space-y-1.5">
                    {starCounts.map(({ star, count }) => (
                      <div key={star} className="flex items-center gap-2 text-xs">
                        <span className="w-8 font-bold text-amber-300">{star}★</span>
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300"
                            style={{ width: `${Math.round((count / maxStarCount) * 100)}%` }}
                          />
                        </div>
                        <span className="w-8 text-right font-mono text-slate-300">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center justify-between rounded-xl border border-violet-400/25 bg-violet-500/10 px-3 py-2.5">
                    <span className="flex items-center gap-1.5 font-bold text-violet-200">
                      <Smartphone className="h-3.5 w-3.5 text-violet-300" />
                      Phone Guests
                    </span>
                    <span className="font-display text-base font-black text-white">
                      {guestPhoneCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-2.5">
                    <span className="flex items-center gap-1.5 font-bold text-sky-200">
                      <Monitor className="h-3.5 w-3.5 text-sky-300" />
                      Desktop Guests
                    </span>
                    <span className="font-display text-base font-black text-white">
                      {guestDesktopCount}
                    </span>
                  </div>
                </div>
                <p className="text-center text-[11px] text-slate-400">
                  Total unique players tracked:{' '}
                  <strong className="text-white">{data.signedInCount + data.guestCount}</strong>{' '}
                  ({data.signedInCount} signed in · {data.guestCount} guest)
                </p>
              </div>
            ) : activeTab === 'players' && data ? (
              data.recentUsers.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">No signed-in players yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.recentUsers.map((u) => (
                    <div
                      key={u.uid}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold text-white">{u.displayName}</div>
                        <div className="truncate text-[11px] text-slate-400">{u.email || '—'}</div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-bold text-amber-300">
                          {u.tournamentWins} {u.tournamentWins === 1 ? 'Win' : 'Wins'}
                        </div>
                        <div className="text-[10px] text-slate-400">{u.updatedLabel}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : activeTab === 'guests' && data ? (
              data.recentGuests.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">No guest logins recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                    <span>Showing latest {data.recentGuests.length} guest logins</span>
                    <span>
                      {guestPhoneCount} phone · {guestDesktopCount} desktop
                    </span>
                  </div>
                  {data.recentGuests.map((g, idx) => (
                    <div
                      key={g.guestId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-violet-400/20 bg-white/[0.04] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/20 text-violet-300">
                          {g.platform === 'phone' ? (
                            <Smartphone className="h-3.5 w-3.5" />
                          ) : (
                            <Monitor className="h-3.5 w-3.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-bold text-white">
                            Guest #{idx + 1}
                          </div>
                          <div className="truncate font-mono text-[10px] text-slate-400">
                            {g.guestId}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-violet-200 inline-block">
                          {g.platform}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">{g.createdLabel}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : data ? (
              data.recentRatings.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">No ratings submitted yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.recentRatings.map((r) => (
                    <div
                      key={r.userId}
                      className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-white truncate">{r.displayName}</div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold text-amber-300">{'★'.repeat(r.stars)}</span>
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
                            {r.platform}
                          </span>
                        </div>
                      </div>
                      {r.comment && (
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                          {r.comment}
                        </p>
                      )}
                      <div className="mt-1 text-[10px] text-slate-500">{r.updatedLabel}</div>
                    </div>
                  ))}
                </div>
              )
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onClose();
            }}
            className="font-display mt-4 w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-black uppercase tracking-wider text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            Close Private Stats
          </button>
        </div>
      </div>
    </div>
  );
}
