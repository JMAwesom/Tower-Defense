import { TowerDefinition } from '../towerSchema';
import { GOLD_TOWERS } from './goldTowers';
import { CRYSTAL_TOWERS } from './crystalTowers';
import { EVENT_TOWERS } from './eventTowers';
import { CUSTOM_TOWERS } from './customTowers';
import { FROSTPUNK_TOWERS } from './frostpunkTowers';

// Standard GDA TDX Roster (isolated from Frostpunk)
export const TOWER_LIST: TowerDefinition[] = [
  ...GOLD_TOWERS,
  ...CRYSTAL_TOWERS,
  ...EVENT_TOWERS,
  ...CUSTOM_TOWERS,
];

export const TOWER_REGISTRY: Record<string, TowerDefinition> = Object.fromEntries(
  TOWER_LIST.map((tower) => [tower.id, tower])
);

// Isolated Frostpunk Roster (plus Event Reward Thermal Mortar which is usable in BOTH realms)
export const FROSTPUNK_TOWER_LIST: TowerDefinition[] = [
  ...FROSTPUNK_TOWERS,
  ...EVENT_TOWERS.filter((t) => t.usableInFrostpunk),
];

export const FROSTPUNK_TOWER_REGISTRY: Record<string, TowerDefinition> = Object.fromEntries(
  FROSTPUNK_TOWER_LIST.map((tower) => [tower.id, tower])
);

export function getTowerById(id: string): TowerDefinition | undefined {
  return TOWER_REGISTRY[id] ?? FROSTPUNK_TOWER_REGISTRY[id];
}

export { GOLD_TOWERS, CRYSTAL_TOWERS, EVENT_TOWERS, CUSTOM_TOWERS, FROSTPUNK_TOWERS };
