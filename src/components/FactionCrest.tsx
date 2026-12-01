import React, { useId } from 'react';
import { FACTIONS } from '../data/factions';
import { FactionId } from '../types/game';

export interface FactionCrestProps {
  factionId: FactionId;
  size?: number;
  className?: string;
  showFrame?: boolean;
}

const SHIELD_OUTER_PATH =
  'M32 4 L55 11.5 V29.5 C55 44.5 44.2 54.8 32 60 C19.8 54.8 9 44.5 9 29.5 V11.5 Z';
const SHIELD_INNER_PATH =
  'M32 7.2 L51.8 13.7 V29.4 C51.8 42.5 42.3 51.6 32 56.4 C21.7 51.6 12.2 42.5 12.2 29.4 V13.7 Z';

export const FactionCrest: React.FC<FactionCrestProps> = ({
  factionId,
  size = 36,
  className = '',
  showFrame = true,
}) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const faction = FACTIONS[factionId];

  const brassGradId = `crest-brass-${uid}`;
  const fieldGradId = `crest-field-${uid}`;
  const goldGradId = `crest-gold-${uid}`;
  const glossGradId = `crest-gloss-${uid}`;
  const shieldClipId = `crest-clip-${uid}`;

  const renderEmblem = () => {
    switch (factionId) {
      case 'patroons':
        // Dutch-Albany Statehouse Capitol dome, finial flag & Hudson tidewater chevrons
        return (
          <g>
            {/* Subtle quarterly Dutch field accent */}
            <path d="M12 37 Q22 33.5 32 37 T52 37 V57 H12 Z" fill="#172554" opacity="0.6" />
            {/* Three Hudson tidewater bars */}
            <path
              d="M15 41.5 Q20.5 38.5 26 41.5 T38 41.5 T49 41.5"
              fill="none"
              stroke="#93c5fd"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M17.5 46.5 Q22.5 44 27.5 46.5 T37.5 46.5 T46.5 46.5"
              fill="none"
              stroke="#dbeafe"
              strokeWidth="1.7"
              strokeLinecap="round"
              opacity="0.85"
            />
            {/* Capitol / Statehouse Dome */}
            <path
              d="M21 35 H43 V32 H21 Z"
              fill={`url(#${goldGradId})`}
            />
            <path
              d="M23.5 32 V26.5 H40.5 V32 Z"
              fill="#f8fafc"
              stroke="#b45309"
              strokeWidth="0.9"
            />
            <path
              d="M25.5 26.5 C25.5 20 38.5 20 38.5 26.5 Z"
              fill={`url(#${goldGradId})`}
            />
            {/* Dome ribs & cupola spire */}
            <line x1="29.5" y1="26.5" x2="29.5" y2="32" stroke="#1e3a8a" strokeWidth="1.1" />
            <line x1="32" y1="26.5" x2="32" y2="32" stroke="#1e3a8a" strokeWidth="1.1" />
            <line x1="34.5" y1="26.5" x2="34.5" y2="32" stroke="#1e3a8a" strokeWidth="1.1" />
            <rect x="30.4" y="17.5" width="3.2" height="3.2" rx="0.5" fill="#fde68a" />
            <line x1="32" y1="12.5" x2="32" y2="17.5" stroke="#fef3c7" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M32 12.7 L38 14.4 L32 16.2 Z" fill="#f97316" />
          </g>
        );

      case 'collar_city':
        // Burden Waterwheel Gear & Forged Anvil
        return (
          <g>
            {/* Forge glow behind anvil */}
            <circle cx="32" cy="31" r="14" fill="#ef4444" opacity="0.22" />
            {/* Toothed Burden Iron Gear */}
            <g transform="translate(32, 28)">
              {Array.from({ length: 8 }).map((_, idx) => (
                <rect
                  key={idx}
                  x="-2.2"
                  y="-15.5"
                  width="4.4"
                  height="4.4"
                  rx="0.8"
                  fill={`url(#${goldGradId})`}
                  transform={`rotate(${idx * 45})`}
                />
              ))}
              <circle cx="0" cy="0" r="11.8" fill="none" stroke={`url(#${goldGradId})`} strokeWidth="3.2" />
              <circle cx="0" cy="0" r="8.2" fill="#450a0a" opacity="0.65" />
            </g>
            {/* Sculpted Foundry Anvil */}
            <path
              d="M19.5 34.5 H41.5 L45 31.5 H38.5 L37 28.5 H25 L23 31.5 L17 32 Z"
              fill="#e2e8f0"
              stroke="#475569"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            <path
              d="M25.5 34.5 L23.5 41.5 H39.5 L37.5 34.5 Z"
              fill="#cbd5e1"
              stroke="#475569"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            {/* Rising forge sparks */}
            <circle cx="32" cy="21" r="1.4" fill="#fef08a" />
            <circle cx="28" cy="23.5" r="1" fill="#fdba74" />
            <circle cx="36" cy="23.2" r="1" fill="#fde047" />
          </g>
        );

      case 'electric_valley':
        // Edison/Steinmetz Dynamo Rings & Radiant Bolt
        return (
          <g>
            <circle cx="32" cy="31" r="15" fill="#14b8a6" opacity="0.18" />
            {/* Twin electromagnetic dynamo orbits */}
            <ellipse
              cx="32"
              cy="31"
              rx="15"
              ry="6.4"
              fill="none"
              stroke="#99f6e4"
              strokeWidth="1.6"
              transform="rotate(-32 32 31)"
              opacity="0.85"
            />
            <ellipse
              cx="32"
              cy="31"
              rx="15"
              ry="6.4"
              fill="none"
              stroke="#5eead4"
              strokeWidth="1.6"
              transform="rotate(32 32 31)"
              opacity="0.85"
            />
            <circle cx="32" cy="31" r="9.5" fill="#042f2e" opacity="0.72" stroke={`url(#${goldGradId})`} strokeWidth="1.4" />
            {/* Central high-voltage lightning bolt */}
            <path
              d="M34.5 16.5 L24 32.5 H31.2 L28.5 46.5 L40 29.5 H32.6 Z"
              fill={`url(#${goldGradId})`}
              stroke="#fef9c3"
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
          </g>
        );

      case 'saratoga_turf':
        // Golden Horseshoe, Mineral Fountain & Racing Laurel
        return (
          <g>
            {/* Diagonal turf sash */}
            <path d="M10 42 L54 19 L54 27 L10 50 Z" fill="#14532d" opacity="0.7" />
            {/* Twin golden laurel sprigs */}
            <path
              d="M19 42 C16 34 17 25 23 19"
              fill="none"
              stroke="#bbf7d0"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M45 42 C48 34 47 25 41 19"
              fill="none"
              stroke="#bbf7d0"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Upright Golden Horseshoe */}
            <path
              d="M23.5 39.5 C21 34 21.5 23.5 32 23.5 C42.5 23.5 43 34 40.5 39.5"
              fill="none"
              stroke={`url(#${goldGradId})`}
              strokeWidth="4.4"
              strokeLinecap="round"
            />
            <path
              d="M23.5 39.5 C21 34 21.5 23.5 32 23.5 C42.5 23.5 43 34 40.5 39.5"
              fill="none"
              stroke="#fef3c7"
              strokeWidth="1"
              strokeDasharray="1.5 4.2"
              strokeLinecap="round"
            />
            {/* Mineral spring crown star */}
            <path
              d="M32 14.5 L34.1 19.3 L39.2 19.7 L35.2 22.8 L36.5 27.6 L32 24.8 L27.5 27.6 L28.8 22.8 L24.8 19.7 L29.9 19.3 Z"
              fill="#fef08a"
              stroke="#b45309"
              strokeWidth="0.7"
            />
            {/* Turf sprint chevrons */}
            <path d="M25 45 L32 41 L39 45" fill="none" stroke="#fde68a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );

      case 'adirondack_rangers':
        // High Peaks Mountain Ridge, Polaris Compass Star & Evergreen
        return (
          <g>
            {/* Polaris North Star */}
            <path
              d="M32 13 L33.7 18.3 L39 20 L33.7 21.7 L32 27 L30.3 21.7 L25 20 L30.3 18.3 Z"
              fill="#fef08a"
            />
            {/* Mountain range silhouette */}
            <path
              d="M12 43 L22.5 26 L30 35 L39 22.5 L52 43 Z"
              fill="#1e1b4b"
              stroke="#c7d2fe"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Snow-capped ridge facets */}
            <path d="M39 22.5 L35.2 28.2 L38.5 27 L40.8 29.2 L43 28.5 Z" fill="#e0e7ff" />
            <path d="M22.5 26 L19.8 30.3 L22.2 29.5 L24.2 31.2 Z" fill="#e0e7ff" />
            {/* Foreground Pine & Ranger Chevron */}
            <path
              d="M32 31.5 L26.5 41 H37.5 Z"
              fill="#34d399"
              stroke="#064e3b"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            <path
              d="M20 46.5 L32 42.5 L44 46.5"
              fill="none"
              stroke={`url(#${goldGradId})`}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );

      case 'hudson_artisans':
        // Hudson River Sloop Sail, Rippling Tide & Guild Calipers
        return (
          <g>
            {/* Sun halo */}
            <circle cx="32" cy="26" r="11.5" fill="#fb923c" opacity="0.25" />
            {/* Billowing Hudson Sloop Mainsail & Jib */}
            <path
              d="M31.5 14 C38.5 20 41.5 28.5 41 36.5 H31.5 Z"
              fill="#fff7ed"
              stroke="#9a3412"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            <path
              d="M29.8 18 C24.5 24 22.5 30 22 36.5 H29.8 Z"
              fill="#fed7aa"
              stroke="#9a3412"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            <line x1="30.6" y1="13" x2="30.6" y2="38.5" stroke={`url(#${goldGradId})`} strokeWidth="1.6" strokeLinecap="round" />
            {/* Sloop Hull */}
            <path
              d="M19.5 38 H44.5 L41.5 42.5 H22.5 Z"
              fill={`url(#${goldGradId})`}
              stroke="#7c2d12"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            {/* Tidewater Wave */}
            <path
              d="M15.5 46 Q21 43.2 26.5 46 T37.5 46 T48.5 46"
              fill="none"
              stroke="#fed7aa"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 select-none ${className}`}
      role="img"
      aria-label={faction.name}
    >
      <defs>
        <linearGradient id={brassGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="38%" stopColor="#d4a23e" />
          <stop offset="72%" stopColor="#926b20" />
          <stop offset="100%" stopColor="#eab308" />
        </linearGradient>

        <linearGradient id={goldGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="52%" stopColor="#e5b146" />
          <stop offset="100%" stopColor="#a16207" />
        </linearGradient>

        <linearGradient id={fieldGradId} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={faction.color} />
          <stop offset="100%" stopColor={faction.darkBadge} />
        </linearGradient>

        <linearGradient id={glossGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.3" />
          <stop offset="48%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0.22" />
        </linearGradient>

        <clipPath id={shieldClipId}>
          <path d={showFrame ? SHIELD_INNER_PATH : SHIELD_OUTER_PATH} />
        </clipPath>
      </defs>

      {showFrame && (
        <g>
          {/* Subtle drop shadow */}
          <path d={SHIELD_OUTER_PATH} fill="#020617" opacity="0.48" transform="translate(0, 1.8)" />
          {/* Beveled brass shield rim */}
          <path
            d={SHIELD_OUTER_PATH}
            fill={`url(#${brassGradId})`}
            stroke="#451a03"
            strokeWidth="1.2"
          />
          {/* Corner rivets */}
          <circle cx="13" cy="14" r="1.2" fill="#fef3c7" opacity="0.85" />
          <circle cx="51" cy="14" r="1.2" fill="#fef3c7" opacity="0.85" />
          <circle cx="32" cy="8.2" r="1.1" fill="#fef3c7" opacity="0.9" />
        </g>
      )}

      <g clipPath={`url(#${shieldClipId})`}>
        <path
          d={showFrame ? SHIELD_INNER_PATH : SHIELD_OUTER_PATH}
          fill={`url(#${fieldGradId})`}
        />
        {renderEmblem()}
        {/* Specular enamel sheen */}
        <path
          d={showFrame ? SHIELD_INNER_PATH : SHIELD_OUTER_PATH}
          fill={`url(#${glossGradId})`}
        />
      </g>

      {showFrame ? (
        <path
          d={SHIELD_INNER_PATH}
          fill="none"
          stroke="#fef3c7"
          strokeOpacity="0.32"
          strokeWidth="0.9"
        />
      ) : (
        <path
          d={SHIELD_OUTER_PATH}
          fill="none"
          stroke={faction.lightFill}
          strokeOpacity="0.6"
          strokeWidth="1.4"
        />
      )}
    </svg>
  );
};

export default FactionCrest;
