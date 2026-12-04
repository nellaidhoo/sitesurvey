import { describe, expect, it } from 'vitest';
import {
  asId,
  createId,
  toMetres,
  type Project,
  type RasterSource,
} from '@siteplan/domain';
import { serializeProject, deserializeProject } from '@siteplan/persistence';
import {
  calibrateRaster,
  combineExtents,
  createRasterCalibration,
  createRasterPlacement,
  getRasterExtents,
  scaleRasterPlacement,
} from '../apps/web/src/lib/raster/placement';

function makeRaster(): RasterSource {
  return {
    id: asId(createId('dwg')),
    filename: 'site-plan.webp',
    fileHash: 'abc123',
    mimeType: 'image/webp',
    dataUrl: 'data:image/webp;base64,AAAA',
    pixelWidth: 4000,
    pixelHeight: 3000,
    placement: createRasterPlacement(4000, 3000, {
      approxWidthMetres: 40,
    }),
    opacity: 1,
    visible: true,
    sourceType: 'plan',
    warnings: [],
    importedAt: new Date('2026-01-01T00:00:00.000Z').toISOString(),
  };
}

describe('raster placement and calibration', () => {
  it('preserves the pixel aspect ratio and creates world bounds', () => {
    const placement = createRasterPlacement(4000, 3000, {
      approxWidthMetres: 40,
      center: { x: 10, y: 5 },
    });

    expect(placement.widthMetres).toBe(40);
    expect(placement.heightMetres).toBe(30);
    expect(placement.center).toEqual({ x: 10, y: 5 });

    const extents = getRasterExtents(placement);
    expect(extents.min).toEqual({ x: -10, y: -10 });
    expect(extents.max).toEqual({ x: 30, y: 20 });
  });

  it('computes rotated axis-aligned bounds', () => {
    const placement = createRasterPlacement(4000, 3000, {
      approxWidthMetres: 40,
      rotationDegrees: 90,
    });
    const extents = getRasterExtents(placement);

    expect(extents.max.x - extents.min.x).toBeCloseTo(30, 6);
    expect(extents.max.y - extents.min.y).toBeCloseTo(40, 6);
  });

  it('scales placement around the origin and records calibration provenance', () => {
    const raster = makeRaster();
    const calibration = createRasterCalibration(
      {
        p1: { x: 0, y: 0 },
        p2: { x: 10, y: 0 },
        measuredDistanceMetres: 10,
        knownDistanceMetres: 25,
        ratio: 2.5,
      },
      '2026-01-02T00:00:00.000Z'
    );

    const calibrated = calibrateRaster(raster, calibration);
    expect(calibrated.placement.widthMetres).toBe(100);
    expect(calibrated.placement.heightMetres).toBe(75);
    expect(calibrated.calibration?.appliedScaleFactor).toBe(2.5);
    expect(calibrated.calibration?.calibratedAt).toBe('2026-01-02T00:00:00.000Z');

    const second = calibrateRaster(
      calibrated,
      createRasterCalibration({
        p1: { x: 0, y: 0 },
        p2: { x: 20, y: 0 },
        measuredDistanceMetres: 20,
        knownDistanceMetres: 40,
        ratio: 2,
      })
    );
    expect(second.placement.widthMetres).toBe(200);
    expect(second.calibration?.appliedScaleFactor).toBe(5);
  });

  it('combines vector and raster extents while ignoring missing bounds', () => {
    const combined = combineExtents([
      undefined,
      { min: { x: -5, y: -2 }, max: { x: 5, y: 2 } },
      { min: { x: 0, y: -10 }, max: { x: 8, y: 10 } },
    ]);

    expect(combined).toEqual({
      min: { x: -5, y: -10 },
      max: { x: 8, y: 10 },
    });
    expect(scaleRasterPlacement(makeRaster().placement, 2).widthMetres).toBe(80);
  });

  it('round-trips embedded raster metadata through the project file', () => {
    const raster = makeRaster();
    const project: Project = {
      schemaVersion: 1,
      id: asId(createId('prj')),
      metadata: {
        name: 'Raster Persistence Test',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        defaultUnit: 'm',
      },
      sites: [
        {
          id: asId(createId('ste')),
          name: 'Main Site',
          buildings: [
            {
              id: asId(createId('bld')),
              name: 'Building A',
              floors: [
                {
                  id: asId(createId('flr')),
                  name: 'Ground Floor',
                  elevation: toMetres(0, 'm'),
                  height: toMetres(3.5, 'm'),
                  sourceDrawings: [],
                  rasters: [raster],
                  walls: [],
                  openings: [],
                  rooms: [],
                },
              ],
            },
          ],
        },
      ],
    };

    const reopened = deserializeProject(serializeProject(project));
    const restored = reopened.sites[0]?.buildings[0]?.floors[0]?.rasters?.[0];

    expect(restored).toBeDefined();
    expect(restored?.dataUrl).toBe(raster.dataUrl);
    expect(restored?.filename).toBe('site-plan.webp');
    expect(restored?.placement.widthMetres).toBe(40);
    expect(restored?.sourceType).toBe('plan');
  });
});
