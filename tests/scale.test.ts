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
