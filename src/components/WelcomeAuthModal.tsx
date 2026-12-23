import { useState } from 'react';
import { ExternalLink, LogIn, ShieldCheck, UserRound } from 'lucide-react';
import { soundManager } from '../audio/soundEngine';

interface WelcomeAuthModalProps {
  onSignInGoogle: () => Promise<void>;
  onSignInGoogleRedirect?: () => Promise<void>;
  onPlayAsGuest: () => void;
}

function getAuthErrorInfo(err: unknown): { message: string; offerRedirect: boolean } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const full = `${code} ${msg}`;

  if (full.includes('popup-closed-by-user') || full.includes('cancelled-popup-request')) {
    return {
      message: 'Sign-in cancelled. Tap Sign In again or play as Guest.',
      offerRedirect: false,
    };
  }
  if (full.includes('popup-blocked')) {
    return {
      message: 'Browser blocked the sign-in popup. Allow popups, use Redirect Sign-In, or play as Guest.',
      offerRedirect: true,
    };
  }
  if (full.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return {
      message: `Domain "${host}" is not authorized in Firebase Auth yet. Add it in Firebase Console → Authentication → Authorized domains, or play as Guest.`,
      offerRedirect: false,
    };
  }
  if (full.includes('operation-not-supported-in-this-environment')) {
    return {
      message: 'Google popup sign-in is blocked in this browser view. Try Redirect Sign-In or open in a regular tab — or play as Guest.',
      offerRedirect: true,
    };
  }
  if (full.includes('network-request-failed')) {
    return {
      message: 'Network error while signing in. Check your internet connection or play as Guest.',
      offerRedirect: false,
    };
  }
  if (full.includes('internal-error') || full.includes('web-storage-unsupported')) {
    return {
      message: 'Browser storage or cookies blocked Google Sign-In. Enable cookies, try Redirect Sign-In, or play as Guest.',
      offerRedirect: true,
    };
  }
  return {
    message: 'Could not complete Google Sign-In right now. Try again or jump in as Guest.',
    offerRedirect: true,
  };
}

function safePlayClick(): void {
  try {
    soundManager.unlock();
    soundManager.playUiSelect();
  } catch {
    // Never let audio issues block sign-in or guest entry
  }
}

export function WelcomeAuthModal({
  onSignInGoogle,
  onSignInGoogleRedirect,
  onPlayAsGuest,
}: WelcomeAuthModalProps) {
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRedirectBtn, setShowRedirectBtn] = useState(false);

  const handleGoogle = async () => {
    safePlayClick();
    setErrorMsg(null);
    setShowRedirectBtn(false);
    setBusy(true);
    try {
      await onSignInGoogle();
    } catch (err) {
      const info = getAuthErrorInfo(err);
      setErrorMsg(info.message);
      setShowRedirectBtn(info.offerRedirect && Boolean(onSignInGoogleRedirect));
    } finally {
      setBusy(false);
    }
  };

  const handleRedirect = async () => {
    if (!onSignInGoogleRedirect) return;
    safePlayClick();
    setErrorMsg(null);
    setBusy(true);
    try {
      await onSignInGoogleRedirect();
    } catch (err) {
      const info = getAuthErrorInfo(err);
      setErrorMsg(info.message);
      setBusy(false);
    }
  };

  const handleGuest = () => {
    safePlayClick();
    onPlayAsGuest();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911]/92 p-4">
      <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-2xl border-2 border-amber-400/60 bg-gradient-to-b from-[#17120c] via-[#0f1320] to-[#0a0d16] p-5 sm:p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/15 text-amber-300">
          <ShieldCheck className="h-6 w-6" />
        </div>

        <h2 className="font-display mt-3 text-2xl sm:text-3xl font-black italic uppercase tracking-wide text-amber-200">
          Welcome Fighter!
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-300">
          Sign in to save your trophies, titles &amp; rating across devices, or jump straight in as Guest.
        </p>

        {errorMsg && (
          <div className="mt-3 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200">
            {errorMsg}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogle()}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-4 py-3 text-sm font-black uppercase tracking-wide text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            <span>{busy ? 'Signing in...' : 'Sign In with Google'}</span>
          </button>

          {showRedirectBtn && onSignInGoogleRedirect && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRedirect()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/45 bg-amber-500/15 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-amber-100 transition hover:bg-amber-500/25 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Try Redirect Sign-In</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleGuest}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wide text-slate-100 transition hover:bg-white/10 active:scale-[0.98] cursor-pointer"
          >
            <UserRound className="h-4 w-4 text-sky-300" />
            <span>Play as Guest</span>
          </button>
        </div>
      </div>
    </div>
  );
}
