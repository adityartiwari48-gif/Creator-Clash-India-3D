import {
  User,
  createUserWithEmailAndPassword,
  getRedirectResult,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from '@firebase/auth';
import {
  DocumentData,
  QueryDocumentSnapshot,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
} from '@firebase/firestore';
import {
  ClubYearHistoryEntry,
  FriendRequestRecord,
  FriendRequestStatus,
  MonthlyClubChampion,
  buildFriendPairId,
  getCurrentSeasonInfo,
  getPreviousMonthKey,
} from '../data/features';
import { FighterId, ProgressionState } from '../types/game';
import {
  LeaderboardEntry,
  MatchRecord,
  PlayerProfileData,
  STARTING_RP,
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
  handle: string;
  email: string;
  tournamentWins: number;
  rp: number | null;
  bestRp: number | null;
  hasLeaderboard: boolean;
  updatedLabel: string;
}

export interface OwnerRatingRow {
  userId: string;
  displayName: string;
  stars: number;
  comment: string;
  platform: 'phone' | 'desktop';
  hidden: boolean;
  updatedLabel: string;
}

export interface OwnerGuestRow {
  guestId: string;
  platform: 'phone' | 'desktop';
  createdLabel: string;
}

export interface OwnerClubStandingRow {
  clubId: FighterId;
  points: number;
  weekKey: string;
}

export interface OwnerFighterPopularityRow {
  fighterId: FighterId;
  players: number;
  picks: number;
}

export interface OwnerAnalyticsSnapshot {
  signedInCount: number;
  guestCount: number;
  ratingCount: number;
  todayUsers: number;
  todayGuests: number;
  weekUsers: number;
  weekGuests: number;
  popularFighters: OwnerFighterPopularityRow[];
  recentUsers: OwnerUserRow[];
  recentGuests: OwnerGuestRow[];
  recentRatings: OwnerRatingRow[];
  clubStandings: OwnerClubStandingRow[];
  prevClubChampion: MonthlyClubChampion | null;
  clubYearHistory: ClubYearHistoryEntry[];
  currentMonthKey: string;
  currentYear: number;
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

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cleanEmail = email.trim();
  const result = await signInWithEmailAndPassword(auth, cleanEmail, password);
  return result.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<User> {
  const cleanEmail = email.trim();
  const result = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  const cleanName = (displayName ?? '').trim().slice(0, 40);
  if (cleanName) {
    try {
      await updateProfile(result.user, { displayName: cleanName });
    } catch {
      // Account is already created; proceed even if profile name update fails
    }
  }
  try {
    await sendEmailVerification(result.user);
  } catch {
    // Non-fatal; user can resend verification later
  }
  return result.user;
}

export async function resendVerificationEmail(user?: User | null): Promise<void> {
  const target = user ?? auth.currentUser;
  if (!target || target.emailVerified) return;
  await sendEmailVerification(target);
}

export async function resetEmailPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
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
  if (!user.emailVerified) {
    return sanitizeProgression(localProgression);
  }
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const safeName = (user.displayName || 'Player').slice(0, MAX_DISPLAY_NAME);
  const safeEmail = (user.email || '').slice(0, MAX_EMAIL);
  const safePhoto = (user.photoURL || '').slice(0, MAX_PHOTO_URL);
  const authProvider: 'google' | 'password' = user.providerData.some(
    (p) => p.providerId === 'google.com'
  )
    ? 'google'
    : 'password';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const cleanProg = sanitizeProgression(localProgression);
      await setDoc(ref, {
        uid: user.uid,
        displayName: safeName,
        email: safeEmail,
        photoURL: safePhoto,
        authProvider,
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
  if (!user.emailVerified) return;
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
  if (!user.emailVerified) return null;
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
  if (!user.emailVerified) return;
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
    const currentMonthKey = getCurrentSeasonInfo().seasonKey;
    const prevMonthKey = getPreviousMonthKey();
    const currentYear = new Date().getFullYear();

    const [
      usersCountSnap,
      guestsCountSnap,
      ratingsCountSnap,
      recentUsersSnap,
      recentGuestsSnap,
      recentRatingsSnap,
      leaderboardSnap,
      warData,
      yearHistory,
    ] = await Promise.all([
      getCountFromServer(collection(db, 'users')),
      getCountFromServer(collection(db, 'guest_logs')),
      getCountFromServer(collection(db, 'ratings')),
      getDocs(query(collection(db, 'users'), orderBy('updatedAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'guest_logs'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'ratings'), orderBy('updatedAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'leaderboard'), orderBy('rp', 'desc'), limit(100))),
      fetchCreatorWarStandings(currentMonthKey, prevMonthKey),
      fetchClubYearHistory(currentYear),
    ]);

    const toMillis = (val: unknown): number => {
      if (val && typeof val === 'object') {
        if ('toMillis' in val && typeof (val as { toMillis?: unknown }).toMillis === 'function') {
          return (val as { toMillis: () => number }).toMillis();
        }
        if ('seconds' in val && typeof (val as { seconds?: unknown }).seconds === 'number') {
          return (val as { seconds: number }).seconds * 1000;
        }
      }
      return 0;
    };

    const now = new Date();
    const startOfTodayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

    let todayUsers = 0;
    let weekUsers = 0;
    for (const d of recentUsersSnap.docs) {
      const data = d.data();
      const ms = toMillis(data.createdAt) || toMillis(data.updatedAt);
      if (ms >= startOfTodayMs) todayUsers += 1;
      if (ms >= sevenDaysAgoMs) weekUsers += 1;
    }

    let todayGuests = 0;
    let weekGuests = 0;
    for (const d of recentGuestsSnap.docs) {
      const ms = toMillis(d.data().createdAt);
      if (ms >= startOfTodayMs) todayGuests += 1;
      if (ms >= sevenDaysAgoMs) weekGuests += 1;
    }

    const lbByUid = new Map<string, { handle: string; rp: number; bestRp: number }>();
    const fighterStats = new Map<string, { players: number; picks: number }>();
    for (const d of leaderboardSnap.docs) {
      const ld = d.data();
      lbByUid.set(d.id, {
        handle: typeof ld.handle === 'string' ? ld.handle : 'Player',
        rp: clampInt(ld.rp, 0, 99999, STARTING_RP),
        bestRp: clampInt(ld.bestRp, 0, 99999, STARTING_RP),
      });
      if (typeof ld.favFighterId === 'string' && ld.favFighterId.length > 0) {
        const fid = ld.favFighterId;
        const count = clampInt(ld.favFighterCount, 0, 99999, 0);
        const cur = fighterStats.get(fid) || { players: 0, picks: 0 };
        cur.players += 1;
        cur.picks += Math.max(1, count);
        fighterStats.set(fid, cur);
      }
    }

    const popularFighters: OwnerFighterPopularityRow[] = Array.from(fighterStats.entries())
      .map(([fighterId, st]) => ({
        fighterId: fighterId as FighterId,
        players: st.players,
        picks: st.picks,
      }))
      .sort((a, b) => b.picks - a.picks || b.players - a.players);

    const recentUsers: OwnerUserRow[] = recentUsersSnap.docs.map((d) => {
      const data = d.data();
      const uid = String(data.uid || d.id);
      const prog = data.progression as { tournamentWins?: number } | undefined;
      const lb = lbByUid.get(uid);
      return {
        uid,
        displayName: typeof data.displayName === 'string' ? data.displayName : 'Player',
        handle: lb ? lb.handle : (typeof data.displayName === 'string' ? data.displayName : 'Player'),
        email: typeof data.email === 'string' ? data.email : '',
        tournamentWins:
          typeof prog?.tournamentWins === 'number' ? prog.tournamentWins : 0,
        rp: lb ? lb.rp : null,
        bestRp: lb ? lb.bestRp : null,
        hasLeaderboard: Boolean(lb),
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
        hidden: data.hidden === true,
        updatedLabel: formatTimestamp(data.updatedAt),
      };
    });

    return {
      signedInCount: usersCountSnap.data().count,
      guestCount: guestsCountSnap.data().count,
      ratingCount: ratingsCountSnap.data().count,
      todayUsers,
      todayGuests,
      weekUsers,
      weekGuests,
      popularFighters,
      recentUsers,
      recentGuests,
      recentRatings,
      clubStandings: warData.standings,
      prevClubChampion: warData.prevChampion,
      clubYearHistory: yearHistory,
      currentMonthKey,
      currentYear,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'owner_analytics');
  }
}

export async function adminGiftPlayerCoins(
  targetUid: string,
  delta: number
): Promise<'ok' | 'no_wallet' | 'error'> {
  if (!isOwnerAdmin(auth.currentUser)) return 'error';
  const safeDelta = Math.round(delta);
  if (!Number.isFinite(safeDelta) || safeDelta === 0) return 'error';
  try {
    const ref = doc(db, 'users', targetUid, 'meta', 'state');
    const snap = await getDoc(ref);
    if (!snap.exists()) return 'no_wallet';
    const currentCoins = clampInt(snap.data().coins, 0, 999999, 0);
    const nextCoins = Math.max(0, Math.min(999999, currentCoins + safeDelta));
    await updateDoc(ref, {
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    return 'ok';
  } catch {
    return 'error';
  }
}

export async function adminGiftCoinsToAll(
  targetUids: string[],
  delta: number
): Promise<{ gifted: number; skipped: number; failed: number }> {
  if (!isOwnerAdmin(auth.currentUser)) {
    return { gifted: 0, skipped: 0, failed: targetUids.length };
  }
  const unique = Array.from(new Set(targetUids.filter(Boolean)));
  let gifted = 0;
  let skipped = 0;
  let failed = 0;
  const CHUNK_SIZE = 5;
  for (let i = 0; i < unique.length; i += CHUNK_SIZE) {
    const slice = unique.slice(i, i + CHUNK_SIZE);
    const results = await Promise.all(slice.map((uid) => adminGiftPlayerCoins(uid, delta)));
    for (const r of results) {
      if (r === 'ok') gifted += 1;
      else if (r === 'no_wallet') skipped += 1;
      else failed += 1;
    }
  }
  return { gifted, skipped, failed };
}

export async function adminGiftPlayerRp(
  targetUid: string,
  delta: number
): Promise<{ status: 'ok' | 'no_profile' | 'error'; nextRp?: number; nextBestRp?: number }> {
  if (!isOwnerAdmin(auth.currentUser)) return { status: 'error' };
  const safeDelta = Math.round(delta);
  if (!Number.isFinite(safeDelta) || safeDelta === 0) return { status: 'error' };
  try {
    const ref = doc(db, 'leaderboard', targetUid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return { status: 'no_profile' };
    const d = snap.data();
    const curRp = clampInt(d.rp, 0, 99999, STARTING_RP);
    const curBest = clampInt(d.bestRp, 0, 99999, curRp);
    const nextRp = Math.max(0, Math.min(99999, curRp + safeDelta));
    const nextBestRp = Math.max(curBest, nextRp);
    await updateDoc(ref, {
      rp: nextRp,
      bestRp: nextBestRp,
      updatedAt: serverTimestamp(),
    });
    return { status: 'ok', nextRp, nextBestRp };
  } catch {
    return { status: 'error' };
  }
}

export async function adminResetPlayerHandle(targetUid: string): Promise<boolean> {
  if (!isOwnerAdmin(auth.currentUser)) return false;
  try {
    const userRef = doc(db, 'users', targetUid);
    const lbRef = doc(db, 'leaderboard', targetUid);
    const [userSnap, lbSnap] = await Promise.all([getDoc(userRef), getDoc(lbRef)]);
    const tasks: Promise<void>[] = [];
    if (userSnap.exists()) {
      tasks.push(updateDoc(userRef, { displayName: 'Player', updatedAt: serverTimestamp() }));
    }
    if (lbSnap.exists()) {
      tasks.push(updateDoc(lbRef, { handle: 'Player', updatedAt: serverTimestamp() }));
    }
    await Promise.all(tasks);
    return tasks.length > 0;
  } catch {
    return false;
  }
}

export async function adminSetRatingHidden(ratingId: string, hidden: boolean): Promise<boolean> {
  if (!isOwnerAdmin(auth.currentUser)) return false;
  try {
    await updateDoc(doc(db, 'ratings', ratingId), {
      hidden,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function adminDeleteRating(ratingId: string): Promise<boolean> {
  if (!isOwnerAdmin(auth.currentUser)) return false;
  try {
    await deleteDoc(doc(db, 'ratings', ratingId));
    return true;
  } catch {
    return false;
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
    const wins = clampInt(d.wins, 0, 99999, 0);
    const losses = clampInt(d.losses, 0, 99999, 0);
    const played = clampInt(d.played, 0, 99999, 0);
    const rawRp = clampInt(d.rp, 0, 99999, STARTING_RP);
    const rawBestRp = clampInt(d.bestRp, 0, 99999, STARTING_RP);
    const isUntouchedLegacy =
      played === 0 &&
      wins === 0 &&
      losses === 0 &&
      ((rawRp === 1000 && rawBestRp === 1000) || (rawRp === 600 && rawBestRp === 600));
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
      rp: isUntouchedLegacy ? STARTING_RP : rawRp,
      bestRp: isUntouchedLegacy ? STARTING_RP : rawBestRp,
      wins,
      losses,
      played,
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
  const path = `leaderboard/${user.uid}`;
  const ref = doc(db, 'leaderboard', user.uid);
  const safeHandle = sanitizeSafeHandle(profile.handle, user.displayName, user.email);
  const payload = {
    uid: user.uid,
    handle: safeHandle,
    avatarFighterId: String(profile.avatarFighterId || 'sourav_joshi').slice(0, 40),
    rp: clampInt(profile.rp, 0, 99999, STARTING_RP),
    bestRp: clampInt(profile.bestRp, 0, 99999, STARTING_RP),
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

function mapLeaderboardDoc(d: QueryDocumentSnapshot<DocumentData> | { id: string; data: () => DocumentData }): LeaderboardEntry {
  const data = d.data();
  const wins = clampInt(data.wins, 0, 99999, 0);
  const losses = clampInt(data.losses, 0, 99999, 0);
  const played = clampInt(data.played, 0, 99999, 0);
  const rawRp = clampInt(data.rp, 0, 99999, STARTING_RP);
  const rawBestRp = clampInt(data.bestRp, 0, 99999, STARTING_RP);
  const isUntouchedLegacy =
    played === 0 &&
    wins === 0 &&
    losses === 0 &&
    ((rawRp === 1000 && rawBestRp === 1000) || (rawRp === 600 && rawBestRp === 600));
  return {
    uid: String(data.uid || d.id),
    handle: typeof data.handle === 'string' && data.handle.trim() ? data.handle : 'Player',
    avatarFighterId: (data.avatarFighterId as FighterId) || 'sourav_joshi',
    rp: isUntouchedLegacy ? STARTING_RP : rawRp,
    bestRp: isUntouchedLegacy ? STARTING_RP : rawBestRp,
    wins,
    losses,
    played,
    won: clampInt(data.won, 0, 99999, 0),
    bestStreak: clampInt(data.bestStreak, 0, 99999, 0),
    favFighterId: (data.favFighterId as FighterId) || (data.avatarFighterId as FighterId) || 'sourav_joshi',
    favFighterCount: clampInt(data.favFighterCount, 0, 99999, 0),
    updatedLabel: formatTimestamp(data.updatedAt),
  };
}

export interface LeaderboardPageResult {
  entries: LeaderboardEntry[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchLeaderboardPage(
  pageSize = 50,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<LeaderboardPageResult> {
  const safeLimit = Math.min(100, Math.max(1, pageSize));
  try {
    const q = cursor
      ? query(
          collection(db, 'leaderboard'),
          orderBy('rp', 'desc'),
          startAfter(cursor),
          limit(safeLimit)
        )
      : query(collection(db, 'leaderboard'), orderBy('rp', 'desc'), limit(safeLimit));
    const snap = await getDocs(q);
    return {
      entries: snap.docs.map((d) => mapLeaderboardDoc(d)),
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
      hasMore: snap.docs.length === safeLimit,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

export async function fetchLeaderboardTop(maxItems = 50): Promise<LeaderboardEntry[]> {
  const page = await fetchLeaderboardPage(maxItems, null);
  return page.entries;
}

export async function fetchLeaderboardEntryByUid(
  uid: string
): Promise<LeaderboardEntry | null> {
  const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanUid) return null;
  try {
    const snap = await getDoc(doc(db, 'leaderboard', cleanUid));
    if (!snap.exists()) return null;
    return mapLeaderboardDoc(snap);
  } catch {
    return null;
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

export async function loadCloudMetaSave(
  user: User
): Promise<Partial<import('../data/features').MetaSaveData> | null> {
  if (!user.emailVerified) return null;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid, 'meta', 'state'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return d as Partial<import('../data/features').MetaSaveData>;
  } catch {
    return null;
  }
}

export async function saveCloudMetaSave(
  user: User,
  meta: import('../data/features').MetaSaveData
): Promise<void> {
  if (!user.emailVerified) return;
  const ref = doc(db, 'users', user.uid, 'meta', 'state');
  try {
    await setDoc(ref, {
      uid: user.uid,
      coins: Math.max(0, Math.min(999999, Math.floor(meta.coins))),
      ownedTaunts: meta.ownedTaunts.slice(0, 20),
      equippedTauntId: meta.equippedTauntId.slice(0, 40),
      ownedShopTitles: meta.ownedShopTitles.slice(0, 25),
      streakCount: Math.max(0, Math.min(7, Math.floor(meta.streakCount))),
      lastStreakDate: meta.lastStreakDate ?? null,
      lastSpinDate: meta.lastSpinDate ?? null,
      clubId: meta.clubId ?? null,
      clubWeekKey: meta.clubWeekKey.slice(0, 16),
      clubPointsThisWeek: Math.max(0, Math.min(999999, Math.floor(meta.clubPointsThisWeek))),
      seasonKey: meta.seasonKey.slice(0, 16),
      seasonBadges: meta.seasonBadges.slice(0, 30),
      bossWins: Math.max(0, Math.min(99999, Math.floor(meta.bossWins))),
      lastBossWinWeek: meta.lastBossWinWeek ?? null,
      friends: meta.friends.slice(0, 30).map((f) => ({
        id: f.id.slice(0, 48),
        handle: f.handle.slice(0, 24),
        avatarFighterId: String(f.avatarFighterId).slice(0, 40),
        addedAtMs: Math.max(0, Math.floor(f.addedAtMs)),
      })),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Local storage remains source of truth if offline
  }
}

export async function fetchCreatorWarStandings(
  monthKey: string,
  prevMonthKey?: string
): Promise<{
  standings: Array<{ clubId: FighterId; points: number; weekKey: string }>;
  prevChampion: import('../data/features').MonthlyClubChampion | null;
}> {
  try {
    const snap = await getDocs(
      query(collection(db, 'creator_wars'), orderBy('points', 'desc'), limit(20))
    );
    const standings: Array<{ clubId: FighterId; points: number; weekKey: string }> = [];
    let prevChampion: import('../data/features').MonthlyClubChampion | null = null;
    for (const d of snap.docs) {
      const data = d.data();
      const clubId = String(data.clubId || d.id) as FighterId;
      const curPoints = clampInt(data.points, 0, 99999999, 0);
      standings.push({
        clubId,
        points: data.weekKey === monthKey ? curPoints : 0,
        weekKey: typeof data.weekKey === 'string' ? data.weekKey : monthKey,
      });
      if (prevMonthKey) {
        const prevPts =
          data.weekKey === prevMonthKey
            ? curPoints
            : data.prevPeriodKey === prevMonthKey
              ? clampInt(data.prevPoints, 0, 99999999, 0)
              : 0;
        if (prevPts > 0 && (!prevChampion || prevPts > prevChampion.points)) {
          prevChampion = {
            clubId,
            monthKey: prevMonthKey,
            points: prevPts,
          };
        }
      }
    }
    standings.sort((a, b) => b.points - a.points);
    return { standings, prevChampion };
  } catch {
    return { standings: [], prevChampion: null };
  }
}

export async function addCreatorWarPoints(
  user: User,
  clubId: FighterId,
  delta: number,
  monthKey: string
): Promise<void> {
  if (!user.emailVerified) return;
  const safeDelta = Math.max(1, Math.min(100, Math.floor(delta)));
  const safeClub = String(clubId).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40);
  if (safeClub.length < 2) return;
  const ref = doc(db, 'creator_wars', safeClub);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        clubId: safeClub,
        weekKey: monthKey,
        points: safeDelta,
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      const sameMonth = data.weekKey === monthKey;
      if (sameMonth) {
        const nextPoints = clampInt(data.points, 0, 99999999, 0) + safeDelta;
        await updateDoc(ref, {
          weekKey: monthKey,
          points: nextPoints,
          updatedAt: serverTimestamp(),
        });
      } else {
        const rawPrevKey = typeof data.weekKey === 'string' ? data.weekKey : '';
        const prevKey = /^\d{4}-(W)?\d{2}$/.test(rawPrevKey) ? rawPrevKey : monthKey;
        const prevPts = clampInt(data.points, 0, 99999999, 0);
        await updateDoc(ref, {
          weekKey: monthKey,
          points: safeDelta,
          prevPeriodKey: prevKey,
          prevPoints: prevPts,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // Non-fatal if offline
  }
}

export async function recordMonthlyClubWinner(
  user: User,
  champion: MonthlyClubChampion
): Promise<void> {
  if (!user.emailVerified) return;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(champion.monthKey)) return;
  const safeClub = String(champion.clubId).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40);
  if (safeClub.length < 2 || champion.points <= 0) return;
  const year = Number(champion.monthKey.slice(0, 4));
  const ref = doc(db, 'club_year_history', champion.monthKey);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    await setDoc(ref, {
      monthKey: champion.monthKey,
      year,
      winnerClubId: safeClub,
      winnerPoints: clampInt(champion.points, 1, 99999999, 1),
      recordedAt: serverTimestamp(),
    });
  } catch {
    // Immutable doc may already exist from another player
  }
}

export async function fetchClubYearHistory(year: number): Promise<ClubYearHistoryEntry[]> {
  const safeYear = Math.max(2024, Math.min(2100, Math.floor(year)));
  try {
    const snap = await getDocs(
      query(
        collection(db, 'club_year_history'),
        where('year', '==', safeYear),
        limit(12)
      )
    );
    const items: ClubYearHistoryEntry[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        monthKey: typeof data.monthKey === 'string' ? data.monthKey : d.id,
        year: clampInt(data.year, 2024, 2100, safeYear),
        winnerClubId: String(data.winnerClubId || 'sourav_joshi') as FighterId,
        winnerPoints: clampInt(data.winnerPoints, 0, 99999999, 0),
      };
    });
    items.sort((a, b) => a.monthKey.localeCompare(b.monthKey));
    return items;
  } catch {
    return [];
  }
}

export async function updateUserPresence(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const ref = doc(db, 'presence', user.uid);
  try {
    await setDoc(ref, {
      uid: user.uid,
      lastActiveMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal
  }
}

export async function fetchFriendsPresence(
  uids: string[]
): Promise<Record<string, number>> {
  const cleanUids = Array.from(
    new Set(uids.map((u) => u.replace(/[^a-zA-Z0-9_-]/g, '')).filter(Boolean))
  ).slice(0, 40);
  if (cleanUids.length === 0) return {};
  const result: Record<string, number> = {};
  await Promise.all(
    cleanUids.map(async (uid) => {
      try {
        const snap = await getDoc(doc(db, 'presence', uid));
        if (snap.exists()) {
          const ms = snap.data().lastActiveMs;
          if (typeof ms === 'number' && Number.isFinite(ms)) {
            result[uid] = ms;
          }
        }
      } catch {
        // Ignore individual presence fetch errors
      }
    })
  );
  return result;
}

function toTimestampMs(val: unknown): number {
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    try {
      return (val as { toMillis: () => number }).toMillis();
    } catch {
      return Date.now();
    }
  }
  return Date.now();
}

export function subscribeFriendRequests(
  user: User,
  onData: (requests: FriendRequestRecord[]) => void
): () => void {
  if (!user.emailVerified) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'friend_requests'),
    where('participants', 'array-contains', user.uid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: FriendRequestRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const rawStatus = String(data.status || 'pending');
        const status: FriendRequestStatus =
          rawStatus === 'accepted' || rawStatus === 'declined' ? rawStatus : 'pending';
        return {
          id: String(data.id || d.id),
          fromUid: String(data.fromUid || ''),
          fromHandle: typeof data.fromHandle === 'string' ? data.fromHandle : 'Player',
          fromAvatar: (data.fromAvatar as FighterId) || 'sourav_joshi',
          toUid: String(data.toUid || ''),
          toHandle: typeof data.toHandle === 'string' ? data.toHandle : 'Player',
          toAvatar: (data.toAvatar as FighterId) || 'sourav_joshi',
          participants: Array.isArray(data.participants)
            ? data.participants.map((p) => String(p))
            : [],
          status,
          createdAtMs: toTimestampMs(data.createdAt),
          updatedAtMs: toTimestampMs(data.updatedAt),
        };
      });
      rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(rows);
    },
    (error) => {
      void error;
      onData([]);
    }
  );
}

export async function sendFriendRequest(
  user: User,
  fromHandle: string,
  fromAvatar: FighterId,
  target: { uid: string; handle: string; avatarFighterId: FighterId }
): Promise<'sent' | 'already_pending' | 'already_friends' | 'error'> {
  if (!user.emailVerified || !target.uid || target.uid === user.uid) return 'error';
  const pairId = buildFriendPairId(user.uid, target.uid);
  const ref = doc(db, 'friend_requests', pairId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const st = existing.data().status;
      if (st === 'accepted') return 'already_friends';
      if (st === 'pending') return 'already_pending';
      await deleteDoc(ref);
    }
    const sortedParticipants =
      user.uid < target.uid ? [user.uid, target.uid] : [target.uid, user.uid];
    await setDoc(ref, {
      id: pairId,
      fromUid: user.uid,
      fromHandle: fromHandle.replace(/[^a-zA-Z0-9\s]/g, '').trim().slice(0, 24) || 'Player',
      fromAvatar: String(fromAvatar || 'sourav_joshi').slice(0, 40),
      toUid: target.uid,
      toHandle: target.handle.replace(/[^a-zA-Z0-9\s]/g, '').trim().slice(0, 24) || 'Player',
      toAvatar: String(target.avatarFighterId || 'sourav_joshi').slice(0, 40),
      participants: sortedParticipants,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return 'sent';
  } catch {
    return 'error';
  }
}

export async function respondFriendRequest(
  user: User,
  pairId: string,
  status: 'accepted' | 'declined'
): Promise<boolean> {
  if (!user.emailVerified || !pairId) return false;
  const ref = doc(db, 'friend_requests', pairId);
  try {
    await updateDoc(ref, {
      status,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function removeFriendRequestOrFriend(
  user: User,
  pairId: string
): Promise<boolean> {
  if (!user.emailVerified || !pairId) return false;
  const ref = doc(db, 'friend_requests', pairId);
  try {
    await deleteDoc(ref);
    return true;
  } catch {
    return false;
  }
}
