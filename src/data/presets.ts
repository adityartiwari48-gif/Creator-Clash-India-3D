import {
  ActiveTournamentRun,
  ArenaConfig,
  ComboChallengeDef,
  DailyTournamentReward,
  FighterConfig,
  FighterId,
  MissionDef,
} from '../types/game';

export const YOUTUBER_ROSTER: FighterConfig[] = [
  {
    id: 'sourav_joshi',
    name: 'Vlog King',
    handle: '@VlogKing',
    outfitSummary: 'Messy black 3D hair, black-framed glasses, bright yellow hoodie & vlogging camera',
    superName: 'Vlogging Drone Swarm',
    introLine: 'Aaj ka vlog bahut crazy hone wala hai!',
    tauntLine: 'Piyush, camera angle sahi rakh!',
    superLine: 'Dekho guys, kya mast view aa raha hai!',
    superAudioUrl: '/assets/aistudio/Sourav-joshi-2026-12-17-18-33-dekho-guys-kya-mast-view-aa-rha-hai_10fafd1c.mp3',
    koLine: 'Milte hain kal ke vlog mein, bye!',
    voicePitch: 1.32,
    voiceRate: 1.16,
    superDesc: 'High-speed vlogging drone swarm dash attack with blinding flashburst.',
    primaryColor: '#facc15',
    secondaryColor: '#1e3a6e',
    accentColor: '#fde047',
    skinColor: '#e2b08e',
    hairColor: '#18181b',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_17845e82.png',
      sx: 0.1,
      sy: 0.02,
      size: 0.54,
      portraitSx: 0.08,
      portraitSy: 0.0,
      portraitSize: 0.58,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_17845e82.png',
      sx: 0.08,
      sy: 0.0,
      size: 0.58,
    },
    stats: { speed: 10, power: 7, defense: 6, range: 8, massKg: 68 },
  },
  {
    id: 'gamerfleet',
    name: 'Pahadi Gamer',
    handle: '@PahadiGamer',
    outfitSummary: 'Neat dark hair, glowing cyan LED gamer headset & green-and-black hoodie',
    superName: 'Mega Bedwars Drop',
    introLine: 'Aaj toh full lobby wipe hogi!',
    tauntLine: 'Bhai, yeh kya lag ho raha hai?!',
    superLine: 'Bhai log, yeh kya ho raha hai?!',
    superAudioUrl: '/assets/aistudio/anshu-bhist-gamerfleet-2026-12-17-19-06-bhai-log_-yeh-kya-ho-rha-hai_15c122c2.mp3',
    koLine: 'GG boys, easy clap!',
    voicePitch: 0.92,
    voiceRate: 1.04,
    superDesc: 'Rains heavy exploding pixel blocks from above onto the target.',
    primaryColor: '#16a34a',
    secondaryColor: '#0f172a',
    accentColor: '#22d3ee',
    skinColor: '#dba782',
    hairColor: '#171717',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_7e997424.png',
      sx: 0.22,
      sy: 0.12,
      size: 0.56,
      portraitSx: 0.22,
      portraitSy: 0.12,
      portraitSize: 0.56,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_7e997424.png',
      sx: 0.22,
      sy: 0.12,
      size: 0.56,
    },
    stats: { speed: 7, power: 9, defense: 8, range: 8, massKg: 80 },
  },
  {
    id: 'scout_sniper',
    name: 'Headshot Master',
    handle: '@HeadshotMaster',
    outfitSummary: 'Tactical headband, focused expression & esports jersey',
    superName: 'M416 Full Spray Barrage',
    introLine: 'Scope on, target locked!',
    tauntLine: 'Cover mein reh, spray aane wala hai!',
    superLine: 'Teko feel dilwa doon ki pro gaming hoti kaisi hai?',
    superAudioUrl: '/assets/aistudio/scout_clean.mp3',
    koLine: 'Chicken Dinner apne naam!',
    voicePitch: 1.08,
    voiceRate: 1.18,
    superDesc: 'Fires a blistering volley of high-speed tactical tracer projectiles.',
    primaryColor: '#0f766e',
    secondaryColor: '#1e293b',
    accentColor: '#2dd4bf',
    skinColor: '#c8946e',
    hairColor: '#18181b',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_a9a77834.png',
      sx: 0.28,
      sy: 0.02,
      size: 0.44,
      portraitSx: 0.28,
      portraitSy: 0.02,
      portraitSize: 0.44,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_a9a77834.png',
      sx: 0.28,
      sy: 0.02,
      size: 0.44,
    },
    stats: { speed: 9, power: 8, defense: 7, range: 10, massKg: 74 },
  },
  {
    id: 'triggered_insaan',
    name: 'Live Insaan',
    handle: '@LiveInsaan',
    outfitSummary: 'Neat dark hair, rectangular glasses, playful smirk & royal blue hoodie',
    superName: 'Cringe Laugh Shockwave',
    introLine: 'Bhai yeh kya cringe chal raha hai?!',
    tauntLine: 'Ruk abhi tera roast video banata hoon!',
    superLine: 'Hello ji hello hello, you are a buffalo, tera kachha yellow!',
    superAudioUrl: '/assets/aistudio/WhatsApp_Audio_2026-12-19_at_19.17.05_b2b25cf9.mp4',
    koLine: 'Hahahaha, khatam tata bye-bye!',
    voicePitch: 1.24,
    voiceRate: 1.22,
    superDesc: 'Unleashes an expanding sonic laugh wave packed with meme shocks.',
    primaryColor: '#1d4ed8',
    secondaryColor: '#0f172a',
    accentColor: '#f8fafc',
    skinColor: '#dfb08a',
    hairColor: '#1c1917',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_09b12439.png',
      sx: 0.05,
      sy: 0.0,
      size: 0.9,
      portraitSx: 0.05,
      portraitSy: 0.0,
      portraitSize: 0.9,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_09b12439.png',
      sx: 0.05,
      sy: 0.0,
      size: 0.9,
    },
    stats: { speed: 8, power: 8, defense: 7, range: 9, massKg: 72 },
  },
  {
    id: 'techno_gamerz',
    name: 'Supercar Don',
    handle: '@SupercarDon',
    outfitSummary: 'Side-swept hair, sleek gaming headset & black-and-gold gamer jacket',
    superName: 'Supercar Rampage',
    introLine: 'Aaj showroom se nayi gaadi niklegi!',
    tauntLine: 'Mere mansion ke saamne tik nahi payega!',
    superLine: 'Video pasand aayi ho toh like zaroor kar dena!',
    superAudioUrl: '/assets/aistudio/Techno-gamerz-2026-12-18-18-54-Video-pasand-aayi-ho-toh-like-zaroor-kar-dena__986ad13b.mp3',
    koLine: 'Mission Passed! Respect +100!',
    voicePitch: 0.88,
    voiceRate: 1.02,
    superDesc: 'Summons a roaring low-poly supercar that drifts through the opponent.',
    primaryColor: '#18181b',
    secondaryColor: '#0f172a',
    accentColor: '#facc15',
    skinColor: '#ddb08a',
    hairColor: '#1a1715',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_1e7fe2b2.png',
      sx: 0.06,
      sy: 0.03,
      size: 0.82,
      portraitSx: 0.06,
      portraitSy: 0.03,
      portraitSize: 0.82,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_1e7fe2b2.png',
      sx: 0.06,
      sy: 0.03,
      size: 0.82,
    },
    stats: { speed: 9, power: 9, defense: 8, range: 9, massKg: 82 },
  },
  {
    id: 'total_gaming',
    name: 'Booyah Boss',
    handle: '@BooyahBoss',
    outfitSummary: 'Dark hoodie hood up, glowing golden mask/visor & white-and-orange jacket',
    superName: 'Booyah Mega Beam',
    introLine: 'Mask ke peeche ka raaz aaj khulega!',
    tauntLine: 'Arey bhai bhai, itna gussa kyun?!',
    superLine: 'Hacker hai bhai, hacker hai! Isko bolte hain asli hacking!',
    superAudioUrl: '/assets/aistudio/booyah_boss_short.mp3',
    koLine: 'Booyah! Sabki bolti band!',
    voicePitch: 1.04,
    voiceRate: 1.12,
    superDesc: 'Fires a blazing fireball energy beam across the entire arena.',
    primaryColor: '#f8fafc',
    secondaryColor: '#18181b',
    accentColor: '#f97316',
    skinColor: '#d9a47e',
    hairColor: '#18181b',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_f2ac7809.png',
      sx: 0.04,
      sy: 0.01,
      size: 0.92,
      portraitSx: 0.04,
      portraitSy: 0.01,
      portraitSize: 0.92,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_f2ac7809.png',
      sx: 0.04,
      sy: 0.01,
      size: 0.92,
    },
    stats: { speed: 8, power: 10, defense: 7, range: 10, massKg: 76 },
  },
  {
    id: 'mythpat',
    name: 'Mimicry Baba',
    handle: '@MimicryBaba',
    outfitSummary: 'Spiky casual hair, wide expressive eyes & purple-and-white jacket',
    superName: 'Mimicry Shadow Clone',
    introLine: 'Aaj kis ki awaaz nikaloon?',
    tauntLine: 'Arey bhai, script mein yeh nahi tha!',
    superLine: 'Namaskar main Baburao Ganpatrao Apte! Yeh munh se supari nikaal ke baat kar re baba!',
    superAudioUrl: '/assets/aistudio/mythpat_short.mp3',
    koLine: 'Original se bhi better acting!',
    voicePitch: 0.84,
    voiceRate: 1.14,
    superDesc: 'Teleports skyward in purple warp rings and slams down with sonic bass.',
    primaryColor: '#7c3aed',
    secondaryColor: '#1e1b4b',
    accentColor: '#f8fafc',
    skinColor: '#deb08a',
    hairColor: '#1c1917',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_2779e149.png',
      sx: 0.335,
      sy: 0.32,
      size: 0.2,
      portraitSx: 0.335,
      portraitSy: 0.32,
      portraitSize: 0.2,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_2779e149.png',
      sx: 0.335,
      sy: 0.32,
      size: 0.2,
    },
    stats: { speed: 9, power: 8, defense: 8, range: 8, massKg: 74 },
  },
  {
    id: 'carryminati',
    name: 'Roast Sultan',
    handle: '@RoastSultan',
    outfitSummary: 'Spiky hair, dark aviators, trimmed beard & red-and-black hoodie',
    superName: 'Roast Mic Tsunami',
    introLine: 'Toh kaise hain aap log?!',
    tauntLine: 'Abey saale, roast hone ke liye ready ho ja!',
    superLine: 'Abhi toh party shuru hui hai!',
    superAudioUrl: '/assets/aistudio/Carryminati-2026-12-18-18-44-abhi-to-party-shuru-hui-hai__536d6ac3.mp3',
    koLine: 'Abey saale, pehle hi bola tha!',
    voicePitch: 0.72,
    voiceRate: 1.16,
    superDesc: 'Slams a fiery mic to unleash a mega crimson soundwave tsunami.',
    primaryColor: '#dc2626',
    secondaryColor: '#18181b',
    accentColor: '#ef4444',
    skinColor: '#dfad86',
    hairColor: '#1c1917',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_cc5f351e.png',
      sx: 0.31,
      sy: 0.0,
      size: 0.6,
      portraitSx: 0.31,
      portraitSy: 0.0,
      portraitSize: 0.6,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_cc5f351e.png',
      sx: 0.31,
      sy: 0.0,
      size: 0.6,
    },
    stats: { speed: 8, power: 10, defense: 7, range: 9, massKg: 80 },
  },
  {
    id: 'dhruv_explainer',
    name: 'Fact Bhai',
    handle: '@FactBhai',
    outfitSummary: 'Neat parted hair, clean-shaven face & smart casual sky-blue shirt',
    superName: 'Fact Check Laser',
    introLine: 'Namaskar dosto, aaj ka sach dekhte hain!',
    tauntLine: 'Data aur facts check karo pehle!',
    superLine: 'Chaliye iska poora sach dekhte hain!',
    superAudioUrl: '/assets/aistudio/DHRUV-RATHEE-2026-12-15-18-27-Chaliye-iska-poora-sach-dekhte-hain__8004ad9e.mp3',
    koLine: 'Logic ke saamne koi nahi tikta!',
    voicePitch: 0.96,
    voiceRate: 1.0,
    superDesc: 'Projects a pinpoint cyan Fact Check Laser beam from his pointer stick.',
    primaryColor: '#38bdf8',
    secondaryColor: '#1e293b',
    accentColor: '#0284c7',
    skinColor: '#e2b28d',
    hairColor: '#26211e',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_ba6ff7ce.png',
      sx: 0.06,
      sy: 0.03,
      size: 0.88,
      portraitSx: 0.06,
      portraitSy: 0.03,
      portraitSize: 0.88,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_ba6ff7ce.png',
      sx: 0.06,
      sy: 0.03,
      size: 0.88,
    },
    stats: { speed: 7, power: 8, defense: 9, range: 10, massKg: 74 },
  },
  {
    id: 'ashish_sketch',
    name: 'Vines Raja',
    handle: '@VinesRaja',
    outfitSummary: 'Styled quiff hair, energetic grin & orange-and-black bomber jacket',
    superName: 'Bijli Thunder Strike',
    introLine: 'Aaj full blockbuster action hoga!',
    tauntLine: 'Bhai, yeh toh out of syllabus aa gaya!',
    superLine: 'Humare yahan aisa hi hota hai!',
    superAudioUrl: '/assets/aistudio/bijli_raja_clean.mp3',
    koLine: 'Blockbuster ending ho gayi!',
    voicePitch: 1.12,
    voiceRate: 1.15,
    superDesc: 'Snaps the clapperboard to call down a giant golden lightning bolt.',
    primaryColor: '#ea580c',
    secondaryColor: '#18181b',
    accentColor: '#fde047',
    skinColor: '#daa680',
    hairColor: '#1c1917',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_9ea93229.png',
      sx: 0.1,
      sy: 0.05,
      size: 0.76,
      portraitSx: 0.1,
      portraitSy: 0.05,
      portraitSize: 0.76,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_9ea93229.png',
      sx: 0.1,
      sy: 0.05,
      size: 0.76,
    },
    stats: { speed: 8, power: 9, defense: 7, range: 9, massKg: 77 },
  },
  {
    id: 'samay_chess',
    name: 'Supreme Leader',
    handle: '@SupremeLeader',
    outfitSummary: 'Curly 3D hair, friendly grin & black-and-white checkered hoodie',
    superName: 'Checkmate Giant Rook',
    introLine: 'Teri chaal pehle hi padh li thi!',
    tauntLine: 'Blunder kar diya bhai tune!',
    superLine: 'Kya hi match tha!',
    superAudioUrl: '/assets/aistudio/Samay-raina-2026-12-19-18-21-kya-hi-match-tha______6d2e97ae.mp3',
    koLine: 'Checkmate! Game over!',
    voicePitch: 0.76,
    voiceRate: 1.05,
    superDesc: 'Drops a colossal 3D chess rook onto a glowing checkered shock ring.',
    primaryColor: '#18181b',
    secondaryColor: '#27272a',
    accentColor: '#f8fafc',
    skinColor: '#d9a782',
    hairColor: '#161412',
    realFaceCrop: {
      imageUrl: '/assets/aistudio/image_e721a794.png',
      sx: 0.145,
      sy: 0.02,
      size: 0.68,
      portraitSx: 0.145,
      portraitSy: 0.02,
      portraitSize: 0.68,
    },
    hudPortrait: {
      imageUrl: '/assets/aistudio/image_e721a794.png',
      sx: 0.145,
      sy: 0.02,
      size: 0.68,
    },
    stats: { speed: 6, power: 10, defense: 10, range: 8, massKg: 88 },
  },
];

export const SHOWDOWN_ARENAS: ArenaConfig[] = [
  {
    id: 'creator_studio',
    name: 'Creator Studio Live',
    subtitle: 'Gold & Crimson Broadcast Arena, Curved Arch & LED Wall',
    skyColor: '#2d0f1e',
    fogColor: '#5c1d28',
  },
  {
    id: 'mumbai_rooftop',
    name: 'Fan Fest Open Stage',
    subtitle: 'Neon Concert Rooftop, Skyline Towers & Festival Lasers',
    skyColor: '#130d33',
    fogColor: '#261754',
  },
];

export const ALL_MISSIONS: MissionDef[] = [
  {
    id: 'silver',
    tierName: 'Silver Play Button',
    subsLabel: '100K Subs',
    opponentsCount: 3,
    difficulty: 'easy',
    requiredSupers: 0,
    hasBoss: false,
    rewardLabel: '3D Silver Play Button + Silver Dash Trail',
    description: 'Defeat 3 consecutive creator rivals on Easy difficulty.',
  },
  {
    id: 'gold',
    tierName: 'Gold Play Button',
    subsLabel: '1M Subs',
    opponentsCount: 5,
    difficulty: 'medium',
    requiredSupers: 2,
    hasBoss: false,
    rewardLabel: '3D Gold Play Button + Golden Hit-Sparks',
    description: 'Defeat 5 consecutive opponents on Medium and land at least 2 Special Moves.',
  },
  {
    id: 'diamond',
    tierName: 'Diamond Play Button',
    subsLabel: '10M Subs',
    opponentsCount: 6,
    difficulty: 'hard',
    requiredSupers: 0,
    hasBoss: true,
    bossHpMultiplier: 1.3,
    accentColor: '#38bdf8',
    rewardLabel: '3D Diamond Play Button + Selectable Diamond Skins',
    description: 'Survive a 6-fighter Hard gauntlet ending with a 1.3x HP Boss clash.',
  },
  {
    id: 'ruby',
    tierName: 'Ruby Play Button',
    subsLabel: '50M Subs',
    opponentsCount: 7,
    difficulty: 'hard',
    requiredSupers: 3,
    hasBoss: true,
    bossHpMultiplier: 1.4,
    accentColor: '#e11d48',
    rewardLabel: '3D Ruby Play Button + Crimson Ruby Hit-Sparks',
    description: 'Defeat 7 Hard rivals, land 3+ Shakti Specials, and beat a 1.4x HP Ruby Boss.',
  },
  {
    id: 'red_diamond',
    tierName: 'Red Diamond Play Button',
    subsLabel: '100M Subs',
    opponentsCount: 8,
    difficulty: 'hard',
    requiredSupers: 4,
    hasBoss: true,
    bossHpMultiplier: 1.5,
    accentColor: '#fb7185',
    rewardLabel: '3D Red Diamond Play Button + Red Diamond Fighter Skins',
    description: 'Conquer an 8-fighter Hard gauntlet with 4+ Specials and a 1.5x HP Red Diamond Boss.',
  },
  {
    id: 'tigers_eye',
    tierName: "Tiger's Eye Play Button",
    subsLabel: '250M Subs',
    opponentsCount: 9,
    difficulty: 'hard',
    requiredSupers: 5,
    hasBoss: true,
    bossHpMultiplier: 1.6,
    accentColor: '#f59e0b',
    rewardLabel: "3D Tiger's Eye Play Button + Golden Tiger Dash Trail",
    description: 'Outlast 9 Hard rivals with 5+ Specials and defeat a 1.6x HP Tiger Boss.',
  },
  {
    id: 'emerald_crown',
    tierName: 'Emerald Crown Play Button',
    subsLabel: '500M Subs',
    opponentsCount: 10,
    difficulty: 'hard',
    requiredSupers: 6,
    hasBoss: true,
    bossHpMultiplier: 1.75,
    accentColor: '#10b981',
    rewardLabel: '3D Emerald Crown Play Button + Imperial Emerald Aura',
    description: 'Master a 10-fighter Hard gauntlet with 6+ Specials and a 1.75x HP Apex Boss.',
  },
];

// Keep only the first 4 missions active for now; switch back to ALL_MISSIONS when requested.
export const MISSIONS: MissionDef[] = ALL_MISSIONS.slice(0, 4);

export const COMBO_CHALLENGES: ComboChallengeDef[] = [
  {
    id: 'warmup_flurry',
    title: 'Trial 01 · Street Jab Flurry',
    subtitle: 'Basic 3-Hit Light-to-Uppercut Chain',
    sequenceLabels: ['Punch [F]', 'Cross [F]', 'Uppercut [F]'],
    targetHits: 3,
    targetDamage: 20,
    hint: 'Step chest-to-chest and tap F · F · F in steady rhythm!',
  },
  {
    id: 'creator_kick_link',
    title: 'Trial 02 · Creator Kick Link',
    subtitle: 'Chain Fast Punches into a Heavy Kick',
    sequenceLabels: ['Jab [F]', 'Cross [F]', 'Heavy Kick [G]'],
    targetHits: 3,
    targetDamage: 26,
    hint: 'Tap F · F then immediately press G to smash them back!',
  },
  {
    id: 'aerial_ambush',
    title: 'Trial 03 · Airborne Ambush',
    subtitle: 'High-Damage 4-Hit Pressure Chain',
    sequenceLabels: ['Jump [W] + Kick [G]', 'Jab [F]', 'Cross [F]', 'Kick [G]'],
    targetHits: 4,
    targetDamage: 36,
    hint: 'Open with a jumping kick, then chain F · F · G!',
  },
  {
    id: 'guard_breaker_blitz',
    title: 'Trial 04 · Blitz Rushdown',
    subtitle: '5-Hit Heavy Strike Frenzy',
    sequenceLabels: ['Jump [W] + Kick [G]', 'Jab [F]', 'Cross [F]', 'Kick [G]', 'Follow-up [F]'],
    targetHits: 5,
    targetDamage: 46,
    hint: 'Corner the dummy and chain Jump Kick + F · F · G · F for a 5-hit burst!',
  },
  {
    id: 'shakti_finisher',
    title: 'Trial 05 · Shakti Super Finisher',
    subtitle: 'Cancel Any Hit into a 2.8s Flying Super!',
    sequenceLabels: ['Jab [F]', 'Cross [F]', 'Kick [G]', 'SHAKTI [H]'],
    targetHits: 4,
    targetDamage: 62,
    requiresSuper: true,
    hint: 'Land F · F · G then press H (or Space) right on impact to Super-Cancel!',
  },
];

export function getFighterById(id: FighterId): FighterConfig {
  return YOUTUBER_ROSTER.find((f) => f.id === id) || YOUTUBER_ROSTER[0];
}

export function buildMissionOpponents(
  mission: MissionDef,
  playerId: FighterId
): FighterId[] {
  const pool = YOUTUBER_ROSTER.map((f) => f.id).filter((id) => id !== playerId);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);

  if (!mission.hasBoss) {
    return shuffled.slice(0, mission.opponentsCount);
  }

  const bossCandidates: FighterId[] = (
    ['carryminati', 'total_gaming', 'techno_gamerz', 'samay_chess'] as FighterId[]
  ).filter((b) => b !== playerId);
  const boss = bossCandidates[Math.floor(Math.random() * bossCandidates.length)];
  const others = shuffled.filter((id) => id !== boss);
  return [...others.slice(0, mission.opponentsCount - 1), boss];
}

export const TOURNAMENT_ROUND_NAMES: [string, string, string, string] = [
  'Round of 16',
  'Quarter-Final',
  'Semi-Final',
  'Grand Final',
];

export const DAILY_TOURNAMENT_POOL: Omit<DailyTournamentReward, 'dateKey'>[] = [
  {
    id: 'neon_studio_crown',
    titleName: 'Creator Studio Sovereign',
    trophyName: 'Golden Mic Championship Belt',
    arenaId: 'creator_studio',
    accentColor: '#f59e0b',
    description: 'Rule the Creator Neon Studio across 4 fierce elimination rounds.',
  },
  {
    id: 'lan_arena_immortal',
    titleName: 'Creator Clash Immortal',
    trophyName: 'Cyber Crown Chalice',
    arenaId: 'mumbai_rooftop',
    accentColor: '#38bdf8',
    description: 'Outplay 4 brackets of elite gamers on the Fan Fest Open Stage.',
  },
  {
    id: 'rooftop_monarch',
    titleName: 'Fan Fest Monarch',
    trophyName: 'Sunset Lion Cup',
    arenaId: 'mumbai_rooftop',
    accentColor: '#fb7185',
    description: 'Conquer the Mumbai Rooftop Fan Fest Grand Final showdown.',
  },
  {
    id: 'viral_grandmaster',
    titleName: 'Viral Grandmaster',
    trophyName: 'Prism Creator Crest',
    arenaId: 'creator_studio',
    accentColor: '#a855f7',
    description: 'Sweep the 4-round Creator Clash ladder without dropping a bracket.',
  },
  {
    id: 'shakti_overlord',
    titleName: 'Shakti Overload Titan',
    trophyName: 'Solar Flare Trophy',
    arenaId: 'creator_studio',
    accentColor: '#10b981',
    description: 'Claim victory in the Grand Final Boss Battle for the Solar Flare Trophy.',
  },
];

export function getDailyDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyTournamentReward(dateKey = getDailyDateKey()): DailyTournamentReward {
  const seed = hashSeed(dateKey);
  const template = DAILY_TOURNAMENT_POOL[seed % DAILY_TOURNAMENT_POOL.length];
  return { ...template, dateKey };
}

export function buildDailyTournamentBracket(
  playerId: FighterId,
  dateKey = getDailyDateKey()
): ActiveTournamentRun {
  let rng = hashSeed(`${dateKey}:${playerId}`) || 1337;
  const nextRand = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return rng / 4294967296;
  };

  const others = YOUTUBER_ROSTER.map((f) => f.id).filter((id) => id !== playerId);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }

  // Slot 0 is always P1, remaining slots filled deterministically for today (padded cleanly to 16)
  const r16: FighterId[] = [playerId, ...others];
  let padIdx = 0;
  while (r16.length < 16) {
    r16.push(others[padIdx % others.length]);
    padIdx += 1;
  }
  const r1Opp = r16[1];

  // Pick deterministic winners for matches 1..7 in R16
  const r8: FighterId[] = [playerId];
  for (let m = 1; m < 8; m++) {
    const a = r16[m * 2];
    const b = r16[m * 2 + 1];
    r8.push(nextRand() > 0.45 ? a : b);
  }
  const r2Opp = r8[1];

  // Quarter-Final winners for matches 1..3
  const r4: FighterId[] = [playerId];
  for (let m = 1; m < 4; m++) {
    const a = r8[m * 2];
    const b = r8[m * 2 + 1];
    r4.push(nextRand() > 0.45 ? a : b);
  }
  const r3Opp = r4[1];

  // Semi-Final winner from other side (match 1)
  const finalistOpp = nextRand() > 0.45 ? r4[2] : r4[3];
  const r2: FighterId[] = [playerId, finalistOpp];

  return {
    dateKey,
    playerId,
    roundIndex: 0,
    roundNames: TOURNAMENT_ROUND_NAMES,
    opponents: [r1Opp, r2Opp, r3Opp, finalistOpp],
    bracketRounds: [r16, r8, r4, r2],
    reward: getDailyTournamentReward(dateKey),
    completed: false,
  };
}
