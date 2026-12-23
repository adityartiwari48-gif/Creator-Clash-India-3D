import { Calendar, CheckCircle2, Crown, Play, ShieldAlert, Swords, X } from 'lucide-react';
import {
  ActiveTournamentRun,
  FighterId,
  ProgressionState,
} from '../types/game';
import {
  SHOWDOWN_ARENAS,
  buildDailyTournamentBracket,
  getDailyDateKey,
  getDailyTournamentReward,
  getFighterById,
} from '../data/presets';
import { soundManager } from '../audio/soundEngine';

interface TournamentModalProps {
  p1Id: FighterId;
  activeRun: ActiveTournamentRun | null;
  progression: ProgressionState;
  onStartDailyTournament: () => void;
  onContinueDailyTournament: () => void;
  onClose: () => void;
}

export function TournamentModal({
  p1Id,
  activeRun,
  progression,
  onStartDailyTournament,
  onContinueDailyTournament,
  onClose,
}: TournamentModalProps) {
  const dateKey = getDailyDateKey();
  const todayArenaMeta = getDailyTournamentReward(dateKey);
  const arena = SHOWDOWN_ARENAS.find((a) => a.id === todayArenaMeta.arenaId) || SHOWDOWN_ARENAS[0];
  const previewBracket =
    activeRun && activeRun.dateKey === dateKey && activeRun.playerId === p1Id
      ? activeRun
      : buildDailyTournamentBracket(p1Id, dateKey);

  const playerFighter = getFighterById(p1Id);
  const completedToday = (progression.completedTournamentDates || []).includes(dateKey);

  const canResumeCurrentRun =
    Boolean(activeRun) &&
    activeRun?.dateKey === dateKey &&
    activeRun?.playerId === p1Id &&
    !activeRun?.completed;

  const diffLabels = ['Easy Warmup', 'Normal Clash', 'Hard Semis', 'IMPOSSIBLE BOSS FINAL'];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-4xl rounded-2xl border-2 border-amber-400/45 bg-[#0d111a] p-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Crown className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-xl font-extrabold text-white">
                Aaj Ka Hungama
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-sky-400" />
                <span>{dateKey}</span>
                <span>·</span>
                <span>4-Round Elimination · {arena.name}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close Aaj Ka Hungama"
            onClick={() => {
              soundManager.playUiSelect();
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Action Banner */}
        <div className="mt-4 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/12 via-slate-900/70 to-sky-500/12 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                <Swords className="h-3.5 w-3.5" />
                Today&apos;s 4-Round Knockout Ladder
                {completedToday && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> Completed Today
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Battle through 4 creator rivals in {arena.name} ending with an Impossible Boss showdown.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {canResumeCurrentRun && activeRun ? (
                <button
                  type="button"
                  onClick={() => {
                    soundManager.unlock();
                    soundManager.playUiSelect();
                    onContinueDailyTournament();
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Continue Round {activeRun.roundIndex + 1}/4
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundManager.unlock();
                    soundManager.playUiSelect();
                    onStartDailyTournament();
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  <Swords className="h-4 w-4" />
                  {completedToday ? 'Replay Aaj Ka Hungama' : 'Enter Aaj Ka Hungama'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 4-Round Bracket Path */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Your Hungama Path ({playerFighter.name})</span>
            <span>Hungama Wins: {progression.tournamentWins || 0}</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {previewBracket.opponents.map((oppId, idx) => {
              const opp = getFighterById(oppId);
              const isCleared =
                Boolean(activeRun && activeRun.dateKey === dateKey && activeRun.playerId === p1Id) &&
                (activeRun!.completed || idx < activeRun!.roundIndex);
              const isCurrent =
                Boolean(activeRun && activeRun.dateKey === dateKey && activeRun.playerId === p1Id) &&
                !activeRun!.completed &&
                idx === activeRun!.roundIndex;

              return (
                <div
                  key={`${oppId}-${idx}`}
                  className={`rounded-xl border p-3 transition-colors ${
                    isCleared
                      ? 'border-emerald-400/50 bg-emerald-500/10'
                      : isCurrent
                        ? 'border-amber-400 bg-amber-500/15 shadow-lg'
                        : 'border-white/10 bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-wider">
                    <span className={isCurrent ? 'text-amber-300' : 'text-slate-400'}>
                      Round {idx + 1} · {previewBracket.roundNames[idx]}
                    </span>
                    {isCleared ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : idx === 3 ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                    ) : null}
                  </div>

                  <div className="mt-2 font-display text-sm font-bold text-white">
                    {playerFighter.name} <span className="text-amber-400">vs</span> {opp.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Super: {opp.superName}
                  </div>
                  <div
                    className={`mt-2 inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${
                      idx === 3
                        ? 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                        : 'border-white/15 bg-white/5 text-slate-300'
                    }`}
                  >
                    {diffLabels[idx]}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
