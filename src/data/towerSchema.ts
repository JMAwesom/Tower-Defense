export type TowerCategory = 'Gold' | 'Crystal' | 'Event' | 'Custom' | 'Frostpunk' | 'MagnumOpus' | 'Evolved';

export type TowerRole =
  | 'DPS'
  | 'Support'
  | 'Economy'
  | 'Spawner'
  | 'Stall'
  | 'Anti-Air'
  | 'Decoy';

export type TerrainType =
  | 'Land'
  | 'Naval'
  | 'Cliff'
  | 'Air'
  | 'AirCliff'
  | 'LandCliff'
  | 'Railroad'
  | 'LandRailNaval'
  | 'LandCliffNavalAir';

export type DamageType =
  | 'Bullet'
  | 'Explosive'
  | 'Laser'
  | 'Fire'
  | 'Ice'
  | 'Melee'
  | 'Golden';

export type TargetMode = 'First' | 'Last' | 'Strongest' | 'Weakest' | 'Closest' | 'Random';

export type AbilityEffectType =
  | 'rage_buff'
  | 'gjug_overclock'
  | 'encore_buff'
  | 'call_to_arms'
  | 'uber_shield'
  | 'airstrike'
  | 'barrage'
  | 'cloak'
  | 'taunt_pulse'
  | 'crow_murder'
  | 'slam_stun'
  | 'toxic_blast'
  | 'overcharge'
  | 'freeze_nova'
  | 'bfg_blast'
  | 'hotdog_heal'
  | 'void_rift'
  | 'spotter_reveal'
  | 'troll_chaos'
  | 'spawn_surge'
  | 'boiler_overpressure'
  | 'furnace_broadside'
  | 'emergency_shift'
  | 'assign_chief_engineer'
  | 'signal_flare'
  | 'hangar_circle_patrol'
  | 'hangar_debuff_zone'
  | 'hangar_deploy_vtol'
  | 'hangar_frogleg'
  | 'hangar_deploy_rail'
  | 'hangar_orbital_gunship'
  | 'hangar_set_patrol'
  | 'hangar_clear_patrol'
  | 'eng_overclock'
  | 'hangar_drop_pod'
  | 'hangar_dropship_platoon'
  | 'hangar_dropship_ironclad'
  | 'purge_canister'
  | 'barrage_lockdown'
  | 'raise_fallen'
  | 'solar_flare_shell'
  | 'temporal_rewind'
  | 'drone_swarm'
  | 'warship_barrage'
  | 'prison_break'
  | 'shd_hive_surge'
  | 'broadside_damned'
  | 'all_hands_deck'
  | 'apex_nuke'
  | 'mirror_prisms'
  | 'valkyrie_overdrive'
  | 'aegis_orbital_lance'
  | 'festive_chime'
  | 'lifeguard_rescue'
  | 'polar_blizzard_charge'
  | 'oil_ignition'
  | 'radar_jam'
  | 'titan_frost_overdrive'
  | 'warden_lockdown'
  | 'glacial_aegis_surge'
  | 'arc_bio_link'
  | 'adrenaline_bloom'
  | 'emergency_grid_restore'
  | 'tiqqun_vohle_overclock'
  | 'omega_orbital_ascent'
  | 'boneyard_scramble'
  | 'boneyard_hold_fire'
  | 'boneyard_set_orbit'
  | 'archangel_hammer_of_dawn'
  | 'kronos_stasis_singularity'
  | 'bastion_aegis_dome';

export interface AbilityDefinition {
  id: string;
  name: string;
  description: string;
  cooldown: number; // seconds
  duration: number; // seconds (0 for instant)
  effectType: AbilityEffectType;
  power: number; // multiplier, damage, or heal amount depending on effectType
  radius?: number;
  cashCost?: number;
  requiresTarget?: boolean;
  targetModeToggle?: boolean;
  excludeFromUniversalBar?: boolean; // panel-only: never shown on the bottom ability bar
}

export interface DropshipPayloadItem {
  unitName: string;
  count: number;
  hp: number;
  speed: number;
  damage: number;
  fireRate: number;
  range: number;
  splashRadius?: number;
  damageType: DamageType;
  stealthDetection?: boolean;
  airTargeting?: boolean;
  ignoreResistances?: boolean;
  stunDuration?: number;
  isMech?: boolean;
  isFlying?: boolean;
  repairPerSec?: number;
  immuneToStun?: boolean;
  color: string;
  size: number;
}

export interface UnitSpawnConfig {
  stationary?: boolean; // stays locked to its owner tower and fires from there (sentries)
  sentryOffset?: { x: number; y: number }; // fixed offset from the owner tower for stationary units
  slot?: string; // named slot key ('primary', 'infantry', 'vehicle', 'train', 'air', 'support', 'heavy', 'exosuit', etc.)
  unitName: string;
  hp: number;
  speed: number; // pixels per sec along track
  damage: number;
  fireRate: number; // shots/sec while advancing (0 = pure rammer)
  range: number;
  splashRadius?: number;
  damageType: DamageType;
  stealthDetection?: boolean;
  airTargeting?: boolean;
  ignoreResistances?: boolean;
  spawnInterval: number; // seconds
  initialDelay?: number; // optional initial spawn delay on placement
  maxActiveUnits: number;
  countPerSpawn?: number; // spawns N units per trigger with staggered formation delay
  staggerDelay?: number; // seconds between staggered formation spawns (default 0.3s)
  unitLayer?: 'ground' | 'air' | 'water'; // explicit altitude layer ('air' renders & moves in sky; 'water' in naval lanes)
  flightAltitude?: number; // sky height in 3D world units
  orbitRadius?: number; // orbit circle radius in arena px (e.g. AC-130)
  isFlying?: boolean;
  isSubmerged?: boolean;
  ignoreFirstHit?: boolean;
  canHitSubmerged?: boolean;
  isKamikazeDrone?: boolean;
  isTrain?: boolean;
  isMech?: boolean;
  isDropship?: boolean;
  isAutomaton?: boolean;
  isFourLegged?: boolean;
  isSawblade?: boolean;
  isEngineer?: boolean;
  isLoyalGuard?: boolean;
  unitRole?:
    | 'fighter'
    | 'bomber'
    | 'awacs'
    | 'vtol'
    | 'ac130'
    | 'dropship'
    | 'trooper'
    | 'rail_guardian'
    | 'riot_shield'
    | 'repair_drone'
    | 'ironclad'
    | 'kamikaze_drone'
    | 'train'
    | 'mech'
    | 'tank'
    | 'infantry'
    | 'prison_guard'
    | 'police'
    | 'k9'
    | 'riot_police'
    | 'swat'
    | 'bearcat'
    | 'inmate'
    | 'pyromaniac'
    | 'convict'
    | 'prison_bus'
    | 'div_agent'
    | 'div_heavy'
    | 'warhound'
    | 'shd_drone'
    | 'pirate_crew'
    | 'ghost_ship'
    | 'sentry'
    | 'submarine'
    | 'boat'
    | 'gunship'
    | 'snow_express'
    | 'a10_warthog'
    | 'stealth_bomber'
    | 'sky_dreadnought'
    | 'orbital_interceptor';
  dropshipPayload?: DropshipPayloadItem[];
  aaEvasionPct?: number;
  resistanceStripPct?: number;
  warmthRadius?: number;
  explodeOnDeathDamage?: number;
  explodeOnDeathRadius?: number;
  repairPerSec?: number;
  revealsStealth?: boolean;
  burnDps?: number;
  stunDuration?: number;
  immuneToFreeze?: boolean;
  immuneToStun?: boolean;
  color: string;
  size: number;
}

export interface MineConfig {
  damage: number;
  splashRadius: number;
  spawnInterval: number;
  maxMines: number;
  stunDuration?: number;
  damageType: DamageType;
  ignoreResistances?: boolean;
  homingHeavy?: boolean; // place mines on the toughest heavy enemy in range when possible
  bonusCash?: number; // cash paid when a detonation hits enough enemies
  bonusCashMinHits?: number;
}

export interface BuffAuraConfig {
  rangeBonusPct?: number; // e.g. 0.15 = +15%
  fireRateBonusPct?: number; // e.g. 0.25 = +25%
  damageBonusPct?: number;
  discountPct?: number; // e.g. 0.10 = 10% upgrade discount
  healPerSec?: number;
  shieldAmount?: number; // max shield HP granted to nearby towers
  grantsStealthDetection?: boolean;
  warmthImmunity?: boolean;
  moraleClearRate?: number; // extra seconds/sec cleared from Low Morale
  holdTheLineRadius?: number; // Captain passive radius for Hold the Line!
  cooldownSpeedAuraPct?: number; // Chronosphere ally fire/reload & cooldown boost
  cleanseDebuffs?: boolean; // Cleanses radiation/burn/poison/stun
}

export interface WeaponMode {
  id: string;
  name: string;
  damage: number;
  fireRate: number;
  range: number;
  splashRadius?: number;
  damageType: DamageType;
  airTargeting: boolean;
  stealthDetection: boolean;
  ignoreResistances?: boolean;
  burstCount?: number;
}

export interface TowerBaseStats {
  damage: number;
  fireRate: number; // attacks per second (0 for pure farm/spawner/support)
  range: number; // pixels in 1200x720 tactical arena
  maxHp: number;
  damageType: DamageType;
  canTowerAttack?: boolean; // false for pure spawner/support buildings that do not directly shoot
  mapWideRange?: boolean; // true for global Orbital/Satellite sniper lock
  splashRadius?: number;
  stealthDetection?: boolean;
  airTargeting?: boolean;
  ignoreResistances?: boolean;
  burstCount?: number;
  pierceCount?: number;
  slowPct?: number; // 0 to 0.75
  slowDuration?: number;
  freezeDuration?: number;
  stunDuration?: number;
  burnDps?: number;
  burnDuration?: number;
  poisonDps?: number;
  poisonDuration?: number;
  resistanceStripPct?: number; // strips enemy damage resistances
  bossDamageMult?: number;
  warmthRadius?: number;
  steamVentDps?: number;
  steamVentSlowPct?: number;
  flareRevealRadius?: number;
  beamRampMaxMult?: number; // e.g. 4.0 for Refractor/Phaser
  isContinuousBeam?: boolean;
  isLightningArc?: boolean;
  isMelee?: boolean;
  noFriendlyBuffs?: boolean;
  incomePerWave?: number;
  waveInterestPct?: number; // Farm: % of banked cash paid as interest each wave
  bountyPerKill?: number;
  reloadCash?: number;
  autoRebuildTime?: number; // seconds (Sentry, XWM Turret)
  tauntPriority?: number; // Scarecrow decoy priority
  damageReductionPct?: number; // fraction of incoming damage ignored (Scarecrow straw armour, 0.4)
  linePierce?: number; // Railgunner: enemies struck along the firing line per shot
  spotterMark?: boolean; // Sniper: hits mark enemies, who take +10% damage
  deathBurstRadius?: number; // Phaser: overheat burst radius when a ramped beam kills its target
  deathBurstMult?: number; // Phaser: burst damage as a multiple of the beam tick
  clusterBomblets?: number; // MLRS: sub-munitions scattered around each rocket impact
  cashPerDamage?: number; // fraction of damage dealt paid out as cash (0.004 = 0.4%)
  volleyScatter?: number; // Artillery: max aim scatter in px per volley shell (lower accuracy)
  antiHealDuration?: number;
  debuffResistPct?: number;
  flyerDamageMult?: number;
  isSoulHarvester?: boolean;
  soulMaxCapacity?: number;
  slowsEnemyAttackPct?: number;
  microRewindChance?: number;
  pausesEnemyRegen?: boolean;
  parabolicSlagDuration?: number;
  shrapnelZoneDuration?: number;
  radiationCloudDuration?: number;
  noHeal?: boolean;
  executeThreshold?: number;
  prismRampWidthBonus?: boolean;
  groundTargeting?: boolean; // default true; AA Turret sets false so it targets Air only
  markDamageBonusPct?: number; // Sniper 0.10, Coastal Battery Spotted Shells 0.20
  multiLockCount?: number; // Evolved Missile Trooper multi-lock (4 targets at once)
  cloakTargets?: 'all' | 'submarine';
  frostShieldAmount?: number;
  spawnerBuffAura?: { hpMult?: number; dmgMult?: number; cadenceMult?: number; prisonBonusMult?: number };
  repairBeamCount?: number;
  repairBeamPerSec?: number;
  repairWallPerSec?: number;
  bioLinkDmgPerKill?: number;
  bioLinkMaxDmgPct?: number;
  bioLinkMaxFireRatePct?: number;
  dlsKillBonusPct?: number;
  dlsBossHitBounty?: number;
  tiqqunLimitBoosts?: { standard: number; elite: number; mo: number };
  ciwsInterceptChance?: number;
  omegaAirBuffPct?: number;
  omegaAaEvasionPct?: number;
  buffAura?: BuffAuraConfig;
  spawnsUnit?: UnitSpawnConfig;
  spawnSlots?: UnitSpawnConfig[];
  mineConfig?: MineConfig;
  weaponModes?: WeaponMode[];
}

export interface SpawnSlotPatch extends Partial<UnitSpawnConfig> {
  slot: string;
  hpAdd?: number;
  damageAdd?: number;
  fireRateAdd?: number;
  rangeAdd?: number;
  speedAdd?: number;
  splashRadiusAdd?: number;
  maxActiveAdd?: number;
  countPerSpawnAdd?: number;
  spawnIntervalDelta?: number;
}

export interface UpgradeTier {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  cost: number;
  description: string;
  damageAdd?: number;
  damageOverride?: number;
  fireRateAdd?: number;
  rangeAdd?: number;
  maxHpAdd?: number;
  splashRadiusAdd?: number;
  burstCountAdd?: number;
  cashPerDamageAdd?: number;
  volleyScatterAdd?: number;
  pierceCountAdd?: number;
  slowPctAdd?: number;
  slowDurationAdd?: number;
  freezeDurationAdd?: number;
  stunDurationAdd?: number;
  burnDpsAdd?: number;
  poisonDpsAdd?: number;
  resistanceStripAdd?: number;
  bossDamageMultAdd?: number;
  warmthRadiusAdd?: number;
  steamVentDpsAdd?: number;
  steamVentSlowAdd?: number;
  flareRevealRadiusAdd?: number;
  incomePerWaveAdd?: number;
  waveInterestPctAdd?: number;
  bountyPerKillAdd?: number;
  reloadCashAdd?: number;
  damageTypeOverride?: DamageType;
  canTowerAttackOverride?: boolean;
  mapWideRange?: boolean;
  stealthDetection?: boolean;
  airTargeting?: boolean;
  groundTargeting?: boolean;
  ignoreResistances?: boolean;
  isContinuousBeam?: boolean;
  isLightningArc?: boolean;
  beamRampMaxMult?: number;
  autoRebuildTime?: number;
  tauntPriorityAdd?: number;
  antiHealDurationAdd?: number;
  debuffResistPctAdd?: number;
  flyerDamageMultAdd?: number;
  soulMaxCapacityAdd?: number;
  slowsEnemyAttackPctAdd?: number;
  microRewindChanceAdd?: number;
  pausesEnemyRegen?: boolean;
  parabolicSlagDurationAdd?: number;
  shrapnelZoneDurationAdd?: number;
  radiationCloudDurationAdd?: number;
  executeThreshold?: number;
  prismRampWidthBonus?: boolean;
  markDamageBonusPct?: number;
  multiLockCountAdd?: number;
  clusterBombletsAdd?: number;
  cloakTargets?: 'all' | 'submarine';
  buffAuraOverride?: BuffAuraConfig;
  spawnsUnitOverride?: UnitSpawnConfig;
  spawnSlotUpdates?: UnitSpawnConfig[];
  spawnSlotPatches?: SpawnSlotPatch[];
  mineConfigOverride?: MineConfig;
  weaponModesOverride?: WeaponMode[];
  oilSlickConfig?: { radius: number; slowPct: number; burnDps: number; spread?: boolean };
  barrageBalloonConfig?: { radius: number; dps: number; slowPct: number; groundDuration: number };
  radarJamConfig?: { radius: number; duration: number; jamsGround?: boolean };
  droneSwarmConfig?: { count: number; stunAirDuration: number; damage: number };
  zeppelinSensorConfig?: { radius: number; pulseInterval?: number; globalPulseDuration?: number; permanentReveal?: boolean };
  landingCraftConfig?: { troopCount: number; unitHpAdd: number; beachBarrageDamage?: number; beachBarrageRadius?: number };
  frostShieldAmountAdd?: number;
  spawnerBuffAuraOverride?: { hpMult?: number; dmgMult?: number; cadenceMult?: number; prisonBonusMult?: number };
  repairBeamCountAdd?: number;
  repairBeamPerSecAdd?: number;
  repairWallPerSecAdd?: number;
  bioLinkMaxDmgPctAdd?: number;
  bioLinkMaxFireRatePctAdd?: number;
  dlsKillBonusPctAdd?: number;
  dlsBossHitBountyAdd?: number;
  tiqqunLimitBoostsOverride?: { standard: number; elite: number; mo: number };
  ciwsInterceptChanceAdd?: number;
  omegaAirBuffPctAdd?: number;
  omegaAaEvasionPctAdd?: number;
  grantsAbility?: AbilityDefinition;
}

export type TowerSilhouette =
  | 'soldier'
  | 'heavy'
  | 'sniper'
  | 'heavy_sniper'
  | 'turret'
  | 'dual_turret'
  | 'launcher'
  | 'artillery'
  | 'boat'
  | 'warship'
  | 'helicopter'
  | 'drone'
  | 'plane'
  | 'factory'
  | 'hangar'
  | 'farm'
  | 'oil_rig'
  | 'support_dj'
  | 'medic'
  | 'shield'
  | 'prism'
  | 'stand'
  | 'decoy'
  | 'mine_layer'
  | 'slammer'
  | 'climber'
  | 'rifler'
  | 'camp'
  | 'dreadnought'
  | 'captain'
  | 'automaton_factory'
  | 'balloon'
  | 'steam_hub'
  | 'bio_purifier'
  | 'quad_flak_walker'
  | 'soul_harbinger'
  | 'thermal_mortar'
  | 'chrono_sentinel'
  | 'tactical_radar'
  | 'prison'
  | 'polar_express'
  | 'flying_dutchman'
  | 'bell_tower'
  | 'watchtower'
  | 'div_turret'
  | 'div_hive'
  | 'div_mortar'
  | 'div_chopper'
  | 'div_warhound'
  | 'div_bastion'
  | 'mo_bombardier'
  | 'mo_foundry'
  | 'mo_prism'
  | 'mo_valkyrie'
  | 'mo_aegis'
  | 'evolved_ranger'
  | 'evolved_missile'
  | 'evolved_juggernaut'
  | 'evolved_railgunner'
  | 'evolved_cryo'
  | 'evolved_artillery'
  | 'evolved_heli'
  | 'evolved_medic'
  | 'the_titan'
  | 'warden'
  | 'snowpiercer'
  | 'arc_scientist'
  | 'medical_automaton'
  | 'boneyard'
  | 'tiqqun'
  | 'evolved_hangar'
  | 'evolved_sniper'
  | 'evolved_farm'
  | 'evolved_armored_factory'
  | 'evolved_helicopter'
  | 'omega_hangar'
  | 'archangel_ion'
  | 'project_kronos'
  | 'bastion_zero';

export interface VisualConfig {
  silhouette: TowerSilhouette;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  barrelCount?: number;
  footprintRadius: number; // collision radius in px (18-34)
}

export interface TowerDefinition {
  id: string;
  name: string;
  category: TowerCategory;
  role: TowerRole;
  description: string;
  unlockCost: number;
  unlockCurrency: 'Gold' | 'Crystals' | 'Tokens' | 'Event' | 'EventCoins' | 'MOCores' | 'RP';
  unlockType?: 'standard' | 'research' | 'secret' | 'evolved';
  researchTierRequired?: number; // Lab Level 1..4 required to research/unlock Evolved towers (Tiers 3-5 gate at Lab Lv >= 2/3/4)
  placementCost: number;
  placementLimit: number; // e.g., 4, 6, 8, 12, 99
  terrainType: TerrainType;
  isSinglePath?: boolean;
  usableInFrostpunk?: boolean;
  isFrostThemed?: boolean;
  isHealer?: boolean;
  requiredEventId?: string;
  requiredWinEventId?: string;
  unlockHint?: string;
  baseStats: TowerBaseStats;
  topPath: UpgradeTier[]; // 5 tiers
  bottomPath: UpgradeTier[]; // 5 tiers (empty if isSinglePath)
  abilities?: AbilityDefinition[];
  visualConfig: VisualConfig;
}

export interface ComputedTowerStats {
  damage: number;
  fireRate: number;
  range: number;
  maxHp: number;
  damageType: DamageType;
  canTowerAttack: boolean;
  mapWideRange: boolean;
  splashRadius: number;
  stealthDetection: boolean;
  airTargeting: boolean;
  ignoreResistances: boolean;
  burstCount: number;
  cashPerDamage: number;
  volleyScatter: number;
  pierceCount: number;
  slowPct: number;
  slowDuration: number;
  freezeDuration: number;
  stunDuration: number;
  burnDps: number;
  burnDuration: number;
  poisonDps: number;
  poisonDuration: number;
  resistanceStripPct: number;
  bossDamageMult: number;
  warmthRadius: number;
  steamVentDps: number;
  steamVentSlowPct: number;
  flareRevealRadius: number;
  beamRampMaxMult: number;
  isContinuousBeam: boolean;
  isLightningArc: boolean;
  isMelee: boolean;
  noFriendlyBuffs: boolean;
  incomePerWave: number;
  waveInterestPct: number;
  bountyPerKill: number;
  reloadCash: number;
  autoRebuildTime: number;
  tauntPriority: number;
  antiHealDuration: number;
  debuffResistPct: number;
  flyerDamageMult: number;
  isSoulHarvester: boolean;
  soulMaxCapacity: number;
  slowsEnemyAttackPct: number;
  microRewindChance: number;
  pausesEnemyRegen: boolean;
  parabolicSlagDuration: number;
  shrapnelZoneDuration: number;
  radiationCloudDuration: number;
  noHeal: boolean;
  executeThreshold: number;
  prismRampWidthBonus: boolean;
  groundTargeting: boolean;
  markDamageBonusPct: number;
  multiLockCount: number;
  clusterBomblets: number;
  cloakTargets: 'all' | 'submarine';
  buffAura?: BuffAuraConfig;
  spawnsUnit?: UnitSpawnConfig;
  spawnSlots: UnitSpawnConfig[];
  spawnSlotBaseIntervals: Record<string, number>;
  baseSpawnInterval?: number;
  spawnCooldownReductionPct?: number;
  mineConfig?: MineConfig;
  oilSlickConfig?: { radius: number; slowPct: number; burnDps: number; spread?: boolean };
  barrageBalloonConfig?: { radius: number; dps: number; slowPct: number; groundDuration: number };
  radarJamConfig?: { radius: number; duration: number; jamsGround?: boolean };
  droneSwarmConfig?: { count: number; stunAirDuration: number; damage: number };
  zeppelinSensorConfig?: { radius: number; pulseInterval?: number; globalPulseDuration?: number; permanentReveal?: boolean };
  landingCraftConfig?: { troopCount: number; unitHpAdd: number; beachBarrageDamage?: number; beachBarrageRadius?: number };
  frostShieldAmount: number;
  spawnerBuffAura?: { hpMult?: number; dmgMult?: number; cadenceMult?: number; prisonBonusMult?: number };
  repairBeamCount: number;
  repairBeamPerSec: number;
  repairWallPerSec: number;
  bioLinkDmgPerKill: number;
  bioLinkMaxDmgPct: number;
  bioLinkMaxFireRatePct: number;
  dlsKillBonusPct: number;
  dlsBossHitBounty: number;
  tiqqunLimitBoosts?: { standard: number; elite: number; mo: number };
  ciwsInterceptChance: number;
  omegaAirBuffPct: number;
  omegaAaEvasionPct: number;
  weaponModes?: WeaponMode[];
  abilities: AbilityDefinition[];
}

export function isTocTopPathConversion(
  defId: string,
  topLevel: number,
  bottomLevel: number
): boolean {
  return (
    defId === 'tactical_ops_center' &&
    (topLevel >= 3 || (topLevel > bottomLevel && bottomLevel <= 2))
  );
}

export function computeTowerStats(
  def: TowerDefinition,
  topLevel: number,
  bottomLevel: number
): ComputedTowerStats {
  const b = def.baseStats;
  const slotMap = new Map<string, UnitSpawnConfig>();
  if (b.spawnSlots && b.spawnSlots.length > 0) {
    for (const s of b.spawnSlots) {
      const key = s.slot ?? 'primary';
      slotMap.set(key, { ...s, slot: key });
    }
  } else if (b.spawnsUnit) {
    const key = b.spawnsUnit.slot ?? 'primary';
    slotMap.set(key, { ...b.spawnsUnit, slot: key });
  }

  const stats: ComputedTowerStats = {
    damage: b.damage,
    fireRate: b.fireRate,
    range: b.mapWideRange ? Math.max(b.range, 999) : b.range,
    maxHp: b.maxHp,
    damageType: b.damageType,
    canTowerAttack: b.canTowerAttack !== false,
    mapWideRange: Boolean(b.mapWideRange),
    splashRadius: b.splashRadius ?? 0,
    stealthDetection: Boolean(b.stealthDetection),
    airTargeting: Boolean(b.airTargeting),
    ignoreResistances: Boolean(b.ignoreResistances),
    burstCount: b.burstCount ?? 1,
    cashPerDamage: b.cashPerDamage ?? 0,
    volleyScatter: b.volleyScatter ?? 0,
    pierceCount: b.pierceCount ?? 1,
    slowPct: b.slowPct ?? 0,
    slowDuration: b.slowDuration ?? 0,
    freezeDuration: b.freezeDuration ?? 0,
    stunDuration: b.stunDuration ?? 0,
    burnDps: b.burnDps ?? 0,
    burnDuration: b.burnDuration ?? 0,
    poisonDps: b.poisonDps ?? 0,
    poisonDuration: b.poisonDuration ?? 0,
    resistanceStripPct: b.resistanceStripPct ?? 0,
    bossDamageMult: b.bossDamageMult ?? 1,
    warmthRadius: b.warmthRadius ?? 0,
    steamVentDps: b.steamVentDps ?? 0,
    steamVentSlowPct: b.steamVentSlowPct ?? 0,
    flareRevealRadius: b.flareRevealRadius ?? 0,
    beamRampMaxMult: b.beamRampMaxMult ?? 1,
    isContinuousBeam: Boolean(b.isContinuousBeam),
    isLightningArc: Boolean(b.isLightningArc),
    isMelee: Boolean(b.isMelee),
    noFriendlyBuffs: Boolean(b.noFriendlyBuffs),
    incomePerWave: b.incomePerWave ?? 0,
    waveInterestPct: b.waveInterestPct ?? 0,
    bountyPerKill: b.bountyPerKill ?? 0,
    reloadCash: b.reloadCash ?? 0,
    autoRebuildTime: b.autoRebuildTime ?? 0,
    tauntPriority: b.tauntPriority ?? 0,
    antiHealDuration: b.antiHealDuration ?? 0,
    debuffResistPct: b.debuffResistPct ?? 0,
    flyerDamageMult: b.flyerDamageMult ?? 1,
    isSoulHarvester: Boolean(b.isSoulHarvester),
    soulMaxCapacity: b.soulMaxCapacity ?? 50,
    slowsEnemyAttackPct: b.slowsEnemyAttackPct ?? 0,
    microRewindChance: b.microRewindChance ?? 0,
    pausesEnemyRegen: Boolean(b.pausesEnemyRegen),
    parabolicSlagDuration: b.parabolicSlagDuration ?? 0,
    shrapnelZoneDuration: b.shrapnelZoneDuration ?? 0,
    radiationCloudDuration: b.radiationCloudDuration ?? 0,
    noHeal: Boolean(b.noHeal),
    executeThreshold: b.executeThreshold ?? 0,
    prismRampWidthBonus: Boolean(b.prismRampWidthBonus),
    groundTargeting: b.groundTargeting !== false,
    markDamageBonusPct: b.markDamageBonusPct ?? (b.spotterMark ? 0.1 : 0),
    multiLockCount: b.multiLockCount ?? 1,
    clusterBomblets: b.clusterBomblets ?? 0,
    cloakTargets: b.cloakTargets ?? 'all',
    frostShieldAmount: b.frostShieldAmount ?? 0,
    spawnerBuffAura: b.spawnerBuffAura ? { ...b.spawnerBuffAura } : undefined,
    repairBeamCount: b.repairBeamCount ?? 0,
    repairBeamPerSec: b.repairBeamPerSec ?? 0,
    repairWallPerSec: b.repairWallPerSec ?? 0,
    bioLinkDmgPerKill: b.bioLinkDmgPerKill ?? 0,
    bioLinkMaxDmgPct: b.bioLinkMaxDmgPct ?? 0,
    bioLinkMaxFireRatePct: b.bioLinkMaxFireRatePct ?? 0,
    dlsKillBonusPct: b.dlsKillBonusPct ?? 0,
    dlsBossHitBounty: b.dlsBossHitBounty ?? 0,
    tiqqunLimitBoosts: b.tiqqunLimitBoosts ? { ...b.tiqqunLimitBoosts } : undefined,
    ciwsInterceptChance: b.ciwsInterceptChance ?? 0,
    omegaAirBuffPct: b.omegaAirBuffPct ?? 0,
    omegaAaEvasionPct: b.omegaAaEvasionPct ?? 0,
    buffAura: b.buffAura ? { ...b.buffAura } : undefined,
    spawnsUnit: undefined,
    spawnSlots: [],
    spawnSlotBaseIntervals: {},
    baseSpawnInterval: undefined,
    spawnCooldownReductionPct: 0,
    mineConfig: b.mineConfig ? { ...b.mineConfig } : undefined,
    weaponModes: b.weaponModes ? b.weaponModes.map((m) => ({ ...m })) : undefined,
    abilities: def.abilities ? [...def.abilities] : [],
  };

  const tocTopConverted = isTocTopPathConversion(def.id, topLevel, bottomLevel);

  const applyTier = (tier: UpgradeTier, suppressSpawnOverride = false) => {
    if (tier.damageOverride !== undefined) stats.damage = tier.damageOverride;
    if (tier.damageAdd) stats.damage += tier.damageAdd;
    if (tier.fireRateAdd) stats.fireRate += tier.fireRateAdd;
    if (tier.rangeAdd) stats.range += tier.rangeAdd;
    if (tier.maxHpAdd) stats.maxHp += tier.maxHpAdd;
    if (tier.splashRadiusAdd) stats.splashRadius += tier.splashRadiusAdd;
    if (tier.burstCountAdd) stats.burstCount += tier.burstCountAdd;
    if (tier.cashPerDamageAdd) stats.cashPerDamage += tier.cashPerDamageAdd;
    if (tier.volleyScatterAdd) stats.volleyScatter += tier.volleyScatterAdd;
    if (tier.pierceCountAdd) stats.pierceCount += tier.pierceCountAdd;
    if (tier.slowPctAdd) stats.slowPct = Math.min(0.85, stats.slowPct + tier.slowPctAdd);
    if (tier.slowDurationAdd) stats.slowDuration += tier.slowDurationAdd;
    if (tier.freezeDurationAdd) stats.freezeDuration += tier.freezeDurationAdd;
    if (tier.stunDurationAdd) stats.stunDuration += tier.stunDurationAdd;
    if (tier.burnDpsAdd) stats.burnDps += tier.burnDpsAdd;
    if (tier.poisonDpsAdd) stats.poisonDps += tier.poisonDpsAdd;
    if (tier.resistanceStripAdd) {
      stats.resistanceStripPct = Math.min(0.8, stats.resistanceStripPct + tier.resistanceStripAdd);
    }
    if (tier.bossDamageMultAdd) stats.bossDamageMult += tier.bossDamageMultAdd;
    if (tier.warmthRadiusAdd) stats.warmthRadius += tier.warmthRadiusAdd;
    if (tier.steamVentDpsAdd) stats.steamVentDps += tier.steamVentDpsAdd;
    if (tier.steamVentSlowAdd) {
      stats.steamVentSlowPct = Math.min(0.7, stats.steamVentSlowPct + tier.steamVentSlowAdd);
    }
    if (tier.flareRevealRadiusAdd) stats.flareRevealRadius += tier.flareRevealRadiusAdd;
    if (tier.incomePerWaveAdd) stats.incomePerWave += tier.incomePerWaveAdd;
    if (tier.waveInterestPctAdd) stats.waveInterestPct += tier.waveInterestPctAdd;
    if (tier.bountyPerKillAdd) stats.bountyPerKill += tier.bountyPerKillAdd;
    if (tier.reloadCashAdd) stats.reloadCash += tier.reloadCashAdd;
    if (tier.tauntPriorityAdd) stats.tauntPriority += tier.tauntPriorityAdd;
    if (tier.antiHealDurationAdd) stats.antiHealDuration += tier.antiHealDurationAdd;
    if (tier.debuffResistPctAdd) stats.debuffResistPct = Math.min(0.95, stats.debuffResistPct + tier.debuffResistPctAdd);
    if (tier.flyerDamageMultAdd) stats.flyerDamageMult += tier.flyerDamageMultAdd;
    if (tier.soulMaxCapacityAdd) stats.soulMaxCapacity += tier.soulMaxCapacityAdd;
    if (tier.slowsEnemyAttackPctAdd) stats.slowsEnemyAttackPct = Math.min(0.75, stats.slowsEnemyAttackPct + tier.slowsEnemyAttackPctAdd);
    if (tier.microRewindChanceAdd) stats.microRewindChance = Math.min(0.6, stats.microRewindChance + tier.microRewindChanceAdd);
    if (tier.pausesEnemyRegen) stats.pausesEnemyRegen = true;
    if (tier.parabolicSlagDurationAdd) stats.parabolicSlagDuration += tier.parabolicSlagDurationAdd;
    if (tier.shrapnelZoneDurationAdd) stats.shrapnelZoneDuration += tier.shrapnelZoneDurationAdd;
    if (tier.radiationCloudDurationAdd) stats.radiationCloudDuration += tier.radiationCloudDurationAdd;
    if (tier.executeThreshold) stats.executeThreshold = Math.max(stats.executeThreshold, tier.executeThreshold);
    if (tier.prismRampWidthBonus) stats.prismRampWidthBonus = true;
    if (tier.markDamageBonusPct !== undefined) {
      stats.markDamageBonusPct = Math.max(stats.markDamageBonusPct, tier.markDamageBonusPct);
    }
    if (tier.multiLockCountAdd) stats.multiLockCount += tier.multiLockCountAdd;
    if (tier.clusterBombletsAdd) stats.clusterBomblets += tier.clusterBombletsAdd;
    if (tier.cloakTargets) stats.cloakTargets = tier.cloakTargets;
    if (tier.damageTypeOverride) stats.damageType = tier.damageTypeOverride;
    if (tier.canTowerAttackOverride !== undefined) stats.canTowerAttack = tier.canTowerAttackOverride;
    if (tier.mapWideRange) {
      stats.mapWideRange = true;
      stats.range = Math.max(stats.range, 999);
    }
    if (tier.stealthDetection) stats.stealthDetection = true;
    if (tier.airTargeting) stats.airTargeting = true;
    if (tier.groundTargeting !== undefined) stats.groundTargeting = tier.groundTargeting;
    if (tier.ignoreResistances) stats.ignoreResistances = true;
    if (tier.isContinuousBeam) stats.isContinuousBeam = true;
    if (tier.isLightningArc) stats.isLightningArc = true;
    if (tier.beamRampMaxMult) stats.beamRampMaxMult = Math.max(stats.beamRampMaxMult, tier.beamRampMaxMult);
    if (tier.autoRebuildTime) stats.autoRebuildTime = tier.autoRebuildTime;
    if (tier.buffAuraOverride) {
      stats.buffAura = { ...(stats.buffAura ?? {}), ...tier.buffAuraOverride };
    }
    if (tier.oilSlickConfig) stats.oilSlickConfig = { ...tier.oilSlickConfig };
    if (tier.barrageBalloonConfig) stats.barrageBalloonConfig = { ...tier.barrageBalloonConfig };
    if (tier.radarJamConfig) stats.radarJamConfig = { ...tier.radarJamConfig };
    if (tier.droneSwarmConfig) stats.droneSwarmConfig = { ...tier.droneSwarmConfig };
    if (tier.zeppelinSensorConfig) stats.zeppelinSensorConfig = { ...tier.zeppelinSensorConfig };
    if (tier.landingCraftConfig) stats.landingCraftConfig = { ...tier.landingCraftConfig };
    if (tier.frostShieldAmountAdd) stats.frostShieldAmount += tier.frostShieldAmountAdd;
    if (tier.spawnerBuffAuraOverride) {
      stats.spawnerBuffAura = { ...(stats.spawnerBuffAura ?? {}), ...tier.spawnerBuffAuraOverride };
    }
    if (tier.repairBeamCountAdd) stats.repairBeamCount += tier.repairBeamCountAdd;
    if (tier.repairBeamPerSecAdd) stats.repairBeamPerSec += tier.repairBeamPerSecAdd;
    if (tier.repairWallPerSecAdd) stats.repairWallPerSec += tier.repairWallPerSecAdd;
    if (tier.bioLinkMaxDmgPctAdd) stats.bioLinkMaxDmgPct += tier.bioLinkMaxDmgPctAdd;
    if (tier.bioLinkMaxFireRatePctAdd) stats.bioLinkMaxFireRatePct += tier.bioLinkMaxFireRatePctAdd;
    if (tier.dlsKillBonusPctAdd) stats.dlsKillBonusPct += tier.dlsKillBonusPctAdd;
    if (tier.dlsBossHitBountyAdd) stats.dlsBossHitBounty += tier.dlsBossHitBountyAdd;
    if (tier.tiqqunLimitBoostsOverride) stats.tiqqunLimitBoosts = { ...tier.tiqqunLimitBoostsOverride };
    if (tier.ciwsInterceptChanceAdd) stats.ciwsInterceptChance = Math.min(0.85, stats.ciwsInterceptChance + tier.ciwsInterceptChanceAdd);
    if (tier.omegaAirBuffPctAdd) stats.omegaAirBuffPct += tier.omegaAirBuffPctAdd;
    if (tier.omegaAaEvasionPctAdd) stats.omegaAaEvasionPct = Math.min(0.75, stats.omegaAaEvasionPct + tier.omegaAaEvasionPctAdd);
    if (!suppressSpawnOverride && tier.spawnSlotUpdates) {
      for (const upd of tier.spawnSlotUpdates) {
        const key = upd.slot ?? 'primary';
        slotMap.set(key, { ...upd, slot: key });
      }
    }
    if (!suppressSpawnOverride && tier.spawnSlotPatches) {
      for (const patch of tier.spawnSlotPatches) {
        const key = patch.slot ?? 'primary';
        const existing = slotMap.get(key);
        if (!existing) continue;
        const next: UnitSpawnConfig = { ...existing };
        if (patch.hpAdd) next.hp += patch.hpAdd;
        if (patch.damageAdd) next.damage += patch.damageAdd;
        if (patch.fireRateAdd) next.fireRate += patch.fireRateAdd;
        if (patch.rangeAdd) next.range += patch.rangeAdd;
        if (patch.speedAdd) next.speed += patch.speedAdd;
        if (patch.splashRadiusAdd) next.splashRadius = (next.splashRadius ?? 0) + patch.splashRadiusAdd;
        if (patch.maxActiveAdd) next.maxActiveUnits = Math.max(1, next.maxActiveUnits + patch.maxActiveAdd);
        if (patch.countPerSpawnAdd) next.countPerSpawn = (next.countPerSpawn ?? 1) + patch.countPerSpawnAdd;
        if (patch.spawnIntervalDelta) {
          next.spawnInterval = Math.max(2.5, Number((next.spawnInterval + patch.spawnIntervalDelta).toFixed(2)));
        }
        if (patch.hp !== undefined) next.hp = patch.hp;
        if (patch.damage !== undefined) next.damage = patch.damage;
        if (patch.fireRate !== undefined) next.fireRate = patch.fireRate;
        if (patch.spawnInterval !== undefined) next.spawnInterval = patch.spawnInterval;
        if (patch.maxActiveUnits !== undefined) next.maxActiveUnits = patch.maxActiveUnits;
        if (patch.countPerSpawn !== undefined) next.countPerSpawn = patch.countPerSpawn;
        if (patch.stealthDetection !== undefined) next.stealthDetection = patch.stealthDetection;
        if (patch.airTargeting !== undefined) next.airTargeting = patch.airTargeting;
        if (patch.ignoreResistances !== undefined) next.ignoreResistances = patch.ignoreResistances;
        if (patch.ignoreFirstHit !== undefined) next.ignoreFirstHit = patch.ignoreFirstHit;
        if (patch.canHitSubmerged !== undefined) next.canHitSubmerged = patch.canHitSubmerged;
        if (patch.isSubmerged !== undefined) next.isSubmerged = patch.isSubmerged;
        if (patch.stunDuration !== undefined) next.stunDuration = patch.stunDuration;
        if (patch.unitName !== undefined) next.unitName = patch.unitName;
        slotMap.set(key, next);
      }
    }
    if (!suppressSpawnOverride && tier.spawnsUnitOverride) {
      const key = tier.spawnsUnitOverride.slot ?? 'primary';
      slotMap.set(key, { ...tier.spawnsUnitOverride, slot: key });
    }
    if (tier.mineConfigOverride) {
      // Merge, so a mine trait from one path (homing, bonus cash) survives the other path's override.
      stats.mineConfig = { ...(stats.mineConfig ?? {}), ...tier.mineConfigOverride } as MineConfig;
    }
    if (tier.weaponModesOverride) {
      stats.weaponModes = tier.weaponModesOverride.map((m) => ({ ...m }));
    }
    if (tier.grantsAbility && !stats.abilities.some((a) => a.id === tier.grantsAbility!.id)) {
      stats.abilities.push(tier.grantsAbility);
    }
  };

  for (let i = 0; i < Math.min(topLevel, def.topPath.length); i++) {
    applyTier(def.topPath[i], false);
  }
  if (!def.isSinglePath) {
    for (let i = 0; i < Math.min(bottomLevel, def.bottomPath.length); i++) {
      // If TOC is on Top Path, suppress Exosuit spawns from Bottom Path
      applyTier(def.bottomPath[i], tocTopConverted);
    }
  }

  if (tocTopConverted) {
    slotMap.delete('exosuit');
  }

  const baseIntervals: Record<string, number> = {};
  for (const [key, cfg] of slotMap.entries()) {
    baseIntervals[key] = cfg.spawnInterval;
  }
  stats.spawnSlotBaseIntervals = baseIntervals;

  let reduction = 0;
  if (tocTopConverted && slotMap.size > 0) {
    if (bottomLevel === 1) reduction = 0.15;
    else if (bottomLevel >= 2) reduction = 0.35;
    stats.spawnCooldownReductionPct = reduction;
  }

  const slots: UnitSpawnConfig[] = [];
  for (const [key, cfg] of slotMap.entries()) {
    const adjustedInterval =
      reduction > 0 ? Number((cfg.spawnInterval * (1 - reduction)).toFixed(2)) : cfg.spawnInterval;
    slots.push({
      ...cfg,
      slot: key,
      spawnInterval: adjustedInterval,
    });
  }

  stats.spawnSlots = slots;
  if (slots.length > 0) {
    stats.spawnsUnit = { ...slots[0] };
    stats.baseSpawnInterval = baseIntervals[slots[0].slot ?? 'primary'] ?? slots[0].spawnInterval;
  }

  if (!stats.canTowerAttack) {
    stats.damage = 0;
    stats.fireRate = 0;
  }
  if (stats.mapWideRange) {
    stats.range = Math.max(stats.range, 999);
  }

  return stats;
}

/**
 * Computes effective map-wide placement limit for a tower definition,
 * dynamically boosted by any placed Tiqqun Bottom-Path Sector Expansion.
 * Tiqqun itself always keeps its strict placement limit of 1.
 */
export function getEffectivePlacementLimit(
  def: TowerDefinition,
  placedTowers: { defId: string; topLevel: number; bottomLevel: number }[]
): number {
  if (def.id === 'tiqqun') return 1;
  let maxStandard = 0;
  let maxElite = 0;
  let maxMo = 0;

  for (const t of placedTowers) {
    if (t.defId !== 'tiqqun' || t.bottomLevel <= 0) continue;
    // Bottom path Sector Expansion tiers: 1->+1/+0/+0, 2->+2/+1/+0, 3->+3/+1/+0, 4->+4/+2/+0, 5->+4/+2/+1
    const bl = t.bottomLevel;
    const std = bl >= 4 ? 4 : bl;
    const elite = bl >= 4 ? 2 : bl >= 2 ? 1 : 0;
    const mo = bl >= 5 ? 1 : 0;
    if (std > maxStandard) maxStandard = std;
    if (elite > maxElite) maxElite = elite;
    if (mo > maxMo) maxMo = mo;
  }

  if (def.category === 'MagnumOpus') {
    return def.placementLimit + maxMo;
  }
  if (
    def.category === 'Crystal' ||
    def.category === 'Event' ||
    def.category === 'Evolved' ||
    def.category === 'Custom' ||
    def.category === 'Frostpunk'
  ) {
    return def.placementLimit + maxElite;
  }
  return def.placementLimit + maxStandard;
}
