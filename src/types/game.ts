import { DamageType, TargetMode, TerrainType, AbilityDefinition } from '../data/towerSchema';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TerrainZone {
  id: string;
  type: 'Naval' | 'Cliff' | 'DecorativeWater';
  shape: 'rect' | 'circle' | 'polygon';
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  r?: number;
  points?: Vec2[];
  label?: string;
  waterStyle?: 'ice' | 'thermal' | 'ocean' | 'river';
}

export type GameRealm = 'standard' | 'frostpunk';

export type EventId =
  | 'event_red_dawn'
  | 'event_iron_empire'
  | 'event_hollowed'
  | 'event_great_whiteout'
  | 'event_paradox_protocol'
  | 'event_armageddon'
  | 'event_division_part1'
  | 'event_division_part2'
  | 'event_santas_plea'
  | 'event_summer_break'
  | 'event_tower_battles'
  | 'event_evolutions'
  | 'event_fp_arks'
  | 'event_fp_refugees'
  | 'event_fp_last_autumn'
  | 'event_fp_surge'
  | 'event_space_station';

export type EventDifficulty = 'normal' | 'nightmare';

export type ParadoxEra = 'Industrial Surge' | 'WW1 Artillery Blitz' | 'Future Cyber Rush';

export interface EventDefinition {
  id: EventId;
  name: string;
  subtitle: string;
  themeLabel: string;
  realm: GameRealm;
  mapId: string;
  alternateMapIds?: string[];
  totalWaves: number;
  bossName: string;
  rewardTowerId: string;
  bonusRewardTowerIds?: string[]; // additional towers unlocked on victory
  secretRewardTowerId?: string;
  secretUnlockHint?: string;
  description: string;
  mechanicBullets: string[];
  accentColor: string;
  badgeColor: string;
  isTimedSurvival?: boolean;
  durationSeconds?: number;
  normalRewards: { gold: number; crystals: number; eventCoins?: number; moCores?: number; rp?: number };
  nightmareRewards: { gold: number; crystals: number; eventCoins?: number; moCores?: number; rp?: number };
}

export interface MapDefinition {
  id: string;
  name: string;
  realm?: GameRealm;
  eventId?: EventId;
  hasRailroad?: boolean;
  railPaths?: Vec2[][];
  lanternPylons?: Vec2[];
  difficultyLabel: 'Beginner' | 'Intermediate' | 'Hard' | 'Nightmare';
  description: string;
  trackWidth: number;
  generatorPos?: Vec2;
  paths: Vec2[][]; // primary track (and split lanes if any)
  zones: TerrainZone[];
  theme: {
    groundColor: string;
    groundAccent: string;
    roadColor: string;
    roadBorder: string;
    waterColor: string;
    cliffColor: string;
  };
}

export type EnemyTrait = 'Stealth' | 'Flying' | 'Armored' | 'Boss' | 'StunImmune' | 'FreezeImmune';

export type EnemyAttackType = 'none' | 'single' | 'aoe' | 'stun' | 'burn' | 'snipe';

export interface EnemyArchetype {
  id: string;
  name: string;
  hp: number;
  speed: number; // px/sec
  cashReward: number;
  baseDamage: number; // damage to Base HP if leaked
  radius: number;
  color: string;
  accentColor: string;
  traits: EnemyTrait[];
  resistances: Partial<Record<DamageType, number>>; // 0.5 = takes 50% dmg (50% res)
  attackType: EnemyAttackType;
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  attackSplash?: number;
  attackStun?: number;
  attackBurnDps?: number;
  regenPerSec?: number;
  spawnsOnDeathId?: string;
  spawnsOnDeathCount?: number;
  navalDamageMult?: number;
  isWaterborne?: boolean;
  unitAttackType?: 'none' | 'ranged' | 'melee';
  unitAttackDamage?: number;
  unitAttackRange?: number;
  unitAttackCooldown?: number;
  isAntiAir?: boolean;
  antiAirDamage?: number;
  antiAirRange?: number;
  antiAirCooldown?: number;
  isHostileTower?: boolean;
  instantKillIfUnshielded?: boolean;
  description: string;
}

export interface WaveGroup {
  enemyId: string;
  count: number;
  interval: number; // seconds between spawns
  delay: number; // seconds after wave start
  pathIndex?: number;
}

export interface WaveDefinition {
  waveNumber: number;
  groups: WaveGroup[];
  waveBonusCash: number;
  bossAnnouncement?: string;
}

export type GameModeId =
  | 'easy'
  | 'intermediate'
  | 'elite'
  | 'expert'
  | 'gauntlet'
  | 'nightmare'
  | 'endless'
  | 'frost_standard'
  | 'frost_survival'
  | 'frost_endless'
  | 'event_normal'
  | 'event_nightmare';

export interface GameModeConfig {
  id: GameModeId;
  name: string;
  subtitle: string;
  startingCash: number;
  startingBaseHp: number;
  totalWaves: number; // 0 or Infinity for endless
  hpMultiplier: number;
  speedMultiplier: number;
  goldReward: number;
  crystalReward: number;
  description: string;
  bossName: string;
}

export interface PlacedTower {
  planePatrolArea?: { x: number; y: number } | null; // Hangar: passive planes orbit this until cleared
  uid: string;
  defId: string;
  x: number;
  y: number;
  terrainPlacedOn: TerrainType;
  topLevel: number;
  bottomLevel: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  targetMode: TargetMode;
  angle: number;
  fireCooldown: number;
  spawnTimer: number;
  slotTimers?: Record<string, number>;
  pendingUnitSpawns?: {
    slot: string;
    cfg: import('../data/towerSchema').UnitSpawnConfig;
    delay: number;
    countLeft: number;
  }[];
  mineTimer: number;
  stunTimer: number;
  burnTimer: number;
  burnDps: number;
  rebuildTimer: number; // > 0 when destroyed & auto-rebuilding
  isCloakedTimer: number;
  // Frostpunk mechanics
  chillLevel: number; // 0..100 (>=40 = Chilled -30% rate, 100 = Frozen)
  permanentlyFrozen?: boolean; // Once chillLevel >= 100, CANNOT be thawed or sold forever
  isWarm: boolean;
  lowMoraleTimer: number; // >0 = -25% fire rate, +25% spawner CD
  engineerBoostTimer: number; // >0 = Chief Engineer active (20s)
  disabledLockTimer: number; // >0 = Machinery Disabled & unsellable (120s)
  flareTimer: number;
  steamVentTimer: number;
  lastShotTime?: number;
  lastTargetX?: number;
  lastTargetY?: number;
  patrolTargetX?: number;
  patrolTargetY?: number;
  patrolTargetTimer?: number;
  vtolHuntBoss?: boolean;
  activeBuffs: {
    rangePct: number;
    fireRatePct: number;
    damagePct: number;
    discountPct: number;
    stealthDetectGranted?: boolean;
    moraleClearRate?: number;
    holdTheLine?: boolean;
    cooldownSpeedPct?: number;
    uberTimer: number;
    rageTimer: number;
    encoreTimer: number;
    ctaTimer: number;
  };
  beamTargetId: string | null;
  beamRampTime: number;
  artilleryZone?: { x: number; y: number } | null; // Artillery manual reticle; holds fire until set
  artilleryMode?: 'manual' | 'first' | 'strongest' | 'dense'; // auto modes unlock at 5-2 / 2-5
  pursuitTargetUid?: string | null; // Aviator: enemy currently being pursued
  pursuitClock?: number; // Aviator: time spent in the current pursuit
  selectedWeaponModeIndex: number;
  reloadShotCounter: number;
  abilityCooldowns: Record<string, number>;
  totalDamage: number;
  kills: number;
  cashGenerated: number;
  investedCash: number;
  patrolAngle: number;
  orbitCenterX: number;
  orbitCenterY: number;
  // Event & Event-Tower states
  radiationTimer?: number;
  dreadCurseTimer?: number;
  timeBubbleTimer?: number;
  steamExtinguishTimer?: number;
  souls?: number;
  barrageLockdownTimer?: number;
  goldOverclockTimer?: number; // Golden Juggernaut Golden Overclock: +40% fire rate, -50% damage taken
  shotCounter?: number;
  hpHistory?: number[]; // 1Hz or 0.5s samples for Chrono Temporal Rewind
  linkedTargetUid?: string | null; // Arc Scientist bio-tether target tower UID
  killLinkKills?: number; // Arc Scientist cumulative kill stacks for linked buff
  lastBeamTargets?: { x: number; y: number }[]; // Active repair beam target coordinates for 3D rendering
  isOrbitalStationMode?: boolean; // Omega Hangar Land <-> Air Space Station toggle
  holdFire?: boolean; // Boneyard AC-130 Hold-Fire toggle
  boneyardState?: {
    selectedWeapon: 'minigun' | 'cannon20' | 'howitzer130';
    minigunAmmo: number;
    minigunMaxAmmo: number;
    minigunReloadTimer: number;
    cannon20Ammo: number;
    cannon20MaxAmmo: number;
    cannon20ReloadTimer: number;
    howitzer130Ammo: number;
    howitzer130MaxAmmo: number;
    howitzer130ReloadTimer: number;
    orbitCenter?: Vec2 | null;
    airframeStress: number;
    scrambleCooldown: number;
    planesDestroyedTimer: number;
  };
}

export interface ActiveEnemy {
  uid: string;
  archetypeId: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  pathIndex: number;
  waypointIndex: number;
  distanceTraveled: number;
  radius: number;
  color: string;
  accentColor: string;
  traits: EnemyTrait[];
  resistances: Partial<Record<DamageType, number>>;
  cashReward: number;
  baseDamage: number;
  attackType: EnemyAttackType;
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  surgeTimer?: number; // boss ability burst remaining (seconds)
  attackSplash: number;
  attackStun: number;
  attackBurnDps: number;
  // Debuffs
  slowPct: number;
  slowTimer: number;
  freezeTimer: number;
  stunTimer: number;
  burnDps: number;
  burnTimer: number;
  poisonDps: number;
  poisonTimer: number;
  resistanceStripPct: number;
  revealedTimer: number;
  tauntTimer?: number; // Scarecrow taunt: enemy prioritises tauntTowerUid while > 0
  tauntTowerUid?: string;
  markTimer?: number; // Sniper Spotter Mark / Coastal Battery Spotted Shells
  markDamageBonusPct?: number; // +0.10 or +0.20 damage amplification while marked
  groundedTimer?: number; // Zeppelin Sky Wall: >0 makes Flying enemies targetable by ground-only towers
  radarJamTimer?: number; // AWACS Radar Jam: >0 prevents attacking/targeting towers
  hitFlashTimer?: number;
  antiHealTimer?: number;
  attackSlowPct?: number;
  attackSlowTimer?: number;
  soulShackleTimer?: number;
  regenPausedTimer?: number;
  rewindHistory?: { x: number; y: number; waypointIndex: number; distanceTraveled: number }[];
  didTimeRewind?: boolean;
  rewindChannelTimer?: number;
  teleportCooldown?: number;
  paratrooperDropCooldown?: number;
  isShadowEcho?: boolean;
  navalDamageMult?: number;
  isWaterborne?: boolean;
  unitAttackType?: 'none' | 'ranged' | 'melee';
  unitAttackDamage?: number;
  unitAttackRange?: number;
  unitAttackCooldown?: number;
  unitAttackTimer?: number;
  lastUnitAttackTime?: number;
  lastUnitTargetX?: number;
  lastUnitTargetY?: number;
  isAntiAir?: boolean;
  antiAirDamage?: number;
  antiAirRange?: number;
  antiAirCooldown?: number;
  antiAirTimer?: number;
  antiAirTargetUid?: string;
  isHostileTower?: boolean;
  brittleTimer?: number;
  emperorPhase?: number;
}

export interface AlliedUnit {
  stationary?: boolean;
  sentryOffset?: { x: number; y: number };
  overclockTimer?: number; // Engineer Overclock Turrets: remaining seconds of +50% fire rate
  uid: string;
  ownerTowerUid: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  fireRate: number;
  fireCooldown: number;
  range: number;
  splashRadius: number;
  damageType: DamageType;
  stealthDetection: boolean;
  airTargeting: boolean;
  ignoreResistances: boolean;
  stunDuration: number;
  isFlying: boolean;
  slotName?: string;
  unitLayer?: 'ground' | 'air' | 'water';
  flightAltitude?: number;
  orbitRadius?: number;
  isSubmerged?: boolean;
  ignoreFirstHit?: boolean;
  firstHitIgnored?: boolean;
  canHitSubmerged?: boolean;
  isCloakedTimer?: number;
  waterRoute?: { x: number; y: number }[];
  waterWaypointIndex?: number;
  isKamikazeDrone?: boolean;
  targetEnemyUid?: string;
  isTrain?: boolean;
  isMech?: boolean;
  isDropship?: boolean;
  isAutomaton?: boolean;
  isFourLegged?: boolean;
  isSawblade?: boolean;
  isEngineer?: boolean;
  isLoyalGuard?: boolean;
  isHoldingLine?: boolean;
  isCoalSled?: boolean;
  isSpectralUnit?: boolean;
  unitRole?: string;
  hoverX?: number;
  hoverY?: number;
  hoverTimer?: number;
  isHovering?: boolean;
  hasUnloaded?: boolean;
  dropshipPayload?: import('../data/towerSchema').DropshipPayloadItem[];
  patrolTargetX?: number;
  patrolTargetY?: number;
  patrolAngle?: number;
  huntBoss?: boolean;
  deployed?: boolean; // spawned by a paid/triggered ability, not passively
  airBuffed?: boolean; // currently under the Orbital Gunship air buff
  lifeTimer?: number;
  resistanceStripPct?: number;
  warmthRadius?: number;
  explodeOnDeathDamage?: number;
  explodeOnDeathRadius?: number;
  repairPerSec?: number;
  revealsStealth?: boolean;
  burnDps?: number;
  immuneToFreeze?: boolean;
  immuneToStun?: boolean;
  shield?: number;
  maxShield?: number;
  shieldSlowOnBreak?: number;
  isRefugeeGroup?: boolean;
  isWardenBuffed?: boolean;
  aaEvasionPct?: number;
  isAirBuffedOmega?: boolean;
  lastShotTime?: number;
  pathIndex: number;
  waypointIndex: number; // walks backwards toward 0
  color: string;
  size: number;
  angle: number;
}

export interface TrackMine {
  uid: string;
  ownerTowerUid: string;
  x: number;
  y: number;
  damage: number;
  splashRadius: number;
  stunDuration: number;
  damageType: DamageType;
  ignoreResistances: boolean;
  color: string;
  bonusCash: number;
  bonusCashMinHits: number;
  // Crossbow bolt flight (homing mines): the mine travels from the launcher and cannot trigger until it lands
  fromX?: number;
  fromY?: number;
  flightTime?: number;
  flightElapsed?: number;
  toX?: number;
  toY?: number;
}

export interface Projectile {
  uid: string;
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  targetId: string;
  targetIsTower?: boolean;
  targetX: number;
  targetY: number;
  speed: number;
  damage: number;
  damageType: DamageType;
  splashRadius: number;
  ignoreResistances: boolean;
  ownerTowerUid?: string;
  color: string;
  radius: number;
  // On-hit effects
  slowPct?: number;
  slowDuration?: number;
  freezeDuration?: number;
  stunDuration?: number;
  burnDps?: number;
  burnDuration?: number;
  poisonDps?: number;
  poisonDuration?: number;
  resistanceStripPct?: number;
  bountyPerKill?: number;
  enemyAttackStun?: number;
  enemyAttackBurnDps?: number;
  inflictChill?: number;
  antiHealDuration?: number;
  flyerDamageMult?: number;
  slowsEnemyAttackPct?: number;
  microRewindChance?: number;
  pausesEnemyRegen?: boolean;
  parabolicSlagDuration?: number;
  shrapnelZoneDuration?: number;
  radiationCloudDuration?: number;
  navalDamageMult?: number;
}

export interface VisualEffect {
  uid: string;
  type:
    | 'explosion'
    | 'beam'
    | 'ring'
    | 'tracer'
    | 'heal'
    | 'shockwave'
    | 'void'
    | 'lightning'
    | 'debris'
    | 'grapple'
    | 'overdrive_explosion'
    | 'drop_pod'
    | 'nuclear_blast'
    | 'soul_nova'
    | 'temporal_rewind'
    | 'solar_flare'
    | 'naval_shell'
    | 'stealth_pulse'
    | 'prism_beam'
    | 'rail_lance'
    | 'broadside'
    | 'frost_bell'
    | 'serum_beam'
    | 'bio_tether'
    | 'frost_shield_burst';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  zHeight?: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface HazardZone {
  uid: string;
  kind:
    | 'patrol_circle'
    | 'debuff_zone'
    | 'slag_puddle'
    | 'shrapnel_zone'
    | 'radiation_cloud'
    | 'time_haste'
    | 'time_slow'
    | 'oil_spill'
    | 'barrage_balloon_zone'
    | 'drone_swarm_zone';
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  radius: number;
  life: number;
  maxLife: number;
  damagePerSec: number;
  slowPct: number;
  resistanceStripPct: number;
  burnDps?: number;
  groundDuration?: number;
  spread?: boolean;
  ownerTowerUid: string;
}

export interface LanternPylon {
  uid: string;
  x: number;
  y: number;
  litTimer: number;
  maxLitTime: number;
  cost: number;
  radius: number;
}

export interface NuclearTargetWarning {
  x: number;
  y: number;
  radius: number;
  countdown: number;
  maxCountdown: number;
  damage: number;
}

export interface BossTelegraphWarning {
  uid: string;
  x: number;
  y: number;
  radius: number;
  countdown: number;
  maxCountdown: number;
  damage: number;
  stunDuration?: number;
  burnDps?: number;
  inflictChill?: number;
  navalDamageMult?: number;
  color: string;
  label?: string;
  sourceX?: number;
  sourceY?: number;
  isSniperTelegraph?: boolean;
  instantKillIfUnshielded?: boolean;
}

export interface FloatingText {
  uid: string;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export type GraphicsQuality = 'high' | 'balanced' | 'mobile';

export interface PlayerProgress {
  gold: number;
  crystals: number;
  customTokens: number;
  eventCoins: number;
  moCores: number;
  researchPoints?: number; // RP earned from Evolutions mission & matches
  labLevel?: number; // 0..4 Lab Upgrade (0 Coins -> 1 Crystals -> 2 Orbital -> 3 Deep Space -> 4 Space Station)
  moResearch?: Record<string, number>; // 0..3 Blueprint phases per Magnum Opus tower
  unlockedTowerIds: string[];
  loadout: string[]; // 6 tower IDs (Standard GDA)
  frostpunkLoadout: string[]; // 6 tower IDs (Frostpunk)
  completedEvents?: Record<string, { normal?: boolean; nightmare?: boolean }>;
  eventMilestones?: {
    arksBestSaved?: number;
    refugeesAllSaved?: boolean;
    lastAutumnMaxGenLevel?: number;
    surgeMaxCutTrains?: number;
  };
  frostpunkCleared?: boolean;
  frostpunkChapter1Won?: boolean;
  secretUnlockedIds?: string[];
  sandboxMode: boolean;
  victories: number;
  bestEndlessWave: number;
  graphicsQuality?: GraphicsQuality;
  touchConfirmPlacement?: boolean;
  level?: number; // player level, earned from waves and victories
  xp?: number; // XP into the current level
  matchesWonTowardRP?: number; // 0..5 wins counter for passive RP batch
  passiveLabUpgradeLevel?: number; // 1..5 passive RP array tier
  chiefResearcherRescued?: boolean; // Earned by clearing Gauntlet mode
  moonBaseUnlocked?: boolean; // Earned by clearing Orbit of Perfection (Space Station Event)
  moonBaseLevel?: number; // 0..2 (2 = Magnum Opus Research Bay)
  dataCoreLevel?: number; // 0..3 (-10%/-20%/-30% RP cost & multi-queue research)
  moResearchBaseUnlocked?: boolean; // True once Moon Base reaches Lv.2 MO Research Bay
  gauntletCleared?: boolean;
  syncVersion?: number;
  updatedAt?: number;
}

export interface WarmthZoneSnapshot {
  x: number;
  y: number;
  radius: number;
  isGenerator?: boolean;
}

export interface MatchSecretTracker {
  hadBaseDamage: boolean;
  towerDeaths: number;
  usedNonFrostTower: boolean;
  usedHealerTower: boolean;
  navalAliveCount: number;
}

export interface SupplyCrate {
  uid: string;
  x: number;
  y: number;
  value: number; // cash paid on collection
  life: number; // seconds left before it expires
  ownerTowerUid: string;
}

export interface SeedlingArkState {
  uid: string;
  index: number; // 1..5
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  warmth: number; // 0..100
  isWarmed: boolean;
  alive: boolean;
}

export interface CutTrainSidingState {
  uid: string;
  index: number; // 1..10
  x: number;
  y: number;
  rescued: boolean;
  progress: number; // 0..1 rescue timer while siding is clear
}

export interface MatchHUDState {
  realm: GameRealm;
  supplyCrates: { uid: string; value: number; life: number }[];
  eventId?: EventId;
  eventDifficulty?: EventDifficulty;
  phase: 'PREPARING' | 'WAVE_ACTIVE' | 'VICTORY' | 'DEFEAT';
  wave: number;
  totalWaves: number;
  baseHp: number;
  maxBaseHp: number;
  cash: number;
  enemiesRemaining: number;
  totalDamageDealt: number;
  totalKills: number;
  gameSpeed: 0 | 1 | 1.5 | 2;
  autoSkip: boolean;
  showDamageNumbers: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  skipCountdown: number;
  intermissionTimer: number | null;
  canSkipWave: boolean;
  isStormWave: boolean;
  isBreatherWave?: boolean;
  overdriveCooldown: number;
  overdriveActiveTimer: number;
  overdriveCost: number;
  overdriveRiskPct?: number;
  chilledCount: number;
  frozenCount: number;
  lowMoraleCount: number;
  // Event HUD state
  coldStageTemp?: number;
  heatPowerTier?: number;
  coalSledActive?: boolean;
  isBloodEclipse?: boolean;
  lanternPylons?: LanternPylon[];
  activeEra?: ParadoxEra;
  radiationCloudCount?: number;
  nuclearTarget?: NuclearTargetWarning | null;
  bossTelegraphs?: BossTelegraphWarning[];
  secretTracker?: MatchSecretTracker;
  scientistEscortHp?: number;
  scientistEscortMaxHp?: number;
  scientistRescued?: boolean;
  // Frostpunk Story Events state
  seedlingArks?: SeedlingArkState[];
  arksAliveCount?: number;
  arksTotal?: number;
  barricadeWallHp?: number;
  barricadeWallMaxHp?: number;
  barricadeWallPos?: Vec2;
  barricadeWallRepairCost?: number;
  refugeesSaved?: number;
  refugeesRequired?: number;
  refugeesTotal?: number;
  refugeesSpawned?: number;
  site113GeneratorLevel?: number;
  site113GeneratorUpgradeCost?: number;
  autumnSeasonLabel?: string;
  autumnTempC?: number;
  cutTrains?: CutTrainSidingState[];
  cutTrainsRescued?: number;
  cutTrainsTotal?: number;
  eventRewardScalePct?: number;
  // Space Station timed event & Boneyard/Tiqqun telemetry
  isSpaceStationEvent?: boolean;
  spaceStationTimeLeft?: number;
  spaceStationEscalationTier?: number;
  hostileEvolvedTowersAlive?: number;
  mastermindArrived?: boolean;
  tiqqunSectorBonus?: number;
  bossBar: { name: string; hp: number; maxHp: number; shield?: number; maxShield?: number; channelText?: string } | null;
  bannerMessage: string | null;
  placedCounts: Record<string, number>;
  abilitySummary: {
    towerId: string;
    towerName: string;
    ability: AbilityDefinition;
    readyCount: number;
    totalCount: number;
    minCooldown: number;
  }[];
}
