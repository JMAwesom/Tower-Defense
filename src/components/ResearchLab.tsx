import React from 'react';
import {
  Atom,
  Check,
  Lock,
  Sparkles,
  TrainFront,
  AlertTriangle,
  Crosshair,
  Anchor,
  FlaskConical,
  Rocket,
  ArrowUpCircle,
  Cpu,
  Shield,
  Moon,
} from 'lucide-react';
import { MAGNUM_OPUS_TOWERS, EVOLVED_TOWERS, getTowerById } from '../data/towers';
import {
  DATA_CORE_TIERS,
  EVOLVED_BASE_TOWER_MAP,
  LAB_COMPLEX_UPGRADES,
  MOON_BASE_TIERS,
  PASSIVE_RP_BATCH_TIERS,
  PASSIVE_RP_BATCH_WINS,
  canResearchMagnumOpus,
  canUseSandbox,
  getEffectiveEvolvedRPCost,
  getMagnumOpusPhaseCosts,
  getPassiveBatchReward,
} from '../profiles/progression';
import { PlayerProgress } from '../types/game';
import { TowerIcon } from './TowerIcon';
import { TowerPortrait3D } from './TowerPortrait3D';
import { LabFacility3D } from './LabFacility3D';

interface ResearchLabProps {
  progress: PlayerProgress;
  onResearchPhase: (towerId: string) => void;
  onUpgradeLab: () => void;
  onUpgradeDataCore: () => void;
  onUpgradePassiveLab: () => void;
  onUpgradeMoonBase: () => void;
  onUnlockEvolvedTower: (towerId: string) => void;
  onInspectInArmory: (towerId: string) => void;
  onEquipTower: (towerId: string) => void;
  onOpenEvents: () => void;
}

const LAB_TIERS = [
  {
    level: 0,
    title: 'Tier 0 · Field Survey Outpost',
    subtitle: 'Baseline survey trailer. Upgrade to Tier 1 Field Research Lab to begin Evolved R&D.',
  },
  {
    level: 1,
    title: 'Tier 1 · Field Research Lab',
    subtitle: 'Unlocks Evolved Ranger prototypes and Data-Core integration.',
  },
  {
    level: 2,
    title: 'Tier 2 · Cybernetics Wing',
    subtitle: 'Unlocks Evolved Cryo, Sniper & Evolved Farm prototypes.',
  },
  {
    level: 3,
    title: 'Tier 3 · Orbital Uplink Array',
    subtitle: 'Unlocks Missile, Medic, Juggernaut, Railgunner, Artillery & Armored Factory.',
  },
  {
    level: 4,
    title: 'Tier 4 · GDA Horizon Space Station',
    subtitle: 'Apex Zero-G R&D Station. Unlocks Evolved Heli, Evolved Hangar & Evolved Apache!',
  },
] as const;

const PHASE_LABELS = [
  'Phase 1 · Wireframe Blueprint',
  'Phase 2 · Chassis & Core Assembly',
  'Phase 3 · Combat Systems & Unlock',
] as const;

export const ResearchLab: React.FC<ResearchLabProps> = ({
  progress,
  onResearchPhase,
  onUpgradeLab,
  onUpgradeDataCore,
  onUpgradePassiveLab,
  onUpgradeMoonBase,
  onUnlockEvolvedTower,
  onInspectInArmory,
  onEquipTower,
  onOpenEvents,
}) => {
  const coreResearchTowers = MAGNUM_OPUS_TOWERS.filter((t) => t.unlockType === 'research');
  const polarExpress = getTowerById('polar_express');
  const flyingDutchman = getTowerById('flying_dutchman');
  const theTitan = getTowerById('the_titan');

  const isSandbox = canUseSandbox(progress.level) && Boolean(progress.sandboxMode);
  const moCores = progress.moCores ?? 0;
  const rp = progress.researchPoints ?? 0;
  const labLevel = Math.max(0, Math.min(4, progress.labLevel ?? 0));
  const dataCoreLevel = Math.max(0, Math.min(3, progress.dataCoreLevel ?? 0));
  const passiveLv = Math.max(1, Math.min(5, progress.passiveLabUpgradeLevel ?? 1));
  const matchesTowardRP = Math.max(0, Math.min(PASSIVE_RP_BATCH_WINS - 1, progress.matchesWonTowardRP ?? 0));
  const moonUnlocked = Boolean(progress.moonBaseUnlocked);
  const moonLevel = Math.max(0, Math.min(2, progress.moonBaseLevel ?? (moonUnlocked ? 1 : 0)));
  const moUnlocked = Boolean(progress.moResearchBaseUnlocked || moonLevel >= 2);
  const canDoMagnumOpus = isSandbox || canResearchMagnumOpus(progress);

  const labTier = LAB_TIERS[labLevel];
  const nextLabUpgrade = LAB_COMPLEX_UPGRADES.find((u) => u.targetLevel === labLevel + 1);
  const canUpgradeLab =
    Boolean(nextLabUpgrade) &&
    progress.gold >= (nextLabUpgrade?.goldCost ?? 0) &&
    progress.crystals >= (nextLabUpgrade?.crystalCost ?? 0);

  const nextDataCore = DATA_CORE_TIERS.find((t) => t.level === dataCoreLevel + 1);
  const canUpgradeDataCore =
    Boolean(nextDataCore) &&
    progress.gold >= (nextDataCore?.goldCost ?? 0) &&
    progress.crystals >= (nextDataCore?.crystalCost ?? 0);

  const nextPassiveTier = PASSIVE_RP_BATCH_TIERS.find((t) => t.level === passiveLv + 1);
  const canUpgradePassive =
    Boolean(nextPassiveTier) &&
    (!nextPassiveTier?.requiresMoonBase || moonUnlocked) &&
    progress.gold >= (nextPassiveTier?.goldCost ?? 0) &&
    progress.crystals >= (nextPassiveTier?.crystalCost ?? 0);

  const nextMoonTier = MOON_BASE_TIERS.find((t) => t.level === moonLevel + 1);
  const canUpgradeMoon =
    moonUnlocked &&
    Boolean(nextMoonTier) &&
    progress.gold >= (nextMoonTier?.goldCost ?? 0) &&
    progress.crystals >= (nextMoonTier?.crystalCost ?? 0);

  const passiveBatchPayout = getPassiveBatchReward(passiveLv);

  return (
    <div className="space-y-6">
      {/* Evolved Research Facility & Lab Upgrade Section */}
      <section className="rounded-xl bg-[#0D1521]/95 border border-sky-500/40 p-5 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-5 rounded-lg bg-[#070B12] border border-slate-800 overflow-hidden relative">
          <LabFacility3D
            labLevel={labLevel}
            moonBaseLevel={moonLevel}
            dataCoreLevel={dataCoreLevel}
            passiveUpgradeLevel={passiveLv}
            height={230}
          />
          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded bg-slate-950/90 border border-sky-500/50 text-[11px] font-mono font-bold text-sky-300">
            LAB LEVEL {labLevel} / 4
          </div>
          {moonLevel >= 1 && (
            <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400/60 text-[10px] font-mono font-bold text-amber-200 flex items-center gap-1">
              <Moon className="w-3 h-3" />
              MOON BASE LV.{moonLevel}
            </div>
          )}
          {labLevel >= 4 && moonLevel < 1 && (
            <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-purple-950/90 border border-purple-400/60 text-[10px] font-mono font-bold text-purple-200 flex items-center gap-1">
              <Rocket className="w-3 h-3" />
              ORBITAL STATION
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-sky-400">
                <FlaskConical className="w-4 h-4" />
                GDA Evolutionary Division · RP &amp; Orbital Lab
              </div>
              <h2 className="font-display text-2xl font-bold text-slate-100 mt-0.5">
                {labTier.title}
              </h2>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                {labTier.subtitle} Earn <strong className="text-cyan-300">Research Points (RP)</strong> from
                <strong className="text-sky-300"> Events</strong> (<strong>2× RP</strong> when deploying an Evolved tower&apos;s base tower!) and every{' '}
                <strong className="text-emerald-300">5 Standard Wins</strong>.
              </p>
            </div>

            <div className="px-4 py-2 rounded-lg bg-[#141E2D] border border-cyan-500/50 text-right shrink-0">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Research Points
              </div>
              <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                {rp.toLocaleString()} RP
              </div>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {LAB_TIERS.map((tier) => {
              const reached = labLevel >= tier.level;
              return (
                <div
                  key={tier.level}
                  className={`px-2 py-1.5 rounded border text-center font-mono text-[10px] ${
                    reached
                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-200 font-bold'
                      : 'bg-[#09101A] border-slate-800 text-slate-500'
                  }`}
                >
                  <div>T{tier.level}</div>
                  <div className="truncate">{tier.level === 4 ? 'Station' : `Lv.${tier.level}`}</div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {nextLabUpgrade ? (
              <button
                onClick={onUpgradeLab}
                disabled={!canUpgradeLab}
                className={`px-4 py-2 rounded-md text-xs font-bold flex items-center gap-2 transition-colors ${
                  canUpgradeLab
                    ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <ArrowUpCircle className="w-4 h-4" />
                Upgrade to {nextLabUpgrade.name} ({nextLabUpgrade.goldCost.toLocaleString()}G
                {nextLabUpgrade.crystalCost > 0 ? ` + ${nextLabUpgrade.crystalCost.toLocaleString()}C` : ''})
              </button>
            ) : (
              <span className="px-3.5 py-2 rounded-md bg-emerald-500/20 border border-emerald-500/60 text-emerald-300 text-xs font-bold flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                Space Station Complete · All 4 Lab Tiers Unlocked
              </span>
            )}
            <button
              onClick={onOpenEvents}
              className="px-3.5 py-2 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-semibold cursor-pointer"
            >
              Play Events (+RP / 2× Base Bonus)
            </button>
          </div>
        </div>
      </section>

      {/* Lab Upgrades: Data-Core Reactor, Passive 5-Win Array & 3D Moon Base */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Data-Core Reactor Lv.0-3 */}
        <article className="rounded-xl bg-[#0D1521]/95 border border-slate-800 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-cyan-400 font-bold flex items-center gap-1.5">
                <Cpu className="w-4 h-4" />
                DATA-CORE REACTOR
              </span>
              <span className="text-slate-300 font-bold">Lv.{dataCoreLevel} / 3</span>
            </div>
            <p className="text-xs text-slate-300">
              Cuts Evolved RP research costs by <strong className="text-cyan-300">{dataCoreLevel * 10}%</strong> (up to -30%, stacking with Moon Base&apos;s -40%).
            </p>
          </div>
          {nextDataCore ? (
            <button
              onClick={onUpgradeDataCore}
              disabled={!canUpgradeDataCore}
              className={`w-full py-2 px-3 rounded text-xs font-bold transition-colors ${
                canUpgradeDataCore
                  ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              Upgrade Lv.{nextDataCore.level} ({nextDataCore.goldCost.toLocaleString()}G +{' '}
              {nextDataCore.crystalCost.toLocaleString()}C)
            </button>
          ) : (
            <div className="py-2 px-3 rounded bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-300 text-center">
              Data-Core Maxed (-30% RP Cost)
            </div>
          )}
        </article>

        {/* Passive 5-Win Defense Array Lv.1-5 */}
        <article className="rounded-xl bg-[#0D1521]/95 border border-slate-800 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                <Shield className="w-4 h-4" />
                5-WIN RP ARRAY
              </span>
              <span className="text-slate-300 font-bold">Lv.{passiveLv} / 5</span>
            </div>
            <p className="text-xs text-slate-300">
              Pays <strong className="text-emerald-300">+{passiveBatchPayout.toLocaleString()} RP</strong> every 5 wins (0 passive per-wave RP). Progress:{' '}
              <strong className="font-mono text-amber-300">
                {matchesTowardRP} / {PASSIVE_RP_BATCH_WINS} Wins
              </strong>
            </p>
            <div className="h-1.5 bg-slate-900 rounded overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${(matchesTowardRP / PASSIVE_RP_BATCH_WINS) * 100}%` }}
              />
            </div>
          </div>
          {nextPassiveTier ? (
            <button
              onClick={onUpgradePassiveLab}
              disabled={!canUpgradePassive}
              className={`w-full py-2 px-3 rounded text-xs font-bold transition-colors ${
                canUpgradePassive
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {nextPassiveTier.requiresMoonBase && !moonUnlocked
                ? 'Requires Moon Base Event Clear'
                : `Upgrade ${nextPassiveTier.name} (+${nextPassiveTier.rpPerBatch} RP) · ${nextPassiveTier.goldCost.toLocaleString()}G + ${nextPassiveTier.crystalCost.toLocaleString()}C`}
            </button>
          ) : (
            <div className="py-2 px-3 rounded bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-300 text-center">
              Quantum Array Maxed (+2,200 RP / 5 Wins)
            </div>
          )}
        </article>

        {/* 3D Moon Base Lv.0-2 */}
        <article className="rounded-xl bg-[#0D1521]/95 border border-amber-500/35 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-amber-300 font-bold flex items-center gap-1.5">
                <Moon className="w-4 h-4" />
                3D MOON BASE
              </span>
              <span className="text-slate-300 font-bold">
                {moonUnlocked ? `Lv.${moonLevel} / 2` : 'LOCKED'}
              </span>
            </div>
            <p className="text-xs text-slate-300">
              {moonUnlocked
                ? moonLevel >= 2
                  ? 'Magnum Opus Research Bay operational! -40% Evolved RP cost & MO Core drops unlocked.'
                  : 'Lunar Outpost online (-40% Evolved RP). Upgrade to Lv.2 to activate Magnum Opus Bay & MO Core drops!'
                : 'Clear Orbit of Perfection (Space Station Event, Lv.25+) to establish the 3D Moon Base & unlock Omega Hangar.'}
            </p>
          </div>
          {!moonUnlocked ? (
            <button
              onClick={onOpenEvents}
              className="w-full py-2 px-3 rounded bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-bold cursor-pointer"
            >
              Open Events (Space Station)
            </button>
          ) : nextMoonTier ? (
            <button
              onClick={onUpgradeMoonBase}
              disabled={!canUpgradeMoon}
              className={`w-full py-2 px-3 rounded text-xs font-bold transition-colors ${
                canUpgradeMoon
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              Build {nextMoonTier.name} ({nextMoonTier.goldCost.toLocaleString()}G +{' '}
              {nextMoonTier.crystalCost.toLocaleString()}C)
            </button>
          ) : (
            <div className="py-2 px-3 rounded bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-300 text-center">
              Moon Base Lv.2 MO Bay Active
            </div>
          )}
        </article>
      </section>

      {/* Evolved Towers Research Grid */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl font-bold text-slate-100 flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-sky-400" />
            Evolved Towers ({EVOLVED_TOWERS.length} · Lab Tier 1–4 + RP)
          </h3>
          <span className="text-xs font-mono text-slate-400">
            Lab Tier {labLevel} · {rp.toLocaleString()} RP Available
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {EVOLVED_TOWERS.map((tower) => {
            const reqTier = tower.researchTierRequired ?? 1;
            const unlocked = isSandbox || progress.unlockedTowerIds.includes(tower.id);
            const tierMet = isSandbox || labLevel >= reqTier;
            const effectiveCost = getEffectiveEvolvedRPCost(tower.unlockCost, progress);
            const hasDiscount = effectiveCost < tower.unlockCost;
            const canUnlock = !unlocked && tierMet && rp >= effectiveCost;
            const isEquipped = progress.loadout.includes(tower.id);
            const baseTowerId = EVOLVED_BASE_TOWER_MAP[tower.id];
            const baseTowerName = baseTowerId ? getTowerById(baseTowerId)?.name : null;

            return (
              <article
                key={tower.id}
                className={`rounded-xl bg-[#0D1521]/95 border p-3.5 flex flex-col justify-between gap-3 ${
                  unlocked ? 'border-emerald-500/60' : tierMet ? 'border-sky-500/40' : 'border-slate-800'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="relative rounded-lg bg-[#070B12] border border-slate-800 overflow-hidden">
                    <TowerPortrait3D tower={tower} preview={unlocked ? 'top' : 'base'} height={140} />
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700 text-[10px] font-mono text-sky-300">
                      Lab Tier {reqTier}
                    </div>
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700 text-[10px] font-mono text-amber-300">
                      ${tower.placementCost.toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <TowerIcon tower={tower} size={32} className="shrink-0" />
                    <div className="min-w-0">
                      <h4 className="font-display text-base font-bold text-slate-100 truncate">
                        {tower.name}
                      </h4>
                      <div className="text-[10px] font-mono text-slate-400">
                        {tower.role} · {tower.terrainType} · Lim {tower.placementLimit}
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                    {tower.description}
                  </p>
                  {baseTowerName && (
                    <div className="text-[10px] font-mono text-cyan-300/90">
                      2× Event RP when deploying {baseTowerName}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
                  <button
                    onClick={() => onInspectInArmory(tower.id)}
                    className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                  >
                    Inspect
                  </button>
                  {unlocked ? (
                    <button
                      onClick={() => onEquipTower(tower.id)}
                      className={`flex-1 py-1.5 px-2.5 rounded text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        isEquipped
                          ? 'bg-emerald-500/20 border border-emerald-500/60 text-emerald-300'
                          : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {isEquipped ? 'Equipped' : 'Equip'}
                    </button>
                  ) : !tierMet ? (
                    <span className="flex-1 py-1.5 px-2 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-500 text-center">
                      Needs Lab Tier {reqTier}
                    </span>
                  ) : (
                    <button
                      onClick={() => onUnlockEvolvedTower(tower.id)}
                      disabled={!canUnlock}
                      className={`flex-1 py-1.5 px-2.5 rounded text-[11px] font-bold flex items-center justify-center gap-1 ${
                        canUnlock
                          ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Lock className="w-3 h-3" />
                      {hasDiscount ? `${effectiveCost} RP (was ${tower.unlockCost})` : `Unlock (${effectiveCost} RP)`}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Magnum Opus Research Lab Banner & Gate Check */}
      <section className="rounded-lg bg-[#0D1521]/95 border border-amber-500/40 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xl">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
            <Atom className="w-4 h-4" />
            GDA Black-Site R&amp;D Division · Blueprint Fabrication
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-100">
            Magnum Opus Research Lab
          </h2>
          <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
            Assemble apex super-weapons across 3 progressive Blueprint Phases (28–40 MO Cores each). Requires both rescuing the{' '}
            <strong className="text-amber-300">Chief Researcher (Gauntlet Mode Clear)</strong> and upgrading the{' '}
            <strong className="text-cyan-300">Moon Base to Lv.2 MO Bay</strong>.
          </p>
          <div className="flex flex-wrap gap-2 text-[11px] font-mono">
            <span
              className={`px-2.5 py-1 rounded border ${
                progress.chiefResearcherRescued
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
              }`}
            >
              {progress.chiefResearcherRescued
                ? '✓ Chief Researcher Rescued (Gauntlet)'
                : '✗ Chief Researcher: Clear Gauntlet Mode'}
            </span>
            <span
              className={`px-2.5 py-1 rounded border ${
                moUnlocked
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
              }`}
            >
              {moUnlocked
                ? '✓ Moon Base Lv.2 Magnum Opus Bay Online'
                : '✗ Moon Base Lv.2 Bay: Clear Space Station Event & Upgrade'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-lg bg-[#141E2D] border border-amber-500/50 text-right">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              Available MO Cores
            </div>
            <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
              {moCores.toLocaleString()}
            </div>
          </div>
        </div>
      </section>

      {/* MO Core Drop Sources Reference */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-[#0D1521]/90 border border-slate-800">
          <div className="font-mono text-amber-400 font-bold">+5 MO Cores</div>
          <div className="text-slate-300 mt-0.5">Nightmare W30 (with MO Bay Lv.2)</div>
        </div>
        <div className="p-3 rounded-lg bg-[#0D1521]/90 border border-slate-800">
          <div className="font-mono text-amber-400 font-bold">+2 MO Cores / 5 Waves</div>
          <div className="text-slate-300 mt-0.5">Endless W25+ (with MO Bay Lv.2)</div>
        </div>
        <div className="p-3 rounded-lg bg-[#0D1521]/90 border border-slate-800">
          <div className="font-mono text-sky-400 font-bold">+3–10 MO Cores</div>
          <div className="text-slate-300 mt-0.5">Event Clears (with MO Bay Lv.2)</div>
        </div>
        <div className="p-3 rounded-lg bg-[#0D1521]/90 border border-slate-800">
          <div className="font-mono text-emerald-400 font-bold">0 MO Cores on Gauntlet</div>
          <div className="text-slate-300 mt-0.5">Gauntlet rescues Chief Researcher</div>
        </div>
      </section>

      {/* Magnum Opus Blueprint Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
        {coreResearchTowers.map((tower) => {
          const rawPhase = progress.moResearch?.[tower.id] ?? 0;
          const phase = Math.max(0, Math.min(3, rawPhase)) as 0 | 1 | 2 | 3;
          const unlocked =
            isSandbox ||
            phase >= 3 ||
            progress.unlockedTowerIds.includes(tower.id);
          const phaseCosts = getMagnumOpusPhaseCosts(tower.unlockCost);
          const nextCost = phase < 3 ? phaseCosts[phase as 0 | 1 | 2] : 0;
          const canResearch = !unlocked && canDoMagnumOpus && phase < 3 && moCores >= nextCost;
          const isEquipped = progress.loadout.includes(tower.id);

          return (
            <article
              key={tower.id}
              className={`rounded-xl bg-[#0D1521]/95 border p-4 flex flex-col justify-between gap-4 shadow-2xl ${
                unlocked ? 'border-emerald-500/60' : 'border-slate-800'
              }`}
            >
              <div className="space-y-3">
                {/* 3D Blueprint Viewport */}
                <div className="relative rounded-lg bg-[#070B12] border border-slate-800 overflow-hidden">
                  <TowerPortrait3D
                    tower={tower}
                    preview={unlocked ? 'top' : 'base'}
                    researchPhase={unlocked ? 3 : phase}
                    height={190}
                  />
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700 text-[10px] font-mono uppercase tracking-wider text-sky-300">
                    {unlocked ? 'Blueprint Complete' : `Phase ${phase} / 3`}
                  </div>
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700 text-[10px] font-mono text-amber-300">
                    ${tower.placementCost.toLocaleString()}
                  </div>
                </div>

                {/* Title & Role */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TowerIcon tower={tower} size={36} className="shrink-0" />
                    <div className="min-w-0">
                      <h3 className="font-display text-xl font-bold text-slate-100 truncate">
                        {tower.name}
                      </h3>
                      <div className="text-[11px] font-mono text-slate-400">
                        {tower.role} · {tower.terrainType} · Lim {tower.placementLimit}
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{tower.description}</p>

                {/* Special Flags */}
                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                  {tower.baseStats.noHeal && (
                    <span className="px-2 py-0.5 rounded bg-rose-950/80 border border-rose-500/50 text-rose-300 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      NO HEAL (PERMANENT HULL)
                    </span>
                  )}
                  {(tower.baseStats.executeThreshold ?? 0) > 0 && (
                    <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-500/50 text-amber-300 flex items-center gap-1">
                      <Crosshair className="w-3 h-3" />
                      EXECUTES &lt;10% HP
                    </span>
                  )}
                  {tower.baseStats.isContinuousBeam && (
                    <span className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/50 text-cyan-300">
                      BEAM RAMP + BEAM WIDTH
                    </span>
                  )}
                </div>

                {/* 3-Phase Progress Stepper */}
                <div className="space-y-1.5 pt-1">
                  {phaseCosts.map((cost, idx) => {
                    const stepDone = unlocked || phase > idx;
                    const stepActive = !unlocked && phase === idx;
                    return (
                      <div
                        key={idx}
                        className={`px-2.5 py-1.5 rounded border text-[11px] font-mono flex items-center justify-between ${
                          stepDone
                            ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                            : stepActive
                              ? 'bg-[#152236] border-amber-500/60 text-amber-200'
                              : 'bg-[#0A1019] border-slate-800/80 text-slate-500'
                        }`}
                      >
                        <span className="truncate">{PHASE_LABELS[idx]}</span>
                        <span className="shrink-0 ml-2 font-bold">
                          {stepDone ? 'DONE' : `${cost} Cores`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Footer */}
              <div className="pt-3 border-t border-slate-800 flex items-center gap-2">
                <button
                  onClick={() => onInspectInArmory(tower.id)}
                  className="px-3 py-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Inspect
                </button>
                {unlocked ? (
                  <button
                    onClick={() => onEquipTower(tower.id)}
                    className={`flex-1 py-2 px-3 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      isEquipped
                        ? 'bg-emerald-500/20 border border-emerald-500/60 text-emerald-300'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {isEquipped ? 'Equipped in Deck' : 'Equip to Deck'}
                  </button>
                ) : !canDoMagnumOpus ? (
                  <span className="flex-1 py-2 px-3 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono text-rose-300 text-center">
                    Needs Gauntlet + Moon Bay Lv.2
                  </span>
                ) : (
                  <button
                    onClick={() => onResearchPhase(tower.id)}
                    disabled={!canResearch}
                    className={`flex-1 py-2 px-3 rounded text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      canResearch
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {canResearch ? <Atom className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    Research Phase {phase + 1} ({nextCost} Cores)
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {/* Secret Challenge Dossiers */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {polarExpress && (() => {
          const unlocked =
            isSandbox ||
            progress.unlockedTowerIds.includes(polarExpress.id) ||
            (progress.secretUnlockedIds ?? []).includes(polarExpress.id);
          return (
            <article
              className={`rounded-xl bg-[#0D1521]/95 border p-4 flex flex-col sm:flex-row gap-4 items-center ${
                unlocked ? 'border-emerald-500/60' : 'border-rose-500/40'
              }`}
            >
              <div className="w-full sm:w-44 shrink-0 rounded-lg bg-[#070B12] border border-slate-800 overflow-hidden">
                <TowerPortrait3D
                  tower={polarExpress}
                  preview={unlocked ? 'top' : 'base'}
                  researchPhase={unlocked ? 3 : 1}
                  height={150}
                />
              </div>
              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-rose-400">
                  <TrainFront className="w-3.5 h-3.5" />
                  Secret Magnum Opus Railroad Dossier
                </div>
                <div className="flex items-center gap-2">
                  <TowerIcon tower={polarExpress} size={30} />
                  <h3 className="font-display text-xl font-bold text-slate-100">
                    {polarExpress.name}
                  </h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {polarExpress.description}
                </p>
                <div className="p-2 rounded bg-rose-950/40 border border-rose-500/40 text-[11px] font-mono text-rose-200">
                  {polarExpress.unlockHint}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  {unlocked ? (
                    <button
                      onClick={() => onEquipTower(polarExpress.id)}
                      className="px-3 py-1.5 rounded bg-emerald-500/20 border border-emerald-500/60 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Secret Unlocked · Equip
                    </button>
                  ) : (
                    <button
                      onClick={onOpenEvents}
                      className="px-3 py-1.5 rounded bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/50 text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Attempt Santa&apos;s Plea Challenge
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })()}

        {flyingDutchman && (() => {
          const unlocked =
            isSandbox ||
            progress.unlockedTowerIds.includes(flyingDutchman.id) ||
            (progress.secretUnlockedIds ?? []).includes(flyingDutchman.id);
          return (
            <article
              className={`rounded-xl bg-[#0D1521]/95 border p-4 flex flex-col sm:flex-row gap-4 items-center ${
                unlocked ? 'border-emerald-500/60' : 'border-cyan-500/40'
              }`}
            >
              <div className="w-full sm:w-44 shrink-0 rounded-lg bg-[#070B12] border border-slate-800 overflow-hidden">
                <TowerPortrait3D
                  tower={flyingDutchman}
                  preview={unlocked ? 'top' : 'base'}
                  researchPhase={unlocked ? 3 : 1}
                  height={150}
                />
              </div>
              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-400">
                  <Anchor className="w-3.5 h-3.5" />
                  Secret Naval Event Dossier
                </div>
                <div className="flex items-center gap-2">
                  <TowerIcon tower={flyingDutchman} size={30} />
                  <h3 className="font-display text-xl font-bold text-slate-100">
                    {flyingDutchman.name}
                  </h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {flyingDutchman.description}
                </p>
                <div className="p-2 rounded bg-cyan-950/40 border border-cyan-500/40 text-[11px] font-mono text-cyan-200">
                  {flyingDutchman.unlockHint}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  {unlocked ? (
                    <button
                      onClick={() => onEquipTower(flyingDutchman.id)}
                      className="px-3 py-1.5 rounded bg-emerald-500/20 border border-emerald-500/60 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Secret Unlocked · Equip
                    </button>
                  ) : (
                    <button
                      onClick={onOpenEvents}
                      className="px-3 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-500/50 text-cyan-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Attempt Summer Break Challenge
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })()}

        {theTitan && (() => {
          const unlocked =
            isSandbox ||
            progress.unlockedTowerIds.includes(theTitan.id);
          return (
            <article
              className={`rounded-xl bg-[#0D1521]/95 border p-4 flex flex-col sm:flex-row gap-4 items-center ${
                unlocked ? 'border-emerald-500/60' : 'border-sky-500/40'
              }`}
            >
              <div className="w-full sm:w-44 shrink-0 rounded-lg bg-[#070B12] border border-slate-800 overflow-hidden">
                <TowerPortrait3D
                  tower={theTitan}
                  preview={unlocked ? 'top' : 'base'}
                  researchPhase={unlocked ? 3 : 1}
                  height={150}
                />
              </div>
              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-sky-400">
                  <TrainFront className="w-3.5 h-3.5" />
                  Frostpunk Cross-Event Magnum Opus
                </div>
                <div className="flex items-center gap-2">
                  <TowerIcon tower={theTitan} size={30} />
                  <h3 className="font-display text-xl font-bold text-slate-100">
                    {theTitan.name}
                  </h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {theTitan.description}
                </p>
                <div className="p-2 rounded bg-sky-950/40 border border-sky-500/40 text-[11px] font-mono text-sky-200">
                  {theTitan.unlockHint}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  {unlocked ? (
                    <button
                      onClick={() => onEquipTower(theTitan.id)}
                      className="px-3 py-1.5 rounded bg-emerald-500/20 border border-emerald-500/60 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Unlocked · Equip
                    </button>
                  ) : (
                    <button
                      onClick={onOpenEvents}
                      className="px-3 py-1.5 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-500/50 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Play Refugees &amp; The Surge
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })()}
      </section>
    </div>
  );
};
