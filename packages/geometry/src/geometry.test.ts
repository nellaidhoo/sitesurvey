import { describe, it, expect } from 'vitest';
import {
  distance,
  pointToSegmentDistance,
  closestPointOnSegment,
  segmentIntersection,
  polygonArea,
  polygonCentroid,
  isPointInPolygon,
  worldToScreen,
  screenToWorld,
} from './index.js';

describe('Geometry Engine', () => {
  it('calculates point-to-segment distance and closest point projection accurately', () => {
    const seg = { p1: { x: 0, y: 0 }, p2: { x: 10, y: 0 } };

    // Point perpendicular to middle
    const query1 = { x: 5, y: 5 };
    expect(pointToSegmentDistance(query1, seg)).toBeCloseTo(5.0, 6);
    expect(closestPointOnSegment(query1, seg).point).toEqual({ x: 5, y: 0 });

    // Point beyond end
    const query2 = { x: 15, y: 0 };
    expect(pointToSegmentDistance(query2, seg)).toBeCloseTo(5.0, 6);
    expect(closestPointOnSegment(query2, seg).point).toEqual({ x: 10, y: 0 });
  });

  it('detects 2D segment intersections', () => {
    const seg1 = { p1: { x: 0, y: 0 }, p2: { x: 10, y: 10 } };
    const seg2 = { p1: { x: 0, y: 10 }, p2: { x: 10, y: 0 } };

    const result = segmentIntersection(seg1, seg2);
    expect(result.intersects).toBe(true);
    expect(result.point?.x).toBeCloseTo(5.0, 6);
    expect(result.point?.y).toBeCloseTo(5.0, 6);
  });

  it('calculates polygon area and centroid', () => {
    // 10m x 10m square
    const square = {
      vertices: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
    };

    expect(polygonArea(square)).toBeCloseTo(100.0, 6);
    const center = polygonCentroid(square.vertices);
    expect(center.x).toBeCloseTo(5.0, 6);
    expect(center.y).toBeCloseTo(5.0, 6);
  });

  it('tests point-in-polygon with holes', () => {
    const polyWithHole = {
      vertices: [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
        { x: 20, y: 20 },
        { x: 0, y: 20 },
      ],
      holes: [
        [
          { x: 5, y: 5 },
          { x: 15, y: 5 },
          { x: 15, y: 15 },
          { x: 5, y: 15 },
        ],
      ],
    };

    // Point in body
    expect(isPointInPolygon({ x: 2, y: 2 }, polyWithHole)).toBe(true);
    // Point in hole
    expect(isPointInPolygon({ x: 10, y: 10 }, polyWithHole)).toBe(false);
    // Point outside
    expect(isPointInPolygon({ x: 25, y: 25 }, polyWithHole)).toBe(false);
  });

  it('inverts camera screen-to-world and world-to-screen transforms losslessly', () => {
    const camera = { x: 50.0, y: 30.0, zoom: 20.0 }; // 20 px / metre
    const viewport = { width: 1920, height: 1080 };

    const worldPoint = { x: 62.5, y: 45.2 };
    const screenPoint = worldToScreen(worldPoint, camera, viewport);
    const backToWorld = screenToWorld(screenPoint, camera, viewport);

    expect(backToWorld.x).toBeCloseTo(worldPoint.x, 6);
    expect(backToWorld.y).toBeCloseTo(worldPoint.y, 6);
  });
});
