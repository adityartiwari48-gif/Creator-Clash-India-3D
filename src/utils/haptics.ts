export type HapticKind = 'light' | 'medium' | 'heavy' | 'knockdown' | 'ko' | 'block';

const PATTERNS: Record<HapticKind, number | number[]> = {
  light: 12,
  medium: 22,
  heavy: 38,
  block: 14,
  knockdown: [30, 28, 45],
  ko: [60, 40, 90, 40, 120],
};

let lastHapticAt = 0;

export function triggerHaptic(kind: HapticKind): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  // Rate-limit light taps slightly so rapid combos stay crisp instead of buzzing continuously
  const minGap = kind === 'ko' || kind === 'knockdown' ? 0 : 45;
  if (now - lastHapticAt < minGap) return;
  lastHapticAt = now;
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // Ignore blocked vibration calls (e.g. before user gesture)
  }
}
