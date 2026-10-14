/**
 * AutoCAD Color Index (ACI) mapping to Hex RGB.
 * 1: Red, 2: Yellow, 3: Green, 4: Cyan, 5: Blue, 6: Magenta, 7: White/Black
 */

const STANDARD_ACI_COLORS: Readonly<Record<number, string>> = {
  1: '#FF0000', // Red
  2: '#FFFF00', // Yellow
  3: '#00FF00', // Green
  4: '#00FFFF', // Cyan
  5: '#0000FF', // Blue
  6: '#FF00FF', // Magenta
  7: '#FFFFFF', // White / Black depending on background
  8: '#808080', // Dark grey
  9: '#C0C0C0', // Light grey
};

export function aciToHex(colorIndex: number): string {
  if (colorIndex in STANDARD_ACI_COLORS) {
    return STANDARD_ACI_COLORS[colorIndex]!;
  }
  // Default fallback for CAD lines
  return '#94A3B8'; // Slate 400
}
