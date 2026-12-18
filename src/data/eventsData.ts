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
    alternateMapIds: ['event_red_dawn_crater'],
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
    normalRewards: { gold: 1800, crystals: 160, eventCoins: 180, moCores: 3, rp: 140 },
    nightmareRewards: { gold: 4200, crystals: 420, eventCoins: 420, moCores: 5, rp: 310 },
  },
  {
    id: 'event_iron_empire',
    name: 'Siege of the Iron Empire',
    subtitle: 'Sky-Armada · 30 Waves · Boss: Sky-Kaiser Flagship',
    themeLabel: 'SKY-ARMADA',
    realm: 'standard',
    mapId: 'event_iron_empire',
    alternateMapIds: ['event_iron_empire_docks'],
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
    normalRewards: { gold: 1950, crystals: 175, eventCoins: 200, moCores: 3, rp: 150 },
    nightmareRewards: { gold: 4500, crystals: 460, eventCoins: 450, moCores: 5, rp: 330 },
  },
  {
    id: 'event_hollowed',
    name: 'Night of the Hollowed',
    subtitle: 'Supernatural Eclipse · 30 Waves · Boss: The Hollow Warden',
    themeLabel: 'SUPERNATURAL ECLIPSE',
    realm: 'standard',
    mapId: 'event_hollowed',
    alternateMapIds: ['event_hollowed_crypt'],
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
    normalRewards: { gold: 2100, crystals: 190, eventCoins: 210, moCores: 3, rp: 160 },
    nightmareRewards: { gold: 4800, crystals: 500, eventCoins: 480, moCores: 5, rp: 350 },
  },
  {
    id: 'event_great_whiteout',
    name: 'The Great Whiteout (-120°C)',
    subtitle: 'Frostpunk Ch.2 · 30 Waves · Boss: Permafrost Leviathan',
    themeLabel: 'FROSTPUNK CHAPTER 2',
    realm: 'frostpunk',
    mapId: 'event_great_whiteout',
    alternateMapIds: ['event_great_whiteout_pass'],
    totalWaves: 30,
    bossName: 'The Permafrost Leviathan',
    rewardTowerId: 'thermal_mortar',
    description:
      'SOS Distress Call from the Twin-Core Glacier! Deploy your entire GDA, Custom, Event & Frostpunk arsenal together amidst escalating -120°C storms.',
    mechanicBullets: [
      'Chapter 2 Unified Distress Call: Bring ALL unlocked towers across every category (GDA, Frostpunk, Event, Magnum Opus)!',
      '3-Stage Escalating Cold (-40°C → -80°C → -120°C) + Allied Coal Sled Convoys lowering Overdrive Explosion Risk.',
      'Wave 25 Sub-Boss Frost Colossus & Wave 30 Permafrost Leviathan. Unlocks Thermal Mortar for BOTH Frostpunk & Standard TDX!',
    ],
    accentColor: '#38BDF8',
    badgeColor: '#F97316',
    normalRewards: { gold: 2400, crystals: 240, eventCoins: 240, moCores: 3, rp: 180 },
    nightmareRewards: { gold: 5600, crystals: 620, eventCoins: 540, moCores: 5, rp: 390 },
  },
  {
    id: 'event_paradox_protocol',
    name: 'Paradox Protocol',
    subtitle: 'Time-Collapse Rush · 30 Waves · Boss: Chronos Apex',
    themeLabel: 'TEMPORAL COLLAPSE',
    realm: 'standard',
    mapId: 'event_paradox_protocol',
    alternateMapIds: ['event_paradox_rift_loop'],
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
    normalRewards: { gold: 2800, crystals: 300, eventCoins: 260, moCores: 3, rp: 200 },
    nightmareRewards: { gold: 6500, crystals: 750, eventCoins: 580, moCores: 5, rp: 430 },
  },
  {
    id: 'event_armageddon',
    name: 'Siege of Sector Armageddon',
    subtitle: 'Ork Waaagh! · 30 Waves · Bosses: Deff Dread & Mega-Warboss',
    themeLabel: 'WAAAGH! ARMAGEDDON',
    realm: 'standard',
    mapId: 'event_armageddon',
    alternateMapIds: ['event_armageddon_manufactorum'],
    totalWaves: 30,
    bossName: 'The Mega-Warboss',
    rewardTowerId: 'imperial_bastion',
    description:
      'Scorched Hive Sector trenches under Ork siege. Hold the Vox-Relay spine while Greenskin stompas and fighta-bommas batter the Imperial lines.',
    mechanicBullets: [
      'Ork Boyz and Squigs swarm the trench in early waves; Stompas join from wave 8 and Fighta-Bommas dive in from wave 14.',
      'Cliff bastions give +15% range for towers placed on them; the Acid Sump hosts Naval vessels.',
      'Wave 25 Sub-Boss Deff Dread & Wave 30 Final Boss Mega-Warboss. Victory unlocks Event Coins purchasing for Imperial Bastion.',
    ],
    accentColor: '#D4AF37',
    badgeColor: '#B91C1C',
    normalRewards: { gold: 3000, crystals: 320, eventCoins: 280, moCores: 3, rp: 210 },
    nightmareRewards: { gold: 7000, crystals: 820, eventCoins: 620, moCores: 5, rp: 460 },
  },
  {
    id: 'event_division_part1',
    name: 'The Division: Winter Quarantine (Part 1)',
    subtitle: 'Snowy NYC Dark Zone · 30 Waves · Boss: Colonel Bliss Chopper',
    themeLabel: 'DIVISION PART 1',
    realm: 'standard',
    mapId: 'event_division_part1',
    alternateMapIds: ['event_division_part1_subway'],
    totalWaves: 30,
    bossName: 'Colonel Bliss Gunship',
    rewardTowerId: 'div1_shd_tactician',
    description:
      'Hold the snow-choked Manhattan quarantine boulevard against Rioters, Cleaner Flamethrower squads, and rogue LMB Battalions.',
    mechanicBullets: [
      'Cleaners roast frontline towers with burn damage over time; LMB Shield Sergeants absorb heavy gunfire.',
      'Victory awards SHD Tactician Turret FREE and unlocks Event Coins purchase for Cleaner Heavy, LMB Bastion, Reclaimer Station & DZ Chopper!',
      'Wave 25 Sub-Boss Joe Ferro (Fuel-Tank Inferno) & Wave 30 Final Boss Colonel Bliss Gunship.',
    ],
    accentColor: '#F97316',
    badgeColor: '#FB923C',
    normalRewards: { gold: 2300, crystals: 220, eventCoins: 240, moCores: 3, rp: 170 },
    nightmareRewards: { gold: 5400, crystals: 580, eventCoins: 540, moCores: 5, rp: 370 },
  },
  {
    id: 'event_division_part2',
    name: 'The Division: Capitol Collapse (Part 2)',
    subtitle: 'D.C. Ruins & Air Force One · 30 Waves · Boss: Black Tusk Chimera Titan',
    themeLabel: 'DIVISION PART 2',
    realm: 'standard',
    mapId: 'event_division_part2',
    alternateMapIds: ['event_division_part2_pentagon'],
    totalWaves: 30,
    bossName: 'Black Tusk Chimera Titan',
    rewardTowerId: 'div2_shd_specialist',
    description:
      'Defend the shattered National Mall and Crashed Air Force One against Hyena rushers, Outcast bombers, True Sons, and Black Tusk robotics.',
    mechanicBullets: [
      'Black Tusk Robo-Hounds sprint down the mall while Outcast Suicide Bombers punish clustered towers.',
      'Victory awards SHD Specialist Sniper FREE and unlocks Event Coins purchase for Warhound, SHD Hive, True Sons Mortar & Razorback!',
      'Wave 25 Sub-Boss Razorback Prototype & Wave 30 Final Boss Black Tusk Chimera Titan.',
    ],
    accentColor: '#38BDF8',
    badgeColor: '#EF4444',
    normalRewards: { gold: 2700, crystals: 280, eventCoins: 280, moCores: 3, rp: 190 },
    nightmareRewards: { gold: 6400, crystals: 720, eventCoins: 620, moCores: 5, rp: 410 },
  },
  {
    id: 'event_santas_plea',
    name: "Santa's Plea: North Pole Plague",
    subtitle: 'Snowy Workshop & Rail · 30 Waves · Boss: Plague-Lord Krampus',
    themeLabel: 'CHRISTMAS EVENT',
    realm: 'standard',
    mapId: 'event_santas_plea',
    alternateMapIds: ['event_santas_plea_sleighyard'],
    totalWaves: 30,
    bossName: 'Plague-Lord Krampus',
    rewardTowerId: 'festive_bell_tower',
    secretRewardTowerId: 'polar_express',
    secretUnlockHint: 'SECRET CHALLENGE: Win with 0 Base Damage, 0 Tower Deaths, ONLY Frost-themed towers, and 0 Healer towers!',
    description:
      'A virulent blight has corrupted Santa’s Toy Factory and North Pole supply railway! Defend the Workshop gates against Plague Elves and Mutant Reindeer.',
    mechanicBullets: [
      'Features a full North Pole Supply Railroad around the Toy Workshop!',
      'Victory awards Festive Bell Tower FREE & unlocks Cryo Event Shop units.',
      'SECRET UNLOCK (Polar Express): Win with 0 Base Damage, 0 Tower Deaths, ONLY Frost-themed towers, and 0 Healers!',
    ],
    accentColor: '#EF4444',
    badgeColor: '#10B981',
    normalRewards: { gold: 2500, crystals: 260, eventCoins: 260, moCores: 3, rp: 185 },
    nightmareRewards: { gold: 5800, crystals: 650, eventCoins: 580, moCores: 5, rp: 400 },
  },
  {
    id: 'event_summer_break',
    name: 'Summer Break: Abyssal Tide',
    subtitle: 'Tropical Cove & Ocean · 30 Waves · Boss: Kraken-King',
    themeLabel: 'SUMMER EVENT',
    realm: 'standard',
    mapId: 'event_summer_break',
    alternateMapIds: ['event_summer_break_harbor'],
    totalWaves: 30,
    bossName: 'The Kraken-King',
    rewardTowerId: 'lifeguard_watchtower',
    secretRewardTowerId: 'flying_dutchman',
    secretUnlockHint: 'SECRET CHALLENGE: Beat Nightmare difficulty OR win Normal with 0 Base Damage & at least 1 Naval tower alive!',
    description:
      'Sun-soaked coral cove ambushed by Abyssal Zombie Fish-People rising from the surf! Guard the boardwalk and harbor fleet before the Kraken surfaces.',
    mechanicBullets: [
      'NAVAL AMBUSH HAZARD: Zombie Fish-People, Shark-Titan & Kraken-King deal 2.5x BONUS DAMAGE to Naval towers placed in the ocean!',
      'Victory awards Lifeguard Watchtower FREE & unlocks Summer Event Shop towers.',
      'SECRET UNLOCK (The Flying Dutchman): Clear Nightmare OR win Normal with 0 Base Damage & 1+ Naval tower alive!',
    ],
    accentColor: '#06B6D4',
    badgeColor: '#F59E0B',
    normalRewards: { gold: 2600, crystals: 270, eventCoins: 270, moCores: 3, rp: 185 },
    nightmareRewards: { gold: 6000, crystals: 680, eventCoins: 600, moCores: 5, rp: 400 },
  },
  {
    id: 'event_tower_battles',
    name: 'Tower Battles: Void Reckoning',
    subtitle: 'Classic Void Crossroad · 30 Waves · Bosses: Jack, Void Reaver Apex',
    themeLabel: 'TOWER BATTLES EVENT',
    realm: 'standard',
    mapId: 'event_tower_battles',
    alternateMapIds: ['event_tower_battles_keep'],
    totalWaves: 30,
    bossName: 'Void Reaver Apex',
    rewardTowerId: 'commando',
    description:
      'Retro-military bastion under a void sky. Speedy raiders, abnormal mutants and stealthy shades pour down the trench lane. Hold the crossroad through Jack, the Void Guardian, and the Void Reaver Apex.',
    mechanicBullets: [
      'SPEEDY RAIDERS & ABNORMALS: fast raiders rush the lane while mutants soak up damage and regenerate.',
      'HIDDEN SHADES: stealth enemies appear from wave 6. Detection towers are required.',
      'Victory awards Commando FREE and unlocks the Event Shop: Z.E.D., Engineer and the classic Tower Battles towers.',
    ],
    accentColor: '#A855F7',
    badgeColor: '#94A3B8',
    normalRewards: { gold: 2400, crystals: 240, eventCoins: 260, moCores: 3, rp: 180 },
    nightmareRewards: { gold: 5600, crystals: 620, eventCoins: 580, moCores: 5, rp: 390 },
  },
  {
    id: 'event_evolutions',
    name: 'Operation: Evolutions',
    subtitle: 'Rogue AI Lab · 30 Waves · Boss: Rogue Omega Mainframe',
    themeLabel: 'EVOLUTION PROTOCOL',
    realm: 'standard',
    mapId: 'event_evolutions',
    alternateMapIds: ['event_evolutions_foundry'],
    totalWaves: 30,
    bossName: 'Rogue Omega Mainframe',
    rewardTowerId: 'evolved_ranger',
    description:
      'Escort the Lead Research Scientist convoy out of Orbital Sector-7 while enraged lab robotics and rogue AI mechs seal the compound.',
    mechanicBullets: [
      'ESCORT OBJECTIVE: Protect the fleeing Scientist Convoy crossing the sector while fending off furious lab robots!',
      'Awards Research Points (RP) to upgrade the Orbital Research Lab Facility (Coins → Crystals → Space Station) and unlock Evolved Towers.',
      'Wave 25 Sub-Boss Sentinel Alpha & Wave 30 Final Boss Rogue Omega Mainframe.',
    ],
    accentColor: '#A855F7',
    badgeColor: '#38BDF8',
    normalRewards: { gold: 2200, crystals: 220, eventCoins: 220, moCores: 3, rp: 260 },
    nightmareRewards: { gold: 5200, crystals: 560, eventCoins: 520, moCores: 5, rp: 540 },
  },
  {
    id: 'event_fp_arks',
    name: 'Frostpunk: The Arks',
    subtitle: '5 Seedling Arks · 30 Waves · Boss: Permafrost Leviathan',
    themeLabel: 'FROSTPUNK STORY CH.1',
    realm: 'frostpunk',
    mapId: 'event_fp_arks',
    alternateMapIds: ['event_fp_arks_ridge'],
    totalWaves: 30,
    bossName: 'The Permafrost Leviathan',
    rewardTowerId: 'arc_scientist',
    bonusRewardTowerIds: ['medical_automaton'],
    secretRewardTowerId: 'medical_automaton',
    secretUnlockHint: '3+ Arks = Arc Scientist · ALL 5/5 Arks intact = Medical Automaton! Rewards scale 100%→40% by surviving Arks.',
    description:
      'Protect 5 sequential glowing Seedling Arks along a winding snow railway! Keep Steam Hubs & warmth zones covering every Ark during freezing storms.',
    mechanicBullets: [
      'Losing 1 Ark scales down final rewards (5=100%, 4=85%, 3=70%, 2=55%, 1=40%) — only 0/5 Arks causes Defeat!',
      'Enemies & freezing winds drain unwarmed Arks along the track.',
      'UNLCOKS: Save ≥3 Arks for Arc Scientist · Save ALL 5/5 Arks to also unlock Medical Automaton!',
    ],
    accentColor: '#34D399',
    badgeColor: '#0EA5E9',
    normalRewards: { gold: 2600, crystals: 260, eventCoins: 280, moCores: 3, rp: 90 },
    nightmareRewards: { gold: 6000, crystals: 640, eventCoins: 600, moCores: 5, rp: 190 },
  },
  {
    id: 'event_fp_refugees',
    name: 'Frostpunk: The Refugees',
    subtitle: 'Barricade Defense & Boarding · 30 Waves · Boss: Frost Colossus Sovereign',
    themeLabel: 'FROSTPUNK STORY CH.2',
    realm: 'frostpunk',
    mapId: 'event_fp_refugees',
    alternateMapIds: ['event_fp_refugees_gate'],
    totalWaves: 30,
    bossName: 'Permafrost Leviathan',
    rewardTowerId: 'the_titan',
    secretRewardTowerId: 'the_titan',
    secretUnlockHint: 'Board ≥10 Refugees to win · Save ALL Refugee Groups + Rescue 10/10 Cut Trains in The Surge to unlock THE TITAN!',
    description:
      'Hold a divided snow canyon anchored by The Titan rail dreadnought behind a Breakable Barricade Wall while Refugee convoys sprint to board!',
    mechanicBullets: [
      'Breakable Barricade Wall slows hostiles (Wall falling = NOT Defeat — enemies breach through to hunt Refugee Groups!).',
      'Use Cash Wall Repairs or Medical Automaton repair beams to rebuild fallen barricades.',
      'WIN CONDITION: Board ≥10 Refugee Groups onto The Titan by Wave 30! Saving ALL Refugee Groups clears 1/2 of The Titan unlock!',
    ],
    accentColor: '#38BDF8',
    badgeColor: '#F59E0B',
    normalRewards: { gold: 2800, crystals: 290, eventCoins: 300, moCores: 4, rp: 110 },
    nightmareRewards: { gold: 6400, crystals: 720, eventCoins: 640, moCores: 6, rp: 220 },
  },
  {
    id: 'event_fp_last_autumn',
    name: 'Frostpunk: The Last Autumn',
    subtitle: '15 Waves · Site 113 Rebellion · Generator Lv.1→5',
    themeLabel: 'FROSTPUNK STORY CH.3',
    realm: 'frostpunk',
    mapId: 'event_fp_last_autumn',
    alternateMapIds: ['event_fp_last_autumn_quay'],
    totalWaves: 15,
    bossName: 'Dread-Marshal of Site 113',
    rewardTowerId: 'warden',
    bonusRewardTowerIds: ['snowpiercer'],
    secretRewardTowerId: 'snowpiercer',
    secretUnlockHint: 'Clear Generator ≥Lv.3 = Warden · Max Generator Lv.5 before W15 finishes = Warden + THE SNOWPIERCER!',
    description:
      'Build & upgrade the Site 113 Generator dockside as Autumn cools into -85°C Winter across 15 intense waves of mutinous Strikers & Convicts!',
    mechanicBullets: [
      '15-WAVE SPRINT (Sub-Boss W12, Final Boss W15): Seasons shift Autumn (+10°C) → Early Frost (-25°C) → Deep Winter (-85°C).',
      'Upgrade the central Site 113 Generator directly with match Cash (Lv.1→Lv.5; finishing below Lv.3 = Defeat!).',
      'UNLOCKS: Clear at Generator Lv.3+ for Warden · Clear with Generator maxed at Lv.5 for The Snowpiercer!',
    ],
    accentColor: '#F59E0B',
    badgeColor: '#38BDF8',
    normalRewards: { gold: 2400, crystals: 240, eventCoins: 260, moCores: 3, rp: 100 },
    nightmareRewards: { gold: 5600, crystals: 620, eventCoins: 580, moCores: 5, rp: 210 },
  },
  {
    id: 'event_fp_surge',
    name: 'Frostpunk: The Surge',
    subtitle: '10 Stranded Cut Trains · 30 Waves · Boss: Permafrost Leviathan',
    themeLabel: 'FROSTPUNK STORY CH.4',
    realm: 'frostpunk',
    mapId: 'event_fp_surge',
    alternateMapIds: ['event_fp_surge_gorge'],
    totalWaves: 30,
    bossName: 'The Permafrost Leviathan',
    rewardTowerId: 'the_titan',
    secretRewardTowerId: 'the_titan',
    secretUnlockHint: 'Save 10/10 Cut Trains here + Save ALL Refugees in The Refugees to unlock MAGNUM OPUS: THE TITAN!',
    description:
      'Escort The Titan along a frozen rail gorge lined with 10 stranded side-rail Cut Train Groups! Clear enemies near each siding to couple the trains.',
    mechanicBullets: [
      '10 Stranded Cut Trains wait on side rails — clearing hostiles near a siding couples it for cash & Titan power!',
      'Optional Objective: Survive W30 with <2 Cut Trains cuts rewards -50%; 6–10 Cut Trains grants full bonus.',
      'CROSS-EVENT UNLOCK: Rescue 10/10 Cut Trains AND save ALL Refugee Groups in The Refugees to unlock THE TITAN!',
    ],
    accentColor: '#22D3EE',
    badgeColor: '#EAB308',
    normalRewards: { gold: 3100, crystals: 330, eventCoins: 340, moCores: 4, rp: 210 },
    nightmareRewards: { gold: 7200, crystals: 820, eventCoins: 720, moCores: 7, rp: 450 },
  },
  {
    id: 'event_space_station',
    name: 'Orbit of Perfection: Horizon Station',
    subtitle: '12:00 Timed Survival · Hostile Evolved Towers · Boss: Director Helena',
    themeLabel: 'SPACE STATION EVENT',
    realm: 'standard',
    mapId: 'event_space_station',
    alternateMapIds: ['event_space_station_ring'],
    totalWaves: 1,
    isTimedSurvival: true,
    durationSeconds: 720,
    bossName: 'The Mastermind (Director Helena)',
    rewardTowerId: 'omega_hangar',
    secretUnlockHint: 'Survive 12:00 & destroy Director Helena to unlock the 3D MOON BASE (Lv.2 Magnum Opus Bay) + Omega Hangar!',
    description:
      'Defend GDA Horizon Orbital Station for 12:00 against The Mastermind! No wave breaks — threats escalate every 2:00 as Corrupted Evolved Towers deploy onto orbital pads before Director Helena descends.',
    mechanicBullets: [
      '12:00 CONTINUOUS SURVIVAL TIMER: Threats escalate automatically every 2:00 (10:00, 08:00, 06:00, 04:00, 02:00).',
      'HOSTILE EVOLVED TOWERS: Director Helena drops destructible Corrupted Evolved Towers onto orbital pads — focus fire them down!',
      'MOON BASE & OMEGA HANGAR UNLOCK: Surviving 12:00 and killing Director Helena unlocks the 3D Moon Base (-40% RP & Lv.2 MO Bay) + Omega Hangar!',
    ],
    accentColor: '#38BDF8',
    badgeColor: '#A855F7',
    normalRewards: { gold: 4400, crystals: 520, eventCoins: 420, moCores: 6, rp: 340 },
    nightmareRewards: { gold: 9800, crystals: 1150, eventCoins: 860, moCores: 10, rp: 720 },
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
      'Fractured glacier gorge around a Twin-Core Coal Generator with tight shorter lanes, supply Railroad tracks, and Coal Sled routes.',
    trackWidth: 44,
    generatorPos: { x: 840, y: 360 },
    railPaths: [
      [
        { x: 20, y: 270 },
        { x: 300, y: 270 },
        { x: 300, y: 425 },
        { x: 780, y: 425 },
      ],
    ],
    paths: [
      [
        { x: -20, y: 255 },
        { x: 260, y: 255 },
        { x: 260, y: 360 },
        { x: 840, y: 360 },
      ],
      [
        { x: -20, y: 465 },
        { x: 260, y: 465 },
        { x: 260, y: 360 },
        { x: 840, y: 360 },
      ],
    ],
    zones: [
      { id: 'whiteout_n_cliff', type: 'Cliff', shape: 'rect', x: 355, y: 60, w: 230, h: 95, label: 'Glacier Crest (+15% RNG)' },
      { id: 'whiteout_s_cliff', type: 'Cliff', shape: 'rect', x: 615, y: 565, w: 230, h: 95, label: 'Twin-Core Ridge (+15% RNG)' },
      { id: 'whiteout_ice_basin', type: 'DecorativeWater', shape: 'rect', x: 40, y: 290, w: 96, h: 185, waterStyle: 'ice', label: 'Glacier Melt Pool (Unbuildable)' },
      { id: 'whiteout_thermal_vent', type: 'DecorativeWater', shape: 'circle', x: 855, y: 445, r: 44, waterStyle: 'thermal', label: 'Thermal Geyser (Unbuildable)' },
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
  {
    id: 'event_division_part1',
    name: 'Snowy NYC Dark Zone',
    realm: 'standard',
    eventId: 'event_division_part1',
    difficultyLabel: 'Hard',
    description: 'Quarantined Manhattan avenue barricaded with abandoned ambulances, rooftop sniper nests, and Hudson pier.',
    trackWidth: 42,
    paths: [
      [
        { x: -20, y: 170 },
        { x: 280, y: 170 },
        { x: 280, y: 540 },
        { x: 590, y: 540 },
        { x: 590, y: 165 },
        { x: 920, y: 165 },
        { x: 920, y: 500 },
        { x: 1220, y: 500 },
      ],
    ],
    zones: [
      { id: 'dz_rooftop_w', type: 'Cliff', shape: 'rect', x: 350, y: 245, w: 175, h: 160, label: 'Midtown Extraction Roof (+15% RNG)' },
      { id: 'dz_rooftop_e', type: 'Cliff', shape: 'rect', x: 660, y: 270, w: 185, h: 155, label: 'Quarantine Overlook (+15% RNG)' },
      { id: 'dz_hudson_pier', type: 'Naval', shape: 'rect', x: 980, y: 120, w: 180, h: 240, label: 'Hudson River Pier' },
      { id: 'dz_frozen_fountain', type: 'DecorativeWater', shape: 'circle', x: 120, y: 470, r: 52, waterStyle: 'ice', label: 'Frozen Plaza Fountain (Unbuildable)' },
    ],
    theme: {
      groundColor: '#2A3340',
      groundAccent: '#394659',
      roadColor: '#374151',
      roadBorder: '#1E293B',
      waterColor: '#0F4C75',
      cliffColor: '#475569',
    },
  },
  {
    id: 'event_division_part2',
    name: 'Capitol Ruins & Air Force One',
    realm: 'standard',
    eventId: 'event_division_part2',
    difficultyLabel: 'Nightmare',
    description: 'Washington D.C. National Mall scarred by the crashed Air Force One fuselage, Tidal Basin, and Capitol steps.',
    trackWidth: 44,
    paths: [
      [
        { x: -20, y: 360 },
        { x: 260, y: 360 },
        { x: 260, y: 155 },
        { x: 600, y: 155 },
        { x: 600, y: 555 },
        { x: 910, y: 555 },
        { x: 910, y: 340 },
        { x: 1220, y: 340 },
      ],
      [
        { x: -20, y: 540 },
        { x: 460, y: 540 },
        { x: 600, y: 555 },
        { x: 910, y: 555 },
        { x: 910, y: 340 },
        { x: 1220, y: 340 },
      ],
    ],
    zones: [
      { id: 'dc_af1_wing', type: 'Cliff', shape: 'rect', x: 335, y: 235, w: 195, h: 135, label: 'Air Force One Fuselage (+15% RNG)' },
      { id: 'dc_capitol_steps', type: 'Cliff', shape: 'rect', x: 685, y: 175, w: 175, h: 175, label: 'Capitol Rotunda Steps (+15% RNG)' },
      { id: 'dc_tidal_basin', type: 'Naval', shape: 'rect', x: 30, y: 65, w: 185, h: 195, label: 'Tidal Basin' },
    ],
    theme: {
      groundColor: '#252B24',
      groundAccent: '#333C31',
      roadColor: '#4B5563',
      roadBorder: '#1F2937',
      waterColor: '#0E5574',
      cliffColor: '#6B7280',
    },
  },
  {
    id: 'event_santas_plea',
    name: "Santa's North Pole Workshop",
    realm: 'standard',
    eventId: 'event_santas_plea',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'Snowy toy factory village ringed by the North Pole Express railroad loop and steaming geothermal springs.',
    trackWidth: 42,
    railPaths: [
      [
        { x: 35, y: 105 },
        { x: 1120, y: 105 },
        { x: 1120, y: 625 },
        { x: 35, y: 625 },
      ],
    ],
    paths: [
      [
        { x: -20, y: 210 },
        { x: 310, y: 210 },
        { x: 310, y: 515 },
        { x: 640, y: 515 },
        { x: 640, y: 210 },
        { x: 940, y: 210 },
        { x: 940, y: 390 },
        { x: 1220, y: 390 },
      ],
    ],
    zones: [
      { id: 'np_toy_tower', type: 'Cliff', shape: 'rect', x: 390, y: 265, w: 175, h: 155, label: 'Gift Tower Roof (+15% RNG)' },
      { id: 'np_elf_loft', type: 'Cliff', shape: 'rect', x: 710, y: 290, w: 165, h: 155, label: 'Sleigh Hanger Ridge (+15% RNG)' },
      { id: 'np_hot_cocoa_spring', type: 'DecorativeWater', shape: 'circle', x: 145, y: 420, r: 50, waterStyle: 'thermal', label: 'Thermal Peppermint Spring (Unbuildable)' },
    ],
    theme: {
      groundColor: '#DDEAF7',
      groundAccent: '#C5DCF0',
      roadColor: '#64748B',
      roadBorder: '#334155',
      waterColor: '#0284C7',
      cliffColor: '#94A3B8',
    },
  },
  {
    id: 'event_summer_break',
    name: 'Abyssal Tropical Cove',
    realm: 'standard',
    eventId: 'event_summer_break',
    difficultyLabel: 'Nightmare',
    description: 'Sunlit palm beach & wooden boardwalk overlooking a massive coral lagoon crawling with Zombie Fish-People.',
    trackWidth: 42,
    paths: [
      [
        { x: -20, y: 155 },
        { x: 360, y: 155 },
        { x: 360, y: 335 },
        { x: 155, y: 335 },
        { x: 155, y: 560 },
        { x: 560, y: 560 },
        { x: 560, y: 255 },
        { x: 860, y: 255 },
        { x: 860, y: 145 },
        { x: 1220, y: 145 },
      ],
    ],
    zones: [
      { id: 'summer_coral_bay', type: 'Naval', shape: 'rect', x: 635, y: 335, w: 515, h: 325, label: 'Abyssal Lagoon (Fish-People 2.5x DMG!)' },
      { id: 'summer_west_tide', type: 'Naval', shape: 'rect', x: 245, y: 385, w: 235, h: 120, label: 'Shallow Reef (Fish-People 2.5x DMG!)' },
      { id: 'summer_lifeguard_dune', type: 'Cliff', shape: 'rect', x: 430, y: 55, w: 185, h: 115, label: 'Lifeguard Dune (+15% RNG)' },
    ],
    theme: {
      groundColor: '#E8D5A7',
      groundAccent: '#D9C28E',
      roadColor: '#926B41',
      roadBorder: '#5C3D1E',
      waterColor: '#0284C7',
      cliffColor: '#B49363',
    },
  },
  {
    id: 'event_tower_battles',
    name: 'Classic Void Crossroad',
    realm: 'standard',
    eventId: 'event_tower_battles',
    difficultyLabel: 'Intermediate',
    description: 'Concrete bastion and trench lane under a void sky. The crossroad splits the lane twice before the final push.',
    trackWidth: 42,
    paths: [
      [
        { x: -20, y: 120 },
        { x: 300, y: 120 },
        { x: 300, y: 300 },
        { x: 620, y: 300 },
        { x: 620, y: 480 },
        { x: 300, y: 480 },
        { x: 300, y: 600 },
        { x: 900, y: 600 },
        { x: 900, y: 200 },
        { x: 1220, y: 200 },
      ],
    ],
    zones: [
      { id: 'tb_bastion', type: 'Cliff', shape: 'rect', x: 380, y: 170, w: 180, h: 100, label: 'Concrete Bastion (+15% RNG)' },
      { id: 'tb_void_rift', type: 'Cliff', shape: 'rect', x: 700, y: 330, w: 170, h: 110, label: 'Void Rift (Stealth spawns)' },
      { id: 'tb_trench', type: 'Cliff', shape: 'rect', x: 40, y: 380, w: 200, h: 120, label: 'Trench Wall' },
    ],
    theme: {
      groundColor: '#3F4451',
      groundAccent: '#343945',
      roadColor: '#6B7280',
      roadBorder: '#374151',
      waterColor: '#4C1D95',
      cliffColor: '#52525B',
    },
  },
  {
    id: 'event_evolutions',
    name: 'Orbital Research Sector-7',
    realm: 'standard',
    eventId: 'event_evolutions',
    difficultyLabel: 'Hard',
    description:
      'Clean-room laboratory corridor & launch gantry where fleeing scientists evacuate through swarming rogue robots.',
    trackWidth: 42,
    paths: [
      [
        { x: -20, y: 180 },
        { x: 280, y: 180 },
        { x: 280, y: 520 },
        { x: 610, y: 520 },
        { x: 610, y: 170 },
        { x: 920, y: 170 },
        { x: 920, y: 420 },
        { x: 1220, y: 420 },
      ],
    ],
    zones: [
      { id: 'evo_gantry_w', type: 'Cliff', shape: 'rect', x: 350, y: 265, w: 180, h: 165, label: 'Test Bay Gantry (+15% RNG)' },
      { id: 'evo_reactor_e', type: 'Cliff', shape: 'rect', x: 685, y: 265, w: 165, h: 165, label: 'Cryo-Core Deck (+15% RNG)' },
      { id: 'evo_coolant', type: 'Naval', shape: 'rect', x: 975, y: 125, w: 185, h: 210, label: 'Reactor Coolant Basin' },
    ],
    theme: {
      groundColor: '#0F172A',
      groundAccent: '#1E293B',
      roadColor: '#334155',
      roadBorder: '#38BDF8',
      waterColor: '#0E7490',
      cliffColor: '#475569',
    },
  },
  // === 4 NEW FROSTPUNK STORY EVENT MAPS (PRIMARY + ALTERNATE EACH) ===
  {
    id: 'event_fp_arks',
    name: 'Seedling Arks Valley',
    realm: 'frostpunk',
    eventId: 'event_fp_arks',
    hasRailroad: true,
    difficultyLabel: 'Hard',
    description: 'Winding snowy railway valley housing 5 sequential Seedling Arks powered by steam corridors.',
    trackWidth: 42,
    generatorPos: { x: 950, y: 360 },
    railPaths: [[{ x: 40, y: 175 }, { x: 420, y: 175 }, { x: 420, y: 540 }, { x: 860, y: 540 }, { x: 860, y: 230 }, { x: 1150, y: 230 }]],
    paths: [[{ x: -20, y: 145 }, { x: 260, y: 145 }, { x: 260, y: 545 }, { x: 560, y: 545 }, { x: 560, y: 165 }, { x: 880, y: 165 }, { x: 880, y: 495 }, { x: 1220, y: 495 }]],
    zones: [
      { id: 'arks_n_cliff', type: 'Cliff', shape: 'rect', x: 330, y: 255, w: 175, h: 150, label: 'Conservatory Terrace (+15% RNG)' },
      { id: 'arks_s_cliff', type: 'Cliff', shape: 'rect', x: 645, y: 280, w: 165, h: 140, label: 'Steam Watchpost (+15% RNG)' },
      { id: 'arks_glacier_pond', type: 'DecorativeWater', shape: 'circle', x: 115, y: 455, r: 48, waterStyle: 'ice', label: 'Frozen Basin (Unbuildable)' },
    ],
    theme: { groundColor: '#D6E6F5', groundAccent: '#BED5EC', roadColor: '#475569', roadBorder: '#1E293B', waterColor: '#0E4A6D', cliffColor: '#7C93AA' },
  },
  {
    id: 'event_fp_arks_ridge',
    name: 'Botanical Ridge Arks',
    realm: 'frostpunk',
    eventId: 'event_fp_arks',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'Twin-lane frozen highland conservatory linked by a central cargo rail.',
    trackWidth: 42,
    generatorPos: { x: 960, y: 360 },
    railPaths: [[{ x: 40, y: 360 }, { x: 1150, y: 360 }]],
    paths: [
      [{ x: -20, y: 175 }, { x: 320, y: 175 }, { x: 320, y: 315 }, { x: 860, y: 315 }, { x: 860, y: 205 }, { x: 1220, y: 205 }],
      [{ x: -20, y: 545 }, { x: 320, y: 545 }, { x: 320, y: 405 }, { x: 860, y: 405 }, { x: 860, y: 515 }, { x: 1220, y: 515 }],
    ],
    zones: [
      { id: 'arks_alt_c1', type: 'Cliff', shape: 'rect', x: 455, y: 80, w: 220, h: 115, label: 'Highland Overlook (+15% RNG)' },
      { id: 'arks_alt_c2', type: 'Cliff', shape: 'rect', x: 455, y: 525, w: 220, h: 115, label: 'Southern Crest (+15% RNG)' },
    ],
    theme: { groundColor: '#CEE0F2', groundAccent: '#B8CFE8', roadColor: '#475569', roadBorder: '#1E293B', waterColor: '#0E4A6D', cliffColor: '#7C93AA' },
  },
  {
    id: 'event_fp_refugees',
    name: 'Titanic Crossing Barricade',
    realm: 'frostpunk',
    eventId: 'event_fp_refugees',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'Divided snow canyon with a central Breakable Barricade Wall protecting The Titan boarding platform.',
    trackWidth: 44,
    generatorPos: { x: 1010, y: 360 },
    railPaths: [[{ x: 640, y: 95 }, { x: 1010, y: 95 }, { x: 1010, y: 635 }]],
    paths: [[{ x: -20, y: 360 }, { x: 310, y: 360 }, { x: 310, y: 185 }, { x: 590, y: 185 }, { x: 590, y: 530 }, { x: 880, y: 530 }, { x: 880, y: 360 }, { x: 1220, y: 360 }]],
    zones: [
      { id: 'ref_cliff_w', type: 'Cliff', shape: 'rect', x: 365, y: 270, w: 170, h: 165, label: 'Gatehouse Watch (+15% RNG)' },
      { id: 'ref_cliff_e', type: 'Cliff', shape: 'rect', x: 675, y: 235, w: 155, h: 160, label: 'Boarding Overlook (+15% RNG)' },
    ],
    theme: { groundColor: '#CBDDF0', groundAccent: '#B3CCE6', roadColor: '#475569', roadBorder: '#1E293B', waterColor: '#0E4A6D', cliffColor: '#7C93AA' },
  },
  {
    id: 'event_fp_refugees_gate',
    name: 'Outer Frost Gate Canyon',
    realm: 'frostpunk',
    eventId: 'event_fp_refugees',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'Switchback canyon road funneling hordes against the Breakable Barricade Wall before The Titan rail siding.',
    trackWidth: 42,
    generatorPos: { x: 1030, y: 360 },
    railPaths: [[{ x: 740, y: 620 }, { x: 1030, y: 620 }, { x: 1030, y: 110 }]],
    paths: [[{ x: -20, y: 170 }, { x: 340, y: 170 }, { x: 340, y: 540 }, { x: 650, y: 540 }, { x: 650, y: 205 }, { x: 930, y: 205 }, { x: 930, y: 360 }, { x: 1220, y: 360 }]],
    zones: [
      { id: 'ref2_c1', type: 'Cliff', shape: 'rect', x: 405, y: 250, w: 175, h: 170, label: 'Barricade Overwatch (+15% RNG)' },
      { id: 'ref2_c2', type: 'Cliff', shape: 'rect', x: 735, y: 300, w: 150, h: 155, label: 'Titan Crane Deck (+15% RNG)' },
    ],
    theme: { groundColor: '#D0E0EE', groundAccent: '#BACCE0', roadColor: '#475569', roadBorder: '#1E293B', waterColor: '#0E4A6D', cliffColor: '#7C93AA' },
  },
  {
    id: 'event_fp_last_autumn',
    name: 'Site 113 Generator Bay',
    realm: 'frostpunk',
    eventId: 'event_fp_last_autumn',
    hasRailroad: true,
    difficultyLabel: 'Hard',
    description: 'Dockside construction pit with a central Upgradeable Generator (Lv.1–5), deep-water Naval bay, and cargo rail.',
    trackWidth: 42,
    generatorPos: { x: 600, y: 360 },
    railPaths: [[{ x: 35, y: 625 }, { x: 1165, y: 625 }]],
    paths: [[{ x: -20, y: 165 }, { x: 290, y: 165 }, { x: 290, y: 525 }, { x: 600, y: 525 }, { x: 600, y: 165 }, { x: 930, y: 165 }, { x: 930, y: 470 }, { x: 1220, y: 470 }]],
    zones: [
      { id: 'la_naval_bay', type: 'Naval', shape: 'rect', x: 985, y: 110, w: 185, h: 265, label: 'Site 113 Supply Harbor' },
      { id: 'la_cliff_w', type: 'Cliff', shape: 'rect', x: 360, y: 240, w: 170, h: 165, label: 'Gantry Scaffolding (+15% RNG)' },
      { id: 'la_cliff_e', type: 'Cliff', shape: 'rect', x: 685, y: 255, w: 175, h: 155, label: 'Forge Overlook (+15% RNG)' },
    ],
    theme: { groundColor: '#5B4D3E', groundAccent: '#6D5C49', roadColor: '#3F3B36', roadBorder: '#1E1B18', waterColor: '#0E4A6D', cliffColor: '#78716C' },
  },
  {
    id: 'event_fp_last_autumn_quay',
    name: 'Site 113 East Quay',
    realm: 'frostpunk',
    eventId: 'event_fp_last_autumn',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'Coastal timber wharf & open naval channel flanking the Site 113 Generator shaft.',
    trackWidth: 42,
    generatorPos: { x: 615, y: 360 },
    railPaths: [[{ x: 40, y: 105 }, { x: 1160, y: 105 }]],
    paths: [[{ x: -20, y: 480 }, { x: 270, y: 480 }, { x: 270, y: 190 }, { x: 615, y: 190 }, { x: 615, y: 520 }, { x: 940, y: 520 }, { x: 940, y: 260 }, { x: 1220, y: 260 }]],
    zones: [
      { id: 'laq_harbor', type: 'Naval', shape: 'rect', x: 45, y: 160, w: 165, h: 240, label: 'East Quay Sea-Channel' },
      { id: 'laq_c1', type: 'Cliff', shape: 'rect', x: 350, y: 265, w: 175, h: 165, label: 'Timber Crane (+15% RNG)' },
      { id: 'laq_c2', type: 'Cliff', shape: 'rect', x: 700, y: 265, w: 175, h: 165, label: 'Steel Piling Deck (+15% RNG)' },
    ],
    theme: { groundColor: '#4E4337', groundAccent: '#615345', roadColor: '#374151', roadBorder: '#1F2937', waterColor: '#0E4A6D', cliffColor: '#78716C' },
  },
  {
    id: 'event_fp_surge',
    name: 'Frozen Rail Gorge',
    realm: 'frostpunk',
    eventId: 'event_fp_surge',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'Steep ice canyon carrying The Titan main track past 10 stranded side-rail Cut Train sidings.',
    trackWidth: 44,
    generatorPos: { x: 1020, y: 360 },
    railPaths: [
      [{ x: 35, y: 360 }, { x: 1140, y: 360 }],
      [{ x: 120, y: 135 }, { x: 1060, y: 135 }],
      [{ x: 120, y: 585 }, { x: 1060, y: 585 }],
    ],
    paths: [
      [{ x: -20, y: 195 }, { x: 320, y: 195 }, { x: 320, y: 495 }, { x: 640, y: 495 }, { x: 640, y: 195 }, { x: 960, y: 195 }, { x: 960, y: 360 }, { x: 1220, y: 360 }],
    ],
    zones: [
      { id: 'surge_c1', type: 'Cliff', shape: 'rect', x: 390, y: 235, w: 175, h: 115, label: 'North Gorge Rim (+15% RNG)' },
      { id: 'surge_c2', type: 'Cliff', shape: 'rect', x: 705, y: 405, w: 175, h: 115, label: 'South Viaduct Rim (+15% RNG)' },
    ],
    theme: { groundColor: '#C9DDF0', groundAccent: '#B1CBE6', roadColor: '#475569', roadBorder: '#1E293B', waterColor: '#0E4A6D', cliffColor: '#7C93AA' },
  },
  {
    id: 'event_fp_surge_gorge',
    name: 'Deadman Switchbacks',
    realm: 'frostpunk',
    eventId: 'event_fp_surge',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'High-elevation double switchback railway buried in snowdrifts and abandoned freight sidings.',
    trackWidth: 42,
    generatorPos: { x: 1040, y: 360 },
    railPaths: [
      [{ x: 35, y: 165 }, { x: 1120, y: 165 }, { x: 1120, y: 565 }, { x: 35, y: 565 }],
    ],
    paths: [
      [{ x: -20, y: 270 }, { x: 300, y: 270 }, { x: 300, y: 480 }, { x: 630, y: 480 }, { x: 630, y: 245 }, { x: 950, y: 245 }, { x: 950, y: 395 }, { x: 1220, y: 395 }],
    ],
    zones: [
      { id: 'surge2_c1', type: 'Cliff', shape: 'rect', x: 380, y: 305, w: 185, h: 120, label: 'Switchback Crag (+15% RNG)' },
      { id: 'surge2_c2', type: 'Cliff', shape: 'rect', x: 710, y: 315, w: 175, h: 130, label: 'Signal Bluffs (+15% RNG)' },
    ],
    theme: { groundColor: '#D4E4F4', groundAccent: '#BCD2EA', roadColor: '#475569', roadBorder: '#1E293B', waterColor: '#0E4A6D', cliffColor: '#7C93AA' },
  },
  // === 12 ALTERNATE EVENT MAPS (GIVING EVERY CURRENT EVENT 2+ MAPS) ===
  {
    id: 'event_red_dawn_crater',
    name: 'Blast Crater Highway',
    realm: 'standard',
    eventId: 'event_red_dawn',
    difficultyLabel: 'Nightmare',
    description: 'Twin-lane collapsed interstate circling an irradiated fallout reservoir.',
    trackWidth: 42,
    paths: [
      [{ x: -20, y: 205 }, { x: 340, y: 205 }, { x: 340, y: 360 }, { x: 880, y: 360 }, { x: 880, y: 225 }, { x: 1220, y: 225 }],
      [{ x: -20, y: 515 }, { x: 340, y: 515 }, { x: 340, y: 360 }, { x: 880, y: 360 }, { x: 880, y: 495 }, { x: 1220, y: 495 }],
    ],
    zones: [
      { id: 'rd2_c1', type: 'Cliff', shape: 'rect', x: 460, y: 125, w: 210, h: 135, label: 'Bunker Roof (+15% RNG)' },
      { id: 'rd2_n1', type: 'Naval', shape: 'rect', x: 460, y: 445, w: 225, h: 165, label: 'Irradiated Cooling Pond' },
    ],
    theme: { groundColor: '#251F18', groundAccent: '#322A20', roadColor: '#3F3A34', roadBorder: '#1E1B18', waterColor: '#2C4A22', cliffColor: '#52525B' },
  },
  {
    id: 'event_iron_empire_docks',
    name: 'Imperial Airship Docks',
    realm: 'standard',
    eventId: 'event_iron_empire',
    difficultyLabel: 'Hard',
    description: 'Brass mooring piers & open cloud-sea with broad anti-air firing lanes.',
    trackWidth: 42,
    paths: [[{ x: -20, y: 190 }, { x: 295, y: 190 }, { x: 295, y: 530 }, { x: 640, y: 530 }, { x: 640, y: 190 }, { x: 965, y: 190 }, { x: 965, y: 420 }, { x: 1220, y: 420 }]],
    zones: [
      { id: 'ie2_c1', type: 'Cliff', shape: 'rect', x: 370, y: 260, w: 185, h: 160, label: 'Gantry Spire (+15% RNG)' },
      { id: 'ie2_n1', type: 'Naval', shape: 'rect', x: 705, y: 270, w: 190, h: 175, label: 'Sky-Condenser Basin' },
    ],
    theme: { groundColor: '#1E293B', groundAccent: '#334155', roadColor: '#785A28', roadBorder: '#453214', waterColor: '#0284C7', cliffColor: '#92400E' },
  },
  {
    id: 'event_hollowed_crypt',
    name: 'Blood Moon Crypts',
    realm: 'standard',
    eventId: 'event_hollowed',
    difficultyLabel: 'Nightmare',
    description: 'Sunken necropolis lit by 3 Ancient Lantern Pylons around a cursed moat.',
    trackWidth: 42,
    lanternPylons: [{ x: 265, y: 360 }, { x: 600, y: 225 }, { x: 915, y: 390 }],
    paths: [[{ x: -20, y: 220 }, { x: 290, y: 220 }, { x: 290, y: 530 }, { x: 615, y: 530 }, { x: 615, y: 170 }, { x: 950, y: 170 }, { x: 950, y: 510 }, { x: 1220, y: 510 }]],
    zones: [
      { id: 'hc_c1', type: 'Cliff', shape: 'rect', x: 375, y: 290, w: 165, h: 155, label: 'Ossuary Vault (+15% RNG)' },
      { id: 'hc_n1', type: 'Naval', shape: 'rect', x: 690, y: 265, w: 195, h: 190, label: 'Styx Moat' },
    ],
    theme: { groundColor: '#120F1C', groundAccent: '#1D172E', roadColor: '#2E293B', roadBorder: '#13101B', waterColor: '#311042', cliffColor: '#433859' },
  },
  {
    id: 'event_great_whiteout_pass',
    name: 'Sub-Zero Icebreaker Pass',
    realm: 'frostpunk',
    eventId: 'event_great_whiteout',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'Narrow glacier rail pass defending a -120°C outpost generator.',
    trackWidth: 42,
    generatorPos: { x: 910, y: 360 },
    railPaths: [[{ x: 40, y: 580 }, { x: 910, y: 580 }, { x: 910, y: 140 }]],
    paths: [[{ x: -20, y: 195 }, { x: 320, y: 195 }, { x: 320, y: 490 }, { x: 640, y: 490 }, { x: 640, y: 225 }, { x: 910, y: 225 }, { x: 910, y: 360 }]],
    zones: [
      { id: 'gw2_c1', type: 'Cliff', shape: 'rect', x: 395, y: 255, w: 170, h: 150, label: 'Frost Shelf (+15% RNG)' },
    ],
    theme: { groundColor: '#CFE1F2', groundAccent: '#B5CEE8', roadColor: '#475569', roadBorder: '#1E293B', waterColor: '#0E4A6D', cliffColor: '#7C93AA' },
  },
  {
    id: 'event_paradox_rift_loop',
    name: 'Temporal Nexus Loop',
    realm: 'standard',
    eventId: 'event_paradox_protocol',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'Dual spacetime convergence loop with elevated Nexus spires and perimeter trench tracks.',
    trackWidth: 42,
    railPaths: [[{ x: 45, y: 635 }, { x: 1140, y: 635 }]],
    paths: [[{ x: -20, y: 360 }, { x: 280, y: 360 }, { x: 280, y: 155 }, { x: 620, y: 155 }, { x: 620, y: 545 }, { x: 950, y: 545 }, { x: 950, y: 360 }, { x: 1220, y: 360 }]],
    zones: [
      { id: 'pr2_c1', type: 'Cliff', shape: 'rect', x: 360, y: 245, w: 185, h: 170, label: 'Temporal Bastion (+15% RNG)' },
      { id: 'pr2_n1', type: 'Naval', shape: 'rect', x: 685, y: 225, w: 195, h: 205, label: 'Quantum Reservoir' },
    ],
    theme: { groundColor: '#161B26', groundAccent: '#232838', roadColor: '#374151', roadBorder: '#06B6D4', waterColor: '#0E7490', cliffColor: '#334155' },
  },
  {
    id: 'event_armageddon_manufactorum',
    name: 'Hive Manufactorum Gate',
    realm: 'standard',
    eventId: 'event_armageddon',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'Fortified Imperial foundry lane with twin slag basins and center ore railway.',
    trackWidth: 42,
    railPaths: [[{ x: 45, y: 360 }, { x: 1145, y: 360 }]],
    paths: [[{ x: -20, y: 170 }, { x: 325, y: 170 }, { x: 325, y: 550 }, { x: 675, y: 550 }, { x: 675, y: 170 }, { x: 985, y: 170 }, { x: 985, y: 470 }, { x: 1220, y: 470 }]],
    zones: [
      { id: 'am2_c1', type: 'Cliff', shape: 'rect', x: 405, y: 235, w: 190, h: 165, label: 'Gantry Fort (+15% RNG)' },
      { id: 'am2_n1', type: 'Naval', shape: 'rect', x: 750, y: 235, w: 165, h: 190, label: 'Promethium Sump' },
    ],
    theme: { groundColor: '#1C1A17', groundAccent: '#2A2622', roadColor: '#4A4036', roadBorder: '#24201B', waterColor: '#3F4A1E', cliffColor: '#5B5149' },
  },
  {
    id: 'event_division_part1_subway',
    name: 'Midtown Times Square Plaza',
    realm: 'standard',
    eventId: 'event_division_part1',
    difficultyLabel: 'Hard',
    description: 'Snow-swept Midtown intersection surrounded by quarantine towers and Hudson canal.',
    trackWidth: 42,
    paths: [[{ x: -20, y: 500 }, { x: 290, y: 500 }, { x: 290, y: 170 }, { x: 620, y: 170 }, { x: 620, y: 525 }, { x: 940, y: 525 }, { x: 940, y: 260 }, { x: 1220, y: 260 }]],
    zones: [
      { id: 'dz2_c1', type: 'Cliff', shape: 'rect', x: 375, y: 260, w: 175, h: 165, label: 'News Tower Roof (+15% RNG)' },
      { id: 'dz2_n1', type: 'Naval', shape: 'rect', x: 700, y: 170, w: 185, h: 215, label: 'Frozen Pier Slip' },
    ],
    theme: { groundColor: '#2A3340', groundAccent: '#394659', roadColor: '#374151', roadBorder: '#1E293B', waterColor: '#0F4C75', cliffColor: '#475569' },
  },
  {
    id: 'event_division_part2_pentagon',
    name: 'Pentagon Courtyard Sector',
    realm: 'standard',
    eventId: 'event_division_part2',
    difficultyLabel: 'Nightmare',
    description: 'Heavy D.C. defensive perimeter across the Potomac landing slip and concrete rings.',
    trackWidth: 42,
    paths: [[{ x: -20, y: 185 }, { x: 310, y: 185 }, { x: 310, y: 530 }, { x: 650, y: 530 }, { x: 650, y: 195 }, { x: 960, y: 195 }, { x: 960, y: 470 }, { x: 1220, y: 470 }]],
    zones: [
      { id: 'dc2_c1', type: 'Cliff', shape: 'rect', x: 390, y: 255, w: 185, h: 170, label: 'Pentagon Parapet (+15% RNG)' },
      { id: 'dc2_n1', type: 'Naval', shape: 'rect', x: 725, y: 265, w: 180, h: 195, label: 'Potomac Channel' },
    ],
    theme: { groundColor: '#252B24', groundAccent: '#333C31', roadColor: '#4B5563', roadBorder: '#1F2937', waterColor: '#0E5574', cliffColor: '#6B7280' },
  },
  {
    id: 'event_santas_plea_sleighyard',
    name: 'Polar Express Rail Yard',
    realm: 'standard',
    eventId: 'event_santas_plea',
    hasRailroad: true,
    difficultyLabel: 'Nightmare',
    description: 'Frostbound toy loading sidings circling Santa’s vaulted gift depot.',
    trackWidth: 42,
    railPaths: [[{ x: 45, y: 360 }, { x: 1140, y: 360 }], [{ x: 320, y: 115 }, { x: 920, y: 115 }]],
    paths: [[{ x: -20, y: 195 }, { x: 330, y: 195 }, { x: 330, y: 525 }, { x: 655, y: 525 }, { x: 655, y: 205 }, { x: 965, y: 205 }, { x: 965, y: 485 }, { x: 1220, y: 485 }]],
    zones: [
      { id: 'sp2_c1', type: 'Cliff', shape: 'rect', x: 410, y: 245, w: 175, h: 165, label: 'Toy Vault Roof (+15% RNG)' },
    ],
    theme: { groundColor: '#DDEAF7', groundAccent: '#C5DCF0', roadColor: '#64748B', roadBorder: '#334155', waterColor: '#0284C7', cliffColor: '#94A3B8' },
  },
  {
    id: 'event_summer_break_harbor',
    name: 'Coral Reef Harbor Dock',
    realm: 'standard',
    eventId: 'event_summer_break',
    difficultyLabel: 'Nightmare',
    description: 'Open coastal reef & deep harbor basin guarded by wooden boardwalk piers.',
    trackWidth: 42,
    paths: [[{ x: -20, y: 495 }, { x: 300, y: 495 }, { x: 300, y: 185 }, { x: 635, y: 185 }, { x: 635, y: 520 }, { x: 950, y: 520 }, { x: 950, y: 225 }, { x: 1220, y: 225 }]],
    zones: [
      { id: 'sb2_n1', type: 'Naval', shape: 'rect', x: 375, y: 255, w: 195, h: 200, label: 'Deep Coral Harbor (Fish 2.5x DMG!)' },
      { id: 'sb2_n2', type: 'Naval', shape: 'rect', x: 705, y: 195, w: 190, h: 240, label: 'Outer Surf Bay (Fish 2.5x DMG!)' },
      { id: 'sb2_c1', type: 'Cliff', shape: 'rect', x: 55, y: 120, w: 175, h: 145, label: 'Lighthouse Bluff (+15% RNG)' },
    ],
    theme: { groundColor: '#E8D5A7', groundAccent: '#D9C28E', roadColor: '#926B41', roadBorder: '#5C3D1E', waterColor: '#0284C7', cliffColor: '#B49363' },
  },
  {
    id: 'event_tower_battles_keep',
    name: 'Void Border Keep',
    realm: 'standard',
    eventId: 'event_tower_battles',
    difficultyLabel: 'Hard',
    description: 'Classic twin-bridge border fortress built along concrete defensive bastions.',
    trackWidth: 42,
    paths: [[{ x: -20, y: 175 }, { x: 300, y: 175 }, { x: 300, y: 525 }, { x: 615, y: 525 }, { x: 615, y: 175 }, { x: 930, y: 175 }, { x: 930, y: 495 }, { x: 1220, y: 495 }]],
    zones: [
      { id: 'tb2_c1', type: 'Cliff', shape: 'rect', x: 375, y: 245, w: 170, h: 165, label: 'Keep Parapet (+15% RNG)' },
      { id: 'tb2_c2', type: 'Cliff', shape: 'rect', x: 695, y: 255, w: 170, h: 165, label: 'North Tower Bluff (+15% RNG)' },
    ],
    theme: { groundColor: '#3F4451', groundAccent: '#343945', roadColor: '#6B7280', roadBorder: '#374151', waterColor: '#4C1D95', cliffColor: '#52525B' },
  },
  {
    id: 'event_evolutions_foundry',
    name: 'Orbital Core Launchpad',
    realm: 'standard',
    eventId: 'event_evolutions',
    difficultyLabel: 'Hard',
    description: 'High-tech launchpad trench and reactor cooling canal for scientist extraction.',
    trackWidth: 42,
    paths: [[{ x: -20, y: 515 }, { x: 295, y: 515 }, { x: 295, y: 185 }, { x: 625, y: 185 }, { x: 625, y: 525 }, { x: 935, y: 525 }, { x: 935, y: 240 }, { x: 1220, y: 240 }]],
    zones: [
      { id: 'ev2_c1', type: 'Cliff', shape: 'rect', x: 370, y: 265, w: 180, h: 160, label: 'Launch Gantry (+15% RNG)' },
      { id: 'ev2_n1', type: 'Naval', shape: 'rect', x: 700, y: 225, w: 185, h: 205, label: 'Orbital Coolant Canal' },
    ],
    theme: { groundColor: '#0F172A', groundAccent: '#1E293B', roadColor: '#334155', roadBorder: '#38BDF8', waterColor: '#0E7490', cliffColor: '#475569' },
  },
  {
    id: 'event_space_station',
    name: 'GDA Horizon Orbital Deck',
    realm: 'standard',
    eventId: 'event_space_station',
    difficultyLabel: 'Nightmare',
    description: 'High-orbit space station flight deck above Earth with twin reactor cooling bays and elevated sensor trusses.',
    trackWidth: 44,
    paths: [
      [
        { x: -20, y: 180 },
        { x: 310, y: 180 },
        { x: 310, y: 525 },
        { x: 640, y: 525 },
        { x: 640, y: 195 },
        { x: 960, y: 195 },
        { x: 960, y: 460 },
        { x: 1220, y: 460 },
      ],
    ],
    zones: [
      { id: 'ss_c1', type: 'Cliff', shape: 'rect', x: 380, y: 245, w: 190, h: 170, label: 'Command Bridge (+15% RNG)' },
      { id: 'ss_c2', type: 'Cliff', shape: 'rect', x: 705, y: 265, w: 180, h: 155, label: 'Orbital Array (+15% RNG)' },
      { id: 'ss_n1', type: 'Naval', shape: 'rect', x: 60, y: 280, w: 185, h: 215, label: 'Zero-G Coolant Basin' },
    ],
    theme: { groundColor: '#0B1220', groundAccent: '#162033', roadColor: '#334155', roadBorder: '#38BDF8', waterColor: '#0EA5E9', cliffColor: '#475569' },
  },
  {
    id: 'event_space_station_ring',
    name: 'Horizon Centrifuge Ring',
    realm: 'standard',
    eventId: 'event_space_station',
    difficultyLabel: 'Nightmare',
    description: 'Twin-lane orbital docking ring converging into the central Horizon Reactor Spine.',
    trackWidth: 42,
    paths: [
      [{ x: -20, y: 185 }, { x: 340, y: 185 }, { x: 340, y: 360 }, { x: 860, y: 360 }, { x: 860, y: 210 }, { x: 1220, y: 210 }],
      [{ x: -20, y: 535 }, { x: 340, y: 535 }, { x: 340, y: 360 }, { x: 860, y: 360 }, { x: 860, y: 510 }, { x: 1220, y: 510 }],
    ],
    zones: [
      { id: 'ssr_c1', type: 'Cliff', shape: 'rect', x: 465, y: 125, w: 220, h: 135, label: 'Upper Gyro Ring (+15% RNG)' },
      { id: 'ssr_n1', type: 'Naval', shape: 'rect', x: 465, y: 455, w: 220, h: 165, label: 'Liquid Helium Tank' },
    ],
    theme: { groundColor: '#090F1C', groundAccent: '#141D2F', roadColor: '#334155', roadBorder: '#A855F7', waterColor: '#0284C7', cliffColor: '#475569' },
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

  // Event: Space Station (Orbit of Perfection)
  cyber_enforcer_mech: {
    id: 'cyber_enforcer_mech',
    name: 'Horizon Rogue Mech',
    hp: 3400,
    speed: 44,
    cashReward: 260,
    baseDamage: 32,
    radius: 18,
    color: '#1E293B',
    accentColor: '#A855F7',
    traits: ['Armored'],
    resistances: { Bullet: 0.4, Explosive: 0.65 },
    attackType: 'single',
    attackDamage: 70,
    attackRange: 175,
    attackCooldown: 2.2,
    isAntiAir: true,
    antiAirDamage: 125,
    antiAirRange: 235,
    antiAirCooldown: 1.5,
    description: 'Subverted Horizon defense walker firing dual laser & AA tracking bolts.',
  },
  hostile_evolved_ranger: {
    id: 'hostile_evolved_ranger',
    name: 'Corrupted Evolved Ranger',
    hp: 1900,
    speed: 0.001,
    cashReward: 420,
    baseDamage: 0,
    radius: 20,
    color: '#581C87',
    accentColor: '#38BDF8',
    traits: ['Armored', 'StunImmune'],
    resistances: { Bullet: 0.6 },
    attackType: 'snipe',
    attackDamage: 65,
    attackRange: 300,
    attackCooldown: 1.35,
    unitAttackType: 'ranged',
    unitAttackDamage: 85,
    unitAttackRange: 250,
    unitAttackCooldown: 1.2,
    isAntiAir: true,
    antiAirDamage: 105,
    antiAirRange: 280,
    antiAirCooldown: 1.3,
    isHostileTower: true,
    description: 'Hostile Corrupted Evolved Tower planted on the deck that snipes player towers & air units.',
  },
  hostile_evolved_juggernaut: {
    id: 'hostile_evolved_juggernaut',
    name: 'Corrupted Evolved Juggernaut',
    hp: 6200,
    speed: 0.001,
    cashReward: 950,
    baseDamage: 0,
    radius: 24,
    color: '#7F1D1D',
    accentColor: '#F59E0B',
    traits: ['Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.45, Fire: 0.6 },
    attackType: 'aoe',
    attackDamage: 95,
    attackRange: 260,
    attackCooldown: 2.0,
    attackSplash: 60,
    unitAttackType: 'ranged',
    unitAttackDamage: 165,
    unitAttackRange: 240,
    unitAttackCooldown: 1.4,
    isHostileTower: true,
    description: 'Heavy Corrupted Evolved Tower firing relentless minigun barrages into your defense line.',
  },
  hostile_evolved_railgunner: {
    id: 'hostile_evolved_railgunner',
    name: 'Corrupted Evolved Railgunner',
    hp: 4600,
    speed: 0.001,
    cashReward: 820,
    baseDamage: 0,
    radius: 22,
    color: '#0F172A',
    accentColor: '#F43F5E',
    traits: ['Armored', 'StunImmune'],
    resistances: { Bullet: 0.5, Laser: 0.55 },
    attackType: 'snipe',
    attackDamage: 185,
    attackRange: 340,
    attackCooldown: 3.4,
    unitAttackType: 'ranged',
    unitAttackDamage: 240,
    unitAttackRange: 310,
    unitAttackCooldown: 2.5,
    isAntiAir: true,
    antiAirDamage: 190,
    antiAirRange: 320,
    antiAirCooldown: 2.0,
    isHostileTower: true,
    description: 'Overcharged Corrupted Railgun emplacement sniping priority player towers across the deck.',
  },
  boss_mastermind_helena: {
    id: 'boss_mastermind_helena',
    name: 'The Mastermind (Director Helena)',
    hp: 155000,
    speed: 27,
    cashReward: 15000,
    baseDamage: 999,
    radius: 38,
    color: '#3B0764',
    accentColor: '#38BDF8',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.3, Explosive: 0.45, Laser: 0.65 },
    attackType: 'aoe',
    attackDamage: 265,
    attackRange: 270,
    attackCooldown: 9.5,
    attackSplash: 145,
    attackStun: 1.4,
    unitAttackType: 'ranged',
    unitAttackDamage: 720,
    unitAttackRange: 245,
    unitAttackCooldown: 1.5,
    isAntiAir: true,
    antiAirDamage: 280,
    antiAirRange: 270,
    antiAirCooldown: 1.6,
    description: 'Director Helena in her orbital cyber-exosuit, summoning hostile Evolved Towers and telegraphed orbital strikes.',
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

  // Event 7: The Division Part 1
  riot_looter: {
    id: 'riot_looter',
    name: 'Dark Zone Rioter',
    hp: 195,
    speed: 64,
    cashReward: 34,
    baseDamage: 9,
    radius: 11,
    color: '#475569',
    accentColor: '#F97316',
    traits: [],
    resistances: {},
    attackType: 'single',
    attackDamage: 14,
    attackRange: 105,
    attackCooldown: 2.2,
    description: 'Armed street looter charging across snowy quarantine barricades.',
  },
  cleaner_pyro: {
    id: 'cleaner_pyro',
    name: 'Cleaner Incinerator',
    hp: 640,
    speed: 44,
    cashReward: 68,
    baseDamage: 16,
    radius: 14,
    color: '#7C2D12',
    accentColor: '#FB923C',
    traits: ['Armored'],
    resistances: { Fire: 0.3, Bullet: 0.7 },
    attackType: 'burn',
    attackDamage: 26,
    attackRange: 120,
    attackCooldown: 2.4,
    attackBurnDps: 42,
    description: 'Hazmat pyro spraying scorching napalm onto nearby towers.',
  },
  lmb_shield: {
    id: 'lmb_shield',
    name: 'LMB Ballistic Sergeant',
    hp: 2600,
    speed: 35,
    cashReward: 195,
    baseDamage: 28,
    radius: 18,
    color: '#E2E8F0',
    accentColor: '#0EA5E9',
    traits: ['Armored'],
    resistances: { Bullet: 0.35, Explosive: 0.65 },
    attackType: 'single',
    attackDamage: 48,
    attackRange: 145,
    attackCooldown: 2.2,
    description: 'Winter-camo mercenary carrying a reinforced steel riot shield.',
  },
  boss_joe_ferro: {
    id: 'boss_joe_ferro',
    name: 'Joe Ferro',
    hp: 29000,
    speed: 28,
    cashReward: 3600,
    baseDamage: 999,
    radius: 30,
    color: '#9A3412',
    accentColor: '#FACC15',
    traits: ['Boss', 'Armored', 'StunImmune'],
    resistances: { Fire: 0.2, Bullet: 0.45 },
    attackType: 'aoe',
    attackDamage: 110,
    attackRange: 215,
    attackCooldown: 8.5,
    attackSplash: 110,
    attackBurnDps: 75,
    description: 'Cleaner Commander hurling explosive napalm canisters and summoning Incinerators.',
  },
  boss_bliss_chopper: {
    id: 'boss_bliss_chopper',
    name: 'Colonel Bliss Gunship',
    hp: 68000,
    speed: 34,
    cashReward: 7200,
    baseDamage: 999,
    radius: 35,
    color: '#1E293B',
    accentColor: '#38BDF8',
    traits: ['Boss', 'Flying', 'Armored', 'StunImmune'],
    resistances: { Bullet: 0.4, Explosive: 0.5 },
    attackType: 'aoe',
    attackDamage: 155,
    attackRange: 265,
    attackCooldown: 9.0,
    attackSplash: 135,
    description: 'Heavily armored LMB attack helicopter requiring strong Anti-Air coverage.',
  },

  // Event 8: The Division Part 2
  hyena_rusher: {
    id: 'hyena_rusher',
    name: 'Hyena Spice Rusher',
    hp: 380,
    speed: 98,
    cashReward: 44,
    baseDamage: 14,
    radius: 12,
    color: '#84CC16',
    accentColor: '#EC4899',
    traits: [],
    resistances: {},
    attackType: 'single',
    attackDamage: 24,
    attackRange: 95,
    attackCooldown: 1.8,
    description: 'Hyper-aggressive gang sprinter rushing the National Mall.',
  },
  outcast_bomber: {
    id: 'outcast_bomber',
    name: 'Outcast Plague Bomber',
    hp: 720,
    speed: 74,
    cashReward: 78,
    baseDamage: 24,
    radius: 14,
    color: '#65A30D',
    accentColor: '#FDE047',
    traits: [],
    resistances: {},
    attackType: 'aoe',
    attackDamage: 95,
    attackRange: 100,
    attackCooldown: 3.0,
    attackSplash: 95,
    description: 'Fanatic carrying volatile toxin packs toward tower clusters.',
  },
  black_tusk_robot: {
    id: 'black_tusk_robot',
    name: 'Black Tusk Stalker Hound',
    hp: 3400,
    speed: 58,
    cashReward: 240,
    baseDamage: 32,
    radius: 18,
    color: '#1E293B',
    accentColor: '#EF4444',
    traits: ['Armored', 'Stealth'],
    resistances: { Bullet: 0.45, Laser: 0.7 },
    attackType: 'snipe',
    attackDamage: 72,
    attackRange: 225,
    attackCooldown: 2.5,
    description: 'Cloaked quadruped sniper drone stalking the crashed Air Force One.',
  },
  boss_razorback_proto: {
    id: 'boss_razorback_proto',
    name: 'Razorback Prototype',
    hp: 38000,
    speed: 25,
    cashReward: 4400,
    baseDamage: 999,
    radius: 32,
    color: '#0F172A',
    accentColor: '#F43F5E',
    traits: ['Boss', 'Armored', 'StunImmune'],
    resistances: { Bullet: 0.35, Explosive: 0.5 },
    attackType: 'aoe',
    attackDamage: 135,
    attackRange: 240,
    attackCooldown: 9.0,
    attackSplash: 120,
    description: 'Mobile Black Tusk siege APC deploying drone escorts and missile salvos.',
  },
  boss_chimera_titan: {
    id: 'boss_chimera_titan',
    name: 'Black Tusk Chimera Titan',
    hp: 86000,
    speed: 26,
    cashReward: 8800,
    baseDamage: 999,
    radius: 36,
    color: '#111827',
    accentColor: '#38BDF8',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.3, Explosive: 0.45, Laser: 0.65 },
    attackType: 'stun',
    attackDamage: 175,
    attackRange: 260,
    attackCooldown: 9.5,
    attackSplash: 140,
    attackStun: 1.3,
    description: 'Colossal Black Tusk command mech launching EMP shockwaves.',
  },

  // Event 9: Santa's Plea
  plague_elf: {
    id: 'plague_elf',
    name: 'Plague Workshop Elf',
    hp: 230,
    speed: 78,
    cashReward: 38,
    baseDamage: 12,
    radius: 11,
    color: '#16A34A',
    accentColor: '#EF4444',
    traits: ['FreezeImmune'],
    resistances: {},
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    description: 'Corrupted toy-maker sprinting out of the blighted workshops.',
  },
  toxic_reindeer: {
    id: 'toxic_reindeer',
    name: 'Blighted Reindeer',
    hp: 1100,
    speed: 68,
    cashReward: 95,
    baseDamage: 20,
    radius: 15,
    color: '#78350F',
    accentColor: '#84CC16',
    traits: ['FreezeImmune'],
    resistances: { Ice: 0.45 },
    attackType: 'single',
    attackDamage: 35,
    attackRange: 120,
    attackCooldown: 2.3,
    description: 'Mutated crimson-nosed stag charging down the workshop lane.',
  },
  plague_nutcracker: {
    id: 'plague_nutcracker',
    name: 'Plague Nutcracker Guard',
    hp: 3800,
    speed: 34,
    cashReward: 260,
    baseDamage: 40,
    radius: 20,
    color: '#991B1B',
    accentColor: '#A3E635',
    traits: ['Armored', 'FreezeImmune'],
    resistances: { Bullet: 0.4, Ice: 0.35 },
    attackType: 'aoe',
    attackDamage: 75,
    attackRange: 150,
    attackCooldown: 2.8,
    attackSplash: 75,
    description: 'Clockwork toy soldier infused with North Pole plague toxins.',
  },
  boss_plague_toy_mech: {
    id: 'boss_plague_toy_mech',
    name: 'Plague Toy-Mech',
    hp: 32000,
    speed: 28,
    cashReward: 3800,
    baseDamage: 999,
    radius: 31,
    color: '#166534',
    accentColor: '#F43F5E',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.35, Ice: 0.3 },
    attackType: 'aoe',
    attackDamage: 120,
    attackRange: 225,
    attackCooldown: 8.8,
    attackSplash: 115,
    description: 'Hijacked giant wind-up toy mech stomping toward Santa’s Vault.',
  },
  boss_plague_krampus: {
    id: 'boss_plague_krampus',
    name: 'Plague-Lord Krampus',
    hp: 76000,
    speed: 27,
    cashReward: 7800,
    baseDamage: 999,
    radius: 36,
    color: '#450A0A',
    accentColor: '#84CC16',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.3, Explosive: 0.45, Ice: 0.25 },
    attackType: 'stun',
    attackDamage: 165,
    attackRange: 255,
    attackCooldown: 9.5,
    attackSplash: 135,
    attackStun: 1.2,
    description: 'Corrupted winter demon wielding toxic chains and summoning Plague Elves.',
  },

  // Event 10: Summer Break (Fish-People deal 2.5x DMG to Naval towers!)
  crab_crawler: {
    id: 'crab_crawler',
    name: 'Razor Reef Crab',
    hp: 260,
    speed: 70,
    cashReward: 40,
    baseDamage: 12,
    radius: 12,
    color: '#EA580C',
    accentColor: '#FDE047',
    traits: ['Armored'],
    resistances: { Bullet: 0.65 },
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    description: 'Armored crustacean swarming up the coral beach.',
  },
  fish_person_raider: {
    id: 'fish_person_raider',
    name: 'Zombie Fish-Person Raider',
    hp: 950,
    speed: 58,
    cashReward: 95,
    baseDamage: 20,
    radius: 15,
    color: '#0D9488',
    accentColor: '#5EEAD4',
    traits: ['Stealth'],
    resistances: { Fire: 0.45 },
    attackType: 'single',
    attackDamage: 52,
    attackRange: 175,
    attackCooldown: 2.0,
    navalDamageMult: 2.5,
    isWaterborne: true,
    description: 'Abyssal undead swimmer that deals 2.5x BONUS DAMAGE to Naval towers!',
  },
  abyssal_harpooner: {
    id: 'abyssal_harpooner',
    name: 'Abyssal Deep-Harpooner',
    hp: 3200,
    speed: 40,
    cashReward: 230,
    baseDamage: 35,
    radius: 19,
    color: '#115E59',
    accentColor: '#38BDF8',
    traits: ['Armored'],
    resistances: { Bullet: 0.45, Fire: 0.4 },
    attackType: 'snipe',
    attackDamage: 88,
    attackRange: 235,
    attackCooldown: 2.4,
    navalDamageMult: 2.5,
    isWaterborne: true,
    description: 'Sniper Fish-Person targeting Naval vessels for 2.5x hull damage!',
  },
  boss_shark_titan: {
    id: 'boss_shark_titan',
    name: 'Megalodon Shark-Titan',
    hp: 34000,
    speed: 30,
    cashReward: 4000,
    baseDamage: 999,
    radius: 32,
    color: '#0F766E',
    accentColor: '#F43F5E',
    traits: ['Boss', 'Armored', 'StunImmune'],
    resistances: { Bullet: 0.4, Fire: 0.35 },
    attackType: 'aoe',
    attackDamage: 125,
    attackRange: 235,
    attackCooldown: 8.8,
    attackSplash: 115,
    navalDamageMult: 2.5,
    isWaterborne: true,
    description: 'Bipedal abyssal shark juggernaut tearing through Naval towers (2.5x DMG)!',
  },
  boss_kraken_king: {
    id: 'boss_kraken_king',
    name: 'The Kraken-King',
    hp: 82000,
    speed: 26,
    cashReward: 8500,
    baseDamage: 999,
    radius: 38,
    color: '#134E4A',
    accentColor: '#22D3EE',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.3, Explosive: 0.45, Fire: 0.3 },
    attackType: 'stun',
    attackDamage: 170,
    attackRange: 265,
    attackCooldown: 9.5,
    attackSplash: 145,
    attackStun: 1.3,
    navalDamageMult: 2.5,
    isWaterborne: true,
    description: 'Tidal Abyssal Sovereign dealing 2.5x Naval ambush damage & summoning Fish-People!',
  },
  tb_speedy_raider: {
    id: 'tb_speedy_raider', name: 'Speedy Raider', hp: 260, speed: 95, cashReward: 22, baseDamage: 6, radius: 12,
    color: '#F97316', accentColor: '#FDBA74', traits: [], resistances: {}, attackType: 'none', attackDamage: 0, attackRange: 0, attackCooldown: 0,
    description: 'Fast trench raider that sprints for the base.',
  },
  tb_abnormal_mutant: {
    id: 'tb_abnormal_mutant', name: 'Abnormal Mutant', hp: 1400, speed: 30, cashReward: 90, baseDamage: 14, radius: 18,
    color: '#84CC16', accentColor: '#D9F99D', traits: ['Armored'], resistances: { Bullet: 0.5, Explosive: 0.7 }, attackType: 'none', attackDamage: 0, attackRange: 0, attackCooldown: 0, regenPerSec: 25,
    description: 'Mutated soldier with heavy resistances and slow regeneration.',
  },
  tb_hidden_shade: {
    id: 'tb_hidden_shade', name: 'Hidden Shade', hp: 600, speed: 46, cashReward: 60, baseDamage: 10, radius: 13,
    color: '#1E1B4B', accentColor: '#A78BFA', traits: ['Stealth'], resistances: {}, attackType: 'single', attackDamage: 30, attackRange: 70, attackCooldown: 2.0,
    description: 'Stealth ambusher that only shows up to detection towers.',
  },
  tb_void_wraith: {
    id: 'tb_void_wraith', name: 'Void Wraith', hp: 900, speed: 44, cashReward: 80, baseDamage: 12, radius: 14,
    color: '#7C3AED', accentColor: '#C4B5FD', traits: ['Flying'], resistances: { Laser: 0.6 }, attackType: 'single', attackDamage: 40, attackRange: 90, attackCooldown: 1.8,
    description: 'Flying void spirit that drifts over the trench walls.',
  },
  boss_jack_void_guardian: {
    id: 'boss_jack_void_guardian', name: 'Jack, the Void Guardian', hp: 42000, speed: 28, cashReward: 4200, baseDamage: 999, radius: 32,
    color: '#312E81', accentColor: '#A855F7', traits: ['Boss', 'Armored', 'StunImmune'], resistances: { Bullet: 0.35, Explosive: 0.4 }, attackType: 'aoe', attackDamage: 120, attackRange: 200, attackCooldown: 8, attackSplash: 110, regenPerSec: 180,
    description: 'Wave 25 sub-boss. Rips through the bastion with void shockwaves.',
  },
  boss_void_reaver_apex: {
    id: 'boss_void_reaver_apex', name: 'Void Reaver Apex', hp: 70000, speed: 24, cashReward: 7000, baseDamage: 999, radius: 36,
    color: '#1E1B4B', accentColor: '#E879F9', traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'], resistances: { Bullet: 0.4, Explosive: 0.45 }, attackType: 'aoe', attackDamage: 160, attackRange: 240, attackCooldown: 9, attackSplash: 130, regenPerSec: 240,
    description: 'Wave 30 final boss. A void apex that tears the crossroad apart.',
  },
  // Wave-smoothing light early variants (no Armor/Stealth/Flying in early waves)
  iron_infantry: {
    id: 'iron_infantry',
    name: 'Clockwork Rifleman',
    hp: 210,
    speed: 58,
    cashReward: 34,
    baseDamage: 10,
    radius: 12,
    color: '#92400E',
    accentColor: '#FDE68A',
    traits: [],
    resistances: {},
    attackType: 'single',
    attackDamage: 14,
    attackRange: 110,
    attackCooldown: 2.4,
    description: 'Early brass-plate sky-infantry without heavy armor.',
  },
  tide_runner: {
    id: 'tide_runner',
    name: 'Reef Skitterer',
    hp: 195,
    speed: 74,
    cashReward: 32,
    baseDamage: 10,
    radius: 11,
    color: '#EA580C',
    accentColor: '#FDE047',
    traits: [],
    resistances: {},
    attackType: 'none',
    attackDamage: 0,
    attackRange: 0,
    attackCooldown: 0,
    description: 'Unarmored juvenile reef crawler swarming early beach waves.',
  },
  ww1_conscript: {
    id: 'ww1_conscript',
    name: 'Trench Rifleman',
    hp: 580,
    speed: 52,
    cashReward: 68,
    baseDamage: 14,
    radius: 13,
    color: '#78716C',
    accentColor: '#F59E0B',
    traits: [],
    resistances: {},
    attackType: 'single',
    attackDamage: 24,
    attackRange: 120,
    attackCooldown: 2.2,
    description: 'Temporal trench infantry surging out of Wave 6-7 WW1 rifts.',
  },
  // Event 11: Operation Evolutions (Rogue AI / Pissed-Off Robots)
  rogue_servo_bot: {
    id: 'rogue_servo_bot',
    name: 'Enraged Lab Servo-Bot',
    hp: 220,
    speed: 68,
    cashReward: 36,
    baseDamage: 12,
    radius: 12,
    color: '#64748B',
    accentColor: '#EF4444',
    traits: [],
    resistances: {},
    attackType: 'single',
    attackDamage: 18,
    attackRange: 95,
    attackCooldown: 2.1,
    description: 'Overridden service droid hunting the fleeing research team.',
  },
  rogue_stealth_bot: {
    id: 'rogue_stealth_bot',
    name: 'Infiltrator Assassin-Bot',
    hp: 460,
    speed: 82,
    cashReward: 58,
    baseDamage: 15,
    radius: 13,
    color: '#1E1B4B',
    accentColor: '#F43F5E',
    traits: ['Stealth'],
    resistances: {},
    attackType: 'single',
    attackDamage: 28,
    attackRange: 115,
    attackCooldown: 2.0,
    description: 'Optic-cloaked security droid stalking the lab perimeter.',
  },
  rogue_security_drone: {
    id: 'rogue_security_drone',
    name: 'Rogue Security Drone',
    hp: 720,
    speed: 86,
    cashReward: 84,
    baseDamage: 18,
    radius: 14,
    color: '#0E7490',
    accentColor: '#FB7185',
    traits: ['Flying'],
    resistances: {},
    attackType: 'single',
    attackDamage: 34,
    attackRange: 145,
    attackCooldown: 2.0,
    description: 'Rogue AI quad-rotor sweeping the test gantry from above.',
  },
  rogue_assault_mech: {
    id: 'rogue_assault_mech',
    name: 'Rogue Loader-Mech',
    hp: 2900,
    speed: 36,
    cashReward: 215,
    baseDamage: 30,
    radius: 19,
    color: '#312E81',
    accentColor: '#A855F7',
    traits: ['Armored'],
    resistances: { Bullet: 0.45, Explosive: 0.65 },
    attackType: 'aoe',
    attackDamage: 72,
    attackRange: 160,
    attackCooldown: 2.8,
    attackSplash: 75,
    description: 'Heavy industrial exo-loader rampaging through Sector-7.',
  },
  boss_rogue_sentinel_alpha: {
    id: 'boss_rogue_sentinel_alpha',
    name: 'Sentinel Alpha MK-IV',
    hp: 34000,
    speed: 28,
    cashReward: 3800,
    baseDamage: 999,
    radius: 32,
    color: '#1E293B',
    accentColor: '#A855F7',
    traits: ['Boss', 'Armored', 'StunImmune'],
    resistances: { Bullet: 0.35, Explosive: 0.5 },
    attackType: 'aoe',
    attackDamage: 125,
    attackRange: 230,
    attackCooldown: 9.0,
    attackSplash: 115,
    description: 'Wave 25 Sub-Boss: rogue facility guardian locking plasma beams onto towers.',
  },
  boss_rogue_mainframe: {
    id: 'boss_rogue_mainframe',
    name: 'Rogue Omega Mainframe',
    hp: 78000,
    speed: 25,
    cashReward: 8400,
    baseDamage: 999,
    radius: 36,
    color: '#0F172A',
    accentColor: '#F43F5E',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.3, Explosive: 0.45, Laser: 0.6 },
    attackType: 'stun',
    attackDamage: 170,
    attackRange: 255,
    attackCooldown: 9.5,
    attackSplash: 140,
    attackStun: 1.3,
    unitAttackType: 'ranged',
    unitAttackDamage: 240,
    unitAttackRange: 195,
    unitAttackCooldown: 2.2,
    description: 'Wave 30 Final Boss: mobile Omega AI chassis trying to wipe out the Evolutions team.',
  },
  // Frostpunk Story Event 3: The Last Autumn (Workers & Prisoners Rebellion)
  rebel_striker: {
    id: 'rebel_striker',
    name: 'Mutinous Striker',
    hp: 215,
    speed: 62,
    cashReward: 36,
    baseDamage: 10,
    radius: 12,
    color: '#991B1B',
    accentColor: '#FDE047',
    traits: [],
    resistances: {},
    attackType: 'single',
    attackDamage: 18,
    attackRange: 95,
    attackCooldown: 2.1,
    description: 'Angry Site 113 dockworker wielding iron crowbars and petrol bottles.',
  },
  rebel_convict: {
    id: 'rebel_convict',
    name: 'Armored Convict Rioter',
    hp: 980,
    speed: 52,
    cashReward: 85,
    baseDamage: 16,
    radius: 15,
    color: '#450A0A',
    accentColor: '#F97316',
    traits: ['Armored'],
    resistances: { Bullet: 0.55 },
    attackType: 'single',
    attackDamage: 32,
    attackRange: 110,
    attackCooldown: 2.0,
    unitAttackType: 'melee',
    unitAttackDamage: 115,
    unitAttackRange: 52,
    unitAttackCooldown: 1.5,
    description: 'Chain-clad Site 113 prisoner who smashes frontline allied units in close combat.',
  },
  rebel_foreman: {
    id: 'rebel_foreman',
    name: 'Rogue Steam Foreman',
    hp: 2600,
    speed: 38,
    cashReward: 205,
    baseDamage: 28,
    radius: 19,
    color: '#78350F',
    accentColor: '#38BDF8',
    traits: ['Armored'],
    resistances: { Bullet: 0.45, Fire: 0.4 },
    attackType: 'aoe',
    attackDamage: 62,
    attackRange: 165,
    attackCooldown: 2.8,
    attackSplash: 70,
    unitAttackType: 'ranged',
    unitAttackDamage: 165,
    unitAttackRange: 155,
    unitAttackCooldown: 1.8,
    description: 'Heavy steam-rivet gunner targeting both towers and spawner reinforcements.',
  },
  rebel_exosuit_breaker: {
    id: 'rebel_exosuit_breaker',
    name: 'Steam-Crusher Automaton',
    hp: 5400,
    speed: 30,
    cashReward: 340,
    baseDamage: 40,
    radius: 22,
    color: '#3F3F46',
    accentColor: '#EF4444',
    traits: ['Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.35, Explosive: 0.6 },
    attackType: 'stun',
    attackDamage: 88,
    attackRange: 155,
    attackCooldown: 3.1,
    attackSplash: 85,
    attackStun: 1.1,
    unitAttackType: 'melee',
    unitAttackDamage: 290,
    unitAttackRange: 62,
    unitAttackCooldown: 1.7,
    description: 'Hijacked industrial crane-suit smashing barriers and allied armored units.',
  },
  boss_strike_leader: {
    id: 'boss_strike_leader',
    name: 'Red-Banner Forewoman',
    hp: 26000,
    speed: 29,
    cashReward: 3200,
    baseDamage: 999,
    radius: 31,
    color: '#7F1D1D',
    accentColor: '#FACC15',
    traits: ['Boss', 'Armored', 'StunImmune'],
    resistances: { Bullet: 0.4, Fire: 0.5 },
    attackType: 'aoe',
    attackDamage: 105,
    attackRange: 215,
    attackCooldown: 8.5,
    attackSplash: 110,
    unitAttackType: 'ranged',
    unitAttackDamage: 260,
    unitAttackRange: 185,
    unitAttackCooldown: 2.0,
    description: 'Wave 12 Sub-Boss: Rebellion Commander rallying rioters against Site 113.',
  },
  boss_rebellion_warden: {
    id: 'boss_rebellion_warden',
    name: 'Dread-Marshal of Site 113',
    hp: 62000,
    speed: 26,
    cashReward: 7400,
    baseDamage: 999,
    radius: 36,
    color: '#450A0A',
    accentColor: '#FB923C',
    traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'],
    resistances: { Bullet: 0.35, Explosive: 0.45, Ice: 0.4 },
    attackType: 'stun',
    attackDamage: 145,
    attackRange: 245,
    attackCooldown: 9.2,
    attackSplash: 135,
    attackStun: 1.3,
    unitAttackType: 'ranged',
    unitAttackDamage: 380,
    unitAttackRange: 210,
    unitAttackCooldown: 1.9,
    description: 'Wave 15 Final Boss: Armored steam-juggernaut leading the final winter revolt!',
  },
};

export function getEventById(id?: string): EventDefinition | undefined {
  return EVENTS_LIST.find((e) => e.id === id);
}

export function getEventMapById(id: string): MapDefinition | undefined {
  return EVENT_MAPS.find((m) => m.id === id);
}

export function getEventMapsForEvent(eventId: EventId): MapDefinition[] {
  const ev = getEventById(eventId);
  if (!ev) return [];
  const ids = [ev.mapId, ...(ev.alternateMapIds ?? [])];
  const out: MapDefinition[] = [];
  for (const mid of ids) {
    const m = getEventMapById(mid);
    if (m && !out.some((x) => x.id === m.id)) out.push(m);
  }
  for (const m of EVENT_MAPS) {
    if (m.eventId === eventId && !out.some((x) => x.id === m.id)) out.push(m);
  }
  return out;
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

  if (eventId === 'event_tower_battles') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'tb_speedy_raider', count: c(8), interval: 0.7, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'tb_speedy_raider', count: c(5 + Math.floor(scale * 0.7)), interval: 0.6, delay: 0, pathIndex: 0 });
      if (waveNumber >= 6) {
        groups.push({ enemyId: 'tb_hidden_shade', count: c(2 + Math.floor(scale * 0.35)), interval: 1.2, delay: 1, pathIndex: 0 });
      }
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'tb_abnormal_mutant', count: c(1 + Math.floor((waveNumber - 6) * 0.3)), interval: 2.0, delay: 2, pathIndex: 0 });
      }
      if (waveNumber >= 10) {
        groups.push({ enemyId: 'tb_void_wraith', count: c(2 + Math.floor((waveNumber - 8) * 0.3)), interval: 1.6, delay: 3, pathIndex: 0 });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_jack_void_guardian', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS APPROACHING: Jack, the Void Guardian!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_void_reaver_apex', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: VOID REAVER APEX!';
    }
  } else if (eventId === 'event_red_dawn') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'heavy_zombie', count: c(8), interval: 0.9, delay: 0, pathIndex: 0 });
    } else if (waveNumber < 5) {
      groups.push({ enemyId: 'heavy_zombie', count: c(6 + Math.floor(scale * 0.8)), interval: 0.75, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'heavy_zombie', count: c(6 + Math.floor(scale * 0.85)), interval: 0.55, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'mutated_stalker', count: c(3 + Math.floor((waveNumber - 4) * 0.65)), interval: 0.65, delay: 1.5, pathIndex: 0 });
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
      groups.push({ enemyId: 'iron_infantry', count: c(8), interval: 0.9, delay: 0, pathIndex: 0 });
    } else if (waveNumber < 6) {
      groups.push({ enemyId: 'iron_infantry', count: c(6 + Math.floor(scale * 0.8)), interval: 0.7, delay: 0, pathIndex: lane(waveNumber) });
    } else {
      groups.push({ enemyId: 'iron_infantry', count: c(5 + Math.floor(scale * 0.75)), interval: 0.65, delay: 0, pathIndex: lane(waveNumber) });
      groups.push({ enemyId: 'iron_fighter_escort', count: c(2 + Math.floor((waveNumber - 5) * 0.5)), interval: 0.85, delay: 1.8, pathIndex: 1 % Math.max(1, pathCount) });
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'clockwork_paratrooper', count: c(3 + Math.floor((waveNumber - 6) * 0.55)), interval: 0.85, delay: 2.2, pathIndex: lane(1) });
      }
      if (waveNumber >= 10) {
        groups.push({ enemyId: 'steampunk_zeppelin', count: c(1 + Math.floor((waveNumber - 8) * 0.3)), interval: 2.2, delay: 3, pathIndex: 1 % Math.max(1, pathCount) });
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
    } else if (waveNumber < 5) {
      groups.push({ enemyId: 'zombie', count: c(8 + Math.floor(scale * 0.8)), interval: 0.7, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'spectral_echo', count: c(4 + Math.floor((waveNumber - 4) * 0.7)), interval: 0.6, delay: 0, pathIndex: 0 });
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'hollow_knight', count: c(1 + Math.floor((waveNumber - 6) * 0.35)), interval: 1.6, delay: 2.5, pathIndex: 0 });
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
  } else if (eventId === 'event_division_part1') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'riot_looter', count: c(9), interval: 0.85, delay: 0, pathIndex: 0 });
    } else if (waveNumber < 8) {
      groups.push({ enemyId: 'riot_looter', count: c(7 + Math.floor(scale * 0.8)), interval: 0.65, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'riot_looter', count: c(6 + Math.floor(scale * 0.8)), interval: 0.55, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'cleaner_pyro', count: c(3 + Math.floor((waveNumber - 6) * 0.55)), interval: 0.9, delay: 1.5, pathIndex: 0 });
      if (waveNumber >= 9) {
        groups.push({ enemyId: 'lmb_shield', count: c(1 + Math.floor((waveNumber - 7) * 0.35)), interval: 1.7, delay: 3, pathIndex: 0 });
      }
      if (waveNumber >= 13) {
        groups.push({ enemyId: 'jetpack_raider', count: c(3 + Math.floor((waveNumber - 11) * 0.4)), interval: 1.0, delay: 4, pathIndex: 0 });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_joe_ferro', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS: JOE FERRO ENTERING THE DARK ZONE!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_bliss_chopper', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: COLONEL BLISS GUNSHIP!';
    }
  } else if (eventId === 'event_division_part2') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'hyena_rusher', count: c(9), interval: 0.75, delay: 0, pathIndex: lane(0) });
    } else {
      groups.push({ enemyId: 'hyena_rusher', count: c(6 + Math.floor(scale * 0.85)), interval: 0.5, delay: 0, pathIndex: lane(waveNumber) });
      groups.push({ enemyId: 'outcast_bomber', count: c(4 + Math.floor(scale * 0.55)), interval: 0.85, delay: 1.5, pathIndex: lane(1) });
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'black_tusk_robot', count: c(1 + Math.floor((waveNumber - 6) * 0.38)), interval: 1.6, delay: 3, pathIndex: 0 });
      }
      if (waveNumber >= 14) {
        groups.push({ enemyId: 'cyber_drone_elite', count: c(2 + Math.floor((waveNumber - 12) * 0.4)), interval: 1.1, delay: 4, pathIndex: lane(1) });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_razorback_proto', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS: BLACK TUSK RAZORBACK PROTOTYPE!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_chimera_titan', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: BLACK TUSK CHIMERA TITAN!';
    }
  } else if (eventId === 'event_santas_plea') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'plague_elf', count: c(9), interval: 0.85, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'plague_elf', count: c(6 + Math.floor(scale * 0.85)), interval: 0.55, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'toxic_reindeer', count: c(3 + Math.floor(scale * 0.55)), interval: 0.9, delay: 1.5, pathIndex: 0 });
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'plague_nutcracker', count: c(1 + Math.floor((waveNumber - 6) * 0.35)), interval: 1.7, delay: 3, pathIndex: 0 });
      }
      if (waveNumber >= 13) {
        groups.push({ enemyId: 'frostbite_drone', count: c(3 + Math.floor((waveNumber - 11) * 0.38)), interval: 1.0, delay: 4, pathIndex: 0 });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_plague_toy_mech', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS: PLAGUE TOY-MECH!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_plague_krampus', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: PLAGUE-LORD KRAMPUS!';
    }
  } else if (eventId === 'event_summer_break') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'tide_runner', count: c(9), interval: 0.8, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'tide_runner', count: c(6 + Math.floor(scale * 0.8)), interval: 0.58, delay: 0, pathIndex: 0 });
      if (waveNumber >= 5) {
        groups.push({ enemyId: 'fish_person_raider', count: c(3 + Math.floor((waveNumber - 4) * 0.6)), interval: 0.8, delay: 1.5, pathIndex: 0 });
      }
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'crab_crawler', count: c(4 + Math.floor((waveNumber - 6) * 0.5)), interval: 0.7, delay: 2.2, pathIndex: 0 });
      }
      if (waveNumber >= 10) {
        groups.push({ enemyId: 'abyssal_harpooner', count: c(1 + Math.floor((waveNumber - 8) * 0.35)), interval: 1.65, delay: 3, pathIndex: 0 });
      }
      if (waveNumber >= 14) {
        groups.push({ enemyId: 'storm_wyvern', count: c(2 + Math.floor((waveNumber - 12) * 0.35)), interval: 1.4, delay: 4, pathIndex: 0 });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_shark_titan', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS: MEGALODON SHARK-TITAN!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_kraken_king', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: THE KRAKEN-KING!';
    }
  } else if (eventId === 'event_evolutions') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'rogue_servo_bot', count: c(9), interval: 0.8, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'rogue_servo_bot', count: c(6 + Math.floor(scale * 0.8)), interval: 0.55, delay: 0, pathIndex: 0 });
      if (waveNumber >= 5) {
        groups.push({ enemyId: 'rogue_stealth_bot', count: c(3 + Math.floor((waveNumber - 4) * 0.5)), interval: 0.9, delay: 1.5, pathIndex: 0 });
      }
      if (waveNumber >= 6) {
        groups.push({ enemyId: 'rogue_security_drone', count: c(3 + Math.floor((waveNumber - 5) * 0.45)), interval: 1.0, delay: 2.2, pathIndex: 0 });
      }
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'rogue_assault_mech', count: c(1 + Math.floor((waveNumber - 7) * 0.35)), interval: 1.8, delay: 3.0, pathIndex: 0 });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_rogue_sentinel_alpha', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS: SENTINEL ALPHA MK-IV!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_rogue_mainframe', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 30 — FINAL BOSS: ROGUE OMEGA MAINFRAME!';
    }
  } else if (eventId === 'event_fp_arks' || eventId === 'event_fp_refugees' || eventId === 'event_fp_surge') {
    if (waveNumber === 1) {
      groups.push({ enemyId: 'frozen_walker', count: c(8), interval: 0.9, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'frozen_walker', count: c(6 + Math.floor(scale * 0.8)), interval: 0.6, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'frost_runner', count: c(4 + Math.floor(scale * 0.6)), interval: 0.65, delay: 1.4, pathIndex: lane(1) });
      if (waveNumber >= 6) {
        groups.push({ enemyId: 'blizzard_stalker', count: c(3 + Math.floor(scale * 0.45)), interval: 0.85, delay: 2.2, pathIndex: lane(1) });
      }
      if (waveNumber >= 9) {
        groups.push({ enemyId: 'cryo_juggernaut', count: c(1 + Math.floor((waveNumber - 8) * 0.35)), interval: 1.75, delay: 3.2, pathIndex: 0 });
      }
      if (waveNumber >= 15) {
        groups.push({ enemyId: 'blizzard_golem', count: c(1 + Math.floor((waveNumber - 13) * 0.3)), interval: 1.9, delay: 4.2, pathIndex: lane(1) });
      }
    }
    if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_frost_colossus', count: 1, interval: 1, delay: 5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — SUB-BOSS APPROACHING: FROST COLOSSUS!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_permafrost_leviathan', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement =
        eventId === 'event_fp_refugees'
          ? 'WAVE 30 — FINAL BOSS: LEVIATHAN BREACHING THE REFUGEE GATE!'
          : eventId === 'event_fp_surge'
            ? 'WAVE 30 — FINAL BOSS: LEVIATHAN ASSAULTING THE TITAN!'
            : 'WAVE 30 — FINAL BOSS: LEVIATHAN DESCENDING ON THE ARKS!';
    }
  } else if (eventId === 'event_fp_last_autumn') {
    // 15-Wave Sprint: Golden Autumn (W1-5) -> Early Frost (W6-10) -> Deep Winter (W11-15)
    if (waveNumber === 1) {
      groups.push({ enemyId: 'rebel_striker', count: c(8), interval: 0.85, delay: 0, pathIndex: 0 });
    } else {
      groups.push({ enemyId: 'rebel_striker', count: c(6 + Math.floor(waveNumber * 1.1)), interval: 0.55, delay: 0, pathIndex: 0 });
      if (waveNumber >= 4) {
        groups.push({ enemyId: 'rebel_convict', count: c(2 + Math.floor((waveNumber - 3) * 0.65)), interval: 0.9, delay: 1.5, pathIndex: 0 });
      }
      if (waveNumber >= 7) {
        groups.push({ enemyId: 'rebel_foreman', count: c(1 + Math.floor((waveNumber - 6) * 0.5)), interval: 1.6, delay: 2.5, pathIndex: 0 });
      }
      if (waveNumber >= 10) {
        groups.push({ enemyId: 'rebel_exosuit_breaker', count: c(1 + Math.floor((waveNumber - 9) * 0.45)), interval: 1.9, delay: 3.5, pathIndex: 0 });
      }
    }
    if (waveNumber === 6) {
      bossAnnouncement = 'SEASON SHIFT: EARLY FROST (-25°C) · WINTER STRIKE ESCALATING!';
    } else if (waveNumber === 11) {
      bossAnnouncement = 'SEASON SHIFT: DEEP WINTER (-70°C) · REBELLION FINAL PUSH!';
    } else if (waveNumber === 12) {
      groups.push({ enemyId: 'boss_strike_leader', count: 1, interval: 1, delay: 4.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 12 — SUB-BOSS APPROACHING: RED-BANNER FOREWOMAN!';
    } else if (waveNumber === 15) {
      groups.push({ enemyId: 'boss_rebellion_warden', count: 1, interval: 1, delay: 5.0, pathIndex: 0 });
      bossAnnouncement = 'WAVE 15 — FINAL BOSS: DREAD-MARSHAL OF SITE 113!';
    }
  } else {
    // event_paradox_protocol (30 waves, Era shifts every 5 waves)
    const eraIndex = Math.floor((waveNumber - 1) / 5) % 3;
    if (waveNumber === 1) {
      groups.push({ enemyId: 'heavy_zombie', count: c(8), interval: 0.85, delay: 0, pathIndex: 0 });
    } else if (eraIndex === 0) {
      groups.push({ enemyId: 'heavy_zombie', count: c(6 + Math.floor(scale * 0.85)), interval: 0.55, delay: 0, pathIndex: 0 });
      if (waveNumber >= 8) {
        groups.push({ enemyId: 'armored_grunt', count: c(4 + Math.floor((waveNumber - 6) * 0.55)), interval: 0.75, delay: 1.5, pathIndex: 0 });
      }
    } else if (eraIndex === 1) {
      if (waveNumber < 8) {
        groups.push({ enemyId: 'ww1_conscript', count: c(6 + Math.floor(scale * 0.55)), interval: 0.8, delay: 0, pathIndex: 0 });
      } else {
        groups.push({ enemyId: 'ww1_stormtrooper', count: c(4 + Math.floor(scale * 0.45)), interval: 1.0, delay: 0, pathIndex: 0 });
        groups.push({ enemyId: 'heavy_tank', count: c(2 + Math.floor((waveNumber - 7) * 0.25)), interval: 1.7, delay: 2.5, pathIndex: 0 });
      }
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
