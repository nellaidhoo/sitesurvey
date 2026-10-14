import { describe, it, expect } from 'vitest';
import {
  toMetres,
  fromMetres,
  formatLength,
  TOLERANCES,
  type LengthUnit,
} from '@siteplan/domain';

describe('Unit Conversion and Preservation', () => {
  const units: LengthUnit[] = ['m', 'mm', 'cm', 'ft', 'in'];

  it('converts exact known international standards to metres', () => {
    // 1 in = 0.0254 m
    expect(toMetres(1, 'in')).toBeCloseTo(0.0254, 6);
    // 1 ft = 0.3048 m
    expect(toMetres(1, 'ft')).toBeCloseTo(0.3048, 6);
    // 1000 mm = 1 m
    expect(toMetres(1000, 'mm')).toBeCloseTo(1.0, 6);
    // 100 cm = 1 m
    expect(toMetres(100, 'cm')).toBeCloseTo(1.0, 6);
    // 1 m = 1 m
    expect(toMetres(1, 'm')).toBeCloseTo(1.0, 6);
  });

  it('round-trips correctly across m, mm, cm, ft, in within 1 mm tolerance', () => {
    const testDistancesInMetres = [0.05, 0.5, 1.0, 2.5, 10.0, 100.0, 5280.0];

    for (const metres of testDistancesInMetres) {
      for (const unit of units) {
        const inTargetUnit = fromMetres(metres, unit);
        const backToMetres = toMetres(inTargetUnit, unit);

        // Difference must be well within dimension validation tolerance (1 mm = 0.001 m)
        const diff = Math.abs(metres - backToMetres);
        expect(diff).toBeLessThan(TOLERANCES.DIMENSION_VALIDATION_METRES);
        expect(diff).toBeLessThan(1e-6); // Floating-point precision check
      }
    }
  });

  it('formats lengths cleanly with units', () => {
    expect(formatLength(10.5, 'm', 2)).toBe('10.50 m');
    expect(formatLength(1.0, 'mm', 0)).toBe('1000 mm');
  });
});
