import { Check, Lock, Play, Trophy, X } from 'lucide-react';
import { MISSIONS } from '../data/presets';
import { MissionId, ProgressionState } from '../types/game';
import { soundManager } from '../audio/soundEngine';

export type RewardToggleKey =
  | 'useSilverTrail'
  | 'useGoldenSparks'
  | 'diamondSkinsEnabled'
  | 'useRubySparks'
  | 'redDiamondSkinsEnabled'
  | 'useTigersEyeTrail'
  | 'useEmeraldAura';

interface MissionsModalProps {
  progression: ProgressionState;
  onStartMission: (missionId: MissionId) => void;
  onToggleReward: (key: RewardToggleKey) => void;
  onClose: () => void;
}

export function MissionsModal({
  progression,
  onStartMission,
  onToggleReward,
  onClose,
}: MissionsModalProps) {
  const isCompleted = (id: MissionId) => {
    switch (id) {
      case 'silver':
        return progression.unlockedSilver;
      case 'gold':
        return progression.unlockedGold;
      case 'diamond':
        return progression.unlockedDiamond;
      case 'ruby':
        return progression.unlockedRuby;
      case 'red_diamond':
        return progression.unlockedRedDiamond;
      case 'tigers_eye':
        return progression.unlockedTigersEye;
      case 'emerald_crown':
        return progression.unlockedEmeraldCrown;
    }
  };

  const isUnlocked = (idx: number) => idx === 0 || isCompleted(MISSIONS[idx - 1].id);

  const rewards: {
    key: RewardToggleKey;
    label: string;
    unlocked: boolean;
    active: boolean;
    activeClass: string;
  }[] = [
    {
      key: 'useSilverTrail',
      label: 'Silver Trail',
      unlocked: progression.unlockedSilver,
      active: progression.useSilverTrail,
      activeClass: 'border-slate-300 bg-slate-300/15 text-slate-100',
    },
    {
      key: 'useGoldenSparks',
      label: 'Golden Sparks',
      unlocked: progression.unlockedGold,
      active: progression.useGoldenSparks,
      activeClass: 'border-amber-500 bg-amber-500/15 text-amber-300',
    },
    {
      key: 'diamondSkinsEnabled',
      label: 'Diamond Skins',
      unlocked: progression.unlockedDiamond,
      active: progression.diamondSkinsEnabled,
      activeClass: 'border-sky-400 bg-sky-500/15 text-sky-300',
    },
    {
      key: 'useRubySparks',
      label: 'Ruby Sparks',
      unlocked: progression.unlockedRuby,
      active: progression.useRubySparks,
      activeClass: 'border-rose-500 bg-rose-500/15 text-rose-300',
    },
    {
      key: 'redDiamondSkinsEnabled',
      label: 'Red Diamond Skins',
      unlocked: progression.unlockedRedDiamond,
      active: progression.redDiamondSkinsEnabled,
      activeClass: 'border-red-400 bg-red-500/20 text-red-200',
    },
    {
      key: 'useTigersEyeTrail',
      label: "Tiger's Eye Trail",
      unlocked: progression.unlockedTigersEye,
      active: progression.useTigersEyeTrail,
      activeClass: 'border-amber-600 bg-amber-600/20 text-amber-200',
    },
    {
      key: 'useEmeraldAura',
      label: 'Emerald Aura & Skin',
      unlocked: progression.unlockedEmeraldCrown,
      active: progression.useEmeraldAura,
      activeClass: 'border-emerald-400 bg-emerald-500/15 text-emerald-300',
    },
  ];

  const activeMissionIds = new Set(MISSIONS.map((m) => m.id));
  const rewardMissionMap: Record<RewardToggleKey, MissionId> = {
    useSilverTrail: 'silver',
    useGoldenSparks: 'gold',
    diamondSkinsEnabled: 'diamond',
    useRubySparks: 'ruby',
    redDiamondSkinsEnabled: 'red_diamond',
    useTigersEyeTrail: 'tigers_eye',
    useEmeraldAura: 'emerald_crown',
  };
  const visibleRewards = rewards.filter((r) => activeMissionIds.has(rewardMissionMap[r.key]));

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain touch-pan-y bg-black/80">
      <div className="flex min-h-full items-start justify-center p-3 sm:items-center sm:p-4">
      <div className="my-2 w-full max-w-3xl rounded-xl border border-white/15 bg-[#0d111a] p-4 sm:p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold text-white">Play Button Missions</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-300">
          Start with the Silver Play Button mission! Earn each Play Button in order to unlock the next tier (Silver → Gold → Diamond → Ruby).
        </p>

        <div className="mt-4 space-y-3">
          {MISSIONS.map((m, idx) => {
            const done = isCompleted(m.id);
            const unlocked = isUnlocked(idx);
            const prevTierName = idx > 0 ? MISSIONS[idx - 1].tierName : '';
            const accent = m.accentColor || '#f59e0b';
            return (
              <div
                key={m.id}
                className={`flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center transition ${
                  unlocked ? 'bg-white/[0.04]' : 'bg-white/[0.015] opacity-65'
                }`}
                style={{
                  borderColor: done
                    ? `${accent}88`
                    : unlocked
                      ? 'rgba(255,255,255,0.14)'
                      : 'rgba(255,255,255,0.07)',
                }}
              >
                <div className="flex-1">
                  <div
                    className="flex flex-wrap items-center gap-2 text-xs font-semibold"
                    style={{ color: unlocked ? accent : '#94a3b8' }}
                  >
                    <span>Mission {String(idx + 1).padStart(2, '0')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{m.subsLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{m.difficulty} Difficulty</span>
                    {m.hasBoss && m.bossHpMultiplier && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className={unlocked ? 'text-rose-300' : 'text-slate-400'}>
                          Boss {m.bossHpMultiplier}x HP
                        </span>
                      </>
                    )}
                    {done && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Check className="h-3.5 w-3.5" /> Earned
                        </span>
                      </>
                    )}
                    {!unlocked && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-amber-300/80">
                          <Lock className="h-3 w-3" /> Earn {prevTierName} to unlock
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display mt-1 text-lg font-bold text-white">
                    {m.tierName}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">{m.description}</p>
                  <div className={`mt-1.5 text-xs font-medium ${unlocked ? 'text-sky-300' : 'text-slate-400'}`}>
                    Reward: {m.rewardLabel}
                  </div>
                </div>

                {unlocked ? (
                  <button
                    type="button"
                    onMouseEnter={() => soundManager.playUiHover()}
                    onClick={() => {
                      soundManager.playUiSelect();
                      onStartMission(m.id);
                    }}
                    className="flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {done ? 'Replay Mission' : 'Start Mission'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-400 whitespace-nowrap shrink-0 cursor-not-allowed"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Locked
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Reward Toggles */}
        <div className="mt-5 border-t border-white/10 pt-4">
          <div className="mb-2 text-xs font-semibold text-slate-300">Unlocked Cosmetics</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4">
            {visibleRewards.map((r) => (
              <button
                key={r.key}
                type="button"
                disabled={!r.unlocked}
                onClick={() => {
                  soundManager.playUiSelect();
                  onToggleReward(r.key);
                }}
                className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                  !r.unlocked
                    ? 'border-white/5 bg-white/[0.02] text-slate-500 cursor-not-allowed'
                    : r.active
                      ? `${r.activeClass} cursor-pointer`
                      : 'border-white/15 bg-white/5 text-slate-300 cursor-pointer'
                }`}
              >
                {r.label}: {r.unlocked ? (r.active ? 'Active' : 'Off') : 'Locked'}
              </button>
            ))}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
