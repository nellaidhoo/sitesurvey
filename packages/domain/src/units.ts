/**
 * Real-world units are authoritative.
 * Internal storage unit is ALWAYS metres (Metre).
 * Convert to mm / cm / ft / in only at input and output boundaries.
 */

export type LengthUnit = 'm' | 'mm' | 'cm' | 'ft' | 'in';

export type Metre = number & { readonly __unit: unique symbol };
export type Millimetre = number & { readonly __unit: unique symbol };
export type Centimetre = number & { readonly __unit: unique symbol };
export type Foot = number & { readonly __unit: unique symbol };
export type Inch = number & { readonly __unit: unique symbol };

/** Conversion factors to metres (exact standards) */
export const METRES_PER_UNIT: Readonly<Record<LengthUnit, number>> = {
  m: 1.0,
  mm: 0.001,
  cm: 0.01,
  in: 0.0254,       // Exactly 25.4 mm
  ft: 0.3048,       // Exactly 12 * 25.4 mm = 0.3048 m
};

/** Convert any measurement in given unit to authoritative internal metres */
export function toMetres(value: number, unit: LengthUnit): Metre {
  const factor = METRES_PER_UNIT[unit];
  if (factor === undefined) {
    throw new Error(`Unsupported length unit: ${unit}`);
  }
  return (value * factor) as Metre;
}

/** Convert authoritative metres to target unit for display/export */
export function fromMetres(metres: Metre | number, targetUnit: LengthUnit): number {
  const factor = METRES_PER_UNIT[targetUnit];
  if (factor === undefined) {
    throw new Error(`Unsupported length unit: ${targetUnit}`);
  }
  return metres / factor;
}

/** Format length with appropriate unit label */
export function formatLength(
  metres: Metre | number,
  unit: LengthUnit = 'm',
  decimals: number = 3
): string {
  const converted = fromMetres(metres, unit);
  return `${converted.toFixed(decimals)} ${unit}`;
}

/** Human-readable unit names */
export const UNIT_LABELS: Readonly<Record<LengthUnit, string>> = {
  m: 'Metres (m)',
  mm: 'Millimetres (mm)',
  cm: 'Centimetres (cm)',
  ft: 'Feet (ft)',
  in: 'Inches (in)',
};
