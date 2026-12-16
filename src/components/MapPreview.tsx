import React from 'react';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../data/maps';
import { MapDefinition } from '../types/game';

interface MapPreviewProps {
  map: MapDefinition;
  className?: string;
}

export const MapPreview: React.FC<MapPreviewProps> = ({ map, className = '' }) => {
  return (
    <svg
      viewBox={`0 0 ${ARENA_WIDTH} ${ARENA_HEIGHT}`}
      className={`w-full h-auto rounded border border-slate-700/60 ${className}`}
      style={{ backgroundColor: map.theme.groundColor }}
    >
      {/* Terrain Zones */}
      {map.zones.map((z) => {
        const fill =
          z.type === 'DecorativeWater'
            ? z.waterStyle === 'thermal'
              ? '#0EA5E9'
              : '#7DD3FC'
            : z.type === 'Naval'
              ? map.theme.waterColor
              : map.theme.cliffColor;
        const stroke =
          z.type === 'DecorativeWater'
            ? z.waterStyle === 'thermal'
              ? 'rgba(249, 115, 22, 0.75)'
              : 'rgba(186, 230, 253, 0.75)'
            : z.type === 'Naval'
              ? 'rgba(56, 189, 248, 0.45)'
              : 'rgba(245, 158, 11, 0.4)';

        if (z.shape === 'circle') {
          return (
            <circle
              key={z.id}
              cx={z.x ?? 0}
              cy={z.y ?? 0}
              r={z.r ?? 40}
              fill={fill}
              stroke={stroke}
              strokeWidth={6}
            />
          );
        }
        return (
          <rect
            key={z.id}
            x={z.x ?? 0}
            y={z.y ?? 0}
            width={z.w ?? 0}
            height={z.h ?? 0}
            rx={16}
            fill={fill}
            stroke={stroke}
            strokeWidth={6}
          />
        );
      })}

      {/* Railroad tracks */}
      {map.hasRailroad &&
        (map.railPaths ?? []).map((path, idx) => {
          const d = path.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
          return (
            <path
              key={`rail_${idx}`}
              d={d}
              fill="none"
              stroke="#94A3B8"
              strokeWidth={10}
              strokeDasharray="12 10"
              strokeLinecap="round"
            />
          );
        })}

      {/* Roads */}
      {map.paths.map((path, idx) => {
        const d = path.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
        return (
          <g key={idx}>
            <path
              d={d}
              fill="none"
              stroke={map.theme.roadBorder}
              strokeWidth={map.trackWidth + 10}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              fill="none"
              stroke={map.theme.roadColor}
              strokeWidth={map.trackWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })}
    </svg>
  );
};
