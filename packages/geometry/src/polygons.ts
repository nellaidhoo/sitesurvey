import { type Vec2, type Polygon, type Polyline } from '@siteplan/domain';
import { distance } from './vectors.js';

/**
 * Computes polygon signed area using the Shoelace formula.
 * Positive = counter-clockwise, Negative = clockwise.
 */
export function polygonSignedArea(vertices: readonly Vec2[]): number {
  const n = vertices.length;
  if (n < 3) return 0;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const vi = vertices[i]!;
    const vj = vertices[j]!;
    area += vi.x * vj.y - vj.x * vi.y;
  }
  return area / 2;
}

/** Computes absolute area of polygon (subtracting holes if present) in square metres */
export function polygonArea(poly: Polygon): number {
  let totalArea = Math.abs(polygonSignedArea(poly.vertices));
  if (poly.holes && poly.holes.length > 0) {
    for (const hole of poly.holes) {
      totalArea -= Math.abs(polygonSignedArea(hole));
    }
  }
  return Math.max(0, totalArea);
}

/** Computes perimeter of a polyline or polygon in metres */
export function polylineLength(polyline: Polyline | { points: readonly Vec2[]; closed?: boolean }): number {
  const pts = polyline.points;
  if (pts.length < 2) return 0;
  let length = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    length += distance(pts[i]!, pts[i + 1]!);
  }
  if (polyline.closed && pts.length > 2) {
    length += distance(pts[pts.length - 1]!, pts[0]!);
  }
  return length;
}

/**
 * Standard ray-casting point-in-polygon test.
 * Returns true if the point is strictly inside the ring.
 */
export function isPointInRing(point: Vec2, ring: readonly Vec2[]): boolean {
  let inside = false;
  const n = ring.length;
  if (n < 3) return false;

  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[i]!.x;
    const yi = ring[i]!.y;
    const xj = ring[j]!.x;
    const yj = ring[j]!.y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;

    if (intersect) {
      inside = !inside;
    }
  }

  return inside;
}

/** Checks whether a point is inside a polygon (inside outer boundary and outside all holes) */
export function isPointInPolygon(point: Vec2, polygon: Polygon): boolean {
  if (!isPointInRing(point, polygon.vertices)) {
    return false;
  }

  if (polygon.holes && polygon.holes.length > 0) {
    for (const hole of polygon.holes) {
      if (isPointInRing(point, hole)) {
        return false; // Inside a hole means outside polygon
      }
    }
  }

  return true;
}

/** Computes centroid (center of mass) of polygon vertices */
export function polygonCentroid(vertices: readonly Vec2[]): Vec2 {
  const n = vertices.length;
  if (n === 0) return { x: 0, y: 0 };
  if (n === 1) return { ...vertices[0]! };
  if (n === 2) return { x: (vertices[0]!.x + vertices[1]!.x) / 2, y: (vertices[0]!.y + vertices[1]!.y) / 2 };

  let cx = 0;
  let cy = 0;
  let signedArea = 0;

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const vi = vertices[i]!;
    const vj = vertices[j]!;
    const a = vi.x * vj.y - vj.x * vi.y;
    signedArea += a;
    cx += (vi.x + vj.x) * a;
    cy += (vi.y + vj.y) * a;
  }

  signedArea *= 0.5;
  if (Math.abs(signedArea) < 1e-12) {
    // Fallback to arithmetic mean
    let sumX = 0;
    let sumY = 0;
    for (const v of vertices) {
      sumX += v.x;
      sumY += v.y;
    }
    return { x: sumX / n, y: sumY / n };
  }

  return {
    x: cx / (6 * signedArea),
    y: cy / (6 * signedArea),
  };
}
