import React, { useMemo, useState } from 'react';
import { canUseSandbox } from '../profiles/progression';
import {
  Search,
  Lock,
  Check,
  Unlock,
  Play,
  ArrowRight,
  Flame,
  Snowflake,
  Download,
  Upload,
  Wifi,
  WifiOff,
  Smartphone,
  Sliders,
  Award,
  Sparkles,
  TrainFront,
  Shield,
  Atom,
  AlertTriangle,
} from 'lucide-react';
import {
  FROSTPUNK_TOWERS,
  FROSTPUNK_TOWER_LIST,
  TOWER_LIST,
  getTowerById,
} from '../data/towers';
import { TowerCategory, TowerDefinition, TowerRole } from '../data/towerSchema';
import { MAPS } from '../data/maps';
import { GAME_MODES } from '../data/gamemodes';
import { FROSTPUNK_MAPS, FROSTPUNK_MODES } from '../data/frostpunkData';
import { EVENTS_LIST, getEventById, getEventMapById } from '../data/eventsData';
import {
  EventDifficulty,
  EventId,
  GameModeId,
  GameRealm,
  GraphicsQuality,
  PlayerProgress,
} from '../types/game';
import { TowerIcon } from './TowerIcon';
import { MapPreview } from './MapPreview';
import { TowerPortrait3D, PortraitPreview } from './TowerPortrait3D';
import { MapPreview3D, trackLength } from './MapPreview3D';
import { LobbyScene3D } from '../engine3d/LobbyScene3D';
import { AudioPanel } from './AudioPanel';
import { ResearchLab } from './ResearchLab';
import { isWinEventSatisfied } from '../App';
import { usePWAInstall } from '../hooks/usePWAInstall';

type LobbyTab = 'deploy' | 'events' | 'loadout' | 'armory' | 'research' | 'audio' | 'settings';

interface LobbyViewProps {
  progress: PlayerProgress;
  selectedMapId: string;
  selectedModeId: GameModeId;
  onSelectMap: (id: string) => void;
  onSelectMode: (id: GameModeId) => void;
  onToggleSandbox: () => void;
  onOpenProfile: () => void;
  onSetGraphicsQuality: (q: GraphicsQuality) => void;
  onToggleTouchConfirm: () => void;
  onUnlockTower: (tower: TowerDefinition) => void;
  onResearchPhase: (towerId: string) => void;
  onEquipTower: (slotIndex: number, towerId: string, deckRealm?: GameRealm) => void;
  onExportSave: () => void;
  onImportSave: (file: File) => Promise<boolean>;
  onStartMatch: () => void;
  onStartFrostpunkMatch: (mapId: string, modeId: GameModeId) => void;
  onStartEventMatch: (eventId: EventId, difficulty: EventDifficulty) => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  progress,
  selectedMapId,
  selectedModeId,
  onSelectMap,
  onSelectMode,
  onToggleSandbox,
  onOpenProfile,
  onSetGraphicsQuality,
  onToggleTouchConfirm,
  onUnlockTower,
  onResearchPhase,
  onEquipTower,
  onExportSave,
  onImportSave,
  onStartMatch,
  onStartFrostpunkMatch,
  onStartEventMatch,
}) => {
  const [activeTab, setActiveTab] = useState<LobbyTab>('deploy');
  const [deckRealm, setDeckRealm] = useState<GameRealm>('standard');
  const [frostMapId, setFrostMapId] = useState<string>(FROSTPUNK_MAPS[0].id);
  const [frostModeId, setFrostModeId] = useState<GameModeId>(FROSTPUNK_MODES[0].id);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | TowerCategory>('All');
  const [roleFilter, setRoleFilter] = useState<'All' | TowerRole>('All');
  const [terrainFilter, setTerrainFilter] = useState<string>('All');
  const [portraitPreview, setPortraitPreview] = useState<PortraitPreview>('base');
  const [inspectorTab, setInspectorTab] = useState<'top' | 'bottom' | 'ability'>('top');
  const [inspectedStdId, setInspectedStdId] = useState<string>('ranger');
  const [inspectedFrostId, setInspectedFrostId] = useState<string>('mountain_climber');
  const [eventDifficulties, setEventDifficulties] = useState<Record<EventId, EventDifficulty>>({
    event_red_dawn: 'normal',
    event_iron_empire: 'normal',
    event_hollowed: 'normal',
    event_great_whiteout: 'normal',
    event_paradox_protocol: 'normal',
    event_armageddon: 'normal',
    event_division_part1: 'normal',
    event_division_part2: 'normal',
    event_santas_plea: 'normal',
    event_summer_break: 'normal',
    event_tower_battles: 'normal',
  });
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const { isInstallable, isInstalled, isIOS, isOnline, swReady, promptInstall } = usePWAInstall();

  const canBringFrostpunkInStandard = Boolean(
    progress.sandboxMode ||
      progress.frostpunkChapter1Won ||
      progress.frostpunkCleared
  );

  const standardTowersWithRail = useMemo(() => {
    const existingIds = new Set(TOWER_LIST.map((t) => t.id));
    const frostAdditions = FROSTPUNK_TOWERS.filter((t) => !existingIds.has(t.id));
    return [...TOWER_LIST, ...frostAdditions];
  }, []);

  const isEditingFrostDeck =
    (activeTab === 'loadout' || activeTab === 'armory') && deckRealm === 'frostpunk';
  const sceneRealm: GameRealm =
    isEditingFrostDeck || activeTab === 'events' ? (isEditingFrostDeck ? 'frostpunk' : 'standard') : 'standard';

  const rosterTowers = isEditingFrostDeck ? FROSTPUNK_TOWER_LIST : standardTowersWithRail;
  const activeDeckLoadout = isEditingFrostDeck ? progress.frostpunkLoadout : progress.loadout;
  const inspectedTowerId = isEditingFrostDeck ? inspectedFrostId : inspectedStdId;
  const setInspectedTowerId = (id: string) => {
    if (isEditingFrostDeck) setInspectedFrostId(id);
    else setInspectedStdId(id);
  };

  const isTowerUnlocked = (tower: TowerDefinition) => {
    if (progress.sandboxMode) return true;
    if (isEditingFrostDeck && tower.category === 'Frostpunk') return true;
    if (tower.unlockType === 'research' && (progress.moResearch?.[tower.id] ?? 0) >= 3) {
      return true;
    }
    if (tower.unlockType === 'secret' && (progress.secretUnlockedIds ?? []).includes(tower.id)) {
      return true;
    }
    return progress.unlockedTowerIds.includes(tower.id);
  };

  const isPurchaseEventLocked = (tower: TowerDefinition) =>
    !isWinEventSatisfied(progress, tower.requiredWinEventId);

  const isFrostLockedInStandard = (tower: TowerDefinition) =>
    !isEditingFrostDeck &&
    tower.category === 'Frostpunk' &&
    !canBringFrostpunkInStandard;

  const canAffordUnlock = (tower: TowerDefinition) => {
    if (isPurchaseEventLocked(tower)) return false;
    if (tower.unlockCost < 0 || tower.unlockType === 'research' || tower.unlockType === 'secret') {
      return false;
    }
    if (tower.unlockCurrency === 'Gold') return progress.gold >= tower.unlockCost;
    if (tower.unlockCurrency === 'Crystals') return progress.crystals >= tower.unlockCost;
    if (tower.unlockCurrency === 'Tokens') return (progress.customTokens ?? 0) >= tower.unlockCost;
    if (tower.unlockCurrency === 'EventCoins') return (progress.eventCoins ?? 0) >= tower.unlockCost;
    return false;
  };

  const formatCurrencyLabel = (c: TowerDefinition['unlockCurrency']) =>
    c === 'EventCoins'
      ? 'Event Coins'
      : c === 'Tokens'
        ? 'Tokens'
        : c === 'MOCores'
          ? 'MO Cores'
          : c;

  const filteredTowers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rosterTowers.filter((t) => {
      if (!isEditingFrostDeck && categoryFilter !== 'All' && t.category !== categoryFilter) {
        return false;
      }
      if (roleFilter !== 'All' && t.role !== roleFilter) return false;
      if (terrainFilter !== 'All' && t.terrainType !== terrainFilter) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rosterTowers, isEditingFrostDeck, searchQuery, categoryFilter, roleFilter, terrainFilter]);

  const inspectedTower = getTowerById(inspectedTowerId) ?? rosterTowers[0];
  const selectedMap = MAPS.find((m) => m.id === selectedMapId) ?? MAPS[0];
  const selectedMode = GAME_MODES.find((m) => m.id === selectedModeId) ?? GAME_MODES[0];
  const selectedFrostMap = FROSTPUNK_MAPS.find((m) => m.id === frostMapId) ?? FROSTPUNK_MAPS[0];
  const selectedFrostMode = FROSTPUNK_MODES.find((m) => m.id === frostModeId) ?? FROSTPUNK_MODES[0];
  const unlockedRosterCount = rosterTowers.filter((t) => isTowerUnlocked(t)).length;

  const whiteoutEvent = EVENTS_LIST.find((e) => e.id === 'event_great_whiteout');
  const gdaEvents = EVENTS_LIST.filter((e) => e.id !== 'event_great_whiteout');

  const categories: ('All' | TowerCategory)[] = isEditingFrostDeck
    ? ['All', 'Frostpunk']
    : ['All', 'Gold', 'Crystal', 'Event', 'Frostpunk', 'Custom', 'MagnumOpus'];
  const roles: ('All' | TowerRole)[] = [
    'All',
    'DPS',
    'Support',
    'Economy',
    'Spawner',
    'Stall',
    'Anti-Air',
    'Decoy',
  ];

  const renderEventCard = (ev: (typeof EVENTS_LIST)[number]) => {
    const diff = eventDifficulties[ev.id] ?? 'normal';
    const evMap = getEventMapById(ev.mapId);
    const rewardTower = getTowerById(ev.rewardTowerId);
    const rewardUnlocked = rewardTower ? isTowerUnlocked(rewardTower) : false;
    const clearedNormal = Boolean(progress.completedEvents?.[ev.id]?.normal);
    const clearedNightmare = Boolean(progress.completedEvents?.[ev.id]?.nightmare);
    const rewards = diff === 'nightmare' ? ev.nightmareRewards : ev.normalRewards;

    return (
      <article
        key={ev.id}
        className="rounded-lg bg-[#0D1521]/95 border border-slate-800 hover:border-slate-600 transition-colors p-5 flex flex-col justify-between gap-4 shadow-xl"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span
                  className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider border"
                  style={{
                    color: ev.accentColor,
                    borderColor: `${ev.accentColor}66`,
                    backgroundColor: `${ev.accentColor}18`,
                  }}
                >
                  {ev.themeLabel}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
                    ev.id === 'event_great_whiteout'
                      ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                      : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  }`}
                >
                  {ev.id === 'event_great_whiteout' ? 'Unified Main Deck (All Towers)' : 'Standard TDX Deck'}
                </span>
                {evMap?.hasRailroad && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center gap-1">
                    <TrainFront className="w-3 h-3" />
                    Railroad
                  </span>
                )}
              </div>
              <h3 className="font-display text-2xl font-bold text-slate-100">{ev.name}</h3>
              <div className="text-xs text-slate-400">{ev.subtitle}</div>
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className={`px-2 py-1 rounded text-[10px] font-mono font-bold border flex items-center gap-1 ${
                  clearedNormal
                    ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                    : 'bg-[#141E2D] border-slate-800 text-slate-500'
                }`}
              >
                <Award className="w-3 h-3" />
                Normal
              </span>
              <span
                className={`px-2 py-1 rounded text-[10px] font-mono font-bold border flex items-center gap-1 ${
                  clearedNightmare
                    ? 'bg-rose-500/20 border-rose-500/60 text-rose-300'
                    : 'bg-[#141E2D] border-slate-800 text-slate-500'
                }`}
              >
                <Award className="w-3 h-3" />
                Nightmare
              </span>
            </div>
          </div>

          {evMap && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-5">
                <MapPreview map={evMap} />
              </div>
              <div className="sm:col-span-7 space-y-2">
                <p className="text-xs text-slate-300 leading-relaxed">{ev.description}</p>
                <ul className="space-y-1 text-[11px] text-slate-400 list-disc pl-4">
                  {ev.mechanicBullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
                {ev.secretUnlockHint && (
                  <div className="p-2 rounded bg-rose-950/40 border border-rose-500/40 text-[11px] font-mono text-rose-200">
                    {ev.secretUnlockHint}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          {rewardTower && (
            <button
              onClick={() => {
                if (rewardTower.usableInFrostpunk) {
                  setDeckRealm('standard');
                  setInspectedStdId(rewardTower.id);
                } else {
                  setDeckRealm('standard');
                  setInspectedStdId(rewardTower.id);
                }
                setActiveTab('armory');
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded bg-[#141E2D] hover:bg-[#1A283B] border border-slate-700/80 transition-colors cursor-pointer text-left"
            >
              <TowerIcon tower={rewardTower} size={32} className="shrink-0" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <span>Reward Tower</span>
                  {rewardTower.usableInFrostpunk && (
                    <span className="text-sky-300 font-bold">· Both Modes</span>
                  )}
                </div>
                <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                  <span>{rewardTower.name}</span>
                  {rewardUnlocked && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                </div>
              </div>
            </button>
          )}

          <div className="flex flex-wrap items-center gap-2.5 ml-auto">
            <div className="flex items-center p-0.5 rounded bg-[#121C2A] border border-slate-800 text-xs">
              <button
                onClick={() =>
                  setEventDifficulties((prev) => ({ ...prev, [ev.id]: 'normal' }))
                }
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                  diff === 'normal'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Normal
              </button>
              <button
                onClick={() =>
                  setEventDifficulties((prev) => ({ ...prev, [ev.id]: 'nightmare' }))
                }
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                  diff === 'nightmare'
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Nightmare
              </button>
            </div>

            <div className="text-[11px] font-mono text-slate-300 tabular-nums text-right">
              <div className="text-amber-400">{rewards.gold.toLocaleString()} Gold</div>
              <div className="text-sky-400">{rewards.crystals} Crystals</div>
              <div className="text-purple-300">
                +{(rewards.eventCoins ?? (diff === 'nightmare' ? 450 : 250)).toLocaleString()} Event Coins · +
                {rewards.moCores ?? (diff === 'nightmare' ? 5 : 3)} MO Cores
              </div>
            </div>

            <button
              onClick={() => onStartEventMatch(ev.id, diff)}
              className={`px-4 py-2 rounded font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                diff === 'nightmare'
                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                  : ev.realm === 'frostpunk'
                    ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Deploy Event
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="relative h-[100dvh] overflow-hidden text-slate-100 flex flex-col">
      {/* Live Interactive 3D Lobby Background */}
      <LobbyScene3D
        realm={sceneRealm}
        loadout={sceneRealm === 'frostpunk' ? progress.frostpunkLoadout : progress.loadout}
        armoryFocusTowerId={activeTab === 'armory' ? inspectedTower.id : null}
        tab={activeTab}
        graphicsQuality={progress.graphicsQuality ?? 'high'}
        onClickLoadoutSlot={(slotIdx) => {
          setActiveSlotIndex(slotIdx);
          const tid = activeDeckLoadout[slotIdx];
          if (tid) setInspectedTowerId(tid);
          setActiveTab('loadout');
        }}
      />

      {/* Clean Single Top Header */}
      <header className="relative z-30 shrink-0 bg-[#0D1521]/92 border-b border-slate-800/90 safe-pt safe-px px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <span className="font-display text-2xl font-bold tracking-tight text-slate-100 whitespace-nowrap">
          GDA Tactical
        </span>

        <nav className="flex items-center gap-4 sm:gap-5 text-sm font-medium overflow-x-auto">
          {(
            [
              { id: 'deploy', label: 'Play' },
              { id: 'events', label: 'Events' },
              { id: 'loadout', label: 'Loadout' },
              { id: 'armory', label: 'Armory' },
              { id: 'research', label: 'Research Lab' },
              { id: 'audio', label: 'Soundtrack' },
              { id: 'settings', label: 'Settings' },
            ] as { id: LobbyTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b-2 cursor-pointer flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'text-amber-400 border-amber-400'
                  : 'text-slate-400 border-transparent hover:text-slate-100'
              }`}
            >
              {tab.id === 'events' && <Sparkles className="w-3.5 h-3.5" />}
              {tab.id === 'research' && <Atom className="w-3.5 h-3.5 text-amber-400" />}
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          {!isInstalled && isInstallable && (
            <button
              onClick={() => void promptInstall()}
              className="px-3 py-2 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/50 text-sky-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Install App
            </button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <button
              onClick={() => setShowIOSGuide(true)}
              className="px-3 py-2 rounded-md bg-sky-500/20 border border-sky-500/40 text-sky-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="w-3.5 h-3.5" />
              iOS Install
            </button>
          )}
          <button
            onClick={onStartMatch}
            className="flex items-center gap-2 px-5 py-2 rounded-md font-semibold text-sm bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Start Match
          </button>
        </div>
      </header>

      {/* Command Bar (All 5 Currencies) */}
      <div className="relative z-20 shrink-0 bg-[#101927]/92 border-b border-slate-800/80 safe-px px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs sm:text-sm tabular-nums">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Gold</span>
            <span className="font-mono font-semibold text-amber-400">
              {progress.gold.toLocaleString()}
            </span>
          </div>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Crystals</span>
            <span className="font-mono font-semibold text-sky-400">
              {progress.crystals.toLocaleString()}
            </span>
          </div>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Tokens</span>
            <span className="font-mono font-semibold text-cyan-300">
              {(progress.customTokens ?? 0).toLocaleString()}
            </span>
          </div>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Event Coins</span>
            <span className="font-mono font-semibold text-purple-300">
              {(progress.eventCoins ?? 0).toLocaleString()}
            </span>
          </div>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">MO Cores</span>
            <span className="font-mono font-semibold text-orange-300">
              {(progress.moCores ?? 0).toLocaleString()}
            </span>
          </div>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">{isEditingFrostDeck ? 'Frostpunk' : 'Unlocked'}</span>
            <span className="font-mono font-semibold text-slate-200">
              {unlockedRosterCount}/{rosterTowers.length}
            </span>
          </div>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Wins</span>
            <span className="font-mono font-semibold text-emerald-400">
              {progress.victories}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`px-2.5 py-1 rounded text-[11px] font-semibold border flex items-center gap-1.5 ${
              !isOnline
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : swReady
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {!isOnline ? 'Offline Mode' : swReady ? 'Offline Ready' : 'Local Save Active'}
          </span>

          <button
            onClick={onOpenProfile}
            title="Profile, level & password"
            className="px-3.5 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
          >
            Lv {progress.level ?? 1} · Profile
          </button>

          {canUseSandbox(progress.level) && (
          <button
            onClick={onToggleSandbox}
            className={`px-3.5 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
              progress.sandboxMode
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {progress.sandboxMode ? 'Sandbox: On' : 'Sandbox: Off'}
          </button>
          )}
        </div>
      </div>

      {/* Main Content — Isolated Scroll Container */}
      <main
        className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain safe-px safe-pb px-4 lg:px-6 py-6"
        style={{ touchAction: 'pan-y' }}
        onWheel={(e) => e.stopPropagation()}
      >
        <div className="max-w-[1400px] w-full mx-auto">
        {activeTab === 'deploy' && (
          <div className="tab-enter grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 7 Cols: Standard Map Selector */}
            <section className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 bg-[#0D1521]/85 px-4 py-2.5 rounded-lg border border-slate-800/80">
                <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">
                  Select Theater of Operations
                </h2>
                <span className="text-xs text-slate-400">
                  {MAPS.length} Tactical Arenas · Click 3D pads below to edit Loadout
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {MAPS.map((map) => {
                  const active = map.id === selectedMapId;
                  return (
                    <button
                      key={map.id}
                      onClick={() => onSelectMap(map.id)}
                      className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#172334]/95 border-amber-500/80'
                          : 'bg-[#101927]/90 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <MapPreview map={map} className="mb-3" />
                      <div className="flex items-baseline justify-between gap-2 mb-1">
                        <h3 className="font-display text-xl font-bold text-slate-100">{map.name}</h3>
                        <span className="text-xs font-mono text-amber-400 shrink-0">
                          {map.difficultyLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                        {map.description}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                        <span>{map.paths.length} {map.paths.length > 1 ? 'Lanes' : 'Lane'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{map.zones.filter((z) => z.type === 'Naval').length} Naval</span>
                        <span aria-hidden="true">·</span>
                        <span>{map.zones.filter((z) => z.type === 'Cliff').length} Cliffs</span>
                        {map.hasRailroad && (
                          <span className="ml-auto px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-mono font-bold flex items-center gap-1">
                            <TrainFront className="w-3 h-3" />
                            RAILROAD
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              {/* Difficulty selector lives under the map list */}
              <div className="space-y-3 bg-[#0D1521]/88 p-4 rounded-lg border border-slate-800">
                <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">
                  Operation Difficulty
                </h2>
                <div className="grid grid-cols-1 gap-2.5">
                  {GAME_MODES.map((mode) => {
                    const active = mode.id === selectedModeId;
                    return (
                      <button
                        key={mode.id}
                        onClick={() => onSelectMode(mode.id)}
                        className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#172334] border-amber-500/80'
                            : 'bg-[#121C2A] border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-lg font-bold text-slate-100">
                            {mode.name}
                          </span>
                          <span className="font-mono text-xs text-slate-300 tabular-nums">
                            {mode.goldReward} Gold · {mode.crystalReward} Crystals
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{mode.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Right 5 Cols: Mode & Standard Loadout Summary */}
            <section className="lg:col-span-5 space-y-6">
              {/* Map Profile for the selected theatre */}
              <div className="space-y-4 bg-[#0D1521]/88 p-4 rounded-lg border border-slate-800">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">Map Profile</h2>
                  <span className="text-xs font-mono text-amber-400">{selectedMap.difficultyLabel}</span>
                </div>

                <MapPreview3D map={selectedMap} />

                <div>
                  <h3 className="font-display text-xl font-bold text-slate-100">{selectedMap.name}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed mt-1">{selectedMap.description}</p>
                </div>

                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded bg-[#162030] border border-slate-800">
                    <dt className="text-slate-400">Track length</dt>
                    <dd className="font-mono text-slate-100 tabular-nums">{trackLength(selectedMap).toLocaleString()} units</dd>
                  </div>
                  <div className="p-2.5 rounded bg-[#162030] border border-slate-800">
                    <dt className="text-slate-400">Lanes</dt>
                    <dd className="font-mono text-slate-100 tabular-nums">{selectedMap.paths.length}</dd>
                  </div>
                  <div className="p-2.5 rounded bg-[#162030] border border-slate-800">
                    <dt className="text-slate-400">Wave schedule</dt>
                    <dd className="font-mono text-slate-100">
                      {selectedMode.totalWaves > 0 ? `${selectedMode.totalWaves} waves · Bosses W25 & W30` : 'Infinite · Bosses W25+'}
                    </dd>
                  </div>
                  <div className="p-2.5 rounded bg-[#162030] border border-slate-800">
                    <dt className="text-slate-400">Rewards</dt>
                    <dd className="font-mono text-slate-100 tabular-nums">
                      {selectedMode.goldReward} Gold · {selectedMode.crystalReward} Crystals
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-300">
                    {selectedMap.zones.filter((z) => z.type === 'Naval').length} Naval
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-500/15 border border-slate-500/40 text-slate-300">
                    {selectedMap.zones.filter((z) => z.type === 'Cliff').length} Cliffs
                  </span>
                  {selectedMap.hasRailroad && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300">
                      Railroad Tracks Available
                    </span>
                  )}
                </div>
              </div>

              {/* Active 6-Slot Deck Preview */}
              <div className="p-4 rounded-lg bg-[#0D1521]/92 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-slate-100">
                    Active 6-Tower Loadout
                  </h3>
                  <button
                    onClick={() => {
                      setDeckRealm('standard');
                      setActiveTab('loadout');
                    }}
                    className="text-xs font-medium text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                  >
                    Edit Loadout <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const tid = progress.loadout[idx];
                    const t = tid ? getTowerById(tid) : undefined;
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setDeckRealm('standard');
                          setActiveSlotIndex(idx);
                          if (t) setInspectedStdId(t.id);
                          setActiveTab('loadout');
                        }}
                        className="p-2.5 rounded bg-[#162030] border border-slate-700/70 hover:border-amber-500/60 flex flex-col items-center justify-center text-center gap-1.5 transition-colors cursor-pointer min-h-[92px]"
                      >
                        {t ? (
                          <>
                            <TowerIcon tower={t} size={34} />
                            <span className="text-xs font-medium text-slate-200 truncate w-full">
                              {t.name}
                            </span>
                            <span className="font-mono text-[11px] text-amber-400 tabular-nums">
                              ${t.placementCost}
                            </span>
                          </>
                        ) : (
                          <span className="text-[11px] font-mono text-slate-500">Empty Slot</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-slate-400">
                    {selectedMap.name} · {selectedMode.name} · Starting ${selectedMode.startingCash}
                  </div>
                  <button
                    onClick={onStartMatch}
                    className="px-5 py-2.5 rounded-md font-semibold text-sm bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Deploy Now
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'events' && (
          <div className="tab-enter space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0D1521]/92 px-5 py-4 rounded-lg border border-slate-800">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100 flex items-center gap-2">
                  <Sparkles className="w-6 h-6 text-amber-400" />
                  Special Operations &amp; Frostpunk Chapter
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Play the Frostpunk: Protect the Flames Chapter 1 expedition to unlock Frostpunk towers for Standard TDX, or clear any of the 10 Special Events offline to earn Event Coins, MO Cores, and exclusive Event Reward Towers!
                </p>
              </div>
              <div className="px-3 py-1.5 rounded bg-[#121C2A] border border-slate-700 text-xs font-mono text-slate-200 tabular-nums">
                Event Medals:{' '}
                <span className="text-amber-400 font-bold">
                  {EVENTS_LIST.filter(
                    (ev) =>
                      progress.completedEvents?.[ev.id]?.normal ||
                      progress.completedEvents?.[ev.id]?.nightmare
                  ).length}{' '}
                  / {EVENTS_LIST.length}
                </span>
              </div>
            </div>

            {/* SECTION 1: FROSTPUNK: PROTECT THE FLAMES CHAPTER */}
            <section className="rounded-xl bg-[#0B1624]/95 border border-sky-500/40 p-5 space-y-5 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-sky-400 mb-1">
                    <Flame className="w-4 h-4 text-orange-400" />
                    Isolated Frostpunk Mode · Protect the Flames
                  </div>
                  <h3 className="font-display text-2xl font-bold text-slate-100">
                    Frostpunk: Protect the Flames Chapter
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5 max-w-3xl">
                    Defend the Coal Generator against -90°C Storm waves using the dedicated 8-tower Frostpunk roster. Trigger Overdrive ($500) to melt Frost Chill (25% explosion risk) and keep towers inside Warmth Zones.
                  </p>
                </div>

                <button
                  onClick={() => {
                    setDeckRealm('frostpunk');
                    setActiveTab('loadout');
                  }}
                  className="px-3.5 py-2 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/50 text-sky-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Snowflake className="w-3.5 h-3.5" />
                  Edit Frostpunk Deck
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Frostpunk Expedition Map & Mode Picker */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {FROSTPUNK_MAPS.map((fmap) => {
                      const active = fmap.id === frostMapId;
                      return (
                        <button
                          key={fmap.id}
                          onClick={() => setFrostMapId(fmap.id)}
                          className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#132234] border-sky-400'
                              : 'bg-[#101927] border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <MapPreview map={fmap} className="mb-2.5" />
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-display text-lg font-bold text-slate-100">
                              {fmap.name}
                            </span>
                            <span className="text-[11px] font-mono text-sky-400">
                              {fmap.difficultyLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                            {fmap.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {FROSTPUNK_MODES.map((fmode) => {
                      const active = fmode.id === frostModeId;
                      return (
                        <button
                          key={fmode.id}
                          onClick={() => setFrostModeId(fmode.id)}
                          className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#16273B] border-sky-400'
                              : 'bg-[#121C2A] border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="font-display text-base font-bold text-slate-100">
                            {fmode.name}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                            {fmode.subtitle}
                          </div>
                          <div className="mt-1.5 font-mono text-[10px] text-amber-300 tabular-nums">
                            {fmode.goldReward}G · {fmode.crystalReward}C
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[#0F1B2B] border border-slate-800">
                    <div className="text-xs text-slate-300">
                      <span className="font-semibold text-sky-300">{selectedFrostMap.name}</span> ·{' '}
                      {selectedFrostMode.name} · Starting ${selectedFrostMode.startingCash}
                    </div>
                    <button
                      onClick={() => onStartFrostpunkMatch(frostMapId, frostModeId)}
                      className="px-5 py-2 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Flame className="w-3.5 h-3.5" />
                      Light the Generator
                    </button>
                  </div>
                </div>

                {/* Great Whiteout Special Event inside Frostpunk Chapter */}
                <div className="lg:col-span-6">
                  {whiteoutEvent && renderEventCard(whiteoutEvent)}
                </div>
              </div>
            </section>

            {/* SECTION 2: GDA SPECIAL OPERATIONS ARCHIVE (4 EVENTS) */}
            <section className="space-y-4">
              <h3 className="font-display text-xl font-bold tracking-wide text-slate-100 flex items-center gap-2">
                <Shield className="w-5 h-5 text-amber-400" />
                GDA Special Operations Archive
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {gdaEvents.map((ev) => renderEventCard(ev))}
              </div>
            </section>
          </div>
        )}

        {(activeTab === 'loadout' || activeTab === 'armory') && (
          <div className="tab-enter space-y-6">
            {/* Roster Sub-Switcher inside Loadout & Armory */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0D1521]/92 px-4 py-2.5 rounded-lg border border-slate-800">
              <div className="flex items-center gap-1.5 p-1 rounded-md bg-[#121C2A] border border-slate-800">
                <button
                  onClick={() => {
                    setDeckRealm('standard');
                    setCategoryFilter('All');
                    setActiveSlotIndex(0);
                  }}
                  className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    deckRealm === 'standard'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  Standard GDA Roster
                </button>
                <button
                  onClick={() => {
                    setDeckRealm('frostpunk');
                    setCategoryFilter('All');
                    setActiveSlotIndex(0);
                  }}
                  className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    deckRealm === 'frostpunk'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Snowflake className="w-3.5 h-3.5" />
                  Frostpunk Expedition Roster
                </button>
              </div>
              <span className="text-xs text-slate-400">
                {isEditingFrostDeck
                  ? 'Used in Frostpunk Chapter & The Great Whiteout'
                  : 'Used in Standard TDX & GDA Special Events'}
              </span>
            </div>

            {/* Loadout Dock */}
            {activeTab === 'loadout' && (
              <section className="p-4 rounded-lg bg-[#0D1521]/92 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-100">
                      {isEditingFrostDeck ? 'Frostpunk 6-Slot Expedition Deck' : '6-Slot Tactical Deck'}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Select a slot below, then click any unlocked {isEditingFrostDeck ? 'Frostpunk' : 'GDA'} tower to equip it.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-amber-400">
                    Editing Slot #{activeSlotIndex + 1}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const tid = activeDeckLoadout[idx];
                    const t = tid ? getTowerById(tid) : undefined;
                    const selected = activeSlotIndex === idx;
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setActiveSlotIndex(idx);
                          if (t) setInspectedTowerId(t.id);
                        }}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#1A283B] border-amber-500'
                            : 'bg-[#162030] border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1.5">
                          <span>Slot {idx + 1}</span>
                          {t && <span className="text-amber-400">${t.placementCost}</span>}
                        </div>
                        {t ? (
                          <div className="flex items-center gap-2.5">
                            <TowerIcon tower={t} size={32} className="shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-100 truncate">
                                {t.name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {t.role} · {t.terrainType}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500 py-2">Empty Slot</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Filters + Search */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0D1521]/90 p-3 rounded-lg border border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                {!isEditingFrostDeck && (
                  <div className="flex items-center gap-1 p-1 bg-[#121C2A] border border-slate-800 rounded-md">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                          categoryFilter === cat
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#121C2A] border border-slate-800 rounded-md">
                  {roles.map((role) => (
                    <button
                      key={role}
                      onClick={() => setRoleFilter(role)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        roleFilter === role
                          ? 'bg-slate-700 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#121C2A] border border-slate-800 rounded-md">
                {['All', 'Land', 'Naval', 'Cliff', 'Air', 'LandCliff', 'AirCliff', 'Railroad'].map((terrain) => (
                  <button
                    key={terrain}
                    onClick={() => setTerrainFilter(terrain)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      terrainFilter === terrain
                        ? 'bg-slate-700 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {terrain}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${rosterTowers.length} ${isEditingFrostDeck ? 'Frostpunk' : 'GDA'} towers...`}
                  className="w-full pl-9 pr-3 py-2 rounded-md bg-[#121C2A] border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Split View: Roster + Inspector */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div
                className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[650px] overflow-y-auto overscroll-contain pr-1"
                onWheel={(e) => e.stopPropagation()}
              >
                {filteredTowers.map((tower) => {
                  const unlocked = isTowerUnlocked(tower);
                  const equippedIdx = activeDeckLoadout.indexOf(tower.id);
                  const isInspected = inspectedTower.id === tower.id;
                  const eventPurchaseLocked = isPurchaseEventLocked(tower);

                  return (
                    <div
                      key={tower.id}
                      onClick={() => setInspectedTowerId(tower.id)}
                      className={`p-3.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                        isInspected
                          ? isEditingFrostDeck
                            ? 'bg-[#16273B]/95 border-sky-400'
                            : 'bg-[#172334]/95 border-amber-500/80'
                          : 'bg-[#101927]/92 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <TowerIcon tower={tower} size={36} className="shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-100 truncate">
                                {tower.name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {tower.category} · {tower.role} · {tower.terrainType}
                              </div>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                          {tower.description}
                        </p>
                        {(tower.terrainType === 'Railroad' ||
                          tower.usableInFrostpunk ||
                          tower.category === 'Frostpunk' ||
                          tower.baseStats.noHeal) && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {tower.terrainType === 'Railroad' && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-mono">
                                Requires Railroad
                              </span>
                            )}
                            {tower.usableInFrostpunk && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-300 text-[10px] font-mono">
                                Standard + Frostpunk
                              </span>
                            )}
                            {tower.baseStats.noHeal && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[10px] font-mono">
                                NO HEAL
                              </span>
                            )}
                            {!isEditingFrostDeck && tower.category === 'Frostpunk' && (
                              <span
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${
                                  canBringFrostpunkInStandard
                                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                    : 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                                }`}
                              >
                                {canBringFrostpunkInStandard
                                  ? 'Frostpunk Ch.1 Cleared'
                                  : 'Clear Frostpunk Ch.1'}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-amber-400 tabular-nums">
                          ${tower.placementCost} · Lim {tower.placementLimit}
                        </span>

                        {unlocked ? (
                          isFrostLockedInStandard(tower) ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveTab('events');
                              }}
                              className="px-2.5 py-1 rounded text-[11px] font-semibold bg-sky-500/15 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
                            >
                              <Lock className="w-3 h-3" />
                              Clear Frostpunk
                            </button>
                          ) : (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onEquipTower(activeSlotIndex, tower.id, deckRealm);
                                setInspectedTowerId(tower.id);
                              }}
                              className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                equippedIdx !== -1
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200'
                              }`}
                            >
                              {equippedIdx !== -1 ? `Slot ${equippedIdx + 1}` : 'Equip'}
                            </button>
                          )
                        ) : tower.unlockType === 'research' ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveTab('research');
                            }}
                            className="px-2.5 py-1 rounded text-[11px] font-semibold bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
                          >
                            <Atom className="w-3 h-3" />
                            Research ({progress.moResearch?.[tower.id] ?? 0}/3)
                          </button>
                        ) : tower.unlockType === 'secret' ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveTab('events');
                            }}
                            className="px-2.5 py-1 rounded text-[11px] font-semibold bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
                          >
                            <Lock className="w-3 h-3" />
                            Secret Unlock
                          </button>
                        ) : tower.requiredEventId ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveTab('events');
                            }}
                            className="px-2.5 py-1 rounded text-[11px] font-semibold bg-purple-500/15 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
                          >
                            <Lock className="w-3 h-3" />
                            Event Reward
                          </button>
                        ) : eventPurchaseLocked ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveTab('events');
                            }}
                            title={tower.unlockHint}
                            className="px-2.5 py-1 rounded text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-amber-300/90 border border-amber-500/40 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
                          >
                            <Lock className="w-3 h-3" />
                            Win Event First
                          </button>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onUnlockTower(tower);
                            }}
                            disabled={!canAffordUnlock(tower)}
                            className={`px-2.5 py-1 rounded text-xs font-semibold border transition-colors whitespace-nowrap ${
                              canAffordUnlock(tower)
                                ? tower.unlockCurrency === 'EventCoins'
                                  ? 'bg-purple-500/20 hover:bg-purple-500 hover:text-white text-purple-200 border-purple-400/50 cursor-pointer'
                                  : tower.unlockCurrency === 'Tokens'
                                    ? 'bg-cyan-500/20 hover:bg-cyan-500 hover:text-slate-950 text-cyan-200 border-cyan-400/50 cursor-pointer'
                                    : 'bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 text-amber-300 border-amber-500/40 cursor-pointer'
                                : 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed'
                            }`}
                          >
                            {tower.unlockCost} {formatCurrencyLabel(tower.unlockCurrency)}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {filteredTowers.length === 0 && (
                  <div className="col-span-full py-12 text-center text-sm text-slate-400 bg-[#0D1521]/90 rounded-lg border border-slate-800">
                    No towers match your current filter.
                  </div>
                )}
              </div>

              {/* Right 5 Cols: Detailed Inspector */}
              <aside className="lg:col-span-5 p-5 rounded-lg bg-[#0D1521]/94 border border-slate-800 space-y-5 sticky top-4">
                {activeTab === 'armory' && (
                  <div className="rounded-lg bg-[#070B12] border border-slate-800 overflow-hidden">
                    <TowerPortrait3D tower={inspectedTower} preview={portraitPreview} />
                    <div className="flex items-center gap-1 p-1 border-t border-slate-800">
                      {(['base', 'top', 'bottom'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPortraitPreview(mode)}
                          className={`flex-1 px-2 py-1.5 text-xs font-mono rounded cursor-pointer transition-colors ${
                            portraitPreview === mode
                              ? 'bg-amber-500 text-slate-950 font-semibold'
                              : 'text-slate-400 hover:text-slate-100'
                          }`}
                        >
                          {mode === 'base' ? '0-0' : mode === 'top' ? '5-2' : '2-5'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <TowerIcon tower={inspectedTower} size={48} className="shrink-0" />
                    <div>
                      <h3 className="font-display text-2xl font-bold text-slate-100">
                        {inspectedTower.name}
                      </h3>
                      <div className="text-xs text-slate-400">
                        {inspectedTower.category} · {inspectedTower.role} · {inspectedTower.terrainType} ·{' '}
                        {inspectedTower.isSinglePath ? 'Single Path (0–5)' : 'Dual Path (5-2 / 2-5)'}
                      </div>
                    </div>
                  </div>

                  {isTowerUnlocked(inspectedTower) ? (
                    isFrostLockedInStandard(inspectedTower) ? (
                      <button
                        onClick={() => setActiveTab('events')}
                        className="px-3.5 py-1.5 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/60 text-sky-200 text-xs font-semibold cursor-pointer shrink-0 flex items-center gap-1.5"
                      >
                        <Snowflake className="w-3.5 h-3.5" />
                        Clear Frostpunk Ch.1
                      </button>
                    ) : (
                      <button
                        onClick={() => onEquipTower(activeSlotIndex, inspectedTower.id, deckRealm)}
                        className="px-3.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer shrink-0 flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Equip Slot {activeSlotIndex + 1}
                      </button>
                    )
                  ) : inspectedTower.unlockType === 'research' ? (
                    <button
                      onClick={() => setActiveTab('research')}
                      className="px-3.5 py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-200 text-xs font-semibold cursor-pointer shrink-0 flex items-center gap-1.5"
                    >
                      <Atom className="w-3.5 h-3.5" />
                      Open Research Lab
                    </button>
                  ) : inspectedTower.unlockType === 'secret' ? (
                    <button
                      onClick={() => setActiveTab('events')}
                      className="px-3.5 py-1.5 rounded bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/60 text-rose-200 text-xs font-semibold cursor-pointer shrink-0 flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Secret Challenge
                    </button>
                  ) : inspectedTower.requiredEventId ? (
                    <button
                      onClick={() => setActiveTab('events')}
                      className="px-3.5 py-1.5 rounded bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/60 text-purple-200 text-xs font-semibold cursor-pointer shrink-0 flex items-center gap-1.5"
                    >
                      <Award className="w-3.5 h-3.5" />
                      Clear Event to Unlock
                    </button>
                  ) : isPurchaseEventLocked(inspectedTower) ? (
                    <button
                      onClick={() => setActiveTab('events')}
                      className="px-3.5 py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-200 text-xs font-semibold cursor-pointer shrink-0 flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Win Required Event
                    </button>
                  ) : (
                    <button
                      onClick={() => onUnlockTower(inspectedTower)}
                      disabled={!canAffordUnlock(inspectedTower)}
                      className={`px-3.5 py-1.5 rounded text-xs font-semibold shrink-0 flex items-center gap-1.5 ${
                        canAffordUnlock(inspectedTower)
                          ? inspectedTower.unlockCurrency === 'EventCoins'
                            ? 'bg-purple-500 hover:bg-purple-400 text-white cursor-pointer'
                            : 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      Unlock ({inspectedTower.unlockCost}{' '}
                      {formatCurrencyLabel(inspectedTower.unlockCurrency)})
                    </button>
                  )}
                </div>

                {(inspectedTower.terrainType === 'Railroad' ||
                  inspectedTower.usableInFrostpunk ||
                  inspectedTower.category === 'Frostpunk' ||
                  inspectedTower.requiredEventId ||
                  inspectedTower.requiredWinEventId ||
                  inspectedTower.baseStats.noHeal ||
                  inspectedTower.unlockHint) && (
                  <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                    {inspectedTower.terrainType === 'Railroad' && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300">
                        Requires Railroad Track Map
                      </span>
                    )}
                    {inspectedTower.usableInFrostpunk && (
                      <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-300">
                        Usable in Standard TDX &amp; Frostpunk
                      </span>
                    )}
                    {inspectedTower.baseStats.noHeal && (
                      <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        NO HEAL (Cannot Be Repaired)
                      </span>
                    )}
                    {!isEditingFrostDeck && inspectedTower.category === 'Frostpunk' && (
                      <span
                        className={`px-2 py-0.5 rounded border ${
                          canBringFrostpunkInStandard
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                        }`}
                      >
                        {canBringFrostpunkInStandard
                          ? 'Frostpunk Chapter 1 Cleared'
                          : 'Win Frostpunk Chapter 1 to deploy in Standard TDX'}
                      </span>
                    )}
                    {inspectedTower.unlockHint && (
                      <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/40 text-purple-200">
                        {inspectedTower.unlockHint}
                      </span>
                    )}
                  </div>
                )}

                <p className="text-sm text-slate-300 leading-relaxed">
                  {inspectedTower.description}
                </p>

                <div className="grid grid-cols-3 gap-2 p-3 rounded bg-[#0E1622] border border-slate-800 text-xs tabular-nums">
                  <div>
                    <div className="text-slate-400">Deploy Cost</div>
                    <div className="font-mono font-semibold text-amber-400">${inspectedTower.placementCost}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Base HP</div>
                    <div className="font-mono font-semibold text-emerald-400">{inspectedTower.baseStats.maxHp}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Limit</div>
                    <div className="font-mono font-semibold text-slate-200">{inspectedTower.placementLimit}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">
                      {inspectedTower.baseStats.canTowerAttack === false ? 'Attack Role' : 'Damage'}
                    </div>
                    <div className="font-mono font-semibold text-slate-100">
                      {inspectedTower.baseStats.canTowerAttack === false
                        ? inspectedTower.baseStats.spawnsUnit || inspectedTower.baseStats.spawnSlots?.length
                          ? 'Pure Spawner'
                          : inspectedTower.role
                        : `${inspectedTower.baseStats.damage} (${inspectedTower.baseStats.damageType})`}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Fire Rate</div>
                    <div className="font-mono font-semibold text-slate-100">
                      {inspectedTower.baseStats.canTowerAttack === false
                        ? 'Passive'
                        : `${inspectedTower.baseStats.fireRate}/s`}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Range</div>
                    <div className="font-mono font-semibold text-slate-100">
                      {inspectedTower.baseStats.mapWideRange || inspectedTower.baseStats.range >= 999
                        ? 'Map-Wide'
                        : inspectedTower.baseStats.range}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-1 p-1 bg-[#121C2A] border border-slate-800 rounded-md">
                    {(inspectedTower.isSinglePath ? ['top', 'ability'] : ['top', 'bottom', 'ability'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setInspectorTab(tab as 'top' | 'bottom' | 'ability')}
                        className={`flex-1 px-2 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                          inspectorTab === tab ? 'bg-slate-700 text-slate-100' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {tab === 'top'
                          ? inspectedTower.isSinglePath ? 'Upgrades' : 'Top Path'
                          : tab === 'bottom'
                          ? 'Bottom Path'
                          : 'Abilities'}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
                    {inspectorTab === 'top' &&
                      inspectedTower.topPath.map((tier) => (
                        <div key={tier.level} className="p-2.5 rounded bg-[#162030] border border-slate-800 flex items-start justify-between gap-3 text-xs">
                          <div>
                            <div className="font-semibold text-slate-100">{tier.level}. {tier.name}</div>
                            <div className="text-slate-400 mt-0.5">{tier.description}</div>
                          </div>
                          <span className="font-mono text-amber-400 shrink-0 tabular-nums">${tier.cost.toLocaleString()}</span>
                        </div>
                      ))}

                    {inspectorTab === 'bottom' &&
                      !inspectedTower.isSinglePath &&
                      inspectedTower.bottomPath.map((tier) => (
                        <div key={tier.level} className="p-2.5 rounded bg-[#162030] border border-slate-800 flex items-start justify-between gap-3 text-xs">
                          <div>
                            <div className="font-semibold text-slate-100">{tier.level}. {tier.name}</div>
                            <div className="text-slate-400 mt-0.5">{tier.description}</div>
                          </div>
                          <span className="font-mono text-sky-400 shrink-0 tabular-nums">${tier.cost.toLocaleString()}</span>
                        </div>
                      ))}

                    {inspectorTab === 'ability' && (() => {
                      const granted = [
                        ...inspectedTower.topPath.map((t) => ({ tier: `Top ${t.level}`, ability: t.grantsAbility })),
                        ...inspectedTower.bottomPath.map((t) => ({ tier: `Bottom ${t.level}`, ability: t.grantsAbility })),
                      ].filter((g) => g.ability);
                      const abilities = [
                        ...(inspectedTower.abilities ?? []).map((ability) => ({ tier: 'Base', ability })),
                        ...granted.map((g) => ({ tier: g.tier, ability: g.ability! })),
                      ];
                      if (abilities.length === 0) {
                        return <div className="text-xs text-slate-500 p-2.5">No abilities on this tower.</div>;
                      }
                      return abilities.map(({ tier, ability }) => (
                        <div key={`${tier}-${ability.id}`} className="p-2.5 rounded bg-[#162030] border border-slate-800 text-xs">
                          <div className="flex items-start justify-between gap-3">
                            <div className="font-semibold text-slate-100">{ability.name}</div>
                            <span className="text-[10px] font-mono uppercase text-slate-400 shrink-0">{tier}</span>
                          </div>
                          <div className="text-slate-400 mt-0.5">{ability.description}</div>
                          <div className="mt-1 font-mono text-[11px] text-slate-500">
                            Cooldown {ability.cooldown}s{ability.cashCost ? ` · $${ability.cashCost.toLocaleString()}` : ''}
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}

        {activeTab === 'research' && (
          <ResearchLab
            progress={progress}
            onResearchPhase={onResearchPhase}
            onInspectInArmory={(towerId) => {
              setDeckRealm('standard');
              setInspectedStdId(towerId);
              setActiveTab('armory');
            }}
            onEquipTower={(towerId) => {
              setDeckRealm('standard');
              onEquipTower(activeSlotIndex, towerId, 'standard');
              setInspectedStdId(towerId);
              setActiveTab('loadout');
            }}
            onOpenEvents={() => setActiveTab('events')}
          />
        )}

        {activeTab === 'audio' && (
          <div className="max-w-4xl mx-auto bg-[#0D1521]/94 border border-slate-800 rounded-lg p-6">
            <AudioPanel />
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Offline PWA & Install */}
            <div className="p-5 rounded-lg bg-[#0D1521]/94 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-slate-100">
                  Offline Mode &amp; Device Install
                </h2>
                <span
                  className={`text-xs font-mono px-2 py-0.5 rounded border ${
                    swReady
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {swReady ? 'SW Cached' : 'Browser Storage'}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                All 3D models, fonts, procedural OST tracks, custom uploaded music, and player progression run 100% offline with zero external CDN requests.
              </p>

              <div className="space-y-2.5 pt-2">
                {isInstalled ? (
                  <div className="p-3 rounded bg-emerald-950/50 border border-emerald-700/60 text-xs text-emerald-300">
                    Installed in standalone app mode for offline play.
                  </div>
                ) : isInstallable ? (
                  <button
                    onClick={() => void promptInstall()}
                    className="w-full py-2.5 px-4 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Install GDA Tactical for Offline Play
                  </button>
                ) : (
                  <div className="p-3 rounded bg-[#121C2A] border border-slate-800 text-xs text-slate-300 space-y-1">
                    <div className="font-semibold text-slate-100">
                      {isIOS ? 'iPhone / iPad Safari Install:' : 'Desktop / Android Install:'}
                    </div>
                    <p className="text-slate-400">
                      {isIOS
                        ? 'Tap Share in Safari, then choose "Add to Home Screen" to launch offline fullscreen.'
                        : 'Use your browser address-bar Install icon or menu ("Install App" / "Add to Home Screen") to run offline.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Export / Import Save JSON */}
              <div className="pt-3 border-t border-slate-800 space-y-2.5">
                <div className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
                  Local Save Backup (.json)
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={onExportSave}
                    className="px-3.5 py-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Save
                  </button>
                  <label className="px-3.5 py-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Import Save
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const ok = await onImportSave(f);
                          setSaveFeedback(ok ? 'Save file imported cleanly.' : 'Invalid save JSON file.');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                {saveFeedback && (
                  <div className="text-xs text-emerald-300">{saveFeedback}</div>
                )}
              </div>
            </div>

            {/* Graphics & Touch Controls */}
            <div className="p-5 rounded-lg bg-[#0D1521]/94 border border-slate-800 space-y-4">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-amber-400" />
                <h2 className="font-display text-xl font-bold text-slate-100">
                  Graphics &amp; Mobile Controls
                </h2>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300">3D Graphics Quality</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'high', label: 'High', desc: 'Full shadows & particles' },
                      { id: 'balanced', label: 'Balanced', desc: '1.5x DPR, smooth FPS' },
                      { id: 'mobile', label: 'Mobile Saver', desc: 'Battery-friendly 3D' },
                    ] as { id: GraphicsQuality; label: string; desc: string }[]
                  ).map((q) => (
                    <button
                      key={q.id}
                      onClick={() => onSetGraphicsQuality(q.id)}
                      className={`p-2.5 rounded border text-left transition-colors cursor-pointer ${
                        (progress.graphicsQuality ?? 'high') === q.id
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                          : 'bg-[#121C2A] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold">{q.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{q.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-200">
                    Mobile Tap-to-Preview Placement
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Tap terrain to preview tower hologram before confirming with Place / Cancel buttons.
                  </div>
                </div>
                <button
                  onClick={onToggleTouchConfirm}
                  className={`px-3 py-1.5 rounded text-xs font-semibold border cursor-pointer shrink-0 ${
                    progress.touchConfirmPlacement
                      ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  {progress.touchConfirmPlacement ? 'On' : 'Off'}
                </button>
              </div>

              <div className="p-3 rounded bg-[#121C2A] border border-slate-800 text-xs text-slate-400 space-y-1">
                <div className="font-semibold text-slate-200">PC &amp; Touch Camera Controls</div>
                <p>Desktop: WASD Pan · Q/E or Right-Drag Orbit · Wheel Zoom · Space Wave</p>
                <p>Mobile: 1-Finger Drag Pan · 2-Finger Pinch Zoom &amp; Twist Orbit · On-Screen Rotate Buttons</p>
              </div>
            </div>
          </div>
        )}
        </div>
      </main>

      {/* iOS Install Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-lg bg-[#121C2A] border border-slate-700 p-5 space-y-3 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-slate-100">
              Install on iPhone / iPad
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.<br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.<br />
              3. Launch GDA Tactical anytime offline.
            </p>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2 rounded bg-amber-500 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
