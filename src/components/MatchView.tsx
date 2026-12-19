import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  Volume2,
  VolumeX,
  LogOut,
  Trash2,
  Lock,
  Shield,
  Zap,
  X,
  RotateCcw,
  RotateCw,
  Crosshair,
  Flame,
  Snowflake,
  Settings,
  ZoomIn,
  ZoomOut,
  Plane,
  Music,
  AlertTriangle,
  Clock,
  Sparkles,
  Award,
} from 'lucide-react';
import { getTowerById } from '../data/towers';
import {
  AbilityDefinition,
  computeTowerStats,
  getEffectivePlacementLimit,
  isTocTopPathConversion,
  TargetMode,
  UpgradeTier,
} from '../data/towerSchema';
import { getMapById } from '../data/maps';
import { GAME_MODES } from '../data/gamemodes';
import { FROSTPUNK_MAPS, FROSTPUNK_MODES } from '../data/frostpunkData';
import { getEventById, getEventMapById } from '../data/eventsData';
import { GameSimulation } from '../engine/simulation';
import { Battlefield3D, TargetedAbilityRequest } from '../engine3d/Battlefield3D';
import { musicManager, MusicManagerSnapshot } from '../audio/musicManager';
import { soundEngine } from '../engine3d/soundEngine';
import {
  EventDifficulty,
  EventId,
  GameModeId,
  GraphicsQuality,
  MatchHUDState,
  MatchSecretTracker,
  PlacedTower,
} from '../types/game';
import { TowerIcon } from './TowerIcon';
import { AudioPanel } from './AudioPanel';

interface MatchViewProps {
  mapId: string;
  modeId: GameModeId;
  eventId?: EventId | null;
  eventDifficulty?: EventDifficulty;
  loadout: string[];
  playerLevel?: number;
  moResearchBaseUnlocked?: boolean;
  isFirstEventWinEligible?: boolean;
  graphicsQuality: GraphicsQuality;
  touchConfirmPlacement: boolean;
  onSetGraphicsQuality: (q: GraphicsQuality) => void;
  onToggleTouchConfirm: () => void;
  onMatchEnd: (result: {
    victory: boolean;
    wave: number;
    goldEarned: number;
    crystalsEarned: number;
    customTokensEarned?: number;
    eventCoinsEarned?: number;
    moCoresEarned?: number;
    eventId?: EventId;
    eventDifficulty?: EventDifficulty;
    secretTracker?: MatchSecretTracker;
    placedTowerIds?: string[];
    arksAliveCount?: number;
    refugeesSaved?: number;
    refugeesTotal?: number;
    site113GeneratorLevel?: number;
    cutTrainsRescued?: number;
  }) => void;
  onExit: () => void;
}

const TARGET_CYCLE: TargetMode[] = ['First', 'Last', 'Strongest', 'Weakest', 'Random'];
const ABILITY_HOTKEYS = ['Z', 'X', 'C', 'V', 'F', 'G'];

function formatLockoutMMSS(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** Artillery: the reticle is a pseudo-ability that places the manual target zone on the map. */
const ARTILLERY_RETICLE_ID = 'artillery_reticle';
const ARTILLERY_RETICLE_ABILITY: AbilityDefinition = {
  id: ARTILLERY_RETICLE_ID,
  name: 'Set Target Zone',
  description: 'Place the artillery reticle. Shells land inside it.',
  cooldown: 0,
  duration: 0,
  effectType: 'barrage', // not used by the engine; the reticle is handled by id
  power: 0,
  requiresTarget: true,
};

export const MatchView: React.FC<MatchViewProps> = ({
  mapId,
  modeId,
  eventId,
  eventDifficulty = 'normal',
  loadout,
  playerLevel = 99,
  moResearchBaseUnlocked = false,
  isFirstEventWinEligible = false,
  graphicsQuality,
  touchConfirmPlacement,
  onSetGraphicsQuality,
  onToggleTouchConfirm,
  onMatchEnd,
  onExit,
}) => {
  const activeEvent = eventId ? getEventById(eventId) : undefined;
  const map =
    getEventMapById(mapId) ??
    FROSTPUNK_MAPS.find((m) => m.id === mapId) ??
    (activeEvent ? getEventMapById(activeEvent.mapId) : undefined) ??
    getMapById(mapId);
  const modePool = map.realm === 'frostpunk' ? FROSTPUNK_MODES : GAME_MODES;
  const mode = modePool.find((m) => m.id === modeId) ?? modePool[0];

  const eventGoldReward = activeEvent
    ? eventDifficulty === 'nightmare'
      ? activeEvent.nightmareRewards.gold
      : activeEvent.normalRewards.gold
    : mode.goldReward;
  const eventCrystalReward = activeEvent
    ? eventDifficulty === 'nightmare'
      ? activeEvent.nightmareRewards.crystals
      : activeEvent.normalRewards.crystals
    : mode.crystalReward;

  const simRef = useRef<GameSimulation | null>(null);
  if (!simRef.current) {
    simRef.current = new GameSimulation(map, modeId, eventId ?? undefined, eventDifficulty, playerLevel);
  }
  const sim = simRef.current;

  const [placingTowerId, setPlacingTowerId] = useState<string | null>(null);
  const [selectedTowerUid, setSelectedTowerUid] = useState<string | null>(null);
  const [targetingAbility, setTargetingAbility] = useState<TargetedAbilityRequest | null>(null);
  const [linkingArcTowerUid, setLinkingArcTowerUid] = useState<string | null>(null);
  const [hud, setHud] = useState<MatchHUDState>(() => sim.getHUDState());
  const [musicSnap, setMusicSnap] = useState<MusicManagerSnapshot>(() => musicManager.getSnapshot());
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [, setTick] = useState(0);

  const cameraControlsRef = useRef<{
    rotateBy: (rad: number) => void;
    zoomBy: (factor: number) => void;
  } | null>(null);

  const selectedTowerUidRef = useRef<string | null>(null);
  selectedTowerUidRef.current = selectedTowerUid;
  const rewardClaimedRef = useRef(false);
  const lastCountdownSecRef = useRef<number | null>(null);

  useEffect(() => {
    return musicManager.subscribe(() => setMusicSnap(musicManager.getSnapshot()));
  }, []);

  // Subtle tactical sonar tick on the final 3 seconds of wave intermission
  useEffect(() => {
    if (hud.phase === 'PREPARING' && hud.wave > 0 && hud.intermissionTimer !== null && hud.gameSpeed > 0) {
      const sec = Math.ceil(hud.intermissionTimer);
      if (sec >= 1 && sec <= 3 && sec !== lastCountdownSecRef.current) {
        lastCountdownSecRef.current = sec;
        soundEngine.playCountdownTick(sec === 1);
      }
    } else {
      lastCountdownSecRef.current = null;
    }
  }, [hud.phase, hud.wave, hud.intermissionTimer, hud.gameSpeed]);

  // Adaptive music state driver
  useEffect(() => {
    if (hud.eventId) {
      musicManager.setState(hud.bossBar ? 'event_boss' : 'event_theme');
    } else if (hud.realm === 'frostpunk') {
      musicManager.setState(hud.isStormWave || hud.bossBar ? 'frostpunk_storm' : 'frostpunk_calm');
    } else {
      musicManager.setState(hud.bossBar ? 'tdx_boss' : 'tdx_wave');
    }
  }, [hud.eventId, hud.realm, hud.isStormWave, Boolean(hud.bossBar)]);

  const handleHudUpdate = useCallback((nextHud: MatchHUDState) => {
    setHud(nextHud);
    if (
      selectedTowerUidRef.current &&
      !simRef.current!.towers.some((t) => t.uid === selectedTowerUidRef.current)
    ) {
      setSelectedTowerUid(null);
    }
  }, []);

  const computeMatchRewards = useCallback(
    (nextHud: MatchHUDState) => {
      const isWin = nextHud.phase === 'VICTORY';
      const isEndless = !activeEvent && (mode.id === 'endless' || mode.id === 'frost_endless');
      const totalW = activeEvent ? activeEvent.totalWaves : mode.totalWaves;
      const waveFraction = totalW > 0 ? nextHud.wave / totalW : nextHud.wave / 10;

      const scaleMult =
        isWin && activeEvent && typeof nextHud.eventRewardScalePct === 'number'
          ? Math.max(0.25, nextHud.eventRewardScalePct / 100)
          : 1;

      const goldEarned = Math.round(
        (isWin
          ? eventGoldReward
          : isEndless
            ? nextHud.wave * eventGoldReward
            : Math.round(eventGoldReward * waveFraction * 0.45)) * scaleMult
      );

      const strictCrystalZero = !activeEvent && (mode.id === 'easy' || mode.id === 'intermediate');
      const crystalsEarned = strictCrystalZero
        ? 0
        : Math.round(
            (isWin
              ? eventCrystalReward
              : isEndless
                ? nextHud.wave * eventCrystalReward
                : Math.round(eventCrystalReward * waveFraction * 0.35)) * scaleMult
          );

      let customTokensEarned = 0;
      if (isWin) {
        if (activeEvent) {
          customTokensEarned = eventDifficulty === 'nightmare' ? 3 : 2;
        } else if (mode.id === 'nightmare') {
          customTokensEarned = 3;
        } else if (
          mode.id === 'elite' ||
          mode.id === 'expert' ||
          mode.id === 'frost_standard' ||
          mode.id === 'frost_survival'
        ) {
          customTokensEarned = 2;
        } else {
          customTokensEarned = 1;
        }
      } else if (isEndless) {
        customTokensEarned = Math.floor(Math.max(0, nextHud.wave - 1) / 15);
      }

      const eventCoinsEarned = activeEvent
        ? Math.round(
            (isWin
              ? eventDifficulty === 'nightmare'
                ? (activeEvent.nightmareRewards.eventCoins ?? 450)
                : (activeEvent.normalRewards.eventCoins ?? 250)
              : nextHud.wave * (eventDifficulty === 'nightmare' ? 12 : 8)) * scaleMult
          )
        : 0;

      let moCoresEarned = 0;
      if (moResearchBaseUnlocked) {
        if (activeEvent) {
          if (isWin) {
            moCoresEarned = Math.max(
              1,
              Math.round(
                (eventDifficulty === 'nightmare'
                  ? (activeEvent.nightmareRewards.moCores ?? 5)
                  : (activeEvent.normalRewards.moCores ?? 3)) * scaleMult
              )
            );
          }
        } else if (mode.id === 'nightmare') {
          if (isWin) moCoresEarned = 5;
        } else if (isEndless) {
          const clearedWave = isWin ? nextHud.wave : nextHud.wave - 1;
          if (clearedWave >= 25) {
            moCoresEarned = Math.floor((clearedWave - 20) / 5) * 2;
          }
        }
      }

      const firstTimeMoBonus =
        moResearchBaseUnlocked && activeEvent && isWin && isFirstEventWinEligible ? 3 : 0;

      return {
        isWin,
        goldEarned,
        crystalsEarned,
        customTokensEarned,
        eventCoinsEarned,
        moCoresEarned,
        firstTimeMoBonus,
      };
    },
    [
      activeEvent,
      eventCrystalReward,
      eventDifficulty,
      eventGoldReward,
      isFirstEventWinEligible,
      moResearchBaseUnlocked,
      mode.id,
      mode.totalWaves,
    ]
  );

  const handleMatchEndCheck = useCallback(
    (nextHud: MatchHUDState) => {
      if (
        (nextHud.phase === 'VICTORY' || nextHud.phase === 'DEFEAT') &&
        !rewardClaimedRef.current
      ) {
        rewardClaimedRef.current = true;
        const rewards = computeMatchRewards(nextHud);
        onMatchEnd({
          victory: rewards.isWin,
          wave: nextHud.wave,
          goldEarned: rewards.goldEarned,
          crystalsEarned: rewards.crystalsEarned,
          customTokensEarned: rewards.customTokensEarned,
          eventCoinsEarned: rewards.eventCoinsEarned,
          moCoresEarned: rewards.moCoresEarned,
          eventId: activeEvent?.id,
          eventDifficulty,
          secretTracker: nextHud.secretTracker,
          placedTowerIds: Object.keys(nextHud.placedCounts).filter((id) => (nextHud.placedCounts[id] ?? 0) > 0),
          arksAliveCount: nextHud.arksAliveCount,
          refugeesSaved: nextHud.refugeesSaved,
          refugeesTotal: nextHud.refugeesTotal,
          site113GeneratorLevel: nextHud.site113GeneratorLevel,
          cutTrainsRescued: nextHud.cutTrainsRescued,
        });
      }
    },
    [activeEvent?.id, computeMatchRewards, eventDifficulty, onMatchEnd]
  );

  const handlePlaceTower = useCallback(
    (simX: number, simY: number, shiftKey: boolean) => {
      if (!placingTowerId) return;
      const placed = sim.placeTower(placingTowerId, simX, simY);
      if (placed) {
        if (!shiftKey) {
          setPlacingTowerId(null);
        }
        setSelectedTowerUid(placed.uid);
        setHud(sim.getHUDState());
      }
    },
    [placingTowerId, sim]
  );

  const handleActivateAbility = useCallback(
    (req: TargetedAbilityRequest) => {
      const cost = req.ability.cashCost ?? 0;
      if (cost > 0 && hud.cash < cost) return;
      if (req.ability.requiresTarget) {
        setPlacingTowerId(null);
        setTargetingAbility(req);
        return;
      }
      const ok = req.towerUid
        ? sim.triggerAbility(req.towerUid, req.ability.id)
        : sim.triggerAbilityByType(req.towerDefId, req.ability.id);
      if (ok) setHud(sim.getHUDState());
    },
    [hud.cash, sim]
  );

  const handleExecuteTargetedAbility = useCallback(
    (simX: number, simY: number) => {
      if (!targetingAbility) return;
      if (targetingAbility.ability.id === ARTILLERY_RETICLE_ID) {
        if (targetingAbility.towerUid) sim.setArtilleryZone(targetingAbility.towerUid, simX, simY);
        setTargetingAbility(null);
        setHud(sim.getHUDState());
        return;
      }
      if (targetingAbility.ability.id === 'boneyard_orbit_reticle') {
        if (targetingAbility.towerUid) sim.setBoneyardOrbit(targetingAbility.towerUid, simX, simY);
        setTargetingAbility(null);
        setHud(sim.getHUDState());
        return;
      }
      const ok = targetingAbility.towerUid
        ? sim.triggerAbility(targetingAbility.towerUid, targetingAbility.ability.id, simX, simY)
        : sim.triggerAbilityByType(
            targetingAbility.towerDefId,
            targetingAbility.ability.id,
            simX,
            simY
          );
      setTargetingAbility(null);
      if (ok) setHud(sim.getHUDState());
    },
    [targetingAbility, sim]
  );

  const handleCancelAction = useCallback(() => {
    setPlacingTowerId(null);
    setTargetingAbility(null);
    setLinkingArcTowerUid(null);
    setSelectedTowerUid(null);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        if (showPauseModal) {
          setShowPauseModal(false);
          return;
        }
        setPlacingTowerId(null);
        setTargetingAbility(null);
        setLinkingArcTowerUid(null);
        setSelectedTowerUid(null);
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const tid = loadout[idx];
        if (tid) {
          setTargetingAbility(null);
          setPlacingTowerId((prev) => (prev === tid ? null : tid));
          setSelectedTowerUid(null);
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (sim.phase === 'PREPARING' && sim.wave === 0) {
          sim.startNextWave();
        } else if (sim.phase === 'WAVE_ACTIVE' && sim.getHUDState().canSkipWave) {
          sim.skipWave();
        }
        setHud(sim.getHUDState());
      } else if ((e.key === 'Backspace' || e.key === 'Delete') && selectedTowerUidRef.current) {
        const tw = sim.towers.find((t) => t.uid === selectedTowerUidRef.current);
        if (
          tw &&
          tw.disabledLockTimer <= 0 &&
          !tw.permanentlyFrozen &&
          !(tw.chillLevel >= 100 && isFrostpunk)
        ) {
          sim.sellTower(selectedTowerUidRef.current);
          setSelectedTowerUid(null);
          setHud(sim.getHUDState());
        }
      } else {
        const abIdx = ABILITY_HOTKEYS.indexOf(e.key.toUpperCase());
        if (abIdx !== -1) {
          const currentHud = sim.getHUDState();
          const item = currentHud.abilitySummary[abIdx];
          if (item && item.readyCount > 0) {
            handleActivateAbility({
              towerDefId: item.towerId,
              ability: item.ability,
            });
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loadout, sim, handleActivateAbility, showPauseModal]);

  const handleRestartMatch = () => {
    simRef.current = new GameSimulation(map, modeId, eventId ?? undefined, eventDifficulty, playerLevel);
    rewardClaimedRef.current = false;
    setPlacingTowerId(null);
    setTargetingAbility(null);
    setLinkingArcTowerUid(null);
    setSelectedTowerUid(null);
    setHud(simRef.current.getHUDState());
  };

  const selectedTower = selectedTowerUid
    ? sim.towers.find((t) => t.uid === selectedTowerUid) ?? null
    : null;
  const selectedDef = selectedTower ? getTowerById(selectedTower.defId) ?? null : null;
  const selectedStats = selectedTower ? sim.getEffectiveTowerStats(selectedTower) : null;
  const selectedSlotStates = selectedTower ? sim.getTowerSlotStates(selectedTower) : [];

  const renderPathColumn = (tower: PlacedTower, path: 'top' | 'bottom') => {
    const def = getTowerById(tower.defId)!;
    if (path === 'bottom' && def.isSinglePath) {
      return (
        <div className="p-2.5 rounded bg-[#0E1622] border border-slate-800 flex flex-col justify-center items-center text-center text-[11px] text-slate-500 min-h-[168px]">
          <Lock className="w-4 h-4 mb-1.5 text-slate-600" />
          Single-Path Tower
        </div>
      );
    }

    const level = path === 'top' ? tower.topLevel : tower.bottomLevel;
    const otherLevel = path === 'top' ? tower.bottomLevel : tower.topLevel;
    const maxCap = otherLevel >= 3 ? 2 : 5;
    const lockedByCrosspath = otherLevel >= 3 && level >= 2;
    const list: UpgradeTier[] = path === 'top' ? def.topPath : def.bottomPath;
    const nextTier = list[level];
    const cost = sim.getUpgradeCost(tower, path);
    const canAfford =
      cost !== null &&
      hud.cash >= cost &&
      tower.rebuildTimer <= 0 &&
      tower.disabledLockTimer <= 0;

    const curStats = computeTowerStats(def, tower.topLevel, tower.bottomLevel);
    const nextStats = nextTier
      ? computeTowerStats(
          def,
          path === 'top' ? tower.topLevel + 1 : tower.topLevel,
          path === 'bottom' ? tower.bottomLevel + 1 : tower.bottomLevel
        )
      : curStats;

    const tocConverted =
      path === 'bottom' && isTocTopPathConversion(def.id, tower.topLevel, tower.bottomLevel);
    let displayTitle = nextTier ? `${nextTier.level}. ${nextTier.name}` : '';
    let displayDesc = nextTier ? nextTier.description : '';
    if (tocConverted && nextTier) {
      if (nextTier.level === 1) {
        displayTitle = '1. Rapid Mobilization (Converted)';
        displayDesc = '-15% Spawn Cooldown (Modern Logistics)';
      } else if (nextTier.level === 2) {
        displayTitle = '2. Fast-Track Deployment (Exosuits Removed)';
        displayDesc = '-35% Total Spawn Cooldown (Exosuits replaced with faster unit deployment)';
      }
    }

    const statDiffs: { label: string; before: string; after: string }[] = [];
    if (nextTier && !lockedByCrosspath && level < maxCap) {
      if (nextStats.damage !== curStats.damage) {
        statDiffs.push({ label: 'DMG', before: `${curStats.damage}`, after: `${nextStats.damage}` });
      }
      if (nextStats.range !== curStats.range) {
        statDiffs.push({ label: 'RNG', before: `${curStats.range}`, after: `${nextStats.range}` });
      }
      if (nextStats.fireRate !== curStats.fireRate && nextStats.fireRate > 0) {
        statDiffs.push({
          label: 'CD',
          before: curStats.fireRate > 0 ? `${(1 / curStats.fireRate).toFixed(2)}s` : '-',
          after: `${(1 / nextStats.fireRate).toFixed(2)}s`,
        });
      }
      if (nextStats.maxHp !== curStats.maxHp) {
        statDiffs.push({ label: 'HP', before: `${curStats.maxHp}`, after: `${nextStats.maxHp}` });
      }
      if (
        nextStats.spawnsUnit &&
        curStats.spawnsUnit &&
        nextStats.spawnsUnit.spawnInterval !== curStats.spawnsUnit.spawnInterval
      ) {
        statDiffs.push({
          label: 'SPAWN',
          before: `${curStats.spawnsUnit.spawnInterval.toFixed(1)}s`,
          after: `${nextStats.spawnsUnit.spawnInterval.toFixed(1)}s`,
        });
      }
    }

    return (
      <div className="relative p-2.5 rounded bg-[#141E2D] border border-slate-700/80 flex flex-col justify-between min-h-[172px]">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                path === 'top' ? 'text-amber-400' : 'text-sky-400'
              }`}
            >
              {def.isSinglePath ? 'PATH' : path === 'top' ? 'TOP' : 'BOT'} {level}/{maxCap}
            </span>
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className={`w-2.5 h-1.5 rounded-xs ${
                    n <= level
                      ? path === 'top'
                        ? 'bg-amber-400'
                        : 'bg-sky-400'
                      : n > maxCap
                        ? 'bg-rose-950 border border-rose-800/70'
                        : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>
          </div>

          {lockedByCrosspath ? (
            <div className="mt-3 p-2.5 rounded bg-rose-950/50 border border-rose-800/70 flex flex-col items-center justify-center text-center gap-1 min-h-[112px]">
              <Lock className="w-5 h-5 text-rose-400" />
              <span className="text-[11px] font-bold tracking-wide text-rose-300 uppercase">
                Locked at Tier 2
              </span>
              <span className="text-[10px] text-rose-300/75">Opposite path ≥ 3</span>
            </div>
          ) : level >= maxCap || !nextTier ? (
            <div className="mt-3 p-2.5 rounded bg-emerald-950/35 border border-emerald-700/50 flex items-center justify-center text-center min-h-[112px]">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Max Upgraded
              </span>
            </div>
          ) : (
            <>
              <div className="text-[11px] font-bold text-slate-100 leading-tight">
                {displayTitle}
              </div>
              <div className="text-[10px] text-slate-400 leading-snug line-clamp-2">
                {displayDesc}
              </div>
              {statDiffs.length > 0 && (
                <div className="pt-1 space-y-0.5 border-t border-slate-800/80 text-[10px] font-mono tabular-nums">
                  {statDiffs.slice(0, 3).map((sd) => (
                    <div key={sd.label} className="flex items-center justify-between">
                      <span className="text-slate-500">{sd.label}:</span>
                      <span className="text-emerald-400">
                        {sd.before} {'->'} {sd.after}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {!lockedByCrosspath && level < maxCap && nextTier && (
          <button
            onClick={() => {
              sim.upgradeTower(tower.uid, path);
              setHud(sim.getHUDState());
              setTick((v) => v + 1);
            }}
            disabled={!canAfford}
            className={`w-full mt-2 py-1.5 px-2 rounded text-[11px] font-bold font-mono tabular-nums transition-colors cursor-pointer ${
              canAfford
                ? path === 'top'
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            ${cost?.toLocaleString()}
          </button>
        )}
      </div>
    );
  };

  const cycleTargetMode = (tower: PlacedTower) => {
    const idx = TARGET_CYCLE.indexOf(tower.targetMode);
    const nextMode = TARGET_CYCLE[(idx + 1) % TARGET_CYCLE.length];
    sim.setTargetMode(tower.uid, nextMode);
    setTick((v) => v + 1);
  };

  const isGameOver = hud.phase === 'VICTORY' || hud.phase === 'DEFEAT';
  const isFrostpunk = hud.realm === 'frostpunk';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#080D14] text-slate-100 select-none">
      {/* Full-Viewport 3D Battlefield */}
      <Battlefield3D
        sim={sim}
        placingTowerId={placingTowerId}
        selectedTowerUid={selectedTowerUid}
        targetingAbility={targetingAbility}
        linkingArcTowerUid={linkingArcTowerUid}
        graphicsQuality={graphicsQuality}
        touchConfirmPlacement={touchConfirmPlacement}
        onRegisterCameraControls={(api) => {
          cameraControlsRef.current = api;
        }}
        onSelectTower={(uid) => {
          setLinkingArcTowerUid(null);
          setSelectedTowerUid(uid);
        }}
        onPlaceTower={handlePlaceTower}
        onExecuteTargetedAbility={handleExecuteTargetedAbility}
        onLinkArcTarget={(targetUid) => {
          if (linkingArcTowerUid) {
            sim.linkArcScientist(linkingArcTowerUid, targetUid);
            setLinkingArcTowerUid(null);
            setHud(sim.getHUDState());
            setTick((v) => v + 1);
          }
        }}
        onCancelAction={handleCancelAction}
        onHudUpdate={handleHudUpdate}
        onMatchEndCheck={handleMatchEndCheck}
      />

      {/* TOP-CENTER TACTICAL HUD + FROSTPUNK TELEMETRY + BOSS BAR */}
      <div className="absolute top-2 safe-pt left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none max-w-[96vw]">
        <div className="pointer-events-auto bg-[#0D1521] border border-slate-700/90 rounded-md px-3 py-1.5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5 shadow-2xl">
          {/* Wave & Hostiles */}
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block leading-none">
                Wave
              </span>
              <span className="font-mono text-sm font-bold text-amber-400">
                {hud.wave}
                {hud.totalWaves > 0 ? `/${hud.totalWaves}` : ' ∞'}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block leading-none">
                Hostiles
              </span>
              <span className="font-mono text-sm font-bold text-slate-100">
                {hud.enemiesRemaining}
              </span>
            </div>
            {hud.isBreatherWave && (
              <div
                className="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-300 font-mono text-[10px] font-bold tracking-wider uppercase"
                title="Randomized Breather Prep Wave — reduced enemy wave density so you can invest in upgrades and Shield protection."
              >
                PREP WAVE — FEWER ENEMIES
              </div>
            )}
          </div>

          <span className="h-6 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

          {/* Base / Generator Flame HP */}
          <div className="w-28 sm:w-32">
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums mb-0.5">
              <span className={`font-semibold flex items-center gap-1 ${isFrostpunk ? 'text-orange-300' : 'text-slate-400'}`}>
                {isFrostpunk && <Flame className="w-3 h-3 text-orange-400" />}
                {isFrostpunk ? 'FLAME HP' : 'BASE HP'}
              </span>
              <span
                className={
                  hud.baseHp > hud.maxBaseHp * 0.4 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'
                }
              >
                {hud.baseHp}/{hud.maxBaseHp}
              </span>
            </div>
            <div className="h-2 bg-slate-900 border border-slate-800 rounded-xs overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  isFrostpunk
                    ? hud.baseHp > hud.maxBaseHp * 0.4
                      ? 'bg-orange-500'
                      : 'bg-rose-500'
                    : hud.baseHp > hud.maxBaseHp * 0.4
                      ? 'bg-emerald-500'
                      : 'bg-rose-500'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.baseHp / hud.maxBaseHp) * 100))}%`,
                }}
              />
            </div>
          </div>

          {/* Frostpunk Weather + Overdrive */}
          {isFrostpunk && (
            <>
              <div
                className={`px-2 py-1 rounded border text-[10px] font-mono font-bold flex items-center gap-1.5 ${
                  hud.isStormWave || (hud.coldStageTemp ?? -20) <= -80
                    ? 'bg-sky-950/90 border-sky-400 text-sky-200'
                    : 'bg-[#142030] border-slate-700 text-slate-300'
                }`}
              >
                <Snowflake className="w-3 h-3 text-sky-400" />
                {hud.coldStageTemp
                  ? `${hud.coldStageTemp}°C ${hud.isStormWave ? 'WHITEOUT' : 'COLD'}`
                  : hud.isStormWave
                    ? '-90°C BLIZZARD'
                    : '-20°C FROST'}
                <span className="text-orange-300">· HEAT T{hud.heatPowerTier ?? 1}</span>
                {hud.frozenCount > 0 && (
                  <span className="text-rose-300">· {hud.frozenCount} FRZ</span>
                )}
              </div>

              <button
                onClick={() => {
                  sim.triggerGeneratorOverdrive();
                  setHud(sim.getHUDState());
                }}
                disabled={hud.overdriveCooldown > 0 || hud.cash < hud.overdriveCost}
                title="Heats entire map & melts Frost for 16s!"
                className={`px-2.5 py-1 rounded border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  hud.overdriveActiveTimer > 0
                    ? 'bg-orange-500 border-orange-300 text-slate-950'
                    : hud.overdriveCooldown <= 0 && hud.cash >= hud.overdriveCost
                      ? 'bg-orange-500/20 hover:bg-orange-500 hover:text-slate-950 border-orange-500/70 text-orange-300'
                      : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                {hud.overdriveActiveTimer > 0
                  ? `OVERDRIVE ${Math.ceil(hud.overdriveActiveTimer)}s`
                  : hud.overdriveCooldown > 0
                    ? `Overdrive ${Math.ceil(hud.overdriveCooldown)}s`
                    : `Overdrive $${hud.overdriveCost} (${Math.round((hud.overdriveRiskPct ?? 0.25) * 100)}% Risk)`}
              </button>
            </>
          )}

          {/* Cash */}
          <div className="px-2.5 py-1 rounded bg-[#142030] border border-amber-500/40 font-mono text-sm font-bold text-amber-300 tabular-nums">
            ${hud.cash.toLocaleString()}
          </div>

          {/* Speed */}
          <div className="flex items-center gap-0.5 p-0.5 rounded bg-[#142030] border border-slate-800">
            {([0, 1, 1.5, 2] as const).map((spd) => (
              <button
                key={spd}
                onClick={() => {
                  sim.gameSpeed = spd;
                  setHud(sim.getHUDState());
                }}
                className={`px-2 py-1 rounded text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                  hud.gameSpeed === spd
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
                title={spd === 0 ? 'Pause' : `${spd}x Speed`}
              >
                {spd === 0 ? <Pause className="w-3.5 h-3.5" /> : `${spd}x`}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              sim.autoSkip = !sim.autoSkip;
              setHud(sim.getHUDState());
            }}
            className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              hud.autoSkip
                ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                : 'bg-[#142030] border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            Auto
          </button>

          <button
            onClick={() => {
              sim.showDamageNumbers = !sim.showDamageNumbers;
              setHud(sim.getHUDState());
            }}
            className={`hidden sm:inline-flex px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              hud.showDamageNumbers
                ? 'bg-slate-700 border-slate-600 text-slate-100'
                : 'bg-[#142030] border-slate-800 text-slate-500'
            }`}
          >
            DMG
          </button>

          {/* Wave / Intermission Button */}
          {(() => {
            const isIntermission = hud.phase === 'PREPARING' && hud.wave > 0 && hud.intermissionTimer !== null;
            const canClickWaveBtn =
              (hud.phase === 'PREPARING' && hud.wave === 0) ||
              (hud.phase === 'WAVE_ACTIVE' && hud.canSkipWave);
            return (
              <button
                onClick={() => {
                  if (hud.phase === 'PREPARING' && hud.wave === 0) sim.startNextWave();
                  else if (hud.phase === 'WAVE_ACTIVE' && hud.canSkipWave) sim.skipWave();
                  setHud(sim.getHUDState());
                }}
                disabled={!canClickWaveBtn}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wide transition-colors whitespace-nowrap tabular-nums ${
                  canClickWaveBtn
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                    : isIntermission
                      ? 'bg-sky-950/90 border border-sky-500/60 text-sky-200 cursor-default'
                      : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
              >
                {hud.phase === 'PREPARING' ? (
                  isIntermission ? (
                    <Clock className="w-3.5 h-3.5 text-sky-300" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )
                ) : (
                  <SkipForward className="w-3.5 h-3.5" />
                )}
                {hud.phase === 'PREPARING'
                  ? hud.wave === 0
                    ? 'Start Wave 1'
                    : isIntermission
                      ? `Next Wave in ${hud.intermissionTimer!.toFixed(1)}s`
                      : `Wave ${hud.wave + 1}`
                  : hud.canSkipWave
                    ? 'Skip Wave'
                    : `Skip (${hud.skipCountdown}s)`}
              </button>
            );
          })()}

          <button
            onClick={() => setShowPauseModal(true)}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
            title="Settings & Audio"
            aria-label="Settings and Audio"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onExit}
            className="p-1.5 rounded bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-600 text-slate-300 hover:text-rose-200 transition-colors cursor-pointer"
            title="Exit to Lobby"
            aria-label="Exit Match"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Event Telemetry Strip (Active Event Mechanics & Lantern Pylons) */}
        {activeEvent && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 bg-[#0B121D]/95 border border-slate-700/90 rounded-md px-3 py-1 text-[11px] shadow-xl">
            <span
              className="font-mono font-bold uppercase flex items-center gap-1"
              style={{ color: activeEvent.accentColor }}
            >
              <Sparkles className="w-3 h-3" />
              {activeEvent.name} ({eventDifficulty === 'nightmare' ? 'NIGHTMARE' : 'NORMAL'})
            </span>

            {hud.radiationCloudCount !== undefined && hud.radiationCloudCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-lime-950/70 border border-lime-500/50 text-lime-300 font-mono font-bold">
                RAD CLOUDS: {hud.radiationCloudCount}
              </span>
            )}

            {hud.coalSledActive && (
              <span className="px-2 py-0.5 rounded bg-amber-950/70 border border-amber-500/50 text-amber-300 font-mono font-bold">
                COAL SLED CONVOY (RISK 10%)
              </span>
            )}

            {hud.isBloodEclipse && (
              <span className="px-2 py-0.5 rounded bg-rose-950/80 border border-rose-500/60 text-rose-200 font-mono font-bold">
                BLOOD ECLIPSE (-30% DARK RNG)
              </span>
            )}

            {hud.lanternPylons &&
              hud.lanternPylons.map((lp, idx) => {
                const lit = lp.litTimer > 0;
                const canPay = hud.cash >= lp.cost;
                return (
                  <button
                    key={lp.uid}
                    onClick={() => {
                      sim.igniteLantern(lp.uid);
                      setHud(sim.getHUDState());
                    }}
                    disabled={!lit && !canPay}
                    className={`px-2 py-0.5 rounded border font-mono font-bold transition-colors cursor-pointer ${
                      lit
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : canPay
                          ? 'bg-purple-500/20 hover:bg-amber-500 hover:text-slate-950 border-purple-400/60 text-purple-200'
                          : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {lit ? `Lantern #${idx + 1} (${Math.ceil(lp.litTimer)}s)` : `Ignite #${idx + 1} $${lp.cost}`}
                  </button>
                );
              })}

            {hud.activeEra && (
              <span className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/50 text-cyan-200 font-mono font-bold flex items-center gap-1">
                <Clock className="w-3 h-3" />
                ERA: {hud.activeEra}
              </span>
            )}

            {activeEvent.id === 'event_tower_battles' && (() => {
              const placedZed = (hud.placedCounts['zed'] ?? 0) > 0 || (hud.placedCounts['golden_zed'] ?? 0) > 0;
              const placedEngineer = (hud.placedCounts['engineer'] ?? 0) > 0;
              const eligible = placedZed && placedEngineer;
              return (
                <span
                  className={`px-2 py-0.5 rounded border font-mono font-bold ${
                    eligible
                      ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                  title="Win with Engineer AND Z.E.D. (or Golden Z.E.D.) placed to unlock Mega Z.E.D."
                >
                  MEGA Z.E.D.: [{placedZed ? '✓' : '✗'} Z.E.D. or Golden Z.E.D. (opt.)] + [{placedEngineer ? '✓' : '✗'} Engineer]
                </span>
              );
            })()}
            {activeEvent.id === 'event_santas_plea' && hud.secretTracker && (() => {
              const st = hud.secretTracker;
              const eligible =
                !st.hadBaseDamage &&
                st.towerDeaths === 0 &&
                !st.usedNonFrostTower &&
                !st.usedHealerTower;
              return (
                <span
                  className={`px-2 py-0.5 rounded border font-mono font-bold ${
                    eligible
                      ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {eligible ? 'SECRET TRACK: POLAR EXPRESS ACTIVE' : 'SECRET TRACK: FAILED'}
                </span>
              );
            })()}

            {activeEvent.id === 'event_summer_break' && hud.secretTracker && (() => {
              const st = hud.secretTracker;
              const eligible =
                eventDifficulty === 'nightmare' ||
                (!st.hadBaseDamage && st.navalAliveCount >= 1);
              return (
                <span
                  className={`px-2 py-0.5 rounded border font-mono font-bold ${
                    eligible
                      ? 'bg-cyan-950/80 border-cyan-500/60 text-cyan-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {eligible
                    ? 'SECRET TRACK: FLYING DUTCHMAN READY'
                    : 'SECRET: 0 BASE DMG + 1 NAVAL TOWER'}
                </span>
              );
            })()}

            {activeEvent.id === 'event_evolutions' && (
              <span
                className={`px-2.5 py-0.5 rounded border font-mono font-bold ${
                  hud.scientistRescued
                    ? 'bg-emerald-950/85 border-emerald-400/70 text-emerald-300'
                    : (hud.scientistEscortHp ?? 0) > 0
                      ? 'bg-sky-950/85 border-sky-400/70 text-sky-200'
                      : 'bg-rose-950/85 border-rose-500/70 text-rose-300'
                }`}
              >
                {hud.scientistRescued
                  ? 'LEAD SCIENTIST EXTRACTED (+RP SECURED)'
                  : (hud.scientistEscortHp ?? 0) > 0
                    ? `SCIENTIST CONVOY: ${Math.ceil(hud.scientistEscortHp ?? 0).toLocaleString()} / ${Math.ceil(hud.scientistEscortMaxHp ?? 1).toLocaleString()} HP`
                    : 'SCIENTIST CONVOY LOST'}
              </span>
            )}

            {/* Frostpunk Story Event HUD Counters */}
            {activeEvent.id === 'event_fp_arks' && (
              <span className="px-2.5 py-0.5 rounded border bg-emerald-950/80 border-emerald-400/60 text-emerald-200 font-mono font-bold">
                SEEDLING ARKS ALIVE: {hud.arksAliveCount ?? 0} / {hud.arksTotal ?? 5}
              </span>
            )}

            {activeEvent.id === 'event_fp_refugees' && (
              <>
                <span className="px-2.5 py-0.5 rounded border bg-sky-950/80 border-sky-400/60 text-sky-200 font-mono font-bold">
                  REFUGEES SAVED: {hud.refugeesSaved ?? 0} / {hud.refugeesTotal ?? 20} (REQ {hud.refugeesRequired ?? 12})
                </span>
                <span className="px-2.5 py-0.5 rounded border bg-amber-950/80 border-amber-500/60 text-amber-200 font-mono font-bold">
                  BARRICADE: {hud.barricadeWallHp ?? 0} / {hud.barricadeWallMaxHp ?? 0}
                </span>
                <button
                  onClick={() => {
                    sim.repairBarricadeWall();
                    setHud(sim.getHUDState());
                  }}
                  disabled={
                    hud.cash < (hud.barricadeWallRepairCost ?? 400) ||
                    (hud.barricadeWallHp ?? 0) >= (hud.barricadeWallMaxHp ?? 1)
                  }
                  className="px-2.5 py-0.5 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-45 disabled:cursor-not-allowed text-amber-200 font-mono font-bold cursor-pointer"
                >
                  Repair Wall (${hud.barricadeWallRepairCost ?? 400})
                </button>
              </>
            )}

            {activeEvent.id === 'event_fp_last_autumn' && (
              <>
                <span className="px-2.5 py-0.5 rounded border bg-orange-950/80 border-orange-400/60 text-orange-200 font-mono font-bold">
                  {hud.autumnSeasonLabel ?? 'AUTUMN'} ({hud.autumnTempC ?? 15}°C)
                </span>
                <span className="px-2.5 py-0.5 rounded border bg-sky-950/80 border-sky-400/60 text-sky-200 font-mono font-bold">
                  SITE 113 GEN LV.{hud.site113GeneratorLevel ?? 1} / 5
                </span>
                {(hud.site113GeneratorLevel ?? 1) < 5 && (
                  <button
                    onClick={() => {
                      sim.upgradeSite113Generator();
                      setHud(sim.getHUDState());
                    }}
                    disabled={hud.cash < (hud.site113GeneratorUpgradeCost ?? 99999)}
                    className="px-2.5 py-0.5 rounded border border-sky-400/70 bg-sky-500/20 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-45 disabled:cursor-not-allowed text-sky-200 font-mono font-bold cursor-pointer"
                  >
                    Upgrade Gen (${(hud.site113GeneratorUpgradeCost ?? 0).toLocaleString()})
                  </button>
                )}
              </>
            )}

            {activeEvent.id === 'event_fp_surge' && (
              <span className="px-2.5 py-0.5 rounded border bg-cyan-950/80 border-cyan-400/60 text-cyan-200 font-mono font-bold">
                CUT TRAINS RESCUED: {hud.cutTrainsRescued ?? 0} / {hud.cutTrainsTotal ?? 10}
              </span>
            )}

            {hud.eventRewardScalePct !== undefined && hud.eventRewardScalePct < 100 && (
              <span className="px-2 py-0.5 rounded border bg-amber-950/75 border-amber-500/50 text-amber-300 font-mono font-bold">
                REWARD SCALE: {hud.eventRewardScalePct}%
              </span>
            )}

            {/* Space Station Timed Event HUD */}
            {hud.isSpaceStationEvent && (
              <>
                <span className="px-2.5 py-0.5 rounded border bg-sky-950/90 border-sky-400 text-sky-200 font-mono font-bold flex items-center gap-1 tabular-nums">
                  <Clock className="w-3 h-3 text-sky-300" />
                  SURVIVAL: {formatLockoutMMSS(hud.spaceStationTimeLeft ?? 0)}
                </span>
                <span className="px-2.5 py-0.5 rounded border bg-purple-950/85 border-purple-400/60 text-purple-200 font-mono font-bold">
                  TIER {hud.spaceStationEscalationTier ?? 1}/6
                </span>
                {(hud.hostileEvolvedTowersAlive ?? 0) > 0 && (
                  <span className="px-2.5 py-0.5 rounded border bg-rose-950/85 border-rose-400 text-rose-200 font-mono font-bold">
                    HOSTILE TOWERS: {hud.hostileEvolvedTowersAlive}
                  </span>
                )}
                {hud.mastermindArrived && (
                  <span className="px-2.5 py-0.5 rounded border bg-rose-950 border-rose-400 text-rose-100 font-mono font-bold">
                    DIRECTOR HELENA ON STATION
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {/* Arc Scientist Bio-Link Target Prompt */}
        {linkingArcTowerUid && (
          <div className="pointer-events-auto px-4 py-1.5 rounded bg-emerald-950 border-2 border-emerald-400 text-xs font-bold text-emerald-100 flex items-center gap-3 shadow-xl">
            <Crosshair className="w-4 h-4 text-emerald-300" />
            <span>CLICK ANY ALLIED TOWER IN RANGE TO BIO-LINK — RIGHT-CLICK / ESC TO CANCEL</span>
            <button
              onClick={() => setLinkingArcTowerUid(null)}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {/* General Fallout Nuclear Target Warning */}
        {hud.nuclearTarget && (
          <div className="pointer-events-auto animate-boss-warning px-4 py-1.5 rounded bg-rose-950/95 border-2 border-rose-400 text-xs font-mono font-bold text-rose-100 flex items-center gap-2 shadow-2xl">
            <AlertTriangle className="w-4 h-4 text-rose-300" />
            <span>
              MINI-NUKE LOCK ON TOWER CLUSTER — DETONATION IN {hud.nuclearTarget.countdown.toFixed(1)}s
            </span>
          </div>
        )}

        {/* Farm supply crates: dropped from the sky each wave by top-path farms */}
        {hud.supplyCrates.length > 0 && (
          <div className="pointer-events-auto flex flex-col items-start gap-1.5">
            {hud.supplyCrates.map((c) => (
              <button
                key={c.uid}
                onClick={() => {
                  sim.collectSupplyCrate(c.uid);
                  setHud(sim.getHUDState());
                }}
                className="px-3 py-1.5 rounded border-2 border-emerald-400 bg-emerald-950/95 text-xs font-bold text-emerald-200 flex items-center gap-2 shadow-xl cursor-pointer hover:bg-emerald-900"
              >
                <span>SUPPLY CRATE +${c.value.toLocaleString()}</span>
                <span className="font-mono tabular-nums text-emerald-400">{Math.ceil(c.life)}s</span>
              </button>
            ))}
          </div>
        )}

        {/* Targeted Ability Instruction Banner */}
        {targetingAbility && (
          <div className="pointer-events-auto px-4 py-1.5 rounded bg-sky-950 border-2 border-sky-400 text-xs font-bold text-sky-100 flex items-center gap-3 shadow-xl">
            <Crosshair className="w-4 h-4 text-sky-300" />
            <span>
              CLICK MAP TO DEPLOY {targetingAbility.ability.name.toUpperCase()}
              {targetingAbility.ability.cashCost
                ? ` ($${targetingAbility.ability.cashCost.toLocaleString()})`
                : ''}{' '}
              — RIGHT-CLICK / ESC TO CANCEL
            </span>
            <button
              onClick={() => setTargetingAbility(null)}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Boss Health Bar */}
        {hud.bossBar && (
          <div
            key={hud.bossBar.name}
            className="animate-boss-bar-enter w-[540px] max-w-[92vw] bg-[#120910] border-2 border-rose-500/80 rounded-md px-4 py-2 shadow-2xl"
          >
            <div className="flex items-center justify-between text-xs font-bold mb-1">
              <span className="text-rose-300 font-display text-base uppercase tracking-wider">
                {hud.bossBar.name}
              </span>
              <span className="font-mono text-rose-200 tabular-nums">
                {hud.bossBar.hp.toLocaleString()} / {hud.bossBar.maxHp.toLocaleString()}
              </span>
            </div>
            <div className="h-3 bg-slate-950 border border-rose-900/70 rounded-xs overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-all duration-100"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.bossBar.hp / hud.bossBar.maxHp) * 100))}%`,
                }}
              />
            </div>
            {hud.bossBar.channelText && (
              <div className="mt-1.5 text-[11px] font-mono font-bold text-amber-300 flex items-center gap-1.5 animate-boss-warning">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                {hud.bossBar.channelText}
              </div>
            )}
          </div>
        )}

        {/* Boss Strike Telegraph Warning */}
        {!hud.nuclearTarget && (hud.bossTelegraphs?.length ?? 0) > 0 && (
          <div className="pointer-events-none animate-boss-warning px-3.5 py-1 rounded bg-rose-950/95 border border-rose-400/90 text-[11px] font-mono font-bold text-rose-100 flex items-center gap-2 shadow-xl">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-300" />
            <span>
              BOSS STRIKE TELEGRAPHED — IMPACT IN {hud.bossTelegraphs![0].countdown.toFixed(1)}s
            </span>
          </div>
        )}

        {/* Prominent 5s Intermission Countdown Banner */}
        {hud.phase === 'PREPARING' && hud.wave > 0 && hud.intermissionTimer !== null && !targetingAbility && (
          <div
            className={`animate-intermission-pulse px-4 py-1 rounded border text-xs font-mono font-bold tracking-wide shadow-lg flex items-center gap-2 transition-colors ${
              hud.intermissionTimer <= 2.0
                ? 'bg-[#171B26]/95 border-amber-400/80 text-amber-200'
                : 'bg-[#0C1929]/95 border-sky-400/70 text-sky-200'
            }`}
          >
            <Clock className={`w-3.5 h-3.5 ${hud.intermissionTimer <= 2.0 ? 'text-amber-400' : 'text-sky-400'}`} />
            <span>NEXT WAVE IN {hud.intermissionTimer.toFixed(1)}s</span>
          </div>
        )}

        {/* Wave Transition & Boss Arrival Banner */}
        {hud.bannerMessage &&
          !targetingAbility &&
          (!hud.bossBar ||
            hud.bannerMessage.includes('BOSS') ||
            hud.bannerMessage.includes('WARNING') ||
            hud.bannerMessage.includes('REWIND')) && (() => {
            const isBossAlert =
              hud.bannerMessage.includes('BOSS') ||
              hud.bannerMessage.includes('WARNING') ||
              hud.bannerMessage.includes('BLOOD ECLIPSE') ||
              hud.bannerMessage.includes('REWIND');
            return (
              <div
                key={hud.bannerMessage}
                className={`px-4 py-1.5 rounded border text-xs font-bold tracking-wide shadow-xl flex items-center gap-2 ${
                  isBossAlert
                    ? 'animate-boss-warning bg-rose-950/95 border-rose-400 text-rose-100 uppercase'
                    : 'animate-wave-banner bg-[#0D1521]/95 border-amber-500/60 text-amber-300'
                }`}
              >
                {isBossAlert && <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0" />}
                <span>{hud.bannerMessage}</span>
              </div>
            );
          })()}
      </div>

      {/* TOP-RIGHT COMPACT AUDIO MINI-WIDGET */}
      <div className="hidden md:flex absolute top-3 right-3 z-20 items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0D1521] border border-slate-700/90 text-[11px] shadow-xl">
        <Music className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span className="max-w-[140px] truncate font-medium text-slate-200">
          {musicSnap.nowPlayingTitle}
        </span>
        <button
          onClick={() => {
            musicManager.unlock();
            musicManager.skipPhrase();
          }}
          className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
          title="Skip Music Phrase"
        >
          <SkipForward className="w-3 h-3" />
        </button>
        <button
          onClick={() => {
            musicManager.unlock();
            musicManager.setMuted(!musicSnap.muted);
          }}
          className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
          title={musicSnap.muted ? 'Unmute Audio' : 'Mute Audio'}
        >
          {musicSnap.muted ? (
            <VolumeX className="w-3.5 h-3.5 text-rose-400" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-sky-400" />
          )}
        </button>
      </div>

      {/* LEFT-SIDE INSPECTOR PANEL */}
      {selectedTower && selectedDef && selectedStats && (
        <aside
          className="absolute top-24 sm:top-20 left-2 sm:left-3 bottom-32 sm:bottom-28 max-h-[calc(100vh-14rem)] w-[340px] max-w-[92vw] z-20 bg-[#0D1521] border border-slate-700 rounded-md p-3 flex flex-col justify-between overflow-y-auto overscroll-contain shadow-2xl"
          style={{ touchAction: 'pan-y' }}
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="space-y-2.5">
            {/* Header */}
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <TowerIcon tower={selectedDef} size={38} className="shrink-0" />
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold text-slate-100 truncate leading-tight">
                    {selectedDef.name}
                  </div>
                  <div className="text-[11px] font-mono text-amber-400 flex flex-wrap items-center gap-1.5">
                    <span>
                      {selectedDef.isSinglePath
                        ? `Level ${selectedTower.topLevel}/5`
                        : `Path ${selectedTower.topLevel}-${selectedTower.bottomLevel}`}
                      {selectedTower.terrainPlacedOn === 'Cliff' && ' · Cliff +15% RNG'}
                    </span>
                    {selectedStats.noHeal && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-950 border border-rose-500/70 text-rose-300 text-[9px] font-bold">
                        NO HEAL
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedTowerUid(null)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close Inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Frostpunk Status Badges */}
            {isFrostpunk && (
              <div className="flex flex-wrap gap-1.5 text-[10px] font-mono font-bold">
                <span
                  className={`px-2 py-0.5 rounded border ${
                    selectedTower.chillLevel >= 100
                      ? 'bg-sky-950 border-sky-400 text-sky-200'
                      : selectedTower.chillLevel >= 40
                        ? 'bg-sky-900/50 border-sky-500/50 text-sky-300'
                        : selectedTower.isWarm
                          ? 'bg-orange-950/60 border-orange-500/50 text-orange-300'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {selectedTower.chillLevel >= 100
                    ? 'FROZEN (0% FIRE)'
                    : selectedTower.chillLevel >= 40
                      ? `CHILLED -30% (${Math.round(selectedTower.chillLevel)}%)`
                      : selectedTower.isWarm
                        ? 'WARMTH PROTECTED'
                        : `CHILL ${Math.round(selectedTower.chillLevel)}%`}
                </span>

                {selectedTower.lowMoraleTimer > 0 && (
                  <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-600 text-rose-200">
                    LOW MORALE -25% ({Math.ceil(selectedTower.lowMoraleTimer)}s)
                  </span>
                )}
                {selectedTower.engineerBoostTimer > 0 && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400 text-amber-200">
                    CHIEF ENG 4x ({Math.ceil(selectedTower.engineerBoostTimer)}s)
                  </span>
                )}
                {selectedTower.disabledLockTimer > 0 && (
                  <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-500 text-rose-200">
                    LOCKED: {formatLockoutMMSS(selectedTower.disabledLockTimer)}
                  </span>
                )}
              </div>
            )}

            {/* Event Debuff & Soul Harbinger Status Badges */}
            {((selectedTower.radiationTimer ?? 0) > 0 ||
              (selectedTower.dreadCurseTimer ?? 0) > 0 ||
              (selectedTower.timeBubbleTimer ?? 0) > 0 ||
              (selectedTower.steamExtinguishTimer ?? 0) > 0 ||
              selectedTower.defId === 'soul_harbinger') && (
              <div className="flex flex-wrap gap-1.5 text-[10px] font-mono font-bold">
                {(selectedTower.radiationTimer ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded bg-lime-950 border border-lime-500 text-lime-300">
                    RADIATED ({Math.ceil(selectedTower.radiationTimer!)}s)
                  </span>
                )}
                {(selectedTower.dreadCurseTimer ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded bg-purple-950 border border-purple-500 text-purple-200">
                    DREAD CURSE -35% ({Math.ceil(selectedTower.dreadCurseTimer!)}s)
                  </span>
                )}
                {(selectedTower.timeBubbleTimer ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-400 text-cyan-200">
                    TIME-BUBBLE STASIS ({Math.ceil(selectedTower.timeBubbleTimer!)}s)
                  </span>
                )}
                {(selectedTower.steamExtinguishTimer ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded bg-sky-950 border border-sky-400 text-sky-200">
                    HUB EXTINGUISHED ({Math.ceil(selectedTower.steamExtinguishTimer!)}s)
                  </span>
                )}
                {selectedTower.defId === 'soul_harbinger' && (
                  <span className="px-2 py-0.5 rounded bg-fuchsia-950 border border-fuchsia-400 text-fuchsia-200">
                    SOULS: {selectedTower.souls ?? 0} / {selectedStats.soulMaxCapacity ?? 50}
                  </span>
                )}
              </div>
            )}

            {/* Tower HP Bar */}
            <div className="p-2 rounded bg-[#141E2D] border border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className="text-slate-400 font-semibold flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" /> Tower HP
                </span>
                <span className="font-mono font-semibold text-slate-200">
                  {Math.ceil(selectedTower.hp)} / {selectedTower.maxHp}
                  {selectedTower.shield > 0 ? ` (+${Math.ceil(selectedTower.shield)})` : ''}
                </span>
              </div>
              <div className="h-2 bg-slate-950 rounded-xs overflow-hidden">
                <div
                  className={`h-full ${
                    selectedTower.hp / selectedTower.maxHp > 0.5
                      ? 'bg-emerald-500'
                      : selectedTower.hp / selectedTower.maxHp > 0.25
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                  }`}
                  style={{
                    width: `${Math.max(0, Math.min(100, (selectedTower.hp / selectedTower.maxHp) * 100))}%`,
                  }}
                />
              </div>
            </div>

            {/* Kills, Damage & Targeting */}
            <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums">
              <div className="p-2 rounded bg-[#141E2D] border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase">Kills</div>
                <div className="font-mono font-bold text-slate-100">
                  {selectedTower.kills.toLocaleString()}
                </div>
              </div>
              <div className="p-2 rounded bg-[#141E2D] border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase">Total DMG</div>
                <div className="font-mono font-bold text-amber-400">
                  {Math.round(selectedTower.totalDamage).toLocaleString()}
                </div>
              </div>
              <button
                onClick={() => cycleTargetMode(selectedTower)}
                className="p-2 rounded bg-[#182538] hover:bg-[#1F3047] border border-sky-500/40 text-left cursor-pointer transition-colors"
                title="Click to cycle targeting priority"
              >
                <div className="text-[10px] text-sky-400 uppercase flex items-center gap-1">
                  <Crosshair className="w-3 h-3" /> Target
                </div>
                <div className="font-mono font-bold text-slate-100 truncate">
                  {selectedTower.targetMode}
                </div>
              </button>
            </div>

            {/* Stats Strip */}
            <div className="grid grid-cols-3 gap-1.5 px-2.5 py-1.5 rounded bg-[#0A1019] border border-slate-800 text-[10px] font-mono tabular-nums">
              {selectedStats.canTowerAttack === false ? (
                <>
                  <div>
                    <span className="text-slate-500">ROLE </span>
                    <span className="text-sky-300">{selectedDef.role.toUpperCase()}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">RNG </span>
                    <span className="text-slate-200">
                      {selectedStats.mapWideRange || selectedStats.range >= 999
                        ? 'MAP-WIDE'
                        : selectedStats.range}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">MODE </span>
                    <span className="text-emerald-300">
                      {selectedSlotStates.length > 0 ? `${selectedSlotStates.length} SLOT` : 'PASSIVE'}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <span className="text-slate-500">DMG </span>
                    <span className="text-slate-200">{selectedStats.damage}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">RNG </span>
                    <span className="text-slate-200">
                      {selectedStats.mapWideRange || selectedStats.range >= 999
                        ? 'MAP-WIDE'
                        : selectedStats.range}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">CD </span>
                    <span className="text-slate-200">
                      {selectedStats.fireRate > 0 ? `${(1 / selectedStats.fireRate).toFixed(2)}s` : '-'}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Hangar 5-0 VTOL Mode Toggle */}
            {selectedTower.defId === 'hangar' && selectedTower.topLevel >= 5 && (
              <button
                onClick={() => {
                  sim.toggleHangarVtolMode(selectedTower.uid);
                  setTick((v) => v + 1);
                }}
                className="w-full px-2.5 py-1.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/50 text-sky-300 text-xs font-semibold flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5" />
                  Heavy VTOL AI Mode
                </span>
                <span className="font-mono text-amber-300">
                  {selectedTower.vtolHuntBoss ? 'HUNT BOSS' : 'GUARD SPOT'}
                </span>
              </button>
            )}

            {/* Arc Scientist Bio-Link Inspector Controls */}
            {selectedTower.defId === 'arc_scientist' && (() => {
              const linkedPartner = selectedTower.linkedTargetUid
                ? sim.towers.find((t) => t.uid === selectedTower.linkedTargetUid)
                : null;
              const linkedDef = linkedPartner ? getTowerById(linkedPartner.defId) : null;
              const isLinkingThis = linkingArcTowerUid === selectedTower.uid;
              return (
                <div className="p-2.5 rounded bg-[#0A1019] border border-emerald-500/40 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-emerald-300">
                      BIO-LINK PARTNER
                    </span>
                    <span className="font-mono text-amber-300">
                      Kill Stacks: {selectedTower.killLinkKills ?? 0}
                    </span>
                  </div>
                  <div className="text-slate-300">
                    {linkedDef ? `Linked -> ${linkedDef.name}` : 'No allied tower linked yet'}
                  </div>
                  <button
                    onClick={() => {
                      setPlacingTowerId(null);
                      setTargetingAbility(null);
                      setLinkingArcTowerUid((prev) =>
                        prev === selectedTower.uid ? null : selectedTower.uid
                      );
                    }}
                    className={`w-full py-1.5 px-2.5 rounded font-bold border cursor-pointer transition-colors ${
                      isLinkingThis
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : 'bg-emerald-500/20 hover:bg-emerald-500/35 border-emerald-500/60 text-emerald-200'
                    }`}
                  >
                    {isLinkingThis ? '[ CLICK TARGET TOWER ON MAP ]' : '[ LINK TOWER ]'}
                  </button>
                </div>
              );
            })()}

            {/* Boneyard AC-130 Gunship Wing Inspector Controls */}
            {selectedTower.defId === 'boneyard' && selectedTower.boneyardState && (() => {
              const bs = selectedTower.boneyardState;
              const weapons = [
                {
                  id: 'minigun' as const,
                  label: 'Minigun 7.62',
                  ammo: bs.minigunAmmo,
                  max: bs.minigunMaxAmmo,
                  cd: bs.minigunReloadTimer,
                },
                {
                  id: 'cannon20' as const,
                  label: '20mm Cannon',
                  ammo: bs.cannon20Ammo,
                  max: bs.cannon20MaxAmmo,
                  cd: bs.cannon20ReloadTimer,
                },
                {
                  id: 'howitzer130' as const,
                  label: '130mm Howitzer',
                  ammo: bs.howitzer130Ammo,
                  max: bs.howitzer130MaxAmmo,
                  cd: bs.howitzer130ReloadTimer,
                },
              ];
              const activeW = weapons.find((w) => w.id === bs.selectedWeapon) ?? weapons[0];
              return (
                <div className="p-2.5 rounded bg-[#0A1019] border border-amber-500/40 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between font-mono">
                    <span className="font-bold text-amber-300">AC-130 GUNSHIP FIRE CONTROL</span>
                    <span className={bs.airframeStress > 75 ? 'text-rose-400 font-bold' : 'text-sky-300'}>
                      Stress {Math.round(bs.airframeStress)}%
                    </span>
                  </div>
                  {bs.planesDestroyedTimer > 0 && (
                    <div className="px-2 py-1 rounded bg-rose-950/80 border border-rose-500/60 text-rose-200 font-mono font-bold text-center">
                      FLEET DOWNED — RELAUNCH IN {Math.ceil(bs.planesDestroyedTimer)}s
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-1">
                    {weapons.map((w) => (
                      <button
                        key={w.id}
                        onClick={() => {
                          sim.setBoneyardWeapon(selectedTower.uid, w.id);
                          setHud(sim.getHUDState());
                          setTick((v) => v + 1);
                        }}
                        className={`px-1.5 py-1 rounded text-[10px] font-bold border cursor-pointer truncate ${
                          bs.selectedWeapon === w.id
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-[#141E2D] border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                    <span>
                      {activeW.cd > 0
                        ? `RELOADING: ${activeW.cd.toFixed(1)}s`
                        : `AMMO: ${activeW.ammo} / ${activeW.max}`}
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-900 rounded overflow-hidden">
                    <div
                      className={`h-full ${activeW.cd > 0 ? 'bg-rose-400' : 'bg-amber-400'}`}
                      style={{ width: `${Math.max(0, Math.min(100, (activeW.ammo / Math.max(1, activeW.max)) * 100))}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => {
                        sim.toggleBoneyardHoldFire(selectedTower.uid);
                        setHud(sim.getHUDState());
                        setTick((v) => v + 1);
                      }}
                      className={`py-1 px-2 rounded text-[10px] font-bold border cursor-pointer ${
                        selectedTower.holdFire
                          ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                          : 'bg-[#141E2D] border-slate-700 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {selectedTower.holdFire ? 'HOLD FIRE (ON)' : '[ HOLD FIRE ]'}
                    </button>
                    <button
                      onClick={() => {
                        setPlacingTowerId(null);
                        setLinkingArcTowerUid(null);
                        setTargetingAbility({
                          towerUid: selectedTower.uid,
                          towerDefId: 'boneyard',
                          ability: {
                            id: 'boneyard_orbit_reticle',
                            name: 'AC-130 Orbit',
                            description: 'Click map to center AC-130 orbit circle.',
                            cooldown: 0,
                            duration: 0,
                            effectType: 'boneyard_set_orbit',
                            power: 0,
                            requiresTarget: true,
                          },
                        });
                      }}
                      className="py-1 px-2 rounded text-[10px] font-bold border bg-sky-500/20 hover:bg-sky-500/35 border-sky-400/60 text-sky-200 cursor-pointer"
                    >
                      [ SET ORBIT ]
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* The Tiqqun DLS Economy & Sector Limit Readout */}
            {selectedTower.defId === 'tiqqun' && (
              <div className="p-2.5 rounded bg-[#0A1019] border border-cyan-500/40 space-y-1 text-[11px] font-mono">
                <div className="font-bold text-cyan-300">TIQQUN ARC-STATION TELEMETRY</div>
                <div className="flex justify-between text-slate-300">
                  <span>DLS Map Kill Bonus:</span>
                  <span className="text-emerald-300">+{Math.round((selectedStats.dlsKillBonusPct ?? 0) * 100)}%</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Boss Hit Bounty:</span>
                  <span className="text-amber-300">+${selectedStats.dlsBossHitBounty ?? 0}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Global Cap Boosts:</span>
                  <span className="text-sky-300">
                    +{selectedStats.tiqqunLimitBoosts?.standard ?? 0} Std · +{selectedStats.tiqqunLimitBoosts?.elite ?? 0} Elite · +{selectedStats.tiqqunLimitBoosts?.mo ?? 0} MO
                  </span>
                </div>
              </div>
            )}

            {/* Omega Hangar Space-Station Ascent Mode Toggle */}
            {selectedTower.defId === 'omega_hangar' && (
              <button
                onClick={() => {
                  sim.toggleOmegaOrbitalMode(selectedTower.uid);
                  setHud(sim.getHUDState());
                  setTick((v) => v + 1);
                }}
                className="w-full px-2.5 py-1.5 rounded bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/60 text-purple-200 text-xs font-semibold flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  [ ORBITAL ASCENT ]
                </span>
                <span className="font-mono text-amber-300">
                  {selectedTower.isOrbitalStationMode ? 'SPACE STATION' : 'SURFACE DOCK'}
                </span>
              </button>
            )}

            {/* Multi-Slot Spawner Live Interval Telemetry */}
            {selectedSlotStates.length > 0 && (
              <div className="p-2 rounded bg-[#0A1019] border border-slate-800 text-[11px] space-y-1.5 tabular-nums">
                {selectedSlotStates.map((slot) => (
                  <div
                    key={slot.slot}
                    className="flex items-center justify-between gap-2 border-b last:border-b-0 border-slate-800/70 pb-1 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sky-300 truncate flex items-center gap-1">
                        <span>{slot.unitName}</span>
                        {slot.countPerSpawn && slot.countPerSpawn > 1 && (
                          <span className="text-[10px] font-mono text-amber-300">×{slot.countPerSpawn}</span>
                        )}
                        {slot.isTrain && (
                          <span className="px-1 rounded bg-amber-500/20 text-amber-300 text-[9px] font-mono">
                            TRAIN
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        Active {slot.active}/{slot.maxActive} · Every {slot.interval.toFixed(0)}s
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-emerald-400 shrink-0">
                      {slot.remaining.toFixed(1)}s
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Weapon Mode Switcher */}
            {selectedStats.weaponModes && selectedStats.weaponModes.length > 0 && (
              <div className="grid grid-cols-2 gap-1">
                {selectedStats.weaponModes.map((wm, idx) => (
                  <button
                    key={wm.id}
                    onClick={() => {
                      sim.setWeaponMode(selectedTower.uid, idx);
                      setTick((v) => v + 1);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer truncate ${
                      selectedTower.selectedWeaponModeIndex === idx
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-[#141E2D] text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {wm.name}
                  </button>
                ))}
              </div>
            )}

            {/* Selected Tower Abilities (with Paid [$Cost] support) */}
            {selectedStats.abilities.length > 0 && (
              <div className="space-y-1">
                {selectedStats.abilities.map((ab) => {
                  const cd = selectedTower.abilityCooldowns[ab.id] ?? 0;
                  const cost = ab.cashCost ?? 0;
                  const affordable = hud.cash >= cost;
                  const blocked =
                    cd > 0 ||
                    !affordable ||
                    selectedTower.rebuildTimer > 0 ||
                    selectedTower.disabledLockTimer > 0 ||
                    selectedTower.chillLevel >= 100;
                  return (
                    <button
                      key={ab.id}
                      disabled={blocked}
                      onClick={() =>
                        handleActivateAbility({
                          towerUid: selectedTower.uid,
                          towerDefId: selectedTower.defId,
                          ability: ab,
                        })
                      }
                      title={ab.description}
                      className={`w-full px-2.5 py-1.5 rounded text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        !blocked
                          ? 'bg-emerald-500/20 border border-emerald-500/60 text-emerald-300 hover:bg-emerald-500/30'
                          : 'bg-slate-800 border border-slate-700 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Zap className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{ab.name}</span>
                        {cost > 0 && (
                          <span className="font-mono text-[10px] text-amber-300 shrink-0">
                            [${cost.toLocaleString()}]
                          </span>
                        )}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        {cd > 0
                          ? `${Math.ceil(cd)}s`
                          : !affordable
                            ? 'LOW $'
                            : ab.requiresTarget
                              ? 'TARGET'
                              : 'READY'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {(selectedTower.defId === 'artillery' || selectedTower.defId === 'golden_artillery') && (() => {
              const crosspath =
                (selectedTower.topLevel === 5 && selectedTower.bottomLevel === 2) ||
                (selectedTower.topLevel === 2 && selectedTower.bottomLevel === 5);
              if (!crosspath) {
                return (
                  <button
                    onClick={() =>
                      handleActivateAbility({
                        towerUid: selectedTower.uid,
                        towerDefId: selectedTower.defId,
                        ability: ARTILLERY_RETICLE_ABILITY,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer bg-amber-500/20 border border-amber-500/60 text-amber-300 hover:bg-amber-500/30"
                  >
                    [ SET TARGET ZONE ]
                  </button>
                );
              }
              const current = selectedTower.artilleryMode ?? 'first';
              return (
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['first', 'First'],
                      ['strongest', 'Strongest'],
                      ['dense', 'Most Dense'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      onClick={() => {
                        sim.setArtilleryMode(selectedTower.uid, mode);
                        setHud(sim.getHUDState());
                      }}
                      className={`px-1.5 py-1.5 rounded text-[11px] font-semibold cursor-pointer border ${
                        current === mode
                          ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                          : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              );
            })()}

            {/* Paths */}
            <div className="grid grid-cols-2 gap-2">
              {renderPathColumn(selectedTower, 'top')}
              {renderPathColumn(selectedTower, 'bottom')}
            </div>
          </div>

          {(() => {
            const freezeLocked = Boolean(
              selectedTower.permanentlyFrozen || (selectedTower.chillLevel >= 100 && isFrostpunk)
            );
            const sellBlocked = selectedTower.disabledLockTimer > 0 || freezeLocked;
            return (
              <button
                disabled={sellBlocked}
                onClick={() => {
                  if (sellBlocked) return;
                  sim.sellTower(selectedTower.uid);
                  setSelectedTowerUid(null);
                  setHud(sim.getHUDState());
                }}
                className={`mt-3 w-full py-2 px-3 rounded border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shrink-0 tabular-nums ${
                  sellBlocked
                    ? 'bg-slate-900 border-slate-700 text-slate-500 cursor-not-allowed'
                    : 'bg-rose-950/75 hover:bg-rose-600 border-rose-700/70 text-rose-200 hover:text-white cursor-pointer'
                }`}
              >
                {selectedTower.permanentlyFrozen ? (
                  <>
                    <Lock className="w-3.5 h-3.5 text-sky-400" />
                    FROZEN SOLID · UNSELLABLE
                  </>
                ) : freezeLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5 text-sky-300" />
                    FROZEN · CANNOT SELL
                  </>
                ) : selectedTower.disabledLockTimer > 0 ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    LOCKED: {formatLockoutMMSS(selectedTower.disabledLockTimer)}
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    Sell (+${Math.round(selectedTower.investedCash * 0.7).toLocaleString()})
                  </>
                )}
              </button>
            );
          })()}
        </aside>
      )}

      {/* ON-SCREEN CAMERA ROTATE / ZOOM CONTROLS (MOBILE & DESKTOP CONVENIENCE) */}
      <div className="fixed right-3 bottom-28 sm:bottom-14 z-20 flex flex-col gap-1.5">
        <div className="flex items-center gap-1">
          <button
            onClick={() => cameraControlsRef.current?.rotateBy(-0.45)}
            className="p-2 rounded bg-[#0D1521] border border-slate-700 text-slate-200 hover:border-amber-400 cursor-pointer shadow-lg"
            title="Rotate Camera Left (Q)"
            aria-label="Rotate Camera Left"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={() => cameraControlsRef.current?.rotateBy(0.45)}
            className="p-2 rounded bg-[#0D1521] border border-slate-700 text-slate-200 hover:border-amber-400 cursor-pointer shadow-lg"
            title="Rotate Camera Right (E)"
            aria-label="Rotate Camera Right"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => cameraControlsRef.current?.zoomBy(0.84)}
            className="p-2 rounded bg-[#0D1521] border border-slate-700 text-slate-200 hover:border-sky-400 cursor-pointer shadow-lg"
            title="Zoom In"
            aria-label="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => cameraControlsRef.current?.zoomBy(1.18)}
            className="p-2 rounded bg-[#0D1521] border border-slate-700 text-slate-200 hover:border-sky-400 cursor-pointer shadow-lg"
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* BOTTOM-CENTER ACTIVE ABILITIES + 6-SLOT LOADOUT DOCK */}
      <div className="absolute bottom-2 safe-pb left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none max-w-[96vw]">
        {hud.abilitySummary.length > 0 && (
          <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto bg-[#0D1521] border border-slate-700/90 rounded-md px-2.5 py-1.5 shadow-xl max-w-full">
            {hud.abilitySummary.map((item, idx) => {
              const cost = item.ability.cashCost ?? 0;
              const affordable = hud.cash >= cost;
              const ready = item.readyCount > 0 && affordable;
              const hotkey = ABILITY_HOTKEYS[idx];
              return (
                <button
                  key={`${item.towerId}:${item.ability.id}`}
                  disabled={!ready}
                  onClick={() =>
                    handleActivateAbility({
                      towerDefId: item.towerId,
                      ability: item.ability,
                    })
                  }
                  title={item.ability.description}
                  className={`px-2.5 py-1 rounded border text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    ready
                      ? 'bg-emerald-500/20 border-emerald-500/70 text-emerald-300 hover:bg-emerald-500/30'
                      : 'bg-[#141E2D] border-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {hotkey && (
                    <span className="px-1 rounded bg-slate-900 text-[10px] font-mono text-slate-400">
                      {hotkey}
                    </span>
                  )}
                  <Zap className="w-3 h-3" />
                  <span>{item.ability.name}</span>
                  {cost > 0 && (
                    <span className="font-mono text-[10px] text-amber-300">
                      [${cost.toLocaleString()}]
                    </span>
                  )}
                  <span className="font-mono text-[10px]">
                    {item.readyCount <= 0
                      ? `${Math.ceil(item.minCooldown)}s`
                      : !affordable
                        ? 'LOW $'
                        : `${item.readyCount}/${item.totalCount}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 6-Slot Loadout Dock */}
        <div className="pointer-events-auto bg-[#0D1521] border border-slate-700/90 rounded-md p-1.5 flex items-center gap-1.5 shadow-2xl overflow-x-auto max-w-full">
          {loadout.map((tid, idx) => {
            const def = getTowerById(tid);
            if (!def) return null;
            const placed = hud.placedCounts[def.id] ?? 0;
            const effLimit = getEffectivePlacementLimit(def, sim.towers);
            const atLimit = placed >= effLimit;
            const affordable = hud.cash >= def.placementCost;
            const active = placingTowerId === def.id;

            const missingRailroad = def.terrainType === 'Railroad' && !map.hasRailroad;
            return (
              <button
                key={`${def.id}-${idx}`}
                onClick={() => {
                  if (atLimit || missingRailroad) return;
                  setTargetingAbility(null);
                  setLinkingArcTowerUid(null);
                  setPlacingTowerId((prev) => (prev === def.id ? null : def.id));
                  setSelectedTowerUid(null);
                }}
                disabled={atLimit || missingRailroad}
                title={missingRailroad ? 'Requires Railroad Map' : def.name}
                className={`relative px-2.5 py-1.5 rounded border flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-amber-500/25 border-amber-400'
                    : atLimit || missingRailroad
                      ? 'bg-[#121A26] border-slate-800 opacity-50 cursor-not-allowed'
                      : affordable
                        ? 'bg-[#141E2D] border-slate-700 hover:border-amber-500/80'
                        : 'bg-[#121A26] border-slate-800 opacity-75'
                }`}
              >
                <span className="text-[10px] font-mono font-bold text-slate-400 absolute top-0.5 left-1">
                  {idx + 1}
                </span>
                <TowerIcon tower={def} size={28} className="ml-1.5" />
                <div className="text-left">
                  <div className="text-[11px] font-bold text-slate-100 leading-tight max-w-[90px] truncate">
                    {def.name}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-mono tabular-nums">
                    {missingRailroad ? (
                      <span className="text-amber-300 font-bold">NO RAIL</span>
                    ) : (
                      <>
                        <span className={affordable ? 'text-amber-400 font-bold' : 'text-rose-400'}>
                          ${def.placementCost}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400">
                          {placed}/{effLimit}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Camera Keybind Hint */}
      <div className="hidden lg:block absolute bottom-3 right-3 z-10 px-2.5 py-1 rounded bg-[#0D1521]/90 border border-slate-800 text-[10px] font-mono text-slate-400 pointer-events-none">
        WASD Pan · Q/E or R-Drag Orbit · Wheel Zoom · Space Wave
      </div>

      {/* Settings & Audio Modal */}
      {showPauseModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto overscroll-contain rounded-lg bg-[#0D1521] border border-slate-700 p-5 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-2xl font-bold text-slate-100">
                Tactical Audio & Graphics Settings
              </h2>
              <button
                onClick={() => setShowPauseModal(false)}
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <AudioPanel compact />

            <div className="p-4 rounded-lg bg-[#121C2A] border border-slate-800 space-y-3">
              <div className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
                3D Graphics Quality
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['high', 'balanced', 'mobile'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    onClick={() => onSetGraphicsQuality(q)}
                    className={`py-2 px-3 rounded border text-xs font-bold uppercase cursor-pointer ${
                      graphicsQuality === q
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-[#0D1521] border-slate-700 text-slate-300'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-300">
                  Mobile Tap-to-Preview Placement Confirm
                </span>
                <button
                  onClick={onToggleTouchConfirm}
                  className={`px-3 py-1 rounded text-xs font-semibold border cursor-pointer ${
                    touchConfirmPlacement
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  {touchConfirmPlacement ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Victory / Defeat Modal */}
      {isGameOver && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-lg bg-[#121C2A] border border-slate-700 p-6 space-y-5 shadow-2xl">
            <div className="space-y-1">
              <h2
                className={`font-display text-3xl font-bold ${
                  hud.phase === 'VICTORY' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {hud.phase === 'VICTORY'
                  ? isFrostpunk
                    ? 'The Flames Endure'
                    : 'Operation Accomplished'
                  : isFrostpunk
                    ? 'The Generator Extinguished'
                    : 'Base Overrun'}
              </h2>
              <p className="text-sm text-slate-300">
                {map.name} ·{' '}
                {activeEvent
                  ? `${activeEvent.name} (${eventDifficulty === 'nightmare' ? 'Nightmare' : 'Normal'})`
                  : `${mode.name} Mode`}
              </p>
            </div>

            {!activeEvent && mode.id === 'gauntlet' && hud.phase === 'VICTORY' && (
              <div className="p-3 rounded-lg bg-amber-950/55 border border-amber-400/70 space-y-1 text-xs">
                <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" />
                  Chief Researcher Rescued!
                </div>
                <div className="font-bold text-slate-100">Magnum Opus Clearance Secured</div>
                <div className="text-[11px] text-amber-200">
                  Combine with Moon Base Lv.2 (Space Station Event) in the Research Lab to unlock Magnum Opus blueprint fabrication!
                </div>
              </div>
            )}

            {activeEvent && hud.phase === 'VICTORY' && (() => {
              if (activeEvent.id === 'event_fp_arks') {
                const arks = hud.arksAliveCount ?? 0;
                const arcDef = arks >= 3 ? getTowerById('arc_scientist') : null;
                const medDef = arks >= 5 ? getTowerById('medical_automaton') : null;
                return (
                  <div className="p-3 rounded-lg bg-sky-950/55 border border-sky-400/70 space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-sky-300">
                      Arks Survived: {arks} / {hud.arksTotal ?? 5}
                    </div>
                    {arcDef ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-200">
                        <TowerIcon tower={arcDef} size={28} />
                        <span><strong>{arcDef.name}</strong> unlocked (3+ Arks)!</span>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-300">Keep 3+ Arks alive to unlock Arc Scientist.</div>
                    )}
                    {medDef ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-200">
                        <TowerIcon tower={medDef} size={28} />
                        <span><strong>{medDef.name}</strong> unlocked (5/5 Perfect Arks)!</span>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400">Keep all 5/5 Arks alive to unlock Medical Automaton.</div>
                    )}
                  </div>
                );
              }
              if (activeEvent.id === 'event_fp_last_autumn') {
                const genLv = hud.site113GeneratorLevel ?? 1;
                const wardenDef = genLv >= 3 ? getTowerById('warden') : null;
                const snowDef = genLv >= 5 ? getTowerById('snowpiercer') : null;
                return (
                  <div className="p-3 rounded-lg bg-orange-950/55 border border-orange-400/70 space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-orange-300">
                      Site 113 Generator Built to Level {genLv} / 5
                    </div>
                    {wardenDef ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-200">
                        <TowerIcon tower={wardenDef} size={28} />
                        <span><strong>{wardenDef.name}</strong> unlocked (Generator Lv.3+)!</span>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-300">Upgrade Site 113 Generator to Lv.3+ to unlock Warden.</div>
                    )}
                    {snowDef ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-200">
                        <TowerIcon tower={snowDef} size={28} />
                        <span><strong>{snowDef.name}</strong> unlocked (Generator Lv.5 Complete)!</span>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400">Complete Generator Lv.5 to unlock Snowpiercer.</div>
                    )}
                  </div>
                );
              }
              if (activeEvent.id === 'event_fp_refugees' || activeEvent.id === 'event_fp_surge') {
                const isRef = activeEvent.id === 'event_fp_refugees';
                const allOk = isRef
                  ? (hud.refugeesSaved ?? 0) >= (hud.refugeesTotal ?? 20)
                  : (hud.cutTrainsRescued ?? 0) >= (hud.cutTrainsTotal ?? 10);
                return (
                  <div className="p-3 rounded-lg bg-sky-950/55 border border-sky-400/70 space-y-1 text-xs">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-sky-300">
                      {isRef
                        ? `Refugees Rescued: ${hud.refugeesSaved ?? 0} / ${hud.refugeesTotal ?? 20}`
                        : `Cut Trains Rescued: ${hud.cutTrainsRescued ?? 0} / ${hud.cutTrainsTotal ?? 10}`}
                    </div>
                    <div className={allOk ? 'text-emerald-200 font-semibold' : 'text-slate-300'}>
                      {allOk
                        ? 'Perfect Rescue Milestone Completed toward The Titan (Magnum Opus)!'
                        : 'Save 100% Refugees + 10/10 Cut Trains across both chapters to unlock The Titan.'}
                    </div>
                  </div>
                );
              }
              const rewardDef = getTowerById(activeEvent.rewardTowerId);
              if (!rewardDef) return null;
              return (
                <div className="p-3 rounded-lg bg-purple-950/50 border border-purple-500/60 flex items-center gap-3">
                  <TowerIcon tower={rewardDef} size={36} className="shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-purple-300 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" />
                      {activeEvent.id === 'event_space_station'
                        ? '3D Moon Base & Omega Hangar Unlocked!'
                        : 'Event Reward Tower Unlocked'}
                    </div>
                    <div className="text-sm font-bold text-slate-100">{rewardDef.name}</div>
                    <div className="text-[11px] text-slate-300">
                      {activeEvent.id === 'event_space_station'
                        ? 'Check Research Lab to upgrade your 3D Moon Base to Lv.2 MO Bay!'
                        : rewardDef.usableInFrostpunk
                          ? 'Added to BOTH Standard TDX & Frostpunk Armories!'
                          : 'Added to your Standard TDX Armory!'}
                    </div>
                  </div>
                </div>
              );
            })()}

            {hud.phase === 'VICTORY' && activeEvent && (() => {
              const st = hud.secretTracker;
              const unlockedSecretId =
                activeEvent.id === 'event_santas_plea' &&
                st &&
                !st.hadBaseDamage &&
                st.towerDeaths === 0 &&
                !st.usedNonFrostTower &&
                !st.usedHealerTower
                  ? 'polar_express'
                  : activeEvent.id === 'event_summer_break' &&
                      (eventDifficulty === 'nightmare' ||
                        (st && !st.hadBaseDamage && st.navalAliveCount >= 1))
                    ? 'flying_dutchman'
                    : null;
              const secretDef = unlockedSecretId ? getTowerById(unlockedSecretId) : undefined;
              if (!secretDef) return null;
              return (
                <div className="p-3 rounded-lg bg-rose-950/55 border border-rose-400/70 flex items-center gap-3">
                  <TowerIcon tower={secretDef} size={36} className="shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-rose-300 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      Secret Tower Challenge Completed!
                    </div>
                    <div className="text-sm font-bold text-slate-100">{secretDef.name}</div>
                    <div className="text-[11px] text-rose-200">
                      Secret prototype unlocked in your Armory!
                    </div>
                  </div>
                </div>
              );
            })()}

            {(() => {
              const r = computeMatchRewards(hud);
              const totalMo = r.moCoresEarned + r.firstTimeMoBonus;
              return (
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded bg-[#0B111A] border border-slate-800 text-xs tabular-nums">
                  <div>
                    <div className="text-slate-400">Wave Reached</div>
                    <div className="font-mono text-base font-semibold text-slate-100">{hud.wave}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Total Damage</div>
                    <div className="font-mono text-base font-semibold text-amber-400">
                      {hud.totalDamageDealt.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Hostiles Neutralized</div>
                    <div className="font-mono text-base font-semibold text-slate-100">
                      {hud.totalKills.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Rewards Earned</div>
                    <div className="font-mono text-xs font-semibold space-y-0.5">
                      <div className="text-amber-400">
                        +{r.goldEarned.toLocaleString()} Gold · +{r.crystalsEarned} Crystals
                      </div>
                      {r.customTokensEarned > 0 && (
                        <div className="text-cyan-300">+{r.customTokensEarned} Custom Tokens</div>
                      )}
                      {r.eventCoinsEarned > 0 && (
                        <div className="text-purple-300">+{r.eventCoinsEarned} Event Coins</div>
                      )}
                      {totalMo > 0 && (
                        <div className="text-orange-300">
                          +{totalMo} MO Cores
                          {r.firstTimeMoBonus > 0 ? ' (incl. +3 First Clear)' : ''}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={onExit}
                className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
              >
                Return to Base
              </button>
              <button
                onClick={handleRestartMatch}
                className="flex items-center gap-1.5 px-5 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
