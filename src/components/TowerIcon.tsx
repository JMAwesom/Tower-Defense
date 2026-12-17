import React from 'react';
import { TowerDefinition } from '../data/towerSchema';

interface TowerIconProps {
  tower: TowerDefinition;
  size?: number;
  className?: string;
}

export const TowerIcon: React.FC<TowerIconProps> = ({ tower, size = 36, className = '' }) => {
  const { silhouette, primaryColor, secondaryColor, accentColor, barrelCount = 1 } = tower.visualConfig;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Base shape */}
      {silhouette === 'factory' ||
      silhouette === 'hangar' ||
      silhouette === 'farm' ||
      silhouette === 'stand' ||
      silhouette === 'automaton_factory' ||
      silhouette === 'camp' ||
      silhouette === 'prison' ||
      silhouette === 'mo_foundry' ||
      silhouette === 'div_bastion' ? (
        <rect x="6" y="6" width="28" height="28" rx="5" fill={primaryColor} stroke="#0B111A" strokeWidth="2" />
      ) : silhouette === 'warship' ||
        silhouette === 'boat' ||
        silhouette === 'dreadnought' ||
        silhouette === 'polar_express' ||
        silhouette === 'flying_dutchman' ? (
        <ellipse cx="20" cy="20" rx="16" ry="10" fill={primaryColor} stroke="#0B111A" strokeWidth="2" />
      ) : (
        <circle cx="20" cy="20" r="14" fill={primaryColor} stroke="#0B111A" strokeWidth="2" />
      )}

      {/* Standard TDX Silhouettes */}
      {silhouette === 'farm' && (
        <>
          <rect x="10" y="10" width="8" height="20" rx="1.5" fill={secondaryColor} />
          <rect x="22" y="10" width="8" height="20" rx="1.5" fill={accentColor} />
        </>
      )}
      {silhouette === 'oil_rig' && (
        <polygon points="20,7 31,30 9,30" fill={secondaryColor} stroke={accentColor} strokeWidth="1.5" />
      )}
      {(silhouette === 'shield' || silhouette === 'prism') && (
        <polygon points="20,8 30,14 30,26 20,32 10,26 10,14" fill={secondaryColor} stroke={accentColor} strokeWidth="1.5" />
      )}
      {silhouette === 'medic' && (
        <>
          <rect x="17" y="10" width="6" height="20" rx="1" fill={secondaryColor} />
          <rect x="10" y="17" width="20" height="6" rx="1" fill={secondaryColor} />
        </>
      )}
      {silhouette === 'factory' && (
        <>
          <rect x="10" y="12" width="20" height="16" rx="2" fill={secondaryColor} opacity="0.85" />
          <rect x="13" y="18" width="14" height="4" rx="1" fill={accentColor} />
        </>
      )}
      {silhouette === 'hangar' && (
        <>
          <rect x="9" y="10" width="22" height="20" rx="2" fill={secondaryColor} opacity="0.9" />
          <line x1="12" y1="20" x2="28" y2="20" stroke="#F59E0B" strokeWidth="2" strokeDasharray="3 2" />
          <polygon points="27,20 15,14 17,20 15,26" fill={accentColor} />
        </>
      )}
      {silhouette === 'stand' && (
        <>
          <rect x="10" y="11" width="20" height="7" rx="1.5" fill={secondaryColor} />
          <rect x="12" y="21" width="16" height="7" rx="1.5" fill={accentColor} />
        </>
      )}
      {(silhouette === 'helicopter' || silhouette === 'div_chopper' || silhouette === 'mo_valkyrie') && (
        <>
          <circle cx="20" cy="20" r="7" fill={secondaryColor} />
          <line x1="6" y1="20" x2="34" y2="20" stroke={accentColor} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="20" y1="6" x2="20" y2="34" stroke={accentColor} strokeWidth="2.5" strokeLinecap="round" />
          {silhouette === 'mo_valkyrie' && <circle cx="20" cy="20" r="3.5" fill="#FDE047" />}
        </>
      )}
      {silhouette === 'plane' && (
        <polygon points="34,20 11,9 16,20 11,31" fill={secondaryColor} stroke={accentColor} strokeWidth="1.5" />
      )}

      {/* Prison, Christmas, Summer, Division & Magnum Opus Silhouettes */}
      {silhouette === 'prison' && (
        <>
          <rect x="10" y="12" width="20" height="16" rx="1.5" fill={secondaryColor} opacity="0.35" />
          <line x1="14" y1="10" x2="14" y2="30" stroke={secondaryColor} strokeWidth="2" />
          <line x1="20" y1="10" x2="20" y2="30" stroke={secondaryColor} strokeWidth="2" />
          <line x1="26" y1="10" x2="26" y2="30" stroke={secondaryColor} strokeWidth="2" />
          <circle cx="20" cy="14" r="2.8" fill={accentColor} />
        </>
      )}
      {silhouette === 'polar_express' && (
        <>
          <rect x="7" y="14" width="22" height="12" rx="2" fill={secondaryColor} />
          <polygon points="29,15 36,20 29,25" fill={accentColor} />
          <circle cx="13" cy="20" r="3" fill="#38BDF8" />
          <line x1="7" y1="30" x2="33" y2="30" stroke="#BAE6FD" strokeWidth="2" />
        </>
      )}
      {silhouette === 'flying_dutchman' && (
        <>
          <polygon points="14,25 14,9 26,17" fill={secondaryColor} opacity="0.9" />
          <polygon points="21,25 21,11 31,18" fill={accentColor} opacity="0.85" />
          <line x1="8" y1="26" x2="32" y2="26" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {silhouette === 'bell_tower' && (
        <>
          <path d="M13 26C13 18 15 12 20 12C25 12 27 18 27 26H13Z" fill={secondaryColor} stroke={accentColor} strokeWidth="1.5" />
          <circle cx="20" cy="28" r="2.6" fill={accentColor} />
        </>
      )}
      {silhouette === 'watchtower' && (
        <>
          <polygon points="12,30 15,12 25,12 28,30" fill={secondaryColor} />
          <rect x="13" y="10" width="14" height="5" rx="1" fill={accentColor} />
          <circle cx="20" cy="21" r="2.5" fill="#FDE047" />
        </>
      )}
      {silhouette === 'div_turret' && (
        <>
          <polygon points="20,9 29,15 26,28 14,28 11,15" fill={secondaryColor} />
          <rect x="20" y="17.5" width="14" height="4.5" rx="1" fill={accentColor} />
          <circle cx="20" cy="20" r="3.2" fill={accentColor} />
        </>
      )}
      {silhouette === 'div_hive' && (
        <>
          <polygon points="20,9 29,14 29,26 20,31 11,26 11,14" fill="none" stroke={secondaryColor} strokeWidth="2.2" />
          <circle cx="20" cy="20" r="5" fill={accentColor} />
          <circle cx="20" cy="12" r="2" fill={secondaryColor} />
          <circle cx="20" cy="28" r="2" fill={secondaryColor} />
        </>
      )}
      {silhouette === 'div_mortar' && (
        <>
          <circle cx="19" cy="23" r="7" fill={secondaryColor} />
          <rect x="17" y="8" width="7" height="15" rx="2" transform="rotate(32 20 20)" fill={accentColor} />
        </>
      )}
      {silhouette === 'div_warhound' && (
        <>
          <rect x="11" y="15" width="18" height="10" rx="2" fill={secondaryColor} />
          <rect x="24" y="11" width="11" height="4" rx="1" fill={accentColor} />
          <line x1="14" y1="25" x2="11" y2="32" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="26" y1="25" x2="29" y2="32" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {silhouette === 'div_bastion' && (
        <>
          <rect x="10" y="11" width="20" height="18" rx="3" fill={secondaryColor} />
          <rect x="15" y="16" width="10" height="8" rx="1" fill={accentColor} />
        </>
      )}
      {silhouette === 'mo_bombardier' && (
        <>
          <circle cx="18" cy="21" r="8" fill={secondaryColor} />
          <rect x="18" y="13" width="16" height="4" rx="1" fill={accentColor} />
          <rect x="18" y="21" width="16" height="4" rx="1" fill={accentColor} />
          <circle cx="18" cy="21" r="3" fill="#FDE047" />
        </>
      )}
      {silhouette === 'mo_foundry' && (
        <>
          <rect x="9" y="11" width="22" height="18" rx="2" fill={secondaryColor} />
          <polygon points="20,13 27,20 20,27 13,20" fill={accentColor} />
        </>
      )}
      {silhouette === 'mo_prism' && (
        <>
          <polygon points="20,7 31,20 20,33 9,20" fill={secondaryColor} stroke={accentColor} strokeWidth="2" />
          <circle cx="20" cy="20" r="4.5" fill="#FFFFFF" />
        </>
      )}
      {silhouette === 'mo_aegis' && (
        <>
          <polygon points="20,7 30,12 28,25 20,33 12,25 10,12" fill={secondaryColor} stroke={accentColor} strokeWidth="2" />
          <rect x="18.5" y="11" width="3" height="18" rx="1" fill="#FDE047" />
        </>
      )}

      {/* Frostpunk Silhouettes */}
      {silhouette === 'climber' && (
        <>
          <path d="M12 28L25 12" stroke={secondaryColor} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M21 10L29 14L26 17" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M28 28L15 12" stroke={secondaryColor} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="20" cy="21" r="4.5" fill={accentColor} />
        </>
      )}
      {silhouette === 'rifler' && (
        <>
          <circle cx="17" cy="20" r="6" fill={secondaryColor} />
          <rect x="19" y="18" width="16" height="4" rx="1" fill={accentColor} />
          <circle cx="24" cy="15" r="2.2" fill="#38BDF8" />
        </>
      )}
      {silhouette === 'camp' && (
        <>
          <polygon points="20,9 31,28 9,28" fill={secondaryColor} stroke={accentColor} strokeWidth="1.5" />
          <circle cx="20" cy="24" r="4" fill={accentColor} />
        </>
      )}
      {silhouette === 'dreadnought' && (
        <>
          <rect x="8" y="14" width="22" height="12" rx="2" fill={secondaryColor} />
          <rect x="26" y="16" width="9" height="8" rx="1.5" fill={accentColor} />
          <circle cx="14" cy="20" r="3" fill={accentColor} />
          <line x1="8" y1="30" x2="32" y2="30" stroke="#94A3B8" strokeWidth="2" />
        </>
      )}
      {silhouette === 'captain' && (
        <>
          <polygon points="20,8 28,15 25,29 15,29 12,15" fill={secondaryColor} />
          <polygon points="20,12 23,19 20,25 17,19" fill={accentColor} />
        </>
      )}
      {silhouette === 'automaton_factory' && (
        <>
          <rect x="11" y="13" width="18" height="14" rx="2" fill={secondaryColor} />
          <circle cx="20" cy="20" r="4.5" fill={accentColor} />
          <line x1="12" y1="27" x2="9" y2="33" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="28" y1="27" x2="31" y2="33" stroke={accentColor} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {silhouette === 'balloon' && (
        <>
          <circle cx="20" cy="17" r="9" fill={secondaryColor} stroke={accentColor} strokeWidth="1.5" />
          <line x1="16" y1="25" x2="18" y2="30" stroke={accentColor} strokeWidth="1.5" />
          <line x1="24" y1="25" x2="22" y2="30" stroke={accentColor} strokeWidth="1.5" />
          <rect x="16" y="29" width="8" height="4" rx="1" fill={accentColor} />
        </>
      )}
      {silhouette === 'steam_hub' && (
        <>
          <circle cx="20" cy="20" r="9" stroke={accentColor} strokeWidth="2" strokeDasharray="4 2" />
          <circle cx="20" cy="20" r="5" fill={secondaryColor} />
          <circle cx="20" cy="20" r="2.5" fill={accentColor} />
        </>
      )}

      {/* Event Reward Silhouettes */}
      {silhouette === 'bio_purifier' && (
        <>
          <rect x="11" y="13" width="6" height="14" rx="2" fill={secondaryColor} />
          <rect x="23" y="13" width="6" height="14" rx="2" fill={secondaryColor} />
          <circle cx="20" cy="20" r="4.5" fill={accentColor} />
          <path d="M10 10L15 15M30 10L25 15" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {silhouette === 'quad_flak_walker' && (
        <>
          <rect x="13" y="13" width="14" height="14" rx="2" fill={secondaryColor} />
          <rect x="24" y="12" width="11" height="2.8" rx="1" fill={accentColor} />
          <rect x="24" y="16.5" width="11" height="2.8" rx="1" fill={accentColor} />
          <rect x="24" y="21" width="11" height="2.8" rx="1" fill={accentColor} />
          <rect x="24" y="25.5" width="11" height="2.8" rx="1" fill={accentColor} />
        </>
      )}
      {silhouette === 'soul_harbinger' && (
        <>
          <polygon points="20,7 28,20 20,33 12,20" fill={secondaryColor} stroke={accentColor} strokeWidth="1.6" />
          <circle cx="20" cy="20" r="4" fill={accentColor} />
        </>
      )}
      {silhouette === 'thermal_mortar' && (
        <>
          <circle cx="20" cy="21" r="8" fill={secondaryColor} />
          <rect x="16" y="8" width="8" height="14" rx="2" transform="rotate(28 20 20)" fill={accentColor} />
          <circle cx="20" cy="21" r="3" fill="#FF5500" />
        </>
      )}
      {silhouette === 'chrono_sentinel' && (
        <>
          <circle cx="20" cy="20" r="10" stroke={secondaryColor} strokeWidth="2" strokeDasharray="5 2" />
          <polygon points="20,9 26,20 20,31 14,20" fill={accentColor} />
          <circle cx="20" cy="20" r="3.5" fill="#FFFFFF" />
        </>
      )}
      {silhouette === 'tactical_radar' && (
        <>
          <path d="M12 31L20 19L28 31" stroke={secondaryColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 16C14 11 26 11 28 16" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M15 20C17 17 23 17 25 20" stroke="#34D399" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="20" cy="14" r="2.2" fill={accentColor} />
        </>
      )}
      {silhouette === 'heavy_sniper' && (
        <>
          <circle cx="15" cy="21" r="6.5" fill={secondaryColor} />
          <rect x="17" y="18" width="18" height="4.2" rx="1" fill={accentColor} />
          <rect x="19" y="14.5" width="7" height="2.4" rx="0.8" fill="#E2E8F0" />
          <circle cx="33" cy="20" r="2" fill="#F43F5E" />
        </>
      )}

      {silhouette === 'evolved_ranger' && (
        <>
          <polygon points="20,6 28,20 20,34 12,20" fill={secondaryColor} />
          <rect x="20" y="17.5" width="16" height="5" rx="1.2" fill={accentColor} />
          <circle cx="20" cy="20" r="4" fill="#E2E8F0" />
        </>
      )}

      {silhouette === 'evolved_cryo' && (
        <>
          <polygon points="20,7 31,20 20,33 9,20" fill={secondaryColor} />
          <circle cx="20" cy="20" r="5" fill={accentColor} />
          <rect x="22" y="18" width="14" height="4" rx="1" fill="#38BDF8" />
        </>
      )}

      {silhouette === 'evolved_missile' && (
        <>
          <rect x="11" y="11" width="18" height="18" rx="3" fill={secondaryColor} />
          <circle cx="15" cy="15" r="2.6" fill={accentColor} />
          <circle cx="25" cy="15" r="2.6" fill={accentColor} />
          <circle cx="15" cy="25" r="2.6" fill={accentColor} />
          <circle cx="25" cy="25" r="2.6" fill={accentColor} />
        </>
      )}

      {silhouette === 'evolved_medic' && (
        <>
          <circle cx="20" cy="20" r="10.5" fill={secondaryColor} />
          <rect x="17.5" y="13" width="5" height="14" rx="1" fill={accentColor} />
          <rect x="13" y="17.5" width="14" height="5" rx="1" fill={accentColor} />
        </>
      )}

      {silhouette === 'evolved_juggernaut' && (
        <>
          <rect x="9" y="11" width="20" height="18" rx="3" fill={secondaryColor} />
          <rect x="21" y="13.5" width="15" height="4" rx="1" fill={accentColor} />
          <rect x="21" y="22.5" width="15" height="4" rx="1" fill={accentColor} />
          <circle cx="19" cy="20" r="4" fill="#38BDF8" />
        </>
      )}

      {silhouette === 'evolved_railgunner' && (
        <>
          <circle cx="14" cy="20" r="7" fill={secondaryColor} />
          <rect x="17" y="17" width="19" height="2.4" rx="0.8" fill={accentColor} />
          <rect x="17" y="20.6" width="19" height="2.4" rx="0.8" fill={accentColor} />
          <circle cx="34" cy="20" r="2.2" fill="#E0F2FE" />
        </>
      )}

      {silhouette === 'evolved_artillery' && (
        <>
          <rect x="9" y="13" width="18" height="14" rx="3" fill={secondaryColor} />
          <rect x="19" y="16" width="16" height="8" rx="2" fill={accentColor} transform="rotate(-18 19 20)" />
          <circle cx="18" cy="20" r="3.5" fill="#FDE047" />
        </>
      )}

      {silhouette === 'evolved_heli' && (
        <>
          <ellipse cx="20" cy="20" rx="10" ry="5.5" fill={secondaryColor} />
          <line x1="7" y1="9" x2="33" y2="31" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="33" y1="9" x2="7" y2="31" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="20" cy="20" r="2.6" fill="#E0F2FE" />
        </>
      )}

      {(silhouette === 'soldier' ||
        silhouette === 'heavy' ||
        silhouette === 'sniper' ||
        silhouette === 'turret' ||
        silhouette === 'dual_turret' ||
        silhouette === 'launcher' ||
        silhouette === 'artillery' ||
        silhouette === 'drone' ||
        silhouette === 'slammer' ||
        silhouette === 'decoy' ||
        silhouette === 'mine_layer' ||
        silhouette === 'support_dj' ||
        silhouette === 'boat' ||
        silhouette === 'warship') && (
        <>
          <circle cx="20" cy="20" r="8" fill={secondaryColor} />
          {barrelCount > 1 ? (
            <>
              <rect x="20" y="14.5" width="15" height="3.5" rx="1" fill={accentColor} />
              <rect x="20" y="22" width="15" height="3.5" rx="1" fill={accentColor} />
            </>
          ) : (
            <rect
              x="20"
              y="17.5"
              width={silhouette === 'sniper' ? 17 : 14}
              height="5"
              rx="1.5"
              fill={accentColor}
            />
          )}
        </>
      )}
    </svg>
  );
};
