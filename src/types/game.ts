import { DamageType, TargetMode, TerrainType, AbilityDefinition } from '../data/towerSchema';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TerrainZone {
  id: string;
  type: 'Naval' | 'Cliff';
  shape: 'rect' | 'circle' | 'polygon';
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  r?: number;
  points?: Vec2[];
  label?: string;
}

export type GameRealm = 'standard' | 'frostpunk';

export interface MapDefinition {
  id: string;
  name: string;
  realm?: GameRealm;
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
  | 'nightmare'
  | 'endless'
  | 'frost_standard'
  | 'frost_survival'
  | 'frost_endless';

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
  mineTimer: number;
  stunTimer: number;
  burnTimer: number;
  burnDps: number;
  rebuildTimer: number; // > 0 when destroyed & auto-rebuilding
  isCloakedTimer: number;
  // Frostpunk mechanics
  chillLevel: number; // 0..100 (>=40 = Chilled -30% rate, 100 = Frozen)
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
    uberTimer: number;
    rageTimer: number;
    encoreTimer: number;
    ctaTimer: number;
  };
  beamTargetId: string | null;
  beamRampTime: number;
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
  hitFlashTimer?: number;
}

export interface AlliedUnit {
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
  isTrain?: boolean;
  isMech?: boolean;
  isDropship?: boolean;
  isAutomaton?: boolean;
  isFourLegged?: boolean;
  isSawblade?: boolean;
  isEngineer?: boolean;
  isLoyalGuard?: boolean;
  isHoldingLine?: boolean;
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
    | 'drop_pod';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface HazardZone {
  uid: string;
  kind: 'patrol_circle' | 'debuff_zone';
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  damagePerSec: number;
  slowPct: number;
  resistanceStripPct: number;
  ownerTowerUid: string;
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
  unlockedTowerIds: string[];
  loadout: string[]; // 6 tower IDs (Standard GDA)
  frostpunkLoadout: string[]; // 6 tower IDs (Frostpunk)
  sandboxMode: boolean;
  victories: number;
  bestEndlessWave: number;
  graphicsQuality?: GraphicsQuality;
  touchConfirmPlacement?: boolean;
}

export interface WarmthZoneSnapshot {
  x: number;
  y: number;
  radius: number;
  isGenerator?: boolean;
}

export interface MatchHUDState {
  realm: GameRealm;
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
  canSkipWave: boolean;
  isStormWave: boolean;
  overdriveCooldown: number;
  overdriveActiveTimer: number;
  overdriveCost: number;
  chilledCount: number;
  frozenCount: number;
  lowMoraleCount: number;
  bossBar: { name: string; hp: number; maxHp: number; shield?: number; maxShield?: number } | null;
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
