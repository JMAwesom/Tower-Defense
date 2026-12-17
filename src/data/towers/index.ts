import { TowerDefinition } from '../towerSchema';
import { GOLD_TOWERS } from './goldTowers';
import { CRYSTAL_TOWERS } from './crystalTowers';
import { EVENT_TOWERS } from './eventTowers';
import { CUSTOM_TOWERS } from './customTowers';
import { WATER_AIR_TOWERS } from './waterAirTowers';
import { FROSTPUNK_TOWERS } from './frostpunkTowers';

import { MAGNUM_OPUS_TOWERS } from './magnumOpusTowers';
import { EVOLVED_TOWERS } from './evolvedTowers';

// Standard GDA TDX Roster (isolated from Frostpunk Chapter 1)
export const TOWER_LIST: TowerDefinition[] = [
  ...GOLD_TOWERS,
  ...CRYSTAL_TOWERS,
  ...EVENT_TOWERS,
  ...CUSTOM_TOWERS,
  ...WATER_AIR_TOWERS,
  ...EVOLVED_TOWERS,
  ...MAGNUM_OPUS_TOWERS,
];

export const TOWER_REGISTRY: Record<string, TowerDefinition> = Object.fromEntries(
  TOWER_LIST.map((tower) => [tower.id, tower])
);

// Isolated Frostpunk Roster (plus usableInFrostpunk rewards like Thermal Mortar, Festive Bell Tower, Polar Express)
export const FROSTPUNK_TOWER_LIST: TowerDefinition[] = [
  ...FROSTPUNK_TOWERS,
  ...EVENT_TOWERS.filter((t) => t.usableInFrostpunk),
  ...MAGNUM_OPUS_TOWERS.filter((t) => t.usableInFrostpunk),
];

export const FROSTPUNK_TOWER_REGISTRY: Record<string, TowerDefinition> = Object.fromEntries(
  FROSTPUNK_TOWER_LIST.map((tower) => [tower.id, tower])
);

export function getTowerById(id: string): TowerDefinition | undefined {
  return TOWER_REGISTRY[id] ?? FROSTPUNK_TOWER_REGISTRY[id];
}

export { GOLD_TOWERS, CRYSTAL_TOWERS, EVENT_TOWERS, CUSTOM_TOWERS, FROSTPUNK_TOWERS, MAGNUM_OPUS_TOWERS, EVOLVED_TOWERS };
