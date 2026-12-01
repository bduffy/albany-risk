import React, { useId } from 'react';
import { TerrainType } from '../types/game';

export interface TerrainBannerProps {
  terrain: TerrainType;
  isMajorHub?: boolean;
  accentColor?: string;
  className?: string;
}

export const TerrainBanner: React.FC<TerrainBannerProps> = ({
  terrain,
  isMajorHub = false,
  accentColor = '#c89b3c',
  className = '',
}) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const skyGradId = `tb-sky-${uid}`;
  const accentGlowId = `tb-glow-${uid}`;
  const waterGradId = `tb-water-${uid}`;
  const vignetteGradId = `tb-vignette-${uid}`;

  const renderScene = () => {
    switch (terrain) {
      case 'urban_hub':
        return (
          <g>
            {/* Distant Hudson highlands */}
            <path d="M0 44 Q65 33 135 41 T275 38 L320 41 V64 H0 Z" fill="#1e293b" opacity="0.65" />

            {/* Major Hub civic searchlights */}
            {isMajorHub && (
              <g opacity="0.24">
                <polygon points="154,36 122,0 144,0" fill="#fde68a" />
                <polygon points="168,36 196,0 176,0" fill="#fde68a" />
              </g>
            )}

            {/* Civic Skyline Silhouette */}
            <g fill="#0f172a">
              <rect x="18" y="34" width="18" height="18" />
              <rect x="42" y="29" width="22" height="23" />
              <rect x="72" y="24" width="24" height="28" />
              <path d="M72 24 L84 15 L96 24 Z" />
              {/* Central Capitol / Empire Tower */}
              <rect x="116" y="22" width="28" height="30" />
              <rect x="148" y="10" width="24" height="42" />
              <rect x="157" y="4" width="6" height="6" />
              <line x1="160" y1="0" x2="160" y2="5" stroke="#fde68a" strokeWidth="1.2" />
              {/* Domed Statehouse */}
              <rect x="178" y="25" width="32" height="27" />
              <path d="M184 25 C184 14 204 14 204 25 Z" />
              <rect x="218" y="28" width="24" height="24" />
              <rect x="250" y="32" width="28" height="20" />
              <rect x="284" y="36" width="22" height="16" />
            </g>

            {/* Lit arched & tower windows */}
            <g fill="#fbbf24" opacity="0.82">
              <rect x="48" y="33" width="3" height="4" />
              <rect x="55" y="33" width="3" height="4" />
              <rect x="78" y="28" width="3" height="5" />
              <rect x="85" y="28" width="3" height="5" />
              <rect x="122" y="27" width="3" height="4" />
              <rect x="129" y="27" width="3" height="4" />
              <rect x="136" y="27" width="3" height="4" />
              <rect x="153" y="15" width="3" height="5" />
              <rect x="160" y="15" width="3" height="5" />
              <rect x="165" y="15" width="3" height="5" />
              <rect x="153" y="24" width="3" height="5" />
              <rect x="160" y="24" width="3" height="5" />
              <rect x="165" y="24" width="3" height="5" />
              <rect x="185" y="30" width="3" height="5" />
              <rect x="193" y="30" width="3" height="5" />
              <rect x="200" y="30" width="3" height="5" />
              <rect x="224" y="33" width="3" height="4" />
              <rect x="232" y="33" width="3" height="4" />
              <rect x="258" y="37" width="4" height="4" />
            </g>

            {/* Hudson riverfront reflection */}
            <rect x="0" y="51" width="320" height="13" fill={`url(#${waterGradId})`} />
            <path d="M0 51.5 H320" stroke="#93c5fd" strokeOpacity="0.3" strokeWidth="1" />
            <line x1="149" y1="55" x2="171" y2="55" stroke="#fde68a" strokeOpacity="0.45" strokeWidth="1.2" />
            <line x1="184" y1="58" x2="203" y2="58" stroke="#fde68a" strokeOpacity="0.32" strokeWidth="1" />
          </g>
        );

      case 'river_port':
        return (
          <g>
            {/* Horizon moon */}
            <circle cx="246" cy="20" r="8.5" fill="#fef3c7" opacity="0.78" />
            {/* Far bank bluffs */}
            <path d="M0 39 Q54 27 120 35 T245 31 L320 37 V46 H0 Z" fill="#1e293b" opacity="0.78" />
            {/* Tidewater surface */}
            <rect x="0" y="44" width="320" height="20" fill={`url(#${waterGradId})`} />
            {/* Wooden Wharf & Warehouse */}
            <rect x="14" y="31" width="34" height="14" fill="#0f172a" />
            <path d="M12 31 L31 23 L50 31 Z" fill="#1e293b" />
            <rect x="24" y="35" width="4" height="5" fill="#fbbf24" opacity="0.85" />
            <rect x="34" y="35" width="4" height="5" fill="#fbbf24" opacity="0.85" />
            <rect x="10" y="44" width="84" height="3" fill="#334155" />
            <line x1="18" y1="47" x2="18" y2="61" stroke="#1e293b" strokeWidth="2.5" />
            <line x1="38" y1="47" x2="38" y2="61" stroke="#1e293b" strokeWidth="2.5" />
            <line x1="58" y1="47" x2="58" y2="61" stroke="#1e293b" strokeWidth="2.5" />
            <line x1="78" y1="47" x2="78" y2="61" stroke="#1e293b" strokeWidth="2.5" />

            {/* Rigged Hudson Sloop */}
            <g transform="translate(154, 15)">
              <line x1="18" y1="0" x2="18" y2="29" stroke="#e2e8f0" strokeWidth="1.3" />
              <path d="M19 2 C27 10 31 18 30 25 H19 Z" fill="#f8fafc" opacity="0.9" />
              <path d="M17 6 C11 13 9 19 9 25 H17 Z" fill="#cbd5e1" opacity="0.82" />
              <path d="M5 27 H35 L31 32 H9 Z" fill="#0f172a" />
            </g>

            {/* Water ripples & moonlight shimmer */}
            <path d="M236 49 H258 M239 53 H253 M242 57 H250" stroke="#fef3c7" strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M108 54 Q122 52 136 54 T164 54" fill="none" stroke="#93c5fd" strokeOpacity="0.4" strokeWidth="1.2" />
          </g>
        );

      case 'canal_corridor':
        return (
          <g>
            {/* Distant mill skyline */}
            <path d="M0 37 L55 32 L115 36 L205 29 L270 35 L320 31 V48 H0 Z" fill="#1e293b" opacity="0.72" />
            <rect x="236" y="16" width="5" height="19" fill="#0f172a" />
            <rect x="246" y="19" width="4" height="16" fill="#0f172a" />
            <path d="M238 15 Q245 9 256 11" fill="none" stroke="#cbd5e1" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />

            {/* Masonry Aqueduct / Stone Lock Arches */}
            <path
              d="M0 34 H320 V49 H292 C292 40 270 40 270 49 H232 C232 40 210 40 210 49 H172 C172 40 150 40 150 49 H112 C112 40 90 40 90 49 H52 C52 40 30 40 30 49 H0 Z"
              fill="#334155"
            />
            <line x1="0" y1="34" x2="320" y2="34" stroke="#94a3b8" strokeOpacity="0.45" strokeWidth="1.2" />

            {/* Erie Canal Water & Lock Chevrons */}
            <rect x="0" y="48" width="320" height="16" fill={`url(#${waterGradId})`} />
            <path
              d="M95 56 L112 52 L129 56 M165 56 L182 52 L199 56 M235 56 L252 52 L269 56"
              fill="none"
              stroke="#5eead4"
              strokeOpacity="0.55"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Lock Gate Timber */}
            <rect x="137" y="27" width="6" height="23" fill="#0f172a" />
            <rect x="197" y="27" width="6" height="23" fill="#0f172a" />
          </g>
        );

      case 'farmland':
        return (
          <g>
            {/* Rolling agricultural valleys */}
            <path d="M0 40 Q70 25 145 37 T285 32 L320 36 V64 H0 Z" fill="#1e293b" opacity="0.7" />
            <path d="M0 48 Q90 36 185 45 T320 42 V64 H0 Z" fill="#14532d" opacity="0.72" />
            <path d="M0 54 Q110 46 225 53 T320 50 V64 H0 Z" fill="#365314" opacity="0.8" />

            {/* Classic Barn & Silo Silhouette */}
            <g transform="translate(212, 24)">
              <rect x="0" y="7" width="7" height="16" rx="3" fill="#1e293b" />
              <path d="M8 23 V12 L18 5 L28 12 V23 Z" fill="#451a03" stroke="#92400e" strokeWidth="0.7" />
              <rect x="15" y="15" width="6" height="8" fill="#fbbf24" opacity="0.65" />
            </g>

            {/* Hedgerow trees */}
            <g fill="#166534">
              <circle cx="52" cy="40" r="6" />
              <circle cx="60" cy="41" r="5" />
              <circle cx="132" cy="42" r="5.5" />
              <circle cx="276" cy="41" r="5.5" />
            </g>

            {/* Furrow contour arcs */}
            <path
              d="M12 58 Q80 51 155 57 M145 61 Q230 53 310 59"
              fill="none"
              stroke="#a3e635"
              strokeOpacity="0.28"
              strokeWidth="1.2"
            />
          </g>
        );

      case 'highland':
        return (
          <g>
            {/* Mountain stars */}
            <circle cx="48" cy="14" r="1" fill="#e2e8f0" opacity="0.8" />
            <circle cx="122" cy="10" r="1.2" fill="#fef08a" opacity="0.85" />
            <circle cx="268" cy="13" r="1" fill="#e2e8f0" opacity="0.75" />

            {/* Far granite ridge */}
            <path
              d="M0 44 L38 22 L76 34 L126 14 L172 32 L220 12 L268 31 L304 19 L320 28 V64 H0 Z"
              fill="#1e1b4b"
              opacity="0.85"
            />
            {/* Snow/moonlit facet ridges */}
            <path d="M126 14 L116 25 L126 23 L134 27 Z" fill="#c7d2fe" opacity="0.45" />
            <path d="M220 12 L209 24 L220 21 L230 26 Z" fill="#c7d2fe" opacity="0.45" />

            {/* Mid escarpment */}
            <path
              d="M0 52 L54 34 L106 46 L166 28 L228 45 L286 30 L320 42 V64 H0 Z"
              fill="#0f172a"
              opacity="0.92"
            />

            {/* Pine treeline silhouettes */}
            <g fill="#064e3b" opacity="0.9">
              <path d="M26 57 L31 44 L36 57 Z" />
              <path d="M36 59 L42 42 L48 59 Z" />
              <path d="M188 58 L193 45 L198 58 Z" />
              <path d="M254 58 L260 42 L266 58 Z" />
              <path d="M266 59 L271 46 L276 59 Z" />
            </g>
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 320 64"
      preserveAspectRatio="xMidYMid slice"
      className={`block h-full w-full select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={skyGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#090f1d" />
          <stop offset="55%" stopColor="#162238" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>

        <radialGradient id={accentGlowId} cx="78%" cy="28%" r="65%">
          <stop offset="0%" stopColor={accentColor} stopOpacity="0.34" />
          <stop offset="65%" stopColor={accentColor} stopOpacity="0.08" />
          <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
        </radialGradient>

        <linearGradient id={waterGradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0c4a6e" />
          <stop offset="50%" stopColor="#164e63" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>

        <linearGradient id={vignetteGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#020617" stopOpacity="0.1" />
          <stop offset="55%" stopColor="#020617" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0.86" />
        </linearGradient>
      </defs>

      <rect width="320" height="64" fill={`url(#${skyGradId})`} />
      <rect width="320" height="64" fill={`url(#${accentGlowId})`} />
      {renderScene()}
      <rect width="320" height="64" fill={`url(#${vignetteGradId})`} />
    </svg>
  );
};

export default TerrainBanner;
