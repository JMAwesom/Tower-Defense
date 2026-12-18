import React, { useEffect, useState } from 'react';
import {
  X,
  Check,
  Lock,
  Unlock,
  Atom,
  Award,
  Snowflake,
  AlertTriangle,
  Eye,
  Plane,
  Trash2,
} from 'lucide-react';
import { TowerDefinition } from '../data/towerSchema';
import { getTowerCompactTags } from '../data/towerFilters';
import { GameRealm, PlayerProgress } from '../types/game';
import { TowerIcon } from './TowerIcon';
import { PortraitPreview, TowerPortrait3D } from './TowerPortrait3D';
import { getEffectiveEvolvedRPCost } from '../profiles/progression';

interface TowerProfileModalProps {
  tower: TowerDefinition;
  progress: PlayerProgress;
  deckRealm: GameRealm;
  activeSlotIndex: number;
  isUnlocked: boolean;
  isEquippedIndex: number;
  isFrostLockedInStandard: boolean;
  isPurchaseEventLocked: boolean;
  canAfford: boolean;
  canUnequip: boolean;
  onClose: () => void;
  onEquipSlot: (slotIndex: number, towerId: string) => void;
  onUnequipSlot?: (slotIndex: number) => void;
  onBuyTower: (tower: TowerDefinition) => void;
  onUnlockEvolved: (towerId: string) => void;
  onOpenEvents: () => void;
  onOpenResearch: () => void;
}

function formatCurrencyLabel(c: TowerDefinition['unlockCurrency']): string {
  if (c === 'EventCoins') return 'Event Coins';
  if (c === 'MOCores') return 'MO Cores';
  return c;
}

export const TowerProfileModal: React.FC<TowerProfileModalProps> = ({
  tower,
  progress,
  deckRealm,
  activeSlotIndex,
  isUnlocked,
  isEquippedIndex,
  isFrostLockedInStandard,
  isPurchaseEventLocked,
  canAfford,
  canUnequip,
  onClose,
  onEquipSlot,
  onUnequipSlot,
  onBuyTower,
  onUnlockEvolved,
  onOpenEvents,
  onOpenResearch,
}) => {
  const [portraitPreview, setPortraitPreview] = useState<PortraitPreview>('base');
  const [tab, setTab] = useState<'top' | 'bottom' | 'ability'>('top');

  useEffect(() => {
    setPortraitPreview('base');
    setTab('top');
  }, [tower.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const tags = getTowerCompactTags(tower);
  const pathModeLabel = tower.isSinglePath ? 'Single Path (0–5)' : 'Dual Path (5-0 / 0-5)';
  const firstSentence =
    tower.description.split(/(?<=[.!])\s+/)[0] || tower.description;

  const grantedAbilities = [
    ...tower.topPath.map((t) => ({ tier: `Top ${t.level}`, ability: t.grantsAbility })),
    ...(tower.isSinglePath ? [] : tower.bottomPath).map((t) => ({
      tier: `Bot ${t.level}`,
      ability: t.grantsAbility,
    })),
  ].filter((g) => g.ability);

  const allAbilities = [
    ...(tower.abilities ?? []).map((ability) => ({ tier: 'Base', ability })),
    ...grantedAbilities.map((g) => ({ tier: g.tier, ability: g.ability! })),
  ];

  const renderPrimaryAction = () => {
    if (isUnlocked) {
      if (isFrostLockedInStandard) {
        return (
          <button
            onClick={() => {
              onClose();
              onOpenEvents();
            }}
            className="px-3.5 py-2 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/60 text-sky-200 text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <Snowflake className="w-3.5 h-3.5" />
            Clear Frostpunk Ch.1
          </button>
        );
      }

      return (
        <div className="flex items-center gap-2">
          <button
            onClick={() => onEquipSlot(activeSlotIndex, tower.id)}
            className="px-3.5 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            {isEquippedIndex === activeSlotIndex
              ? `Equipped in Slot ${activeSlotIndex + 1}`
              : isEquippedIndex !== -1
                ? `Swap to Slot ${activeSlotIndex + 1}`
                : `Equip Slot ${activeSlotIndex + 1}`}
          </button>
          {isEquippedIndex !== -1 && canUnequip && onUnequipSlot && (
            <button
              onClick={() => onUnequipSlot(isEquippedIndex)}
              title="Unequip from deck"
              className="px-2.5 py-2 rounded bg-slate-800 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/50 text-slate-300 hover:text-rose-200 text-xs font-semibold cursor-pointer flex items-center gap-1 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Unequip
            </button>
          )}
        </div>
      );
    }

    if (tower.unlockType === 'evolved') {
      if ((progress.labLevel ?? 0) < (tower.researchTierRequired ?? 1)) {
        return (
          <button
            onClick={() => {
              onClose();
              onOpenResearch();
            }}
            className="px-3.5 py-2 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/60 text-sky-200 text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <Atom className="w-3.5 h-3.5" />
            Lab Lv.{tower.researchTierRequired ?? 1} Req
          </button>
        );
      }
      const effectiveRpCost = getEffectiveEvolvedRPCost(tower.unlockCost, progress);
      return (
        <button
          onClick={() => onUnlockEvolved(tower.id)}
          disabled={!canAfford}
          className={`px-3.5 py-2 rounded text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
            canAfford
              ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer'
              : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
          }`}
        >
          <Unlock className="w-3.5 h-3.5" />
          Buy: {effectiveRpCost.toLocaleString()} RP
        </button>
      );
    }

    if (tower.unlockType === 'research') {
      return (
        <button
          onClick={() => {
            onClose();
            onOpenResearch();
          }}
          className="px-3.5 py-2 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-200 text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
        >
          <Atom className="w-3.5 h-3.5" />
          Research in Lab ({progress.moResearch?.[tower.id] ?? 0}/3)
        </button>
      );
    }

    if (tower.unlockType === 'secret') {
      return (
        <button
          onClick={() => {
            onClose();
            onOpenEvents();
          }}
          className="px-3.5 py-2 rounded bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/60 text-rose-200 text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
        >
          <Lock className="w-3.5 h-3.5" />
          Secret Challenge
        </button>
      );
    }

    if (tower.requiredEventId) {
      return (
        <button
          onClick={() => {
            onClose();
            onOpenEvents();
          }}
          className="px-3.5 py-2 rounded bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/60 text-purple-200 text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
        >
          <Award className="w-3.5 h-3.5" />
          Win Event to Unlock
        </button>
      );
    }

    if (isPurchaseEventLocked) {
      return (
        <button
          onClick={() => {
            onClose();
            onOpenEvents();
          }}
          className="px-3.5 py-2 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-200 text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
        >
          <Lock className="w-3.5 h-3.5" />
          Win Required Event First
        </button>
      );
    }

    return (
      <button
        onClick={() => onBuyTower(tower)}
        disabled={!canAfford}
        className={`px-3.5 py-2 rounded text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
          canAfford
            ? tower.unlockCurrency === 'EventCoins'
              ? 'bg-purple-500 hover:bg-purple-400 text-white cursor-pointer'
              : 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
            : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
        }`}
      >
        <Unlock className="w-3.5 h-3.5" />
        Buy: {tower.unlockCost.toLocaleString()} {formatCurrencyLabel(tower.unlockCurrency)}
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${tower.name} Profile`}
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92dvh] rounded-xl bg-[#0D1521] border border-slate-700/90 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="shrink-0 px-4 sm:px-5 py-3 bg-[#101927] border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <TowerIcon tower={tower} size={40} className="shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-100 truncate">
                  {tower.name}
                </h3>
                {isUnlocked && (
                  <span className="text-[11px] font-mono font-bold text-emerald-400 shrink-0">
                    OWNED ✓
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400 truncate">
                {tower.category} · {tower.terrainType} · {pathModeLabel}
                {tags.length > 0 ? ` · ${tags.join(' · ')}` : ''}
                {deckRealm === 'frostpunk' ? ' · Frostpunk Deck' : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {renderPrimaryAction()}
            <button
              onClick={onClose}
              aria-label="Close tower profile"
              className="p-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Two-Column Viewport-Fitted Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
          {/* Left Column: Rotating 3D Model + Path Toggle + Concise Summary */}
          <div className="lg:col-span-5 p-4 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col justify-between gap-3 bg-[#09101A]">
            <div className="rounded-lg bg-[#06090F] border border-slate-800 overflow-hidden">
              <TowerPortrait3D tower={tower} preview={portraitPreview} height={240} />
              <div className="flex items-center gap-1 p-1.5 border-t border-slate-800 bg-[#0D1521]">
                {(
                  tower.isSinglePath
                    ? (['base', 'top'] as const)
                    : (['base', 'top', 'bottom'] as const)
                ).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPortraitPreview(mode)}
                    className={`flex-1 px-2.5 py-1.5 text-xs font-mono rounded cursor-pointer transition-colors whitespace-nowrap ${
                      portraitPreview === mode
                        ? mode === 'bottom'
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                    }`}
                  >
                    {mode === 'base'
                      ? '0-0 Base'
                      : mode === 'top'
                        ? tower.isSinglePath
                          ? '5-0 Max'
                          : '5-0 (Top)'
                        : '0-5 (Bottom)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs sm:text-sm text-slate-300 leading-snug">{firstSentence}</p>

              {(tower.unlockHint ||
                tower.baseStats.noHeal ||
                tower.usableInFrostpunk ||
                tower.terrainType === 'Railroad') && (
                <div className="text-[11px] font-mono text-slate-300 space-y-1 pt-1 border-t border-slate-800/80">
                  {tower.terrainType === 'Railroad' && (
                    <div className="text-amber-300">Requires Railroad Track Map</div>
                  )}
                  {tower.usableInFrostpunk && (
                    <div className="text-sky-300">Usable in Standard TDX &amp; Frostpunk</div>
                  )}
                  {tower.baseStats.noHeal && (
                    <div className="text-rose-300 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      NO HEAL — Cannot be repaired by Medic
                    </div>
                  )}
                  {tower.unlockHint && (
                    <div className="text-purple-300">{tower.unlockHint}</div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Compact Stat Grid + Path Upgrade Switcher */}
          <div className="lg:col-span-7 p-4 flex flex-col gap-3 min-h-0">
            <dl className="grid grid-cols-4 gap-2 p-2.5 rounded-lg bg-[#0E1622] border border-slate-800 text-xs tabular-nums shrink-0">
              <div>
                <dt className="text-slate-400 text-[11px]">Deploy</dt>
                <dd className="font-mono font-semibold text-amber-400">
                  ${tower.placementCost.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 text-[11px]">Limit</dt>
                <dd className="font-mono font-semibold text-slate-100">{tower.placementLimit}</dd>
              </div>
              <div>
                <dt className="text-slate-400 text-[11px]">Base HP</dt>
                <dd className="font-mono font-semibold text-emerald-400">
                  {tower.baseStats.maxHp.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 text-[11px]">Range</dt>
                <dd className="font-mono font-semibold text-slate-100">
                  {tower.baseStats.mapWideRange || tower.baseStats.range >= 999
                    ? 'Map-Wide'
                    : tower.baseStats.range}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 text-[11px]">Damage</dt>
                <dd className="font-mono font-semibold text-slate-100 truncate">
                  {tower.baseStats.canTowerAttack === false
                    ? tower.baseStats.spawnsUnit || tower.baseStats.spawnSlots?.length
                      ? 'Spawner'
                      : tower.role
                    : `${tower.baseStats.damage} (${tower.baseStats.damageType})`}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 text-[11px]">Fire Rate</dt>
                <dd className="font-mono font-semibold text-slate-100">
                  {tower.baseStats.canTowerAttack === false
                    ? 'Passive'
                    : `${tower.baseStats.fireRate}/s`}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 text-[11px]">Stealth / Air</dt>
                <dd className="font-mono font-semibold text-slate-100 flex items-center gap-1.5">
                  <span
                    title="Stealth Detection"
                    className={tower.baseStats.stealthDetection ? 'text-emerald-400' : 'text-slate-500'}
                  >
                    <Eye className="w-3.5 h-3.5 inline mr-0.5" />
                    {tower.baseStats.stealthDetection ? 'Yes' : 'No'}
                  </span>
                  <span className="text-slate-600">/</span>
                  <span
                    title="Air Targeting"
                    className={tower.baseStats.airTargeting ? 'text-sky-400' : 'text-slate-500'}
                  >
                    <Plane className="w-3.5 h-3.5 inline mr-0.5" />
                    {tower.baseStats.airTargeting ? 'Yes' : 'No'}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 text-[11px]">Role</dt>
                <dd className="font-mono font-semibold text-slate-200">{tower.role}</dd>
              </div>
            </dl>

            {/* Upgrade Path & Abilities Switcher */}
            <div className="flex items-center gap-1 p-1 bg-[#121C2A] border border-slate-800 rounded-md shrink-0">
              {(tower.isSinglePath
                ? (['top', 'ability'] as const)
                : (['top', 'bottom', 'ability'] as const)
              ).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    tab === t
                      ? t === 'bottom'
                        ? 'bg-sky-500/25 text-sky-200'
                        : 'bg-slate-700 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t === 'top'
                    ? tower.isSinglePath
                      ? 'Upgrades (1–5)'
                      : 'Top Path (1–5)'
                    : t === 'bottom'
                      ? 'Bottom Path (1–5)'
                      : `Abilities (${allAbilities.length})`}
                </button>
              ))}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-1.5 pr-1">
              {tab === 'top' &&
                tower.topPath.map((tier) => (
                  <div
                    key={tier.level}
                    className="px-3 py-2 rounded bg-[#141E2D] border border-slate-800 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-100">
                        {tier.level}. {tier.name}
                      </div>
                      <div className="text-slate-400 mt-0.5 leading-snug">{tier.description}</div>
                    </div>
                    <span className="font-mono text-amber-400 shrink-0 tabular-nums">
                      ${tier.cost.toLocaleString()}
                    </span>
                  </div>
                ))}

              {tab === 'bottom' &&
                !tower.isSinglePath &&
                tower.bottomPath.map((tier) => (
                  <div
                    key={tier.level}
                    className="px-3 py-2 rounded bg-[#141E2D] border border-slate-800 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-100">
                        {tier.level}. {tier.name}
                      </div>
                      <div className="text-slate-400 mt-0.5 leading-snug">{tier.description}</div>
                    </div>
                    <span className="font-mono text-sky-400 shrink-0 tabular-nums">
                      ${tier.cost.toLocaleString()}
                    </span>
                  </div>
                ))}

              {tab === 'ability' &&
                (allAbilities.length === 0 ? (
                  <div className="text-xs text-slate-500 p-3">No active abilities on this tower.</div>
                ) : (
                  allAbilities.map(({ tier, ability }) => (
                    <div
                      key={`${tier}-${ability.id}`}
                      className="px-3 py-2 rounded bg-[#141E2D] border border-slate-800 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="font-semibold text-slate-100">{ability.name}</div>
                        <span className="text-[10px] font-mono uppercase text-slate-400 shrink-0">
                          {tier} · {ability.cooldown}s CD
                          {ability.cashCost ? ` · $${ability.cashCost.toLocaleString()}` : ''}
                        </span>
                      </div>
                      <div className="text-slate-400 mt-0.5 leading-snug">{ability.description}</div>
                    </div>
                  ))
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
