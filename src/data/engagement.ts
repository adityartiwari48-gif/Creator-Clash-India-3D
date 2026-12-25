import { FighterId } from '../types/game';
import { YOUTUBER_ROSTER } from './presets';
import { getCurrentWeekKey } from './features';
import { getTodayQuestDateKey } from './quests';

export type WeeklyStatKey = 'win' | 'super' | 'hit' | 'combo5' | 'special';

export interface WeeklyChallengeDef {
  id: string;
  title: string;
  description: string;
  stat: WeeklyStatKey;
  target: number;
  coinReward: number;
  xpReward: number;
  rpBonus: number;
}

export const WEEKLY_CHALLENGES: WeeklyChallengeDef[] = [
  {
    id: 'wq_wins',
    title: 'Weekly Dominator',
    description: 'Win 8 matches in any mode this week',
    stat: 'win',
    target: 8,
    coinReward: 200,
    xpReward: 250,
    rpBonus: 35,
  },
  {
    id: 'wq_supers',
    title: 'Shakti Storm',
    description: 'Unleash 10 SHAKTI Super Moves this week',
    stat: 'super',
    target: 10,
    coinReward: 150,
    xpReward: 200,
    rpBonus: 25,
  },
  {
    id: 'wq_hits',
    title: 'Relentless Striker',
    description: 'Land 120 total hits this week',
    stat: 'hit',
    target: 120,
    coinReward: 150,
    xpReward: 200,
    rpBonus: 20,
  },
  {
    id: 'wq_combos',
    title: 'Chain Master',
    description: 'Land 4 five-hit combos this week',
    stat: 'combo5',
    target: 4,
    coinReward: 180,
    xpReward: 220,
    rpBonus: 30,
  },
  {
    id: 'wq_specials',
    title: 'Trick Fighter',
    description: 'Land 15 sweeps, uppercuts, or air attacks',
    stat: 'special',
    target: 15,
    coinReward: 150,
    xpReward: 180,
    rpBonus: 20,
  },
];

export const WEEKLY_COMPLETION_CHEST_COINS = 350;
export const WEEKLY_COMPLETION_CHEST_XP = 300;
export const DAILY_RIVAL_BOUNTY_COINS = 150;
export const WEEKEND_SWEEP_BONUS_COINS = 40;

export const CLUB_WEEKLY_MILESTONES = [
  { id: 'cm_50', points: 50, coinReward: 100, label: 'Supporter' },
  { id: 'cm_120', points: 120, coinReward: 200, label: 'MVP' },
  { id: 'cm_250', points: 250, coinReward: 400, label: 'Club Legend' },
] as const;

export const MASTERY_MILESTONES = [
  { level: 3, coinReward: 100 },
  { level: 6, coinReward: 200 },
  { level: 10, coinReward: 400 },
  { level: 25, coinReward: 600 },
  { level: 50, coinReward: 1000 },
  { level: 75, coinReward: 1500 },
  { level: 100, coinReward: 2500 },
] as const;

function getMasteryRankLabel(level: number): string {
  if (level >= 100) return 'Mythic';
  if (level >= 90) return 'Legend';
  if (level >= 80) return 'Icon';
  if (level >= 70) return 'Master';
  if (level >= 60) return 'Ace';
  if (level >= 50) return 'Elite';
  if (level >= 40) return 'Pro';
  if (level >= 30) return 'Striker';
  if (level >= 20) return 'Grinder';
  if (level >= 10) return 'Fan';
  if (level >= 5) return 'Contender';
  return 'Novice';
}

export interface DailyRivalBounty {
  dateKey: string;
  fighterId: FighterId;
  coinReward: number;
}

export interface HappyHourStatus {
  active: boolean;
  label: string;
  countdownLabel: string;
  coinMultiplier: number;
  clubMultiplier: number;
}

export interface WeekendEventStatus {
  active: boolean;
  title: string;
  subtitle: string;
  rpMultiplier: number;
  sweepBonusCoins: number;
}

export interface EngagementSaveData {
  weekKey: string;
  weeklyCounts: Record<WeeklyStatKey, number>;
  weeklyClaimedIds: string[];
  weeklyChestClaimed: boolean;
  currentWinStreak: number;
  bestWinStreak: number;
  dailyBountyClaimedDate: string | null;
  fighterMasteryXp: Partial<Record<FighterId, number>>;
  masteryClaimedKeys: string[]; // e.g. "sourav_joshi:3"
  clubWeeklyPoints: number;
  clubWeeklyMilestonesClaimed: string[];
}

function emptyWeeklyCounts(): Record<WeeklyStatKey, number> {
  return { win: 0, super: 0, hit: 0, combo5: 0, special: 0 };
}

export function createDefaultEngagementSave(
  weekKey = getCurrentWeekKey()
): EngagementSaveData {
  return {
    weekKey,
    weeklyCounts: emptyWeeklyCounts(),
    weeklyClaimedIds: [],
    weeklyChestClaimed: false,
    currentWinStreak: 0,
    bestWinStreak: 0,
    dailyBountyClaimedDate: null,
    fighterMasteryXp: {},
    masteryClaimedKeys: [],
    clubWeeklyPoints: 0,
    clubWeeklyMilestonesClaimed: [],
  };
}

function getStorageKey(uid: string): string {
  return `creator_clash_engagement_v1_${uid || 'guest'}`;
}

export function loadEngagementSave(uid: string): EngagementSaveData {
  const weekNow = getCurrentWeekKey();
  if (typeof window === 'undefined') return createDefaultEngagementSave(weekNow);
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return createDefaultEngagementSave(weekNow);
    const p = JSON.parse(raw) as Partial<EngagementSaveData>;
    const sameWeek = p.weekKey === weekNow;
    return {
      weekKey: weekNow,
      weeklyCounts: sameWeek
        ? { ...emptyWeeklyCounts(), ...(p.weeklyCounts || {}) }
        : emptyWeeklyCounts(),
      weeklyClaimedIds:
        sameWeek && Array.isArray(p.weeklyClaimedIds) ? p.weeklyClaimedIds : [],
      weeklyChestClaimed: sameWeek ? Boolean(p.weeklyChestClaimed) : false,
      currentWinStreak:
        typeof p.currentWinStreak === 'number' && p.currentWinStreak >= 0
          ? Math.floor(p.currentWinStreak)
          : 0,
      bestWinStreak:
        typeof p.bestWinStreak === 'number' && p.bestWinStreak >= 0
          ? Math.floor(p.bestWinStreak)
          : 0,
      dailyBountyClaimedDate:
        typeof p.dailyBountyClaimedDate === 'string'
          ? p.dailyBountyClaimedDate
          : null,
      fighterMasteryXp:
        p.fighterMasteryXp && typeof p.fighterMasteryXp === 'object'
          ? p.fighterMasteryXp
          : {},
      masteryClaimedKeys: Array.isArray(p.masteryClaimedKeys)
        ? p.masteryClaimedKeys
        : [],
      clubWeeklyPoints:
        sameWeek && typeof p.clubWeeklyPoints === 'number' && p.clubWeeklyPoints >= 0
          ? Math.floor(p.clubWeeklyPoints)
          : 0,
      clubWeeklyMilestonesClaimed:
        sameWeek && Array.isArray(p.clubWeeklyMilestonesClaimed)
          ? p.clubWeeklyMilestonesClaimed
          : [],
    };
  } catch {
    return createDefaultEngagementSave(weekNow);
  }
}

export function saveEngagementSave(uid: string, data: EngagementSaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function recordWeeklyStat(
  prev: EngagementSaveData,
  stat: WeeklyStatKey,
  amount = 1
): EngagementSaveData {
  const weekNow = getCurrentWeekKey();
  const sameWeek = prev.weekKey === weekNow;
  const counts = sameWeek ? { ...prev.weeklyCounts } : emptyWeeklyCounts();
  counts[stat] = (counts[stat] || 0) + amount;
  return {
    ...prev,
    weekKey: weekNow,
    weeklyCounts: counts,
    weeklyClaimedIds: sameWeek ? prev.weeklyClaimedIds : [],
    weeklyChestClaimed: sameWeek ? prev.weeklyChestClaimed : false,
    clubWeeklyPoints: sameWeek ? prev.clubWeeklyPoints : 0,
    clubWeeklyMilestonesClaimed: sameWeek ? prev.clubWeeklyMilestonesClaimed : [],
  };
}

export function getWinStreakBonusCoins(streak: number): number {
  if (streak >= 7) return 90;
  if (streak >= 5) return 50;
  if (streak >= 3) return 25;
  return 0;
}

export function getDailyRivalBounty(date = new Date()): DailyRivalBounty {
  const dateKey = getTodayQuestDateKey();
  let hash = 0;
  const seed = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}-bounty`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const fighter = YOUTUBER_ROSTER[hash % YOUTUBER_ROSTER.length];
  return {
    dateKey,
    fighterId: fighter.id,
    coinReward: DAILY_RIVAL_BOUNTY_COINS,
  };
}

export function getHappyHourStatus(now = new Date()): HappyHourStatus {
  const hour = now.getHours();
  const active = hour >= 19 && hour < 21;
  if (active) {
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 21, 0, 0);
    const minsLeft = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 60000));
    const h = Math.floor(minsLeft / 60);
    const m = minsLeft % 60;
    return {
      active: true,
      label: '2x Coins & Club Pts LIVE',
      countdownLabel: h > 0 ? `${h}h ${m}m left` : `${m}m left`,
      coinMultiplier: 2,
      clubMultiplier: 2,
    };
  }
  const nextStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 19, 0, 0);
  if (now.getTime() >= nextStart.getTime()) {
    nextStart.setDate(nextStart.getDate() + 1);
  }
  const minsUntil = Math.max(1, Math.ceil((nextStart.getTime() - now.getTime()) / 60000));
  const h = Math.floor(minsUntil / 60);
  const m = minsUntil % 60;
  return {
    active: false,
    label: 'Happy Hour 7–9 PM',
    countdownLabel: h > 0 ? `Starts in ${h}h ${m}m` : `Starts in ${m}m`,
    coinMultiplier: 1,
    clubMultiplier: 1,
  };
}

export function getWeekendEventStatus(now = new Date()): WeekendEventStatus {
  const day = now.getDay();
  const isWeekend = day === 0 || day === 6;
  return {
    active: isWeekend,
    title: isWeekend ? 'Weekend Boost LIVE' : 'Weekend Boost (Sat–Sun)',
    subtitle: isWeekend
      ? '1.5x RP on wins & +40 Coins per 2-0 sweep!'
      : 'Come back Sat–Sun for 1.5x RP & sweep bonuses!',
    rpMultiplier: isWeekend ? 1.5 : 1,
    sweepBonusCoins: isWeekend ? WEEKEND_SWEEP_BONUS_COINS : 0,
  };
}

export function getMasteryLevelInfo(xpRaw = 0): {
  level: number;
  rankLabel: string;
  xpIntoLevel: number;
  xpForNext: number;
  pct: number;
  isMax: boolean;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xpRaw));
  const maxLevel = 100;
  let needed = 60;
  while (level < maxLevel && remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = 60 + (level - 1) * 20;
  }
  const isMax = level >= maxLevel;
  return {
    level,
    rankLabel: getMasteryRankLabel(level),
    xpIntoLevel: isMax ? needed : remaining,
    xpForNext: needed,
    pct: isMax ? 100 : Math.min(100, Math.round((remaining / Math.max(1, needed)) * 100)),
    isMax,
  };
}

export function getWeeklyClaimableCount(data: EngagementSaveData): number {
  const weekNow = getCurrentWeekKey();
  if (data.weekKey !== weekNow) return 0;
  const readyChallenges = WEEKLY_CHALLENGES.filter(
    (c) => !data.weeklyClaimedIds.includes(c.id) && (data.weeklyCounts[c.stat] || 0) >= c.target
  ).length;
  const allClaimed = WEEKLY_CHALLENGES.every((c) => data.weeklyClaimedIds.includes(c.id));
  const chestReady = allClaimed && !data.weeklyChestClaimed ? 1 : 0;
  return readyChallenges + chestReady;
}

export function getClubMilestoneClaimableCount(data: EngagementSaveData): number {
  const weekNow = getCurrentWeekKey();
  if (data.weekKey !== weekNow) return 0;
  return CLUB_WEEKLY_MILESTONES.filter(
    (m) => data.clubWeeklyPoints >= m.points && !data.clubWeeklyMilestonesClaimed.includes(m.id)
  ).length;
}
