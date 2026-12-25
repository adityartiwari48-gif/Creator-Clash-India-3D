import { FighterId } from '../types/game';
import { YOUTUBER_ROSTER, getDailyDateKey } from './presets';

export type VictoryTauntId =
  | 'champ_bounce'
  | 'arms_crossed'
  | 'sky_salute'
  | 'power_flex'
  | 'bhangra_dance'
  | 'mic_drop';

export interface VictoryTauntDef {
  id: VictoryTauntId;
  name: string;
  description: string;
  styleIndex: number;
  priceCoins: number;
  emoji: string;
  wheelExclusive?: boolean;
}

export interface ShopTitleDef {
  id: string;
  name: string;
  description: string;
  priceCoins: number;
  accentColor: string;
}

export interface StreakRewardDef {
  day: number;
  coins: number;
  xp: number;
  bonusTitle?: string;
}

export interface WheelSliceDef {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  coins: number;
  xp: number;
  tauntId?: VictoryTauntId;
  fallbackCoins?: number;
}

export interface FriendEntry {
  id: string;
  handle: string;
  avatarFighterId: FighterId;
  addedAtMs: number;
}

export interface BossEventDef {
  weekKey: string;
  bossId: FighterId;
  bossTitle: string;
  subtitle: string;
  hpMultiplier: number;
  coinReward: number;
  rewardTitle: string;
  accentColor: string;
}

export interface SeasonInfo {
  seasonKey: string;
  seasonName: string;
  daysLeft: number;
}

export type SeasonBadgeTier = 'bronze' | 'silver' | 'gold' | 'diamond' | 'legend';

export interface SeasonBadgeInfo {
  tier: SeasonBadgeTier;
  label: string;
  emoji: string;
  colorClass: string;
}

export interface FanClubStanding {
  clubId: FighterId;
  clubName: string;
  points: number;
  weekKey: string;
}

export interface MonthlyClubChampion {
  clubId: FighterId;
  monthKey: string;
  points: number;
}

export interface ClubYearHistoryEntry {
  monthKey: string;
  year: number;
  winnerClubId: FighterId;
  winnerPoints: number;
}

export interface YearlyClubStanding {
  clubId: FighterId;
  clubName: string;
  monthsWon: number;
  totalWinningPoints: number;
  winningMonths: string[];
  prizeCoins: number;
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';

export interface FriendRequestRecord {
  id: string;
  fromUid: string;
  fromHandle: string;
  fromAvatar: FighterId;
  toUid: string;
  toHandle: string;
  toAvatar: FighterId;
  participants: string[];
  status: FriendRequestStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export const YEARLY_CLUB_PRIZES = [5000, 3000, 1500] as const;
export const ONLINE_WINDOW_MS = 150_000;

export function buildFriendPairId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function isUserOnline(lastActiveMs?: number | null): boolean {
  if (!lastActiveMs || !Number.isFinite(lastActiveMs)) return false;
  return Date.now() - lastActiveMs < ONLINE_WINDOW_MS;
}

export function getDaysUntilNextYear(date = new Date()): number {
  const nextJan1 = new Date(date.getFullYear() + 1, 0, 1);
  return Math.max(1, Math.ceil((nextJan1.getTime() - date.getTime()) / 86400000));
}

export function formatShortMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return d.toLocaleString('en-US', { month: 'short' });
}

export function computeYearlyClubStandings(
  entries: ClubYearHistoryEntry[]
): YearlyClubStanding[] {
  const wonMap = new Map<FighterId, { months: string[]; points: number }>();
  for (const e of entries) {
    const cur = wonMap.get(e.winnerClubId) ?? { months: [], points: 0 };
    if (!cur.months.includes(e.monthKey)) {
      cur.months.push(e.monthKey);
      cur.points += Math.max(0, Math.floor(e.winnerPoints));
    }
    wonMap.set(e.winnerClubId, cur);
  }
  const rows: YearlyClubStanding[] = YOUTUBER_ROSTER.map((f) => {
    const info = wonMap.get(f.id);
    const months = info ? [...info.months].sort() : [];
    return {
      clubId: f.id,
      clubName: getClubName(f.id),
      monthsWon: months.length,
      totalWinningPoints: info?.points ?? 0,
      winningMonths: months,
      prizeCoins: 0,
    };
  });
  rows.sort((a, b) => {
    if (b.monthsWon !== a.monthsWon) return b.monthsWon - a.monthsWon;
    if (b.totalWinningPoints !== a.totalWinningPoints) {
      return b.totalWinningPoints - a.totalWinningPoints;
    }
    return a.clubName.localeCompare(b.clubName);
  });
  return rows.map((row, idx) => ({
    ...row,
    prizeCoins: row.monthsWon > 0 && idx < YEARLY_CLUB_PRIZES.length ? YEARLY_CLUB_PRIZES[idx] : 0,
  }));
}

export interface MetaSaveData {
  coins: number;
  ownedTaunts: VictoryTauntId[];
  equippedTauntId: VictoryTauntId;
  ownedShopTitles: string[];
  streakCount: number;
  lastStreakDate: string | null;
  lastSpinDate: string | null;
  clubId: FighterId | null;
  clubWeekKey: string;
  clubPointsThisWeek: number;
  seasonKey: string;
  seasonBadges: string[];
  bossWins: number;
  lastBossWinWeek: string | null;
  friends: FriendEntry[];
}

export const VICTORY_TAUNTS: VictoryTauntDef[] = [
  {
    id: 'champ_bounce',
    name: 'Double Fist Cheer',
    description: 'Classic champion bounce raising both fists to the crowd.',
    styleIndex: 0,
    priceCoins: 0,
    emoji: '🙌',
  },
  {
    id: 'arms_crossed',
    name: 'Sigma Nod',
    description: 'Calm crossed-arms stance with a confident winner nod.',
    styleIndex: 1,
    priceCoins: 0,
    emoji: '😎',
  },
  {
    id: 'sky_salute',
    name: 'Royal Salute',
    description: 'One-arm salute to the cheering stadium fans.',
    styleIndex: 2,
    priceCoins: 1000,
    emoji: '🫡',
  },
  {
    id: 'power_flex',
    name: 'Power Flex',
    description: 'Wide double-bicep power flex with heavy bounce.',
    styleIndex: 3,
    priceCoins: 1200,
    emoji: '💪',
  },
  {
    id: 'bhangra_dance',
    name: 'Desi Bhangra',
    description: 'High-energy Punjabi shoulder bounce & arms-up celebration!',
    styleIndex: 4,
    priceCoins: 1500,
    emoji: '🕺',
    wheelExclusive: false,
  },
  {
    id: 'mic_drop',
    name: 'Mic Drop Bounce',
    description: 'Raise the mic high, slam it down, and vibe on the stage!',
    styleIndex: 5,
    priceCoins: 2000,
    emoji: '🎤',
    wheelExclusive: false,
  },
];

export const SHOP_TITLES: ShopTitleDef[] = [
  {
    id: 'title_coin_collector',
    name: 'Coin Collector',
    description: 'Always stacking gold across every arena.',
    priceCoins: 1000,
    accentColor: '#fbbf24',
  },
  {
    id: 'title_bhangra_champ',
    name: 'Bhangra Champ',
    description: 'Wins every fight and owns the dance floor.',
    priceCoins: 1200,
    accentColor: '#34d399',
  },
  {
    id: 'title_club_captain',
    name: 'Club Captain',
    description: 'Carrying your Creator Fan Club to #1 every month.',
    priceCoins: 1500,
    accentColor: '#38bdf8',
  },
  {
    id: 'title_boss_slayer',
    name: 'Boss Slayer',
    description: 'Known for taking down giant weekend event bosses.',
    priceCoins: 2000,
    accentColor: '#fb7185',
  },
  {
    id: 'title_clout_king',
    name: 'Clout Emperor',
    description: 'Top-tier showman with unstoppable energy.',
    priceCoins: 2500,
    accentColor: '#c084fc',
  },
];

export const STREAK_REWARDS: StreakRewardDef[] = [
  { day: 1, coins: 40, xp: 50 },
  { day: 2, coins: 60, xp: 75 },
  { day: 3, coins: 85, xp: 100 },
  { day: 4, coins: 110, xp: 125 },
  { day: 5, coins: 140, xp: 160 },
  { day: 6, coins: 185, xp: 200 },
  { day: 7, coins: 260, xp: 300, bonusTitle: 'Streak Legend' },
];

export const SPIN_WHEEL_SLICES: WheelSliceDef[] = [
  { id: 'c50', label: '50 Coins', shortLabel: '50🪙', color: '#334155', coins: 50, xp: 0 },
  { id: 'xp150', label: '150 XP', shortLabel: '150XP', color: '#0369a1', coins: 0, xp: 150 },
  { id: 'c100', label: '100 Coins', shortLabel: '100🪙', color: '#b45309', coins: 100, xp: 0 },
  { id: 'c250', label: '250 Coins', shortLabel: '250🪙', color: '#047857', coins: 250, xp: 0 },
  { id: 'c200', label: '200 Coins', shortLabel: '200🪙', color: '#c2410c', coins: 200, xp: 0 },
  { id: 'xp300', label: '300 XP', shortLabel: '300XP', color: '#6d28d9', coins: 0, xp: 300 },
  { id: 'c300', label: '300 Coins', shortLabel: '300🪙', color: '#be123c', coins: 300, xp: 0 },
  { id: 'c350', label: '350 Coins JACKPOT', shortLabel: '350🪙', color: '#a16207', coins: 350, xp: 0 },
];

export function getTauntById(id?: string | null): VictoryTauntDef {
  return VICTORY_TAUNTS.find((t) => t.id === id) || VICTORY_TAUNTS[0];
}

export function getCurrentWeekKey(date = new Date()): string {
  const temp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((temp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getYesterdayDateKey(date = new Date()): string {
  const y = new Date(date.getTime());
  y.setDate(y.getDate() - 1);
  return getDailyDateKey(y);
}

const BOSS_ROTATION: Array<Omit<BossEventDef, 'weekKey'>> = [
  {
    bossId: 'carryminati',
    bossTitle: 'Mega Roast Sultan',
    subtitle: 'Golden Giant Boss · 1.65x HP · Aggressive Supers',
    hpMultiplier: 1.65,
    coinReward: 120,
    rewardTitle: 'Boss Slayer',
    accentColor: '#ef4444',
  },
  {
    bossId: 'techno_gamerz',
    bossTitle: 'Golden Supercar Don',
    subtitle: 'Armored Boss · 1.7x HP · Relentless Rushdown',
    hpMultiplier: 1.7,
    coinReward: 135,
    rewardTitle: 'Boss Slayer',
    accentColor: '#f59e0b',
  },
  {
    bossId: 'total_gaming',
    bossTitle: 'Shadow Booyah Boss',
    subtitle: 'Titan Boss · 1.65x HP · High-Damage Beam',
    hpMultiplier: 1.65,
    coinReward: 125,
    rewardTitle: 'Boss Slayer',
    accentColor: '#f97316',
  },
  {
    bossId: 'samay_chess',
    bossTitle: 'Apex Supreme Leader',
    subtitle: 'Grandmaster Boss · 1.75x HP · Heavy Armor',
    hpMultiplier: 1.75,
    coinReward: 150,
    rewardTitle: 'Boss Slayer',
    accentColor: '#a855f7',
  },
];

export function getCurrentBossEvent(date = new Date()): BossEventDef {
  const weekKey = getCurrentWeekKey(date);
  let hash = 0;
  for (let i = 0; i < weekKey.length; i++) {
    hash = (hash * 31 + weekKey.charCodeAt(i)) >>> 0;
  }
  const tpl = BOSS_ROTATION[hash % BOSS_ROTATION.length];
  return { ...tpl, weekKey };
}

export function getCurrentSeasonInfo(date = new Date()): SeasonInfo {
  const y = date.getFullYear();
  const m = date.getMonth();
  const monthName = date.toLocaleString('en-US', { month: 'short' });
  const lastDay = new Date(y, m + 1, 0).getDate();
  const daysLeft = Math.max(1, lastDay - date.getDate() + 1);
  const seasonNum = Math.max(1, (y - 2026) * 12 + m + 1);
  return {
    seasonKey: `${y}-${String(m + 1).padStart(2, '0')}`,
    seasonName: `Season ${seasonNum} · ${monthName} ${y}`,
    daysLeft,
  };
}

export function getPreviousMonthKey(date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
}

export function getSeasonBadge(rpRaw: number): SeasonBadgeInfo {
  const rp = Math.max(0, Math.round(rpRaw));
  if (rp >= 1500) {
    return { tier: 'legend', label: 'Legend', emoji: '👑', colorClass: 'border-amber-300/70 bg-amber-500/20 text-amber-200' };
  }
  if (rp >= 1350) {
    return { tier: 'diamond', label: 'Diamond', emoji: '💎', colorClass: 'border-sky-300/70 bg-sky-500/20 text-sky-200' };
  }
  if (rp >= 1200) {
    return { tier: 'gold', label: 'Gold', emoji: '🥇', colorClass: 'border-yellow-300/65 bg-yellow-500/20 text-yellow-200' };
  }
  if (rp >= 1050) {
    return { tier: 'silver', label: 'Silver', emoji: '🥈', colorClass: 'border-slate-300/60 bg-slate-400/20 text-slate-100' };
  }
  return { tier: 'bronze', label: 'Bronze', emoji: '🥉', colorClass: 'border-orange-500/55 bg-orange-500/15 text-orange-200' };
}

export function getClubName(clubId: FighterId): string {
  const f = YOUTUBER_ROSTER.find((r) => r.id === clubId);
  return f ? `Team ${f.name}` : 'Team Creator';
}

export function computeMatchCoinReward(opts: {
  mode: string;
  won: boolean;
  isBossEvent?: boolean;
  bossCoinReward?: number;
}): number {
  if (opts.mode === 'training') return 0;
  if (!opts.won) return 10;
  if (opts.mode === 'boss_event' || opts.isBossEvent) {
    return opts.bossCoinReward ?? 120;
  }
  if (opts.mode === 'tournament') return 90;
  if (opts.mode === 'online_2p') return 60;
  if (opts.mode === 'daily_fight') return 55;
  return 35;
}

export function computeClubPointsReward(mode: string, won: boolean): number {
  if (!won || mode === 'training') return 0;
  if (mode === 'tournament') return 30;
  if (mode === 'boss_event' || mode === 'online_2p') return 20;
  return 10;
}

export function createDefaultMetaSave(): MetaSaveData {
  return {
    coins: 150,
    ownedTaunts: ['champ_bounce', 'arms_crossed'],
    equippedTauntId: 'champ_bounce',
    ownedShopTitles: [],
    streakCount: 0,
    lastStreakDate: null,
    lastSpinDate: null,
    clubId: null,
    clubWeekKey: getCurrentSeasonInfo().seasonKey,
    clubPointsThisWeek: 0,
    seasonKey: getCurrentSeasonInfo().seasonKey,
    seasonBadges: [],
    bossWins: 0,
    lastBossWinWeek: null,
    friends: [],
  };
}

export function sanitizeMetaSave(raw: Partial<MetaSaveData> | null | undefined): MetaSaveData {
  const base = createDefaultMetaSave();
  if (!raw || typeof raw !== 'object') return base;
  const monthNow = getCurrentSeasonInfo().seasonKey;
  const validTauntIds = new Set<string>(VICTORY_TAUNTS.map((t) => t.id));
  const ownedTaunts = Array.from(
    new Set<VictoryTauntId>([
      'champ_bounce',
      'arms_crossed',
      ...(Array.isArray(raw.ownedTaunts)
        ? raw.ownedTaunts.filter((id): id is VictoryTauntId => validTauntIds.has(String(id)))
        : []),
    ])
  ).slice(0, 20);
  const equipped: VictoryTauntId =
    raw.equippedTauntId && ownedTaunts.includes(raw.equippedTauntId)
      ? raw.equippedTauntId
      : ownedTaunts[0];
  const sameMonth = raw.clubWeekKey === monthNow;
  const validRoster = new Set<string>(YOUTUBER_ROSTER.map((f) => f.id));
  const friends: FriendEntry[] = Array.isArray(raw.friends)
    ? raw.friends
        .filter(
          (f): f is FriendEntry =>
            Boolean(f) &&
            typeof f.handle === 'string' &&
            f.handle.trim().length >= 2 &&
            typeof f.id === 'string'
        )
        .slice(0, 30)
        .map((f) => ({
          id: f.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `f_${Date.now()}`,
          handle: f.handle.replace(/[^a-zA-Z0-9\s]/g, '').trim().slice(0, 24) || 'Player',
          avatarFighterId: validRoster.has(String(f.avatarFighterId))
            ? (f.avatarFighterId as FighterId)
            : 'sourav_joshi',
          addedAtMs: typeof f.addedAtMs === 'number' && Number.isFinite(f.addedAtMs)
            ? Math.max(0, Math.floor(f.addedAtMs))
            : Date.now(),
        }))
    : [];

  return {
    coins:
      typeof raw.coins === 'number' && Number.isFinite(raw.coins)
        ? Math.max(0, Math.min(999999, Math.floor(raw.coins)))
        : base.coins,
    ownedTaunts,
    equippedTauntId: equipped,
    ownedShopTitles: Array.isArray(raw.ownedShopTitles)
      ? Array.from(
          new Set(raw.ownedShopTitles.filter((s): s is string => typeof s === 'string').map((s) => s.slice(0, 60)))
        ).slice(0, 25)
      : [],
    streakCount:
      typeof raw.streakCount === 'number' && Number.isFinite(raw.streakCount)
        ? Math.max(0, Math.min(7, Math.floor(raw.streakCount)))
        : 0,
    lastStreakDate:
      typeof raw.lastStreakDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastStreakDate)
        ? raw.lastStreakDate
        : null,
    lastSpinDate:
      typeof raw.lastSpinDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastSpinDate)
        ? raw.lastSpinDate
        : null,
    clubId: raw.clubId && validRoster.has(String(raw.clubId)) ? (raw.clubId as FighterId) : null,
    clubWeekKey: monthNow,
    clubPointsThisWeek:
      sameMonth && typeof raw.clubPointsThisWeek === 'number' && Number.isFinite(raw.clubPointsThisWeek)
        ? Math.max(0, Math.min(999999, Math.floor(raw.clubPointsThisWeek)))
        : 0,
    seasonKey:
      typeof raw.seasonKey === 'string' && /^\d{4}-\d{2}$/.test(raw.seasonKey)
        ? raw.seasonKey
        : getCurrentSeasonInfo().seasonKey,
    seasonBadges: Array.isArray(raw.seasonBadges)
      ? Array.from(
          new Set(raw.seasonBadges.filter((s): s is string => typeof s === 'string').map((s) => s.slice(0, 48)))
        ).slice(0, 30)
      : [],
    bossWins:
      typeof raw.bossWins === 'number' && Number.isFinite(raw.bossWins)
        ? Math.max(0, Math.min(99999, Math.floor(raw.bossWins)))
        : 0,
    lastBossWinWeek:
      typeof raw.lastBossWinWeek === 'string' && /^\d{4}-W\d{2}$/.test(raw.lastBossWinWeek)
        ? raw.lastBossWinWeek
        : null,
    friends,
  };
}

const META_STORAGE_PREFIX = 'creator_clash_meta_v1_';

export function loadLocalMetaSave(uid: string): MetaSaveData {
  try {
    const raw = localStorage.getItem(META_STORAGE_PREFIX + uid);
    if (!raw) return createDefaultMetaSave();
    return sanitizeMetaSave(JSON.parse(raw) as Partial<MetaSaveData>);
  } catch {
    return createDefaultMetaSave();
  }
}

export function saveLocalMetaSave(uid: string, data: MetaSaveData): void {
  try {
    localStorage.setItem(META_STORAGE_PREFIX + uid, JSON.stringify(sanitizeMetaSave(data)));
  } catch {
    // ignore storage errors
  }
}

export function canClaimDailyStreak(meta: MetaSaveData): boolean {
  return meta.lastStreakDate !== getDailyDateKey();
}

export function canSpinDailyWheel(meta: MetaSaveData): boolean {
  return meta.lastSpinDate !== getDailyDateKey();
}

export function getNextStreakDay(meta: MetaSaveData): number {
  const today = getDailyDateKey();
  if (meta.lastStreakDate === today) return Math.max(1, Math.min(7, meta.streakCount));
  if (meta.lastStreakDate === getYesterdayDateKey()) {
    return (meta.streakCount % 7) + 1;
  }
  return 1;
}
