import { type Vec2, type BoundingBox2D, emptyBoundingBox } from '@siteplan/domain';

export function createBoundingBox(min: Vec2, max: Vec2): BoundingBox2D {
  return {
    min: { x: Math.min(min.x, max.x), y: Math.min(min.y, max.y) },
    max: { x: Math.max(min.x, max.x), y: Math.max(min.y, max.y) },
  };
}

export function expandBoundingBoxPoint(box: BoundingBox2D, point: Vec2): BoundingBox2D {
  return {
    min: {
      x: Math.min(box.min.x, point.x),
      y: Math.min(box.min.y, point.y),
    },
    max: {
      x: Math.max(box.max.x, point.x),
      y: Math.max(box.max.y, point.y),
    },
  };
}

export function boundingBoxFromPoints(points: readonly Vec2[]): BoundingBox2D {
  if (points.length === 0) {
    return { min: { x: 0, y: 0 }, max: { x: 0, y: 0 } };
  }
  let box = emptyBoundingBox();
  for (const pt of points) {
    box = expandBoundingBoxPoint(box, pt);
  }
  return box;
}

export function unionBoundingBoxes(a: BoundingBox2D, b: BoundingBox2D): BoundingBox2D {
  return {
    min: {
      x: Math.min(a.min.x, b.min.x),
      y: Math.min(a.min.y, b.min.y),
    },
    max: {
      x: Math.max(a.max.x, b.max.x),
      y: Math.max(a.max.y, b.max.y),
    },
  };
}

export function isPointInBoundingBox(point: Vec2, box: BoundingBox2D): boolean {
  return (
    point.x >= box.min.x &&
    point.x <= box.max.x &&
    point.y >= box.min.y &&
    point.y <= box.max.y
  );
}

export function boundingBoxWidth(box: BoundingBox2D): number {
  return Math.max(0, box.max.x - box.min.x);
}

export function boundingBoxHeight(box: BoundingBox2D): number {
  return Math.max(0, box.max.y - box.min.y);
}

export function boundingBoxCenter(box: BoundingBox2D): Vec2 {
  return {
    x: (box.min.x + box.max.x) / 2,
    y: (box.min.y + box.max.y) / 2,
  };
}
