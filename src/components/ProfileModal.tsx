import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Loader2,
  MoreVertical,
  Pencil,
  RefreshCw,
  Swords,
  Trophy,
  User as UserIcon,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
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
import { fetchLeaderboardEntryByUid, fetchLeaderboardPage } from '../firebase/services';
import { soundManager } from '../audio/soundEngine';
import {
  FriendRequestRecord,
  getCurrentSeasonInfo,
  getSeasonBadge,
  isUserOnline,
} from '../data/features';
import {
  EngagementSaveData,
  MASTERY_MILESTONES,
  getMasteryLevelInfo,
} from '../data/engagement';

export type ProfileTab = 'profile' | 'history' | 'leaderboard' | 'friends';

interface ProfileModalProps {
  profile: PlayerProfileData;
  history: MatchRecord[];
  isSignedIn: boolean;
  currentUid?: string | null;
  initialTab?: ProfileTab;
  friendRequests?: FriendRequestRecord[];
  friendsPresence?: Record<string, number>;
  seasonBadges?: string[];
  engagement?: EngagementSaveData;
  onClaimMasteryMilestone?: (key: string, coins: number) => void;
  onSendFriendRequest?: (target: {
    uid: string;
    handle: string;
    avatarFighterId: FighterId;
  }) => Promise<'sent' | 'already_pending' | 'already_friends' | 'error'>;
  onRespondFriendRequest?: (pairId: string, status: 'accepted' | 'declined') => Promise<boolean>;
  onRemoveFriendPair?: (pairId: string) => Promise<boolean>;
  onRefreshPresence?: () => void;
  onChallengeFriend?: (handle: string) => void;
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

const LEADERBOARD_PAGE_SIZE = 50;

export function ProfileModal({
  profile,
  history,
  isSignedIn,
  currentUid = null,
  initialTab = 'profile',
  friendRequests = [],
  friendsPresence = {},
  seasonBadges = [],
  engagement,
  onClaimMasteryMilestone,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriendPair,
  onRefreshPresence,
  onChallengeFriend,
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
  const [lbCursor, setLbCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [lbHasMore, setLbHasMore] = useState(false);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbLoadingMore, setLbLoadingMore] = useState(false);
  const [lbError, setLbError] = useState<string | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<LeaderboardEntry | null>(null);
  const lbSentinelRef = useRef<HTMLDivElement | null>(null);

  const [newFriendHandle, setNewFriendHandle] = useState('');
  const [friendActionMsg, setFriendActionMsg] = useState<string | null>(null);
  const [busyPairId, setBusyPairId] = useState<string | null>(null);
  const [openMenuPairId, setOpenMenuPairId] = useState<string | null>(null);
  const [friendProfileView, setFriendProfileView] = useState<{
    uid: string;
    handle: string;
    avatarFighterId: FighterId;
    loading: boolean;
    entry: LeaderboardEntry | null;
  } | null>(null);

  const seasonInfo = useMemo(() => getCurrentSeasonInfo(), []);
  const mySeasonBadge = useMemo(() => getSeasonBadge(profile.bestRp), [profile.bestRp]);
  const myUid = currentUid || profile.uid;

  useEffect(() => {
    setDraftHandle(profile.handle);
    setDraftAvatar(profile.avatarFighterId);
  }, [profile.handle, profile.avatarFighterId]);

  useEffect(() => {
    if (!openMenuPairId) return;
    const handleOutside = () => setOpenMenuPairId(null);
    window.addEventListener('click', handleOutside);
    return () => window.removeEventListener('click', handleOutside);
  }, [openMenuPairId]);

  const loadLeaderboardInitial = useCallback(async () => {
    setLbLoading(true);
    setLbError(null);
    try {
      const page = await fetchLeaderboardPage(LEADERBOARD_PAGE_SIZE, null);
      setLeaderboard(page.entries);
      setLbCursor(page.lastDoc);
      setLbHasMore(page.hasMore);
    } catch {
      setLbError('Could not load leaderboard right now. Please try again.');
    } finally {
      setLbLoading(false);
    }
  }, []);

  const loadMoreLeaderboard = useCallback(async () => {
    if (lbLoading || lbLoadingMore || !lbHasMore || !lbCursor) return;
    setLbLoadingMore(true);
    try {
      const page = await fetchLeaderboardPage(LEADERBOARD_PAGE_SIZE, lbCursor);
      setLeaderboard((prev) => {
        const seen = new Set(prev.map((p) => p.uid));
        const next = [...prev];
        for (const item of page.entries) {
          if (!seen.has(item.uid)) {
            seen.add(item.uid);
            next.push(item);
          }
        }
        return next;
      });
      setLbCursor(page.lastDoc);
      setLbHasMore(page.hasMore);
    } catch {
      setLbError('Could not load more players. Please try again.');
    } finally {
      setLbLoadingMore(false);
    }
  }, [lbLoading, lbLoadingMore, lbHasMore, lbCursor]);

  useEffect(() => {
    if (tab === 'leaderboard' || tab === 'friends') {
      void loadLeaderboardInitial();
    }
    if (tab === 'friends' && onRefreshPresence) {
      onRefreshPresence();
    }
  }, [tab, loadLeaderboardInitial, onRefreshPresence]);

  useEffect(() => {
    if (tab !== 'leaderboard' || !lbHasMore || lbLoading || lbLoadingMore) return;
    const node = lbSentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          void loadMoreLeaderboard();
        }
      },
      { rootMargin: '160px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [tab, lbHasMore, lbLoading, lbLoadingMore, loadMoreLeaderboard]);

  const incomingRequests = useMemo(
    () => friendRequests.filter((r) => r.status === 'pending' && r.toUid === myUid),
    [friendRequests, myUid]
  );

  const sentRequests = useMemo(
    () => friendRequests.filter((r) => r.status === 'pending' && r.fromUid === myUid),
    [friendRequests, myUid]
  );

  const acceptedFriends = useMemo(
    () =>
      friendRequests
        .filter((r) => r.status === 'accepted')
        .map((r) => {
          const isSender = r.fromUid === myUid;
          const uid = isSender ? r.toUid : r.fromUid;
          const handle = isSender ? r.toHandle : r.fromHandle;
          const avatarFighterId = isSender ? r.toAvatar : r.fromAvatar;
          return {
            pairId: r.id,
            uid,
            handle,
            avatarFighterId,
            online: isUserOnline(friendsPresence[uid]),
          };
        }),
    [friendRequests, myUid, friendsPresence]
  );

  const getRelationForUid = useCallback(
    (targetUid: string): FriendRequestRecord | undefined =>
      friendRequests.find(
        (r) =>
          (r.fromUid === myUid && r.toUid === targetUid) ||
          (r.toUid === myUid && r.fromUid === targetUid)
      ),
    [friendRequests, myUid]
  );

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
    const idx = leaderboard.findIndex((e) => e.uid === myUid);
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboard, myUid]);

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

  const handleTriggerSendRequest = async (target: {
    uid: string;
    handle: string;
    avatarFighterId: FighterId;
  }) => {
    if (!onSendFriendRequest) return;
    setFriendActionMsg(null);
    setBusyPairId(target.uid);
    try {
      const result = await onSendFriendRequest(target);
      if (result === 'sent') {
        setFriendActionMsg(`Friend request sent to @${target.handle}.`);
      } else if (result === 'already_pending') {
        setFriendActionMsg(`Request with @${target.handle} is already pending.`);
      } else if (result === 'already_friends') {
        setFriendActionMsg(`You are already friends with @${target.handle}.`);
      } else {
        setFriendActionMsg('Could not send request. Make sure your email is verified.');
      }
    } finally {
      setBusyPairId(null);
    }
  };

  const handleOpenFriendProfile = async (fr: {
    uid: string;
    handle: string;
    avatarFighterId: FighterId;
  }) => {
    setOpenMenuPairId(null);
    setFriendProfileView({
      uid: fr.uid,
      handle: fr.handle,
      avatarFighterId: fr.avatarFighterId,
      loading: true,
      entry: null,
    });
    const cached = leaderboard.find((e) => e.uid === fr.uid) ?? null;
    if (cached) {
      setFriendProfileView({
        uid: fr.uid,
        handle: cached.handle,
        avatarFighterId: cached.avatarFighterId,
        loading: false,
        entry: cached,
      });
      return;
    }
    const fetched = await fetchLeaderboardEntryByUid(fr.uid);
    setFriendProfileView((prev) =>
      prev && prev.uid === fr.uid
        ? {
            ...prev,
            handle: fetched?.handle || prev.handle,
            avatarFighterId: fetched?.avatarFighterId || prev.avatarFighterId,
            loading: false,
            entry: fetched,
          }
        : prev
    );
  };

  const renderFriendActionButton = (target: {
    uid: string;
    handle: string;
    avatarFighterId: FighterId;
  }) => {
    if (target.uid === myUid) return null;
    if (!isSignedIn) {
      return (
        <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-stone-300">
          Sign in to add
        </span>
      );
    }
    const rel = getRelationForUid(target.uid);
    if (rel?.status === 'accepted') {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-200">
          <Check className="h-3 w-3" /> Friends
        </span>
      );
    }
    if (rel?.status === 'pending' && rel.fromUid === myUid) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-[10px] font-black uppercase text-amber-200">
          Pending
        </span>
      );
    }
    if (rel?.status === 'pending' && rel.toUid === myUid) {
      return (
        <button
          type="button"
          disabled={busyPairId === rel.id || !onRespondFriendRequest}
          onClick={() => {
            if (!onRespondFriendRequest) return;
            soundManager.playUiSelect();
            setBusyPairId(rel.id);
            void onRespondFriendRequest(rel.id, 'accepted').finally(() => setBusyPairId(null));
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[10px] font-black uppercase text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
        >
          <Check className="h-3 w-3" /> Accept
        </button>
      );
    }
    return (
      <button
        type="button"
        disabled={busyPairId === target.uid || !onSendFriendRequest}
        onClick={() => {
          soundManager.playUiSelect();
          void handleTriggerSendRequest(target);
        }}
        className="inline-flex items-center gap-1 rounded-lg bg-sky-500/90 px-2.5 py-1 text-[10px] font-black uppercase text-slate-950 hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
      >
        {busyPairId === target.uid ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <UserPlus className="h-3 w-3" />
        )}
        <span>Send Request</span>
      </button>
    );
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
                    : tab === 'friends'
                      ? 'FRIENDS'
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

          {/* 4-Tab Pill Navigation */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {([
              ['profile', 'PROFILE'],
              ['history', 'HISTORY'],
              ['leaderboard', 'LEADERBOARD'],
              [
                'friends',
                `FRIENDS${acceptedFriends.length > 0 ? ` (${acceptedFriends.length})` : ''}`,
              ],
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
                    setOpenMenuPairId(null);
                    setFriendActionMsg(null);
                  }}
                  className={`font-display relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-black uppercase tracking-wider transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 text-[#1b0e05] shadow-[0_0_16px_rgba(245,158,11,0.45)] border border-amber-200/80'
                      : 'border border-[#9c7845]/55 bg-[#21170f] text-amber-100 hover:bg-[#2d2015]'
                  }`}
                >
                  {key === 'leaderboard' && (
                    <Trophy className={`h-3.5 w-3.5 ${active ? 'text-[#1b0e05]' : 'text-amber-400'}`} />
                  )}
                  {key === 'friends' && (
                    <Users className={`h-3.5 w-3.5 ${active ? 'text-[#1b0e05]' : 'text-sky-300'}`} />
                  )}
                  <span>{label}</span>
                  {key === 'friends' && incomingRequests.length > 0 && (
                    <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white">
                      {incomingRequests.length}
                    </span>
                  )}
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

              {/* Season Info & Badge Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/35 bg-sky-950/25 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-black uppercase tracking-wide text-sky-200">
                    {seasonInfo.seasonName}
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-black uppercase ${mySeasonBadge.colorClass}`}>
                    {mySeasonBadge.emoji} {mySeasonBadge.label} Badge
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-slate-300">
                  Resets in <strong className="text-amber-300">{seasonInfo.daysLeft}d</strong> (soft RP reset)
                </span>
              </div>

              {seasonBadges.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="font-bold uppercase tracking-wider text-stone-400">Past Badges:</span>
                  {seasonBadges.map((b) => (
                    <span key={b} className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-bold text-amber-200">
                      {b}
                    </span>
                  ))}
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

              {/* Creator Mastery (Lv 1–100 per fighter) */}
              {engagement && (
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-200/75">
                    <span>Creator Mastery (Lv 1–100)</span>
                    <span className="text-[10px] normal-case tracking-normal text-stone-400">
                      Rewards at Lv 3 / 6 / 10 / 25 / 50 / 75 / 100 (up to +2,500🪙)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {YOUTUBER_ROSTER.map((f) => {
                      const xp = engagement.fighterMasteryXp[f.id] ?? 0;
                      const info = getMasteryLevelInfo(xp);
                      const readyMilestone = MASTERY_MILESTONES.find(
                        (m) =>
                          info.level >= m.level &&
                          !engagement.masteryClaimedKeys.includes(`${f.id}:${m.level}`)
                      );
                      return (
                        <div
                          key={f.id}
                          className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${
                            readyMilestone
                              ? 'border-amber-300/80 bg-amber-500/15'
                              : 'border-white/10 bg-[#120d08]/90'
                          }`}
                        >
                          <FighterCircleAvatar fighterId={f.id} sizeClass="h-9 w-9" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1 text-[11px]">
                              <span className="font-display truncate font-black uppercase text-amber-100">
                                {f.name}
                              </span>
                              <span className="shrink-0 font-black text-sky-300">
                                LV {info.level} · {info.rankLabel}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-300"
                                style={{ width: `${info.pct}%` }}
                              />
                            </div>
                          </div>
                          {readyMilestone && onClaimMasteryMilestone && (
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playUnlockFanfare('gold');
                                onClaimMasteryMilestone(
                                  `${f.id}:${readyMilestone.level}`,
                                  readyMilestone.coinReward
                                );
                              }}
                              className="shrink-0 rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-black uppercase text-slate-950 hover:bg-amber-300 cursor-pointer"
                            >
                              +{readyMilestone.coinReward}🪙
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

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

          {/* TAB 3: INFINITE LEADERBOARD */}
          {tab === 'leaderboard' && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-300">
                <span>
                  All signed-in ranked players ({leaderboard.length} loaded{lbHasMore ? '+' : ''}) · tap a player to view profile
                </span>
                <button
                  type="button"
                  disabled={lbLoading}
                  onClick={() => {
                    soundManager.playUiSelect();
                    void loadLeaderboardInitial();
                  }}
                  className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-[#23180f] px-2.5 py-1 text-[10px] font-bold uppercase text-amber-200 hover:bg-[#322215] cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${lbLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {friendActionMsg && (
                <div className="rounded-xl border border-sky-400/40 bg-sky-950/35 px-3 py-2 text-xs font-semibold text-sky-100">
                  {friendActionMsg}
                </div>
              )}

              {selectedPlayer && (
                <div className="rounded-2xl border border-amber-400/60 bg-[#1a130b] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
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
                    <div className="flex items-center gap-1.5">
                      {renderFriendActionButton({
                        uid: selectedPlayer.uid,
                        handle: selectedPlayer.handle,
                        avatarFighterId: selectedPlayer.avatarFighterId,
                      })}
                      <button
                        type="button"
                        onClick={() => setSelectedPlayer(null)}
                        className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-stone-200 hover:bg-white/15 cursor-pointer"
                      >
                        Back
                      </button>
                    </div>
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
              ) : lbError && leaderboard.length === 0 ? (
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
                    const isMe = entry.uid === myUid;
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
                            className={`font-display w-10 shrink-0 text-center font-black ${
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
                            {(() => {
                              const sb = getSeasonBadge(entry.bestRp || entry.rp);
                              return (
                                <span className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[9px] font-black uppercase whitespace-nowrap ${sb.colorClass}`}>
                                  {sb.emoji} {sb.label}
                                </span>
                              );
                            })()}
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

                  {/* Infinite scroll sentinel + explicit button */}
                  <div ref={lbSentinelRef} className="pt-2 text-center">
                    {lbHasMore ? (
                      <button
                        type="button"
                        disabled={lbLoadingMore}
                        onClick={() => void loadMoreLeaderboard()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-[#23180f] px-4 py-2 text-xs font-black uppercase text-amber-200 hover:bg-[#322215] disabled:opacity-60 cursor-pointer"
                      >
                        {lbLoadingMore ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        <span>{lbLoadingMore ? 'Loading more players...' : 'Load More Players'}</span>
                      </button>
                    ) : (
                      <div className="py-1 text-[11px] font-semibold text-stone-400">
                        Showing all {leaderboard.length} signed-in ranked players
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Bottom Player Position Summary Bar */}
              <div className="rounded-xl border border-amber-400/60 bg-gradient-to-r from-[#2e200d] to-[#1e150a] px-4 py-2.5 text-xs sm:text-sm font-black uppercase tracking-wide text-amber-300">
                YOU: {myLeaderboardRank ? `#${myLeaderboardRank}` : 'Unranked'} · @ {profile.handle} ·{' '}
                {profile.rp} RP · {profile.wins}W {profile.losses}L
              </div>
            </div>
          )}

          {/* TAB 4: FRIENDS, REQUESTS, ONLINE STATUS & 3-DOT MENU */}
          {tab === 'friends' && (
            <div className="mt-4 space-y-3.5">
              {!isSignedIn && (
                <div className="rounded-2xl border border-amber-400/45 bg-amber-950/30 p-3 text-xs font-semibold text-amber-100">
                  Sign in with Google or a verified email account to send friend requests, accept friends, see Online/Offline status, and challenge friends.
                </div>
              )}

              {friendActionMsg && (
                <div className="rounded-xl border border-sky-400/40 bg-sky-950/35 px-3 py-2 text-xs font-semibold text-sky-100">
                  {friendActionMsg}
                </div>
              )}

              {/* Search by in-game name only (no badges) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = newFriendHandle.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
                  if (clean.length < 2) return;
                  const exactMatch = leaderboard.find(
                    (p) => p.uid !== myUid && p.handle.toLowerCase() === clean.toLowerCase()
                  );
                  if (!exactMatch) {
                    setFriendActionMsg(
                      lbHasMore
                        ? `No loaded match for "${clean}". Tap "Load More Players" below to search further.`
                        : `No signed-in player found named "${clean}".`
                    );
                    return;
                  }
                  soundManager.playUiSelect();
                  void handleTriggerSendRequest({
                    uid: exactMatch.uid,
                    handle: exactMatch.handle,
                    avatarFighterId: exactMatch.avatarFighterId,
                  });
                  setNewFriendHandle('');
                }}
                className="space-y-2 rounded-2xl border border-sky-400/35 bg-black/35 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={newFriendHandle}
                    onChange={(e) => setNewFriendHandle(e.target.value.replace(/[^a-zA-Z0-9\s]/g, '').slice(0, 24))}
                    placeholder="Search player by in-game name"
                    className="min-w-[180px] flex-1 rounded-xl border border-white/15 bg-[#0f131f] px-3 py-2 text-xs font-semibold text-white placeholder-slate-400 outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    disabled={newFriendHandle.trim().length < 2 || !isSignedIn}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Send Request
                  </button>
                </div>
                <p className="text-[11px] font-medium text-slate-400">
                  Send a friend request by in-game name. Once accepted, you can see Online/Offline status and Challenge them!
                </p>

                {newFriendHandle.trim().length >= 1 && (() => {
                  const q = newFriendHandle.trim().toLowerCase();
                  const matches = leaderboard
                    .filter((p) => p.uid !== myUid && p.handle.toLowerCase().includes(q))
                    .slice(0, 6);
                  return (
                    <div className="mt-1 space-y-1.5 border-t border-white/10 pt-2">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-300">
                        <span>Matching Players</span>
                        {lbHasMore && (
                          <button
                            type="button"
                            disabled={lbLoadingMore}
                            onClick={() => void loadMoreLeaderboard()}
                            className="text-amber-300 underline hover:text-amber-200 cursor-pointer"
                          >
                            {lbLoadingMore ? 'Loading...' : 'Search More'}
                          </button>
                        )}
                      </div>
                      {matches.length === 0 ? (
                        <div className="text-[11px] text-slate-400 py-1">
                          No loaded players match &ldquo;{newFriendHandle.trim()}&rdquo;.
                        </div>
                      ) : (
                        matches.map((p) => (
                          <div
                            key={p.uid}
                            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#121622] px-2.5 py-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <FighterCircleAvatar fighterId={p.avatarFighterId} sizeClass="h-7 w-7" />
                              <span className="font-display truncate text-xs font-black text-amber-50">
                                @ {p.handle}
                              </span>
                            </div>
                            {renderFriendActionButton({
                              uid: p.uid,
                              handle: p.handle,
                              avatarFighterId: p.avatarFighterId,
                            })}
                          </div>
                        ))
                      )}
                    </div>
                  );
                })()}
              </form>

              {/* Friend Profile Card (from 3-dot menu) */}
              {friendProfileView && (
                <div className="rounded-2xl border border-amber-400/65 bg-[#1a130b] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FighterCircleAvatar fighterId={friendProfileView.avatarFighterId} sizeClass="h-12 w-12" />
                      <div className="min-w-0">
                        <div className="font-display truncate text-lg font-black uppercase text-amber-100">
                          @ {friendProfileView.handle}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              isUserOnline(friendsPresence[friendProfileView.uid])
                                ? 'bg-emerald-400'
                                : 'bg-stone-500'
                            }`}
                          />
                          <span
                            className={
                              isUserOnline(friendsPresence[friendProfileView.uid])
                                ? 'text-emerald-300'
                                : 'text-stone-400'
                            }
                          >
                            {isUserOnline(friendsPresence[friendProfileView.uid]) ? 'Online' : 'Offline'}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFriendProfileView(null)}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-stone-200 hover:bg-white/15 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {friendProfileView.loading ? (
                    <div className="flex items-center gap-2 py-2 text-xs text-stone-300">
                      <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
                      <span>Loading friend profile...</span>
                    </div>
                  ) : friendProfileView.entry ? (
                    <div className="grid grid-cols-4 gap-2 text-center text-xs">
                      <div className="rounded-xl bg-black/35 p-2">
                        <div className="font-display text-lg font-black text-amber-200">
                          {friendProfileView.entry.rp}
                        </div>
                        <div className="text-[9px] uppercase text-stone-400">RP</div>
                      </div>
                      <div className="rounded-xl bg-black/35 p-2">
                        <div className="font-display text-lg font-black text-amber-200">
                          {friendProfileView.entry.bestRp}
                        </div>
                        <div className="text-[9px] uppercase text-stone-400">BEST</div>
                      </div>
                      <div className="rounded-xl bg-black/35 p-2">
                        <div className="font-display text-lg font-black text-amber-200">
                          {friendProfileView.entry.wins}W·{friendProfileView.entry.losses}L
                        </div>
                        <div className="text-[9px] uppercase text-stone-400">RANKED</div>
                      </div>
                      <div className="rounded-xl bg-black/35 p-2">
                        <div className="font-display text-lg font-black text-amber-200">
                          {friendProfileView.entry.bestStreak}
                        </div>
                        <div className="text-[9px] uppercase text-stone-400">STREAK</div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-stone-400">
                      This friend has not played a ranked match yet.
                    </div>
                  )}
                </div>
              )}

              {/* Incoming Friend Requests */}
              {incomingRequests.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-emerald-400/40 bg-emerald-950/20 p-3">
                  <div className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                    Incoming Requests ({incomingRequests.length})
                  </div>
                  {incomingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 p-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FighterCircleAvatar fighterId={req.fromAvatar} sizeClass="h-9 w-9" />
                        <span className="font-display truncate text-sm font-black text-amber-50">
                          @ {req.fromHandle}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyPairId === req.id || !onRespondFriendRequest}
                          onClick={() => {
                            if (!onRespondFriendRequest) return;
                            soundManager.playUiSelect();
                            setBusyPairId(req.id);
                            void onRespondFriendRequest(req.id, 'accepted').finally(() => {
                              setBusyPairId(null);
                              if (onRefreshPresence) onRefreshPresence();
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-[10px] font-black uppercase text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="h-3 w-3" /> Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyPairId === req.id || !onRespondFriendRequest}
                          onClick={() => {
                            if (!onRespondFriendRequest) return;
                            soundManager.playUiSelect();
                            setBusyPairId(req.id);
                            void onRespondFriendRequest(req.id, 'declined').finally(() =>
                              setBusyPairId(null)
                            );
                          }}
                          className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[10px] font-bold uppercase text-stone-300 hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-50 cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Accepted Friends List (with Online/Offline, Challenge, and 3-Dot Menu) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-200/80">
                    Your Friends ({acceptedFriends.length})
                  </div>
                  {acceptedFriends.length > 0 && onRefreshPresence && (
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playUiSelect();
                        onRefreshPresence();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold uppercase text-stone-300 hover:text-white cursor-pointer"
                    >
                      <RefreshCw className="h-2.5 w-2.5" /> Status
                    </button>
                  )}
                </div>

                {acceptedFriends.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-black/30 py-8 text-center text-xs font-semibold text-stone-400">
                    No friends yet. Send a friend request above or from the Leaderboard — once they accept, they&apos;ll appear here!
                  </div>
                ) : (
                  acceptedFriends.map((fr) => {
                    const h2h = history.filter(
                      (m) =>
                        m.opponentLabel.toLowerCase().includes(fr.handle.toLowerCase()) ||
                        m.modeLabel.toLowerCase().includes(fr.handle.toLowerCase())
                    );
                    const h2hWins = h2h.filter((m) => m.won).length;
                    const h2hLosses = h2h.length - h2hWins;
                    const menuOpen = openMenuPairId === fr.pairId;
                    return (
                      <div
                        key={fr.pairId}
                        className="relative flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/12 bg-[#14100c]/92 p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative shrink-0">
                            <FighterCircleAvatar fighterId={fr.avatarFighterId} sizeClass="h-10 w-10" />
                            <span
                              title={fr.online ? 'Online' : 'Offline'}
                              className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#14100c] ${
                                fr.online ? 'bg-emerald-400' : 'bg-stone-500'
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-display truncate text-sm font-black uppercase text-amber-100">
                                @ {fr.handle}
                              </span>
                              <span
                                className={`text-[10px] font-black uppercase ${
                                  fr.online ? 'text-emerald-300' : 'text-stone-400'
                                }`}
                              >
                                {fr.online ? 'Online' : 'Offline'}
                              </span>
                            </div>
                            <div className="text-[11px] font-semibold text-stone-400">
                              Head-to-Head: <strong className="text-emerald-300">{h2hWins}W</strong> ·{' '}
                              <strong className="text-rose-300">{h2hLosses}L</strong>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {onChallengeFriend && (
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playUiSelect();
                                onChallengeFriend(fr.handle);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-black uppercase text-slate-950 hover:bg-amber-400 cursor-pointer"
                            >
                              <Swords className="h-3 w-3" /> Challenge
                            </button>
                          )}

                          <div className="relative">
                            <button
                              type="button"
                              aria-label={`More options for ${fr.handle}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                soundManager.playUiSelect();
                                setOpenMenuPairId((cur) => (cur === fr.pairId ? null : fr.pairId));
                              }}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-stone-200 hover:bg-white/15 cursor-pointer"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>

                            {menuOpen && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 top-9 z-40 w-52 overflow-hidden rounded-xl border border-[#b88d4b]/60 bg-[#1a130c] shadow-[0_14px_34px_rgba(0,0,0,0.85)]"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundManager.playUiSelect();
                                    void handleOpenFriendProfile(fr);
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-bold text-amber-100 hover:bg-white/10 cursor-pointer"
                                >
                                  <UserIcon className="h-3.5 w-3.5 text-sky-300" />
                                  <span>Friend&apos;s Profile</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyPairId === fr.pairId || !onRemoveFriendPair}
                                  onClick={() => {
                                    if (!onRemoveFriendPair) return;
                                    soundManager.playUiSelect();
                                    setOpenMenuPairId(null);
                                    setBusyPairId(fr.pairId);
                                    void onRemoveFriendPair(fr.pairId).finally(() =>
                                      setBusyPairId(null)
                                    );
                                  }}
                                  className="flex w-full items-center gap-2 border-t border-white/10 px-3 py-2.5 text-left text-xs font-bold text-rose-300 hover:bg-rose-950/50 disabled:opacity-50 cursor-pointer"
                                >
                                  <UserMinus className="h-3.5 w-3.5" />
                                  <span>Remove from Friend List</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Sent Pending Requests */}
              {sentRequests.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-white/10 bg-black/25 p-3">
                  <div className="text-[11px] font-black uppercase tracking-wider text-stone-300">
                    Sent Requests ({sentRequests.length})
                  </div>
                  {sentRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#12100d] px-2.5 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FighterCircleAvatar fighterId={req.toAvatar} sizeClass="h-8 w-8" />
                        <div className="min-w-0">
                          <div className="font-display truncate text-xs font-black text-amber-50">
                            @ {req.toHandle}
                          </div>
                          <div className="text-[10px] font-semibold text-amber-300">
                            Waiting for acceptance
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyPairId === req.id || !onRemoveFriendPair}
                        onClick={() => {
                          if (!onRemoveFriendPair) return;
                          soundManager.playUiSelect();
                          setBusyPairId(req.id);
                          void onRemoveFriendPair(req.id).finally(() => setBusyPairId(null));
                        }}
                        className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase text-stone-300 hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
