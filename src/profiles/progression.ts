import { PlayerProgress } from '../types/game';

// Player level & XP. XP is earned from waves reached and victories.
export const SANDBOX_UNLOCK_LEVEL = 125;
export const EVENTS_UNLOCK_LEVEL = 25;
export const PASSIVE_RP_BATCH_WINS = 5;

export interface PassiveLabTierInfo {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  goldCost: number;
  crystalCost: number;
  rpPerBatch: number;
  requiresMoonBase?: boolean;
}

export const PASSIVE_RP_BATCH_TIERS: PassiveLabTierInfo[] = [
  { level: 1, name: 'Starter Spire', goldCost: 0, crystalCost: 0, rpPerBatch: 150 },
  { level: 2, name: 'Laser Bastion', goldCost: 20000, crystalCost: 2000, rpPerBatch: 350 },
  { level: 3, name: 'Orbital Defense Satellite', goldCost: 70000, crystalCost: 7500, rpPerBatch: 700 },
  { level: 4, name: 'Space Station Relay', goldCost: 180000, crystalCost: 20000, rpPerBatch: 1250 },
  {
    level: 5,
    name: 'Moon Base Quantum Array',
    goldCost: 320000,
    crystalCost: 35000,
    rpPerBatch: 2200,
    requiresMoonBase: true,
  },
];

export const LAB_COMPLEX_UPGRADES = [
  { targetLevel: 1, name: 'Field Research Lab', goldCost: 1500, crystalCost: 0 },
  { targetLevel: 2, name: 'Cybernetics Wing', goldCost: 45000, crystalCost: 4500 },
  { targetLevel: 3, name: 'Orbital Uplink', goldCost: 120000, crystalCost: 14000 },
  { targetLevel: 4, name: 'GDA Horizon Space Station', goldCost: 300000, crystalCost: 35000 },
] as const;

export const DATA_CORE_TIERS = [
  { level: 1, name: 'Data-Core Reactor I', goldCost: 30000, crystalCost: 3000, rpDiscountPct: 0.1 },
  { level: 2, name: 'Data-Core Reactor II', goldCost: 95000, crystalCost: 10000, rpDiscountPct: 0.2 },
  { level: 3, name: 'Data-Core Reactor III', goldCost: 220000, crystalCost: 25000, rpDiscountPct: 0.3 },
] as const;

export const MOON_BASE_TIERS = [
  {
    level: 1,
    name: 'Lunar Research Outpost',
    goldCost: 250000,
    crystalCost: 30000,
    description: 'Establishes GDA Lunar Sector: unlocks Moon Base Quantum Array & Lunar telemetry.',
  },
  {
    level: 2,
    name: 'Magnum Opus Research Bay',
    goldCost: 450000,
    crystalCost: 55000,
    description: 'Activates Magnum Opus Fabrication & MO Core drops from Nightmare / High-Tier Bosses.',
  },
] as const;

/** XP needed to go from `level` to `level + 1`. */
export function xpToNextLevel(level: number): number {
  return 100 + 12 * level;
}

/** Adds `gain` XP to (level, xp) and carries overflow into higher levels. */
export function applyXp(level: number, xp: number, gain: number): { level: number; xp: number } {
  let lv = Math.max(1, Math.floor(level));
  let x = Math.max(0, xp) + Math.max(0, gain);
  while (x >= xpToNextLevel(lv)) {
    x -= xpToNextLevel(lv);
    lv += 1;
  }
  return { level: lv, xp: Math.floor(x) };
}

/** XP for one finished match: 10 per wave reached, +500 on victory. */
export function xpForMatch(wave: number, victory: boolean): number {
  return Math.max(0, Math.floor(wave)) * 10 + (victory ? 500 : 0);
}

export function canUseSandbox(level: number | undefined): boolean {
  return (level ?? 1) >= SANDBOX_UNLOCK_LEVEL;
}

export function canAccessEvents(level: number | undefined): boolean {
  return (level ?? 1) >= EVENTS_UNLOCK_LEVEL;
}

export function getPassiveBatchReward(passiveUpgradeLevel: number | undefined): number {
  const lv = Math.max(1, Math.min(5, passiveUpgradeLevel ?? 1));
  return PASSIVE_RP_BATCH_TIERS.find((t) => t.level === lv)?.rpPerBatch ?? 150;
}

/**
 * Computes effective RP research cost after Data-Core Reactor (-10%/-20%/-30%)
 * and Moon Base orbital uplink (-40% additive cap 60%) reductions.
 */
export function getEffectiveEvolvedRPCost(baseRp: number, progress: Partial<PlayerProgress>): number {
  const dc = Math.max(0, Math.min(3, progress.dataCoreLevel ?? 0));
  const dcDiscount = dc === 1 ? 0.1 : dc === 2 ? 0.2 : dc === 3 ? 0.3 : 0;
  const moonDiscount = progress.moonBaseUnlocked ? 0.4 : 0;
  const totalDiscount = Math.min(0.65, dcDiscount + moonDiscount);
  return Math.max(100, Math.round((baseRp * (1 - totalDiscount)) / 10) * 10);
}

export function canResearchMagnumOpus(progress: Partial<PlayerProgress>): boolean {
  return Boolean(progress.chiefResearcherRescued && progress.moResearchBaseUnlocked);
}

export function getMagnumOpusPhaseCosts(totalCost: number): [number, number, number] {
  const safeTotal = Math.max(3, Math.round(totalCost));
  const p1 = Math.max(1, Math.round(safeTotal * 0.25));
  const p2 = Math.max(1, Math.round(safeTotal * 0.35));
  const p3 = Math.max(1, safeTotal - p1 - p2);
  return [p1, p2, p3];
}

export const EVOLVED_BASE_TOWER_MAP: Record<string, string> = {
  evolved_ranger: 'ranger',
  evolved_cryo: 'cryo_blaster',
  evolved_missile_trooper: 'missile_trooper',
  evolved_medic: 'medic',
  evolved_juggernaut: 'juggernaut',
  evolved_railgunner: 'railgunner',
  evolved_artillery: 'artillery',
  evolved_heli: 'helicopter',
  evolved_sniper: 'sniper',
  evolved_farm: 'farm',
  evolved_armored_factory: 'armored_factory',
  evolved_hangar: 'hangar',
  evolved_helicopter: 'helicopter',
};

export const EVOLVED_BASE_TOWER_IDS = new Set<string>([
  ...Object.values(EVOLVED_BASE_TOWER_MAP),
  'scout_helicopter',
]);

