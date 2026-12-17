// Player level & XP. XP is earned from waves reached and victories.
export const SANDBOX_UNLOCK_LEVEL = 125;

/** XP needed to go from `level` to `level + 1`. */
export function xpToNextLevel(level: number): number {
  return 100 + 12 * level;
}

/** Adds `gain` XP to (level, xp) and carries overflow into higher levels. */
export function applyXp(level: number, xp: number, gain: number): { level: number; xp: number } {
  let lv = Math.max(1, Math.floor(level));
  let x = Math.max(0, xp) + Math.max(0, gain);
  while (x >= xpToNextLevel(lv)) {
    x -= xpToNextLevel(lv);
    lv += 1;
  }
  return { level: lv, xp: Math.floor(x) };
}

/** XP for one finished match: 10 per wave reached, +500 on victory. */
export function xpForMatch(wave: number, victory: boolean): number {
  return Math.max(0, Math.floor(wave)) * 10 + (victory ? 500 : 0);
}

export function canUseSandbox(level: number | undefined): boolean {
  return (level ?? 1) >= SANDBOX_UNLOCK_LEVEL;
}
