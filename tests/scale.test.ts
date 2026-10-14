import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { DxfAdapter } from '@siteplan/cad-import';
import { distance, boundingBoxWidth, boundingBoxHeight } from '@siteplan/geometry';
import { TOLERANCES } from '@siteplan/domain';

describe('Scale and Fixture Verification', () => {
  const fixturesDir = path.resolve(__dirname, '../fixtures/drawings');
  const adapter = new DxfAdapter();

  it('imports simple-10m-line.dxf with exact 10.000 m dimension within 1 mm', async () => {
    const filePath = path.join(fixturesDir, 'simple-10m-line.dxf');
    const content = fs.readFileSync(filePath, 'utf-8');

    const result = await adapter.import(content, { filename: 'simple-10m-line.dxf' });

    expect(result.units).toBe('m');
    expect(result.entities.length).toBe(1);

    const line = result.entities[0]!;
    expect(line.geometry.type).toBe('LINE');
    if (line.geometry.type === 'LINE') {
      const len = distance(line.geometry.p1, line.geometry.p2);
      expect(Math.abs(len - 10.0)).toBeLessThan(TOLERANCES.DIMENSION_VALIDATION_METRES);
      expect(len).toBeCloseTo(10.0, 4);
    }
  });

  it('imports two-room-plan.dxf (in mm) and scales to 10.0 m x 4.0 m accurately', async () => {
    const filePath = path.join(fixturesDir, 'two-room-plan.dxf');
    const content = fs.readFileSync(filePath, 'utf-8');

    const result = await adapter.import(content, { filename: 'two-room-plan.dxf' });

    expect(result.units).toBe('mm');
    expect(result.scaleFactorToMetres).toBeCloseTo(0.001, 6);

    const width = boundingBoxWidth(result.extents);
    const height = boundingBoxHeight(result.extents);

    expect(Math.abs(width - 10.0)).toBeLessThan(TOLERANCES.DIMENSION_VALIDATION_METRES);
    expect(Math.abs(height - 4.0)).toBeLessThan(TOLERANCES.DIMENSION_VALIDATION_METRES);

    // Verify unsupported entity produces visible warning
    const solidWarning = result.warnings.find((w) => w.entityType === '3DSOLID');
    expect(solidWarning).toBeDefined();
    expect(solidWarning?.count).toBe(1);
    expect(solidWarning?.message).toContain('Unsupported entity type "3DSOLID"');
  });

  it('imports old-style POLYLINE with VERTEX...SEQEND (island contour)', async () => {
    const polylineDxf = `  0
SECTION
  2
HEADER
  9
$INSUNITS
 70
     6
  0
ENDSEC
  0
SECTION
  2
ENTITIES
  0
POLYLINE
  8
ISLAND_SHORELINE
 70
     1
  0
VERTEX
 10
1000.0
 20
1000.0
  0
VERTEX
 10
4000.0
 20
2000.0
  0
VERTEX
 10
3000.0
 20
5000.0
  0
VERTEX
 10
500.0
 20
3000.0
  0
SEQEND
  0
ENDSEC
  0
EOF`;

    const result = await adapter.import(polylineDxf, { filename: 'island.dxf' });
    expect(result.entities.length).toBe(1);
    const ent = result.entities[0]!;
    expect(ent.type).toBe('POLYLINE');
    if (ent.geometry.type === 'POLYLINE') {
      expect(ent.geometry.points.length).toBe(4);
      expect(ent.geometry.closed).toBe(true);
      expect(boundingBoxWidth(result.extents)).toBeCloseTo(3500.0, 3);
      expect(boundingBoxHeight(result.extents)).toBeCloseTo(4000.0, 3);
    }
  });

  it('supports known-distance scale calibration', async () => {
    const filePath = path.join(fixturesDir, 'simple-10m-line.dxf');
    const content = fs.readFileSync(filePath, 'utf-8');

    // Suppose user calibrated line to represent 25.0 metres instead of 10.0 metres
    const calibratedScale = 2.5; // 25 / 10
    const result = await adapter.import(content, {
      filename: 'simple-10m-line.dxf',
      customScaleFactor: calibratedScale,
    });

    const line = result.entities[0]!;
    if (line.geometry.type === 'LINE') {
      const len = distance(line.geometry.p1, line.geometry.p2);
      expect(len).toBeCloseTo(25.0, 4);
    }
  });
});
