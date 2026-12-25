import { Coins, Crown, Shield, X } from 'lucide-react';
import {
  MonthlyClubChampion,
  formatMonthLabel,
  getClubName,
} from '../data/features';
import { getFighterById } from '../data/presets';
import { useFighterPortraitUrl } from '../utils/facePortrait';
import { soundManager } from '../audio/soundEngine';

interface MonthlyClubResultModalProps {
  champion: MonthlyClubChampion;
  playerWon: boolean;
  bonusCoins: number;
  bonusJustAwarded?: boolean;
  onViewClubs: () => void;
  onClose: () => void;
}

export function MonthlyClubResultModal({
  champion,
  playerWon,
  bonusCoins,
  bonusJustAwarded = false,
  onViewClubs,
  onClose,
}: MonthlyClubResultModalProps) {
  const cfg = getFighterById(champion.clubId);
  const avatarUrl = useFighterPortraitUrl(cfg);
  const monthLabel = formatMonthLabel(champion.monthKey);
  const clubName = getClubName(champion.clubId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Monthly Fan Club Results"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md rounded-3xl border-2 border-amber-400/80 bg-gradient-to-b from-[#1f1608] via-[#11121c] to-[#080b12] p-5 text-center shadow-[0_28px_72px_rgba(0,0,0,0.9)]">
        <button
          type="button"
          aria-label="Close Monthly Result"
          onClick={() => {
            soundManager.playUiSelect();
            onClose();
          }}
          className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white hover:bg-white/15 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-500/20 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-200">
          <Crown className="h-3.5 w-3.5 text-amber-300" />
          <span>Winner of {monthLabel}</span>
        </div>

        <div className="mt-4 flex justify-center">
          <div className="relative">
            <img
              src={avatarUrl}
              alt={cfg.name}
              referrerPolicy="no-referrer"
              className="h-24 w-24 rounded-full border-4 border-amber-400 object-cover object-top shadow-[0_0_28px_rgba(251,191,36,0.45)]"
            />
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full border border-amber-200 bg-amber-500 px-2.5 py-0.5 text-[10px] font-black uppercase text-slate-950 shadow">
              #1
            </span>
          </div>
        </div>

        <h2 className="font-display mt-4 text-2xl sm:text-3xl font-black uppercase tracking-wide text-amber-200 leading-tight">
          {clubName}
        </h2>
        <p className="mt-1 text-xs font-semibold text-slate-300">
          Finished #1 with{' '}
          <strong className="font-mono-tabular text-amber-300">
            {champion.points} pts
          </strong>
        </p>

        {playerWon ? (
          <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-emerald-400/60 bg-emerald-500/15 px-4 py-2 text-xs font-black uppercase text-emerald-200">
            <Coins className="h-4 w-4 text-amber-300" />
            <span>
              {bonusJustAwarded
                ? `Your club won! +${bonusCoins} Coins added automatically!`
                : `Your club won! (+${bonusCoins} coins awarded automatically)`}
            </span>
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-400">
            Only the <strong className="text-amber-200">#1 club</strong> wins the monthly prize automatically (+{bonusCoins} coins). 1st, 2nd &amp; 3rd place prizes are for the Yearly Leaderboard only!
          </p>
        )}

        <div className="mt-5 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onViewClubs();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/15 px-4 py-2.5 text-xs font-black uppercase text-sky-200 hover:bg-sky-500/25 cursor-pointer"
          >
            <Shield className="h-3.5 w-3.5" />
            View Clubs
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              onClose();
            }}
            className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black uppercase text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            Awesome!
          </button>
        </div>
      </div>
    </div>
  );
}
