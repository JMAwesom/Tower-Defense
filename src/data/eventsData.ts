import {
  EnemyArchetype,
  EventDefinition,
  EventDifficulty,
  EventId,
  MapDefinition,
  WaveDefinition,
  WaveGroup,
} from '../types/game';

export const EVENTS_LIST: EventDefinition[] = [
  {
    id: 'event_red_dawn',
    name: 'Operation: Red Dawn',
    subtitle: 'Nuclear Fallout · 30 Waves · Boss: General Fallout',
    themeLabel: 'NUCLEAR FALLOUT',
    realm: 'standard',
    mapId: 'event_red_dawn',
    totalWaves: 30,
    bossName: 'General Fallout',
    rewardTowerId: 'bio_purifier',
    description:
      'Defend a shattered highway overpass & GDA missile silo amidst glowing nuclear craters. Moving Radiation Clouds melt defenses unless cleansed while mutated legions regenerate.',
    mechanicBullets: [
      'Moving Radiation Clouds deal Radiation DoT unless cleansed by Medics, Shield Towers, or Bio-Purifier.',
      'Mutated enemies regenerate HP rapidly unless hit by Fire, Laser, or Anti-Heal.',
      'Wave 25 Sub-Boss Fallout Juggernaut Alpha & Wave 30 Boss General Fallout locking 4s Mini-Nuke reticles!',
    ],
    accentColor: '#84CC16',
    badgeColor: '#EF4444',
    normalRewards: { gold: 1800, crystals: 160 },
    nightmareRewards: { gold: 4200, crystals: 420 },
  },
  {
    id: 'event_iron_empire',
    name: 'Siege of the Iron Empire',
    subtitle: 'Sky-Armada · 30 Waves · Boss: Sky-Kaiser Flagship',
    themeLabel: 'SKY-ARMADA',
    realm: 'standard',
    mapId: 'event_iron_empire',
    totalWaves: 30,
    bossName: 'The Sky-Kaiser Flagship',
    rewardTowerId: 'quad_flak_walker',
    description:
      'Suspended brass sky-fortresses above the clouds linked by tight steel bridges. Heavy anti-air coverage is mandatory as Steampunk Zeppelins drop paratroopers mid-bridge.',
    mechanicBullets: [
      'Massive open Air space favors Helicopters, Jets & AA batteries around tight bridge chokes.',
      'Armored Steampunk Zeppelins fly shortcuts and paradrop Clockwork Paratroopers onto middle bridges.',
      'Wave 25 Sub-Boss Dreadnought Zeppelin & Wave 30 Sky-Kaiser Flagship unleashing telegraphed flak broadsides.',
    ],
    accentColor: '#F59E0B',
    badgeColor: '#0EA5E9',
    normalRewards: { gold: 1950, crystals: 175 },
    nightmareRewards: { gold: 4500, crystals: 460 },
  },
  {
    id: 'event_hollowed',
    name: 'Night of the Hollowed',
    subtitle: 'Supernatural Eclipse · 30 Waves · Boss: The Hollow Warden',
    themeLabel: 'SUPERNATURAL ECLIPSE',
    realm: 'standard',
    mapId: 'event_hollowed',
    totalWaves: 30,
    bossName: 'The Hollow Warden',
    rewardTowerId: 'soul_harbinger',
    description:
      'Midnight Gothic cathedral courtyard shrouded in cursed mist. Ignite Ancient Lantern Pylons during Blood Eclipses to keep your towers from losing 30% range.',
    mechanicBullets: [
      'Periodic Blood Eclipse cuts tower range by 30% unless near an ignited Ancient Lantern Pylon.',
      'Click Lantern Pylons on the map (or HUD quick-ignite) to light them with Cash.',
      'Wave 25 Sub-Boss Hollowed Vanguard & Wave 30 Hollow Warden teleporting and casting Dread Curses.',
    ],
    accentColor: '#A855F7',
    badgeColor: '#EC4899',
    normalRewards: { gold: 2100, crystals: 190 },
    nightmareRewards: { gold: 4800, crystals: 500 },
  },
  {
    id: 'event_great_whiteout',
    name: 'The Great Whiteout (-120°C)',
    subtitle: 'Frostpunk Blizzard · 30 Waves · Boss: Permafrost Leviathan',
    themeLabel: 'FROSTPUNK APOCALYPSE',
    realm: 'frostpunk',
    mapId: 'event_great_whiteout',
    totalWaves: 30,
    bossName: 'The Permafrost Leviathan',
    rewardTowerId: 'thermal_mortar',
    description:
      'Fractured glacier valley housing a Twin-Core Generator & supply Railroad. Escalating -120°C storms freeze towers while allied Coal Sleds fight to stabilize the core.',
    mechanicBullets: [
      '3-Stage Escalating Cold (-40°C → -80°C → -120°C) intensifies Frost Chill buildup.',
      'Allied Coal Sled Convoys cross a side path toward the Generator—protect them for Cash & lower Overdrive Risk!',
      'Wave 25 Sub-Boss Frost Colossus & Wave 30 Permafrost Leviathan. Unlocks Thermal Mortar for BOTH Frostpunk & Standard TDX!',
    ],
    accentColor: '#38BDF8',
    badgeColor: '#F97316',
    normalRewards: { gold: 2400, crystals: 240 },
    nightmareRewards: { gold: 5600, crystals: 620 },
  },
  {
    id: 'event_paradox_protocol',
    name: 'Paradox Protocol',
    subtitle: 'Time-Collapse Rush · 30 Waves · Boss: Chronos Apex',
    themeLabel: 'TEMPORAL COLLAPSE',
    realm: 'standard',
    mapId: 'event_paradox_protocol',
    totalWaves: 30,
    bossName: 'Chronos Apex',
    rewardTowerId: 'chrono_sentinel',
    description:
      'Shattered spacetime arena colliding a Modern City street, WW1 Mud Trench with Railroad siding, and Neon Cyber Grid. Every 5 waves shifts the era and spawns Temporal Anomalies.',
    mechanicBullets: [
      'Includes a WW1 Trench Railroad siding enabling Dreadnoughts on Standard TDX.',
      'Every 5 waves, a Time Rift shifts era (Industrial Surge → WW1 Artillery Blitz → Future Cyber Rush) & spawns Haste/Slow-Mo fields.',
      'Wave 25 Sub-Boss Apex Echo & Wave 30 Boss Chronos Apex channeling a 4s Time Rewind (+20% HP unless stunned)!',
    ],
    accentColor: '#22D3EE',
    badgeColor: '#FACC15',
    normalRewards: { gold: 2800, crystals: 300 },
    nightmareRewards: { gold: 6500, crystals: 750 },
  },
  {
    id: 'event_armageddon',
    name: 'Siege of Sector Armageddon',
    subtitle: 'Ork Waaagh! · 30 Waves · Bosses: Deff Dread & Mega-Warboss',
    themeLabel: 'WAAAGH! ARMAGEDDON',
    realm: 'standard',
    mapId: 'event_armageddon',
    totalWaves: 30,
    bossName: 'The Mega-Warboss',
    rewardTowerId: 'imperial_bastion',
    bonusRewardTowerIds: ['astartes_strike_beacon'],
    description:
      'Scorched Hive Sector trenches under Ork siege. Hold the Vox-Relay spine while Greenskin stompas and fighta-bommas batter the Imperial lines.',
    mechanicBullets: [
      'Ork Boyz and Squigs swarm the trench in early waves; Stompas join from wave 8 and Fighta-Bommas dive in from wave 14.',
      'Cliff bastions give +15% range for towers placed on them; the Acid Sump blocks placement on the Naval basin.',
      'Wave 25 Sub-Boss Deff Dread & Wave 30 Final Boss Mega-Warboss. Victory unlocks the Imperial Bastion and Astartes Strike Beacon.',
    ],
    accentColor: '#D4AF37',
    badgeColor: '#B91C1C',
    normalRewards: { gold: 3000, crystals: 320 },
    nightmareRewards: { gold: 7000, crystals: 820 },
  },
];

export const EVENT_MAPS: MapDefinition[] = [
  {
    id: 'event_red_dawn',
    name: 'Red Dawn Ground Zero',
    realm: 'standard',
    eventId: 'event_red_dawn',
    difficultyLabel: 'Nightmare',
    description: 'Ruined highway overpass & GDA missile silo ringed by irradiated green fallout craters.',
    trackWidth: 44,
    paths: [
      [
        { x: -20, y: 185 },
        { x: 300, y: 185 },
        { x: 300, y: 525 },
        { x: 585, y: 525 },
        { x: 585, y: 155 },
        { x: 885, y: 155 },
        { x: 885, y: 470 },
        { x: 1220, y: 470 },
      ],
    ],
    zones: [
      { id: 'red_dawn_overpass', type: 'Cliff', shape: 'rect', x: 355, y: 245, w: 175, h: 170, label: 'Broken Overpass (+15% RNG)' },
      { id: 'red_dawn_silo_deck', type: 'Cliff', shape: 'rect', x: 650, y: 280, w: 175, h: 150, label: 'Silo Gantry (+15% RNG)' },
      { id: 'red_dawn_coolant', type: 'Naval', shape: 'rect', x: 940, y: 125, w: 205, h: 215, label: 'Coolant Reservoir' },
    ],
    theme: {
      groundColor: '#26211A',
      groundAccent: '#332C21',
      roadColor: '#3F3A34',
      roadBorder: '#1E1B18',
      waterColor: '#2C4A22',
      cliffColor: '#52525B',
    },
  },
  {
    id: 'event_iron_empire',
    name: 'Aether Sky-Citadel',
    realm: 'standard',
    eventId: 'event_iron_empire',
    difficultyLabel: 'Hard',
    description: 'Floating sky-fortresses linked by narrow brass & steel skybridges above golden cloudbanks.',
    trackWidth: 40,
    paths: [
      [
        { x: -20, y: 360 },
        { x: 250, y: 360 },
        { x: 250, y: 175 },
        { x: 600, y: 175 },
        { x: 600, y: 545 },
        { x: 930, y: 545 },
        { x: 930, y: 360 },
        { x: 1220, y: 360 },
      ],
      [
        { x: -20, y: 360 },
        { x: 250, y: 360 },
        { x: 930, y: 360 },
        { x: 1220, y: 360 },
      ],
    ],
    zones: [
      { id: 'sky_west_spire', type: 'Cliff', shape: 'rect', x: 325, y: 225, w: 195, h: 100, label: 'West Sky-Bastion (+15% RNG)' },
      { id: 'sky_east_spire', type: 'Cliff', shape: 'rect', x: 675, y: 395, w: 195, h: 100, label: 'East Flak Tower (+15% RNG)' },
      { id: 'sky_basin', type: 'Naval', shape: 'rect', x: 45, y: 465, w: 190, h: 170, label: 'Cloud-Condenser Dock' },
    ],
    theme: {
      groundColor: '#1E293B',
      groundAccent: '#334155',
      roadColor: '#785A28',
      roadBorder: '#453214',
      waterColor: '#0284C7',
      cliffColor: '#92400E',
    },
  },
  {
    id: 'event_hollowed',
    name: 'Hollowed Cathedral',
    realm: 'standard',
    eventId: 'event_hollowed',
    difficultyLabel: 'Nightmare',
    description: 'Midnight Gothic graveyard & cathedral courtyard guarded by Ancient Lantern Pylons.',
    trackWidth: 42,
    lanternPylons: [
      { x: 315, y: 255 },
      { x: 615, y: 385 },
      { x: 920, y: 245 },
    ],
    paths: [
      [
        { x: -20, y: 540 },
        { x: 220, y: 540 },
        { x: 220, y: 170 },
        { x: 520, y: 170 },
        { x: 520, y: 540 },
        { x: 820, y: 540 },
        { x: 820, y: 170 },
        { x: 1070, y: 170 },
        { x: 1070, y: 360 },
        { x: 1220, y: 360 },
      ],
    ],
    zones: [
      { id: 'crypt_ridge_w', type: 'Cliff', shape: 'rect', x: 290, y: 320, w: 165, h: 160, label: 'Bell Tower Bluff (+15% RNG)' },
      { id: 'crypt_ridge_e', type: 'Cliff', shape: 'rect', x: 590, y: 185, w: 165, h: 135, label: 'Choir Balcony (+15% RNG)' },
      { id: 'crypt_moat', type: 'Naval', shape: 'rect', x: 880, y: 420, w: 195, h: 190, label: 'Cursed Canal' },
    ],
    theme: {
      groundColor: '#120F1C',
      groundAccent: '#1D172E',
      roadColor: '#2E293B',
      roadBorder: '#13101B',
      waterColor: '#311042',
      cliffColor: '#433859',
    },
  },
  {
    id: 'event_great_whiteout',
    name: 'Twin-Core Glacier (-120°C)',
    realm: 'frostpunk',
    eventId: 'event_great_whiteout',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description:
      'Fractured glacier valley around a Twin-Core Coal Generator with supply Railroad tracks and Coal Sled routes.',
    trackWidth: 44,
    generatorPos: { x: 600, y: 360 },
    railPaths: [
      [
        { x: 35, y: 215 },
        { x: 190, y: 215 },
        { x: 190, y: 595 },
        { x: 525, y: 595 },
        { x: 525, y: 425 },
        { x: 600, y: 425 },
      ],
      [
        { x: 1165, y: 505 },
        { x: 1010, y: 505 },
        { x: 1010, y: 125 },
        { x: 675, y: 125 },
        { x: 675, y: 295 },
        { x: 600, y: 295 },
      ],
    ],
    paths: [
      [
        { x: -20, y: 145 },
        { x: 255, y: 145 },
        { x: 255, y: 530 },
        { x: 460, y: 530 },
        { x: 460, y: 360 },
        { x: 600, y: 360 },
      ],
      [
        { x: 1220, y: 575 },
        { x: 945, y: 575 },
        { x: 945, y: 185 },
        { x: 740, y: 185 },
        { x: 740, y: 360 },
        { x: 600, y: 360 },
      ],
    ],
    zones: [
      { id: 'whiteout_n_cliff', type: 'Cliff', shape: 'rect', x: 355, y: 60, w: 230, h: 95, label: 'Glacier Crest (+15% RNG)' },
      { id: 'whiteout_s_cliff', type: 'Cliff', shape: 'rect', x: 615, y: 565, w: 230, h: 95, label: 'Twin-Core Ridge (+15% RNG)' },
    ],
    theme: {
      groundColor: '#CFE1F2',
      groundAccent: '#B5CEE8',
      roadColor: '#475569',
      roadBorder: '#1E293B',
      waterColor: '#0E4A6D',
      cliffColor: '#7C93AA',
    },
  },
  {
    id: 'event_paradox_protocol',
    name: 'Chronos Fracture Arena',
    realm: 'standard',
    eventId: 'event_paradox_protocol',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description:
      'Fractured spacetime colliding a Modern City street, WW1 Mud Trench (with Railroad siding!), and Neon Cyber Grid.',
    trackWidth: 42,
    railPaths: [
      [
        { x: 360, y: 100 },
        { x: 810, y: 100 },
        { x: 810, y: 440 },
      ],
    ],
    paths: [
      [
        { x: -20, y: 195 },
        { x: 300, y: 195 },
        { x: 300, y: 540 },
        { x: 600, y: 540 },
        { x: 600, y: 185 },
        { x: 910, y: 185 },
        { x: 910, y: 515 },
        { x: 1220, y: 515 },
      ],
    ],
    zones: [
      { id: 'paradox_city_roof', type: 'Cliff', shape: 'rect', x: 55, y: 315, w: 185, h: 145, label: 'Metro Skyscraper (+15% RNG)' },
      { id: 'paradox_trench_bunker', type: 'Cliff', shape: 'rect', x: 375, y: 270, w: 165, h: 170, label: 'WW1 Artillery Bastion (+15% RNG)' },
      { id: 'paradox_cyber_core', type: 'Cliff', shape: 'rect', x: 965, y: 130, w: 180, h: 160, label: 'Neon Relay Spire (+15% RNG)' },
      { id: 'paradox_rift_pool', type: 'Naval', shape: 'rect', x: 645, y: 265, w: 135, h: 195, label: 'Chrono Coolant Basin' },
    ],
    theme: {
      groundColor: '#161B26',
      groundAccent: '#232838',
      roadColor: '#374151',
      roadBorder: '#06B6D4',
      waterColor: '#0E7490',
      cliffColor: '#334155',
    },
  },
  {
    id: 'event_armageddon',
    name: 'Hive Trenches of Armageddon',
    realm: 'standard',
    eventId: 'event_armageddon',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description:
      'Scorched Hive Sector trench network with a Vox-Relay spine, Ork scrap-bastions, and an Imperial supply railway along the south edge.',
    trackWidth: 42,
    railPaths: [
      [
        { x: 40, y: 660 },
        { x: 1180, y: 660 },
      ],
    ],
    paths: [
      [
        { x: -20, y: 140 },
        { x: 260, y: 140 },
        { x: 260, y: 560 },
        { x: 520, y: 560 },
        { x: 520, y: 300 },
        { x: 760, y: 300 },
        { x: 760, y: 150 },
        { x: 1000, y: 150 },
        { x: 1000, y: 520 },
        { x: 1220, y: 520 },
      ],
    ],
    zones: [
      { id: 'armageddon_hive_spire', type: 'Cliff', shape: 'rect', x: 300, y: 250, w: 180, h: 160, label: 'Hive Spire (+15% RNG)' },
      { id: 'armageddon_scrap_bastion', type: 'Cliff', shape: 'rect', x: 790, y: 360, w: 180, h: 110, label: 'Ork Scrap Bastion (+15% RNG)' },
      { id: 'armageddon_acid_sump', type: 'Naval', shape: 'rect', x: 1050, y: 200, w: 160, h: 150, label: 'Acid Sump' },
    ],
    theme: {
      groundColor: '#1C1A17',
      groundAccent: '#2A2622',
      roadColor: '#4A4036',
      roadBorder: '#24201B',
      waterColor: '#3F4A1E',
      cliffColor: '#5B5149',
    },
  },
];

export const EVENT_ENEMIES: Record<string, EnemyArchetype> = {
  // Event 1: Red Dawn
  mutated_stalker: {
    id: 'mutated_stalker',
    name: 'Mutated Stalker',
    hp: 210,
    speed: 62,
    cashReward: 42,
    baseDamage: 12,
    radius: 12,
    color: '#65A30D',
    accentColor: '#BEF264',
    traits: ['Stealth'],
    resistances: { Bullet: 0.75 },
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    regenPerSec: 26,
    description: 'Irradiated mutant that regenerates HP unless hit by Fire, Laser, or Anti-Heal.',
  },
  rad_juggernaut: {
    id: 'rad_juggernaut',
    name: 'Fallout Juggernaut',
    hp: 3600,
    speed: 32,
    cashReward: 260,
    baseDamage: 38,
    radius: 20,
    color: '#3F6212',
    accentColor: '#A3E635',
    traits: ['Armored', 'StunImmune'],
    resistances: { Bullet: 0.4, Explosive: 0.65 },
    attackType: 'aoe',
    attackDamage: 65,
    attackRange: 145,
    attackCooldown: 3.1,
    attackSplash: 70,
    regenPerSec: 120,
    description: 'Armored nuclear monstrosity regenerating rapidly without Fire/Anti-Heal suppression.',
  },
  boss_general_fallout: {
    id: 'boss_general_fallout',
    name: 'General Fallout',
    hp: 56000,
    speed: 27,
    cashReward: 5500,
    baseDamage: 999,
    radius: 34,
    color: '#365314',
    accentColor: '#EF4444',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.35, Explosive: 0.45 },
    attackType: 'aoe',
    attackDamage: 140,
    attackRange: 235,
    attackCooldown: 9.5,
    attackSplash: 120,
    regenPerSec: 260,
    description: 'Nuclear warlord locking 4s Target Reticles onto high-DPS clusters before dropping Mini-Nukes!',
  },

  // Event 2: Iron Empire
  clockwork_paratrooper: {
    id: 'clockwork_paratrooper',
    name: 'Clockwork Paratrooper',
    hp: 460,
    speed: 68,
    cashReward: 65,
    baseDamage: 16,
    radius: 13,
    color: '#B45309',
    accentColor: '#FDE68A',
    traits: ['Armored'],
    resistances: { Bullet: 0.65 },
    attackType: 'single',
    attackDamage: 28,
    attackRange: 125,
    attackCooldown: 2.7,
    description: 'Brass automaton paratrooper dropped onto skybridges by Steampunk Zeppelins.',
  },
  steampunk_zeppelin: {
    id: 'steampunk_zeppelin',
    name: 'Steampunk Zeppelin',
    hp: 4200,
    speed: 44,
    cashReward: 340,
    baseDamage: 48,
    radius: 23,
    color: '#78350F',
    accentColor: '#38BDF8',
    traits: ['Flying', 'Armored'],
    resistances: { Bullet: 0.55, Melee: 0.1 },
    attackType: 'aoe',
    attackDamage: 75,
    attackRange: 175,
    attackCooldown: 3.0,
    attackSplash: 75,
    description: 'Armored skyship flying above bridges and paradropping Clockwork Paratroopers.',
  },
  iron_fighter_escort: {
    id: 'iron_fighter_escort',
    name: 'Imperial Sky-Fighter',
    hp: 950,
    speed: 92,
    cashReward: 95,
    baseDamage: 20,
    radius: 14,
    color: '#991B1B',
    accentColor: '#FBBF24',
    traits: ['Flying'],
    resistances: { Explosive: 0.7 },
    attackType: 'single',
    attackDamage: 35,
    attackRange: 155,
    attackCooldown: 2.2,
    description: 'Fast escort biplane launched from the Sky-Kaiser Flagship.',
  },
  boss_sky_kaiser: {
    id: 'boss_sky_kaiser',
    name: 'The Sky-Kaiser Flagship',
    hp: 62000,
    speed: 26,
    cashReward: 6000,
    baseDamage: 999,
    radius: 36,
    color: '#451A03',
    accentColor: '#F59E0B',
    traits: ['Boss', 'Flying', 'Armored', 'StunImmune'],
    resistances: { Bullet: 0.35, Explosive: 0.5 },
    attackType: 'aoe',
    attackDamage: 155,
    attackRange: 255,
    attackCooldown: 9.0,
    attackSplash: 135,
    description: 'Colossal dreadnought airship firing telegraphed flak broadsides and launching Imperial Sky-Fighters.',
  },

  // Event 3: Night of the Hollowed
  spectral_echo: {
    id: 'spectral_echo',
    name: 'Spectral Echo',
    hp: 260,
    speed: 96,
    cashReward: 38,
    baseDamage: 14,
    radius: 11,
    color: '#A855F7',
    accentColor: '#F3E8FF',
    traits: ['Stealth'],
    resistances: { Bullet: 0.6 },
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    description: 'Swift stealth phantom bursting from fallen Hollowed knights.',
  },
  hollow_knight: {
    id: 'hollow_knight',
    name: 'Hollowed Sentinel',
    hp: 2900,
    speed: 35,
    cashReward: 210,
    baseDamage: 35,
    radius: 19,
    color: '#3B0764',
    accentColor: '#C084FC',
    traits: ['Armored'],
    resistances: { Bullet: 0.45, Explosive: 0.7 },
    attackType: 'single',
    attackDamage: 55,
    attackRange: 135,
    attackCooldown: 2.8,
    spawnsOnDeathId: 'spectral_echo',
    spawnsOnDeathCount: 2,
    description: 'Cursed iron knight that releases 2 Stealth Spectral Echoes upon destruction.',
  },
  boss_hollow_warden: {
    id: 'boss_hollow_warden',
    name: 'The Hollow Warden',
    hp: 60000,
    speed: 29,
    cashReward: 6200,
    baseDamage: 999,
    radius: 34,
    color: '#1E1B4B',
    accentColor: '#E879F9',
    traits: ['Boss', 'Stealth', 'Armored', 'StunImmune'],
    resistances: { Bullet: 0.35, Fire: 0.65 },
    attackType: 'stun',
    attackDamage: 130,
    attackRange: 230,
    attackCooldown: 9.5,
    attackSplash: 125,
    attackStun: 1.1,
    spawnsOnDeathId: 'spectral_echo',
    spawnsOnDeathCount: 5,
    description: 'Eclipse specter that teleports forward, summons shadows, and afflicts towers with Dread Curses.',
  },

  // Event 4: Great Whiteout
  blizzard_golem: {
    id: 'blizzard_golem',
    name: 'Blizzard Golem',
    hp: 4200,
    speed: 30,
    cashReward: 320,
    baseDamage: 48,
    radius: 22,
    color: '#1D4ED8',
    accentColor: '#E0F2FE',
    traits: ['Armored', 'FreezeImmune', 'StunImmune'],
    resistances: { Bullet: 0.25, Ice: 0.1 },
    attackType: 'aoe',
    attackDamage: 70,
    attackRange: 150,
    attackCooldown: 3.6,
    attackSplash: 85,
    description: 'Living glacier summoned during -120°C storms. Vulnerable to Fire and Thermal Mortar.',
  },
  boss_permafrost_leviathan: {
    id: 'boss_permafrost_leviathan',
    name: 'The Permafrost Leviathan',
    hp: 88000,
    speed: 26,
    cashReward: 8500,
    baseDamage: 999,
    radius: 38,
    color: '#0F172A',
    accentColor: '#7DD3FC',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.25, Explosive: 0.45, Ice: 0.05 },
    attackType: 'aoe',
    attackDamage: 190,
    attackRange: 260,
    attackCooldown: 10.5,
    attackSplash: 150,
    attackStun: 1.3,
    description: 'Extinguishes nearby Steam Hubs briefly and summons Blizzard Golems amidst -120°C winds.',
  },

  // Event 5: Paradox Protocol
  ww1_stormtrooper: {
    id: 'ww1_stormtrooper',
    name: 'Paradox Storm-Battery',
    hp: 2600,
    speed: 44,
    cashReward: 195,
    baseDamage: 32,
    radius: 17,
    color: '#57534E',
    accentColor: '#F59E0B',
    traits: ['Armored'],
    resistances: { Bullet: 0.45, Explosive: 0.7 },
    attackType: 'aoe',
    attackDamage: 72,
    attackRange: 185,
    attackCooldown: 2.9,
    attackSplash: 70,
    description: 'WW1 temporal shock-trooper shelling towers from range during Artillery Blitz rifts.',
  },
  cyber_drone_elite: {
    id: 'cyber_drone_elite',
    name: 'Chrono-Cyber Interceptor',
    hp: 1950,
    speed: 88,
    cashReward: 180,
    baseDamage: 28,
    radius: 16,
    color: '#0E7490',
    accentColor: '#22D3EE',
    traits: ['Flying', 'Stealth'],
    resistances: { Laser: 0.55 },
    attackType: 'single',
    attackDamage: 65,
    attackRange: 170,
    attackCooldown: 2.1,
    description: 'Stealth cybernetic air unit from the Future Cyber Rush era.',
  },
  boss_chronos_apex: {
    id: 'boss_chronos_apex',
    name: 'Chronos Apex',
    hp: 105000,
    speed: 28,
    cashReward: 12000,
    baseDamage: 999,
    radius: 38,
    color: '#083344',
    accentColor: '#FACC15',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.3, Explosive: 0.45, Laser: 0.6 },
    attackType: 'stun',
    attackDamage: 185,
    attackRange: 255,
    attackCooldown: 10.5,
    attackSplash: 135,
    attackStun: 1.4,
    description: 'Temporal Titan channeling a 4s Time Rewind (+20% HP) and trapping towers in Time-Bubbles!',
  },

  // ---------------------------------------------------------------------------
  // Shared event archetypes referenced by event wave tables but previously
  // missing. spawnEnemy() silently returns when an archetype is undefined, so
  // these units never appeared in-game. Stats are calibrated to the closest
  // existing ENEMY_ARCHETYPES entry.
  // ---------------------------------------------------------------------------
  heavy_zombie: {
    id: 'heavy_zombie',
    name: 'Heavy Zombie',
    hp: 210,
    speed: 32,
    cashReward: 35,
    baseDamage: 9,
    radius: 14,
    color: '#4D7C0F',
    accentColor: '#A3E635',
    traits: [],
    resistances: {},
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    description: 'Hulking brute zombie that wades through the frontline.',
  },
  armored_grunt: {
    id: 'armored_grunt',
    name: 'Armored Grunt',
    hp: 480,
    speed: 38,
    cashReward: 45,
    baseDamage: 10,
    radius: 13,
    color: '#44403C',
    accentColor: '#D6D3D1',
    traits: ['Armored'],
    resistances: { Bullet: 0.6 },
    attackType: 'single',
    attackDamage: 14,
    attackRange: 110,
    attackCooldown: 2.0,
    description: 'Plate-armored infantry that shrugs off light rounds.',
  },
  jetpack_raider: {
    id: 'jetpack_raider',
    name: 'Jetpack Raider',
    hp: 240,
    speed: 74,
    cashReward: 55,
    baseDamage: 8,
    radius: 12,
    color: '#7C3AED',
    accentColor: '#DDD6FE',
    traits: ['Flying'],
    resistances: {},
    attackType: 'single',
    attackDamage: 22,
    attackRange: 130,
    attackCooldown: 1.8,
    description: 'Airborne raider that dives over the track to harass towers.',
  },
  heavy_tank: {
    id: 'heavy_tank',
    name: 'Heavy Tank',
    hp: 2400,
    speed: 30,
    cashReward: 210,
    baseDamage: 24,
    radius: 22,
    color: '#57534E',
    accentColor: '#F59E0B',
    traits: ['Armored'],
    resistances: { Bullet: 0.45, Explosive: 0.7 },
    attackType: 'single',
    attackDamage: 60,
    attackRange: 150,
    attackCooldown: 2.6,
    description: 'Slow armored battle tank with a heavy main gun.',
  },
  laser_mech: {
    id: 'laser_mech',
    name: 'Laser Mech',
    hp: 4600,
    speed: 45,
    cashReward: 280,
    baseDamage: 28,
    radius: 20,
    color: '#0F766E',
    accentColor: '#5EEAD4',
    traits: ['Armored'],
    resistances: { Laser: 0.5 },
    attackType: 'single',
    attackDamage: 55,
    attackRange: 170,
    attackCooldown: 2.2,
    description: 'Bipedal mech firing a continuous laser at the nearest tower.',
  },
  void_reaver: {
    id: 'void_reaver',
    name: 'Void Reaver',
    hp: 9500,
    speed: 58,
    cashReward: 520,
    baseDamage: 35,
    radius: 18,
    color: '#1E1B4B',
    accentColor: '#A78BFA',
    traits: ['Stealth'],
    resistances: { Bullet: 0.4 },
    attackType: 'single',
    attackDamage: 90,
    attackRange: 160,
    attackCooldown: 2.4,
    description: 'Cloaked void predator that strikes from the shadows.',
  },
  boss_apex_titan: {
    id: 'boss_apex_titan',
    name: 'Apex Titan Echo',
    hp: 26000,
    speed: 32,
    cashReward: 3200,
    baseDamage: 999,
    radius: 32,
    color: '#0C4A6E',
    accentColor: '#22D3EE',
    traits: ['Boss', 'Armored', 'StunImmune'],
    resistances: { Bullet: 0.35, Explosive: 0.45 },
    attackType: 'aoe',
    attackDamage: 110,
    attackRange: 230,
    attackCooldown: 9.0,
    attackSplash: 110,
    description: 'Time-echoed titan that stomps the lane with telegraphed shockwaves.',
  },

  // Event 6: Siege of Sector Armageddon
  ork_boy: {
    id: 'ork_boy',
    name: 'Ork Boy',
    hp: 900,
    speed: 52,
    cashReward: 60,
    baseDamage: 12,
    radius: 14,
    color: '#3F6212',
    accentColor: '#A3E635',
    traits: [],
    resistances: {},
    attackType: 'single',
    attackDamage: 24,
    attackRange: 120,
    attackCooldown: 2.0,
    description: 'Choppa-wielding Greenskin infantry charging the trench line.',
  },
  ork_squig: {
    id: 'ork_squig',
    name: 'Attack Squig',
    hp: 340,
    speed: 104,
    cashReward: 40,
    baseDamage: 7,
    radius: 10,
    color: '#65A30D',
    accentColor: '#FDE047',
    traits: [],
    resistances: {},
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    description: 'Fast fanged beast that rams towers at full sprint.',
  },
  ork_stompa: {
    id: 'ork_stompa',
    name: 'Ork Stompa',
    hp: 6800,
    speed: 28,
    cashReward: 420,
    baseDamage: 30,
    radius: 24,
    color: '#166534',
    accentColor: '#86EFAC',
    traits: ['Armored', 'StunImmune'],
    resistances: { Bullet: 0.5, Explosive: 0.5 },
    attackType: 'aoe',
    attackDamage: 80,
    attackRange: 170,
    attackCooldown: 3.2,
    attackSplash: 90,
    description: 'Towering walker stomping the trench with a scrap-cannon barrage.',
  },
  ork_fighta: {
    id: 'ork_fighta',
    name: 'Fighta-Bomma',
    hp: 1100,
    speed: 90,
    cashReward: 110,
    baseDamage: 15,
    radius: 14,
    color: '#4D7C0F',
    accentColor: '#BEF264',
    traits: ['Flying'],
    resistances: {},
    attackType: 'single',
    attackDamage: 30,
    attackRange: 150,
    attackCooldown: 2.0,
    description: 'Ramshackle Ork aircraft dropping bombs on towers from above.',
  },
  boss_deff_dread: {
    id: 'boss_deff_dread',
    name: 'Deff Dread',
    hp: 34000,
    speed: 26,
    cashReward: 4200,
    baseDamage: 999,
    radius: 32,
    color: '#14532D',
    accentColor: '#4ADE80',
    traits: ['Boss', 'Armored', 'StunImmune'],
    resistances: { Bullet: 0.4, Explosive: 0.45 },
    attackType: 'aoe',
    attackDamage: 140,
    attackRange: 230,
    attackCooldown: 9.0,
    attackSplash: 120,
    description: 'Walking metal Dreadnought of the Ork Waaagh! with a massive power klaw.',
  },
  boss_mega_warboss: {
    id: 'boss_mega_warboss',
    name: 'The Mega-Warboss',
    hp: 125000,
    speed: 26,
    cashReward: 11000,
    baseDamage: 999,
    radius: 36,
    color: '#052E16',
    accentColor: '#FACC15',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.35, Explosive: 0.45 },
    attackType: 'stun',
    attackDamage: 200,
    attackRange: 260,
    attackCooldown: 10.5,
    attackSplash: 140,
    attackStun: 1.3,
    description: 'Greenskin overlord leading the Waaagh! in a hulking war-rig, stunning towers with thunderous charges.',
  },
};

export function getEventById(id?: string): EventDefinition | undefined {
  return EVENTS_LIST.find((e) => e.id === id);
}

export function getEventMapById(id: string): MapDefinition | undefined {
  return EVENT_MAPS.find((m) => m.id === id);
}

export function generateEventWave(
  eventId: EventId,
  waveNumber: number,
  difficulty: EventDifficulty,
  pathCount: number
): WaveDefinition {
  const groups: WaveGroup[] = [];
  const lane = (idx: number) => idx % Math.max(1, pathCount);
  const scale = Math.max(1, waveNumber - 2);
  const countBoost = difficulty === 'nightmare' ? 1.25 : 1.0;
  const c = (n: number) => Math.max(1, Math.round(n * countBoost));
  let bossAnnouncement: string | undefined;

  if (eventId === 'event_red_dawn') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'heavy_zombie', count: c(8), interval: 0.9, delay: 0, pathIndex: 0 });
    } else if (waveNumber === 2) {
      groups.push({ enemyId: 'mutated_stalker', count: c(7), interval: 0.85, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'heavy_zombie', count: c(6 + Math.floor(scale * 0.85)), interval: 0.55, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'mutated_stalker', count: c(4 + Math.floor(scale * 0.65)), interval: 0.65, delay: 1.5, pathIndex: 0 });
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'rad_juggernaut', count: c(1 + Math.floor((waveNumber - 6) * 0.35)), interval: 1.7, delay: 3, pathIndex: 0 });
      }
      if (waveNumber >= 14) {
        groups.push({ enemyId: 'jetpack_raider', count: c(3 + Math.floor((waveNumber - 12) * 0.4)), interval: 1.0, delay: 4, pathIndex: 0 });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_plague_doctor', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS APPROACHING: Fallout Plague Carrier!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_general_fallout', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: GENERAL FALLOUT ENTERING GROUND ZERO!';
    }
  } else if (eventId === 'event_iron_empire') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'armored_grunt', count: c(7), interval: 0.95, delay: 0, pathIndex: 0 });
    } else if (waveNumber === 2) {
      groups.push({ enemyId: 'clockwork_paratrooper', count: c(6), interval: 0.9, delay: 0, pathIndex: lane(1) });
    } else {
      groups.push({ enemyId: 'clockwork_paratrooper', count: c(5 + Math.floor(scale * 0.75)), interval: 0.65, delay: 0, pathIndex: lane(waveNumber) });
      groups.push({ enemyId: 'iron_fighter_escort', count: c(3 + Math.floor(scale * 0.5)), interval: 0.85, delay: 1.8, pathIndex: 1 % Math.max(1, pathCount) });
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'steampunk_zeppelin', count: c(1 + Math.floor((waveNumber - 6) * 0.3)), interval: 2.2, delay: 3, pathIndex: 1 % Math.max(1, pathCount) });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_eradicator_mk2', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS APPROACHING: Imperial Iron Dreadnought!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_sky_kaiser', count: 1, interval: 1, delay: 5.5, pathIndex: 1 % Math.max(1, pathCount) });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: THE SKY-KAISER FLAGSHIP!';
    }
  } else if (eventId === 'event_hollowed') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'zombie', count: c(10), interval: 0.8, delay: 0, pathIndex: 0 });
    } else if (waveNumber === 2) {
      groups.push({ enemyId: 'spectral_echo', count: c(7), interval: 0.85, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'spectral_echo', count: c(5 + Math.floor(scale * 0.7)), interval: 0.6, delay: 0, pathIndex: 0 });
      if (waveNumber >= 5) {
        groups.push({ enemyId: 'hollow_knight', count: c(1 + Math.floor((waveNumber - 4) * 0.35)), interval: 1.6, delay: 2.5, pathIndex: 0 });
      }
      if (waveNumber >= 14) {
        groups.push({ enemyId: 'void_reaver', count: c(2 + Math.floor((waveNumber - 12) * 0.35)), interval: 1.4, delay: 4, pathIndex: 0 });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_plague_doctor', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS APPROACHING: Cursed Eclipse Harbinger!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_hollow_warden', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: THE HOLLOW WARDEN RISES!';
    }
  } else if (eventId === 'event_great_whiteout') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'frozen_walker', count: c(9), interval: 0.9, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'frozen_walker', count: c(6 + Math.floor(scale * 0.85)), interval: 0.55, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'frost_runner', count: c(5 + Math.floor(scale * 0.65)), interval: 0.6, delay: 1.5, pathIndex: lane(1) });
      if (waveNumber >= 6) {
        groups.push({ enemyId: 'blizzard_stalker', count: c(4 + Math.floor(scale * 0.5)), interval: 0.8, delay: 2.5, pathIndex: lane(1) });
      }
      if (waveNumber >= 10) {
        groups.push({ enemyId: 'cryo_juggernaut', count: c(1 + Math.floor((waveNumber - 9) * 0.35)), interval: 1.8, delay: 3.5, pathIndex: 0 });
      }
      if (waveNumber >= 16) {
        groups.push({ enemyId: 'blizzard_golem', count: c(1 + Math.floor((waveNumber - 14) * 0.3)), interval: 2.0, delay: 4.5, pathIndex: lane(1) });
      }
    }
    if (waveNumber === 10) {
      bossAnnouncement = 'TEMPERATURE DROP: -80°C BLIZZARD STAGE!';
    } else if (waveNumber === 20) {
      bossAnnouncement = 'DEEP FREEZE: -120°C WHITEOUT STAGE!';
    } else if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_frost_colossus', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS APPROACHING: FROST COLOSSUS!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_permafrost_leviathan', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: THE PERMAFROST LEVIATHAN!';
    }
  } else if (eventId === 'event_armageddon') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'ork_boy', count: c(8), interval: 0.9, delay: 0, pathIndex: 0 });
    } else if (waveNumber === 2) {
      groups.push({ enemyId: 'ork_squig', count: c(8), interval: 0.6, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'ork_boy', count: c(6 + Math.floor(scale * 0.85)), interval: 0.55, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'ork_squig', count: c(4 + Math.floor(scale * 0.65)), interval: 0.65, delay: 1.5, pathIndex: 0 });
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'ork_stompa', count: c(1 + Math.floor((waveNumber - 6) * 0.35)), interval: 2.0, delay: 3, pathIndex: 0 });
      }
      if (waveNumber >= 14) {
        groups.push({ enemyId: 'ork_fighta', count: c(3 + Math.floor((waveNumber - 12) * 0.4)), interval: 1.0, delay: 4, pathIndex: 0 });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_deff_dread', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS APPROACHING: DEFF DREAD!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_mega_warboss', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: THE MEGA-WARBOSS!';
    }
  } else {
    // event_paradox_protocol (30 waves, Era shifts every 5 waves)
    const eraIndex = Math.floor((waveNumber - 1) / 5) % 3;
    if (waveNumber === 1) {
      groups.push({ enemyId: 'armored_grunt', count: c(8), interval: 0.85, delay: 0, pathIndex: 0 });
    } else if (eraIndex === 0) {
      groups.push({ enemyId: 'heavy_zombie', count: c(6 + Math.floor(scale * 0.85)), interval: 0.55, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'armored_grunt', count: c(5 + Math.floor(scale * 0.6)), interval: 0.75, delay: 1.5, pathIndex: 0 });
    } else if (eraIndex === 1) {
      groups.push({ enemyId: 'ww1_stormtrooper', count: c(4 + Math.floor(scale * 0.45)), interval: 1.0, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'heavy_tank', count: c(2 + Math.floor((waveNumber - 5) * 0.25)), interval: 1.7, delay: 2.5, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'cyber_drone_elite', count: c(4 + Math.floor(scale * 0.45)), interval: 0.85, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'laser_mech', count: c(2 + Math.floor((waveNumber - 9) * 0.25)), interval: 1.5, delay: 2.5, pathIndex: 0 });
    }

    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_apex_titan', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS APPROACHING: APEX TITAN ECHO!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_chronos_apex', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: CHRONOS APEX!';
    } else if (waveNumber % 5 === 1 && waveNumber > 1) {
      const eraNames = ['INDUSTRIAL SURGE', 'WW1 ARTILLERY BLITZ', 'FUTURE CYBER RUSH'];
      bossAnnouncement = `TIME RIFT SHIFT · ${eraNames[eraIndex]}!`;
    }
  }

  return {
    waveNumber,
    groups,
    waveBonusCash: 220 + waveNumber * 55,
    bossAnnouncement,
  };
}
