import { RegionId, TerritoryId } from '../types/game';
import { REGION_LIST } from './regions';
import { TERRITORIES, TERRITORY_LIST } from './territories';

export type Point2D = [number, number];

export interface TerritoryGeometry {
  id: TerritoryId;
  points: Point2D[];
  pathD: string;
  centroid: Point2D;
  area: number;
}

export const MAP_VIEWBOX = { width: 1000, height: 1120 };

const LAT_MIN = 42.02;
const LAT_MAX = 43.72;
const LON_MIN = -74.78;
const LON_MAX = -73.20;

const PADDING_X = 56;
const PADDING_Y = 48;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function pointKey(p: Point2D): string {
  return `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
}

function linearProject(lat: number, lon: number): Point2D {
  const usableW = MAP_VIEWBOX.width - PADDING_X * 2;
  const usableH = MAP_VIEWBOX.height - PADDING_Y * 2;
  const x = PADDING_X + ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * usableW;
  const y = PADDING_Y + ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * usableH;
  return [x, y];
}

const CONFLUENCE_CENTER = linearProject(42.73, -73.74);

/**
 * Projects geographic lat/lon to SVG space with a smooth, strictly monotonic
 * radial boost around the Albany-Troy-Schenectady confluence so dense metro
 * territories remain large and clickable without losing true geographic alignment.
 */
export function projectLatLon(lat: number, lon: number): Point2D {
  const [lx, ly] = linearProject(lat, lon);
  const dx = lx - CONFLUENCE_CENTER[0];
  const dy = ly - CONFLUENCE_CENTER[1];
  const r = Math.hypot(dx, dy);
  const boost = 1 + 0.72 * Math.exp(-(r * r) / (2 * 155 * 155));
  return [
    round1(CONFLUENCE_CENTER[0] + dx * boost),
    round1(CONFLUENCE_CENTER[1] + dy * boost),
  ];
}

// Hudson River spine from Warren/Washington north down to Greene/Columbia south
export const HUDSON_RIVER_LATLON: Point2D[] = [
  [43.68, -73.56],
  [43.48, -73.58],
  [43.31, -73.59],
  [43.18, -73.58],
  [43.08, -73.57],
  [42.96, -73.61],
  [42.87, -73.66],
  [42.75, -73.69],
  [42.65, -73.73],
  [42.55, -73.76],
  [42.40, -73.79],
  [42.26, -73.83],
  [42.06, -73.89],
];

// Outer silhouette of the 11-county Capital District split cleanly along the Hudson spine
const WEST_OUTER_LATLON: Point2D[] = [
  ...HUDSON_RIVER_LATLON,
  [42.10, -74.38],
  [42.36, -74.52],
  [42.56, -74.66],
  [42.76, -74.74],
  [42.97, -74.73],
  [43.18, -74.54],
  [43.42, -74.32],
  [43.66, -74.16],
];

const EAST_OUTER_LATLON: Point2D[] = [
  ...[...HUDSON_RIVER_LATLON].reverse(),
  [43.65, -73.28],
  [43.32, -73.24],
  [43.06, -73.26],
  [42.86, -73.28],
  [42.55, -73.32],
  [42.30, -73.34],
  [42.08, -73.40],
];

function densifyAndProject(latLons: Point2D[], closed: boolean): Point2D[] {
  const result: Point2D[] = [];
  const count = closed ? latLons.length : latLons.length - 1;
  for (let i = 0; i < count; i++) {
    const [lat1, lon1] = latLons[i];
    const [lat2, lon2] = latLons[(i + 1) % latLons.length];
    const steps = 4;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      result.push(projectLatLon(lat1 + (lat2 - lat1) * t, lon1 + (lon2 - lon1) * t));
    }
  }
  if (!closed && latLons.length > 0) {
    const last = latLons[latLons.length - 1];
    result.push(projectLatLon(last[0], last[1]));
  }
  return result;
}

/**
 * Clips a convex or simple polygon against the half-plane closer to point `a` than `b`
 * (perpendicular bisector of segment a-b).
 */
function clipPolygonToBisector(poly: Point2D[], a: Point2D, b: Point2D): Point2D[] {
  if (poly.length === 0) return [];
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const nx = a[0] - b[0];
  const ny = a[1] - b[1];

  const isInside = (p: Point2D): boolean => (p[0] - mx) * nx + (p[1] - my) * ny >= -1e-6;

  const intersect = (p1: Point2D, p2: Point2D): Point2D => {
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const denom = dx * nx + dy * ny;
    if (Math.abs(denom) < 1e-9) return p1;
    const t = ((mx - p1[0]) * nx + (my - p1[1]) * ny) / denom;
    return [p1[0] + t * dx, p1[1] + t * dy];
  };

  const output: Point2D[] = [];
  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const currIn = isInside(curr);
    const prevIn = isInside(prev);

    if (currIn) {
      if (!prevIn) {
        output.push(intersect(prev, curr));
      }
      output.push(curr);
    } else if (prevIn) {
      output.push(intersect(prev, curr));
    }
  }
  return output;
}

export function polygonArea(points: Point2D[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

export function polygonCentroid(points: Point2D[]): Point2D {
  if (points.length === 0) return [0, 0];
  let signedArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % points.length];
    const a = x0 * y1 - x1 * y0;
    signedArea += a;
    cx += (x0 + x1) * a;
    cy += (y0 + y1) * a;
  }
  if (Math.abs(signedArea) < 1e-6) {
    const avgX = points.reduce((acc, p) => acc + p[0], 0) / points.length;
    const avgY = points.reduce((acc, p) => acc + p[1], 0) / points.length;
    return [avgX, avgY];
  }
  signedArea *= 0.5;
  return [round1(cx / (6 * signedArea)), round1(cy / (6 * signedArea))];
}

export function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointsToSvgPath(points: Point2D[], closed = true): string {
  if (points.length === 0) return '';
  const cmds = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`);
  return closed ? `${cmds.join(' ')} Z` : cmds.join(' ');
}

export const HUDSON_RIVER_POINTS: Point2D[] = densifyAndProject(HUDSON_RIVER_LATLON, false);
export const HUDSON_RIVER_PATH: string = pointsToSvgPath(HUDSON_RIVER_POINTS, false);

const WEST_BOUNDARY_POINTS: Point2D[] = densifyAndProject(WEST_OUTER_LATLON, true);
const EAST_BOUNDARY_POINTS: Point2D[] = densifyAndProject(EAST_OUTER_LATLON, true);

export const WEST_BOUNDARY_PATH: string = pointsToSvgPath(WEST_BOUNDARY_POINTS, true);
export const EAST_BOUNDARY_PATH: string = pointsToSvgPath(EAST_BOUNDARY_POINTS, true);

/**
 * Returns the X coordinate of the Hudson River polyline at a given SVG Y coordinate.
 */
export function getHudsonXAtY(y: number): number {
  for (let i = 0; i < HUDSON_RIVER_POINTS.length - 1; i++) {
    const [x1, y1] = HUDSON_RIVER_POINTS[i];
    const [x2, y2] = HUDSON_RIVER_POINTS[i + 1];
    if ((y >= y1 && y <= y2) || (y >= y2 && y <= y1)) {
      const span = y2 - y1;
      if (Math.abs(span) < 1e-6) return (x1 + x2) / 2;
      const t = (y - y1) / span;
      return x1 + t * (x2 - x1);
    }
  }
  const first = HUDSON_RIVER_POINTS[0];
  const last = HUDSON_RIVER_POINTS[HUDSON_RIVER_POINTS.length - 1];
  return y < first[1] ? first[0] : last[0];
}

function distToSegment(pt: Point2D, a: Point2D, b: Point2D): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) return Math.hypot(pt[0] - a[0], pt[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / lenSq));
  return Math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy));
}

function pointToPolylineDist(pt: Point2D, line: Point2D[], closed: boolean): number {
  let minD = Infinity;
  const count = closed ? line.length : line.length - 1;
  for (let i = 0; i < count; i++) {
    const d = distToSegment(pt, line[i], line[(i + 1) % line.length]);
    if (d < minD) minD = d;
  }
  return minD;
}

function dedupeConsecutivePoints(pts: Point2D[]): Point2D[] {
  const out: Point2D[] = [];
  for (const p of pts) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) >= 0.15) {
      out.push(p);
    }
  }
  if (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.15) {
      out.pop();
    }
  }
  return out;
}

function hashEdgeSample(a: Point2D, b: Point2D, stepIdx: number): number {
  let h = 2166136261;
  const vals = [
    Math.round(a[0] * 10),
    Math.round(a[1] * 10),
    Math.round(b[0] * 10),
    Math.round(b[1] * 10),
    stepIdx + 17,
  ];
  for (const v of vals) {
    h ^= v & 0xffffffff;
    h = Math.imul(h, 16777619);
  }
  const norm = ((h >>> 0) % 10001) / 5000 - 1; // [-1, 1]
  return norm;
}

function canonicalOrder(p1: Point2D, p2: Point2D): { a: Point2D; b: Point2D; reversed: boolean } {
  if (p1[0] < p2[0] || (p1[0] === p2[0] && p1[1] <= p2[1])) {
    return { a: p1, b: p2, reversed: false };
  }
  return { a: p2, b: p1, reversed: true };
}

/**
 * Canonically subdivides an edge between p1 and p2 into organic cartographic vertices.
 * Returns intermediate points (excluding p1 and p2).
 * Skips Hudson spine and outer boundary edges so river crossings and landmass framing remain exact.
 */
function subdivideInteriorEdge(
  p1: Point2D,
  p2: Point2D,
  hudsonSide: 'west' | 'east',
  outerBoundary: Point2D[]
): Point2D[] {
  const edgeLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  if (edgeLen < 12) return [];

  // Skip edges lying on the Hudson River spine or outer landmass boundary
  const bothOnHudson =
    pointToPolylineDist(p1, HUDSON_RIVER_POINTS, false) < 0.85 &&
    pointToPolylineDist(p2, HUDSON_RIVER_POINTS, false) < 0.85;
  if (bothOnHudson) return [];

  const bothOnOuter =
    pointToPolylineDist(p1, outerBoundary, true) < 0.85 &&
    pointToPolylineDist(p2, outerBoundary, true) < 0.85;
  if (bothOnOuter) return [];

  const { a, b, reversed } = canonicalOrder(p1, p2);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const nx = -dy / edgeLen;
  const ny = dx / edgeLen;

  const segments = Math.min(5, Math.max(2, Math.round(edgeLen / 22)));
  const maxJitter = Math.min(3.2, edgeLen * 0.075);

  const mids: Point2D[] = [];
  for (let s = 1; s < segments; s++) {
    const t = s / segments;
    const envelope = Math.sin(Math.PI * t); // tapers smoothly to 0 at vertices
    const rawSigned = hashEdgeSample(a, b, s);
    const offset = rawSigned * maxJitter * (0.45 + 0.55 * envelope);

    let px = round1(a[0] + dx * t + nx * offset);
    const py = round1(a[1] + dy * t + ny * offset);

    // Keep subdivided interior points strictly on their side of the Hudson River
    const hudsonX = getHudsonXAtY(py);
    if (hudsonSide === 'west' && px >= hudsonX - 0.8) {
      px = round1(hudsonX - 0.8);
    } else if (hudsonSide === 'east' && px <= hudsonX + 0.8) {
      px = round1(hudsonX + 0.8);
    }

    mids.push([px, py]);
  }

  return reversed ? mids.reverse() : mids;
}

function computeTerritoriesGeometry(): Record<TerritoryId, TerritoryGeometry> {
  const westTerritories = TERRITORY_LIST.filter((t) => t.hudsonSide === 'west');
  const eastTerritories = TERRITORY_LIST.filter((t) => t.hudsonSide === 'east');

  const seeds = new Map<TerritoryId, Point2D>();
  for (const t of TERRITORY_LIST) {
    seeds.set(t.id, projectLatLon(t.lat, t.lon));
  }

  const out = {} as Record<TerritoryId, TerritoryGeometry>;

  const buildSide = (
    group: typeof TERRITORY_LIST,
    outerBoundary: Point2D[],
    hudsonSide: 'west' | 'east'
  ) => {
    for (const t of group) {
      let poly = [...outerBoundary];
      const seedA = seeds.get(t.id)!;
      for (const other of group) {
        if (other.id === t.id) continue;
        const seedB = seeds.get(other.id)!;
        poly = clipPolygonToBisector(poly, seedA, seedB);
      }

      const baseRounded = dedupeConsecutivePoints(
        poly.map(([x, y]): Point2D => [round1(x), round1(y)])
      );

      // Apply watertight canonical organic edge subdivision
      const organic: Point2D[] = [];
      for (let i = 0; i < baseRounded.length; i++) {
        const p1 = baseRounded[i];
        const p2 = baseRounded[(i + 1) % baseRounded.length];
        organic.push(p1);
        const mids = subdivideInteriorEdge(p1, p2, hudsonSide, outerBoundary);
        for (const m of mids) {
          organic.push(m);
        }
      }

      const finalPoints = dedupeConsecutivePoints(organic);
      const area = polygonArea(finalPoints);
      const rawCentroid = polygonCentroid(finalPoints);
      const centroid = pointInPolygon(rawCentroid, finalPoints) ? rawCentroid : seedA;

      out[t.id] = {
        id: t.id,
        points: finalPoints,
        pathD: pointsToSvgPath(finalPoints, true),
        centroid,
        area,
      };
    }
  };

  buildSide(westTerritories, WEST_BOUNDARY_POINTS, 'west');
  buildSide(eastTerritories, EAST_BOUNDARY_POINTS, 'east');

  return out;
}

export const TERRITORY_GEOMETRY: Record<TerritoryId, TerritoryGeometry> = computeTerritoriesGeometry();

function computeRegionCentroids(): Record<RegionId, Point2D> {
  const out = {} as Record<RegionId, Point2D>;
  for (const region of REGION_LIST) {
    let totalArea = 0;
    let sumX = 0;
    let sumY = 0;
    for (const tid of region.territoryIds) {
      const geom = TERRITORY_GEOMETRY[tid];
      totalArea += geom.area;
      sumX += geom.centroid[0] * geom.area;
      sumY += geom.centroid[1] * geom.area;
    }
    out[region.id] =
      totalArea > 0
        ? [round1(sumX / totalArea), round1(sumY / totalArea)]
        : TERRITORY_GEOMETRY[region.territoryIds[0]].centroid;
  }
  return out;
}

export const REGION_CENTROIDS: Record<RegionId, Point2D> = computeRegionCentroids();

function computeInterRegionBorders(): string[] {
  interface EdgeOwner {
    regionId: RegionId;
    p1: Point2D;
    p2: Point2D;
  }

  const edgeMap = new Map<string, EdgeOwner[]>();

  for (const t of TERRITORY_LIST) {
    const pts = TERRITORY_GEOMETRY[t.id].points;
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % pts.length];
      const k1 = pointKey(p1);
      const k2 = pointKey(p2);
      if (k1 === k2) continue;
      const canonKey = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
      const list = edgeMap.get(canonKey);
      if (list) {
        list.push({ regionId: t.regionId, p1, p2 });
      } else {
        edgeMap.set(canonKey, [{ regionId: t.regionId, p1, p2 }]);
      }
    }
  }

  // Collect undirected inter-region edges and stitch contiguous chains
  const adj = new Map<string, Array<{ toKey: string; edgeId: number }>>();
  const pointsByKey = new Map<string, Point2D>();
  const edges: Array<{ k1: string; k2: string }> = [];

  for (const owners of edgeMap.values()) {
    if (owners.length !== 2) continue;
    if (owners[0].regionId === owners[1].regionId) continue;

    const { p1, p2 } = owners[0];
    const k1 = pointKey(p1);
    const k2 = pointKey(p2);
    pointsByKey.set(k1, p1);
    pointsByKey.set(k2, p2);

    const edgeId = edges.length;
    edges.push({ k1, k2 });

    const a1 = adj.get(k1) ?? [];
    a1.push({ toKey: k2, edgeId });
    adj.set(k1, a1);

    const a2 = adj.get(k2) ?? [];
    a2.push({ toKey: k1, edgeId });
    adj.set(k2, a2);
  }

  const used = new Set<number>();
  const paths: string[] = [];

  const traceChain = (startKey: string, firstEdgeId: number, firstNextKey: string) => {
    const chain: Point2D[] = [pointsByKey.get(startKey)!];
    used.add(firstEdgeId);
    let currKey = firstNextKey;
    chain.push(pointsByKey.get(currKey)!);

    while (true) {
      const neighbors = adj.get(currKey) ?? [];
      if (neighbors.length !== 2) break;
      const next = neighbors.find((n) => !used.has(n.edgeId));
      if (!next) break;
      used.add(next.edgeId);
      currKey = next.toKey;
      chain.push(pointsByKey.get(currKey)!);
    }

    paths.push(pointsToSvgPath(chain, false));
  };

  // Start from endpoints/junctions (degree !== 2) first for maximal continuous polylines
  for (const [k, neighbors] of adj.entries()) {
    if (neighbors.length === 2) continue;
    for (const n of neighbors) {
      if (!used.has(n.edgeId)) {
        traceChain(k, n.edgeId, n.toKey);
      }
    }
  }

  // Fallback for any closed loops
  for (const [k, neighbors] of adj.entries()) {
    for (const n of neighbors) {
      if (!used.has(n.edgeId)) {
        traceChain(k, n.edgeId, n.toKey);
      }
    }
  }

  return paths;
}

export const INTER_REGION_BORDERS: string[] = computeInterRegionBorders();

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function computeTerrainDecorPoints(): Record<TerritoryId, Point2D[]> {
  const out = {} as Record<TerritoryId, Point2D[]>;

  for (const t of TERRITORY_LIST) {
    const geom = TERRITORY_GEOMETRY[t.id];
    const poly = geom.points;
    const centroid = geom.centroid;
    const seedHash = hashId(t.id);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, y] of poly) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    const candidates: Array<{ pt: Point2D; edgeDist: number; tie: number }> = [];
    const seen = new Set<string>();

    const tryCandidate = (rawX: number, rawY: number, idxSalt: number) => {
      const pt: Point2D = [round1(rawX), round1(rawY)];
      const k = pointKey(pt);
      if (seen.has(k)) return;
      seen.add(k);

      if (!pointInPolygon(pt, poly)) return;
      const distFromCentroid = Math.hypot(pt[0] - centroid[0], pt[1] - centroid[1]);
      if (distFromCentroid < 26.5) return;

      const edgeDist = pointToPolylineDist(pt, poly, true);
      if (edgeDist < 2.2) return;

      const tie = ((seedHash + idxSalt * 2654435761) >>> 0) / 4294967295;
      candidates.push({ pt, edgeDist, tie });
    };

    // Grid sampling inside bounding box
    const steps = 18;
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    for (let gx = 1; gx < steps; gx++) {
      for (let gy = 1; gy < steps; gy++) {
        tryCandidate(minX + (gx / steps) * spanX, minY + (gy / steps) * spanY, gx * 31 + gy);
      }
    }

    // Radial vertex & edge-midpoint probes for narrow or angled territories
    for (let i = 0; i < poly.length; i++) {
      const v = poly[i];
      const next = poly[(i + 1) % poly.length];
      const mid: Point2D = [(v[0] + next[0]) / 2, (v[1] + next[1]) / 2];
      for (const r of [0.52, 0.68, 0.82]) {
        tryCandidate(
          centroid[0] + (v[0] - centroid[0]) * r,
          centroid[1] + (v[1] - centroid[1]) * r,
          1000 + i * 7 + Math.round(r * 100)
        );
        tryCandidate(
          centroid[0] + (mid[0] - centroid[0]) * r,
          centroid[1] + (mid[1] - centroid[1]) * r,
          2000 + i * 11 + Math.round(r * 100)
        );
      }
    }

    const targetCount = geom.area > 22000 ? 4 : geom.area > 12500 ? 3 : 2;
    const chosen: Point2D[] = [];

    if (candidates.length > 0) {
      // Pick best interior point first (preferring strong clearance from border)
      candidates.sort((a, b) => b.edgeDist - a.edgeDist || b.tie - a.tie);
      chosen.push(candidates[0].pt);

      while (chosen.length < targetCount && chosen.length < candidates.length) {
        let bestIdx = -1;
        let bestScore = -Infinity;

        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          let minSpacing = Infinity;
          for (const prev of chosen) {
            const d = Math.hypot(c.pt[0] - prev[0], c.pt[1] - prev[1]);
            if (d < minSpacing) minSpacing = d;
          }
          if (minSpacing < 14) continue;
          const score = Math.min(minSpacing, 42) + Math.min(c.edgeDist, 18) * 1.4 + c.tie * 0.25;
          if (score > bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }

        if (bestIdx === -1) {
          // Relax minimum spacing if territory is compact
          for (let i = 0; i < candidates.length; i++) {
            const c = candidates[i];
            let minSpacing = Infinity;
            for (const prev of chosen) {
              const d = Math.hypot(c.pt[0] - prev[0], c.pt[1] - prev[1]);
              if (d < minSpacing) minSpacing = d;
            }
            if (minSpacing < 6) continue;
            const score = minSpacing + c.edgeDist * 0.8 + c.tie * 0.1;
            if (score > bestScore) {
              bestScore = score;
              bestIdx = i;
            }
          }
        }

        if (bestIdx === -1) break;
        chosen.push(candidates[bestIdx].pt);
      }
    }

    out[t.id] = chosen;
  }

  return out;
}

export const TERRAIN_DECOR_POINTS: Record<TerritoryId, Point2D[]> = computeTerrainDecorPoints();

// Mohawk River / Erie Canal corridor flowing east to join Hudson at Cohoes/Waterford
const MOHAWK_LATLON: Point2D[] = [
  [42.93, -74.66],
  [42.91, -74.45],
  [42.94, -74.19],
  [42.85, -73.98],
  [42.80, -73.86],
  [42.78, -73.70],
];
export const MOHAWK_RIVER_PATH: string = pointsToSvgPath(densifyAndProject(MOHAWK_LATLON, false), false);

// Iconic lakes rendered as cartographic water features
export const LAKE_SHAPES: Array<{ name: string; pathD: string; labelPos: Point2D }> = [
  {
    name: 'Lake George',
    pathD: pointsToSvgPath(
      densifyAndProject(
        [
          [43.42, -73.70],
          [43.52, -73.65],
          [43.62, -73.58],
          [43.65, -73.54],
          [43.55, -73.56],
          [43.44, -73.65],
        ],
        true
      ),
      true
    ),
    labelPos: projectLatLon(43.55, -73.61),
  },
  {
    name: 'Great Sacandaga Lake',
    pathD: pointsToSvgPath(
      densifyAndProject(
        [
          [43.13, -74.24],
          [43.21, -74.14],
          [43.25, -74.06],
          [43.20, -74.04],
          [43.12, -74.14],
          [43.09, -74.22],
        ],
        true
      ),
      true
    ),
    labelPos: projectLatLon(43.16, -74.15),
  },
  {
    name: 'Saratoga Lake',
    pathD: pointsToSvgPath(
      densifyAndProject(
        [
          [43.02, -73.74],
          [43.06, -73.71],
          [43.04, -73.69],
          [42.99, -73.72],
        ],
        true
      ),
      true
    ),
    labelPos: projectLatLon(43.03, -73.72),
  },
];

// Highway overlays (Northway I-87 and Thruway I-90)
export const HIGHWAY_PATHS: Array<{ id: string; label: string; pathD: string }> = [
  {
    id: 'i87',
    label: 'I-87 Northway',
    pathD: pointsToSvgPath(
      densifyAndProject(
        [
          [42.16, -73.88],
          [42.42, -73.84],
          [42.66, -73.80],
          [42.86, -73.77],
          [43.08, -73.77],
          [43.32, -73.68],
          [43.56, -73.82],
        ],
        false
      ),
      false
    ),
  },
  {
    id: 'i90',
    label: 'I-90 Thruway',
    pathD: pointsToSvgPath(
      densifyAndProject(
        [
          [42.91, -74.66],
          [42.92, -74.20],
          [42.80, -73.95],
          [42.70, -73.79],
          [42.65, -73.74],
          [42.56, -73.64],
          [42.46, -73.38],
        ],
        false
      ),
      false
    ),
  },
];

// Unused import guard for TERRITORIES if needed for future extensions
void TERRITORIES;
