import {
  EnemyArchetype,
  GameModeConfig,
  GameModeId,
  MapDefinition,
  WaveDefinition,
  WaveGroup,
} from '../types/game';

export const FROSTPUNK_MAPS: MapDefinition[] = [
  {
    id: 'the_crater',
    name: 'The Crater',
    realm: 'frostpunk',
    difficultyLabel: 'Intermediate',
    hasRailroad: true,
    description:
      'Circular snow bowl sheltering the central Coal Generator. Twin frozen roads and supply rail tracks spiral toward the core.',
    trackWidth: 42,
    generatorPos: { x: 600, y: 360 },
    railPaths: [
      [
        { x: 25, y: 215 },
        { x: 180, y: 215 },
        { x: 180, y: 605 },
        { x: 525, y: 605 },
        { x: 525, y: 425 },
        { x: 600, y: 425 },
      ],
      [
        { x: 1175, y: 505 },
        { x: 1020, y: 505 },
        { x: 1020, y: 120 },
        { x: 675, y: 120 },
        { x: 675, y: 295 },
        { x: 600, y: 295 },
      ],
    ],
    paths: [
      [
        { x: -20, y: 150 },
        { x: 240, y: 150 },
        { x: 240, y: 540 },
        { x: 460, y: 540 },
        { x: 460, y: 360 },
        { x: 600, y: 360 },
      ],
      [
        { x: 1220, y: 570 },
        { x: 960, y: 570 },
        { x: 960, y: 180 },
        { x: 740, y: 180 },
        { x: 740, y: 360 },
        { x: 600, y: 360 },
      ],
    ],
    zones: [
      {
        id: 'crater_north_ridge',
        type: 'Cliff',
        shape: 'rect',
        x: 365,
        y: 65,
        w: 220,
        h: 95,
        label: 'North Ice Shelf (+15% RNG)',
      },
      {
        id: 'crater_south_ridge',
        type: 'Cliff',
        shape: 'rect',
        x: 615,
        y: 555,
        w: 220,
        h: 95,
        label: 'South Glacier Rim (+15% RNG)',
      },
      {
        id: 'crater_ice_lagoon',
        type: 'DecorativeWater',
        shape: 'rect',
        x: 40,
        y: 295,
        w: 98,
        h: 185,
        waterStyle: 'ice',
        label: 'Frozen Ice Basin (Unbuildable)',
      },
      {
        id: 'crater_thermal_spring',
        type: 'DecorativeWater',
        shape: 'circle',
        x: 850,
        y: 450,
        r: 44,
        waterStyle: 'thermal',
        label: 'Geothermal Spring (Unbuildable)',
      },
    ],
    theme: {
      groundColor: '#DCE6F2',
      groundAccent: '#C5D5E8',
      roadColor: '#64748B',
      roadBorder: '#334155',
      waterColor: '#1E3A5F',
      cliffColor: '#94A3B8',
    },
  },
  {
    id: 'frozen_gorge',
    name: 'Frozen Gorge',
    realm: 'frostpunk',
    difficultyLabel: 'Hard',
    hasRailroad: true,
    description:
      'Winding frostbite canyon carved through jagged ice shelves with parallel Dreadnought supply rails. Hold the choke points before Storm Waves freeze your defenses.',
    trackWidth: 44,
    generatorPos: { x: 820, y: 360 },
    railPaths: [
      [
        { x: -10, y: 425 },
        { x: 255, y: 425 },
        { x: 255, y: 235 },
        { x: 520, y: 235 },
        { x: 520, y: 425 },
        { x: 760, y: 425 },
      ],
    ],
    paths: [
      [
        { x: -20, y: 360 },
        { x: 210, y: 360 },
        { x: 210, y: 285 },
        { x: 550, y: 285 },
        { x: 550, y: 360 },
        { x: 820, y: 360 },
      ],
    ],
    zones: [
      {
        id: 'gorge_west_bluff',
        type: 'Cliff',
        shape: 'rect',
        x: 310,
        y: 265,
        w: 155,
        h: 190,
        label: 'Gorge Overlook (+15% RNG)',
      },
      {
        id: 'gorge_east_shelf',
        type: 'Cliff',
        shape: 'rect',
        x: 610,
        y: 95,
        w: 175,
        h: 120,
        label: 'Frost Spire Bluff (+15% RNG)',
      },
      {
        id: 'gorge_glacial_river',
        type: 'DecorativeWater',
        shape: 'rect',
        x: 40,
        y: 500,
        w: 185,
        h: 150,
        waterStyle: 'ice',
        label: 'Frozen Riverbend (Unbuildable)',
      },
      {
        id: 'gorge_thermal_pool',
        type: 'DecorativeWater',
        shape: 'circle',
        x: 675,
        y: 405,
        r: 48,
        waterStyle: 'thermal',
        label: 'Thermal Pool (Unbuildable)',
      },
    ],
    theme: {
      groundColor: '#D6E2EE',
      groundAccent: '#BFD0E2',
      roadColor: '#475569',
      roadBorder: '#1E293B',
      waterColor: '#164E63',
      cliffColor: '#64748B',
    },
  },
];

export const FROSTPUNK_MODES: GameModeConfig[] = [
  {
    id: 'frost_standard',
    name: 'Frosthold',
    subtitle: '30 Waves · Bosses Wave 25 & 30 · Great Frost Lord',
    startingCash: 1150,
    startingBaseHp: 250,
    totalWaves: 30,
    hpMultiplier: 1.0,
    speedMultiplier: 1.0,
    goldReward: 1100,
    crystalReward: 95,
    description:
      'Protect the Coal Generator from arctic raids and Blizzard Storms ending with the Great Frost Lord on Wave 30.',
    bossName: 'Great Frost Lord',
  },
  {
    id: 'frost_survival',
    name: 'Whiteout Crisis',
    subtitle: '30 Waves · Bosses Wave 25 & 30 · Whiteout Leviathan',
    startingCash: 1650,
    startingBaseHp: 220,
    totalWaves: 30,
    hpMultiplier: 1.35,
    speedMultiplier: 1.05,
    goldReward: 2200,
    crystalReward: 240,
    description:
      'Brutal sub-zero expedition. Frequent Blizzards chill unheated towers while Leviathans assault the core.',
    bossName: 'Whiteout Leviathan',
  },
  {
    id: 'frost_endless',
    name: 'Endless Winter',
    subtitle: 'Infinite Storm Survival · Bosses Wave 25+',
    startingCash: 1850,
    startingBaseHp: 250,
    totalWaves: 0,
    hpMultiplier: 1.25,
    speedMultiplier: 1.04,
    goldReward: 220,
    crystalReward: 30,
    description:
      'Endless Frostpunk survival. Periodic Blizzards chill defenses while Frost Bosses emerge starting Wave 25.',
    bossName: 'Escalating Frost Lords',
  },
];

export const FROSTPUNK_ENEMIES: Record<string, EnemyArchetype> = {
  frozen_walker: {
    id: 'frozen_walker',
    name: 'Frostbitten Walker',
    hp: 68,
    speed: 44,
    cashReward: 22,
    baseDamage: 6,
    radius: 11,
    color: '#93C5FD',
    accentColor: '#E0F2FE',
    traits: ['FreezeImmune'],
    resistances: { Ice: 0.4 },
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    description: 'Frozen corpse marching toward the Coal Generator.',
  },
  frost_runner: {
    id: 'frost_runner',
    name: 'Ice Prowler',
    hp: 52,
    speed: 78,
    cashReward: 24,
    baseDamage: 7,
    radius: 10,
    color: '#38BDF8',
    accentColor: '#BAE6FD',
    traits: ['FreezeImmune'],
    resistances: { Ice: 0.4 },
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    description: 'Swift arctic rusher weaving across frozen drifts.',
  },
  ice_brute: {
    id: 'ice_brute',
    name: 'Glacier Brute',
    hp: 310,
    speed: 31,
    cashReward: 55,
    baseDamage: 16,
    radius: 15,
    color: '#1D4ED8',
    accentColor: '#93C5FD',
    traits: ['Armored', 'FreezeImmune'],
    resistances: { Bullet: 0.55, Explosive: 0.8 },
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    description: 'Encased in thick Frost Armor resisting Bullets; vulnerable to Fire & armor strip.',
  },
  blizzard_stalker: {
    id: 'blizzard_stalker',
    name: 'Blizzard Stalker',
    hp: 190,
    speed: 66,
    cashReward: 48,
    baseDamage: 12,
    radius: 12,
    color: '#64748B',
    accentColor: '#E2E8F0',
    traits: ['Stealth', 'FreezeImmune'],
    resistances: {},
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    description: 'Snow-camouflaged infiltrator revealed by Signal Flares, Scouts, or Torch Militia.',
  },
  frostbite_drone: {
    id: 'frostbite_drone',
    name: 'Cryo-Hawk Drone',
    hp: 340,
    speed: 68,
    cashReward: 70,
    baseDamage: 16,
    radius: 13,
    color: '#0369A1',
    accentColor: '#7DD3FC',
    traits: ['Flying', 'FreezeImmune'],
    resistances: {},
    attackType: 'single',
    attackDamage: 24,
    attackRange: 135,
    attackCooldown: 2.6,
    description: 'Airborne frost construct countered by Scout Balloons & Mountaineer Riflers.',
  },
  steam_raider: {
    id: 'steam_raider',
    name: 'Frost Raider',
    hp: 1150,
    speed: 40,
    cashReward: 120,
    baseDamage: 24,
    radius: 16,
    color: '#334155',
    accentColor: '#38BDF8',
    traits: ['Armored', 'FreezeImmune'],
    resistances: { Bullet: 0.45 },
    attackType: 'stun',
    attackDamage: 38,
    attackRange: 130,
    attackCooldown: 3.1,
    attackStun: 1.2,
    description: 'Armored frost marauder firing cryo-bolts that chill and stun towers.',
  },
  cryo_juggernaut: {
    id: 'cryo_juggernaut',
    name: 'Cryo Juggernaut',
    hp: 4400,
    speed: 28,
    cashReward: 280,
    baseDamage: 45,
    radius: 21,
    color: '#1E3A8A',
    accentColor: '#38BDF8',
    traits: ['Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.3, Explosive: 0.6 },
    attackType: 'aoe',
    attackDamage: 85,
    attackRange: 145,
    attackCooldown: 3.2,
    attackSplash: 75,
    unitAttackType: 'melee',
    unitAttackDamage: 260,
    unitAttackRange: 70,
    unitAttackCooldown: 1.8,
    description: 'Heavy frost-plated giant smashing towers and spreading Frost Chill.',
  },
  storm_wyvern: {
    id: 'storm_wyvern',
    name: 'Storm Wyvern',
    hp: 6200,
    speed: 52,
    cashReward: 380,
    baseDamage: 55,
    radius: 20,
    color: '#0C4A6E',
    accentColor: '#E0F2FE',
    traits: ['Flying', 'Armored', 'FreezeImmune'],
    resistances: { Bullet: 0.4, Melee: 0.1 },
    attackType: 'aoe',
    attackDamage: 95,
    attackRange: 170,
    attackCooldown: 2.9,
    attackSplash: 85,
    unitAttackType: 'ranged',
    unitAttackDamage: 220,
    unitAttackRange: 185,
    unitAttackCooldown: 2.0,
    description: 'Apex flying blizzard beast demanding Sky-Harpoon Gunships.',
  },
  boss_frost_colossus: {
    id: 'boss_frost_colossus',
    name: 'Frost Colossus',
    hp: 9400,
    speed: 30,
    cashReward: 1400,
    baseDamage: 140,
    radius: 28,
    color: '#1E40AF',
    accentColor: '#7DD3FC',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.4, Ice: 0.2 },
    attackType: 'aoe',
    attackDamage: 72,
    attackRange: 185,
    attackCooldown: 8.5,
    attackSplash: 105,
    unitAttackType: 'melee',
    unitAttackDamage: 320,
    unitAttackRange: 78,
    unitAttackCooldown: 1.65,
    description: 'Storm sub-boss radiating telegraphed Frost Chill blasts onto nearby unheated towers.',
  },
  boss_great_frost_lord: {
    id: 'boss_great_frost_lord',
    name: 'Great Frost Lord',
    hp: 40000,
    speed: 28,
    cashReward: 4200,
    baseDamage: 350,
    radius: 34,
    color: '#0F172A',
    accentColor: '#38BDF8',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.3, Explosive: 0.5, Ice: 0.15 },
    attackType: 'stun',
    attackDamage: 145,
    attackRange: 230,
    attackCooldown: 9.5,
    attackSplash: 130,
    attackStun: 1.4,
    unitAttackType: 'ranged',
    unitAttackDamage: 480,
    unitAttackRange: 215,
    unitAttackCooldown: 1.7,
    description: 'Sovereign of the Endless Storm firing telegraphed freezing shockwaves across the Crater.',
  },
  boss_whiteout_leviathan: {
    id: 'boss_whiteout_leviathan',
    name: 'Whiteout Leviathan',
    hp: 98000,
    speed: 27,
    cashReward: 9500,
    baseDamage: 999,
    radius: 38,
    color: '#1E1B4B',
    accentColor: '#E0F2FE',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.22, Explosive: 0.42, Ice: 0.1, Laser: 0.65 },
    attackType: 'aoe',
    attackDamage: 245,
    attackRange: 265,
    attackCooldown: 11.0,
    attackSplash: 155,
    attackStun: 1.4,
    unitAttackType: 'ranged',
    unitAttackDamage: 720,
    unitAttackRange: 235,
    unitAttackCooldown: 1.6,
    description: 'Colossal apocalyptic Frost Beast unleashing telegraphed cryo-slams against defense clusters.',
  },
};

export function generateFrostpunkWave(
  waveNumber: number,
  modeId: GameModeId,
  pathCount: number
): WaveDefinition {
  const groups: WaveGroup[] = [];
  const lane = (idx: number) => idx % Math.max(1, pathCount);
  const isStormWave = waveNumber % 5 === 0;

  if (waveNumber === 1) {
    groups.push({ enemyId: 'frozen_walker', count: 8, interval: 1.0, delay: 0, pathIndex: 0 });
  } else if (waveNumber === 2) {
    groups.push({ enemyId: 'frozen_walker', count: 10, interval: 0.9, delay: 0, pathIndex: lane(1) });
    groups.push({ enemyId: 'frost_runner', count: 4, interval: 0.9, delay: 3, pathIndex: 0 });
  } else if (waveNumber === 3) {
    groups.push({ enemyId: 'frost_runner', count: 9, interval: 0.7, delay: 0, pathIndex: 0 });
    groups.push({ enemyId: 'frozen_walker', count: 8, interval: 0.8, delay: 2, pathIndex: lane(1) });
  } else if (waveNumber === 4) {
    groups.push({ enemyId: 'ice_brute', count: 4, interval: 1.7, delay: 0, pathIndex: 0 });
    groups.push({ enemyId: 'blizzard_stalker', count: 5, interval: 1.0, delay: 2.5, pathIndex: lane(1) });
  } else {
    const scale = Math.max(1, waveNumber - 3);
    groups.push({
      enemyId: 'frozen_walker',
      count: 7 + Math.floor(scale * 1.2),
      interval: 0.5,
      delay: 0,
      pathIndex: 0,
    });
    groups.push({
      enemyId: 'frost_runner',
      count: 5 + Math.floor(scale * 0.9),
      interval: 0.55,
      delay: 1.5,
      pathIndex: lane(1),
    });
    groups.push({
      enemyId: 'ice_brute',
      count: 3 + Math.floor(scale * 0.75),
      interval: 1.15,
      delay: 2.5,
      pathIndex: 0,
    });
    if (waveNumber >= 6) {
      groups.push({
        enemyId: 'blizzard_stalker',
        count: 4 + Math.floor(scale * 0.65),
        interval: 0.85,
        delay: 2,
        pathIndex: lane(1),
      });
    }
    if (waveNumber >= 8) {
      groups.push({
        enemyId: 'frostbite_drone',
        count: 4 + Math.floor(scale * 0.6),
        interval: 0.9,
        delay: 3,
        pathIndex: 0,
      });
    }
    if (waveNumber >= 11) {
      groups.push({
        enemyId: 'steam_raider',
        count: 3 + Math.floor((waveNumber - 9) * 0.6),
        interval: 1.25,
        delay: 3.5,
        pathIndex: lane(1),
      });
    }
    if (waveNumber >= 14) {
      groups.push({
        enemyId: 'cryo_juggernaut',
        count: 2 + Math.floor((waveNumber - 12) * 0.45),
        interval: 1.8,
        delay: 4.5,
        pathIndex: 0,
      });
    }
    if (waveNumber >= 17) {
      groups.push({
        enemyId: 'storm_wyvern',
        count: 2 + Math.floor((waveNumber - 16) * 0.35),
        interval: 1.8,
        delay: 5.5,
        pathIndex: lane(1),
      });
    }
  }

  let bossAnnouncement: string | undefined;

  if (modeId !== 'frost_endless') {
    if (waveNumber === 25) {
      const subBoss =
        modeId === 'frost_survival' ? 'boss_great_frost_lord' : 'boss_frost_colossus';
      groups.push({ enemyId: subBoss, count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = `WAVE 25 — SUB-BOSS APPROACHING: ${FROSTPUNK_ENEMIES[subBoss].name}!`;
    } else if (waveNumber === 30) {
      const finalBoss =
        modeId === 'frost_survival' ? 'boss_whiteout_leviathan' : 'boss_great_frost_lord';
      groups.push({ enemyId: finalBoss, count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = `WAVE 30 — FINAL BOSS: ${FROSTPUNK_ENEMIES[finalBoss].name}!`;
    } else if (isStormWave) {
      bossAnnouncement = `STORM WAVE ${waveNumber} · -90°C BLIZZARD INBOUND!`;
    }
  } else if (waveNumber >= 25 && isStormWave) {
    let stormBoss = 'boss_frost_colossus';
    if (waveNumber >= 35) stormBoss = 'boss_whiteout_leviathan';
    else if (waveNumber >= 30) stormBoss = 'boss_great_frost_lord';

    groups.push({ enemyId: stormBoss, count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
    bossAnnouncement =
      waveNumber === 25
        ? `WAVE 25 — SUB-BOSS APPROACHING: ${FROSTPUNK_ENEMIES[stormBoss].name}!`
        : waveNumber === 30
          ? `WAVE 30 — FINAL BOSS: ${FROSTPUNK_ENEMIES[stormBoss].name}!`
          : `STORM WAVE ${waveNumber} · -90°C BOSS: ${FROSTPUNK_ENEMIES[stormBoss].name}!`;
  } else if (isStormWave) {
    bossAnnouncement = `STORM WAVE ${waveNumber} · -90°C BLIZZARD INBOUND!`;
  }

  return {
    waveNumber,
    groups,
    waveBonusCash: 165 + waveNumber * 45,
    bossAnnouncement,
  };
}
