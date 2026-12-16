import { useCallback, useEffect, useState } from 'react';
import {
  FROSTPUNK_TOWERS,
  TOWER_LIST,
  getTowerById,
} from './data/towers';
import { TowerDefinition } from './data/towerSchema';
import { MAPS } from './data/maps';
import { GAME_MODES } from './data/gamemodes';
import { getEventById, getEventMapById } from './data/eventsData';
import { FROSTPUNK_MAPS, FROSTPUNK_MODES } from './data/frostpunkData';
import { MissionBriefing } from './components/MissionBriefing';
import {
  EventDifficulty,
  EventId,
  GameModeId,
  GameRealm,
  GraphicsQuality,
  PlayerProgress,
} from './types/game';
import { LobbyView } from './components/LobbyView';
import { MatchView } from './components/MatchView';
import { musicManager } from './audio/musicManager';

const STORAGE_KEY = 'gda_tactical_tdx_progress_v1';
const SKIP_BRIEFING_KEY = 'gda_tactical_skip_briefing_v1';

function loadSkipBriefing(): boolean {
  try {
    return localStorage.getItem(SKIP_BRIEFING_KEY) === '1';
  } catch {
    return false;
  }
}

function saveSkipBriefing(value: boolean) {
  try {
    localStorage.setItem(SKIP_BRIEFING_KEY, value ? '1' : '0');
  } catch {
    // Ignore storage errors; the preference just won't persist.
  }
}

const DEFAULT_FROSTPUNK_LOADOUT = [
  'mountain_climber',
  'mountaineer_rifler',
  'workers_camp',
  'dreadnought',
  'captain',
  'steam_hub',
];

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

function createDefaultProgress(): PlayerProgress {
  const freeEventIds = TOWER_LIST.filter((t) => t.unlockCost === 0).map((t) => t.id);
  const frostIds = FROSTPUNK_TOWERS.map((t) => t.id);
  const starterUnlocked = Array.from(
    new Set([
      'ranger',
      'shotgunner',
      'farm',
      'sniper',
      'patrol_boat',
      'tactical_ops_center',
      'temporal_outpost',
      ...freeEventIds,
      ...frostIds,
    ])
  );

  return {
    gold: 1200,
    crystals: 100,
    eventCoins: 0,
    unlockedTowerIds: starterUnlocked,
    loadout: ['ranger', 'shotgunner', 'farm', 'sniper', 'patrol_boat', 'tactical_ops_center'],
    frostpunkLoadout: [...DEFAULT_FROSTPUNK_LOADOUT],
    completedEvents: {},
    frostpunkCleared: false,
    sandboxMode: false,
    victories: 0,
    bestEndlessWave: 0,
    graphicsQuality: 'high',
    touchConfirmPlacement: detectTouchDevice(),
  };
}

function sanitizeCompletedEvents(
  raw: unknown
): Record<string, { normal?: boolean; nightmare?: boolean }> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, { normal?: boolean; nightmare?: boolean }> = {};
  for (const [eventId, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (entry && typeof entry === 'object') {
      const rec = entry as { normal?: unknown; nightmare?: unknown };
      result[eventId] = {
        normal: Boolean(rec.normal),
        nightmare: Boolean(rec.nightmare),
      };
    }
  }
  return result;
}

function sanitizeProgress(parsed: Partial<PlayerProgress>): PlayerProgress {
  const def = createDefaultProgress();
  const completedEvents = sanitizeCompletedEvents(parsed.completedEvents);
  const frostpunkCleared = Boolean(
    parsed.frostpunkCleared ||
      completedEvents.event_great_whiteout?.normal ||
      completedEvents.event_great_whiteout?.nightmare
  );
  const sandboxMode = Boolean(parsed.sandboxMode);
  const validStdLoadout = Array.isArray(parsed.loadout)
    ? parsed.loadout
        .filter((id) => {
          const t = getTowerById(id);
          return Boolean(
            t &&
              (t.category !== 'Frostpunk' ||
                t.id === 'dreadnought' ||
                frostpunkCleared ||
                sandboxMode)
          );
        })
        .slice(0, 6)
    : [];
  const paddedStd = [...validStdLoadout];
  for (const fallbackId of def.loadout) {
    if (paddedStd.length >= 6) break;
    if (!paddedStd.includes(fallbackId)) paddedStd.push(fallbackId);
  }

  const validFrostLoadout = Array.isArray(parsed.frostpunkLoadout)
    ? parsed.frostpunkLoadout
        .filter((id) => {
          const t = getTowerById(id);
          return Boolean(t && (t.category === 'Frostpunk' || t.usableInFrostpunk));
        })
        .slice(0, 6)
    : [];
  const paddedFrost = [...validFrostLoadout];
  for (const fallbackId of def.frostpunkLoadout) {
    if (paddedFrost.length >= 6) break;
    if (!paddedFrost.includes(fallbackId)) paddedFrost.push(fallbackId);
  }

  const gq: GraphicsQuality =
    parsed.graphicsQuality === 'high' ||
    parsed.graphicsQuality === 'balanced' ||
    parsed.graphicsQuality === 'mobile'
      ? parsed.graphicsQuality
      : def.graphicsQuality!;

  return {
    gold: typeof parsed.gold === 'number' && Number.isFinite(parsed.gold) ? Math.max(0, parsed.gold) : def.gold,
    crystals:
      typeof parsed.crystals === 'number' && Number.isFinite(parsed.crystals)
        ? Math.max(0, parsed.crystals)
        : def.crystals,
    eventCoins:
      typeof parsed.eventCoins === 'number' && Number.isFinite(parsed.eventCoins)
        ? Math.max(0, parsed.eventCoins)
        : def.eventCoins,
    unlockedTowerIds: Array.isArray(parsed.unlockedTowerIds)
      ? Array.from(new Set([...def.unlockedTowerIds, ...parsed.unlockedTowerIds]))
      : def.unlockedTowerIds,
    loadout: paddedStd.length === 6 ? paddedStd : def.loadout,
    frostpunkLoadout: paddedFrost.length === 6 ? paddedFrost : def.frostpunkLoadout,
    completedEvents,
    frostpunkCleared,
    sandboxMode,
    victories: typeof parsed.victories === 'number' ? Math.max(0, parsed.victories) : 0,
    bestEndlessWave:
      typeof parsed.bestEndlessWave === 'number' ? Math.max(0, parsed.bestEndlessWave) : 0,
    graphicsQuality: gq,
    touchConfirmPlacement:
      typeof parsed.touchConfirmPlacement === 'boolean'
        ? parsed.touchConfirmPlacement
        : def.touchConfirmPlacement,
  };
}

function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    return sanitizeProgress(JSON.parse(raw) as Partial<PlayerProgress>);
  } catch {
    return createDefaultProgress();
  }
}

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(loadProgress);
  const [screen, setScreen] = useState<'lobby' | 'match'>('lobby');
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [skipBriefing, setSkipBriefing] = useState<boolean>(loadSkipBriefing);
  const [selectedMapId, setSelectedMapId] = useState<string>(MAPS[0].id);
  const [selectedModeId, setSelectedModeId] = useState<GameModeId>(GAME_MODES[1].id);
  const [activeMatchConfig, setActiveMatchConfig] = useState<{
    realm: GameRealm;
    mapId: string;
    modeId: GameModeId;
    eventId: EventId | null;
    eventDifficulty: EventDifficulty;
  }>({
    realm: 'standard',
    mapId: MAPS[0].id,
    modeId: GAME_MODES[1].id,
    eventId: null,
    eventDifficulty: 'normal',
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [progress]);

  // Unlock Web Audio on first user interaction & maintain lobby music state
  useEffect(() => {
    const onUnlock = () => {
      musicManager.unlock();
    };
    window.addEventListener('pointerdown', onUnlock, { passive: true });
    window.addEventListener('keydown', onUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onUnlock);
      window.removeEventListener('keydown', onUnlock);
    };
  }, []);

  useEffect(() => {
    if (screen === 'lobby') {
      musicManager.setState('lobby');
    }
  }, [screen]);

  const handleToggleSandbox = () => {
    setProgress((prev) => ({ ...prev, sandboxMode: !prev.sandboxMode }));
  };

  const handleSetGraphicsQuality = (quality: GraphicsQuality) => {
    setProgress((prev) => ({ ...prev, graphicsQuality: quality }));
  };

  const handleToggleTouchConfirm = () => {
    setProgress((prev) => ({ ...prev, touchConfirmPlacement: !prev.touchConfirmPlacement }));
  };

  const handleUnlockTower = (tower: TowerDefinition) => {
    if (tower.unlockCost < 0 || tower.requiredEventId) return;
    setProgress((prev) => {
      if (prev.unlockedTowerIds.includes(tower.id)) return prev;
      if (tower.unlockCurrency === 'Gold') {
        if (prev.gold < tower.unlockCost) return prev;
        return {
          ...prev,
          gold: prev.gold - tower.unlockCost,
          unlockedTowerIds: [...prev.unlockedTowerIds, tower.id],
        };
      }
      if (tower.unlockCurrency === 'Crystals') {
        if (prev.crystals < tower.unlockCost) return prev;
        return {
          ...prev,
          crystals: prev.crystals - tower.unlockCost,
          unlockedTowerIds: [...prev.unlockedTowerIds, tower.id],
        };
      }
      if (tower.unlockCurrency === 'EventCoins') {
        if ((prev.eventCoins ?? 0) < tower.unlockCost) return prev;
        return {
          ...prev,
          eventCoins: (prev.eventCoins ?? 0) - tower.unlockCost,
          unlockedTowerIds: [...prev.unlockedTowerIds, tower.id],
        };
      }
      return {
        ...prev,
        unlockedTowerIds: [...prev.unlockedTowerIds, tower.id],
      };
    });
  };

  const handleEquipTower = (slotIndex: number, towerId: string, deckRealm: GameRealm = 'standard') => {
    const def = getTowerById(towerId);
    if (!def) return;
    setProgress((prev) => {
      if (deckRealm === 'frostpunk') {
        if (def.category !== 'Frostpunk' && !def.usableInFrostpunk) return prev;
        const next = [...prev.frostpunkLoadout];
        const existingIdx = next.indexOf(towerId);
        if (existingIdx !== -1 && existingIdx !== slotIndex) {
          next[existingIdx] = next[slotIndex];
        }
        next[slotIndex] = towerId;
        return { ...prev, frostpunkLoadout: next };
      }
      const canUseFrostInStd = Boolean(
        prev.sandboxMode ||
          prev.frostpunkCleared ||
          prev.completedEvents?.event_great_whiteout?.normal ||
          prev.completedEvents?.event_great_whiteout?.nightmare
      );
      if (def.category === 'Frostpunk' && def.id !== 'dreadnought' && !canUseFrostInStd) {
        return prev;
      }
      const next = [...prev.loadout];
      const existingIdx = next.indexOf(towerId);
      if (existingIdx !== -1 && existingIdx !== slotIndex) {
        next[existingIdx] = next[slotIndex];
      }
      next[slotIndex] = towerId;
      return { ...prev, loadout: next };
    });
  };

  const handleExportSave = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gda-tdx-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSave = async (file: File): Promise<boolean> => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<PlayerProgress>;
      if (!parsed || typeof parsed !== 'object') return false;
      setProgress(sanitizeProgress(parsed));
      return true;
    } catch {
      return false;
    }
  };

  const handleStartStandardMatch = () => {
    setActiveMatchConfig({
      realm: 'standard',
      mapId: selectedMapId,
      modeId: selectedModeId,
      eventId: null,
      eventDifficulty: 'normal',
    });
    if (skipBriefing) setScreen('match');
    else setBriefingOpen(true);
  };

  const handleStartFrostpunkMatch = (mapId: string, modeId: GameModeId) => {
    setActiveMatchConfig({
      realm: 'frostpunk',
      mapId,
      modeId,
      eventId: null,
      eventDifficulty: 'normal',
    });
    if (skipBriefing) setScreen('match');
    else setBriefingOpen(true);
  };

  const handleStartEventMatch = (eventId: EventId, difficulty: EventDifficulty) => {
    const ev = getEventById(eventId);
    if (!ev) return;
    setActiveMatchConfig({
      realm: ev.realm,
      mapId: ev.mapId,
      modeId: difficulty === 'nightmare' ? 'event_nightmare' : 'event_normal',
      eventId,
      eventDifficulty: difficulty,
    });
    if (skipBriefing) setScreen('match');
    else setBriefingOpen(true);
  };

  const handleMatchEnd = useCallback(
    (result: {
      victory: boolean;
      wave: number;
      goldEarned: number;
      crystalsEarned: number;
      eventCoinsEarned?: number;
      eventId?: EventId;
      eventDifficulty?: EventDifficulty;
    }) => {
      setProgress((prev) => {
        let nextUnlocked = prev.unlockedTowerIds;
        let nextCompleted = prev.completedEvents ?? {};
        if (result.victory && result.eventId) {
          const ev = getEventById(result.eventId);
          if (ev) {
            for (const rewardId of [ev.rewardTowerId, ...(ev.bonusRewardTowerIds ?? [])]) {
              if (!nextUnlocked.includes(rewardId)) {
                nextUnlocked = [...nextUnlocked, rewardId];
              }
            }
            const diffKey = result.eventDifficulty ?? 'normal';
            nextCompleted = {
              ...nextCompleted,
              [ev.id]: {
                ...(nextCompleted[ev.id] ?? {}),
                [diffKey]: true,
              },
            };
          }
        }

        const isEndlessRun =
          !result.eventId &&
          (activeMatchConfig.modeId === 'endless' || activeMatchConfig.modeId === 'frost_endless');

        const unlockedFrostStandard = Boolean(
          prev.frostpunkCleared ||
            (result.victory &&
              (activeMatchConfig.realm === 'frostpunk' ||
                result.eventId === 'event_great_whiteout'))
        );

        return {
          ...prev,
          gold: prev.gold + result.goldEarned,
          crystals: prev.crystals + result.crystalsEarned,
          eventCoins: (prev.eventCoins ?? 0) + (result.eventCoinsEarned ?? 0),
          unlockedTowerIds: nextUnlocked,
          completedEvents: nextCompleted,
          frostpunkCleared: unlockedFrostStandard,
          victories: prev.victories + (result.victory ? 1 : 0),
          bestEndlessWave: isEndlessRun
            ? Math.max(prev.bestEndlessWave, result.wave)
            : prev.bestEndlessWave,
        };
      });
    },
    [activeMatchConfig.modeId, activeMatchConfig.realm]
  );

  if (screen === 'match') {
    const activeLoadout =
      activeMatchConfig.realm === 'frostpunk' ? progress.frostpunkLoadout : progress.loadout;
    return (
      <MatchView
        mapId={activeMatchConfig.mapId}
        modeId={activeMatchConfig.modeId}
        eventId={activeMatchConfig.eventId}
        eventDifficulty={activeMatchConfig.eventDifficulty}
        loadout={activeLoadout}
        graphicsQuality={progress.graphicsQuality ?? 'high'}
        touchConfirmPlacement={Boolean(progress.touchConfirmPlacement)}
        onSetGraphicsQuality={handleSetGraphicsQuality}
        onToggleTouchConfirm={handleToggleTouchConfirm}
        onMatchEnd={handleMatchEnd}
        onExit={() => setScreen('lobby')}
      />
    );
  }

  // Briefing data for the match that is about to start (set just before the briefing opens).
  const briefingData = (() => {
    const cfg = activeMatchConfig;
    const ev = cfg.eventId ? getEventById(cfg.eventId) : undefined;
    const map =
      (ev ? getEventMapById(ev.mapId) : undefined) ??
      [...MAPS, ...FROSTPUNK_MAPS].find((m) => m.id === cfg.mapId) ??
      MAPS[0];
    const loadoutIds = cfg.realm === 'frostpunk' ? progress.frostpunkLoadout : progress.loadout;
    const loadout = loadoutIds
      .map((id) => getTowerById(id))
      .filter((t): t is TowerDefinition => Boolean(t));
    if (ev) {
      return {
        map,
        title: ev.name,
        subtitle: ev.subtitle,
        totalWaves: ev.totalWaves,
        bossName: ev.bossName,
        hazards: ev.mechanicBullets,
        rewards: cfg.eventDifficulty === 'nightmare' ? ev.nightmareRewards : ev.normalRewards,
        loadout,
      };
    }
    const mode =
      (cfg.realm === 'frostpunk' ? FROSTPUNK_MODES : GAME_MODES).find((m) => m.id === cfg.modeId) ??
      GAME_MODES[0];
    return {
      map,
      title: mode.name,
      subtitle: mode.subtitle,
      totalWaves: mode.totalWaves,
      bossName: mode.bossName,
      hazards: [] as string[],
      rewards: { gold: mode.goldReward, crystals: mode.crystalReward },
      loadout,
    };
  })();

  return (
    <>
    <LobbyView
      progress={progress}
      selectedMapId={selectedMapId}
      selectedModeId={selectedModeId}
      onSelectMap={setSelectedMapId}
      onSelectMode={setSelectedModeId}
      onToggleSandbox={handleToggleSandbox}
      onSetGraphicsQuality={handleSetGraphicsQuality}
      onToggleTouchConfirm={handleToggleTouchConfirm}
      onUnlockTower={handleUnlockTower}
      onEquipTower={handleEquipTower}
      onExportSave={handleExportSave}
      onImportSave={handleImportSave}
      onStartMatch={handleStartStandardMatch}
      onStartFrostpunkMatch={handleStartFrostpunkMatch}
      onStartEventMatch={handleStartEventMatch}
    />
    {briefingOpen && screen === 'lobby' && (
      <MissionBriefing
        map={briefingData.map}
        title={briefingData.title}
        subtitle={briefingData.subtitle}
        totalWaves={briefingData.totalWaves}
        bossName={briefingData.bossName}
        hazards={briefingData.hazards}
        rewards={briefingData.rewards}
        loadout={briefingData.loadout}
        skipNextTime={skipBriefing}
        onToggleSkip={(value) => {
          setSkipBriefing(value);
          saveSkipBriefing(value);
        }}
        onBegin={() => {
          setBriefingOpen(false);
          setScreen('match');
        }}
        onCancel={() => setBriefingOpen(false)}
      />
    )}
    </>
  );
}
