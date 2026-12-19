import {
  AbilityDefinition,
  ComputedTowerStats,
  computeTowerStats,
  DamageType,
  TargetMode,
  TowerDefinition,
  UnitSpawnConfig,
} from '../data/towerSchema';
import { getTowerById } from '../data/towers';
import { ENEMY_ARCHETYPES, GAME_MODES, generateWave } from '../data/gamemodes';
import {
  FROSTPUNK_ENEMIES,
  FROSTPUNK_MODES,
  generateFrostpunkWave,
} from '../data/frostpunkData';
import {
  EVENT_ENEMIES,
  EVENTS_LIST,
  generateEventWave,
  getEventById,
} from '../data/eventsData';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../data/maps';
import {
  ActiveEnemy,
  AlliedUnit,
  BossTelegraphWarning,
  CutTrainSidingState,
  EventDifficulty,
  EventId,
  FloatingText,
  GameModeConfig,
  GameModeId,
  GameRealm,
  HazardZone,
  LanternPylon,
  MapDefinition,
  MatchHUDState,
  NuclearTargetWarning,
  ParadoxEra,
  PlacedTower,
  Projectile,
  SeedlingArkState,
  TrackMine,
  SupplyCrate,
  VisualEffect,
  WarmthZoneSnapshot,
  WaveDefinition,
} from '../types/game';
import { checkTowerPlacement, getTrackPointsSample } from './terrain';
import { soundEngine } from '../engine3d/soundEngine';

let uidSeq = 1;
/** Artillery towers share the reticle / auto-target engine. */
export function isArtilleryDef(defId: string): boolean {
  return defId === 'artillery' || defId === 'golden_artillery';
}

const nextUid = (prefix: string) => `${prefix}_${uidSeq++}`;

interface PendingSpawn {
  enemyId: string;
  triggerTime: number;
  pathIndex: number;
}

// Boss pacing: bosses walk slowly, and only surge while using a special ability.
const BOSS_BASE_SPEED_MULT = 0.7; // bosses walk at 70% of their listed speed
const BOSS_SURGE_MULT = 1.6; // speed while an ability is active
const BOSS_SURGE_DURATION = 2.5; // seconds of surge after firing a special attack
const BOSS_SURGE_RAMP = 0.8; // final seconds of the surge ease back to slow

// Enemy ids already reported as missing, so each one logs a single warning.
const warnedMissingArchetypes = new Set<string>();

export class GameSimulation {
  public realm: GameRealm;
  public map: MapDefinition;
  public mode: GameModeConfig;
  public phase: 'PREPARING' | 'WAVE_ACTIVE' | 'VICTORY' | 'DEFEAT' = 'PREPARING';
  public wave = 0;
  public baseHp: number;
  public maxBaseHp: number;
  public cash: number;
  public gameSpeed: 0 | 1 | 1.5 | 2 = 1;
  public autoSkip = false;
  public showDamageNumbers = true;

  public towers: PlacedTower[] = [];
  public enemies: ActiveEnemy[] = [];
  public units: AlliedUnit[] = [];
  public mines: TrackMine[] = [];
  public supplyCrates: SupplyCrate[] = [];
  public orbitalGunshipUid: string | null = null;
  public projectiles: Projectile[] = [];
  public effects: VisualEffect[] = [];
  public hazardZones: HazardZone[] = [];
  public floatingTexts: FloatingText[] = [];

  public totalDamageDealt = 0;
  public totalKills = 0;
  public bannerMessage: string | null = null;
  private bannerTimer = 0;

  // Frostpunk & Event state
  public eventId?: EventId;
  public eventDifficulty?: EventDifficulty;
  public overdriveCooldown = 0;
  public overdriveActiveTimer = 0;
  public readonly overdriveCost = 500;
  public overdriveRiskPct = 0.25;
  public lanternPylons: LanternPylon[] = [];
  public isBloodEclipse = false;
  public bloodEclipseTimer = 0;
  public nuclearTarget: NuclearTargetWarning | null = null;
  public bossTelegraphs: BossTelegraphWarning[] = [];
  public activeEra: ParadoxEra = 'Industrial Surge';
  private coalSledTimer = 14;
  private snapshotTimer = 0;
  private paidWaves = new Set<number>();
  public scientistEscortHp = 0;
  public scientistEscortMaxHp = 0;
  public scientistRescued = false;

  // Frostpunk Story Event states
  public seedlingArks: SeedlingArkState[] = [];
  public barricadeWallHp = 0;
  public barricadeWallMaxHp = 0;
  public barricadeWallX = 0;
  public barricadeWallY = 0;
  public readonly barricadeWallRepairCost = 400;
  public refugeesSaved = 0;
  public readonly refugeesRequired = 10;
  public readonly refugeesTotal = 20;
  public refugeesSpawned = 0;
  public site113GeneratorLevel = 1;
  public readonly site113GeneratorMaxLevel = 5;
  public cutTrains: CutTrainSidingState[] = [];

  // Secret unlock challenge tracking
  public hadBaseDamage = false;
  public towerDeaths = 0;
  public usedNonFrostTower = false;
  public usedHealerTower = false;

  // Expansion, Space Station & Tiqqun/Support telemetry
  public playerLevel = 99;
  public spaceStationTimeLeft = 720;
  public spaceStationEscalationTier = 1;
  private spaceStationWaveTimer = 18;
  public mastermindArrived = false;
  private lastBossBountyFxTime = -10;

  private waveElapsed = 0;
  private pendingSpawns: PendingSpawn[] = [];
  private pendingBarrages: {
    ownerTowerUid: string;
    x: number;
    y: number;
    radius: number;
    shellsLeft: number;
    timer: number;
    interval: number;
    damage: number;
  }[] = [];
  private breatherWaves = new Set<number>();
  public isBreatherWave = false;
  private currentWaveDef: WaveDefinition | null = null;
  private betweenWaveTimer = 5.0;
  private simTime = 0;

  constructor(
    map: MapDefinition,
    modeId: GameModeId,
    eventId?: EventId,
    eventDifficulty: EventDifficulty = 'normal',
    playerLevel = 99
  ) {
    this.map = map;
    this.eventId = eventId ?? map.eventId;
    this.eventDifficulty = this.eventId ? eventDifficulty : undefined;
    this.realm = map.realm ?? 'standard';
    this.playerLevel = playerLevel;

    if (this.eventId) {
      const ev = getEventById(this.eventId) ?? EVENTS_LIST[0];
      const isNm = this.eventDifficulty === 'nightmare';
      this.mode = {
        id: isNm ? 'event_nightmare' : 'event_normal',
        name: `${ev.name} (${isNm ? 'Nightmare' : 'Normal'})`,
        subtitle: ev.subtitle,
        startingCash: isNm ? 2600 : 2000,
        startingBaseHp: isNm ? 200 : 250,
        totalWaves: ev.totalWaves,
        hpMultiplier: isNm ? 1.75 : 1.25,
        speedMultiplier: isNm ? 1.09 : 1.02,
        goldReward: isNm ? ev.nightmareRewards.gold : ev.normalRewards.gold,
        crystalReward: isNm ? ev.nightmareRewards.crystals : ev.normalRewards.crystals,
        description: ev.description,
        bossName: ev.bossName,
      };
      if (this.eventId === 'event_evolutions') {
        this.scientistEscortMaxHp = isNm ? 2600 : 3400;
        this.scientistEscortHp = this.scientistEscortMaxHp;
      } else if (this.eventId === 'event_fp_arks') {
        const refPath = this.map.paths[0] ?? [{ x: 180, y: 360 }, { x: 1020, y: 360 }];
        const fracs = [0.16, 0.33, 0.5, 0.67, 0.84];
        this.seedlingArks = fracs.map((f, idx) => {
          const pt = this.samplePathAtFraction(refPath, f);
          const offY = idx % 2 === 0 ? -52 : 52;
          return {
            uid: `ark_${idx + 1}`,
            index: idx + 1,
            x: Math.max(90, Math.min(ARENA_WIDTH - 90, pt.x)),
            y: Math.max(85, Math.min(ARENA_HEIGHT - 85, pt.y + offY)),
            hp: isNm ? 1500 : 1850,
            maxHp: isNm ? 1500 : 1850,
            warmth: 100,
            isWarmed: true,
            alive: true,
          };
        });
      } else if (this.eventId === 'event_fp_refugees') {
        const refPath = this.map.paths[0] ?? [{ x: 180, y: 360 }, { x: 1020, y: 360 }];
        const midPt = this.samplePathAtFraction(refPath, 0.56);
        this.barricadeWallMaxHp = isNm ? 4200 : 5200;
        this.barricadeWallHp = this.barricadeWallMaxHp;
        this.barricadeWallX = midPt.x;
        this.barricadeWallY = midPt.y;
      } else if (this.eventId === 'event_fp_surge') {
        const railSources = this.map.railPaths && this.map.railPaths.length > 0 ? this.map.railPaths : this.map.paths;
        const pts: { x: number; y: number }[] = [];
        for (let idx = 0; idx < 10; idx++) {
          const path = railSources[idx % railSources.length];
          const frac = (Math.floor(idx / railSources.length) + 1) / (Math.ceil(10 / railSources.length) + 1);
          const pt = this.samplePathAtFraction(path, frac);
          const offsetY = idx % 2 === 0 ? -24 : 24;
          pts.push({
            x: Math.max(80, Math.min(ARENA_WIDTH - 90, pt.x)),
            y: Math.max(70, Math.min(ARENA_HEIGHT - 70, pt.y + offsetY)),
          });
        }
        this.cutTrains = pts.map((p, idx) => ({
          uid: `cut_train_${idx + 1}`,
          index: idx + 1,
          x: p.x,
          y: p.y,
          rescued: false,
          progress: 0,
        }));
      }
    } else {
      const modeList = this.realm === 'frostpunk' ? FROSTPUNK_MODES : GAME_MODES;
      this.mode = modeList.find((m) => m.id === modeId) ?? modeList[0];
    }

    this.baseHp = this.mode.startingBaseHp;
    this.maxBaseHp = this.mode.startingBaseHp;
    this.cash = this.mode.startingCash;

    if (!this.eventId && this.mode.totalWaves > 4) {
      const excludedMap: Record<string, number[]> = {
        easy: [1, 18],
        intermediate: [1, 18, 22],
        elite: [1, 23, 25],
        expert: [1, 20, 26, 32],
        gauntlet: [1, 20, 25, 32, 38],
        nightmare: [1, 20, 25, 30, 35, 38, 42, 43, 44, 45, 50],
      };
      const excluded = new Set(excludedMap[this.mode.id] ?? [1, this.mode.totalWaves]);
      const candidates: number[] = [];
      for (let w = 4; w < this.mode.totalWaves; w++) {
        if (!excluded.has(w) && (excludedMap[this.mode.id] || w % 5 !== 0)) {
          candidates.push(w);
        }
      }
      const wantCount =
        this.mode.totalWaves >= 32
          ? 2 + Math.floor(Math.random() * 3)
          : 1 + Math.floor(Math.random() * 2);
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
      const picked: number[] = [];
      for (const w of candidates) {
        if (picked.length >= wantCount) break;
        if (picked.every((p) => Math.abs(p - w) >= 3)) {
          picked.push(w);
        }
      }
      for (const w of picked) {
        this.breatherWaves.add(w);
      }
    }

    if (map.lanternPylons && map.lanternPylons.length > 0) {
      this.lanternPylons = map.lanternPylons.map((pt, idx) => ({
        uid: `pylon_${idx}`,
        x: pt.x,
        y: pt.y,
        litTimer: idx === 0 ? 35 : 0,
        maxLitTime: 45,
        cost: 350,
        radius: 215,
      }));
    }

    if (this.eventId === 'event_space_station') {
      this.spaceStationTimeLeft = 720;
      this.spaceStationEscalationTier = 1;
      this.spaceStationWaveTimer = 18;
      this.mastermindArrived = false;
    }

    if (this.playerLevel <= 1) {
      this.units.push({
        uid: nextUid('ac130_support'),
        ownerTowerUid: 'env_support_ac130',
        name: 'AC-130 Spooky Air Cover',
        x: ARENA_WIDTH * 0.5,
        y: ARENA_HEIGHT * 0.2,
        hp: 99999,
        maxHp: 99999,
        speed: 135,
        damage: 115,
        fireRate: 2.2,
        fireCooldown: 0.4,
        range: 255,
        splashRadius: 56,
        damageType: 'Explosive',
        stealthDetection: true,
        airTargeting: true,
        ignoreResistances: true,
        stunDuration: 0,
        isFlying: true,
        unitLayer: 'air',
        flightAltitude: 15.2,
        unitRole: 'ac130',
        aaEvasionPct: 1,
        patrolAngle: 0,
        lastShotTime: -10,
        pathIndex: 0,
        waypointIndex: 0,
        color: '#38BDF8',
        size: 26,
        angle: 0,
      });
    }

    this.setBanner(
      this.eventId
        ? `EVENT ACTIVE: ${this.mode.name}`
        : this.playerLevel <= 1
          ? `NEW COMMANDER COVER: AC-130 SPOOKY SUPPORT ON STATION`
          : this.realm === 'frostpunk'
            ? `Generator Lit: ${this.map.name} · ${this.mode.name}`
            : `Mission Ready: ${this.map.name} · ${this.mode.name}`,
      4.5
    );
  }

  private samplePathAtFraction(path: { x: number; y: number }[], frac: number): { x: number; y: number } {
    if (path.length === 0) return { x: ARENA_WIDTH * 0.5, y: ARENA_HEIGHT * 0.5 };
    if (path.length === 1) return { ...path[0] };
    let total = 0;
    const lens: number[] = [];
    for (let i = 0; i < path.length - 1; i++) {
      const d = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
      lens.push(d);
      total += d;
    }
    let target = Math.max(0, Math.min(1, frac)) * Math.max(1, total);
    for (let i = 0; i < lens.length; i++) {
      if (target <= lens[i] || i === lens.length - 1) {
        const t = lens[i] > 0 ? Math.min(1, target / lens[i]) : 0;
        return {
          x: path[i].x + (path[i + 1].x - path[i].x) * t,
          y: path[i].y + (path[i + 1].y - path[i].y) * t,
        };
      }
      target -= lens[i];
    }
    return { ...path[path.length - 1] };
  }

  public get site113GeneratorUpgradeCost(): number {
    const costs = [0, 750, 1450, 2450, 3800];
    if (this.site113GeneratorLevel >= this.site113GeneratorMaxLevel) return 0;
    return costs[this.site113GeneratorLevel] ?? 3800;
  }

  public get autumnSeasonLabel(): string {
    if (this.wave <= 5) return 'AUTUMN (+10°C)';
    if (this.wave <= 10) return 'EARLY FROST (-25°C)';
    return 'DEEP WINTER (-85°C)';
  }

  public get isStormWave(): boolean {
    if (this.eventId === 'event_great_whiteout') {
      return this.wave >= 10 && (this.wave % 5 === 0 || this.wave >= 20);
    }
    if (this.eventId === 'event_fp_last_autumn') {
      return this.wave >= 11 && (this.wave === 12 || this.wave === 15);
    }
    return this.realm === 'frostpunk' && this.wave > 0 && this.wave % 5 === 0;
  }

  public get coldStageTemp(): number {
    if (this.eventId === 'event_fp_last_autumn') {
      if (this.wave <= 5) return Math.round(10 - Math.max(0, this.wave - 1) * 2.5);
      if (this.wave <= 10) return Math.round(-15 - (this.wave - 6) * 5);
      return Math.round(-55 - (this.wave - 11) * 7.5);
    }
    // Drops every 2 waves from -20C down to -120C across Frostpunk & Great Whiteout
    const step = Math.floor(Math.max(0, this.wave - 1) / 2);
    const baseTemp = Math.max(-120, -20 - step * 10);
    const stormPenalty = this.isStormWave ? -20 : 0;
    return Math.max(-120, baseTemp + stormPenalty);
  }

  public getHeatPowerTier(): number {
    if (this.realm !== 'frostpunk') return 1;
    const warmHubs = this.towers.filter(
      (t) =>
        t.defId === 'steam_hub' &&
        t.rebuildTimer <= 0 &&
        !t.permanentlyFrozen &&
        t.chillLevel < 100 &&
        !(t.steamExtinguishTimer && t.steamExtinguishTimer > 0)
    ).length;
    const genBonus = this.eventId === 'event_fp_last_autumn' ? Math.max(0, this.site113GeneratorLevel - 1) : 0;
    const overdriveBonus = this.overdriveActiveTimer > 0 ? 2 : 0;
    return Math.min(4, 1 + warmHubs + genBonus + overdriveBonus);
  }

  public setBanner(msg: string, duration = 3.5) {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
  }

  public linkArcScientist(arcUid: string, targetUid: string): boolean {
    const arc = this.towers.find((t) => t.uid === arcUid);
    const target = this.towers.find((t) => t.uid === targetUid);
    if (!arc || !target || arc.defId !== 'arc_scientist' || arc.uid === target.uid) return false;
    if (target.rebuildTimer > 0) return false;
    const arcStats = this.getEffectiveTowerStats(arc);
    const dist = Math.hypot(target.x - arc.x, target.y - arc.y);
    if (dist > arcStats.range + 40) {
      this.addFloatingText(target.x, target.y - 20, 'OUT OF BIO-TETHER RANGE', '#F43F5E');
      soundEngine.playAlert();
      return false;
    }
    const prevTarget = arc.linkedTargetUid;
    arc.linkedTargetUid = target.uid;
    if (prevTarget && prevTarget !== target.uid) {
      arc.killLinkKills = Math.floor((arc.killLinkKills ?? 0) * 0.5);
    } else if (arc.killLinkKills === undefined) {
      arc.killLinkKills = 0;
    }
    arc.lastBeamTargets = [{ x: target.x, y: target.y }];
    this.spawnRing(target.x, target.y, 44, '#34D399');
    this.addFloatingText(target.x, target.y - 24, 'BIO-TETHER LINKED!', '#6EE7B7');
    soundEngine.playAbility();
    return true;
  }

  public repairBarricadeWall(): boolean {
    if (this.eventId !== 'event_fp_refugees' || this.barricadeWallMaxHp <= 0) return false;
    if (this.phase === 'VICTORY' || this.phase === 'DEFEAT') return false;
    if (this.barricadeWallHp >= this.barricadeWallMaxHp) return false;
    if (this.cash < this.barricadeWallRepairCost) {
      this.addFloatingText(this.barricadeWallX, this.barricadeWallY - 24, `NEED $${this.barricadeWallRepairCost}`, '#F43F5E');
      soundEngine.playAlert();
      return false;
    }
    this.cash -= this.barricadeWallRepairCost;
    const gain = Math.round(this.barricadeWallMaxHp * 0.45);
    this.barricadeWallHp = Math.min(this.barricadeWallMaxHp, this.barricadeWallHp + gain);
    this.spawnRing(this.barricadeWallX, this.barricadeWallY, 68, '#38BDF8');
    this.addFloatingText(this.barricadeWallX, this.barricadeWallY - 26, `BARRICADE +${gain} HP`, '#38BDF8');
    soundEngine.playUpgrade();
    return true;
  }

  public upgradeSite113Generator(): boolean {
    if (this.eventId !== 'event_fp_last_autumn') return false;
    if (this.phase === 'VICTORY' || this.phase === 'DEFEAT') return false;
    if (this.site113GeneratorLevel >= this.site113GeneratorMaxLevel) return false;
    const cost = this.site113GeneratorUpgradeCost;
    if (this.cash < cost) {
      const gen = this.map.generatorPos ?? { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
      this.addFloatingText(gen.x, gen.y - 26, `NEED $${cost}`, '#F43F5E');
      soundEngine.playAlert();
      return false;
    }
    this.cash -= cost;
    this.site113GeneratorLevel += 1;
    this.baseHp = Math.min(this.maxBaseHp, this.baseHp + 35);
    const gen = this.map.generatorPos ?? { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
    this.spawnRing(gen.x, gen.y, 155 + this.site113GeneratorLevel * 34, '#F59E0B');
    this.addFloatingText(gen.x, gen.y - 30, `GENERATOR LV.${this.site113GeneratorLevel}!`, '#FDE047');
    this.setBanner(`SITE 113 GENERATOR UPGRADED TO LEVEL ${this.site113GeneratorLevel}/5!`, 3.6);
    soundEngine.playUpgrade();
    return true;
  }

  public igniteLantern(pylonUid?: string): boolean {
    const target = pylonUid
      ? this.lanternPylons.find((p) => p.uid === pylonUid)
      : this.lanternPylons.find((p) => p.litTimer <= 8) ?? this.lanternPylons[0];
    if (!target) return false;
    if (this.cash < target.cost) {
      this.addFloatingText(target.x, target.y - 20, `NEED $${target.cost}`, '#F43F5E');
      soundEngine.playAlert();
      return false;
    }
    this.cash -= target.cost;
    target.litTimer = target.maxLitTime;
    this.spawnRing(target.x, target.y, target.radius, '#F59E0B');
    this.addFloatingText(target.x, target.y - 24, 'LANTERN IGNITED (45s)', '#FDE047');
    soundEngine.playAbility();
    return true;
  }

  public startNextWave() {
    if (this.phase === 'VICTORY' || this.phase === 'DEFEAT') return;
    if (this.mode.totalWaves > 0 && this.wave >= this.mode.totalWaves) return;

    this.wave += 1;
    this.phase = 'WAVE_ACTIVE';
    this.waveElapsed = 0;

    if (
      this.eventId === 'event_evolutions' &&
      !this.scientistRescued &&
      this.scientistEscortHp > 0 &&
      !this.units.some((u) => u.unitRole === 'scientist_convoy')
    ) {
      const path = this.map.paths[0];
      const spawnIdx = Math.min(path.length - 2, 1);
      const startPt = path[spawnIdx] ?? path[0];
      this.units.push({
        uid: nextUid('sci'),
        ownerTowerUid: 'env_scientist',
        name: 'Lead Research Scientist',
        x: startPt.x,
        y: startPt.y,
        hp: this.scientistEscortHp,
        maxHp: this.scientistEscortMaxHp,
        speed: 14,
        damage: 0,
        fireRate: 0,
        fireCooldown: 0,
        range: 0,
        splashRadius: 0,
        damageType: 'Laser',
        stealthDetection: false,
        airTargeting: false,
        ignoreResistances: false,
        stunDuration: 0,
        isFlying: false,
        unitRole: 'scientist_convoy',
        pathIndex: 0,
        waypointIndex: spawnIdx + 1,
        color: '#22D3EE',
        size: 17,
        angle: 0,
      });
      this.setBanner('ESCORT ACTIVE: PROTECT THE LEAD SCIENTIST TO EXTRACTION!', 4.0);
    }

    // Frostpunk: The Refugees — spawn 1 Refugee Group each wave (Waves 1..20)
    if (this.eventId === 'event_fp_refugees' && this.refugeesSpawned < this.refugeesTotal) {
      const path = this.map.paths[0];
      const startPt = path[0];
      this.refugeesSpawned += 1;
      const refHp = this.eventDifficulty === 'nightmare' ? 1150 : 1450;
      this.units.push({
        uid: nextUid('refugee'),
        ownerTowerUid: 'env_refugees',
        name: `Refugee Convoy #${this.refugeesSpawned}`,
        x: startPt.x,
        y: startPt.y,
        hp: refHp,
        maxHp: refHp,
        shield: 200,
        maxShield: 200,
        shieldSlowOnBreak: 0.35,
        speed: 44,
        damage: 0,
        fireRate: 0,
        fireCooldown: 0,
        range: 0,
        splashRadius: 0,
        damageType: 'Bullet',
        stealthDetection: false,
        airTargeting: false,
        ignoreResistances: false,
        stunDuration: 0,
        isFlying: false,
        isRefugeeGroup: true,
        unitRole: 'refugee_group',
        pathIndex: 0,
        waypointIndex: 1,
        color: '#FDE047',
        size: 16,
        angle: 0,
      });
    }

    if (this.eventId === 'event_fp_last_autumn') {
      if (this.wave === 6) {
        this.setBanner('SEASON SHIFT: EARLY FROST (-15°C)! UPGRADE SITE 113 GENERATOR!', 4.5);
      } else if (this.wave === 11) {
        this.setBanner('SEASON SHIFT: DEEP WINTER (-55°C)! STRIKE WINTER APPROACHING!', 4.5);
      }
    }

    // Oil Derrick: each wave leaves a slowing oil spill on the road nearest the rig.
    for (const rig of this.towers) {
      if (rig.defId !== 'oil_derrick' || rig.rebuildTimer > 0) continue;
      this.hazardZones = this.hazardZones.filter((hz) => !(hz.ownerTowerUid === rig.uid && hz.kind === 'oil_spill'));
      let best: { x: number; y: number } | null = null;
      let bestD = Infinity;
      for (const path of this.map.paths) {
        for (const pt of path) {
          const d = Math.hypot(pt.x - rig.x, pt.y - rig.y);
          if (d < bestD) { bestD = d; best = pt; }
        }
      }
      if (best) {
        this.hazardZones.push({
          uid: nextUid('hz'),
          kind: 'oil_spill',
          x: best.x,
          y: best.y,
          radius: 70,
          life: 25,
          maxLife: 25,
          damagePerSec: 0,
          slowPct: 0.35,
          resistanceStripPct: 0,
          ownerTowerUid: rig.uid,
        });
      }
    }

    if (this.eventId) {
      this.isBreatherWave = false;
      this.currentWaveDef = generateEventWave(
        this.eventId,
        this.wave,
        this.eventDifficulty ?? 'normal',
        this.map.paths.length
      );
      this.triggerEventWaveHazards();
    } else {
      this.currentWaveDef =
        this.realm === 'frostpunk'
          ? generateFrostpunkWave(this.wave, this.mode.id, this.map.paths.length)
          : generateWave(this.wave, this.mode.id, this.map.paths.length);
      this.isBreatherWave = this.breatherWaves.has(this.wave) && !this.currentWaveDef.bossAnnouncement;
    }

    this.pendingSpawns = [];

    for (const grp of this.currentWaveDef.groups) {
      const spawnCount = this.isBreatherWave
        ? Math.max(2, Math.round(grp.count * 0.58))
        : grp.count;
      for (let i = 0; i < spawnCount; i++) {
        this.pendingSpawns.push({
          enemyId: grp.enemyId,
          triggerTime: grp.delay + i * grp.interval,
          pathIndex: grp.pathIndex ?? 0,
        });
      }
    }
    this.pendingSpawns.sort((a, b) => a.triggerTime - b.triggerTime);

    if (this.currentWaveDef.bossAnnouncement) {
      this.setBanner(this.currentWaveDef.bossAnnouncement, 5.0);
      soundEngine.playBossSiren();
    } else if (this.isBreatherWave) {
      this.setBanner(`Wave ${this.wave} — PREP WAVE (Fewer Enemies, Build Economy!)`, 3.6);
      soundEngine.playWaveStart();
    } else {
      this.setBanner(`Wave ${this.wave} Inbound`, 2.4);
      soundEngine.playWaveStart();
    }
  }

  private triggerEventWaveHazards() {
    if (this.eventId === 'event_red_dawn' && this.wave >= 2) {
      const cloudCount = this.wave >= 10 ? 2 : 1;
      for (let k = 0; k < cloudCount; k++) {
        const y = 140 + Math.random() * (ARENA_HEIGHT - 280);
        const fromLeft = k % 2 === 0;
        this.hazardZones.push({
          uid: nextUid('rad'),
          kind: 'radiation_cloud',
          x: fromLeft ? 60 : ARENA_WIDTH - 60,
          y,
          vx: (fromLeft ? 1 : -1) * (36 + Math.random() * 18),
          vy: (Math.random() - 0.5) * 24,
          radius: 92,
          life: 26,
          maxLife: 26,
          damagePerSec: this.eventDifficulty === 'nightmare' ? 42 : 28,
          slowPct: 0,
          resistanceStripPct: 0,
          ownerTowerUid: 'env',
        });
      }
    } else if (this.eventId === 'event_hollowed') {
      if (this.wave >= 4 && (this.wave % 3 === 1 || this.wave >= 15)) {
        this.isBloodEclipse = true;
        this.bloodEclipseTimer = 22;
        this.setBanner('BLOOD ECLIPSE! Ignite Lantern Pylons (-30% Range outside light)', 4.5);
      }
    } else if (this.eventId === 'event_paradox_protocol') {
      const eraIdx = Math.floor((this.wave - 1) / 5) % 3;
      const eras: ParadoxEra[] = ['Industrial Surge', 'WW1 Artillery Blitz', 'Future Cyber Rush'];
      this.activeEra = eras[eraIdx];
      if (this.wave % 5 === 1 || this.wave % 4 === 0) {
        const sample = getTrackPointsSample(this.map, ARENA_WIDTH * 0.5, ARENA_HEIGHT * 0.5, 520);
        if (sample) {
          const isHaste = Math.random() < 0.5;
          this.hazardZones.push({
            uid: nextUid('time'),
            kind: isHaste ? 'time_haste' : 'time_slow',
            x: sample.x,
            y: sample.y,
            radius: 105,
            life: 24,
            maxLife: 24,
            damagePerSec: 0,
            slowPct: isHaste ? -0.3 : 0.38,
            resistanceStripPct: 0,
            ownerTowerUid: 'env',
          });
        }
      }
    }
  }

  public skipWave() {
    if (this.phase === 'VICTORY' || this.phase === 'DEFEAT') return;
    if (this.phase === 'PREPARING') {
      // Only allow manual start on Wave 0; once intermission countdown is active, prevent double-skipping
      if (this.wave === 0) {
        this.startNextWave();
      }
      return;
    }
    // Allow early skip once spawns finish or after 8s -> pays wave economy once (via paidWaves) & enters 5.0s prep
    if (this.pendingSpawns.length === 0 || this.waveElapsed > 8) {
      if (this.mode.totalWaves > 0 && this.wave >= this.mode.totalWaves) return;
      const bonus = 75 + this.wave * 15;
      const ecoPayout = this.payWaveEconomy(this.wave);
      this.cash += bonus;
      const totalGain = bonus + ecoPayout;
      soundEngine.playCash();
      this.phase = 'PREPARING';
      this.betweenWaveTimer = 5.0;
      this.setBanner(`Wave Skipped (+$${totalGain.toLocaleString()}) · Next Wave in 5.0s`, 3.5);
    }
  }

  public placeTower(defId: string, x: number, y: number): PlacedTower | null {
    const def = getTowerById(defId);
    if (!def) return null;

    const check = checkTowerPlacement(x, y, def, this.map, this.towers, this.cash);
    if (!check.valid) return null;

    this.cash -= def.placementCost;
    const stats = computeTowerStats(def, 0, 0);
    const slotTimers: Record<string, number> = {};
    for (const cfg of stats.spawnSlots) {
      const slotKey = cfg.slot ?? 'primary';
      slotTimers[slotKey] = cfg.initialDelay ?? Math.min(3.5, cfg.spawnInterval * 0.25);
    }
    const tower: PlacedTower = {
      uid: nextUid('twr'),
      defId,
      x,
      y,
      terrainPlacedOn: check.terrain,
      topLevel: 0,
      bottomLevel: 0,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      shield: 0,
      maxShield: 0,
      targetMode: 'First',
      angle: 0,
      fireCooldown: 0,
      spawnTimer: stats.spawnsUnit ? (slotTimers[stats.spawnsUnit.slot ?? 'primary'] ?? 2.5) : 0,
      slotTimers,
      pendingUnitSpawns: [],
      mineTimer: stats.mineConfig ? 1.5 : 0,
      stunTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      rebuildTimer: 0,
      isCloakedTimer: 0,
      chillLevel: 0,
      isWarm: false,
      lowMoraleTimer: 0,
      engineerBoostTimer: 0,
      disabledLockTimer: 0,
      flareTimer: 0,
      steamVentTimer: 0,
      lastShotTime: -10,
      activeBuffs: {
        rangePct: 0,
        fireRatePct: 0,
        damagePct: 0,
        discountPct: 0,
        stealthDetectGranted: false,
        moraleClearRate: 0,
        holdTheLine: false,
        uberTimer: 0,
        rageTimer: 0,
        encoreTimer: 0,
        ctaTimer: 0,
      },
      beamTargetId: null,
      beamRampTime: 0,
      selectedWeaponModeIndex: 0,
      reloadShotCounter: 0,
      abilityCooldowns: {},
      totalDamage: 0,
      kills: 0,
      cashGenerated: 0,
      investedCash: def.placementCost,
      patrolAngle: Math.random() * Math.PI * 2,
      orbitCenterX: x,
      orbitCenterY: y,
      souls: 0,
      shotCounter: 0,
      hpHistory: [stats.maxHp],
      isOrbitalStationMode: false,
      holdFire: false,
      boneyardState:
        defId === 'boneyard'
          ? {
              selectedWeapon: 'minigun',
              minigunAmmo: 1000,
              minigunMaxAmmo: 1000,
              minigunReloadTimer: 0,
              cannon20Ammo: 200,
              cannon20MaxAmmo: 200,
              cannon20ReloadTimer: 0,
              howitzer130Ammo: 50,
              howitzer130MaxAmmo: 50,
              howitzer130ReloadTimer: 0,
              orbitCenter: { x: ARENA_WIDTH * 0.5, y: ARENA_HEIGHT * 0.5 },
              airframeStress: 0,
              scrambleCooldown: 0,
              planesDestroyedTimer: 0,
            }
          : undefined,
    };

    this.towers.push(tower);
    if (!def.isFrostThemed) {
      this.usedNonFrostTower = true;
    }
    if (
      def.isHealer ||
      (stats.buffAura?.healPerSec ?? 0) > 0 ||
      (stats.spawnsUnit?.repairPerSec ?? 0) > 0 ||
      stats.spawnSlots.some((s) => (s.repairPerSec ?? 0) > 0)
    ) {
      this.usedHealerTower = true;
    }
    soundEngine.playPlace();
    this.effects.push({
      uid: nextUid('fx'),
      type: 'ring',
      x,
      y,
      radius: def.visualConfig.footprintRadius + 14,
      color: '#10B981',
      life: 0.35,
      maxLife: 0.35,
    });
    return tower;
  }

  public getUpgradeCost(tower: PlacedTower, path: 'top' | 'bottom'): number | null {
    const def = getTowerById(tower.defId);
    if (!def) return null;
    if (path === 'bottom' && def.isSinglePath) return null;

    const currentLevel = path === 'top' ? tower.topLevel : tower.bottomLevel;
    const otherLevel = path === 'top' ? tower.bottomLevel : tower.topLevel;
    const maxCap = otherLevel >= 3 ? 2 : 5;
    if (currentLevel >= maxCap) return null;

    const list = path === 'top' ? def.topPath : def.bottomPath;
    const tier = list[currentLevel];
    if (!tier) return null;

    const discount = Math.min(0.35, tower.activeBuffs.discountPct);
    return Math.round(tier.cost * (1 - discount));
  }

  public upgradeTower(towerUid: string, path: 'top' | 'bottom'): boolean {
    const tower = this.towers.find((t) => t.uid === towerUid);
    if (!tower || tower.rebuildTimer > 0 || tower.disabledLockTimer > 0 || tower.permanentlyFrozen) return false;
    const cost = this.getUpgradeCost(tower, path);
    if (cost === null || this.cash < cost) return false;

    const def = getTowerById(tower.defId)!;
    const prevMaxHp = tower.maxHp;

    this.cash -= cost;
    tower.investedCash += cost;
    if (path === 'top') tower.topLevel += 1;
    else tower.bottomLevel += 1;

    const newStats = computeTowerStats(def, tower.topLevel, tower.bottomLevel);
    tower.maxHp = newStats.maxHp;
    tower.hp = Math.min(tower.maxHp, tower.hp + Math.max(0, newStats.maxHp - prevMaxHp) + 40);
    if (!newStats.canTowerAttack) {
      tower.beamTargetId = null;
      tower.beamRampTime = 0;
    }
    if (!tower.slotTimers) tower.slotTimers = {};
    for (const cfg of newStats.spawnSlots) {
      const slotKey = cfg.slot ?? 'primary';
      if (tower.slotTimers[slotKey] === undefined) {
        tower.slotTimers[slotKey] = cfg.initialDelay ?? Math.min(3.5, cfg.spawnInterval * 0.35);
      } else {
        tower.slotTimers[slotKey] = Math.min(tower.slotTimers[slotKey], cfg.spawnInterval);
      }
    }
    if (newStats.spawnsUnit) {
      tower.spawnTimer = tower.slotTimers[newStats.spawnsUnit.slot ?? 'primary'] ?? Math.min(tower.spawnTimer, newStats.spawnsUnit.spawnInterval);
    }
    if (
      def.isHealer ||
      (newStats.buffAura?.healPerSec ?? 0) > 0 ||
      (newStats.spawnsUnit?.repairPerSec ?? 0) > 0 ||
      newStats.spawnSlots.some((s) => (s.repairPerSec ?? 0) > 0)
    ) {
      this.usedHealerTower = true;
    }

    soundEngine.playUpgrade();
    this.effects.push({
      uid: nextUid('fx'),
      type: 'ring',
      x: tower.x,
      y: tower.y,
      radius: def.visualConfig.footprintRadius + 18,
      color: '#F59E0B',
      life: 0.4,
      maxLife: 0.4,
    });
    return true;
  }

  public sellTower(towerUid: string): number {
    const idx = this.towers.findIndex((t) => t.uid === towerUid);
    if (idx === -1) return 0;
    const tower = this.towers[idx];
    if (tower.disabledLockTimer > 0 || tower.permanentlyFrozen) {
      this.addFloatingText(
        tower.x,
        tower.y - 18,
        tower.permanentlyFrozen ? 'FROZEN SOLID: UNSELLABLE' : 'LOCKED: CANNOT SELL',
        tower.permanentlyFrozen ? '#7DD3FC' : '#F43F5E'
      );
      soundEngine.playAlert();
      return 0;
    }
    const refund = Math.round(tower.investedCash * 0.7);
    this.cash += refund;
    this.towers.splice(idx, 1);
    this.units = this.units.filter((u) => u.ownerTowerUid !== towerUid);
    this.mines = this.mines.filter((m) => m.ownerTowerUid !== towerUid);
    this.hazardZones = this.hazardZones.filter((hz) => hz.ownerTowerUid !== towerUid);
    soundEngine.playCash();
    this.addFloatingText(tower.x, tower.y - 14, `+$${refund}`, '#FACC15');
    return refund;
  }

  public setTargetMode(towerUid: string, mode: TargetMode) {
    const tower = this.towers.find((t) => t.uid === towerUid);
    if (tower) tower.targetMode = mode;
  }

  public setWeaponMode(towerUid: string, index: number) {
    const tower = this.towers.find((t) => t.uid === towerUid);
    if (tower) tower.selectedWeaponModeIndex = index;
  }

  public toggleHangarVtolMode(towerUid: string) {
    const tower = this.towers.find((t) => t.uid === towerUid);
    if (!tower) return;
    tower.vtolHuntBoss = !tower.vtolHuntBoss;
    for (const u of this.units) {
      if (u.ownerTowerUid === towerUid && u.unitRole === 'vtol') {
        u.huntBoss = tower.vtolHuntBoss;
      }
    }
    this.addFloatingText(
      tower.x,
      tower.y - 22,
      tower.vtolHuntBoss ? 'VTOL: HUNT BOSS' : 'VTOL: GUARD SPOT',
      '#38BDF8'
    );
  }

  public setBoneyardWeapon(towerUid: string, weapon: 'minigun' | 'cannon20' | 'howitzer130') {
    const tower = this.towers.find((t) => t.uid === towerUid && t.defId === 'boneyard');
    if (!tower?.boneyardState) return;
    tower.boneyardState.selectedWeapon = weapon;
    const labels = { minigun: 'MINIGUN ACTIVE', cannon20: '20MM CANNON ACTIVE', howitzer130: '130MM HOWITZER ACTIVE' };
    this.addFloatingText(tower.x, tower.y - 22, labels[weapon], '#FACC15');
  }

  public toggleBoneyardHoldFire(towerUid: string) {
    const tower = this.towers.find((t) => t.uid === towerUid && t.defId === 'boneyard');
    if (!tower) return;
    tower.holdFire = !tower.holdFire;
    this.addFloatingText(tower.x, tower.y - 22, tower.holdFire ? 'AC-130: HOLD FIRE' : 'AC-130: WEAPONS FREE', '#38BDF8');
  }

  public setBoneyardOrbit(towerUid: string, x: number, y: number) {
    const tower = this.towers.find((t) => t.uid === towerUid && t.defId === 'boneyard');
    if (!tower?.boneyardState) return;
    tower.boneyardState.orbitCenter = { x, y };
    this.spawnRing(x, y, 70, '#38BDF8');
    this.addFloatingText(x, y - 20, 'AC-130 ORBIT CENTERED', '#38BDF8');
  }

  public toggleOmegaOrbitalMode(towerUid: string) {
    const tower = this.towers.find((t) => t.uid === towerUid && t.defId === 'omega_hangar');
    if (!tower) return;
    tower.isOrbitalStationMode = !tower.isOrbitalStationMode;
    tower.terrainPlacedOn = tower.isOrbitalStationMode ? 'Air' : 'Land';
    this.spawnRing(tower.x, tower.y, 76, tower.isOrbitalStationMode ? '#38BDF8' : '#FACC15');
    this.addFloatingText(
      tower.x,
      tower.y - 24,
      tower.isOrbitalStationMode ? 'ORBITAL STATION ASCENT (Y=13.5)' : 'SURFACE DOCK MODE',
      '#38BDF8'
    );
  }

  public getWarmthZones(): WarmthZoneSnapshot[] {
    const zones: WarmthZoneSnapshot[] = [];
    if (this.realm === 'frostpunk' && this.map.generatorPos) {
      const genRad =
        this.eventId === 'event_fp_last_autumn'
          ? 155 + this.site113GeneratorLevel * 34
          : 195;
      zones.push({
        x: this.map.generatorPos.x,
        y: this.map.generatorPos.y,
        radius: genRad,
        isGenerator: true,
      });
    }
    for (const t of this.towers) {
      if (
        t.rebuildTimer > 0 ||
        t.disabledLockTimer > 0 ||
        t.chillLevel >= 100 ||
        (t.steamExtinguishTimer && t.steamExtinguishTimer > 0)
      ) {
        continue;
      }
      const def = getTowerById(t.defId);
      if (!def) continue;
      const stats = computeTowerStats(def, t.topLevel, t.bottomLevel);
      if (stats.warmthRadius > 0) {
        zones.push({ x: t.x, y: t.y, radius: stats.warmthRadius });
      }
    }
    for (const u of this.units) {
      if (u.warmthRadius && u.warmthRadius > 0) {
        zones.push({ x: u.x, y: u.y, radius: u.warmthRadius });
      }
    }
    for (const hz of this.hazardZones) {
      if (hz.kind === 'slag_puddle') {
        zones.push({ x: hz.x, y: hz.y, radius: hz.radius });
      }
    }
    return zones;
  }

  public triggerGeneratorOverdrive(): { triggered: boolean; exploded: boolean } {
    if (this.realm !== 'frostpunk') return { triggered: false, exploded: false };
    if (this.phase === 'VICTORY' || this.phase === 'DEFEAT') {
      return { triggered: false, exploded: false };
    }
    if (this.overdriveCooldown > 0 || this.cash < this.overdriveCost) {
      return { triggered: false, exploded: false };
    }

    this.cash -= this.overdriveCost;
    this.overdriveCooldown = 35;
    this.overdriveActiveTimer = 10;

    // Immediately thaw non-permanently-frozen towers
    for (const t of this.towers) {
      if (!t.permanentlyFrozen) {
        t.chillLevel = 0;
      }
    }

    // Strip Frost Armor from active enemies
    for (const e of this.enemies) {
      e.resistanceStripPct = Math.max(e.resistanceStripPct, 0.5);
    }

    const gen = this.map.generatorPos ?? { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
    this.spawnRing(gen.x, gen.y, 260, '#F97316');

    // Explosion risk (25% baseline, lowered by Coal Sleds in Great Whiteout down to 10%)
    const exploded = Math.random() < this.overdriveRiskPct;
    if (exploded) {
      this.hadBaseDamage = true;
      const cap75 = Math.round(this.maxBaseHp * 0.75);
      this.baseHp =
        this.baseHp > cap75
          ? cap75
          : Math.max(0, this.baseHp - Math.round(this.maxBaseHp * 0.25));

      for (const t of this.towers) {
        t.lowMoraleTimer = 30;
      }

      this.effects.push({
        uid: nextUid('fx'),
        type: 'overdrive_explosion',
        x: gen.x,
        y: gen.y,
        radius: 260,
        color: '#EF4444',
        life: 1.1,
        maxLife: 1.1,
      });
      this.effects.push({
        uid: nextUid('fx'),
        type: 'shockwave',
        x: gen.x,
        y: gen.y,
        radius: 280,
        color: '#F97316',
        life: 0.75,
        maxLife: 0.75,
      });
      this.effects.push({
        uid: nextUid('fx'),
        type: 'debris',
        x: gen.x,
        y: gen.y,
        radius: 90,
        color: '#FB923C',
        life: 1.0,
        maxLife: 1.0,
      });
      soundEngine.playExplosion();
      soundEngine.playAlert();
      this.setBanner('OVERDRIVE BOILER EXPLOSION! LOW MORALE (-25% RATE, 30s)', 5.0);

      if (this.baseHp <= 0) {
        this.phase = 'DEFEAT';
        this.setBanner('GENERATOR EXPLODED · FLAMES EXTINGUISHED', 8);
      }
    } else {
      soundEngine.playAbility();
      soundEngine.playSteamHiss();
      this.setBanner('GENERATOR OVERDRIVE! +25% FIRE RATE & FULL THAW (10s)', 4.0);
    }

    return { triggered: true, exploded };
  }

  public getEffectiveTowerStats(tower: PlacedTower): ComputedTowerStats {
    const def = getTowerById(tower.defId)!;
    const stats = computeTowerStats(def, tower.topLevel, tower.bottomLevel);

    // Apply selected weapon mode if available (e.g. Commando)
    if (stats.weaponModes && stats.weaponModes.length > 0) {
      const idx = Math.min(tower.selectedWeaponModeIndex, stats.weaponModes.length - 1);
      const mode = stats.weaponModes[idx];
      stats.damage = mode.damage;
      stats.fireRate = mode.fireRate;
      stats.range = mode.range;
      stats.splashRadius = mode.splashRadius ?? 0;
      stats.damageType = mode.damageType;
      stats.airTargeting = mode.airTargeting;
      stats.stealthDetection = mode.stealthDetection;
      stats.ignoreResistances = Boolean(mode.ignoreResistances);
      stats.burstCount = mode.burstCount ?? 1;
    }

    if (tower.activeBuffs.stealthDetectGranted) {
      stats.stealthDetection = true;
    }

    // Cliff High-Ground bonus (+15% range)
    const cliffMult = tower.terrainPlacedOn === 'Cliff' ? 1.15 : 1.0;

    // Blood Eclipse range penalty (-30% unless near a lit Ancient Lantern Pylon)
    let eclipseMult = 1.0;
    if (this.isBloodEclipse) {
      const litNear = this.lanternPylons.some(
        (p) => p.litTimer > 0 && Math.hypot(tower.x - p.x, tower.y - p.y) <= p.radius
      );
      if (!litNear) eclipseMult = 0.7;
    }

    // Arc Scientist Bio-Link cumulative kill buff
    let bioLinkDmgBonus = 0;
    let bioLinkRateBonus = 0;
    if (!stats.noFriendlyBuffs) {
      for (const arc of this.towers) {
        if (
          arc.defId === 'arc_scientist' &&
          arc.linkedTargetUid === tower.uid &&
          arc.rebuildTimer <= 0 &&
          arc.disabledLockTimer <= 0 &&
          arc.chillLevel < 100 &&
          !arc.permanentlyFrozen
        ) {
          const arcDef = getTowerById(arc.defId);
          if (!arcDef) continue;
          const arcStats = computeTowerStats(arcDef, arc.topLevel, arc.bottomLevel);
          const kills = arc.killLinkKills ?? 0;
          const dmgGain = Math.min(arcStats.bioLinkMaxDmgPct, kills * arcStats.bioLinkDmgPerKill);
          const rateGain = Math.min(arcStats.bioLinkMaxFireRatePct, kills * arcStats.bioLinkDmgPerKill * 0.65);
          bioLinkDmgBonus = Math.max(bioLinkDmgBonus, dmgGain);
          bioLinkRateBonus = Math.max(bioLinkRateBonus, rateGain);
        }
      }
    }

    // Buff multipliers (unless tower rejects friendly buffs like Jet Trooper)
    const rangeMult =
      (cliffMult + (stats.noFriendlyBuffs ? 0 : tower.activeBuffs.rangePct + (tower.activeBuffs.encoreTimer > 0 ? 0.15 : 0))) *
      eclipseMult;
    const dmgMult =
      1 +
      (stats.noFriendlyBuffs
        ? 0
        : tower.activeBuffs.damagePct + (tower.activeBuffs.rageTimer > 0 ? 0.5 : 0) + bioLinkDmgBonus);
    let rateMult = 1 + (stats.noFriendlyBuffs ? 0 : this.fireRateBuffBonus(tower) + bioLinkRateBonus);
    if (tower.barrageLockdownTimer && tower.barrageLockdownTimer > 0) {
      rateMult *= 2.0;
    }
    if (tower.goldOverclockTimer && tower.goldOverclockTimer > 0) {
      rateMult *= 1.4; // Golden Overclock +40% fire rate (self only)
    }
    if (tower.chillLevel >= 40) {
      rateMult *= 0.7; // Chilled -30% fire rate
    }
    if (tower.lowMoraleTimer > 0) {
      rateMult *= 0.75; // Low Morale -25% fire rate
    }
    if (tower.dreadCurseTimer && tower.dreadCurseTimer > 0) {
      rateMult *= 0.72; // Dread Curse -28% fire rate
    }
    if (
      this.hazardZones.some(
        (hz) => hz.kind === 'time_haste' && Math.hypot(tower.x - hz.x, tower.y - hz.y) <= hz.radius
      )
    ) {
      rateMult *= 1.35; // Paradox Time Haste field!
    }

    stats.range = Math.round(stats.range * rangeMult);
    stats.damage = Math.round(stats.damage * dmgMult);
    stats.fireRate = Number((stats.fireRate * rateMult).toFixed(2));

    if (stats.spawnSlots.length > 0) {
      let wardenCadenceMult = 1.0;
      if (!stats.noFriendlyBuffs) {
        const isPrisonOrPolice = ['prison_spawner', 'warden', 'tactical_ops_center', 'barracks'].includes(tower.defId);
        for (const w of this.towers) {
          if (w.rebuildTimer > 0 || w.disabledLockTimer > 0 || w.chillLevel >= 100 || w.permanentlyFrozen) continue;
          const wDef = getTowerById(w.defId);
          if (!wDef) continue;
          const wStats = computeTowerStats(wDef, w.topLevel, w.bottomLevel);
          if (!wStats.spawnerBuffAura) continue;
          const inGlobalWarden = w.defId === 'warden' && w.bottomLevel >= 5;
          if (inGlobalWarden || Math.hypot(tower.x - w.x, tower.y - w.y) <= wStats.range + 90) {
            const baseCad = wStats.spawnerBuffAura.cadenceMult ?? 1.0;
            const prisonMult = isPrisonOrPolice ? (wStats.spawnerBuffAura.prisonBonusMult ?? 1.0) : 1.0;
            const effCad = 1 + (baseCad - 1) * prisonMult;
            wardenCadenceMult = Math.max(wardenCadenceMult, effCad);
          }
        }
      }
      stats.spawnSlots = stats.spawnSlots.map((slotCfg) => {
        let spawnInterval = slotCfg.spawnInterval / wardenCadenceMult;
        if (tower.lowMoraleTimer > 0) spawnInterval *= 1.25;
        if (tower.engineerBoostTimer > 0) spawnInterval *= 0.25;
        return {
          ...slotCfg,
          spawnInterval: Number(Math.max(1.8, spawnInterval).toFixed(2)),
        };
      });
      stats.spawnsUnit = stats.spawnSlots[0];
    }

    return stats;
  }

  public getTowerSlotStates(tower: PlacedTower): {
    slot: string;
    unitName: string;
    remaining: number;
    interval: number;
    active: number;
    maxActive: number;
    isTrain?: boolean;
    countPerSpawn?: number;
  }[] {
    const stats = this.getEffectiveTowerStats(tower);
    return stats.spawnSlots.map((cfg) => {
      const slotKey = cfg.slot ?? 'primary';
      const active = this.units.filter(
        (u) =>
          u.ownerTowerUid === tower.uid &&
          (u.slotName ?? 'primary') === slotKey &&
          (!u.lifeTimer || u.lifeTimer <= 0)
      ).length;
      return {
        slot: slotKey,
        unitName: cfg.unitName,
        remaining: Math.max(0, tower.slotTimers?.[slotKey] ?? tower.spawnTimer ?? 0),
        interval: cfg.spawnInterval,
        active,
        maxActive: cfg.maxActiveUnits,
        isTrain: cfg.isTrain,
        countPerSpawn: cfg.countPerSpawn,
      };
    });
  }

  public triggerAbility(
    towerUid: string,
    abilityId: string,
    targetX?: number,
    targetY?: number
  ): boolean {
    const before = this.units.length;
    const ok = this.triggerAbilityInner(towerUid, abilityId, targetX, targetY);
    if (ok) {
      for (const u of this.units.slice(before)) u.deployed = true;
    }
    return ok;
  }

  private triggerAbilityInner(
    towerUid: string,
    abilityId: string,
    targetX?: number,
    targetY?: number
  ): boolean {
    const tower = this.towers.find((t) => t.uid === towerUid);
    if (!tower || tower.rebuildTimer > 0 || tower.disabledLockTimer > 0 || tower.chillLevel >= 100 || tower.permanentlyFrozen) {
      return false;
    }
    const stats = this.getEffectiveTowerStats(tower);
    const ability = stats.abilities.find((a) => a.id === abilityId);
    if (!ability) return false;
    const cd = tower.abilityCooldowns[abilityId] ?? 0;
    if (cd > 0) return false;
    const cost = ability.cashCost ?? 0;
    if (cost > 0 && this.cash < cost) {
      this.addFloatingText(tower.x, tower.y - 20, `NEED $${cost.toLocaleString()}`, '#F43F5E');
      soundEngine.playAlert();
      return false;
    }
    if (cost > 0) {
      this.cash -= cost;
    }

    this.executeAbility(tower, ability, targetX, targetY);
    tower.abilityCooldowns[abilityId] = ability.cooldown;
    return true;
  }

  public triggerAbilityByType(
    towerDefId: string,
    abilityId: string,
    targetX?: number,
    targetY?: number
  ): boolean {
    let triggered = false;
    for (const t of this.towers) {
      if (t.defId === towerDefId && t.rebuildTimer <= 0 && t.disabledLockTimer <= 0 && t.chillLevel < 100 && !t.permanentlyFrozen) {
        if (this.triggerAbility(t.uid, abilityId, targetX, targetY)) {
          triggered = true;
          break;
        }
      }
    }
    return triggered;
  }

  private executeAbility(
    source: PlacedTower,
    ability: AbilityDefinition,
    targetX?: number,
    targetY?: number
  ) {
    soundEngine.playAbility();
    const rad = ability.radius ?? 200;
    const fallback = this.pickGlobalPriorityEnemy();
    const tx = targetX ?? fallback?.x ?? ARENA_WIDTH * 0.5;
    const ty = targetY ?? fallback?.y ?? ARENA_HEIGHT * 0.5;

    switch (ability.effectType) {
      case 'rage_buff': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            t.activeBuffs.rageTimer = Math.max(t.activeBuffs.rageTimer, ability.duration);
          }
        }
        this.spawnRing(source.x, source.y, rad, '#EF4444');
        this.addFloatingText(source.x, source.y - 24, ability.name, '#F87171');
        break;
      }
      case 'gjug_overclock': {
        source.goldOverclockTimer = Math.max(source.goldOverclockTimer ?? 0, ability.duration || 6);
        this.spawnRing(source.x, source.y, 40, '#FACC15');
        this.addFloatingText(source.x, source.y - 24, 'GOLDEN OVERCLOCK!', '#FDE047');
        break;
      }
      case 'encore_buff': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            t.activeBuffs.encoreTimer = Math.max(t.activeBuffs.encoreTimer, ability.duration);
          }
        }
        this.spawnRing(source.x, source.y, rad, '#A855F7');
        this.addFloatingText(source.x, source.y - 24, 'ENCORE!', '#E879F9');
        break;
      }
      case 'call_to_arms': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            t.activeBuffs.ctaTimer = Math.max(t.activeBuffs.ctaTimer, ability.duration);
          }
        }
        this.spawnRing(source.x, source.y, rad, '#38BDF8');
        this.addFloatingText(source.x, source.y - 24, 'CALL TO ARMS', '#38BDF8');
        break;
      }
      case 'uber_shield': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            const tDef = getTowerById(t.defId);
            t.activeBuffs.uberTimer = Math.max(t.activeBuffs.uberTimer, ability.duration);
            t.stunTimer = 0;
            t.burnTimer = 0;
            if (!tDef?.baseStats.noHeal) {
              t.hp = Math.min(t.maxHp, t.hp + Math.round(t.maxHp * 0.4));
            }
          }
        }
        this.spawnRing(source.x, source.y, rad, '#34D399');
        this.addFloatingText(source.x, source.y - 24, 'UBER SHIELD', '#34D399');
        break;
      }
      case 'hotdog_heal': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            const tDef = getTowerById(t.defId);
            t.stunTimer = 0;
            if (!tDef?.baseStats.noHeal) {
              t.hp = Math.min(t.maxHp, t.hp + ability.power);
              this.addFloatingText(t.x, t.y - 16, `+${ability.power} HP`, '#10B981');
            }
          }
        }
        this.spawnRing(source.x, source.y, rad, '#F59E0B');
        break;
      }
      case 'cloak': {
        const srcStats = this.getEffectiveTowerStats(source);
        source.isCloakedTimer = ability.duration;
        if (srcStats.cloakTargets === 'submarine') {
          let subCount = 0;
          for (const u of this.units) {
            if (u.unitRole === 'submarine' || u.isSubmerged) {
              u.isCloakedTimer = Math.max(u.isCloakedTimer ?? 0, ability.duration);
              this.spawnRing(u.x, u.y, 40, '#22D3EE');
              subCount += 1;
            }
          }
          this.spawnRing(source.x, source.y, 56, '#22D3EE');
          this.addFloatingText(source.x, source.y - 22, `DEEP SILENCE (${subCount} SUBS)`, '#67E8F9');
        } else {
          this.spawnRing(source.x, source.y, 48, '#818CF8');
          this.addFloatingText(source.x, source.y - 20, 'CLOAKED', '#A5B4FC');
        }
        break;
      }
      case 'overcharge': {
        if (ability.power >= 500) {
          this.cash += ability.power;
          source.cashGenerated += ability.power;
          this.addFloatingText(source.x, source.y - 20, `+$${ability.power}`, '#FACC15');
          soundEngine.playCash();
        }
        if (ability.duration > 0) {
          source.activeBuffs.ctaTimer = Math.max(source.activeBuffs.ctaTimer, ability.duration);
        }
        this.spawnRing(source.x, source.y, 65, '#FACC15');
        break;
      }
      case 'taunt_pulse': {
        const tauntRadius = 260;
        let taunted = 0;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - source.x, e.y - source.y);
          if (d > tauntRadius) continue;
          // Bosses and ranged enemies (attack range above melee) are drawn to the Scarecrow.
          if (!e.traits.includes('Boss') && e.attackRange <= 100) continue;
          e.tauntTowerUid = source.uid;
          e.tauntTimer = ability.duration;
          taunted += 1;
        }
        this.spawnRing(source.x, source.y, tauntRadius, '#F59E0B');
        this.addFloatingText(source.x, source.y - 22, `TAUNTED ${taunted}`, '#F59E0B');
        break;
      }
      case 'crow_murder': {
        const crowRadius = 220;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - source.x, e.y - source.y) > crowRadius) continue;
          e.revealedTimer = Math.max(e.revealedTimer, ability.duration);
        }
        this.spawnRing(source.x, source.y, crowRadius, '#A3A3A3');
        this.addFloatingText(source.x, source.y - 22, 'CROWS STRIP STEALTH', '#D4D4D4');
        break;
      }
      case 'spotter_reveal': {
        for (const e of this.enemies) {
          e.revealedTimer = Math.max(e.revealedTimer, ability.duration);
        }
        this.spawnRing(source.x, source.y, 280, '#22D3EE');
        this.addFloatingText(source.x, source.y - 22, 'STEALTH REVEALED', '#22D3EE');
        break;
      }
      case 'spawn_surge': {
        const stats = this.getEffectiveTowerStats(source);
        if (stats.spawnsUnit) {
          if (stats.spawnsUnit.isTrain) {
            soundEngine.playTrenchWhistle();
          }
          this.spawnAlliedUnit(source, stats.spawnsUnit);
          this.addFloatingText(
            source.x,
            source.y - 20,
            stats.spawnsUnit.isTrain ? 'EXPRESS DISPATCHED!' : 'UNIT DEPLOYED',
            '#38BDF8'
          );
        }
        break;
      }
      case 'slam_stun':
      case 'freeze_nova':
      case 'toxic_blast': {
        const cx = source.x;
        const cy = source.y;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - cx, e.y - cy) <= rad) {
            this.damageEnemy(
              e,
              ability.power,
              ability.effectType === 'freeze_nova' ? 'Ice' : ability.effectType === 'toxic_blast' ? 'Fire' : 'Melee',
              true,
              source
            );
            if (ability.effectType === 'freeze_nova' && !e.traits.includes('FreezeImmune')) {
              e.freezeTimer = Math.max(e.freezeTimer, ability.duration);
            } else if (ability.effectType === 'slam_stun' && !e.traits.includes('StunImmune')) {
              e.stunTimer = Math.max(e.stunTimer, ability.duration);
            } else if (ability.effectType === 'toxic_blast') {
              e.poisonDps = Math.max(e.poisonDps, 240);
              e.poisonTimer = 6;
              e.resistanceStripPct = Math.min(0.75, e.resistanceStripPct + 0.35);
            }
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'explosion',
          x: cx,
          y: cy,
          radius: rad,
          color: ability.effectType === 'freeze_nova' ? '#38BDF8' : ability.effectType === 'toxic_blast' ? '#84CC16' : '#F59E0B',
          life: 0.45,
          maxLife: 0.45,
        });
        this.effects.push({
          uid: nextUid('fx'),
          type: 'shockwave',
          x: cx,
          y: cy,
          radius: rad,
          color: ability.effectType === 'freeze_nova' ? '#38BDF8' : '#F59E0B',
          life: 0.42,
          maxLife: 0.42,
        });
        soundEngine.playExplosion();
        break;
      }
      case 'airstrike':
      case 'barrage':
      case 'bfg_blast':
      case 'void_rift': {
        // Target strongest or furthest enemy
        const target = this.pickGlobalPriorityEnemy();
        const tx = target ? target.x : ARENA_WIDTH * 0.5;
        const ty = target ? target.y : ARENA_HEIGHT * 0.5;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - tx, e.y - ty) <= rad) {
            this.damageEnemy(e, ability.power, 'Golden', true, source);
          }
        }
        if (ability.effectType === 'bfg_blast' || ability.effectType === 'void_rift') {
          this.effects.push({
            uid: nextUid('fx'),
            type: 'beam',
            x: source.x,
            y: source.y,
            x2: tx,
            y2: ty,
            radius: 10,
            color: ability.effectType === 'void_rift' ? '#C084FC' : '#FACC15',
            life: 0.4,
            maxLife: 0.4,
          });
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'explosion',
          x: tx,
          y: ty,
          radius: rad,
          color: ability.effectType === 'void_rift' ? '#A855F7' : '#F97316',
          life: 0.55,
          maxLife: 0.55,
        });
        soundEngine.playExplosion();
        break;
      }
      case 'troll_chaos': {
        const roll = Math.random();
        if (roll < 0.34) {
          this.cash += 1500;
          this.addFloatingText(source.x, source.y - 24, 'STONKS +$1500', '#FACC15');
        } else if (roll < 0.67) {
          for (const t of this.towers) {
            const tDef = getTowerById(t.defId);
            if (!tDef?.baseStats.noHeal) t.hp = t.maxHp;
          }
          this.addFloatingText(source.x, source.y - 24, 'FULL TEAM HEAL!', '#10B981');
        } else {
          for (const e of this.enemies) {
            if (Math.hypot(e.x - source.x, e.y - source.y) <= rad) {
              this.damageEnemy(e, ability.power, 'Golden', true, source);
            }
          }
          this.addFloatingText(source.x, source.y - 24, 'MEME BLAST!', '#EC4899');
        }
        this.spawnRing(source.x, source.y, rad, '#EC4899');
        break;
      }
      case 'boiler_overpressure': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            const tDef = getTowerById(t.defId);
            if (!t.permanentlyFrozen) t.chillLevel = 0;
            if (!tDef?.baseStats.noHeal) {
              t.hp = Math.min(t.maxHp, t.hp + Math.round(t.maxHp * 0.35));
            }
            t.shield = Math.max(t.shield, t.maxShield || 400);
            t.activeBuffs.encoreTimer = Math.max(t.activeBuffs.encoreTimer, ability.duration);
          }
        }
        this.spawnRing(source.x, source.y, rad, '#F59E0B');
        this.addFloatingText(source.x, source.y - 24, 'BOILER OVERPRESSURE', '#FBBF24');
        soundEngine.playSteamHiss();
        break;
      }
      case 'furnace_broadside': {
        const target = this.pickGlobalPriorityEnemy();
        const tx = target ? target.x : source.x;
        const ty = target ? target.y : source.y;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - tx, e.y - ty) <= rad) {
            this.damageEnemy(e, ability.power, 'Fire', true, source);
            e.burnDps = Math.max(e.burnDps, 450);
            e.burnTimer = Math.max(e.burnTimer, 5);
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'explosion',
          x: tx,
          y: ty,
          radius: rad,
          color: '#F97316',
          life: 0.6,
          maxLife: 0.6,
        });
        this.effects.push({
          uid: nextUid('fx'),
          type: 'shockwave',
          x: tx,
          y: ty,
          radius: rad,
          color: '#FACC15',
          life: 0.5,
          maxLife: 0.5,
        });
        soundEngine.playExplosion();
        break;
      }
      case 'emergency_shift': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            t.activeBuffs.ctaTimer = Math.max(t.activeBuffs.ctaTimer, ability.duration);
            t.lowMoraleTimer = 0;
            t.spawnTimer = Math.min(t.spawnTimer, 0.5);
          }
        }
        this.spawnRing(source.x, source.y, rad, '#38BDF8');
        this.addFloatingText(source.x, source.y - 24, 'EMERGENCY SHIFT!', '#38BDF8');
        soundEngine.playTrenchWhistle();
        break;
      }
      case 'assign_chief_engineer': {
        source.engineerBoostTimer = ability.duration;
        source.spawnTimer = Math.min(source.spawnTimer, 0.4);
        this.spawnRing(source.x, source.y, 120, '#F59E0B');
        this.addFloatingText(source.x, source.y - 26, 'CHIEF ENGINEER: 4X SURGE!', '#FBBF24');
        soundEngine.playHammerStrike();
        break;
      }
      case 'signal_flare': {
        for (const e of this.enemies) {
          if (Math.hypot(e.x - source.x, e.y - source.y) <= rad || rad >= 380) {
            e.revealedTimer = Math.max(e.revealedTimer, ability.duration);
          }
        }
        this.spawnRing(source.x, source.y, rad, '#FB923C');
        this.addFloatingText(source.x, source.y - 24, 'SIGNAL FLARE!', '#FDBA74');
        break;
      }
      case 'eng_overclock': {
        // Overclock Turrets: every sentry this Engineer owns fires 50% faster for the duration.
        let boosted = 0;
        for (const u of this.units) {
          if (u.ownerTowerUid === source.uid && u.stationary) {
            u.overclockTimer = ability.duration || 8;
            boosted += 1;
          }
        }
        this.addFloatingText(source.x, source.y - 24, `OVERCLOCK x${boosted}`, '#F97316');
        break;
      }
      case 'hangar_set_patrol': {
        source.planePatrolArea = { x: tx, y: ty };
        this.spawnRing(tx, ty, 92, '#22D3EE');
        this.addFloatingText(tx, ty - 20, 'PLANE PATROL AREA SET', '#22D3EE');
        break;
      }
      case 'hangar_clear_patrol': {
        source.planePatrolArea = null;
        this.addFloatingText(source.x, source.y - 20, 'PATROL CLEARED', '#94A3B8');
        break;
      }
      case 'hangar_frogleg': {
        // Frogleg: chemical/thermite strike. Lowers enemy resistances 35% and burns while it lingers.
        this.hazardZones.push({
          uid: nextUid('hz'),
          kind: 'debuff_zone',
          x: tx,
          y: ty,
          radius: rad,
          life: ability.duration || 8,
          maxLife: ability.duration || 8,
          damagePerSec: ability.power || 260,
          slowPct: 0,
          resistanceStripPct: 0.35,
          ownerTowerUid: source.uid,
        });
        this.spawnRing(tx, ty, rad, '#84CC16');
        this.addFloatingText(tx, ty - 22, 'FROGLEG STRIKE', '#84CC16');
        break;
      }
      case 'hangar_deploy_rail': {
        this.deployDropPod(source, tx, ty, 0, rad, 3, 'Rail Trooper');
        this.addFloatingText(tx, ty - 24, 'RAIL TROOPERS DEPLOYED', '#60A5FA');
        break;
      }
      case 'hangar_orbital_gunship': {
        // Sky flagship at altitude 13. While it lives, every friendly air unit gets +25% fire rate, +20% damage, +15% range.
        const gunshipUid = nextUid('unit');
        this.units.push({
          uid: gunshipUid,
          ownerTowerUid: source.uid,
          name: 'GDA Orbital Gunship',
          x: source.x,
          y: source.y,
          hp: 38000,
          maxHp: 38000,
          speed: 120,
          damage: ability.power || 900,
          fireRate: 4.2,
          fireCooldown: 0,
          range: 260,
          splashRadius: 60,
          damageType: 'Golden',
          stealthDetection: true,
          airTargeting: true,
          ignoreResistances: true,
          stunDuration: 0,
          isFlying: true,
          unitLayer: 'air',
          flightAltitude: 13.0,
          unitRole: 'gunship',
          patrolAngle: 0,
          lifeTimer: ability.duration || 45,
          lastShotTime: -10,
          pathIndex: 0,
          waypointIndex: 0,
          color: '#F59E0B',
          size: 28,
          angle: 0,
        });
        this.orbitalGunshipUid = gunshipUid;
        this.spawnRing(source.x, source.y, 120, '#F59E0B');
        this.addFloatingText(source.x, source.y - 26, 'ORBITAL GUNSHIP ON STATION', '#F59E0B');
        break;
      }
      case 'hangar_circle_patrol': {
        source.patrolTargetX = tx;
        source.patrolTargetY = ty;
        source.patrolTargetTimer = ability.duration || 25;
        this.hazardZones = this.hazardZones.filter(
          (hz) => !(hz.ownerTowerUid === source.uid && hz.kind === 'patrol_circle')
        );
        this.hazardZones.push({
          uid: nextUid('hz'),
          kind: 'patrol_circle',
          x: tx,
          y: ty,
          radius: rad,
          life: ability.duration || 25,
          maxLife: ability.duration || 25,
          damagePerSec: 0,
          slowPct: 0,
          resistanceStripPct: 0,
          ownerTowerUid: source.uid,
        });
        for (const u of this.units) {
          if (u.ownerTowerUid === source.uid && u.isFlying && !u.isDropship && u.unitRole !== 'repair_drone') {
            u.patrolTargetX = tx;
            u.patrolTargetY = ty;
          }
        }
        this.spawnRing(tx, ty, rad, '#22D3EE');
        this.addFloatingText(tx, ty - 20, 'AIR PATROL LOCKED', '#22D3EE');
        break;
      }
      case 'hangar_debuff_zone': {
        this.hazardZones.push({
          uid: nextUid('hz'),
          kind: 'debuff_zone',
          x: tx,
          y: ty,
          radius: rad,
          life: ability.duration || 18,
          maxLife: ability.duration || 18,
          damagePerSec: ability.power || 240,
          slowPct: 0.35,
          resistanceStripPct: 0.35,
          ownerTowerUid: source.uid,
        });
        this.effects.push({
          uid: nextUid('fx'),
          type: 'explosion',
          x: tx,
          y: ty,
          radius: rad,
          color: '#A855F7',
          life: 0.45,
          maxLife: 0.45,
        });
        this.spawnRing(tx, ty, rad, '#22C55E');
        this.addFloatingText(tx, ty - 22, 'CORROSION / EMP ZONE!', '#C084FC');
        soundEngine.playExplosion();
        break;
      }
      case 'hangar_deploy_vtol': {
        this.units.push({
          uid: nextUid('unit'),
          ownerTowerUid: source.uid,
          name: 'Heavy Tactical VTOL',
          x: source.x,
          y: source.y,
          hp: 26000,
          maxHp: 26000,
          speed: 175,
          damage: ability.power || 1650,
          fireRate: 6.5,
          fireCooldown: 0,
          range: 270,
          splashRadius: 68,
          damageType: 'Golden',
          stealthDetection: true,
          airTargeting: true,
          ignoreResistances: true,
          stunDuration: 0,
          isFlying: true,
          unitLayer: 'air',
          flightAltitude: 9.0,
          unitRole: 'vtol',
          patrolTargetX: tx,
          patrolTargetY: ty,
          patrolAngle: 0,
          huntBoss: Boolean(source.vtolHuntBoss),
          lifeTimer: ability.duration || 30,
          lastShotTime: -10,
          pathIndex: 0,
          waypointIndex: 0,
          color: '#FACC15',
          size: 24,
          angle: Math.atan2(ty - source.y, tx - source.x),
        });
        this.spawnRing(tx, ty, 60, '#FACC15');
        this.addFloatingText(tx, ty - 22, 'HEAVY VTOL INBOUND!', '#FACC15');
        break;
      }
      case 'hangar_drop_pod': {
        this.deployDropPod(source, tx, ty, ability.power || 1600, rad, 3, 'Rail Guardian');
        this.addFloatingText(tx, ty - 24, 'ORBITAL POD IMPACT!', '#38BDF8');
        break;
      }
      case 'hangar_dropship_platoon': {
        const trackPt = this.findClosestTrackPoint(tx, ty);
        this.units.push({
          uid: nextUid('unit'),
          ownerTowerUid: source.uid,
          name: 'GDA Assault Dropship',
          x: source.x,
          y: source.y,
          hp: 28000,
          maxHp: 28000,
          speed: 145,
          damage: ability.power || 750,
          fireRate: 7.5,
          fireCooldown: 0,
          range: 250,
          splashRadius: 52,
          damageType: 'Laser',
          stealthDetection: true,
          airTargeting: true,
          ignoreResistances: true,
          stunDuration: 0,
          isFlying: true,
          unitLayer: 'air',
          flightAltitude: 8.5,
          isDropship: true,
          unitRole: 'dropship',
          hoverX: trackPt.x,
          hoverY: trackPt.y,
          hoverTimer: ability.duration || 6,
          isHovering: false,
          hasUnloaded: false,
          dropshipPayload: [
            {
              unitName: 'Rail Guardian',
              count: 4,
              hp: 6500,
              speed: 50,
              damage: 520,
              fireRate: 2.5,
              range: 205,
              splashRadius: 30,
              damageType: 'Laser',
              stealthDetection: true,
              airTargeting: true,
              ignoreResistances: true,
              color: '#38BDF8',
              size: 18,
            },
            {
              unitName: 'Riot Shield Trooper',
              count: 2,
              hp: 15000,
              speed: 44,
              damage: 240,
              fireRate: 2.0,
              range: 140,
              damageType: 'Melee',
              stealthDetection: true,
              airTargeting: false,
              immuneToStun: true,
              color: '#60A5FA',
              size: 18,
            },
          ],
          lastShotTime: -10,
          pathIndex: trackPt.pathIndex,
          waypointIndex: trackPt.waypointIndex,
          color: '#38BDF8',
          size: 25,
          angle: Math.atan2(trackPt.y - source.y, trackPt.x - source.x),
        });
        this.spawnRing(trackPt.x, trackPt.y, 70, '#38BDF8');
        this.addFloatingText(trackPt.x, trackPt.y - 24, 'DROPSHIP PLATOON INBOUND!', '#38BDF8');
        break;
      }
      case 'hangar_dropship_ironclad': {
        const trackPt = this.findClosestTrackPoint(tx, ty);
        this.units.push({
          uid: nextUid('unit'),
          ownerTowerUid: source.uid,
          name: 'Heavy Cargo Dropship',
          x: source.x,
          y: source.y,
          hp: 42000,
          maxHp: 42000,
          speed: 140,
          damage: 1400,
          fireRate: 7.0,
          fireCooldown: 0,
          range: 260,
          splashRadius: 60,
          damageType: 'Golden',
          stealthDetection: true,
          airTargeting: true,
          ignoreResistances: true,
          stunDuration: 0,
          isFlying: true,
          unitLayer: 'air',
          flightAltitude: 8.8,
          isDropship: true,
          unitRole: 'dropship',
          hoverX: trackPt.x,
          hoverY: trackPt.y,
          hoverTimer: ability.duration || 5,
          isHovering: false,
          hasUnloaded: false,
          dropshipPayload: [
            {
              unitName: 'Ironclad MK III Heavy Mech',
              count: 1,
              hp: 72000,
              speed: 40,
              damage: ability.power || 2800,
              fireRate: 3.4,
              range: 260,
              splashRadius: 78,
              damageType: 'Golden',
              stealthDetection: true,
              airTargeting: true,
              ignoreResistances: true,
              stunDuration: 1.0,
              isMech: true,
              immuneToStun: true,
              color: '#FACC15',
              size: 28,
            },
          ],
          lastShotTime: -10,
          pathIndex: trackPt.pathIndex,
          waypointIndex: trackPt.waypointIndex,
          color: '#FACC15',
          size: 28,
          angle: Math.atan2(trackPt.y - source.y, trackPt.x - source.x),
        });
        this.spawnRing(trackPt.x, trackPt.y, 85, '#FACC15');
        this.addFloatingText(trackPt.x, trackPt.y - 26, 'AIRLIFTING IRONCLAD MK III!', '#FACC15');
        break;
      }
      case 'purge_canister': {
        const cx = tx;
        const cy = ty;
        for (const t of this.towers) {
          if (Math.hypot(t.x - cx, t.y - cy) <= rad) {
            const tDef = getTowerById(t.defId);
            t.radiationTimer = 0;
            t.burnTimer = 0;
            t.stunTimer = 0;
            t.dreadCurseTimer = 0;
            if (!tDef?.baseStats.noHeal) {
              t.hp = Math.min(t.maxHp, t.hp + Math.round(t.maxHp * 0.45));
            }
          }
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - cx, e.y - cy) <= rad + e.radius) {
            this.damageEnemy(e, ability.power, 'Fire', true, source);
            e.antiHealTimer = Math.max(e.antiHealTimer ?? 0, 8.0);
            e.poisonDps = Math.max(e.poisonDps, 280);
            e.poisonTimer = Math.max(e.poisonTimer, 6.0);
          }
        }
        this.spawnRing(cx, cy, rad, '#84CC16');
        this.addFloatingText(cx, cy - 22, 'PURGE CANISTER!', '#BEF264');
        soundEngine.playExplosion();
        break;
      }
      case 'barrage_lockdown': {
        source.barrageLockdownTimer = ability.duration || 12;
        this.spawnRing(source.x, source.y, 75, '#F59E0B');
        this.addFloatingText(source.x, source.y - 24, 'BARRAGE LOCKDOWN (2X RATE)', '#FBBF24');
        soundEngine.playAbility();
        break;
      }
      case 'raise_fallen': {
        const spent = Math.min(source.souls ?? 0, 24);
        source.souls = Math.max(0, (source.souls ?? 0) - spent);
        const count = Math.max(2, 2 + Math.floor(spent / 5));
        const pIdx = 0;
        const path = this.map.paths[pIdx];
        const exitPt = path[path.length - 1];
        for (let k = 0; k < count; k++) {
          this.units.push({
            uid: nextUid('unit'),
            ownerTowerUid: source.uid,
            name: source.bottomLevel >= 5 ? 'Dread Lich Colossus' : 'Wraith Paladin',
            x: exitPt.x + (k - count / 2) * 10,
            y: exitPt.y,
            hp: source.bottomLevel >= 5 ? 6200 : 2200,
            maxHp: source.bottomLevel >= 5 ? 6200 : 2200,
            speed: 58,
            damage: source.bottomLevel >= 5 ? 420 : 185,
            fireRate: 2.5,
            fireCooldown: 0,
            range: 175,
            splashRadius: 48,
            damageType: source.bottomLevel >= 5 ? 'Golden' : 'Laser',
            stealthDetection: true,
            airTargeting: true,
            ignoreResistances: true,
            stunDuration: 0.5,
            isFlying: false,
            isSpectralUnit: true,
            lastShotTime: -10,
            pathIndex: pIdx,
            waypointIndex: path.length - 2,
            color: '#E879F9',
            size: source.bottomLevel >= 5 ? 16 : 14,
            angle: Math.PI,
          });
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'soul_nova',
          x: source.x,
          y: source.y,
          radius: 170,
          color: '#A855F7',
          life: 0.55,
          maxLife: 0.55,
        });
        this.addFloatingText(source.x, source.y - 24, `RAISED ${count} SPECTERS!`, '#E879F9');
        break;
      }
      case 'solar_flare_shell': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad || rad >= 320) {
            if (!t.permanentlyFrozen) {
              t.chillLevel = 0;
              t.isWarm = true;
            }
            t.lowMoraleTimer = 0;
            t.steamExtinguishTimer = 0;
          }
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - source.x, e.y - source.y) <= rad || rad >= 320) {
            e.revealedTimer = Math.max(e.revealedTimer, 10);
            e.burnDps = Math.max(e.burnDps, 260);
            e.burnTimer = Math.max(e.burnTimer, 6);
            e.resistanceStripPct = Math.max(e.resistanceStripPct, 0.35);
            this.damageEnemy(e, ability.power * 0.45, 'Fire', true, source);
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'solar_flare',
          x: source.x,
          y: source.y,
          radius: rad,
          color: '#FDE047',
          life: 0.75,
          maxLife: 0.75,
        });
        this.addFloatingText(source.x, source.y - 26, 'SOLAR FLARE SHELL!', '#FDE047');
        soundEngine.playExplosion();
        break;
      }
      case 'temporal_rewind': {
        for (const t of this.towers) {
          if (t.rebuildTimer <= 0 && Math.hypot(t.x - tx, t.y - ty) <= rad) {
            const tDef = getTowerById(t.defId);
            if (!tDef?.baseStats.noHeal) {
              const pastHp = t.hpHistory && t.hpHistory.length > 0 ? t.hpHistory[0] : t.maxHp;
              const restored = Math.max(t.hp, pastHp);
              if (restored > t.hp) {
                t.hp = Math.min(t.maxHp, restored);
                this.addFloatingText(t.x, t.y - 16, 'HP REWOUND!', '#22D3EE');
              }
            }
            t.stunTimer = 0;
            t.timeBubbleTimer = 0;
            t.radiationTimer = 0;
          }
        }
        for (const e of this.enemies) {
          if (!e.traits.includes('Boss') && Math.hypot(e.x - tx, e.y - ty) <= rad + e.radius) {
            const snap = e.rewindHistory && e.rewindHistory.length > 0 ? e.rewindHistory[0] : null;
            if (snap) {
              e.x = snap.x;
              e.y = snap.y;
              e.waypointIndex = snap.waypointIndex;
              e.distanceTraveled = snap.distanceTraveled;
            }
            e.slowPct = Math.max(e.slowPct, 0.45);
            e.slowTimer = Math.max(e.slowTimer, 3.0);
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'temporal_rewind',
          x: tx,
          y: ty,
          radius: rad,
          color: '#22D3EE',
          life: 0.75,
          maxLife: 0.75,
        });
        this.addFloatingText(tx, ty - 24, 'TEMPORAL REWIND!', '#FACC15');
        soundEngine.playAbility();
        break;
      }
      case 'drone_swarm': {
        const swarmCount = Math.max(1, ability.power || 24);
        const enemiesCopy = [...this.enemies];
        for (let k = 0; k < swarmCount; k++) {
          const fanAngle = (k / swarmCount) * Math.PI * 2;
          const assignedTarget = enemiesCopy.length > 0 ? enemiesCopy[k % enemiesCopy.length] : undefined;
          this.units.push({
            uid: nextUid('drone'),
            ownerTowerUid: source.uid,
            slotName: 'drone_swarm',
            name: 'Kamikaze Interceptor Drone',
            x: source.x + Math.cos(fanAngle) * 16,
            y: source.y + Math.sin(fanAngle) * 16,
            hp: 450,
            maxHp: 450,
            speed: 230,
            damage: source.topLevel >= 5 ? 950 : 520,
            fireRate: 0,
            fireCooldown: 0,
            range: 28,
            splashRadius: 56,
            damageType: 'Explosive',
            stealthDetection: true,
            airTargeting: true,
            ignoreResistances: true,
            stunDuration: 0.35,
            isFlying: true,
            unitLayer: 'air',
            flightAltitude: 6.5,
            isKamikazeDrone: true,
            targetEnemyUid: assignedTarget?.uid,
            lifeTimer: 16,
            lastShotTime: -10,
            pathIndex: 0,
            waypointIndex: 0,
            color: '#F59E0B',
            size: 11,
            angle: fanAngle,
          });
        }
        this.spawnRing(source.x, source.y, 130, '#F59E0B');
        this.addFloatingText(source.x, source.y - 26, `SWARM DEPLOYED (${swarmCount})!`, '#F59E0B');
        break;
      }
      case 'warship_barrage': {
        const totalShells = Math.max(1, ability.power || 22);
        const dur = ability.duration || 6.0;
        this.pendingBarrages.push({
          ownerTowerUid: source.uid,
          x: tx,
          y: ty,
          radius: rad || 180,
          shellsLeft: totalShells,
          timer: 0,
          interval: dur / totalShells,
          damage: source.bottomLevel >= 5 ? 3600 : 2400,
        });
        this.spawnRing(tx, ty, rad || 180, '#F59E0B');
        this.addFloatingText(tx, ty - 28, 'WARSHIP BARRAGE INBOUND!', '#F59E0B');
        soundEngine.playBossTelegraphWarning();
        break;
      }
      case 'prison_break': {
        const stats = this.getEffectiveTowerStats(source);
        const slots = stats.spawnSlots.length > 0 ? stats.spawnSlots : stats.spawnsUnit ? [stats.spawnsUnit] : [];
        let spawned = 0;
        for (const s of slots) {
          this.spawnAlliedUnit(source, s);
          spawned++;
        }
        if (slots.length > 0) {
          this.spawnAlliedUnit(source, slots[slots.length - 1]);
          spawned++;
        }
        source.activeBuffs.ctaTimer = Math.max(source.activeBuffs.ctaTimer, ability.duration || 10);
        this.spawnRing(source.x, source.y, rad || 180, '#F59E0B');
        this.addFloatingText(source.x, source.y - 26, `PRISON BREAK! (${spawned} SQUADS)`, '#F97316');
        soundEngine.playAlert();
        break;
      }
      case 'shd_hive_surge': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            const tDef = getTowerById(t.defId);
            t.stunTimer = 0;
            t.burnTimer = 0;
            t.radiationTimer = 0;
            t.shield = Math.max(t.shield, 900);
            if (!tDef?.baseStats.noHeal) {
              t.hp = Math.min(t.maxHp, t.hp + ability.power);
            }
          }
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - source.x, e.y - source.y) <= rad) {
            this.damageEnemy(e, ability.power * 0.75, 'Laser', true, source);
            e.resistanceStripPct = Math.max(e.resistanceStripPct, 0.4);
          }
        }
        this.spawnRing(source.x, source.y, rad, '#22C55E');
        this.addFloatingText(source.x, source.y - 24, 'SHD HIVE SURGE!', '#4ADE80');
        break;
      }
      case 'broadside_damned': {
        const totalShells = 14;
        this.pendingBarrages.push({
          ownerTowerUid: source.uid,
          x: tx,
          y: ty,
          radius: rad || 200,
          shellsLeft: totalShells,
          timer: 0,
          interval: 0.25,
          damage: ability.power || 2200,
        });
        this.effects.push({
          uid: nextUid('fx'),
          type: 'broadside',
          x: tx,
          y: ty,
          radius: rad || 200,
          color: '#2DD4BF',
          life: 0.75,
          maxLife: 0.75,
        });
        this.addFloatingText(tx, ty - 28, 'BROADSIDE OF THE DAMNED!', '#2DD4BF');
        soundEngine.playExplosion();
        break;
      }
      case 'all_hands_deck': {
        const stats = this.getEffectiveTowerStats(source);
        const ghostSlot = stats.spawnSlots[stats.spawnSlots.length - 1] ?? stats.spawnsUnit;
        if (ghostSlot) {
          for (let k = 0; k < 2; k++) {
            this.spawnAlliedUnit(source, ghostSlot);
          }
        }
        source.activeBuffs.ctaTimer = Math.max(source.activeBuffs.ctaTimer, ability.duration || 12);
        this.spawnRing(source.x, source.y, 140, '#2DD4BF');
        this.addFloatingText(source.x, source.y - 26, 'ALL HANDS ON DECK!', '#5EEAD4');
        break;
      }
      case 'apex_nuke': {
        for (const e of this.enemies) {
          if (Math.hypot(e.x - tx, e.y - ty) <= rad + e.radius) {
            this.damageEnemy(e, ability.power || 9500, 'Golden', true, source);
            e.poisonDps = Math.max(e.poisonDps, 420);
            e.poisonTimer = Math.max(e.poisonTimer, 8.0);
            e.resistanceStripPct = Math.max(e.resistanceStripPct, 0.5);
          }
        }
        this.hazardZones.push({
          uid: nextUid('hz'),
          kind: 'debuff_zone',
          x: tx,
          y: ty,
          radius: rad || 175,
          life: ability.duration || 10,
          maxLife: ability.duration || 10,
          damagePerSec: 360,
          slowPct: 0.35,
          resistanceStripPct: 0.45,
          ownerTowerUid: source.uid,
        });
        this.effects.push({
          uid: nextUid('fx'),
          type: 'nuclear_blast',
          x: tx,
          y: ty,
          radius: rad || 175,
          color: '#84CC16',
          life: 1.0,
          maxLife: 1.0,
        });
        this.addFloatingText(tx, ty - 28, 'APEX TACTICAL NUKE!', '#A3E635');
        soundEngine.playExplosion();
        break;
      }
      case 'mirror_prisms': {
        source.activeBuffs.ctaTimer = Math.max(source.activeBuffs.ctaTimer, ability.duration || 8);
        const topTargets = [...this.enemies].sort((a, b) => b.hp - a.hp).slice(0, 5);
        for (const target of topTargets) {
          this.damageEnemy(target, ability.power || 2800, 'Golden', true, source);
          this.effects.push({
            uid: nextUid('fx'),
            type: 'prism_beam',
            x: source.x,
            y: source.y,
            x2: target.x,
            y2: target.y,
            radius: 12,
            color: '#22D3EE',
            life: 0.45,
            maxLife: 0.45,
          });
        }
        this.spawnRing(source.x, source.y, 160, '#22D3EE');
        this.addFloatingText(source.x, source.y - 26, 'PRISM REFRACTION MATRIX!', '#22D3EE');
        soundEngine.playLaser();
        break;
      }
      case 'valkyrie_overdrive': {
        source.activeBuffs.ctaTimer = Math.max(source.activeBuffs.ctaTimer, ability.duration || 10);
        source.activeBuffs.rageTimer = Math.max(source.activeBuffs.rageTimer, ability.duration || 10);
        const targets = [...this.enemies].sort((a, b) => b.hp - a.hp).slice(0, 6);
        for (const e of targets) {
          this.damageEnemy(e, ability.power || 3400, 'Golden', true, source);
          this.effects.push({
            uid: nextUid('fx'),
            type: 'explosion',
            x: e.x,
            y: e.y,
            radius: 75,
            color: '#F59E0B',
            life: 0.4,
            maxLife: 0.4,
          });
        }
        this.spawnRing(source.x, source.y, 180, '#FACC15');
        this.addFloatingText(source.x, source.y - 26, 'VALKYRIE OVERDRIVE!', '#FACC15');
        soundEngine.playExplosion();
        break;
      }
      case 'aegis_orbital_lance': {
        const target = this.pickGlobalPriorityEnemy();
        const lx = targetX ?? target?.x ?? tx;
        const ly = targetY ?? target?.y ?? ty;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - lx, e.y - ly) <= (rad || 115) + e.radius) {
            this.damageEnemy(e, ability.power || 14000, 'Golden', true, source);
            e.resistanceStripPct = Math.max(e.resistanceStripPct, 0.55);
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'rail_lance',
          x: source.x,
          y: source.y,
          x2: lx,
          y2: ly,
          radius: 16,
          color: '#38BDF8',
          life: 0.55,
          maxLife: 0.55,
        });
        this.effects.push({
          uid: nextUid('fx'),
          type: 'shockwave',
          x: lx,
          y: ly,
          radius: rad || 115,
          color: '#38BDF8',
          life: 0.5,
          maxLife: 0.5,
        });
        this.addFloatingText(lx, ly - 30, 'AEGIS ORBITAL LANCE!', '#38BDF8');
        soundEngine.playExplosion();
        break;
      }
      case 'festive_chime': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            if (!t.permanentlyFrozen) {
              t.chillLevel = Math.max(0, t.chillLevel - 45);
            }
            t.activeBuffs.ctaTimer = Math.max(t.activeBuffs.ctaTimer, ability.duration || 8);
          }
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - source.x, e.y - source.y) <= rad) {
            e.slowPct = Math.max(e.slowPct, 0.45);
            e.slowTimer = Math.max(e.slowTimer, 4.5);
            this.damageEnemy(e, ability.power || 420, 'Ice', false, source);
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'frost_bell',
          x: source.x,
          y: source.y,
          radius: rad,
          color: '#BAE6FD',
          life: 0.6,
          maxLife: 0.6,
        });
        this.addFloatingText(source.x, source.y - 24, 'FESTIVE FROST CHIME!', '#BAE6FD');
        break;
      }
      case 'lifeguard_rescue': {
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            const tDef = getTowerById(t.defId);
            t.stunTimer = 0;
            t.burnTimer = 0;
            t.radiationTimer = 0;
            t.shield = Math.max(t.shield, 1200);
            if (!tDef?.baseStats.noHeal) {
              t.hp = Math.min(t.maxHp, t.hp + (ability.power || 900));
            }
          }
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - source.x, e.y - source.y) <= rad) {
            e.slowPct = Math.max(e.slowPct, 0.45);
            e.slowTimer = Math.max(e.slowTimer, 3.5);
          }
        }
        this.spawnRing(source.x, source.y, rad, '#38BDF8');
        this.addFloatingText(source.x, source.y - 24, 'LIFEGUARD RESCUE WAVE!', '#38BDF8');
        break;
      }
      case 'polar_blizzard_charge': {
        const stats = this.getEffectiveTowerStats(source);
        const trainSlot = stats.spawnsUnit ?? stats.spawnSlots[0];
        if (trainSlot) {
          this.spawnAlliedUnit(source, trainSlot);
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - source.x, e.y - source.y) <= rad) {
            if (!e.traits.includes('FreezeImmune')) {
              e.freezeTimer = Math.max(e.freezeTimer, 3.0);
            }
            this.damageEnemy(e, ability.power || 1800, 'Ice', true, source);
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'frost_bell',
          x: source.x,
          y: source.y,
          radius: rad,
          color: '#7DD3FC',
          life: 0.65,
          maxLife: 0.65,
        });
        this.addFloatingText(source.x, source.y - 28, 'POLAR EXPRESS FULL STEAM!', '#7DD3FC');
        soundEngine.playTrainWhistle();
        break;
      }
      case 'oil_ignition': {
        const oilZones = this.hazardZones.filter((hz) => hz.kind === 'oil_spill');
        const targets = oilZones.length > 0 ? [...oilZones] : [{ x: tx, y: ty, radius: rad, burnDps: 85, spread: false } as Partial<HazardZone>];
        const fireDmg = ability.power || 550;
        for (const oz of targets) {
          const ox = oz.x ?? tx;
          const oy = oz.y ?? ty;
          const orad = Math.max(ability.radius ?? 140, (oz.radius ?? 90) + 35);
          for (const e of this.enemies) {
            if (Math.hypot(e.x - ox, e.y - oy) <= orad + e.radius) {
              this.damageEnemy(e, fireDmg, 'Fire', true, source);
              e.burnDps = Math.max(e.burnDps, Math.max(140, (oz.burnDps ?? 65) * 2));
              e.burnTimer = Math.max(e.burnTimer, 6.0);
            }
          }
          if ('life' in oz && oz.life !== undefined) {
            oz.damagePerSec = Math.max(oz.damagePerSec ?? 0, (oz.burnDps ?? 65) * 2.5);
            oz.life = Math.max(oz.life, ability.duration || 6.0);
          }
          this.effects.push({
            uid: nextUid('fx'),
            type: 'explosion',
            x: ox,
            y: oy,
            radius: orad,
            color: '#F97316',
            life: 0.55,
            maxLife: 0.55,
          });
          if (oz.spread) {
            for (const dir of [-75, 75]) {
              const spt = this.findClosestTrackPoint(ox + dir, oy);
              this.hazardZones.push({
                uid: nextUid('hz'),
                kind: 'oil_spill',
                x: spt.x,
                y: spt.y,
                radius: 110,
                life: 8.0,
                maxLife: 8.0,
                damagePerSec: 320,
                burnDps: 320,
                slowPct: 0.5,
                resistanceStripPct: 0.2,
                spread: false,
                ownerTowerUid: source.uid,
              });
            }
          }
        }
        soundEngine.playExplosion();
        this.addFloatingText(source.x, source.y - 24, 'OIL SLICKS IGNITED!', '#FB923C');
        break;
      }
      case 'radar_jam': {
        const srcStats = this.getEffectiveTowerStats(source);
        const jamRad = srcStats.radarJamConfig?.radius ?? ability.radius ?? 210;
        const jamDur = srcStats.radarJamConfig?.duration ?? ability.duration ?? 3;
        const jamsGround = Boolean(srcStats.radarJamConfig?.jamsGround);
        let jammed = 0;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - source.x, e.y - source.y) <= jamRad + e.radius) {
            if (e.traits.includes('Flying') || jamsGround) {
              e.radarJamTimer = Math.max(e.radarJamTimer ?? 0, jamDur);
              e.attackTimer = Math.max(e.attackTimer, jamDur);
              e.tauntTimer = 0;
              e.tauntTowerUid = undefined;
              jammed += 1;
            }
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'stealth_pulse',
          x: source.x,
          y: source.y,
          radius: jamRad,
          color: '#22D3EE',
          life: 0.7,
          maxLife: 0.7,
        });
        this.addFloatingText(source.x, source.y - 24, `RADAR JAM (${jammed})`, '#22D3EE');
        break;
      }
      case 'titan_frost_overdrive': {
        for (const e of this.enemies) {
          if (Math.hypot(e.x - tx, e.y - ty) <= rad + e.radius) {
            this.damageEnemy(e, ability.power || 22000, 'Golden', true, source);
            if (!e.traits.includes('FreezeImmune')) e.freezeTimer = Math.max(e.freezeTimer, 2.5);
          }
        }
        for (const t of this.towers) {
          if (t.rebuildTimer <= 0 && !t.permanentlyFrozen) {
            t.chillLevel = 0;
            t.activeBuffs.ctaTimer = Math.max(t.activeBuffs.ctaTimer, ability.duration || 8);
          }
        }
        this.effects.push({ uid: nextUid('fx'), type: 'rail_lance', x: source.x, y: source.y, x2: tx, y2: ty, radius: 14, color: '#38BDF8', life: 0.55, maxLife: 0.55 });
        this.effects.push({ uid: nextUid('fx'), type: 'frost_bell', x: tx, y: ty, radius: rad, color: '#38BDF8', life: 0.75, maxLife: 0.75 });
        soundEngine.playExplosion();
        this.addFloatingText(tx, ty - 28, 'TITAN FROST OVERDRIVE!', '#38BDF8');
        break;
      }
      case 'warden_lockdown': {
        for (const e of this.enemies) {
          if (!e.traits.includes('Flying') && Math.hypot(e.x - source.x, e.y - source.y) <= rad + e.radius) {
            this.damageEnemy(e, ability.power || 2400, 'Laser', true, source);
            if (!e.traits.includes('StunImmune')) e.stunTimer = Math.max(e.stunTimer, 1.8);
          }
        }
        for (const t of this.towers) {
          if (t.rebuildTimer > 0) continue;
          const tStats = this.getEffectiveTowerStats(t);
          if (tStats.spawnSlots.length > 0 && t.slotTimers) {
            for (const k of Object.keys(t.slotTimers)) {
              t.slotTimers[k] = Math.min(t.slotTimers[k], 0.25);
            }
          }
        }
        this.spawnRing(source.x, source.y, rad, '#F59E0B');
        this.addFloatingText(source.x, source.y - 26, 'RIOT LOCKDOWN & SPAWN SURGE!', '#F59E0B');
        break;
      }
      case 'glacial_aegis_surge': {
        const shieldGrant = ability.power || 2400;
        for (const u of this.units) {
          if (!u.isDropship && !u.stationary && !u.isCoalSled) {
            u.maxShield = Math.max(u.maxShield ?? 0, shieldGrant);
            u.shield = Math.min(u.maxShield, (u.shield ?? 0) + shieldGrant);
            u.shieldSlowOnBreak = Math.max(u.shieldSlowOnBreak ?? 0, 0.35);
          }
        }
        for (const t of this.towers) {
          if (Math.hypot(t.x - source.x, t.y - source.y) <= rad) {
            t.maxShield = Math.max(t.maxShield, shieldGrant);
            t.shield = Math.min(t.maxShield, t.shield + shieldGrant);
          }
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - source.x, e.y - source.y) <= rad + e.radius) {
            e.slowPct = Math.max(e.slowPct, 0.35);
            e.slowTimer = Math.max(e.slowTimer, 4.0);
          }
        }
        this.effects.push({ uid: nextUid('fx'), type: 'frost_shield_burst', x: source.x, y: source.y, radius: rad, color: '#7DD3FC', life: 0.7, maxLife: 0.7 });
        this.addFloatingText(source.x, source.y - 26, 'GLACIAL AEGIS SURGE!', '#7DD3FC');
        break;
      }
      case 'arc_bio_link': {
        const candidate = this.towers
          .filter((t) => t.uid !== source.uid && t.rebuildTimer <= 0 && !getTowerById(t.defId)?.baseStats.noFriendlyBuffs)
          .sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))[0];
        if (candidate) {
          this.linkArcScientist(source.uid, candidate.uid);
        }
        break;
      }
      case 'adrenaline_bloom': {
        for (const u of this.units) {
          if (Math.hypot(u.x - source.x, u.y - source.y) <= rad && !u.isDropship && !u.isCoalSled) {
            u.hp = u.maxHp;
          }
        }
        const linked = source.linkedTargetUid ? this.towers.find((t) => t.uid === source.linkedTargetUid) : undefined;
        if (linked && linked.rebuildTimer <= 0) {
          linked.activeBuffs.encoreTimer = Math.max(linked.activeBuffs.encoreTimer, ability.duration || 8);
          this.spawnRing(linked.x, linked.y, 48, '#34D399');
        }
        this.spawnRing(source.x, source.y, rad, '#34D399');
        this.addFloatingText(source.x, source.y - 26, 'ADRENALINE BLOOM!', '#6EE7B7');
        break;
      }
      case 'emergency_grid_restore': {
        const pct = ability.power || 0.45;
        for (const t of this.towers) {
          if (t.rebuildTimer > 0 || t.permanentlyFrozen) continue;
          const tDef = getTowerById(t.defId);
          if (!tDef?.baseStats.noHeal) {
            t.hp = Math.min(t.maxHp, t.hp + Math.round(t.maxHp * pct));
          }
          t.burnTimer = 0;
          t.radiationTimer = 0;
          t.dreadCurseTimer = 0;
          t.stunTimer = 0;
          t.chillLevel = Math.max(0, t.chillLevel - 45);
        }
        for (const u of this.units) {
          if (!u.isDropship && !u.isCoalSled) {
            u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * pct));
          }
        }
        if (this.eventId === 'event_fp_refugees' && this.barricadeWallMaxHp > 0) {
          this.barricadeWallHp = Math.min(this.barricadeWallMaxHp, this.barricadeWallHp + Math.round(this.barricadeWallMaxHp * pct));
        }
        this.spawnRing(source.x, source.y, rad, '#34D399');
        this.addFloatingText(source.x, source.y - 26, 'EMERGENCY GRID RESTORED!', '#6EE7B7');
        break;
      }
      case 'tiqqun_vohle_overclock': {
        for (const t of this.towers) {
          if (t.rebuildTimer > 0) continue;
          t.activeBuffs.ctaTimer = Math.max(t.activeBuffs.ctaTimer, ability.duration || 8);
          for (const k of Object.keys(t.abilityCooldowns)) {
            t.abilityCooldowns[k] = Number((t.abilityCooldowns[k] * 0.6).toFixed(2));
          }
        }
        this.spawnRing(source.x, source.y, 260, '#22D3EE');
        this.addFloatingText(source.x, source.y - 28, 'VOHLE ENGINE OVERCLOCK!', '#22D3EE');
        soundEngine.playAbility();
        break;
      }
      case 'omega_orbital_ascent': {
        this.toggleOmegaOrbitalMode(source.uid);
        break;
      }
      case 'boneyard_hold_fire': {
        this.toggleBoneyardHoldFire(source.uid);
        break;
      }
      case 'boneyard_set_orbit': {
        this.setBoneyardOrbit(source.uid, tx, ty);
        break;
      }
      case 'boneyard_scramble': {
        if (source.boneyardState) {
          source.boneyardState.airframeStress = Math.min(100, source.boneyardState.airframeStress + (ability.power || 25));
          if (source.boneyardState.airframeStress > 80) {
            for (let ui = this.units.length - 1; ui >= 0; ui--) {
              const u = this.units[ui];
              if (u.ownerTowerUid === source.uid && (u.unitRole === 'a10_warthog' || u.unitRole === 'stealth_bomber')) {
                this.effects.push({
                  uid: nextUid('fx'),
                  type: 'explosion',
                  x: u.x,
                  y: u.y,
                  radius: 68,
                  color: '#EF4444',
                  life: 0.55,
                  maxLife: 0.55,
                });
                this.units.splice(ui, 1);
              }
            }
            source.boneyardState.planesDestroyedTimer = 45;
            source.boneyardState.airframeStress = 0;
            soundEngine.playExplosion();
            soundEngine.playAlert();
            this.setBanner('BONEYARD AIRFRAME OVERLOAD (>80%)! FLEET DOWN 45s', 4.5);
          } else {
            const bStats = this.getEffectiveTowerStats(source);
            for (const slot of bStats.spawnSlots) {
              this.spawnAlliedUnit(source, slot);
              const newest = this.units[this.units.length - 1];
              if (newest && newest.ownerTowerUid === source.uid) newest.lifeTimer = 26;
            }
            this.spawnRing(source.x, source.y, 120, '#F59E0B');
            this.addFloatingText(source.x, source.y - 26, `SCRAMBLE! (STRESS ${Math.round(source.boneyardState.airframeStress)}%)`, '#FACC15');
          }
        }
        break;
      }
      case 'archangel_hammer_of_dawn': {
        const blastRad = rad || 185;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - tx, e.y - ty) <= blastRad + e.radius) {
            this.damageEnemy(e, ability.power || 32000, 'Golden', true, source);
            e.burnDps = Math.max(e.burnDps, 520);
            e.burnTimer = Math.max(e.burnTimer, 5.0);
            e.resistanceStripPct = Math.max(e.resistanceStripPct, 0.55);
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'rail_lance',
          x: tx,
          y: Math.max(20, ty - 280),
          x2: tx,
          y2: ty,
          radius: 24,
          color: '#FACC15',
          life: 0.75,
          maxLife: 0.75,
        });
        this.effects.push({
          uid: nextUid('fx'),
          type: 'solar_flare',
          x: tx,
          y: ty,
          radius: blastRad,
          color: '#FDE047',
          life: 0.85,
          maxLife: 0.85,
        });
        this.addFloatingText(tx, ty - 34, 'HAMMER OF DAWN!', '#FDE047');
        soundEngine.playExplosion();
        break;
      }
      case 'kronos_stasis_singularity': {
        const sRad = rad || 260;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - tx, e.y - ty) <= sRad + e.radius) {
            this.damageEnemy(e, ability.power || 16000, 'Golden', true, source);
            e.slowPct = Math.max(e.slowPct, 0.65);
            e.slowTimer = Math.max(e.slowTimer, ability.duration || 6);
            if (!e.traits.includes('Boss')) {
              if (!e.traits.includes('FreezeImmune')) e.freezeTimer = Math.max(e.freezeTimer, 4.5);
              const snap = e.rewindHistory?.[0];
              if (snap) {
                e.x = snap.x;
                e.y = snap.y;
                e.waypointIndex = snap.waypointIndex;
                e.distanceTraveled = snap.distanceTraveled;
              }
            }
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'temporal_rewind',
          x: tx,
          y: ty,
          radius: sRad,
          color: '#22D3EE',
          life: 0.85,
          maxLife: 0.85,
        });
        this.addFloatingText(tx, ty - 30, 'STASIS SINGULARITY!', '#22D3EE');
        soundEngine.playAbility();
        break;
      }
      case 'bastion_aegis_dome': {
        const dRad = rad || 290;
        const shieldGrant = ability.power || 3500;
        for (const t of this.towers) {
          if (t.rebuildTimer > 0) continue;
          if (Math.hypot(t.x - source.x, t.y - source.y) <= dRad) {
            t.activeBuffs.uberTimer = Math.max(t.activeBuffs.uberTimer, ability.duration || 7);
            t.stunTimer = 0;
            t.burnTimer = 0;
            t.radiationTimer = 0;
            t.dreadCurseTimer = 0;
            if (!t.permanentlyFrozen) t.chillLevel = 0;
            t.maxShield = Math.max(t.maxShield, shieldGrant);
            t.shield = Math.max(t.shield, shieldGrant);
            const tDef = getTowerById(t.defId);
            if (!tDef?.baseStats.noHeal) {
              t.hp = Math.min(t.maxHp, t.hp + Math.round(t.maxHp * 0.35));
            }
          }
        }
        this.spawnRing(source.x, source.y, dRad, '#10B981');
        this.addFloatingText(source.x, source.y - 30, 'AEGIS INVULNERABILITY DOME!', '#34D399');
        soundEngine.playAbility();
        break;
      }
    }
  }

  private findClosestTrackPoint(tx: number, ty: number): {
    x: number;
    y: number;
    pathIndex: number;
    waypointIndex: number;
  } {
    let best = {
      x: this.map.paths[0][this.map.paths[0].length - 1].x,
      y: this.map.paths[0][this.map.paths[0].length - 1].y,
      pathIndex: 0,
      waypointIndex: Math.max(0, this.map.paths[0].length - 2),
      dist: Infinity,
    };
    this.map.paths.forEach((path, pIdx) => {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lenSq = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((tx - a.x) * dx + (ty - a.y) * dy) / lenSq));
        const px = a.x + dx * t;
        const py = a.y + dy * t;
        const d = Math.hypot(px - tx, py - ty);
        if (d < best.dist) {
          best = { x: px, y: py, pathIndex: pIdx, waypointIndex: i, dist: d };
        }
      }
    });
    return { x: best.x, y: best.y, pathIndex: best.pathIndex, waypointIndex: best.waypointIndex };
  }

  private deployDropPod(
    source: PlacedTower,
    tx: number,
    ty: number,
    impactDmg: number,
    radius: number,
    unitCount: number,
    unitName: string
  ) {
    const trackPt = this.findClosestTrackPoint(tx, ty);
    for (const e of this.enemies) {
      if (Math.hypot(e.x - trackPt.x, e.y - trackPt.y) <= radius + e.radius) {
        this.damageEnemy(e, impactDmg, 'Explosive', true, source);
        if (!e.traits.includes('StunImmune')) {
          e.stunTimer = Math.max(e.stunTimer, 2.0);
        }
      }
    }
    this.effects.push({
      uid: nextUid('fx'),
      type: 'drop_pod',
      x: trackPt.x,
      y: trackPt.y,
      radius,
      color: '#38BDF8',
      life: 1.0,
      maxLife: 1.0,
    });
    this.effects.push({
      uid: nextUid('fx'),
      type: 'shockwave',
      x: trackPt.x,
      y: trackPt.y,
      radius,
      color: '#F59E0B',
      life: 0.45,
      maxLife: 0.45,
    });
    soundEngine.playExplosion();

    for (let k = 0; k < unitCount; k++) {
      const jitter = (k - (unitCount - 1) / 2) * 14;
      this.units.push({
        uid: nextUid('unit'),
        ownerTowerUid: source.uid,
        name: unitName,
        x: trackPt.x + jitter,
        y: trackPt.y + (k % 2 === 0 ? -6 : 6),
        hp: unitName.includes('Guardian') ? 6000 : 2600,
        maxHp: unitName.includes('Guardian') ? 6000 : 2600,
        speed: 50,
        damage: unitName.includes('Guardian') ? 480 : 220,
        fireRate: 2.5,
        fireCooldown: 0,
        range: 195,
        splashRadius: unitName.includes('Guardian') ? 28 : 0,
        damageType: 'Laser',
        stealthDetection: true,
        airTargeting: true,
        ignoreResistances: true,
        stunDuration: 0,
        isFlying: false,
        unitRole: unitName.includes('Guardian') ? 'rail_guardian' : 'trooper',
        lastShotTime: -10,
        pathIndex: trackPt.pathIndex,
        waypointIndex: trackPt.waypointIndex,
        color: '#38BDF8',
        size: unitName.includes('Guardian') ? 18 : 15,
        angle: Math.PI,
      });
    }
  }

  private pickGlobalPriorityEnemy(): ActiveEnemy | null {
    if (this.enemies.length === 0) return null;
    return this.enemies.reduce((best, e) => (e.hp > best.hp ? e : best), this.enemies[0]);
  }

  private spawnRing(x: number, y: number, radius: number, color: string) {
    this.effects.push({
      uid: nextUid('fx'),
      type: 'ring',
      x,
      y,
      radius,
      color,
      life: 0.45,
      maxLife: 0.45,
    });
  }

  private addFloatingText(x: number, y: number, text: string, color: string) {
    if (!this.showDamageNumbers && !text.startsWith('+')) return;
    if (this.floatingTexts.length > 65) return;
    this.floatingTexts.push({
      uid: nextUid('ft'),
      x: x + (Math.random() - 0.5) * 14,
      y,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  public update(rawDt: number) {
    const dt = Math.min(rawDt, 0.05) * this.gameSpeed;
    this.simTime += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }

    if (this.phase === 'VICTORY' || this.phase === 'DEFEAT') return;
    if (dt <= 0) return;

    if (this.overdriveCooldown > 0) this.overdriveCooldown = Math.max(0, this.overdriveCooldown - dt);
    if (this.overdriveActiveTimer > 0) this.overdriveActiveTimer = Math.max(0, this.overdriveActiveTimer - dt);

    // Event Timers: Lantern Pylons, Blood Eclipse, Nuclear Reticle, Coal Sleds, 5s Rewind Snapshots
    for (const p of this.lanternPylons) {
      if (p.litTimer > 0) p.litTimer = Math.max(0, p.litTimer - dt);
    }
    if (this.bloodEclipseTimer > 0) {
      this.bloodEclipseTimer -= dt;
      if (this.bloodEclipseTimer <= 0) {
        this.isBloodEclipse = false;
      }
    }
    if (this.nuclearTarget) {
      this.nuclearTarget.countdown -= dt;
      if (this.nuclearTarget.countdown <= 0) {
        const nt = this.nuclearTarget;
        this.nuclearTarget = null;
        for (let i = this.towers.length - 1; i >= 0; i--) {
          const t = this.towers[i];
          if (t.rebuildTimer > 0 || t.activeBuffs.uberTimer > 0) continue;
          if (Math.hypot(t.x - nt.x, t.y - nt.y) <= nt.radius) {
            this.applyDamageToTower(t, nt.damage);
            t.radiationTimer = Math.max(t.radiationTimer ?? 0, 4.5);
            if (t.hp <= 0) this.handleTowerDowned(t, i);
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'nuclear_blast',
          x: nt.x,
          y: nt.y,
          radius: nt.radius,
          color: '#EF4444',
          life: 0.9,
          maxLife: 0.9,
        });
        soundEngine.playExplosion();
        this.setBanner('MINI-NUKE IMPACT!', 2.6);
      }
    }

    // Resolve Boss Attack Telegraph Warning Rings (2.0s–3.5s warning before landing)
    for (let i = this.bossTelegraphs.length - 1; i >= 0; i--) {
      const bt = this.bossTelegraphs[i];
      bt.countdown -= dt;
      if (bt.countdown <= 0) {
        this.bossTelegraphs.splice(i, 1);
        if (bt.instantKillIfUnshielded) {
          for (let ti = this.towers.length - 1; ti >= 0; ti--) {
            const t = this.towers[ti];
            if (t.rebuildTimer > 0) continue;
            if (Math.hypot(t.x - bt.x, t.y - bt.y) <= Math.max(24, bt.radius)) {
              if (t.activeBuffs.uberTimer > 0 || t.isCloakedTimer > 0) {
                this.addFloatingText(t.x, t.y - 24, 'SNIPER BLOCKED!', '#34D399');
              } else if (t.shield > 0) {
                t.shield = Math.max(0, t.shield - bt.damage);
                this.addFloatingText(t.x, t.y - 24, 'SHIELD SAVED!', '#38BDF8');
              } else {
                t.hp = 0;
                this.addFloatingText(t.x, t.y - 24, 'SNIPER INSTANT KILL (NO SHIELD)!', '#EF4444');
                this.handleTowerDowned(t, ti);
              }
            }
          }
          this.effects.push({
            uid: nextUid('fx'),
            type: 'explosion',
            x: bt.x,
            y: bt.y,
            radius: Math.max(36, bt.radius),
            color: '#EF4444',
            life: 0.45,
            maxLife: 0.45,
          });
          soundEngine.playExplosion();
        } else {
          for (let ti = this.towers.length - 1; ti >= 0; ti--) {
            const t = this.towers[ti];
            if (t.rebuildTimer > 0 || t.activeBuffs.uberTimer > 0 || t.isCloakedTimer > 0) continue;
            if (Math.hypot(t.x - bt.x, t.y - bt.y) <= bt.radius) {
              const tDef = getTowerById(t.defId);
              const tStats = tDef ? computeTowerStats(tDef, t.topLevel, t.bottomLevel) : null;
              const resist = tStats?.debuffResistPct ?? 0;
              const navalMult = t.terrainPlacedOn === 'Naval' && bt.navalDamageMult ? bt.navalDamageMult : 1;
              this.applyDamageToTower(t, bt.damage * navalMult);
              if (bt.stunDuration && bt.stunDuration > 0) {
                t.stunTimer = Math.max(t.stunTimer, bt.stunDuration * (1 - resist));
              }
              if (bt.burnDps && bt.burnDps > 0) {
                t.burnDps = Math.max(t.burnDps, bt.burnDps * (1 - resist));
                t.burnTimer = Math.max(t.burnTimer, 3.0 * (1 - resist));
              }
              if (bt.inflictChill && bt.inflictChill > 0 && !t.isWarm) {
                t.chillLevel = Math.min(100, t.chillLevel + bt.inflictChill * (1 - resist));
                if (t.chillLevel >= 100 && !t.permanentlyFrozen) {
                  t.permanentlyFrozen = true;
                  this.addFloatingText(t.x, t.y - 24, 'FROZEN SOLID · LOCKED FOREVER!', '#7DD3FC');
                }
              }
              if (t.hp <= 0) this.handleTowerDowned(t, ti);
            }
          }
          this.effects.push({
            uid: nextUid('fx'),
            type: 'explosion',
            x: bt.x,
            y: bt.y,
            radius: bt.radius,
            color: bt.color,
            life: 0.55,
            maxLife: 0.55,
          });
          soundEngine.playExplosion();
        }
      }
    }

    if (this.eventId === 'event_great_whiteout' && this.phase === 'WAVE_ACTIVE') {
      this.coalSledTimer -= dt;
      const activeSleds = this.units.filter((u) => u.isCoalSled).length;
      if (this.coalSledTimer <= 0 && activeSleds < 1) {
        this.coalSledTimer = 24;
        const pIdx = Math.floor(Math.random() * this.map.paths.length);
        const path = this.map.paths[pIdx];
        const start = path[0];
        this.units.push({
          uid: nextUid('sled'),
          ownerTowerUid: 'env_convoy',
          name: 'Allied Coal Sled Convoy',
          x: start.x,
          y: start.y,
          hp: 1600,
          maxHp: 1600,
          speed: 55,
          damage: 0,
          fireRate: 0,
          fireCooldown: 0,
          range: 0,
          splashRadius: 0,
          damageType: 'Fire',
          stealthDetection: false,
          airTargeting: false,
          ignoreResistances: false,
          stunDuration: 0,
          isFlying: false,
          isCoalSled: true,
          warmthRadius: 110,
          pathIndex: pIdx,
          waypointIndex: 1,
          color: '#F59E0B',
          size: 16,
          angle: 0,
        });
        this.setBanner('ALLIED COAL SLED CONVOY EN ROUTE TO GENERATOR!', 3.2);
      }
    }

    // Frostpunk: The Arks — check warmth zones & drain unwarmed Arks in cold/storms
    if (this.eventId === 'event_fp_arks' && this.seedlingArks.length > 0 && this.phase === 'WAVE_ACTIVE') {
      const wZones = this.getWarmthZones();
      for (const ark of this.seedlingArks) {
        if (!ark.alive) continue;
        ark.isWarmed =
          this.overdriveActiveTimer > 0 ||
          wZones.some((z) => Math.hypot(ark.x - z.x, ark.y - z.y) <= z.radius);
        const enemyNear = this.enemies.some((e) => Math.hypot(e.x - ark.x, e.y - ark.y) <= e.radius + 36);
        if (ark.isWarmed && !enemyNear) {
          ark.warmth = Math.min(100, ark.warmth + 14 * dt);
        } else {
          const freezeDrain = !ark.isWarmed ? (this.isStormWave || this.coldStageTemp <= -50 ? 9 : 4.5) : 0;
          ark.warmth = Math.max(0, ark.warmth - freezeDrain * dt);
          if (ark.warmth <= 0) {
            ark.hp = Math.max(0, ark.hp - (48 + Math.abs(this.coldStageTemp) * 0.5) * dt);
          }
          if (enemyNear) {
            ark.hp = Math.max(0, ark.hp - 55 * dt);
          }
          if (ark.hp <= 0) {
            ark.alive = false;
            ark.hp = 0;
            this.spawnRing(ark.x, ark.y, 70, '#38BDF8');
            this.setBanner(`SEEDLING ARK #${ark.index} LOST TO THE FROST!`, 3.8);
            soundEngine.playAlert();
          }
        }
      }
      if (this.seedlingArks.every((a) => !a.alive)) {
        this.phase = 'DEFEAT';
        this.setBanner('ALL 5 SEEDLING ARKS FROZEN · MISSION FAILED', 8);
        return;
      }
    }

    // Frostpunk: The Surge — rescue stranded Cut Trains on side rails when clear of hostiles
    if (this.eventId === 'event_fp_surge' && this.cutTrains.length > 0 && this.phase === 'WAVE_ACTIVE') {
      for (const ct of this.cutTrains) {
        if (ct.rescued) continue;
        const hostilesNear = this.enemies.some((e) => Math.hypot(e.x - ct.x, e.y - ct.y) <= 105);
        const alliesNear =
          this.towers.some((t) => t.rebuildTimer <= 0 && Math.hypot(t.x - ct.x, t.y - ct.y) <= 215) ||
          this.units.some((u) => Math.hypot(u.x - ct.x, u.y - ct.y) <= 165);
        if (!hostilesNear && alliesNear) {
          ct.progress = Math.min(1, ct.progress + dt / 6.0);
          if (ct.progress >= 1) {
            ct.rescued = true;
            this.cash += 350;
            this.spawnRing(ct.x, ct.y, 56, '#22D3EE');
            this.addFloatingText(ct.x, ct.y - 22, `CUT TRAIN #${ct.index} COUPLED +$350`, '#22D3EE');
            soundEngine.playCash();
          }
        } else if (hostilesNear && ct.progress > 0) {
          ct.progress = Math.max(0, ct.progress - dt * 0.12);
        }
      }
    }

    // Record 1s snapshots (up to 6 = 5s history) for Temporal Rewind
    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 1.0) {
      this.snapshotTimer -= 1.0;
      for (const t of this.towers) {
        if (!t.hpHistory) t.hpHistory = [];
        t.hpHistory.push(t.hp);
        if (t.hpHistory.length > 6) t.hpHistory.shift();
      }
      for (const e of this.enemies) {
        if (!e.rewindHistory) e.rewindHistory = [];
        e.rewindHistory.push({
          x: e.x,
          y: e.y,
          waypointIndex: e.waypointIndex,
          distanceTraveled: e.distanceTraveled,
        });
        if (e.rewindHistory.length > 6) e.rewindHistory.shift();
      }
    }

    // 1. Wave Spawning & Consistent 5.0s Prep Countdown (or Space Station 12:00 Timed Survival)
    if (this.pendingSpawns.length > 0) {
      this.waveElapsed += dt;
      while (this.pendingSpawns.length > 0 && this.pendingSpawns[0].triggerTime <= this.waveElapsed) {
        const next = this.pendingSpawns.shift()!;
        this.spawnEnemy(next.enemyId, next.pathIndex);
      }
    }

    if (this.eventId === 'event_space_station' && this.phase === 'WAVE_ACTIVE') {
      this.spaceStationTimeLeft = Math.max(0, this.spaceStationTimeLeft - dt);
      const elapsed = 720 - this.spaceStationTimeLeft;
      const newTier = elapsed < 120 ? 1 : elapsed < 240 ? 2 : elapsed < 360 ? 3 : elapsed < 480 ? 4 : elapsed < 600 ? 5 : 6;
      if (newTier > this.spaceStationEscalationTier) {
        this.spaceStationEscalationTier = newTier;
        this.setBanner(`ORBITAL ESCALATION TIER ${newTier}/6!`, 3.5);
        if (newTier === 3) this.spawnEnemy('hostile_evolved_ranger', 0);
        else if (newTier === 4) this.spawnEnemy('hostile_evolved_juggernaut', 0);
        else if (newTier === 5) this.spawnEnemy('hostile_evolved_railgunner', 0);
        else if (newTier === 6) {
          this.spawnEnemy('hostile_evolved_juggernaut', 0);
          this.spawnEnemy('hostile_evolved_railgunner', 1);
        }
      }
      if (this.spaceStationTimeLeft <= 120 && !this.mastermindArrived) {
        this.mastermindArrived = true;
        this.spawnEnemy('boss_mastermind_helena', 0);
        this.setBanner('FINAL 02:00 — DIRECTOR HELENA HAS ENTERED THE DECK!', 5.0);
        soundEngine.playBossSiren();
      }
      const nonStaticHostiles = this.enemies.filter((e) => !e.isHostileTower).length;
      this.spaceStationWaveTimer -= dt;
      if (this.spaceStationTimeLeft > 8 && (this.spaceStationWaveTimer <= 0 || (this.pendingSpawns.length === 0 && nonStaticHostiles <= 1))) {
        this.spaceStationWaveTimer = 18;
        this.payWaveEconomy(this.wave);
        this.wave += 1;
        this.waveElapsed = 0;
        const wDef = generateEventWave('event_space_station', Math.min(30, this.wave), this.eventDifficulty ?? 'normal', this.map.paths.length);
        this.currentWaveDef = wDef;
        for (const grp of wDef.groups) {
          if (grp.enemyId === 'boss_mastermind_helena') continue;
          for (let k = 0; k < grp.count; k++) {
            this.pendingSpawns.push({
              enemyId: grp.enemyId,
              triggerTime: grp.delay + k * grp.interval,
              pathIndex: grp.pathIndex ?? 0,
            });
          }
        }
        this.pendingSpawns.sort((a, b) => a.triggerTime - b.triggerTime);
      }
      const bossAlive = this.enemies.some((e) => e.archetypeId === 'boss_mastermind_helena' || e.traits.includes('Boss'));
      if (this.spaceStationTimeLeft <= 0 && !bossAlive) {
        this.payWaveEconomy(this.wave);
        this.phase = 'VICTORY';
        soundEngine.playWaveCleared();
        this.setBanner('ORBIT OF PERFECTION CLEARED! MOON BASE UNLOCKED!', 8);
        return;
      }
    } else if (this.phase === 'PREPARING') {
      if (this.wave > 0) {
        this.betweenWaveTimer = Math.max(0, this.betweenWaveTimer - dt);
        if (this.betweenWaveTimer <= 0) {
          this.startNextWave();
        }
      }
    } else if (this.phase === 'WAVE_ACTIVE') {
      if (this.pendingSpawns.length === 0 && this.enemies.length === 0) {
        this.onWaveCleared();
      }
    }

    // 2. Recompute Support Auras (heal, shield, buffs)
    this.updateSupportAuras(dt);

    // 3. Update Towers (movement for air units, rebuild, cooldowns, attacks, spawners, mines)
    this.updateTowers(dt);

    // 4. Update Allied Units
    this.updateAlliedUnits(dt);

    // 5. Update Enemies & Boss attacks on towers
    this.updateEnemies(dt);

    // 6. Update Mines
    this.updateMines(dt);
    this.updateSupplyCrates(dt);
    this.updateAirBuff();

    // 7. Update Projectiles
    this.updateProjectiles(dt);

    // 8. Update Hazard Zones (Patrols, Debuff Zones, Slag Puddles, Shrapnel, Radiation Clouds, Time Fields)
    for (let i = this.hazardZones.length - 1; i >= 0; i--) {
      const hz = this.hazardZones[i];
      hz.life -= dt;
      if (hz.life <= 0) {
        this.hazardZones.splice(i, 1);
        continue;
      }
      if (hz.vx || hz.vy) {
        hz.x += (hz.vx ?? 0) * dt;
        hz.y += (hz.vy ?? 0) * dt;
        if (hz.y < 90 || hz.y > ARENA_HEIGHT - 90) hz.vy = -(hz.vy ?? 0);
      }
      if (hz.kind === 'radiation_cloud') {
        for (let ti = this.towers.length - 1; ti >= 0; ti--) {
          const t = this.towers[ti];
          if (t.rebuildTimer > 0 || t.activeBuffs.uberTimer > 0) continue;
          if (Math.hypot(t.x - hz.x, t.y - hz.y) <= hz.radius) {
            const tDef = getTowerById(t.defId);
            const tStats = tDef ? computeTowerStats(tDef, t.topLevel, t.bottomLevel) : null;
            const resist = tStats?.debuffResistPct ?? 0;
            t.radiationTimer = Math.max(t.radiationTimer ?? 0, 1.5 * (1 - resist));
          }
        }
      } else if (hz.kind === 'debuff_zone' || hz.kind === 'slag_puddle' || hz.kind === 'shrapnel_zone') {
        const owner = this.towers.find((t) => t.uid === hz.ownerTowerUid);
        const dmgType: DamageType = hz.kind === 'slag_puddle' ? 'Fire' : hz.kind === 'shrapnel_zone' ? 'Melee' : 'Laser';
        for (const e of this.enemies) {
          if (Math.hypot(e.x - hz.x, e.y - hz.y) <= hz.radius + e.radius) {
            if (hz.slowPct > 0) {
              e.slowPct = Math.max(e.slowPct, hz.slowPct);
              e.slowTimer = Math.max(e.slowTimer, 0.5);
            }
            if (hz.resistanceStripPct > 0) {
              e.resistanceStripPct = Math.max(e.resistanceStripPct, hz.resistanceStripPct);
            }
            if (hz.kind === 'debuff_zone') {
              e.revealedTimer = Math.max(e.revealedTimer, 0.75);
            }
            if (hz.kind === 'slag_puddle') {
              e.antiHealTimer = Math.max(e.antiHealTimer ?? 0, 1.0);
            }
            if (hz.damagePerSec > 0) {
              this.damageEnemy(e, hz.damagePerSec * dt, dmgType, hz.kind !== 'shrapnel_zone', owner, true);
            }
          }
        }
      } else if (hz.kind === 'oil_spill') {
        const owner = this.towers.find((t) => t.uid === hz.ownerTowerUid);
        for (const e of this.enemies) {
          if (!e.traits.includes('Flying') && Math.hypot(e.x - hz.x, e.y - hz.y) <= hz.radius + e.radius) {
            if (hz.slowPct > 0) {
              e.slowPct = Math.max(e.slowPct, hz.slowPct);
              e.slowTimer = Math.max(e.slowTimer, 0.6);
            }
            const dps = hz.damagePerSec > 0 ? hz.damagePerSec : (hz.burnDps ?? 0) * 0.45;
            if (dps > 0) {
              this.damageEnemy(e, dps * dt, 'Fire', false, owner, true);
            }
          }
        }
      } else if (hz.kind === 'barrage_balloon_zone') {
        const owner = this.towers.find((t) => t.uid === hz.ownerTowerUid);
        for (const e of this.enemies) {
          if (e.traits.includes('Flying') && Math.hypot(e.x - hz.x, e.y - hz.y) <= hz.radius + e.radius) {
            if (hz.slowPct > 0) {
              e.slowPct = Math.max(e.slowPct, hz.slowPct);
              e.slowTimer = Math.max(e.slowTimer, 0.6);
            }
            if (hz.groundDuration && hz.groundDuration > 0) {
              e.groundedTimer = Math.max(e.groundedTimer ?? 0, hz.groundDuration);
            }
            if (hz.damagePerSec > 0) {
              this.damageEnemy(e, hz.damagePerSec * dt, 'Explosive', false, owner, true);
            }
          }
        }
      } else if (hz.kind === 'drone_swarm_zone') {
        const owner = this.towers.find((t) => t.uid === hz.ownerTowerUid);
        for (const e of this.enemies) {
          if (Math.hypot(e.x - hz.x, e.y - hz.y) <= hz.radius + e.radius) {
            if (e.traits.includes('Flying') && hz.groundDuration && hz.groundDuration > 0 && !e.traits.includes('StunImmune')) {
              e.stunTimer = Math.max(e.stunTimer, hz.groundDuration * 0.25);
            }
            if (hz.damagePerSec > 0) {
              this.damageEnemy(e, hz.damagePerSec * dt, 'Explosive', false, owner, true);
            }
          }
        }
      }
    }

    // 8b. Pending Warship Naval Barrages (22 shells over 6s)
    for (let i = this.pendingBarrages.length - 1; i >= 0; i--) {
      const brg = this.pendingBarrages[i];
      brg.timer -= dt;
      while (brg.timer <= 0 && brg.shellsLeft > 0) {
        brg.shellsLeft -= 1;
        brg.timer += brg.interval;
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * brg.radius * 0.78;
        const sx = Math.max(24, Math.min(ARENA_WIDTH - 24, brg.x + Math.cos(a) * r));
        const sy = Math.max(24, Math.min(ARENA_HEIGHT - 24, brg.y + Math.sin(a) * r));
        const owner = this.towers.find((t) => t.uid === brg.ownerTowerUid);
        for (const e of this.enemies) {
          if (Math.hypot(e.x - sx, e.y - sy) <= 88 + e.radius) {
            this.damageEnemy(e, brg.damage, 'Explosive', true, owner);
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'naval_shell',
          x: sx,
          y: sy,
          zHeight: 20,
          radius: 78,
          color: '#F59E0B',
          life: 0.45,
          maxLife: 0.45,
        });
        this.effects.push({
          uid: nextUid('fx'),
          type: 'explosion',
          x: sx,
          y: sy,
          radius: 76,
          color: '#FB923C',
          life: 0.36,
          maxLife: 0.36,
        });
        soundEngine.playExplosion();
      }
      if (brg.shellsLeft <= 0) {
        this.pendingBarrages.splice(i, 1);
      }
    }

    // 9. Update Visual FX & Floating Text
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].life -= dt;
      this.floatingTexts[i].y -= 24 * dt;
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private payWaveEconomy(waveNum: number): number {
    if (waveNum <= 0 || this.paidWaves.has(waveNum)) return 0;
    this.paidWaves.add(waveNum);

    const waveBonus = this.currentWaveDef?.waveBonusCash ?? 150;
    let farmIncome = 0;
    for (const t of this.towers) {
      if (t.rebuildTimer > 0 || t.disabledLockTimer > 0 || t.chillLevel >= 100 || t.permanentlyFrozen) continue;
      const stats = this.getEffectiveTowerStats(t);
      if (stats.incomePerWave > 0) {
        farmIncome += stats.incomePerWave;
        t.cashGenerated += stats.incomePerWave;
        this.addFloatingText(t.x, t.y - 20, `+$${stats.incomePerWave}`, '#4ADE80');
      }
      if (stats.waveInterestPct > 0) {
        // Wave interest on banked cash, capped at $2,000 per farm per wave.
        const interest = Math.min(2000, Math.round(this.cash * stats.waveInterestPct));
        if (interest > 0) {
          farmIncome += interest;
          t.cashGenerated += interest;
          this.addFloatingText(t.x, t.y - 36, `+$${interest} interest`, '#FDE047');
        }
      }
    }
    const totalPayout = waveBonus + farmIncome;
    this.cash += totalPayout;
    this.dropSupplyCrates();
    return totalPayout;
  }

  private onWaveCleared() {
    const totalPayout = this.payWaveEconomy(this.wave);
    soundEngine.playWaveCleared();

    if (this.mode.totalWaves > 0 && this.wave >= this.mode.totalWaves) {
      if (this.eventId === 'event_fp_last_autumn' && this.site113GeneratorLevel < 3) {
        this.phase = 'DEFEAT';
        this.setBanner(`DEFEAT: SITE 113 GENERATOR ONLY LV.${this.site113GeneratorLevel} (NEED LV.3+)`, 8);
        soundEngine.playAlert();
        return;
      }
      if (this.eventId === 'event_fp_refugees' && this.refugeesSaved < this.refugeesRequired) {
        this.phase = 'DEFEAT';
        this.setBanner(`DEFEAT: ONLY ${this.refugeesSaved}/${this.refugeesRequired} REFUGEES BOARDED THE TITAN!`, 8);
        soundEngine.playAlert();
        return;
      }
      this.phase = 'VICTORY';
      this.setBanner(`VICTORY! ${this.mode.name} Cleared!`, 8);
      return;
    }

    this.phase = 'PREPARING';
    this.betweenWaveTimer = 5.0;
    this.setBanner(`Wave ${this.wave} Cleared · +$${totalPayout.toLocaleString()}`, 3.2);
  }

  private spawnEnemy(archetypeId: string, pathIndex: number, overridePos?: { x: number; y: number; waypointIndex: number; distanceTraveled: number }) {
    const arch =
      EVENT_ENEMIES[archetypeId] ??
      (this.realm === 'frostpunk'
        ? FROSTPUNK_ENEMIES[archetypeId] ?? ENEMY_ARCHETYPES[archetypeId]
        : ENEMY_ARCHETYPES[archetypeId]);
    if (!arch) {
      // Unknown archetypes used to vanish silently; warn once per id so wave-table typos surface in dev.
      if (!warnedMissingArchetypes.has(archetypeId)) {
        warnedMissingArchetypes.add(archetypeId);
        console.warn(`[simulation] No archetype defined for enemy id "${archetypeId}"; it will not spawn.`);
      }
      return;
    }

    const pIdx = pathIndex % this.map.paths.length;
    let startPt: { x: number; y: number; waypointIndex?: number; distanceTraveled?: number } = overridePos ?? this.map.paths[pIdx][0];
    if (arch.isHostileTower && !overridePos) {
      const anchor = this.samplePathAtFraction(this.map.paths[pIdx], 0.25 + Math.random() * 0.52);
      const ang = Math.random() * Math.PI * 2;
      startPt = {
        x: Math.max(85, Math.min(ARENA_WIDTH - 85, anchor.x + Math.cos(ang) * 68)),
        y: Math.max(85, Math.min(ARENA_HEIGHT - 85, anchor.y + Math.sin(ang) * 68)),
      };
    }
    const isEndless = this.mode.id === 'endless' || this.mode.id === 'frost_endless';
    const endlessMult =
      isEndless && this.wave > 20 ? Math.pow(1.09, this.wave - 20) : 1.0;
    const waveScale = 1 + Math.max(0, this.wave - 1) * 0.035;

    const nightmareBossMult =
      this.mode.id === 'nightmare' && (this.wave === 35 || this.wave === 38) && arch.traits.includes('Boss')
        ? 1.25
        : 1.0;
    const scaledHp = Math.round(arch.hp * this.mode.hpMultiplier * waveScale * endlessMult * nightmareBossMult);
    const bossPace = arch.traits.includes('Boss') ? BOSS_BASE_SPEED_MULT : 1;
    const scaledSpeed = arch.speed * this.mode.speedMultiplier * bossPace;
    const earlyGameDmgMult = !this.eventId && this.wave <= 15 ? 0.62 : 1.0;

    this.enemies.push({
      uid: nextUid('enm'),
      archetypeId: arch.id,
      name: arch.name,
      x: startPt.x,
      y: startPt.y,
      hp: scaledHp,
      maxHp: scaledHp,
      speed: scaledSpeed,
      pathIndex: pIdx,
      waypointIndex: overridePos ? overridePos.waypointIndex : 1,
      distanceTraveled: overridePos ? overridePos.distanceTraveled : 0,
      radius: arch.radius,
      color: arch.color,
      accentColor: arch.accentColor,
      traits: [...arch.traits],
      resistances: { ...arch.resistances },
      cashReward: arch.cashReward,
      baseDamage: arch.baseDamage,
      attackType: arch.attackType,
      attackDamage: Math.round(arch.attackDamage * Math.max(1, this.mode.hpMultiplier * 0.85) * earlyGameDmgMult),
      attackRange: arch.attackRange,
      attackCooldown: arch.attackCooldown,
      attackTimer: arch.id === 'boss_air_sniper' ? 10.0 : Math.random() * 1.2 + 0.6,
      attackSplash: arch.attackSplash ?? 0,
      attackStun: arch.attackStun ?? 0,
      attackBurnDps: arch.attackBurnDps ?? 0,
      slowPct: 0,
      slowTimer: 0,
      freezeTimer: 0,
      stunTimer: 0,
      burnDps: 0,
      burnTimer: 0,
      poisonDps: 0,
      poisonTimer: 0,
      resistanceStripPct: 0,
      revealedTimer: 0,
      hitFlashTimer: 0,
      navalDamageMult: arch.navalDamageMult,
      isWaterborne: arch.isWaterborne,
      isAntiAir: arch.isAntiAir,
      antiAirDamage: arch.antiAirDamage ? Math.round(arch.antiAirDamage * earlyGameDmgMult) : undefined,
      antiAirRange: arch.antiAirRange,
      antiAirCooldown: arch.antiAirCooldown,
      antiAirTimer: 0.7,
      isHostileTower: arch.isHostileTower,
      unitAttackType:
        arch.unitAttackType ??
        (arch.traits.includes('Boss') || arch.hp >= 2200 || arch.attackDamage >= 55
          ? arch.attackRange > 85
            ? 'ranged'
            : 'melee'
          : 'none'),
      unitAttackDamage:
        arch.unitAttackDamage !== undefined
          ? Math.round(arch.unitAttackDamage * earlyGameDmgMult)
          : arch.traits.includes('Boss') || arch.hp >= 2200 || arch.attackDamage >= 55
            ? Math.round(Math.max(85, arch.attackDamage * 1.35) * Math.max(1, this.mode.hpMultiplier * 0.75) * earlyGameDmgMult)
            : 0,
      unitAttackRange:
        arch.unitAttackRange ??
        (arch.traits.includes('Boss') || arch.hp >= 2200 || arch.attackDamage >= 55
          ? Math.max(120, arch.attackRange || 140)
          : 0),
      unitAttackCooldown:
        arch.unitAttackCooldown ?? (arch.traits.includes('Boss') ? 1.7 : 2.0),
      unitAttackTimer: 0.65,
      emperorPhase: arch.id === 'boss_the_emperor' ? 1 : undefined,
    });

    if (arch.traits.includes('Boss')) {
      soundEngine.playBossSiren();
    }
  }

  private updateSupportAuras(dt: number) {
    const warmthZones = this.getWarmthZones();

    for (const t of this.towers) {
      t.activeBuffs.rangePct = 0;
      t.activeBuffs.fireRatePct = 0;
      t.activeBuffs.damagePct = 0;
      t.activeBuffs.discountPct = 0;
      t.activeBuffs.stealthDetectGranted = false;
      t.activeBuffs.moraleClearRate = 0;
      t.activeBuffs.holdTheLine = false;
      t.activeBuffs.cooldownSpeedPct = 0;
      t.maxShield = 0;

      if (t.activeBuffs.uberTimer > 0) t.activeBuffs.uberTimer = Math.max(0, t.activeBuffs.uberTimer - dt);
      if (t.activeBuffs.rageTimer > 0) t.activeBuffs.rageTimer = Math.max(0, t.activeBuffs.rageTimer - dt);
      if (t.goldOverclockTimer && t.goldOverclockTimer > 0) t.goldOverclockTimer = Math.max(0, t.goldOverclockTimer - dt);
      if (t.activeBuffs.encoreTimer > 0) t.activeBuffs.encoreTimer = Math.max(0, t.activeBuffs.encoreTimer - dt);
      if (t.activeBuffs.ctaTimer > 0) t.activeBuffs.ctaTimer = Math.max(0, t.activeBuffs.ctaTimer - dt);

      const nearWarmth =
        this.overdriveActiveTimer > 0 ||
        warmthZones.some((z) => Math.hypot(t.x - z.x, t.y - z.y) <= z.radius);
      t.isWarm = nearWarmth;
      // Frostpunk Warmth towers in Standard TDX grant Cryo/Freeze resistance (unless permanently frozen)!
      if (this.realm === 'standard' && nearWarmth && t.chillLevel > 0 && !t.permanentlyFrozen) {
        t.chillLevel = Math.max(0, t.chillLevel - 45 * dt);
      }
    }

    for (const src of this.towers) {
      if (src.rebuildTimer > 0 || src.stunTimer > 0 || src.disabledLockTimer > 0 || src.chillLevel >= 100) {
        continue;
      }
      const def = getTowerById(src.defId)!;
      const srcStats = computeTowerStats(def, src.topLevel, src.bottomLevel);
      const aura = srcStats.buffAura;
      if (!aura) continue;

      const auraRange = srcStats.range * (src.terrainPlacedOn === 'Cliff' ? 1.15 : 1);
      for (const ally of this.towers) {
        if (ally.rebuildTimer > 0) continue;
        const allyDef = getTowerById(ally.defId)!;
        if (allyDef.baseStats.noFriendlyBuffs) continue;
        const dist = Math.hypot(ally.x - src.x, ally.y - src.y);
        if (dist <= auraRange) {
          if (aura.rangeBonusPct) ally.activeBuffs.rangePct = Math.max(ally.activeBuffs.rangePct, aura.rangeBonusPct);
          if (aura.fireRateBonusPct) ally.activeBuffs.fireRatePct = Math.max(ally.activeBuffs.fireRatePct, aura.fireRateBonusPct);
          if (aura.damageBonusPct) ally.activeBuffs.damagePct = Math.max(ally.activeBuffs.damagePct, aura.damageBonusPct);
          if (aura.discountPct) ally.activeBuffs.discountPct = Math.max(ally.activeBuffs.discountPct, aura.discountPct);
          if (aura.shieldAmount) ally.maxShield = Math.max(ally.maxShield, aura.shieldAmount);
          if (aura.grantsStealthDetection) ally.activeBuffs.stealthDetectGranted = true;
          if (aura.cooldownSpeedAuraPct) {
            ally.activeBuffs.cooldownSpeedPct = Math.max(ally.activeBuffs.cooldownSpeedPct ?? 0, aura.cooldownSpeedAuraPct);
          }
          if (aura.moraleClearRate) {
            ally.activeBuffs.moraleClearRate = Math.max(ally.activeBuffs.moraleClearRate ?? 0, aura.moraleClearRate);
          }
          if (aura.healPerSec && ally.hp < ally.maxHp && !allyDef.baseStats.noHeal) {
            ally.hp = Math.min(ally.maxHp, ally.hp + aura.healPerSec * dt);
          }
          if (aura.cleanseDebuffs || src.defId === 'medic' || src.defId === 'combat_medic' || src.defId === 'shield_tower') {
            ally.radiationTimer = 0;
            ally.dreadCurseTimer = 0;
            if (aura.cleanseDebuffs) {
              ally.burnTimer = 0;
              ally.stunTimer = Math.min(ally.stunTimer, 0.25);
            }
          }
        }
        if (aura.holdTheLineRadius && dist <= aura.holdTheLineRadius) {
          ally.activeBuffs.holdTheLine = true;
        }
      }
    }

    for (const t of this.towers) {
      if (t.lowMoraleTimer > 0) {
        t.lowMoraleTimer = Math.max(0, t.lowMoraleTimer - (1 + (t.activeBuffs.moraleClearRate ?? 0)) * dt);
      }
      if (t.maxShield > 0 && t.shield < t.maxShield) {
        t.shield = Math.min(t.maxShield, t.shield + Math.max(55, t.maxShield * 0.1) * dt);
      } else if (t.maxShield === 0) {
        t.shield = Math.max(0, t.shield - 40 * dt);
      }
    }
  }

  private updateTowers(dt: number) {
    for (let i = this.towers.length - 1; i >= 0; i--) {
      const t = this.towers[i];
      const def = getTowerById(t.defId)!;

      // Ability cooldowns (accelerated by Chronosphere aura)
      const cdSpeed = 1 + (t.activeBuffs.cooldownSpeedPct ?? 0);
      for (const k of Object.keys(t.abilityCooldowns)) {
        if (t.abilityCooldowns[k] > 0) {
          t.abilityCooldowns[k] = Math.max(0, t.abilityCooldowns[k] - dt * cdSpeed);
        }
      }

      if (t.isCloakedTimer > 0) t.isCloakedTimer = Math.max(0, t.isCloakedTimer - dt);
      if (t.barrageLockdownTimer && t.barrageLockdownTimer > 0) {
        t.barrageLockdownTimer = Math.max(0, t.barrageLockdownTimer - dt);
      }
      if (t.dreadCurseTimer && t.dreadCurseTimer > 0) {
        t.dreadCurseTimer = Math.max(0, t.dreadCurseTimer - dt);
      }
      if (t.steamExtinguishTimer && t.steamExtinguishTimer > 0) {
        t.steamExtinguishTimer = Math.max(0, t.steamExtinguishTimer - dt);
      }

      // Chief Engineer boost -> 120s Disabled Lockout
      if (t.engineerBoostTimer > 0) {
        t.engineerBoostTimer -= dt;
        if (t.engineerBoostTimer <= 0) {
          t.engineerBoostTimer = 0;
          t.disabledLockTimer = 120;
          t.beamTargetId = null;
          this.addFloatingText(t.x, t.y - 22, 'LOCKED & DISABLED (2:00)', '#F43F5E');
          soundEngine.playAlert();
        }
      }

      if (t.disabledLockTimer > 0) {
        t.disabledLockTimer = Math.max(0, t.disabledLockTimer - dt);
        t.beamTargetId = null;
        if (t.disabledLockTimer <= 0) {
          this.addFloatingText(t.x, t.y - 20, 'FACTORY ONLINE', '#10B981');
        }
        continue;
      }

      // Rebuilding state
      if (t.rebuildTimer > 0) {
        t.rebuildTimer -= dt;
        if (t.rebuildTimer <= 0) {
          t.rebuildTimer = 0;
          t.hp = t.maxHp;
          t.stunTimer = 0;
          this.addFloatingText(t.x, t.y - 16, 'REBUILT', '#38BDF8');
        }
        continue;
      }

      // Frostpunk Cold / Blizzard Chill (scaled by temp drop toward -120°C & Heat Power Tier; irreversible at 100%)
      if (this.realm === 'frostpunk') {
        const temp = this.coldStageTemp;
        if (t.permanentlyFrozen || t.chillLevel >= 100) {
          t.chillLevel = 100;
          if (!t.permanentlyFrozen) {
            t.permanentlyFrozen = true;
            this.addFloatingText(t.x, t.y - 24, 'FROZEN SOLID · LOCKED FOREVER!', '#7DD3FC');
            soundEngine.playAlert();
          }
        } else {
          const freezeImmune =
            def.id === 'automaton_factory' ||
            def.id === 'steam_hub' ||
            (def.id === 'thermal_mortar' && t.bottomLevel >= 3);
          if (t.isWarm || this.overdriveActiveTimer > 0 || freezeImmune || temp >= 0) {
            t.chillLevel = Math.max(0, t.chillLevel - 38 * dt);
          } else if (this.phase === 'WAVE_ACTIVE') {
            const heatTier = this.getHeatPowerTier();
            const heatReduction = 1 - Math.min(0.45, (heatTier - 1) * 0.15);
            const baseRate =
              temp <= -120 ? 11.5 : temp <= -80 ? 6.2 : temp <= -50 ? 3.8 : this.isStormWave ? 8.5 : 2.1;
            t.chillLevel = Math.min(100, t.chillLevel + baseRate * heatReduction * dt);
            if (t.chillLevel >= 100) {
              t.permanentlyFrozen = true;
              this.addFloatingText(t.x, t.y - 24, 'FROZEN SOLID · LOCKED FOREVER!', '#7DD3FC');
              soundEngine.playAlert();
            }
          } else {
            t.chillLevel = Math.max(0, t.chillLevel - 8 * dt);
          }
        }
      }

      // Radiation Cloud DoT & Burn DoT on tower
      if (t.radiationTimer && t.radiationTimer > 0) {
        t.radiationTimer = Math.max(0, t.radiationTimer - dt);
        if (t.activeBuffs.uberTimer <= 0) {
          this.applyDamageToTower(t, Math.max(25, t.maxHp * 0.032) * dt);
          if (t.hp <= 0 && t.rebuildTimer <= 0) {
            this.handleTowerDowned(t, i);
            continue;
          }
        }
      }
      if (t.burnTimer > 0) {
        t.burnTimer -= dt;
        if (t.activeBuffs.uberTimer <= 0) {
          this.applyDamageToTower(t, t.burnDps * dt);
          if (t.hp <= 0 && t.rebuildTimer <= 0) {
            this.handleTowerDowned(t, i);
            continue;
          }
        }
      }

      if (t.permanentlyFrozen || t.chillLevel >= 100) {
        t.chillLevel = 100;
        t.permanentlyFrozen = true;
        t.beamTargetId = null;
        t.beamRampTime = 0;
        continue;
      }

      if (t.timeBubbleTimer && t.timeBubbleTimer > 0) {
        t.timeBubbleTimer = Math.max(0, t.timeBubbleTimer - dt);
        t.beamTargetId = null;
        t.beamRampTime = 0;
        continue;
      }

      if (t.stunTimer > 0) {
        t.stunTimer = Math.max(0, t.stunTimer - dt);
        t.beamTargetId = null;
        t.beamRampTime = 0;
        continue;
      }

      // Aviator flies a figure-8, or pursues an enemy in range with out-in-out passes.
      if (def.id === 'aviator') {
        this.flyAviator(t, dt);
      } else if (def.terrainType === 'Air' || t.isOrbitalStationMode) {
        // Air Patrol subtle hover/orbit
        const orbitRadius = def.id === 'aviator' ? 42 : def.id === 'scout_balloon' ? 5 : def.id === 'omega_hangar' || def.id === 'tiqqun' ? 8 : 12;
        const speed = def.id === 'aviator' ? 1.6 : def.id === 'scout_balloon' ? 0.45 : 0.75;
        t.patrolAngle += speed * dt;
        t.x = t.orbitCenterX + Math.cos(t.patrolAngle) * orbitRadius;
        t.y = t.orbitCenterY + Math.sin(t.patrolAngle) * orbitRadius;
      }

      // Boneyard AC-130 Ammo Reloads, Stress Decay & Orbital Spooky Maintenance
      if (t.defId === 'boneyard' && t.boneyardState) {
        const bs = t.boneyardState;
        bs.airframeStress = Math.max(0, bs.airframeStress - 3.0 * dt);
        if (bs.planesDestroyedTimer > 0) bs.planesDestroyedTimer = Math.max(0, bs.planesDestroyedTimer - dt);
        if (bs.minigunReloadTimer > 0) {
          bs.minigunReloadTimer = Math.max(0, bs.minigunReloadTimer - dt);
          if (bs.minigunReloadTimer <= 0) bs.minigunAmmo = bs.minigunMaxAmmo;
        }
        if (bs.cannon20ReloadTimer > 0) {
          bs.cannon20ReloadTimer = Math.max(0, bs.cannon20ReloadTimer - dt);
          if (bs.cannon20ReloadTimer <= 0) bs.cannon20Ammo = bs.cannon20MaxAmmo;
        }
        if (bs.howitzer130ReloadTimer > 0) {
          bs.howitzer130ReloadTimer = Math.max(0, bs.howitzer130ReloadTimer - dt);
          if (bs.howitzer130ReloadTimer <= 0) bs.howitzer130Ammo = bs.howitzer130MaxAmmo;
        }
        if (t.topLevel >= 1 && !this.units.some((u) => u.ownerTowerUid === t.uid && u.unitRole === 'ac130')) {
          this.units.push({
            uid: nextUid('ac130'),
            ownerTowerUid: t.uid,
            name: 'Boneyard AC-130 Spooky',
            x: bs.orbitCenter?.x ?? t.x,
            y: bs.orbitCenter?.y ?? t.y,
            hp: 4200 + t.topLevel * 900,
            maxHp: 4200 + t.topLevel * 900,
            speed: 145,
            damage: 95,
            fireRate: 6.5,
            fireCooldown: 0,
            range: 270,
            splashRadius: 34,
            damageType: t.topLevel >= 5 ? 'Golden' : 'Explosive',
            stealthDetection: true,
            airTargeting: false,
            ignoreResistances: t.topLevel >= 4,
            stunDuration: 0,
            isFlying: true,
            unitLayer: 'air',
            flightAltitude: 15.5,
            aaEvasionPct: 0.35,
            unitRole: 'ac130',
            patrolAngle: 0,
            lastShotTime: -10,
            pathIndex: 0,
            waypointIndex: 0,
            color: '#F59E0B',
            size: 27,
            angle: 0,
          });
        }
      }

      const stats = this.getEffectiveTowerStats(t);

      // Steam Hub Top Path Scalding Steam Vents (pulsing AoE DoT + slow)
      if (stats.steamVentDps > 0 && this.phase === 'WAVE_ACTIVE') {
        t.steamVentTimer += dt;
        if (t.steamVentTimer >= 0.5) {
          t.steamVentTimer = 0;
          const ventRange = stats.warmthRadius || stats.range;
          let hitAny = false;
          for (const e of this.enemies) {
            if (!e.traits.includes('Flying') && Math.hypot(e.x - t.x, e.y - t.y) <= ventRange) {
              this.damageEnemy(e, stats.steamVentDps * 0.5, 'Fire', false, t, true);
              if (stats.steamVentSlowPct > 0) {
                e.slowPct = Math.max(e.slowPct, stats.steamVentSlowPct);
                e.slowTimer = Math.max(e.slowTimer, 1.0);
              }
              hitAny = true;
            }
          }
          if (hitAny) {
            this.spawnRing(t.x, t.y, ventRange * 0.85, '#FB923C');
          }
        }
      }

      // Mountaineer & Tactical Radar Stealth Reveal Pulse
      if (stats.flareRevealRadius > 0 && (this.phase === 'WAVE_ACTIVE' || t.defId === 'tactical_radar')) {
        t.flareTimer += dt;
        const revealCycle = t.defId === 'tactical_radar' ? 2.2 : 4.5;
        if (t.flareTimer >= revealCycle) {
          t.flareTimer = 0;
          const revRad = Math.max(stats.flareRevealRadius, stats.range);
          for (const e of this.enemies) {
            if (Math.hypot(e.x - t.x, e.y - t.y) <= revRad) {
              e.revealedTimer = Math.max(e.revealedTimer, 4.5);
            }
          }
          if (t.defId === 'tactical_radar') {
            this.effects.push({
              uid: nextUid('fx'),
              type: 'stealth_pulse',
              x: t.x,
              y: t.y,
              radius: revRad,
              color: '#10B981',
              life: 0.75,
              maxLife: 0.75,
            });
          }
        }
      }

      // Zeppelin Sensor Airship passive stealth reveal + radar pulse
      if (stats.zeppelinSensorConfig) {
        const zCfg = stats.zeppelinSensorConfig;
        for (const e of this.enemies) {
          if (zCfg.permanentReveal || Math.hypot(e.x - t.x, e.y - t.y) <= zCfg.radius + e.radius) {
            e.revealedTimer = Math.max(e.revealedTimer, 1.5);
          }
        }
        if (zCfg.pulseInterval && zCfg.pulseInterval > 0) {
          t.flareTimer += dt;
          if (t.flareTimer >= zCfg.pulseInterval) {
            t.flareTimer = 0;
            const pulseDur = zCfg.globalPulseDuration ?? 4.5;
            const pulseRad = zCfg.globalPulseDuration ? 9999 : zCfg.radius;
            for (const e of this.enemies) {
              if (Math.hypot(e.x - t.x, e.y - t.y) <= pulseRad) {
                e.revealedTimer = Math.max(e.revealedTimer, pulseDur);
              }
            }
            this.effects.push({
              uid: nextUid('fx'),
              type: 'stealth_pulse',
              x: t.x,
              y: t.y,
              radius: zCfg.globalPulseDuration ? 380 : zCfg.radius,
              color: '#38BDF8',
              life: 0.85,
              maxLife: 0.85,
            });
          }
        }
      }

      // Zeppelin Barrage Balloons zone
      if (stats.barrageBalloonConfig) {
        const bCfg = stats.barrageBalloonConfig;
        let existing = this.hazardZones.find((hz) => hz.ownerTowerUid === t.uid && hz.kind === 'barrage_balloon_zone');
        if (!existing) {
          this.hazardZones.push({
            uid: nextUid('hz'),
            kind: 'barrage_balloon_zone',
            x: t.x,
            y: t.y,
            radius: bCfg.radius,
            life: 2.0,
            maxLife: 2.0,
            damagePerSec: bCfg.dps,
            slowPct: bCfg.slowPct,
            resistanceStripPct: 0,
            groundDuration: bCfg.groundDuration,
            ownerTowerUid: t.uid,
          });
        } else {
          existing.radius = bCfg.radius;
          existing.damagePerSec = bCfg.dps;
          existing.slowPct = bCfg.slowPct;
          existing.groundDuration = bCfg.groundDuration;
          existing.life = 2.0;
        }
      }

      // Hydro Mine Field Oil Slick emitter
      if (stats.oilSlickConfig && this.phase === 'WAVE_ACTIVE') {
        const oCfg = stats.oilSlickConfig;
        let existing = this.hazardZones.find((hz) => hz.ownerTowerUid === t.uid && hz.kind === 'oil_spill');
        if (!existing) {
          const spot = getTrackPointsSample(this.map, t.x, t.y, Math.max(stats.range, 260));
          if (spot) {
            this.hazardZones.push({
              uid: nextUid('hz'),
              kind: 'oil_spill',
              x: spot.x,
              y: spot.y,
              radius: oCfg.radius,
              life: 16,
              maxLife: 16,
              damagePerSec: 0,
              burnDps: oCfg.burnDps,
              slowPct: oCfg.slowPct,
              resistanceStripPct: 0,
              spread: oCfg.spread,
              ownerTowerUid: t.uid,
            });
          }
        } else {
          existing.radius = oCfg.radius;
          existing.slowPct = oCfg.slowPct;
          existing.burnDps = oCfg.burnDps;
          existing.spread = oCfg.spread;
          if (existing.life < 4) existing.life = 12;
        }
      }

      // Stealth Interceptor Bottom Path Interceptor Drone Swarm zone
      if (stats.droneSwarmConfig && this.phase === 'WAVE_ACTIVE') {
        const dCfg = stats.droneSwarmConfig;
        const airTarget = this.enemies.find((e) => e.traits.includes('Flying') && Math.hypot(e.x - t.x, e.y - t.y) <= Math.max(stats.range, 260)) ?? this.enemies[0];
        let existing = this.hazardZones.find((hz) => hz.ownerTowerUid === t.uid && hz.kind === 'drone_swarm_zone');
        if (airTarget) {
          if (!existing) {
            this.hazardZones.push({
              uid: nextUid('hz'),
              kind: 'drone_swarm_zone',
              x: airTarget.x,
              y: airTarget.y,
              radius: 120,
              life: 1.5,
              maxLife: 1.5,
              damagePerSec: dCfg.damage,
              slowPct: 0,
              resistanceStripPct: 0,
              groundDuration: dCfg.stunAirDuration,
              ownerTowerUid: t.uid,
            });
          } else {
            existing.x += (airTarget.x - existing.x) * Math.min(1, dt * 4);
            existing.y += (airTarget.y - existing.y) * Math.min(1, dt * 4);
            existing.damagePerSec = dCfg.damage;
            existing.groundDuration = dCfg.stunAirDuration;
            existing.life = 1.5;
          }
        }
      }

      // Hangar Circle Patrol timer countdown
      if (t.patrolTargetTimer && t.patrolTargetTimer > 0) {
        t.patrolTargetTimer -= dt;
        if (t.patrolTargetTimer <= 0) {
          t.patrolTargetTimer = 0;
          t.patrolTargetX = undefined;
          t.patrolTargetY = undefined;
        }
      }

      // Independent Multi-Slot Spawner Logic + Staggered Wave Spawns
      if (!t.slotTimers) t.slotTimers = {};
      if (!t.pendingUnitSpawns) t.pendingUnitSpawns = [];

      if (this.phase === 'WAVE_ACTIVE') {
        for (let si = t.pendingUnitSpawns.length - 1; si >= 0; si--) {
          const ps = t.pendingUnitSpawns[si];
          ps.delay -= dt;
          if (ps.delay <= 0) {
            t.pendingUnitSpawns.splice(si, 1);
            const activeOwned = this.units.filter(
              (u) =>
                u.ownerTowerUid === t.uid &&
                (u.slotName ?? 'primary') === ps.slot &&
                (!u.lifeTimer || u.lifeTimer <= 0)
            ).length;
            if (activeOwned < ps.cfg.maxActiveUnits) {
              this.spawnAlliedUnit(t, ps.cfg);
            }
          }
        }

        if (stats.spawnSlots.length > 0 && !(t.defId === 'boneyard' && (t.boneyardState?.planesDestroyedTimer ?? 0) > 0)) {
          const soulBoost =
            stats.isSoulHarvester && (t.souls ?? 0) >= 2 ? 1.75 : 1.0;

          for (const slotCfg of stats.spawnSlots) {
            const slotKey = slotCfg.slot ?? 'primary';
            if (t.slotTimers[slotKey] === undefined) {
              t.slotTimers[slotKey] = slotCfg.initialDelay ?? Math.min(3.5, slotCfg.spawnInterval * 0.25);
            }
            t.slotTimers[slotKey] -= dt * soulBoost;
            const activeOwned = this.units.filter(
              (u) =>
                u.ownerTowerUid === t.uid &&
                (u.slotName ?? 'primary') === slotKey &&
                (!u.lifeTimer || u.lifeTimer <= 0)
            ).length;
            if (t.slotTimers[slotKey] <= 0) {
              if (activeOwned < slotCfg.maxActiveUnits) {
                if (stats.isSoulHarvester && (t.souls ?? 0) >= 2) {
                  t.souls = (t.souls ?? 0) - 2;
                }
                this.spawnAlliedUnit(t, slotCfg);
                const burstCount = Math.max(1, slotCfg.countPerSpawn ?? 1);
                const stagger = slotCfg.staggerDelay ?? 0.3;
                for (let b = 1; b < burstCount; b++) {
                  t.pendingUnitSpawns.push({
                    slot: slotKey,
                    cfg: slotCfg,
                    delay: b * stagger,
                    countLeft: 1,
                  });
                }
                t.slotTimers[slotKey] = slotCfg.spawnInterval;
              } else {
                t.slotTimers[slotKey] = 0.5;
              }
            }
          }
          t.spawnTimer = t.slotTimers[stats.spawnSlots[0].slot ?? 'primary'] ?? 0;
        }
      }

      // Mine Layer logic
      if (stats.mineConfig) {
        t.mineTimer -= dt;
        const activeMines = this.mines.filter((m) => m.ownerTowerUid === t.uid).length;
        if (t.mineTimer <= 0 && activeMines < stats.mineConfig.maxMines) {
          let spot: { x: number; y: number } | null = getTrackPointsSample(
            this.map,
            t.x,
            t.y,
            t.defId === 'hydro_mine_field' ? Math.max(stats.range, 260) : stats.range
          );
          if (stats.mineConfig.homingHeavy) {
            // Homing: seek the toughest heavy (3,000+ max HP) ground enemy in range.
            let heavy: ActiveEnemy | null = null;
            for (const e of this.enemies) {
              if (e.traits.includes('Flying') || e.maxHp < 3000) continue;
              if (Math.hypot(e.x - t.x, e.y - t.y) > stats.range) continue;
              if (!heavy || e.maxHp > heavy.maxHp) heavy = e;
            }
            if (heavy) spot = { x: heavy.x, y: heavy.y };
          }
          if (spot) {
            const homing = Boolean(stats.mineConfig.homingHeavy);
            this.mines.push({
              fromX: t.x,
              fromY: t.y,
              flightTime: homing ? 0.45 : 0,
              flightElapsed: homing ? 0 : undefined,
              bonusCash: stats.mineConfig.bonusCash ?? 0,
              bonusCashMinHits: stats.mineConfig.bonusCashMinHits ?? 0,
              uid: nextUid('mine'),
              ownerTowerUid: t.uid,
              x: homing ? t.x : spot.x,
              y: homing ? t.y : spot.y,
              toX: spot.x,
              toY: spot.y,
              damage: stats.mineConfig.damage,
              splashRadius: stats.mineConfig.splashRadius,
              stunDuration: stats.mineConfig.stunDuration ?? 0,
              damageType: stats.mineConfig.damageType,
              ignoreResistances: Boolean(stats.mineConfig.ignoreResistances),
              color: def.visualConfig.accentColor,
            });
            t.mineTimer = stats.mineConfig.spawnInterval;
          } else {
            t.mineTimer = 1.0;
          }
        }
      }

      // Arc Scientist: unit repair + bio-tether beam tracking
      if (t.defId === 'arc_scientist') {
        if (stats.repairBeamPerSec > 0) {
          for (const u of this.units) {
            if (!u.isDropship && !u.stationary && u.hp < u.maxHp && Math.hypot(u.x - t.x, u.y - t.y) <= stats.range) {
              u.hp = Math.min(u.maxHp, u.hp + stats.repairBeamPerSec * dt);
            }
          }
        }
        const linkedTarget = t.linkedTargetUid ? this.towers.find((x) => x.uid === t.linkedTargetUid && x.rebuildTimer <= 0) : undefined;
        t.lastBeamTargets = linkedTarget && Math.hypot(linkedTarget.x - t.x, linkedTarget.y - t.y) <= stats.range + 40
          ? [{ x: linkedTarget.x, y: linkedTarget.y }]
          : [];
      }

      // Medical Automaton: multi-target Serum repair beams (towers + units + Barricade Wall)
      if (stats.repairBeamCount > 0 && stats.repairBeamPerSec > 0) {
        const beamTargets: { x: number; y: number }[] = [];
        const damagedTowers = this.towers
          .filter((ally) => {
            if (ally.uid === t.uid || ally.rebuildTimer > 0) return false;
            const aDef = getTowerById(ally.defId);
            if (aDef?.baseStats.noHeal) return false;
            const hasDebuff = Boolean(ally.burnTimer > 0 || (ally.radiationTimer ?? 0) > 0 || (ally.dreadCurseTimer ?? 0) > 0 || ally.stunTimer > 0);
            const needsHeal = ally.hp < ally.maxHp || (ally.maxShield > 0 && ally.shield < ally.maxShield) || hasDebuff;
            return needsHeal && Math.hypot(ally.x - t.x, ally.y - t.y) <= stats.range;
          })
          .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp));

        for (const ally of damagedTowers) {
          if (beamTargets.length >= stats.repairBeamCount) break;
          ally.hp = Math.min(ally.maxHp, ally.hp + stats.repairBeamPerSec * dt);
          if (ally.maxShield > 0) {
            ally.shield = Math.min(ally.maxShield, ally.shield + stats.repairBeamPerSec * 0.65 * dt);
          }
          ally.burnTimer = 0;
          ally.radiationTimer = 0;
          ally.dreadCurseTimer = 0;
          ally.stunTimer = Math.min(ally.stunTimer, 0.15);
          beamTargets.push({ x: ally.x, y: ally.y });
        }

        if (beamTargets.length < stats.repairBeamCount) {
          const damagedUnits = this.units
            .filter((u) => !u.isDropship && !u.stationary && u.hp < u.maxHp && Math.hypot(u.x - t.x, u.y - t.y) <= stats.range)
            .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp));
          for (const u of damagedUnits) {
            if (beamTargets.length >= stats.repairBeamCount) break;
            u.hp = Math.min(u.maxHp, u.hp + stats.repairBeamPerSec * dt);
            beamTargets.push({ x: u.x, y: u.y });
          }
        }

        if (
          this.eventId === 'event_fp_refugees' &&
          this.barricadeWallMaxHp > 0 &&
          this.barricadeWallHp < this.barricadeWallMaxHp &&
          stats.repairWallPerSec > 0 &&
          Math.hypot(this.barricadeWallX - t.x, this.barricadeWallY - t.y) <= stats.range + 90
        ) {
          this.barricadeWallHp = Math.min(this.barricadeWallMaxHp, this.barricadeWallHp + stats.repairWallPerSec * dt);
          if (beamTargets.length < stats.repairBeamCount) {
            beamTargets.push({ x: this.barricadeWallX, y: this.barricadeWallY });
          }
        }
        t.lastBeamTargets = beamTargets;
      }

      // Snowpiercer / The Titan Frost Shield refresh aura on friendly units in range
      if (stats.frostShieldAmount > 0 && (t.defId === 'snowpiercer' || t.defId === 'the_titan')) {
        for (const u of this.units) {
          if (u.isDropship || u.stationary || u.isCoalSled) continue;
          if (Math.hypot(u.x - t.x, u.y - t.y) <= Math.max(stats.range, 210)) {
            const cap = Math.max(u.maxShield ?? 0, stats.frostShieldAmount);
            u.maxShield = cap;
            u.shield = Math.min(cap, (u.shield ?? 0) + Math.max(45, stats.frostShieldAmount * 0.18) * dt);
            u.shieldSlowOnBreak = Math.max(u.shieldSlowOnBreak ?? 0, 0.35);
          }
        }
      }

      // Combat targeting & firing (pure spawners / Tactical Radar / Arc Scientist / Medical Automaton skip)
      if (!stats.canTowerAttack || stats.damage <= 0 || stats.fireRate <= 0) continue;

      const target = this.pickTargetForTower(t, stats);
      if (!target) {
        t.beamTargetId = null;
        t.beamRampTime = 0;
        t.fireCooldown = Math.max(0, t.fireCooldown - dt);
        continue;
      }

      t.angle = Math.atan2(target.y - t.y, target.x - t.x);

      // Continuous beam (Refractor, Phaser, Golden Juggernaut top path, Soul Harbinger)
      if (stats.isContinuousBeam) {
        if (t.beamTargetId === target.uid) {
          t.beamRampTime += dt;
        } else {
          t.beamTargetId = target.uid;
          t.beamRampTime = 0;
        }
        const rampProgress = Math.min(1, t.beamRampTime / 3.2);
        const mult = 1 + (stats.beamRampMaxMult - 1) * rampProgress;

        t.fireCooldown -= dt;
        if (t.fireCooldown <= 0) {
          t.fireCooldown = 1 / stats.fireRate;
          const soulBonus =
            stats.isSoulHarvester && (t.souls ?? 0) > 0
              ? 1 + Math.min(1.0, (t.souls ?? 0) * 0.02)
              : 1.0;
          const tickDmg = Math.round(stats.damage * mult * soulBonus);
          this.damageEnemy(target, tickDmg, stats.damageType, stats.ignoreResistances, t);
          this.applyOnHitDebuffs(target, stats);
          // Phaser overheat burst: a fully ramped beam that kills its target detonates.
          const beamBase = getTowerById(t.defId)?.baseStats;
          if (target.hp <= 0 && beamBase?.deathBurstRadius && t.beamRampTime >= 3.2) {
            const burstRad = beamBase.deathBurstRadius;
            for (const other of this.enemies) {
              if (other.uid !== target.uid && Math.hypot(other.x - target.x, other.y - target.y) <= burstRad) {
                this.damageEnemy(other, Math.round(tickDmg * (beamBase.deathBurstMult ?? 2)), stats.damageType, stats.ignoreResistances, t);
                this.applyOnHitDebuffs(other, stats);
              }
            }
            this.effects.push({
              uid: nextUid('fx'), type: 'shockwave', x: target.x, y: target.y, radius: burstRad,
              color: '#F97316', life: 0.35, maxLife: 0.35,
            });
            this.addFloatingText(target.x, target.y - 18, 'OVERHEAT BURST', '#FB923C');
            t.beamTargetId = null;
            t.beamRampTime = 0;
          }
          // Chain siphon (Soul Harbinger 3-0+)
          if (stats.pierceCount > 1) {
            let chains = 0;
            for (const other of this.enemies) {
              if (
                other.uid !== target.uid &&
                Math.hypot(other.x - target.x, other.y - target.y) <= 135 &&
                chains < stats.pierceCount - 1
              ) {
                chains++;
                this.damageEnemy(other, Math.round(tickDmg * 0.65), stats.damageType, stats.ignoreResistances, t);
                this.applyOnHitDebuffs(other, stats);
              }
            }
          }
          // Soul Nova burst at 25+ Souls
          if (stats.isSoulHarvester && (t.souls ?? 0) >= 25 && Math.random() < 0.25) {
            for (const other of this.enemies) {
              if (Math.hypot(other.x - target.x, other.y - target.y) <= 95) {
                this.damageEnemy(other, Math.round(tickDmg * 1.4), stats.damageType, true, t);
              }
            }
            this.effects.push({
              uid: nextUid('fx'),
              type: 'soul_nova',
              x: target.x,
              y: target.y,
              radius: 95,
              color: '#E879F9',
              life: 0.4,
              maxLife: 0.4,
            });
          }
          if (stats.splashRadius > 0) {
            for (const other of this.enemies) {
              if (other.uid !== target.uid && Math.hypot(other.x - target.x, other.y - target.y) <= stats.splashRadius) {
                this.damageEnemy(other, Math.round(tickDmg * 0.55), stats.damageType, stats.ignoreResistances, t);
              }
            }
          }
          soundEngine.playLaser();
        }
        continue;
      }

      // Standard / Burst / Melee / Lightning Arc Firing
      t.fireCooldown -= dt;
      if (t.fireCooldown <= 0) {
        t.fireCooldown = 1 / stats.fireRate;
        t.lastShotTime = this.simTime;
        t.lastTargetX = target.x;
        t.lastTargetY = target.y;
        t.shotCounter = (t.shotCounter ?? 0) + 1;

        let shotDmg =
          stats.bossDamageMult > 1 && target.traits.includes('Boss')
            ? Math.round(stats.damage * stats.bossDamageMult)
            : stats.damage;
        if (stats.flyerDamageMult > 1 && target.traits.includes('Flying')) {
          shotDmg = Math.round(shotDmg * stats.flyerDamageMult);
        }

        const linePierce = getTowerById(t.defId)?.baseStats.linePierce ?? 0;
        if (linePierce > 0) {
          this.fireRailLine(t, target, shotDmg, stats, linePierce);
        } else if (stats.isMelee) {
          this.damageEnemy(target, shotDmg, stats.damageType, stats.ignoreResistances, t);
          this.applyOnHitDebuffs(target, stats);
          if (stats.splashRadius > 0) {
            for (const other of this.enemies) {
              if (
                other.uid !== target.uid &&
                Math.hypot(other.x - target.x, other.y - target.y) <= stats.splashRadius
              ) {
                const otherDmg =
                  stats.bossDamageMult > 1 && other.traits.includes('Boss')
                    ? Math.round(stats.damage * stats.bossDamageMult * 0.7)
                    : Math.round(stats.damage * 0.7);
                this.damageEnemy(other, otherDmg, stats.damageType, stats.ignoreResistances, t);
                this.applyOnHitDebuffs(other, stats);
              }
            }
            this.effects.push({
              uid: nextUid('fx'),
              type: 'shockwave',
              x: target.x,
              y: target.y,
              radius: stats.splashRadius,
              color: '#F97316',
              life: 0.3,
              maxLife: 0.3,
            });
          } else if (t.defId === 'mountain_climber' && t.topLevel >= 2) {
            // Visible Cryo-Grapple tether line
            this.effects.push({
              uid: nextUid('fx'),
              type: 'grapple',
              x: t.x,
              y: t.y,
              x2: target.x,
              y2: target.y,
              radius: 2,
              color: '#38BDF8',
              life: 0.22,
              maxLife: 0.22,
            });
          }
          soundEngine.playShoot(stats.splashRadius > 0);
        } else if (stats.isLightningArc) {
          this.damageEnemy(target, shotDmg, stats.damageType, stats.ignoreResistances, t);
          this.applyOnHitDebuffs(target, stats);
          const hitUids = new Set<string>([target.uid]);
          if (stats.splashRadius > 0) {
            for (const other of this.enemies) {
              if (
                other.uid !== target.uid &&
                Math.hypot(other.x - target.x, other.y - target.y) <= stats.splashRadius
              ) {
                this.damageEnemy(
                  other,
                  Math.round(shotDmg * 0.55),
                  stats.damageType,
                  stats.ignoreResistances,
                  t
                );
                this.applyOnHitDebuffs(other, stats);
              }
            }
          }
          this.effects.push({
            uid: nextUid('fx'),
            type: 'lightning',
            x: t.x,
            y: t.y,
            x2: target.x,
            y2: target.y,
            radius: stats.splashRadius || 28,
            color: stats.damageType === 'Golden' ? '#FACC15' : '#38BDF8',
            life: 0.19,
            maxLife: 0.19,
          });
          // Chain Lightning Arcs across up to pierceCount targets (e.g. Wardenclyffe Spire 12-target lightning)
          let prevChain = target;
          const maxChains = Math.max(0, (stats.pierceCount ?? 1) - 1);
          for (let c = 0; c < maxChains; c++) {
            let nextChain: ActiveEnemy | null = null;
            let bestDist = 175;
            for (const candidate of this.enemies) {
              if (hitUids.has(candidate.uid)) continue;
              if (candidate.traits.includes('Flying') && !stats.airTargeting) continue;
              const d = Math.hypot(candidate.x - prevChain.x, candidate.y - prevChain.y);
              if (d <= bestDist) {
                bestDist = d;
                nextChain = candidate;
              }
            }
            if (!nextChain) break;
            hitUids.add(nextChain.uid);
            this.damageEnemy(
              nextChain,
              Math.round(shotDmg * 0.65),
              stats.damageType,
              stats.ignoreResistances,
              t
            );
            this.applyOnHitDebuffs(nextChain, stats);
            this.effects.push({
              uid: nextUid('fx'),
              type: 'lightning',
              x: prevChain.x,
              y: prevChain.y,
              x2: nextChain.x,
              y2: nextChain.y,
              radius: 20,
              color: stats.damageType === 'Golden' ? '#FACC15' : '#38BDF8',
              life: 0.19,
              maxLife: 0.19,
            });
            prevChain = nextChain;
          }
          soundEngine.playTeslaZap();
        } else if (stats.multiLockCount > 1) {
          // Evolved Missile Trooper multi-lock: fire homing missiles at up to multiLockCount distinct targets!
          const globalRange = Boolean(stats.mapWideRange || stats.range >= 999);
          const candidates = this.enemies.filter((e) => {
            if (e.traits.includes('Stealth') && !stats.stealthDetection && e.revealedTimer <= 0) return false;
            const isEffFlying = e.traits.includes('Flying') && !(e.groundedTimer && e.groundedTimer > 0);
            if (isEffFlying && !stats.airTargeting) return false;
            if (!e.traits.includes('Flying') && stats.groundTargeting === false) return false;
            return globalRange || Math.hypot(e.x - t.x, e.y - t.y) <= stats.range + e.radius;
          });
          candidates.sort((a, b) => (a.uid === target.uid ? -1 : b.uid === target.uid ? 1 : b.distanceTraveled - a.distanceTraveled));
          const lockTargets = candidates.slice(0, stats.multiLockCount);
          for (const lockE of lockTargets) {
            this.projectiles.push({
              uid: nextUid('prj'),
              fromX: t.x,
              fromY: t.y,
              x: t.x + Math.cos(t.angle) * 14,
              y: t.y + Math.sin(t.angle) * 14,
              targetId: lockE.uid,
              targetX: lockE.x,
              targetY: lockE.y,
              speed: 520,
              damage: shotDmg,
              damageType: stats.damageType,
              splashRadius: stats.splashRadius,
              ignoreResistances: stats.ignoreResistances,
              ownerTowerUid: t.uid,
              color: def.visualConfig.accentColor,
              radius: 5,
              slowPct: stats.slowPct,
              slowDuration: stats.slowDuration,
              freezeDuration: stats.freezeDuration,
              stunDuration: stats.stunDuration,
              burnDps: stats.burnDps,
              burnDuration: stats.burnDuration || 3.5,
              poisonDps: stats.poisonDps,
              poisonDuration: stats.poisonDuration || 4.0,
              resistanceStripPct: stats.resistanceStripPct,
              bountyPerKill: stats.bountyPerKill,
              antiHealDuration: stats.antiHealDuration,
              flyerDamageMult: stats.flyerDamageMult,
              slowsEnemyAttackPct: stats.slowsEnemyAttackPct,
              microRewindChance: stats.microRewindChance,
              pausesEnemyRegen: stats.pausesEnemyRegen,
            });
          }
          soundEngine.playShoot(true);
        } else {
          const burst = Math.max(1, stats.burstCount);
          for (let b = 0; b < burst; b++) {
            const spreadAngle = burst > 1 ? (b - (burst - 1) / 2) * 0.1 : 0;
            const dist = Math.hypot(target.x - t.x, target.y - t.y);
            const aimX = t.x + Math.cos(t.angle + spreadAngle) * dist;
            const aimY = t.y + Math.sin(t.angle + spreadAngle) * dist;

            const isLaser = stats.damageType === 'Laser' || stats.damageType === 'Golden';
            if (isLaser && stats.splashRadius === 0) {
              this.damageEnemy(target, shotDmg, stats.damageType, stats.ignoreResistances, t);
              this.applyOnHitDebuffs(target, stats);
              this.effects.push({
                uid: nextUid('fx'),
                type: 'tracer',
                x: t.x,
                y: t.y,
                x2: target.x,
                y2: target.y,
                radius: 2.5,
                color: stats.damageType === 'Golden' ? '#FACC15' : '#38BDF8',
                life: 0.11,
                maxLife: 0.11,
              });
              soundEngine.playLaser();
            } else {
              // Chrono-Sentinel 5-0 Time Fracture every 4th shot
              const isFracture = t.defId === 'chrono_sentinel' && t.topLevel >= 5 && (t.shotCounter ?? 0) % 4 === 0;
              this.projectiles.push({
                uid: nextUid('prj'),
                fromX: t.x,
                fromY: t.y,
                x: t.x + Math.cos(t.angle) * 14,
                y: t.y + Math.sin(t.angle) * 14,
                targetId: target.uid,
                targetX: aimX + (stats.volleyScatter ? (Math.random() * 2 - 1) * stats.volleyScatter : 0),
                targetY: aimY + (stats.volleyScatter ? (Math.random() * 2 - 1) * stats.volleyScatter : 0),
                speed: stats.damageType === 'Explosive' ? 420 : t.defId === 'thermal_mortar' ? 340 : 650,
                damage: isFracture ? shotDmg * 2 : shotDmg,
                damageType: stats.damageType,
                splashRadius: stats.splashRadius,
                ignoreResistances: stats.ignoreResistances,
                ownerTowerUid: t.uid,
                color: def.visualConfig.accentColor,
                radius: stats.damageType === 'Explosive' || t.defId === 'thermal_mortar' ? 5.5 : 3.5,
                slowPct: stats.slowPct,
                slowDuration: stats.slowDuration,
                freezeDuration: stats.freezeDuration,
                stunDuration: stats.stunDuration,
                burnDps: stats.burnDps,
                burnDuration: stats.burnDuration || 3.5,
                poisonDps: stats.poisonDps,
                poisonDuration: stats.poisonDuration || 4.0,
                resistanceStripPct: stats.resistanceStripPct,
                bountyPerKill: stats.bountyPerKill,
                antiHealDuration: stats.antiHealDuration,
                flyerDamageMult: stats.flyerDamageMult,
                slowsEnemyAttackPct: stats.slowsEnemyAttackPct,
                microRewindChance: stats.microRewindChance,
                pausesEnemyRegen: stats.pausesEnemyRegen,
                parabolicSlagDuration: stats.parabolicSlagDuration,
                shrapnelZoneDuration: stats.shrapnelZoneDuration,
                radiationCloudDuration: stats.radiationCloudDuration,
              });
              if (stats.fireRate >= 8) {
                soundEngine.playMinigun();
              } else {
                soundEngine.playShoot(stats.damageType === 'Explosive' || t.defId === 'thermal_mortar');
              }
            }
          }
        }

        // Mobster reload cash mechanic
        if (stats.reloadCash > 0) {
          t.reloadShotCounter += 1;
          if (t.reloadShotCounter >= 8) {
            t.reloadShotCounter = 0;
            this.cash += stats.reloadCash;
            t.cashGenerated += stats.reloadCash;
            this.addFloatingText(t.x, t.y - 18, `+$${stats.reloadCash}`, '#FACC15');
          }
        }
      }
    }
  }

  /** Artillery: place the manual reticle (must be inside range). Returns false if out of range. */
  public setArtilleryZone(towerUid: string, x: number, y: number): boolean {
    const t = this.towers.find((tt) => tt.uid === towerUid);
    if (!t || !isArtilleryDef(t.defId)) return false;
    if (this.artilleryAutoUnlocked(t)) return false; // 5-2 / 2-5 use auto modes only
    const range = computeTowerStats(getTowerById(t.defId)!, t.topLevel, t.bottomLevel).range;
    if (Math.hypot(x - t.x, y - t.y) > range) return false;
    t.artilleryZone = { x, y };
    // Draw the reticle as a glowing ring, reusing the patrol-circle hazard renderer.
    this.hazardZones = this.hazardZones.filter((hz) => !(hz.ownerTowerUid === t.uid && hz.kind === 'patrol_circle'));
    this.hazardZones.push({
      uid: nextUid('hz'),
      kind: 'patrol_circle',
      x,
      y,
      radius: 60,
      life: 99999,
      maxLife: 99999,
      damagePerSec: 0,
      slowPct: 0,
      resistanceStripPct: 0,
      ownerTowerUid: t.uid,
    });
    return true;
  }

  /** Artillery: switch between manual and the auto modes (auto needs the 5-2 or 2-5 crosspath). */
  public setArtilleryMode(towerUid: string, mode: 'manual' | 'first' | 'strongest' | 'dense'): boolean {
    const t = this.towers.find((tt) => tt.uid === towerUid);
    if (!t || !isArtilleryDef(t.defId)) return false;
    if (mode !== 'manual' && !this.artilleryAutoUnlocked(t)) return false;
    if (mode === 'manual' && this.artilleryAutoUnlocked(t)) return false; // crosspath: auto only
    t.artilleryMode = mode;
    return true;
  }

  private artilleryAutoUnlocked(t: PlacedTower): boolean {
    return (t.topLevel === 5 && t.bottomLevel === 2) || (t.topLevel === 2 && t.bottomLevel === 5);
  }

  private pickArtilleryTarget(tower: PlacedTower, stats: ComputedTowerStats): ActiveEnemy | null {
    const mode = this.artilleryAutoUnlocked(tower) ? tower.artilleryMode ?? 'first' : 'manual';
    const inRange = (e: ActiveEnemy) => {
      if (Math.hypot(e.x - tower.x, e.y - tower.y) > stats.range) return false;
      if (e.traits.includes('Stealth') && !stats.stealthDetection && e.revealedTimer <= 0) return false;
      const isEffectivelyFlying = e.traits.includes('Flying') && !(e.groundedTimer && e.groundedTimer > 0);
      if (isEffectivelyFlying && !stats.airTargeting) return false;
      if (!e.traits.includes('Flying') && stats.groundTargeting === false) return false;
      return true;
    };
    if (mode === 'manual') {
      const z = tower.artilleryZone;
      if (!z) return null; // hold fire until a reticle is set
      let best: ActiveEnemy | null = null;
      let bestD = 70;
      for (const e of this.enemies) {
        if (!inRange(e)) continue;
        const d = Math.hypot(e.x - z.x, e.y - z.y);
        if (d <= bestD) { bestD = d; best = e; }
      }
      return best;
    }
    const candidates = this.enemies.filter(inRange);
    if (candidates.length === 0) return null;
    if (mode === 'strongest') return candidates.reduce((a, b) => (b.hp > a.hp ? b : a));
    if (mode === 'dense') {
      return candidates.reduce((a, b) => {
        const da = candidates.filter((o) => Math.hypot(o.x - a.x, o.y - a.y) <= 90).length;
        const db = candidates.filter((o) => Math.hypot(o.x - b.x, o.y - b.y) <= 90).length;
        return db > da ? b : a;
      });
    }
    // 'first': the enemy furthest along its route
    return candidates.reduce((a, b) => (b.distanceTraveled > a.distanceTraveled ? b : a));
  }

  /** Aviator movement: figure-8 patrol, or an out-in-out pursuit of the nearest enemy in range. */
  private flyAviator(t: PlacedTower, dt: number) {
    const range = computeTowerStats(getTowerById(t.defId)!, t.topLevel, t.bottomLevel).range;
    const current = t.pursuitTargetUid ? this.enemies.find((e) => e.uid === t.pursuitTargetUid) : undefined;
    let target: ActiveEnemy | undefined =
      current && current.hp > 0 && Math.hypot(current.x - t.x, current.y - t.y) <= range * 1.2 ? current : undefined;
    if (!target) {
      let bestD = range;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - t.x, e.y - t.y);
        if (d <= bestD) { bestD = d; target = e; }
      }
    }
    if (target) {
      t.pursuitTargetUid = target.uid;
      t.pursuitClock = (t.pursuitClock ?? 0) + dt;
      const ph = t.pursuitClock * 1.4; // one out-in-out cycle every ~4.5s
      const dx = t.x - target.x;
      const dy = t.y - target.y;
      const d = Math.hypot(dx, dy) || 1;
      const ux = dx / d;
      const uy = dy / d;
      const radial = 110 + 70 * Math.sin(ph); // 40px (in) to 180px (out)
      const lateral = 45 * Math.sin(ph * 2); // S-curve across the target
      const px = target.x + ux * radial - uy * lateral;
      const py = target.y + uy * radial + ux * lateral;
      const ease = Math.min(1, dt * 3);
      t.x += (px - t.x) * ease;
      t.y += (py - t.y) * ease;
    } else {
      t.pursuitTargetUid = null;
      t.pursuitClock = 0;
      t.patrolAngle += 1.6 * dt;
      const th = t.patrolAngle;
      t.x = t.orbitCenterX + 70 * Math.sin(th);
      t.y = t.orbitCenterY + 40 * Math.sin(th) * Math.cos(th);
    }
  }

  private pickTargetForTower(tower: PlacedTower, stats: ComputedTowerStats): ActiveEnemy | null {
    if (isArtilleryDef(tower.defId)) return this.pickArtilleryTarget(tower, stats);
    const globalRange = Boolean(stats.mapWideRange || stats.range >= 999);
    const canHit = (e: ActiveEnemy) => {
      if (e.traits.includes('Stealth') && !stats.stealthDetection && e.revealedTimer <= 0) return false;
      const isEffectivelyFlying = e.traits.includes('Flying') && !(e.groundedTimer && e.groundedTimer > 0);
      if (isEffectivelyFlying && !stats.airTargeting) return false;
      if (!e.traits.includes('Flying') && stats.groundTargeting === false) return false;
      const d = Math.hypot(e.x - tower.x, e.y - tower.y);
      return globalRange || d <= stats.range + e.radius;
    };

    // Stealth Interceptor Top L1+: prioritizes strongest Flying enemy in range
    if (tower.defId === 'stealth_interceptor' && tower.topLevel >= 1) {
      let bestAir: ActiveEnemy | null = null;
      for (const e of this.enemies) {
        if (!e.traits.includes('Flying') || !canHit(e)) continue;
        if (!bestAir || e.hp > bestAir.hp) bestAir = e;
      }
      if (bestAir) return bestAir;
    }

    if (tower.targetMode === 'Random') {
      const candidates = this.enemies.filter(canHit);
      if (candidates.length === 0) return null;
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    let best: ActiveEnemy | null = null;
    for (const e of this.enemies) {
      if (!canHit(e)) continue;
      if (!best) {
        best = e;
        continue;
      }
      const d = Math.hypot(e.x - tower.x, e.y - tower.y);
      switch (tower.targetMode) {
        case 'First':
          if (e.distanceTraveled > best.distanceTraveled) best = e;
          break;
        case 'Last':
          if (e.distanceTraveled < best.distanceTraveled) best = e;
          break;
        case 'Strongest':
          if (e.hp > best.hp) best = e;
          break;
        case 'Weakest':
          if (e.hp < best.hp) best = e;
          break;
        case 'Closest':
          if (d < Math.hypot(best.x - tower.x, best.y - tower.y)) best = e;
          break;
      }
    }
    return best;
  }

  private buildWaterRoute(owner: PlacedTower): { x: number; y: number }[] | null {
    const navalZones = this.map.zones.filter((z) => z.type === 'Naval');
    if (navalZones.length === 0) return null;
    const sorted = [...navalZones].sort((a, b) => {
      const ax = (a.x ?? 0) + (a.w ? a.w * 0.5 : 0);
      const ay = (a.y ?? 0) + (a.h ? a.h * 0.5 : 0);
      const bx = (b.x ?? 0) + (b.w ? b.w * 0.5 : 0);
      const by = (b.y ?? 0) + (b.h ? b.h * 0.5 : 0);
      return Math.hypot(ax - owner.x, ay - owner.y) - Math.hypot(bx - owner.x, by - owner.y);
    });
    const z = sorted[0];
    if (z.shape === 'rect') {
      const x1 = (z.x ?? 0) + 18;
      const y1 = (z.y ?? 0) + 18;
      const x2 = Math.max(x1 + 24, (z.x ?? 0) + (z.w ?? 80) - 18);
      const y2 = Math.max(y1 + 24, (z.y ?? 0) + (z.h ?? 80) - 18);
      return [
        { x: x1, y: y1 },
        { x: x2, y: y1 },
        { x: x2, y: y2 },
        { x: x1, y: y2 },
      ];
    }
    const cx = z.x ?? owner.x;
    const cy = z.y ?? owner.y;
    const r = Math.max(24, (z.r ?? 60) * 0.65);
    const pts: { x: number; y: number }[] = [];
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      pts.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r });
    }
    return pts;
  }

  private spawnAlliedUnit(owner: PlacedTower, cfg: UnitSpawnConfig) {
    const pIdx = Math.floor(Math.random() * this.map.paths.length);
    const path = this.map.paths[pIdx];
    const exitPt = path[path.length - 1];
    const isMech = Boolean(cfg.isMech || /mech/i.test(cfg.unitName));
    const slotName = cfg.slot ?? 'primary';
    const unitLayer = cfg.unitLayer ?? (cfg.isFlying || cfg.isDropship ? 'air' : 'ground');
    if (cfg.isTrain) {
      soundEngine.playTrainWhistle();
    }

    // Water-only lane units (Attack Submarine, Surface Gunboat) cruise dedicated Naval water routes
    if (unitLayer === 'water') {
      const waterRoute = this.buildWaterRoute(owner);
      if (!waterRoute) return;
      const startPt = waterRoute[0];
      this.units.push({
        uid: nextUid('unit'),
        ownerTowerUid: owner.uid,
        slotName,
        name: cfg.unitName,
        x: startPt.x,
        y: startPt.y,
        hp: cfg.hp,
        maxHp: cfg.hp,
        speed: cfg.speed,
        damage: cfg.damage,
        fireRate: cfg.fireRate,
        fireCooldown: 0,
        range: cfg.range,
        splashRadius: cfg.splashRadius ?? 0,
        damageType: cfg.damageType,
        stealthDetection: Boolean(cfg.stealthDetection),
        airTargeting: Boolean(cfg.airTargeting),
        ignoreResistances: Boolean(cfg.ignoreResistances),
        stunDuration: cfg.stunDuration ?? 0,
        isFlying: false,
        unitLayer: 'water',
        isSubmerged: Boolean(cfg.isSubmerged),
        ignoreFirstHit: Boolean(cfg.ignoreFirstHit),
        firstHitIgnored: false,
        canHitSubmerged: Boolean(cfg.canHitSubmerged),
        waterRoute,
        waterWaypointIndex: 1 % waterRoute.length,
        unitRole: cfg.unitRole,
        lastShotTime: -10,
        pathIndex: pIdx,
        waypointIndex: 0,
        color: cfg.color,
        size: cfg.size,
        angle: 0,
      });
      return;
    }

    // Aircraft Carrier Bottom Path Landing Craft: land near shore closest to carrier + optional Beach Barrage
    if (owner.defId === 'aircraft_carrier' && slotName === 'marine') {
      const shorePt = this.findClosestTrackPoint(owner.x, owner.y);
      const ownerStats = this.getEffectiveTowerStats(owner);
      const lc = ownerStats.landingCraftConfig;
      if (lc?.beachBarrageDamage && lc.beachBarrageDamage > 0) {
        const bRad = lc.beachBarrageRadius ?? 95;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - shorePt.x, e.y - shorePt.y) <= bRad + e.radius) {
            this.damageEnemy(e, lc.beachBarrageDamage, 'Explosive', true, owner);
          }
        }
        this.effects.push({
          uid: nextUid('fx'),
          type: 'explosion',
          x: shorePt.x,
          y: shorePt.y,
          radius: bRad,
          color: '#F59E0B',
          life: 0.45,
          maxLife: 0.45,
        });
        soundEngine.playExplosion();
      }
      this.units.push({
        uid: nextUid('unit'),
        ownerTowerUid: owner.uid,
        slotName,
        name: cfg.unitName,
        x: shorePt.x,
        y: shorePt.y,
        hp: cfg.hp,
        maxHp: cfg.hp,
        speed: cfg.speed,
        damage: cfg.damage,
        fireRate: cfg.fireRate,
        fireCooldown: 0,
        range: cfg.range,
        splashRadius: cfg.splashRadius ?? 0,
        damageType: cfg.damageType,
        stealthDetection: Boolean(cfg.stealthDetection),
        airTargeting: Boolean(cfg.airTargeting),
        ignoreResistances: Boolean(cfg.ignoreResistances),
        stunDuration: cfg.stunDuration ?? 0,
        isFlying: false,
        unitLayer: 'ground',
        unitRole: cfg.unitRole,
        lastShotTime: -10,
        pathIndex: shorePt.pathIndex,
        waypointIndex: shorePt.waypointIndex,
        color: cfg.color,
        size: cfg.size,
        angle: Math.PI,
      });
      return;
    }

    // Hangar Bottom Path 0-2+: Periodic Orbital Drop Pod crashing onto enemy packs alongside Dropship runs
    if (owner.defId === 'hangar' && cfg.isDropship && owner.bottomLevel >= 2 && this.enemies.length > 0) {
      const targetEnemy = this.pickGlobalPriorityEnemy() ?? this.enemies[0];
      const railUnitName = owner.bottomLevel >= 3 ? 'Rail Guardian' : 'Rail Trooper';
      this.deployDropPod(owner, targetEnemy.x, targetEnemy.y, 900 + owner.bottomLevel * 350, 82, 2, railUnitName);
    }

    // GDA Dropship flies from Hangar to active enemy pack or midpoint of track, hovers firing, unloads squad
    if (cfg.isDropship) {
      const priority = this.enemies.length > 0 ? this.enemies[0] : null;
      const midPt = path[Math.floor(path.length * 0.5)];
      const dest = priority
        ? this.findClosestTrackPoint(priority.x, priority.y)
        : { x: midPt.x, y: midPt.y, pathIndex: pIdx, waypointIndex: Math.floor(path.length * 0.5) };

      this.units.push({
        uid: nextUid('unit'),
        ownerTowerUid: owner.uid,
        slotName,
        name: cfg.unitName,
        x: owner.x,
        y: owner.y,
        hp: cfg.hp,
        maxHp: cfg.hp,
        speed: cfg.speed,
        damage: cfg.damage,
        fireRate: cfg.fireRate,
        fireCooldown: 0,
        range: cfg.range,
        splashRadius: cfg.splashRadius ?? 30,
        damageType: cfg.damageType,
        stealthDetection: Boolean(cfg.stealthDetection),
        airTargeting: Boolean(cfg.airTargeting),
        ignoreResistances: Boolean(cfg.ignoreResistances),
        stunDuration: cfg.stunDuration ?? 0,
        isFlying: true,
        unitLayer: 'air',
        flightAltitude: cfg.flightAltitude ?? 8.5,
        isDropship: true,
        unitRole: 'dropship',
        hoverX: dest.x,
        hoverY: dest.y,
        hoverTimer: owner.bottomLevel >= 3 ? 5.0 : 4.0,
        isHovering: false,
        hasUnloaded: false,
        dropshipPayload: cfg.dropshipPayload,
        lastShotTime: -10,
        pathIndex: dest.pathIndex,
        waypointIndex: dest.waypointIndex,
        color: cfg.color,
        size: cfg.size,
        angle: Math.atan2(dest.y - owner.y, dest.x - owner.x),
      });
      return;
    }

    // Hangar, Sky Fortress, Aircraft Carrier, Boneyard, Evolved Hangar/Apache, Omega Hangar air units launch from owner tower
    const spawnAtBaseAir = Boolean(
      (cfg.isFlying || unitLayer === 'air') &&
        (owner.defId === 'hangar' ||
          owner.defId === 'sky_fortress' ||
          owner.defId === 'aircraft_carrier' ||
          owner.defId === 'valkyrie_super_gunship' ||
          owner.defId === 'boneyard' ||
          owner.defId === 'evolved_hangar' ||
          owner.defId === 'omega_hangar' ||
          owner.defId === 'evolved_helicopter' ||
          cfg.unitRole === 'ac130' ||
          cfg.unitRole === 'vtol' ||
          cfg.unitRole === 'gunship' ||
          cfg.unitRole === 'a10_warthog' ||
          cfg.unitRole === 'stealth_bomber' ||
          cfg.unitRole === 'sky_dreadnought' ||
          cfg.unitRole === 'orbital_interceptor')
    );
    // Compute Warden Spawner Buff & Frost Shield bonuses for spawned ground/rail/water units
    let spawnerHpMult = 1.0;
    let spawnerDmgMult = 1.0;
    let wardenBuffed = false;
    const isPrisonOrPolice = ['prison_spawner', 'warden', 'tactical_ops_center', 'barracks'].includes(owner.defId);
    for (const w of this.towers) {
      if (w.rebuildTimer > 0 || w.disabledLockTimer > 0 || w.chillLevel >= 100 || w.permanentlyFrozen) continue;
      const wDef = getTowerById(w.defId);
      if (!wDef) continue;
      const wStats = computeTowerStats(wDef, w.topLevel, w.bottomLevel);
      if (!wStats.spawnerBuffAura) continue;
      const inGlobalWarden = w.defId === 'warden' && w.bottomLevel >= 5;
      if (inGlobalWarden || Math.hypot(owner.x - w.x, owner.y - w.y) <= wStats.range + 90) {
        const pMult = isPrisonOrPolice ? (wStats.spawnerBuffAura.prisonBonusMult ?? 1.0) : 1.0;
        const hpM = 1 + ((wStats.spawnerBuffAura.hpMult ?? 1) - 1) * pMult;
        const dmgM = 1 + ((wStats.spawnerBuffAura.dmgMult ?? 1) - 1) * pMult;
        spawnerHpMult = Math.max(spawnerHpMult, hpM);
        spawnerDmgMult = Math.max(spawnerDmgMult, dmgM);
        wardenBuffed = true;
      }
    }

    const ownerStatsNow = this.getEffectiveTowerStats(owner);
    let frostShieldCap = ownerStatsNow.frostShieldAmount;
    for (const ft of this.towers) {
      if (ft.rebuildTimer > 0 || (ft.defId !== 'snowpiercer' && ft.defId !== 'the_titan')) continue;
      const fDef = getTowerById(ft.defId);
      if (!fDef) continue;
      const fStats = computeTowerStats(fDef, ft.topLevel, ft.bottomLevel);
      if (fStats.frostShieldAmount > 0 && Math.hypot(exitPt.x - ft.x, exitPt.y - ft.y) <= Math.max(fStats.range, 240)) {
        frostShieldCap = Math.max(frostShieldCap, fStats.frostShieldAmount);
      }
    }

    const finalHp = Math.round(cfg.hp * spawnerHpMult);
    const finalDmg = Math.round(cfg.damage * spawnerDmgMult);

    this.units.push({
      uid: nextUid('unit'),
      ownerTowerUid: owner.uid,
      slotName,
      name: cfg.unitName,
      x: spawnAtBaseAir ? owner.x : exitPt.x,
      y: spawnAtBaseAir ? owner.y : exitPt.y,
      hp: finalHp,
      maxHp: finalHp,
      shield: frostShieldCap > 0 ? frostShieldCap : 0,
      maxShield: frostShieldCap > 0 ? frostShieldCap : 0,
      shieldSlowOnBreak: frostShieldCap > 0 ? 0.35 : 0,
      isWardenBuffed: wardenBuffed,
      speed: cfg.speed,
      damage: finalDmg,
      fireRate: cfg.fireRate,
      fireCooldown: 0,
      range: cfg.range,
      splashRadius: cfg.splashRadius ?? 0,
      damageType: cfg.damageType,
      stealthDetection: Boolean(cfg.stealthDetection),
      airTargeting: Boolean(cfg.airTargeting),
      ignoreResistances: Boolean(cfg.ignoreResistances),
      stunDuration: cfg.stunDuration ?? 0,
      isFlying: Boolean(cfg.isFlying || unitLayer === 'air'),
      unitLayer,
      flightAltitude: cfg.flightAltitude,
      orbitRadius: cfg.orbitRadius,
      aaEvasionPct: cfg.aaEvasionPct,
      isKamikazeDrone: Boolean(cfg.isKamikazeDrone),
      isTrain: Boolean(cfg.isTrain),
      isMech,
      isAutomaton: Boolean(cfg.isAutomaton),
      isFourLegged: Boolean(cfg.isFourLegged),
      isSawblade: Boolean(cfg.isSawblade),
      isEngineer: Boolean(cfg.isEngineer),
      isLoyalGuard: Boolean(cfg.isLoyalGuard),
      isHoldingLine: false,
      stationary: Boolean(cfg.stationary),
      sentryOffset: cfg.stationary
        ? cfg.sentryOffset ?? { x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 30 }
        : undefined,
      unitRole: cfg.unitRole,
      patrolTargetX: owner.patrolTargetX,
      patrolTargetY: owner.patrolTargetY,
      patrolAngle: Math.random() * Math.PI * 2,
      resistanceStripPct: cfg.resistanceStripPct,
      warmthRadius: cfg.warmthRadius,
      explodeOnDeathDamage: cfg.explodeOnDeathDamage,
      explodeOnDeathRadius: cfg.explodeOnDeathRadius,
      repairPerSec: cfg.repairPerSec,
      revealsStealth: cfg.revealsStealth,
      burnDps: cfg.burnDps,
      immuneToFreeze: cfg.immuneToFreeze,
      immuneToStun: cfg.immuneToStun,
      lastShotTime: -10,
      pathIndex: pIdx,
      waypointIndex: path.length - 2,
      color: cfg.color,
      size: cfg.size,
      angle: Math.PI,
    });
  }

  private detonateUnitCore(u: AlliedUnit, owner?: PlacedTower) {
    if (!u.explodeOnDeathDamage || !u.explodeOnDeathRadius) return;
    for (const e of this.enemies) {
      if (Math.hypot(e.x - u.x, e.y - u.y) <= u.explodeOnDeathRadius + e.radius) {
        this.damageEnemy(e, u.explodeOnDeathDamage, 'Golden', true, owner);
      }
    }
    this.effects.push({
      uid: nextUid('fx'),
      type: 'explosion',
      x: u.x,
      y: u.y,
      radius: u.explodeOnDeathRadius,
      color: '#F59E0B',
      life: 0.55,
      maxLife: 0.55,
    });
    this.effects.push({
      uid: nextUid('fx'),
      type: 'shockwave',
      x: u.x,
      y: u.y,
      radius: u.explodeOnDeathRadius,
      color: '#FDE047',
      life: 0.45,
      maxLife: 0.45,
    });
    soundEngine.playExplosion();
  }

  private updateAlliedUnits(dt: number) {
    // Gather active Captains for Hold the Line aura (works in BOTH Standard TDX & Frostpunk!)
    const captains = this.towers.filter(
      (ct) => ct.defId === 'captain' && ct.rebuildTimer <= 0 && ct.disabledLockTimer <= 0 && ct.chillLevel < 100 && !ct.permanentlyFrozen
    );

    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      const path = this.map.paths[u.pathIndex] ?? this.map.paths[0];
      const owner = this.towers.find((t) => t.uid === u.ownerTowerUid);

      if (u.isCloakedTimer && u.isCloakedTimer > 0) {
        u.isCloakedTimer = Math.max(0, u.isCloakedTimer - dt);
      }

      if (u.lifeTimer !== undefined) {
        u.lifeTimer -= dt;
        if (u.lifeTimer <= 0) {
          this.units.splice(i, 1);
          continue;
        }
      }

      // Field Repair Drone / Steam Engineers repair nearby damaged towers (skipping noHeal towers)
      if (u.repairPerSec && u.repairPerSec > 0) {
        for (const t of this.towers) {
          const tDef = getTowerById(t.defId);
          if (t.rebuildTimer <= 0 && !tDef?.baseStats.noHeal && t.hp < t.maxHp && Math.hypot(t.x - u.x, t.y - u.y) <= 145) {
            t.hp = Math.min(t.maxHp, t.hp + u.repairPerSec * dt);
          }
        }
      }

      // Torch Militia or Depth-Charge Surface Boats reveal Stealth hostiles nearby
      if (u.revealsStealth || u.canHitSubmerged) {
        for (const e of this.enemies) {
          if (e.traits.includes('Stealth') && Math.hypot(e.x - u.x, e.y - u.y) <= Math.max(135, u.range)) {
            e.revealedTimer = Math.max(e.revealedTimer, 1.5);
          }
        }
      }

      // Pick valid target in weapon range
      const targetInRange =
        u.fireRate > 0 && u.damage > 0
          ? this.enemies.find((e) => {
              if (e.traits.includes('Stealth') && !u.stealthDetection && e.revealedTimer <= 0) return false;
              const isEffFlying = e.traits.includes('Flying') && !(e.groundedTimer && e.groundedTimer > 0);
              if (isEffFlying && !u.airTargeting) return false;
              return Math.hypot(e.x - u.x, e.y - u.y) <= u.range;
            })
          : undefined;

      // === STATIONARY SENTRIES: locked to the owner tower, fire on their own cooldown, expire with the tower ===
      if (u.stationary) {
        const ownerT = this.towers.find((t) => t.uid === u.ownerTowerUid);
        if (!ownerT) {
          this.units.splice(i, 1);
          continue;
        }
        const off = u.sentryOffset ?? { x: 0, y: 0 };
        u.x = ownerT.x + off.x;
        u.y = ownerT.y + off.y;
        if (u.overclockTimer && u.overclockTimer > 0) u.overclockTimer -= dt;
        if (targetInRange && u.fireRate > 0 && u.damage > 0) {
          u.angle = Math.atan2(targetInRange.y - u.y, targetInRange.x - u.x);
          u.fireCooldown = (u.fireCooldown ?? 0) - dt;
          if (u.fireCooldown <= 0) {
            const boost = u.overclockTimer && u.overclockTimer > 0 ? 1.5 : 1;
            this.damageEnemy(targetInRange, u.damage, u.damageType, u.ignoreResistances, ownerT);
            u.fireCooldown = 1 / (u.fireRate * boost);
          }
        } else {
          u.fireCooldown = Math.max(0, (u.fireCooldown ?? 0) - dt);
        }
        continue;
      }

      // === WATER-ONLY NAVAL LANE PATROL (Submarines & Surface Gunboats) ===
      if (u.unitLayer === 'water' && u.waterRoute && u.waterRoute.length > 0) {
        const wpIdx = (u.waterWaypointIndex ?? 0) % u.waterRoute.length;
        const wp = u.waterRoute[wpIdx];
        const dx = wp.x - u.x;
        const dy = wp.y - u.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= u.speed * dt + 4) {
          u.x = wp.x;
          u.y = wp.y;
          u.waterWaypointIndex = (wpIdx + 1) % u.waterRoute.length;
        } else {
          u.x += (dx / dist) * u.speed * dt;
          u.y += (dy / dist) * u.speed * dt;
          u.angle = Math.atan2(dy, dx);
        }
      } else if (u.isDropship && u.hoverX !== undefined && u.hoverY !== undefined) {
        // === GDA DROPSHIP BEHAVIOR: Fly to Hover Target -> Hover & Fire Covering Guns -> Unload Squad -> Exit ===
        if (!u.isHovering && !u.hasUnloaded) {
          const dx = u.hoverX - u.x;
          const dy = u.hoverY - u.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= u.speed * dt + 8) {
            u.x = u.hoverX;
            u.y = u.hoverY;
            u.isHovering = true;
          } else {
            u.x += (dx / dist) * u.speed * dt;
            u.y += (dy / dist) * u.speed * dt;
            u.angle = Math.atan2(dy, dx);
          }
        } else if (u.isHovering) {
          // Hover and provide heavy covering fire while unloading troops!
          if (!u.hasUnloaded && u.dropshipPayload) {
            u.hasUnloaded = true;
            const trackPt = this.findClosestTrackPoint(u.x, u.y);
            for (const item of u.dropshipPayload) {
              for (let c = 0; c < item.count; c++) {
                const jx = (Math.random() - 0.5) * 20;
                const jy = (Math.random() - 0.5) * 16;
                this.units.push({
                  uid: nextUid('unit'),
                  ownerTowerUid: u.ownerTowerUid,
                  name: item.unitName,
                  x: trackPt.x + jx,
                  y: trackPt.y + jy,
                  hp: item.hp,
                  maxHp: item.hp,
                  speed: item.speed,
                  damage: item.damage,
                  fireRate: item.fireRate,
                  fireCooldown: 0,
                  range: item.range,
                  splashRadius: item.splashRadius ?? 0,
                  damageType: item.damageType,
                  stealthDetection: Boolean(item.stealthDetection),
                  airTargeting: Boolean(item.airTargeting),
                  ignoreResistances: Boolean(item.ignoreResistances),
                  stunDuration: item.stunDuration ?? 0,
                  isFlying: Boolean(item.isFlying),
                  isMech: Boolean(item.isMech),
                  repairPerSec: item.repairPerSec,
                  immuneToStun: item.immuneToStun,
                  unitRole: item.repairPerSec ? 'repair_drone' : item.isMech ? 'ironclad' : 'rail_guardian',
                  lastShotTime: -10,
                  pathIndex: trackPt.pathIndex,
                  waypointIndex: trackPt.waypointIndex,
                  color: item.color,
                  size: item.size,
                  angle: Math.PI,
                });
              }
            }
            this.spawnRing(u.x, u.y, 48, '#38BDF8');
          }

          if (targetInRange) {
            u.angle = Math.atan2(targetInRange.y - u.y, targetInRange.x - u.x);
          }

          u.hoverTimer = (u.hoverTimer ?? 0) - dt;
          if ((u.hoverTimer ?? 0) <= 0) {
            u.isHovering = false;
            u.hoverX = -80;
            u.hoverY = u.y - 60;
          }
        } else {
          // Exfiltrating off-map after unloading & covering fire
          const dx = u.hoverX - u.x;
          const dy = u.hoverY - u.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 25) {
            this.units.splice(i, 1);
            continue;
          }
          u.x += (dx / dist) * (u.speed * 1.25) * dt;
          u.y += (dy / dist) * (u.speed * 1.25) * dt;
          u.angle = Math.atan2(dy, dx);
        }
      } else if (u.isKamikazeDrone) {
        // === HOMING AIRBORNE KAMIKAZE DRONE ===
        let target = u.targetEnemyUid
          ? this.enemies.find((e) => e.uid === u.targetEnemyUid)
          : undefined;
        if (!target && this.enemies.length > 0) {
          let bestDist = Infinity;
          for (const e of this.enemies) {
            const d = Math.hypot(e.x - u.x, e.y - u.y);
            if (d < bestDist) {
              bestDist = d;
              target = e;
            }
          }
          if (target) u.targetEnemyUid = target.uid;
        }
        if (target) {
          const dx = target.x - u.x;
          const dy = target.y - u.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= Math.max(22, target.radius + 14)) {
            const blastRad = u.splashRadius || 52;
            for (const e of this.enemies) {
              if (Math.hypot(e.x - target.x, e.y - target.y) <= blastRad + e.radius) {
                this.damageEnemy(e, u.damage, u.damageType, u.ignoreResistances, owner);
                if (u.stunDuration > 0 && !e.traits.includes('StunImmune')) {
                  e.stunTimer = Math.max(e.stunTimer, u.stunDuration);
                }
              }
            }
            this.effects.push({
              uid: nextUid('fx'),
              type: 'explosion',
              x: target.x,
              y: target.y,
              radius: blastRad,
              color: '#F59E0B',
              life: 0.35,
              maxLife: 0.35,
            });
            soundEngine.playExplosion();
            this.units.splice(i, 1);
            continue;
          }
          const step = Math.min(dist, u.speed * 1.25 * dt);
          u.x += (dx / dist) * step;
          u.y += (dy / dist) * step;
          u.angle = Math.atan2(dy, dx);
        } else {
          u.patrolAngle = (u.patrolAngle ?? 0) + 2.4 * dt;
          const ox = ARENA_WIDTH * 0.5 + Math.cos(u.patrolAngle) * 140;
          const oy = ARENA_HEIGHT * 0.5 + Math.sin(u.patrolAngle) * 140;
          const dx = ox - u.x;
          const dy = oy - u.y;
          const d = Math.hypot(dx, dy) || 1;
          u.x += (dx / d) * Math.min(d, u.speed * dt);
          u.y += (dy / d) * Math.min(d, u.speed * dt);
          u.angle = Math.atan2(dy, dx);
        }
        continue;
      } else if (
        (u.isFlying || u.unitLayer === 'air') &&
        u.unitRole &&
        ['fighter', 'bomber', 'awacs', 'vtol', 'ac130', 'gunship', 'a10_warthog', 'stealth_bomber', 'sky_dreadnought', 'orbital_interceptor'].includes(u.unitRole)
      ) {
        // === AIRBORNE AIRPLANE / AC-130 / VTOL ORBIT & HUNT BEHAVIOR ===
        const hasPatrol =
          u.unitRole === 'vtol'
            ? !u.huntBoss && u.patrolTargetX !== undefined && u.patrolTargetY !== undefined
            : u.unitRole === 'ac130'
              ? false
              : owner?.patrolTargetTimer && owner.patrolTargetTimer > 0 && owner.patrolTargetX !== undefined;

        let orbitCx = ARENA_WIDTH * 0.5;
        let orbitCy = ARENA_HEIGHT * 0.5;
        let orbitRad = 95;

        if (u.unitRole === 'ac130') {
          orbitCx = owner?.boneyardState?.orbitCenter?.x ?? ARENA_WIDTH * 0.5;
          orbitCy = owner?.boneyardState?.orbitCenter?.y ?? ARENA_HEIGHT * 0.5;
          orbitRad = owner?.defId === 'boneyard' ? 148 : Math.min(ARENA_WIDTH, ARENA_HEIGHT) * 0.5;
        } else if (u.unitRole === 'vtol') {
          if (u.huntBoss) {
            const bossOrStrongest = this.pickGlobalPriorityEnemy();
            if (bossOrStrongest) {
              orbitCx = bossOrStrongest.x;
              orbitCy = bossOrStrongest.y;
            } else if (u.patrolTargetX !== undefined && u.patrolTargetY !== undefined) {
              orbitCx = u.patrolTargetX;
              orbitCy = u.patrolTargetY;
            }
            orbitRad = 65;
          } else {
            orbitCx = u.patrolTargetX ?? owner?.x ?? orbitCx;
            orbitCy = u.patrolTargetY ?? owner?.y ?? orbitCy;
            orbitRad = 55;
          }
        } else if (
          owner?.planePatrolArea &&
          !u.deployed &&
          (u.unitRole === 'fighter' || u.unitRole === 'bomber')
        ) {
          orbitCx = owner.planePatrolArea.x;
          orbitCy = owner.planePatrolArea.y;
          orbitRad = 92;
        } else if (hasPatrol && owner && owner.patrolTargetX !== undefined && owner.patrolTargetY !== undefined) {
          orbitCx = owner.patrolTargetX;
          orbitCy = owner.patrolTargetY;
          orbitRad = 92;
        } else if (this.enemies.length > 0) {
          const priority = this.enemies[0];
          orbitCx = priority.x;
          orbitCy = priority.y;
          orbitRad = 110;
        } else if (owner) {
          orbitCx = owner.x;
          orbitCy = owner.y;
          orbitRad = 105;
        }

        u.patrolAngle = (u.patrolAngle ?? 0) + (u.speed / Math.max(45, orbitRad)) * dt;
        const desiredX = orbitCx + Math.cos(u.patrolAngle) * orbitRad;
        const desiredY = orbitCy + Math.sin(u.patrolAngle) * orbitRad;
        const dx = desiredX - u.x;
        const dy = desiredY - u.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
          const step = Math.min(dist, u.speed * dt);
          u.x += (dx / dist) * step;
          u.y += (dy / dist) * step;
          u.angle = Math.atan2(dy, dx);
        }
      } else {
        // Captain Hold the Line check: ranged spawner units in BOTH realms stop when target enters range!
        let hasHoldBuff = Boolean(owner?.activeBuffs.holdTheLine);
        if (!hasHoldBuff && captains.length > 0) {
          for (const cap of captains) {
            const capDef = getTowerById(cap.defId)!;
            const capStats = computeTowerStats(capDef, cap.topLevel, cap.bottomLevel);
            const hRad = capStats.buffAura?.holdTheLineRadius ?? 210;
            if (Math.hypot(u.x - cap.x, u.y - cap.y) <= hRad) {
              hasHoldBuff = true;
              break;
            }
          }
        }

        const isRangedSpawnerUnit =
          u.range > 75 && u.fireRate > 0 && u.damage > 0 && !u.isFlying && !u.isTrain && !u.isCoalSled && u.unitRole !== 'scientist_convoy';
        u.isHoldingLine = Boolean(hasHoldBuff && targetInRange && isRangedSpawnerUnit);

        if (u.isCoalSled || u.unitRole === 'scientist_convoy' || u.isRefugeeGroup) {
          if (u.waypointIndex < path.length) {
            const wp = path[u.waypointIndex];
            const dx = wp.x - u.x;
            const dy = wp.y - u.y;
            const dist = Math.hypot(dx, dy);
            if (dist <= u.speed * dt + 3) {
              u.x = wp.x;
              u.y = wp.y;
              u.waypointIndex += 1;
            } else {
              u.x += (dx / dist) * u.speed * dt;
              u.y += (dy / dist) * u.speed * dt;
              u.angle = Math.atan2(dy, dx);
            }
            if (u.unitRole === 'scientist_convoy') {
              this.scientistEscortHp = Math.max(0, Math.round(u.hp));
            }
          } else {
            if (u.unitRole === 'scientist_convoy') {
              this.scientistRescued = true;
              this.scientistEscortHp = Math.max(1, Math.round(u.hp));
              this.cash += 1200;
              this.addFloatingText(u.x, u.y - 24, 'SCIENTIST EXTRACTED +$1,200!', '#22D3EE');
              this.setBanner('LEAD SCIENTIST RESCUED! +$1,200 RESEARCH BONUS', 3.5);
              soundEngine.playCash();
            } else if (u.isRefugeeGroup) {
              this.refugeesSaved += 1;
              this.cash += 200;
              this.addFloatingText(u.x, u.y - 24, `REFUGEES BOARDED TITAN (${this.refugeesSaved}/${this.refugeesTotal}) +$200`, '#FDE047');
              soundEngine.playCash();
            } else {
              this.cash += 450;
              this.overdriveRiskPct = Math.max(0.1, Number((this.overdriveRiskPct - 0.05).toFixed(2)));
              this.addFloatingText(u.x, u.y - 24, `COAL DELIVERED +$450 (${Math.round(this.overdriveRiskPct * 100)}% RISK)`, '#FBBF24');
              soundEngine.playCash();
            }
            this.units.splice(i, 1);
            continue;
          }
        } else if (u.isHoldingLine && targetInRange) {
          u.angle = Math.atan2(targetInRange.y - u.y, targetInRange.x - u.x);
        } else {
          if (u.waypointIndex >= 0) {
            const wp = path[u.waypointIndex];
            const dx = wp.x - u.x;
            const dy = wp.y - u.y;
            const dist = Math.hypot(dx, dy);
            if (dist <= u.speed * dt + 2) {
              u.x = wp.x;
              u.y = wp.y;
              u.waypointIndex -= 1;
            } else {
              u.x += (dx / dist) * u.speed * dt;
              u.y += (dy / dist) * u.speed * dt;
              u.angle = Math.atan2(dy, dx);
            }
          } else {
            this.units.splice(i, 1);
            continue;
          }
        }
      }

      // Fire while advancing, flying, patrolling water, hovering, or holding the line
      if (u.fireRate > 0 && u.damage > 0) {
        let effDamage = u.damage;
        let effRate = u.fireRate;
        let effSplash = u.splashRadius;
        let effIgnoreRes = u.ignoreResistances;
        let canFireWeapon = !(owner?.defId === 'boneyard' && owner.holdFire);

        if (u.unitRole === 'ac130' && owner?.defId === 'boneyard' && owner.boneyardState) {
          const bs = owner.boneyardState;
          const speedScalar = owner.topLevel >= 2 ? 1.35 : 1.0;
          if (bs.selectedWeapon === 'minigun') {
            effDamage = Math.round((78 + owner.topLevel * 32) * (owner.topLevel >= 2 ? 1.35 : 1.0));
            effRate = 9.0 * speedScalar;
            effSplash = 22;
            if (bs.minigunAmmo <= 0) canFireWeapon = false;
          } else if (bs.selectedWeapon === 'cannon20') {
            effDamage = Math.round((240 + owner.topLevel * 95) * (owner.topLevel >= 3 ? 1.4 : 1.0));
            effRate = 3.5 * speedScalar;
            effSplash = 58;
            if (bs.cannon20Ammo <= 0) canFireWeapon = false;
          } else {
            effDamage = Math.round((950 + owner.topLevel * 380) * (owner.topLevel >= 4 ? 1.45 : 1.0));
            effRate = 0.9 * speedScalar;
            effSplash = 92;
            effIgnoreRes = owner.topLevel >= 4;
            if (bs.howitzer130Ammo <= 0) canFireWeapon = false;
          }
        }

        u.fireCooldown -= dt;
        if (canFireWeapon && u.fireCooldown <= 0 && targetInRange) {
          u.fireCooldown = 1 / effRate;
          u.lastShotTime = this.simTime;
          if (u.unitRole === 'ac130' && owner?.defId === 'boneyard' && owner.boneyardState) {
            const bs = owner.boneyardState;
            const reloadMult = owner.topLevel >= 2 ? 0.72 : 1.0;
            if (bs.selectedWeapon === 'minigun') {
              bs.minigunAmmo = Math.max(0, bs.minigunAmmo - 1);
              if (bs.minigunAmmo === 0) bs.minigunReloadTimer = 150 * reloadMult;
            } else if (bs.selectedWeapon === 'cannon20') {
              bs.cannon20Ammo = Math.max(0, bs.cannon20Ammo - 1);
              if (bs.cannon20Ammo === 0) bs.cannon20ReloadTimer = 300 * reloadMult;
            } else {
              bs.howitzer130Ammo = Math.max(0, bs.howitzer130Ammo - 1);
              if (bs.howitzer130Ammo === 0) bs.howitzer130ReloadTimer = 60 * reloadMult;
            }
          }
          this.damageEnemy(targetInRange, effDamage, owner?.topLevel && owner.topLevel >= 5 && u.unitRole === 'ac130' ? 'Golden' : u.damageType, effIgnoreRes, owner);
          if (u.resistanceStripPct && u.resistanceStripPct > 0) {
            targetInRange.resistanceStripPct = Math.max(
              targetInRange.resistanceStripPct,
              u.resistanceStripPct
            );
          }
          if (u.burnDps && u.burnDps > 0) {
            targetInRange.burnDps = Math.max(targetInRange.burnDps, u.burnDps);
            targetInRange.burnTimer = Math.max(targetInRange.burnTimer, 3.0);
          }
          if (effSplash > 0) {
            for (const other of this.enemies) {
              if (
                other.uid !== targetInRange.uid &&
                Math.hypot(other.x - targetInRange.x, other.y - targetInRange.y) <= effSplash
              ) {
                this.damageEnemy(other, Math.round(effDamage * 0.6), owner?.topLevel && owner.topLevel >= 5 && u.unitRole === 'ac130' ? 'Golden' : u.damageType, effIgnoreRes, owner);
              }
            }
          }
          this.effects.push({
            uid: nextUid('fx'),
            type: 'tracer',
            x: u.x,
            y: u.y,
            x2: targetInRange.x,
            y2: targetInRange.y,
            radius: u.isDropship || u.unitRole === 'ac130' ? 3.5 : 2,
            color: u.color,
            life: 0.12,
            maxLife: 0.12,
          });
        }
      }

      // Airborne, water-layer, and scientist convoy units never ram-collide with ground zombies
      if (u.unitLayer === 'air' || u.unitLayer === 'water' || u.isFlying || u.unitRole === 'scientist_convoy') continue;

      // Ramming collision with ground enemies
      for (const e of this.enemies) {
        if (e.traits.includes('Flying')) continue;
        if (Math.hypot(e.x - u.x, e.y - u.y) <= u.size + e.radius) {
          const dmgToEnemy = Math.min(u.hp, e.hp);
          const ramDamage = Math.max(u.damage, Math.round(dmgToEnemy * 0.85));
          this.damageEnemy(e, ramDamage, u.damageType, u.ignoreResistances, owner);
          if (u.stunDuration > 0 && !e.traits.includes('StunImmune')) {
            e.stunTimer = Math.max(e.stunTimer, u.stunDuration);
          }
          u.hp -= e.hp > 0 ? Math.min(u.hp, Math.max(40, Math.round(e.maxHp * 0.35))) : 0;
          if (u.hp <= 0) {
            this.detonateUnitCore(u, owner);
            this.effects.push({
              uid: nextUid('fx'),
              type: 'explosion',
              x: u.x,
              y: u.y,
              radius: 26,
              color: u.color,
              life: 0.3,
              maxLife: 0.3,
            });
            this.units.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlashTimer && e.hitFlashTimer > 0) {
        e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      }
      if (e.revealedTimer > 0) e.revealedTimer = Math.max(0, e.revealedTimer - dt);
      if (e.markTimer && e.markTimer > 0) e.markTimer = Math.max(0, e.markTimer - dt);
      if (e.groundedTimer && e.groundedTimer > 0) e.groundedTimer = Math.max(0, e.groundedTimer - dt);
      if (e.radarJamTimer && e.radarJamTimer > 0) e.radarJamTimer = Math.max(0, e.radarJamTimer - dt);
      if (e.tauntTimer && e.tauntTimer > 0) {
        e.tauntTimer = Math.max(0, e.tauntTimer - dt);
        if (e.tauntTimer === 0) e.tauntTowerUid = undefined;
      }
      if (e.antiHealTimer && e.antiHealTimer > 0) e.antiHealTimer = Math.max(0, e.antiHealTimer - dt);
      if (e.regenPausedTimer && e.regenPausedTimer > 0) e.regenPausedTimer = Math.max(0, e.regenPausedTimer - dt);
      if (e.soulShackleTimer && e.soulShackleTimer > 0) e.soulShackleTimer = Math.max(0, e.soulShackleTimer - dt);
      if (e.attackSlowTimer && e.attackSlowTimer > 0) {
        e.attackSlowTimer -= dt;
        if (e.attackSlowTimer <= 0) e.attackSlowPct = 0;
      }
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowPct = 0;
      }
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.brittleTimer && e.brittleTimer > 0) e.brittleTimer = Math.max(0, e.brittleTimer - dt);

      // Enemy Regeneration (blocked by Fire/Anti-Heal/Chrono Entropy Lock)
      const arch = EVENT_ENEMIES[e.archetypeId] ?? FROSTPUNK_ENEMIES[e.archetypeId] ?? ENEMY_ARCHETYPES[e.archetypeId];
      if (
        arch?.regenPerSec &&
        arch.regenPerSec > 0 &&
        (e.antiHealTimer ?? 0) <= 0 &&
        (e.regenPausedTimer ?? 0) <= 0 &&
        e.burnTimer <= 0 &&
        e.hp < e.maxHp
      ) {
        e.hp = Math.min(e.maxHp, e.hp + arch.regenPerSec * dt);
      }

      // Event Boss & Elite Special Mechanics
      if (e.archetypeId === 'steampunk_zeppelin') {
        e.paratrooperDropCooldown = (e.paratrooperDropCooldown ?? 7) - dt;
        if (e.paratrooperDropCooldown <= 0) {
          e.paratrooperDropCooldown = 10;
          const pt = this.findClosestTrackPoint(e.x, e.y);
          this.spawnEnemy('clockwork_paratrooper', pt.pathIndex, {
            x: pt.x,
            y: pt.y,
            waypointIndex: Math.min(this.map.paths[pt.pathIndex].length - 1, pt.waypointIndex + 1),
            distanceTraveled: e.distanceTraveled,
          });
          this.spawnRing(pt.x, pt.y, 28, '#F59E0B');
        }
      } else if (e.archetypeId === 'boss_sky_kaiser') {
        e.paratrooperDropCooldown = (e.paratrooperDropCooldown ?? 8) - dt;
        if (e.paratrooperDropCooldown <= 0) {
          e.paratrooperDropCooldown = 11;
          this.spawnEnemy('iron_fighter_escort', e.pathIndex, {
            x: e.x,
            y: e.y,
            waypointIndex: e.waypointIndex,
            distanceTraveled: e.distanceTraveled,
          });
          this.addFloatingText(e.x, e.y - 30, 'ESCORT LAUNCHED!', '#F59E0B');
        }
      } else if (e.archetypeId === 'boss_general_fallout') {
        e.teleportCooldown = (e.teleportCooldown ?? 11) - dt;
        if (e.teleportCooldown <= 0 && !this.nuclearTarget && this.towers.length > 0) {
          e.teleportCooldown = 16;
          const topTower = [...this.towers]
            .filter((t) => t.rebuildTimer <= 0)
            .sort((a, b) => b.investedCash - a.investedCash)[0];
          if (topTower) {
            this.nuclearTarget = {
              x: topTower.x,
              y: topTower.y,
              radius: 90,
              countdown: 4.0,
              maxCountdown: 4.0,
              damage: this.eventDifficulty === 'nightmare' ? 580 : 380,
            };
            this.setBanner('WARNING: GENERAL FALLOUT TARGETING MINI-NUKE (4s)!', 4.0);
            soundEngine.playBossTelegraphWarning();
          }
        }
      } else if (e.archetypeId === 'boss_hollow_warden') {
        e.teleportCooldown = (e.teleportCooldown ?? 11) - dt;
        if (e.teleportCooldown <= 0 && e.freezeTimer <= 0 && e.stunTimer <= 0) {
          e.teleportCooldown = 13;
          const path = this.map.paths[e.pathIndex];
          if (e.waypointIndex < path.length) {
            const wp = path[e.waypointIndex];
            const dx = wp.x - e.x;
            const dy = wp.y - e.y;
            const d = Math.hypot(dx, dy) || 1;
            const jump = Math.min(95, d);
            e.x += (dx / d) * jump;
            e.y += (dy / d) * jump;
            e.distanceTraveled += jump;
          }
          for (const t of this.towers) {
            if (Math.hypot(t.x - e.x, t.y - e.y) <= 210) {
              t.dreadCurseTimer = Math.max(t.dreadCurseTimer ?? 0, 6.0);
            }
          }
          this.spawnRing(e.x, e.y, 140, '#A855F7');
          this.addFloatingText(e.x, e.y - 28, 'ECLIPSE BLINK & DREAD CURSE!', '#E879F9');
        }
      } else if (e.archetypeId === 'boss_the_emperor' && e.hp > 0) {
        const hpPct = e.hp / Math.max(1, e.maxHp);
        const curPhase = e.emperorPhase ?? 1;
        if (curPhase < 2 && hpPct <= 0.66) {
          e.emperorPhase = 2;
          e.speed *= 1.25;
          e.attackCooldown = Math.max(5.5, e.attackCooldown * 0.78);
          this.setBanner('THE EMPEROR — PHASE II: SOLAR OVERDRIVE!', 4.2);
          this.spawnRing(e.x, e.y, 180, '#FACC15');
          soundEngine.playBossSiren();
          for (let ti = this.towers.length - 1; ti >= 0; ti--) {
            const t = this.towers[ti];
            if (t.rebuildTimer > 0 || t.activeBuffs.uberTimer > 0 || t.isCloakedTimer > 0) continue;
            if (Math.hypot(t.x - e.x, t.y - e.y) <= 175) {
              this.applyDamageToTower(t, 180);
              if (t.hp <= 0) this.handleTowerDowned(t, ti);
            }
          }
        } else if (curPhase < 3 && hpPct <= 0.33) {
          e.emperorPhase = 3;
          e.speed *= 1.28;
          e.attackCooldown = Math.max(4.0, e.attackCooldown * 0.72);
          this.setBanner('THE EMPEROR — PHASE III: IMPERIAL JUDGEMENT!', 4.8);
          this.spawnRing(e.x, e.y, 225, '#EF4444');
          soundEngine.playBossSiren();
          for (let ti = this.towers.length - 1; ti >= 0; ti--) {
            const t = this.towers[ti];
            if (t.rebuildTimer > 0 || t.activeBuffs.uberTimer > 0 || t.isCloakedTimer > 0) continue;
            if (Math.hypot(t.x - e.x, t.y - e.y) <= 205) {
              this.applyDamageToTower(t, 260);
              t.stunTimer = Math.max(t.stunTimer, 1.2);
              if (t.hp <= 0) this.handleTowerDowned(t, ti);
            }
          }
        }
      } else if (e.archetypeId === 'boss_permafrost_leviathan') {
        e.teleportCooldown = (e.teleportCooldown ?? 10) - dt;
        if (e.teleportCooldown <= 0) {
          e.teleportCooldown = 13;
          for (const t of this.towers) {
            if (t.defId === 'steam_hub' && Math.hypot(t.x - e.x, t.y - e.y) <= 260) {
              t.steamExtinguishTimer = 4.5;
              this.addFloatingText(t.x, t.y - 22, 'STEAM HUB EXTINGUISHED!', '#38BDF8');
            }
          }
          this.spawnEnemy('blizzard_golem', e.pathIndex, {
            x: e.x,
            y: e.y,
            waypointIndex: e.waypointIndex,
            distanceTraveled: e.distanceTraveled,
          });
        }
      } else if (e.archetypeId === 'boss_chronos_apex') {
        // 4s Time Rewind Channel at < 35% HP
        if (!e.didTimeRewind && e.hp < e.maxHp * 0.35 && (e.rewindChannelTimer ?? 0) <= 0) {
          e.rewindChannelTimer = 4.0;
          this.setBanner('CHRONOS APEX CHANNELING TIME REWIND (STUN OR BURST NOW)!', 4.0);
          soundEngine.playBossSiren();
        }
        if (e.rewindChannelTimer && e.rewindChannelTimer > 0) {
          if (e.stunTimer > 0 || e.freezeTimer > 0) {
            e.rewindChannelTimer = 0;
            e.didTimeRewind = true;
            this.addFloatingText(e.x, e.y - 34, 'REWIND INTERRUPTED!', '#22D3EE');
          } else {
            e.rewindChannelTimer -= dt;
            if (e.rewindChannelTimer <= 0) {
              e.didTimeRewind = true;
              e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.2));
              this.spawnRing(e.x, e.y, 180, '#FACC15');
              this.addFloatingText(e.x, e.y - 34, '+20% TIME REWIND!', '#FACC15');
            }
          }
        }
        e.teleportCooldown = (e.teleportCooldown ?? 11) - dt;
        if (e.teleportCooldown <= 0) {
          e.teleportCooldown = 14;
          const victim = this.towers.find((t) => t.rebuildTimer <= 0 && Math.hypot(t.x - e.x, t.y - e.y) <= 250);
          if (victim) {
            victim.timeBubbleTimer = 3.5;
            this.addFloatingText(victim.x, victim.y - 24, 'TIME-BUBBLE!', '#22D3EE');
          }
        }
      } else if (e.archetypeId === 'boss_joe_ferro') {
        e.teleportCooldown = (e.teleportCooldown ?? 10) - dt;
        if (e.teleportCooldown <= 0) {
          e.teleportCooldown = 13;
          this.spawnEnemy('cleaner_pyro', e.pathIndex, {
            x: e.x,
            y: e.y,
            waypointIndex: e.waypointIndex,
            distanceTraveled: e.distanceTraveled,
          });
          this.addFloatingText(e.x, e.y - 28, 'CLEANER REINFORCEMENTS!', '#F97316');
        }
      } else if (e.archetypeId === 'boss_razorback_proto') {
        e.teleportCooldown = (e.teleportCooldown ?? 11) - dt;
        if (e.teleportCooldown <= 0) {
          e.teleportCooldown = 14;
          this.spawnEnemy('black_tusk_robot', e.pathIndex, {
            x: e.x,
            y: e.y,
            waypointIndex: e.waypointIndex,
            distanceTraveled: e.distanceTraveled,
          });
          this.addFloatingText(e.x, e.y - 28, 'WARHOUND DEPLOYED!', '#EF4444');
        }
      } else if (e.archetypeId === 'boss_plague_krampus') {
        e.teleportCooldown = (e.teleportCooldown ?? 10) - dt;
        if (e.teleportCooldown <= 0) {
          e.teleportCooldown = 13;
          this.spawnEnemy('plague_elf', e.pathIndex, {
            x: e.x,
            y: e.y,
            waypointIndex: e.waypointIndex,
            distanceTraveled: e.distanceTraveled,
          });
          this.spawnEnemy('toxic_reindeer', e.pathIndex, {
            x: e.x,
            y: e.y,
            waypointIndex: e.waypointIndex,
            distanceTraveled: e.distanceTraveled,
          });
          this.addFloatingText(e.x, e.y - 28, 'KRAMPUS SUMMON!', '#84CC16');
        }
      } else if (e.archetypeId === 'boss_shark_titan' || e.archetypeId === 'boss_kraken_king') {
        e.teleportCooldown = (e.teleportCooldown ?? 10) - dt;
        if (e.teleportCooldown <= 0) {
          e.teleportCooldown = 13;
          this.spawnEnemy('fish_person_raider', e.pathIndex, {
            x: e.x,
            y: e.y,
            waypointIndex: e.waypointIndex,
            distanceTraveled: e.distanceTraveled,
          });
          this.addFloatingText(e.x, e.y - 28, 'TIDAL AMBUSH!', '#2DD4BF');
        }
      }

      // Burn & Poison DoT
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        this.damageEnemy(e, e.burnDps * dt, 'Fire', false, undefined, true);
      }
      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        this.damageEnemy(e, e.poisonDps * dt, 'Fire', true, undefined, true);
      }
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      // Movement (including Paradox Protocol Time Haste / Time Slow anomaly fields)
      if (e.freezeTimer <= 0 && e.stunTimer <= 0 && !(e.rewindChannelTimer && e.rewindChannelTimer > 0)) {
        let timeFieldMult = 1.0;
        for (const hz of this.hazardZones) {
          if (Math.hypot(e.x - hz.x, e.y - hz.y) <= hz.radius + e.radius) {
            if (hz.kind === 'time_haste') timeFieldMult = Math.max(timeFieldMult, 1.3);
            else if (hz.kind === 'time_slow') timeFieldMult = Math.min(timeFieldMult, 0.62);
          }
        }
        let surgeMult = 1;
        if (e.surgeTimer && e.surgeTimer > 0) {
          e.surgeTimer = Math.max(0, e.surgeTimer - dt);
          const ramp = Math.min(1, e.surgeTimer / BOSS_SURGE_RAMP);
          surgeMult = 1 + (BOSS_SURGE_MULT - 1) * ramp;
        }
        const effectiveSpeed = e.speed * (1 - Math.min(0.75, e.slowPct)) * timeFieldMult * surgeMult;
        const blockedByBarricade =
          this.eventId === 'event_fp_refugees' &&
          this.barricadeWallHp > 0 &&
          !e.traits.includes('Flying') &&
          Math.hypot(e.x - this.barricadeWallX, e.y - this.barricadeWallY) <= e.radius + 32;

        if (e.isHostileTower) {
          // Hostile Corrupted Evolved Towers remain stationary on Space Station deck
        } else if (blockedByBarricade) {
          const wallDps = Math.max(35, e.attackDamage || e.baseDamage * 2.5);
          this.barricadeWallHp = Math.max(0, this.barricadeWallHp - wallDps * dt);
          if (this.barricadeWallHp <= 0) {
            this.spawnRing(this.barricadeWallX, this.barricadeWallY, 85, '#F43F5E');
            this.setBanner('BARRICADE BREACHED! DEFEND REFUGEE CONVOYS & REPAIR WALL!', 4.2);
            soundEngine.playExplosion();
          }
        } else {
          const path = this.map.paths[e.pathIndex];
          if (e.waypointIndex < path.length) {
            const wp = path[e.waypointIndex];
            const dx = wp.x - e.x;
            const dy = wp.y - e.y;
            const dist = Math.hypot(dx, dy);
            const step = effectiveSpeed * dt;
            if (dist <= step) {
              e.x = wp.x;
              e.y = wp.y;
              e.distanceTraveled += dist;
              e.waypointIndex += 1;
            } else {
              e.x += (dx / dist) * step;
              e.y += (dy / dist) * step;
              e.distanceTraveled += step;
            }
          } else {
            // Leaked!
            if (e.baseDamage > 0) this.hadBaseDamage = true;
            this.baseHp = Math.max(0, this.baseHp - e.baseDamage);
            this.enemies.splice(i, 1);
            soundEngine.playAlert();
            if (this.baseHp <= 0) {
              this.phase = 'DEFEAT';
              this.setBanner('BASE DESTROYED · MISSION FAILED', 8);
              return;
            }
            continue;
          }
        }
      }

      // Scientist Convoy interception check (Operation: Evolutions)
      if (this.eventId === 'event_evolutions') {
        const sciIdx = this.units.findIndex((u) => u.unitRole === 'scientist_convoy');
        if (sciIdx !== -1) {
          const sci = this.units[sciIdx];
          if (Math.hypot(e.x - sci.x, e.y - sci.y) <= e.radius + sci.size + 8) {
            sci.hp -= Math.max(25, e.baseDamage * 8) * dt;
            this.scientistEscortHp = Math.max(0, Math.round(sci.hp));
            if (sci.hp <= 0) {
              this.units.splice(sciIdx, 1);
              this.scientistEscortHp = 0;
              this.hadBaseDamage = true;
              this.baseHp = Math.max(0, this.baseHp - 80);
              this.setBanner('SCIENTIST CONVOY CRITICAL! EMERGENCY EXTRACTION TELEPORTED (-80 HP)', 4.5);
              soundEngine.playAlert();
              if (this.baseHp <= 0) {
                this.phase = 'DEFEAT';
                this.setBanner('MISSION FAILED · CONVOY LOST', 8);
                return;
              }
            }
          }
        }
      }

      // Mini-Boss & Big-Enemy Anti-Unit Combat (strikes Spawner AlliedUnits & Refugees directly!)
      if (
        e.unitAttackType &&
        e.unitAttackType !== 'none' &&
        (e.unitAttackDamage ?? 0) > 0 &&
        (e.unitAttackRange ?? 0) > 0 &&
        e.freezeTimer <= 0 &&
        e.stunTimer <= 0 &&
        (e.radarJamTimer ?? 0) <= 0
      ) {
        e.unitAttackTimer = (e.unitAttackTimer ?? 0.5) - dt;
        if (e.unitAttackTimer <= 0) {
          let bestUnit: AlliedUnit | null = null;
          let bestDist = Infinity;
          for (const u of this.units) {
            if (
              u.isDropship ||
              u.stationary ||
              u.isCoalSled ||
              u.unitRole === 'scientist_convoy' ||
              (u.isSubmerged && (u.isCloakedTimer ?? 0) > 0)
            ) {
              continue;
            }
            if ((u.unitLayer === 'air' || u.isFlying) && !e.traits.includes('Flying') && e.unitAttackType !== 'ranged') {
              continue;
            }
            const d = Math.hypot(u.x - e.x, u.y - e.y);
            if (d <= (e.unitAttackRange ?? 120) + u.size && d < bestDist) {
              bestDist = d;
              bestUnit = u;
            }
          }
          if (bestUnit) {
            e.unitAttackTimer = e.unitAttackCooldown ?? 1.8;
            e.lastUnitAttackTime = this.simTime;
            e.lastUnitTargetX = bestUnit.x;
            e.lastUnitTargetY = bestUnit.y;

            if (bestUnit.ignoreFirstHit && !bestUnit.firstHitIgnored) {
              bestUnit.firstHitIgnored = true;
              this.addFloatingText(bestUnit.x, bestUnit.y - 18, 'SUB EVADED!', '#38BDF8');
            } else {
              let dmgRem = e.unitAttackDamage ?? 120;
              const prevShield = bestUnit.shield ?? 0;
              if (prevShield > 0) {
                const absorbed = Math.min(prevShield, dmgRem);
                bestUnit.shield = prevShield - absorbed;
                dmgRem -= absorbed;
                if (prevShield > 0 && bestUnit.shield <= 0 && bestUnit.shieldSlowOnBreak) {
                  for (const enemyNear of this.enemies) {
                    if (Math.hypot(enemyNear.x - bestUnit.x, enemyNear.y - bestUnit.y) <= 95 + enemyNear.radius) {
                      enemyNear.slowPct = Math.max(enemyNear.slowPct, bestUnit.shieldSlowOnBreak);
                      enemyNear.slowTimer = Math.max(enemyNear.slowTimer, 3.0);
                    }
                  }
                  this.effects.push({
                    uid: nextUid('fx'),
                    type: 'frost_shield_burst',
                    x: bestUnit.x,
                    y: bestUnit.y,
                    radius: 95,
                    color: '#7DD3FC',
                    life: 0.45,
                    maxLife: 0.45,
                  });
                }
              }
              if (dmgRem > 0) {
                bestUnit.hp -= dmgRem;
              }
            }

            if (e.unitAttackType === 'ranged') {
              this.effects.push({
                uid: nextUid('fx'),
                type: 'tracer',
                x: e.x,
                y: e.y,
                x2: bestUnit.x,
                y2: bestUnit.y,
                radius: 3,
                color: e.accentColor || '#F43F5E',
                life: 0.16,
                maxLife: 0.16,
              });
            } else {
              this.effects.push({
                uid: nextUid('fx'),
                type: 'shockwave',
                x: bestUnit.x,
                y: bestUnit.y,
                radius: 42,
                color: e.accentColor || '#F97316',
                life: 0.3,
                maxLife: 0.3,
              });
            }

            if (bestUnit.hp <= 0) {
              const uOwner = this.towers.find((t) => t.uid === bestUnit!.ownerTowerUid);
              this.detonateUnitCore(bestUnit, uOwner);
              this.effects.push({
                uid: nextUid('fx'),
                type: 'explosion',
                x: bestUnit.x,
                y: bestUnit.y,
                radius: 30,
                color: bestUnit.color,
                life: 0.35,
                maxLife: 0.35,
              });
              this.effects.push({
                uid: nextUid('fx'),
                type: 'debris',
                x: bestUnit.x,
                y: bestUnit.y,
                radius: 26,
                color: bestUnit.color,
                life: 0.6,
                maxLife: 0.6,
              });
              if (bestUnit.isRefugeeGroup) {
                this.addFloatingText(bestUnit.x, bestUnit.y - 22, 'REFUGEE GROUP LOST!', '#F43F5E');
              }
              const uIdx = this.units.findIndex((u) => u.uid === bestUnit!.uid);
              if (uIdx !== -1) this.units.splice(uIdx, 1);
            }
          } else {
            e.unitAttackTimer = 0.35;
          }
        }
      }

      // Dedicated Anti-Air Enemy Combat (Flak Trooper, Sky-Hunter Drone, SAM Carrier, Orbital AA Phalanx, Helena)
      if (
        e.isAntiAir &&
        (e.antiAirDamage ?? 0) > 0 &&
        (e.antiAirRange ?? 0) > 0 &&
        e.freezeTimer <= 0 &&
        e.stunTimer <= 0 &&
        (e.radarJamTimer ?? 0) <= 0
      ) {
        e.antiAirTimer = (e.antiAirTimer ?? 0.65) - dt;
        if (e.antiAirTimer <= 0) {
          let bestAir: AlliedUnit | null = null;
          let bestAirDist = Infinity;
          for (const u of this.units) {
            if (!(u.unitLayer === 'air' || u.isFlying)) continue;
            if (u.ownerTowerUid === 'env_support_ac130' || u.isDropship) continue;
            const d = Math.hypot(u.x - e.x, u.y - e.y);
            if (d <= (e.antiAirRange ?? 210) + u.size && d < bestAirDist) {
              bestAirDist = d;
              bestAir = u;
            }
          }
          if (bestAir) {
            e.antiAirTimer = e.antiAirCooldown ?? 1.6;
            e.antiAirTargetUid = bestAir.uid;
            this.effects.push({
              uid: nextUid('fx'),
              type: 'tracer',
              x: e.x,
              y: e.y,
              x2: bestAir.x,
              y2: bestAir.y,
              radius: 2.8,
              color: '#FB7185',
              life: 0.16,
              maxLife: 0.16,
            });
            if (Math.random() < (bestAir.aaEvasionPct ?? 0)) {
              this.addFloatingText(bestAir.x, bestAir.y - 18, 'EVADE', '#38BDF8');
            } else {
              let aaRem = e.antiAirDamage ?? 95;
              const prevSh = bestAir.shield ?? 0;
              if (prevSh > 0) {
                const abs = Math.min(prevSh, aaRem);
                bestAir.shield = prevSh - abs;
                aaRem -= abs;
              }
              if (aaRem > 0) bestAir.hp -= aaRem;
              if (bestAir.hp <= 0) {
                const uOwner = this.towers.find((t) => t.uid === bestAir!.ownerTowerUid);
                this.detonateUnitCore(bestAir, uOwner);
                this.effects.push({
                  uid: nextUid('fx'),
                  type: 'explosion',
                  x: bestAir.x,
                  y: bestAir.y,
                  radius: 34,
                  color: '#F43F5E',
                  life: 0.4,
                  maxLife: 0.4,
                });
                const uIdx = this.units.findIndex((u) => u.uid === bestAir!.uid);
                if (uIdx !== -1) this.units.splice(uIdx, 1);
              }
            }
          } else {
            e.antiAirTimer = 0.4;
          }
        }
      }

      // Enemy / Boss Attacks on Towers! (Suppressed while AWACS Radar Jammed)
      if (e.attackType !== 'none' && e.freezeTimer <= 0 && e.stunTimer <= 0 && (e.radarJamTimer ?? 0) <= 0) {
        const atkRateMult = 1 - Math.min(0.75, e.attackSlowPct ?? 0);
        e.attackTimer -= dt * atkRateMult;
        if (e.attackTimer <= 0) {
          const targetTower = this.pickTowerForEnemyAttack(e);
          if (targetTower) {
            e.attackTimer = e.attackCooldown;
            if (e.traits.includes('Boss') && (e.attackType === 'aoe' || e.attackType === 'stun')) {
              e.surgeTimer = BOSS_SURGE_DURATION;
            }
            if (e.traits.includes('Boss')) {
              const isSniper = Boolean(arch?.instantKillIfUnshielded || e.archetypeId === 'boss_air_sniper');
              const telegraphDur = isSniper ? 3.0 : e.maxHp >= 45000 ? 3.0 : 2.5;
              if (this.bossTelegraphs.length < 8) {
                this.bossTelegraphs.push({
                  uid: nextUid('btel'),
                  x: targetTower.x,
                  y: targetTower.y,
                  sourceX: e.x,
                  sourceY: e.y,
                  radius: isSniper ? 28 : Math.max(70, e.attackSplash || 95),
                  countdown: telegraphDur,
                  maxCountdown: telegraphDur,
                  damage: e.attackDamage,
                  stunDuration: e.attackStun,
                  burnDps: e.attackBurnDps,
                  inflictChill: this.realm === 'frostpunk' ? 32 : 0,
                  navalDamageMult: e.navalDamageMult,
                  color: isSniper ? '#EF4444' : e.accentColor || '#F43F5E',
                  label: isSniper ? 'AIR SNIPER LOCK — SHIELD REQUIRED!' : e.name,
                  isSniperTelegraph: isSniper,
                  instantKillIfUnshielded: isSniper,
                });
                this.addFloatingText(
                  e.x,
                  e.y - 26,
                  isSniper ? 'AIR SNIPER LOCK (3s)!' : 'BOSS STRIKE INCOMING!',
                  isSniper ? '#EF4444' : '#FB7185'
                );
                soundEngine.playBossTelegraphWarning();
              }
            } else {
              if (e.attackType === 'aoe' || e.attackType === 'stun') {
                this.effects.push({
                  uid: nextUid('fx'),
                  type: 'shockwave',
                  x: e.x,
                  y: e.y,
                  radius: Math.max(60, e.attackRange * 0.8),
                  color: '#F59E0B',
                  life: 0.45,
                  maxLife: 0.45,
                });
              }
              if (e.attackType === 'snipe') {
                this.effects.push({
                  uid: nextUid('fx'),
                  type: 'beam',
                  x: e.x,
                  y: e.y,
                  x2: targetTower.x,
                  y2: targetTower.y,
                  radius: 4,
                  color: '#F43F5E',
                  life: 0.2,
                  maxLife: 0.2,
                });
              }
              this.projectiles.push({
                uid: nextUid('eprj'),
                fromX: e.x,
                fromY: e.y,
                x: e.x,
                y: e.y,
                targetId: targetTower.uid,
                targetIsTower: true,
                targetX: targetTower.x,
                targetY: targetTower.y,
                speed: e.attackType === 'snipe' ? 540 : 320,
                damage: e.attackDamage,
                damageType: 'Explosive',
                splashRadius: e.attackSplash,
                ignoreResistances: true,
                color: this.realm === 'frostpunk' ? '#38BDF8' : '#FB7185',
                radius: 4.5,
                enemyAttackStun: e.attackStun,
                enemyAttackBurnDps: e.attackBurnDps,
                inflictChill: this.realm === 'frostpunk' ? 18 : 0,
                navalDamageMult: e.navalDamageMult,
              });
            }
          } else {
            e.attackTimer = 0.5;
          }
        }
      }
    }
  }

  private pickTowerForEnemyAttack(enemy: ActiveEnemy): PlacedTower | null {
    if (enemy.tauntTimer && enemy.tauntTimer > 0 && enemy.tauntTowerUid) {
      const taunter = this.towers.find((tt) => tt.uid === enemy.tauntTowerUid);
      if (
        taunter &&
        taunter.rebuildTimer <= 0 &&
        taunter.isCloakedTimer <= 0 &&
        Math.hypot(taunter.x - enemy.x, taunter.y - enemy.y) <= enemy.attackRange
      ) {
        return taunter;
      }
    }
    let best: PlacedTower | null = null;
    let bestScore = -Infinity;
    for (const t of this.towers) {
      if (t.rebuildTimer > 0 || t.isCloakedTimer > 0) continue;
      const d = Math.hypot(t.x - enemy.x, t.y - enemy.y);
      if (d > enemy.attackRange) continue;
      const def = getTowerById(t.defId)!;
      // Airborne towers immune to short-range ground melee attacks
      if ((def.terrainType === 'AirCliff' || def.terrainType === 'Air') && enemy.attackRange < 150) continue;

      const stats = computeTowerStats(def, t.topLevel, t.bottomLevel);
      const score = stats.tauntPriority * 10 + t.investedCash * 0.01 - d * 0.2;
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    }
    return best;
  }

  private updateMines(dt: number) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      // Crossbow bolt in flight: travel toward the target, cannot trigger until it lands
      if (m.flightTime && m.flightElapsed !== undefined && m.flightElapsed < m.flightTime) {
        m.flightElapsed = Math.min(m.flightTime, m.flightElapsed + dt);
        const k = m.flightElapsed / m.flightTime;
        const fx = m.fromX ?? m.x, fy = m.fromY ?? m.y;
        const tx = m.toX ?? m.x, ty = m.toY ?? m.y;
        m.x = fx + (tx - fx) * k;
        m.y = fy + (ty - fy) * k;
        if (m.flightElapsed < m.flightTime) continue;
        m.x = tx;
        m.y = ty;
      }
      const trigger = this.enemies.find(
        (e) => !e.traits.includes('Flying') && Math.hypot(e.x - m.x, e.y - m.y) <= e.radius + 18
      );
      if (trigger) {
        const owner = this.towers.find((t) => t.uid === m.ownerTowerUid);
        const ownerStats = owner ? this.getEffectiveTowerStats(owner) : null;
        const detonateQueue: TrackMine[] = [m];
        const detonated = new Set<string>([m.uid]);
        this.mines.splice(i, 1);

        while (detonateQueue.length > 0) {
          const cur = detonateQueue.shift()!;
          let hits = 0;
          for (const e of this.enemies) {
            if (!e.traits.includes('Flying') && Math.hypot(e.x - cur.x, e.y - cur.y) <= cur.splashRadius) {
              hits += 1;
              this.damageEnemy(e, cur.damage, cur.damageType, cur.ignoreResistances, owner);
              if (cur.stunDuration > 0 && !e.traits.includes('StunImmune')) {
                e.stunTimer = Math.max(e.stunTimer, cur.stunDuration);
              }
              if (owner?.defId === 'hydro_mine_field' && owner.topLevel >= 1) {
                e.slowPct = Math.max(e.slowPct, 0.35);
                e.slowTimer = Math.max(e.slowTimer, 3.0);
              }
              if (ownerStats && ownerStats.markDamageBonusPct > 0) {
                e.markTimer = Math.max(e.markTimer ?? 0, 5.0);
                e.markDamageBonusPct = Math.max(e.markDamageBonusPct ?? 0, ownerStats.markDamageBonusPct);
              }
            }
          }
          this.effects.push({
            uid: nextUid('fx'),
            type: 'explosion',
            x: cur.x,
            y: cur.y,
            radius: cur.splashRadius,
            color: cur.color,
            life: 0.38,
            maxLife: 0.38,
          });
          if (cur.bonusCash > 0 && hits >= cur.bonusCashMinHits) this.cash += cur.bonusCash;
          soundEngine.playExplosion();

          // Hydro Mine Field Top L3+ chain detonation within 80px
          if (owner?.defId === 'hydro_mine_field' && owner.topLevel >= 3) {
            for (let j = this.mines.length - 1; j >= 0; j--) {
              const other = this.mines[j];
              if (
                !detonated.has(other.uid) &&
                other.ownerTowerUid === owner.uid &&
                Math.hypot(other.x - cur.x, other.y - cur.y) <= 80
              ) {
                detonated.add(other.uid);
                detonateQueue.push(other);
                this.mines.splice(j, 1);
                if (j < i) i -= 1;
              }
            }
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];

      if (p.targetIsTower) {
        const targetT = this.towers.find((t) => t.uid === p.targetId);
        if (targetT) {
          p.targetX = targetT.x;
          p.targetY = targetT.y;
        }
      } else {
        const targetE = this.enemies.find((e) => e.uid === p.targetId);
        if (targetE) {
          p.targetX = targetE.x;
          p.targetY = targetE.y;
        }
      }

      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;

      if (dist <= step + 6) {
        if (p.targetIsTower) {
          let intercepted = false;
          for (const bz of this.towers) {
            if (bz.defId !== 'bastion_zero' || bz.rebuildTimer > 0 || bz.stunTimer > 0 || bz.chillLevel >= 100) continue;
            const bzStats = this.getEffectiveTowerStats(bz);
            if (bzStats.ciwsInterceptChance > 0 && Math.hypot(bz.x - p.targetX, bz.y - p.targetY) <= bzStats.range + 30) {
              if (Math.random() < bzStats.ciwsInterceptChance) {
                intercepted = true;
                this.effects.push({
                  uid: nextUid('fx'),
                  type: 'beam',
                  x: bz.x,
                  y: bz.y,
                  x2: p.x,
                  y2: p.y,
                  radius: 3,
                  color: '#10B981',
                  life: 0.16,
                  maxLife: 0.16,
                });
                this.addFloatingText(p.x, p.y - 12, 'CIWS INTERCEPT!', '#34D399');
                break;
              }
            }
          }
          if (!intercepted) {
            this.resolveEnemyProjectileHit(p);
          }
        } else {
          this.resolveTowerProjectileHit(p);
        }
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  private resolveTowerProjectileHit(p: Projectile) {
    const owner = p.ownerTowerUid ? this.towers.find((t) => t.uid === p.ownerTowerUid) : undefined;
    if (p.parabolicSlagDuration && p.parabolicSlagDuration > 0) {
      this.hazardZones.push({
        uid: nextUid('slag'),
        kind: 'slag_puddle',
        x: p.targetX,
        y: p.targetY,
        radius: Math.max(55, p.splashRadius || 68),
        life: p.parabolicSlagDuration,
        maxLife: p.parabolicSlagDuration,
        damagePerSec: Math.max(45, p.burnDps ?? 55),
        slowPct: 0.15,
        resistanceStripPct: Math.max(0.2, p.resistanceStripPct ?? 0),
        ownerTowerUid: owner?.uid ?? 'env',
      });
    }
    if (p.shrapnelZoneDuration && p.shrapnelZoneDuration > 0) {
      this.hazardZones.push({
        uid: nextUid('shrap'),
        kind: 'shrapnel_zone',
        x: p.targetX,
        y: p.targetY,
        radius: Math.max(48, p.splashRadius || 52),
        life: p.shrapnelZoneDuration,
        maxLife: p.shrapnelZoneDuration,
        damagePerSec: Math.max(55, p.damage * 0.45),
        slowPct: 0.25,
        resistanceStripPct: 0,
        ownerTowerUid: owner?.uid ?? 'env',
      });
    }
    if (p.radiationCloudDuration && p.radiationCloudDuration > 0) {
      this.hazardZones.push({
        uid: nextUid('rad_hz'),
        kind: 'debuff_zone',
        x: p.targetX,
        y: p.targetY,
        radius: Math.max(85, p.splashRadius || 105),
        life: p.radiationCloudDuration,
        maxLife: p.radiationCloudDuration,
        damagePerSec: Math.max(240, p.poisonDps ?? 280),
        slowPct: 0.3,
        resistanceStripPct: Math.max(0.35, p.resistanceStripPct ?? 0),
        ownerTowerUid: owner?.uid ?? 'env',
      });
    }
    // MLRS & Evolved cluster bomblets: sub-munitions land on a ring around the impact, spreading damage along the road.
    const ownerDef = owner ? getTowerById(owner.defId) : undefined;
    const bomblets = owner && ownerDef ? computeTowerStats(ownerDef, owner.topLevel, owner.bottomLevel).clusterBomblets : 0;
    if (bomblets > 0 && p.splashRadius > 0) {
      for (let i = 0; i < bomblets; i++) {
        const ang = (i / bomblets) * Math.PI * 2;
        const bx = p.targetX + Math.cos(ang) * 95;
        const by = p.targetY + Math.sin(ang) * 95;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - bx, e.y - by) <= 40 + e.radius) {
            this.damageEnemy(e, Math.round(p.damage * 0.4), p.damageType, p.ignoreResistances, owner);
          }
        }
        this.effects.push({
          uid: nextUid('fx'), type: 'explosion', x: bx, y: by, radius: 40,
          color: p.color, life: 0.2, maxLife: 0.2,
        });
      }
    }
    if (p.splashRadius > 0) {
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.targetX, e.y - p.targetY) <= p.splashRadius + e.radius) {
          this.damageEnemy(e, p.damage, p.damageType, p.ignoreResistances, owner, false, p.bountyPerKill);
          this.applyProjectileDebuffs(e, p);
        }
      }
      this.effects.push({
        uid: nextUid('fx'),
        type: 'explosion',
        x: p.targetX,
        y: p.targetY,
        radius: p.splashRadius,
        color: p.color,
        life: 0.28,
        maxLife: 0.28,
      });
      if (p.damageType === 'Explosive') soundEngine.playExplosion();
    } else {
      const e = this.enemies.find((en) => en.uid === p.targetId);
      if (e) {
        this.damageEnemy(e, p.damage, p.damageType, p.ignoreResistances, owner, false, p.bountyPerKill);
        this.applyProjectileDebuffs(e, p);
      }
    }
  }

  private resolveEnemyProjectileHit(p: Projectile) {
    const splash = p.splashRadius > 0 ? p.splashRadius : 16;
    for (let i = this.towers.length - 1; i >= 0; i--) {
      const t = this.towers[i];
      if (t.rebuildTimer > 0 || t.isCloakedTimer > 0) continue;
      if (Math.hypot(t.x - p.targetX, t.y - p.targetY) <= splash + 18) {
        if (t.activeBuffs.uberTimer > 0) {
          this.addFloatingText(t.x, t.y - 16, 'BLOCKED', '#34D399');
          continue;
        }
        const navalMult = t.terrainPlacedOn === 'Naval' && p.navalDamageMult ? p.navalDamageMult : 1;
        this.applyDamageToTower(t, p.damage * navalMult);
        if (navalMult > 1) {
          this.addFloatingText(t.x, t.y - 22, 'NAVAL AMBUSH 2.5x!', '#2DD4BF');
        }
        if (p.enemyAttackStun && p.enemyAttackStun > 0) {
          t.stunTimer = Math.max(t.stunTimer, p.enemyAttackStun);
        }
        if (p.enemyAttackBurnDps && p.enemyAttackBurnDps > 0) {
          t.burnDps = Math.max(t.burnDps, p.enemyAttackBurnDps);
          t.burnTimer = 3.5;
        }
        if (p.inflictChill && p.inflictChill > 0) {
          const def = getTowerById(t.defId);
          if (def && def.id !== 'automaton_factory' && def.id !== 'steam_hub') {
            const chillAdded = t.isWarm ? p.inflictChill * 0.45 : p.inflictChill;
            t.chillLevel = Math.min(100, t.chillLevel + chillAdded);
            if (t.chillLevel >= 100 && !t.permanentlyFrozen) {
              t.permanentlyFrozen = true;
              this.addFloatingText(t.x, t.y - 24, 'FROZEN SOLID · LOCKED FOREVER!', '#7DD3FC');
            }
          }
        }
        if (t.hp <= 0) {
          this.handleTowerDowned(t, i);
        }
      }
    }
    this.effects.push({
      uid: nextUid('fx'),
      type: 'explosion',
      x: p.targetX,
      y: p.targetY,
      radius: splash,
      color: '#F43F5E',
      life: 0.35,
      maxLife: 0.35,
    });
  }

  /**
   * Total fire-rate buff for one tower. Guardrails:
   * - Buffs are grouped into categories (Command, Morale, Tech, Music/Aura); a tower
   *   takes only its strongest source per category, so duplicate sources don't stack.
   * - Diminishing returns above +50%: each extra point counts half.
   * - Hard cap at +85% total fire rate per tower.
   */
  private fireRateBuffBonus(t: PlacedTower): number {
    const command = t.activeBuffs.ctaTimer > 0 ? 0.55 : 0;
    const morale = Math.max(
      t.activeBuffs.rageTimer > 0 ? 0.25 : 0,
      t.activeBuffs.encoreTimer > 0 ? 0.45 : 0
    );
    const tech = this.overdriveActiveTimer > 0 ? 0.25 : 0;
    const music = t.activeBuffs.fireRatePct;
    const raw = command + morale + tech + music;
    const diminished = raw > 0.5 ? 0.5 + (raw - 0.5) * 0.5 : raw;
    return Math.min(0.85, diminished);
  }

  private applyDamageToTower(t: PlacedTower, amount: number) {
    const dr = getTowerById(t.defId)?.baseStats.damageReductionPct ?? 0;
    let rem = amount * (1 - dr);
    if (t.goldOverclockTimer && t.goldOverclockTimer > 0) rem *= 0.5; // Golden Overclock: halves damage taken
    if (t.shield > 0) {
      const absorbed = Math.min(t.shield, rem);
      t.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      t.hp = Math.max(0, t.hp - rem);
    }
  }

  private handleTowerDowned(t: PlacedTower, index: number) {
    this.towerDeaths += 1;
    const def = getTowerById(t.defId)!;
    const stats = computeTowerStats(def, t.topLevel, t.bottomLevel);
    this.effects.push({
      uid: nextUid('fx'),
      type: 'explosion',
      x: t.x,
      y: t.y,
      radius: 42,
      color: '#EF4444',
      life: 0.5,
      maxLife: 0.5,
    });
    this.effects.push({
      uid: nextUid('fx'),
      type: 'debris',
      x: t.x,
      y: t.y,
      radius: 36,
      color: def.visualConfig.primaryColor,
      life: 0.85,
      maxLife: 0.85,
    });
    soundEngine.playExplosion();

    if (stats.autoRebuildTime > 0) {
      t.rebuildTimer = stats.autoRebuildTime;
      t.hp = 0;
      this.addFloatingText(t.x, t.y - 18, `REBUILDING: ${stats.autoRebuildTime}s`, '#38BDF8');
    } else {
      this.towers.splice(index, 1);
      this.units = this.units.filter((u) => u.ownerTowerUid !== t.uid);
      this.mines = this.mines.filter((m) => m.ownerTowerUid !== t.uid);
      this.addFloatingText(t.x, t.y - 18, `${def.name} DESTROYED!`, '#EF4444');
    }
  }

  private applyOnHitDebuffs(e: ActiveEnemy, stats: ComputedTowerStats) {
    if (stats.damageType === 'Ice' || stats.freezeDuration > 0) {
      e.brittleTimer = Math.max(e.brittleTimer ?? 0, 3.5);
    }
    if (stats.slowPct > 0) {
      const appliedSlow =
        e.traits.includes('Boss') && stats.damageType === 'Ice'
          ? Math.min(0.3, stats.slowPct * 0.45)
          : stats.slowPct;
      const slowDur =
        e.traits.includes('Boss') && stats.damageType === 'Ice'
          ? Math.min(1.8, stats.slowDuration || 1.8)
          : stats.slowDuration || 2.0;
      e.slowPct = Math.max(e.slowPct, appliedSlow);
      e.slowTimer = Math.max(e.slowTimer, slowDur);
    }
    if (stats.freezeDuration > 0 && !e.traits.includes('FreezeImmune')) {
      e.freezeTimer = Math.max(e.freezeTimer, stats.freezeDuration);
    }
    if (stats.stunDuration > 0 && !e.traits.includes('StunImmune')) {
      e.stunTimer = Math.max(e.stunTimer, stats.stunDuration);
    }
    if (stats.burnDps > 0) {
      e.burnDps = Math.max(e.burnDps, stats.burnDps);
      e.burnTimer = Math.max(e.burnTimer, stats.burnDuration || 3.5);
    }
    if (stats.poisonDps > 0) {
      e.poisonDps = Math.max(e.poisonDps, stats.poisonDps);
      e.poisonTimer = Math.max(e.poisonTimer, stats.poisonDuration || 4.0);
    }
    if (stats.resistanceStripPct > 0) {
      e.resistanceStripPct = Math.max(e.resistanceStripPct, stats.resistanceStripPct);
    }
    if (stats.antiHealDuration > 0) {
      e.antiHealTimer = Math.max(e.antiHealTimer ?? 0, stats.antiHealDuration);
    }
    if (stats.slowsEnemyAttackPct > 0) {
      e.attackSlowPct = Math.max(e.attackSlowPct ?? 0, stats.slowsEnemyAttackPct);
      e.attackSlowTimer = Math.max(e.attackSlowTimer ?? 0, 3.0);
    }
    if (stats.pausesEnemyRegen) {
      e.regenPausedTimer = Math.max(e.regenPausedTimer ?? 0, 4.0);
    }
    if (stats.microRewindChance > 0 && !e.traits.includes('Boss') && Math.random() < stats.microRewindChance) {
      const snap = e.rewindHistory && e.rewindHistory.length >= 2 ? e.rewindHistory[Math.max(0, e.rewindHistory.length - 2)] : null;
      if (snap) {
        e.x = snap.x;
        e.y = snap.y;
        e.waypointIndex = snap.waypointIndex;
        e.distanceTraveled = snap.distanceTraveled;
      }
    }
  }

  private applyProjectileDebuffs(e: ActiveEnemy, p: Projectile) {
    if (p.damageType === 'Ice' || (p.freezeDuration ?? 0) > 0) {
      e.brittleTimer = Math.max(e.brittleTimer ?? 0, 3.5);
    }
    if (p.slowPct && p.slowPct > 0) {
      const appliedSlow =
        e.traits.includes('Boss') && p.damageType === 'Ice'
          ? Math.min(0.3, p.slowPct * 0.45)
          : p.slowPct;
      const slowDur =
        e.traits.includes('Boss') && p.damageType === 'Ice'
          ? Math.min(1.8, p.slowDuration ?? 1.8)
          : p.slowDuration ?? 2.0;
      e.slowPct = Math.max(e.slowPct, appliedSlow);
      e.slowTimer = Math.max(e.slowTimer, slowDur);
    }
    if (p.freezeDuration && p.freezeDuration > 0 && !e.traits.includes('FreezeImmune')) {
      e.freezeTimer = Math.max(e.freezeTimer, p.freezeDuration);
    }
    if (p.stunDuration && p.stunDuration > 0 && !e.traits.includes('StunImmune')) {
      e.stunTimer = Math.max(e.stunTimer, p.stunDuration);
    }
    if (p.burnDps && p.burnDps > 0) {
      e.burnDps = Math.max(e.burnDps, p.burnDps);
      e.burnTimer = Math.max(e.burnTimer, p.burnDuration ?? 3.5);
    }
    if (p.poisonDps && p.poisonDps > 0) {
      e.poisonDps = Math.max(e.poisonDps, p.poisonDps);
      e.poisonTimer = Math.max(e.poisonTimer, p.poisonDuration ?? 4.0);
    }
    if (p.resistanceStripPct && p.resistanceStripPct > 0) {
      e.resistanceStripPct = Math.max(e.resistanceStripPct, p.resistanceStripPct);
    }
    if (p.antiHealDuration && p.antiHealDuration > 0) {
      e.antiHealTimer = Math.max(e.antiHealTimer ?? 0, p.antiHealDuration);
    }
    if (p.slowsEnemyAttackPct && p.slowsEnemyAttackPct > 0) {
      e.attackSlowPct = Math.max(e.attackSlowPct ?? 0, p.slowsEnemyAttackPct);
      e.attackSlowTimer = Math.max(e.attackSlowTimer ?? 0, 3.0);
    }
    if (p.pausesEnemyRegen) {
      e.regenPausedTimer = Math.max(e.regenPausedTimer ?? 0, 4.0);
    }
    if (p.microRewindChance && p.microRewindChance > 0 && !e.traits.includes('Boss') && Math.random() < p.microRewindChance) {
      const snap = e.rewindHistory && e.rewindHistory.length >= 2 ? e.rewindHistory[Math.max(0, e.rewindHistory.length - 2)] : null;
      if (snap) {
        e.x = snap.x;
        e.y = snap.y;
        e.waypointIndex = snap.waypointIndex;
        e.distanceTraveled = snap.distanceTraveled;
      }
    }
  }

  /** Railgunner: one shot strikes every enemy along the firing line, up to maxHits, nearest first. */
  private fireRailLine(
    t: PlacedTower,
    target: ActiveEnemy,
    dmg: number,
    stats: ReturnType<typeof computeTowerStats>,
    maxHits: number
  ) {
    const dx = target.x - t.x;
    const dy = target.y - t.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const reach = stats.range + 40;
    const hits = this.enemies
      .map((e) => {
        const rx = e.x - t.x;
        const ry = e.y - t.y;
        return { e, along: rx * ux + ry * uy, perp: Math.abs(rx * uy - ry * ux) };
      })
      .filter((h) => h.along >= 0 && h.along <= reach && h.perp <= 18 && h.e.hp > 0)
      .sort((a, b) => a.along - b.along)
      .slice(0, maxHits);
    for (const h of hits) {
      this.damageEnemy(h.e, dmg, stats.damageType, stats.ignoreResistances, t);
      this.applyOnHitDebuffs(h.e, stats);
    }
    this.effects.push({
      uid: nextUid('fx'), type: 'grapple', x: t.x, y: t.y, x2: t.x + ux * reach, y2: t.y + uy * reach,
      radius: 2, color: '#7DD3FC', life: 0.18, maxLife: 0.18,
    });
    soundEngine.playShoot(false);
  }

  private damageEnemy(
    e: ActiveEnemy,
    rawDmg: number,
    dmgType: DamageType,
    ignoreResistances: boolean,
    owner?: PlacedTower,
    silent = false,
    bountyPerKill = 0
  ) {
    if (e.hp <= 0) return;
    if (owner) {
      const ownerDef = getTowerById(owner.defId);
      if (ownerDef) {
        const ownerStats = computeTowerStats(ownerDef, owner.topLevel, owner.bottomLevel);
        if (ownerStats.markDamageBonusPct > 0 || ownerDef.baseStats.spotterMark) {
          e.markTimer = Math.max(e.markTimer ?? 0, 6);
          e.markDamageBonusPct = Math.max(e.markDamageBonusPct ?? 0, ownerStats.markDamageBonusPct || 0.1);
        }
      }
    }
    if ((e.markTimer ?? 0) > 0) rawDmg = Math.round(rawDmg * (1 + (e.markDamageBonusPct ?? 0.1)));
    if ((e.brittleTimer ?? 0) > 0) rawDmg = Math.round(rawDmg * 1.15);

    if (dmgType === 'Fire' || dmgType === 'Laser') {
      e.antiHealTimer = Math.max(e.antiHealTimer ?? 0, 2.5);
    }

    let mult = 1.0;
    if (!ignoreResistances && dmgType !== 'Golden') {
      const baseRes = e.resistances[dmgType] ?? 1.0;
      mult = baseRes + (1.0 - baseRes) * e.resistanceStripPct;
    }

    let finalDmg = Math.max(1, rawDmg * mult);

    // Aegis Titan-Breaker Boss Execute below threshold (e.g. 50% HP)
    if (owner && e.traits.includes('Boss')) {
      const ownerDef = getTowerById(owner.defId);
      if (ownerDef) {
        const ownerStats = computeTowerStats(ownerDef, owner.topLevel, owner.bottomLevel);
        if (
          ownerStats.executeThreshold > 0 &&
          (e.hp - finalDmg) / e.maxHp <= ownerStats.executeThreshold
        ) {
          finalDmg = e.hp + 9999;
          this.effects.push({
            uid: nextUid('fx'),
            type: 'rail_lance',
            x: owner.x,
            y: owner.y,
            x2: e.x,
            y2: e.y,
            radius: 14,
            color: '#38BDF8',
            life: 0.45,
            maxLife: 0.45,
          });
          this.addFloatingText(e.x, e.y - 36, 'TITAN EXECUTED!', '#38BDF8');
          soundEngine.playExplosion();
        }
      }
    }

    const actualDealt = Math.min(e.hp, finalDmg);
    e.hp -= finalDmg;
    e.hitFlashTimer = 0.14;
    this.totalDamageDealt += actualDealt;

    if (owner && actualDealt > 0) {
      const cashDef = getTowerById(owner.defId);
      const cashPct = cashDef ? computeTowerStats(cashDef, owner.topLevel, owner.bottomLevel).cashPerDamage : 0;
      if (cashPct > 0) this.cash += actualDealt * cashPct;
    }

    if (owner) {
      owner.totalDamage += actualDealt;
    }

    // The Tiqqun Boss Hit Bounty (when Boss takes direct damage)
    if (e.traits.includes('Boss') && actualDealt > 0 && !silent) {
      let bossBounty = 0;
      for (const tiq of this.towers) {
        if (tiq.defId !== 'tiqqun' || tiq.rebuildTimer > 0 || tiq.chillLevel >= 100) continue;
        const ts = this.getEffectiveTowerStats(tiq);
        if (ts.dlsBossHitBounty > bossBounty) bossBounty = ts.dlsBossHitBounty;
      }
      if (bossBounty > 0) {
        this.cash += bossBounty;
        if (this.simTime - this.lastBossBountyFxTime >= 0.45) {
          this.lastBossBountyFxTime = this.simTime;
          this.addFloatingText(e.x, e.y - e.radius - 16, `+$${bossBounty} DLS`, '#FACC15');
        }
      }
    }

    if (!silent && finalDmg >= 4) {
      const color =
        dmgType === 'Golden'
          ? '#FDE047'
          : dmgType === 'Laser'
            ? '#38BDF8'
            : dmgType === 'Fire'
              ? '#FB923C'
              : dmgType === 'Ice'
                ? '#BAE6FD'
                : '#F1F5F9';
      this.addFloatingText(e.x, e.y - e.radius - 4, `${Math.round(finalDmg)}`, color);
    }

    if (e.hp <= 0) {
      this.totalKills += 1;
      let dlsKillBonusPct = 0;
      for (const tiq of this.towers) {
        if (tiq.defId !== 'tiqqun' || tiq.rebuildTimer > 0 || tiq.chillLevel >= 100) continue;
        const ts = this.getEffectiveTowerStats(tiq);
        dlsKillBonusPct = Math.min(1.0, dlsKillBonusPct + ts.dlsKillBonusPct);
      }
      const totalReward = Math.round(e.cashReward * (1 + dlsKillBonusPct)) + bountyPerKill;
      this.cash += totalReward;
      if (owner) {
        owner.kills += 1;
        if (bountyPerKill > 0) owner.cashGenerated += bountyPerKill;
      }

      // Soul Harbinger harvests Souls & Arc Scientist builds Bio-Link kill stacks
      for (const sh of this.towers) {
        if (sh.defId === 'soul_harbinger' && sh.rebuildTimer <= 0) {
          const shStats = this.getEffectiveTowerStats(sh);
          if (Math.hypot(sh.x - e.x, sh.y - e.y) <= shStats.range + 45) {
            const gain = e.traits.includes('Boss') ? 4 : 1;
            sh.souls = Math.min(shStats.soulMaxCapacity, (sh.souls ?? 0) + gain);
          }
        } else if (sh.defId === 'arc_scientist' && sh.rebuildTimer <= 0 && sh.linkedTargetUid) {
          const shStats = this.getEffectiveTowerStats(sh);
          if (
            (owner && owner.uid === sh.linkedTargetUid) ||
            Math.hypot(sh.x - e.x, sh.y - e.y) <= shStats.range + 45
          ) {
            sh.killLinkKills = Math.min(40, (sh.killLinkKills ?? 0) + 1);
          }
        }
      }

      // Spawn-on-death (e.g. Hollow Knight -> Stealth Spectral Echoes)
      const arch = EVENT_ENEMIES[e.archetypeId] ?? FROSTPUNK_ENEMIES[e.archetypeId] ?? ENEMY_ARCHETYPES[e.archetypeId];
      if (arch?.spawnsOnDeathId && arch.spawnsOnDeathCount) {
        for (let k = 0; k < arch.spawnsOnDeathCount; k++) {
          this.spawnEnemy(arch.spawnsOnDeathId, e.pathIndex, {
            x: e.x + (k - 0.5) * 14,
            y: e.y + (k % 2 === 0 ? -6 : 6),
            waypointIndex: e.waypointIndex,
            distanceTraveled: e.distanceTraveled,
          });
        }
      }

      this.effects.push({
        uid: nextUid('fx'),
        type: 'ring',
        x: e.x,
        y: e.y,
        radius: e.radius + 10,
        color: e.accentColor,
        life: 0.25,
        maxLife: 0.25,
      });
    }
  }

  /** Top-path farms drop a supply crate from the sky each wave: half that farm's wave income, 20s to collect. */
  private dropSupplyCrates() {
    for (const t of this.towers) {
      if (t.rebuildTimer > 0 || t.topLevel < 1) continue;
      const stats = this.getEffectiveTowerStats(t);
      if (stats.incomePerWave <= 0) continue;
      this.supplyCrates.push({
        uid: nextUid('crate'),
        x: 120 + Math.random() * (ARENA_WIDTH - 240),
        y: 60,
        value: Math.max(1, Math.round(stats.incomePerWave * 0.5)),
        life: 20,
        ownerTowerUid: t.uid,
      });
    }
  }

  /** Orbital Gunship & Omega Hangar: applies/removes air buffs on friendly air units and reveals Stealth. */
  private updateAirBuff() {
    const gunship = this.orbitalGunshipUid
      ? this.units.find((u) => u.uid === this.orbitalGunshipUid)
      : undefined;
    const active = Boolean(gunship);
    if (!active) this.orbitalGunshipUid = null;

    let bestOmegaAirBuff = 0;
    let bestOmegaEvasion = 0;
    for (const oh of this.towers) {
      if (oh.defId !== 'omega_hangar' || oh.rebuildTimer > 0 || oh.chillLevel >= 100) continue;
      const oStats = this.getEffectiveTowerStats(oh);
      const ascentBonus = oh.isOrbitalStationMode ? 0.1 : 0;
      bestOmegaAirBuff = Math.max(bestOmegaAirBuff, oStats.omegaAirBuffPct + ascentBonus);
      bestOmegaEvasion = Math.max(bestOmegaEvasion, oStats.omegaAaEvasionPct + ascentBonus);
    }

    for (const u of this.units) {
      if (!(u.isFlying || u.unitLayer === 'air')) continue;
      if (active && !u.airBuffed) {
        u.damage *= 1.2;
        u.fireRate *= 1.25;
        u.range *= 1.15;
        u.airBuffed = true;
      } else if (!active && u.airBuffed) {
        u.damage /= 1.2;
        u.fireRate /= 1.25;
        u.range /= 1.15;
        u.airBuffed = false;
      }

      if (bestOmegaAirBuff > 0 && !u.isAirBuffedOmega) {
        u.damage = Math.round(u.damage * (1 + bestOmegaAirBuff));
        u.isAirBuffedOmega = true;
      } else if (bestOmegaAirBuff <= 0 && u.isAirBuffedOmega) {
        u.isAirBuffedOmega = false;
      }
      if (u.ownerTowerUid !== 'env_support_ac130') {
        u.aaEvasionPct = Math.min(0.85, Math.max(u.aaEvasionPct ?? 0, bestOmegaEvasion));
      }
    }
    if (active) {
      for (const e of this.enemies) {
        if (e.traits.includes('Stealth')) e.revealedTimer = Math.max(e.revealedTimer, 0.5);
      }
    }
  }

  private updateSupplyCrates(dt: number) {
    for (let i = this.supplyCrates.length - 1; i >= 0; i--) {
      this.supplyCrates[i].life -= dt;
      if (this.supplyCrates[i].life <= 0) this.supplyCrates.splice(i, 1);
    }
  }

  /** Collects a supply crate for its cash value. Returns false if it has already expired or been taken. */
  public collectSupplyCrate(crateUid: string): boolean {
    const i = this.supplyCrates.findIndex((c) => c.uid === crateUid);
    if (i === -1) return false;
    const crate = this.supplyCrates[i];
    this.cash += crate.value;
    this.addFloatingText(crate.x, crate.y, `+$${crate.value}`, '#4ADE80');
    this.supplyCrates.splice(i, 1);
    return true;
  }

  public getHUDState(): MatchHUDState {
    const placedCounts: Record<string, number> = {};
    const abilityMap = new Map<
      string,
      {
        towerId: string;
        towerName: string;
        ability: AbilityDefinition;
        readyCount: number;
        totalCount: number;
        minCooldown: number;
      }
    >();

    let chilledCount = 0;
    let frozenCount = 0;
    let lowMoraleCount = 0;

    for (const t of this.towers) {
      placedCounts[t.defId] = (placedCounts[t.defId] ?? 0) + 1;
      if (t.chillLevel >= 100) frozenCount += 1;
      else if (t.chillLevel >= 40) chilledCount += 1;
      if (t.lowMoraleTimer > 0) lowMoraleCount += 1;

      if (t.rebuildTimer > 0 || t.disabledLockTimer > 0 || t.chillLevel >= 100) continue;
      const def = getTowerById(t.defId)!;
      const stats = computeTowerStats(def, t.topLevel, t.bottomLevel);
      for (const ab of stats.abilities) {
        if (ab.excludeFromUniversalBar) continue;
        const key = `${t.defId}:${ab.id}`;
        const cd = t.abilityCooldowns[ab.id] ?? 0;
        const entry = abilityMap.get(key) ?? {
          towerId: t.defId,
          towerName: def.name,
          ability: ab,
          readyCount: 0,
          totalCount: 0,
          minCooldown: Infinity,
        };
        entry.totalCount += 1;
        if (cd <= 0) entry.readyCount += 1;
        entry.minCooldown = Math.min(entry.minCooldown, cd);
        abilityMap.set(key, entry);
      }
    }

    const activeBoss = this.enemies.find((e) => e.traits.includes('Boss'));
    const intermissionTimer =
      this.phase === 'PREPARING' && this.wave > 0 ? Math.max(0, this.betweenWaveTimer) : null;
    const canSkipWave =
      (this.phase === 'PREPARING' && this.wave === 0) ||
      (this.phase === 'WAVE_ACTIVE' &&
        (this.mode.totalWaves <= 0 || this.wave < this.mode.totalWaves) &&
        (this.pendingSpawns.length === 0 || this.waveElapsed > 8));
    const skipCountdown =
      this.phase === 'PREPARING'
        ? this.wave > 0
          ? Math.max(0, Math.ceil(this.betweenWaveTimer))
          : 0
        : this.pendingSpawns.length === 0
          ? 0
          : Math.max(0, Math.ceil(8 - this.waveElapsed));

    const arksAliveCount = this.seedlingArks.filter((a) => a.alive).length;
    const cutTrainsRescued = this.cutTrains.filter((c) => c.rescued).length;
    let eventRewardScalePct = 100;
    if (this.eventId === 'event_fp_arks') {
      const table = [0, 40, 55, 70, 85, 100];
      eventRewardScalePct = table[Math.max(0, Math.min(5, arksAliveCount))] ?? 100;
    } else if (this.eventId === 'event_fp_surge') {
      eventRewardScalePct = cutTrainsRescued < 2 ? 50 : cutTrainsRescued < 6 ? 75 : 100;
    }

    return {
      realm: this.realm,
      supplyCrates: this.supplyCrates.map((c) => ({ uid: c.uid, value: c.value, life: c.life })),
      eventId: this.eventId,
      eventDifficulty: this.eventDifficulty,
      phase: this.phase,
      wave: this.wave,
      totalWaves: this.mode.totalWaves,
      baseHp: Math.ceil(this.baseHp),
      maxBaseHp: this.maxBaseHp,
      cash: Math.floor(this.cash),
      enemiesRemaining: this.enemies.length + this.pendingSpawns.length,
      totalDamageDealt: Math.round(this.totalDamageDealt),
      totalKills: this.totalKills,
      gameSpeed: this.gameSpeed,
      autoSkip: this.autoSkip,
      showDamageNumbers: this.showDamageNumbers,
      soundEnabled: soundEngine.enabled,
      soundVolume: soundEngine.volume,
      skipCountdown,
      intermissionTimer,
      canSkipWave,
      isStormWave: this.isStormWave,
      isBreatherWave: this.isBreatherWave,
      overdriveCooldown: this.overdriveCooldown,
      overdriveActiveTimer: this.overdriveActiveTimer,
      overdriveCost: this.overdriveCost,
      overdriveRiskPct: this.overdriveRiskPct,
      chilledCount,
      frozenCount,
      lowMoraleCount,
      coldStageTemp: this.realm === 'frostpunk' ? this.coldStageTemp : undefined,
      heatPowerTier: this.realm === 'frostpunk' ? this.getHeatPowerTier() : undefined,
      coalSledActive: this.units.some((u) => u.isCoalSled),
      isBloodEclipse: this.isBloodEclipse,
      lanternPylons: this.lanternPylons.length > 0 ? this.lanternPylons.map((p) => ({ ...p })) : undefined,
      activeEra: this.eventId === 'event_paradox_protocol' ? this.activeEra : undefined,
      radiationCloudCount: this.hazardZones.filter((h) => h.kind === 'radiation_cloud').length,
      nuclearTarget: this.nuclearTarget ? { ...this.nuclearTarget } : null,
      bossTelegraphs: this.bossTelegraphs.map((bt) => ({ ...bt })),
      scientistEscortHp: this.eventId === 'event_evolutions' ? this.scientistEscortHp : undefined,
      scientistEscortMaxHp: this.eventId === 'event_evolutions' ? this.scientistEscortMaxHp : undefined,
      scientistRescued: this.eventId === 'event_evolutions' ? this.scientistRescued : undefined,
      seedlingArks: this.eventId === 'event_fp_arks' ? this.seedlingArks.map((a) => ({ ...a })) : undefined,
      arksAliveCount: this.eventId === 'event_fp_arks' ? arksAliveCount : undefined,
      arksTotal: this.eventId === 'event_fp_arks' ? this.seedlingArks.length : undefined,
      barricadeWallHp: this.eventId === 'event_fp_refugees' ? Math.ceil(this.barricadeWallHp) : undefined,
      barricadeWallMaxHp: this.eventId === 'event_fp_refugees' ? this.barricadeWallMaxHp : undefined,
      barricadeWallPos: this.eventId === 'event_fp_refugees' ? { x: this.barricadeWallX, y: this.barricadeWallY } : undefined,
      barricadeWallRepairCost: this.eventId === 'event_fp_refugees' ? this.barricadeWallRepairCost : undefined,
      refugeesSaved: this.eventId === 'event_fp_refugees' ? this.refugeesSaved : undefined,
      refugeesRequired: this.eventId === 'event_fp_refugees' ? this.refugeesRequired : undefined,
      refugeesTotal: this.eventId === 'event_fp_refugees' ? this.refugeesTotal : undefined,
      refugeesSpawned: this.eventId === 'event_fp_refugees' ? this.refugeesSpawned : undefined,
      site113GeneratorLevel: this.eventId === 'event_fp_last_autumn' ? this.site113GeneratorLevel : undefined,
      site113GeneratorUpgradeCost: this.eventId === 'event_fp_last_autumn' ? this.site113GeneratorUpgradeCost : undefined,
      autumnSeasonLabel: this.eventId === 'event_fp_last_autumn' ? this.autumnSeasonLabel : undefined,
      autumnTempC: this.eventId === 'event_fp_last_autumn' ? this.coldStageTemp : undefined,
      cutTrains: this.eventId === 'event_fp_surge' ? this.cutTrains.map((c) => ({ ...c })) : undefined,
      cutTrainsRescued: this.eventId === 'event_fp_surge' ? cutTrainsRescued : undefined,
      cutTrainsTotal: this.eventId === 'event_fp_surge' ? this.cutTrains.length : undefined,
      eventRewardScalePct,
      isSpaceStationEvent: this.eventId === 'event_space_station',
      spaceStationTimeLeft: this.eventId === 'event_space_station' ? this.spaceStationTimeLeft : undefined,
      spaceStationEscalationTier: this.eventId === 'event_space_station' ? this.spaceStationEscalationTier : undefined,
      hostileEvolvedTowersAlive: this.enemies.filter((e) => e.isHostileTower).length,
      mastermindArrived: this.mastermindArrived,
      tiqqunSectorBonus: this.towers.reduce((maxB, t) => Math.max(maxB, t.defId === 'tiqqun' ? t.bottomLevel : 0), 0),
      secretTracker: {
        hadBaseDamage: this.hadBaseDamage,
        towerDeaths: this.towerDeaths,
        usedNonFrostTower: this.usedNonFrostTower,
        usedHealerTower: this.usedHealerTower,
        navalAliveCount: this.towers.filter(
          (t) => t.terrainPlacedOn === 'Naval' && t.rebuildTimer <= 0
        ).length,
      },
      bossBar: activeBoss
        ? {
            name: activeBoss.name,
            hp: Math.max(0, Math.ceil(activeBoss.hp)),
            maxHp: activeBoss.maxHp,
            channelText:
              activeBoss.rewindChannelTimer && activeBoss.rewindChannelTimer > 0
                ? `TIME REWIND IN ${activeBoss.rewindChannelTimer.toFixed(1)}s!`
                : undefined,
          }
        : null,
      bannerMessage: this.bannerMessage,
      placedCounts,
      abilitySummary: Array.from(abilityMap.values()),
    };
  }

  public getTime(): number {
    return this.simTime;
  }
}
