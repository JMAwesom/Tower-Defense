import React, { useMemo, useState } from 'react';
import {
  Search,
  Shield,
  Mountain,
  Lock,
  Check,
  Unlock,
  Play,
  ArrowRight,
  Layers,
  Flame,
  Snowflake,
  Download,
  Upload,
  Wifi,
  WifiOff,
  Smartphone,
  Sliders,
} from 'lucide-react';
import { FROSTPUNK_TOWER_LIST, TOWER_LIST, getTowerById } from '../data/towers';
import { TowerCategory, TowerDefinition, TowerRole } from '../data/towerSchema';
import { MAPS } from '../data/maps';
import { ENEMY_ARCHETYPES, GAME_MODES } from '../data/gamemodes';
import { FROSTPUNK_ENEMIES, FROSTPUNK_MAPS, FROSTPUNK_MODES } from '../data/frostpunkData';
import { GameModeId, GameRealm, GraphicsQuality, PlayerProgress } from '../types/game';
import { TowerIcon } from './TowerIcon';
import { MapPreview } from './MapPreview';
import { LobbyScene3D } from '../engine3d/LobbyScene3D';
import { AudioPanel } from './AudioPanel';
import { usePWAInstall } from '../hooks/usePWAInstall';

type LobbyTab = 'deploy' | 'loadout' | 'armory' | 'audio' | 'codex' | 'settings';

interface LobbyViewProps {
  realm: GameRealm;
  progress: PlayerProgress;
  selectedMapId: string;
  selectedModeId: GameModeId;
  onSwitchRealm: (realm: GameRealm) => void;
  onSelectMap: (id: string) => void;
  onSelectMode: (id: GameModeId) => void;
  onToggleSandbox: () => void;
  onSetGraphicsQuality: (q: GraphicsQuality) => void;
  onToggleTouchConfirm: () => void;
  onUnlockTower: (tower: TowerDefinition) => void;
  onEquipTower: (slotIndex: number, towerId: string) => void;
  onExportSave: () => void;
  onImportSave: (file: File) => Promise<boolean>;
  onStartMatch: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  realm,
  progress,
  selectedMapId,
  selectedModeId,
  onSwitchRealm,
  onSelectMap,
  onSelectMode,
  onToggleSandbox,
  onSetGraphicsQuality,
  onToggleTouchConfirm,
  onUnlockTower,
  onEquipTower,
  onExportSave,
  onImportSave,
  onStartMatch,
}) => {
  const isFrostpunk = realm === 'frostpunk';
  const [activeTab, setActiveTab] = useState<LobbyTab>('deploy');
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | TowerCategory>('All');
  const [roleFilter, setRoleFilter] = useState<'All' | TowerRole>('All');
  const [inspectedStdId, setInspectedStdId] = useState<string>('ranger');
  const [inspectedFrostId, setInspectedFrostId] = useState<string>('mountain_climber');
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const { isInstallable, isInstalled, isIOS, isOnline, swReady, promptInstall } = usePWAInstall();

  const realmTowers = isFrostpunk ? FROSTPUNK_TOWER_LIST : TOWER_LIST;
  const realmMaps = isFrostpunk ? FROSTPUNK_MAPS : MAPS;
  const realmModes = isFrostpunk ? FROSTPUNK_MODES : GAME_MODES;
  const activeLoadout = isFrostpunk ? progress.frostpunkLoadout : progress.loadout;
  const inspectedTowerId = isFrostpunk ? inspectedFrostId : inspectedStdId;
  const setInspectedTowerId = (id: string) => {
    if (isFrostpunk) setInspectedFrostId(id);
    else setInspectedStdId(id);
  };

  const isTowerUnlocked = (tower: TowerDefinition) =>
    progress.sandboxMode ||
    tower.unlockCost === 0 ||
    progress.unlockedTowerIds.includes(tower.id);

  const filteredTowers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return realmTowers.filter((t) => {
      if (!isFrostpunk && categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (roleFilter !== 'All' && t.role !== roleFilter) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [realmTowers, isFrostpunk, searchQuery, categoryFilter, roleFilter]);

  const inspectedTower = getTowerById(inspectedTowerId) ?? realmTowers[0];
  const selectedMap = realmMaps.find((m) => m.id === selectedMapId) ?? realmMaps[0];
  const selectedMode = realmModes.find((m) => m.id === selectedModeId) ?? realmModes[0];

  const categories: ('All' | TowerCategory)[] = isFrostpunk
    ? ['All', 'Frostpunk']
    : ['All', 'Gold', 'Crystal', 'Event', 'Custom'];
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

  return (
    <div className="relative min-h-screen text-slate-100 flex flex-col">
      {/* Live Interactive 3D Lobby Background */}
      <LobbyScene3D
        realm={realm}
        loadout={activeLoadout}
        armoryFocusTowerId={activeTab === 'armory' ? inspectedTower.id : null}
        graphicsQuality={progress.graphicsQuality ?? 'high'}
        onClickLoadoutSlot={(slotIdx) => {
          setActiveSlotIndex(slotIdx);
          const tid = activeLoadout[slotIdx];
          if (tid) setInspectedTowerId(tid);
          setActiveTab('loadout');
        }}
      />

      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#0D1521]/92 border-b border-slate-800/90 safe-pt safe-px px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 flex-wrap">
          <span className="font-display text-2xl font-bold tracking-tight text-slate-100 whitespace-nowrap">
            {isFrostpunk ? 'Frostpunk: Protect the Flames' : 'GDA Tactical'}
          </span>

          {/* Isolated Realm Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-md bg-[#0A1019] border border-slate-700/80">
            <button
              onClick={() => onSwitchRealm('standard')}
              className={`px-3 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                !isFrostpunk
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Standard TDX (GDA)
            </button>
            <button
              onClick={() => onSwitchRealm('frostpunk')}
              className={`px-3 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isFrostpunk
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              Frostpunk: Protect the Flames
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-4 sm:gap-5 text-sm font-medium overflow-x-auto">
          {(
            [
              { id: 'deploy', label: 'Deploy' },
              { id: 'loadout', label: 'Loadout' },
              { id: 'armory', label: 'Armory' },
              { id: 'audio', label: 'Soundtrack' },
              { id: 'codex', label: 'Codex' },
              { id: 'settings', label: 'Offline & Setup' },
            ] as { id: LobbyTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b-2 cursor-pointer ${
                activeTab === tab.id
                  ? isFrostpunk
                    ? 'text-sky-400 border-sky-400'
                    : 'text-amber-400 border-amber-400'
                  : 'text-slate-400 border-transparent hover:text-slate-100'
              }`}
            >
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
            className={`flex items-center gap-2 px-5 py-2 rounded-md font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isFrostpunk
                ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            <Play className="w-4 h-4 fill-current" />
            {isFrostpunk ? 'Light the Generator' : 'Start Match'}
          </button>
        </div>
      </header>

      {/* Command Bar */}
      <div className="relative z-20 bg-[#101927]/92 border-b border-slate-800/80 safe-px px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs sm:text-sm tabular-nums">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Gold</span>
            <span className="font-mono font-semibold text-amber-400">
              {progress.gold.toLocaleString()}
            </span>
          </div>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Crystals</span>
            <span className="font-mono font-semibold text-sky-400">
              {progress.crystals.toLocaleString()}
            </span>
          </div>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-2">
            <span className="text-slate-400">{isFrostpunk ? 'Frostpunk Roster' : 'Unlocked'}</span>
            <span className="font-mono font-semibold text-slate-200">
              {isFrostpunk
                ? `${FROSTPUNK_TOWER_LIST.length} / ${FROSTPUNK_TOWER_LIST.length}`
                : `${progress.sandboxMode ? TOWER_LIST.length : progress.unlockedTowerIds.filter((id) => getTowerById(id)?.category !== 'Frostpunk').length} / ${TOWER_LIST.length}`}
            </span>
          </div>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Victories</span>
            <span className="font-mono font-semibold text-emerald-400">
              {progress.victories}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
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

          {!isFrostpunk && (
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

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-[1400px] w-full mx-auto safe-px safe-pb px-4 lg:px-6 py-6">
        {activeTab === 'deploy' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 7 Cols: Map Selector */}
            <section className="lg:col-span-7 space-y-4">
              <div className="flex items-baseline justify-between bg-[#0D1521]/85 px-4 py-2.5 rounded-lg border border-slate-800/80">
                <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">
                  {isFrostpunk ? 'Frozen Crater Expeditions' : 'Select Theater of Operations'}
                </h2>
                <span className="text-xs text-slate-400">
                  {realmMaps.length} {isFrostpunk ? 'Snow Arenas' : 'Tactical Arenas'} · Click 3D pads below to edit Loadout
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {realmMaps.map((map) => {
                  const active = map.id === selectedMapId;
                  return (
                    <button
                      key={map.id}
                      onClick={() => onSelectMap(map.id)}
                      className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? isFrostpunk
                            ? 'bg-[#132234]/95 border-sky-400'
                            : 'bg-[#172334]/95 border-amber-500/80'
                          : 'bg-[#101927]/90 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <MapPreview map={map} className="mb-3" />
                      <div className="flex items-baseline justify-between gap-2 mb-1">
                        <h3 className="font-display text-xl font-bold text-slate-100">
                          {map.name}
                        </h3>
                        <span
                          className={`text-xs font-mono shrink-0 ${
                            isFrostpunk ? 'text-sky-400' : 'text-amber-400'
                          }`}
                        >
                          {map.difficultyLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                        {map.description}
                      </p>
                      <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                        <span>{map.paths.length} {map.paths.length > 1 ? 'Lanes' : 'Lane'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{map.zones.filter((z) => z.type === 'Naval').length} Naval</span>
                        <span aria-hidden="true">·</span>
                        <span>{map.zones.filter((z) => z.type === 'Cliff').length} Cliffs</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Right 5 Cols: Mode & Loadout Summary */}
            <section className="lg:col-span-5 space-y-6">
              <div className="space-y-3 bg-[#0D1521]/88 p-4 rounded-lg border border-slate-800">
                <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">
                  {isFrostpunk ? 'Frost Expedition Mode' : 'Operation Difficulty'}
                </h2>
                <div className="grid grid-cols-1 gap-2.5">
                  {realmModes.map((mode) => {
                    const active = mode.id === selectedModeId;
                    return (
                      <button
                        key={mode.id}
                        onClick={() => onSelectMode(mode.id)}
                        className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? isFrostpunk
                              ? 'bg-[#16273B] border-sky-400'
                              : 'bg-[#172334] border-amber-500/80'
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

              {/* Active 6-Slot Deck Preview */}
              <div className="p-4 rounded-lg bg-[#0D1521]/92 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-slate-100">
                    {isFrostpunk ? 'Frostpunk 6-Tower Deck' : 'Active 6-Tower Loadout'}
                  </h3>
                  <button
                    onClick={() => setActiveTab('loadout')}
                    className={`text-xs font-medium flex items-center gap-1 cursor-pointer ${
                      isFrostpunk ? 'text-sky-400 hover:text-sky-300' : 'text-amber-400 hover:text-amber-300'
                    }`}
                  >
                    Edit Loadout <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {activeLoadout.map((tid, idx) => {
                    const t = getTowerById(tid);
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setActiveSlotIndex(idx);
                          if (t) setInspectedTowerId(t.id);
                          setActiveTab('loadout');
                        }}
                        className="p-2.5 rounded bg-[#162030] border border-slate-700/70 hover:border-amber-500/60 flex flex-col items-center text-center gap-1.5 transition-colors cursor-pointer"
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
                          <span className="text-xs text-slate-500 py-4">Empty</span>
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
                    className={`px-5 py-2.5 rounded-md font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isFrostpunk
                        ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {isFrostpunk ? 'Ignite Expedition' : 'Deploy Now'}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {(activeTab === 'loadout' || activeTab === 'armory') && (
          <div className="space-y-6">
            {/* Loadout Dock */}
            {activeTab === 'loadout' && (
              <section className="p-4 rounded-lg bg-[#0D1521]/92 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-100">
                      {isFrostpunk ? 'Frostpunk 6-Slot Expedition Deck' : '6-Slot Tactical Deck'}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Select a slot below, then click any unlocked {isFrostpunk ? 'Frostpunk' : 'GDA'} tower to equip it.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-amber-400">
                    Editing Slot #{activeSlotIndex + 1}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {activeLoadout.map((tid, idx) => {
                    const t = getTowerById(tid);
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
                          <div className="text-xs text-slate-500 py-2">Unassigned</div>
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
                {!isFrostpunk && (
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

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isFrostpunk ? 'Search 8 Frostpunk towers...' : 'Search all 68 towers...'}
                  className="w-full pl-9 pr-3 py-2 rounded-md bg-[#121C2A] border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Split View: Roster + Inspector */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[650px] overflow-y-auto pr-1">
                {filteredTowers.map((tower) => {
                  const unlocked = isTowerUnlocked(tower);
                  const equippedIdx = activeLoadout.indexOf(tower.id);
                  const isInspected = inspectedTower.id === tower.id;

                  return (
                    <div
                      key={tower.id}
                      onClick={() => setInspectedTowerId(tower.id)}
                      className={`p-3.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                        isInspected
                          ? isFrostpunk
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
                      </div>

                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-amber-400 tabular-nums">
                          ${tower.placementCost} · Lim {tower.placementLimit}
                        </span>

                        {unlocked ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onEquipTower(activeSlotIndex, tower.id);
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
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onUnlockTower(tower);
                            }}
                            className="px-2.5 py-1 rounded text-xs font-semibold bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 text-amber-300 border border-amber-500/40 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {tower.unlockCost} {tower.unlockCurrency}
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
              <aside className="lg:col-span-5 p-5 rounded-lg bg-[#0D1521]/94 border border-slate-800 space-y-5 sticky top-20">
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
                    <button
                      onClick={() => onEquipTower(activeSlotIndex, inspectedTower.id)}
                      className="px-3.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer shrink-0 flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Equip Slot {activeSlotIndex + 1}
                    </button>
                  ) : (
                    <button
                      onClick={() => onUnlockTower(inspectedTower)}
                      className="px-3.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold cursor-pointer shrink-0 flex items-center gap-1.5"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      Unlock ({inspectedTower.unlockCost} {inspectedTower.unlockCurrency})
                    </button>
                  )}
                </div>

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
                    <div className="text-slate-400">Damage</div>
                    <div className="font-mono font-semibold text-slate-100">
                      {inspectedTower.baseStats.damage} ({inspectedTower.baseStats.damageType})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Fire Rate</div>
                    <div className="font-mono font-semibold text-slate-100">{inspectedTower.baseStats.fireRate}/s</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Range</div>
                    <div className="font-mono font-semibold text-slate-100">{inspectedTower.baseStats.range}</div>
                  </div>
                </div>

                <div className="space-y-4 max-h-[360px] overflow-y-auto pr-1">
                  <div>
                    <h4 className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-2">
                      {inspectedTower.isSinglePath ? 'Upgrade Path (Levels 1–5)' : 'Top Path (Levels 1–5)'}
                    </h4>
                    <div className="space-y-1.5">
                      {inspectedTower.topPath.map((tier) => (
                        <div
                          key={tier.level}
                          className="p-2.5 rounded bg-[#162030] border border-slate-800 flex items-start justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-100">
                              {tier.level}. {tier.name}
                            </div>
                            <div className="text-slate-400 mt-0.5">{tier.description}</div>
                          </div>
                          <span className="font-mono text-amber-400 shrink-0 tabular-nums">
                            ${tier.cost.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {!inspectedTower.isSinglePath && inspectedTower.bottomPath.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-sky-400 uppercase tracking-wider mb-2">
                        Bottom Path (Levels 1–5)
                      </h4>
                      <div className="space-y-1.5">
                        {inspectedTower.bottomPath.map((tier) => (
                          <div
                            key={tier.level}
                            className="p-2.5 rounded bg-[#162030] border border-slate-800 flex items-start justify-between gap-3 text-xs"
                          >
                            <div>
                              <div className="font-semibold text-slate-100">
                                {tier.level}. {tier.name}
                              </div>
                              <div className="text-slate-400 mt-0.5">{tier.description}</div>
                            </div>
                            <span className="font-mono text-sky-400 shrink-0 tabular-nums">
                              ${tier.cost.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </div>
        )}

        {activeTab === 'audio' && (
          <div className="max-w-4xl mx-auto bg-[#0D1521]/94 border border-slate-800 rounded-lg p-6">
            <AudioPanel />
          </div>
        )}

        {activeTab === 'codex' && (
          <div className="space-y-8 bg-[#0D1521]/92 border border-slate-800 rounded-lg p-6">
            {isFrostpunk ? (
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-[#121C2A] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-amber-400 font-display text-lg font-bold">
                    <Flame className="w-5 h-5" /> Generator & Overdrive Risk
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Protect the Coal Generator from being extinguished. Overdrive ($500) melts all Frost Chill and triples Warmth for 16s, but carries a 25% explosion risk damaging the Generator and triggering 30s Low Morale (-25% fire rate).
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#121C2A] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-sky-400 font-display text-lg font-bold">
                    <Snowflake className="w-5 h-5" /> Storm Waves & Warmth Zones
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Every 5th wave drops temperatures to -90°C. Towers outside Warmth Zones from the Generator, Workers&apos; Camp, Dreadnought, Scout Balloon, or Steam Hub chill (-30% fire rate) and freeze completely at 100%.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#121C2A] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-400 font-display text-lg font-bold">
                    <Lock className="w-5 h-5" /> Captain & Automaton Factory
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Captain&apos;s Hold the Line! aura stops spawner units inside weapon range to fire at full DPS. Assigning a Chief Engineer boosts Automaton assembly 4x for 20s before locking the factory (unsellable) for 2 minutes.
                  </p>
                </div>
              </section>
            ) : (
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-[#121C2A] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-amber-400 font-display text-lg font-bold">
                    <Layers className="w-5 h-5" /> Dual-Path Cap (5-2 / 2-5)
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Upgrading either Top or Bottom path to Tier 3 locks the opposite path at Tier 2. Event single-path towers upgrade 0–5 along one specialized line.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#121C2A] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-rose-400 font-display text-lg font-bold">
                    <Shield className="w-5 h-5" /> Tower HP & Boss Combat
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Enemies and Bosses fire back with AoE, stun, and burn attacks. Protect DPS towers using Shield Tower, Medic, Combat Medic, Hotdog Stand, or Scarecrow bait.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#121C2A] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-2 text-sky-400 font-display text-lg font-bold">
                    <Mountain className="w-5 h-5" /> Terrain & Hangar Airfield
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Naval vessels require Water; Cliff placements grant +15% Range; Air units hover anywhere. The Hangar converts mid/late Cash into Circle Patrol Jets, EMP/Corrosion strikes, VTOL gunships, and Dropship Ironclad airlifts.
                  </p>
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h2 className="font-display text-2xl font-bold text-slate-100">
                {isFrostpunk ? 'Frost & Storm Hostiles' : 'Hostile Threats & Boss Intel'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.values(isFrostpunk ? FROSTPUNK_ENEMIES : ENEMY_ARCHETYPES).map((e) => (
                  <div
                    key={e.id}
                    className="p-4 rounded-lg bg-[#121C2A] border border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border border-slate-900"
                          style={{ backgroundColor: e.color }}
                        />
                        <h3 className="font-display text-lg font-bold text-slate-100">
                          {e.name}
                        </h3>
                      </div>
                      <span className="font-mono text-xs text-rose-400 tabular-nums">
                        {e.hp.toLocaleString()} HP
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{e.description}</p>
                    <div className="pt-2 border-t border-slate-800/70 flex flex-wrap items-center gap-2 text-[11px] text-slate-300 tabular-nums">
                      <span>Speed {e.speed}</span>
                      <span aria-hidden="true">·</span>
                      <span>Reward ${e.cashReward}</span>
                      {e.traits.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300">{e.traits.join(', ')}</span>
                        </>
                      )}
                      {e.attackType !== 'none' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-rose-300">Attacks Towers ({e.attackDamage} DMG)</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Offline PWA & Install */}
            <div className="p-5 rounded-lg bg-[#0D1521]/94 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-slate-100">
                  Offline Mode & Device Install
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
                  Graphics & Mobile Controls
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
                <div className="font-semibold text-slate-200">PC & Touch Camera Controls</div>
                <p>Desktop: WASD Pan · Q/E or Right-Drag Orbit · Wheel Zoom · Space Wave</p>
                <p>Mobile: 1-Finger Drag Pan · 2-Finger Pinch Zoom & Twist Orbit · On-Screen Rotate Buttons</p>
              </div>
            </div>
          </div>
        )}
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
