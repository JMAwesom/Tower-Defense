import { MapDefinition } from '../types/game';

// Logical canvas arena dimensions: 1200 x 720
export const ARENA_WIDTH = 1200;
export const ARENA_HEIGHT = 720;

export const MAPS: MapDefinition[] = [
  {
    id: 'military_outpost',
    name: 'Military Outpost',
    difficultyLabel: 'Beginner',
    description: 'Long winding GDA supply highway with a central tactical river basin for Naval vessels and sniper ridge plateaus.',
    trackWidth: 44,
    paths: [
      [
        { x: -20, y: 140 },
        { x: 260, y: 140 },
        { x: 260, y: 420 },
        { x: 110, y: 420 },
        { x: 110, y: 600 },
        { x: 540, y: 600 },
        { x: 540, y: 200 },
        { x: 820, y: 200 },
        { x: 820, y: 560 },
        { x: 1050, y: 560 },
        { x: 1050, y: 280 },
        { x: 1220, y: 280 },
      ],
    ],
    zones: [
      { id: 'river_basin', type: 'Naval', shape: 'rect', x: 585, y: 270, w: 195, h: 260, label: 'Supply River' },
      { id: 'north_ridge', type: 'Cliff', shape: 'rect', x: 330, y: 55, w: 155, h: 105, label: 'North Ridge (+15% Range)' },
      { id: 'west_bastion', type: 'Cliff', shape: 'rect', x: 315, y: 255, w: 165, h: 110, label: 'Central Bluff (+15% Range)' },
      { id: 'east_overwatch', type: 'Cliff', shape: 'rect', x: 895, y: 75, w: 175, h: 115, label: 'East Overwatch (+15% Range)' },
    ],
    theme: {
      groundColor: '#16221C',
      groundAccent: '#1D2D25',
      roadColor: '#374151',
      roadBorder: '#1F2937',
      waterColor: '#0E4A6D',
      cliffColor: '#334155',
    },
  },
  {
    id: 'pacifica_ruins',
    name: 'Pacifica Ruins',
    difficultyLabel: 'Intermediate',
    description: 'Twin split canyon routes converging into a coastal bay built for Warships, Golden Warships, and crossfire batteries.',
    trackWidth: 40,
    paths: [
      [
        { x: -20, y: 170 },
        { x: 340, y: 170 },
        { x: 340, y: 340 },
        { x: 640, y: 340 },
        { x: 640, y: 190 },
        { x: 960, y: 190 },
        { x: 960, y: 360 },
        { x: 1220, y: 360 },
      ],
      [
        { x: -20, y: 550 },
        { x: 340, y: 550 },
        { x: 340, y: 340 },
        { x: 640, y: 340 },
        { x: 640, y: 190 },
        { x: 960, y: 190 },
        { x: 960, y: 360 },
        { x: 1220, y: 360 },
      ],
    ],
    zones: [
      { id: 'pacifica_bay', type: 'Naval', shape: 'rect', x: 690, y: 390, w: 455, h: 270, label: 'Pacifica Ocean Bay' },
      { id: 'south_reef', type: 'Naval', shape: 'rect', x: 40, y: 240, w: 230, h: 220, label: 'West Lagoon' },
      { id: 'temple_cliff_n', type: 'Cliff', shape: 'rect', x: 420, y: 65, w: 185, h: 120, label: 'Temple Cliff (+15% Range)' },
      { id: 'temple_cliff_s', type: 'Cliff', shape: 'rect', x: 415, y: 470, w: 195, h: 135, label: 'Ruin Plateau (+15% Range)' },
    ],
    theme: {
      groundColor: '#192226',
      groundAccent: '#212D32',
      roadColor: '#4B443B',
      roadBorder: '#2C2722',
      waterColor: '#0C4A6E',
      cliffColor: '#3F3F46',
    },
  },
  {
    id: 'castellan_reach',
    name: 'Castellan Reach',
    difficultyLabel: 'Nightmare',
    description: 'Compact obsidian fortress killbox with shorter lanes, high-ground battlements, and a fortified moat for late-game Nightmare bosses.',
    trackWidth: 42,
    paths: [
      [
        { x: -20, y: 350 },
        { x: 240, y: 350 },
        { x: 240, y: 140 },
        { x: 620, y: 140 },
        { x: 620, y: 560 },
        { x: 940, y: 560 },
        { x: 940, y: 260 },
        { x: 1220, y: 260 },
      ],
    ],
    zones: [
      { id: 'castle_moat', type: 'Naval', shape: 'rect', x: 695, y: 100, w: 195, h: 355, label: 'Fortress Canal' },
      { id: 'west_battlement', type: 'Cliff', shape: 'rect', x: 45, y: 95, w: 140, h: 165, label: 'West Battlement (+15% Range)' },
      { id: 'central_keep', type: 'Cliff', shape: 'rect', x: 315, y: 225, w: 235, h: 235, label: 'Castellan Keep (+15% Range)' },
      { id: 'south_bastion', type: 'Cliff', shape: 'rect', x: 315, y: 525, w: 220, h: 125, label: 'South Watch (+15% Range)' },
    ],
    theme: {
      groundColor: '#18141E',
      groundAccent: '#221C2B',
      roadColor: '#312E3B',
      roadBorder: '#1B1824',
      waterColor: '#163859',
      cliffColor: '#3B3448',
    },
  },
  {
    id: 'oil_rig_delta',
    name: 'Oil Rig Delta',
    difficultyLabel: 'Hard',
    description: 'Offshore GDA drilling platform surrounded by deep open sea, ideal for massed Naval task forces and Air squadrons.',
    trackWidth: 40,
    paths: [
      [
        { x: -20, y: 220 },
        { x: 320, y: 220 },
        { x: 320, y: 510 },
        { x: 860, y: 510 },
        { x: 860, y: 220 },
        { x: 1220, y: 220 },
      ],
    ],
    zones: [
      { id: 'north_ocean', type: 'Naval', shape: 'rect', x: 385, y: 35, w: 420, h: 190, label: 'North Sea' },
      { id: 'south_ocean', type: 'Naval', shape: 'rect', x: 35, y: 320, w: 230, h: 350, label: 'West Trench' },
      { id: 'east_ocean', type: 'Naval', shape: 'rect', x: 920, y: 315, w: 245, h: 355, label: 'East Deepwater' },
      { id: 'rig_helipad', type: 'Cliff', shape: 'rect', x: 430, y: 285, w: 320, h: 165, label: 'Rig Command Deck (+15% Range)' },
    ],
    theme: {
      groundColor: '#1E293B',
      groundAccent: '#263449',
      roadColor: '#475569',
      roadBorder: '#0F172A',
      waterColor: '#0A3B5C',
      cliffColor: '#334155',
    },
  },
  {
    id: 'military_rail_outpost',
    name: 'Military Rail Outpost',
    difficultyLabel: 'Hard',
    hasRailroad: true,
    description:
      'GDA armored rail depot featuring heavy steel supply tracks running parallel to the main highway—the only Standard TDX frontline supporting rail-bound Dreadnoughts.',
    trackWidth: 42,
    paths: [
      [
        { x: -20, y: 170 },
        { x: 320, y: 170 },
        { x: 320, y: 520 },
        { x: 740, y: 520 },
        { x: 740, y: 210 },
        { x: 1030, y: 210 },
        { x: 1030, y: 420 },
        { x: 1220, y: 420 },
      ],
    ],
    railPaths: [
      [
        { x: -20, y: 105 },
        { x: 390, y: 105 },
        { x: 390, y: 455 },
        { x: 675, y: 455 },
        { x: 675, y: 145 },
        { x: 1105, y: 145 },
        { x: 1105, y: 355 },
        { x: 1220, y: 355 },
      ],
    ],
    zones: [
      { id: 'rail_canal', type: 'Naval', shape: 'rect', x: 785, y: 300, w: 185, h: 250, label: 'Freight Canal' },
      { id: 'yard_overwatch', type: 'Cliff', shape: 'rect', x: 430, y: 215, w: 190, h: 120, label: 'Depot Tower (+15% Range)' },
      { id: 'west_turret_ridge', type: 'Cliff', shape: 'rect', x: 65, y: 285, w: 180, h: 130, label: 'West Siding Ridge (+15% Range)' },
    ],
    theme: {
      groundColor: '#1B2128',
      groundAccent: '#252C35',
      roadColor: '#3B424D',
      roadBorder: '#1E232B',
      waterColor: '#0C4A6E',
      cliffColor: '#334155',
    },
  },
];

export function getMapById(id: string): MapDefinition {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}
