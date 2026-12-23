import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  Flame,
  Lock,
  Sparkles,
  Swords,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  DailyFightMatchup,
  QuestDefinition,
  QuestSaveData,
  WEEKLY_DAILY_FIGHTS,
  getDailyFightForDate,
  getDailyQuestsForDate,
  getLevelInfo,
  getTodayQuestDateKey,
} from '../data/quests';
import { getFighterById } from '../data/presets';
import { useFighterPortraitUrl } from '../utils/facePortrait';
import { soundManager } from '../audio/soundEngine';

interface QuestsModalProps {
  questData: QuestSaveData;
  onStartDailyFight: (matchup: DailyFightMatchup) => void;
  onClaimDaily: (quest: QuestDefinition) => void;
  onClaimAchievement: (ach: QuestDefinition) => void;
  onClose: () => void;
}

function QuestIcon({ icon }: { icon: QuestDefinition['icon'] }) {
  const cls = 'h-4 w-4 shrink-0';
  switch (icon) {
    case 'sweep':
    case 'uppercut':
      return <ArrowDown className={cls} />;
    case 'air':
      return <ArrowUp className={cls} />;
    case 'super':
      return <Zap className={cls} />;
    case 'win':
      return <Trophy className={cls} />;
    case 'combo':
      return <Sparkles className={cls} />;
    default:
      return <Flame className={cls} />;
  }
}

export function QuestsModal({
  questData,
  onStartDailyFight,
  onClaimDaily,
  onClaimAchievement,
  onClose,
}: QuestsModalProps) {
  const [tab, setTab] = useState<'daily' | 'achievements'>('daily');
  const today = getTodayQuestDateKey();
  const todayFight = getDailyFightForDate();
  const todayP1 = getFighterById(todayFight.p1Id);
  const todayP2 = getFighterById(todayFight.p2Id);
  const todayP1Img = useFighterPortraitUrl(todayP1);
  const todayP2Img = useFighterPortraitUrl(todayP2);
  const dailyFightDone = questData.dailyFightCompletedDate === today;
  const dailyQuests = getDailyQuestsForDate(today);
  const levelInfo = getLevelInfo(questData.totalXp);

  const dailyReadyCount =
    questData.dateKey === today
      ? dailyQuests.filter(
          (q) =>
            !questData.dailyClaimedIds.includes(q.id) &&
            (questData.dailyCounts[q.stat] || 0) >= q.target
        ).length
      : 0;
  const achReadyCount = ACHIEVEMENTS.filter(
    (a) =>
      !questData.achievementClaimedIds.includes(a.id) &&
      (questData.lifetimeCounts[a.stat] || 0) >= a.target
  ).length;

  const renderCard = (
    item: QuestDefinition,
    currentVal: number,
    claimed: boolean,
    onClaim: () => void
  ) => {
    const progress = Math.min(item.target, currentVal);
    const pct = Math.min(100, Math.round((progress / Math.max(1, item.target)) * 100));
    const canClaim = !claimed && progress >= item.target;

    return (
      <div
        key={item.id}
        className={`rounded-xl border p-3 transition ${
          claimed
            ? 'border-emerald-500/30 bg-emerald-950/20 opacity-80'
            : canClaim
              ? 'border-amber-400/80 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 shadow-[0_0_16px_rgba(245,158,11,0.2)]'
              : 'border-white/10 bg-white/[0.04]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                claimed
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : canClaim
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-300'
                    : 'border-white/15 bg-black/40 text-amber-200'
              }`}
            >
              <QuestIcon icon={item.icon} />
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-extrabold text-white leading-tight truncate">
                {item.title}
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">{item.description}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] font-bold">
                <span className="rounded bg-amber-500/15 border border-amber-400/35 px-1.5 py-0.5 text-amber-300">
                  +{item.xpReward} XP
                </span>
                {item.rpBonus ? (
                  <span className="rounded bg-sky-500/15 border border-sky-400/35 px-1.5 py-0.5 text-sky-300">
                    +{item.rpBonus} RP
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {claimed ? (
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Claimed
              </span>
            ) : canClaim ? (
              <button
                type="button"
                onClick={() => {
                  soundManager.playUnlockFanfare('gold');
                  onClaim();
                }}
                className="rounded-lg bg-gradient-to-b from-amber-300 to-amber-500 px-3 py-1.5 text-xs font-black uppercase text-slate-950 shadow-lg hover:from-amber-200 hover:to-amber-400 cursor-pointer"
              >
                Claim
              </button>
            ) : (
              <span className="font-mono-tabular text-xs font-bold text-slate-300">
                {progress}/{item.target}
              </span>
            )}
          </div>
        </div>

        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-black/50 border border-white/10">
          <div
            className={`h-full transition-all duration-300 ${
              claimed
                ? 'bg-emerald-400'
                : canClaim
                  ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400'
                  : 'bg-sky-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Daily Quests and Achievements"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain touch-pan-y bg-black/80"
    >
      <div className="flex min-h-full items-start justify-center p-2.5 sm:items-center sm:p-4">
        <div className="relative my-2 w-full max-w-2xl rounded-2xl border-2 border-amber-400/55 bg-gradient-to-b from-[#1e140c] via-[#130e09] to-[#0d0a07] p-4 sm:p-5 shadow-2xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display italic text-2xl font-black uppercase tracking-wide text-amber-300 leading-none">
                Quests &amp; Achievements
              </h2>
              <div className="mt-1 text-xs text-slate-300">
                Complete combat milestones to earn bonus XP &amp; RP rewards.
              </div>
            </div>
            <button
              type="button"
              aria-label="Close Quests"
              onClick={() => {
                soundManager.playUiSelect();
                onClose();
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-400/45 bg-[#241910] text-amber-100 hover:bg-[#332316] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Player Level & XP Bar */}
          <div className="mt-3 rounded-xl border border-amber-400/35 bg-black/45 p-3">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
              <span className="flex items-center gap-1.5 text-amber-300">
                <Award className="h-4 w-4" />
                LEVEL {levelInfo.level}
              </span>
              <span className="font-mono-tabular text-slate-200">
                {levelInfo.xpIntoLevel} / {levelInfo.xpForNextLevel} XP · Total {questData.totalXp} XP
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-900 border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-500 transition-all duration-300"
                style={{ width: `${levelInfo.pct}%` }}
              />
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                setTab('daily');
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-black uppercase tracking-wider cursor-pointer ${
                tab === 'daily'
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <span>Daily Quests</span>
              {dailyReadyCount > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] text-white">
                  {dailyReadyCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                setTab('achievements');
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-black uppercase tracking-wider cursor-pointer ${
                tab === 'achievements'
                  ? 'bg-sky-500 text-slate-950'
                  : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <span>Achievements</span>
              {achReadyCount > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] text-white">
                  {achReadyCount}
                </span>
              )}
            </button>
          </div>

          {/* Content */}
          <div className="mt-3.5 space-y-2.5">
            {tab === 'daily' ? (
              <>
                {/* Featured Locked Daily Fight Card */}
                <div className="rounded-xl border-2 border-rose-500/65 bg-gradient-to-br from-[#2b0f16] via-[#1c0f15] to-[#120b0d] p-3.5 shadow-[0_0_24px_rgba(244,63,94,0.22)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-rose-300">
                      <Swords className="h-3.5 w-3.5" />
                      <span>{todayFight.dayName} Clash · Locked Fight</span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/50 bg-rose-500/20 px-2 py-0.5 text-[10px] font-black uppercase text-rose-200">
                      <Lock className="h-2.5 w-2.5" />
                      Impossible CPU
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    {/* P1 */}
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <img
                        src={todayP1Img}
                        alt={todayFight.p1DisplayLabel}
                        className="h-12 w-12 shrink-0 rounded-full border-2 border-amber-400 object-cover object-top bg-black/50"
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase text-amber-300">You (Locked)</div>
                        <div className="font-display text-sm font-black text-white leading-tight truncate">
                          {todayFight.p1DisplayLabel}
                        </div>
                      </div>
                    </div>

                    <div className="font-display shrink-0 px-1 text-lg font-black italic text-rose-400">
                      VS
                    </div>

                    {/* P2 */}
                    <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase text-rose-300">Boss CPU</div>
                        <div className="font-display text-sm font-black text-white leading-tight truncate">
                          {todayFight.p2DisplayLabel}
                        </div>
                      </div>
                      <img
                        src={todayP2Img}
                        alt={todayFight.p2DisplayLabel}
                        className="h-12 w-12 shrink-0 rounded-full border-2 border-rose-500 object-cover object-top bg-black/50"
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="rounded bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-amber-300">
                        +{todayFight.xpReward} XP
                      </span>
                      <span className="rounded bg-sky-500/20 border border-sky-400/40 px-1.5 py-0.5 text-sky-300">
                        +{todayFight.rpBonus} RP
                      </span>
                      {dailyFightDone && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Won Today
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.unlock();
                        soundManager.playUiSelect();
                        onStartDailyFight(todayFight);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-rose-500 to-red-700 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-white shadow-lg hover:brightness-110 cursor-pointer"
                    >
                      <Swords className="h-3.5 w-3.5" />
                      {dailyFightDone ? 'Replay Fight' : 'Fight Now'}
                    </button>
                  </div>

                  {/* Compact Weekly Schedule */}
                  <div className="mt-3 border-t border-white/10 pt-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Weekly Locked Matchups (Characters Cannot Be Changed)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                      {[1, 2, 3, 4, 5, 6, 0].map((dIdx) => {
                        const m = WEEKLY_DAILY_FIGHTS.find((w) => w.dayIndex === dIdx)!;
                        const isToday = m.dayIndex === todayFight.dayIndex;
                        return (
                          <div
                            key={m.dayIndex}
                            className={`flex items-center justify-between gap-2 rounded-md px-2 py-1 text-[10px] ${
                              isToday
                                ? 'bg-rose-500/25 border border-rose-400/60 text-white font-bold'
                                : 'bg-black/35 border border-white/5 text-slate-300'
                            }`}
                          >
                            <span className="uppercase text-amber-300/90 font-extrabold shrink-0">
                              {m.dayName.slice(0, 3)}
                            </span>
                            <span className="truncate text-right">
                              {m.p1DisplayLabel} vs {m.p2DisplayLabel}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-semibold text-amber-200/80 pt-1">
                  Resets daily · Today: {today}
                </div>
                {dailyQuests.map((q) => {
                  const val = questData.dateKey === today ? questData.dailyCounts[q.stat] || 0 : 0;
                  const claimed =
                    questData.dateKey === today && questData.dailyClaimedIds.includes(q.id);
                  return renderCard(q, val, claimed, () => onClaimDaily(q));
                })}
              </>
            ) : (
              ACHIEVEMENTS.map((a) => {
                const val = questData.lifetimeCounts[a.stat] || 0;
                const claimed = questData.achievementClaimedIds.includes(a.id);
                return renderCard(a, val, claimed, () => onClaimAchievement(a));
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
