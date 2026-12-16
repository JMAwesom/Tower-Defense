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
      {map.zones.map((z) => (
        <rect
          key={z.id}
          x={z.x ?? 0}
          y={z.y ?? 0}
          width={z.w ?? 0}
          height={z.h ?? 0}
          rx={16}
          fill={z.type === 'Naval' ? map.theme.waterColor : map.theme.cliffColor}
          stroke={z.type === 'Naval' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(245, 158, 11, 0.4)'}
          strokeWidth={6}
        />
      ))}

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
