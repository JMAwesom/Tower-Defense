import { useCallback, useEffect, useState } from 'react';
import {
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
  MatchSecretTracker,
  PlayerProgress,
} from './types/game';
import { LobbyView } from './components/LobbyView';
import { MatchView } from './components/MatchView';
import { musicManager } from './audio/musicManager';
import { ProfileGate, ProfileManagerModal } from './components/ProfileManager';
import {
  getActiveProfileId,
  setActiveProfileId,
  progressKey,
} from './profiles/profileStore';
import { applyXp, canUseSandbox, xpForMatch } from './profiles/progression';

const SKIP_BRIEFING_KEY = 'gda_tactical_skip_briefing_v1';

const MO_PHASE_COSTS = [3, 4, 5] as const;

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
  return {
    gold: 0,
    crystals: 0,
    customTokens: 0,
    eventCoins: 0,
    moCores: 0,
    researchPoints: 0,
    labLevel: 0,
    moResearch: {},
    unlockedTowerIds: ['ranger'],
    loadout: ['ranger'],
    frostpunkLoadout: [...DEFAULT_FROSTPUNK_LOADOUT],
    completedEvents: {},
    frostpunkCleared: false,
    frostpunkChapter1Won: false,
    secretUnlockedIds: [],
    sandboxMode: false,
    victories: 0,
    bestEndlessWave: 0,
    graphicsQuality: 'high',
    touchConfirmPlacement: detectTouchDevice(),
    level: 1,
    xp: 0,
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

function sanitizeMoResearch(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [towerId, phase] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof phase === 'number' && Number.isFinite(phase)) {
      result[towerId] = Math.max(0, Math.min(3, Math.floor(phase)));
    }
  }
  return result;
}

function sanitizeProgress(parsed: Partial<PlayerProgress>): PlayerProgress {
  const def = createDefaultProgress();
  const completedEvents = sanitizeCompletedEvents(parsed.completedEvents);
  const moResearch = sanitizeMoResearch(parsed.moResearch);
  const frostpunkChapter1Won = Boolean(parsed.frostpunkChapter1Won || parsed.frostpunkCleared);
  const frostpunkCleared = Boolean(
    parsed.frostpunkCleared ||
      frostpunkChapter1Won ||
      completedEvents.event_great_whiteout?.normal ||
      completedEvents.event_great_whiteout?.nightmare
  );
  const level = typeof parsed.level === 'number' ? Math.max(1, Math.floor(parsed.level)) : 1;
  const xp = typeof parsed.xp === 'number' ? Math.max(0, Math.floor(parsed.xp)) : 0;
  // Sandbox is only available from level 125 onward
  const sandboxMode = Boolean(parsed.sandboxMode) && canUseSandbox(level);
  const secretUnlockedIds = Array.isArray(parsed.secretUnlockedIds)
    ? parsed.secretUnlockedIds.filter((id): id is string => typeof id === 'string' && Boolean(getTowerById(id)))
    : [];

  const unlockedSet = new Set<string>(['ranger']);
  if (Array.isArray(parsed.unlockedTowerIds)) {
    for (const id of parsed.unlockedTowerIds) {
      if (typeof id === 'string' && getTowerById(id)) unlockedSet.add(id);
    }
  }
  for (const id of secretUnlockedIds) unlockedSet.add(id);
  for (const [id, phase] of Object.entries(moResearch)) {
    if (phase >= 3 && getTowerById(id)) unlockedSet.add(id);
  }
  if (frostpunkChapter1Won) {
    unlockedSet.add('captain');
    unlockedSet.add('workers_camp');
  }

  const canUseFrostInStd = Boolean(sandboxMode || frostpunkChapter1Won || frostpunkCleared);
  const validStdLoadout = Array.isArray(parsed.loadout)
    ? Array.from(
        new Set(
          parsed.loadout.filter((id): id is string => {
            if (typeof id !== 'string') return false;
            const t = getTowerById(id);
            if (!t) return false;
            if (!sandboxMode && !unlockedSet.has(id)) return false;
            if (t.category === 'Frostpunk' && !canUseFrostInStd) return false;
            return true;
          })
        )
      ).slice(0, 6)
    : [];

  const validFrostLoadout = Array.isArray(parsed.frostpunkLoadout)
    ? Array.from(
        new Set(
          parsed.frostpunkLoadout.filter((id): id is string => {
            if (typeof id !== 'string') return false;
            const t = getTowerById(id);
            return Boolean(t && (t.category === 'Frostpunk' || t.usableInFrostpunk));
          })
        )
      ).slice(0, 6)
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
    gold: typeof parsed.gold === 'number' && Number.isFinite(parsed.gold) ? Math.max(0, parsed.gold) : 0,
    crystals:
      typeof parsed.crystals === 'number' && Number.isFinite(parsed.crystals)
        ? Math.max(0, parsed.crystals)
        : 0,
    customTokens:
      typeof parsed.customTokens === 'number' && Number.isFinite(parsed.customTokens)
        ? Math.max(0, Math.floor(parsed.customTokens))
        : 0,
    eventCoins:
      typeof parsed.eventCoins === 'number' && Number.isFinite(parsed.eventCoins)
        ? Math.max(0, parsed.eventCoins)
        : 0,
    moCores:
      typeof parsed.moCores === 'number' && Number.isFinite(parsed.moCores)
        ? Math.max(0, Math.floor(parsed.moCores))
        : 0,
    researchPoints:
      typeof parsed.researchPoints === 'number' && Number.isFinite(parsed.researchPoints)
        ? Math.max(0, Math.floor(parsed.researchPoints))
        : 0,
    labLevel:
      typeof parsed.labLevel === 'number' && Number.isFinite(parsed.labLevel)
        ? Math.max(0, Math.min(4, Math.floor(parsed.labLevel)))
        : 0,
    moResearch,
    unlockedTowerIds: Array.from(unlockedSet),
    loadout: validStdLoadout.length > 0 ? validStdLoadout : ['ranger'],
    frostpunkLoadout: paddedFrost.length === 6 ? paddedFrost : def.frostpunkLoadout,
    completedEvents,
    frostpunkCleared,
    frostpunkChapter1Won,
    secretUnlockedIds,
    sandboxMode,
    level,
    xp,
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

function loadProgress(profileId: string): PlayerProgress {
  try {
    const raw = localStorage.getItem(progressKey(profileId));
    if (!raw) return createDefaultProgress();
    return sanitizeProgress(JSON.parse(raw) as Partial<PlayerProgress>);
  } catch {
    return createDefaultProgress();
  }
}

export function isWinEventSatisfied(
  progress: PlayerProgress,
  requiredWinEventId?: string
): boolean {
  if (!requiredWinEventId) return true;
  if (progress.sandboxMode) return true;
  if (requiredWinEventId === 'frostpunk_ch1') {
    return Boolean(progress.frostpunkChapter1Won || progress.frostpunkCleared);
  }
  return Boolean(
    progress.completedEvents?.[requiredWinEventId]?.normal ||
      progress.completedEvents?.[requiredWinEventId]?.nightmare
  );
}

function GameApp({ profileId, onSwitchProfile }: { profileId: string; onSwitchProfile: () => void }) {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress(profileId));
  const [profileOpen, setProfileOpen] = useState(false);
  const [screen, setScreen] = useState<'lobby' | 'match'>('lobby');
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [skipBriefing, setSkipBriefing] = useState<boolean>(loadSkipBriefing);
  const [selectedMapId, setSelectedMapId] = useState<string>(MAPS[0].id);
  const [selectedModeId, setSelectedModeId] = useState<GameModeId>(GAME_MODES[0].id);
  const [activeMatchConfig, setActiveMatchConfig] = useState<{
    realm: GameRealm;
    mapId: string;
    modeId: GameModeId;
    eventId: EventId | null;
    eventDifficulty: EventDifficulty;
  }>({
    realm: 'standard',
    mapId: MAPS[0].id,
    modeId: GAME_MODES[0].id,
    eventId: null,
    eventDifficulty: 'normal',
  });

  useEffect(() => {
    try {
      localStorage.setItem(progressKey(profileId), JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [progress, profileId]);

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
    setProgress((prev) => (canUseSandbox(prev.level) ? { ...prev, sandboxMode: !prev.sandboxMode } : prev));
  };

  const handleSetGraphicsQuality = (quality: GraphicsQuality) => {
    setProgress((prev) => ({ ...prev, graphicsQuality: quality }));
  };

  const handleToggleTouchConfirm = () => {
    setProgress((prev) => ({ ...prev, touchConfirmPlacement: !prev.touchConfirmPlacement }));
  };

  const handleUnlockTower = (tower: TowerDefinition) => {
    if (
      tower.unlockCost < 0 ||
      tower.requiredEventId ||
      tower.unlockType === 'research' ||
      tower.unlockType === 'secret'
    ) {
      return;
    }
    setProgress((prev) => {
      if (prev.unlockedTowerIds.includes(tower.id)) return prev;
      if (!isWinEventSatisfied(prev, tower.requiredWinEventId)) return prev;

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
      if (tower.unlockCurrency === 'Tokens') {
        if ((prev.customTokens ?? 0) < tower.unlockCost) return prev;
        return {
          ...prev,
          customTokens: (prev.customTokens ?? 0) - tower.unlockCost,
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
      return prev;
    });
  };

  const handleResearchMagnumOpusPhase = (towerId: string) => {
    const def = getTowerById(towerId);
    if (!def || def.unlockType !== 'research') return;
    setProgress((prev) => {
      const curPhase = Math.max(0, Math.min(3, prev.moResearch?.[towerId] ?? 0));
      if (curPhase >= 3) return prev;
      const cost = MO_PHASE_COSTS[curPhase];
      if ((prev.moCores ?? 0) < cost) return prev;

      const nextPhase = curPhase + 1;
      const nextResearch = {
        ...(prev.moResearch ?? {}),
        [towerId]: nextPhase,
      };
      const nextUnlocked =
        nextPhase >= 3 && !prev.unlockedTowerIds.includes(towerId)
          ? [...prev.unlockedTowerIds, towerId]
          : prev.unlockedTowerIds;

      return {
        ...prev,
        moCores: (prev.moCores ?? 0) - cost,
        moResearch: nextResearch,
        unlockedTowerIds: nextUnlocked,
      };
    });
  };

  const handleUpgradeLab = () => {
    // Tier 0->1: 1,500 Gold Coins | 1->2: 200 Crystals | 2->3: 3,500 Gold + 350 Crystals | 3->4 (Space Station): 6,000 Gold + 750 Crystals + 4 MO Cores
    setProgress((prev) => {
      const cur = Math.max(0, Math.min(4, prev.labLevel ?? 0));
      if (cur >= 4) return prev;
      if (cur === 0) {
        if (prev.gold < 1500) return prev;
        return { ...prev, gold: prev.gold - 1500, labLevel: 1 };
      }
      if (cur === 1) {
        if (prev.crystals < 200) return prev;
        return { ...prev, crystals: prev.crystals - 200, labLevel: 2 };
      }
      if (cur === 2) {
        if (prev.gold < 3500 || prev.crystals < 350) return prev;
        return { ...prev, gold: prev.gold - 3500, crystals: prev.crystals - 350, labLevel: 3 };
      }
      if (prev.gold < 6000 || prev.crystals < 750 || (prev.moCores ?? 0) < 4) return prev;
      return {
        ...prev,
        gold: prev.gold - 6000,
        crystals: prev.crystals - 750,
        moCores: (prev.moCores ?? 0) - 4,
        labLevel: 4,
      };
    });
  };

  const handleUnlockEvolvedTower = (towerId: string) => {
    const def = getTowerById(towerId);
    if (!def || def.unlockType !== 'evolved') return;
    setProgress((prev) => {
      if (prev.unlockedTowerIds.includes(towerId)) return prev;
      const tierReq = def.researchTierRequired ?? 1;
      if ((prev.labLevel ?? 0) < tierReq) return prev;
      if ((prev.researchPoints ?? 0) < def.unlockCost) return prev;
      return {
        ...prev,
        researchPoints: (prev.researchPoints ?? 0) - def.unlockCost,
        unlockedTowerIds: [...prev.unlockedTowerIds, towerId],
      };
    });
  };

  const handleEquipTower = (slotIndex: number, towerId: string, deckRealm: GameRealm = 'standard') => {
    const def = getTowerById(towerId);
    if (!def) return;
    setProgress((prev) => {
      if (deckRealm === 'frostpunk') {
        if (def.category !== 'Frostpunk' && !def.usableInFrostpunk) return prev;
        if (
          def.usableInFrostpunk &&
          !prev.sandboxMode &&
          !prev.unlockedTowerIds.includes(towerId)
        ) {
          return prev;
        }
        const next = [...prev.frostpunkLoadout];
        const existingIdx = next.indexOf(towerId);
        if (existingIdx !== -1 && existingIdx !== slotIndex) {
          if (slotIndex < next.length) {
            next[existingIdx] = next[slotIndex];
          } else {
            return prev;
          }
        }
        next[slotIndex] = towerId;
        return { ...prev, frostpunkLoadout: next };
      }

      if (!prev.sandboxMode && !prev.unlockedTowerIds.includes(towerId)) {
        return prev;
      }

      const canUseFrostInStd = Boolean(
        prev.sandboxMode || prev.frostpunkChapter1Won || prev.frostpunkCleared
      );
      if (def.category === 'Frostpunk' && !canUseFrostInStd) {
        return prev;
      }

      const next = [...prev.loadout];
      const existingIdx = next.indexOf(towerId);
      if (existingIdx !== -1) {
        if (existingIdx === slotIndex) return prev;
        if (slotIndex < next.length) {
          next[existingIdx] = next[slotIndex];
          next[slotIndex] = towerId;
          return { ...prev, loadout: next };
        }
        return prev;
      }

      if (slotIndex >= next.length) {
        if (next.length < 6) {
          next.push(towerId);
        } else {
          next[5] = towerId;
        }
      } else {
        next[slotIndex] = towerId;
      }
      return { ...prev, loadout: next };
    });
  };

  const handleUnequipSlot = (slotIndex: number, deckRealm: GameRealm = 'standard') => {
    setProgress((prev) => {
      if (deckRealm === 'frostpunk') {
        if (prev.frostpunkLoadout.length <= 1 || slotIndex < 0 || slotIndex >= prev.frostpunkLoadout.length) {
          return prev;
        }
        const next = prev.frostpunkLoadout.filter((_, idx) => idx !== slotIndex);
        return { ...prev, frostpunkLoadout: next };
      }
      if (prev.loadout.length <= 1 || slotIndex < 0 || slotIndex >= prev.loadout.length) {
        return prev;
      }
      const next = prev.loadout.filter((_, idx) => idx !== slotIndex);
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
      customTokensEarned?: number;
      eventCoinsEarned?: number;
      moCoresEarned?: number;
      eventId?: EventId;
      eventDifficulty?: EventDifficulty;
      secretTracker?: MatchSecretTracker;
      placedTowerIds?: string[];
    }) => {
      setProgress((prev) => {
        let nextUnlocked = [...prev.unlockedTowerIds];
        let nextSecrets = [...(prev.secretUnlockedIds ?? [])];
        let nextCompleted = prev.completedEvents ?? {};
        let firstTimeMoBonus = 0;

        if (result.victory && result.eventId) {
          const ev = getEventById(result.eventId);
          if (ev) {
            const wasAlreadyWon = Boolean(
              nextCompleted[ev.id]?.normal || nextCompleted[ev.id]?.nightmare
            );
            if (!wasAlreadyWon) {
              firstTimeMoBonus = 3;
            }
            for (const rewardId of [ev.rewardTowerId, ...(ev.bonusRewardTowerIds ?? [])]) {
              if (!nextUnlocked.includes(rewardId)) {
                nextUnlocked.push(rewardId);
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

            // Secret Tower Challenge Evaluations
            if (
              ev.id === 'event_santas_plea' &&
              result.secretTracker &&
              !result.secretTracker.hadBaseDamage &&
              result.secretTracker.towerDeaths === 0 &&
              !result.secretTracker.usedNonFrostTower &&
              !result.secretTracker.usedHealerTower
            ) {
              if (!nextUnlocked.includes('polar_express')) nextUnlocked.push('polar_express');
              if (!nextSecrets.includes('polar_express')) nextSecrets.push('polar_express');
            }

            // Mega Z.E.D.: win Tower Battles with Engineer AND a Z.E.D. (or Golden Z.E.D.) placed.
            const placed = new Set(result.placedTowerIds ?? []);
            if (
              ev.id === 'event_tower_battles' &&
              placed.has('engineer') &&
              (placed.has('zed') || placed.has('golden_zed'))
            ) {
              if (!nextUnlocked.includes('mega_zed')) nextUnlocked.push('mega_zed');
              if (!nextSecrets.includes('mega_zed')) nextSecrets.push('mega_zed');
            }

            if (
              ev.id === 'event_summer_break' &&
              (result.eventDifficulty === 'nightmare' ||
                (result.secretTracker &&
                  !result.secretTracker.hadBaseDamage &&
                  result.secretTracker.navalAliveCount >= 1))
            ) {
              if (!nextUnlocked.includes('flying_dutchman')) nextUnlocked.push('flying_dutchman');
              if (!nextSecrets.includes('flying_dutchman')) nextSecrets.push('flying_dutchman');
            }
          }
        }

        const isFrostCh1Victory = Boolean(
          result.victory && activeMatchConfig.realm === 'frostpunk' && !result.eventId
        );
        const nextFrostCh1 = Boolean(prev.frostpunkChapter1Won || isFrostCh1Victory);
        if (isFrostCh1Victory) {
          if (!nextUnlocked.includes('captain')) nextUnlocked.push('captain');
          if (!nextUnlocked.includes('workers_camp')) nextUnlocked.push('workers_camp');
        }

        const isEndlessRun =
          !result.eventId &&
          (activeMatchConfig.modeId === 'endless' || activeMatchConfig.modeId === 'frost_endless');

        const nextFrostCleared = Boolean(
          prev.frostpunkCleared ||
            nextFrostCh1 ||
            (result.victory && result.eventId === 'event_great_whiteout')
        );

        const evObj = result.eventId ? getEventById(result.eventId) : undefined;
        const evRpBonus =
          result.victory && evObj
            ? (result.eventDifficulty === 'nightmare'
                ? evObj.nightmareRewards.rp
                : evObj.normalRewards.rp) ?? Math.max(15, Math.floor(result.wave * 1.5))
            : Math.floor(result.wave * 0.5);

        return {
          ...prev,
          gold: prev.gold + result.goldEarned,
          crystals: prev.crystals + result.crystalsEarned,
          customTokens: (prev.customTokens ?? 0) + (result.customTokensEarned ?? 0),
          eventCoins: (prev.eventCoins ?? 0) + (result.eventCoinsEarned ?? 0),
          moCores: (prev.moCores ?? 0) + (result.moCoresEarned ?? 0) + firstTimeMoBonus,
          researchPoints: (prev.researchPoints ?? 0) + evRpBonus,
          unlockedTowerIds: nextUnlocked,
          secretUnlockedIds: nextSecrets,
          completedEvents: nextCompleted,
          frostpunkCleared: nextFrostCleared,
          frostpunkChapter1Won: nextFrostCh1,
          victories: prev.victories + (result.victory ? 1 : 0),
          ...applyXp(prev.level ?? 1, prev.xp ?? 0, xpForMatch(result.wave, result.victory)),
          bestEndlessWave: isEndlessRun
            ? Math.max(prev.bestEndlessWave, result.wave)
            : prev.bestEndlessWave,
        };
      });
    },
    [activeMatchConfig.modeId, activeMatchConfig.realm]
  );

  // Chapter 1 Frostpunk Expeditions use the isolated Frostpunk deck;
  // Chapter 2 Great Whiteout & all Standard/Event ops use the Unified Main Deck.
  const isIsolatedFrostChapter1 =
    activeMatchConfig.realm === 'frostpunk' && !activeMatchConfig.eventId;

  if (screen === 'match') {
    const activeLoadout = isIsolatedFrostChapter1
      ? progress.frostpunkLoadout
      : progress.loadout;
    const isFirstEventWinEligible = Boolean(
      activeMatchConfig.eventId &&
        !(
          progress.completedEvents?.[activeMatchConfig.eventId]?.normal ||
          progress.completedEvents?.[activeMatchConfig.eventId]?.nightmare
        )
    );
    return (
      <MatchView
        mapId={activeMatchConfig.mapId}
        modeId={activeMatchConfig.modeId}
        eventId={activeMatchConfig.eventId}
        eventDifficulty={activeMatchConfig.eventDifficulty}
        loadout={activeLoadout}
        isFirstEventWinEligible={isFirstEventWinEligible}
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
    const loadoutIds =
      cfg.realm === 'frostpunk' && !cfg.eventId
        ? progress.frostpunkLoadout
        : progress.loadout;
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
        onOpenProfile={() => setProfileOpen(true)}
        onSetGraphicsQuality={handleSetGraphicsQuality}
        onToggleTouchConfirm={handleToggleTouchConfirm}
        onUnlockTower={handleUnlockTower}
        onResearchPhase={handleResearchMagnumOpusPhase}
        onUpgradeLab={handleUpgradeLab}
        onUnlockEvolvedTower={handleUnlockEvolvedTower}
        onEquipTower={handleEquipTower}
        onUnequipSlot={handleUnequipSlot}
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
      {profileOpen && (
        <ProfileManagerModal
          profileId={profileId}
          level={progress.level ?? 1}
          xp={progress.xp ?? 0}
          onClose={() => setProfileOpen(false)}
          onLogout={onSwitchProfile}
        />
      )}
    </>
  );
}

export default function App() {
  const [profileId, setProfileId] = useState<string | null>(() => getActiveProfileId());
  if (!profileId) {
    return (
      <ProfileGate
        onReady={(id) => {
          setActiveProfileId(id);
          setProfileId(id);
        }}
      />
    );
  }
  return (
    <GameApp
      key={profileId}
      profileId={profileId}
      onSwitchProfile={() => {
        setActiveProfileId(null);
        setProfileId(null);
      }}
    />
  );
}
