import { ArenaId, FighterId } from '../types/game';
import { YOUTUBER_ROSTER, getFighterById } from './presets';
import { getCurrentWeekKey } from './features';
import { getTodayQuestDateKey } from './quests';

export type ChaosModifierId = 'none' | 'turbo_drops' | 'low_gravity' | 'sudden_turbo';

export interface ChaosModifierDef {
  id: Exclude<ChaosModifierId, 'none'>;
  title: string;
  subtitle: string;
  badgeLabel: string;
  dropCooldownSec: number;
  maxDrops: number;
  gravityScale: number;
  speedMult: number;
}

export const CHAOS_MODIFIERS: ChaosModifierDef[] = [
  {
    id: 'turbo_drops',
    title: 'Double-Drop Frenzy',
    subtitle: 'Crowd throws chai & shakti orbs 2× faster (up to 3 at once!).',
    badgeLabel: '2× DROPS',
    dropCooldownSec: 4.8,
    maxDrops: 3,
    gravityScale: 1.0,
    speedMult: 1.0,
  },
  {
    id: 'low_gravity',
    title: 'Low-Gravity Chaos',
    subtitle: 'Floaty moon-jump physics + 2× faster crowd drops!',
    badgeLabel: 'LOW GRAVITY',
    dropCooldownSec: 5.5,
    maxDrops: 3,
    gravityScale: 0.58,
    speedMult: 1.05,
  },
  {
    id: 'sudden_turbo',
    title: 'Turbo Speed Brawl',
    subtitle: '1.28× match movement speed + 2× faster crowd drops!',
    badgeLabel: 'TURBO SPEED',
    dropCooldownSec: 5.2,
    maxDrops: 3,
    gravityScale: 1.0,
    speedMult: 1.28,
  },
];

export function getActiveWeekendChaos(now = new Date()): {
  isWeekend: boolean;
  activeModifier: ChaosModifierDef;
} {
  const day = now.getDay();
  const isWeekend = day === 0 || day === 6;
  const weekKey = getCurrentWeekKey(now);
  let hash = 0;
  for (let i = 0; i < weekKey.length; i++) {
    hash = (hash * 31 + weekKey.charCodeAt(i)) >>> 0;
  }
  const activeModifier = CHAOS_MODIFIERS[hash % CHAOS_MODIFIERS.length];
  return { isWeekend, activeModifier };
}

export interface StreakRewardDef {
  day: number; // 1..7
  label: string;
  coins: number;
  xp: number;
  hitEffectId?: string;
  title?: string;
  badgeText: string;
}

export const STREAK_REWARDS: StreakRewardDef[] = [
  { day: 1, label: 'Day 1', coins: 75, xp: 40, badgeText: '75🪙' },
  { day: 2, label: 'Day 2', coins: 125, xp: 60, badgeText: '125🪙' },
  { day: 3, label: 'Day 3', coins: 175, xp: 90, badgeText: '175🪙' },
  { day: 4, label: 'Day 4', coins: 225, xp: 110, badgeText: '225🪙' },
  {
    day: 5,
    label: 'Day 5',
    coins: 150,
    xp: 120,
    hitEffectId: 'flame_fist',
    badgeText: 'Flame Fist FX',
  },
  { day: 6, label: 'Day 6', coins: 350, xp: 160, badgeText: '350🪙' },
  {
    day: 7,
    label: 'Day 7',
    coins: 500,
    xp: 250,
    title: 'Streak Legend',
    badgeText: 'Title + 500🪙',
  },
];

export const RIVAL_REVENGE_COINS = 300;
export const RIVAL_REVENGE_XP = 150;
export const RIVAL_REVENGE_TITLE = 'Grudge Breaker';

export const FRIEND_CHALLENGE_BONUS_COINS = 250;

export type CardTier = 'bronze' | 'silver' | 'gold';

export const CARD_TIER_REWARDS: Record<CardTier, number> = {
  bronze: 75,
  silver: 125,
  gold: 200,
};

export interface FighterCardProgress {
  wins: number;
  matches: number;
  supers: number;
  maxCombo5: number;
  claimedTiers: CardTier[];
}

export interface FriendDailyChallenge {
  code: string;
  dateKey: string;
  fighterId: FighterId;
  arenaId: ArenaId;
  comboTarget: 3 | 4 | 5;
  creatorHandle: string;
}

export interface DailyRetentionState {
  // 1. 7-Day Login Streak Chests
  streakDay: number; // 0..7 claimed in current cycle
  lastClaimDateKey: string | null;
  freezeWeekKey: string;
  freezeAvailable: boolean;
  freezeUsedNoticeDate: string | null;

  // 2. Weekly Rival Revenge Match
  lastLostToFighterId: FighterId | null;
  rivalWeekKey: string;
  rivalDefeatedWeekKey: string | null;

  // 4. Milestone Sticker / Card Album
  cards: Partial<Record<FighterId, FighterCardProgress>>;

  // 5. Friend Daily Challenge Link
  completedChallengeCodes: string[];
  activeChallenge: FriendDailyChallenge | null;
}

function defaultCardProgress(): FighterCardProgress {
  return { wins: 0, matches: 0, supers: 0, maxCombo5: 0, claimedTiers: [] };
}

export function createDefaultRetentionState(
  weekKey = getCurrentWeekKey()
): DailyRetentionState {
  return {
    streakDay: 0,
    lastClaimDateKey: null,
    freezeWeekKey: weekKey,
    freezeAvailable: true,
    freezeUsedNoticeDate: null,
    lastLostToFighterId: null,
    rivalWeekKey: weekKey,
    rivalDefeatedWeekKey: null,
    cards: {},
    completedChallengeCodes: [],
    activeChallenge: null,
  };
}

function storageKey(uid: string): string {
  return `cci3d_retention_v1_${uid || 'guest'}`;
}

function parseDateKey(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function diffDaysBetweenKeys(a: string, b: string): number {
  const da = parseDateKey(a);
  const db = parseDateKey(b);
  if (!da || !db) return 999;
  const msPerDay = 86_400_000;
  return Math.round((db.getTime() - da.getTime()) / msPerDay);
}

export function loadDailyRetentionState(uid: string): DailyRetentionState {
  const weekNow = getCurrentWeekKey();
  if (typeof window === 'undefined') return createDefaultRetentionState(weekNow);
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    if (!raw) return createDefaultRetentionState(weekNow);
    const p = JSON.parse(raw) as Partial<DailyRetentionState>;
    const sameFreezeWeek = p.freezeWeekKey === weekNow;
    return {
      streakDay:
        typeof p.streakDay === 'number' && p.streakDay >= 0 && p.streakDay <= 7
          ? Math.floor(p.streakDay)
          : 0,
      lastClaimDateKey:
        typeof p.lastClaimDateKey === 'string' ? p.lastClaimDateKey : null,
      freezeWeekKey: weekNow,
      freezeAvailable: sameFreezeWeek ? Boolean(p.freezeAvailable) : true,
      freezeUsedNoticeDate:
        typeof p.freezeUsedNoticeDate === 'string' ? p.freezeUsedNoticeDate : null,
      lastLostToFighterId:
        typeof p.lastLostToFighterId === 'string' &&
        YOUTUBER_ROSTER.some((f) => f.id === p.lastLostToFighterId)
          ? (p.lastLostToFighterId as FighterId)
          : null,
      rivalWeekKey: weekNow,
      rivalDefeatedWeekKey:
        typeof p.rivalDefeatedWeekKey === 'string' ? p.rivalDefeatedWeekKey : null,
      cards: p.cards && typeof p.cards === 'object' ? p.cards : {},
      completedChallengeCodes: Array.isArray(p.completedChallengeCodes)
        ? p.completedChallengeCodes.filter((c) => typeof c === 'string').slice(-40)
        : [],
      activeChallenge:
        p.activeChallenge && typeof p.activeChallenge.code === 'string'
          ? p.activeChallenge
          : null,
    };
  } catch {
    return createDefaultRetentionState(weekNow);
  }
}

export function saveDailyRetentionState(
  uid: string,
  state: DailyRetentionState
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(uid), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function computeStreakClaimStatus(
  state: DailyRetentionState,
  todayKey = getTodayQuestDateKey()
): {
  canClaimToday: boolean;
  nextDay: number; // 1..7
  willUseFreeze: boolean;
  willReset: boolean;
} {
  if (state.lastClaimDateKey === todayKey) {
    return {
      canClaimToday: false,
      nextDay: state.streakDay >= 7 ? 1 : state.streakDay + 1,
      willUseFreeze: false,
      willReset: false,
    };
  }

  if (!state.lastClaimDateKey) {
    return { canClaimToday: true, nextDay: 1, willUseFreeze: false, willReset: false };
  }

  const gap = diffDaysBetweenKeys(state.lastClaimDateKey, todayKey);
  if (gap === 1) {
    const nextDay = state.streakDay >= 7 ? 1 : state.streakDay + 1;
    return { canClaimToday: true, nextDay, willUseFreeze: false, willReset: false };
  }
  if (gap === 2 && state.freezeAvailable && state.streakDay > 0) {
    const nextDay = state.streakDay >= 7 ? 1 : state.streakDay + 1;
    return { canClaimToday: true, nextDay, willUseFreeze: true, willReset: false };
  }
  return { canClaimToday: true, nextDay: 1, willUseFreeze: false, willReset: true };
}

export function getWeeklyRivalFighterId(
  state: DailyRetentionState,
  now = new Date()
): { fighterId: FighterId; isGrudgeLoss: boolean } {
  if (state.lastLostToFighterId) {
    return { fighterId: state.lastLostToFighterId, isGrudgeLoss: true };
  }
  const weekKey = getCurrentWeekKey(now);
  let hash = 7;
  for (let i = 0; i < weekKey.length; i++) {
    hash = (hash * 37 + weekKey.charCodeAt(i)) >>> 0;
  }
  const fighter = YOUTUBER_ROSTER[hash % YOUTUBER_ROSTER.length];
  return { fighterId: fighter.id, isGrudgeLoss: false };
}

export function getCardProgress(
  state: DailyRetentionState,
  fighterId: FighterId
): FighterCardProgress {
  const raw = state.cards[fighterId];
  if (!raw) return defaultCardProgress();
  return {
    wins: Math.max(0, raw.wins || 0),
    matches: Math.max(0, raw.matches || 0),
    supers: Math.max(0, raw.supers || 0),
    maxCombo5: Math.max(0, raw.maxCombo5 || 0),
    claimedTiers: Array.isArray(raw.claimedTiers) ? raw.claimedTiers : [],
  };
}

export function getUnlockedCardTiers(
  progress: FighterCardProgress,
  isOwner = false
): Record<CardTier, boolean> {
  if (isOwner) {
    return { bronze: true, silver: true, gold: true };
  }
  return {
    bronze: progress.wins >= 1 || progress.matches >= 2,
    silver: progress.supers >= 3,
    gold: progress.maxCombo5 >= 1 || progress.wins >= 5,
  };
}

export function getClaimableCardCount(
  state: DailyRetentionState,
  isOwner = false
): number {
  let count = 0;
  for (const f of YOUTUBER_ROSTER) {
    const prog = getCardProgress(state, f.id);
    const unlocked = getUnlockedCardTiers(prog, isOwner);
    if (unlocked.bronze && !prog.claimedTiers.includes('bronze')) count++;
    if (unlocked.silver && !prog.claimedTiers.includes('silver')) count++;
    if (unlocked.gold && !prog.claimedTiers.includes('gold')) count++;
  }
  return count;
}

export function recordCardMatchResult(
  prev: DailyRetentionState,
  fighterId: FighterId,
  won: boolean
): DailyRetentionState {
  const cur = getCardProgress(prev, fighterId);
  return {
    ...prev,
    cards: {
      ...prev.cards,
      [fighterId]: {
        ...cur,
        matches: cur.matches + 1,
        wins: cur.wins + (won ? 1 : 0),
      },
    },
  };
}

export function recordCardCombatStat(
  prev: DailyRetentionState,
  fighterId: FighterId,
  stat: 'super' | 'combo5'
): DailyRetentionState {
  const cur = getCardProgress(prev, fighterId);
  return {
    ...prev,
    cards: {
      ...prev.cards,
      [fighterId]: {
        ...cur,
        supers: cur.supers + (stat === 'super' ? 1 : 0),
        maxCombo5: cur.maxCombo5 + (stat === 'combo5' ? 1 : 0),
      },
    },
  };
}

// Compact base64-safe Friend Daily Challenge encoder/decoder
export function createFriendDailyChallenge(
  fighterId: FighterId,
  arenaId: ArenaId,
  comboTarget: 3 | 4 | 5,
  creatorHandle: string
): FriendDailyChallenge {
  const dateKey = getTodayQuestDateKey();
  const cleanHandle = (creatorHandle || 'Challenger')
    .replace(/[^a-zA-Z0-9_ ]/g, '')
    .trim()
    .slice(0, 14) || 'Challenger';
  const payload = `${dateKey}|${fighterId}|${arenaId}|${comboTarget}|${cleanHandle}`;
  let b64 = '';
  try {
    b64 = btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    b64 = encodeURIComponent(payload);
  }
  const code = `CCI-${b64}`;
  return {
    code,
    dateKey,
    fighterId,
    arenaId,
    comboTarget,
    creatorHandle: cleanHandle,
  };
}

export function parseFriendDailyChallenge(rawInput: string): FriendDailyChallenge | null {
  const trimmed = rawInput.trim();
  const match = /CCI-([A-Za-z0-9_\-=]+)/.exec(trimmed);
  if (!match) return null;
  try {
    const padded = match[1].replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const decoded = atob(padded + '='.repeat(padLen));
    const parts = decoded.split('|');
    if (parts.length < 5) return null;
    const [dateKey, fighterIdRaw, arenaIdRaw, comboRaw, ...handleRest] = parts;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
    const fighter = getFighterById(fighterIdRaw as FighterId);
    const validArenas: ArenaId[] = ['creator_studio', 'mumbai_rooftop', 'gaming_expo'];
    const arenaId: ArenaId = validArenas.includes(arenaIdRaw as ArenaId)
      ? (arenaIdRaw as ArenaId)
      : 'creator_studio';
    const comboNum = Number(comboRaw);
    const comboTarget: 3 | 4 | 5 = comboNum === 5 ? 5 : comboNum === 4 ? 4 : 3;
    const creatorHandle = handleRest.join('|').trim().slice(0, 14) || 'Friend';
    return {
      code: `CCI-${match[1]}`,
      dateKey,
      fighterId: fighter.id,
      arenaId,
      comboTarget,
      creatorHandle,
    };
  } catch {
    return null;
  }
}

export function buildFriendChallengeShareUrl(challenge: FriendDailyChallenge): string {
  if (typeof window === 'undefined') return `?challenge=${challenge.code}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('challenge', challenge.code);
  return url.toString();
}

export function getTotalRetentionBadgeCount(
  state: DailyRetentionState,
  isOwner = false
): number {
  const streak = computeStreakClaimStatus(state).canClaimToday ? 1 : 0;
  const weekNow = getCurrentWeekKey();
  const rivalReady = state.rivalDefeatedWeekKey !== weekNow ? 0 : 0; // only badge unclaimed rewards
  const cardReady = getClaimableCardCount(state, isOwner);
  return streak + rivalReady + cardReady;
}
