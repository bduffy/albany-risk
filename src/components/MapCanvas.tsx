import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Route, Shield, ZoomIn, ZoomOut } from 'lucide-react';
import { BUILDINGS } from '../data/buildings';
import { FACTIONS } from '../data/factions';
import {
  EAST_BOUNDARY_PATH,
  HIGHWAY_PATHS,
  HUDSON_RIVER_PATH,
  INTER_REGION_BORDERS,
  LAKE_SHAPES,
  MAP_VIEWBOX,
  MOHAWK_RIVER_PATH,
  Point2D,
  REGION_CENTROIDS,
  TERRAIN_DECOR_POINTS,
  TERRITORY_GEOMETRY,
  WEST_BOUNDARY_PATH,
  getHudsonXAtY,
} from '../data/mapGeometry';
import { REGION_LIST, REGIONS } from '../data/regions';
import { TERRITORIES, TERRITORY_LIST } from '../data/territories';
import { getMaxBuildingSlots } from '../engine/economy';
import { BuildingId, GameState, MapOverlayMode, TerrainType, TerritoryId } from '../types/game';
import { FactionCrest } from './FactionCrest';

export interface MapCanvasProps {
  state: GameState;
  selectedTerritoryId: TerritoryId | null;
  targetTerritoryId: TerritoryId | null;
  overlayMode: MapOverlayMode;
  validTargetIds: TerritoryId[];
  onSelectTerritory: (id: TerritoryId) => void;
}

const TERRAIN_META: Record<TerrainType, { label: string; color: string; opacity: number }> = {
  urban_hub: { label: 'Urban Hub', color: '#d97706', opacity: 0.56 },
  river_port: { label: 'River Port', color: '#0284c7', opacity: 0.46 },
  canal_corridor: { label: 'Canal Corridor', color: '#0d9488', opacity: 0.48 },
  farmland: { label: 'Farmland', color: '#65a30d', opacity: 0.4 },
  highland: { label: 'Highland (+1 Def)', color: '#78716c', opacity: 0.56 },
};

const MIN_ZOOM = 0.75;
const MAX_ZOOM = 3.5;

// Matches mapGeometry.ts linear margin bounds for authentic lat/lon neatline ticks
const LAT_TICKS: Array<{ lat: number; label: string }> = [
  { lat: 43.5, label: '43°30′N' },
  { lat: 43.0, label: '43°00′N' },
  { lat: 42.5, label: '42°30′N' },
];
const LON_TICKS: Array<{ lon: number; label: string }> = [
  { lon: -74.5, label: '74°30′W' },
  { lon: -74.0, label: '74°00′W' },
  { lon: -73.5, label: '73°30′W' },
];

function latToMarginY(lat: number): number {
  const usableH = MAP_VIEWBOX.height - 96;
  return 48 + ((43.72 - lat) / (43.72 - 42.02)) * usableH;
}

function lonToMarginX(lon: number): number {
  const usableW = MAP_VIEWBOX.width - 112;
  return 56 + ((lon - -74.78) / (-73.2 - -74.78)) * usableW;
}

/**
 * Renders bespoke miniature cartographic artwork for a Major Hub skyline or terrain motif.
 */
function renderTerrainMotif(
  territoryId: TerritoryId,
  terrain: TerrainType,
  isMajorHub: boolean,
  pt: Point2D,
  idx: number
) {
  const [x, y] = pt;

  if (isMajorHub && idx === 0) {
    switch (territoryId) {
      case 'albany':
        // Empire State Plaza Corning Tower + The Egg + Capitol dome
        return (
          <g transform={`translate(${x}, ${y}) scale(1.05)`} opacity={0.42}>
            <path
              d="M -16 7 L -16 -3 L -11 -7 L -6 -3 L -6 7 Z"
              fill="#4a3924"
              stroke="#2d2113"
              strokeWidth="0.6"
            />
            <rect x="-4" y="-13" width="5" height="20" fill="#3a2c1b" stroke="#23190e" strokeWidth="0.6" />
            <line x1="-1.5" y1="-13" x2="-1.5" y2="-17" stroke="#3a2c1b" strokeWidth="0.9" />
            <ellipse cx="6.5" cy="2" rx="4.5" ry="3.2" fill="#5c472d" stroke="#2d2113" strokeWidth="0.6" />
            <rect x="11.5" y="-5" width="4" height="12" fill="#4a3924" />
            <line x1="-18" y1="7" x2="18" y2="7" stroke="#3a2c1b" strokeWidth="0.9" />
          </g>
        );
      case 'troy':
        // Collar City industrial brick mills, sawtooth roof & smokestacks
        return (
          <g transform={`translate(${x}, ${y})`} opacity={0.42}>
            <rect x="-15" y="-1" width="10" height="8" fill="#4a3724" />
            <polygon points="-15,-1 -10,-5 -5,-1" fill="#3b2b1b" />
            <rect x="-5" y="-4" width="11" height="11" fill="#3e2d1c" />
            <polygon points="-5,-4 -1.5,-7 2,-4 5.5,-7 6,-4" fill="#2c1f13" />
            <rect x="8" y="-12" width="2.6" height="19" fill="#3b2b1b" />
            <rect x="12" y="-9" width="2.2" height="16" fill="#4a3724" />
            <path d="M 9.5 -14 Q 12 -17 15 -16" fill="none" stroke="#5c4932" strokeWidth="0.9" />
            <line x1="-17" y1="7" x2="17" y2="7" stroke="#3a2c1b" strokeWidth="0.9" />
          </g>
        );
      case 'schenectady':
        // Electric Valley: Nott Memorial rotunda dome + GE powerhouse silhouette
        return (
          <g transform={`translate(${x}, ${y})`} opacity={0.42}>
            <path d="M -14 7 L -14 0 L -7 0 L -7 7 Z" fill="#4a3924" />
            <path d="M -5 7 L -5 -1 Q 1 -11 7 -1 L 7 7 Z" fill="#3a2c1b" stroke="#241a0f" strokeWidth="0.6" />
            <line x1="1" y1="-7" x2="1" y2="-11.5" stroke="#3a2c1b" strokeWidth="0.9" />
            <rect x="8" y="-3" width="7" height="10" fill="#4a3924" />
            <path d="M 10.5 -5 L 12.5 -8 L 11.5 -8 L 13 -11" fill="none" stroke="#3a2c1b" strokeWidth="0.9" />
            <line x1="-16" y1="7" x2="17" y2="7" stroke="#3a2c1b" strokeWidth="0.9" />
          </g>
        );
      case 'saratoga_springs':
        // Grand Victorian spa veranda, cupola & racetrack spire
        return (
          <g transform={`translate(${x}, ${y})`} opacity={0.42}>
            <rect x="-14" y="-1" width="18" height="8" fill="#4a3924" />
            <polygon points="-15,-1 -5,-6 5,-1" fill="#3a2c1b" />
            <rect x="-7" y="-10" width="4" height="5" fill="#3a2c1b" />
            <polygon points="-8,-10 -5,-14 -2,-10" fill="#2c1f13" />
            <path d="M 8 7 L 8 -2 L 13 -5 L 16 -2 L 16 7 Z" fill="#524029" />
            <line x1="-16" y1="7" x2="18" y2="7" stroke="#3a2c1b" strokeWidth="0.9" />
          </g>
        );
      case 'glens_falls':
        // Paper mill roof, Adirondack pines & Hudson falls cascade
        return (
          <g transform={`translate(${x}, ${y})`} opacity={0.42}>
            <polygon points="-13,6 -9,-6 -5,6" fill="#3c4c2f" />
            <rect x="-4" y="-2" width="11" height="8" fill="#4a3924" />
            <polygon points="-4,-2 0,-6 3,-2 7,-6 7,-2" fill="#332617" />
            <path d="M 9 -1 Q 13 -1 13 4 M 11 -1 Q 15 -1 15 5" fill="none" stroke="#385b73" strokeWidth="1.2" />
            <line x1="-16" y1="6.5" x2="17" y2="6.5" stroke="#3a2c1b" strokeWidth="0.8" />
          </g>
        );
      case 'hudson':
        // Federal waterfront townhouses, courthouse cupola & river sloop sail
        return (
          <g transform={`translate(${x}, ${y})`} opacity={0.42}>
            <rect x="-15" y="-2" width="6" height="9" fill="#4a3924" />
            <rect x="-8" y="-5" width="7" height="12" fill="#3d2e1c" />
            <polygon points="-8,-5 -4.5,-10 -1,-5" fill="#2e2114" />
            <rect x="0" y="-1" width="6" height="8" fill="#4a3924" />
            <polygon points="9,5 12,-6 15,5" fill="#574631" />
            <line x1="-17" y1="7" x2="17" y2="7" stroke="#3a2c1b" strokeWidth="0.9" />
          </g>
        );
      default:
        break;
    }
  }

  switch (terrain) {
    case 'highland': {
      // Shaded antique hachured mountain peaks
      const s = idx % 2 === 0 ? 1 : 0.82;
      return (
        <g transform={`translate(${x}, ${y}) scale(${s})`} opacity={0.44}>
          <polygon points="-14,6 -5,-8 4,6" fill="#d8cbb5" stroke="#473827" strokeWidth="0.9" strokeLinejoin="round" />
          <polygon points="-5,-8 4,6 -2,6" fill="#685844" />
          <polygon points="-2,6 6,-10 15,6" fill="#e2d6c1" stroke="#473827" strokeWidth="0.9" strokeLinejoin="round" />
          <polygon points="6,-10 15,6 8,6" fill="#5c4d3b" />
          <path d="M 8 -4 L 11 2 M 10 -1 L 13 4" stroke="#3c3023" strokeWidth="0.6" />
        </g>
      );
    }
    case 'farmland': {
      // Alternate pastoral tree clusters and rolling agricultural contours
      if (idx % 2 === 0) {
        return (
          <g transform={`translate(${x}, ${y})`} opacity={0.4}>
            <line x1="-5" y1="1" x2="-5" y2="6" stroke="#4a3723" strokeWidth="1.2" />
            <line x1="4" y1="0" x2="4" y2="6" stroke="#4a3723" strokeWidth="1.2" />
            <circle cx="-5" cy="-2" r="4.5" fill="#556b38" stroke="#364622" strokeWidth="0.7" />
            <circle cx="4" cy="-3" r="5" fill="#4b6131" stroke="#303e1d" strokeWidth="0.7" />
            <circle cx="0" cy="-1" r="3.6" fill="#637b42" stroke="#364622" strokeWidth="0.6" />
          </g>
        );
      }
      return (
        <g transform={`translate(${x}, ${y})`} opacity={0.36}>
          <path d="M -12 3 Q -4 -3 4 2 T 13 -1" fill="none" stroke="#546336" strokeWidth="1" />
          <path d="M -10 6 Q -2 1 6 5 T 12 3" fill="none" stroke="#667342" strokeWidth="0.9" />
          <path d="M -11 -1 Q -3 -6 5 -1" fill="none" stroke="#667342" strokeWidth="0.8" />
        </g>
      );
    }
    case 'canal_corridor': {
      // Canal lock chevrons & parallel towpath rails
      return (
        <g transform={`translate(${x}, ${y})`} opacity={0.42}>
          <line x1="-12" y1="-4.5" x2="12" y2="-4.5" stroke="#3a4c4b" strokeWidth="1" />
          <line x1="-12" y1="4.5" x2="12" y2="4.5" stroke="#3a4c4b" strokeWidth="1" />
          <polyline points="-7,-4 -2,0 -7,4" fill="none" stroke="#1f4959" strokeWidth="1.3" strokeLinejoin="round" />
          <polyline points="0,-4 5,0 0,4" fill="none" stroke="#1f4959" strokeWidth="1.3" strokeLinejoin="round" />
          <line x1="7" y1="-2" x2="11" y2="-2" stroke="#2e6778" strokeWidth="0.9" />
          <line x1="8" y1="2" x2="12" y2="2" stroke="#2e6778" strokeWidth="0.9" />
        </g>
      );
    }
    case 'river_port': {
      // Anchor & harbor wavelets
      return (
        <g transform={`translate(${x}, ${y})`} opacity={0.44}>
          <circle cx="0" cy="-6" r="1.8" fill="none" stroke="#2c4454" strokeWidth="1.1" />
          <line x1="0" y1="-4.2" x2="0" y2="4.5" stroke="#2c4454" strokeWidth="1.2" />
          <line x1="-4" y1="-2" x2="4" y2="-2" stroke="#2c4454" strokeWidth="1" />
          <path d="M -5.5 2 Q 0 6.5 5.5 2" fill="none" stroke="#2c4454" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M -9 7.5 Q -4.5 5.5 0 7.5 T 9 7.5" fill="none" stroke="#33627f" strokeWidth="0.9" />
        </g>
      );
    }
    case 'urban_hub': {
      // Secondary urban rooflets at decor points 1+
      return (
        <g transform={`translate(${x}, ${y})`} opacity={0.34}>
          <rect x="-7" y="-2" width="6" height="6" fill="#4a3924" />
          <polygon points="-7,-2 -4,-5 -1,-2" fill="#3a2c1b" />
          <rect x="1" y="-4" width="6" height="8" fill="#3e2e1c" />
        </g>
      );
    }
  }
}

/**
 * Miniature recognizable SVG architectural icon for a territory building slot.
 */
function BuildingSlotIcon({ buildingId, x }: { buildingId?: BuildingId; x: number }) {
  if (!buildingId) {
    // Empty recessed stone socket
    return (
      <g transform={`translate(${x}, 0)`}>
        <rect
          x="-4.2"
          y="-4.2"
          width="8.4"
          height="8.4"
          rx="1.6"
          fill="#1e293b"
          fillOpacity="0.45"
          stroke="#cbd5e1"
          strokeWidth="0.8"
          strokeOpacity="0.65"
        />
        <rect x="-2" y="-2" width="4" height="4" rx="0.6" fill="#0f172a" fillOpacity="0.35" />
      </g>
    );
  }

  const def = BUILDINGS[buildingId];
  const isWonder = def.isWonder;

  return (
    <g transform={`translate(${x}, 0)`}>
      {/* Golden Wonder starburst halo */}
      {isWonder && (
        <g>
          <path
            d="M 0 -8.5 L 1.8 -3.2 L 7.2 -5.2 L 3.4 -0.6 L 8.5 1.8 L 3 3 L 4.5 8 L 0 4.2 L -4.5 8 L -3 3 L -8.5 1.8 L -3.4 -0.6 L -7.2 -5.2 L -1.8 -3.2 Z"
            fill="#fbbf24"
            fillOpacity="0.45"
          />
          <circle cx="0" cy="0" r="6" fill="#78350f" stroke="#fde68a" strokeWidth="1" />
        </g>
      )}

      {!isWonder && (
        <rect
          x="-5.2"
          y="-5.2"
          width="10.4"
          height="10.4"
          rx="2.2"
          fill="#0f172a"
          stroke="#c89b3c"
          strokeWidth="0.9"
        />
      )}

      {/* Specific miniature silhouette */}
      {(buildingId === 'palisade' || buildingId === 'bastion' || buildingId === 'wonder_fort_orange') && (
        // Crenellated parapet fort
        <path
          d="M -3.4 3.4 L -3.4 -2.2 L -1.8 -2.2 L -1.8 -0.8 L -0.6 -0.8 L -0.6 -2.6 L 0.6 -2.6 L 0.6 -0.8 L 1.8 -0.8 L 1.8 -2.2 L 3.4 -2.2 L 3.4 3.4 Z"
          fill={isWonder ? '#fef3c7' : buildingId === 'bastion' ? '#fbbf24' : '#e2e8f0'}
        />
      )}

      {(buildingId === 'trading_post' || buildingId === 'canal_warehouse' || buildingId === 'wonder_erie_locks') && (
        // Gable roof / trade house
        <g>
          <polygon
            points="-3.6,0 0,-3.4 3.6,0"
            fill={isWonder ? '#fef3c7' : buildingId === 'canal_warehouse' ? '#5eead4' : '#fbbf24'}
          />
          <rect
            x="-2.6"
            y="0"
            width="5.2"
            height="3.4"
            fill={isWonder ? '#fde68a' : '#f8fafc'}
          />
        </g>
      )}

      {(buildingId === 'barracks' || buildingId === 'armory_foundry' || buildingId === 'tech_campus' || buildingId === 'wonder_fab8') && (
        // Gear / anvil / precision emblem
        <g>
          <circle
            cx="0"
            cy="0"
            r="2.4"
            fill="none"
            stroke={
              isWonder
                ? '#fef08a'
                : buildingId === 'tech_campus'
                  ? '#38bdf8'
                  : buildingId === 'armory_foundry'
                    ? '#fb923c'
                    : '#e2e8f0'
            }
            strokeWidth="1.4"
            strokeDasharray="1.8 1.2"
          />
          <circle cx="0" cy="0" r="1" fill="#f8fafc" />
        </g>
      )}

      {(buildingId === 'civic_landmark' || buildingId === 'wonder_empire_plaza') && (
        // Civic obelisk / monument spire
        <path
          d="M -2.6 3.5 L 2.6 3.5 L 1.5 2.1 L 1 -2.2 L 0 -3.8 L -1 -2.2 L -1.5 2.1 Z"
          fill={isWonder ? '#fef3c7' : '#f1f5f9'}
        />
      )}
    </g>
  );
}

export function MapCanvas({
  state,
  selectedTerritoryId,
  targetTerritoryId,
  overlayMode,
  validTargetIds,
  onSelectTerritory,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<TerritoryId | null>(null);
  const [showHighways, setShowHighways] = useState(true);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
    moved: false,
  });

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const adjustZoom = (factor: number) => {
    setZoom((prev) => {
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((prev * factor).toFixed(3))));
      if (next === 1) {
        setPan({ x: 0, y: 0 });
      }
      return next;
    });
  };

  // Non-passive wheel listener so scrolling over the map zooms smoothly without scrolling the page
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cursorX = e.clientX - rect.left - rect.width / 2;
      const cursorY = e.clientY - rect.top - rect.height / 2;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;

      setZoom((prevZoom) => {
        const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, prevZoom * factor));
        const scaleRatio = nextZoom / prevZoom;
        setPan((prevPan) => ({
          x: cursorX - (cursorX - prevPan.x) * scaleRatio,
          y: cursorY - (cursorY - prevPan.y) * scaleRatio,
        }));
        return nextZoom;
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (!dragRef.current.moved && Math.hypot(dx, dy) > 5) {
      dragRef.current.moved = true;
    }
    if (dragRef.current.moved) {
      setPan({
        x: dragRef.current.origPanX + dx,
        y: dragRef.current.origPanY + dy,
      });
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    dragRef.current.pointerId = null;
  };

  const handleTerritoryClick = (id: TerritoryId) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    onSelectTerritory(id);
  };

  // Precompute deduplicated river-crossing bridge markers with crossing orientation angle
  const bridges = useMemo(() => {
    const list: Array<{
      key: string;
      x: number;
      y: number;
      angleDeg: number;
      from: TerritoryId;
      to: TerritoryId;
    }> = [];
    for (const t of TERRITORY_LIST) {
      for (const otherId of t.riverCrossings) {
        if (t.id >= otherId) continue;
        const other = TERRITORIES[otherId];
        const c1 = TERRITORY_GEOMETRY[t.id].centroid;
        const c2 = TERRITORY_GEOMETRY[otherId].centroid;
        const midY = (c1[1] + c2[1]) / 2;
        const x = t.hudsonSide !== other.hudsonSide ? getHudsonXAtY(midY) : (c1[0] + c2[0]) / 2;
        const angleDeg = (Math.atan2(c2[1] - c1[1], c2[0] - c1[0]) * 180) / Math.PI;
        list.push({
          key: `${t.id}-${otherId}`,
          x,
          y: midY,
          angleDeg,
          from: t.id,
          to: otherId,
        });
      }
    }
    return list;
  }, []);

  const validTargetSet = useMemo(() => new Set(validTargetIds), [validTargetIds]);

  const playerMap = useMemo(() => {
    return new Map(state.players.map((p) => [p.id, p]));
  }, [state.players]);

  const capitalOwnerMap = useMemo(() => {
    const map = new Map<TerritoryId, string>();
    for (const p of state.players) {
      if (!p.eliminated) {
        map.set(p.capitalId, p.id);
      }
    }
    return map;
  }, [state.players]);

  const getTerritoryFill = (id: TerritoryId): { fill: string; fillOpacity: number } => {
    const def = TERRITORIES[id];
    const tState = state.territories[id];
    const owner = tState.ownerId ? playerMap.get(tState.ownerId) : undefined;

    switch (overlayMode) {
      case 'political': {
        if (!owner) return { fill: '#ddd1bc', fillOpacity: 0.9 };
        return { fill: FACTIONS[owner.factionId].lightFill, fillOpacity: 0.84 };
      }
      case 'regions': {
        return { fill: REGIONS[def.regionId].color, fillOpacity: 0.52 };
      }
      case 'terrain': {
        const meta = TERRAIN_META[def.terrain];
        return { fill: meta.color, fillOpacity: meta.opacity };
      }
      case 'corridors': {
        if (def.isMajorHub) return { fill: '#f59e0b', fillOpacity: 0.58 };
        if (def.terrain === 'canal_corridor' || def.terrain === 'river_port') {
          return { fill: '#14b8a6', fillOpacity: 0.45 };
        }
        return { fill: '#e5dac5', fillOpacity: 0.88 };
      }
    }
  };

  const buildArrowPath = (fromId: TerritoryId, toId: TerritoryId): string => {
    const [x1, y1] = TERRITORY_GEOMETRY[fromId].centroid;
    const [x2, y2] = TERRITORY_GEOMETRY[toId].centroid;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const offset = Math.min(34, len * 0.22);
    const cx = mx - (dy / len) * offset;
    const cy = my + (dx / len) * offset;
    return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
  };

  const activeArrow = useMemo(() => {
    if (state.pendingAdvance) {
      return {
        fromId: state.pendingAdvance.fromId,
        toId: state.pendingAdvance.toId,
        color: '#f59e0b',
        marker: 'url(#arrow-gold)',
      };
    }
    if (selectedTerritoryId && targetTerritoryId) {
      const isFortify = state.phase === 'fortify';
      return {
        fromId: selectedTerritoryId,
        toId: targetTerritoryId,
        color: isFortify ? '#0284c7' : '#dc2626',
        marker: isFortify ? 'url(#arrow-blue)' : 'url(#arrow-red)',
      };
    }
    return null;
  }, [state.pendingAdvance, selectedTerritoryId, targetTerritoryId, state.phase]);

  const hoveredTerritory = hoveredId ? TERRITORIES[hoveredId] : null;
  const hoveredState = hoveredId ? state.territories[hoveredId] : null;
  const hoveredOwner = hoveredState?.ownerId ? playerMap.get(hoveredState.ownerId) : null;

  // Prepare lastEffect VFX visual details
  const lastEffect = state.lastEffect;
  const lastEffectPos = lastEffect ? TERRITORY_GEOMETRY[lastEffect.toId].centroid : null;
  const lastEffectLabel = lastEffect
    ? lastEffect.summary.length > 34
      ? `${lastEffect.summary.slice(0, 32)}…`
      : lastEffect.summary
    : '';

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className="relative h-full w-full overflow-hidden select-none bg-[#e8dcc4] cursor-grab active:cursor-grabbing"
    >
      {/* Transformed SVG Viewport */}
      <div
        className="h-full w-full flex items-center justify-center origin-center transition-transform duration-75 ease-out"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        <svg
          viewBox={`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`}
          className="h-full w-full max-h-full max-w-full drop-shadow-2xl"
          role="img"
          aria-label="Capital Region Strategic Map"
        >
          <defs>
            {/* Parchment radial gradient */}
            <radialGradient id="parchment-grad" cx="50%" cy="48%" r="68%">
              <stop offset="0%" stopColor="#faf4e8" />
              <stop offset="62%" stopColor="#f1e6d2" />
              <stop offset="100%" stopColor="#d9c6a3" />
            </radialGradient>

            {/* Subtle top-left-to-bottom-right cartographic sheen across territories */}
            <linearGradient id="territory-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
              <stop offset="55%" stopColor="#fff7e6" stopOpacity="0" />
              <stop offset="100%" stopColor="#3b2610" stopOpacity="0.1" />
            </linearGradient>

            {/* River & Lake Water Gradients */}
            <linearGradient id="hudson-water" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3c7da6" />
              <stop offset="50%" stopColor="#559bc5" />
              <stop offset="100%" stopColor="#326c92" />
            </linearGradient>
            <linearGradient id="mohawk-water" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3a7ca5" />
              <stop offset="60%" stopColor="#589ec7" />
              <stop offset="100%" stopColor="#4387b0" />
            </linearGradient>
            <radialGradient id="lake-water" cx="42%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#82bee0" />
              <stop offset="70%" stopColor="#5396bf" />
              <stop offset="100%" stopColor="#356e94" />
            </radialGradient>

            {/* Enamel Medallion Specular Highlight */}
            <radialGradient id="enamel-specular" cx="32%" cy="26%" r="65%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.46" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
            </radialGradient>

            {/* Procedural vellum paper grain using feTurbulence */}
            <filter id="paper-grain" x="0%" y="0%" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.72"
                numOctaves="3"
                seed="11"
                stitchTiles="stitch"
                result="noise"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.36  0 0 0 0 0.26  0 0 0 0 0.14  0 0 0 0.10 0"
                in="noise"
              />
            </filter>

            {/* Drop shadow under outer 11-county landmass silhouette */}
            <filter id="landmass-shadow" x="-8%" y="-8%" width="116%" height="116%">
              <feDropShadow dx="2" dy="4" stdDeviation="6" floodColor="#3b2814" floodOpacity="0.34" />
            </filter>

            {/* Drop shadow for medallions & plaques */}
            <filter id="medallion-shadow" x="-35%" y="-35%" width="170%" height="170%">
              <feDropShadow dx="0" dy="1.8" stdDeviation="1.6" floodColor="#0f172a" floodOpacity="0.48" />
            </filter>

            {/* Subtle brass glow for highlighted bridges */}
            <filter id="bridge-glow" x="-60%" y="-60%" width="220%" height="220%">
              <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#fbbf24" floodOpacity="0.9" />
            </filter>

            {/* Subtle cartographic grid lines */}
            <pattern id="parchment-grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                stroke="#8b7355"
                strokeWidth="0.4"
                strokeOpacity="0.14"
              />
            </pattern>

            {/* Highland contour subtle hatch */}
            <pattern id="highland-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <line x1="0" y1="0" x2="0" y2="10" stroke="#44403c" strokeWidth="0.95" strokeOpacity="0.13" />
            </pattern>

            {/* Clip paths for each of the 35 territory polygons */}
            {TERRITORY_LIST.map((t) => (
              <clipPath key={`clip-${t.id}`} id={`territory-clip-${t.id}`}>
                <path d={TERRITORY_GEOMETRY[t.id].pathD} />
              </clipPath>
            ))}

            {/* Clip paths for the 3 lakes */}
            {LAKE_SHAPES.map((lake, idx) => (
              <clipPath key={`lake-clip-${lake.name}`} id={`lake-clip-${idx}`}>
                <path d={lake.pathD} />
              </clipPath>
            ))}

            {/* Arrow markers */}
            <marker id="arrow-red" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.2 L 8.8 5 L 0 8.8 L 1.6 5 z" fill="#dc2626" stroke="#450a0a" strokeWidth="0.6" />
            </marker>
            <marker id="arrow-blue" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.2 L 8.8 5 L 0 8.8 L 1.6 5 z" fill="#0284c7" stroke="#082f49" strokeWidth="0.6" />
            </marker>
            <marker id="arrow-gold" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.2 L 8.8 5 L 0 8.8 L 1.6 5 z" fill="#f59e0b" stroke="#451a03" strokeWidth="0.6" />
            </marker>
            <marker id="arrow-ghost" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#475569" fillOpacity="0.72" />
            </marker>
          </defs>

          {/* Parchment Base + Procedural Grain + Subtle Grid */}
          <rect x="0" y="0" width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill="url(#parchment-grad)" />
          <rect
            x="0"
            y="0"
            width={MAP_VIEWBOX.width}
            height={MAP_VIEWBOX.height}
            filter="url(#paper-grain)"
            pointerEvents="none"
          />
          <rect x="0" y="0" width={MAP_VIEWBOX.width} height={MAP_VIEWBOX.height} fill="url(#parchment-grid)" />

          {/* Cartographic Double Neatline Frame */}
          <g className="pointer-events-none">
            <rect
              x="14"
              y="14"
              width={MAP_VIEWBOX.width - 28}
              height={MAP_VIEWBOX.height - 28}
              fill="none"
              stroke="#5c4930"
              strokeWidth="2.2"
              strokeOpacity="0.68"
            />
            <rect
              x="24"
              y="24"
              width={MAP_VIEWBOX.width - 48}
              height={MAP_VIEWBOX.height - 48}
              fill="none"
              stroke="#9a7b4f"
              strokeWidth="1"
              strokeOpacity="0.65"
            />

            {/* Alternating Latitude / Longitude Zebra Bars & Margin Ticks */}
            {LAT_TICKS.map((tick) => {
              const y = latToMarginY(tick.lat);
              return (
                <g key={tick.label}>
                  <line x1="14" y1={y} x2="24" y2={y} stroke="#4a3723" strokeWidth="1.3" />
                  <line x1={MAP_VIEWBOX.width - 24} y1={y} x2={MAP_VIEWBOX.width - 14} y2={y} stroke="#4a3723" strokeWidth="1.3" />
                  <text
                    x="29"
                    y={y - 3}
                    fill="#5c4930"
                    fillOpacity="0.72"
                    fontSize="7.5"
                    className="font-serif-atlas"
                    fontStyle="italic"
                  >
                    {tick.label}
                  </text>
                  <text
                    x={MAP_VIEWBOX.width - 29}
                    y={y - 3}
                    textAnchor="end"
                    fill="#5c4930"
                    fillOpacity="0.72"
                    fontSize="7.5"
                    className="font-serif-atlas"
                    fontStyle="italic"
                  >
                    {tick.label}
                  </text>
                </g>
              );
            })}
            {LON_TICKS.map((tick) => {
              const x = lonToMarginX(tick.lon);
              return (
                <g key={tick.label}>
                  <line x1={x} y1="14" x2={x} y2="24" stroke="#4a3723" strokeWidth="1.3" />
                  <line x1={x} y1={MAP_VIEWBOX.height - 24} x2={x} y2={MAP_VIEWBOX.height - 14} stroke="#4a3723" strokeWidth="1.3" />
                  <text
                    x={x + 4}
                    y="34"
                    fill="#5c4930"
                    fillOpacity="0.72"
                    fontSize="7.5"
                    className="font-serif-atlas"
                    fontStyle="italic"
                  >
                    {tick.label}
                  </text>
                  <text
                    x={x + 4}
                    y={MAP_VIEWBOX.height - 28}
                    fill="#5c4930"
                    fillOpacity="0.72"
                    fontSize="7.5"
                    className="font-serif-atlas"
                    fontStyle="italic"
                  >
                    {tick.label}
                  </text>
                </g>
              );
            })}

            {/* Ornate Brass Corner Filigree (4 symmetrical corners) */}
            {(
              [
                [24, 24, 1, 1],
                [MAP_VIEWBOX.width - 24, 24, -1, 1],
                [24, MAP_VIEWBOX.height - 24, 1, -1],
                [MAP_VIEWBOX.width - 24, MAP_VIEWBOX.height - 24, -1, -1],
              ] as Array<[number, number, number, number]>
            ).map(([cx, cy, sx, sy], idx) => (
              <g key={idx} transform={`translate(${cx}, ${cy}) scale(${sx}, ${sy})`}>
                <path
                  d="M 0 28 L 0 0 L 28 0"
                  fill="none"
                  stroke="#c89b3c"
                  strokeWidth="2.4"
                />
                <path
                  d="M 5 22 L 5 5 L 22 5"
                  fill="none"
                  stroke="#6b4f26"
                  strokeWidth="1"
                />
                <path
                  d="M 5 18 Q 12 18 14 14 Q 18 12 18 5"
                  fill="none"
                  stroke="#c89b3c"
                  strokeWidth="1.2"
                />
                <polygon points="8,8 12,10 10,12" fill="#c89b3c" />
                <circle cx="5" cy="5" r="2" fill="#c89b3c" stroke="#4a3723" strokeWidth="0.7" />
              </g>
            ))}
          </g>

          {/* Neighboring Region Cartographic Labels */}
          <g className="pointer-events-none select-none" fill="#6b573c" opacity="0.74">
            <text
              x="145"
              y="108"
              textAnchor="middle"
              className="font-display"
              fontSize="16"
              fontWeight="700"
              letterSpacing="3.5"
            >
              ADIRONDACKS
            </text>
            <text
              x="145"
              y="126"
              textAnchor="middle"
              fontSize="10.5"
              fontStyle="italic"
              letterSpacing="1.4"
              className="font-serif-atlas"
            >
              High Peaks Wilderness
            </text>

            <text
              x="948"
              y="330"
              textAnchor="middle"
              transform="rotate(-90 948 330)"
              className="font-display"
              fontSize="16"
              fontWeight="700"
              letterSpacing="5"
            >
              VERMONT
            </text>

            <text
              x="948"
              y="775"
              textAnchor="middle"
              transform="rotate(-90 948 775)"
              className="font-display"
              fontSize="15"
              fontWeight="700"
              letterSpacing="4"
            >
              MASSACHUSETTS
            </text>

            <text
              x="140"
              y="996"
              textAnchor="middle"
              className="font-display"
              fontSize="15"
              fontWeight="700"
              letterSpacing="3.2"
            >
              CATSKILL PARK
            </text>
            <text
              x="140"
              y="1013"
              textAnchor="middle"
              fontSize="10.5"
              fontStyle="italic"
              letterSpacing="1.1"
              className="font-serif-atlas"
            >
              Southern Escarpment
            </text>
          </g>

          {/* Top Cartographic Title Cartouche */}
          <g className="pointer-events-none" transform="translate(500, 42)" filter="url(#medallion-shadow)">
            <rect
              x="-178"
              y="-18"
              width="356"
              height="30"
              rx="4"
              fill="#f7efe0"
              fillOpacity="0.95"
              stroke="#b08843"
              strokeWidth="1.4"
            />
            <rect
              x="-173"
              y="-14"
              width="346"
              height="22"
              rx="2.5"
              fill="none"
              stroke="#785e3a"
              strokeWidth="0.6"
              strokeOpacity="0.65"
            />
            <text
              x="0"
              y="1.5"
              textAnchor="middle"
              fill="#3e2f1d"
              className="font-display"
              fontSize="12.5"
              fontWeight="700"
              letterSpacing="2.4"
            >
              CAPITAL REGION • 11 COUNTIES
            </text>
          </g>

          {/* Landmass Elevation Drop Shadow Silhouette */}
          <g filter="url(#landmass-shadow)" className="pointer-events-none">
            <path
              d={WEST_BOUNDARY_PATH}
              fill="#d8c6a2"
              stroke="#5c4930"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d={EAST_BOUNDARY_PATH}
              fill="#d8c6a2"
              stroke="#5c4930"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>

          {/* 35 Territory Polygons with Watercolor Inner Glow & Clipped Terrain Art */}
          <g>
            {TERRITORY_LIST.map((t) => {
              const geom = TERRITORY_GEOMETRY[t.id];
              const tState = state.territories[t.id];
              const owner = tState.ownerId ? playerMap.get(tState.ownerId) : undefined;
              const ownerColor = owner ? FACTIONS[owner.factionId].color : '#8b7355';
              const { fill, fillOpacity } = getTerritoryFill(t.id);
              const isSelected = selectedTerritoryId === t.id;
              const isTarget = targetTerritoryId === t.id;
              const isValidTarget = validTargetSet.has(t.id);
              const isHovered = hoveredId === t.id;
              const decorPoints = TERRAIN_DECOR_POINTS[t.id] ?? [];

              return (
                <g
                  key={t.id}
                  onClick={() => handleTerritoryClick(t.id)}
                  onPointerEnter={() => setHoveredId(t.id)}
                  onPointerLeave={() => setHoveredId((prev) => (prev === t.id ? null : prev))}
                  className="cursor-pointer"
                >
                  {/* Base Fill */}
                  <path
                    d={geom.pathD}
                    fill={fill}
                    fillOpacity={isHovered ? Math.min(1, fillOpacity + 0.1) : fillOpacity}
                  />

                  {/* Subtle Radial/Linear Depth & Clipped Watercolor Inner Glow + Terrain Illustrations */}
                  <g clipPath={`url(#territory-clip-${t.id})`} pointerEvents="none">
                    <path d={geom.pathD} fill="url(#territory-sheen)" />

                    {/* Watercolor inner edge wash */}
                    <path
                      d={geom.pathD}
                      fill="none"
                      stroke={owner ? ownerColor : '#7a6345'}
                      strokeWidth={owner ? 13 : 9}
                      strokeOpacity={owner ? (overlayMode === 'political' ? 0.24 : 0.14) : 0.12}
                      strokeLinejoin="round"
                    />
                    <path
                      d={geom.pathD}
                      fill="none"
                      stroke="#fff9ec"
                      strokeWidth="3"
                      strokeOpacity="0.28"
                      strokeLinejoin="round"
                    />

                    {/* Highland contour hatch */}
                    {t.terrain === 'highland' && (
                      <path d={geom.pathD} fill="url(#highland-hatch)" />
                    )}

                    {/* Miniature cartographic terrain illustrations */}
                    {decorPoints.map((pt, idx) => (
                      <React.Fragment key={`${t.id}-decor-${idx}`}>
                        {renderTerrainMotif(t.id, t.terrain, t.isMajorHub, pt, idx)}
                      </React.Fragment>
                    ))}
                  </g>

                  {/* Crisp Territory Border */}
                  <path
                    d={geom.pathD}
                    fill="none"
                    stroke={
                      isSelected
                        ? '#c89b3c'
                        : isTarget
                          ? state.phase === 'fortify'
                            ? '#0284c7'
                            : '#dc2626'
                          : isHovered
                            ? '#1e293b'
                            : '#4a3b29'
                    }
                    strokeWidth={isSelected || isTarget ? 3.2 : isHovered ? 2.1 : 1.15}
                    strokeLinejoin="round"
                  />

                  {/* Valid Target Pulsing Highlight */}
                  {isValidTarget && (
                    <path
                      d={geom.pathD}
                      fill={state.phase === 'fortify' ? '#0ea5e9' : '#ef4444'}
                      fillOpacity={0.14}
                      stroke={state.phase === 'fortify' ? '#0284c7' : '#dc2626'}
                      strokeWidth={2.5}
                      strokeDasharray="7 4"
                      className="animate-target-pulse pointer-events-none"
                    />
                  )}
                </g>
              );
            })}
          </g>

          {/* Crisp Double-Ruled Inter-Region Borders */}
          <g className="pointer-events-none">
            {INTER_REGION_BORDERS.map((borderD, idx) => (
              <g key={`rb-${idx}`}>
                <path
                  d={borderD}
                  fill="none"
                  stroke="#3b2814"
                  strokeWidth="3.6"
                  strokeOpacity="0.42"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={borderD}
                  fill="none"
                  stroke="#f8f0dc"
                  strokeWidth="1.2"
                  strokeDasharray="6 3.5"
                  strokeOpacity="0.88"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}
          </g>

          {/* Italic Serif Region Watermarks */}
          <g className="pointer-events-none select-none">
            {REGION_LIST.map((r) => {
              const pt = REGION_CENTROIDS[r.id];
              if (!pt) return null;
              return (
                <text
                  key={`watermark-${r.id}`}
                  x={pt[0]}
                  y={pt[1]}
                  textAnchor="middle"
                  className="font-serif-atlas"
                  fontStyle="italic"
                  fontWeight="600"
                  fontSize="13.5"
                  letterSpacing="2.2"
                  fill="#3b2814"
                  fillOpacity="0.3"
                  paintOrder="stroke"
                  stroke="#f7efe0"
                  strokeWidth="2.4"
                  strokeOpacity="0.36"
                >
                  {r.name.toUpperCase()}
                </text>
              );
            })}
          </g>

          {/* Lakes with Bathymetric Depth Contours & Wavelets */}
          <g className="pointer-events-none">
            {LAKE_SHAPES.map((lake, idx) => (
              <g key={lake.name}>
                {/* Shoreline shadow */}
                <path
                  d={lake.pathD}
                  fill="none"
                  stroke="#204a68"
                  strokeWidth="3.2"
                  strokeOpacity="0.28"
                  strokeLinejoin="round"
                />
                {/* Water body */}
                <path
                  d={lake.pathD}
                  fill="url(#lake-water)"
                  fillOpacity="0.92"
                  stroke="#275c82"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                {/* Inner depth contours & surface wavelets clipped to lake */}
                <g clipPath={`url(#lake-clip-${idx})`}>
                  <path
                    d={lake.pathD}
                    fill="none"
                    stroke="#bce4fa"
                    strokeWidth="4.5"
                    strokeOpacity="0.32"
                  />
                  <path
                    d={lake.pathD}
                    fill="none"
                    stroke="#1e4968"
                    strokeWidth="1"
                    strokeDasharray="4 3"
                    strokeOpacity="0.45"
                  />
                  <path
                    d={`M ${lake.labelPos[0] - 8} ${lake.labelPos[1] + 2} Q ${lake.labelPos[0] - 4} ${lake.labelPos[1]} ${lake.labelPos[0]} ${lake.labelPos[1] + 2} T ${lake.labelPos[0] + 8} ${lake.labelPos[1] + 2}`}
                    fill="none"
                    stroke="#dff4ff"
                    strokeWidth="1"
                    strokeOpacity="0.72"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M ${lake.labelPos[0] - 5} ${lake.labelPos[1] + 7} Q ${lake.labelPos[0] - 2} ${lake.labelPos[1] + 5.5} ${lake.labelPos[0] + 2} ${lake.labelPos[1] + 7}`}
                    fill="none"
                    stroke="#dff4ff"
                    strokeWidth="0.9"
                    strokeOpacity="0.6"
                    strokeLinecap="round"
                  />
                </g>
                <text
                  x={lake.labelPos[0]}
                  y={lake.labelPos[1] - 12}
                  textAnchor="middle"
                  fill="#184363"
                  fontSize="9.5"
                  fontStyle="italic"
                  fontWeight="600"
                  className="font-serif-atlas"
                  paintOrder="stroke"
                  stroke="#f4ede0"
                  strokeWidth="2.6"
                >
                  {lake.name}
                </text>
              </g>
            ))}
          </g>

          {/* Mohawk River / Erie Canal (Multi-layer glistening stream) */}
          <g className="pointer-events-none">
            <path
              d={MOHAWK_RIVER_PATH}
              fill="none"
              stroke="#203b4f"
              strokeWidth="7.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity="0.3"
            />
            <path
              d={MOHAWK_RIVER_PATH}
              fill="none"
              stroke="#1f4f73"
              strokeWidth="5.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={MOHAWK_RIVER_PATH}
              fill="none"
              stroke="url(#mohawk-water)"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={MOHAWK_RIVER_PATH}
              fill="none"
              stroke="#d4f0ff"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeDasharray="10 12"
              strokeOpacity="0.78"
              className="animate-river-flow"
            />
          </g>

          {/* Hudson River (Multi-layer glistening artery) */}
          <g className="pointer-events-none">
            <path
              d={HUDSON_RIVER_PATH}
              fill="none"
              stroke="#1c3548"
              strokeWidth="10.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity="0.32"
            />
            <path
              d={HUDSON_RIVER_PATH}
              fill="none"
              stroke="#1b486b"
              strokeWidth="7.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={HUDSON_RIVER_PATH}
              fill="none"
              stroke="url(#hudson-water)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={HUDSON_RIVER_PATH}
              fill="none"
              stroke="#dcf4ff"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="12 14"
              strokeOpacity="0.82"
              className="animate-river-flow"
            />
            <text
              x={getHudsonXAtY(895) - 11}
              y={895}
              textAnchor="end"
              fill="#174464"
              fontSize="10.5"
              fontStyle="italic"
              fontWeight="700"
              letterSpacing="1"
              className="font-serif-atlas"
              paintOrder="stroke"
              stroke="#f4ede0"
              strokeWidth="2.8"
            >
              Hudson River
            </text>
          </g>

          {/* Optional Interstate Highways (I-87 / I-90) */}
          {(showHighways || overlayMode === 'corridors') && (
            <g className="pointer-events-none">
              {HIGHWAY_PATHS.map((hw) => {
                const isEmphasized = overlayMode === 'corridors';
                return (
                  <path
                    key={hw.id}
                    d={hw.pathD}
                    fill="none"
                    stroke={hw.id === 'i87' ? '#b45309' : '#9f1239'}
                    strokeWidth={isEmphasized ? 3 : 1.7}
                    strokeDasharray={isEmphasized ? '8 5' : '5 5'}
                    strokeOpacity={isEmphasized ? 0.85 : 0.45}
                    strokeLinecap="round"
                  />
                );
              })}
              {overlayMode === 'corridors' && (
                <>
                  <g transform="translate(534, 415)">
                    <rect x="-16" y="-8" width="32" height="16" rx="3" fill="#1e3a8a" stroke="#f8fafc" strokeWidth="1" />
                    <text x="0" y="3.5" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="700">
                      I-87
                    </text>
                  </g>
                  <g transform="translate(360, 598)">
                    <rect x="-16" y="-8" width="32" height="16" rx="3" fill="#1e3a8a" stroke="#f8fafc" strokeWidth="1" />
                    <text x="0" y="3.5" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="700">
                      I-90
                    </text>
                  </g>
                </>
              )}
            </g>
          )}

          {/* Architectural Arched Miniature Bridges */}
          <g className="pointer-events-none">
            {bridges.map((b) => {
              const highlighted =
                selectedTerritoryId === b.from ||
                selectedTerritoryId === b.to ||
                targetTerritoryId === b.from ||
                targetTerritoryId === b.to;
              return (
                <g
                  key={b.key}
                  transform={`translate(${b.x}, ${b.y}) rotate(${b.angleDeg})`}
                  opacity={highlighted ? 1 : 0.88}
                  filter={highlighted ? 'url(#bridge-glow)' : undefined}
                >
                  {/* Masonry abutments */}
                  <rect
                    x="-10"
                    y="-3.8"
                    width="3"
                    height="7.6"
                    rx="0.6"
                    fill={highlighted ? '#92400e' : '#4a3723'}
                    stroke="#f8f2e6"
                    strokeWidth="0.6"
                  />
                  <rect
                    x="7"
                    y="-3.8"
                    width="3"
                    height="7.6"
                    rx="0.6"
                    fill={highlighted ? '#92400e' : '#4a3723'}
                    stroke="#f8f2e6"
                    strokeWidth="0.6"
                  />
                  {/* Bridge roadway deck */}
                  <rect
                    x="-8"
                    y="-2.4"
                    width="16"
                    height="4.8"
                    fill={highlighted ? '#fef3c7' : '#f4ead6'}
                    stroke={highlighted ? '#d97706' : '#574734'}
                    strokeWidth={highlighted ? 1.2 : 0.85}
                  />
                  {/* Arched truss rib & spandrel struts */}
                  <path
                    d="M -7.5 1.8 Q 0 -4.8 7.5 1.8"
                    fill="none"
                    stroke={highlighted ? '#b45309' : '#3e2f1d'}
                    strokeWidth="1.25"
                  />
                  <line x1="-3.5" y1="-1" x2="-3.5" y2="1.8" stroke="#574734" strokeWidth="0.7" />
                  <line x1="0" y1="-2" x2="0" y2="1.8" stroke="#574734" strokeWidth="0.7" />
                  <line x1="3.5" y1="-1" x2="3.5" y2="1.8" stroke="#574734" strokeWidth="0.7" />
                </g>
              );
            })}
          </g>

          {/* Last Map Effect Ghost Arrow, Shockwaves & Floating Mini-Pill */}
          {lastEffect && lastEffectPos && (
            <g key={`effect-${lastEffect.timestamp}`} className="pointer-events-none">
              {lastEffect.fromId && (
                <g>
                  <path
                    d={buildArrowPath(lastEffect.fromId, lastEffect.toId)}
                    fill="none"
                    stroke="#0f172a"
                    strokeOpacity="0.48"
                    strokeWidth="4.6"
                    strokeLinecap="round"
                  />
                  <path
                    d={buildArrowPath(lastEffect.fromId, lastEffect.toId)}
                    fill="none"
                    stroke={
                      lastEffect.type === 'fortify'
                        ? '#38bdf8'
                        : lastEffect.type === 'capture'
                          ? '#fbbf24'
                          : '#f87171'
                    }
                    strokeOpacity="0.82"
                    strokeWidth="2.4"
                    strokeDasharray="6 4"
                    markerEnd="url(#arrow-ghost)"
                  />
                </g>
              )}

              {/* Shockwave & Type-Specific Burst at target */}
              <g transform={`translate(${lastEffectPos[0]}, ${lastEffectPos[1]})`}>
                <circle
                  cx="0"
                  cy="0"
                  r="18"
                  fill="none"
                  stroke={
                    lastEffect.type === 'capture'
                      ? '#fbbf24'
                      : lastEffect.type === 'attack'
                        ? '#ef4444'
                        : lastEffect.type === 'fortify'
                          ? '#0ea5e9'
                          : '#c89b3c'
                  }
                  strokeWidth="2.4"
                  className="animate-shockwave-ring"
                />

                {(lastEffect.type === 'attack' || lastEffect.type === 'capture') && (
                  <path
                    d="M 0 -24 L 4 -9 L 19 -17 L 9 -3 L 24 2 L 8 6 L 16 20 L 2 10 L -4 24 L -6 8 L -21 15 L -10 2 L -24 -4 L -8 -7 L -16 -20 L -3 -10 Z"
                    fill={lastEffect.type === 'capture' ? '#fbbf24' : '#ef4444'}
                    fillOpacity={lastEffect.type === 'capture' ? 0.34 : 0.28}
                    stroke={lastEffect.type === 'capture' ? '#fef08a' : '#fca5a5'}
                    strokeWidth="1"
                  />
                )}

                {(lastEffect.type === 'build' || lastEffect.type === 'card') && (
                  <g>
                    <circle cx="0" cy="0" r="22" fill="none" stroke="#eab308" strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.8" />
                    <path
                      d="M 0 -22 L 2.5 -7 L 16 -14 L 7 -2 L 22 0 L 7 2 L 16 14 L 2.5 7 L 0 22 L -2.5 7 L -16 14 L -7 2 L -22 0 L -7 -2 L -16 -14 L -2.5 -7 Z"
                      fill="#fde047"
                      fillOpacity="0.28"
                    />
                  </g>
                )}

                {lastEffect.type === 'fortify' && (
                  <path
                    d="M -9 -22 L 0 -30 L 9 -22"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {lastEffect.type === 'deploy' && (
                  <path
                    d="M -7 -21 L 0 -27 L 7 -21 M -7 -16 L 0 -22 L 7 -16"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </g>

              {/* Floating Mini-Pill Caption */}
              {(() => {
                const pillX = Math.max(105, Math.min(895, lastEffectPos[0]));
                const pillY = lastEffectPos[1] < 130 ? lastEffectPos[1] + 40 : lastEffectPos[1] - 38;
                const pillW = Math.min(236, Math.max(110, lastEffectLabel.length * 5.6 + 20));
                return (
                  <g transform={`translate(${pillX}, ${pillY})`} filter="url(#medallion-shadow)">
                    <rect
                      x={-pillW / 2}
                      y="-10"
                      width={pillW}
                      height="20"
                      rx="10"
                      fill="#0f172a"
                      fillOpacity="0.92"
                      stroke="#c89b3c"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      fill="#fef3c7"
                      fontSize="9"
                      fontWeight="600"
                    >
                      {lastEffectLabel}
                    </text>
                  </g>
                );
              })()}
            </g>
          )}

          {/* Sculpted Dark-Cased Active Attack / Fortify / Advance Animated Arrow */}
          {activeArrow && (
            <g className="pointer-events-none">
              <path
                d={buildArrowPath(activeArrow.fromId, activeArrow.toId)}
                fill="none"
                stroke="#0f172a"
                strokeWidth="7.4"
                strokeOpacity="0.78"
                strokeLinecap="round"
              />
              <path
                d={buildArrowPath(activeArrow.fromId, activeArrow.toId)}
                fill="none"
                stroke={activeArrow.color}
                strokeWidth="4"
                strokeDasharray="10 6"
                strokeLinecap="round"
                markerEnd={activeArrow.marker}
                className="animate-arrow-dash"
              />
            </g>
          )}

          {/* Territory Labels, Enamel Troop Medallions, Crowns, Forts & Architectural Building Icons */}
          <g className="pointer-events-none">
            {TERRITORY_LIST.map((t) => {
              const geom = TERRITORY_GEOMETRY[t.id];
              const [cx, cy] = geom.centroid;
              const tState = state.territories[t.id];
              const owner = tState.ownerId ? playerMap.get(tState.ownerId) : undefined;
              const faction = owner ? FACTIONS[owner.factionId] : null;
              const badgeFill = faction ? faction.darkBadge : '#475569';
              const badgeText = faction ? faction.textOnBadge : '#f8fafc';
              const isCapital = capitalOwnerMap.get(t.id) === tState.ownerId && tState.ownerId !== null;
              const hasFort =
                tState.buildings.includes('palisade') ||
                tState.buildings.includes('bastion') ||
                tState.buildings.includes('wonder_fort_orange') ||
                tState.shieldBonus > 0;
              const maxSlots = getMaxBuildingSlots(t.id);
              const isSelected = selectedTerritoryId === t.id;
              const radius = isSelected ? 15 : t.isMajorHub ? 13.5 : 12;

              return (
                <g key={t.id} transform={`translate(${cx}, ${cy})`}>
                  {/* Territory Short Name */}
                  <text
                    x="0"
                    y="-19.5"
                    textAnchor="middle"
                    fill="#1e293b"
                    fontSize={t.isMajorHub ? '11.2' : '9.6'}
                    fontWeight={t.isMajorHub ? '800' : '700'}
                    className={t.isMajorHub ? 'font-display' : undefined}
                    paintOrder="stroke"
                    stroke="#f7f0e3"
                    strokeWidth="3.4"
                    strokeLinejoin="round"
                  >
                    {t.shortName}
                  </text>

                  {/* Golden Halo Pulse on Selected Territory */}
                  {isSelected && (
                    <circle
                      cx="0"
                      cy="0"
                      r={radius + 5.5}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="2.4"
                      className="animate-target-pulse"
                    />
                  )}

                  {/* Tabletop Beveled Metallic-Rimmed Enamel Medallion */}
                  <g key={`${t.id}-tr-${tState.troops}`} className="animate-badge-pop" filter="url(#medallion-shadow)">
                    {/* Outer dark metallic bezel */}
                    <circle cx="0" cy="0" r={radius + 2} fill="#14110f" />
                    {/* Inner brass/ivory rim */}
                    <circle
                      cx="0"
                      cy="0"
                      r={radius + 0.6}
                      fill="none"
                      stroke={isSelected ? '#fbbf24' : t.isMajorHub || isCapital ? '#d4a64a' : '#efe3ca'}
                      strokeWidth="1.6"
                    />
                    {/* Enamel core */}
                    <circle cx="0" cy="0" r={radius - 0.5} fill={badgeFill} />
                    {/* Curved specular highlight */}
                    <circle cx="0" cy="0" r={radius - 0.5} fill="url(#enamel-specular)" />
                    {/* Crisp troop count */}
                    <text
                      x="0"
                      y="4.3"
                      textAnchor="middle"
                      fill={badgeText}
                      fontSize={tState.troops >= 100 ? '10' : '12'}
                      fontWeight="800"
                      className="tabular-nums"
                    >
                      {tState.troops}
                    </text>
                  </g>

                  {/* Capital Crown Badge (top-right of medallion) */}
                  {isCapital && (
                    <g transform="translate(12, -11)" filter="url(#medallion-shadow)">
                      <circle cx="0" cy="0" r="6.8" fill="#c89b3c" stroke="#1e1b18" strokeWidth="1.1" />
                      <path
                        d="M -3.5 2 L -4 -2 L -1.5 0 L 0 -3.2 L 1.5 0 L 4 -2 L 3.5 2 Z"
                        fill="#fef3c7"
                      />
                    </g>
                  )}

                  {/* Fort / Shield Badge (top-left of medallion) */}
                  {hasFort && (
                    <g transform="translate(-12.5, -11)" filter="url(#medallion-shadow)">
                      <path
                        d="M -5 -5 L 5 -5 L 5 0.5 C 5 3.8 0 6 0 6 C 0 6 -5 3.8 -5 0.5 Z"
                        fill={tState.shieldBonus > 0 ? '#0284c7' : '#334155'}
                        stroke="#f8fafc"
                        strokeWidth="1.1"
                      />
                      <path d="M -2.5 -2.5 L 2.5 -2.5 L 0 2.5 Z" fill="#fef3c7" fillOpacity="0.4" />
                    </g>
                  )}

                  {/* Miniature Building Icons (below medallion) */}
                  <g transform={`translate(${-((maxSlots - 1) * 6.2)}, 21)`}>
                    {Array.from({ length: maxSlots }).map((_, idx) => (
                      <BuildingSlotIcon
                        key={idx}
                        buildingId={tState.buildings[idx]}
                        x={idx * 12.4}
                      />
                    ))}
                  </g>
                </g>
              );
            })}
          </g>

          {/* Mileage Scale Bar (0 — 15 — 30 Miles) */}
          <g className="pointer-events-none" transform="translate(720, 1066)">
            <rect
              x="-96"
              y="-15"
              width="192"
              height="30"
              rx="3"
              fill="#f7efe0"
              fillOpacity="0.88"
              stroke="#8c6d46"
              strokeWidth="1"
            />
            <text
              x="0"
              y="-5"
              textAnchor="middle"
              fill="#4a3723"
              fontSize="7"
              fontWeight="700"
              letterSpacing="1.6"
              className="font-display"
            >
              SCALE IN STATUTE MILES
            </text>
            {/* 160px bar representing 30 miles */}
            <rect x="-80" y="-1" width="40" height="4.5" fill="#4a3723" />
            <rect x="-40" y="-1" width="40" height="4.5" fill="#f7efe0" stroke="#4a3723" strokeWidth="0.7" />
            <rect x="0" y="-1" width="40" height="4.5" fill="#4a3723" />
            <rect x="40" y="-1" width="40" height="4.5" fill="#f7efe0" stroke="#4a3723" strokeWidth="0.7" />
            <text x="-80" y="11" textAnchor="middle" fill="#3e2f1d" fontSize="7.5" fontWeight="700" className="tabular-nums">
              0
            </text>
            <text x="0" y="11" textAnchor="middle" fill="#3e2f1d" fontSize="7.5" fontWeight="700" className="tabular-nums">
              15
            </text>
            <text x="80" y="11" textAnchor="middle" fill="#3e2f1d" fontSize="7.5" fontWeight="700" className="tabular-nums">
              30 mi
            </text>
          </g>

          {/* Upgraded Multi-Pointed Antique Compass Rose (Bottom-Right) */}
          <g className="pointer-events-none" transform="translate(908, 1012)" filter="url(#medallion-shadow)">
            <circle cx="0" cy="0" r="41" fill="#f7efe0" fillOpacity="0.9" stroke="#785e3a" strokeWidth="1.4" />
            <circle cx="0" cy="0" r="35" fill="none" stroke="#b08843" strokeWidth="0.8" />
            <circle cx="0" cy="0" r="29" fill="none" stroke="#785e3a" strokeWidth="0.5" strokeDasharray="2 2" />

            {/* 16 Perimeter Degree Ticks */}
            {Array.from({ length: 16 }).map((_, idx) => {
              const deg = idx * 22.5;
              return (
                <line
                  key={deg}
                  x1="0"
                  y1="-35"
                  x2="0"
                  y2={idx % 2 === 0 ? '-31' : '-33'}
                  stroke="#5c4930"
                  strokeWidth={idx % 4 === 0 ? '1.2' : '0.7'}
                  transform={`rotate(${deg})`}
                />
              );
            })}

            {/* Secondary Intercardinal Points (NE, SE, SW, NW) */}
            {[45, 135, 225, 315].map((deg) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <polygon points="0,-24 3.5,-3.5 0,0" fill="#8c6d46" />
                <polygon points="0,-24 -3.5,-3.5 0,0" fill="#e6d6b8" stroke="#5c4930" strokeWidth="0.4" />
              </g>
            ))}

            {/* Primary Cardinal Split-Faceted Points (N, E, S, W) */}
            <g>
              {/* North (crimson/umber + gold) */}
              <polygon points="0,-32 5.5,-5.5 0,0" fill="#c89b3c" stroke="#3e2f1d" strokeWidth="0.5" />
              <polygon points="0,-32 -5.5,-5.5 0,0" fill="#7c2d12" stroke="#3e2f1d" strokeWidth="0.5" />
              {/* South */}
              <polygon points="0,32 5,-5 0,0" fill="#3e2f1d" />
              <polygon points="0,32 -5,-5 0,0" fill="#d9c6a3" stroke="#3e2f1d" strokeWidth="0.4" />
              {/* East */}
              <polygon points="32,0 5,5 0,0" fill="#3e2f1d" />
              <polygon points="32,0 5,-5 0,0" fill="#d9c6a3" stroke="#3e2f1d" strokeWidth="0.4" />
              {/* West */}
              <polygon points="-32,0 -5,-5 0,0" fill="#3e2f1d" />
              <polygon points="-32,0 -5,5 0,0" fill="#d9c6a3" stroke="#3e2f1d" strokeWidth="0.4" />
            </g>

            {/* Central Brass Boss */}
            <circle cx="0" cy="0" r="4.5" fill="#c89b3c" stroke="#2c1f13" strokeWidth="1" />
            <circle cx="-1" cy="-1" r="1.4" fill="#fef3c7" />

            {/* Cardinal Letters */}
            <text x="0" y="-33.5" textAnchor="middle" fill="#7c2d12" fontSize="9.5" fontWeight="800" className="font-display">
              N
            </text>
            <text x="0" y="39.5" textAnchor="middle" fill="#5c4930" fontSize="7.5" fontWeight="700" className="font-display">
              S
            </text>
            <text x="36.5" y="2.8" textAnchor="middle" fill="#5c4930" fontSize="7.5" fontWeight="700" className="font-display">
              E
            </text>
            <text x="-36.5" y="2.8" textAnchor="middle" fill="#5c4930" fontSize="7.5" fontWeight="700" className="font-display">
              W
            </text>
          </g>
        </svg>
      </div>

      {/* Hover Quick-Peek Brass Card (Top-Left) */}
      {hoveredTerritory && hoveredState && (
        <div className="panel-brass pointer-events-none absolute top-3 left-3 z-10 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            {hoveredOwner ? (
              <FactionCrest factionId={hoveredOwner.factionId} size={28} showFrame={false} />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-600/80 bg-slate-800/90 text-slate-400">
                <Shield className="h-3.5 w-3.5" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-bold tracking-wide text-amber-100">
                  {hoveredTerritory.name}
                </span>
                {hoveredTerritory.isMajorHub && (
                  <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-amber-300">
                    Major Hub
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400">
                {REGIONS[hoveredTerritory.regionId].name} • <span className="capitalize">{hoveredTerritory.county}</span> Co.
              </div>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-3 border-t border-amber-500/15 pt-1.5 text-[11px] text-slate-300 tabular-nums">
            <span className="font-medium text-slate-200">
              {hoveredOwner ? hoveredOwner.name : 'Neutral Garrison'}
            </span>
            <span className="text-amber-300 font-semibold">Troops: {hoveredState.troops}</span>
            <span className="capitalize text-slate-400">{hoveredTerritory.terrain.replace('_', ' ')}</span>
            {hoveredState.buildings.length > 0 && (
              <span className="text-emerald-300">{hoveredState.buildings.length} Built</span>
            )}
          </div>
        </div>
      )}

      {/* Map Legend (Bottom-Left) */}
      <div className="panel-brass pointer-events-none absolute bottom-3 left-3 z-10 max-w-[240px] rounded-xl px-3.5 py-2.5 text-[11px] text-slate-200 shadow-lg backdrop-blur-md">
        <div className="mb-1.5 flex items-center justify-between border-b border-amber-500/15 pb-1 font-display text-[10px] font-bold uppercase tracking-widest text-amber-300">
          <span>{overlayMode} Overlay</span>
        </div>
        {overlayMode === 'political' && (
          <div className="grid grid-cols-2 gap-x-2.5 gap-y-1">
            {state.players
              .filter((p) => !p.eliminated)
              .map((p) => (
                <div key={p.id} className="flex items-center gap-1.5 truncate">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm border border-amber-200/40"
                    style={{ backgroundColor: FACTIONS[p.factionId].lightFill }}
                  />
                  <span className="truncate">{p.name}</span>
                </div>
              ))}
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-amber-200/40 bg-[#ddd1bc]" />
              <span>Neutral</span>
            </div>
          </div>
        )}
        {overlayMode === 'regions' && (
          <div className="space-y-1">
            {REGION_LIST.map((r) => (
              <div key={r.id} className="flex items-center gap-1.5 truncate">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/25" style={{ backgroundColor: r.color }} />
                <span className="truncate">{r.name}</span>
              </div>
            ))}
          </div>
        )}
        {overlayMode === 'terrain' && (
          <div className="space-y-1">
            {Object.entries(TERRAIN_META).map(([key, meta]) => (
              <div key={key} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/25" style={{ backgroundColor: meta.color }} />
                <span>{meta.label}</span>
              </div>
            ))}
          </div>
        )}
        {overlayMode === 'corridors' && (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
              <span>Major Hub (3 Bldg Slots)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-500" />
              <span>Canal / River Corridor</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-3 bg-amber-500" />
              <span>I-87 / I-90 Highways</span>
            </div>
          </div>
        )}
      </div>

      {/* Pan/Zoom & Highway Controls (Bottom-Right) */}
      <div className="panel-brass absolute bottom-3 right-3 z-10 flex flex-col gap-1.5 rounded-xl p-1.5 shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => adjustZoom(1.25)}
          title="Zoom In"
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-amber-300 transition-colors cursor-pointer"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <div className="text-center text-[10px] font-semibold text-amber-200/80 tabular-nums">
          {Math.round(zoom * 100)}%
        </div>
        <button
          type="button"
          onClick={() => adjustZoom(0.8)}
          title="Zoom Out"
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-amber-300 transition-colors cursor-pointer"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={resetView}
          title="Reset View"
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-amber-300 transition-colors cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <div className="my-0.5 h-px bg-amber-500/20" />
        <button
          type="button"
          onClick={() => setShowHighways((v) => !v)}
          title="Toggle Highway Lines (I-87 / I-90)"
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
            showHighways
              ? 'border border-amber-500/40 bg-amber-600/25 text-amber-300'
              : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Route className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default MapCanvas;
