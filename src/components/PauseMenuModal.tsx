import { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Home,
  LayoutGrid,
  Minus,
  Music,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameSettings, GraphicsQuality } from '../types/game';
import { soundManager } from '../audio/soundEngine';
import { MoveListPanel } from './MoveListPanel';

export type PauseMenuTab = 'pause' | 'moves' | 'sound' | 'settings';

interface PauseMenuModalProps {
  isOpen: boolean;
  initialTab?: PauseMenuTab;
  inMatch: boolean;
  settings: GameSettings;
  sfxMuted: boolean;
  musicMuted: boolean;
  liveFps: number;
  onResume: () => void;
  onRestartMatch: () => void;
  onMainMenu: () => void;
  onTitleScreen: () => void;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onResetSettings: () => void;
}

function VolumeRow({
  label,
  value,
  muted,
  accentClass,
  onChange,
}: {
  label: string;
  value: number;
  muted?: boolean;
  accentClass: string;
  onChange: (nextVal: number) => void;
}) {
  const clampVal = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-200">{label}</span>
        <span className="font-mono-tabular text-xs font-extrabold text-amber-300">
          {muted ? 'MUTED' : `${value}%`}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => {
            soundManager.playUiSelect();
            onChange(clampVal(value - 10));
          }}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={value}
          onChange={(e) => onChange(clampVal(Number(e.target.value)))}
          className={`h-2 flex-1 cursor-pointer rounded-lg bg-slate-800 ${accentClass}`}
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => {
            soundManager.playUiSelect();
            onChange(clampVal(value + 10));
          }}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function PauseMenuModal({
  isOpen,
  initialTab = 'pause',
  inMatch,
  settings,
  sfxMuted,
  musicMuted,
  liveFps,
  onResume,
  onRestartMatch,
  onMainMenu,
  onTitleScreen,
  onToggleSfx,
  onToggleMusic,
  onUpdateSettings,
  onResetSettings,
}: PauseMenuModalProps) {
  const [tab, setTab] = useState<PauseMenuTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setTab(inMatch ? initialTab : initialTab === 'pause' ? 'settings' : initialTab);
    }
  }, [isOpen, initialTab, inMatch]);

  if (!isOpen) return null;

  const setVolume = (key: 'sfxVolume' | 'musicVolume' | 'voiceVolume', nextVal: number) => {
    onUpdateSettings({ ...settings, [key]: nextVal });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg rounded-2xl border-2 border-amber-400/50 bg-[#0d111a] p-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            {tab === 'sound' ? (
              <Volume2 className="h-5 w-5 text-emerald-400" />
            ) : tab === 'moves' ? (
              <BookOpen className="h-5 w-5 text-amber-400" />
            ) : tab === 'settings' ? (
              <Settings className="h-5 w-5 text-sky-400" />
            ) : (
              <Sliders className="h-5 w-5 text-amber-400" />
            )}
            <div>
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                {tab === 'pause'
                  ? 'Match Paused'
                  : tab === 'moves'
                    ? 'Move List & Specials'
                    : tab === 'sound'
                      ? 'Audio & Sound Controls'
                      : 'Game & Performance Settings'}
              </h2>
              <div className="text-[11px] font-mono-tabular text-slate-400">
                Live Render: {liveFps > 0 ? `${liveFps} FPS` : '-- FPS'} · Cap {settings.targetFps} FPS
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => {
                soundManager.playUiSelect();
                onResume();
              }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-3 flex gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] p-1 text-xs font-bold">
          {inMatch && (
            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                setTab('pause');
              }}
              className={`flex-1 rounded-md py-1.5 cursor-pointer ${
                tab === 'pause' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Pause Menu
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              setTab('moves');
            }}
            className={`flex-1 rounded-md py-1.5 cursor-pointer ${
              tab === 'moves' ? 'bg-orange-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Moves
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              setTab('sound');
            }}
            className={`flex-1 rounded-md py-1.5 cursor-pointer ${
              tab === 'sound' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Sound
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.playUiSelect();
              setTab('settings');
            }}
            className={`flex-1 rounded-md py-1.5 cursor-pointer ${
              tab === 'settings' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Settings
          </button>
        </div>

        {/* PAUSE MENU TAB */}
        {tab === 'pause' && inMatch && (
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                onResume();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 font-display text-base font-extrabold uppercase tracking-wide text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume Match
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  setTab('sound');
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/12 px-4 py-3 text-sm font-bold text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                Sound
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  setTab('settings');
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/12 px-4 py-3 text-sm font-bold text-sky-200 hover:bg-sky-500/20 cursor-pointer"
              >
                <Settings className="h-4 w-4" />
                Settings
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundManager.playUiSelect();
                onRestartMatch();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-bold text-slate-200 hover:bg-white/12 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 text-amber-400" />
              Restart Match
            </button>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onMainMenu();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
              >
                <LayoutGrid className="h-4 w-4" />
                Main Menu (Roster)
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onTitleScreen();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/12 cursor-pointer"
              >
                <Home className="h-4 w-4" />
                Title Screen
              </button>
            </div>
          </div>
        )}

        {/* MOVES TAB */}
        {tab === 'moves' && (
          <div className="mt-4 space-y-3">
            <p className="text-xs text-slate-300">
              Pull the joystick <span className="font-bold text-amber-300">Down</span> or{' '}
              <span className="font-bold text-sky-300">Up</span> and tap Punch or Kick to launch
              special strikes!
            </p>
            <MoveListPanel />
            {inMatch && (
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onResume();
                }}
                className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                Back to Fight
              </button>
            )}
          </div>
        )}

        {/* SOUND TAB */}
        {tab === 'sound' && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleSfx}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                  sfxMuted
                    ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                    : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {sfxMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>SFX & Voices: {sfxMuted ? 'MUTED' : 'ON'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleMusic}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                  musicMuted
                    ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                    : 'border-sky-500/45 bg-sky-500/15 text-sky-300'
                }`}
              >
                <Music className="h-4 w-4" />
                <span>BGM Music: {musicMuted ? 'MUTED' : 'ON'}</span>
              </button>
            </div>

            <VolumeRow
              label="Combat SFX Volume"
              value={settings.sfxVolume}
              muted={sfxMuted}
              accentClass="accent-emerald-400"
              onChange={(val) => setVolume('sfxVolume', val)}
            />
            <VolumeRow
              label="Arena Music (BGM) Volume"
              value={settings.musicVolume}
              muted={musicMuted}
              accentClass="accent-sky-400"
              onChange={(val) => setVolume('musicVolume', val)}
            />
            <VolumeRow
              label="Fighter Voices & Super Audio"
              value={settings.voiceVolume}
              muted={sfxMuted}
              accentClass="accent-amber-400"
              onChange={(val) => setVolume('voiceVolume', val)}
            />
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === 'settings' && (
          <div className="mt-4 space-y-3">
            {/* Quick Sound Sliders inside Settings too */}
            <VolumeRow
              label="Master Sound Effects"
              value={settings.sfxVolume}
              muted={sfxMuted}
              accentClass="accent-emerald-400"
              onChange={(val) => setVolume('sfxVolume', val)}
            />
            <VolumeRow
              label="Music Volume"
              value={settings.musicVolume}
              muted={musicMuted}
              accentClass="accent-sky-400"
              onChange={(val) => setVolume('musicVolume', val)}
            />

            {/* Target FPS Cap */}
            <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  <Activity className="h-3.5 w-3.5 text-amber-400" />
                  Target Frame Rate (FPS)
                </span>
                <span className="font-mono-tabular text-[11px] font-bold text-emerald-300">
                  Current: {liveFps > 0 ? `${liveFps} FPS` : '--'}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {([30, 60, 120] as const).map((fpsOption) => (
                  <button
                    key={fpsOption}
                    type="button"
                    onClick={() => {
                      soundManager.playUiSelect();
                      onUpdateSettings({ ...settings, targetFps: fpsOption });
                    }}
                    className={`rounded-lg border py-1.5 font-mono-tabular text-xs font-extrabold cursor-pointer ${
                      settings.targetFps === fpsOption
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {fpsOption} FPS
                  </button>
                ))}
              </div>
            </div>

            {/* Graphics Quality */}
            <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                3D Graphics Quality
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'low', label: 'Smooth' },
                    { id: 'medium', label: 'Balanced' },
                    { id: 'high', label: 'High' },
                  ] as Array<{ id: GraphicsQuality; label: string }>
                ).map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      soundManager.playUiSelect();
                      onUpdateSettings({ ...settings, graphicsQuality: id });
                    }}
                    className={`rounded-lg border py-1.5 text-xs font-extrabold cursor-pointer ${
                      settings.graphicsQuality === id
                        ? 'border-sky-400 bg-sky-500 text-slate-950'
                        : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-1.5 text-[10px] text-slate-400">
                Smooth maximizes FPS on phones · High adds dynamic fighter shadows.
              </div>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onUpdateSettings({
                    ...settings,
                    showFpsCounter: !settings.showFpsCounter,
                  });
                }}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                  settings.showFpsCounter
                    ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                <span>Show FPS Counter</span>
                <span>{settings.showFpsCounter ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onUpdateSettings({
                    ...settings,
                    cameraShakeEnabled: !settings.cameraShakeEnabled,
                  });
                }}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                  settings.cameraShakeEnabled
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                <span>Camera Shake</span>
                <span>{settings.cameraShakeEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onResetSettings();
                }}
                className="text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
              >
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={() => {
                  soundManager.playUiSelect();
                  onResume();
                }}
                className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                {inMatch ? 'Resume Match' : 'Save & Close'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
