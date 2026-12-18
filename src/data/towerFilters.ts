import { TowerCategory, TowerDefinition } from './towerSchema';

export type CategoryFilterValue = 'All' | TowerCategory;

export type ThemeFilterValue =
  | 'All'
  | 'Frost-Themed'
  | 'Healer'
  | 'Non-Healer'
  | 'Golden'
  | 'Division 1/2'
  | 'Warhammer 40k'
  | 'Tower Battles';

export type RoleCapabilityFilterValue =
  | 'All'
  | 'DPS'
  | 'Spawner'
  | 'Support'
  | 'Eco'
  | 'Stall'
  | 'Anti-Air'
  | 'Stealth';

export type TerrainFilterValue = 'All' | 'Land' | 'Naval' | 'Air' | 'Cliff' | 'Railroad';

export interface TowerFilterCriteria {
  category: CategoryFilterValue;
  theme: ThemeFilterValue;
  roleCap: RoleCapabilityFilterValue;
  terrain: TerrainFilterValue;
  search: string;
}

export const THEME_FILTER_OPTIONS: ThemeFilterValue[] = [
  'All',
  'Frost-Themed',
  'Healer',
  'Non-Healer',
  'Golden',
  'Division 1/2',
  'Warhammer 40k',
  'Tower Battles',
];

export const ROLE_CAP_FILTER_OPTIONS: RoleCapabilityFilterValue[] = [
  'All',
  'DPS',
  'Spawner',
  'Support',
  'Eco',
  'Stall',
  'Anti-Air',
  'Stealth',
];

export const TERRAIN_FILTER_OPTIONS: TerrainFilterValue[] = [
  'All',
  'Land',
  'Naval',
  'Air',
  'Cliff',
  'Railroad',
];

export function isFrostThemedTower(t: TowerDefinition): boolean {
  return Boolean(
    t.isFrostThemed ||
      t.category === 'Frostpunk' ||
      t.baseStats.damageType === 'Ice' ||
      t.id === 'thermal_mortar' ||
      t.id === 'the_titan' ||
      t.id === 'warden' ||
      t.id === 'snowpiercer' ||
      t.id === 'arc_scientist' ||
      t.id === 'medical_automaton'
  );
}

export function isGoldenTower(t: TowerDefinition): boolean {
  return t.id.startsWith('golden_') || t.name.startsWith('Golden ');
}

export function isDivisionTower(t: TowerDefinition): boolean {
  return t.id.startsWith('div1_') || t.id.startsWith('div2_');
}

export function isWarhammerTower(t: TowerDefinition): boolean {
  return t.id === 'imperial_bastion' || t.id === 'astartes_strike_beacon';
}

export function isTowerBattlesTower(t: TowerDefinition): boolean {
  return (
    t.requiredWinEventId === 'event_tower_battles' ||
    t.id === 'zed' ||
    t.id === 'golden_zed' ||
    t.id === 'mega_zed' ||
    t.id === 'engineer' ||
    t.id === 'scout' ||
    t.id === 'aviator' ||
    t.id === 'phaser'
  );
}

export function matchesTerrainFilter(t: TowerDefinition, terrain: TerrainFilterValue): boolean {
  if (terrain === 'All') return true;
  if (terrain === 'Railroad') return t.terrainType === 'Railroad' || t.terrainType === 'LandRailNaval';
  if (terrain === 'Naval') {
    return t.terrainType === 'Naval' || t.terrainType === 'LandRailNaval' || t.terrainType === 'LandCliffNavalAir';
  }
  if (terrain === 'Air') {
    return t.terrainType === 'Air' || t.terrainType === 'AirCliff' || t.terrainType === 'LandCliffNavalAir' || t.id === 'omega_hangar';
  }
  if (terrain === 'Cliff') {
    return (
      t.terrainType === 'Cliff' ||
      t.terrainType === 'LandCliff' ||
      t.terrainType === 'AirCliff' ||
      t.terrainType === 'LandCliffNavalAir'
    );
  }
  // Land
  return (
    t.terrainType === 'Land' ||
    t.terrainType === 'LandCliff' ||
    t.terrainType === 'LandRailNaval' ||
    t.terrainType === 'LandCliffNavalAir'
  );
}

export function matchesTowerFilter(
  t: TowerDefinition,
  criteria: TowerFilterCriteria,
  isEditingFrostDeck: boolean
): boolean {
  if (!isEditingFrostDeck && criteria.category !== 'All' && t.category !== criteria.category) {
    return false;
  }

  switch (criteria.theme) {
    case 'Frost-Themed':
      if (!isFrostThemedTower(t)) return false;
      break;
    case 'Healer':
      if (!t.isHealer) return false;
      break;
    case 'Non-Healer':
      if (t.isHealer) return false;
      break;
    case 'Golden':
      if (!isGoldenTower(t)) return false;
      break;
    case 'Division 1/2':
      if (!isDivisionTower(t)) return false;
      break;
    case 'Warhammer 40k':
      if (!isWarhammerTower(t)) return false;
      break;
    case 'Tower Battles':
      if (!isTowerBattlesTower(t)) return false;
      break;
    default:
      break;
  }

  switch (criteria.roleCap) {
    case 'DPS':
      if (t.role !== 'DPS') return false;
      break;
    case 'Spawner':
      if (t.role !== 'Spawner') return false;
      break;
    case 'Support':
      if (t.role !== 'Support') return false;
      break;
    case 'Eco':
      if (t.role !== 'Economy') return false;
      break;
    case 'Stall':
      if (t.role !== 'Stall') return false;
      break;
    case 'Anti-Air':
      if (t.role !== 'Anti-Air' && !t.baseStats.airTargeting) return false;
      break;
    case 'Stealth':
      if (!t.baseStats.stealthDetection && !t.baseStats.buffAura?.grantsStealthDetection) return false;
      break;
    default:
      break;
  }

  if (!matchesTerrainFilter(t, criteria.terrain)) return false;

  const q = criteria.search.trim().toLowerCase();
  if (
    q &&
    !t.name.toLowerCase().includes(q) &&
    !t.category.toLowerCase().includes(q) &&
    !t.role.toLowerCase().includes(q) &&
    !t.terrainType.toLowerCase().includes(q)
  ) {
    return false;
  }

  return true;
}

/**
 * Concise 1-2 word unboxed metadata tags shown on compact tower cards (no text wall).
 */
export function getTowerCompactTags(t: TowerDefinition): string[] {
  const tags: string[] = [];
  if (isFrostThemedTower(t)) tags.push('Frost');
  if (t.isHealer) tags.push('Healer');
  if (isDivisionTower(t)) tags.push('Division');
  if (isWarhammerTower(t)) tags.push('40k');
  if (isTowerBattlesTower(t)) tags.push('TB');
  if (t.terrainType === 'Railroad') tags.push('Railroad');
  else if (t.terrainType === 'LandRailNaval') tags.push('Land/Rail/Naval');
  else if (t.terrainType === 'Naval') tags.push('Naval');
  else if (t.terrainType === 'Air' || t.terrainType === 'AirCliff') tags.push('Air');
  else if (t.terrainType === 'Cliff') tags.push('Cliff');
  else if (t.terrainType === 'LandCliff') tags.push('Land/Cliff');
  else if (t.terrainType === 'LandCliffNavalAir') tags.push('All-Terrain');

  if (tags.length < 3 && t.role) {
    tags.push(t.role === 'Economy' ? 'Eco' : t.role);
  }
  return tags.slice(0, 3);
}
