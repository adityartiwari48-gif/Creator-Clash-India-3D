import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Coins,
  Crown,
  Download,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Monitor,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Star,
  Trophy,
  UserRound,
  Users,
  X,
} from './Icons';
import {
  AnnouncementType,
  AppSettings,
  OwnerAnalyticsSnapshot,
  OwnerUserRow,
  adminDeleteRating,
  adminGiftPlayerCoins,
  adminGiftPlayerRp,
  adminResetPlayerHandle,
  adminSetRatingHidden,
  fetchOwnerAnalytics,
  saveAppSettings,
} from '../firebase/services';
import { formatMonthLabel, getClubName } from '../data/features';
import { soundManager } from '../audio/soundEngine';

interface OwnerStatsModalProps {
  appSettings: AppSettings;
  onSettingsSaved: (next: AppSettings) => void;
  onClose: () => void;
}

type OwnerTab = 'overview' | 'players' | 'guests' | 'ratings' | 'clubs' | 'controls';

function csvCell(value: unknown): string {
  const raw = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((r) => r.map(csvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function OwnerStatsModal({
  appSettings,
  onSettingsSaved,
  onClose,
}: OwnerStatsModalProps) {
  const [data, setData] = useState<OwnerAnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<OwnerTab>('overview');
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Player management search & 2-tap confirm
  const [playerQuery, setPlayerQuery] = useState('');
  const [confirmResetUid, setConfirmResetUid] = useState<string | null>(null);
  const [confirmDeleteRatingId, setConfirmDeleteRatingId] = useState<string | null>(null);

  // Draft controls state (synced from live appSettings when modal opens)
  const [annEnabled, setAnnEnabled] = useState(appSettings.announcementEnabled);
  const [annText, setAnnText] = useState(appSettings.announcementText);
  const [annType, setAnnType] = useState<AnnouncementType>(appSettings.announcementType);
  const [maintEnabled, setMaintEnabled] = useState(appSettings.maintenanceEnabled);
  const [maintMsg, setMaintMsg] = useState(appSettings.maintenanceMessage);

  useEffect(() => {
    setAnnEnabled(appSettings.announcementEnabled);
    setAnnText(appSettings.announcementText);
    setAnnType(appSettings.announcementType);
    setMaintEnabled(appSettings.maintenanceEnabled);
    setMaintMsg(appSettings.maintenanceMessage);
  }, [appSettings]);

  const flash = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setStatusMsg({ text, tone });
    window.setTimeout(() => {
      setStatusMsg((cur) => (cur && cur.text === text ? null : cur));
    }, 3200);
  }, []);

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

  const filteredUsers = useMemo<OwnerUserRow[]>(() => {
    if (!data) return [];
    const q = playerQuery.trim().toLowerCase();
    if (!q) return data.recentUsers;
    return data.recentUsers.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [data, playerQuery]);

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
  const maxClubPoints = Math.max(1, ...(data?.clubStandings.map((c) => c.points) ?? [1]));
  const guestPhoneCount = data ? data.recentGuests.filter((g) => g.platform === 'phone').length : 0;
  const guestDesktopCount = data ? data.recentGuests.filter((g) => g.platform === 'desktop').length : 0;

  const handleGiftCoins = async (user: OwnerUserRow, amount: number) => {
    soundManager.playUiSelect();
    setBusyKey(`coins_${user.uid}`);
    const result = await adminGiftPlayerCoins(user.uid, amount);
    setBusyKey(null);
    if (result === 'ok') {
      flash(`Gifted +${amount} coins to ${user.handle}!`, 'ok');
    } else if (result === 'no_wallet') {
      flash(`${user.handle} has not created a coin wallet yet.`, 'err');
    } else {
      flash('Could not gift coins right now.', 'err');
    }
  };

  const handleGiftRp = async (user: OwnerUserRow, amount: number) => {
    soundManager.playUiSelect();
    setBusyKey(`rp_${user.uid}`);
    const res = await adminGiftPlayerRp(user.uid, amount);
    setBusyKey(null);
    if (res.status === 'ok' && typeof res.nextRp === 'number') {
      setData((prev) =>
        prev
          ? {
              ...prev,
              recentUsers: prev.recentUsers.map((u) =>
                u.uid === user.uid
                  ? { ...u, rp: res.nextRp!, bestRp: res.nextBestRp ?? u.bestRp }
                  : u
              ),
            }
          : prev
      );
      flash(`Gifted +${amount} RP to ${user.handle} (now ${res.nextRp} RP).`, 'ok');
    } else if (res.status === 'no_profile') {
      flash(`${user.handle} has no leaderboard profile yet.`, 'err');
    } else {
      flash('Could not gift RP right now.', 'err');
    }
  };

  const handleResetHandle = async (user: OwnerUserRow) => {
    if (confirmResetUid !== user.uid) {
      setConfirmResetUid(user.uid);
      return;
    }
    soundManager.playUiSelect();
    setConfirmResetUid(null);
    setBusyKey(`reset_${user.uid}`);
    const ok = await adminResetPlayerHandle(user.uid);
    setBusyKey(null);
    if (ok) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              recentUsers: prev.recentUsers.map((u) =>
                u.uid === user.uid ? { ...u, displayName: 'Player', handle: 'Player' } : u
              ),
            }
          : prev
      );
      flash(`Reset name to "Player".`, 'ok');
    } else {
      flash('Could not reset player name.', 'err');
    }
  };

  const handleToggleHiddenRating = async (userId: string, nextHidden: boolean) => {
    soundManager.playUiSelect();
    setBusyKey(`hide_${userId}`);
    const ok = await adminSetRatingHidden(userId, nextHidden);
    setBusyKey(null);
    if (ok) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              recentRatings: prev.recentRatings.map((r) =>
                r.userId === userId ? { ...r, hidden: nextHidden } : r
              ),
            }
          : prev
      );
      flash(nextHidden ? 'Rating marked as hidden.' : 'Rating restored.', 'ok');
    } else {
      flash('Could not update rating visibility.', 'err');
    }
  };

  const handleDeleteRating = async (userId: string) => {
    if (confirmDeleteRatingId !== userId) {
      setConfirmDeleteRatingId(userId);
      return;
    }
    soundManager.playUiSelect();
    setConfirmDeleteRatingId(null);
    setBusyKey(`del_${userId}`);
    const ok = await adminDeleteRating(userId);
    setBusyKey(null);
    if (ok) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              ratingCount: Math.max(0, prev.ratingCount - 1),
              recentRatings: prev.recentRatings.filter((r) => r.userId !== userId),
            }
          : prev
      );
      flash('Rating deleted.', 'ok');
    } else {
      flash('Could not delete rating.', 'err');
    }
  };

  const handleSaveAnnouncement = async () => {
    soundManager.playUiSelect();
    const cleaned = annText.trim().slice(0, 180);
    if (annEnabled && !cleaned) {
      flash('Write a message before turning the banner ON.', 'err');
      return;
    }
    setBusyKey('save_ann');
    const next: AppSettings = {
      ...appSettings,
      announcementEnabled: annEnabled,
      announcementText: cleaned,
      announcementType: annType,
      announcementId: `ann_${Date.now()}`,
      maintenanceEnabled: maintEnabled,
      maintenanceMessage: maintMsg.trim().slice(0, 220) || appSettings.maintenanceMessage,
    };
    try {
      await saveAppSettings(next);
      onSettingsSaved(next);
      flash(annEnabled ? 'Announcement is now LIVE for all players!' : 'Announcement turned OFF.', 'ok');
    } catch {
      flash('Could not save announcement. Check owner login.', 'err');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveMaintenance = async () => {
    soundManager.playUiSelect();
    setBusyKey('save_maint');
    const next: AppSettings = {
      ...appSettings,
      announcementEnabled: annEnabled,
      announcementText: annText.trim().slice(0, 180),
      announcementType: annType,
      announcementId: appSettings.announcementId || 'init',
      maintenanceEnabled: maintEnabled,
      maintenanceMessage:
        maintMsg.trim().slice(0, 220) || 'Back soon — updating the game with something awesome!',
    };
    try {
      await saveAppSettings(next);
      onSettingsSaved(next);
      flash(
        maintEnabled
          ? 'Maintenance mode ON — players see the updating screen (you stay unlocked).'
          : 'Maintenance mode OFF — game is live for everyone!',
        'ok'
      );
    } catch {
      flash('Could not save maintenance toggle.', 'err');
    } finally {
      setBusyKey(null);
    }
  };

  const exportPlayersCsv = () => {
    if (!data) return;
    soundManager.playUiSelect();
    downloadCsv(
      'creator-clash-players.csv',
      ['UID', 'Display Name', 'Handle', 'Email', 'RP', 'Best RP', 'Tournament Wins', 'Last Updated'],
      data.recentUsers.map((u) => [
        u.uid,
        u.displayName,
        u.handle,
        u.email,
        u.rp ?? '',
        u.bestRp ?? '',
        u.tournamentWins,
        u.updatedLabel,
      ])
    );
    flash(`Exported ${data.recentUsers.length} players to CSV.`);
  };

  const exportGuestsCsv = () => {
    if (!data) return;
    soundManager.playUiSelect();
    downloadCsv(
      'creator-clash-guests.csv',
      ['Guest ID', 'Platform', 'Created'],
      data.recentGuests.map((g) => [g.guestId, g.platform, g.createdLabel])
    );
    flash(`Exported ${data.recentGuests.length} guests to CSV.`);
  };

  const exportRatingsCsv = () => {
    if (!data) return;
    soundManager.playUiSelect();
    downloadCsv(
      'creator-clash-ratings.csv',
      ['User ID', 'Display Name', 'Stars', 'Comment', 'Platform', 'Hidden', 'Updated'],
      data.recentRatings.map((r) => [
        r.userId,
        r.displayName,
        r.stars,
        r.comment,
        r.platform,
        r.hidden ? 'Yes' : 'No',
        r.updatedLabel,
      ])
    );
    flash(`Exported ${data.recentRatings.length} ratings to CSV.`);
  };

  const exportClubsCsv = () => {
    if (!data) return;
    soundManager.playUiSelect();
    downloadCsv(
      `creator-clash-clubs-${data.currentMonthKey}.csv`,
      ['Rank', 'Club ID', 'Club Name', 'Month', 'Points'],
      data.clubStandings.map((c, idx) => [
        idx + 1,
        c.clubId,
        getClubName(c.clubId),
        data.currentMonthKey,
        c.points,
      ])
    );
    flash('Exported fan clubs report to CSV.');
  };

  const tabItems: ReadonlyArray<[OwnerTab, string]> = [
    ['overview', 'Overview'],
    ['players', `Players (${data ? data.signedInCount : '—'})`],
    ['guests', `Guests (${data ? data.guestCount : '—'})`],
    ['ratings', `Ratings (${data ? data.ratingCount : '—'})`],
    ['clubs', 'Fan Clubs'],
    ['controls', 'Controls'],
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Owner Control Panel"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain touch-pan-y bg-[#060911]/92 select-text"
    >
      <div className="flex min-h-full items-start justify-center p-2.5 sm:items-center sm:p-4">
        <div className="relative my-2 w-full max-w-3xl rounded-2xl border-2 border-emerald-400/55 bg-gradient-to-b from-[#0d1816] via-[#0f1320] to-[#0a0d16] p-3.5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.85)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.24em] text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Owner Only · Private Panel</span>
              </div>
              <h2 className="font-display mt-0.5 text-xl sm:text-2xl font-black italic uppercase tracking-wide text-white">
                Stats, Players &amp; Controls
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {appSettings.maintenanceEnabled && (
                <span className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-amber-400/60 bg-amber-500/20 px-2 py-1 text-[10px] font-black uppercase text-amber-200">
                  <ShieldAlert className="h-3 w-3" />
                  Maint ON
                </span>
              )}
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
                aria-label="Close Owner Panel"
                className="flex h-8 w-8 items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {statusMsg && (
            <div
              className={`mt-2.5 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
                statusMsg.tone === 'ok'
                  ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100'
                  : 'border-rose-400/45 bg-rose-500/15 text-rose-100'
              }`}
            >
              {statusMsg.tone === 'ok' ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-300" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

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
            {tabItems.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  setActiveTab(key);
                }}
                className={`rounded-lg px-2.5 sm:px-3 py-1.5 transition cursor-pointer ${
                  activeTab === key
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                    : 'text-slate-300 hover:bg-white/5 border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-3 max-h-[56vh] overflow-y-auto pr-0.5">
            {activeTab === 'controls' ? (
              <div className="space-y-3">
                {/* Feature 5: Announcement Banner */}
                <div className="rounded-xl border border-sky-400/35 bg-sky-950/25 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-sky-200">
                      <Flame className="h-4 w-4 text-sky-300" />
                      <span>Live Announcement Banner</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAnnEnabled((v) => !v)}
                      className={`rounded-lg px-3 py-1 text-[11px] font-black uppercase border cursor-pointer ${
                        annEnabled
                          ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-100'
                          : 'border-white/15 bg-white/5 text-slate-300'
                      }`}
                    >
                      {annEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    {(['update', 'event', 'info'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setAnnType(t)}
                        className={`rounded-md px-2.5 py-1 uppercase border cursor-pointer ${
                          annType === t
                            ? 'border-sky-400/60 bg-sky-500/25 text-sky-100'
                            : 'border-white/10 bg-white/5 text-slate-400'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    maxLength={180}
                    value={annText}
                    onChange={(e) => setAnnText(e.target.value)}
                    placeholder="Example: Weekend Tournament is live! Join now for double coins."
                    className="mt-2.5 w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-400/60 focus:outline-none"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-400">{annText.length}/180 chars</span>
                    <button
                      type="button"
                      disabled={busyKey === 'save_ann'}
                      onClick={() => void handleSaveAnnouncement()}
                      className="rounded-lg bg-sky-400 px-3.5 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-sky-300 disabled:opacity-60 cursor-pointer"
                    >
                      {busyKey === 'save_ann' ? 'Saving...' : 'Save Announcement'}
                    </button>
                  </div>
                </div>

                {/* Feature 8: Maintenance / Update Mode */}
                <div className="rounded-xl border border-amber-400/40 bg-amber-950/20 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-200">
                      <ShieldAlert className="h-4 w-4 text-amber-300" />
                      <span>Maintenance / Update Mode</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMaintEnabled((v) => !v)}
                      className={`rounded-lg px-3 py-1 text-[11px] font-black uppercase border cursor-pointer ${
                        maintEnabled
                          ? 'border-amber-400/70 bg-amber-500/30 text-amber-100'
                          : 'border-white/15 bg-white/5 text-slate-300'
                      }`}
                    >
                      {maintEnabled ? 'ON (LOCKED)' : 'OFF (LIVE)'}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-300">
                    When ON, regular players see the updating screen while your signed-in owner account can still enter and test the game.
                  </p>
                  <textarea
                    rows={2}
                    maxLength={220}
                    value={maintMsg}
                    onChange={(e) => setMaintMsg(e.target.value)}
                    placeholder="Back soon — updating the game with something awesome!"
                    className="mt-2.5 w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400/60 focus:outline-none"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-400">{maintMsg.length}/220 chars</span>
                    <button
                      type="button"
                      disabled={busyKey === 'save_maint'}
                      onClick={() => void handleSaveMaintenance()}
                      className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
                    >
                      {busyKey === 'save_maint' ? 'Saving...' : 'Save Maintenance'}
                    </button>
                  </div>
                </div>
              </div>
            ) : loading && !data ? (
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

                {/* Feature 7: Export CSV Reports */}
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/20 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-200">
                    <Download className="h-4 w-4 text-emerald-300" />
                    <span>Export Reports (CSV for Excel / Sheets)</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={exportPlayersCsv}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-2 text-sky-100 hover:bg-sky-500/25 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Players
                    </button>
                    <button
                      type="button"
                      onClick={exportGuestsCsv}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2.5 py-2 text-violet-100 hover:bg-violet-500/25 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Guests
                    </button>
                    <button
                      type="button"
                      onClick={exportRatingsCsv}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-2 text-amber-100 hover:bg-amber-500/25 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Ratings
                    </button>
                    <button
                      type="button"
                      onClick={exportClubsCsv}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-2 text-emerald-100 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Fan Clubs
                    </button>
                  </div>
                </div>

                <p className="text-center text-[11px] text-slate-400">
                  Total unique players tracked:{' '}
                  <strong className="text-white">{data.signedInCount + data.guestCount}</strong>{' '}
                  ({data.signedInCount} signed in · {data.guestCount} guest)
                </p>
              </div>
            ) : activeTab === 'players' && data ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={playerQuery}
                    onChange={(e) => setPlayerQuery(e.target.value)}
                    placeholder="Search player name, handle, email, or UID..."
                    className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={exportPlayersCsv}
                    className="shrink-0 flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/25 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </button>
                </div>

                {filteredUsers.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">No matching players found.</p>
                ) : (
                  <div className="space-y-2">
                    {filteredUsers.map((u) => (
                      <div
                        key={u.uid}
                        className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate font-bold text-white">
                              {u.handle}
                              {u.displayName !== u.handle && (
                                <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                                  ({u.displayName})
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[11px] text-slate-400">{u.email || u.uid}</div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="font-bold text-amber-300">
                              {u.rp !== null ? `${u.rp} RP` : 'No LB'} · {u.tournamentWins}W
                            </div>
                            <div className="text-[10px] text-slate-400">{u.updatedLabel}</div>
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyKey === `coins_${u.uid}`}
                            onClick={() => void handleGiftCoins(u, 500)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
                          >
                            <Coins className="h-3 w-3" />
                            +500 Coins
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `rp_${u.uid}` || !u.hasLeaderboard}
                            onClick={() => void handleGiftRp(u, 50)}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40 cursor-pointer"
                          >
                            <Trophy className="h-3 w-3" />
                            +50 RP
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `reset_${u.uid}`}
                            onClick={() => void handleResetHandle(u)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold disabled:opacity-50 cursor-pointer ${
                              confirmResetUid === u.uid
                                ? 'border-rose-400 bg-rose-500/30 text-rose-100'
                                : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            <RotateCcw className="h-3 w-3" />
                            {confirmResetUid === u.uid ? 'Confirm Reset' : 'Reset Name'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : activeTab === 'guests' && data ? (
              data.recentGuests.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">No guest logins recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                    <span>
                      Latest {data.recentGuests.length} guests · {guestPhoneCount} phone · {guestDesktopCount} desktop
                    </span>
                    <button
                      type="button"
                      onClick={exportGuestsCsv}
                      className="inline-flex items-center gap-1 rounded-md border border-violet-400/40 bg-violet-500/15 px-2 py-1 text-[10px] font-bold text-violet-100 hover:bg-violet-500/25 cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      CSV
                    </button>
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
                          <div className="truncate font-bold text-white">Guest #{idx + 1}</div>
                          <div className="truncate font-mono text-[10px] text-slate-400">{g.guestId}</div>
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
            ) : activeTab === 'ratings' && data ? (
              data.recentRatings.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">No ratings submitted yet.</p>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
                    <span>Moderate spam ratings/comments (Hide or Delete)</span>
                    <button
                      type="button"
                      onClick={exportRatingsCsv}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-100 hover:bg-amber-500/25 cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      CSV
                    </button>
                  </div>
                  {data.recentRatings.map((r) => (
                    <div
                      key={r.userId}
                      className={`rounded-xl border p-3 text-xs ${
                        r.hidden
                          ? 'border-rose-400/35 bg-rose-950/20 opacity-75'
                          : 'border-white/10 bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-white truncate">{r.displayName}</span>
                          {r.hidden && (
                            <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-[9px] font-black uppercase text-rose-200">
                              Hidden
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold text-amber-300">{'★'.repeat(r.stars)}</span>
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
                            {r.platform}
                          </span>
                        </div>
                      </div>
                      {r.comment && (
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">{r.comment}</p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-500">{r.updatedLabel}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyKey === `hide_${r.userId}`}
                            onClick={() => void handleToggleHiddenRating(r.userId, !r.hidden)}
                            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-bold text-slate-200 hover:bg-white/15 cursor-pointer"
                          >
                            {r.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                            {r.hidden ? 'Show' : 'Hide'}
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `del_${r.userId}`}
                            onClick={() => void handleDeleteRating(r.userId)}
                            className={`rounded-md border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                              confirmDeleteRatingId === r.userId
                                ? 'border-rose-400 bg-rose-500/35 text-white'
                                : 'border-rose-400/35 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                            }`}
                          >
                            {confirmDeleteRatingId === r.userId ? 'Confirm Delete' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : activeTab === 'clubs' && data ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-amber-400/35 bg-black/35 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-200">
                      <Crown className="h-4 w-4 text-amber-300" />
                      <span>Top Fan Clubs ({formatMonthLabel(data.currentMonthKey)})</span>
                    </div>
                    <button
                      type="button"
                      onClick={exportClubsCsv}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-100 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      CSV
                    </button>
                  </div>

                  {data.clubStandings.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-400">No fan club points recorded yet this month.</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {data.clubStandings.map((c, idx) => (
                        <div key={c.clubId} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-bold text-white">
                              #{idx + 1} {getClubName(c.clubId)}
                            </span>
                            <span className="shrink-0 font-mono font-bold text-amber-300">
                              {c.points.toLocaleString()} pts
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-400 to-yellow-300"
                              style={{ width: `${Math.max(2, Math.round((c.points / maxClubPoints) * 100))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {data.prevClubChampion && (
                  <div className="flex items-center justify-between rounded-xl border border-amber-300/35 bg-amber-500/10 px-3.5 py-2.5 text-xs">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                        Last Month Champion · {formatMonthLabel(data.prevClubChampion.monthKey)}
                      </div>
                      <div className="font-display text-base font-black text-white">
                        {getClubName(data.prevClubChampion.clubId)}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-amber-300">
                      {data.prevClubChampion.points.toLocaleString()} pts
                    </span>
                  </div>
                )}

                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-200">
                    {data.currentYear} Monthly Champion History
                  </div>
                  {data.clubYearHistory.length === 0 ? (
                    <p className="mt-2 text-[11px] text-slate-400">
                      No monthly champions archived yet for {data.currentYear}.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-1.5">
                      {data.clubYearHistory.map((h) => (
                        <div
                          key={h.monthKey}
                          className="flex items-center justify-between rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-xs"
                        >
                          <span className="text-slate-300">{formatMonthLabel(h.monthKey)}</span>
                          <span className="font-bold text-white">{getClubName(h.winnerClubId)}</span>
                          <span className="font-mono text-amber-300">
                            {h.winnerPoints.toLocaleString()} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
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
            Close Owner Panel
          </button>
        </div>
      </div>
    </div>
  );
}
