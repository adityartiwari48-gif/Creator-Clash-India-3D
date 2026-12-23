import { User, getRedirectResult, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { FighterId, ProgressionState } from '../types/game';
import {
  LeaderboardEntry,
  MatchRecord,
  PlayerProfileData,
  extractCleanPlayerName,
  sanitizeCustomHandle,
} from '../data/ranks';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './config';

export const OWNER_EMAIL = 'preetitiwari676@gmail.com';
const GUEST_ID_STORAGE_KEY = 'creator_clash_guest_id_v1';
const GUEST_LOGGED_STORAGE_KEY = 'creator_clash_guest_logged_v1';

export interface SavedRating {
  stars: number;
  comment: string;
  platform: 'phone' | 'desktop';
}

export interface OwnerUserRow {
  uid: string;
  displayName: string;
  email: string;
  tournamentWins: number;
  updatedLabel: string;
}

export interface OwnerRatingRow {
  userId: string;
  displayName: string;
  stars: number;
  comment: string;
  platform: 'phone' | 'desktop';
  updatedLabel: string;
}

export interface OwnerGuestRow {
  guestId: string;
  platform: 'phone' | 'desktop';
  createdLabel: string;
}

export interface OwnerAnalyticsSnapshot {
  signedInCount: number;
  guestCount: number;
  ratingCount: number;
  recentUsers: OwnerUserRow[];
  recentGuests: OwnerGuestRow[];
  recentRatings: OwnerRatingRow[];
}

export function isOwnerAdmin(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === OWNER_EMAIL;
}

const MAX_DISPLAY_NAME = 80;
const MAX_EMAIL = 160;
const MAX_PHOTO_URL = 512;
const MAX_COMMENT = 500;
const MAX_ARRAY_LEN = 40;

function formatTimestamp(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    try {
      return (ts as { toDate: () => Date }).toDate().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '—';
    }
  }
  return '—';
}

function formatDateTime(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    try {
      return (ts as { toDate: () => Date }).toDate().toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch {
      return '—';
    }
  }
  return '—';
}

function sanitizeProgression(p: ProgressionState): ProgressionState {
  const safeStrArr = (arr: unknown): string[] =>
    Array.isArray(arr)
      ? arr
          .filter((x): x is string => typeof x === 'string')
          .map((s) => s.slice(0, 80))
          .slice(0, MAX_ARRAY_LEN)
      : [];

  return {
    unlockedSilver: Boolean(p.unlockedSilver),
    unlockedGold: Boolean(p.unlockedGold),
    unlockedDiamond: Boolean(p.unlockedDiamond),
    unlockedRuby: Boolean(p.unlockedRuby),
    unlockedRedDiamond: Boolean(p.unlockedRedDiamond),
    unlockedTigersEye: Boolean(p.unlockedTigersEye),
    unlockedEmeraldCrown: Boolean(p.unlockedEmeraldCrown),
    useSilverTrail: Boolean(p.useSilverTrail),
    useGoldenSparks: Boolean(p.useGoldenSparks),
    diamondSkinsEnabled: Boolean(p.diamondSkinsEnabled),
    useRubySparks: Boolean(p.useRubySparks),
    redDiamondSkinsEnabled: Boolean(p.redDiamondSkinsEnabled),
    useTigersEyeTrail: Boolean(p.useTigersEyeTrail),
    useEmeraldAura: Boolean(p.useEmeraldAura),
    unlockedTitles: safeStrArr(p.unlockedTitles),
    equippedTitle:
      typeof p.equippedTitle === 'string' && p.equippedTitle.length > 0
        ? p.equippedTitle.slice(0, 80)
        : null,
    unlockedBonusTrophies: safeStrArr(p.unlockedBonusTrophies),
    completedTournamentDates: safeStrArr(p.completedTournamentDates),
    tournamentWins:
      typeof p.tournamentWins === 'number' && Number.isFinite(p.tournamentWins)
        ? Math.max(0, Math.min(99999, Math.floor(p.tournamentWins)))
        : 0,
  };
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
}

export async function checkGoogleRedirectResult(): Promise<User | null> {
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch {
    return null;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function getOrCreateGuestId(): string {
  try {
    const existing = localStorage.getItem(GUEST_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const raw = `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    localStorage.setItem(GUEST_ID_STORAGE_KEY, clean);
    return clean;
  } catch {
    return `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export async function recordGuestLogin(): Promise<void> {
  try {
    if (localStorage.getItem(GUEST_LOGGED_STORAGE_KEY) === '1') {
      return;
    }
  } catch {
    // proceed even if localStorage read fails
  }

  const guestId = getOrCreateGuestId();
  const isPhone =
    typeof navigator !== 'undefined' && /Android.*Mobile|iPhone|iPod/i.test(navigator.userAgent || '');
  const ref = doc(db, 'guest_logs', guestId);
  try {
    await setDoc(ref, {
      guestId,
      platform: isPhone ? 'phone' : 'desktop',
      createdAt: serverTimestamp(),
    });
    try {
      localStorage.setItem(GUEST_LOGGED_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  } catch {
    // Never block guest gameplay if offline or rules reject duplicate
  }
}

export async function syncUserProfileAndLoadProgression(
  user: User,
  localProgression: ProgressionState
): Promise<ProgressionState> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const safeName = (user.displayName || 'Player').slice(0, MAX_DISPLAY_NAME);
  const safeEmail = (user.email || '').slice(0, MAX_EMAIL);
  const safePhoto = (user.photoURL || '').slice(0, MAX_PHOTO_URL);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const cleanProg = sanitizeProgression(localProgression);
      await setDoc(ref, {
        uid: user.uid,
        displayName: safeName,
        email: safeEmail,
        photoURL: safePhoto,
        authProvider: 'google',
        progression: cleanProg,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return cleanProg;
    }

    const data = snap.data();
    const remoteProg = sanitizeProgression((data.progression || localProgression) as ProgressionState);
    // Keep highest unlocked progress when merging local & cloud
    const merged: ProgressionState = sanitizeProgression({
      ...remoteProg,
      unlockedSilver: remoteProg.unlockedSilver || localProgression.unlockedSilver,
      unlockedGold: remoteProg.unlockedGold || localProgression.unlockedGold,
      unlockedDiamond: remoteProg.unlockedDiamond || localProgression.unlockedDiamond,
      unlockedRuby: remoteProg.unlockedRuby || localProgression.unlockedRuby,
      unlockedRedDiamond: remoteProg.unlockedRedDiamond || localProgression.unlockedRedDiamond,
      unlockedTigersEye: remoteProg.unlockedTigersEye || localProgression.unlockedTigersEye,
      unlockedEmeraldCrown: remoteProg.unlockedEmeraldCrown || localProgression.unlockedEmeraldCrown,
      unlockedTitles: Array.from(
        new Set([...(remoteProg.unlockedTitles ?? []), ...(localProgression.unlockedTitles ?? [])])
      ),
      unlockedBonusTrophies: Array.from(
        new Set([
          ...(remoteProg.unlockedBonusTrophies ?? []),
          ...(localProgression.unlockedBonusTrophies ?? []),
        ])
      ),
      completedTournamentDates: Array.from(
        new Set([
          ...(remoteProg.completedTournamentDates ?? []),
          ...(localProgression.completedTournamentDates ?? []),
        ])
      ),
      tournamentWins: Math.max(remoteProg.tournamentWins ?? 0, localProgression.tournamentWins ?? 0),
    });

    await updateDoc(ref, {
      displayName: safeName,
      email: safeEmail,
      photoURL: safePhoto,
      progression: merged,
      updatedAt: serverTimestamp(),
    });
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudProgression(
  user: User,
  progression: ProgressionState
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    await updateDoc(ref, {
      progression: sanitizeProgression(progression),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadCloudRating(user: User): Promise<SavedRating | null> {
  const path = `ratings/${user.uid}`;
  const ref = doc(db, 'ratings', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      stars: typeof d.stars === 'number' ? Math.max(1, Math.min(5, Math.round(d.stars))) : 5,
      comment: typeof d.comment === 'string' ? d.comment.slice(0, MAX_COMMENT) : '',
      platform: d.platform === 'phone' ? 'phone' : 'desktop',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitCloudRating(
  user: User,
  rating: SavedRating
): Promise<void> {
  const path = `ratings/${user.uid}`;
  const ref = doc(db, 'ratings', user.uid);
  const safeName = (user.displayName || 'Player').slice(0, MAX_DISPLAY_NAME);
  const safeStars = Math.max(1, Math.min(5, Math.round(rating.stars)));
  const safeComment = rating.comment.trim().slice(0, MAX_COMMENT);
  const safePlatform: 'phone' | 'desktop' = rating.platform === 'phone' ? 'phone' : 'desktop';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: user.uid,
        displayName: safeName,
        stars: safeStars,
        comment: safeComment,
        platform: safePlatform,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: safeName,
        stars: safeStars,
        comment: safeComment,
        platform: safePlatform,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchOwnerAnalytics(): Promise<OwnerAnalyticsSnapshot> {
  const current = auth.currentUser;
  if (!isOwnerAdmin(current)) {
    handleFirestoreError(
      new Error('Owner access required'),
      OperationType.LIST,
      'owner_analytics'
    );
  }

  try {
    const [
      usersCountSnap,
      guestsCountSnap,
      ratingsCountSnap,
      recentUsersSnap,
      recentGuestsSnap,
      recentRatingsSnap,
    ] = await Promise.all([
      getCountFromServer(collection(db, 'users')),
      getCountFromServer(collection(db, 'guest_logs')),
      getCountFromServer(collection(db, 'ratings')),
      getDocs(query(collection(db, 'users'), orderBy('updatedAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'guest_logs'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'ratings'), orderBy('updatedAt', 'desc'), limit(50))),
    ]);

    const recentUsers: OwnerUserRow[] = recentUsersSnap.docs.map((d) => {
      const data = d.data();
      const prog = data.progression as { tournamentWins?: number } | undefined;
      return {
        uid: String(data.uid || d.id),
        displayName: typeof data.displayName === 'string' ? data.displayName : 'Player',
        email: typeof data.email === 'string' ? data.email : '',
        tournamentWins:
          typeof prog?.tournamentWins === 'number' ? prog.tournamentWins : 0,
        updatedLabel: formatTimestamp(data.updatedAt),
      };
    });

    const recentGuests: OwnerGuestRow[] = recentGuestsSnap.docs.map((d) => {
      const data = d.data();
      return {
        guestId: String(data.guestId || d.id),
        platform: data.platform === 'phone' ? 'phone' : 'desktop',
        createdLabel: formatDateTime(data.createdAt),
      };
    });

    const recentRatings: OwnerRatingRow[] = recentRatingsSnap.docs.map((d) => {
      const data = d.data();
      return {
        userId: String(data.userId || d.id),
        displayName: typeof data.displayName === 'string' ? data.displayName : 'Player',
        stars:
          typeof data.stars === 'number'
            ? Math.max(1, Math.min(5, Math.round(data.stars)))
            : 5,
        comment: typeof data.comment === 'string' ? data.comment : '',
        platform: data.platform === 'phone' ? 'phone' : 'desktop',
        updatedLabel: formatTimestamp(data.updatedAt),
      };
    });

    return {
      signedInCount: usersCountSnap.data().count,
      guestCount: guestsCountSnap.data().count,
      ratingCount: ratingsCountSnap.data().count,
      recentUsers,
      recentGuests,
      recentRatings,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'owner_analytics');
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function sanitizeSafeHandle(raw: string, fallbackDisplay?: string | null, fallbackEmail?: string | null): string {
  const cleaned = sanitizeCustomHandle(raw).trim();
  if (cleaned.length >= 2 && /^[a-zA-Z][a-zA-Z ]{0,22}[a-zA-Z]$/.test(cleaned)) {
    return cleaned;
  }
  const fallback = extractCleanPlayerName(fallbackDisplay, fallbackEmail);
  return /^[a-zA-Z][a-zA-Z ]{0,22}[a-zA-Z]$/.test(fallback) ? fallback : 'Player';
}

export async function loadPlayerLeaderboardProfile(
  user: User
): Promise<Partial<PlayerProfileData> | null> {
  const path = `leaderboard/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'leaderboard', user.uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: user.uid,
      handle:
        typeof d.handle === 'string' && d.handle.trim().length >= 2
          ? sanitizeSafeHandle(d.handle, user.displayName, user.email)
          : extractCleanPlayerName(user.displayName, user.email),
      avatarFighterId:
        typeof d.avatarFighterId === 'string' && d.avatarFighterId.length > 0
          ? (d.avatarFighterId as FighterId)
          : 'sourav_joshi',
      rp: clampInt(d.rp, 0, 99999, 1000),
      bestRp: clampInt(d.bestRp, 0, 99999, 1000),
      wins: clampInt(d.wins, 0, 99999, 0),
      losses: clampInt(d.losses, 0, 99999, 0),
      played: clampInt(d.played, 0, 99999, 0),
      won: clampInt(d.won, 0, 99999, 0),
      bestStreak: clampInt(d.bestStreak, 0, 99999, 0),
      favFighterId:
        typeof d.favFighterId === 'string' && d.favFighterId.length > 0
          ? (d.favFighterId as FighterId)
          : 'sourav_joshi',
      favFighterCount: clampInt(d.favFighterCount, 0, 99999, 0),
    };
  } catch {
    // Non-fatal; local profile still works
    void path;
    return null;
  }
}

export async function upsertLeaderboardProfile(
  user: User,
  profile: PlayerProfileData
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `leaderboard/${user.uid}`;
  const ref = doc(db, 'leaderboard', user.uid);
  const safeHandle = sanitizeSafeHandle(profile.handle, user.displayName, user.email);
  const payload = {
    uid: user.uid,
    handle: safeHandle,
    avatarFighterId: String(profile.avatarFighterId || 'sourav_joshi').slice(0, 40),
    rp: clampInt(profile.rp, 0, 99999, 1000),
    bestRp: clampInt(profile.bestRp, 0, 99999, 1000),
    wins: clampInt(profile.wins, 0, 99999, 0),
    losses: clampInt(profile.losses, 0, 99999, 0),
    played: clampInt(profile.played, 0, 99999, 0),
    won: clampInt(profile.won, 0, 99999, 0),
    bestStreak: clampInt(profile.bestStreak, 0, 99999, 0),
    favFighterId: String(profile.favFighterId || profile.avatarFighterId || 'sourav_joshi').slice(0, 40),
    favFighterCount: clampInt(profile.favFighterCount, 0, 99999, 0),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      const { uid: _uid, ...updateFields } = payload;
      void _uid;
      await updateDoc(ref, updateFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLeaderboardTop(maxItems = 50): Promise<LeaderboardEntry[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'leaderboard'), orderBy('rp', 'desc'), limit(Math.min(50, Math.max(1, maxItems))))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        handle: typeof data.handle === 'string' && data.handle.trim() ? data.handle : 'Player',
        avatarFighterId: (data.avatarFighterId as FighterId) || 'sourav_joshi',
        rp: clampInt(data.rp, 0, 99999, 1000),
        bestRp: clampInt(data.bestRp, 0, 99999, 1000),
        wins: clampInt(data.wins, 0, 99999, 0),
        losses: clampInt(data.losses, 0, 99999, 0),
        played: clampInt(data.played, 0, 99999, 0),
        won: clampInt(data.won, 0, 99999, 0),
        bestStreak: clampInt(data.bestStreak, 0, 99999, 0),
        favFighterId: (data.favFighterId as FighterId) || (data.avatarFighterId as FighterId) || 'sourav_joshi',
        favFighterCount: clampInt(data.favFighterCount, 0, 99999, 0),
        updatedLabel: formatTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

export async function saveCloudMatchRecord(
  user: User,
  record: MatchRecord
): Promise<void> {
  if (!user.emailVerified) return;
  const safeId = record.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (safeId.length < 4) return;
  const ref = doc(db, 'users', user.uid, 'matches', safeId);
  try {
    await setDoc(ref, {
      id: safeId,
      category: record.category,
      modeLabel: record.modeLabel.slice(0, 48) || 'Match',
      p1FighterId: String(record.p1FighterId).slice(0, 40),
      p2FighterId: String(record.p2FighterId).slice(0, 40),
      opponentLabel: record.opponentLabel.slice(0, 48) || 'Opponent',
      won: Boolean(record.won),
      p1Rounds: clampInt(record.p1Rounds, 0, 5, 0),
      p2Rounds: clampInt(record.p2Rounds, 0, 5, 0),
      rpDelta: clampInt(record.rpDelta, -100, 100, 0),
      createdAtMs: clampInt(record.createdAtMs, 1600000000000, 4102444800000, Date.now()),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal; local history keeps full record
  }
}

export async function fetchCloudMatchHistory(
  user: User,
  maxItems = 40
): Promise<MatchRecord[]> {
  if (!user.emailVerified) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', user.uid, 'matches'),
        orderBy('createdAtMs', 'desc'),
        limit(Math.min(50, Math.max(1, maxItems)))
      )
    );
    return snap.docs.map((d) => {
      const data = d.data();
      const createdAtMs = clampInt(data.createdAtMs, 1600000000000, 4102444800000, Date.now());
      return {
        id: String(data.id || d.id),
        category:
          data.category === 'friends' || data.category === 'cpu' ? data.category : 'ranked',
        modeLabel: typeof data.modeLabel === 'string' ? data.modeLabel : 'Match',
        p1FighterId: (data.p1FighterId as FighterId) || 'sourav_joshi',
        p2FighterId: (data.p2FighterId as FighterId) || 'gamerfleet',
        opponentLabel: typeof data.opponentLabel === 'string' ? data.opponentLabel : 'Opponent',
        won: Boolean(data.won),
        p1Rounds: clampInt(data.p1Rounds, 0, 5, 0),
        p2Rounds: clampInt(data.p2Rounds, 0, 5, 0),
        rpDelta: clampInt(data.rpDelta, -100, 100, 0),
        createdAtMs,
      };
    });
  } catch {
    return [];
  }
}

