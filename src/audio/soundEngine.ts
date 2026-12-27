import { FighterId } from '../types/game';

class SoundManager {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private sfxMuted = false;
  private musicMuted = false;
  private sfxVolume = 0.85;
  private musicVolume = 0.75;
  private voiceVolume = 0.95;
  private isPaused = false;

  // Dynamic 138-BPM Desi Arcade Fight Music scheduler
  private musicTimerId: number | null = null;
  private musicPlaying = false;
  private musicStep = 0;
  private isClimax = false;
  private nextNoteTime = 0;
  private noiseBuffer: AudioBuffer | null = null;
  private voiceBufferCache = new Map<string, AudioBuffer>();
  private voiceBufferInflight = new Map<string, Promise<AudioBuffer | null>>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeFallbackAudio: HTMLAudioElement | null = null;
  private activeVoiceId = 0;
  private duckRestoreTimer: number | null = null;
  private static readonly SELECT_MUSIC_URL = '/assets/aistudio/select_theme_loop.mp3';
  private static readonly ROUND1_FIGHT_URL = '/assets/aistudio/round1_fight.mp3';
  private static readonly ROUND2_FIGHT_URL = '/assets/aistudio/round2_fight.mp3';
  private static readonly FINAL_ROUND_FIGHT_URL = '/assets/aistudio/final_round_fight.mp3';
  private selectMusicWanted = false;
  private selectMusicSource: AudioBufferSourceNode | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockOnce = () => {
        this.unlock();
        window.removeEventListener('pointerdown', unlockOnce);
        window.removeEventListener('keydown', unlockOnce);
      };
      window.addEventListener('pointerdown', unlockOnce, { passive: true });
      window.addEventListener('keydown', unlockOnce, { passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    try {
      if (!this.ctx && typeof window !== 'undefined') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.ctx && !this.sfxGain) {
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxMuted ? 0 : this.sfxVolume;
        this.sfxGain.connect(this.ctx.destination);
      }
      if (this.ctx && !this.musicGain) {
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicMuted || this.isPaused ? 0 : this.musicVolume;
        this.musicGain.connect(this.ctx.destination);
      }
      if (this.ctx && !this.voiceGain) {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 4;
        this.voiceGain = this.ctx.createGain();
        this.voiceGain.gain.value = this.sfxMuted ? 0 : 1.15 * this.voiceVolume;
        this.voiceGain.connect(comp);
        comp.connect(this.ctx.destination);
      }
      if (this.ctx && !this.noiseBuffer) {
        const len = Math.floor(this.ctx.sampleRate * 0.5);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlock(): void {
    try {
      this.ensureContext();
      if (this.selectMusicWanted && !this.selectMusicSource) {
        this.startSelectMusic();
      }
    } catch {
      // Never block UI clicks if audio is restricted
    }
  }

  public setSfxMuted(muted: boolean): void {
    this.sfxMuted = muted;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.02);
    }
    if (this.voiceGain && this.ctx) {
      this.voiceGain.gain.setTargetAtTime(muted ? 0 : 1.15 * this.voiceVolume, this.ctx.currentTime, 0.02);
    }
    if (muted) {
      this.stopActiveVoice();
    }
  }

  public stopActiveVoice(): void {
    this.activeVoiceId += 1;
    try {
      this.activeVoiceSource?.stop();
    } catch {
      // ignore if already stopped
    }
    this.activeVoiceSource = null;
    if (this.activeFallbackAudio) {
      try {
        this.activeFallbackAudio.pause();
        this.activeFallbackAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeFallbackAudio = null;
    }
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        muted || this.isPaused ? 0 : this.musicVolume,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public setSfxVolume(pct: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, pct / 100));
    if (this.sfxGain && this.ctx && !this.sfxMuted) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.02);
    }
  }

  public setMusicVolume(pct: number): void {
    this.musicVolume = Math.max(0, Math.min(1, pct / 100));
    if (this.musicGain && this.ctx && !this.musicMuted && !this.isPaused) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.04);
    }
  }

  public setVoiceVolume(pct: number): void {
    this.voiceVolume = Math.max(0, Math.min(1, pct / 100));
    if (this.voiceGain && this.ctx && !this.sfxMuted) {
      this.voiceGain.gain.setTargetAtTime(1.15 * this.voiceVolume, this.ctx.currentTime, 0.02);
    }
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        paused || this.musicMuted ? 0 : this.musicVolume,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  public isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  private duckMusicTemporarily(durationSec: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const targetDuck = this.musicMuted || this.isPaused ? 0 : this.musicVolume * 0.28;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(targetDuck, now, 0.04);
    if (this.duckRestoreTimer !== null) {
      clearTimeout(this.duckRestoreTimer);
    }
    this.duckRestoreTimer = window.setTimeout(() => {
      if (this.ctx && this.musicGain) {
        this.musicGain.gain.setTargetAtTime(
          this.musicMuted || this.isPaused ? 0 : this.musicVolume,
          this.ctx.currentTime,
          0.12
        );
      }
      this.duckRestoreTimer = null;
    }, Math.max(400, durationSec * 1000));
  }

  private decodeDataUrlToArrayBuffer(dataUrl: string): ArrayBuffer | null {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const b64 = dataUrl.slice(commaIdx + 1);
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }

  public preloadVoiceSample(customAudioUrl?: string): Promise<AudioBuffer | null> {
    if (!customAudioUrl) return Promise.resolve(null);
    const cached = this.voiceBufferCache.get(customAudioUrl);
    if (cached) return Promise.resolve(cached);
    const inflight = this.voiceBufferInflight.get(customAudioUrl);
    if (inflight) return inflight;
    const ctx = this.ensureContext();
    if (!ctx) return Promise.resolve(null);
    const promise = (async () => {
      try {
        const arrayBuf = customAudioUrl.startsWith('data:')
          ? this.decodeDataUrlToArrayBuffer(customAudioUrl)
          : await (await fetch(customAudioUrl)).arrayBuffer();
        if (!arrayBuf) return null;
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        this.voiceBufferCache.set(customAudioUrl, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.voiceBufferInflight.delete(customAudioUrl);
      }
    })();
    this.voiceBufferInflight.set(customAudioUrl, promise);
    return promise;
  }

  private playAudioBufferSample(buffer: AudioBuffer): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    try {
      this.activeVoiceSource?.stop();
    } catch {
      // ignore
    }
    if (this.activeFallbackAudio) {
      try {
        this.activeFallbackAudio.pause();
        this.activeFallbackAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeFallbackAudio = null;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.voiceGain);
    src.onended = () => {
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
      }
    };
    src.start(ctx.currentTime);
    this.activeVoiceSource = src;
    this.duckMusicTemporarily(Math.min(12.0, buffer.duration + 0.55));
  }

  public playYouTuberSignatureSfx(
    fighterId: FighterId,
    kind: 'catchphrase' | 'super'
  ): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (
      type: OscillatorType,
      f1: number,
      f2: number,
      dur: number,
      delay = 0,
      vol = 0.14
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, f2), now + delay + dur);
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(this.sfxGain || ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    if (fighterId === 'sourav_joshi') {
      this.playFilteredNoise(0.045, 0.2, 4200, 1200, 0);
      tone('sine', 640, 1180, kind === 'super' ? 0.35 : 0.18, 0.04, 0.12);
    } else if (fighterId === 'gamerfleet') {
      tone('square', 523.25, 659.25, 0.09, 0, 0.1);
      tone('square', 783.99, 1046.5, 0.14, 0.08, 0.11);
      if (kind === 'super') this.playFilteredNoise(0.28, 0.16, 5200, 1600, 0.12);
    } else if (fighterId === 'scout_sniper') {
      this.playFilteredNoise(0.05, 0.2, 3400, 900, 0);
      tone('sawtooth', 920, 420, 0.11, 0.03, 0.11);
      tone('sawtooth', 960, 440, 0.11, 0.14, 0.11);
    } else if (fighterId === 'triggered_insaan') {
      tone('sine', 420, 1360, 0.16, 0, 0.14);
      tone('sine', 1360, 520, 0.16, 0.14, 0.12);
    } else if (fighterId === 'techno_gamerz') {
      tone('sawtooth', 220, 960, kind === 'super' ? 0.36 : 0.18, 0, 0.12);
      tone('triangle', 660, 1320, 0.16, 0.12, 0.1);
    } else if (fighterId === 'total_gaming') {
      this.playFilteredNoise(0.04, 0.22, 2600, 700, 0);
      tone('sine', 1320, 1320, 0.07, 0.05, 0.12);
      tone('sine', 1760, 1760, 0.12, 0.13, 0.14);
    } else if (fighterId === 'mythpat') {
      tone('sine', 165, 52, kind === 'super' ? 0.38 : 0.22, 0, 0.22);
      tone('triangle', 587.33, 880, 0.18, 0.06, 0.1);
    } else if (fighterId === 'carryminati') {
      [233.08, 293.66, 349.23].forEach((f) => {
        tone('sawtooth', f, f * 0.96, kind === 'super' ? 0.38 : 0.22, 0, 0.08);
      });
    } else if (fighterId === 'dhruv_explainer') {
      tone('sine', 880, 1320, 0.14, 0, 0.12);
      tone('triangle', 1320, 1760, 0.16, 0.08, 0.11);
    } else if (fighterId === 'bb_ki_vines') {
      tone('triangle', 380, 170, 0.08, 0, 0.16);
      tone('triangle', 460, 210, 0.1, 0.09, 0.18);
      if (kind === 'super') this.playFilteredNoise(0.24, 0.18, 900, 2600, 0.14);
    } else if (fighterId === 'ashish_sketch') {
      this.playFilteredNoise(0.06, 0.22, 4800, 1400, 0);
      tone('sawtooth', 720, 240, 0.22, 0.04, 0.12);
    } else if (fighterId === 'round2_squad') {
      tone('sine', 140, 58, 0.24, 0, 0.22);
      tone('square', 440, 880, 0.16, 0.08, 0.1);
    } else if (fighterId === 'mortal_clutch') {
      tone('sine', 1046.5, 1318.5, 0.1, 0, 0.12);
      if (kind === 'super') this.playFilteredNoise(0.32, 0.2, 1600, 220, 0.12);
    } else if (fighterId === 'slayy_duo') {
      tone('triangle', 587.33, 1174.66, 0.18, 0, 0.13);
      tone('sine', 880, 1760, 0.18, 0.09, 0.12);
    } else if (fighterId === 'samay_chess') {
      tone('triangle', 220, 95, 0.22, 0, 0.2);
      tone('sine', 440, 293.66, 0.2, 0.08, 0.12);
    } else {
      // geeky_tech
      tone('square', 680, 1840, 0.15, 0, 0.1);
      this.playFilteredNoise(0.18, 0.14, 3800, 1100, 0.06);
    }
  }

  public getVoiceSampleDuration(customAudioUrl?: string): number | null {
    if (!customAudioUrl) return null;
    const cached = this.voiceBufferCache.get(customAudioUrl);
    return cached ? cached.duration : null;
  }

  // Plays real recorded creator audio clips only (no robotic/AI TTS fallback)
  public speakCatchphrase(
    _text: string,
    _pitch = 1.02,
    _rate = 1.06,
    customAudioUrl?: string,
    fighterId?: FighterId,
    kind: 'catchphrase' | 'super' = 'catchphrase',
    _interrupt = true,
    onAudioDuration?: (durationSec: number) => void
  ): void {
    if (this.sfxMuted) return;

    if (fighterId && !customAudioUrl) {
      this.playYouTuberSignatureSfx(fighterId, kind);
    }

    if (!customAudioUrl) return;

    const myToken = ++this.activeVoiceId;
    const cached = this.voiceBufferCache.get(customAudioUrl);
    if (cached) {
      onAudioDuration?.(cached.duration);
      this.playAudioBufferSample(cached);
      return;
    }
    this.preloadVoiceSample(customAudioUrl).then((decoded) => {
      if (myToken !== this.activeVoiceId || this.sfxMuted) return;
      if (decoded) {
        onAudioDuration?.(decoded.duration);
        this.playAudioBufferSample(decoded);
      } else {
        try {
          if (this.activeFallbackAudio) {
            this.activeFallbackAudio.pause();
          }
          const fallback = new Audio(customAudioUrl);
          fallback.volume = this.voiceVolume;
          this.activeFallbackAudio = fallback;
          fallback.addEventListener(
            'loadedmetadata',
            () => {
              if (
                myToken === this.activeVoiceId &&
                Number.isFinite(fallback.duration) &&
                fallback.duration > 0
              ) {
                onAudioDuration?.(fallback.duration);
                this.duckMusicTemporarily(Math.min(12.0, fallback.duration + 0.55));
              }
            },
            { once: true }
          );
          fallback.addEventListener(
            'ended',
            () => {
              if (this.activeFallbackAudio === fallback) {
                this.activeFallbackAudio = null;
              }
            },
            { once: true }
          );
          fallback.play().catch(() => {});
        } catch {
          // ignore
        }
      }
    });
  }

  public playCustomVoiceClip(customAudioUrl?: string): void {
    if (this.sfxMuted || !customAudioUrl) return;
    this.duckMusicTemporarily(1.4);
    const cached = this.voiceBufferCache.get(customAudioUrl);
    if (cached) {
      this.playAudioBufferSample(cached);
      return;
    }
    this.preloadVoiceSample(customAudioUrl).then((decoded) => {
      if (decoded && !this.sfxMuted) {
        this.playAudioBufferSample(decoded);
      } else if (!this.sfxMuted) {
        try {
          const fallback = new Audio(customAudioUrl);
          fallback.volume = this.voiceVolume;
          fallback.play().catch(() => {});
        } catch {
          // ignore
        }
      }
    });
  }

  // 1. Light Punch: Snappy Sansad Showdown high-mid slap/thud (320Hz -> 90Hz) + short crisp noise burst
  public playPunch(comboStep: 1 | 2 | 3 = 1): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;
    const stepBoost = (comboStep - 1) * 18;

    // Primary snappy slap/thud pitch-drop transient (320Hz -> 90Hz)
    const slap = ctx.createOscillator();
    const slapGain = ctx.createGain();
    slap.type = 'triangle';
    slap.frequency.setValueAtTime(320 + stepBoost, now);
    slap.frequency.exponentialRampToValueAtTime(90, now + 0.088);
    slapGain.gain.setValueAtTime(0.42, now);
    slapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    slap.connect(slapGain);
    slapGain.connect(out);
    slap.start(now);
    slap.stop(now + 0.11);

    // Tight low-end punch body for meaty arcade feel
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(205 + stepBoost * 0.6, now);
    body.frequency.exponentialRampToValueAtTime(62, now + 0.085);
    bodyGain.gain.setValueAtTime(0.32, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    body.connect(bodyGain);
    bodyGain.connect(out);
    body.start(now);
    body.stop(now + 0.1);

    // Short crisp slap noise burst
    this.playFilteredNoise(0.052, 0.34, 2400 + stepBoost * 8, 860, 0, 1.35);

    // Subtle comedic high-mid pop click
    const snap = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snap.type = 'square';
    snap.frequency.setValueAtTime(760 + stepBoost * 6, now);
    snap.frequency.exponentialRampToValueAtTime(190, now + 0.022);
    snapGain.gain.setValueAtTime(0.11, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
    snap.connect(snapGain);
    snapGain.connect(out);
    snap.start(now);
    snap.stop(now + 0.03);
  }

  // 1b. Air Whiff / Swing: Soft subtle air-dip (no harsh "shhh" hiss)
  public playWhiffWhoosh(isKick = false): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = isKick ? 0.095 : 0.07;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isKick ? 240 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(isKick ? 88 : 130, now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isKick ? 0.055 : 0.04, now + dur * 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.sfxGain || ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.015);
  }

  // 2. Heavy Kick: Deep sub-bass punch (180Hz -> 45Hz) + sharp arcade smack
  public playKick(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;

    // Quick leading swing air-whoosh
    this.playFilteredNoise(0.095, 0.16, 1500, 360, 0, 1.3);

    // Deep sub-bass thump (180Hz -> 45Hz)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(180, now + 0.012);
    sub.frequency.exponentialRampToValueAtTime(45, now + 0.21);
    subGain.gain.setValueAtTime(0.5, now + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now + 0.012);
    sub.stop(now + 0.25);

    // Warm punchy sawtooth harmonic layer (lowpass filtered so it bangs cleanly)
    const punch = ctx.createOscillator();
    const punchFilter = ctx.createBiquadFilter();
    const punchGain = ctx.createGain();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(180, now + 0.012);
    punch.frequency.exponentialRampToValueAtTime(45, now + 0.19);
    punchFilter.type = 'lowpass';
    punchFilter.frequency.setValueAtTime(680, now + 0.012);
    punchFilter.frequency.exponentialRampToValueAtTime(130, now + 0.19);
    punchGain.gain.setValueAtTime(0.24, now + 0.012);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    punch.connect(punchFilter);
    punchFilter.connect(punchGain);
    punchGain.connect(out);
    punch.start(now + 0.012);
    punch.stop(now + 0.22);

    // Sharp smack impact transient
    const smack = ctx.createOscillator();
    const smackGain = ctx.createGain();
    smack.type = 'triangle';
    smack.frequency.setValueAtTime(640, now + 0.012);
    smack.frequency.exponentialRampToValueAtTime(135, now + 0.056);
    smackGain.gain.setValueAtTime(0.3, now + 0.012);
    smackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
    smack.connect(smackGain);
    smackGain.connect(out);
    smack.start(now + 0.012);
    smack.stop(now + 0.068);

    // Crisp noise crack right at impact
    this.playFilteredNoise(0.068, 0.36, 2800, 680, 0.012, 1.2);
  }

  // 3. Grab: Mechanical lock-on click followed by heavy sub-bass slam
  public playGrab(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Mechanical lock-on click
    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(1450, now);
    click.frequency.exponentialRampToValueAtTime(620, now + 0.04);
    clickGain.gain.setValueAtTime(0.18, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    click.connect(clickGain);
    clickGain.connect(this.sfxGain || ctx.destination);
    click.start(now);
    click.stop(now + 0.05);

    // Heavy sub-bass slam (offset 140ms)
    const slam = ctx.createOscillator();
    const slamGain = ctx.createGain();
    slam.type = 'sine';
    slam.frequency.setValueAtTime(125, now + 0.14);
    slam.frequency.exponentialRampToValueAtTime(32, now + 0.42);
    slamGain.gain.setValueAtTime(0.45, now + 0.14);
    slamGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    slam.connect(slamGain);
    slamGain.connect(this.sfxGain || ctx.destination);
    slam.start(now + 0.14);
    slam.stop(now + 0.46);

    this.playFilteredNoise(0.16, 0.2, 680, 180, 0.14);
  }

  // 4. Block / Guard: Crisp metallic/woody clack deflection
  public playBlock(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;

    // Resonant woody knock body
    const wood = ctx.createOscillator();
    const woodGain = ctx.createGain();
    wood.type = 'triangle';
    wood.frequency.setValueAtTime(520, now);
    wood.frequency.exponentialRampToValueAtTime(195, now + 0.052);
    woodGain.gain.setValueAtTime(0.32, now);
    woodGain.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
    wood.connect(woodGain);
    woodGain.connect(out);
    wood.start(now);
    wood.stop(now + 0.07);

    // Tight resonant woody noise burst
    this.playFilteredNoise(0.055, 0.28, 960, 520, 0, 4.2);

    // Metallic clack overtones (inharmonic pair for sharp guard ring)
    [1340, 2180].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'square' : 'triangle';
      const dur = i === 0 ? 0.068 : 0.095;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.86, now + dur);
      gain.gain.setValueAtTime(i === 0 ? 0.14 : 0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.01);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
  }

  // 5. Jump & Dash: Rising pitch-sweep whoosh
  public playJumpDash(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playFilteredNoise(0.15, 0.14, 520, 2400);

    const sweep = ctx.createOscillator();
    const gain = ctx.createGain();
    sweep.type = 'sine';
    sweep.frequency.setValueAtTime(180, now);
    sweep.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    sweep.connect(gain);
    gain.connect(this.sfxGain || ctx.destination);
    sweep.start(now);
    sweep.stop(now + 0.16);
  }

  // 5b. Grounded Canvas Slam / Wall Barrier Thud
  public playMatSlam(intensity = 1.0): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const amp = Math.max(0.25, Math.min(1.2, intensity));

    const thud = ctx.createOscillator();
    const gain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(108, now);
    thud.frequency.exponentialRampToValueAtTime(30, now + 0.19);
    gain.gain.setValueAtTime(0.32 * amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    thud.connect(gain);
    gain.connect(this.sfxGain || ctx.destination);
    thud.start(now);
    thud.stop(now + 0.22);

    this.playFilteredNoise(0.11, 0.16 * amp, 420, 120);
  }

  // 5c. High-Impact "PATKI" Body Slam: Deep booming sub-bass drop + resonant mat crack
  public playPatkiSlam(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;

    // Deep booming sub-bass drop (148Hz -> 24Hz)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(148, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.42);
    subGain.gain.setValueAtTime(0.68, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.5);

    // Saturated chest-thump sawtooth body through lowpass
    const thump = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const thumpGain = ctx.createGain();
    thump.type = 'sawtooth';
    thump.frequency.setValueAtTime(118, now);
    thump.frequency.exponentialRampToValueAtTime(30, now + 0.28);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + 0.28);
    thumpGain.gain.setValueAtTime(0.36, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    thump.connect(filter);
    filter.connect(thumpGain);
    thumpGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.33);

    // Heavy floor crunch & mat shock rattle
    this.playFilteredNoise(0.22, 0.34, 920, 95, 0, 1.1);

    // Secondary micro-bounce thud (offset 175ms)
    const bounce = ctx.createOscillator();
    const bounceGain = ctx.createGain();
    bounce.type = 'sine';
    bounce.frequency.setValueAtTime(92, now + 0.175);
    bounce.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    bounceGain.gain.setValueAtTime(0.28, now + 0.175);
    bounceGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    bounce.connect(bounceGain);
    bounceGain.connect(out);
    bounce.start(now + 0.175);
    bounce.stop(now + 0.38);
  }

  // 5d. Cinematic SHAKTI Freeze-Frame Comic Flash Sting
  public playSuperFreezeFlash(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;

    const drop = ctx.createOscillator();
    const dropGain = ctx.createGain();
    drop.type = 'sine';
    drop.frequency.setValueAtTime(220, now);
    drop.frequency.exponentialRampToValueAtTime(42, now + 0.35);
    dropGain.gain.setValueAtTime(0.38, now);
    dropGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    drop.connect(dropGain);
    dropGain.connect(out);
    drop.start(now);
    drop.stop(now + 0.4);

    [880, 1318.5, 1760].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.02;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.28);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  // 6. Super Power ("SHAKTI") Activation: Dramatic rising electric charge sweep
  public playSuperActivate(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;

    // Dual detuned sawtooth electric power sweep
    [140, 210].forEach((startHz, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(startHz * 10.2, now + 0.48);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320 + idx * 180, now);
      filter.frequency.exponentialRampToValueAtTime(3800, now + 0.48);
      filter.Q.value = 3.2;

      gain.gain.setValueAtTime(0.04, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.22 : 0.16, now + 0.36);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.56);
    });

    // Rising electric static buzz sweep
    this.playFilteredNoise(0.46, 0.22, 420, 4400, 0, 2.5);

    // High-voltage arcade power-up shimmer chord burst near peak
    [523.25, 783.99, 1046.5, 1567.98].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + 0.18 + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t0 + 0.22);
      gain.gain.setValueAtTime(0.11, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  }

  // 7. Super Power ("SHAKTI") Impact: Massive bass explosion boom + electric crackle
  public playSuperImpact(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;

    // Massive sub-bass explosion boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(155, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.72);
    subGain.gain.setValueAtTime(0.62, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.78);

    // Saturated low-end chest punch
    const rumble = ctx.createOscillator();
    const rumbleFilter = ctx.createBiquadFilter();
    const rumbleGain = ctx.createGain();
    rumble.type = 'sawtooth';
    rumble.frequency.setValueAtTime(112, now);
    rumble.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.setValueAtTime(420, now);
    rumbleFilter.frequency.exponentialRampToValueAtTime(85, now + 0.45);
    rumbleGain.gain.setValueAtTime(0.32, now);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    rumble.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(out);
    rumble.start(now);
    rumble.stop(now + 0.5);

    // Explosion shock rumble noise + electric crackle
    this.playFilteredNoise(0.65, 0.34, 1100, 110, 0, 0.9);
    this.playFilteredNoise(0.36, 0.3, 3600, 820, 0, 1.8);

    // Sharp electric crack transient
    const crack = ctx.createOscillator();
    const crackGain = ctx.createGain();
    crack.type = 'square';
    crack.frequency.setValueAtTime(920, now);
    crack.frequency.exponentialRampToValueAtTime(95, now + 0.14);
    crackGain.gain.setValueAtTime(0.2, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    crack.connect(crackGain);
    crackGain.connect(out);
    crack.start(now);
    crack.stop(now + 0.18);
  }

  // 7b. Final Blow Cinematic Slow-Mo Impact: Heavy sub-bass drop + echo boom + vacuum time-warp whoosh
  public playFinalBlowImpact(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;

    this.duckMusicTemporarily(2.8);

    // Deep cinematic sub-bass drop
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(132, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 1.0);
    subGain.gain.setValueAtTime(0.65, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 1.08);

    // Echoing arcade KO shock boom
    [0, 0.24].forEach((delay, idx) => {
      const ring = ctx.createOscillator();
      const ringGain = ctx.createGain();
      ring.type = 'triangle';
      ring.frequency.setValueAtTime(idx === 0 ? 440 : 310, now + delay);
      ring.frequency.exponentialRampToValueAtTime(72, now + delay + 0.68);
      ringGain.gain.setValueAtTime(idx === 0 ? 0.26 : 0.12, now + delay);
      ringGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.72);
      ring.connect(ringGain);
      ringGain.connect(out);
      ring.start(now + delay);
      ring.stop(now + delay + 0.75);
    });

    // Time-dilation air-vacuum downward sweep
    this.playFilteredNoise(0.75, 0.28, 2500, 110, 0.03, 1.1);

    // Secondary dramatic boom pulse during slow-motion
    const pulse = ctx.createOscillator();
    const pulseGain = ctx.createGain();
    pulse.type = 'sine';
    pulse.frequency.setValueAtTime(84, now + 0.5);
    pulse.frequency.exponentialRampToValueAtTime(30, now + 0.88);
    pulseGain.gain.setValueAtTime(0.36, now + 0.5);
    pulseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    pulse.connect(pulseGain);
    pulseGain.connect(out);
    pulse.start(now + 0.5);
    pulse.stop(now + 0.95);
  }

  // 8. UI Hover & Select Beeps
  public playUiHover(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(820, now + 0.035);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(this.sfxGain || ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playUiSelect(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [520, 780].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.04;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(gain);
      gain.connect(this.sfxGain || ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    });
  }

  // 9. '3-2-1-FIGHT!' Announcer Tone Sequence
  public playCountdownTone(step: '3' | '2' | '1' | 'FIGHT!'): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (step === 'FIGHT!') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now + i * 0.02);
        gain.gain.setValueAtTime(0.12, now + i * 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(gain);
        gain.connect(this.sfxGain || ctx.destination);
        osc.start(now + i * 0.02);
        osc.stop(now + 0.44);
      });
    } else {
      const freq = step === '3' ? 440 : step === '2' ? 493.88 : 554.37;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  // 10. Play Button Unlock Celebratory Fanfare
  public playUnlockFanfare(tier: import('../types/game').MissionId): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes =
      tier === 'emerald_crown'
        ? [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98, 2093.0]
        : tier === 'tigers_eye'
          ? [493.88, 622.25, 739.99, 987.77, 1244.51, 1661.22]
          : tier === 'red_diamond'
            ? [523.25, 659.25, 830.61, 1046.5, 1318.51, 1760.0]
            : tier === 'ruby'
              ? [466.16, 587.33, 698.46, 932.33, 1174.66, 1479.98]
              : tier === 'diamond'
                ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
                : tier === 'gold'
                  ? [440, 554.37, 659.25, 880, 1108.73]
                  : [392, 493.88, 587.33, 783.99];

    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.09;
      const dur = idx === notes.length - 1 ? 0.58 : 0.16;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.sfxGain || ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }

  public playGong(isKO: boolean): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;

    if (!isKO) {
      [261.6, 392, 523.2].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.985, now + 0.55);
        gain.gain.setValueAtTime(0.14 / (i + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.65);
      });
      return;
    }

    // Dramatic Final KO ("DEMONITIZED!"): Arcade gong + echoing boom + crowd roar cheer
    this.duckMusicTemporarily(3.0);

    // Gong mallet noise strike
    this.playFilteredNoise(0.14, 0.34, 1600, 320, 0, 1.0);

    // Rich inharmonic metallic gong harmonics
    const gongPartials = [98, 146.8, 220, 293.7, 369.9, 554.4];
    gongPartials.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i < 2 ? 'triangle' : 'sine';
      const detune = (i % 2 === 0 ? 1 : -1) * (i * 2.2);
      osc.frequency.setValueAtTime(f + detune, now);
      osc.frequency.exponentialRampToValueAtTime((f + detune) * 0.975, now + 2.1);
      const peak = (i === 0 ? 0.28 : 0.19) / (1 + i * 0.42);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 2.28);
    });

    // Echoing arcade KO boom (main hit + 2 decaying echoes)
    [
      { delay: 0, amp: 0.46, startHz: 120, dur: 0.92 },
      { delay: 0.34, amp: 0.22, startHz: 102, dur: 0.65 },
      { delay: 0.68, amp: 0.11, startHz: 88, dur: 0.5 },
    ].forEach(({ delay, amp, startHz, dur }) => {
      const boom = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boom.type = 'sine';
      const t = now + delay;
      boom.frequency.setValueAtTime(startHz, t);
      boom.frequency.exponentialRampToValueAtTime(28, t + dur);
      boomGain.gain.setValueAtTime(amp, t);
      boomGain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.04);
      boom.connect(boomGain);
      boomGain.connect(out);
      boom.start(t);
      boom.stop(t + dur + 0.06);
    });

    // Softened K.O. finish without harsh "shhh" hiss
    this.playCrowdRoar(1.4, 0.06, 0.06);
  }

  private playCrowdRoar(duration = 2.4, volume = 0.24, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || this.sfxMuted || !this.noiseBuffer) return;
    const now = ctx.currentTime + delay;
    const out = this.sfxGain || ctx.destination;

    // Three layered bandpass noise bands mimic a roaring stadium crowd cheer
    const layers = [
      { startHz: 380, midHz: 540, endHz: 320, q: 0.75, gainMult: 0.55 },
      { startHz: 820, midHz: 1380, endHz: 690, q: 1.1, gainMult: 0.45 },
      { startHz: 1950, midHz: 2650, endHz: 1400, q: 1.35, gainMult: 0.28 },
    ];

    layers.forEach(({ startHz, midHz, endHz, q, gainMult }) => {
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = q;
      filter.frequency.setValueAtTime(startHz, now);
      filter.frequency.exponentialRampToValueAtTime(midHz, now + duration * 0.25);
      filter.frequency.exponentialRampToValueAtTime(endHz, now + duration);

      const gain = ctx.createGain();
      const peak = volume * gainMult;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.22);
      gain.gain.linearRampToValueAtTime(peak * 0.85, now + duration * 0.45);
      gain.gain.linearRampToValueAtTime(peak * 0.65, now + duration * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      source.start(now);
      source.stop(now + duration + 0.05);
    });
  }

  public playCrowdCheer(_intensity = 0.72): void {
    // Removed mid-match white-noise roar so no "shhh" sound plays during combat.
  }

  public playCrowdGasp(): void {
    // Removed mid-match breath/gasp noise ("shhh") per user request.
  }

  public playHeavyThud(intensity = 1): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;
    const amp = Math.max(0.4, Math.min(1.3, intensity));

    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(155, now);
    body.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    bodyGain.gain.setValueAtTime(0.36 * amp, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    body.connect(bodyGain);
    bodyGain.connect(out);
    body.start(now);
    body.stop(now + 0.22);
  }

  private lastFootstepAt = 0;

  public playFootstep(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastFootstepAt < 250) return;
    this.lastFootstepAt = nowMs;

    const now = ctx.currentTime;
    const out = this.sfxGain || ctx.destination;
    const pitchJitter = 0.92 + Math.random() * 0.18;

    const tap = ctx.createOscillator();
    const tapGain = ctx.createGain();
    tap.type = 'triangle';
    tap.frequency.setValueAtTime(132 * pitchJitter, now);
    tap.frequency.exponentialRampToValueAtTime(52, now + 0.04);
    tapGain.gain.setValueAtTime(0.06, now);
    tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    tap.connect(tapGain);
    tapGain.connect(out);
    tap.start(now);
    tap.stop(now + 0.05);
  }

  public startSelectMusic(): void {
    this.selectMusicWanted = true;
    const ctx = this.ensureContext();
    if (!ctx || this.selectMusicSource) return;

    void this.preloadVoiceSample(SoundManager.SELECT_MUSIC_URL).then((buf) => {
      if (!buf || !this.selectMusicWanted || this.selectMusicSource) return;
      const activeCtx = this.ensureContext();
      if (!activeCtx || activeCtx.state === 'suspended') {
        activeCtx?.resume().catch(() => {});
      }
      if (!activeCtx) return;
      try {
        const src = activeCtx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.connect(this.musicGain || activeCtx.destination);
        src.onended = () => {
          if (this.selectMusicSource === src) {
            this.selectMusicSource = null;
          }
        };
        src.start(0);
        this.selectMusicSource = src;
      } catch {
        this.selectMusicSource = null;
      }
    });
  }

  public stopSelectMusic(): void {
    this.selectMusicWanted = false;
    if (this.selectMusicSource) {
      try {
        this.selectMusicSource.stop();
        this.selectMusicSource.disconnect();
      } catch {
        // ignore if already stopped
      }
      this.selectMusicSource = null;
    }
  }

  private playRoundClip(url: string): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    void this.preloadVoiceSample(url).then((buf) => {
      if (!buf || this.sfxMuted) return;
      const activeCtx = this.ensureContext();
      if (!activeCtx) return;
      try {
        const src = activeCtx.createBufferSource();
        src.buffer = buf;
        const gain = activeCtx.createGain();
        gain.gain.value = 1.08;
        src.connect(gain);
        gain.connect(this.voiceGain || activeCtx.destination);
        this.duckMusicTemporarily(Math.max(1.5, buf.duration));
        src.start(0);
      } catch {
        // ignore audio scheduling failure
      }
    });
  }

  public playRoundOneFight(): void {
    this.playRoundClip(SoundManager.ROUND1_FIGHT_URL);
  }

  public playRoundAnnouncer(round: number): void {
    if (round >= 3) {
      this.playRoundClip(SoundManager.FINAL_ROUND_FIGHT_URL);
    } else if (round === 2) {
      this.playRoundClip(SoundManager.ROUND2_FIGHT_URL);
    } else {
      this.playRoundClip(SoundManager.ROUND1_FIGHT_URL);
    }
  }

  public playFightCall(_round: number): void {
    // All 3 real announcer clips already include the full "FIGHT!" shout.
  }

  // Dynamic 138-BPM Desi Arcade Dhol + Tabla + Raag Bhairav Synth Soundtrack (Sansad Showdown style)
  public startFightMusic(): void {
    this.stopSelectMusic();
    void this.preloadVoiceSample(SoundManager.ROUND1_FIGHT_URL);
    void this.preloadVoiceSample(SoundManager.ROUND2_FIGHT_URL);
    void this.preloadVoiceSample(SoundManager.FINAL_ROUND_FIGHT_URL);
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopFightMusic();
    this.musicPlaying = true;
    this.isClimax = false;
    this.musicStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.05;

    const scheduleLoop = () => {
      if (!this.musicPlaying || !this.ctx) return;
      if (this.isPaused) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
        this.musicTimerId = window.setTimeout(scheduleLoop, 60);
        return;
      }
      const bpm = this.isClimax ? 156 : 138;
      const sixteenth = 60 / bpm / 4;

      while (this.nextNoteTime < this.ctx.currentTime + 0.12) {
        this.scheduleMusicStep(this.musicStep, this.nextNoteTime);
        this.nextNoteTime += sixteenth;
        this.musicStep = (this.musicStep + 1) % 32;
      }
      this.musicTimerId = window.setTimeout(scheduleLoop, 25);
    };
    scheduleLoop();
  }

  public setMusicClimax(climax: boolean): void {
    this.isClimax = climax;
  }

  public stopFightMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimerId !== null) {
      clearTimeout(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private scheduleMusicStep(step: number, time: number): void {
    if (this.musicMuted || !this.ctx) return;
    const ctx = this.ctx;
    const musicOut = this.musicGain || ctx.destination;
    const s16 = step % 16;

    // 1. Deep Desi Dhol Bass (Dagga) on authentic Bhangra Chaal rhythm (0, 3, 6, 8, 11, 14)
    if ([0, 3, 6, 8, 11, 14].includes(s16)) {
      const dhol = ctx.createOscillator();
      const dGain = ctx.createGain();
      const isDownbeat = s16 === 0 || s16 === 8;
      dhol.type = 'sine';
      dhol.frequency.setValueAtTime(isDownbeat ? 128 : 108, time);
      dhol.frequency.exponentialRampToValueAtTime(isDownbeat ? 46 : 54, time + 0.13);
      dGain.gain.setValueAtTime(isDownbeat ? 0.25 : 0.17, time);
      dGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      dhol.connect(dGain);
      dGain.connect(musicOut);
      dhol.start(time);
      dhol.stop(time + 0.15);
    }

    // 2. Crisp Tabla / Dholak Tilli Slap on syncopated Indian Taal accents (2, 4, 7, 10, 12, 15)
    if ([2, 4, 7, 10, 12, 15].includes(s16)) {
      const tabla = ctx.createOscillator();
      const tGain = ctx.createGain();
      const isAccent = s16 === 4 || s16 === 12;
      tabla.type = 'triangle';
      tabla.frequency.setValueAtTime(isAccent ? 460 : 390, time);
      tabla.frequency.exponentialRampToValueAtTime(isAccent ? 210 : 185, time + 0.065);
      tGain.gain.setValueAtTime(isAccent ? 0.15 : 0.1, time);
      tGain.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
      tabla.connect(tGain);
      tGain.connect(musicOut);
      tabla.start(time);
      tabla.stop(time + 0.08);

      if (isAccent && this.noiseBuffer) {
        const slap = ctx.createBufferSource();
        slap.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1850;
        bp.Q.value = 1.6;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.09, time);
        nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
        slap.connect(bp);
        bp.connect(nGain);
        nGain.connect(musicOut);
        slap.start(time);
        slap.stop(time + 0.06);
      }
    }

    // 3. Chimta / Ghungroo Percussion on off-beats
    if (step % 2 === 1 && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6200;
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.032, time);
      hGain.gain.exponentialRampToValueAtTime(0.001, time + 0.032);
      src.connect(hp);
      hp.connect(hGain);
      hGain.connect(musicOut);
      src.start(time);
      src.stop(time + 0.038);
    }

    // 4. Driving Arcade Bassline (E2 - F2 - G#2 - A2)
    const bassPattern = [
      82.41, 0, 82.41, 87.31,
      82.41, 0, 103.83, 87.31,
      82.41, 0, 110.0, 103.83,
      87.31, 0, 73.42, 82.41,
    ];
    const bassFreq = bassPattern[s16];
    if (bassFreq > 0) {
      const bass = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const bGain = ctx.createGain();
      bass.type = 'sawtooth';
      bass.frequency.setValueAtTime(bassFreq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.isClimax ? 820 : 540, time);
      bGain.gain.setValueAtTime(0.075, time);
      bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
      bass.connect(filter);
      filter.connect(bGain);
      bGain.connect(musicOut);
      bass.start(time);
      bass.stop(time + 0.12);
    }

    // 5. Punchy Desi Raag Bhairav / Phrygian Dominant Lead Riff (32-step heroic Indian arcade hook)
    const leadPattern = [
      329.63, 0, 349.23, 415.3,
      440.0, 0, 415.3, 349.23,
      329.63, 349.23, 415.3, 0,
      493.88, 440.0, 415.3, 349.23,
      329.63, 0, 415.3, 440.0,
      523.25, 0, 493.88, 440.0,
      415.3, 440.0, 349.23, 329.63,
      293.66, 0, 349.23, 329.63,
    ];
    const leadFreq = leadPattern[step];
    if (leadFreq > 0) {
      const osc = ctx.createOscillator();
      const lFilter = ctx.createBiquadFilter();
      const lGain = ctx.createGain();
      osc.type = 'square';
      const octaveBoost = this.isClimax ? 2.0 : 1.0;
      osc.frequency.setValueAtTime(leadFreq * octaveBoost, time);
      lFilter.type = 'bandpass';
      lFilter.frequency.setValueAtTime(1450, time);
      lFilter.Q.value = 1.4;
      lGain.gain.setValueAtTime(0.055, time);
      lGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
      osc.connect(lFilter);
      lFilter.connect(lGain);
      lGain.connect(musicOut);
      osc.start(time);
      osc.stop(time + 0.12);
    }
  }

  private playFilteredNoise(
    duration: number,
    volume: number,
    startHz: number,
    endHz: number,
    delay = 0,
    q = 1.1
  ): void {
    const ctx = this.ctx;
    if (!ctx || this.sfxMuted || !this.noiseBuffer) return;
    const now = ctx.currentTime + delay;

    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startHz, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, endHz), now + duration);
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain || ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }
}

export const soundManager = new SoundManager();
export const soundEngine = soundManager;
