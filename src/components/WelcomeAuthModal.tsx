import { FormEvent, useState } from 'react';
import {
  ExternalLink,
  Eye,
  EyeOff,
  LogIn,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { soundManager } from '../audio/soundEngine';

interface WelcomeAuthModalProps {
  onSignInGoogle: () => Promise<void>;
  onSignInGoogleRedirect?: () => Promise<void>;
  onSignInEmail: (email: string, password: string) => Promise<void>;
  onSignUpEmail: (email: string, password: string, displayName: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onPlayAsGuest: () => void;
}

function getAuthErrorInfo(err: unknown): { message: string; offerRedirect: boolean } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const full = `${code} ${msg}`;

  if (full.includes('operation-not-allowed')) {
    return {
      message:
        'Email/Password sign-in is not enabled yet. Turn it on in Firebase Console → Authentication → Sign-in method → Email/Password.',
      offerRedirect: false,
    };
  }
  if (
    full.includes('invalid-credential') ||
    full.includes('wrong-password') ||
    full.includes('user-not-found')
  ) {
    return {
      message: 'Incorrect email or password. Check your details or switch to Create Account.',
      offerRedirect: false,
    };
  }
  if (full.includes('email-already-in-use')) {
    return {
      message: 'An account already exists with this email. Switch to Sign In instead.',
      offerRedirect: false,
    };
  }
  if (full.includes('weak-password')) {
    return {
      message: 'Password must be at least 6 characters long.',
      offerRedirect: false,
    };
  }
  if (full.includes('invalid-email')) {
    return {
      message: 'Please enter a valid email address.',
      offerRedirect: false,
    };
  }
  if (full.includes('too-many-requests')) {
    return {
      message: 'Too many attempts. Please wait a minute and try again.',
      offerRedirect: false,
    };
  }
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
      message: 'Google popup sign-in is blocked in this browser view. Try Email & Password, Redirect Sign-In, or play as Guest.',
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
      message: 'Browser storage or cookies blocked Google Sign-In. Enable cookies, try Email & Password, or play as Guest.',
      offerRedirect: true,
    };
  }
  return {
    message: 'Could not complete sign-in right now. Try again or jump in as Guest.',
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
  onSignInEmail,
  onSignUpEmail,
  onResetPassword,
  onPlayAsGuest,
}: WelcomeAuthModalProps) {
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showRedirectBtn, setShowRedirectBtn] = useState(false);

  const [emailPanelOpen, setEmailPanelOpen] = useState(false);
  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleGoogle = async () => {
    safePlayClick();
    setErrorMsg(null);
    setSuccessMsg(null);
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
    setSuccessMsg(null);
    setBusy(true);
    try {
      await onSignInGoogleRedirect();
    } catch (err) {
      const info = getAuthErrorInfo(err);
      setErrorMsg(info.message);
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    safePlayClick();
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowRedirectBtn(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (emailMode === 'signup' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setBusy(true);
    try {
      if (emailMode === 'signup') {
        await onSignUpEmail(trimmedEmail, password, displayName.trim());
      } else {
        await onSignInEmail(trimmedEmail, password);
      }
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const rawMsg = err instanceof Error ? err.message : String(err ?? '');
      if (emailMode === 'signup' && `${code} ${rawMsg}`.includes('email-already-in-use')) {
        setEmailMode('signin');
        setErrorMsg('An account already exists with this email. Enter your password to Sign In.');
      } else {
        const info = getAuthErrorInfo(err);
        setErrorMsg(info.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    safePlayClick();
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Enter your email above first, then tap Forgot password.');
      return;
    }
    setBusy(true);
    try {
      await onResetPassword(trimmedEmail);
      setSuccessMsg('Password reset link sent! Check your email inbox (and spam folder).');
    } catch (err) {
      const info = getAuthErrorInfo(err);
      setErrorMsg(info.message);
    } finally {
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

        {successMsg && (
          <div className="mt-3 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200">
            {successMsg}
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
            <span>{busy && !emailPanelOpen ? 'Signing in...' : 'Sign In with Google'}</span>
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
            onClick={() => {
              safePlayClick();
              setErrorMsg(null);
              setSuccessMsg(null);
              setEmailPanelOpen((open) => !open);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/45 bg-sky-500/12 px-4 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wide text-sky-100 transition hover:bg-sky-500/20 active:scale-[0.98] cursor-pointer"
          >
            <Mail className="h-4 w-4 text-sky-300" />
            <span>{emailPanelOpen ? 'Hide Email & Password' : 'Sign In with Email'}</span>
          </button>

          {emailPanelOpen && (
            <form
              onSubmit={(e) => void handleEmailSubmit(e)}
              className="rounded-xl border border-white/15 bg-black/35 p-3 text-left space-y-2.5"
            >
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-white/5 p-1 text-[11px] font-bold uppercase">
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('signin');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`rounded-md py-1.5 transition cursor-pointer ${
                    emailMode === 'signin'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('signup');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`rounded-md py-1.5 transition cursor-pointer ${
                    emailMode === 'signup'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {emailMode === 'signup' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Fighter Name (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your gamer name"
                    className="w-full rounded-lg border border-white/15 bg-slate-950/80 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-white/15 bg-slate-950/80 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={emailMode === 'signup' ? 6 : undefined}
                    autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={emailMode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                    className="w-full rounded-lg border border-white/15 bg-slate-950/80 px-3 py-2 pr-9 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center rounded-lg bg-sky-500 py-2.5 text-xs font-black uppercase tracking-wide text-slate-950 transition hover:bg-sky-400 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
              >
                {busy
                  ? 'Please wait...'
                  : emailMode === 'signup'
                    ? 'Create Account'
                    : 'Sign In'}
              </button>

              {emailMode === 'signup' ? (
                <p className="text-center text-[11px] leading-snug text-slate-300">
                  You&apos;ll appear on the leaderboard right away. We&apos;ll also send a verification link for full cloud saves.
                </p>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleForgotPassword()}
                  className="block w-full text-center text-[11px] font-semibold text-sky-300 hover:text-sky-200 cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </form>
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
