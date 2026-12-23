import { Settings } from 'lucide-react';
import { soundManager } from '../audio/soundEngine';

interface LoadingSplashScreenProps {
  progress: number;
  statusLabel: string;
  onOpenSettings: () => void;
}

export function LoadingSplashScreen({
  progress,
  statusLabel,
  onOpenSettings,
}: LoadingSplashScreenProps) {
  const clamped = Math.max(0, Math.min(100, progress));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between bg-black/35">
      {/* Subtle Top-Right Settings Gear matching reference splash */}
      <header className="flex items-center justify-end px-4 pt-3.5 sm:px-6 sm:pt-4">
        <button
          type="button"
          aria-label="Open Settings"
          onClick={() => {
            soundManager.unlock();
            soundManager.playUiSelect();
            onOpenSettings();
          }}
          className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/45 bg-black/55 text-slate-200 hover:bg-black/80 hover:text-white cursor-pointer"
        >
          <Settings className="h-4 w-4" />
        </button>
      </header>

      {/* Center Hero Title + Loading Progress Bar */}
      <div className="mx-auto flex max-w-4xl -translate-y-4 flex-col items-center px-4 text-center select-none">
        <h1 className="font-display italic font-bold uppercase tracking-tight leading-[0.88]">
          <span
            className="block bg-gradient-to-b from-amber-50 via-amber-300 to-orange-400 bg-clip-text text-transparent text-[clamp(2.35rem,6.4vw,5.25rem)]"
            style={{
              filter:
                'drop-shadow(0 6px 0 rgba(10, 12, 20, 0.92)) drop-shadow(0 12px 24px rgba(0, 0, 0, 0.72))',
            }}
          >
            CREATOR CLASH
          </span>
          <span
            className="block bg-gradient-to-b from-white via-sky-300 to-blue-500 bg-clip-text text-transparent text-[clamp(2.35rem,6.4vw,5.25rem)]"
            style={{
              filter:
                'drop-shadow(0 6px 0 rgba(10, 12, 20, 0.92)) drop-shadow(0 12px 24px rgba(0, 0, 0, 0.72))',
            }}
          >
            INDIA -3D
          </span>
        </h1>

        <div className="mt-6 flex w-[min(82vw,340px)] flex-col items-center gap-2.5">
          <div
            className="font-display text-xs sm:text-sm font-bold tracking-wide text-slate-100"
            style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}
          >
            {statusLabel}
          </div>
          <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/15 shadow-inner">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 transition-[width] duration-150 ease-out"
              style={{ width: `${clamped}%` }}
            />
          </div>
        </div>
      </div>

      <div className="h-12" />
    </div>
  );
}
