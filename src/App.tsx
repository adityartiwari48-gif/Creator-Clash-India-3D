import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AIDifficulty,
  ActiveMissionRun,
  ActiveTournamentRun,
  ArenaId,
  DailyTournamentReward,
  FighterId,
  GameScreen,
  GameSettings,
  MatchHudSnapshot,
  MatchMode,
  MissionId,
  OnlineReactionEvent,
  OnlineReactionId,
  OnlineRole,
  ProgressionState,
} from './types/game';
import {
  MISSIONS,
  YOUTUBER_ROSTER,
  buildDailyTournamentBracket,
  buildMissionOpponents,
  getDailyDateKey,
  getFighterById,
} from './data/presets';
import { GameEngine } from './engine/GameEngine';
import {
  JOSHU_AVATURN_GLB_URL,
  FLEETU_AVATURN_GLB_URL,
  SCOUT_AVATURN_GLB_URL,
  TRIGU_AVATURN_GLB_URL,
  UJJWAL_AVATURN_GLB_URL,
  AJJU_AVATURN_GLB_URL,
  MYTHU_AVATURN_GLB_URL,
  CARRY_AVATURN_GLB_URL,
  DHRUVU_AVATURN_GLB_URL,
  ASHU_AVATURN_GLB_URL,
  SAMAYU_AVATURN_GLB_URL,
  BHUVANU_AVATURN_GLB_URL,
  ABHYU_AVATURN_GLB_URL,
  FUKRU_AVATURN_GLB_URL,
  preloadAvaturnGlb,
  queuePreloadAvaturnGlbs,
} from './engine/avaturnRig';
import { LoadingSplashScreen } from './components/LoadingSplashScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { preloadAllFighterPortraits } from './utils/facePortrait';
import { TitleScreen } from './components/TitleScreen';
import { CharacterSelectScreen } from './components/CharacterSelectScreen';
import { MissionsModal } from './components/MissionsModal';
import { QuestsModal } from './components/QuestsModal';
import {
  DailyFightMatchup,
  QuestDefinition,
  QuestSaveData,
  QuestStatKey,
  getClaimableRewardCount,
  getLevelInfo,
  getTodayQuestDateKey,
  loadQuestSave,
  recordQuestStat,
  saveQuestSave,
} from './data/quests';
import {
  EngagementSaveData,
  WEEKLY_CHALLENGES,
  WEEKLY_COMPLETION_CHEST_COINS,
  WEEKLY_COMPLETION_CHEST_XP,
  WeeklyChallengeDef,
  getDailyRivalBounty,
  getHappyHourStatus,
  getWeekendEventStatus,
  getWeeklyClaimableCount,
  getWinStreakBonusCoins,
  loadEngagementSave,
  recordWeeklyStat,
  saveEngagementSave,
} from './data/engagement';
import {
  HIT_EFFECTS,
  ShopEffectsSaveState,
  getHitEffectById,
  loadShopEffectsSave,
  saveShopEffectsSave,
} from './data/shopEffects';
import {
  CARD_TIER_REWARDS,
  CardTier,
  ChaosModifierDef,
  DailyRetentionState,
  FRIEND_CHALLENGE_BONUS_COINS,
  FriendDailyChallenge,
  RIVAL_REVENGE_COINS,
  RIVAL_REVENGE_TITLE,
  RIVAL_REVENGE_XP,
  STREAK_REWARDS as RETENTION_STREAK_REWARDS,
  computeStreakClaimStatus,
  getActiveWeekendChaos,
  getTotalRetentionBadgeCount,
  loadDailyRetentionState,
  parseFriendDailyChallenge,
  recordCardCombatStat,
  recordCardMatchResult,
  saveDailyRetentionState,
} from './data/dailyRetention';
import { DailyRetentionModal, RetentionTab } from './components/DailyRetentionModal';
import { TrophyShelfModal } from './components/TrophyShelfModal';
import { TournamentModal } from './components/TournamentModal';
import { PauseMenuModal, PauseMenuTab } from './components/PauseMenuModal';
import { OnlineLobbyView, PlayWithFriendModal } from './components/PlayWithFriendModal';
import { MatchHUD } from './components/MatchHUD';
import { LandscapePrompt } from './components/LandscapePrompt';
import { WelcomeAuthModal } from './components/WelcomeAuthModal';
import { RateUsModal } from './components/RateUsModal';
import { AboutOwnerModal } from './components/AboutOwnerModal';
import { OwnerStatsModal } from './components/OwnerStatsModal';
import { ProfileModal } from './components/ProfileModal';
import { HubTab, ShopRewardsModal } from './components/ShopRewardsModal';
import { FanClubsModal } from './components/FanClubsModal';
import { MonthlyClubResultModal } from './components/MonthlyClubResultModal';
import {
  BossEventDef,
  FriendRequestRecord,
  MetaSaveData,
  MonthlyClubChampion,
  SHOP_TITLES,
  STREAK_REWARDS,
  VICTORY_TAUNTS,
  VictoryTauntId,
  WheelSliceDef,
  YEARLY_CLUB_PRIZES,
  canClaimDailyStreak,
  canSpinDailyWheel,
  computeClubPointsReward,
  computeMatchCoinReward,
  computeYearlyClubStandings,
  getClubName,
  getCurrentSeasonInfo,
  getCurrentWeekKey,
  getNextStreakDay,
  getPreviousMonthKey,
  getSeasonBadge,
  getTauntById,
  loadLocalMetaSave,
  sanitizeMetaSave,
  saveLocalMetaSave,
} from './data/features';
import {
  MatchCategory,
  MatchRecord,
  PlayerProfileData,
  applyMatchToProfile,
  clearLocalMatchHistory,
  computeRpDelta,
  createDefaultProfile,
  loadLocalMatchHistory,
  loadLocalPlayerProfile,
  saveLocalMatchHistory,
  saveLocalPlayerProfile,
} from './data/ranks';
import {
  OnlineConnectionState,
  OnlineTransportMode,
  multiplayerClient,
} from './multiplayer/multiplayerClient';
import { soundManager } from './audio/soundEngine';
import { onAuthStateChanged, User } from '@firebase/auth';
import { auth } from './firebase/config';
import {
  AppSettings,
  DEFAULT_APP_SETTINGS,
  SavedRating,
  addCreatorWarPoints,
  checkGoogleRedirectResult,
  fetchCloudMatchHistory,
  fetchClubYearHistory,
  fetchCreatorWarStandings,
  fetchFriendsPresence,
  isOwnerAdmin,
  loadCloudMetaSave,
  loadCloudRating,
  loadPlayerLeaderboardProfile,
  recordGuestLogin,
  recordMonthlyClubWinner,
  removeFriendRequestOrFriend,
  resendVerificationEmail,
  resetEmailPassword,
  respondFriendRequest,
  saveCloudMatchRecord,
  saveCloudProgression,
  saveCloudMetaSave,
  sendFriendRequest,
  signInWithEmail,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutUser,
  signUpWithEmail,
  submitCloudRating,
  subscribeAppSettings,
  subscribeFriendRequests,
  syncUserProfileAndLoadProgression,
  updateUserPresence,
  upsertLeaderboardProfile,
} from './firebase/services';

const PROGRESSION_STORAGE_KEY = 'creator_clash_india_progression_v1';
const SETTINGS_STORAGE_KEY = 'creator_clash_india_settings_v1';
const AUTH_CHOICE_STORAGE_KEY = 'creator_clash_india_auth_choice_v1';
const GUEST_RATING_STORAGE_KEY = 'creator_clash_india_guest_rating_v1';
const SEEN_CLUB_MONTH_STORAGE_KEY = 'creator_clash_seen_club_month_v1';
const SEEN_CLUB_YEAR_STORAGE_KEY = 'creator_clash_seen_club_year_v1';
const DISMISSED_ANNOUNCEMENT_KEY = 'creator_clash_dismissed_announcement_v1';
const MONTHLY_CLUB_WINNER_BONUS_COINS = 100;

const DEFAULT_SETTINGS: GameSettings = {
  sfxVolume: 85,
  musicVolume: 75,
  voiceVolume: 95,
  targetFps: 60,
  showFpsCounter: true,
  graphicsQuality: 'high',
  cameraShakeEnabled: true,
};

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(next: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
}

const DEFAULT_PROGRESSION: ProgressionState = {
  unlockedSilver: false,
  unlockedGold: false,
  unlockedDiamond: false,
  unlockedRuby: false,
  unlockedRedDiamond: false,
  unlockedTigersEye: false,
  unlockedEmeraldCrown: false,
  useSilverTrail: true,
  useGoldenSparks: true,
  diamondSkinsEnabled: false,
  useRubySparks: true,
  redDiamondSkinsEnabled: false,
  useTigersEyeTrail: true,
  useEmeraldAura: false,
  unlockedTitles: [],
  equippedTitle: null,
  unlockedBonusTrophies: [],
  completedTournamentDates: [],
  tournamentWins: 0,
};

function loadProgression(): ProgressionState {
  try {
    const raw = localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESSION;
    return { ...DEFAULT_PROGRESSION, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROGRESSION;
  }
}

function saveProgression(next: ProgressionState): void {
  try {
    localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
}

const INITIAL_HUD: MatchHudSnapshot = {
  phase: 'intro',
  round: 1,
  timerSeconds: 60,
  bannerText: 'ROUND 1 · 3',
  liveTicker: 'SHOWDOWN: Creators step into the arena!',
  trollComment: '@TrollArmy: Aaj asli tamasha shuru hone wala hai!',
  winnerIndex: null,
  winReason: null,
  missionSupersLanded: 0,
  isFinalBlow: false,
  fighterBubbles: [
    {
      visible: false,
      kind: 'start',
      speakerName: '',
      superTitle: '',
      text: '',
      accentColor: '#f59e0b',
      xPct: 28,
      yPct: 26,
    },
    {
      visible: false,
      kind: 'start',
      speakerName: '',
      superTitle: '',
      text: '',
      accentColor: '#f43f5e',
      xPct: 72,
      yPct: 26,
    },
  ],
  p1: {
    id: YOUTUBER_ROSTER[0].id,
    name: YOUTUBER_ROSTER[0].name,
    handle: YOUTUBER_ROSTER[0].handle,
    health: 120,
    maxHealth: 120,
    superMeter: 0,
    combo: 0,
    comboDamage: 0,
    roundsWon: 0,
    action: 'idle',
    isBlocking: false,
    isBoss: false,
  },
  p2: {
    id: YOUTUBER_ROSTER[4].id,
    name: YOUTUBER_ROSTER[4].name,
    handle: YOUTUBER_ROSTER[4].handle,
    health: 120,
    maxHealth: 120,
    superMeter: 0,
    combo: 0,
    comboDamage: 0,
    roundsWon: 0,
    action: 'idle',
    isBlocking: false,
    isBoss: false,
  },
  hitCallout: null,
};

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const pressedCodesRef = useRef<Set<string>>(new Set());

  const [screen, setScreen] = useState<GameScreen>('title');
  const [p1Id, setP1Id] = useState<FighterId>('sourav_joshi');
  const [p2Id, setP2Id] = useState<FighterId>(() => {
    const others = YOUTUBER_ROSTER.filter((f) => f.id !== 'sourav_joshi');
    return others[Math.floor(Math.random() * others.length)].id;
  });
  const [randomCpu, setRandomCpu] = useState(true);
  const [faceZoom, setFaceZoom] = useState(false);
  const [arenaId, setArenaId] = useState<ArenaId>('mumbai_rooftop');
  const [matchMode, setMatchMode] = useState<MatchMode>('versus_ai');
  const [difficulty, setDifficulty] = useState<AIDifficulty>('hard');
  const [progression, setProgression] = useState<ProgressionState>(() => loadProgression());

  const [bootLoading, setBootLoading] = useState(true);
  const [bootProgress, setBootProgress] = useState(12);
  const [bootStatus, setBootStatus] = useState('Building 3D showdown arena...');

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [liveFps, setLiveFps] = useState<number>(60);
  const [showPauseMenu, setShowPauseMenu] = useState(false);
  const [pauseInitialTab, setPauseInitialTab] = useState<PauseMenuTab>('pause');

  const [showMissions, setShowMissions] = useState(false);
  const [showTrophies, setShowTrophies] = useState(false);
  const [showTournament, setShowTournament] = useState(false);
  const [missionRun, setMissionRun] = useState<ActiveMissionRun | null>(null);
  const [newlyUnlockedTier, setNewlyUnlockedTier] = useState<MissionId | null>(null);
  const [tournamentRun, setTournamentRun] = useState<ActiveTournamentRun | null>(null);
  const [newlyUnlockedTournamentReward, setNewlyUnlockedTournamentReward] =
    useState<DailyTournamentReward | null>(null);

  const [onlineLobbyView, setOnlineLobbyView] = useState<OnlineLobbyView>(null);
  const [hostedRoomCode, setHostedRoomCode] = useState<string | null>(null);
  const [isHostingRoom, setIsHostingRoom] = useState(false);
  const [onlineConnectionState, setOnlineConnectionState] = useState<OnlineConnectionState>('idle');
  const [onlineTransport, setOnlineTransport] = useState<OnlineTransportMode>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [activeOnlineRoomCode, setActiveOnlineRoomCode] = useState<string | null>(null);
  const [localPlayerIndex, setLocalPlayerIndex] = useState<0 | 1>(0);
  const [opponentRematchReady, setOpponentRematchReady] = useState(false);
  const [opponentLeftMessage, setOpponentLeftMessage] = useState<string | null>(null);

  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [hud, setHud] = useState<MatchHudSnapshot>(INITIAL_HUD);

  // Google Sign-In / Auth enabled
  const ENABLE_SIGN_IN = true;
  const [authReady, setAuthReady] = useState(!ENABLE_SIGN_IN);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authChoiceMade, setAuthChoiceMade] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(AUTH_CHOICE_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [verifyBannerDismissed, setVerifyBannerDismissed] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyStatusMsg, setVerifyStatusMsg] = useState<string | null>(null);
  const [showRateUs, setShowRateUs] = useState(false);
  const [showAboutOwner, setShowAboutOwner] = useState(false);
  const [showOwnerStats, setShowOwnerStats] = useState(false);
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [dismissedAnnouncementId, setDismissedAnnouncementId] = useState<string>(() => {
    try {
      return localStorage.getItem(DISMISSED_ANNOUNCEMENT_KEY) || '';
    } catch {
      return '';
    }
  });
  useEffect(() => {
    const unsub = subscribeAppSettings((next) => {
      setAppSettings(next);
    });
    return () => unsub();
  }, []);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfileData>(() =>
    createDefaultProfile('guest', 'Guest', null)
  );
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>(() =>
    loadLocalMatchHistory('guest')
  );
  const [showQuests, setShowQuests] = useState(false);
  const [questData, setQuestData] = useState<QuestSaveData>(() => loadQuestSave('guest'));
  const [activeDailyFight, setActiveDailyFight] = useState<DailyFightMatchup | null>(null);
  const activeDailyFightRef = useRef<DailyFightMatchup | null>(null);
  activeDailyFightRef.current = activeDailyFight;
  const [metaData, setMetaData] = useState<MetaSaveData>(() => loadLocalMetaSave('guest'));
  const metaDataRef = useRef<MetaSaveData>(metaData);
  metaDataRef.current = metaData;
  const [showShopHub, setShowShopHub] = useState(false);
  const [shopHubInitialTab, setShopHubInitialTab] = useState<HubTab>('shop');
  const [showFanClubs, setShowFanClubs] = useState(false);
  const [monthlyWinner, setMonthlyWinner] = useState<MonthlyClubChampion | null>(null);
  const fetchedClubMonthRef = useRef<string | null>(null);
  const [monthlyClubResult, setMonthlyClubResult] = useState<{
    champion: MonthlyClubChampion;
    playerWon: boolean;
    bonusJustAwarded: boolean;
  } | null>(null);
  const [yearlyClubReward, setYearlyClubReward] = useState<{
    year: number;
    rank: 1 | 2 | 3;
    clubId: FighterId;
    prizeCoins: number;
  } | null>(null);
  const [friendRequests, setFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [friendsPresence, setFriendsPresence] = useState<Record<string, number>>({});
  const [cloudMetaLoadedUid, setCloudMetaLoadedUid] = useState<string | null>(null);
  const checkedClubYearRef = useRef<string | null>(null);
  const [lastMatchCoinReward, setLastMatchCoinReward] = useState(0);
  const [engagementData, setEngagementData] = useState<EngagementSaveData>(() =>
    loadEngagementSave('guest')
  );
  const engagementDataRef = useRef<EngagementSaveData>(engagementData);
  engagementDataRef.current = engagementData;
  const [fxState, setFxState] = useState<ShopEffectsSaveState>(() =>
    loadShopEffectsSave('guest')
  );
  const fxStateRef = useRef<ShopEffectsSaveState>(fxState);
  fxStateRef.current = fxState;
  const [showDailyHub, setShowDailyHub] = useState(false);
  const [dailyHubTab, setDailyHubTab] = useState<RetentionTab>('streak');
  const [retentionState, setRetentionState] = useState<DailyRetentionState>(() =>
    loadDailyRetentionState('guest')
  );
  const retentionStateRef = useRef<DailyRetentionState>(retentionState);
  retentionStateRef.current = retentionState;
  const activeRivalMatchRef = useRef<boolean>(false);
  const activeFriendChallengeRef = useRef<FriendDailyChallenge | null>(null);
  const activeChaosOverrideRef = useRef<ChaosModifierDef | null>(null);
  const activeBossEventRef = useRef<BossEventDef | null>(null);
  const dailyRewardReady = canClaimDailyStreak(metaData) || canSpinDailyWheel(metaData);
  const questClaimableCount =
    getClaimableRewardCount(questData) + getWeeklyClaimableCount(engagementData);
  const playerLevelInfo = getLevelInfo(questData.totalXp);

  const persistEngagementData = useCallback(
    (updater: (prev: EngagementSaveData) => EngagementSaveData) => {
      const uid = authUserRef.current?.uid || 'guest';
      setEngagementData((prev) => {
        const next = updater(prev);
        engagementDataRef.current = next;
        saveEngagementSave(uid, next);
        return next;
      });
    },
    []
  );

  const persistFxState = useCallback(
    (updater: (prev: ShopEffectsSaveState) => ShopEffectsSaveState) => {
      const uid = authUserRef.current?.uid || 'guest';
      setFxState((prev) => {
        const next = updater(prev);
        fxStateRef.current = next;
        saveShopEffectsSave(uid, next);
        engineRef.current?.setPlayerHitEffect(getHitEffectById(next.equippedHitId));
        return next;
      });
    },
    []
  );

  const persistRetentionState = useCallback(
    (updater: (prev: DailyRetentionState) => DailyRetentionState) => {
      const uid = authUserRef.current?.uid || 'guest';
      setRetentionState((prev) => {
        const next = updater(prev);
        retentionStateRef.current = next;
        saveDailyRetentionState(uid, next);
        return next;
      });
    },
    []
  );

  // Detect ?challenge=CCI-... invite link on first boot
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const rawParam = new URLSearchParams(window.location.search).get('challenge');
      if (!rawParam) return;
      const parsed = parseFriendDailyChallenge(rawParam);
      if (!parsed) return;
      persistRetentionState((prev) => ({ ...prev, activeChallenge: parsed }));
      setDailyHubTab('challenge');
      setShowDailyHub(true);
    } catch {
      // ignore invalid URL params
    }
  }, [persistRetentionState]);

  const persistMetaData = useCallback((updater: (prev: MetaSaveData) => MetaSaveData) => {
    const uid = authUserRef.current?.uid || 'guest';
    setMetaData((prev) => {
      const next = sanitizeMetaSave(updater(prev));
      metaDataRef.current = next;
      saveLocalMetaSave(uid, next);
      const activeUser = authUserRef.current;
      if (activeUser && activeUser.emailVerified) {
        void saveCloudMetaSave(activeUser, next).catch(() => {
          // non-fatal
        });
      }
      return next;
    });
  }, []);

  const trackQuestStat = useCallback(
    (stat: QuestStatKey, amount = 1) => {
      const uid = authUserRef.current?.uid || 'guest';
      setQuestData((prev) => {
        const next = recordQuestStat(prev, stat, amount);
        saveQuestSave(uid, next);
        return next;
      });
      if (stat === 'win' || stat === 'super' || stat === 'hit' || stat === 'combo5') {
        persistEngagementData((prev) => recordWeeklyStat(prev, stat, amount));
      } else if (stat === 'sweep' || stat === 'uppercut' || stat === 'air_attack') {
        persistEngagementData((prev) => recordWeeklyStat(prev, 'special', amount));
      }
      if (stat === 'super' || stat === 'combo5') {
        const activeP1 = p1IdRef.current;
        persistRetentionState((prev) => recordCardCombatStat(prev, activeP1, stat));
      }
    },
    [persistEngagementData, persistRetentionState]
  );

  const applyQuestReward = useCallback(
    (item: QuestDefinition, kind: 'daily' | 'achievement') => {
      const uid = authUserRef.current?.uid || 'guest';
      setQuestData((prev) => {
        if (kind === 'daily' && prev.dailyClaimedIds.includes(item.id)) return prev;
        if (kind === 'achievement' && prev.achievementClaimedIds.includes(item.id)) return prev;
        const next: QuestSaveData = {
          ...prev,
          totalXp: prev.totalXp + item.xpReward,
          dailyClaimedIds:
            kind === 'daily' ? [...prev.dailyClaimedIds, item.id] : prev.dailyClaimedIds,
          achievementClaimedIds:
            kind === 'achievement'
              ? [...prev.achievementClaimedIds, item.id]
              : prev.achievementClaimedIds,
        };
        saveQuestSave(uid, next);
        return next;
      });
      if (item.rpBonus && item.rpBonus > 0) {
        const cur = playerProfileRef.current;
        const nextRp = cur.rp + item.rpBonus;
        const nextProf: PlayerProfileData = {
          ...cur,
          rp: nextRp,
          bestRp: Math.max(cur.bestRp, nextRp),
        };
        playerProfileRef.current = nextProf;
        setPlayerProfile(nextProf);
        saveLocalPlayerProfile(nextProf);
        const activeUser = authUserRef.current;
        if (activeUser && activeUser.emailVerified) {
          void upsertLeaderboardProfile(activeUser, nextProf).catch(() => {
            // non-fatal
          });
        }
      }
    },
    []
  );
  const [onlineReaction, setOnlineReaction] = useState<OnlineReactionEvent | null>(null);
  const reactionSeqRef = useRef(0);
  const reactionTimerRef = useRef<number | null>(null);

  const showReactionBanner = useCallback((id: OnlineReactionId, fromRole: OnlineRole) => {
    const labels: Record<OnlineReactionId, string> = {
      gg: 'GG!',
      nice_kick: 'Nice kick!',
      one_more: 'One more!',
      wow: 'Whoa!',
    };
    reactionSeqRef.current += 1;
    setOnlineReaction({ id, text: labels[id], fromRole, seq: reactionSeqRef.current });
    if (reactionTimerRef.current !== null) window.clearTimeout(reactionTimerRef.current);
    reactionTimerRef.current = window.setTimeout(() => {
      setOnlineReaction(null);
      reactionTimerRef.current = null;
    }, 3200);
  }, []);

  const handleSendReaction = useCallback(
    (id: OnlineReactionId) => {
      const myRole: OnlineRole = localPlayerIndex === 1 ? 'guest' : 'host';
      multiplayerClient.sendReaction(id);
      showReactionBanner(id, myRole);
    },
    [localPlayerIndex, showReactionBanner]
  );
  const ownerAccess = isOwnerAdmin(authUser);
  const effectiveOwnedHitIds = useMemo(
    () => (ownerAccess ? HIT_EFFECTS.map((h) => h.id) : fxState.ownedHitIds),
    [ownerAccess, fxState.ownedHitIds]
  );
  const effectiveMetaData = useMemo<MetaSaveData>(() => {
    if (!ownerAccess) return metaData;
    return {
      ...metaData,
      coins: 999999,
      ownedShopTitles: Array.from(
        new Set([...metaData.ownedShopTitles, ...SHOP_TITLES.map((t) => t.id)])
      ),
      ownedTaunts: Array.from(
        new Set([...metaData.ownedTaunts, ...VICTORY_TAUNTS.map((t) => t.id)])
      ),
    };
  }, [ownerAccess, metaData]);
  const [savedRating, setSavedRating] = useState<SavedRating | null>(() => {
    try {
      const raw = localStorage.getItem(GUEST_RATING_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedRating) : null;
    } catch {
      return null;
    }
  });
  const authUserRef = useRef<User | null>(authUser);
  authUserRef.current = authUser;

  const missionRunRef = useRef<ActiveMissionRun | null>(missionRun);
  missionRunRef.current = missionRun;
  const tournamentRunRef = useRef<ActiveTournamentRun | null>(tournamentRun);
  tournamentRunRef.current = tournamentRun;
  const effectiveProgression = useMemo<ProgressionState>(() => {
    if (!ownerAccess) return progression;
    return {
      ...progression,
      unlockedSilver: true,
      unlockedGold: true,
      unlockedDiamond: true,
      unlockedRuby: true,
      unlockedRedDiamond: true,
      unlockedTigersEye: true,
      unlockedEmeraldCrown: true,
      unlockedTitles: Array.from(
        new Set([...(progression.unlockedTitles || []), ...SHOP_TITLES.map((t) => t.name)])
      ),
    };
  }, [ownerAccess, progression]);
  const progressionRef = useRef<ProgressionState>(progression);
  progressionRef.current = progression;
  const effectiveProgressionRef = useRef<ProgressionState>(effectiveProgression);
  effectiveProgressionRef.current = effectiveProgression;
  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;
  const showPauseMenuRef = useRef<boolean>(showPauseMenu);
  showPauseMenuRef.current = showPauseMenu;
  const matchModeRef = useRef<MatchMode>(matchMode);
  matchModeRef.current = matchMode;
  const p1IdRef = useRef<FighterId>(p1Id);
  p1IdRef.current = p1Id;
  const p2IdRef = useRef<FighterId>(p2Id);
  p2IdRef.current = p2Id;
  const difficultyRef = useRef<AIDifficulty>(difficulty);
  difficultyRef.current = difficulty;
  const localPlayerIndexRef = useRef<0 | 1>(localPlayerIndex);
  localPlayerIndexRef.current = localPlayerIndex;
  const hudRef = useRef<MatchHudSnapshot>(hud);
  hudRef.current = hud;
  const playerProfileRef = useRef<PlayerProfileData>(playerProfile);
  playerProfileRef.current = playerProfile;
  const activeOnlineRoomCodeRef = useRef<string | null>(activeOnlineRoomCode);
  activeOnlineRoomCodeRef.current = activeOnlineRoomCode;

  const p1 = getFighterById(p1Id);
  const p2 = getFighterById(p2Id);

  const persistProgression = useCallback((next: ProgressionState) => {
    saveProgression(next);
    const activeUser = authUserRef.current;
    if (activeUser && activeUser.emailVerified) {
      void saveCloudProgression(activeUser, next).catch(() => {
        // Already logged cleanly via handleFirestoreError
      });
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const prevMonthKey = getPreviousMonthKey();
    if (fetchedClubMonthRef.current === prevMonthKey) return;
    fetchedClubMonthRef.current = prevMonthKey;
    const monthNow = getCurrentSeasonInfo().seasonKey;
    let cancelled = false;
    void fetchCreatorWarStandings(monthNow, prevMonthKey)
      .then(({ prevChampion }) => {
        if (cancelled) {
          fetchedClubMonthRef.current = null;
          return;
        }
        // Always replace any older month's winner with the strictly previous month's winner (or null)
        setMonthlyWinner(prevChampion);
        const activeUser = authUserRef.current;
        if (prevChampion && activeUser && activeUser.emailVerified) {
          void recordMonthlyClubWinner(activeUser, prevChampion);
        }
      })
      .catch(() => {
        if (!cancelled) {
          fetchedClubMonthRef.current = null;
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authReady]);

  // Archive monthly champion once user finishes signing in if fetch ran earlier
  useEffect(() => {
    if (!monthlyWinner || !authUser || !authUser.emailVerified) return;
    void recordMonthlyClubWinner(authUser, monthlyWinner);
  }, [monthlyWinner, authUser]);

  // Presence heartbeat for signed-in verified users (Online / Offline friend status)
  useEffect(() => {
    if (!authUser || !authUser.emailVerified) return;
    const sendBeat = () => {
      if (document.visibilityState === 'hidden') return;
      void updateUserPresence(authUser);
    };
    sendBeat();
    const interval = window.setInterval(sendBeat, 60_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') sendBeat();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [authUser]);

  // Live friend requests & accepted friends list
  useEffect(() => {
    if (!authUser || !authUser.emailVerified) {
      setFriendRequests([]);
      setFriendsPresence({});
      return;
    }
    return subscribeFriendRequests(authUser, (rows) => {
      setFriendRequests(rows);
    });
  }, [authUser]);

  const refreshFriendsPresence = useCallback(() => {
    const activeUid = authUserRef.current?.uid;
    if (!activeUid) return;
    const acceptedUids = friendRequests
      .filter((r) => r.status === 'accepted')
      .map((r) => (r.fromUid === activeUid ? r.toUid : r.fromUid));
    if (acceptedUids.length === 0) return;
    void fetchFriendsPresence(acceptedUids).then((map) => {
      setFriendsPresence((prev) => ({ ...prev, ...map }));
    });
  }, [friendRequests]);

  useEffect(() => {
    if (!showProfileModal || !authUser || !authUser.emailVerified) return;
    refreshFriendsPresence();
  }, [showProfileModal, authUser, refreshFriendsPresence]);

  // One-time year-end club reward payout (#1 = 5000, #2 = 3000, #3 = 1500 coins) — automatic for top 3 clubs
  useEffect(() => {
    if (
      screen !== 'title' ||
      bootLoading ||
      !authReady ||
      showAuthModal ||
      showFanClubs ||
      showProfileModal ||
      showShopHub ||
      monthlyClubResult ||
      yearlyClubReward
    ) {
      return;
    }
    const needsCloudMeta = Boolean(authUser && authUser.emailVerified);
    if (needsCloudMeta && cloudMetaLoadedUid !== authUser?.uid) return;
    const prevYear = new Date().getFullYear() - 1;
    const accountKey = authUser?.uid || 'guest';
    const checkToken = `${accountKey}:${prevYear}`;
    if (checkedClubYearRef.current === checkToken) return;
    const myClubId = metaDataRef.current.clubId;
    if (!myClubId) return;
    const storageKey = `${SEEN_CLUB_YEAR_STORAGE_KEY}_${accountKey}`;
    try {
      if (localStorage.getItem(storageKey) === String(prevYear)) {
        checkedClubYearRef.current = checkToken;
        return;
      }
    } catch {
      return;
    }
    checkedClubYearRef.current = checkToken;
    let cancelled = false;
    void fetchClubYearHistory(prevYear).then((entries) => {
      if (cancelled || entries.length === 0) return;
      const ranked = computeYearlyClubStandings(entries);
      const idx = ranked.findIndex((c) => c.clubId === myClubId && c.monthsWon > 0);
      try {
        localStorage.setItem(storageKey, String(prevYear));
      } catch {
        // ignore storage errors
      }
      if (idx >= 0 && idx < YEARLY_CLUB_PRIZES.length) {
        const prizeCoins = YEARLY_CLUB_PRIZES[idx];
        persistMetaData((prev) => ({
          ...prev,
          coins: prev.coins + prizeCoins,
        }));
        soundManager.playUnlockFanfare('gold');
        setYearlyClubReward({
          year: prevYear,
          rank: (idx + 1) as 1 | 2 | 3,
          clubId: myClubId,
          prizeCoins,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    screen,
    bootLoading,
    authReady,
    authUser,
    cloudMetaLoadedUid,
    metaData.clubId,
    showAuthModal,
    showFanClubs,
    showProfileModal,
    showShopHub,
    monthlyClubResult,
    yearlyClubReward,
    persistMetaData,
  ]);

  // One-time monthly club winner payout — ONLY #1 club gets automatic +100 coin prize (no 2nd/3rd monthly prizes)
  useEffect(() => {
    if (
      screen !== 'title' ||
      bootLoading ||
      !authReady ||
      showAuthModal ||
      showFanClubs ||
      showProfileModal ||
      showShopHub ||
      monthlyClubResult ||
      !monthlyWinner
    ) {
      return;
    }
    const needsCloudMeta = Boolean(authUser && authUser.emailVerified);
    if (needsCloudMeta && cloudMetaLoadedUid !== authUser?.uid) return;
    const prevMonthKey = getPreviousMonthKey();
    if (monthlyWinner.monthKey !== prevMonthKey) return;
    const accountKey = authUser?.uid || 'guest';
    const storageKey = `${SEEN_CLUB_MONTH_STORAGE_KEY}_${accountKey}`;
    try {
      if (localStorage.getItem(storageKey) === prevMonthKey) {
        return;
      }
      localStorage.setItem(storageKey, prevMonthKey);
    } catch {
      return;
    }
    const playerWon = metaDataRef.current.clubId === monthlyWinner.clubId;
    if (playerWon) {
      persistMetaData((prev) => ({
        ...prev,
        coins: prev.coins + MONTHLY_CLUB_WINNER_BONUS_COINS,
      }));
      soundManager.playUnlockFanfare('gold');
    }
    setMonthlyClubResult({
      champion: monthlyWinner,
      playerWon,
      bonusJustAwarded: playerWon,
    });
  }, [
    screen,
    bootLoading,
    authReady,
    authUser,
    cloudMetaLoadedUid,
    metaData.clubId,
    showAuthModal,
    showFanClubs,
    showProfileModal,
    showShopHub,
    monthlyClubResult,
    monthlyWinner,
    persistMetaData,
  ]);

  useEffect(() => {
    if (!ENABLE_SIGN_IN) return;
    let disposed = false;
    // Safeguard: never let slow/blocked Firebase Auth keep the welcome auth screen frozen
    const readyTimer = window.setTimeout(() => {
      if (!disposed) setAuthReady(true);
    }, 2500);

    const hydrateSignedInUser = (user: User) => {
      setAuthUser(user);
      setAuthReady(true);
      try {
        const provider = user.providerData.some((p) => p.providerId === 'google.com')
          ? 'google'
          : 'email';
        localStorage.setItem(AUTH_CHOICE_STORAGE_KEY, provider);
      } catch {
        // ignore
      }
      setAuthChoiceMade(true);
      setShowAuthModal(false);
      const localProf = loadLocalPlayerProfile(user.uid, user.displayName, user.email);
      setPlayerProfile(localProf);
      playerProfileRef.current = localProf;
      setMatchHistory(loadLocalMatchHistory(user.uid));
      setQuestData(loadQuestSave(user.uid));
      setEngagementData(loadEngagementSave(user.uid));
      const userRet = loadDailyRetentionState(user.uid);
      setRetentionState(userRet);
      retentionStateRef.current = userRet;
      const userFx = loadShopEffectsSave(user.uid);
      setFxState(userFx);
      fxStateRef.current = userFx;
      engineRef.current?.setPlayerHitEffect(getHitEffectById(userFx.equippedHitId));
      const localMeta = loadLocalMetaSave(user.uid);
      setMetaData(localMeta);
      metaDataRef.current = localMeta;
      engineRef.current?.setVictoryTauntStyle(getTauntById(localMeta.equippedTauntId).styleIndex);
      void loadPlayerLeaderboardProfile(user).then((remote) => {
        if (disposed) return;
        if (remote) {
          const mergedProfile: PlayerProfileData = {
            ...localProf,
            ...remote,
            uid: user.uid,
            handle: remote.handle || localProf.handle,
            rp: Math.max(localProf.rp, remote.rp ?? localProf.rp),
            bestRp: Math.max(localProf.bestRp, remote.bestRp ?? localProf.bestRp),
            wins: Math.max(localProf.wins, remote.wins ?? localProf.wins),
            losses: Math.max(localProf.losses, remote.losses ?? localProf.losses),
            played: Math.max(localProf.played, remote.played ?? localProf.played),
            won: Math.max(localProf.won, remote.won ?? localProf.won),
            bestStreak: Math.max(localProf.bestStreak, remote.bestStreak ?? localProf.bestStreak),
          };
          setPlayerProfile(mergedProfile);
          playerProfileRef.current = mergedProfile;
          saveLocalPlayerProfile(mergedProfile);
        } else {
          void upsertLeaderboardProfile(user, localProf).catch(() => {
            // non-fatal
          });
        }
      }).catch(() => {
        // non-fatal
      });
      if (user.emailVerified) {
        void loadCloudMetaSave(user).then((remoteMeta) => {
          if (disposed) return;
          if (!remoteMeta) {
            setCloudMetaLoadedUid(user.uid);
            return;
          }
          const mergedMeta = sanitizeMetaSave({
            ...localMeta,
            ...remoteMeta,
            coins: Math.max(localMeta.coins, remoteMeta.coins ?? 0),
            ownedTaunts: Array.from(new Set([...(localMeta.ownedTaunts || []), ...(remoteMeta.ownedTaunts || [])])),
            ownedShopTitles: Array.from(new Set([...(localMeta.ownedShopTitles || []), ...(remoteMeta.ownedShopTitles || [])])),
            seasonBadges: Array.from(new Set([...(localMeta.seasonBadges || []), ...(remoteMeta.seasonBadges || [])])),
            bossWins: Math.max(localMeta.bossWins, remoteMeta.bossWins ?? 0),
          });
          const curSeason = getCurrentSeasonInfo();
          if (mergedMeta.seasonKey !== curSeason.seasonKey) {
            const earned = getSeasonBadge(localProf.bestRp);
            mergedMeta.seasonBadges = Array.from(
              new Set([...mergedMeta.seasonBadges, `${mergedMeta.seasonKey}: ${earned.emoji} ${earned.label}`])
            );
            mergedMeta.seasonKey = curSeason.seasonKey;
            const softRp =
              localProf.rp > 1000
                ? 1000 + Math.round((localProf.rp - 1000) * 0.5)
                : localProf.rp;
            const resetProf: PlayerProfileData = { ...localProf, rp: softRp };
            setPlayerProfile(resetProf);
            playerProfileRef.current = resetProf;
            saveLocalPlayerProfile(resetProf);
          }
          setMetaData(mergedMeta);
          metaDataRef.current = mergedMeta;
          saveLocalMetaSave(user.uid, mergedMeta);
          engineRef.current?.setVictoryTauntStyle(getTauntById(mergedMeta.equippedTauntId).styleIndex);
          setCloudMetaLoadedUid(user.uid);
        }).catch(() => {
          if (!disposed) setCloudMetaLoadedUid(user.uid);
        });
        void syncUserProfileAndLoadProgression(user, progressionRef.current)
          .then((merged) => {
            if (disposed) return;
            setProgression(merged);
            saveProgression(merged);
          })
          .catch(() => {
            // logged cleanly
          });
        void fetchCloudMatchHistory(user, 40)
          .then((cloudHist) => {
            if (disposed) return;
            if (cloudHist.length > 0) {
              const localHist = loadLocalMatchHistory(user.uid);
              const byId = new Map<string, MatchRecord>();
              for (const r of [...cloudHist, ...localHist]) {
                byId.set(r.id, r);
              }
              const mergedHist = Array.from(byId.values())
                .sort((a, b) => b.createdAtMs - a.createdAtMs)
                .slice(0, 60);
              setMatchHistory(mergedHist);
              saveLocalMatchHistory(user.uid, mergedHist);
            }
          })
          .catch(() => {
            // non-fatal
          });
        void loadCloudRating(user)
          .then((r) => {
            if (!disposed && r) setSavedRating(r);
          })
          .catch(() => {
            // logged cleanly
          });
      }
    };

    void checkGoogleRedirectResult().then((redirectUser) => {
      if (!disposed && redirectUser) {
        hydrateSignedInUser(redirectUser);
      }
    });

    const unsub = onAuthStateChanged(
      auth,
      (user) => {
        window.clearTimeout(readyTimer);
        if (disposed) return;
        if (user) {
          hydrateSignedInUser(user);
        } else {
          setAuthUser(null);
          setAuthReady(true);
        }
      },
      () => {
        window.clearTimeout(readyTimer);
        if (!disposed) setAuthReady(true);
      }
    );
    return () => {
      disposed = true;
      window.clearTimeout(readyTimer);
      unsub();
    };
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    const user = await signInWithGoogle();
    try {
      localStorage.setItem(AUTH_CHOICE_STORAGE_KEY, 'google');
    } catch {
      // ignore
    }
    const localProf = loadLocalPlayerProfile(user.uid, user.displayName, user.email);
    setPlayerProfile(localProf);
    playerProfileRef.current = localProf;
    setMatchHistory(loadLocalMatchHistory(user.uid));
    setQuestData(loadQuestSave(user.uid));
    setEngagementData(loadEngagementSave(user.uid));
    const userRetG = loadDailyRetentionState(user.uid);
    setRetentionState(userRetG);
    retentionStateRef.current = userRetG;
    const userFx = loadShopEffectsSave(user.uid);
    setFxState(userFx);
    fxStateRef.current = userFx;
    engineRef.current?.setPlayerHitEffect(getHitEffectById(userFx.equippedHitId));
    setAuthChoiceMade(true);
    setShowAuthModal(false);
    setAuthUser(user);
  }, []);

  const handleGoogleRedirectSignIn = useCallback(async () => {
    try {
      localStorage.setItem(AUTH_CHOICE_STORAGE_KEY, 'google');
    } catch {
      // ignore
    }
    await signInWithGoogleRedirect();
  }, []);

  const finishAuthenticatedEntry = useCallback((user: User) => {
    try {
      localStorage.setItem(AUTH_CHOICE_STORAGE_KEY, 'email');
    } catch {
      // ignore
    }
    const localProf = loadLocalPlayerProfile(user.uid, user.displayName, user.email);
    setPlayerProfile(localProf);
    playerProfileRef.current = localProf;
    setMatchHistory(loadLocalMatchHistory(user.uid));
    setQuestData(loadQuestSave(user.uid));
    setEngagementData(loadEngagementSave(user.uid));
    const userRetE = loadDailyRetentionState(user.uid);
    setRetentionState(userRetE);
    retentionStateRef.current = userRetE;
    const userFx = loadShopEffectsSave(user.uid);
    setFxState(userFx);
    fxStateRef.current = userFx;
    engineRef.current?.setPlayerHitEffect(getHitEffectById(userFx.equippedHitId));
    setAuthChoiceMade(true);
    setShowAuthModal(false);
    setAuthUser(user);
  }, []);

  const handleEmailSignIn = useCallback(
    async (email: string, password: string) => {
      const user = await signInWithEmail(email, password);
      finishAuthenticatedEntry(user);
    },
    [finishAuthenticatedEntry]
  );

  const handleEmailSignUp = useCallback(
    async (email: string, password: string, displayName: string) => {
      const user = await signUpWithEmail(email, password, displayName);
      finishAuthenticatedEntry(user);
    },
    [finishAuthenticatedEntry]
  );

  const handleResetPassword = useCallback(async (email: string) => {
    await resetEmailPassword(email);
  }, []);

  const handleResendVerification = useCallback(async () => {
    const activeUser = authUserRef.current;
    if (!activeUser || activeUser.emailVerified) return;
    setVerifyBusy(true);
    setVerifyStatusMsg(null);
    try {
      await resendVerificationEmail(activeUser);
      setVerifyStatusMsg('Link sent! Check inbox & spam.');
    } catch {
      setVerifyStatusMsg('Wait a moment before resending.');
    } finally {
      setVerifyBusy(false);
    }
  }, []);

  const handleRefreshVerification = useCallback(async () => {
    const activeUser = authUserRef.current;
    if (!activeUser) return;
    setVerifyBusy(true);
    setVerifyStatusMsg(null);
    try {
      await activeUser.reload();
      const refreshed = auth.currentUser;
      if (refreshed?.emailVerified) {
        await refreshed.getIdToken(true);
        setAuthUser(refreshed);
        setVerifyBannerDismissed(true);
        setVerifyStatusMsg(null);
        void syncUserProfileAndLoadProgression(refreshed, progressionRef.current)
          .then((merged) => {
            setProgression(merged);
            saveProgression(merged);
          })
          .catch(() => {
            // logged cleanly
          });
        void upsertLeaderboardProfile(refreshed, playerProfileRef.current).catch(() => {
          // non-fatal
        });
      } else {
        setVerifyStatusMsg('Not verified yet. Open the link in your email.');
      }
    } catch {
      setVerifyStatusMsg('Could not check right now. Try again.');
    } finally {
      setVerifyBusy(false);
    }
  }, []);

  const handlePlayAsGuest = useCallback(() => {
    try {
      localStorage.setItem(AUTH_CHOICE_STORAGE_KEY, 'guest');
    } catch {
      // ignore
    }
    setAuthChoiceMade(true);
    setShowAuthModal(false);
    if (!authUserRef.current) {
      const guestProf = loadLocalPlayerProfile('guest', 'Guest', null);
      setPlayerProfile(guestProf);
      playerProfileRef.current = guestProf;
    }
    void recordGuestLogin();
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
    } catch {
      // ignore
    }
    setShowOwnerStats(false);
    setShowProfileModal(false);
    setAuthUser(null);
    setPlayerProfile(createDefaultProfile('guest', 'Guest', null));
    setQuestData(loadQuestSave('guest'));
    setEngagementData(loadEngagementSave('guest'));
    const guestRet = loadDailyRetentionState('guest');
    setRetentionState(guestRet);
    retentionStateRef.current = guestRet;
    const guestFx = loadShopEffectsSave('guest');
    setFxState(guestFx);
    fxStateRef.current = guestFx;
    engineRef.current?.setPlayerHitEffect(getHitEffectById(guestFx.equippedHitId));
    setMatchHistory(loadLocalMatchHistory('guest'));
    const guestMeta = loadLocalMetaSave('guest');
    setMetaData(guestMeta);
    metaDataRef.current = guestMeta;
  }, []);

  const handleSaveProfile = useCallback(
    async (nextHandle: string, nextAvatarFighterId: FighterId) => {
      const updated: PlayerProfileData = {
        ...playerProfileRef.current,
        handle: nextHandle,
        avatarFighterId: nextAvatarFighterId,
      };
      setPlayerProfile(updated);
      saveLocalPlayerProfile(updated);
      const activeUser = authUserRef.current;
      if (activeUser) {
        await upsertLeaderboardProfile(activeUser, updated).catch(() => {
          // ignore if offline
        });
      }
    },
    []
  );

  const handleClearMatchHistory = useCallback(() => {
    const uid = authUserRef.current?.uid || 'guest';
    clearLocalMatchHistory(uid);
    setMatchHistory([]);
  }, []);

  const handleSubmitRating = useCallback(async (stars: number, comment: string) => {
    const isPhone =
      typeof navigator !== 'undefined' && /Android.*Mobile|iPhone|iPod/i.test(navigator.userAgent || '');
    const payload: SavedRating = {
      stars: Math.max(1, Math.min(5, Math.round(stars))),
      comment: comment.trim().slice(0, 500),
      platform: isPhone ? 'phone' : 'desktop',
    };
    try {
      localStorage.setItem(GUEST_RATING_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
    setSavedRating(payload);
    const activeUser = authUserRef.current;
    if (activeUser && activeUser.emailVerified) {
      await submitCloudRating(activeUser, payload);
    }
  }, []);

  const pickRandomOpponent = useCallback((excludeId: FighterId, currentP2?: FighterId): FighterId => {
    const pool = YOUTUBER_ROSTER.filter((f) => f.id !== excludeId && f.id !== currentP2);
    const fallback = YOUTUBER_ROSTER.filter((f) => f.id !== excludeId);
    const list = pool.length > 0 ? pool : fallback;
    return list[Math.floor(Math.random() * list.length)].id;
  }, []);

  const handleMatchFinished = useCallback((winnerIndex: 0 | 1, supersLandedInMatch: number) => {
    const modeNow = matchModeRef.current;
    if (modeNow !== 'training') {
      const isGuestOnline = modeNow === 'online_2p' && localPlayerIndexRef.current === 1;
      const localWon = isGuestOnline ? winnerIndex === 1 : winnerIndex === 0;
      const myFighter = isGuestOnline ? p2IdRef.current : p1IdRef.current;
      const oppFighter = isGuestOnline ? p1IdRef.current : p2IdRef.current;
      const snap = hudRef.current;
      const myRounds = isGuestOnline ? snap.p2.roundsWon : snap.p1.roundsWon;
      const oppRounds = isGuestOnline ? snap.p1.roundsWon : snap.p2.roundsWon;

      let category: MatchCategory = 'cpu';
      let modeLabel = 'CPU';
      let opponentLabel = difficultyRef.current.toUpperCase();
      if (modeNow === 'online_2p') {
        category = 'friends';
        modeLabel = 'Friends';
        opponentLabel = activeOnlineRoomCodeRef.current
          ? `Room ${activeOnlineRoomCodeRef.current}`
          : 'Online';
      } else if (modeNow === 'tournament') {
        category = 'ranked';
        modeLabel = 'Ranked';
        opponentLabel = 'Aaj Ka Hungama';
      } else if (modeNow === 'daily_fight') {
        category = 'ranked';
        modeLabel = 'Daily Clash';
        opponentLabel = 'IMPOSSIBLE BOSS';
      } else if (modeNow === 'boss_event') {
        category = 'cpu';
        modeLabel = 'Boss Event';
        opponentLabel = activeBossEventRef.current?.bossTitle || 'WEEKLY BOSS';
      } else if (modeNow === 'mission') {
        category = 'cpu';
        modeLabel = 'Mission';
        opponentLabel = difficultyRef.current.toUpperCase();
      }

      const happyHour = getHappyHourStatus();
      const weekendBoost = getWeekendEventStatus();
      const dailyBounty = getDailyRivalBounty();
      const baseCoins = computeMatchCoinReward({
        mode: modeNow,
        won: localWon,
        isBossEvent: modeNow === 'boss_event',
        bossCoinReward: activeBossEventRef.current?.coinReward,
      });
      const curEng = engagementDataRef.current;
      const isCleanSweep = localWon && myRounds >= 2 && oppRounds === 0;
      const sweepBonus = isCleanSweep ? weekendBoost.sweepBonusCoins : 0;
      const streakAfter = localWon ? curEng.currentWinStreak + 1 : 0;
      const streakBonus = localWon ? getWinStreakBonusCoins(streakAfter) : 0;
      const hitBounty =
        localWon &&
        oppFighter === dailyBounty.fighterId &&
        curEng.dailyBountyClaimedDate !== dailyBounty.dateKey;
      const bountyBonus = hitBounty ? dailyBounty.coinReward : 0;
      const coinEarned =
        Math.round(baseCoins * happyHour.coinMultiplier) +
        sweepBonus +
        streakBonus +
        bountyBonus;
      setLastMatchCoinReward(coinEarned);
      const baseClubPts = computeClubPointsReward(modeNow, localWon);
      const clubPtsEarned = Math.round(baseClubPts * happyHour.clubMultiplier);
      const masteryGain = localWon ? 50 : 20;
      persistEngagementData((prev) => ({
        ...prev,
        currentWinStreak: localWon ? prev.currentWinStreak + 1 : 0,
        bestWinStreak: localWon
          ? Math.max(prev.bestWinStreak, prev.currentWinStreak + 1)
          : prev.bestWinStreak,
        dailyBountyClaimedDate: hitBounty ? dailyBounty.dateKey : prev.dailyBountyClaimedDate,
        clubWeeklyPoints: prev.clubWeeklyPoints + clubPtsEarned,
        fighterMasteryXp: {
          ...prev.fighterMasteryXp,
          [myFighter]: (prev.fighterMasteryXp[myFighter] ?? 0) + masteryGain,
        },
      }));
      const weekNow = getCurrentWeekKey();
      const monthNow = getCurrentSeasonInfo().seasonKey;
      const bossEvent = activeBossEventRef.current;

      if (coinEarned > 0 || clubPtsEarned > 0 || (modeNow === 'boss_event' && localWon)) {
        persistMetaData((prev) => {
          const sameMonth = prev.clubWeekKey === monthNow;
          const nextBossWins = modeNow === 'boss_event' && localWon ? prev.bossWins + 1 : prev.bossWins;
          const nextLastBossWeek = modeNow === 'boss_event' && localWon ? weekNow : prev.lastBossWinWeek;
          return {
            ...prev,
            coins: prev.coins + coinEarned,
            clubWeekKey: monthNow,
            clubPointsThisWeek: prev.clubId
              ? (sameMonth ? prev.clubPointsThisWeek : 0) + clubPtsEarned
              : prev.clubPointsThisWeek,
            bossWins: nextBossWins,
            lastBossWinWeek: nextLastBossWeek,
          };
        });
        if (modeNow === 'boss_event' && localWon && bossEvent) {
          const curProg = progressionRef.current;
          const prevTitles = curProg.unlockedTitles || [];
          if (!prevTitles.includes(bossEvent.rewardTitle)) {
            const nextProg: ProgressionState = {
              ...curProg,
              unlockedTitles: [...prevTitles, bossEvent.rewardTitle],
            };
            setProgression(nextProg);
            persistProgression(nextProg);
          }
          soundManager.playUnlockFanfare('diamond');
        }
        const activeUserForClub = authUserRef.current;
        const myClubId = metaDataRef.current.clubId;
        if (activeUserForClub && activeUserForClub.emailVerified && myClubId && clubPtsEarned > 0) {
          void addCreatorWarPoints(activeUserForClub, myClubId, clubPtsEarned, monthNow);
        }
      }

      const rawRpDelta = computeRpDelta(category, localWon);
      const rpDelta =
        localWon && rawRpDelta > 0
          ? Math.round(rawRpDelta * weekendBoost.rpMultiplier)
          : rawRpDelta;
      const nowMs = Date.now();
      const rec: MatchRecord = {
        id: `m_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        category,
        modeLabel,
        p1FighterId: myFighter,
        p2FighterId: oppFighter,
        opponentLabel,
        won: localWon,
        p1Rounds: Math.min(5, Math.max(0, myRounds)),
        p2Rounds: Math.min(5, Math.max(0, oppRounds)),
        rpDelta,
        createdAtMs: nowMs,
      };

      const uid = authUserRef.current?.uid || 'guest';
      const dailyBonusRp =
        modeNow === 'daily_fight' && localWon && activeDailyFightRef.current
          ? activeDailyFightRef.current.rpBonus
          : 0;
      const baseNextProfile = applyMatchToProfile(playerProfileRef.current, rec);
      const nextProfile: PlayerProfileData =
        dailyBonusRp > 0
          ? {
              ...baseNextProfile,
              rp: baseNextProfile.rp + dailyBonusRp,
              bestRp: Math.max(baseNextProfile.bestRp, baseNextProfile.rp + dailyBonusRp),
            }
          : baseNextProfile;
      playerProfileRef.current = nextProfile;
      setPlayerProfile(nextProfile);
      saveLocalPlayerProfile(nextProfile);
      if (localWon) {
        trackQuestStat('win', 1);
        const df = activeDailyFightRef.current;
        if (modeNow === 'daily_fight' && df) {
          const todayKey = getTodayQuestDateKey();
          setQuestData((prev) => {
            if (prev.dailyFightCompletedDate === todayKey) return prev;
            const nextQ: QuestSaveData = {
              ...prev,
              dateKey: todayKey,
              totalXp: prev.totalXp + df.xpReward,
              dailyFightCompletedDate: todayKey,
            };
            saveQuestSave(uid, nextQ);
            return nextQ;
          });
          soundManager.playUnlockFanfare('gold');
        }
      }

      // Daily Retention: Card Album progress, Weekly Rival Revenge, Friend Daily Challenge
      const isSoloFight = true;
      const maxComboThisMatch = engineRef.current?.getP1MaxComboInMatch() ?? 0;
      const wasRivalMatch = activeRivalMatchRef.current;
      const activeChal = activeFriendChallengeRef.current;
      activeRivalMatchRef.current = false;
      activeFriendChallengeRef.current = null;
      activeChaosOverrideRef.current = null;

      const curRet = retentionStateRef.current;
      const shouldRewardRival =
        wasRivalMatch && localWon && curRet.rivalDefeatedWeekKey !== weekNow;
      const shouldRewardChallenge =
        Boolean(activeChal) &&
        localWon &&
        maxComboThisMatch >= (activeChal?.comboTarget ?? 99) &&
        !curRet.completedChallengeCodes.includes(activeChal!.code);

      persistRetentionState((prev) => {
        let next = recordCardMatchResult(prev, myFighter, localWon);
        if (isSoloFight && !localWon) {
          next = { ...next, lastLostToFighterId: oppFighter };
        }
        if (shouldRewardRival) {
          next = { ...next, rivalDefeatedWeekKey: weekNow };
        }
        if (shouldRewardChallenge && activeChal) {
          next = {
            ...next,
            completedChallengeCodes: [...next.completedChallengeCodes, activeChal.code].slice(-40),
            activeChallenge:
              next.activeChallenge?.code === activeChal.code ? null : next.activeChallenge,
          };
        }
        return next;
      });

      if (shouldRewardRival) {
        persistMetaData((prev) => ({ ...prev, coins: prev.coins + RIVAL_REVENGE_COINS }));
        setQuestData((prev) => {
          const nextQ: QuestSaveData = { ...prev, totalXp: prev.totalXp + RIVAL_REVENGE_XP };
          saveQuestSave(uid, nextQ);
          return nextQ;
        });
        const curProg = progressionRef.current;
        if (!(curProg.unlockedTitles || []).includes(RIVAL_REVENGE_TITLE)) {
          const nextProg: ProgressionState = {
            ...curProg,
            unlockedTitles: [...(curProg.unlockedTitles || []), RIVAL_REVENGE_TITLE],
          };
          setProgression(nextProg);
          persistProgression(nextProg);
        }
        soundManager.playUnlockFanfare('diamond');
      }

      if (shouldRewardChallenge) {
        persistMetaData((prev) => ({ ...prev, coins: prev.coins + FRIEND_CHALLENGE_BONUS_COINS }));
        soundManager.playUnlockFanfare('gold');
      }
      setMatchHistory((prev) => {
        const nextList = [rec, ...prev].slice(0, 60);
        saveLocalMatchHistory(uid, nextList);
        return nextList;
      });
      const activeUser = authUserRef.current;
      if (activeUser) {
        void upsertLeaderboardProfile(activeUser, nextProfile).catch(() => {
          // non-fatal
        });
        if (activeUser.emailVerified) {
          void saveCloudMatchRecord(activeUser, rec).catch(() => {
            // non-fatal
          });
        }
      }
    }

    const tRun = tournamentRunRef.current;
    if (tRun) {
      if (winnerIndex === 0 && tRun.roundIndex === 3 && !tRun.completed) {
        const cur = progressionRef.current;
        const reward = tRun.reward;
        const prevDates = cur.completedTournamentDates || [];

        const next: ProgressionState = {
          ...cur,
          completedTournamentDates: prevDates.includes(tRun.dateKey)
            ? prevDates
            : [...prevDates, tRun.dateKey],
          tournamentWins: (cur.tournamentWins || 0) + 1,
        };

        setProgression(next);
        persistProgression(next);
        setTournamentRun((prev) => (prev ? { ...prev, completed: true } : prev));
        setNewlyUnlockedTournamentReward(reward);
        soundManager.playUnlockFanfare('gold');
      }
      return;
    }

    const run = missionRunRef.current;
    if (!run || winnerIndex !== 0) return;

    const missionDef = MISSIONS.find((m) => m.id === run.missionId);
    if (!missionDef) return;

    const totalSupers = run.supersLanded + supersLandedInMatch;
    const isFinalStage = run.stageIndex + 1 >= missionDef.opponentsCount;

    if (isFinalStage && totalSupers >= missionDef.requiredSupers) {
      const cur = progressionRef.current;
      let unlocked: MissionId | null = null;
      const next: ProgressionState = { ...cur };

      if (missionDef.id === 'silver' && !cur.unlockedSilver) {
        next.unlockedSilver = true;
        unlocked = 'silver';
      } else if (missionDef.id === 'gold' && !cur.unlockedGold) {
        next.unlockedGold = true;
        unlocked = 'gold';
      } else if (missionDef.id === 'diamond' && !cur.unlockedDiamond) {
        next.unlockedDiamond = true;
        unlocked = 'diamond';
      } else if (missionDef.id === 'ruby' && !cur.unlockedRuby) {
        next.unlockedRuby = true;
        unlocked = 'ruby';
      } else if (missionDef.id === 'red_diamond' && !cur.unlockedRedDiamond) {
        next.unlockedRedDiamond = true;
        unlocked = 'red_diamond';
      } else if (missionDef.id === 'tigers_eye' && !cur.unlockedTigersEye) {
        next.unlockedTigersEye = true;
        unlocked = 'tigers_eye';
      } else if (missionDef.id === 'emerald_crown' && !cur.unlockedEmeraldCrown) {
        next.unlockedEmeraldCrown = true;
        unlocked = 'emerald_crown';
      }

      if (unlocked) {
        setProgression(next);
        persistProgression(next);
        setNewlyUnlockedTier(unlocked);
        soundManager.playUnlockFanfare(unlocked);
      }
    }
  }, []);

  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const engine = new GameEngine(container, {
      onHudUpdate: (snap) => {
        hudRef.current = snap;
        setHud(snap);
      },
      onMatchFinished: handleMatchFinished,
      onCombatStat: (stat) => trackQuestStat(stat, 1),
      onContextLostChange: (lost) => setContextLost(lost),
      onFpsUpdate: (fps) => setLiveFps(fps),
      onOnlineSendInput: (input) => multiplayerClient.sendInput(input),
      onOnlineSendAction: (action) => multiplayerClient.sendAction(action),
      onOnlineSendState: (state) => multiplayerClient.sendStateSync(state),
    });
    engine.bindKeySet(pressedCodesRef.current);
    engine.updateSettings(settings);
    engine.setPlayerHitEffect(getHitEffectById(fxStateRef.current.equippedHitId));
    engineRef.current = engine;
    engine.showTitlePreview(
      getFighterById(p1Id),
      getFighterById(p2Id),
      arenaId,
      progressionRef.current,
      false
    );

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!bootLoading) return;
    let cancelled = false;
    const startAt = performance.now();
    const minDurationMs = 1350;

    // Warm active pair's 3D portraits & GLBs FIRST before queuing the rest of the roster
    preloadAllFighterPortraits(YOUTUBER_ROSTER, [p1Id, p2Id]);
    const glbUrlById: Record<string, string> = {
      sourav_joshi: JOSHU_AVATURN_GLB_URL,
      gamerfleet: FLEETU_AVATURN_GLB_URL,
      scout_sniper: SCOUT_AVATURN_GLB_URL,
      triggered_insaan: TRIGU_AVATURN_GLB_URL,
      techno_gamerz: UJJWAL_AVATURN_GLB_URL,
      total_gaming: AJJU_AVATURN_GLB_URL,
      mythpat: MYTHU_AVATURN_GLB_URL,
      carryminati: CARRY_AVATURN_GLB_URL,
      bb_ki_vines: BHUVANU_AVATURN_GLB_URL,
      dhruv_explainer: DHRUVU_AVATURN_GLB_URL,
      ashish_sketch: ASHU_AVATURN_GLB_URL,
      slayy_duo: ABHYU_AVATURN_GLB_URL,
      samay_chess: SAMAYU_AVATURN_GLB_URL,
      geeky_tech: FUKRU_AVATURN_GLB_URL,
    };
    let activeGlbsSettled = false;
    const activeUrls = [glbUrlById[p1Id], glbUrlById[p2Id]].filter((u): u is string => Boolean(u));
    const restUrls = Object.values(glbUrlById).filter((u) => !activeUrls.includes(u));
    let bgStarted = false;
    const startBgQueue = () => {
      if (bgStarted) return;
      bgStarted = true;
      queuePreloadAvaturnGlbs(restUrls);
    };
    const maxWaitTimer = window.setTimeout(() => {
      activeGlbsSettled = true;
    }, 4000);
    void Promise.all(activeUrls.map((u) => preloadAvaturnGlb(u))).finally(() => {
      activeGlbsSettled = true;
      window.clearTimeout(maxWaitTimer);
      startBgQueue();
    });

    const interval = window.setInterval(() => {
      if (cancelled) return;
      const elapsed = performance.now() - startAt;
      const timePct = Math.min(100, Math.round(12 + (elapsed / minDurationMs) * 88));
      const pct = activeGlbsSettled ? timePct : Math.min(92, timePct);
      setBootProgress(pct);
      if (pct < 42) {
        setBootStatus('Building 3D showdown arena...');
      } else if (pct < 82) {
        setBootStatus('Loading real 3D creators...');
      } else if (pct < 100) {
        setBootStatus('Finishing 3D models & Shakti effects...');
      } else {
        setBootStatus('Ready for showdown!');
        window.clearInterval(interval);
        window.setTimeout(() => {
          if (!cancelled) setBootLoading(false);
        }, 160);
      }
    }, 55);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.clearTimeout(maxWaitTimer);
    };
  }, [bootLoading]);

  useEffect(() => {
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (screen === 'title') {
      engineRef.current?.showTitlePreview(p1, p2, arenaId, effectiveProgression, !bootLoading);
    } else if (screen === 'select') {
      engineRef.current?.showMenuPreview(p1, p2, arenaId, effectiveProgression);
    } else {
      engineRef.current?.setProgression(effectiveProgression);
    }
  }, [screen, p1, p2, arenaId, effectiveProgression, bootLoading]);

  useEffect(() => {
    engineRef.current?.setMenuFaceZoom(faceZoom);
  }, [faceZoom]);

  useEffect(() => {
    if (screen === 'select') {
      soundManager.startSelectMusic();
      return () => {
        soundManager.stopSelectMusic();
      };
    }
    soundManager.stopSelectMusic();
    return undefined;
  }, [screen]);

  const handleToggleSfx = useCallback(() => {
    setSfxMuted((prev) => {
      const next = !prev;
      soundManager.setSfxMuted(next);
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    setMusicMuted((prev) => {
      const next = !prev;
      soundManager.setMusicMuted(next);
      return next;
    });
  }, []);

  // Auto-focus the game canvas container as soon as a match starts
  useEffect(() => {
    if (screen !== 'match') return;
    canvasContainerRef.current?.focus({ preventScroll: true });
    const rafId = requestAnimationFrame(() => {
      canvasContainerRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(rafId);
  }, [screen]);

  const openPauseMenu = useCallback((tab: PauseMenuTab = 'pause') => {
    pressedCodesRef.current.clear();
    if (screenRef.current === 'match') {
      engineRef.current?.setPaused(true);
    }
    setPauseInitialTab(tab);
    setShowPauseMenu(true);
  }, []);

  const closePauseMenu = useCallback(() => {
    setShowPauseMenu(false);
    if (screenRef.current === 'match') {
      engineRef.current?.setPaused(false);
      canvasContainerRef.current?.focus({ preventScroll: true });
    }
  }, []);

  // Global keyboard tracking via e.code in a ref Set (CapsLock-safe, zero React re-renders)
  useEffect(() => {
    const clearHeldInputs = () => {
      pressedCodesRef.current.clear();
      engineRef.current?.setVirtualButton('left', false);
      engineRef.current?.setVirtualButton('right', false);
      engineRef.current?.setVirtualButton('jump', false);
      engineRef.current?.setVirtualButton('block', false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Escape' && !e.repeat) {
        if (showPauseMenuRef.current) {
          closePauseMenu();
          return;
        }
        if (screenRef.current === 'match') {
          e.preventDefault();
          openPauseMenu('pause');
          return;
        }
      }

      if (e.code === 'KeyM' && !e.repeat) handleToggleMusic();
      if (e.code === 'KeyN' && !e.repeat) handleToggleSfx();

      if (screenRef.current === 'match' && !showPauseMenuRef.current) {
        if (
          ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)
        ) {
          e.preventDefault();
        }
        pressedCodesRef.current.add(e.code);
        engineRef.current?.handleCodeDown(e.code, e.repeat);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedCodesRef.current.delete(e.code);
    };

    const onVisibility = () => {
      if (document.hidden) clearHeldInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeldInputs);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeldInputs);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [closePauseMenu, handleToggleMusic, handleToggleSfx, openPauseMenu]);

  const handleToggleReward = (
    key:
      | 'useSilverTrail'
      | 'useGoldenSparks'
      | 'diamondSkinsEnabled'
      | 'useRubySparks'
      | 'redDiamondSkinsEnabled'
      | 'useTigersEyeTrail'
      | 'useEmeraldAura'
  ) => {
    setProgression((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      persistProgression(next);
      return next;
    });
  };

  const handleSelectP1 = (id: FighterId) => {
    setP1Id(id);
    if (randomCpu && id === p2Id) {
      setP2Id(pickRandomOpponent(id, p2Id));
    }
  };

  const handleSelectP2Manual = (id: FighterId) => {
    setRandomCpu(false);
    setP2Id(id);
  };

  const handleRandomizeCpu = () => {
    setP2Id(pickRandomOpponent(p1Id, p2Id));
  };

  const launchMatch = useCallback(
    (
      fighter1Id: FighterId,
      fighter2Id: FighterId,
      mode: MatchMode,
      diff: AIDifficulty,
      isBossFight: boolean,
      bossHpMultiplier?: number,
      overrideArenaId?: ArenaId,
      onlineRole?: OnlineRole
    ) => {
      soundManager.unlock();
      pressedCodesRef.current.clear();
      setShowPauseMenu(false);
      setNewlyUnlockedTier(null);
      setNewlyUnlockedTournamentReward(null);
      setLastMatchCoinReward(0);
      setMatchMode(mode);
      setScreen('match');
      engineRef.current?.setVictoryTauntStyle(getTauntById(metaDataRef.current.equippedTauntId).styleIndex);
      const weekendChaos = getActiveWeekendChaos();
      const chaosMod =
        mode === 'online_2p' || mode === 'training'
          ? null
          : activeChaosOverrideRef.current ?? (weekendChaos.isWeekend ? weekendChaos.activeModifier : null);
      engineRef.current?.setChaosModifier(chaosMod);
      engineRef.current?.startMatch({
        arenaId: overrideArenaId || arenaId,
        p1: getFighterById(fighter1Id),
        p2: getFighterById(fighter2Id),
        mode,
        difficulty: diff,
        isBossFight,
        bossHpMultiplier,
        progression: effectiveProgressionRef.current,
        onlineRole,
      });
      canvasContainerRef.current?.focus({ preventScroll: true });
      requestAnimationFrame(() => {
        canvasContainerRef.current?.focus({ preventScroll: true });
      });
    },
    [arenaId]
  );

  // Wire WebSocket multiplayer events
  useEffect(() => {
    multiplayerClient.setEvents({
      onStatusChange: (connected, state, transport) => {
        setOnlineConnectionState(state ?? (connected ? 'connected' : 'error'));
        setOnlineTransport(transport ?? null);
      },
      onRoomHosted: (code) => {
        setIsHostingRoom(false);
        setOnlineError(null);
        setHostedRoomCode(code);
      },
      onRoomError: (message) => {
        setIsHostingRoom(false);
        setOnlineError(message);
      },
      onMatchmakingWaiting: () => {
        setIsHostingRoom(false);
        setOnlineError(null);
      },
      onMatchStart: (info) => {
        setIsHostingRoom(false);
        setMissionRun(null);
        setTournamentRun(null);
        setOnlineLobbyView(null);
        setHostedRoomCode(null);
        setOnlineError(null);
        setOpponentRematchReady(false);
        setOpponentLeftMessage(null);
        setActiveOnlineRoomCode(info.roomCode);
        setLocalPlayerIndex(info.role === 'guest' ? 1 : 0);
        setArenaId(info.arenaId);
        setP1Id(info.p1FighterId);
        setP2Id(info.p2FighterId);
        launchMatch(
          info.p1FighterId,
          info.p2FighterId,
          'online_2p',
          'medium',
          false,
          undefined,
          info.arenaId,
          info.role
        );
      },
      onRematchStart: (info) => {
        setOpponentRematchReady(false);
        setOpponentLeftMessage(null);
        setLocalPlayerIndex(info.role === 'guest' ? 1 : 0);
        launchMatch(
          info.p1FighterId,
          info.p2FighterId,
          'online_2p',
          'medium',
          false,
          undefined,
          info.arenaId,
          info.role
        );
      },
      onOpponentRematchReady: () => {
        setOpponentRematchReady(true);
      },
      onOpponentLeft: (msg) => {
        setOpponentLeftMessage(msg);
      },
      onRemoteReaction: (id, fromRole) => {
        showReactionBanner(id, fromRole);
      },
      onRemoteInput: (input) => {
        engineRef.current?.setRemoteOnlineInput(input);
      },
      onRemoteAction: (action) => {
        engineRef.current?.triggerRemoteOnlineAction(action);
      },
      onStateSync: (state) => {
        engineRef.current?.applyOnlineStateSync(state);
      },
    });
  }, [launchMatch]);

  const handleOpenFriendLobby = useCallback(() => {
    setOnlineError(null);
    setHostedRoomCode(null);
    setIsHostingRoom(false);
    setOnlineLobbyView('friend');
    void multiplayerClient.connect(true);
  }, []);

  const handleStartFindMatch = useCallback(() => {
    setOnlineError(null);
    setHostedRoomCode(null);
    setIsHostingRoom(false);
    setOnlineLobbyView('finding');
    multiplayerClient.findMatch(p1Id, arenaId);
  }, [p1Id, arenaId]);

  const handleHostRoom = useCallback(() => {
    setOnlineError(null);
    setIsHostingRoom(true);
    multiplayerClient.hostRoom(p1Id, arenaId);
  }, [p1Id, arenaId]);

  const handleJoinRoom = useCallback(
    (code: string) => {
      setOnlineError(null);
      setIsHostingRoom(false);
      multiplayerClient.joinRoom(code, p1Id);
    },
    [p1Id]
  );

  const handleRetryOnlineConnect = useCallback(() => {
    setOnlineError(null);
    void multiplayerClient.reconnect();
  }, []);

  const handleCloseOnlineLobby = useCallback(() => {
    if (onlineLobbyView === 'finding') {
      multiplayerClient.cancelFind();
    } else if (hostedRoomCode || isHostingRoom) {
      multiplayerClient.leaveRoom();
    }
    setIsHostingRoom(false);
    setOnlineLobbyView(null);
    setHostedRoomCode(null);
    setOnlineError(null);
  }, [onlineLobbyView, hostedRoomCode, isHostingRoom]);

  const handleJoystickMove = useCallback((mx: number, mz: number, blocking: boolean) => {
    engineRef.current?.setVirtualMove(mx, mz, blocking);
  }, []);

  const handleBlockChange = useCallback((blocking: boolean) => {
    if (blocking) soundManager.unlock();
    engineRef.current?.setVirtualButton('block', blocking);
  }, []);

  const handleCombatTouchButton = useCallback((btn: 'punch' | 'kick' | 'grab' | 'super') => {
    soundManager.unlock();
    canvasContainerRef.current?.focus({ preventScroll: true });
    engineRef.current?.triggerLocalCombatButton(btn);
  }, []);

  const handleStartQuickClash = () => {
    setMissionRun(null);
    setTournamentRun(null);
    setActiveDailyFight(null);
    const activeMode =
      matchMode === 'mission' ||
      matchMode === 'tournament' ||
      matchMode === 'online_2p' ||
      matchMode === 'daily_fight'
        ? 'versus_ai'
        : matchMode;
    let oppId = p2Id;
    if (activeMode === 'versus_ai' && randomCpu) {
      oppId = pickRandomOpponent(p1Id, p2Id);
      setP2Id(oppId);
    }
    setActiveOnlineRoomCode(null);
    setOpponentLeftMessage(null);
    setOpponentRematchReady(false);
    launchMatch(p1Id, oppId, activeMode, difficulty, false);
  };

  const handleStartDailyFight = (matchup: DailyFightMatchup) => {
    setMissionRun(null);
    setTournamentRun(null);
    setActiveDailyFight(matchup);
    setP1Id(matchup.p1Id);
    setP2Id(matchup.p2Id);
    setShowQuests(false);
    launchMatch(
      matchup.p1Id,
      matchup.p2Id,
      'daily_fight',
      'impossible',
      true,
      1.25,
      matchup.arenaId
    );
  };

  const handleStartMission = (missionId: MissionId) => {
    const missionIdx = MISSIONS.findIndex((m) => m.id === missionId);
    if (missionIdx < 0) return;
    const def = MISSIONS[missionIdx];
    if (missionIdx > 0) {
      const prevId = MISSIONS[missionIdx - 1].id;
      const cur = progressionRef.current;
      const prevDone =
        (prevId === 'silver' && cur.unlockedSilver) ||
        (prevId === 'gold' && cur.unlockedGold) ||
        (prevId === 'diamond' && cur.unlockedDiamond) ||
        (prevId === 'ruby' && cur.unlockedRuby) ||
        (prevId === 'red_diamond' && cur.unlockedRedDiamond) ||
        (prevId === 'tigers_eye' && cur.unlockedTigersEye) ||
        (prevId === 'emerald_crown' && cur.unlockedEmeraldCrown);
      if (!prevDone) return;
    }
    setTournamentRun(null);
    const opponents = buildMissionOpponents(def, p1Id);
    const run: ActiveMissionRun = {
      missionId,
      stageIndex: 0,
      opponents,
      supersLanded: 0,
    };
    setMissionRun(run);
    setShowMissions(false);
    launchMatch(p1Id, opponents[0], 'mission', def.difficulty, false);
  };

  const handleAdvanceMission = () => {
    if (!missionRun) return;
    const def = MISSIONS.find((m) => m.id === missionRun.missionId);
    if (!def) return;

    const nextStage = missionRun.stageIndex + 1;
    if (nextStage >= def.opponentsCount) {
      setScreen('select');
      return;
    }

    const updatedRun: ActiveMissionRun = {
      ...missionRun,
      stageIndex: nextStage,
      supersLanded: missionRun.supersLanded + hud.missionSupersLanded,
    };
    setMissionRun(updatedRun);
    const isBoss = def.hasBoss && nextStage === def.opponentsCount - 1;
    launchMatch(
      p1Id,
      updatedRun.opponents[nextStage],
      'mission',
      def.difficulty,
      isBoss,
      def.bossHpMultiplier
    );
  };

  const launchTournamentRound = (run: ActiveTournamentRun) => {
    const diffs: AIDifficulty[] = ['easy', 'medium', 'hard', 'impossible'];
    const isFinalBoss = run.roundIndex === 3;
    const oppId = run.opponents[run.roundIndex];
    setP2Id(oppId);
    launchMatch(
      run.playerId,
      oppId,
      'tournament',
      diffs[run.roundIndex],
      isFinalBoss,
      isFinalBoss ? 1.25 : undefined,
      run.reward.arenaId
    );
  };

  const handleStartDailyTournament = () => {
    setMissionRun(null);
    const freshRun = buildDailyTournamentBracket(p1Id, getDailyDateKey());
    setTournamentRun(freshRun);
    setShowTournament(false);
    launchTournamentRound(freshRun);
  };

  const handleContinueDailyTournament = () => {
    if (!tournamentRun || tournamentRun.completed) return;
    setShowTournament(false);
    launchTournamentRound(tournamentRun);
  };

  const handleAdvanceTournament = () => {
    if (!tournamentRun) return;
    const nextIdx = tournamentRun.roundIndex + 1;
    if (nextIdx > 3) {
      setShowTournament(true);
      setScreen('select');
      return;
    }
    const updated: ActiveTournamentRun = {
      ...tournamentRun,
      roundIndex: nextIdx as 0 | 1 | 2 | 3,
    };
    setTournamentRun(updated);
    launchTournamentRound(updated);
  };

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleResetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    saveSettings(DEFAULT_SETTINGS);
  };

  const handleRematch = () => {
    if (matchModeRef.current === 'online_2p') {
      multiplayerClient.requestRematch();
      return;
    }
    setShowPauseMenu(false);
    engineRef.current?.setPaused(false);
    if (matchModeRef.current === 'daily_fight' && activeDailyFightRef.current) {
      handleStartDailyFight(activeDailyFightRef.current);
    } else if (tournamentRun) {
      launchTournamentRound(tournamentRun);
    } else if (missionRun) {
      handleStartMission(missionRun.missionId);
    } else {
      handleStartQuickClash();
    }
  };

  const handleExitToMenu = (targetScreen: 'select' | 'title' = 'select') => {
    pressedCodesRef.current.clear();
    const wasDailyFight = matchModeRef.current === 'daily_fight';
    if (matchModeRef.current === 'online_2p') {
      multiplayerClient.leaveRoom();
      setMatchMode('versus_ai');
    } else if (wasDailyFight) {
      setMatchMode('versus_ai');
    }
    setActiveOnlineRoomCode(null);
    setOpponentRematchReady(false);
    setOpponentLeftMessage(null);
    setShowPauseMenu(false);
    engineRef.current?.setPaused(false);
    setMissionRun(null);
    setTournamentRun(null);
    setActiveDailyFight(null);
    setNewlyUnlockedTier(null);
    setNewlyUnlockedTournamentReward(null);
    if (wasDailyFight && targetScreen === 'select') {
      setScreen('title');
      setShowQuests(true);
    } else {
      setScreen(targetScreen);
    }
  };

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#090c14]">
      {/* Isolated WebGL Canvas Mount with auto-focus support */}
      <div
        ref={canvasContainerRef}
        tabIndex={0}
        onPointerDown={() => canvasContainerRef.current?.focus({ preventScroll: true })}
        className="fixed inset-0 h-full w-full outline-none"
        aria-label="Creator Clash India 3D Stage"
      />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090c14]/95 p-6 text-center">
          <div className="max-w-md rounded-xl border border-white/15 bg-[#121723] p-6">
            <h2 className="font-display text-xl font-bold text-white">
              3D Graphics Context Suspended
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              WebGL rendering was temporarily interrupted. Reload or refocus the tab to restore the arena.
            </p>
          </div>
        </div>
      )}

      {screen === 'title' && bootLoading && (
        <LoadingSplashScreen
          progress={bootProgress}
          statusLabel={bootStatus}
          onOpenSettings={() => openPauseMenu('settings')}
        />
      )}

      {screen === 'title' && !bootLoading && (
        <TitleScreen
          modalOpen={
            showMissions ||
            showQuests ||
            showTrophies ||
            showTournament ||
            showPauseMenu ||
            showRateUs ||
            showAboutOwner ||
            showOwnerStats ||
            showProfileModal ||
            showShopHub ||
            showFanClubs ||
            showDailyHub ||
            Boolean(monthlyClubResult) ||
            (ENABLE_SIGN_IN &&
              (showAuthModal || (authReady && !authUser && !authChoiceMade))) ||
            onlineLobbyView !== null
          }
          sfxMuted={sfxMuted}
          musicMuted={musicMuted}
          userDisplayName={playerProfile.handle}
          profileAvatarId={playerProfile.avatarFighterId}
          isSignedIn={Boolean(authUser)}
          isOwnerAdmin={ownerAccess}
          showAuthControls={ENABLE_SIGN_IN}
          coins={effectiveMetaData.coins}
          infiniteCoins={ownerAccess}
          dailyRewardReady={dailyRewardReady}
          onOpenShopHub={(t) => {
            setShopHubInitialTab(t ?? 'shop');
            setShowShopHub(true);
          }}
          onOpenFanClubs={() => setShowFanClubs(true)}
          monthlyWinner={monthlyWinner}
          onOpenMonthlyWinner={() => {
            if (!monthlyWinner) return;
            const playerWon = metaDataRef.current.clubId === monthlyWinner.clubId;
            setMonthlyClubResult({
              champion: monthlyWinner,
              playerWon,
              bonusJustAwarded: false,
            });
          }}
          onStartMode={(selectedMode) => {
            setMatchMode(selectedMode);
            setScreen('select');
          }}
          onOpenPlayOnline={() => {
            setScreen('select');
            handleOpenFriendLobby();
          }}
          onOpenMissions={() => setShowMissions(true)}
          onOpenQuests={() => setShowQuests(true)}
          claimableQuestCount={questClaimableCount}
          playerLevel={playerLevelInfo.level}
          winStreak={engagementData.currentWinStreak}
          dailyBountyClaimed={
            engagementData.dailyBountyClaimedDate === getDailyRivalBounty().dateKey
          }
          onOpenDailyHub={(t) => {
            setDailyHubTab(t ?? 'streak');
            setShowDailyHub(true);
          }}
          dailyHubBadgeCount={getTotalRetentionBadgeCount(retentionState, ownerAccess)}
          weekendChaosLabel={
            getActiveWeekendChaos().isWeekend ? getActiveWeekendChaos().activeModifier.badgeLabel : null
          }
          onOpenTournament={() => setShowTournament(true)}
          onOpenTrophyShelf={() => setShowTrophies(true)}
          onOpenSettings={() => openPauseMenu('settings')}
          onOpenRateUs={() => setShowRateUs(true)}
          onOpenAboutOwner={() => setShowAboutOwner(true)}
          onOpenOwnerStats={() => {
            if (ownerAccess) setShowOwnerStats(true);
          }}
          onOpenAuth={() => setShowAuthModal(true)}
          onOpenProfile={() => setShowProfileModal(true)}
          onToggleSfx={handleToggleSfx}
          onToggleMusic={handleToggleMusic}
        />
      )}

      {screen === 'select' && (
        <CharacterSelectScreen
          p1={p1}
          p2={p2}
          arenaId={arenaId}
          mode={matchMode}
          difficulty={difficulty}
          randomCpu={randomCpu}
          faceZoom={faceZoom}
          modalOpen={
            showMissions ||
            showTrophies ||
            showTournament ||
            showPauseMenu ||
            onlineLobbyView !== null
          }
          progression={effectiveProgression}
          sfxMuted={sfxMuted}
          musicMuted={musicMuted}
          onSelectP1={handleSelectP1}
          onSelectP2={handleSelectP2Manual}
          onRandomizeCpu={handleRandomizeCpu}
          onToggleRandomCpu={() => setRandomCpu((r) => !r)}
          onToggleFaceZoom={() => setFaceZoom((z) => !z)}
          onBackToTitle={() => setScreen('title')}
          onSelectArena={setArenaId}
          onSelectMode={setMatchMode}
          onSelectDifficulty={setDifficulty}
          onOpenMissions={() => setShowMissions(true)}
          onOpenTournament={() => setShowTournament(true)}
          onOpenTrophyShelf={() => setShowTrophies(true)}
          onOpenSettings={() => openPauseMenu('settings')}
          onToggleDiamondSkin={() => handleToggleReward('diamondSkinsEnabled')}
          onToggleSfx={handleToggleSfx}
          onToggleMusic={handleToggleMusic}
          onFindMatch={handleStartFindMatch}
          onPlayWithFriend={handleOpenFriendLobby}
          onStartClash={handleStartQuickClash}
        />
      )}

      {screen === 'match' && (
        <MatchHUD
          hud={hud}
          matchMode={matchMode}
          localPlayerIndex={localPlayerIndex}
          onlineRoomCode={activeOnlineRoomCode}
          opponentRematchReady={opponentRematchReady}
          opponentLeftMessage={opponentLeftMessage}
          onlineReaction={onlineReaction}
          onSendReaction={handleSendReaction}
          onOpenMoves={() => openPauseMenu('moves')}
          missionRun={missionRun}
          newlyUnlockedTier={newlyUnlockedTier}
          tournamentRun={tournamentRun}
          newlyUnlockedTournamentReward={newlyUnlockedTournamentReward}
          liveFps={liveFps}
          showFpsCounter={settings.showFpsCounter}
          sfxMuted={sfxMuted}
          musicMuted={musicMuted}
          onToggleSfx={handleToggleSfx}
          onToggleMusic={handleToggleMusic}
          onOpenPauseMenu={() => openPauseMenu('pause')}
          onJoystickMove={handleJoystickMove}
          onBlockChange={handleBlockChange}
          onCombatButton={handleCombatTouchButton}
          onResetTraining={() => {
            soundManager.unlock();
            canvasContainerRef.current?.focus({ preventScroll: true });
            engineRef.current?.resetTrainingDummy();
          }}
          onSelectTrainingChallenge={(idx) => {
            soundManager.unlock();
            canvasContainerRef.current?.focus({ preventScroll: true });
            engineRef.current?.setTrainingChallenge(idx);
          }}
          onAdvanceMission={handleAdvanceMission}
          onAdvanceTournament={handleAdvanceTournament}
          onOpenTournamentBracket={() => {
            handleExitToMenu('select');
            setShowTournament(true);
          }}
          onRematch={handleRematch}
          onExitToMenu={() => handleExitToMenu('select')}
          onPlayKoReplay={() => engineRef.current?.playKoReplay()}
          lastMatchCoinReward={lastMatchCoinReward}
        />
      )}

      <PlayWithFriendModal
        view={onlineLobbyView}
        hostedCode={hostedRoomCode}
        isHosting={isHostingRoom}
        connectionState={onlineConnectionState}
        transport={onlineTransport}
        errorMessage={onlineError}
        onHostRoom={handleHostRoom}
        onJoinRoom={handleJoinRoom}
        onRetryConnect={handleRetryOnlineConnect}
        onCancelAndClose={handleCloseOnlineLobby}
      />

      <PauseMenuModal
        isOpen={showPauseMenu}
        initialTab={pauseInitialTab}
        inMatch={screen === 'match'}
        settings={settings}
        sfxMuted={sfxMuted}
        musicMuted={musicMuted}
        liveFps={liveFps}
        onResume={closePauseMenu}
        onRestartMatch={handleRematch}
        onMainMenu={() => handleExitToMenu('select')}
        onTitleScreen={() => handleExitToMenu('title')}
        onToggleSfx={handleToggleSfx}
        onToggleMusic={handleToggleMusic}
        onUpdateSettings={handleUpdateSettings}
        onResetSettings={handleResetSettings}
      />

      {showTournament && (
        <TournamentModal
          p1Id={p1Id}
          activeRun={tournamentRun}
          progression={effectiveProgression}
          onStartDailyTournament={handleStartDailyTournament}
          onContinueDailyTournament={handleContinueDailyTournament}
          onClose={() => setShowTournament(false)}
        />
      )}

      {showMissions && (
        <MissionsModal
          progression={effectiveProgression}
          onStartMission={handleStartMission}
          onToggleReward={handleToggleReward}
          onClose={() => setShowMissions(false)}
        />
      )}

      {showQuests && (
        <QuestsModal
          questData={questData}
          engagement={engagementData}
          onStartDailyFight={handleStartDailyFight}
          onClaimDaily={(q) => applyQuestReward(q, 'daily')}
          onClaimAchievement={(a) => applyQuestReward(a, 'achievement')}
          onClaimWeekly={(c: WeeklyChallengeDef) => {
            if (engagementData.weeklyClaimedIds.includes(c.id)) return;
            persistEngagementData((prev) => ({
              ...prev,
              weeklyClaimedIds: Array.from(new Set([...prev.weeklyClaimedIds, c.id])),
            }));
            persistMetaData((prev) => ({ ...prev, coins: prev.coins + c.coinReward }));
            const uid = authUserRef.current?.uid || 'guest';
            setQuestData((prev) => {
              const nextQ: QuestSaveData = { ...prev, totalXp: prev.totalXp + c.xpReward };
              saveQuestSave(uid, nextQ);
              return nextQ;
            });
            if (c.rpBonus > 0) {
              const cur = playerProfileRef.current;
              const nextRp = cur.rp + c.rpBonus;
              const nextProf: PlayerProfileData = {
                ...cur,
                rp: nextRp,
                bestRp: Math.max(cur.bestRp, nextRp),
              };
              playerProfileRef.current = nextProf;
              setPlayerProfile(nextProf);
              saveLocalPlayerProfile(nextProf);
            }
          }}
          onClaimWeeklyChest={() => {
            const allDone = WEEKLY_CHALLENGES.every((c) =>
              engagementData.weeklyClaimedIds.includes(c.id)
            );
            if (!allDone || engagementData.weeklyChestClaimed) return;
            persistEngagementData((prev) => ({ ...prev, weeklyChestClaimed: true }));
            persistMetaData((prev) => ({
              ...prev,
              coins: prev.coins + WEEKLY_COMPLETION_CHEST_COINS,
            }));
            const uid = authUserRef.current?.uid || 'guest';
            setQuestData((prev) => {
              const nextQ: QuestSaveData = {
                ...prev,
                totalXp: prev.totalXp + WEEKLY_COMPLETION_CHEST_XP,
              };
              saveQuestSave(uid, nextQ);
              return nextQ;
            });
          }}
          onClose={() => setShowQuests(false)}
        />
      )}

      {showTrophies && (
        <TrophyShelfModal
          progression={effectiveProgression}
          onClose={() => setShowTrophies(false)}
        />
      )}

      {ENABLE_SIGN_IN && !bootLoading && (showAuthModal || (authReady && !authUser && !authChoiceMade)) && (
        <WelcomeAuthModal
          onSignInGoogle={handleGoogleSignIn}
          onSignInGoogleRedirect={handleGoogleRedirectSignIn}
          onSignInEmail={handleEmailSignIn}
          onSignUpEmail={handleEmailSignUp}
          onResetPassword={handleResetPassword}
          onPlayAsGuest={handlePlayAsGuest}
        />
      )}

      {showRateUs && (
        <RateUsModal
          initialRating={savedRating}
          isSignedIn={Boolean(authUser)}
          onSubmit={handleSubmitRating}
          onClose={() => setShowRateUs(false)}
        />
      )}

      {showAboutOwner && (
        <AboutOwnerModal onClose={() => setShowAboutOwner(false)} />
      )}

      {showOwnerStats && ownerAccess && (
        <OwnerStatsModal
          appSettings={appSettings}
          onSettingsSaved={(next) => setAppSettings(next)}
          onClose={() => setShowOwnerStats(false)}
        />
      )}

      {showProfileModal && (
        <ProfileModal
          profile={playerProfile}
          history={matchHistory}
          isSignedIn={Boolean(authUser)}
          currentUid={authUser?.uid ?? null}
          friendRequests={friendRequests}
          friendsPresence={friendsPresence}
          seasonBadges={metaData.seasonBadges}
          engagement={engagementData}
          onClaimMasteryMilestone={(key, coins) => {
            if (engagementData.masteryClaimedKeys.includes(key)) return;
            persistEngagementData((prev) => ({
              ...prev,
              masteryClaimedKeys: Array.from(new Set([...prev.masteryClaimedKeys, key])),
            }));
            persistMetaData((prev) => ({ ...prev, coins: prev.coins + coins }));
          }}
          onSendFriendRequest={async (target) => {
            const activeUser = authUserRef.current;
            if (!activeUser || !activeUser.emailVerified) return 'error';
            return sendFriendRequest(
              activeUser,
              playerProfileRef.current.handle,
              playerProfileRef.current.avatarFighterId,
              target
            );
          }}
          onRespondFriendRequest={async (pairId, status) => {
            const activeUser = authUserRef.current;
            if (!activeUser || !activeUser.emailVerified) return false;
            return respondFriendRequest(activeUser, pairId, status);
          }}
          onRemoveFriendPair={async (pairId) => {
            const activeUser = authUserRef.current;
            if (!activeUser || !activeUser.emailVerified) return false;
            return removeFriendRequestOrFriend(activeUser, pairId);
          }}
          onRefreshPresence={refreshFriendsPresence}
          onChallengeFriend={() => {
            setShowProfileModal(false);
            setScreen('select');
            handleOpenFriendLobby();
          }}
          onSaveProfile={handleSaveProfile}
          onClearHistory={handleClearMatchHistory}
          onSignOut={() => void handleSignOut()}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {showShopHub && (
        <ShopRewardsModal
          initialTab={shopHubInitialTab}
          meta={effectiveMetaData}
          infiniteCoins={ownerAccess}
          equippedTitle={progression.equippedTitle}
          ownedHitEffectIds={effectiveOwnedHitIds}
          equippedHitEffectId={fxState.equippedHitId}
          onBuyHitEffect={(effectId: string, price: number) => {
            const def = HIT_EFFECTS.find((h) => h.id === effectId);
            if (!def || def.id === 'default' || def.priceCoins !== price) return;
            if (ownerAccess) {
              persistFxState((prev) => ({
                ...prev,
                ownedHitIds: Array.from(new Set([...prev.ownedHitIds, effectId])),
                equippedHitId: effectId,
              }));
              return;
            }
            if (fxStateRef.current.ownedHitIds.includes(effectId)) return;
            if (metaDataRef.current.coins < def.priceCoins) return;
            persistMetaData((prev) => {
              if (prev.coins < def.priceCoins) return prev;
              return { ...prev, coins: prev.coins - def.priceCoins };
            });
            persistFxState((prev) => ({
              ...prev,
              ownedHitIds: Array.from(new Set([...prev.ownedHitIds, effectId])),
              equippedHitId: effectId,
            }));
          }}
          onEquipHitEffect={(effectId: string) => {
            if (!HIT_EFFECTS.some((h) => h.id === effectId)) return;
            persistFxState((prev) => {
              if (effectId !== 'default' && !ownerAccess && !prev.ownedHitIds.includes(effectId)) {
                return prev;
              }
              return { ...prev, equippedHitId: effectId };
            });
          }}
          onBuyTaunt={(tauntId: VictoryTauntId) => {
            const taunt = VICTORY_TAUNTS.find((t) => t.id === tauntId);
            if (!taunt) return;
            persistMetaData((prev) => {
              if (prev.ownedTaunts.includes(tauntId) || (!ownerAccess && prev.coins < taunt.priceCoins)) return prev;
              const next = {
                ...prev,
                coins: ownerAccess ? prev.coins : prev.coins - taunt.priceCoins,
                ownedTaunts: [...prev.ownedTaunts, tauntId],
                equippedTauntId: tauntId,
              };
              engineRef.current?.setVictoryTauntStyle(taunt.styleIndex);
              return next;
            });
          }}
          onEquipTaunt={(tauntId: VictoryTauntId) => {
            const taunt = getTauntById(tauntId);
            persistMetaData((prev) => {
              if (!ownerAccess && !prev.ownedTaunts.includes(tauntId)) return prev;
              engineRef.current?.setVictoryTauntStyle(taunt.styleIndex);
              return { ...prev, equippedTauntId: tauntId };
            });
          }}
          onBuyTitle={(titleId: string, titleName: string, price: number) => {
            if (!SHOP_TITLES.some((t) => t.id === titleId)) return;
            if (!ownerAccess) {
              persistMetaData((prev) => {
                if (prev.ownedShopTitles.includes(titleId) || prev.coins < price) return prev;
                return {
                  ...prev,
                  coins: prev.coins - price,
                  ownedShopTitles: [...prev.ownedShopTitles, titleId],
                };
              });
            }
            const cur = progressionRef.current;
            const nextProg: ProgressionState = {
              ...cur,
              unlockedTitles: Array.from(new Set([...(cur.unlockedTitles || []), titleName])),
              equippedTitle: titleName,
            };
            setProgression(nextProg);
            persistProgression(nextProg);
          }}
          onEquipTitle={(titleName: string) => {
            const cur = progressionRef.current;
            const nextProg: ProgressionState = { ...cur, equippedTitle: titleName };
            setProgression(nextProg);
            persistProgression(nextProg);
          }}
          onClaimDailyStreak={() => {
            const today = getTodayQuestDateKey();
            const day = getNextStreakDay(metaDataRef.current);
            const reward = STREAK_REWARDS[Math.max(0, Math.min(6, day - 1))];
            persistMetaData((prev) => {
              if (!canClaimDailyStreak(prev)) return prev;
              return {
                ...prev,
                coins: prev.coins + reward.coins,
                streakCount: day,
                lastStreakDate: today,
              };
            });
            const uid = authUserRef.current?.uid || 'guest';
            setQuestData((prev) => {
              const nextQ: QuestSaveData = { ...prev, totalXp: prev.totalXp + reward.xp };
              saveQuestSave(uid, nextQ);
              return nextQ;
            });
            if (reward.bonusTitle) {
              const cur = progressionRef.current;
              const nextProg: ProgressionState = {
                ...cur,
                unlockedTitles: Array.from(new Set([...(cur.unlockedTitles || []), reward.bonusTitle])),
              };
              setProgression(nextProg);
              persistProgression(nextProg);
            }
            soundManager.playUnlockFanfare('gold');
          }}
          onCompleteDailySpin={(slice: WheelSliceDef) => {
            const today = getTodayQuestDateKey();
            persistMetaData((prev) => {
              if (!canSpinDailyWheel(prev)) return prev;
              let nextCoins = prev.coins + slice.coins;
              let nextTaunts = prev.ownedTaunts;
              if (slice.tauntId) {
                if (prev.ownedTaunts.includes(slice.tauntId)) {
                  nextCoins += slice.fallbackCoins ?? 200;
                } else {
                  nextTaunts = [...prev.ownedTaunts, slice.tauntId];
                }
              }
              return {
                ...prev,
                coins: nextCoins,
                ownedTaunts: nextTaunts,
                lastSpinDate: today,
              };
            });
            if (slice.xp > 0) {
              const uid = authUserRef.current?.uid || 'guest';
              setQuestData((prev) => {
                const nextQ: QuestSaveData = { ...prev, totalXp: prev.totalXp + slice.xp };
                saveQuestSave(uid, nextQ);
                return nextQ;
              });
            }
          }}
          onStartBossEvent={(boss: BossEventDef) => {
            activeBossEventRef.current = boss;
            setShowShopHub(false);
            const playerPick = p1IdRef.current === boss.bossId
              ? (YOUTUBER_ROSTER.find((f) => f.id !== boss.bossId)?.id || 'sourav_joshi')
              : p1IdRef.current;
            setP1Id(playerPick);
            setP2Id(boss.bossId);
            launchMatch(playerPick, boss.bossId, 'boss_event', 'hard', true, boss.hpMultiplier, 'mumbai_rooftop');
          }}
          onClose={() => setShowShopHub(false)}
        />
      )}

      {showFanClubs && (
        <FanClubsModal
          meta={metaData}
          engagement={engagementData}
          onClaimClubMilestone={(milestoneId, coins) => {
            if (engagementData.clubWeeklyMilestonesClaimed.includes(milestoneId)) return;
            persistEngagementData((prev) => ({
              ...prev,
              clubWeeklyMilestonesClaimed: Array.from(
                new Set([...prev.clubWeeklyMilestonesClaimed, milestoneId])
              ),
            }));
            persistMetaData((prev) => ({ ...prev, coins: prev.coins + coins }));
          }}
          onJoinClub={(clubId) => {
            persistMetaData((prev) => ({
              ...prev,
              clubId,
            }));
          }}
          onClose={() => setShowFanClubs(false)}
        />
      )}

      {showDailyHub && (
        <DailyRetentionModal
          initialTab={dailyHubTab}
          state={retentionState}
          playerHandle={playerProfile.handle}
          defaultFighterId={p1Id}
          defaultArenaId={arenaId}
          isOwnerAdmin={ownerAccess}
          onClaimStreak={() => {
            const todayKey = getTodayQuestDateKey();
            const status = computeStreakClaimStatus(retentionStateRef.current, todayKey);
            if (!status.canClaimToday) return;
            const reward = RETENTION_STREAK_REWARDS[status.nextDay - 1] ?? RETENTION_STREAK_REWARDS[0];
            persistRetentionState((prev) => ({
              ...prev,
              streakDay: status.nextDay,
              lastClaimDateKey: todayKey,
              freezeAvailable: status.willUseFreeze ? false : prev.freezeAvailable,
              freezeUsedNoticeDate: status.willUseFreeze ? todayKey : prev.freezeUsedNoticeDate,
            }));
            persistMetaData((prev) => ({ ...prev, coins: prev.coins + reward.coins }));
            if (reward.xp > 0) {
              const uid = authUserRef.current?.uid || 'guest';
              setQuestData((prev) => {
                const nextQ: QuestSaveData = { ...prev, totalXp: prev.totalXp + reward.xp };
                saveQuestSave(uid, nextQ);
                return nextQ;
              });
            }
            if (reward.hitEffectId) {
              persistFxState((prev) => ({
                ...prev,
                ownedHitIds: Array.from(new Set([...prev.ownedHitIds, reward.hitEffectId!])),
              }));
            }
            if (reward.title) {
              const curProg = progressionRef.current;
              if (!(curProg.unlockedTitles || []).includes(reward.title)) {
                const nextProg: ProgressionState = {
                  ...curProg,
                  unlockedTitles: [...(curProg.unlockedTitles || []), reward.title],
                };
                setProgression(nextProg);
                persistProgression(nextProg);
              }
            }
          }}
          onStartRivalRevenge={(rivalId) => {
            setShowDailyHub(false);
            activeRivalMatchRef.current = true;
            activeFriendChallengeRef.current = null;
            activeChaosOverrideRef.current = null;
            const pick =
              p1IdRef.current === rivalId
                ? (YOUTUBER_ROSTER.find((f) => f.id !== rivalId)?.id || 'sourav_joshi')
                : p1IdRef.current;
            setP1Id(pick);
            setP2Id(rivalId);
            launchMatch(pick, rivalId, 'versus_ai', 'hard', true, 1.18, 'mumbai_rooftop');
          }}
          onStartChaosMatch={(modifier) => {
            setShowDailyHub(false);
            activeRivalMatchRef.current = false;
            activeFriendChallengeRef.current = null;
            activeChaosOverrideRef.current = modifier;
            launchMatch(p1IdRef.current, p2Id, 'versus_ai', difficulty, false, undefined, arenaId);
          }}
          onClaimCardTier={(fighterId: FighterId, tier: CardTier) => {
            const coins = CARD_TIER_REWARDS[tier];
            let granted = false;
            persistRetentionState((prev) => {
              const cur = prev.cards[fighterId] ?? {
                wins: 0,
                matches: 0,
                supers: 0,
                maxCombo5: 0,
                claimedTiers: [],
              };
              if (cur.claimedTiers.includes(tier)) return prev;
              granted = true;
              return {
                ...prev,
                cards: {
                  ...prev.cards,
                  [fighterId]: {
                    ...cur,
                    claimedTiers: [...cur.claimedTiers, tier],
                  },
                },
              };
            });
            if (granted) {
              persistMetaData((prev) => ({ ...prev, coins: prev.coins + coins }));
            }
          }}
          onStartFriendChallenge={(challenge) => {
            setShowDailyHub(false);
            persistRetentionState((prev) => ({ ...prev, activeChallenge: challenge }));
            activeFriendChallengeRef.current = challenge;
            activeRivalMatchRef.current = false;
            activeChaosOverrideRef.current = null;
            const pick =
              p1IdRef.current === challenge.fighterId
                ? (YOUTUBER_ROSTER.find((f) => f.id !== challenge.fighterId)?.id || 'sourav_joshi')
                : p1IdRef.current;
            setP1Id(pick);
            setP2Id(challenge.fighterId);
            launchMatch(
              pick,
              challenge.fighterId,
              'versus_ai',
              'medium',
              false,
              undefined,
              challenge.arenaId
            );
          }}
          onClose={() => setShowDailyHub(false)}
        />
      )}

      {monthlyClubResult && (
        <MonthlyClubResultModal
          champion={monthlyClubResult.champion}
          playerWon={monthlyClubResult.playerWon}
          bonusCoins={MONTHLY_CLUB_WINNER_BONUS_COINS}
          bonusJustAwarded={monthlyClubResult.bonusJustAwarded}
          onViewClubs={() => {
            setMonthlyClubResult(null);
            setShowFanClubs(true);
          }}
          onClose={() => setMonthlyClubResult(null)}
        />
      )}

      {yearlyClubReward && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Yearly Club Championship Reward"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-400/85 bg-gradient-to-b from-[#241807] via-[#12121d] to-[#080b12] p-6 text-center shadow-[0_28px_72px_rgba(0,0,0,0.92)]">
            <div className="text-xs font-black uppercase tracking-widest text-amber-300">
              {yearlyClubReward.year} Yearly Club Awards
            </div>
            <h2 className="font-display mt-2 text-3xl font-black uppercase text-white">
              #{yearlyClubReward.rank} {getClubName(yearlyClubReward.clubId)}
            </h2>
            <p className="mt-2 text-xs text-slate-300">
              Your club finished #{yearlyClubReward.rank} in total months won during {yearlyClubReward.year}!
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-amber-300/60 bg-amber-500/20 px-5 py-2.5 text-lg font-black text-amber-200">
              +{yearlyClubReward.prizeCoins.toLocaleString()} Coins
            </div>
            <div className="mt-5 flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setYearlyClubReward(null);
                  setShowFanClubs(true);
                }}
                className="rounded-xl border border-sky-400/50 bg-sky-500/15 px-4 py-2 text-xs font-black uppercase text-sky-200 hover:bg-sky-500/25 cursor-pointer"
              >
                View Clubs
              </button>
              <button
                type="button"
                onClick={() => setYearlyClubReward(null)}
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                Claimed!
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'title' && !bootLoading && authUser && !authUser.emailVerified && !verifyBannerDismissed && (
        <div className="fixed bottom-3 left-1/2 z-40 w-[min(94vw,460px)] -translate-x-1/2 rounded-xl border border-amber-400/50 bg-[#0d1220]/95 px-3 py-2 text-xs text-amber-100 shadow-[0_12px_32px_rgba(0,0,0,0.75)] backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold leading-tight">
              Verify your email to enable cloud saves &amp; leaderboard.
            </span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setVerifyBannerDismissed(true)}
              className="shrink-0 rounded px-1.5 py-0.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              ×
            </button>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={verifyBusy}
              onClick={() => void handleResendVerification()}
              className="rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
            >
              Resend Link
            </button>
            <button
              type="button"
              disabled={verifyBusy}
              onClick={() => void handleRefreshVerification()}
              className="rounded-md border border-sky-400/50 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-100 hover:bg-sky-500/25 disabled:opacity-60 cursor-pointer"
            >
              I Verified
            </button>
            {verifyStatusMsg && (
              <span className="text-[11px] text-emerald-200">{verifyStatusMsg}</span>
            )}
          </div>
        </div>
      )}

      {/* Live Owner Announcement Banner (shown to all players outside matches) */}
      {appSettings.announcementEnabled &&
        appSettings.announcementText.trim().length > 0 &&
        dismissedAnnouncementId !== appSettings.announcementId &&
        screen !== 'match' &&
        !appSettings.maintenanceEnabled && (
          <div className="fixed top-2.5 left-1/2 z-[60] w-[min(94vw,540px)] -translate-x-1/2 rounded-xl border border-sky-400/60 bg-[#0b1324]/95 px-3.5 py-2 text-xs text-white shadow-[0_14px_38px_rgba(0,0,0,0.8)] backdrop-blur-md">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <span
                  className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                    appSettings.announcementType === 'event'
                      ? 'bg-amber-400 text-slate-950'
                      : appSettings.announcementType === 'info'
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-emerald-400 text-slate-950'
                  }`}
                >
                  {appSettings.announcementType}
                </span>
                <span className="leading-snug font-semibold text-slate-100 break-words">
                  {appSettings.announcementText}
                </span>
              </div>
              <button
                type="button"
                aria-label="Dismiss announcement"
                onClick={() => {
                  setDismissedAnnouncementId(appSettings.announcementId);
                  try {
                    localStorage.setItem(DISMISSED_ANNOUNCEMENT_KEY, appSettings.announcementId);
                  } catch {
                    // ignore storage error
                  }
                }}
                className="shrink-0 rounded px-1.5 py-0.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                ×
              </button>
            </div>
          </div>
        )}

      {/* Owner reminder when Maintenance Mode is active */}
      {ownerAccess && appSettings.maintenanceEnabled && screen !== 'match' && (
        <button
          type="button"
          onClick={() => setShowOwnerStats(true)}
          className="fixed bottom-3 left-3 z-[60] rounded-lg border border-amber-400/70 bg-amber-950/90 px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-amber-200 shadow-lg hover:bg-amber-900 cursor-pointer"
        >
          Maintenance ON · Tap to Manage
        </button>
      )}

      {/* Fullscreen Maintenance / Update screen for non-owner players */}
      {appSettings.maintenanceEnabled && !ownerAccess && !showAuthModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game Updating"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-gradient-to-b from-[#0b1020] via-[#090d18] to-[#05070d] p-4 text-center"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-400/60 bg-[#0e1424]/95 p-6 shadow-[0_28px_72px_rgba(0,0,0,0.92)]">
            <div className="mx-auto mb-3 inline-flex rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-1 text-[10px] font-black uppercase tracking-[0.22em] text-amber-200">
              Updating Soon
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black italic uppercase tracking-wide text-white">
              Back Soon!
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {appSettings.maintenanceMessage || 'Back soon — updating the game with something awesome!'}
            </p>
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="mt-5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              Owner Sign In
            </button>
          </div>
        </div>
      )}

      <LandscapePrompt />
      <OfflineIndicator />
    </div>
  );
}
