import { MapDefinition } from '../types/game';
import { TowerDefinition } from '../data/towerSchema';
import { MapPreview3D } from './MapPreview3D';

export interface MissionBriefingProps {
  map: MapDefinition;
  title: string;
  subtitle: string;
  /** 0 means endless. */
  totalWaves: number;
  bossName: string;
  /** Event mechanics shown as hazard warnings; empty for standard modes. */
  hazards: string[];
  rewards: { gold: number; crystals: number };
  loadout: TowerDefinition[];
  skipNextTime: boolean;
  onToggleSkip: (value: boolean) => void;
  onBegin: () => void;
  onCancel: () => void;
}

export interface ReadinessItem {
  ok: boolean;
  label: string;
}

/** True if the tower has the given flag on its base stats or on any upgrade tier. */
function towerHasFlag(tower: TowerDefinition, flag: 'stealthDetection' | 'airTargeting'): boolean {
  if (tower.baseStats[flag]) return true;
  return [...tower.topPath, ...tower.bottomPath].some((tier) => Boolean(tier[flag]));
}

/**
 * Checks the loadout against the map before deploying. Items are advisory;
 * the player can still deploy with warnings.
 */
export function loadoutReadiness(loadout: TowerDefinition[], map: MapDefinition): ReadinessItem[] {
  const items: ReadinessItem[] = [];

  const hasStealth = loadout.some((t) => towerHasFlag(t, 'stealthDetection'));
  items.push({
    ok: hasStealth,
    label: hasStealth ? 'Stealth detection equipped' : 'No Stealth detection: cloaked enemies will be invisible to your towers',
  });

  const hasAntiAir = loadout.some((t) => t.role === 'Anti-Air' || towerHasFlag(t, 'airTargeting'));
  items.push({
    ok: hasAntiAir,
    label: hasAntiAir ? 'Anti-air coverage equipped' : 'No anti-air: flying enemies will get through',
  });

  const dreadnoughtBlocked = loadout.some((t) => t.id === 'dreadnought') && !map.hasRailroad;
  if (dreadnoughtBlocked) {
    items.push({ ok: false, label: 'Dreadnought cannot be placed on this map (no railroad)' });
  }

  return items;
}

export function MissionBriefing({
  map,
  title,
  subtitle,
  totalWaves,
  bossName,
  hazards,
  rewards,
  loadout,
  skipNextTime,
  onToggleSkip,
  onBegin,
  onCancel,
}: MissionBriefingProps) {
  const readiness = loadoutReadiness(loadout, map);
  const mapHazards = map.zones
    .filter((z) => z.label)
    .map((z) => {
      const kind =
        z.type === 'Naval'
          ? 'Naval'
          : z.type === 'DecorativeWater'
            ? z.waterStyle === 'ice'
              ? 'Ice Lagoon'
              : 'Thermal Spring'
            : 'Cliff';
      return `${kind} · ${z.label}`;
    });
  const bossWaves =
    title === 'Easy'
      ? '18 Waves · Final Boss Plague Enforcer on Wave 18'
      : title === 'Intermediate'
        ? '22 Waves · Mini-Boss W18 & Final Boss Plague Doctor on Wave 22'
        : title === 'Elite'
          ? '25 Waves · Dual Bosses W23 & Final Boss Eradicator MK II on Wave 25'
          : title === 'Expert'
            ? '32 Waves · Air Raid W20, 3-Boss Trio W26 (Shield vs Air Sniper) & Apex Predator W32'
            : title === 'Gauntlet'
              ? '38 Waves · Boss Rush W20/W25/W32 & Dual Final Boss on W38 · Rescues Chief Researcher'
              : title === 'Nightmare'
                ? '50 Waves · Air Raids (W20/30/42-45), Trio W25, Scaled W35/38 & W50 THE EMPEROR'
                : totalWaves === 1
                  ? '12:00 Timed Survival · Escalates every 2:00 until Director Helena descends'
                  : totalWaves > 0
                    ? `${totalWaves} Waves · Boss Checkpoints`
                    : 'Endless Scaling · Bosses & Emperor Rotations from Wave 25';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mission-briefing-title"
    >
      <div
        className="w-full max-w-4xl max-h-[90dvh] flex flex-col overflow-hidden rounded-xl bg-[#0B111A] border border-slate-700 shadow-2xl"
        onWheel={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-baseline justify-between gap-4 shrink-0">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-amber-400">Pre-Match Tactical Briefing</div>
            <h2 id="mission-briefing-title" className="font-display text-2xl font-bold text-slate-100">
              {title}
            </h2>
            <div className="text-xs text-slate-400">{subtitle}</div>
          </div>
          <div className="text-right text-xs font-mono text-slate-400 shrink-0">
            {totalWaves > 0 ? `${totalWaves} Waves` : 'Endless'} · {rewards.gold} Gold · {rewards.crystals} Crystals
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain grid grid-cols-1 md:grid-cols-2 gap-5 p-6">
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Flyover · {map.name}</h3>
            <MapPreview3D map={map} height={260} />
          </section>

          <section className="space-y-4">
            <div className="p-3 rounded-lg bg-[#162030] border border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-400 mb-1.5">Boss Dossier</h3>
              <div className="font-semibold text-slate-100">{bossName}</div>
              <div className="text-xs text-slate-400 mt-0.5">{bossWaves}</div>
            </div>

            <div className="p-3 rounded-lg bg-[#162030] border border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-1.5">Hazards</h3>
              <ul className="space-y-1 text-xs text-slate-300">
                {[...hazards, ...mapHazards].map((h) => (
                  <li key={h}>⚠ {h}</li>
                ))}
                {hazards.length === 0 && mapHazards.length === 0 && <li className="text-slate-500">No hazards reported.</li>}
              </ul>
            </div>

            <div className="p-3 rounded-lg bg-[#162030] border border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400 mb-1.5">Loadout Readiness</h3>
              <ul className="space-y-1 text-xs">
                {readiness.map((item) => (
                  <li key={item.label} className={item.ok ? 'text-emerald-300' : 'text-amber-300'}>
                    {item.ok ? '✓' : '⚠'} {item.label}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={skipNextTime}
              onChange={(e) => onToggleSkip(e.target.checked)}
              className="accent-amber-500"
            />
            Skip briefing next time
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-md text-sm font-medium text-slate-300 hover:text-slate-100 border border-slate-700 hover:border-slate-500 cursor-pointer"
            >
              Back to Lobby
            </button>
            <button
              type="button"
              onClick={onBegin}
              className="px-5 py-2.5 rounded-md font-semibold text-sm bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
            >
              Begin Deployment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
