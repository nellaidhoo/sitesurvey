import { toMetres, type Metre } from './units.js';

/**
 * Coordinate conventions and authoritative tolerance defaults.
 *
 * Coordinate Convention:
 * - Right-handed Cartesian
 * - +X is East (metres)
 * - +Y is North (metres)
 * - +Z is Up (metres elevation)
 */

export const COORDINATE_CONVENTION = {
  handedness: 'right-handed' as const,
  axisX: 'East (+X)',
  axisY: 'North (+Y)',
  axisZ: 'Up (+Z)',
};

export const TOLERANCES = {
  /** Two geometry vertices closer than this are treated as joined (0.5 mm = 0.0005 m) */
  GEOMETRY_JOIN_METRES: toMetres(0.5, 'mm'),

  /** Dimension measurements validated within 1 mm (0.001 m) */
  DIMENSION_VALIDATION_METRES: toMetres(1.0, 'mm'),

  /** Default snapping radius in physical space (50 mm = 0.05 m) */
  SNAP_DISTANCE_METRES: toMetres(50, 'mm'),

  /** Floating-point equivalence epsilon (1 micro-metre = 1e-6 m) */
  EPSILON: 1e-6,
} as const;
