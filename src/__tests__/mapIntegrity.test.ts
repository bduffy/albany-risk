import { describe, expect, it } from 'vitest';
import {
  getHudsonXAtY,
  pointInPolygon,
  projectLatLon,
  TERRITORY_GEOMETRY,
} from '../data/mapGeometry';
import { REGION_LIST, REGIONS } from '../data/regions';
import { TERRITORIES, TERRITORY_IDS, TERRITORY_LIST } from '../data/territories';
import { CountyId, TerritoryId } from '../types/game';

const ALL_11_COUNTIES: CountyId[] = [
  'albany',
  'rensselaer',
  'schenectady',
  'saratoga',
  'warren',
  'washington',
  'fulton',
  'montgomery',
  'schoharie',
  'greene',
  'columbia',
];

describe('Map & Territory Integrity', () => {
  it('has exactly 35 territories across 7 regions (5 per region)', () => {
    expect(TERRITORY_LIST).toHaveLength(35);
    expect(TERRITORY_IDS).toHaveLength(35);
    expect(REGION_LIST).toHaveLength(7);

    const seenInRegions = new Set<TerritoryId>();
    for (const region of REGION_LIST) {
      expect(region.territoryIds).toHaveLength(5);
      for (const tid of region.territoryIds) {
        expect(TERRITORIES[tid]).toBeDefined();
        expect(TERRITORIES[tid].regionId).toBe(region.id);
        expect(seenInRegions.has(tid)).toBe(false);
        seenInRegions.add(tid);
      }
    }

    expect(seenInRegions.size).toBe(35);
    for (const t of TERRITORY_LIST) {
      expect(REGIONS[t.regionId].territoryIds).toContain(t.id);
    }
  });

  it('covers all 11 Capital District counties', () => {
    const coveredCounties = new Set<CountyId>(TERRITORY_LIST.map((t) => t.county));
    expect(coveredCounties.size).toBe(11);
    for (const county of ALL_11_COUNTIES) {
      expect(coveredCounties.has(county)).toBe(true);
    }
  });

  it('has symmetric neighbors, symmetric riverCrossings, no self-loops, and riverCrossings subset of neighbors', () => {
    const errors: string[] = [];

    for (const t of TERRITORY_LIST) {
      if (t.neighbors.includes(t.id)) {
        errors.push(`${t.id} has self-loop in neighbors`);
      }
      if (t.riverCrossings.includes(t.id)) {
        errors.push(`${t.id} has self-loop in riverCrossings`);
      }
      if (new Set(t.neighbors).size !== t.neighbors.length) {
        errors.push(`${t.id} has duplicate neighbors`);
      }
      if (new Set(t.riverCrossings).size !== t.riverCrossings.length) {
        errors.push(`${t.id} has duplicate riverCrossings`);
      }

      for (const neighborId of t.neighbors) {
        const neighbor = TERRITORIES[neighborId];
        if (!neighbor) {
          errors.push(`${t.id} references unknown neighbor ${neighborId}`);
        } else if (!neighbor.neighbors.includes(t.id)) {
          errors.push(`asymmetric neighbor: ${t.id}.neighbors includes ${neighborId}, but ${neighborId}.neighbors does not include ${t.id}`);
        }
      }

      for (const crossingId of t.riverCrossings) {
        if (!t.neighbors.includes(crossingId)) {
          errors.push(`${t.id}.riverCrossings includes ${crossingId}, which is not in ${t.id}.neighbors`);
        }
        const crossing = TERRITORIES[crossingId];
        if (!crossing) {
          errors.push(`${t.id} references unknown riverCrossing ${crossingId}`);
        } else if (!crossing.riverCrossings.includes(t.id)) {
          errors.push(`asymmetric riverCrossing: ${t.id}.riverCrossings includes ${crossingId}, but ${crossingId}.riverCrossings does not include ${t.id}`);
        }
      }
    }

    expect(errors).toEqual([]);
  });

  it('forms a single connected graph reachable via BFS from albany', () => {
    const visited = new Set<TerritoryId>(['albany']);
    const queue: TerritoryId[] = ['albany'];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const neighborId of TERRITORIES[curr].neighbors) {
        if (!visited.has(neighborId)) {
          visited.add(neighborId);
          queue.push(neighborId);
        }
      }
    }

    expect(visited.size).toBe(35);
    for (const tid of TERRITORY_IDS) {
      expect(visited.has(tid)).toBe(true);
    }
  });

  it('has 35 valid positive-area polygons with finite centroids inside each polygon', () => {
    expect(Object.keys(TERRITORY_GEOMETRY)).toHaveLength(35);

    for (const t of TERRITORY_LIST) {
      const geom = TERRITORY_GEOMETRY[t.id];
      expect(geom).toBeDefined();
      expect(geom.id).toBe(t.id);
      expect(geom.points.length).toBeGreaterThanOrEqual(3);
      expect(geom.pathD.length).toBeGreaterThan(0);
      expect(Number.isFinite(geom.area)).toBe(true);
      expect(geom.area).toBeGreaterThan(0);

      const [cx, cy] = geom.centroid;
      expect(Number.isFinite(cx)).toBe(true);
      expect(Number.isFinite(cy)).toBe(true);
      expect(pointInPolygon(geom.centroid, geom.points)).toBe(true);
    }
  });

  it('places west seeds/centroids left of getHudsonXAtY and east seeds/centroids right of getHudsonXAtY', () => {
    for (const t of TERRITORY_LIST) {
      const seed = projectLatLon(t.lat, t.lon);
      const geom = TERRITORY_GEOMETRY[t.id];
      const hudsonAtSeedY = getHudsonXAtY(seed[1]);
      const hudsonAtCentroidY = getHudsonXAtY(geom.centroid[1]);

      if (t.hudsonSide === 'west') {
        expect(seed[0]).toBeLessThan(hudsonAtSeedY);
        expect(geom.centroid[0]).toBeLessThan(hudsonAtCentroidY);
      } else {
        expect(seed[0]).toBeGreaterThan(hudsonAtSeedY);
        expect(geom.centroid[0]).toBeGreaterThan(hudsonAtCentroidY);
      }
    }
  });
});
