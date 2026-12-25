export interface HitEffectDef {
  id: string;
  name: string;
  description: string;
  priceCoins: number;
  accentColor: string;
  colors: string[];
  ringColor: string;
  sparkCountBonus: number;
  scaleBoost: number;
}

export const HIT_EFFECTS: HitEffectDef[] = [
  {
    id: 'default',
    name: 'Classic Sparks',
    description: 'Crisp blue-white clash sparks on every punch & kick.',
    priceCoins: 0,
    accentColor: '#38bdf8',
    colors: ['#38bdf8', '#e0f2fe', '#facc15'],
    ringColor: '#38bdf8',
    sparkCountBonus: 0,
    scaleBoost: 1.0,
  },
  {
    id: 'flame_fist',
    name: 'Flame Fist',
    description: 'Blazing saffron, orange & crimson fire bursts.',
    priceCoins: 350,
    accentColor: '#fb923c',
    colors: ['#f97316', '#facc15', '#ef4444', '#fff7ed'],
    ringColor: '#f97316',
    sparkCountBonus: 8,
    scaleBoost: 1.25,
  },
  {
    id: 'cyber_lightning',
    name: 'Cyber Lightning',
    description: 'High-voltage cyan & electric violet shock arcs.',
    priceCoins: 500,
    accentColor: '#22d3ee',
    colors: ['#22d3ee', '#a855f7', '#ffffff', '#38bdf8'],
    ringColor: '#22d3ee',
    sparkCountBonus: 10,
    scaleBoost: 1.3,
  },
  {
    id: 'holi_splash',
    name: 'Holi Gulal Splash',
    description: 'Vibrant magenta, yellow, lime & turquoise bursts.',
    priceCoins: 450,
    accentColor: '#f472b6',
    colors: ['#ec4899', '#facc15', '#4ade80', '#22d3ee', '#a855f7'],
    ringColor: '#ec4899',
    sparkCountBonus: 12,
    scaleBoost: 1.28,
  },
  {
    id: 'royal_gold',
    name: 'Royal Gold Impact',
    description: 'Heavy gleaming gold & amber champion shockwaves.',
    priceCoins: 750,
    accentColor: '#facc15',
    colors: ['#facc15', '#f59e0b', '#fef08a', '#ffffff'],
    ringColor: '#facc15',
    sparkCountBonus: 12,
    scaleBoost: 1.35,
  },
  {
    id: 'shadow_crimson',
    name: 'Crimson Blade',
    description: 'Intense ruby red & dark magenta strike flashes.',
    priceCoins: 650,
    accentColor: '#fb7185',
    colors: ['#e11d48', '#fb7185', '#9333ea', '#fecdd3'],
    ringColor: '#e11d48',
    sparkCountBonus: 10,
    scaleBoost: 1.32,
  },
];

export interface ShopEffectsSaveState {
  ownedHitIds: string[];
  equippedHitId: string;
}

const DEFAULT_FX_STATE: ShopEffectsSaveState = {
  ownedHitIds: ['default'],
  equippedHitId: 'default',
};

function storageKey(uid: string): string {
  return `cci3d_shop_fx_v1_${uid || 'guest'}`;
}

export function getHitEffectById(id: string | null | undefined): HitEffectDef {
  return HIT_EFFECTS.find((h) => h.id === id) ?? HIT_EFFECTS[0];
}

export function loadShopEffectsSave(uid: string): ShopEffectsSaveState {
  try {
    const raw = localStorage.getItem(storageKey(uid));
    if (!raw) return { ...DEFAULT_FX_STATE };
    const parsed = JSON.parse(raw) as Partial<ShopEffectsSaveState>;
    const ownedHitIds = Array.isArray(parsed.ownedHitIds)
      ? Array.from(new Set(['default', ...parsed.ownedHitIds.filter((x) => typeof x === 'string')]))
      : ['default'];
    const equippedHitId =
      typeof parsed.equippedHitId === 'string' && HIT_EFFECTS.some((h) => h.id === parsed.equippedHitId)
        ? parsed.equippedHitId
        : 'default';
    return { ownedHitIds, equippedHitId };
  } catch {
    return { ...DEFAULT_FX_STATE };
  }
}

export function saveShopEffectsSave(uid: string, state: ShopEffectsSaveState): void {
  try {
    localStorage.setItem(storageKey(uid), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
