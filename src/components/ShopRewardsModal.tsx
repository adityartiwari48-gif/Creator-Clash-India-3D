import { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Flame,
  Gift,
  Lock,
  Skull,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  BossEventDef,
  MetaSaveData,
  SHOP_TITLES,
  SPIN_WHEEL_SLICES,
  STREAK_REWARDS,
  VictoryTauntId,
  WheelSliceDef,
  canClaimDailyStreak,
  canSpinDailyWheel,
  getCurrentBossEvent,
  getNextStreakDay,
} from '../data/features';
import { HIT_EFFECTS } from '../data/shopEffects';
import { getFighterById } from '../data/presets';
import { useFighterPortraitUrl } from '../utils/facePortrait';
import { soundManager } from '../audio/soundEngine';

export type HubTab = 'shop' | 'daily' | 'boss';

interface ShopRewardsModalProps {
  initialTab?: HubTab;
  meta: MetaSaveData;
  infiniteCoins?: boolean;
  equippedTitle?: string | null;
  ownedHitEffectIds?: string[];
  equippedHitEffectId?: string;
  onBuyHitEffect?: (effectId: string, price: number) => void;
  onEquipHitEffect?: (effectId: string) => void;
  onBuyTaunt: (tauntId: VictoryTauntId) => void;
  onEquipTaunt: (tauntId: VictoryTauntId) => void;
  onBuyTitle: (titleId: string, titleName: string, price: number) => void;
  onEquipTitle: (titleName: string) => void;
  onClaimDailyStreak: () => void;
  onCompleteDailySpin: (slice: WheelSliceDef) => void;
  onStartBossEvent: (boss: BossEventDef) => void;
  onClose: () => void;
}

export function ShopRewardsModal({
  initialTab = 'shop',
  meta,
  infiniteCoins = false,
  equippedTitle,
  ownedHitEffectIds = ['default'],
  equippedHitEffectId = 'default',
  onBuyHitEffect,
  onEquipHitEffect,
  onBuyTitle,
  onEquipTitle,
  onClaimDailyStreak,
  onCompleteDailySpin,
  onStartBossEvent,
  onClose,
}: ShopRewardsModalProps) {
  const [tab, setTab] = useState<HubTab>(initialTab);
  const [spinning, setSpinning] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [spinResultMsg, setSpinResultMsg] = useState<string | null>(null);

  const streakReady = canClaimDailyStreak(meta);
  const spinReady = canSpinDailyWheel(meta);
  const nextStreakDay = getNextStreakDay(meta);
  const boss = useMemo(() => getCurrentBossEvent(), []);
  const bossFighter = getFighterById(boss.bossId);
  const bossPortraitUrl = useFighterPortraitUrl(bossFighter);
  const bossDefeatedThisWeek = meta.lastBossWinWeek === boss.weekKey;

  const wheelGradient = useMemo(() => {
    const sliceDeg = 360 / SPIN_WHEEL_SLICES.length;
    return `conic-gradient(${SPIN_WHEEL_SLICES.map(
      (s, i) => `${s.color} ${i * sliceDeg}deg ${(i + 1) * sliceDeg}deg`
    ).join(', ')})`;
  }, []);

  const handleSpin = () => {
    if (spinning || !spinReady) return;
    soundManager.unlock();
    soundManager.playUiSelect();
    setSpinResultMsg(null);
    setSpinning(true);

    const winIndex = Math.floor(Math.random() * SPIN_WHEEL_SLICES.length);
    const sliceDeg = 360 / SPIN_WHEEL_SLICES.length;
    const centerDeg = winIndex * sliceDeg + sliceDeg / 2;
    const targetMod = (360 - centerDeg) % 360;
    const nextAngle = wheelAngle + 360 * 5 + ((targetMod - (wheelAngle % 360) + 360) % 360);
    setWheelAngle(nextAngle);

    const winner = SPIN_WHEEL_SLICES[winIndex];
    window.setTimeout(() => {
      setSpinning(false);
      onCompleteDailySpin(winner);
      if (winner.tauntId && meta.ownedTaunts.includes(winner.tauntId)) {
        setSpinResultMsg(`You already own ${winner.label}! Awarded +${winner.fallbackCoins ?? 200} Coins!`);
      } else {
        setSpinResultMsg(`Won: ${winner.label}!`);
      }
      soundManager.playUiSelect();
    }, 3100);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Coins, Shop, Daily Rewards and Boss Event"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain touch-pan-y bg-black/80"
    >
      <div className="flex min-h-full items-start justify-center p-2.5 sm:items-center sm:p-4">
        <div className="relative my-2 w-full max-w-3xl rounded-3xl border-2 border-amber-400/65 bg-gradient-to-b from-[#1b140d] via-[#120e17] to-[#0b0d14] p-4 sm:p-5 shadow-[0_28px_72px_rgba(0,0,0,0.88)]">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display italic text-2xl sm:text-3xl font-black uppercase tracking-wide text-amber-300 leading-none">
                {tab === 'shop'
                  ? 'COINS & SHOP'
                  : tab === 'daily'
                    ? 'DAILY STREAK & SPIN'
                    : 'WEEKLY BOSS EVENT'}
              </h2>
              <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-0.5 text-xs font-black text-amber-200">
                <Coins className="h-3.5 w-3.5 text-amber-400" />
                <span>{infiniteCoins ? '∞ Coins' : `${meta.coins.toLocaleString()} Coins`}</span>
                <span className="text-[10px] font-semibold text-amber-100/75">· Earned in-game</span>
              </div>
            </div>

            <button
              type="button"
              aria-label="Close Hub"
              onClick={() => {
                soundManager.playUiSelect();
                onClose();
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-400/50 bg-[#241910] text-amber-100 hover:bg-[#332316] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="mt-3.5 flex flex-wrap gap-2">
            {(
              [
                ['shop', 'SHOP', false],
                ['daily', 'DAILY SPIN & STREAK', streakReady || spinReady],
                ['boss', 'BOSS EVENT', !bossDefeatedThisWeek],
              ] as const
            ).map(([key, label, dot]) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    soundManager.playUiSelect();
                    setTab(key);
                  }}
                  className={`font-display relative flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs sm:text-sm font-black uppercase tracking-wider transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 text-slate-950 border border-amber-200/80'
                      : 'border border-white/15 bg-black/45 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {key === 'shop' && <Coins className="h-3.5 w-3.5" />}
                  {key === 'daily' && <Gift className="h-3.5 w-3.5" />}
                  {key === 'boss' && <Skull className="h-3.5 w-3.5" />}
                  <span>{label}</span>
                  {dot && !active && (
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: COINS & SHOP */}
          {tab === 'shop' && (
            <div className="mt-4 space-y-5">
              {/* Hit Spark & Punch Effects */}
              <section>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-amber-200">
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                    <span>Hit Spark &amp; Punch Effects</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    Shows on every punch &amp; kick
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {HIT_EFFECTS.map((item) => {
                    const owned = item.id === 'default' || ownedHitEffectIds.includes(item.id);
                    const equipped = equippedHitEffectId === item.id;
                    const canAfford = meta.coins >= item.priceCoins;
                    const swatchBg = `linear-gradient(135deg, ${item.colors.join(', ')})`;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 ${
                          equipped
                            ? 'border-emerald-400/55 bg-emerald-950/25'
                            : 'border-white/12 bg-black/35'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="h-10 w-10 shrink-0 rounded-full border border-white/30 shadow-lg"
                            style={{ background: swatchBg }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <div
                              className="font-display text-sm font-black uppercase truncate"
                              style={{ color: item.accentColor }}
                            >
                              {item.name}
                            </div>
                            <div className="text-[11px] text-slate-300 truncate">
                              {item.description}
                            </div>
                          </div>
                        </div>

                        {equipped ? (
                          <span className="shrink-0 rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-200">
                            Equipped
                          </span>
                        ) : owned ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundManager.playUiSelect();
                              onEquipHitEffect?.(item.id);
                            }}
                            className="shrink-0 rounded-lg border border-sky-400/50 bg-sky-500/20 px-2.5 py-1 text-[10px] font-black uppercase text-sky-100 hover:bg-sky-500/30 cursor-pointer"
                          >
                            Equip
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => {
                              soundManager.playUiSelect();
                              onBuyHitEffect?.(item.id, item.priceCoins);
                            }}
                            className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                              canAfford
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                : 'bg-white/10 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            {!canAfford && <Lock className="h-3 w-3" />}
                            {item.priceCoins.toLocaleString()}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              <section>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-sky-200">
                  <Flame className="h-3.5 w-3.5 text-sky-400" />
                  <span>Exclusive Profile Titles</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {SHOP_TITLES.map((item) => {
                    const owned = meta.ownedShopTitles.includes(item.id);
                    const equipped = equippedTitle === item.name;
                    const canAfford = meta.coins >= item.priceCoins;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-black/35 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div
                            className="font-display text-sm font-black uppercase truncate"
                            style={{ color: item.accentColor }}
                          >
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {item.description}
                          </div>
                        </div>

                        {equipped ? (
                          <span className="shrink-0 rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-200">
                            Equipped
                          </span>
                        ) : owned ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundManager.playUiSelect();
                              onEquipTitle(item.name);
                            }}
                            className="shrink-0 rounded-lg border border-sky-400/50 bg-sky-500/20 px-2.5 py-1 text-[10px] font-black uppercase text-sky-100 hover:bg-sky-500/30 cursor-pointer"
                          >
                            Equip
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => {
                              soundManager.playUiSelect();
                              onBuyTitle(item.id, item.name, item.priceCoins);
                            }}
                            className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                              canAfford
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                : 'bg-white/10 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            {!canAfford && <Lock className="h-3 w-3" />}
                            {item.priceCoins}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: DAILY LOGIN STREAK + 8-SLICE SPIN WHEEL */}
          {tab === 'daily' && (
            <div className="mt-4 space-y-5">
              {/* 7-Day Login Streak */}
              <section className="rounded-2xl border border-amber-400/35 bg-black/35 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <div className="font-display text-base font-black uppercase text-amber-200">
                      7-Day Login Streak
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Current Streak: <strong className="text-amber-300">{meta.streakCount} / 7 Days</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!streakReady}
                    onClick={() => {
                      soundManager.playUiSelect();
                      onClaimDailyStreak();
                    }}
                    className={`rounded-xl px-4 py-2 text-xs font-black uppercase tracking-wide cursor-pointer ${
                      streakReady
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-lg'
                        : 'border border-white/15 bg-white/5 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {streakReady ? `Claim Day ${nextStreakDay}` : 'Claimed Today ✓'}
                  </button>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {STREAK_REWARDS.map((r) => {
                    const claimed = r.day <= meta.streakCount && !streakReady
                      ? true
                      : r.day < nextStreakDay;
                    const isToday = streakReady && r.day === nextStreakDay;
                    return (
                      <div
                        key={r.day}
                        className={`rounded-xl border p-2 text-center ${
                          isToday
                            ? 'border-amber-300 bg-amber-500/20'
                            : claimed
                              ? 'border-emerald-400/45 bg-emerald-950/30'
                              : 'border-white/10 bg-black/35'
                        }`}
                      >
                        <div className="text-[10px] font-black uppercase text-slate-300">
                          D{r.day}
                        </div>
                        <div className="font-display mt-0.5 text-sm font-black text-amber-300">
                          {r.coins}🪙
                        </div>
                        <div className="text-[9px] font-bold text-sky-300">+{r.xp} XP</div>
                        {r.bonusTitle && (
                          <div className="mt-0.5 text-[8px] font-black text-emerald-300 leading-tight">
                            +Title
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Daily Spin Wheel */}
              <section className="flex flex-col sm:flex-row items-center justify-center gap-5 rounded-2xl border border-sky-400/35 bg-black/35 p-4">
                <div className="relative flex items-center justify-center">
                  {/* Top Pointer */}
                  <div className="absolute -top-2 z-20 h-0 w-0 border-l-[10px] border-r-[10px] border-t-[16px] border-l-transparent border-r-transparent border-t-amber-300 drop-shadow" />
                  <div
                    className="relative h-48 w-48 sm:h-56 sm:w-56 rounded-full border-4 border-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.35)]"
                    style={{
                      background: wheelGradient,
                      transform: `rotate(${wheelAngle}deg)`,
                      transition: spinning ? 'transform 3s cubic-bezier(0.12, 0.85, 0.18, 1)' : 'none',
                    }}
                  >
                    {SPIN_WHEEL_SLICES.map((s, idx) => {
                      const angle = idx * (360 / SPIN_WHEEL_SLICES.length) + 360 / (SPIN_WHEEL_SLICES.length * 2);
                      return (
                        <div
                          key={s.id}
                          className="absolute inset-0 flex justify-center pt-3 text-[10px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                          style={{ transform: `rotate(${angle}deg)` }}
                        >
                          <span>{s.shortLabel}</span>
                        </div>
                      );
                    })}
                    <div className="absolute inset-0 m-auto h-10 w-10 rounded-full border-2 border-amber-200 bg-slate-950 flex items-center justify-center text-sm font-black text-amber-300">
                      ★
                    </div>
                  </div>
                </div>

                <div className="max-w-xs text-center sm:text-left space-y-2.5">
                  <div className="font-display text-xl font-black uppercase text-sky-200">
                    Daily Lucky Wheel
                  </div>
                  <p className="text-xs text-slate-300">
                    1 free spin every day! Win up to <strong className="text-amber-300">350 Coins</strong> or bonus <strong className="text-emerald-300">XP</strong>!
                  </p>
                  {spinResultMsg && (
                    <div className="rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200">
                      {spinResultMsg}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={spinning || !spinReady}
                    onClick={handleSpin}
                    className={`w-full sm:w-auto rounded-xl px-6 py-2.5 text-sm font-black uppercase tracking-wide cursor-pointer ${
                      spinReady && !spinning
                        ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 hover:brightness-110 shadow-lg'
                        : 'border border-white/15 bg-white/10 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {spinning ? 'Spinning...' : spinReady ? 'Spin Free!' : 'Come Back Tomorrow'}
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: WEEKLY BOSS EVENT */}
          {tab === 'boss' && (
            <div className="mt-4">
              <div
                className="rounded-2xl border-2 bg-gradient-to-br from-[#230b14] via-[#12101c] to-[#0a0d16] p-4 sm:p-5"
                style={{ borderColor: boss.accentColor }}
              >
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div
                    className="h-28 w-28 sm:h-32 sm:w-32 shrink-0 overflow-hidden rounded-2xl border-2 shadow-2xl"
                    style={{ borderColor: boss.accentColor, backgroundColor: bossFighter.primaryColor }}
                  >
                    <img
                      src={bossPortraitUrl}
                      alt={boss.bossTitle}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>

                  <div className="flex-1 text-center sm:text-left">
                    <div className="inline-flex items-center gap-1.5 rounded bg-rose-600/90 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-white">
                      <Skull className="h-3 w-3" /> Weekly Boss · {boss.weekKey}
                    </div>
                    <h3 className="font-display mt-2 text-2xl sm:text-3xl font-black uppercase italic text-white">
                      {boss.bossTitle}
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-slate-200">{boss.subtitle}</p>

                    <div className="mt-3 flex flex-wrap justify-center sm:justify-start gap-2 text-xs font-bold">
                      <span className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-amber-200">
                        Reward: +{boss.coinReward} Coins
                      </span>
                      <span className="rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-sky-200">
                        Title: {boss.rewardTitle}
                      </span>
                      <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-slate-200">
                        Boss Wins: {meta.bossWins}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap justify-center sm:justify-start items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.unlock();
                          soundManager.playUiSelect();
                          onStartBossEvent(boss);
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-5 py-2.5 text-sm font-black uppercase tracking-wide text-slate-950 hover:brightness-110 shadow-lg cursor-pointer"
                      >
                        <Swords className="h-4 w-4" />
                        <span>{bossDefeatedThisWeek ? 'Rematch Boss' : 'Fight Boss Now'}</span>
                      </button>
                      {bossDefeatedThisWeek && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                          <Check className="h-4 w-4" /> Cleared this week!
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
