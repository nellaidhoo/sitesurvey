import { type Vec2, type Segment, TOLERANCES } from '@siteplan/domain';
import { segmentIntersection } from './segments.js';
import { distance, vecSub, vecAdd, vecScale } from './vectors.js';

export interface WallOcclusionSegment {
  readonly segment: Segment;
  readonly blocksLight?: boolean;
  readonly attenuationDb?: number;
}

/** Normalize angle to [-PI, PI] */
function normalizeAngle(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Computes the 2D visibility polygon for a CCTV camera, accounting for wall occlusion.
 *
 * @param cameraPos World coordinates of camera in metres
 * @param orientationRad Facing angle in radians (0 = East, PI/2 = North)
 * @param fovHorizontalDeg Horizontal field of view in degrees (e.g. 90)
 * @param rangeMetres Observation range in metres
 * @param blockingSegments Line segments that block optical vision (e.g. opaque walls)
 * @returns Array of vertices forming the visible FOV polygon
 */
export function computeCctvVisibilityPolygon(
  cameraPos: Vec2,
  orientationRad: number,
  fovHorizontalDeg: number,
  rangeMetres: number,
  blockingSegments: readonly Segment[]
): Vec2[] {
  const halfFovRad = ((fovHorizontalDeg / 2) * Math.PI) / 180;
  const startAngle = orientationRad - halfFovRad;
  const endAngle = orientationRad + halfFovRad;

  // Collect candidate ray angles
  const candidateAngles: number[] = [];

  // 1. Uniform angular steps across the FOV cone (every 1.5 degrees)
  const steps = Math.max(16, Math.ceil((fovHorizontalDeg / 1.5)));
  for (let i = 0; i <= steps; i++) {
    candidateAngles.push(startAngle + (i / steps) * (endAngle - startAngle));
  }

  // 2. Specific rays towards wall endpoints that lie inside or near the FOV
  const eps = 0.0002;
  for (const seg of blockingSegments) {
    for (const pt of [seg.p1, seg.p2]) {
      const dx = pt.x - cameraPos.x;
      const dy = pt.y - cameraPos.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.01 && dist <= rangeMetres * 1.5) {
        const rawAngle = Math.atan2(dy, dx);
        // Find angle equivalent closest to orientationRad
        let diff = normalizeAngle(rawAngle - orientationRad);
        const endpointAngle = orientationRad + diff;

        if (endpointAngle >= startAngle - 0.05 && endpointAngle <= endAngle + 0.05) {
          const clamped = Math.max(startAngle, Math.min(endAngle, endpointAngle));
          candidateAngles.push(clamped);
          if (clamped - eps >= startAngle) candidateAngles.push(clamped - eps);
          if (clamped + eps <= endAngle) candidateAngles.push(clamped + eps);
        }
      }
    }
  }

  // Remove duplicates and sort by angle
  candidateAngles.sort((a, b) => a - b);
  const uniqueAngles: number[] = [];
  for (let i = 0; i < candidateAngles.length; i++) {
    const a = candidateAngles[i]!;
    if (i === 0 || a - uniqueAngles[uniqueAngles.length - 1]! > 1e-5) {
      uniqueAngles.push(a);
    }
  }

  // Cast each ray and find closest intersection
  const boundaryPoints: Vec2[] = [];

  for (const angle of uniqueAngles) {
    const dir: Vec2 = { x: Math.cos(angle), y: Math.sin(angle) };
    const maxRayPoint: Vec2 = {
      x: cameraPos.x + dir.x * rangeMetres,
      y: cameraPos.y + dir.y * rangeMetres,
    };
    const raySeg: Segment = { p1: cameraPos, p2: maxRayPoint };

    let closestDist = rangeMetres;
    let closestPt = maxRayPoint;

    for (const wallSeg of blockingSegments) {
      const hit = segmentIntersection(raySeg, wallSeg);
      if (hit.intersects && hit.point && hit.t1 !== undefined) {
        const hitDist = hit.t1 * rangeMetres;
        if (hitDist < closestDist) {
          closestDist = hitDist;
          closestPt = hit.point;
        }
      }
    }

    boundaryPoints.push(closestPt);
  }

  // Close the polygon back to camera origin
  return [cameraPos, ...boundaryPoints, cameraPos];
}

/**
 * Computes the attenuated Wi-Fi RF coverage boundary polygon.
 * Accounts for cumulative wall signal absorption (dB) using multi-wall log-distance path loss.
 *
 * @param apPos World coordinates of Wi-Fi AP in metres
 * @param baseRadiusMetres Free-space planning radius in metres
 * @param walls Wall segments with material attenuation values (in dB)
 * @param pathLossExponent Typical indoor path loss exponent (default 2.8)
 * @returns Array of vertices forming the attenuated coverage perimeter
 */
export function computeWifiAttenuationPolygon(
  apPos: Vec2,
  baseRadiusMetres: number,
  walls: readonly { segment: Segment; attenuationDb: number }[],
  pathLossExponent: number = 2.8
): Vec2[] {
  const candidateAngles: number[] = [];
  const rayCount = 90; // Every 4 degrees around 360

  for (let i = 0; i < rayCount; i++) {
    candidateAngles.push((i / rayCount) * Math.PI * 2);
  }

  // Add angles towards nearby wall endpoints for crisp corner indents
  const eps = 0.001;
  for (const w of walls) {
    for (const pt of [w.segment.p1, w.segment.p2]) {
      const dx = pt.x - apPos.x;
      const dy = pt.y - apPos.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.05 && dist <= baseRadiusMetres * 1.2) {
        let angle = Math.atan2(dy, dx);
        if (angle < 0) angle += Math.PI * 2;
        candidateAngles.push(angle);
        candidateAngles.push((angle - eps + Math.PI * 2) % (Math.PI * 2));
        candidateAngles.push((angle + eps) % (Math.PI * 2));
      }
    }
  }

  candidateAngles.sort((a, b) => a - b);
  const uniqueAngles: number[] = [];
  for (let i = 0; i < candidateAngles.length; i++) {
    const a = candidateAngles[i]!;
    if (i === 0 || a - uniqueAngles[uniqueAngles.length - 1]! > 1e-4) {
      uniqueAngles.push(a);
    }
  }

  const perimeterPoints: Vec2[] = [];

  for (const angle of uniqueAngles) {
    const dir: Vec2 = { x: Math.cos(angle), y: Math.sin(angle) };
    const maxRayPoint: Vec2 = {
      x: apPos.x + dir.x * baseRadiusMetres,
      y: apPos.y + dir.y * baseRadiusMetres,
    };
    const raySeg: Segment = { p1: apPos, p2: maxRayPoint };

    // Find all wall intersections along this ray
    const hits: { dist: number; attenuationDb: number }[] = [];

    for (const w of walls) {
      if (w.attenuationDb <= 0) continue;
      const hit = segmentIntersection(raySeg, w.segment);
      if (hit.intersects && hit.t1 !== undefined) {
        const d = hit.t1 * baseRadiusMetres;
        if (d > 0.05) {
          hits.push({ dist: d, attenuationDb: w.attenuationDb });
        }
      }
    }

    // Sort hits by distance from AP
    hits.sort((a, b) => a.dist - b.dist);

    let effectiveRadius = baseRadiusMetres;
    let accumulatedDb = 0;

    for (const hit of hits) {
      if (hit.dist < effectiveRadius) {
        accumulatedDb += hit.attenuationDb;
        // Range reduction formula: R_eff = R_0 * 10^(-Loss / (10 * n))
        const reductionFactor = Math.pow(10, -accumulatedDb / (10 * pathLossExponent));
        const attenuatedReach = baseRadiusMetres * reductionFactor;
        // Effective radius cannot be less than the wall position itself (signal penetrates or stops)
        effectiveRadius = Math.max(hit.dist * 0.05, Math.min(effectiveRadius, Math.max(hit.dist, attenuatedReach)));
      } else {
        break;
      }
    }

    perimeterPoints.push({
      x: apPos.x + dir.x * effectiveRadius,
      y: apPos.y + dir.y * effectiveRadius,
    });
  }

  return perimeterPoints;
}
