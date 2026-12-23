import { ArrowDown, ArrowUp, Flame, Hand, Shield, Sparkles, Zap } from 'lucide-react';

interface MoveEntry {
  name: string;
  input: string;
  keyHint: string;
  effect: string;
  accent: string;
  icon: 'up' | 'down' | 'punch' | 'kick' | 'grab' | 'guard' | 'super';
}

const MOVES: MoveEntry[] = [
  {
    name: 'Rising Uppercut',
    input: 'Down + Punch',
    keyHint: 'S + F',
    effect: 'Launches opponent sky-high with ground shockwave',
    accent: 'text-amber-300 border-amber-400/35 bg-amber-500/10',
    icon: 'down',
  },
  {
    name: 'Low Floor Sweep',
    input: 'Down + Kick',
    keyHint: 'S + G',
    effect: 'Trips standing guard flat onto their back',
    accent: 'text-orange-300 border-orange-400/35 bg-orange-500/10',
    icon: 'down',
  },
  {
    name: 'Diving Jump Punch',
    input: 'Up + Punch',
    keyHint: 'W + F',
    effect: 'Leaps forward straight into an airborne strike',
    accent: 'text-sky-300 border-sky-400/35 bg-sky-500/10',
    icon: 'up',
  },
  {
    name: 'Flying Side Kick',
    input: 'Up + Kick',
    keyHint: 'W + G',
    effect: 'High flying kick with impact ring & knockdown',
    accent: 'text-rose-300 border-rose-400/35 bg-rose-500/10',
    icon: 'up',
  },
  {
    name: '3-Hit Combo',
    input: 'Punch ×3',
    keyHint: 'F, F, F',
    effect: 'Fast jab → cross → heavy finisher',
    accent: 'text-slate-200 border-white/15 bg-white/[0.05]',
    icon: 'punch',
  },
  {
    name: 'Guard-Break Grab',
    input: 'Grab',
    keyHint: 'Q',
    effect: 'Throws blocking opponents with a heavy slam',
    accent: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/10',
    icon: 'grab',
  },
  {
    name: 'Auto-Guard',
    input: 'Hold Back',
    keyHint: '← / → away',
    effect: 'Blocks standing punches & kicks (sweep beats it)',
    accent: 'text-cyan-300 border-cyan-400/35 bg-cyan-500/10',
    icon: 'guard',
  },
  {
    name: 'SHAKTI Super',
    input: 'Super (at 100%)',
    keyHint: 'H / Space',
    effect: 'Unstoppable signature finisher with cinematic VFX',
    accent: 'text-yellow-300 border-yellow-400/45 bg-yellow-500/15',
    icon: 'super',
  },
];

function MoveIcon({ icon }: { icon: MoveEntry['icon'] }) {
  const cls = 'h-3.5 w-3.5 shrink-0';
  switch (icon) {
    case 'up':
      return <ArrowUp className={cls} />;
    case 'down':
      return <ArrowDown className={cls} />;
    case 'grab':
      return <Hand className={cls} />;
    case 'guard':
      return <Shield className={cls} />;
    case 'super':
      return <Sparkles className={cls} />;
    case 'kick':
      return <Zap className={cls} />;
    default:
      return <Flame className={cls} />;
  }
}

export function MoveListPanel({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'space-y-1.5' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
      {MOVES.map((m) => (
        <div
          key={m.name}
          className={`flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 ${m.accent}`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
              <MoveIcon icon={m.icon} />
              <span className="truncate">{m.name}</span>
            </div>
            {!compact && (
              <div className="mt-0.5 text-[11px] leading-snug text-slate-300">{m.effect}</div>
            )}
          </div>
          <div className="shrink-0 text-right">
            <div className="rounded border border-white/20 bg-black/40 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-white whitespace-nowrap">
              {m.input}
            </div>
            {!compact && (
              <div className="mt-0.5 font-mono-tabular text-[9px] text-slate-400">
                {m.keyHint}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
