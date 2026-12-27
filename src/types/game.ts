export type FighterId =
  | 'sourav_joshi'
  | 'gamerfleet'
  | 'scout_sniper'
  | 'triggered_insaan'
  | 'techno_gamerz'
  | 'total_gaming'
  | 'mythpat'
  | 'carryminati'
  | 'dhruv_explainer'
  | 'bb_ki_vines'
  | 'ashish_sketch'
  | 'round2_squad'
  | 'mortal_clutch'
  | 'slayy_duo'
  | 'samay_chess'
  | 'geeky_tech';

export type ArenaId = 'creator_studio' | 'gaming_expo' | 'mumbai_rooftop';

export interface FighterStats {
  speed: number; // 1 - 10
  power: number; // 1 - 10
  defense: number; // 1 - 10
  range: number; // 1 - 10
  massKg: number;
}

export interface RealFaceCrop {
  imageUrl: string;
  sx: number;
  sy: number;
  size: number;
  portraitSx?: number;
  portraitSy?: number;
  portraitSize?: number;
}

export interface FighterConfig {
  id: FighterId;
  name: string;
  handle: string;
  outfitSummary: string;
  superName: string;
  introLine: string; // Round Start dialogue
  tauntLine: string; // Mid-Fight Taunt dialogue
  superLine: string; // Special Move dialogue
  superAudioUrl?: string; // Optional real voice clip played on Super activation
  koLine: string; // Victory dialogue
  voicePitch: number;
  voiceRate: number;
  superDesc: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinColor: string;
  hairColor: string;
  realFaceCrop?: RealFaceCrop;
  hudPortrait?: RealFaceCrop;
  stats: FighterStats;
}

export interface ArenaConfig {
  id: ArenaId;
  name: string;
  subtitle: string;
  skyColor: string;
  fogColor: string;
}

export type GameScreen = 'title' | 'select' | 'match';

export type MatchMode =
  | 'versus_ai'
  | 'online_2p'
  | 'mission'
  | 'training'
  | 'tournament'
  | 'daily_fight'
  | 'boss_event';

export type OnlineRole = 'host' | 'guest';

export type OnlineActionType = 'punch' | 'kick' | 'grab' | 'super';

export type OnlineReactionId = 'gg' | 'nice_kick' | 'one_more' | 'wow';

export interface OnlineReactionEvent {
  id: OnlineReactionId;
  text: string;
  fromRole: OnlineRole;
  seq: number;
}

export interface OnlineMatchInfo {
  role: OnlineRole;
  roomCode: string;
  arenaId: ArenaId;
  p1FighterId: FighterId;
  p2FighterId: FighterId;
}

export interface OnlineFighterSync {
  x: number;
  y: number;
  vx: number;
  vy: number;
  health: number;
  maxHealth: number;
  superMeter: number;
  combo: number;
  comboDamage: number;
  roundsWon: number;
  action: ActionState;
  actionTimer: number;
  actionDuration: number;
  isBlocking: boolean;
  facingYaw: number;
}

export interface OnlineStateSync {
  phase: 'intro' | 'fighting' | 'round_end' | 'match_end';
  round: number;
  timerSeconds: number;
  bannerText: string;
  winnerIndex: 0 | 1 | null;
  winReason: 'KO' | 'TIME' | null;
  p1: OnlineFighterSync;
  p2: OnlineFighterSync;
}

export type AIDifficulty = 'easy' | 'medium' | 'hard' | 'impossible';

export type MissionId =
  | 'silver'
  | 'gold'
  | 'diamond'
  | 'ruby'
  | 'red_diamond'
  | 'tigers_eye'
  | 'emerald_crown';

export interface MissionDef {
  id: MissionId;
  tierName: string;
  subsLabel: string;
  opponentsCount: number;
  difficulty: AIDifficulty;
  requiredSupers: number;
  hasBoss: boolean;
  bossHpMultiplier?: number;
  accentColor?: string;
  rewardLabel: string;
  description: string;
}

export interface DailyTournamentReward {
  id: string;
  dateKey: string;
  titleName: string;
  trophyName: string;
  arenaId: ArenaId;
  accentColor: string;
  description: string;
}

export interface ActiveTournamentRun {
  dateKey: string;
  playerId: FighterId;
  roundIndex: 0 | 1 | 2 | 3;
  roundNames: [string, string, string, string];
  opponents: [FighterId, FighterId, FighterId, FighterId];
  bracketRounds: FighterId[][];
  reward: DailyTournamentReward;
  completed: boolean;
}

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  sfxVolume: number;
  musicVolume: number;
  voiceVolume: number;
  targetFps: 30 | 60 | 120;
  showFpsCounter: boolean;
  graphicsQuality: GraphicsQuality;
  cameraShakeEnabled: boolean;
}

export interface ProgressionState {
  unlockedSilver: boolean;
  unlockedGold: boolean;
  unlockedDiamond: boolean;
  unlockedRuby: boolean;
  unlockedRedDiamond: boolean;
  unlockedTigersEye: boolean;
  unlockedEmeraldCrown: boolean;
  useSilverTrail: boolean;
  useGoldenSparks: boolean;
  diamondSkinsEnabled: boolean;
  useRubySparks: boolean;
  redDiamondSkinsEnabled: boolean;
  useTigersEyeTrail: boolean;
  useEmeraldAura: boolean;
  unlockedTitles?: string[];
  equippedTitle?: string | null;
  unlockedBonusTrophies?: string[];
  completedTournamentDates?: string[];
  tournamentWins?: number;
}

export interface ComboChallengeDef {
  id: string;
  title: string;
  subtitle: string;
  sequenceLabels: string[];
  targetHits: number;
  targetDamage: number;
  requiresSuper?: boolean;
  hint: string;
}

export interface TrainingHudState {
  challengeIndex: number;
  completedIds: string[];
  bestCombo: number;
  bestDamage: number;
  lastHitDamage: number;
  justCompletedTitle: string | null;
}

export interface ActiveMissionRun {
  missionId: MissionId;
  stageIndex: number;
  opponents: FighterId[];
  supersLanded: number;
}

export type ActionState =
  | 'idle'
  | 'move'
  | 'jump'
  | 'crouch'
  | 'dash'
  | 'punch1'
  | 'punch2'
  | 'punch3'
  | 'kick'
  | 'sweep'
  | 'grab'
  | 'super'
  | 'block'
  | 'hitstun'
  | 'grabbed'
  | 'knockdown'
  | 'victory';

export interface FighterHudState {
  id: FighterId;
  name: string;
  handle: string;
  health: number;
  maxHealth: number;
  superMeter: number; // 0 - 100
  combo: number;
  comboDamage: number;
  roundsWon: number;
  action: ActionState;
  isBlocking: boolean;
  isInvulnerable?: boolean;
  isBoss: boolean;
}

export type BubbleKind = 'start' | 'taunt' | 'special' | 'victory';

export interface FighterSpeechBubble {
  visible: boolean;
  kind: BubbleKind;
  speakerName: string;
  superTitle: string;
  text: string;
  accentColor: string;
  xPct: number;
  yPct: number;
}

export interface HitCalloutState {
  text: string;
  color: string;
  id: number;
}

export interface FloatingMoveCallout {
  id: number;
  text: string;
  color: string;
  kind: 'move' | 'patki' | 'block' | 'counter' | 'super';
  xPct: number;
  yPct: number;
}

export interface MatchHudSnapshot {
  phase: 'intro' | 'fighting' | 'round_end' | 'match_end';
  round: number;
  timerSeconds: number;
  bannerText: string;
  liveTicker: string;
  trollComment: string;
  winnerIndex: 0 | 1 | null;
  winReason: 'KO' | 'TIME' | null;
  p1: FighterHudState;
  p2: FighterHudState;
  fighterBubbles: [FighterSpeechBubble, FighterSpeechBubble];
  hitCallout: HitCalloutState | null;
  floatingCallouts?: FloatingMoveCallout[];
  superFreezeActive?: boolean;
  superBannerTitle?: string;
  superBannerAccent?: string;
  superCasterIndex?: 0 | 1;
  koOutcomeLabel?: string;
  showMatchSummary?: boolean;
  missionSupersLanded: number;
  isFinalBlow: boolean;
  koReplayActive?: boolean;
  winnerTauntName?: string;
  winnerTauntEmoji?: string;
  training?: TrainingHudState;
}
