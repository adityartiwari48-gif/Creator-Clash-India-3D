import { Crown, Gamepad2, Shield, Sparkles, X } from 'lucide-react';
import { soundManager } from '../audio/soundEngine';

interface AboutOwnerModalProps {
  onClose: () => void;
}

export function AboutOwnerModal({ onClose }: AboutOwnerModalProps) {

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="About Owner"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain touch-pan-y bg-[#060911]/92 select-text"
    >
      <div className="flex min-h-full items-start justify-center p-3 sm:items-center sm:p-4">
        <div className="relative my-2 w-full max-w-md rounded-2xl border-2 border-amber-400/60 bg-gradient-to-b from-[#17120c] via-[#0f1320] to-[#0a0d16] p-5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.85)]">
        <button
          type="button"
          onClick={() => {
            soundManager.playUiSelect();
            onClose();
          }}
          aria-label="Close About Owner"
          className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-amber-300/70 bg-gradient-to-br from-amber-500/30 to-orange-600/20 text-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.28)]">
            <Crown className="h-7 w-7" />
          </div>

          <span className="mt-3 text-[11px] font-bold uppercase tracking-[0.26em] text-amber-300/90">
            Owner &amp; Creator
          </span>
          <h2 className="font-display mt-1 text-2xl sm:text-3xl font-black italic uppercase tracking-wide text-white">
            Yuwansh Tiwari
          </h2>
          <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-300">
            Creator Clash India -3D is a passion project built for fans of Indian creators and fast-paced arcade fighting games. Jump in, pick your favorite fighter, challenge friends online, and rule the arena!
          </p>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-white/10 bg-white/[0.04] px-2 py-2.5">
            <Gamepad2 className="mx-auto h-4 w-4 text-amber-300" />
            <div className="mt-1 text-xs font-extrabold text-white">11 Fighters</div>
            <div className="text-[10px] text-slate-400">3D Roster</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] px-2 py-2.5">
            <Sparkles className="mx-auto h-4 w-4 text-sky-300" />
            <div className="mt-1 text-xs font-extrabold text-white">3 Arenas</div>
            <div className="text-[10px] text-slate-400">Live Stages</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] px-2 py-2.5">
            <Shield className="mx-auto h-4 w-4 text-emerald-300" />
            <div className="mt-1 text-xs font-extrabold text-white">1v1 Online</div>
            <div className="text-[10px] text-slate-400">Room Codes</div>
          </div>
        </div>

        <p className="mt-4 text-center text-[11px] text-slate-400">
          Have feedback, bugs, or fighter ideas? Rate the game in the main menu anytime!
        </p>

        <button
          type="button"
          onClick={() => {
            soundManager.playUiSelect();
            onClose();
          }}
          className="font-display mt-4 w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400 cursor-pointer"
        >
          Back to Game
        </button>
        </div>
      </div>
    </div>
  );
}
