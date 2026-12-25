import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { soundManager } from '../audio/soundEngine';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          soundManager.unlock();
          soundManager.playUiSelect();
          void install();
        }}
        className="flex items-center gap-1.5 rounded-lg border border-emerald-400/55 bg-emerald-950/65 px-2.5 py-1.5 text-emerald-200 hover:bg-emerald-900/75 whitespace-nowrap shrink-0 cursor-pointer"
        aria-label="Install App"
      >
        <Download className="h-3.5 w-3.5 text-emerald-300" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            soundManager.unlock();
            soundManager.playUiSelect();
            setShowIOSGuide(true);
          }}
          className="flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-black/55 px-2.5 py-1.5 text-emerald-200 hover:bg-black/75 whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="Install on iOS"
        >
          <Download className="h-3.5 w-3.5 text-emerald-300" />
          <span className="hidden sm:inline">Install App</span>
        </button>

        {showIOSGuide && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-amber-400/45 bg-[#0b0d13] p-5 text-slate-100 shadow-2xl">
              <h3 className="font-display text-lg font-bold text-white">Install on iPhone / iPad</h3>
              <p className="mt-2 text-sm text-slate-300">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-amber-500 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
