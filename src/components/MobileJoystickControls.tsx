import { useEffect, useRef, useState } from 'react';
import { Hand, Zap } from 'lucide-react';

function detectTouchMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const isCoarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const hasTouch = navigator.maxTouchPoints > 0;
  return isMobileUa || (isCoarsePointer && hasTouch);
}

interface MobileJoystickControlsProps {
  superMeter: number;
  onJoystickMove: (mx: number, mz: number, blocking: boolean) => void;
  onCombatButton: (btn: 'punch' | 'kick' | 'grab' | 'super') => void;
  onBlockChange: (blocking: boolean) => void;
}

const MAX_RADIUS = 40;

export function MobileJoystickControls({
  superMeter,
  onJoystickMove,
  onCombatButton,
  onBlockChange,
}: MobileJoystickControlsProps) {
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchMobileDevice());
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [vertDir, setVertDir] = useState<'up' | 'down' | 'none'>('none');

  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);

  useEffect(() => {
    const update = () => setIsTouchDevice(detectTouchMobileDevice());
    const mq = window.matchMedia?.('(pointer: coarse)');
    mq?.addEventListener?.('change', update);
    window.addEventListener('resize', update);
    return () => {
      mq?.removeEventListener?.('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  useEffect(() => {
    return () => {
      onJoystickMove(0, 0, false);
      onBlockChange(false);
    };
  }, [onJoystickMove, onBlockChange]);

  if (!isTouchDevice) return null;

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy });

    const nx = dx / MAX_RADIUS;
    const ny = dy / MAX_RADIUS;
    const deadZone = 0.16;
    const mx = Math.abs(nx) < deadZone ? 0 : nx;
    const mz = Math.abs(ny) < 0.18 ? 0 : ny;
    setVertDir(mz < -0.22 ? 'up' : mz > 0.22 ? 'down' : 'none');
    onJoystickMove(mx, mz, false);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    setVertDir('none');
    onJoystickMove(0, 0, false);
  };

  const superReady = superMeter >= 100;

  return (
    <div className="pointer-events-none flex w-full items-end justify-between px-3 pb-1 sm:px-5">
      {/* Left Virtual Analog Joystick */}
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (activePointerId.current !== null) return;
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStickFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          e.preventDefault();
          updateStickFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          resetStick();
        }}
        aria-label="Virtual Joystick"
        className="pointer-events-auto relative flex h-28 w-28 sm:h-32 sm:w-32 touch-none select-none items-center justify-center rounded-full border-2 border-amber-300/45 bg-[#090c14]/70 shadow-[0_8px_28px_rgba(0,0,0,0.55)]"
      >
        {/* Subtle cardinal direction markers (highlight when pulling Up/Down for Jump & Sweep attacks) */}
        <span
          className={`pointer-events-none absolute top-1.5 text-[10px] font-black transition-all ${
            vertDir === 'up' ? 'scale-125 text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.95)]' : 'text-amber-200/65'
          }`}
        >
          ▲
        </span>
        <span
          className={`pointer-events-none absolute bottom-1.5 text-[10px] font-black transition-all ${
            vertDir === 'down' ? 'scale-125 text-orange-300 drop-shadow-[0_0_6px_rgba(249,115,22,0.95)]' : 'text-amber-200/65'
          }`}
        >
          ▼
        </span>
        <span className="pointer-events-none absolute left-1.5 text-[9px] font-black text-amber-200/65">◀</span>
        <span className="pointer-events-none absolute right-1.5 text-[9px] font-black text-amber-200/65">▶</span>

        <div
          className="h-12 w-12 rounded-full border-2 border-amber-100/80 bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 shadow-[0_4px_14px_rgba(245,158,11,0.5)]"
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
      </div>

      {/* Right Arcade Touch Action Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-2 touch-none select-none">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onCombatButton('grab');
            }}
            className="font-display flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-emerald-200/80 bg-gradient-to-b from-emerald-400 to-teal-600 text-[8px] font-black uppercase leading-none text-slate-950 shadow-[0_4px_14px_rgba(16,185,129,0.4)] active:scale-90"
            aria-label="Grab"
          >
            <Hand className="h-4 w-4" />
            <span className="mt-0.5">GRAB</span>
          </button>

          <button
            type="button"
            disabled={!superReady}
            onPointerDown={(e) => {
              if (!superReady) return;
              e.preventDefault();
              onCombatButton('super');
            }}
            className={`font-display flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 text-[9px] font-black uppercase shadow-xl active:scale-95 ${
              superReady
                ? 'border-amber-100 bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 shadow-amber-500/45'
                : 'border-white/20 bg-black/45 text-slate-500'
            }`}
            aria-label="Shakti Super"
          >
            <Zap className="h-5 w-5 fill-current" />
            <span>SHAKTI</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 pr-1">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onCombatButton('punch');
            }}
            className="font-display flex h-15 w-15 sm:h-16 sm:w-16 items-center justify-center rounded-full border-2 border-sky-200/80 bg-gradient-to-b from-sky-400 to-blue-600 text-xs font-black uppercase tracking-wide text-white shadow-[0_6px_18px_rgba(14,165,233,0.45)] active:scale-90"
            aria-label="Punch"
          >
            PUNCH
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onCombatButton('kick');
            }}
            className="font-display flex h-15 w-15 sm:h-16 sm:w-16 items-center justify-center rounded-full border-2 border-amber-200/80 bg-gradient-to-b from-orange-400 to-rose-600 text-xs font-black uppercase tracking-wide text-white shadow-[0_6px_18px_rgba(249,115,22,0.45)] active:scale-90"
            aria-label="Kick"
          >
            KICK
          </button>
        </div>
      </div>
    </div>
  );
}
