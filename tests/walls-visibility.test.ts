import { describe, it, expect } from 'vitest';
import { getWallMaterial, listWallMaterials } from '../packages/domain/src/materials';
import { computeCctvVisibilityPolygon, computeWifiAttenuationPolygon } from '../packages/geometry/src/visibility';
import { type Vec2 } from '../packages/domain/src/entities';
import { type Segment } from '../packages/geometry/src/types';

describe('Wall Materials & Attenuation', () => {
  it('provides standard materials with RF and optical attenuation', () => {
    const materials = listWallMaterials();
    expect(materials.length).toBeGreaterThanOrEqual(6);

    const concrete = getWallMaterial('concrete');
    expect(concrete.name).toContain('Concrete');
    expect(concrete.attenuation5GhzDb).toBeGreaterThan(10);
    expect(concrete.blocksLight).toBe(true);

    const glass = getWallMaterial('glass');
    expect(glass.blocksLight).toBe(false);
    expect(glass.attenuation24GhzDb).toBeLessThan(concrete.attenuation24GhzDb);
  });
});

describe('Occlusion & Field of View Raycasting', () => {
  it('occludes CCTV visibility behind an opaque wall', () => {
    const origin: Vec2 = { x: 0, y: 0 };
    const wallSegments: Segment[] = [
      { p1: { x: 5, y: -5 }, p2: { x: 5, y: 5 } },
    ];

    // Camera pointing at 0 radians (+X), 90 degree FOV, 20 metre range
    const poly = computeCctvVisibilityPolygon(origin, 0, 90, 20, wallSegments);
    expect(poly.length).toBeGreaterThan(3);

    // Verify rays along center (direction = 0, along +X) hit the wall at x=5
    const centerPoint = poly.find((pt) => Math.abs(pt.y) < 0.2 && pt.x > 0);
    expect(centerPoint).toBeDefined();
    expect(centerPoint!.x).toBeCloseTo(5, 1);
  });

  it('calculates multi-wall RF path loss contour', () => {
    const origin: Vec2 = { x: 0, y: 0 };
    const wallsWithAtten = [
      {
        segment: { p1: { x: 5, y: -10 }, p2: { x: 5, y: 10 } },
        attenuationDb: 12,
      },
    ];

    const poly = computeWifiAttenuationPolygon(origin, 25, wallsWithAtten, 3.0);
    expect(poly.length).toBeGreaterThan(10);

    // Ray passing through the 12 dB wall should have a reduced radius along +X compared to unblocked direction along -X
    const eastPoint = poly.find((pt) => Math.abs(pt.y) < 0.5 && pt.x > 0);
    const westPoint = poly.find((pt) => Math.abs(pt.y) < 0.5 && pt.x < 0);
    expect(eastPoint).toBeDefined();
    expect(westPoint).toBeDefined();
    expect(eastPoint!.x).toBeLessThan(Math.abs(westPoint!.x));
  });
});
