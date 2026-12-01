import React, { useId, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Compass,
  Crown,
  FlaskConical,
  Map as MapIcon,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { FACTION_LIST, FACTIONS } from '../data/factions';
import {
  EAST_BOUNDARY_PATH,
  HUDSON_RIVER_PATH,
  MAP_VIEWBOX,
  MOHAWK_RIVER_PATH,
  TERRITORY_GEOMETRY,
  WEST_BOUNDARY_PATH,
} from '../data/mapGeometry';
import { TERRITORIES } from '../data/territories';
import {
  AIDifficulty,
  FactionId,
  GameConfig,
  GameConfigPlayer,
  StartMode,
  TerritoryId,
} from '../types/game';
import { FactionCrest } from './FactionCrest';

export interface SetupScreenProps {
  hasSavedGame: boolean;
  onContinueSaved: () => void;
  onStartNewGame: (config: GameConfig) => void;
  onImportSave: (rawJson: string) => boolean;
}

const DEFAULT_PLAYERS: GameConfigPlayer[] = [
  { name: 'Governor', factionId: 'patroons', isAI: false, aiDifficulty: 'normal' },
  { name: 'Burden Ironworks', factionId: 'collar_city', isAI: true, aiDifficulty: 'normal' },
  { name: 'Edison Guild', factionId: 'electric_valley', isAI: true, aiDifficulty: 'normal' },
  { name: 'Turf Club', factionId: 'saratoga_turf', isAI: true, aiDifficulty: 'normal' },
];

interface HubMarkerMeta {
  id: TerritoryId;
  factionId: FactionId;
  label: string;
  dx: number;
  dy: number;
  anchor: 'start' | 'end' | 'middle';
}

const MAJOR_HUB_MARKERS: HubMarkerMeta[] = [
  { id: 'glens_falls', factionId: 'adirondack_rangers', label: 'Glens Falls', dx: 18, dy: 4, anchor: 'start' },
  { id: 'saratoga_springs', factionId: 'saratoga_turf', label: 'Saratoga', dx: 18, dy: -4, anchor: 'start' },
  { id: 'schenectady', factionId: 'electric_valley', label: 'Schenectady', dx: -18, dy: -12, anchor: 'end' },
  { id: 'troy', factionId: 'collar_city', label: 'Troy', dx: 18, dy: 2, anchor: 'start' },
  { id: 'albany', factionId: 'patroons', label: 'Albany', dx: -18, dy: 8, anchor: 'end' },
  { id: 'hudson', factionId: 'hudson_artisans', label: 'Hudson', dx: 18, dy: 6, anchor: 'start' },
];

const HUB_CORRIDORS: Array<[TerritoryId, TerritoryId]> = [
  ['glens_falls', 'saratoga_springs'],
  ['saratoga_springs', 'schenectady'],
  ['saratoga_springs', 'troy'],
  ['schenectady', 'albany'],
  ['troy', 'albany'],
  ['albany', 'hudson'],
];

const ERA_TIMELINE = [
  {
    numeral: 'I',
    years: '1609 – 1815',
    title: 'Fort Orange',
    subtitle: 'Fur trade charters, colonial patrols & palisade outposts',
    accent: 'text-amber-300 border-amber-500/40 bg-amber-950/30',
  },
  {
    numeral: 'II',
    years: '1815 – 1945',
    title: 'Erie Canal & Collar City',
    subtitle: 'Locks, Watervliet ordnance, iron foundries & electrification',
    accent: 'text-sky-300 border-sky-500/40 bg-sky-950/30',
  },
  {
    numeral: 'III',
    years: '1945 – Present',
    title: 'Empire State Plaza & Tech Valley',
    subtitle: 'Northway logistics, nanofabs & Capital Region Renaissance',
    accent: 'text-purple-300 border-purple-500/40 bg-purple-950/30',
  },
];

export function SetupScreen({
  hasSavedGame,
  onContinueSaved,
  onStartNewGame,
  onImportSave,
}: SetupScreenProps) {
  const [players, setPlayers] = useState<GameConfigPlayer[]>(DEFAULT_PLAYERS);
  const [startMode, setStartMode] = useState<StartMode>('frontier');
  const [dominationPercent, setDominationPercent] = useState<number>(70);
  const [enableCivVictories, setEnableCivVictories] = useState<boolean>(true);
  const [showImport, setShowImport] = useState<boolean>(false);
  const [importText, setImportText] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [focusedFactionId, setFocusedFactionId] = useState<FactionId | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const svgUid = useId().replace(/:/g, '');
  const mapBgId = `warroom-bg-${svgUid}`;
  const landGradId = `warroom-land-${svgUid}`;
  const glowFilterId = `warroom-glow-${svgUid}`;

  const activeByFaction = useMemo(() => {
    const map = new Map<FactionId, { index: number; player: GameConfigPlayer }>();
    players.forEach((player, index) => {
      if (!map.has(player.factionId)) {
        map.set(player.factionId, { index, player });
      }
    });
    return map;
  }, [players]);

  const handleAddPlayer = () => {
    if (players.length >= 6) return;
    const used = new Set(players.map((p) => p.factionId));
    const nextFaction = FACTION_LIST.find((f) => !used.has(f.id)) ?? FACTION_LIST[0];
    setPlayers((prev) => [
      ...prev,
      {
        name: nextFaction.name.split(' ')[0] + ' Commander',
        factionId: nextFaction.id,
        isAI: true,
        aiDifficulty: 'normal',
      },
    ]);
  };

  const handleRemovePlayer = (index: number) => {
    if (players.length <= 2) return;
    setPlayers((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFactionChange = (index: number, newFactionId: FactionId) => {
    setPlayers((prev) => {
      const oldFactionId = prev[index].factionId;
      const otherIdx = prev.findIndex((p, i) => i !== index && p.factionId === newFactionId);
      return prev.map((p, i) => {
        if (i === index) return { ...p, factionId: newFactionId };
        if (i === otherIdx) return { ...p, factionId: oldFactionId };
        return p;
      });
    });
  };

  const updatePlayer = (index: number, patch: Partial<GameConfigPlayer>) => {
    setPlayers((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPlayers = players.map((p, idx) => ({
      ...p,
      name: p.name.trim() || `Commander ${idx + 1}`,
    }));
    onStartNewGame({
      players: cleanedPlayers,
      startMode,
      dominationPercent,
      enableCivVictories,
    });
  };

  const handleImportSubmit = () => {
    setImportError(null);
    if (!importText.trim()) {
      setImportError('Paste a valid saved game JSON payload first.');
      return;
    }
    const ok = onImportSave(importText.trim());
    if (!ok) {
      setImportError('Invalid save file format. Please check the JSON and try again.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setImportText(text);
      const ok = onImportSave(text);
      if (!ok) {
        setImportError('Could not load save from file: invalid Confluence save data.');
      }
    };
    reader.readAsText(file);
  };

  const inspectedFaction = focusedFactionId ? FACTIONS[focusedFactionId] : null;

  return (
    <div className="min-h-screen bg-[#080e1a] text-slate-100 flex flex-col">
      {/* Cartographer's War Room Hero Header */}
      <header className="relative overflow-hidden border-b border-[#c89b3c]/30 bg-gradient-to-b from-[#131d32] via-[#0e1627] to-[#0a101d] px-6 py-6">
        {/* Subtle brass radial ambient */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 left-1/3 h-72 w-96 rounded-full bg-[#c89b3c]/10 blur-3xl"
        />

        <div className="relative mx-auto max-w-6xl grid gap-6 lg:grid-cols-12 items-center">
          {/* Left: Title, Action Controls & Era I-III Timeline Strip */}
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#c89b3c]/35 bg-[#c89b3c]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e2bc63]">
                  <Compass className="h-3.5 w-3.5 text-[#c89b3c]" />
                  <span>Cartographer&apos;s War Room • 11 Counties • 35 Territories</span>
                </div>
                <h1 className="mt-2.5 font-display text-4xl sm:text-5xl font-extrabold tracking-[0.06em] text-[#f4ede0] drop-shadow-sm">
                  CONFLUENCE
                </h1>
                <p className="mt-1.5 font-serif-atlas text-base sm:text-lg italic text-amber-100/80">
                  Grand Strategy across New York&apos;s Capital Region — Risk conquest meets civic nation-building.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hasSavedGame && (
                  <button
                    type="button"
                    onClick={onContinueSaved}
                    className="flex items-center gap-2 rounded-lg border border-emerald-400/50 bg-gradient-to-b from-emerald-400 to-emerald-600 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-950/50 hover:from-emerald-300 hover:to-emerald-500 transition-all cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Continue Saved</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowImport((v) => !v);
                    setImportError(null);
                  }}
                  className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    showImport
                      ? 'border-[#c89b3c] bg-[#c89b3c]/20 text-amber-200'
                      : 'border-slate-700/90 bg-slate-900/80 text-slate-200 hover:border-[#c89b3c]/50 hover:bg-slate-800'
                  }`}
                >
                  <Upload className="h-4 w-4 text-[#c89b3c]" />
                  <span>Import Save</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowRules((v) => !v)}
                  className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    showRules
                      ? 'border-[#c89b3c] bg-[#c89b3c]/20 text-amber-200'
                      : 'border-slate-700/90 bg-slate-900/80 text-slate-200 hover:border-[#c89b3c]/50 hover:bg-slate-800'
                  }`}
                >
                  <BookOpen className="h-4 w-4 text-[#c89b3c]" />
                  <span>Quick Rules</span>
                </button>
              </div>
            </div>

            {/* Era I-III Historical Timeline Strip */}
            <div className="panel-brass rounded-xl p-3.5">
              <div className="mb-2.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c89b3c]">
                <span>Three Eras of Capital District Ascendancy</span>
                <span className="hidden sm:inline text-slate-400">7 Regions • 12 Technologies</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {ERA_TIMELINE.map((eraItem, idx) => (
                  <div
                    key={eraItem.numeral}
                    className="relative flex items-start gap-2.5 rounded-lg border border-slate-700/70 bg-slate-950/60 px-3 py-2.5"
                  >
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-display text-xs font-bold ${eraItem.accent}`}
                    >
                      {eraItem.numeral}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 tabular-nums">
                        {eraItem.years}
                      </div>
                      <div className="font-display text-xs font-bold text-[#f4ede0] truncate">
                        {eraItem.title}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                        {eraItem.subtitle}
                      </p>
                    </div>
                    {idx < ERA_TIMELINE.length - 1 && (
                      <div
                        aria-hidden="true"
                        className="hidden sm:block absolute -right-2.5 top-1/2 h-px w-2.5 bg-[#c89b3c]/50"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live Stylized SVG Silhouette of the 11-County Capital District */}
          <div className="lg:col-span-4">
            <div className="panel-brass rounded-xl p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e2bc63]">
                  <MapIcon className="h-3.5 w-3.5 text-[#c89b3c]" />
                  <span>11-County Survey</span>
                </div>
                <span className="rounded-full border border-[#c89b3c]/35 bg-[#c89b3c]/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200 tabular-nums">
                  {activeByFaction.size}/6 Capitals Lit
                </span>
              </div>

              <div className="relative overflow-hidden rounded-lg border border-[#c89b3c]/30 bg-[#09111f]">
                <svg
                  viewBox={`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`}
                  className="h-56 sm:h-64 w-full select-none"
                  role="img"
                  aria-label="Stylized Capital District map highlighting selected faction capitals"
                >
                  <defs>
                    <radialGradient id={mapBgId} cx="50%" cy="48%" r="65%">
                      <stop offset="0%" stopColor="#17253e" />
                      <stop offset="100%" stopColor="#080f1d" />
                    </radialGradient>
                    <linearGradient id={landGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#1e2d48" stopOpacity="0.95" />
                      <stop offset="100%" stopColor="#111b2e" stopOpacity="0.95" />
                    </linearGradient>
                    <filter id={glowFilterId} x="-45%" y="-45%" width="190%" height="190%">
                      <feGaussianBlur stdDeviation="10" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  <rect width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill={`url(#${mapBgId})`} />

                  {/* Subtle cartographic lat/lon graticule */}
                  <g stroke="#c89b3c" strokeOpacity="0.09" strokeWidth="1.5">
                    {[200, 400, 600, 800].map((x) => (
                      <line key={`gx-${x}`} x1={x} y1={24} x2={x} y2={MAP_VIEWBOX.height - 24} />
                    ))}
                    {[220, 440, 660, 880].map((y) => (
                      <line key={`gy-${y}`} x1={24} y1={y} x2={MAP_VIEWBOX.width - 24} y2={y} />
                    ))}
                  </g>

                  {/* Brass inner survey frame */}
                  <rect
                    x={18}
                    y={18}
                    width={MAP_VIEWBOX.width - 36}
                    height={MAP_VIEWBOX.height - 36}
                    fill="none"
                    stroke="#c89b3c"
                    strokeOpacity="0.35"
                    strokeWidth="2"
                  />

                  {/* 11-County Capital District Silhouette */}
                  <g>
                    <path
                      d={WEST_BOUNDARY_PATH}
                      fill={`url(#${landGradId})`}
                      stroke="#c89b3c"
                      strokeOpacity="0.55"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                    <path
                      d={EAST_BOUNDARY_PATH}
                      fill={`url(#${landGradId})`}
                      stroke="#c89b3c"
                      strokeOpacity="0.55"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                  </g>

                  {/* Subtle corridor lines linking the 6 Major Hubs */}
                  <g stroke="#94a3b8" strokeOpacity="0.22" strokeWidth="2.5" strokeDasharray="8 8">
                    {HUB_CORRIDORS.map(([a, b]) => {
                      const ca = TERRITORY_GEOMETRY[a].centroid;
                      const cb = TERRITORY_GEOMETRY[b].centroid;
                      return (
                        <line
                          key={`${a}-${b}`}
                          x1={ca[0]}
                          y1={ca[1]}
                          x2={cb[0]}
                          y2={cb[1]}
                        />
                      );
                    })}
                  </g>

                  {/* Mohawk & Hudson Waterways */}
                  <path
                    d={MOHAWK_RIVER_PATH}
                    fill="none"
                    stroke="#4a8db7"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeOpacity="0.55"
                  />
                  <path
                    d={MOHAWK_RIVER_PATH}
                    fill="none"
                    stroke="#7dd3fc"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeOpacity="0.7"
                  />
                  <path
                    d={HUDSON_RIVER_PATH}
                    fill="none"
                    stroke="#3b82b8"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeOpacity="0.55"
                  />
                  <path
                    d={HUDSON_RIVER_PATH}
                    fill="none"
                    stroke="#7dd3fc"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeOpacity="0.85"
                  />

                  {/* 6 Major Hub Capitals glowing in active faction colors */}
                  {MAJOR_HUB_MARKERS.map((hub) => {
                    const [cx, cy] = TERRITORY_GEOMETRY[hub.id].centroid;
                    const active = activeByFaction.get(hub.factionId);
                    const faction = FACTIONS[hub.factionId];
                    const isFocused = focusedFactionId === hub.factionId;
                    const isLit = Boolean(active);

                    return (
                      <g key={hub.id}>
                        {(isLit || isFocused) && (
                          <>
                            <circle
                              cx={cx}
                              cy={cy}
                              r={isFocused ? 46 : 36}
                              fill={faction.color}
                              fillOpacity={isFocused ? 0.42 : 0.28}
                              filter={`url(#${glowFilterId})`}
                            />
                            <circle
                              cx={cx}
                              cy={cy}
                              r={24}
                              fill="none"
                              stroke={faction.lightFill}
                              strokeOpacity={0.85}
                              strokeWidth={2.5}
                            />
                          </>
                        )}

                        <circle
                          cx={cx}
                          cy={cy}
                          r={isLit ? 14 : 9}
                          fill={isLit ? faction.color : '#1e293b'}
                          stroke={isLit ? faction.lightFill : '#64748b'}
                          strokeWidth={isLit ? 3.5 : 2}
                        />

                        {isLit && active && (
                          <text
                            x={cx}
                            y={cy + 5}
                            textAnchor="middle"
                            fontSize="14"
                            fontWeight="800"
                            fill={faction.textOnBadge}
                          >
                            {active.index + 1}
                          </text>
                        )}

                        <text
                          x={cx + hub.dx}
                          y={cy + hub.dy}
                          textAnchor={hub.anchor}
                          fontSize="24"
                          fontWeight={isLit ? '700' : '600'}
                          fill={isLit ? '#f8fafc' : '#64748b'}
                          stroke="#070d19"
                          strokeWidth="5"
                          paintOrder="stroke"
                        >
                          {hub.label}
                        </text>
                      </g>
                    );
                  })}

                  {/* Minimalist Compass Rose Watermark */}
                  <g transform="translate(110, 995)" opacity="0.6">
                    <circle r="36" fill="none" stroke="#c89b3c" strokeWidth="2" strokeOpacity="0.6" />
                    <path d="M0,-44 L8,-8 L44,0 L8,8 L0,44 L-8,8 L-44,0 L-8,-8 Z" fill="#c89b3c" fillOpacity="0.55" />
                    <text
                      x="0"
                      y="-50"
                      textAnchor="middle"
                      fontSize="20"
                      fontWeight="700"
                      fill="#e2bc63"
                    >
                      N
                    </text>
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Collapsible Import Save Panel */}
      {showImport && (
        <div className="border-b border-[#c89b3c]/25 bg-[#10192b] px-6 py-4">
          <div className="mx-auto max-w-6xl panel-brass rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-amber-200">Import Saved Campaign JSON</h2>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-md border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  Choose .json File
                </button>
              </div>
            </div>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={3}
              placeholder='Paste exported Confluence save JSON here ({"version":1,...})'
              className="w-full rounded-lg border border-slate-700 bg-slate-950/70 p-2.5 font-mono text-xs text-slate-200 focus:border-[#c89b3c] focus:outline-none"
            />
            {importError && <p className="text-xs font-medium text-rose-400">{importError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="rounded-md px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                className="rounded-md bg-[#c89b3c] px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                Load Save JSON
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Quick Rules Guide */}
      {showRules && (
        <div className="border-b border-[#c89b3c]/25 bg-[#0f1829] px-6 py-5">
          <div className="mx-auto max-w-6xl grid gap-4 md:grid-cols-4 text-xs text-slate-300">
            <div className="panel-brass rounded-xl p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 font-display font-bold text-amber-300">
                <Shield className="h-4 w-4" />
                <span>I. Deploy &amp; Build</span>
              </div>
              <p className="leading-relaxed">
                Deploy free reinforcements, spend Gold to levy extra troops or construct buildings &amp; unique Wonders,
                and select your active research tech.
              </p>
            </div>
            <div className="panel-brass rounded-xl p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 font-display font-bold text-rose-300">
                <Swords className="h-4 w-4" />
                <span>II. Campaign &amp; Crossings</span>
              </div>
              <p className="leading-relaxed">
                Attack adjacent enemies with Risk dice (up to 3v2). Highlands, Forts, and Hudson/Mohawk River Crossings
                grant defender top-die bonuses unless countered by tech.
              </p>
            </div>
            <div className="panel-brass rounded-xl p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 font-display font-bold text-sky-300">
                <FlaskConical className="h-4 w-4" />
                <span>III. Fortify &amp; Cards</span>
              </div>
              <p className="leading-relaxed">
                Conquer at least 1 territory to draw a Civic/Event card at turn end (hand limit 5). Reposition troops
                between connected territories during Fortify.
              </p>
            </div>
            <div className="panel-brass rounded-xl p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 font-display font-bold text-purple-300">
                <Crown className="h-4 w-4" />
                <span>Three Paths to Victory</span>
              </div>
              <p className="leading-relaxed">
                Win by Domination (70% or 100% map control), Civic Victory (12 Civic Stars), or Innovation Victory
                (complete Capital Region Renaissance and hold your capital).
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6 space-y-6">
        {/* Faction Showcase Strip */}
        <section className="panel-brass rounded-xl p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.16em] text-[#e2bc63]">
                Regional Factions Showcase
              </h2>
              <p className="font-serif-atlas text-xs italic text-slate-400">
                Hover or select a crest to illuminate its capital on the survey map and preview its doctrine.
              </p>
            </div>
            {inspectedFaction && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#c89b3c]/35 bg-slate-950/70 px-3 py-1.5 text-xs">
                <span className="font-display font-bold text-[#f4ede0]">{inspectedFaction.name}:</span>
                <span className="text-amber-200/90">{inspectedFaction.perks.join(' • ')}</span>
              </div>
            )}
          </div>

          <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
            {FACTION_LIST.map((f) => {
              const claimed = activeByFaction.get(f.id);
              const capital = TERRITORIES[f.capitalId];
              const isFocused = focusedFactionId === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onMouseEnter={() => setFocusedFactionId(f.id)}
                  onMouseLeave={() => setFocusedFactionId((prev) => (prev === f.id ? null : prev))}
                  onClick={() => setFocusedFactionId((prev) => (prev === f.id ? null : f.id))}
                  className={`group flex flex-col items-center rounded-xl border px-2.5 py-3 text-center transition-all cursor-pointer ${
                    isFocused
                      ? 'border-[#c89b3c] bg-[#1b2942] shadow-lg -translate-y-0.5'
                      : claimed
                        ? 'border-[#c89b3c]/45 bg-slate-900/80 hover:border-[#c89b3c]/80'
                        : 'border-slate-800 bg-slate-950/55 opacity-80 hover:opacity-100 hover:border-slate-600'
                  }`}
                >
                  <div className="relative">
                    <FactionCrest factionId={f.id} size={44} showFrame />
                    {claimed && (
                      <span
                        className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border border-[#f4ede0]/60 px-1 text-[10px] font-extrabold shadow"
                        style={{ backgroundColor: f.color, color: f.textOnBadge }}
                      >
                        P{claimed.index + 1}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 font-display text-xs font-bold text-[#f4ede0] leading-tight">
                    {f.name}
                  </div>
                  <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#c89b3c]">
                    {capital.shortName}
                  </div>
                  <div className="mt-1 font-serif-atlas text-[11px] italic text-slate-400 line-clamp-1">
                    &ldquo;{f.motto}&rdquo;
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Setup Form */}
        <form onSubmit={handleStart} className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: 2-6 Player Roster Builder */}
          <section className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#f4ede0]">
                  Commanders &amp; Factions ({players.length}/6)
                </h2>
                <p className="text-xs text-slate-400">
                  Configure 2 to 6 Human (Hotseat) or AI commanders across the Capital District.
                </p>
              </div>
              <button
                type="button"
                disabled={players.length >= 6}
                onClick={handleAddPlayer}
                className="flex items-center gap-1.5 rounded-lg border border-[#c89b3c]/50 bg-[#c89b3c]/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-[#c89b3c]/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Commander</span>
              </button>
            </div>

            <div className="space-y-3">
              {players.map((player, idx) => {
                const faction = FACTIONS[player.factionId];
                const capital = TERRITORIES[faction.capitalId];
                return (
                  <div
                    key={idx}
                    onMouseEnter={() => setFocusedFactionId(player.factionId)}
                    onMouseLeave={() => setFocusedFactionId((prev) => (prev === player.factionId ? null : prev))}
                    className="panel-brass rounded-xl p-4 shadow-md transition-colors"
                    style={{ borderLeftWidth: '4px', borderLeftColor: faction.color }}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      {/* Faction Crest + Commander Slot Badge */}
                      <div className="relative shrink-0">
                        <FactionCrest factionId={player.factionId} size={46} showFrame />
                        <span
                          className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#0b1120] font-display text-[10px] font-bold shadow"
                          style={{ backgroundColor: faction.color, color: faction.textOnBadge }}
                        >
                          {idx + 1}
                        </span>
                      </div>

                      {/* Name Input */}
                      <div className="min-w-[150px] flex-1">
                        <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                          Commander Name
                        </label>
                        <input
                          type="text"
                          value={player.name}
                          onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                          maxLength={28}
                          className="w-full rounded-md border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-sm font-medium text-white focus:border-[#c89b3c] focus:outline-none"
                        />
                      </div>

                      {/* Faction Selector */}
                      <div className="min-w-[200px] flex-1">
                        <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                          Faction (Capital: {capital.shortName})
                        </label>
                        <select
                          value={player.factionId}
                          onChange={(e) => handleFactionChange(idx, e.target.value as FactionId)}
                          className="w-full rounded-md border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-sm font-medium text-white focus:border-[#c89b3c] focus:outline-none cursor-pointer"
                        >
                          {FACTION_LIST.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Human / AI Toggle */}
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                          Control
                        </label>
                        <button
                          type="button"
                          onClick={() => updatePlayer(idx, { isAI: !player.isAI })}
                          className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            player.isAI
                              ? 'border-sky-600/60 bg-sky-950/60 text-sky-200 hover:bg-sky-900/60'
                              : 'border-emerald-600/60 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/60'
                          }`}
                        >
                          {player.isAI ? <Bot className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                          <span>{player.isAI ? 'AI' : 'Human'}</span>
                        </button>
                      </div>

                      {/* AI Difficulty */}
                      {player.isAI && (
                        <div>
                          <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                            Difficulty
                          </label>
                          <select
                            value={player.aiDifficulty}
                            onChange={(e) =>
                              updatePlayer(idx, { aiDifficulty: e.target.value as AIDifficulty })
                            }
                            className="rounded-md border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-[#c89b3c] focus:outline-none cursor-pointer"
                          >
                            <option value="easy">Easy</option>
                            <option value="normal">Normal</option>
                            <option value="hard">Hard</option>
                          </select>
                        </div>
                      )}

                      {/* Remove Player */}
                      <button
                        type="button"
                        disabled={players.length <= 2}
                        onClick={() => handleRemovePlayer(idx)}
                        title="Remove Commander"
                        className="mt-4 rounded-md p-1.5 text-slate-400 hover:bg-rose-950/60 hover:text-rose-300 disabled:opacity-25 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Faction Motto & Perks */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-xs">
                      <span className="font-serif-atlas italic text-slate-300">
                        &ldquo;{faction.motto}&rdquo;
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {faction.perks.map((perk, pIdx) => (
                          <span
                            key={pIdx}
                            className="rounded-md border border-[#c89b3c]/25 bg-slate-950/75 px-2.5 py-0.5 text-[11px] text-amber-100/90"
                          >
                            {perk}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right Column: Campaign Settings & Launch */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="panel-brass rounded-xl p-5 space-y-5 shadow-xl">
              <div className="flex items-center justify-between border-b border-[#c89b3c]/25 pb-3">
                <h2 className="font-display text-xl font-bold text-[#f4ede0]">Campaign Rules</h2>
                <Crown className="h-5 w-5 text-[#c89b3c]" />
              </div>

              {/* Start Mode */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#e2bc63]">
                  Opening Deployment
                </label>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => setStartMode('frontier')}
                    className={`rounded-lg border p-3 text-left transition-all cursor-pointer ${
                      startMode === 'frontier'
                        ? 'border-[#c89b3c] bg-gradient-to-br from-[#c89b3c]/20 to-amber-950/30 text-white shadow-inner'
                        : 'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">Frontier Expansion</span>
                      <span className="rounded bg-[#c89b3c]/20 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-amber-300 font-semibold">
                        Recommended
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Begin in your faction&apos;s historical capital + 2 nearby holdings while neutral militias guard
                      the frontier.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStartMode('classic')}
                    className={`rounded-lg border p-3 text-left transition-all cursor-pointer ${
                      startMode === 'classic'
                        ? 'border-[#c89b3c] bg-gradient-to-br from-[#c89b3c]/20 to-amber-950/30 text-white shadow-inner'
                        : 'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="text-sm font-bold">Classic Risk Draft</div>
                    <p className="mt-1 text-xs text-slate-400">
                      All 35 territories are dealt evenly across commanders from Turn 1 with no neutral zones.
                    </p>
                  </button>
                </div>
              </div>

              {/* Domination Threshold */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#e2bc63]">
                  Domination Threshold
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDominationPercent(70)}
                    className={`rounded-lg border px-3 py-2.5 text-center transition-all cursor-pointer ${
                      dominationPercent === 70
                        ? 'border-[#c89b3c] bg-[#c89b3c]/20 text-white'
                        : 'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="text-sm font-bold tabular-nums">70% Map</div>
                    <div className="text-[11px] text-slate-400">25 territories</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDominationPercent(100)}
                    className={`rounded-lg border px-3 py-2.5 text-center transition-all cursor-pointer ${
                      dominationPercent === 100
                        ? 'border-[#c89b3c] bg-[#c89b3c]/20 text-white'
                        : 'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="text-sm font-bold tabular-nums">100% Map</div>
                    <div className="text-[11px] text-slate-400">Total conquest</div>
                  </button>
                </div>
              </div>

              {/* Civ Victories Toggle */}
              <div className="rounded-lg border border-slate-700/80 bg-slate-950/60 p-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableCivVictories}
                    onChange={(e) => setEnableCivVictories(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[#c89b3c] rounded cursor-pointer"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                      <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                      <span>Enable Civic &amp; Innovation Victories</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Allows winning via 12 Civic Stars or completing the Era III Capital Region Renaissance tech.
                    </p>
                  </div>
                </label>
              </div>

              {/* Elevated Start Campaign CTA */}
              <div className="pt-1 space-y-2">
                <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 tabular-nums">
                  <span>{players.length} Commanders</span>
                  <span>•</span>
                  <span>{startMode === 'frontier' ? 'Frontier' : 'Classic Draft'}</span>
                  <span>•</span>
                  <span>{dominationPercent}% Domination</span>
                </div>
                <button
                  type="submit"
                  className="group relative flex w-full items-center justify-center gap-2.5 overflow-hidden rounded-xl border border-[#f5dc93]/60 bg-gradient-to-b from-[#e4ba57] via-[#c89b3c] to-[#a67921] px-5 py-3.5 font-display text-base font-extrabold tracking-wide text-slate-950 shadow-[0_6px_24px_rgba(200,155,60,0.32)] hover:from-[#f0ca6d] hover:to-[#b88727] hover:shadow-[0_8px_28px_rgba(200,155,60,0.45)] active:translate-y-px transition-all cursor-pointer"
                >
                  <Play className="h-5 w-5 fill-slate-950 transition-transform group-hover:scale-110" />
                  <span>Launch Campaign</span>
                </button>
              </div>
            </div>
          </aside>
        </form>
      </main>
    </div>
  );
}

export default SetupScreen;
