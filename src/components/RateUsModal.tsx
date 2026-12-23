import { useState } from 'react';
import { CheckCircle2, Star, X } from 'lucide-react';
import { SavedRating } from '../firebase/services';
import { soundManager } from '../audio/soundEngine';

interface RateUsModalProps {
  initialRating: SavedRating | null;
  isSignedIn: boolean;
  onSubmit: (stars: number, comment: string) => Promise<void>;
  onClose: () => void;
}

const LABELS = ['', 'Needs Work', 'Okay', 'Good!', 'Awesome!', 'OP / 5 Star!'];

export function RateUsModal({
  initialRating,
  isSignedIn,
  onSubmit,
  onClose,
}: RateUsModalProps) {
  const [stars, setStars] = useState<number>(initialRating?.stars ?? 5);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [comment, setComment] = useState<string>(initialRating?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeStars = hoverStars || stars;

  const handleSave = async () => {
    soundManager.unlock();
    soundManager.playUiSelect();
    setErrorMsg(null);
    setBusy(true);
    try {
      await onSubmit(stars, comment);
      setSubmitted(true);
    } catch {
      setErrorMsg('Could not save rating right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911]/90 p-4">
      <div className="relative w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-2xl border-2 border-amber-400/55 bg-[#0f1320] p-5 text-center shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Rate Us"
          className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {submitted ? (
          <div className="py-4">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <h3 className="font-display mt-3 text-2xl font-black uppercase text-white">
              Shukriya Boss!
            </h3>
            <p className="mt-1.5 text-xs text-slate-300">
              {isSignedIn
                ? 'Your rating has been saved to your account.'
                : 'Thanks for rating Creator Clash India 3D!'}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 w-full rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-black uppercase tracking-wide text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              Back to Game
            </button>
          </div>
        ) : (
          <>
            <h3 className="font-display text-2xl font-black italic uppercase tracking-wide text-amber-200">
              Rate Us
            </h3>
            <p className="mt-1 text-xs text-slate-300">
              Kaisa laga Creator Clash India -3D?
            </p>

            <div className="mt-4 flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => {
                const filled = n <= activeStars;
                return (
                  <button
                    key={n}
                    type="button"
                    onMouseEnter={() => setHoverStars(n)}
                    onMouseLeave={() => setHoverStars(0)}
                    onClick={() => {
                      soundManager.playUiSelect();
                      setStars(n);
                    }}
                    aria-label={`Rate ${n} stars`}
                    className="p-1 transition-transform hover:scale-115 active:scale-95 cursor-pointer"
                  >
                    <Star
                      className={`h-8 w-8 ${
                        filled
                          ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                          : 'text-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              {LABELS[activeStars]}
            </p>

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, 500))}
              maxLength={500}
              rows={3}
              placeholder="Write feedback or next fighter idea (optional)..."
              className="mt-3.5 w-full resize-none rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder-slate-400 outline-none focus:border-amber-400/70"
            />

            {errorMsg && (
              <p className="mt-2 text-xs font-medium text-rose-300">{errorMsg}</p>
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="w-1/3 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-bold uppercase text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                Later
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSave()}
                className="w-2/3 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-black uppercase tracking-wide text-slate-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Saving...' : 'Submit Rating'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
