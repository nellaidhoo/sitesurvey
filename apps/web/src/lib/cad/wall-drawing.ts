import { type Vec2 } from '@siteplan/domain';

/**
 * Constrain a wall endpoint to the nearest right angle (horizontal or vertical)
 * measured from the wall start point. The dominant axis of the raw point wins.
 */
export function constrainToRightAngle(origin: Vec2, point: Vec2): Vec2 {
  const dx = point.x - origin.x;
  const dy = point.y - origin.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return { x: point.x, y: origin.y };
  }
  return { x: origin.x, y: point.y };
}

/**
 * Unit direction from `origin` towards `target`. Falls back to +X when the two
 * points are effectively the same so typed lengths always produce a wall.
 */
export function wallDirection(origin: Vec2, target: Vec2): Vec2 {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-9) {
    return { x: 1, y: 0 };
  }
  return { x: dx / length, y: dy / length };
}

/**
 * Endpoint for a wall of `lengthMetres`, drawn from `origin` towards `target`.
 * Used for keyboard-entered wall lengths.
 */
export function endpointAtDistance(
  origin: Vec2,
  target: Vec2,
  lengthMetres: number
): Vec2 {
  const direction = wallDirection(origin, target);
  return {
    x: origin.x + direction.x * lengthMetres,
    y: origin.y + direction.y * lengthMetres,
  };
}
