import {
  type BoundingBox2D,
  type RasterCalibration,
  type RasterPlacement,
  type RasterSource,
  type Vec2,
} from '@siteplan/domain';

/**
 * Default starting scale for an unknown plan scan: 10 mm per image pixel.
 * This is only a rough placement; users are expected to run two-point
 * calibration immediately after import.
 */
export const DEFAULT_INITIAL_METRES_PER_PIXEL = 0.01;

export const MIN_RASTER_DIMENSION_METRES = 0.001;

export interface CreateRasterPlacementOptions {
  readonly center?: Vec2;
  readonly rotationDegrees?: number;
  readonly approxWidthMetres?: number;
}

/** Build a world-space placement for an image, preserving its pixel aspect ratio. */
export function createRasterPlacement(
  pixelWidth: number,
  pixelHeight: number,
  options: CreateRasterPlacementOptions = {}
): RasterPlacement {
  const safePixelWidth = Math.max(1, pixelWidth);
  const safePixelHeight = Math.max(1, pixelHeight);
  const aspect = safePixelHeight / safePixelWidth;
  const requestedWidth =
    options.approxWidthMetres && Number.isFinite(options.approxWidthMetres)
      ? options.approxWidthMetres
      : safePixelWidth * DEFAULT_INITIAL_METRES_PER_PIXEL;

  const widthMetres = Math.max(MIN_RASTER_DIMENSION_METRES, requestedWidth);
  const rotationDegrees = options.rotationDegrees ?? 0;
  const rotation = Number.isFinite(rotationDegrees)
    ? (rotationDegrees * Math.PI) / 180
    : 0;

  return {
    center: options.center ?? { x: 0, y: 0 },
    widthMetres,
    heightMetres: Math.max(MIN_RASTER_DIMENSION_METRES, widthMetres * aspect),
    rotation,
  };
}

/** Scale a raster placement around the world origin, matching vector calibration. */
export function scaleRasterPlacement(
  placement: RasterPlacement,
  ratio: number
): RasterPlacement {
  if (!Number.isFinite(ratio) || ratio <= 0) return placement;

  return {
    ...placement,
    center: {
      x: placement.center.x * ratio,
      y: placement.center.y * ratio,
    },
    widthMetres: placement.widthMetres * ratio,
    heightMetres: placement.heightMetres * ratio,
  };
}

/** The four world-space corners of a rotated raster, ordered TL, TR, BR, BL. */
export function getRasterCorners(placement: RasterPlacement): [Vec2, Vec2, Vec2, Vec2] {
  const halfWidth = placement.widthMetres / 2;
  const halfHeight = placement.heightMetres / 2;
  const cos = Math.cos(placement.rotation);
  const sin = Math.sin(placement.rotation);
  const { center } = placement;

  const rotate = (dx: number, dy: number): Vec2 => ({
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  });

  return [
    rotate(-halfWidth, halfHeight), // top-left (world +Y is up)
    rotate(halfWidth, halfHeight), // top-right
    rotate(halfWidth, -halfHeight), // bottom-right
    rotate(-halfWidth, -halfHeight), // bottom-left
  ];
}

/** Axis-aligned world bounds of a rotated raster. */
export function getRasterExtents(placement: RasterPlacement): BoundingBox2D {
  const corners = getRasterCorners(placement);
  return {
    min: {
      x: Math.min(...corners.map((p) => p.x)),
      y: Math.min(...corners.map((p) => p.y)),
    },
    max: {
      x: Math.max(...corners.map((p) => p.x)),
      y: Math.max(...corners.map((p) => p.y)),
    },
  };
}

/** Union of any number of optional bounding boxes. */
export function combineExtents(
  boxes: readonly (BoundingBox2D | undefined | null)[]
): BoundingBox2D | undefined {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const box of boxes) {
    if (!box) continue;
    if (
      !Number.isFinite(box.min.x) ||
      !Number.isFinite(box.min.y) ||
      !Number.isFinite(box.max.x) ||
      !Number.isFinite(box.max.y)
    ) {
      continue;
    }

    minX = Math.min(minX, box.min.x);
    minY = Math.min(minY, box.min.y);
    maxX = Math.max(maxX, box.max.x);
    maxY = Math.max(maxY, box.max.y);
  }

  if (minX === Infinity) return undefined;
  return { min: { x: minX, y: minY }, max: { x: maxX, y: maxY } };
}

export function getRasterDrawingExtents(
  rasters: readonly RasterSource[]
): BoundingBox2D | undefined {
  return combineExtents(
    rasters.filter((r) => r.visible !== false).map((r) => getRasterExtents(r.placement))
  );
}

export interface CreateCalibrationInput {
  readonly p1: Vec2;
  readonly p2: Vec2;
  readonly measuredDistanceMetres: number;
  readonly knownDistanceMetres: number;
  readonly ratio: number;
}

export function createRasterCalibration(
  input: CreateCalibrationInput,
  calibratedAt = new Date().toISOString()
): RasterCalibration {
  return {
    method: 'two-point',
    p1: input.p1,
    p2: input.p2,
    measuredDistanceMetres: input.measuredDistanceMetres,
    knownDistanceMetres: input.knownDistanceMetres,
    appliedScaleFactor: input.ratio,
    calibratedAt,
  };
}

/** Apply a two-point calibration ratio and record its provenance on the raster. */
export function calibrateRaster(
  raster: RasterSource,
  calibration: RasterCalibration
): RasterSource {
  return {
    ...raster,
    placement: scaleRasterPlacement(raster.placement, calibration.appliedScaleFactor),
    calibration: {
      ...calibration,
      // Preserve an earlier calibration chain in the recorded factor.
      appliedScaleFactor:
        calibration.appliedScaleFactor *
        (raster.calibration?.appliedScaleFactor ?? 1),
    },
  };
}
