import { useEffect, useState } from 'react';

function isAndroidOrApplePhone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isPhoneUa = /Android.*Mobile|iPhone|iPod/i.test(ua);
  const isAndroidNonTablet = /Android/i.test(ua) && !/Tablet/i.test(ua) && Math.min(window.screen.width, window.screen.height) < 650;
  const hasTouch = Boolean(window.matchMedia?.('(pointer: coarse)').matches) && navigator.maxTouchPoints > 0;
  const smallScreen = Math.min(window.screen.width, window.screen.height) < 600;
  return isPhoneUa || isAndroidNonTablet || (hasTouch && smallScreen && /iPhone|iPod|Android/i.test(ua));
}

export async function requestLandscapeFullscreen(): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }
    }
  } catch {
    // ignore unsupported fullscreen
  }
  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (mode: 'landscape') => Promise<void>;
    };
    await orient?.lock?.('landscape');
  } catch {
    // ignore unsupported orientation lock (e.g. iOS Safari)
  }
}

export function LandscapePrompt() {
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setShowPrompt(isAndroidOrApplePhone() && portrait);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!showPrompt) return null;

  return (
    <div
      onClick={() => void requestLandscapeFullscreen()}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-8 text-center select-none bg-[radial-gradient(ellipse_at_center,#241407_0%,#0e0803_58%,#050301_100%)]"
    >
      {/* Minimal amber phone outline matching screenshot */}
      <div className="mb-7 h-[108px] w-[62px] rounded-[14px] border-[4px] border-[#f6b856] shadow-[0_0_28px_rgba(246,184,86,0.2)]" />

      <h2 className="font-display text-[32px] font-black uppercase leading-none tracking-[0.04em] text-[#fae3a2]">
        ROTATE YOUR PHONE
      </h2>

      <p className="mt-3 text-[15px] font-medium tracking-wide text-[#e7d6b5]/85">
        Creator Clash India is played in landscape.
      </p>
    </div>
  );
}
