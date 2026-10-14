import { type Vec2 } from '@siteplan/domain';

export function vecAdd(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function vecSub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function vecScale(v: Vec2, scalar: number): Vec2 {
  return { x: v.x * scalar, y: v.y * scalar };
}

export function vecDot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

/** 2D cross product: a.x * b.y - a.y * b.x */
export function vecCross2D(a: Vec2, b: Vec2): number {
  return a.x * b.y - a.y * b.x;
}

export function vecLengthSq(v: Vec2): number {
  return v.x * v.x + v.y * v.y;
}

export function vecLength(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distanceSq(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function vecNormalize(v: Vec2): Vec2 {
  const len = vecLength(v);
  if (len < 1e-12) return { x: 0, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

/** Angle of vector in radians (-PI to PI) */
export function vecAngle(v: Vec2): number {
  return Math.atan2(v.y, v.x);
}
