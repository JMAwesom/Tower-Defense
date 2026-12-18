import { useCallback, useEffect, useRef, useState } from 'react';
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
import { getProfileMirror, putProfileMirror } from './services/offlineDb';
import { ProfileGate, ProfileManagerModal } from './components/ProfileManager';
import {
  getActiveProfileId,
  setActiveProfileId,
  progressKey,
} from './profiles/profileStore';
import {
  DATA_CORE_TIERS,
  EVOLVED_BASE_TOWER_IDS,
  LAB_COMPLEX_UPGRADES,
  MOON_BASE_TIERS,
  PASSIVE_RP_BATCH_TIERS,
  PASSIVE_RP_BATCH_WINS,
  applyXp,
  canResearchMagnumOpus,
  canUseSandbox,
  getEffectiveEvolvedRPCost,
  getMagnumOpusPhaseCosts,
  getPassiveBatchReward,
  xpForMatch,
} from './profiles/progression';
import {
  CloudConflictError,
  CloudNetworkError,
  getCloudSessionState,
  isPendingSync,
  markPendingSync,
  pushCloudProfile,
} from './services/profileSync';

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
    eventMilestones: {},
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
    matchesWonTowardRP: 0,
    passiveLabUpgradeLevel: 1,
    chiefResearcherRescued: false,
    moonBaseUnlocked: false,
    moonBaseLevel: 0,
    dataCoreLevel: 0,
    moResearchBaseUnlocked: false,
    gauntletCleared: false,
    syncVersion: 0,
    updatedAt: Date.now(),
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

  const moonBaseUnlocked = Boolean(
    parsed.moonBaseUnlocked ||
      (typeof parsed.moonBaseLevel === 'number' && parsed.moonBaseLevel >= 1) ||
      completedEvents.event_space_station?.normal ||
      completedEvents.event_space_station?.nightmare
  );
  const moonBaseLevel =
    typeof parsed.moonBaseLevel === 'number' && Number.isFinite(parsed.moonBaseLevel)
      ? Math.max(moonBaseUnlocked ? 1 : 0, Math.min(2, Math.floor(parsed.moonBaseLevel)))
      : moonBaseUnlocked
        ? 1
        : 0;
  const dataCoreLevel =
    typeof parsed.dataCoreLevel === 'number' && Number.isFinite(parsed.dataCoreLevel)
      ? Math.max(0, Math.min(3, Math.floor(parsed.dataCoreLevel)))
      : 0;
  const moResearchBaseUnlocked = Boolean(parsed.moResearchBaseUnlocked || moonBaseLevel >= 2);
  const gauntletCleared = Boolean(parsed.gauntletCleared || parsed.chiefResearcherRescued);
  const chiefResearcherRescued = Boolean(parsed.chiefResearcherRescued || gauntletCleared);
  const maxPassiveLv = moonBaseUnlocked ? 5 : 4;
  const passiveLabUpgradeLevel =
    typeof parsed.passiveLabUpgradeLevel === 'number' && Number.isFinite(parsed.passiveLabUpgradeLevel)
      ? Math.max(1, Math.min(maxPassiveLv, Math.floor(parsed.passiveLabUpgradeLevel)))
      : 1;
  const matchesWonTowardRP =
    typeof parsed.matchesWonTowardRP === 'number' && Number.isFinite(parsed.matchesWonTowardRP)
      ? Math.max(0, Math.floor(parsed.matchesWonTowardRP)) % PASSIVE_RP_BATCH_WINS
      : 0;
  if (moonBaseUnlocked) {
    unlockedSet.add('omega_hangar');
  }

  const rawMilestones = parsed.eventMilestones as
    | (NonNullable<PlayerProgress['eventMilestones']> & {
        arksBestAlive?: unknown;
        lastAutumnBestGen?: unknown;
        surgeAllCutTrainsSaved?: unknown;
      })
    | undefined;
  const legacyArks =
    typeof rawMilestones?.arksBestSaved === 'number'
      ? rawMilestones.arksBestSaved
      : typeof rawMilestones?.arksBestAlive === 'number'
        ? rawMilestones.arksBestAlive
        : undefined;
  const legacyGen =
    typeof rawMilestones?.lastAutumnMaxGenLevel === 'number'
      ? rawMilestones.lastAutumnMaxGenLevel
      : typeof rawMilestones?.lastAutumnBestGen === 'number'
        ? rawMilestones.lastAutumnBestGen
        : undefined;
  const legacySurge =
    typeof rawMilestones?.surgeMaxCutTrains === 'number'
      ? rawMilestones.surgeMaxCutTrains
      : rawMilestones?.surgeAllCutTrainsSaved
        ? 10
        : undefined;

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
    eventMilestones:
      rawMilestones && typeof rawMilestones === 'object'
        ? {
            arksBestSaved:
              typeof legacyArks === 'number' && Number.isFinite(legacyArks)
                ? Math.max(0, Math.min(5, Math.floor(legacyArks)))
                : undefined,
            refugeesAllSaved: Boolean(rawMilestones.refugeesAllSaved),
            lastAutumnMaxGenLevel:
              typeof legacyGen === 'number' && Number.isFinite(legacyGen)
                ? Math.max(1, Math.min(5, Math.floor(legacyGen)))
                : undefined,
            surgeMaxCutTrains:
              typeof legacySurge === 'number' && Number.isFinite(legacySurge)
                ? Math.max(0, Math.min(10, Math.floor(legacySurge)))
                : undefined,
          }
        : {},
    frostpunkCleared,
    frostpunkChapter1Won,
    secretUnlockedIds,
    sandboxMode,
    level,
    xp,
    matchesWonTowardRP,
    passiveLabUpgradeLevel,
    chiefResearcherRescued,
    moonBaseUnlocked,
    moonBaseLevel,
    dataCoreLevel,
    moResearchBaseUnlocked,
    gauntletCleared,
    syncVersion:
      typeof parsed.syncVersion === 'number' && Number.isFinite(parsed.syncVersion)
        ? Math.max(0, Math.floor(parsed.syncVersion))
        : 0,
    updatedAt:
      typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
        ? parsed.updatedAt
        : Date.now(),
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
  if (canUseSandbox(progress.level) && progress.sandboxMode) return true;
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
  const [cloudConflict, setCloudConflict] = useState<{
    cloudVersion: number;
    cloudProfile: Partial<PlayerProgress> | null;
    updatedAt?: number;
  } | null>(null);
  const skipNextAutoPushRef = useRef(true);
  const progressRef = useRef(progress);
  progressRef.current = progress;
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
    let cancelled = false;
    void getProfileMirror<Partial<PlayerProgress>>(profileId).then((mirrored) => {
      if (cancelled || !mirrored) return;
      const mirrorUpdated = typeof mirrored.updatedAt === 'number' ? mirrored.updatedAt : 0;
      const localUpdated = typeof progressRef.current.updatedAt === 'number' ? progressRef.current.updatedAt : 0;
      const hasLocal = Boolean(localStorage.getItem(progressKey(profileId)));
      if (!hasLocal || mirrorUpdated > localUpdated) {
        skipNextAutoPushRef.current = true;
        setProgress(sanitizeProgress(mirrored));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  useEffect(() => {
    try {
      localStorage.setItem(progressKey(profileId), JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
    void putProfileMirror(profileId, progress);
  }, [progress, profileId]);

  const handleSyncNow = useCallback(async (): Promise<{ ok: boolean; text: string }> => {
    const session = getCloudSessionState(profileId);
    if (!session.authenticated) {
      return { ok: false, text: 'Sign in to your cloud account first.' };
    }
    const current = progressRef.current;
    try {
      const res = await pushCloudProfile(profileId, current, current.syncVersion ?? 0);
      skipNextAutoPushRef.current = true;
      setProgress((prev) => ({
        ...prev,
        syncVersion: res.version,
        updatedAt: res.updatedAt ?? Date.now(),
      }));
      return { ok: true, text: `Synced to cloud (v${res.version}).` };
    } catch (err) {
      if (err instanceof CloudConflictError) {
        setCloudConflict({
          cloudVersion: err.cloudVersion,
          cloudProfile: err.cloudProfile,
          updatedAt: err.updatedAt,
        });
        return { ok: false, text: 'Cloud save conflict detected.' };
      }
      if (err instanceof CloudNetworkError) {
        markPendingSync(profileId, true);
        return { ok: false, text: 'Offline — queued changes for next connection.' };
      }
      return { ok: false, text: err instanceof Error ? err.message : 'Cloud sync failed.' };
    }
  }, [profileId]);

  useEffect(() => {
    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false;
      return;
    }
    const session = getCloudSessionState(profileId);
    if (!session.authenticated) {
      if (session.linkedUsername) {
        markPendingSync(profileId, true);
      }
      return;
    }
    const timer = window.setTimeout(() => {
      void handleSyncNow();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [progress, profileId, handleSyncNow]);

  useEffect(() => {
    const onOnline = () => {
      if (getCloudSessionState(profileId).authenticated && isPendingSync(profileId)) {
        void handleSyncNow();
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [profileId, handleSyncNow]);

  const handleApplyCloudProfile = useCallback(
    (cloudProfile: Partial<PlayerProgress> | null, cloudVersion: number) => {
      skipNextAutoPushRef.current = true;
      markPendingSync(profileId, false);
      if (cloudProfile) {
        setProgress(sanitizeProgress({ ...cloudProfile, syncVersion: cloudVersion }));
      } else {
        setProgress((prev) => ({ ...prev, syncVersion: cloudVersion }));
      }
      setCloudConflict(null);
    },
    [profileId]
  );

  const handleResolveConflictKeepLocal = useCallback(async () => {
    const current = progressRef.current;
    try {
      const res = await pushCloudProfile(profileId, current, current.syncVersion ?? 0, {
        force: true,
      });
      skipNextAutoPushRef.current = true;
      setProgress((prev) => ({
        ...prev,
        syncVersion: res.version,
        updatedAt: res.updatedAt ?? Date.now(),
      }));
      setCloudConflict(null);
    } catch (err) {
      if (err instanceof CloudNetworkError) {
        markPendingSync(profileId, true);
      }
    }
  }, [profileId]);

  const handleResolveConflictLoadCloud = useCallback(() => {
    if (!cloudConflict) return;
    handleApplyCloudProfile(cloudConflict.cloudProfile, cloudConflict.cloudVersion);
  }, [cloudConflict, handleApplyCloudProfile]);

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
      const canDoMo = (canUseSandbox(prev.level) && prev.sandboxMode) || canResearchMagnumOpus(prev);
      if (!canDoMo) return prev;
      const curPhase = Math.max(0, Math.min(3, prev.moResearch?.[towerId] ?? 0));
      if (curPhase >= 3) return prev;
      const phaseCosts = getMagnumOpusPhaseCosts(def.unlockCost);
      const cost = phaseCosts[curPhase];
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
        updatedAt: Date.now(),
      };
    });
  };

  const handleUpgradeLab = () => {
    setProgress((prev) => {
      const cur = Math.max(0, Math.min(4, prev.labLevel ?? 0));
      const nextTier = LAB_COMPLEX_UPGRADES.find((u) => u.targetLevel === cur + 1);
      if (!nextTier) return prev;
      if (prev.gold < nextTier.goldCost || prev.crystals < nextTier.crystalCost) return prev;
      return {
        ...prev,
        gold: prev.gold - nextTier.goldCost,
        crystals: prev.crystals - nextTier.crystalCost,
        labLevel: nextTier.targetLevel,
        updatedAt: Date.now(),
      };
    });
  };

  const handleUpgradeDataCore = () => {
    setProgress((prev) => {
      const cur = Math.max(0, Math.min(3, prev.dataCoreLevel ?? 0));
      const nextTier = DATA_CORE_TIERS.find((t) => t.level === cur + 1);
      if (!nextTier) return prev;
      if (prev.gold < nextTier.goldCost || prev.crystals < nextTier.crystalCost) return prev;
      return {
        ...prev,
        gold: prev.gold - nextTier.goldCost,
        crystals: prev.crystals - nextTier.crystalCost,
        dataCoreLevel: nextTier.level,
        updatedAt: Date.now(),
      };
    });
  };

  const handleUpgradePassiveLab = () => {
    setProgress((prev) => {
      const cur = Math.max(1, Math.min(5, prev.passiveLabUpgradeLevel ?? 1));
      const nextTier = PASSIVE_RP_BATCH_TIERS.find((t) => t.level === cur + 1);
      if (!nextTier) return prev;
      if (nextTier.requiresMoonBase && !prev.moonBaseUnlocked) return prev;
      if (prev.gold < nextTier.goldCost || prev.crystals < nextTier.crystalCost) return prev;
      return {
        ...prev,
        gold: prev.gold - nextTier.goldCost,
        crystals: prev.crystals - nextTier.crystalCost,
        passiveLabUpgradeLevel: nextTier.level,
        updatedAt: Date.now(),
      };
    });
  };

  const handleUpgradeMoonBase = () => {
    setProgress((prev) => {
      if (!prev.moonBaseUnlocked) return prev;
      const cur = Math.max(0, Math.min(2, prev.moonBaseLevel ?? 1));
      const nextTier = MOON_BASE_TIERS.find((t) => t.level === cur + 1);
      if (!nextTier) return prev;
      if (prev.gold < nextTier.goldCost || prev.crystals < nextTier.crystalCost) return prev;
      return {
        ...prev,
        gold: prev.gold - nextTier.goldCost,
        crystals: prev.crystals - nextTier.crystalCost,
        moonBaseLevel: nextTier.level,
        moResearchBaseUnlocked: nextTier.level >= 2 ? true : Boolean(prev.moResearchBaseUnlocked),
        updatedAt: Date.now(),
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
      const effectiveCost = getEffectiveEvolvedRPCost(def.unlockCost, prev);
      if ((prev.researchPoints ?? 0) < effectiveCost) return prev;
      return {
        ...prev,
        researchPoints: (prev.researchPoints ?? 0) - effectiveCost,
        unlockedTowerIds: [...prev.unlockedTowerIds, towerId],
        updatedAt: Date.now(),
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

  const handleStartEventMatch = (eventId: EventId, difficulty: EventDifficulty, mapId?: string) => {
    const ev = getEventById(eventId);
    if (!ev) return;
    setActiveMatchConfig({
      realm: ev.realm,
      mapId: mapId ?? ev.mapId,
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
      arksAliveCount?: number;
      refugeesSaved?: number;
      refugeesTotal?: number;
      site113GeneratorLevel?: number;
      cutTrainsRescued?: number;
    }) => {
      setProgress((prev) => {
        let nextUnlocked = [...prev.unlockedTowerIds];
        let nextSecrets = [...(prev.secretUnlockedIds ?? [])];
        let nextCompleted = prev.completedEvents ?? {};
        const nextMilestones = { ...(prev.eventMilestones ?? {}) };
        let firstTimeMoBonus = 0;
        let nextMoonUnlocked = Boolean(prev.moonBaseUnlocked);
        let nextMoonLevel = Math.max(0, Math.min(2, prev.moonBaseLevel ?? (nextMoonUnlocked ? 1 : 0)));
        let nextChiefRescued = Boolean(prev.chiefResearcherRescued);
        let nextGauntletCleared = Boolean(prev.gauntletCleared);

        if (result.victory && result.eventId) {
          const ev = getEventById(result.eventId);
          if (ev) {
            const wasAlreadyWon = Boolean(
              nextCompleted[ev.id]?.normal || nextCompleted[ev.id]?.nightmare
            );
            if (!wasAlreadyWon && prev.moResearchBaseUnlocked) {
              firstTimeMoBonus = 3;
            }

            if (ev.id === 'event_fp_arks') {
              const arksAlive = result.arksAliveCount ?? 0;
              nextMilestones.arksBestSaved = Math.max(nextMilestones.arksBestSaved ?? 0, arksAlive);
              if (arksAlive >= 3 && !nextUnlocked.includes('arc_scientist')) {
                nextUnlocked.push('arc_scientist');
              }
              if (arksAlive >= 5 && !nextUnlocked.includes('medical_automaton')) {
                nextUnlocked.push('medical_automaton');
              }
            } else if (ev.id === 'event_fp_last_autumn') {
              const genLv = result.site113GeneratorLevel ?? 1;
              nextMilestones.lastAutumnMaxGenLevel = Math.max(
                nextMilestones.lastAutumnMaxGenLevel ?? 1,
                genLv
              );
              if (genLv >= 3 && !nextUnlocked.includes('warden')) {
                nextUnlocked.push('warden');
              }
              if (genLv >= 5 && !nextUnlocked.includes('snowpiercer')) {
                nextUnlocked.push('snowpiercer');
              }
            } else if (ev.id === 'event_fp_refugees') {
              const savedAll =
                (result.refugeesTotal ?? 0) > 0 &&
                (result.refugeesSaved ?? 0) >= (result.refugeesTotal ?? 20);
              if (savedAll) nextMilestones.refugeesAllSaved = true;
              if (nextMilestones.refugeesAllSaved && (nextMilestones.surgeMaxCutTrains ?? 0) >= 10) {
                if (!nextUnlocked.includes('the_titan')) nextUnlocked.push('the_titan');
              }
            } else if (ev.id === 'event_fp_surge') {
              const cutTrains = result.cutTrainsRescued ?? 0;
              nextMilestones.surgeMaxCutTrains = Math.max(
                nextMilestones.surgeMaxCutTrains ?? 0,
                cutTrains
              );
              if (nextMilestones.refugeesAllSaved && (nextMilestones.surgeMaxCutTrains ?? 0) >= 10) {
                if (!nextUnlocked.includes('the_titan')) nextUnlocked.push('the_titan');
              }
            } else {
              for (const rewardId of [ev.rewardTowerId, ...(ev.bonusRewardTowerIds ?? [])]) {
                if (rewardId && !nextUnlocked.includes(rewardId)) {
                  nextUnlocked.push(rewardId);
                }
              }
            }

            if (ev.id === 'event_space_station') {
              nextMoonUnlocked = true;
              nextMoonLevel = Math.max(nextMoonLevel, 1);
              if (!nextUnlocked.includes('omega_hangar')) {
                nextUnlocked.push('omega_hangar');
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

        const isGauntletVictory = Boolean(
          result.victory && !result.eventId && activeMatchConfig.modeId === 'gauntlet'
        );
        if (isGauntletVictory) {
          nextChiefRescued = true;
          nextGauntletCleared = true;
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

        // Reworked RP Economy: 0 passive per-wave RP on standard runs;
        // 5-win batch RP on wins; Active Events award RP (2x when fielding any Evolved base tower).
        const evObj = result.eventId ? getEventById(result.eventId) : undefined;
        let eventRpEarned = 0;
        if (evObj) {
          const baseEventRp = result.victory
            ? (result.eventDifficulty === 'nightmare'
                ? evObj.nightmareRewards.rp
                : evObj.normalRewards.rp) ?? Math.max(25, Math.floor(result.wave * 2))
            : Math.floor(result.wave * 1.5);
          const placedOrLoadout = new Set<string>([
            ...(result.placedTowerIds ?? []),
            ...prev.loadout,
          ]);
          const hasEvolvedBase = Array.from(placedOrLoadout).some((id) =>
            EVOLVED_BASE_TOWER_IDS.has(id)
          );
          eventRpEarned = hasEvolvedBase ? baseEventRp * 2 : baseEventRp;
        }

        let nextMatchesWonTowardRP = Math.max(
          0,
          Math.min(PASSIVE_RP_BATCH_WINS - 1, prev.matchesWonTowardRP ?? 0)
        );
        let passiveBatchRpEarned = 0;
        if (result.victory) {
          const incremented = nextMatchesWonTowardRP + 1;
          if (incremented >= PASSIVE_RP_BATCH_WINS) {
            passiveBatchRpEarned = getPassiveBatchReward(prev.passiveLabUpgradeLevel);
            nextMatchesWonTowardRP = incremented % PASSIVE_RP_BATCH_WINS;
          } else {
            nextMatchesWonTowardRP = incremented;
          }
        }

        const gatedMoEarned = prev.moResearchBaseUnlocked
          ? (result.moCoresEarned ?? 0) + firstTimeMoBonus
          : 0;

        return {
          ...prev,
          gold: prev.gold + result.goldEarned,
          crystals: prev.crystals + result.crystalsEarned,
          customTokens: (prev.customTokens ?? 0) + (result.customTokensEarned ?? 0),
          eventCoins: (prev.eventCoins ?? 0) + (result.eventCoinsEarned ?? 0),
          moCores: (prev.moCores ?? 0) + gatedMoEarned,
          researchPoints: (prev.researchPoints ?? 0) + eventRpEarned + passiveBatchRpEarned,
          matchesWonTowardRP: nextMatchesWonTowardRP,
          chiefResearcherRescued: nextChiefRescued,
          gauntletCleared: nextGauntletCleared,
          moonBaseUnlocked: nextMoonUnlocked,
          moonBaseLevel: nextMoonLevel,
          unlockedTowerIds: nextUnlocked,
          secretUnlockedIds: nextSecrets,
          completedEvents: nextCompleted,
          eventMilestones: nextMilestones,
          frostpunkCleared: nextFrostCleared,
          frostpunkChapter1Won: nextFrostCh1,
          victories: prev.victories + (result.victory ? 1 : 0),
          ...applyXp(prev.level ?? 1, prev.xp ?? 0, xpForMatch(result.wave, result.victory)),
          bestEndlessWave: isEndlessRun
            ? Math.max(prev.bestEndlessWave, result.wave)
            : prev.bestEndlessWave,
          updatedAt: Date.now(),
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
        playerLevel={progress.level ?? 1}
        moResearchBaseUnlocked={Boolean(progress.moResearchBaseUnlocked)}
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
      getEventMapById(cfg.mapId) ??
      [...MAPS, ...FROSTPUNK_MAPS].find((m) => m.id === cfg.mapId) ??
      (ev ? getEventMapById(ev.mapId) : undefined) ??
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
        profileId={profileId}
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
        onUpgradeDataCore={handleUpgradeDataCore}
        onUpgradePassiveLab={handleUpgradePassiveLab}
        onUpgradeMoonBase={handleUpgradeMoonBase}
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
          progress={progress}
          onSyncNow={handleSyncNow}
          onApplyCloudProfile={handleApplyCloudProfile}
          onCloudConflict={setCloudConflict}
          onClose={() => setProfileOpen(false)}
          onLogout={onSwitchProfile}
        />
      )}
      {cloudConflict && (
        <div
          className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cloud Save Conflict"
        >
          <div className="w-full max-w-md bg-slate-900 border border-amber-500/50 rounded-lg p-5 space-y-4 shadow-2xl">
            <div>
              <h3 className="text-base font-bold text-amber-300">Cloud Save Version Conflict</h3>
              <p className="text-xs text-slate-300 mt-1">
                Both local and cloud profiles have diverged. Choose which save version to keep:
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded bg-slate-950/80 border border-slate-700 p-3 space-y-1">
                <div className="font-bold text-cyan-300">Local Save (v{progress.syncVersion ?? 0})</div>
                <div className="text-slate-300">Level {progress.level ?? 1}</div>
                <div className="text-slate-300">{progress.victories} Victories</div>
                <div className="text-slate-300">{Math.floor(progress.gold).toLocaleString()} Gold</div>
              </div>
              <div className="rounded bg-slate-950/80 border border-amber-500/40 p-3 space-y-1">
                <div className="font-bold text-amber-300">Cloud Save (v{cloudConflict.cloudVersion})</div>
                <div className="text-slate-300">
                  Level {typeof cloudConflict.cloudProfile?.level === 'number' ? cloudConflict.cloudProfile.level : 1}
                </div>
                <div className="text-slate-300">
                  {typeof cloudConflict.cloudProfile?.victories === 'number'
                    ? cloudConflict.cloudProfile.victories
                    : 0}{' '}
                  Victories
                </div>
                <div className="text-slate-300">
                  {typeof cloudConflict.cloudProfile?.gold === 'number'
                    ? Math.floor(cloudConflict.cloudProfile.gold).toLocaleString()
                    : 0}{' '}
                  Gold
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={handleResolveConflictLoadCloud}
                className="px-3.5 py-2 rounded text-xs font-semibold border border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 cursor-pointer"
              >
                Load Cloud Save
              </button>
              <button
                type="button"
                onClick={() => void handleResolveConflictKeepLocal()}
                className="px-3.5 py-2 rounded text-xs font-semibold border border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
              >
                Keep Local (Overwrite Cloud)
              </button>
            </div>
          </div>
        </div>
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
