import { useCallback, useEffect, useState } from 'react';
import { FROSTPUNK_TOWER_LIST, TOWER_LIST, getTowerById } from './data/towers';
import { TowerDefinition } from './data/towerSchema';
import { MAPS } from './data/maps';
import { FROSTPUNK_MAPS, FROSTPUNK_MODES } from './data/frostpunkData';
import { GAME_MODES } from './data/gamemodes';
import { GameModeId, GameRealm, GraphicsQuality, PlayerProgress } from './types/game';
import { LobbyView } from './components/LobbyView';
import { MatchView } from './components/MatchView';
import { musicManager } from './audio/musicManager';

const STORAGE_KEY = 'gda_tactical_tdx_progress_v1';
const REALM_KEY = 'gda_tactical_realm_v1';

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
  const frostIds = FROSTPUNK_TOWER_LIST.map((t) => t.id);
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
    unlockedTowerIds: starterUnlocked,
    loadout: ['ranger', 'shotgunner', 'farm', 'sniper', 'patrol_boat', 'tactical_ops_center'],
    frostpunkLoadout: [...DEFAULT_FROSTPUNK_LOADOUT],
    sandboxMode: false,
    victories: 0,
    bestEndlessWave: 0,
    graphicsQuality: 'high',
    touchConfirmPlacement: detectTouchDevice(),
  };
}

function sanitizeProgress(parsed: Partial<PlayerProgress>): PlayerProgress {
  const def = createDefaultProgress();
  const validStdLoadout = Array.isArray(parsed.loadout)
    ? parsed.loadout
        .filter((id) => {
          const t = getTowerById(id);
          return Boolean(t && t.category !== 'Frostpunk');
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
          return Boolean(t && t.category === 'Frostpunk');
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
    unlockedTowerIds: Array.isArray(parsed.unlockedTowerIds)
      ? Array.from(new Set([...def.unlockedTowerIds, ...parsed.unlockedTowerIds]))
      : def.unlockedTowerIds,
    loadout: paddedStd.length === 6 ? paddedStd : def.loadout,
    frostpunkLoadout: paddedFrost.length === 6 ? paddedFrost : def.frostpunkLoadout,
    sandboxMode: Boolean(parsed.sandboxMode),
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
  const [realm, setRealm] = useState<GameRealm>(() => {
    try {
      const saved = localStorage.getItem(REALM_KEY);
      return saved === 'frostpunk' ? 'frostpunk' : 'standard';
    } catch {
      return 'standard';
    }
  });
  const [screen, setScreen] = useState<'lobby' | 'match'>('lobby');
  const [selectedMapId, setSelectedMapId] = useState<string>(() =>
    realm === 'frostpunk' ? FROSTPUNK_MAPS[0].id : MAPS[0].id
  );
  const [selectedModeId, setSelectedModeId] = useState<GameModeId>(() =>
    realm === 'frostpunk' ? FROSTPUNK_MODES[0].id : 'intermediate'
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [progress]);

  useEffect(() => {
    try {
      localStorage.setItem(REALM_KEY, realm);
    } catch {
      // Ignore storage quota errors
    }
  }, [realm]);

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

  const handleSwitchRealm = (nextRealm: GameRealm) => {
    if (nextRealm === realm) return;
    setRealm(nextRealm);
    if (nextRealm === 'frostpunk') {
      setSelectedMapId(FROSTPUNK_MAPS[0].id);
      setSelectedModeId(FROSTPUNK_MODES[0].id);
    } else {
      setSelectedMapId(MAPS[0].id);
      setSelectedModeId(GAME_MODES[1].id);
    }
  };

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
      return {
        ...prev,
        unlockedTowerIds: [...prev.unlockedTowerIds, tower.id],
      };
    });
  };

  const handleEquipTower = (slotIndex: number, towerId: string) => {
    const def = getTowerById(towerId);
    if (!def) return;
    setProgress((prev) => {
      if (def.category === 'Frostpunk') {
        const next = [...prev.frostpunkLoadout];
        const existingIdx = next.indexOf(towerId);
        if (existingIdx !== -1 && existingIdx !== slotIndex) {
          next[existingIdx] = next[slotIndex];
        }
        next[slotIndex] = towerId;
        return { ...prev, frostpunkLoadout: next };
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

  const handleMatchEnd = useCallback(
    (result: { victory: boolean; wave: number; goldEarned: number; crystalsEarned: number }) => {
      setProgress((prev) => ({
        ...prev,
        gold: prev.gold + result.goldEarned,
        crystals: prev.crystals + result.crystalsEarned,
        victories: prev.victories + (result.victory ? 1 : 0),
        bestEndlessWave:
          selectedModeId === 'endless' || selectedModeId === 'frost_endless'
            ? Math.max(prev.bestEndlessWave, result.wave)
            : prev.bestEndlessWave,
      }));
    },
    [selectedModeId]
  );

  const activeLoadout = realm === 'frostpunk' ? progress.frostpunkLoadout : progress.loadout;

  if (screen === 'match') {
    return (
      <MatchView
        mapId={selectedMapId}
        modeId={selectedModeId}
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

  return (
    <LobbyView
      realm={realm}
      progress={progress}
      selectedMapId={selectedMapId}
      selectedModeId={selectedModeId}
      onSwitchRealm={handleSwitchRealm}
      onSelectMap={setSelectedMapId}
      onSelectMode={setSelectedModeId}
      onToggleSandbox={handleToggleSandbox}
      onSetGraphicsQuality={handleSetGraphicsQuality}
      onToggleTouchConfirm={handleToggleTouchConfirm}
      onUnlockTower={handleUnlockTower}
      onEquipTower={handleEquipTower}
      onExportSave={handleExportSave}
      onImportSave={handleImportSave}
      onStartMatch={() => setScreen('match')}
    />
  );
}
