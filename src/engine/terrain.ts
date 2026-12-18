import { TerrainType, TowerDefinition, getEffectivePlacementLimit } from '../data/towerSchema';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../data/maps';
import { MapDefinition, PlacedTower, TerrainZone, Vec2 } from '../types/game';

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): { dist: number; closest: Vec2 } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return { dist: Math.hypot(p.x - a.x, p.y - a.y), closest: { x: a.x, y: a.y } };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const cx = a.x + t * dx;
  const cy = a.y + t * dy;
  return { dist: Math.hypot(p.x - cx, p.y - cy), closest: { x: cx, y: cy } };
}

export function isPointInZone(x: number, y: number, zone: TerrainZone): boolean {
  if (zone.shape === 'rect') {
    const zx = zone.x ?? 0;
    const zy = zone.y ?? 0;
    const zw = zone.w ?? 0;
    const zh = zone.h ?? 0;
    return x >= zx && x <= zx + zw && y >= zy && y <= zy + zh;
  }
  if (zone.shape === 'circle') {
    const zx = zone.x ?? 0;
    const zy = zone.y ?? 0;
    const zr = zone.r ?? 0;
    return Math.hypot(x - zx, y - zy) <= zr;
  }
  return false;
}

export function isPointOnTrack(x: number, y: number, map: MapDefinition, extraMargin = 0): boolean {
  const threshold = map.trackWidth / 2 + extraMargin;
  for (const path of map.paths) {
    for (let i = 0; i < path.length - 1; i++) {
      const { dist } = distanceToSegment({ x, y }, path[i], path[i + 1]);
      if (dist <= threshold) return true;
    }
  }
  return false;
}

export function isPointOnRailroad(x: number, y: number, map: MapDefinition, maxDist = 34): boolean {
  if (!map.hasRailroad) return false;
  const tracks = map.railPaths && map.railPaths.length > 0 ? map.railPaths : map.paths;
  for (const path of tracks) {
    for (let i = 0; i < path.length - 1; i++) {
      const { dist } = distanceToSegment({ x, y }, path[i], path[i + 1]);
      if (dist <= maxDist) return true;
    }
  }
  return false;
}

export function isPointInDecorativeWater(x: number, y: number, map: MapDefinition): boolean {
  for (const zone of map.zones) {
    if (zone.type === 'DecorativeWater' && isPointInZone(x, y, zone)) {
      return true;
    }
  }
  return false;
}

export function getTerrainAtPoint(x: number, y: number, map: MapDefinition): TerrainType {
  for (const zone of map.zones) {
    if ((zone.type === 'Naval' || zone.type === 'Cliff') && isPointInZone(x, y, zone)) {
      return zone.type;
    }
  }
  if (isPointOnRailroad(x, y, map, 30)) {
    return 'Railroad';
  }
  return 'Land';
}

export interface PlacementCheckResult {
  valid: boolean;
  terrain: TerrainType;
  reason?: string;
}

export function checkTowerPlacement(
  x: number,
  y: number,
  def: TowerDefinition,
  map: MapDefinition,
  placedTowers: PlacedTower[],
  currentCash: number
): PlacementCheckResult {
  const r = def.visualConfig.footprintRadius;

  if (x < r + 8 || x > ARENA_WIDTH - r - 8 || y < r + 8 || y > ARENA_HEIGHT - r - 8) {
    return { valid: false, terrain: 'Land', reason: 'Out of Arena Bounds' };
  }

  const terrain = getTerrainAtPoint(x, y, map);

  // DecorativeWater (non-placeable icy pools/lakes, steamed thermal springs) blocks all non-Air placements
  if (def.terrainType !== 'Air' && isPointInDecorativeWater(x, y, map)) {
    return { valid: false, terrain, reason: 'Unbuildable Frozen / Thermal Water' };
  }

  // Terrain rules
  if (def.terrainType === 'Railroad') {
    if (!map.hasRailroad) {
      return { valid: false, terrain, reason: 'Requires Railroad Map' };
    }
    if (!isPointOnRailroad(x, y, map, 34)) {
      return { valid: false, terrain, reason: 'Requires Railroad Track' };
    }
    if (terrain === 'Naval') {
      return { valid: false, terrain, reason: 'Requires Railroad Track' };
    }
  } else if (def.terrainType === 'Naval') {
    if (terrain !== 'Naval') {
      return { valid: false, terrain, reason: 'Requires Naval Water Zone' };
    }
  } else if (def.terrainType === 'Cliff') {
    if (terrain !== 'Cliff') {
      return { valid: false, terrain, reason: 'Requires Elevated Cliff' };
    }
  } else if (def.terrainType === 'Land') {
    if (terrain === 'Naval') {
      return { valid: false, terrain, reason: 'Cannot Place Land Tower on Water' };
    }
    if (isPointOnTrack(x, y, map, r * 0.72)) {
      return { valid: false, terrain, reason: 'Blocked by Enemy Track' };
    }
  } else if (def.terrainType === 'LandCliff') {
    if (terrain === 'Naval') {
      return { valid: false, terrain, reason: 'Requires Ground or Cliff' };
    }
    if (isPointOnTrack(x, y, map, r * 0.72)) {
      return { valid: false, terrain, reason: 'Blocked by Enemy Track' };
    }
  } else if (def.terrainType === 'AirCliff') {
    // Jet Trooper can stand on Land, Cliff, or hover edge, just not block water/road directly
    if (terrain === 'Naval') {
      return { valid: false, terrain, reason: 'Requires Solid Ground or Cliff' };
    }
    if (isPointOnTrack(x, y, map, r * 0.55)) {
      return { valid: false, terrain, reason: 'Blocked by Enemy Track' };
    }
  } else if (def.terrainType === 'LandCliffNavalAir') {
    // Spectral / amphibious vessel (e.g. Flying Dutchman): valid on Land, Cliff, Naval, or hovering edge (not directly blocking ground tracks unless Naval)
    if (terrain !== 'Naval' && isPointOnTrack(x, y, map, r * 0.55)) {
      return { valid: false, terrain, reason: 'Blocked by Enemy Track' };
    }
  } else if (def.terrainType === 'LandRailNaval') {
    // Valid on Land (off road), Railroad (even near track on Railroad), or Naval water zones (blocked on Cliff)
    if (terrain === 'Cliff') {
      return { valid: false, terrain, reason: 'Requires Land, Railroad, or Naval' };
    }
    const onRail = map.hasRailroad && isPointOnRailroad(x, y, map, 34);
    if (terrain !== 'Naval' && !onRail && isPointOnTrack(x, y, map, r * 0.72)) {
      return { valid: false, terrain, reason: 'Blocked by Enemy Track' };
    }
  } else if (def.terrainType === 'Air') {
    // Air units (Helicopters, Drones, Aviator, Scout Balloon, Valkyrie) deploy above any zone
  }

  // Footprint collision with existing towers
  for (const other of placedTowers) {
    // Air towers only collide closely with other towers of similar layer
    const minDist = r + 18;
    if (Math.hypot(x - other.x, y - other.y) < minDist) {
      return { valid: false, terrain, reason: 'Occupied by Another Tower' };
    }
  }

  // Placement limit check
  const count = placedTowers.filter((t) => t.defId === def.id).length;
  const effectiveLimit = getEffectivePlacementLimit(def, placedTowers);
  if (count >= effectiveLimit) {
    return { valid: false, terrain, reason: `Placement Limit (${effectiveLimit}) Reached` };
  }

  if (currentCash < def.placementCost) {
    return { valid: false, terrain, reason: 'Insufficient Cash' };
  }

  return { valid: true, terrain };
}

export function getTrackPointsSample(map: MapDefinition, nearX: number, nearY: number, maxRange: number): Vec2 | null {
  const candidates: Vec2[] = [];
  for (const path of map.paths) {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(2, Math.floor(segLen / 22));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = a.x + (b.x - a.x) * t;
        const py = a.y + (b.y - a.y) * t;
        if (px > 20 && px < ARENA_WIDTH - 20 && Math.hypot(px - nearX, py - nearY) <= maxRange) {
          candidates.push({ x: px, y: py });
        }
      }
    }
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
