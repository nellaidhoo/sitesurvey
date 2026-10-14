import { type Vec2 } from '@siteplan/domain';

export interface Camera2D {
  /** World X coordinate at center of viewport (in metres) */
  readonly x: number;
  /** World Y coordinate at center of viewport (in metres) */
  readonly y: number;
  /** Zoom level in screen pixels per metre */
  readonly zoom: number;
}

export interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Projects world coordinate (metres, right-handed Y-up) to screen canvas pixel (Y-down).
 */
export function worldToScreen(
  worldPoint: Vec2,
  camera: Camera2D,
  viewport: ViewportSize
): Vec2 {
  const cx = viewport.width / 2;
  const cy = viewport.height / 2;

  return {
    x: cx + (worldPoint.x - camera.x) * camera.zoom,
    y: cy - (worldPoint.y - camera.y) * camera.zoom, // Invert Y because screen Y goes down
  };
}

/**
 * Unprojects screen canvas pixel (Y-down) back to physical world coordinate (metres, Y-up).
 */
export function screenToWorld(
  screenPoint: Vec2,
  camera: Camera2D,
  viewport: ViewportSize
): Vec2 {
  const cx = viewport.width / 2;
  const cy = viewport.height / 2;

  return {
    x: camera.x + (screenPoint.x - cx) / camera.zoom,
    y: camera.y - (screenPoint.y - cy) / camera.zoom, // Invert Y
  };
}

/**
 * Converts a physical distance in metres to screen pixels at current zoom level.
 */
export function metresToPixels(metres: number, zoom: number): number {
  return metres * zoom;
}

/**
 * Converts screen pixels to physical distance in metres at current zoom level.
 */
export function pixelsToMetres(pixels: number, zoom: number): number {
  return pixels / zoom;
}
