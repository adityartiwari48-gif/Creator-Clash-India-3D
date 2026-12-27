import { FighterId } from '../types/game';

export type RankTierId =
  | 'rookie_vlogger'
  | 'rising_star'
  | 'pro_gamer'
  | 'mega_streamer'
  | 'legend_creator'
  | 'play_button_king';

export interface RankTierDef {
  id: RankTierId;
  name: string;
  badgeEmoji: string;
  minRp: number;
  maxRp: number | null;
  hasSubTiers: boolean;
  colorClass: string;
  pillBgClass: string;
  barColorClass: string;
}

export const STARTING_RP = 800;

export const RANK_TIERS: RankTierDef[] = [
  {
    id: 'play_button_king',
    name: 'PLAY BUTTON KING',
    badgeEmoji: '👑',
    minRp: 1500,
    maxRp: null,
    hasSubTiers: false,
    colorClass: 'text-amber-300',
    pillBgClass: 'bg-amber-500/25 border-amber-400/60 text-amber-100',
    barColorClass: 'bg-gradient-to-r from-amber-500 to-yellow-300',
  },
  {
    id: 'legend_creator',
    name: 'LEGEND CREATOR',
    badgeEmoji: '💼',
    minRp: 1350,
    maxRp: 1499,
    hasSubTiers: true,
    colorClass: 'text-sky-300',
    pillBgClass: 'bg-sky-500/20 border-sky-400/55 text-sky-100',
    barColorClass: 'bg-gradient-to-r from-sky-500 to-cyan-300',
  },
  {
    id: 'mega_streamer',
    name: 'MEGA STREAMER',
    badgeEmoji: '🏛️',
    minRp: 1200,
    maxRp: 1349,
    hasSubTiers: true,
    colorClass: 'text-emerald-300',
    pillBgClass: 'bg-emerald-500/20 border-emerald-400/55 text-emerald-100',
    barColorClass: 'bg-gradient-to-r from-emerald-500 to-teal-300',
  },
  {
    id: 'pro_gamer',
    name: 'PRO GAMER',
    badgeEmoji: '🏅',
    minRp: 1050,
    maxRp: 1199,
    hasSubTiers: true,
    colorClass: 'text-yellow-300',
    pillBgClass: 'bg-yellow-500/20 border-yellow-400/55 text-yellow-100',
    barColorClass: 'bg-gradient-to-r from-yellow-500 to-amber-300',
  },
  {
    id: 'rising_star',
    name: 'RISING STAR',
    badgeEmoji: '📣',
    minRp: 900,
    maxRp: 1049,
    hasSubTiers: true,
    colorClass: 'text-slate-200',
    pillBgClass: 'bg-slate-200/90 border-white/80 text-slate-900',
    barColorClass: 'bg-gradient-to-r from-sky-200 to-slate-100',
  },
  {
    id: 'rookie_vlogger',
    name: 'ROOKIE VLOGGER',
    badgeEmoji: '🎬',
    minRp: 0,
    maxRp: 899,
    hasSubTiers: true,
    colorClass: 'text-stone-300',
    pillBgClass: 'bg-stone-500/25 border-stone-400/50 text-stone-100',
    barColorClass: 'bg-gradient-to-r from-stone-400 to-amber-200',
  },
];

export interface RankInfo {
  tier: RankTierDef;
  subTier: 'III' | 'II' | 'I' | null;
  fullLabel: string;
  nextLabel: string | null;
  rpToNext: number;
  progressPct: number;
}

export function getRankInfo(rpRaw: number): RankInfo {
  const rp = Math.max(0, Math.round(rpRaw));
  const tier =
    RANK_TIERS.find((t) => rp >= t.minRp && (t.maxRp === null || rp <= t.maxRp)) ??
    RANK_TIERS[RANK_TIERS.length - 1];

  if (!tier.hasSubTiers || tier.maxRp === null) {
    return {
      tier,
      subTier: null,
      fullLabel: tier.name,
      nextLabel: null,
      rpToNext: 0,
      progressPct: 100,
    };
  }

  // Rookie tier spans 0..899 (focus progress in 600..899 band)
  const floor = tier.id === 'rookie_vlogger' ? Math.max(0, Math.min(600, rp)) : tier.minRp;
  const span = tier.id === 'rookie_vlogger' ? 900 - floor : tier.maxRp - tier.minRp + 1;
  const offset = Math.max(0, rp - floor);
  const subSpan = span / 3;

  let subTier: 'III' | 'II' | 'I' = 'III';
  let subNextRp = floor + Math.ceil(subSpan);
  let nextLabel = `${tier.name} II`;

  if (offset >= subSpan * 2) {
    subTier = 'I';
    subNextRp = tier.maxRp + 1;
    const higherIdx = RANK_TIERS.findIndex((t) => t.id === tier.id) - 1;
    const higher = higherIdx >= 0 ? RANK_TIERS[higherIdx] : null;
    nextLabel = higher ? (higher.hasSubTiers ? `${higher.name} III` : higher.name) : tier.name;
  } else if (offset >= subSpan) {
    subTier = 'II';
    subNextRp = floor + Math.ceil(subSpan * 2);
    nextLabel = `${tier.name} I`;
  }

  const subFloor =
    subTier === 'III'
      ? floor
      : subTier === 'II'
        ? floor + Math.ceil(subSpan)
        : floor + Math.ceil(subSpan * 2);
  const localProgress = Math.max(0, Math.min(1, (rp - subFloor) / Math.max(1, subNextRp - subFloor)));

  return {
    tier,
    subTier,
    fullLabel: `${tier.name} ${subTier}`,
    nextLabel,
    rpToNext: Math.max(1, subNextRp - rp),
    progressPct: Math.round(localProgress * 100),
  };
}

function toTitleCase(input: string): string {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Extracts a clean display name with ONLY letters and spaces
 * (strips @, domain, digits, dots, underscores, and symbols).
 * Example: "preetitiwari676@gmail.com" + "Preeti Tiwari" -> "Preeti Tiwari"
 */
export function extractCleanPlayerName(
  displayName?: string | null,
  email?: string | null
): string {
  const fromDisplay = (displayName || '')
    .replace(/[^a-zA-Z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (fromDisplay.length >= 2) {
    return toTitleCase(fromDisplay).slice(0, 24);
  }

  const localPart = (email || '').split('@')[0] || '';
  const fromEmail = localPart
    .replace(/[^a-zA-Z\s._-]/g, ' ')
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (fromEmail.length >= 2) {
    return toTitleCase(fromEmail).slice(0, 24);
  }

  return 'Player';
}

export function sanitizeCustomHandle(raw: string): string {
  return raw
    .replace(/[^a-zA-Z\s]/g, '')
    .replace(/\s+/g, ' ')
    .trimStart()
    .slice(0, 24);
}

export interface PlayerProfileData {
  uid: string;
  handle: string;
  avatarFighterId: FighterId;
  rp: number;
  bestRp: number;
  wins: number;
  losses: number;
  played: number;
  won: number;
  currentStreak: number;
  bestStreak: number;
  fighterCounts: Record<string, number>;
  favFighterId: FighterId;
  favFighterCount: number;
}

export type MatchCategory = 'ranked' | 'friends' | 'cpu';

export interface MatchRecord {
  id: string;
  category: MatchCategory;
  modeLabel: string;
  p1FighterId: FighterId;
  p2FighterId: FighterId;
  opponentLabel: string;
  won: boolean;
  p1Rounds: number;
  p2Rounds: number;
  rpDelta: number;
  createdAtMs: number;
}

export interface LeaderboardEntry {
  uid: string;
  handle: string;
  avatarFighterId: FighterId;
  rp: number;
  bestRp: number;
  wins: number;
  losses: number;
  played: number;
  won: number;
  bestStreak: number;
  favFighterId: FighterId;
  favFighterCount: number;
  updatedLabel: string;
}

export function createDefaultProfile(
  uid: string,
  displayName?: string | null,
  email?: string | null,
  defaultFighterId: FighterId = 'sourav_joshi'
): PlayerProfileData {
  return {
    uid,
    handle: extractCleanPlayerName(displayName, email),
    avatarFighterId: defaultFighterId,
    rp: STARTING_RP,
    bestRp: STARTING_RP,
    wins: 0,
    losses: 0,
    played: 0,
    won: 0,
    currentStreak: 0,
    bestStreak: 0,
    fighterCounts: {},
    favFighterId: defaultFighterId,
    favFighterCount: 0,
  };
}

export function computeRpDelta(category: MatchCategory, won: boolean): number {
  if (category === 'friends') return won ? 28 : -18;
  if (category === 'ranked') return won ? 24 : -14;
  return 0;
}

export function applyMatchToProfile(
  prev: PlayerProfileData,
  record: MatchRecord
): PlayerProfileData {
  const isRanked = record.category === 'ranked' || record.category === 'friends';
  const nextRp = isRanked ? Math.max(500, prev.rp + record.rpDelta) : prev.rp;
  const nextBestRp = Math.max(prev.bestRp, nextRp);
  const nextWins = prev.wins + (isRanked && record.won ? 1 : 0);
  const nextLosses = prev.losses + (isRanked && !record.won ? 1 : 0);
  const nextPlayed = prev.played + 1;
  const nextWon = prev.won + (record.won ? 1 : 0);
  const nextCurrentStreak = record.won ? prev.currentStreak + 1 : 0;
  const nextBestStreak = Math.max(prev.bestStreak, nextCurrentStreak);

  const counts = { ...(prev.fighterCounts || {}) };
  counts[record.p1FighterId] = (counts[record.p1FighterId] || 0) + 1;

  let favFighterId: FighterId = prev.favFighterId;
  let favFighterCount = prev.favFighterCount;
  for (const [fId, cnt] of Object.entries(counts)) {
    if (cnt > favFighterCount) {
      favFighterId = fId as FighterId;
      favFighterCount = cnt;
    }
  }

  return {
    ...prev,
    rp: nextRp,
    bestRp: nextBestRp,
    wins: nextWins,
    losses: nextLosses,
    played: nextPlayed,
    won: nextWon,
    currentStreak: nextCurrentStreak,
    bestStreak: nextBestStreak,
    fighterCounts: counts,
    favFighterId,
    favFighterCount,
  };
}

export function formatShortDate(ms: number): string {
  try {
    return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  } catch {
    return '—';
  }
}

const PROFILE_KEY_PREFIX = 'creator_clash_profile_v1_';
const HISTORY_KEY_PREFIX = 'creator_clash_history_v1_';

export function loadLocalPlayerProfile(
  uid: string,
  displayName?: string | null,
  email?: string | null
): PlayerProfileData {
  try {
    const raw = localStorage.getItem(PROFILE_KEY_PREFIX + uid);
    if (!raw) return createDefaultProfile(uid, displayName, email);
    const parsed = JSON.parse(raw) as Partial<PlayerProfileData>;
    const cleanHandle = sanitizeCustomHandle(parsed.handle || '').trim();
    const isUntouchedLegacyDefault =
      (parsed.played ?? 0) === 0 &&
      (parsed.wins ?? 0) === 0 &&
      (parsed.losses ?? 0) === 0 &&
      ((parsed.rp === 1000 && parsed.bestRp === 1000) ||
        (parsed.rp === 600 && parsed.bestRp === 600));
    return {
      ...createDefaultProfile(uid, displayName, email),
      ...parsed,
      uid,
      rp: isUntouchedLegacyDefault ? STARTING_RP : (parsed.rp ?? STARTING_RP),
      bestRp: isUntouchedLegacyDefault ? STARTING_RP : (parsed.bestRp ?? STARTING_RP),
      handle: cleanHandle.length >= 2 ? cleanHandle : extractCleanPlayerName(displayName, email),
      fighterCounts:
        parsed.fighterCounts && typeof parsed.fighterCounts === 'object' ? parsed.fighterCounts : {},
    };
  } catch {
    return createDefaultProfile(uid, displayName, email);
  }
}

export function saveLocalPlayerProfile(profile: PlayerProfileData): void {
  try {
    localStorage.setItem(PROFILE_KEY_PREFIX + profile.uid, JSON.stringify(profile));
  } catch {
    // ignore storage quota
  }
}

export function loadLocalMatchHistory(uid: string): MatchRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY_PREFIX + uid);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed.slice(0, 60) as MatchRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalMatchHistory(uid: string, records: MatchRecord[]): void {
  try {
    localStorage.setItem(HISTORY_KEY_PREFIX + uid, JSON.stringify(records.slice(0, 60)));
  } catch {
    // ignore storage quota
  }
}

export function clearLocalMatchHistory(uid: string): void {
  try {
    localStorage.removeItem(HISTORY_KEY_PREFIX + uid);
  } catch {
    // ignore
  }
}
