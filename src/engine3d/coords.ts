import * as THREE from 'three';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../data/maps';
import { MapDefinition } from '../types/game';
import { getTerrainAtPoint, isPointOnTrack } from '../engine/terrain';

export const WORLD_SCALE = 0.1; // 1200x720 -> 120 x 72 Three.js world units
export const HALF_W = (ARENA_WIDTH * WORLD_SCALE) / 2; // 60
export const HALF_H = (ARENA_HEIGHT * WORLD_SCALE) / 2; // 36

export const CLIFF_HEIGHT = 2.6;
export const WATER_LEVEL = -0.35;
export const ROAD_HEIGHT = 0.06;
export const AIR_BASE_HEIGHT = 8.6;

export function simToWorldX(simX: number): number {
  return (simX - ARENA_WIDTH / 2) * WORLD_SCALE;
}

export function simToWorldZ(simY: number): number {
  return (simY - ARENA_HEIGHT / 2) * WORLD_SCALE;
}

export function worldToSimX(worldX: number): number {
  return worldX / WORLD_SCALE + ARENA_WIDTH / 2;
}

export function worldToSimY(worldZ: number): number {
  return worldZ / WORLD_SCALE + ARENA_HEIGHT / 2;
}

export function getGroundY(map: MapDefinition, simX: number, simY: number): number {
  const terrain = getTerrainAtPoint(simX, simY, map);
  if (terrain === 'Cliff') return CLIFF_HEIGHT;
  if (terrain === 'Naval') return WATER_LEVEL;
  if (isPointOnTrack(simX, simY, map, 0)) return ROAD_HEIGHT;
  return 0;
}

const stdMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

export function getStdMat(
  color: string | number,
  options?: {
    metalness?: number;
    roughness?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    wireframe?: boolean;
    side?: THREE.Side;
  }
): THREE.MeshStandardMaterial {
  const colHex = typeof color === 'number' ? color.toString(16) : color;
  const emHex =
    options?.emissive !== undefined
      ? typeof options.emissive === 'number'
        ? options.emissive.toString(16)
        : options.emissive
      : 'none';
  const key = [
    colHex,
    options?.metalness ?? 0.25,
    options?.roughness ?? 0.65,
    emHex,
    options?.emissiveIntensity ?? 0,
    options?.transparent ? 1 : 0,
    options?.opacity ?? 1,
    options?.wireframe ? 1 : 0,
    options?.side ?? THREE.FrontSide,
  ].join('|');

  const cached = stdMaterialCache.get(key);
  if (cached) return cached;

  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: options?.metalness ?? 0.25,
    roughness: options?.roughness ?? 0.65,
    emissive: options?.emissive ?? 0x000000,
    emissiveIntensity: options?.emissiveIntensity ?? (options?.emissive ? 0.65 : 0),
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
    wireframe: options?.wireframe ?? false,
    side: options?.side ?? THREE.FrontSide,
  });
  stdMaterialCache.set(key, mat);
  return mat;
}
