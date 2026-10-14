import { type Vec2, type Segment, TOLERANCES } from '@siteplan/domain';
import { distance, vecSub, vecDot, vecLengthSq, vecScale, vecAdd } from './vectors.js';

export function segmentLength(seg: Segment): number {
  return distance(seg.p1, seg.p2);
}

/** Closest point on segment to a query point, clamped to [0, 1] parameter */
export function closestPointOnSegment(point: Vec2, seg: Segment): { point: Vec2; t: number } {
  const d = vecSub(seg.p2, seg.p1);
  const lenSq = vecLengthSq(d);

  if (lenSq < 1e-12) {
    return { point: seg.p1, t: 0 };
  }

  const v = vecSub(point, seg.p1);
  const t = Math.max(0, Math.min(1, vecDot(v, d) / lenSq));
  const proj = vecAdd(seg.p1, vecScale(d, t));

  return { point: proj, t };
}

/** Distance from point to segment in metres */
export function pointToSegmentDistance(point: Vec2, seg: Segment): number {
  const { point: closest } = closestPointOnSegment(point, seg);
  return distance(point, closest);
}

export interface SegmentIntersectionResult {
  readonly intersects: boolean;
  readonly point?: Vec2;
  readonly t1?: number; // 0..1 parameter along seg1
  readonly t2?: number; // 0..1 parameter along seg2
  readonly parallel?: boolean;
}

/**
 * Robust 2D segment-segment intersection test.
 */
export function segmentIntersection(
  seg1: Segment,
  seg2: Segment,
  epsilon: number = TOLERANCES.EPSILON
): SegmentIntersectionResult {
  const p = seg1.p1;
  const r = vecSub(seg1.p2, seg1.p1);
  const q = seg2.p1;
  const s = vecSub(seg2.p2, seg2.p1);

  const rxs = r.x * s.y - r.y * s.x;
  const qpxr = (q.x - p.x) * r.y - (q.y - p.y) * r.x;

  if (Math.abs(rxs) < epsilon) {
    // Parallel or collinear
    return { intersects: false, parallel: true };
  }

  const t = ((q.x - p.x) * s.y - (q.y - p.y) * s.x) / rxs;
  const u = qpxr / rxs;

  if (t >= -epsilon && t <= 1 + epsilon && u >= -epsilon && u <= 1 + epsilon) {
    const clampedT = Math.max(0, Math.min(1, t));
    const pt: Vec2 = {
      x: p.x + clampedT * r.x,
      y: p.y + clampedT * r.y,
    };
    return {
      intersects: true,
      point: pt,
      t1: clampedT,
      t2: Math.max(0, Math.min(1, u)),
      parallel: false,
    };
  }

  return { intersects: false, parallel: false };
}
