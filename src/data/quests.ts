import { ArenaId, FighterId } from '../types/game';

export type QuestStatKey =
  | 'punch'
  | 'kick'
  | 'sweep'
  | 'uppercut'
  | 'air_attack'
  | 'super'
  | 'hit'
  | 'combo5'
  | 'win';

export interface DailyFightMatchup {
  dayIndex: number; // 0 = Sun, 1 = Mon ... 6 = Sat
  dayName: string;
  title: string;
  p1Id: FighterId;
  p2Id: FighterId;
  p1DisplayLabel: string;
  p2DisplayLabel: string;
  arenaId: ArenaId;
  xpReward: number;
  rpBonus: number;
}

export const WEEKLY_DAILY_FIGHTS: DailyFightMatchup[] = [
  {
    dayIndex: 0,
    dayName: 'Sunday',
    title: 'Sunday Debate Clash',
    p1Id: 'carryminati',
    p2Id: 'dhruv_explainer',
    p1DisplayLabel: 'CarryMinati',
    p2DisplayLabel: 'Dhruv Rathee',
    arenaId: 'mumbai_rooftop',
    xpReward: 220,
    rpBonus: 35,
  },
  {
    dayIndex: 1,
    dayName: 'Monday',
    title: 'Monday Rival Showdown',
    p1Id: 'sourav_joshi',
    p2Id: 'triggered_insaan',
    p1DisplayLabel: 'Sourav Joshi',
    p2DisplayLabel: 'Triggered Insaan',
    arenaId: 'creator_studio',
    xpReward: 200,
    rpBonus: 30,
  },
  {
    dayIndex: 2,
    dayName: 'Tuesday',
    title: 'Tuesday Gaming Titans',
    p1Id: 'techno_gamerz',
    p2Id: 'total_gaming',
    p1DisplayLabel: 'Techno Gamerz',
    p2DisplayLabel: 'Total Gaming',
    arenaId: 'mumbai_rooftop',
    xpReward: 200,
    rpBonus: 30,
  },
  {
    dayIndex: 3,
    dayName: 'Wednesday',
    title: 'Wednesday Squad Showdown',
    p1Id: 'gamerfleet',
    p2Id: 'scout_sniper',
    p1DisplayLabel: 'GamerFleet',
    p2DisplayLabel: 'Scout',
    arenaId: 'creator_studio',
    xpReward: 200,
    rpBonus: 30,
  },
  {
    dayIndex: 4,
    dayName: 'Thursday',
    title: 'Thursday Comedy Chaos',
    p1Id: 'mythpat',
    p2Id: 'ashish_sketch',
    p1DisplayLabel: 'Mythpat',
    p2DisplayLabel: 'Ashish Chanchlani',
    arenaId: 'mumbai_rooftop',
    xpReward: 200,
    rpBonus: 30,
  },
  {
    dayIndex: 5,
    dayName: 'Friday',
    title: 'Friday Roast & Chess',
    p1Id: 'samay_chess',
    p2Id: 'carryminati',
    p1DisplayLabel: 'Samay Raina',
    p2DisplayLabel: 'CarryMinati',
    arenaId: 'creator_studio',
    xpReward: 220,
    rpBonus: 35,
  },
  {
    dayIndex: 6,
    dayName: 'Saturday',
    title: 'Saturday Main Event',
    p1Id: 'total_gaming',
    p2Id: 'sourav_joshi',
    p1DisplayLabel: 'Total Gaming',
    p2DisplayLabel: 'Sourav Joshi',
    arenaId: 'mumbai_rooftop',
    xpReward: 240,
    rpBonus: 40,
  },
];

export function getDailyFightForDate(date = new Date()): DailyFightMatchup {
  const day = date.getDay();
  return WEEKLY_DAILY_FIGHTS.find((f) => f.dayIndex === day) || WEEKLY_DAILY_FIGHTS[1];
}

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  stat: QuestStatKey;
  target: number;
  xpReward: number;
  rpBonus?: number;
  icon: 'punch' | 'kick' | 'sweep' | 'uppercut' | 'air' | 'super' | 'win' | 'combo' | 'hit';
}

export interface QuestSaveData {
  dateKey: string;
  totalXp: number;
  dailyCounts: Record<QuestStatKey, number>;
  dailyClaimedIds: string[];
  dailyFightCompletedDate?: string | null;
  lifetimeCounts: Record<QuestStatKey, number>;
  achievementClaimedIds: string[];
}

export const DAILY_QUEST_POOL: QuestDefinition[] = [
  {
    id: 'dq_punches',
    title: 'Warm-Up Brawler',
    description: 'Land 12 punches on your opponent',
    stat: 'punch',
    target: 12,
    xpReward: 80,
    rpBonus: 10,
    icon: 'punch',
  },
  {
    id: 'dq_sweeps',
    title: 'Sweep Specialist',
    description: 'Trip opponents with 3 Down + Kick sweeps',
    stat: 'sweep',
    target: 3,
    xpReward: 100,
    rpBonus: 12,
    icon: 'sweep',
  },
  {
    id: 'dq_uppercuts',
    title: 'Rising Threat',
    description: 'Land 3 Down + Punch uppercuts',
    stat: 'uppercut',
    target: 3,
    xpReward: 110,
    rpBonus: 12,
    icon: 'uppercut',
  },
  {
    id: 'dq_air',
    title: 'Sky Striker',
    description: 'Land 3 Up + Punch/Kick flying attacks',
    stat: 'air_attack',
    target: 3,
    xpReward: 110,
    rpBonus: 14,
    icon: 'air',
  },
  {
    id: 'dq_supers',
    title: 'Shakti Unleashed',
    description: 'Trigger 2 SHAKTI Super Moves',
    stat: 'super',
    target: 2,
    xpReward: 120,
    rpBonus: 15,
    icon: 'super',
  },
  {
    id: 'dq_wins',
    title: 'Daily Champion',
    description: 'Win 2 matches in any arena mode',
    stat: 'win',
    target: 2,
    xpReward: 150,
    rpBonus: 20,
    icon: 'win',
  },
];

export const ACHIEVEMENTS: QuestDefinition[] = [
  {
    id: 'ach_first_win',
    title: 'First Blood',
    description: 'Win your first clash',
    stat: 'win',
    target: 1,
    xpReward: 100,
    rpBonus: 15,
    icon: 'win',
  },
  {
    id: 'ach_combo5',
    title: 'Combo Artist',
    description: 'Chain a 5-hit combo in a match',
    stat: 'combo5',
    target: 1,
    xpReward: 140,
    rpBonus: 18,
    icon: 'combo',
  },
  {
    id: 'ach_sweeps',
    title: 'Sweep Master',
    description: 'Land 15 low floor sweeps total',
    stat: 'sweep',
    target: 15,
    xpReward: 180,
    rpBonus: 22,
    icon: 'sweep',
  },
  {
    id: 'ach_uppercuts',
    title: 'Uppercut Ace',
    description: 'Land 15 rising uppercuts total',
    stat: 'uppercut',
    target: 15,
    xpReward: 180,
    rpBonus: 22,
    icon: 'uppercut',
  },
  {
    id: 'ach_air',
    title: 'Airborne Legend',
    description: 'Land 15 flying kicks or diving punches',
    stat: 'air_attack',
    target: 15,
    xpReward: 200,
    rpBonus: 25,
    icon: 'air',
  },
  {
    id: 'ach_supers',
    title: 'Shakti Overload',
    description: 'Activate 10 SHAKTI Super Moves total',
    stat: 'super',
    target: 10,
    xpReward: 220,
    rpBonus: 25,
    icon: 'super',
  },
  {
    id: 'ach_hits100',
    title: 'Century Striker',
    description: 'Land 100 total hits across matches',
    stat: 'hit',
    target: 100,
    xpReward: 250,
    rpBonus: 30,
    icon: 'hit',
  },
  {
    id: 'ach_wins10',
    title: 'Unstoppable Force',
    description: 'Win 10 matches total',
    stat: 'win',
    target: 10,
    xpReward: 320,
    rpBonus: 40,
    icon: 'win',
  },
];

function emptyCounts(): Record<QuestStatKey, number> {
  return {
    punch: 0,
    kick: 0,
    sweep: 0,
    uppercut: 0,
    air_attack: 0,
    super: 0,
    hit: 0,
    combo5: 0,
    win: 0,
  };
}

export function getTodayQuestDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyQuestsForDate(dateKey: string): QuestDefinition[] {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  // Always keep Daily Champion (win) + 3 rotating strike/special quests
  const nonWin = DAILY_QUEST_POOL.filter((q) => q.id !== 'dq_wins');
  const winQuest = DAILY_QUEST_POOL.find((q) => q.id === 'dq_wins')!;
  const chosen: QuestDefinition[] = [];
  for (let i = 0; i < nonWin.length && chosen.length < 3; i++) {
    chosen.push(nonWin[(hash + i) % nonWin.length]);
  }
  chosen.push(winQuest);
  return chosen;
}

export function createDefaultQuestSave(dateKey = getTodayQuestDateKey()): QuestSaveData {
  return {
    dateKey,
    totalXp: 0,
    dailyCounts: emptyCounts(),
    dailyClaimedIds: [],
    dailyFightCompletedDate: null,
    lifetimeCounts: emptyCounts(),
    achievementClaimedIds: [],
  };
}

function getStorageKey(uid: string): string {
  return `creator_clash_quests_v1_${uid || 'guest'}`;
}

export function loadQuestSave(uid: string): QuestSaveData {
  const today = getTodayQuestDateKey();
  if (typeof window === 'undefined') return createDefaultQuestSave(today);
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return createDefaultQuestSave(today);
    const parsed = JSON.parse(raw) as Partial<QuestSaveData>;
    const base = createDefaultQuestSave(today);
    const lifetime = { ...emptyCounts(), ...(parsed.lifetimeCounts || {}) };
    const sameDay = parsed.dateKey === today;
    return {
      dateKey: today,
      totalXp: typeof parsed.totalXp === 'number' && parsed.totalXp >= 0 ? parsed.totalXp : 0,
      dailyCounts: sameDay ? { ...emptyCounts(), ...(parsed.dailyCounts || {}) } : emptyCounts(),
      dailyClaimedIds: sameDay && Array.isArray(parsed.dailyClaimedIds) ? parsed.dailyClaimedIds : [],
      dailyFightCompletedDate:
        typeof parsed.dailyFightCompletedDate === 'string'
          ? parsed.dailyFightCompletedDate
          : null,
      lifetimeCounts: lifetime,
      achievementClaimedIds: Array.isArray(parsed.achievementClaimedIds)
        ? parsed.achievementClaimedIds
        : base.achievementClaimedIds,
    };
  } catch {
    return createDefaultQuestSave(today);
  }
}

export function saveQuestSave(uid: string, data: QuestSaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export function recordQuestStat(
  prev: QuestSaveData,
  stat: QuestStatKey,
  amount = 1
): QuestSaveData {
  const today = getTodayQuestDateKey();
  const sameDay = prev.dateKey === today;
  const dailyCounts = sameDay ? { ...prev.dailyCounts } : emptyCounts();
  const dailyClaimedIds = sameDay ? [...prev.dailyClaimedIds] : [];
  const lifetimeCounts = { ...prev.lifetimeCounts };

  dailyCounts[stat] = (dailyCounts[stat] || 0) + amount;
  lifetimeCounts[stat] = (lifetimeCounts[stat] || 0) + amount;

  return {
    ...prev,
    dateKey: today,
    dailyCounts,
    dailyClaimedIds,
    lifetimeCounts,
  };
}

export function getLevelInfo(totalXp: number): {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  pct: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let needed = 150;
  while (remaining >= needed && level < 99) {
    remaining -= needed;
    level += 1;
    needed = 150 + (level - 1) * 50;
  }
  return {
    level,
    xpIntoLevel: remaining,
    xpForNextLevel: needed,
    pct: Math.min(100, Math.round((remaining / Math.max(1, needed)) * 100)),
  };
}

export function getClaimableRewardCount(data: QuestSaveData): number {
  const today = getTodayQuestDateKey();
  const dailies = getDailyQuestsForDate(today);
  const dailyReady =
    data.dateKey === today
      ? dailies.filter(
          (q) =>
            !data.dailyClaimedIds.includes(q.id) &&
            (data.dailyCounts[q.stat] || 0) >= q.target
        ).length
      : 0;
  const achReady = ACHIEVEMENTS.filter(
    (a) =>
      !data.achievementClaimedIds.includes(a.id) &&
      (data.lifetimeCounts[a.stat] || 0) >= a.target
  ).length;
  return dailyReady + achReady;
}
