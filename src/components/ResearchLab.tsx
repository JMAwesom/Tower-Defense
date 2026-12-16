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
} from 'lucide-react';
import { MAGNUM_OPUS_TOWERS, getTowerById } from '../data/towers';
import { PlayerProgress } from '../types/game';
import { TowerIcon } from './TowerIcon';
import { TowerPortrait3D } from './TowerPortrait3D';

interface ResearchLabProps {
  progress: PlayerProgress;
  onResearchPhase: (towerId: string) => void;
  onInspectInArmory: (towerId: string) => void;
  onEquipTower: (towerId: string) => void;
  onOpenEvents: () => void;
}

const PHASE_COSTS = [3, 4, 5] as const;
const PHASE_LABELS = [
  'Phase 1 · Wireframe Blueprint',
  'Phase 2 · Chassis & Core Assembly',
  'Phase 3 · Combat Systems & Unlock',
] as const;

export const ResearchLab: React.FC<ResearchLabProps> = ({
  progress,
  onResearchPhase,
  onInspectInArmory,
  onEquipTower,
  onOpenEvents,
}) => {
  const coreResearchTowers = MAGNUM_OPUS_TOWERS.filter((t) => t.unlockType !== 'secret');
  const polarExpress = getTowerById('polar_express');
  const flyingDutchman = getTowerById('flying_dutchman');

  const moCores = progress.moCores ?? 0;

  return (
    <div className="space-y-6">
      {/* Research Lab Banner & MO Core Drop Sources */}
      <section className="rounded-lg bg-[#0D1521]/95 border border-amber-500/40 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xl">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
            <Atom className="w-4 h-4" />
            GDA Black-Site R&amp;D Division · Blueprint Fabrication
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-100">
            Magnum Opus Research Lab
          </h2>
          <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
            Assemble apex super-weapons across 3 progressive Blueprint Phases (3 → 4 → 5 = 12 Magnum Opus Cores each). Every completed prototype unlocks permanently in your Standard TDX &amp; Chapter 2 Armories.
          </p>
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
          <div className="text-slate-300 mt-0.5">Nightmare Mode W30 Victory</div>
        </div>
        <div className="p-3 rounded-lg bg-[#0D1521]/90 border border-slate-800">
          <div className="font-mono text-amber-400 font-bold">+2 MO Cores</div>
          <div className="text-slate-300 mt-0.5">Nightmare Endless Boss Kill</div>
        </div>
        <div className="p-3 rounded-lg bg-[#0D1521]/90 border border-slate-800">
          <div className="font-mono text-sky-400 font-bold">+3 / +5 MO Cores</div>
          <div className="text-slate-300 mt-0.5">Event W30 (Normal / Nightmare)</div>
        </div>
        <div className="p-3 rounded-lg bg-[#0D1521]/90 border border-slate-800">
          <div className="font-mono text-emerald-400 font-bold">+3 MO Cores</div>
          <div className="text-slate-300 mt-0.5">First-Time Event Clear Bonus</div>
        </div>
      </section>

      {/* 5 Core Magnum Opus Blueprint Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
        {coreResearchTowers.map((tower) => {
          const rawPhase = progress.moResearch?.[tower.id] ?? 0;
          const phase = Math.max(0, Math.min(3, rawPhase)) as 0 | 1 | 2 | 3;
          const unlocked =
            progress.sandboxMode ||
            phase >= 3 ||
            progress.unlockedTowerIds.includes(tower.id);
          const nextCost = phase === 0 ? 3 : phase === 1 ? 4 : phase === 2 ? 5 : 0;
          const canResearch = !unlocked && phase < 3 && moCores >= nextCost;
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
                  {PHASE_COSTS.map((cost, idx) => {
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
            progress.sandboxMode ||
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
            progress.sandboxMode ||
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
      </section>
    </div>
  );
};
