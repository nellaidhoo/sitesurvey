/**
 * 2D and 3D spatial primitives.
 * Coordinates are always in authoritative metres in world space.
 */

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Segment {
  readonly p1: Vec2;
  readonly p2: Vec2;
}

export interface Polyline {
  readonly points: readonly Vec2[];
  readonly closed?: boolean;
}

export interface Polygon {
  readonly vertices: readonly Vec2[];
  readonly holes?: readonly (readonly Vec2[])[];
}

export interface BoundingBox2D {
  readonly min: Vec2;
  readonly max: Vec2;
}

export interface Transform2D {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly rotation: number; // in radians
}

/** Construct a 2D vector */
export function vec2(x: number, y: number): Vec2 {
  return { x, y };
}

/** Construct a 3D vector */
export function vec3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

/** Construct a 2D segment */
export function segment(p1: Vec2, p2: Vec2): Segment {
  return { p1, p2 };
}

/** Construct an empty / initial bounding box */
export function emptyBoundingBox(): BoundingBox2D {
  return {
    min: { x: Infinity, y: Infinity },
    max: { x: -Infinity, y: -Infinity },
  };
}
