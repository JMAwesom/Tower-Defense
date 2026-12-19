import { EnemyArchetype, GameModeConfig, GameModeId, WaveDefinition, WaveGroup } from '../types/game';

export const ENEMY_ARCHETYPES: Record<string, EnemyArchetype> = {
  zombie: {
    id: 'zombie', name: 'Zombie', hp: 55, speed: 46, cashReward: 18, baseDamage: 5, radius: 11,
    color: '#4D7C0F', accentColor: '#84CC16', traits: [], resistances: {},
    attackType: 'none', attackDamage: 0, attackRange: 0, attackCooldown: 0,
    description: 'Standard frontline undead foot soldier.',
  },
  speedy: {
    id: 'speedy', name: 'Runner Zombie', hp: 42, speed: 82, cashReward: 20, baseDamage: 6, radius: 10,
    color: '#0EA5E9', accentColor: '#BAE6FD', traits: [], resistances: {},
    attackType: 'none', attackDamage: 0, attackRange: 0, attackCooldown: 0,
    description: 'Fast-moving sprint zombie testing early fire rate.',
  },
  heavy: {
    id: 'heavy', name: 'Brute Zombie', hp: 210, speed: 32, cashReward: 42, baseDamage: 14, radius: 15,
    color: '#3F6212', accentColor: '#BEF264', traits: ['Armored'], resistances: { Bullet: 0.7 },
    attackType: 'none', attackDamage: 0, attackRange: 0, attackCooldown: 0,
    description: 'Bulky zombie with light 30% Bullet resistance.',
  },
  stealth_scout: {
    id: 'stealth_scout', name: 'Stealth Scout', hp: 110, speed: 68, cashReward: 34, baseDamage: 10, radius: 11,
    color: '#475569', accentColor: '#94A3B8', traits: ['Stealth'], resistances: {},
    attackType: 'none', attackDamage: 0, attackRange: 0, attackCooldown: 0,
    description: 'Camouflaged infiltrator requiring Stealth Detection to target.',
  },
  armored_zombie: {
    id: 'armored_zombie', name: 'Armored Soldier', hp: 480, speed: 38, cashReward: 65, baseDamage: 18, radius: 15,
    color: '#334155', accentColor: '#CBD5E1', traits: ['Armored'], resistances: { Bullet: 0.45, Fire: 0.65 },
    attackType: 'single', attackDamage: 24, attackRange: 115, attackCooldown: 2.8,
    description: 'Steel-plated undead firing light rifle rounds at nearby towers.',
  },
  flying_drone: {
    id: 'flying_drone', name: 'Scout Drone', hp: 240, speed: 74, cashReward: 55, baseDamage: 15, radius: 13,
    color: '#1E293B', accentColor: '#38BDF8', traits: ['Flying'], resistances: {},
    attackType: 'single', attackDamage: 20, attackRange: 130, attackCooldown: 2.5,
    description: 'Airborne hostile requiring Anti-Air targeting.',
  },
  revived_zombie: {
    id: 'revived_zombie', name: 'Revived Hazmat', hp: 920, speed: 44, cashReward: 95, baseDamage: 22, radius: 16,
    color: '#7C3AED', accentColor: '#C4B5FD', traits: ['Armored'], resistances: { Bullet: 0.5, Ice: 0.7 },
    attackType: 'burn', attackDamage: 32, attackRange: 125, attackCooldown: 3.0, attackBurnDps: 14,
    description: 'Irradiated trooper dealing burn damage to nearby towers.',
  },
  riot_tank: {
    id: 'riot_tank', name: 'Riot Titan', hp: 2400, speed: 30, cashReward: 180, baseDamage: 35, radius: 19,
    color: '#1E3A8A', accentColor: '#60A5FA', traits: ['Armored', 'StunImmune'], resistances: { Bullet: 0.35, Explosive: 0.7 },
    attackType: 'stun', attackDamage: 45, attackRange: 120, attackCooldown: 3.4, attackStun: 1.4,
    unitAttackType: 'melee', unitAttackDamage: 145, unitAttackRange: 64, unitAttackCooldown: 1.8,
    description: 'Heavily armored shock-trooper that stuns towers with riot blasts.',
  },
  stealth_assassin: {
    id: 'stealth_assassin', name: 'Shadow Assassin', hp: 1450, speed: 78, cashReward: 140, baseDamage: 25, radius: 14,
    color: '#312E81', accentColor: '#A855F7', traits: ['Stealth'], resistances: { Explosive: 0.65 },
    attackType: 'snipe', attackDamage: 85, attackRange: 175, attackCooldown: 3.2,
    description: 'Deadly cloaked hunter that snipes fragile backline towers.',
  },
  heavy_flyer: {
    id: 'heavy_flyer', name: 'Assault Gunship', hp: 3200, speed: 56, cashReward: 240, baseDamage: 40, radius: 19,
    color: '#7F1D1D', accentColor: '#F87171', traits: ['Flying', 'Armored'], resistances: { Bullet: 0.45, Melee: 0.1 },
    attackType: 'aoe', attackDamage: 55, attackRange: 165, attackCooldown: 3.0, attackSplash: 75,
    description: 'Armored airborne gunship firing explosive salvos at tower clusters.',
  },
  laser_trooper: {
    id: 'laser_trooper', name: 'Apex Laser Guard', hp: 4600, speed: 45, cashReward: 320, baseDamage: 45, radius: 18,
    color: '#0F172A', accentColor: '#22D3EE', traits: ['Armored', 'FreezeImmune'], resistances: { Bullet: 0.4, Laser: 0.65 },
    attackType: 'snipe', attackDamage: 120, attackRange: 195, attackCooldown: 2.6,
    description: 'Elite cybernetic sentinel capable of picking off towers from afar.',
  },
  void_stalker: {
    id: 'void_stalker', name: 'Void Stalker', hp: 9500, speed: 58, cashReward: 480, baseDamage: 65, radius: 20,
    color: '#4C1D95', accentColor: '#E879F9', traits: ['Stealth', 'Armored', 'StunImmune'], resistances: { Bullet: 0.35, Explosive: 0.5 },
    attackType: 'aoe', attackDamage: 110, attackRange: 165, attackCooldown: 2.8, attackSplash: 85,
    unitAttackType: 'ranged', unitAttackDamage: 165, unitAttackRange: 165, unitAttackCooldown: 1.9,
    description: 'Stealthy Nightmare aberration bombarding defense clusters.',
  },
  calamity_titan: {
    id: 'calamity_titan', name: 'Calamity Titan', hp: 24000, speed: 32, cashReward: 950, baseDamage: 100, radius: 24,
    color: '#7F1D1D', accentColor: '#FACC15', traits: ['Armored', 'StunImmune', 'FreezeImmune'], resistances: { Bullet: 0.25, Explosive: 0.45, Fire: 0.5 },
    attackType: 'stun', attackDamage: 180, attackRange: 175, attackCooldown: 3.2, attackSplash: 95, attackStun: 1.8,
    unitAttackType: 'melee', unitAttackDamage: 420, unitAttackRange: 75, unitAttackCooldown: 1.7,
    description: 'Nightmare heavy colossus smashing and stunning entire defensive lines.',
  },
  // ANTI-AIR ENEMIES (target friendly air units)
  flak_trooper: {
    id: 'flak_trooper', name: 'Flak AA Trooper', hp: 420, speed: 48, cashReward: 70, baseDamage: 14, radius: 13,
    color: '#365314', accentColor: '#FACC15', traits: ['Armored'], resistances: { Bullet: 0.7 },
    attackType: 'none', attackDamage: 0, attackRange: 0, attackCooldown: 0,
    isAntiAir: true, antiAirDamage: 65, antiAirRange: 215, antiAirCooldown: 1.5,
    description: 'Anti-Air flak gunner firing shrapnel bursts at airborne player units.',
  },
  sky_hunter_drone: {
    id: 'sky_hunter_drone', name: 'Sky-Hunter Interceptor', hp: 1150, speed: 76, cashReward: 145, baseDamage: 22, radius: 14,
    color: '#0F172A', accentColor: '#F43F5E', traits: ['Flying'], resistances: { Explosive: 0.75 },
    attackType: 'single', attackDamage: 26, attackRange: 130, attackCooldown: 2.6,
    isAntiAir: true, antiAirDamage: 95, antiAirRange: 230, antiAirCooldown: 1.35,
    description: 'High-speed interceptor drone hunting friendly helicopters & bombers.',
  },
  sam_carrier: {
    id: 'sam_carrier', name: 'SAM Battery Carrier', hp: 2100, speed: 34, cashReward: 190, baseDamage: 30, radius: 18,
    color: '#3F3F46', accentColor: '#FB923C', traits: ['Armored'], resistances: { Bullet: 0.45, Explosive: 0.65 },
    attackType: 'none', attackDamage: 0, attackRange: 0, attackCooldown: 0,
    isAntiAir: true, antiAirDamage: 140, antiAirRange: 255, antiAirCooldown: 2.1,
    description: 'Tracked surface-to-air launcher locking onto flying squadrons.',
  },
  orbital_aa_phalanx: {
    id: 'orbital_aa_phalanx', name: 'Orbital AA Phalanx', hp: 4800, speed: 38, cashReward: 340, baseDamage: 45, radius: 20,
    color: '#1E293B', accentColor: '#38BDF8', traits: ['Armored', 'StunImmune'], resistances: { Bullet: 0.35, Laser: 0.6 },
    attackType: 'single', attackDamage: 60, attackRange: 150, attackCooldown: 2.2,
    isAntiAir: true, antiAirDamage: 195, antiAirRange: 270, antiAirCooldown: 1.0,
    description: 'Autonomous point-defense walker shredding unshielded air forces.',
  },
  // BOSSES
  boss_plague_hound: {
    id: 'boss_plague_hound', name: 'Plague Enforcer', hp: 3400, speed: 34, cashReward: 850, baseDamage: 150, radius: 25,
    color: '#3F6212', accentColor: '#A3E635', traits: ['Boss', 'Armored', 'StunImmune'], resistances: { Bullet: 0.6 },
    attackType: 'aoe', attackDamage: 50, attackRange: 165, attackCooldown: 8.5, attackSplash: 80,
    unitAttackType: 'melee', unitAttackDamage: 180, unitAttackRange: 72, unitAttackCooldown: 1.6,
    description: 'Sub-boss and Easy mode final boss launching telegraphed corrosive mortar strikes.',
  },
  boss_plague_doctor: {
    id: 'boss_plague_doctor', name: 'Revived Plague Doctor', hp: 12000, speed: 32, cashReward: 1800, baseDamage: 200, radius: 28,
    color: '#4C1D95', accentColor: '#C084FC', traits: ['Boss', 'Armored', 'StunImmune'], resistances: { Bullet: 0.45, Fire: 0.6 },
    attackType: 'burn', attackDamage: 72, attackRange: 195, attackCooldown: 9.0, attackSplash: 95, attackBurnDps: 24,
    unitAttackType: 'ranged', unitAttackDamage: 260, unitAttackRange: 180, unitAttackCooldown: 1.8,
    description: 'Intermediate boss unleashing telegraphed toxic burning plagues onto tower groups.',
  },
  boss_eradicator_mk2: {
    id: 'boss_eradicator_mk2', name: 'Eradicator MK II', hp: 31000, speed: 30, cashReward: 3500, baseDamage: 300, radius: 32,
    color: '#991B1B', accentColor: '#F97316', traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'], resistances: { Bullet: 0.35, Explosive: 0.55 },
    attackType: 'aoe', attackDamage: 125, attackRange: 225, attackCooldown: 9.5, attackSplash: 115,
    unitAttackType: 'ranged', unitAttackDamage: 420, unitAttackRange: 205, unitAttackCooldown: 1.7,
    description: 'Elite mechanical war-boss firing heavy telegraphed missile barrages at towers.',
  },
  boss_apex_predator: {
    id: 'boss_apex_predator', name: 'Apex Predator', hp: 74000, speed: 34, cashReward: 6500, baseDamage: 500, radius: 35,
    color: '#1E1B4B', accentColor: '#38BDF8', traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'], resistances: { Bullet: 0.3, Explosive: 0.45, Laser: 0.7 },
    attackType: 'stun', attackDamage: 205, attackRange: 250, attackCooldown: 10.0, attackSplash: 130, attackStun: 1.5,
    unitAttackType: 'ranged', unitAttackDamage: 650, unitAttackRange: 220, unitAttackCooldown: 1.6,
    description: 'Expert hyper-cyborg boss unleashing telegraphed shockwaves and stun slams.',
  },
  boss_calamity_sovereign: {
    id: 'boss_calamity_sovereign', name: 'Calamity Sovereign', hp: 180000, speed: 29, cashReward: 14000, baseDamage: 999, radius: 38,
    color: '#7F1D1D', accentColor: '#FDE047', traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'], resistances: { Bullet: 0.2, Explosive: 0.35, Fire: 0.4, Ice: 0.4, Laser: 0.65 },
    attackType: 'aoe', attackDamage: 320, attackRange: 280, attackCooldown: 11.0, attackSplash: 150, attackStun: 1.4, attackBurnDps: 45,
    unitAttackType: 'ranged', unitAttackDamage: 950, unitAttackRange: 245, unitAttackCooldown: 1.5,
    description: 'Nightmare supreme boss wielding devastating telegraphed AoE calamity blasts.',
  },
  boss_air_raid_ace: {
    id: 'boss_air_raid_ace', name: 'Sky-Valkyrie Air Boss', hp: 26000, speed: 58, cashReward: 2800, baseDamage: 240, radius: 30,
    color: '#0F172A', accentColor: '#38BDF8', traits: ['Boss', 'Flying', 'Armored', 'StunImmune'], resistances: { Bullet: 0.45, Melee: 0.05, Explosive: 0.7 },
    attackType: 'aoe', attackDamage: 115, attackRange: 230, attackCooldown: 8.5, attackSplash: 110,
    isAntiAir: true, antiAirDamage: 165, antiAirRange: 250, antiAirCooldown: 1.8,
    description: 'Airborne dreadnought gunship leading heavy air raids and contesting air squadrons.',
  },
  boss_trio_fast: {
    id: 'boss_trio_fast', name: 'Vanguard Sprinter', hp: 34000, speed: 62, cashReward: 3200, baseDamage: 300, radius: 28,
    color: '#0EA5E9', accentColor: '#7DD3FC', traits: ['Boss', 'Stealth', 'StunImmune'], resistances: { Explosive: 0.65 },
    attackType: 'single', attackDamage: 160, attackRange: 195, attackCooldown: 6.5,
    unitAttackType: 'melee', unitAttackDamage: 320, unitAttackRange: 75, unitAttackCooldown: 1.3,
    description: 'High-velocity Stealth Trio Boss blitzing frontlines while forcing Stealth Detection.',
  },
  boss_trio_tank: {
    id: 'boss_trio_tank', name: 'Bastion Juggernaut', hp: 96000, speed: 22, cashReward: 4200, baseDamage: 450, radius: 36,
    color: '#3F3F46', accentColor: '#F59E0B', traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'], resistances: { Bullet: 0.28, Explosive: 0.45, Fire: 0.5 },
    attackType: 'stun', attackDamage: 210, attackRange: 215, attackCooldown: 9.0, attackSplash: 115, attackStun: 1.6,
    unitAttackType: 'melee', unitAttackDamage: 540, unitAttackRange: 80, unitAttackCooldown: 1.6,
    description: 'Ultra-armored Trio Juggernaut absorbing punishment and slamming tower clusters.',
  },
  boss_air_sniper: {
    id: 'boss_air_sniper', name: 'Orbital Deadeye Sniper', hp: 42000, speed: 38, cashReward: 3800, baseDamage: 350, radius: 30,
    color: '#312E81', accentColor: '#EF4444', traits: ['Boss', 'Flying', 'Armored', 'StunImmune'], resistances: { Bullet: 0.4, Melee: 0.05 },
    attackType: 'snipe', attackDamage: 2400, attackRange: 650, attackCooldown: 60,
    instantKillIfUnshielded: true,
    description: 'Airborne Trio Sniper Boss locking on every 60s with a 3s red laser telegraph — unshielded towers are one-shot, Shielded towers survive!',
  },
  boss_the_emperor: {
    id: 'boss_the_emperor', name: 'THE EMPEROR', hp: 420000, speed: 28, cashReward: 25000, baseDamage: 9999, radius: 44,
    color: '#7F1D1D', accentColor: '#FACC15', traits: ['Boss', 'Armored', 'StunImmune', 'FreezeImmune'], resistances: { Bullet: 0.22, Explosive: 0.35, Fire: 0.4, Ice: 0.45, Laser: 0.6 },
    attackType: 'aoe', attackDamage: 420, attackRange: 300, attackCooldown: 9.0, attackSplash: 165, attackStun: 1.6, attackBurnDps: 55,
    unitAttackType: 'ranged', unitAttackDamage: 1200, unitAttackRange: 260, unitAttackCooldown: 1.4,
    description: 'Supreme 3-Phase Nightmare Wave 50 Final Boss. Escalates speed, shockwaves, and solar strikes at 66% & 33% HP!',
  },
};

export const GAME_MODES: GameModeConfig[] = [
  {
    id: 'easy', name: 'Easy', subtitle: '18 Waves · Final Boss Wave 18 · Plague Enforcer',
    startingCash: 950, startingBaseHp: 200, totalWaves: 18, hpMultiplier: 0.85, speedMultiplier: 0.92,
    goldReward: 500, crystalReward: 0,
    description: 'Standard GDA training deployment. Introduces Armored & Stealth enemies before Plague Enforcer on Wave 18.',
    bossName: 'Plague Enforcer',
  },
  {
    id: 'intermediate', name: 'Intermediate', subtitle: '22 Waves · Mini-Boss W18 & Final Boss W22 · Plague Doctor',
    startingCash: 1100, startingBaseHp: 175, totalWaves: 22, hpMultiplier: 1.0, speedMultiplier: 1.0,
    goldReward: 850, crystalReward: 0,
    description: 'Introduces Flying Scout Drones, Plague Enforcer Mini-Boss at Wave 18, and Revived Plague Doctor on Wave 22.',
    bossName: 'Revived Plague Doctor',
  },
  {
    id: 'elite', name: 'Elite', subtitle: '25 Waves · Dual Bosses W23 & Final Boss W25 · Eradicator MK II',
    startingCash: 1350, startingBaseHp: 150, totalWaves: 25, hpMultiplier: 1.2, speedMultiplier: 1.04,
    goldReward: 1500, crystalReward: 140,
    description: 'Heavy armored assaults, Dual Bosses at Wave 23, and Eradicator MK II on Wave 25.',
    bossName: 'Eradicator MK II',
  },
  {
    id: 'expert', name: 'Expert', subtitle: '32 Waves · Air Raid W20, Trio Boss W26 & Final Boss W32 · Apex Predator',
    startingCash: 1750, startingBaseHp: 135, totalWaves: 32, hpMultiplier: 1.45, speedMultiplier: 1.07,
    goldReward: 2400, crystalReward: 260,
    description: 'Air Raid at Wave 20, the 3-Boss Trio with Orbital Air Sniper at Wave 26, and Apex Predator on Wave 32.',
    bossName: 'Apex Predator',
  },
  {
    id: 'gauntlet', name: 'Gauntlet', subtitle: '38 Waves · Boss Rush W20/W25/W32 & Dual W38 · Rescues Chief Researcher',
    startingCash: 2150, startingBaseHp: 125, totalWaves: 38, hpMultiplier: 1.65, speedMultiplier: 1.09,
    goldReward: 3400, crystalReward: 420,
    description: '38-Wave Boss Rush (W20 Eradicator, W25 Air Raid, W32 Trio Bosses, W38 Dual Final Boss) rescuing Chief Researcher!',
    bossName: 'Apex Predator + Calamity Sovereign',
  },
  {
    id: 'nightmare', name: 'Nightmare', subtitle: '50 Waves · Air Raids, Boss Rush & Wave 50 Final Boss · THE EMPEROR',
    startingCash: 2600, startingBaseHp: 120, totalWaves: 50, hpMultiplier: 1.8, speedMultiplier: 1.1,
    goldReward: 5600, crystalReward: 720,
    description: '50-Wave Marathon! Air Raids (W20/W30/W42-45), 3-Boss Trio (W25), Scaled Bosses (W35/W38), and THE EMPEROR at Wave 50.',
    bossName: 'THE EMPEROR',
  },
  {
    id: 'endless', name: 'Endless', subtitle: 'Infinite Scaling · Bosses & Emperor Rotations Wave 25+',
    startingCash: 1800, startingBaseHp: 150, totalWaves: 0, hpMultiplier: 1.3, speedMultiplier: 1.04,
    goldReward: 180, crystalReward: 25,
    description: 'Endless survival! Scales indefinitely with Boss, Air Raid, Trio, and Emperor waves starting at Wave 25.',
    bossName: 'Escalating Bosses',
  },
];

export function generateWave(waveNumber: number, modeId: GameModeId, pathCount: number): WaveDefinition {
  const groups: WaveGroup[] = [];
  const lane = (idx: number) => idx % Math.max(1, pathCount);
  const isHeavyAirRaidWave =
    (modeId === 'expert' && waveNumber === 20) ||
    (modeId === 'gauntlet' && waveNumber === 25) ||
    (modeId === 'nightmare' && (waveNumber === 20 || waveNumber === 30 || (waveNumber >= 42 && waveNumber <= 45)));

  // Early waves (1-6)
  if (waveNumber === 1) {
    groups.push({ enemyId: 'zombie', count: 7, interval: 1.1, delay: 0, pathIndex: 0 });
  } else if (waveNumber === 2) {
    groups.push({ enemyId: 'zombie', count: 10, interval: 0.95, delay: 0, pathIndex: 0 });
  } else if (waveNumber === 3) {
    groups.push({ enemyId: 'zombie', count: 8, interval: 0.85, delay: 0, pathIndex: 0 });
    groups.push({ enemyId: 'speedy', count: 4, interval: 0.9, delay: 4, pathIndex: lane(1) });
  } else if (waveNumber === 4) {
    groups.push({ enemyId: 'speedy', count: 9, interval: 0.7, delay: 0, pathIndex: 0 });
    groups.push({ enemyId: 'zombie', count: 8, interval: 0.8, delay: 2, pathIndex: lane(1) });
  } else if (waveNumber === 5) {
    groups.push({ enemyId: 'heavy', count: 3, interval: 1.8, delay: 0, pathIndex: 0 });
    groups.push({ enemyId: 'zombie', count: 10, interval: 0.7, delay: 1.5, pathIndex: lane(1) });
  } else if (waveNumber === 6) {
    groups.push({ enemyId: 'stealth_scout', count: 6, interval: 1.0, delay: 0, pathIndex: 0 });
    groups.push({ enemyId: 'heavy', count: 4, interval: 1.5, delay: 3, pathIndex: lane(1) });
  } else {
    // Procedural structured progression for waves 7+ (capped for late-wave legibility & performance)
    const scale = Math.min(28, Math.max(1, waveNumber - 5));
    if (waveNumber >= 7 && waveNumber < 16) {
      groups.push({ enemyId: 'zombie', count: 8 + Math.floor(scale * 1.4), interval: 0.45, delay: 0, pathIndex: 0 });
      groups.push({ enemyId: 'speedy', count: 5 + Math.floor(scale * 1.1), interval: 0.5, delay: 2, pathIndex: lane(1) });
      groups.push({ enemyId: 'heavy', count: 3 + Math.floor(scale * 0.7), interval: 1.2, delay: 3, pathIndex: 0 });
    }
    if (waveNumber >= 8 && waveNumber < 26) {
      groups.push({ enemyId: 'stealth_scout', count: Math.min(18, 4 + Math.floor(scale * 0.8)), interval: 0.75, delay: 1.5, pathIndex: lane(1) });
    }
    if (waveNumber >= 10 && waveNumber < 32) {
      groups.push({ enemyId: 'armored_zombie', count: Math.min(18, 4 + Math.floor(scale * 0.75)), interval: 0.95, delay: 2.5, pathIndex: 0 });
    }
    if (waveNumber >= 11) {
      groups.push({ enemyId: 'flak_trooper', count: Math.min(10, 2 + Math.floor((waveNumber - 10) * 0.35)), interval: 1.25, delay: 3.0, pathIndex: 0 });
    }
    if (waveNumber >= 12) {
      groups.push({ enemyId: 'flying_drone', count: Math.min(16, 4 + Math.floor(scale * 0.55)), interval: 0.85, delay: 2.5, pathIndex: lane(1) });
    }
    if (waveNumber >= 14) {
      groups.push({ enemyId: 'sky_hunter_drone', count: Math.min(10, 2 + Math.floor((waveNumber - 13) * 0.35)), interval: 1.25, delay: 3.5, pathIndex: lane(1) });
    }
    if (waveNumber >= 15) {
      groups.push({ enemyId: 'revived_zombie', count: Math.min(14, 3 + Math.floor((waveNumber - 13) * 0.55)), interval: 1.0, delay: 2.0, pathIndex: 0 });
    }
    if (waveNumber >= 17) {
      groups.push({ enemyId: 'sam_carrier', count: Math.min(7, 1 + Math.floor((waveNumber - 16) * 0.3)), interval: 1.75, delay: 4.0, pathIndex: 0 });
    }
    if (waveNumber >= 18) {
      groups.push({ enemyId: 'riot_tank', count: Math.min(10, 2 + Math.floor((waveNumber - 17) * 0.38)), interval: 1.45, delay: 3.8, pathIndex: lane(1) });
      groups.push({ enemyId: 'stealth_assassin', count: Math.min(10, 2 + Math.floor((waveNumber - 17) * 0.35)), interval: 1.35, delay: 4.5, pathIndex: 0 });
    }
    if (waveNumber >= 21) {
      groups.push({ enemyId: 'heavy_flyer', count: Math.min(10, 2 + Math.floor((waveNumber - 20) * 0.38)), interval: 1.5, delay: 4.2, pathIndex: lane(1) });
    }
    if (waveNumber >= 23) {
      groups.push({ enemyId: 'laser_trooper', count: Math.min(12, 2 + Math.floor((waveNumber - 22) * 0.42)), interval: 1.4, delay: 4.6, pathIndex: 0 });
    }
    if (waveNumber >= 24 && (modeId === 'expert' || modeId === 'gauntlet' || modeId === 'nightmare' || modeId === 'endless')) {
      groups.push({ enemyId: 'orbital_aa_phalanx', count: Math.min(7, 1 + Math.floor((waveNumber - 23) * 0.3)), interval: 1.85, delay: 5.0, pathIndex: lane(1) });
    }
    if (waveNumber >= 26 && (modeId === 'expert' || modeId === 'gauntlet' || modeId === 'nightmare' || modeId === 'endless')) {
      groups.push({ enemyId: 'void_stalker', count: Math.min(10, 2 + Math.floor((waveNumber - 25) * 0.38)), interval: 1.65, delay: 5.5, pathIndex: lane(1) });
    }
    if (waveNumber >= 28 && (modeId === 'gauntlet' || modeId === 'nightmare' || modeId === 'endless')) {
      groups.push({ enemyId: 'calamity_titan', count: Math.min(7, 1 + Math.floor((waveNumber - 27) * 0.32)), interval: 2.35, delay: 6.2, pathIndex: 0 });
    }

    if (isHeavyAirRaidWave) {
      groups.push({ enemyId: 'flying_drone', count: 12, interval: 0.55, delay: 1.0, pathIndex: 0 });
      groups.push({ enemyId: 'heavy_flyer', count: 6, interval: 1.15, delay: 2.5, pathIndex: lane(1) });
      groups.push({ enemyId: 'sky_hunter_drone', count: 5, interval: 1.1, delay: 3.0, pathIndex: 0 });
    }
  }

  let bossAnnouncement: string | undefined;

  if (modeId === 'easy') {
    if (waveNumber === 18) {
      groups.push({ enemyId: 'boss_plague_hound', count: 1, interval: 1, delay: 4.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 18 — FINAL BOSS: Plague Enforcer!';
    }
  } else if (modeId === 'intermediate') {
    if (waveNumber === 18) {
      groups.push({ enemyId: 'boss_plague_hound', count: 1, interval: 1, delay: 4.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 18 — MINI-BOSS APPROACHING: Plague Enforcer!';
    } else if (waveNumber === 22) {
      groups.push({ enemyId: 'boss_plague_doctor', count: 1, interval: 1, delay: 5.0, pathIndex: 0 });
      bossAnnouncement = 'WAVE 22 — FINAL BOSS: Revived Plague Doctor!';
    }
  } else if (modeId === 'elite') {
    if (waveNumber === 23) {
      groups.push({ enemyId: 'boss_plague_doctor', count: 1, interval: 1, delay: 4.5, pathIndex: 0 });
      groups.push({ enemyId: 'boss_eradicator_mk2', count: 1, interval: 1, delay: 8.5, pathIndex: lane(1) });
      bossAnnouncement = 'WAVE 23 — DUAL BOSSES: Revived Plague Doctor & Eradicator MK II!';
    } else if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_eradicator_mk2', count: 1, interval: 1, delay: 5.0, pathIndex: 0 });
      bossAnnouncement = 'WAVE 25 — FINAL BOSS: Eradicator MK II!';
    }
  } else if (modeId === 'expert') {
    if (waveNumber === 20) {
      groups.push({ enemyId: 'boss_air_raid_ace', count: 1, interval: 1, delay: 5.0, pathIndex: lane(1) });
      bossAnnouncement = 'WAVE 20 — AIR RAID SIEGE: Sky-Valkyrie Air Boss!';
    } else if (waveNumber === 26) {
      groups.push({ enemyId: 'boss_trio_fast', count: 1, interval: 1, delay: 3.5, pathIndex: 0 });
      groups.push({ enemyId: 'boss_trio_tank', count: 1, interval: 1, delay: 6.5, pathIndex: lane(1) });
      groups.push({ enemyId: 'boss_air_sniper', count: 1, interval: 1, delay: 8.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 26 — 3-BOSS TRIO: Vanguard Sprinter, Bastion Juggernaut & Orbital Deadeye Sniper!';
    } else if (waveNumber === 32) {
      groups.push({ enemyId: 'boss_apex_predator', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'WAVE 32 — FINAL BOSS: Apex Predator!';
    }
  } else if (modeId === 'gauntlet') {
    if (waveNumber === 20) {
      groups.push({ enemyId: 'boss_eradicator_mk2', count: 1, interval: 1, delay: 4.5, pathIndex: 0 });
      bossAnnouncement = 'GAUNTLET W20 — BOSS RUSH I: Eradicator MK II!';
    } else if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_air_raid_ace', count: 1, interval: 1, delay: 5.0, pathIndex: lane(1) });
      bossAnnouncement = 'GAUNTLET W25 — AIR RAID BOSS RUSH II: Sky-Valkyrie Air Boss!';
    } else if (waveNumber === 32) {
      groups.push({ enemyId: 'boss_trio_fast', count: 1, interval: 1, delay: 3.5, pathIndex: 0 });
      groups.push({ enemyId: 'boss_trio_tank', count: 1, interval: 1, delay: 6.5, pathIndex: lane(1) });
      groups.push({ enemyId: 'boss_air_sniper', count: 1, interval: 1, delay: 8.5, pathIndex: 0 });
      bossAnnouncement = 'GAUNTLET W32 — 3-BOSS TRIO RUSH: Sprinter, Juggernaut & Air Sniper!';
    } else if (waveNumber === 38) {
      groups.push({ enemyId: 'boss_apex_predator', count: 1, interval: 1, delay: 4.5, pathIndex: 0 });
      groups.push({ enemyId: 'boss_calamity_sovereign', count: 1, interval: 1, delay: 8.5, pathIndex: lane(1) });
      bossAnnouncement = 'GAUNTLET W38 — DUAL FINAL BOSS: Apex Predator & Calamity Sovereign!';
    }
  } else if (modeId === 'nightmare') {
    if (waveNumber === 20) {
      groups.push({ enemyId: 'boss_air_raid_ace', count: 1, interval: 1, delay: 5.0, pathIndex: lane(1) });
      bossAnnouncement = 'NIGHTMARE W20 — AIR RAID SIEGE I: Sky-Valkyrie Air Boss!';
    } else if (waveNumber === 25) {
      groups.push({ enemyId: 'boss_trio_fast', count: 1, interval: 1, delay: 3.5, pathIndex: 0 });
      groups.push({ enemyId: 'boss_trio_tank', count: 1, interval: 1, delay: 6.5, pathIndex: lane(1) });
      groups.push({ enemyId: 'boss_air_sniper', count: 1, interval: 1, delay: 8.5, pathIndex: 0 });
      bossAnnouncement = 'NIGHTMARE W25 — 3-BOSS TRIO: Vanguard Sprinter, Bastion Juggernaut & Air Sniper!';
    } else if (waveNumber === 30) {
      groups.push({ enemyId: 'boss_air_raid_ace', count: 1, interval: 1, delay: 4.5, pathIndex: lane(1) });
      bossAnnouncement = 'NIGHTMARE W30 — AIR RAID SIEGE II: Sky-Valkyrie Air Boss!';
    } else if (waveNumber === 35) {
      groups.push({ enemyId: 'boss_plague_doctor', count: 1, interval: 1, delay: 4.0, pathIndex: 0 });
      groups.push({ enemyId: 'boss_eradicator_mk2', count: 2, interval: 5.5, delay: 6.5, pathIndex: lane(1) });
      bossAnnouncement = 'NIGHTMARE W35 — SCALED ELITE BOSS WAVE!';
    } else if (waveNumber === 38) {
      groups.push({ enemyId: 'boss_apex_predator', count: 2, interval: 6.0, delay: 4.5, pathIndex: 0 });
      bossAnnouncement = 'NIGHTMARE W38 — SCALED EXPERT BOSS WAVE: Dual Apex Predators!';
    } else if (waveNumber >= 42 && waveNumber <= 44) {
      bossAnnouncement = `NIGHTMARE W${waveNumber} — HEAVY AIR RAID SIEGE (${waveNumber - 41}/4)!`;
    } else if (waveNumber === 45) {
      groups.push({ enemyId: 'boss_air_raid_ace', count: 1, interval: 1, delay: 4.5, pathIndex: lane(1) });
      bossAnnouncement = 'NIGHTMARE W45 — HEAVY AIR RAID CLIMAX: Sky-Valkyrie Air Boss!';
    } else if (waveNumber === 50) {
      groups.push({ enemyId: 'boss_the_emperor', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = 'NIGHTMARE W50 — SUPREME FINAL BOSS: THE EMPEROR HAS ARRIVED!';
    }
  } else if (modeId === 'endless' && waveNumber >= 25 && waveNumber % 5 === 0) {
    if (waveNumber % 25 === 0 && waveNumber >= 50) {
      groups.push({ enemyId: 'boss_the_emperor', count: 1, interval: 1, delay: 5.5, pathIndex: 0 });
      bossAnnouncement = `WAVE ${waveNumber} — ENDLESS EMPEROR: THE EMPEROR!`;
    } else if (waveNumber === 30 || waveNumber === 55) {
      groups.push({ enemyId: 'boss_trio_fast', count: 1, interval: 1, delay: 3.5, pathIndex: 0 });
      groups.push({ enemyId: 'boss_trio_tank', count: 1, interval: 1, delay: 6.5, pathIndex: lane(1) });
      groups.push({ enemyId: 'boss_air_sniper', count: 1, interval: 1, delay: 8.5, pathIndex: 0 });
      bossAnnouncement = `WAVE ${waveNumber} — ENDLESS 3-BOSS TRIO!`;
    } else {
      let endlessBoss = 'boss_plague_doctor';
      if (waveNumber >= 40) endlessBoss = 'boss_calamity_sovereign';
      else if (waveNumber >= 35) endlessBoss = 'boss_apex_predator';
      else if (waveNumber === 20) endlessBoss = 'boss_air_raid_ace';

      const count = waveNumber > 45 ? Math.min(3, Math.floor((waveNumber - 35) / 10)) : 1;
      groups.push({ enemyId: endlessBoss, count, interval: 4.5, delay: 5.5, pathIndex: 0 });
      bossAnnouncement =
        waveNumber === 25
          ? `WAVE 25 — SUB-BOSS APPROACHING: ${ENEMY_ARCHETYPES[endlessBoss].name}!`
          : `WAVE ${waveNumber} — ENDLESS BOSS: ${ENEMY_ARCHETYPES[endlessBoss].name}!`;
    }
  }

  return {
    waveNumber,
    groups,
    waveBonusCash: 140 + waveNumber * 40,
    bossAnnouncement,
  };
}
