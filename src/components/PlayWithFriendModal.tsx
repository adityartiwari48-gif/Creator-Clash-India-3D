import { useState } from 'react';
import { Check, Copy, Loader2, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { soundManager } from '../audio/soundEngine';
import { OnlineConnectionState, OnlineTransportMode } from '../multiplayer/multiplayerClient';

export type OnlineLobbyView = 'friend' | 'finding' | null;

interface PlayWithFriendModalProps {
  view: OnlineLobbyView;
  hostedCode: string | null;
  isHosting?: boolean;
  connectionState?: OnlineConnectionState;
  transport?: OnlineTransportMode;
  errorMessage: string | null;
  onHostRoom: () => void;
  onJoinRoom: (code: string) => void;
  onRetryConnect?: () => void;
  onCancelAndClose: () => void;
}

export function PlayWithFriendModal({
  view,
  hostedCode,
  isHosting = false,
  connectionState = 'idle',
  transport = null,
  errorMessage,
  onHostRoom,
  onJoinRoom,
  onRetryConnect,
  onCancelAndClose,
}: PlayWithFriendModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  if (!view) return null;

  const handleCopy = async () => {
    if (!hostedCode) return;
    try {
      await navigator.clipboard.writeText(hostedCode);
      setCopied(true);
      soundManager.playUiSelect();
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked in some browsers
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={view === 'finding' ? 'Find Online Match' : 'Play With a Friend'}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1b0e08]/90 px-4 select-none"
    >
      <h2
        className="font-display italic font-black uppercase tracking-tight text-center text-[#ffe6a8] text-[clamp(2rem,6vw,3.5rem)] leading-none"
        style={{
          textShadow: '0 4px 0 rgba(110, 42, 8, 0.95), 0 10px 24px rgba(0, 0, 0, 0.75)',
        }}
      >
        {view === 'finding' ? 'FINDING MATCH' : 'PLAY WITH A FRIEND'}
      </h2>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm font-bold">
        <span className="flex items-center gap-1.5 text-amber-200/95">
          <Wifi className="h-4 w-4 text-sky-400" />
          <span>Tip: same Wi-Fi gives the least lag.</span>
        </span>
        {connectionState === 'connected' && (
          <span className="flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-200">
            <Wifi className="h-3 w-3 text-emerald-300" />
            {transport === 'p2p'
              ? 'Direct P2P Live'
              : transport === 'http'
              ? 'Connected (Relay)'
              : 'Server Live'}
          </span>
        )}
        {connectionState === 'connecting' && (
          <span className="flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">
            <Loader2 className="h-3 w-3 animate-spin" />
            {transport === 'p2p' ? 'Starting Direct P2P...' : 'Connecting...'}
          </span>
        )}
        {connectionState === 'error' && (
          <span className="flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-200">
            <WifiOff className="h-3 w-3" />
            Offline
          </span>
        )}
      </div>

      <div className="mt-5 w-full max-w-[460px] rounded-2xl border border-amber-200/20 bg-black/62 p-6 sm:p-7 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
        {view === 'finding' ? (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <Loader2 className="h-11 w-11 animate-spin text-amber-400" />
            <div>
              <div className="font-display text-xl font-bold uppercase tracking-wide text-white">
                Searching for an opponent...
              </div>
              <div className="mt-1 text-xs text-slate-300">
                Keep this screen open — your match will start as soon as another player joins.
              </div>
            </div>
            {errorMessage && (
              <div className="w-full rounded-lg border border-rose-400/50 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                {errorMessage}
              </div>
            )}
            {connectionState === 'error' && onRetryConnect && (
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onRetryConnect();
                }}
                className="flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/20 px-4 py-2 text-xs font-bold uppercase tracking-wider text-sky-100 hover:bg-sky-500/30 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Connection
              </button>
            )}
          </div>
        ) : hostedCode ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-amber-200/90">
              Share this room code with your friend
            </div>

            <div className="flex w-full items-center justify-center gap-2.5">
              <div className="font-display rounded-xl border-2 border-amber-300/70 bg-black/75 px-6 py-3 text-3xl sm:text-4xl font-black tracking-[0.28em] text-amber-200">
                {hostedCode}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy Room Code"
                className="flex h-14 w-14 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                {copied ? (
                  <Check className="h-6 w-6 text-emerald-400" />
                ) : (
                  <Copy className="h-6 w-6" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
              <span>Waiting for your friend to join...</span>
            </div>

            {errorMessage && (
              <div className="w-full rounded-lg border border-rose-400/50 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                {errorMessage}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <button
              type="button"
              disabled={isHosting}
              onClick={() => {
                soundManager.unlock();
                soundManager.playUiSelect();
                onHostRoom();
              }}
              className="font-display flex w-full items-center justify-center gap-2 rounded-xl border-2 border-amber-100/80 bg-gradient-to-b from-amber-400 via-orange-500 to-orange-600 px-6 py-3.5 text-2xl sm:text-3xl font-black uppercase tracking-wider text-white shadow-[0_6px_0_rgba(124,45,18,0.85),0_12px_28px_rgba(249,115,22,0.35)] transition-transform hover:brightness-105 active:translate-y-0.5 disabled:opacity-70 cursor-pointer"
              style={{ textShadow: '0 2px 6px rgba(0,0,0,0.45)' }}
            >
              {isHosting ? (
                <>
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span>CREATING...</span>
                </>
              ) : (
                'HOST A ROOM'
              )}
            </button>

            <div className="my-4 text-sm sm:text-base font-bold text-white/95">
              or enter your friend&apos;s room code
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!joinCode.trim()) return;
                soundManager.unlock();
                soundManager.playUiSelect();
                onJoinRoom(joinCode.trim().toUpperCase());
              }}
              className="flex w-full items-stretch gap-2.5"
            >
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                placeholder="CODE"
                aria-label="Friend room code"
                maxLength={6}
                className="font-display w-[46%] rounded-xl border-2 border-amber-200/45 bg-black/70 px-3 py-3 text-center text-xl sm:text-2xl font-black uppercase tracking-[0.22em] text-white placeholder:text-slate-400/75 focus:border-amber-300 focus:outline-none"
              />
              <button
                type="submit"
                disabled={joinCode.trim().length < 4}
                className={`font-display flex-1 rounded-xl border-2 px-4 py-3 text-xl sm:text-2xl font-black uppercase tracking-wider text-white shadow-[0_5px_0_rgba(124,45,18,0.85)] transition-transform ${
                  joinCode.trim().length >= 4
                    ? 'border-amber-100/80 bg-gradient-to-b from-amber-400 via-orange-500 to-orange-600 hover:brightness-105 active:translate-y-0.5 cursor-pointer'
                    : 'border-white/20 bg-slate-700/70 opacity-60 cursor-not-allowed'
                }`}
                style={{ textShadow: '0 2px 5px rgba(0,0,0,0.45)' }}
              >
                JOIN
              </button>
            </form>

            {errorMessage && (
              <div className="mt-4 w-full rounded-lg border border-rose-400/50 bg-rose-500/15 px-3 py-2 text-center text-xs font-semibold text-rose-200">
                {errorMessage}
              </div>
            )}

            {connectionState === 'error' && onRetryConnect && (
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onRetryConnect();
                }}
                className="mt-3 flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/20 px-4 py-2 text-xs font-bold uppercase tracking-wider text-sky-100 hover:bg-sky-500/30 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Connection
              </button>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          soundManager.playUiSelect();
          onCancelAndClose();
        }}
        className="font-display mt-5 rounded-xl border border-amber-200/45 bg-black/65 px-7 py-2 text-sm sm:text-base font-extrabold uppercase tracking-wider text-amber-100 hover:bg-black/85 cursor-pointer"
      >
        BACK
      </button>
    </div>
  );
}
