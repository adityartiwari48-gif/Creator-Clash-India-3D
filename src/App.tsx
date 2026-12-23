import { useCallback, useEffect, useRef, useState } from 'react';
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
  preloadAvaturnGlb,
  queuePreloadAvaturnGlbs,
} from './engine/avaturnRig';
import { LoadingSplashScreen } from './components/LoadingSplashScreen';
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
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebase/config';
import {
  SavedRating,
  checkGoogleRedirectResult,
  fetchCloudMatchHistory,
  isOwnerAdmin,
  loadCloudRating,
  loadPlayerLeaderboardProfile,
  recordGuestLogin,
  saveCloudMatchRecord,
  saveCloudProgression,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutUser,
  submitCloudRating,
  syncUserProfileAndLoadProgression,
  upsertLeaderboardProfile,
} from './firebase/services';

const PROGRESSION_STORAGE_KEY = 'creator_clash_india_progression_v1';
const SETTINGS_STORAGE_KEY = 'creator_clash_india_settings_v1';
const AUTH_CHOICE_STORAGE_KEY = 'creator_clash_india_auth_choice_v1';
const GUEST_RATING_STORAGE_KEY = 'creator_clash_india_guest_rating_v1';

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
  useEmeraldAura: true,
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
  const [showRateUs, setShowRateUs] = useState(false);
  const [showAboutOwner, setShowAboutOwner] = useState(false);
  const [showOwnerStats, setShowOwnerStats] = useState(false);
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
  const questClaimableCount = getClaimableRewardCount(questData);
  const playerLevelInfo = getLevelInfo(questData.totalXp);

  const trackQuestStat = useCallback((stat: QuestStatKey, amount = 1) => {
    const uid = authUserRef.current?.uid || 'guest';
    setQuestData((prev) => {
      const next = recordQuestStat(prev, stat, amount);
      saveQuestSave(uid, next);
      return next;
    });
  }, []);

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
  const progressionRef = useRef<ProgressionState>(progression);
  progressionRef.current = progression;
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
        localStorage.setItem(AUTH_CHOICE_STORAGE_KEY, 'google');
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
      if (user.emailVerified) {
        void syncUserProfileAndLoadProgression(user, progressionRef.current)
          .then((merged) => {
            if (disposed) return;
            setProgression(merged);
            saveProgression(merged);
          })
          .catch(() => {
            // logged cleanly
          });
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
    setMatchHistory(loadLocalMatchHistory('guest'));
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
      if (activeUser && activeUser.emailVerified) {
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
      } else if (modeNow === 'mission') {
        category = 'cpu';
        modeLabel = 'Mission';
        opponentLabel = difficultyRef.current.toUpperCase();
      }

      const rpDelta = computeRpDelta(category, localWon);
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
      setMatchHistory((prev) => {
        const nextList = [rec, ...prev].slice(0, 60);
        saveLocalMatchHistory(uid, nextList);
        return nextList;
      });
      const activeUser = authUserRef.current;
      if (activeUser && activeUser.emailVerified) {
        void upsertLeaderboardProfile(activeUser, nextProfile).catch(() => {
          // non-fatal
        });
        void saveCloudMatchRecord(activeUser, rec).catch(() => {
          // non-fatal
        });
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

    // Portraits are embedded synchronously; warm active pair first, then queue all 11 real 3D GLBs (2 at a time)
    preloadAllFighterPortraits(YOUTUBER_ROSTER);
    const glbUrlById: Record<string, string> = {
      sourav_joshi: JOSHU_AVATURN_GLB_URL,
      gamerfleet: FLEETU_AVATURN_GLB_URL,
      scout_sniper: SCOUT_AVATURN_GLB_URL,
      triggered_insaan: TRIGU_AVATURN_GLB_URL,
      techno_gamerz: UJJWAL_AVATURN_GLB_URL,
      total_gaming: AJJU_AVATURN_GLB_URL,
      mythpat: MYTHU_AVATURN_GLB_URL,
      carryminati: CARRY_AVATURN_GLB_URL,
      dhruv_explainer: DHRUVU_AVATURN_GLB_URL,
      ashish_sketch: ASHU_AVATURN_GLB_URL,
      samay_chess: SAMAYU_AVATURN_GLB_URL,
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
      engineRef.current?.showTitlePreview(p1, p2, arenaId, progression, !bootLoading);
    } else if (screen === 'select') {
      engineRef.current?.showMenuPreview(p1, p2, arenaId, progression);
    } else {
      engineRef.current?.setProgression(progression);
    }
  }, [screen, p1, p2, arenaId, progression, bootLoading]);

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
      setMatchMode(mode);
      setScreen('match');
      engineRef.current?.startMatch({
        arenaId: overrideArenaId || arenaId,
        p1: getFighterById(fighter1Id),
        p2: getFighterById(fighter2Id),
        mode,
        difficulty: diff,
        isBossFight,
        bossHpMultiplier,
        progression: progressionRef.current,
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
          progression={progression}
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
          progression={progression}
          onStartDailyTournament={handleStartDailyTournament}
          onContinueDailyTournament={handleContinueDailyTournament}
          onClose={() => setShowTournament(false)}
        />
      )}

      {showMissions && (
        <MissionsModal
          progression={progression}
          onStartMission={handleStartMission}
          onToggleReward={handleToggleReward}
          onClose={() => setShowMissions(false)}
        />
      )}

      {showQuests && (
        <QuestsModal
          questData={questData}
          onStartDailyFight={handleStartDailyFight}
          onClaimDaily={(q) => applyQuestReward(q, 'daily')}
          onClaimAchievement={(a) => applyQuestReward(a, 'achievement')}
          onClose={() => setShowQuests(false)}
        />
      )}

      {showTrophies && (
        <TrophyShelfModal
          progression={progression}
          onClose={() => setShowTrophies(false)}
        />
      )}

      {ENABLE_SIGN_IN && !bootLoading && (showAuthModal || (authReady && !authUser && !authChoiceMade)) && (
        <WelcomeAuthModal
          onSignInGoogle={handleGoogleSignIn}
          onSignInGoogleRedirect={handleGoogleRedirectSignIn}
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
        <OwnerStatsModal onClose={() => setShowOwnerStats(false)} />
      )}

      {showProfileModal && (
        <ProfileModal
          profile={playerProfile}
          history={matchHistory}
          isSignedIn={Boolean(authUser)}
          onSaveProfile={handleSaveProfile}
          onClearHistory={handleClearMatchHistory}
          onSignOut={() => void handleSignOut()}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      <LandscapePrompt />
    </div>
  );
}
