import {
  type LengthUnit,
  type Vec2,
  type SourceEntity,
  type LayerInfo,
  type ImportWarning,
  type BoundingBox2D,
  createId,
  asId,
  METRES_PER_UNIT,
  emptyBoundingBox,
} from '@siteplan/domain';
import { expandBoundingBoxPoint, boundingBoxFromPoints } from '@siteplan/geometry';
import { aciToHex } from './aci-colors.js';

export interface RawDxfPair {
  readonly code: number;
  readonly value: string;
}

/**
 * Parses ASCII DXF content into group code / value pairs.
 */
export function tokenizeDxf(content: string): RawDxfPair[] {
  const lines = content.split(/\r?\n/);
  const pairs: RawDxfPair[] = [];
  const len = lines.length;

  for (let i = 0; i < len - 1; i += 2) {
    const codeStr = lines[i]?.trim();
    if (!codeStr && i >= len - 2) break;
    const code = parseInt(codeStr ?? '', 10);
    const value = lines[i + 1]?.trim() ?? '';
    if (!isNaN(code)) {
      pairs.push({ code, value });
    }
  }

  return pairs;
}

/**
 * Maps AutoCAD $INSUNITS integer to standard domain LengthUnit.
 */
export function mapInsunitsToLengthUnit(insunits: number): LengthUnit | 'unknown' {
  switch (insunits) {
    case 1:
      return 'in';
    case 2:
      return 'ft';
    case 4:
      return 'mm';
    case 5:
      return 'cm';
    case 6:
      return 'm';
    default:
      return 'unknown';
  }
}

export interface ParsedDxfData {
  units: LengthUnit | 'unknown';
  layers: LayerInfo[];
  entities: SourceEntity[];
  warnings: ImportWarning[];
  extents: BoundingBox2D;
  scaleFactorToMetres: number;
}

/**
 * Parses tokenized DXF pairs into normalized domain representations.
 */
export function parseDxfPairs(
  pairs: readonly RawDxfPair[],
  overrideUnits?: LengthUnit,
  customScaleFactor?: number
): ParsedDxfData {
  let detectedInsunits: number | null = null;
  const layersMap = new Map<string, { name: string; colorIndex: number; visible: boolean }>();
  const unsupportedCounts = new Map<string, number>();
  const entities: SourceEntity[] = [];

  // Default '0' layer
  layersMap.set('0', { name: '0', colorIndex: 7, visible: true });

  let currentSection = '';
  let inTable = '';
  let i = 0;
  const total = pairs.length;

  while (i < total) {
    const pair = pairs[i]!;

    if (pair.code === 0 && pair.value === 'SECTION') {
      i++;
      if (i < total && pairs[i]!.code === 2) {
        currentSection = pairs[i]!.value;
      }
      i++;
      continue;
    }

    if (pair.code === 0 && pair.value === 'ENDSEC') {
      currentSection = '';
      i++;
      continue;
    }

    // 1. Header parsing ($INSUNITS)
    if (currentSection === 'HEADER') {
      if (pair.code === 9 && pair.value === '$INSUNITS') {
        i++;
        if (i < total && pairs[i]!.code === 70) {
          detectedInsunits = parseInt(pairs[i]!.value, 10);
        }
      }
      i++;
      continue;
    }

    // 2. Tables parsing (LAYERS)
    if (currentSection === 'TABLES') {
      if (pair.code === 0 && pair.value === 'TABLE') {
        i++;
        if (i < total && pairs[i]!.code === 2) {
          inTable = pairs[i]!.value;
        }
        i++;
        continue;
      }
      if (pair.code === 0 && pair.value === 'ENDTAB') {
        inTable = '';
        i++;
        continue;
      }

      if (inTable === 'LAYER' && pair.code === 0 && pair.value === 'LAYER') {
        let layerName = '';
        let colorIndex = 7;
        let isFrozen = false;
        i++;
        while (i < total && pairs[i]!.code !== 0) {
          const lPair = pairs[i]!;
          if (lPair.code === 2) layerName = lPair.value;
          else if (lPair.code === 62) {
            const rawCol = parseInt(lPair.value, 10);
            if (rawCol < 0) {
              isFrozen = true;
              colorIndex = Math.abs(rawCol);
            } else {
              colorIndex = rawCol;
            }
          }
          i++;
        }
        if (layerName) {
          layersMap.set(layerName, { name: layerName, colorIndex, visible: !isFrozen });
        }
        continue;
      }
      i++;
      continue;
    }

    // 3. Entities parsing
    if (currentSection === 'ENTITIES' && pair.code === 0) {
      const entityType = pair.value.toUpperCase();
      i++;

      // Collect entity properties until next entity (code 0)
      const entityPairs: RawDxfPair[] = [];
      while (i < total && pairs[i]!.code !== 0) {
        entityPairs.push(pairs[i]!);
        i++;
      }

      const layer = getPropString(entityPairs, 8) || '0';
      const colorCode = getPropInt(entityPairs, 62);
      const hexColor = colorCode !== null ? aciToHex(colorCode) : undefined;

      if (!layersMap.has(layer)) {
        layersMap.set(layer, { name: layer, colorIndex: 7, visible: true });
      }

      if (entityType === 'LINE') {
        const x1 = getPropFloat(entityPairs, 10) ?? 0;
        const y1 = getPropFloat(entityPairs, 20) ?? 0;
        const x2 = getPropFloat(entityPairs, 11) ?? 0;
        const y2 = getPropFloat(entityPairs, 21) ?? 0;

        entities.push({
          id: asId(createId('ent')),
          type: 'LINE',
          layer,
          color: hexColor,
          geometry: {
            type: 'LINE',
            p1: { x: x1, y: y1 },
            p2: { x: x2, y: y2 },
          },
        });
      } else if (entityType === 'LWPOLYLINE') {
        const flags = getPropInt(entityPairs, 70) ?? 0;
        const closed = (flags & 1) === 1;
        const points: Vec2[] = [];
        const bulges: number[] = [];

        let currentX: number | null = null;
        for (const ep of entityPairs) {
          if (ep.code === 10) {
            currentX = parseFloat(ep.value);
          } else if (ep.code === 20 && currentX !== null) {
            points.push({ x: currentX, y: parseFloat(ep.value) });
            currentX = null;
          } else if (ep.code === 42) {
            bulges.push(parseFloat(ep.value));
          }
        }

        if (points.length >= 2) {
          entities.push({
            id: asId(createId('ent')),
            type: 'LWPOLYLINE',
            layer,
            color: hexColor,
            geometry: {
              type: 'POLYLINE',
              points,
              closed,
              bulges: bulges.length > 0 ? bulges : undefined,
            },
          });
        }
      } else if (entityType === 'CIRCLE') {
        const cx = getPropFloat(entityPairs, 10) ?? 0;
        const cy = getPropFloat(entityPairs, 20) ?? 0;
        const radius = getPropFloat(entityPairs, 40) ?? 1;

        entities.push({
          id: asId(createId('ent')),
          type: 'CIRCLE',
          layer,
          color: hexColor,
          geometry: {
            type: 'CIRCLE',
            center: { x: cx, y: cy },
            radius,
          },
        });
      } else if (entityType === 'ARC') {
        const cx = getPropFloat(entityPairs, 10) ?? 0;
        const cy = getPropFloat(entityPairs, 20) ?? 0;
        const radius = getPropFloat(entityPairs, 40) ?? 1;
        const startDeg = getPropFloat(entityPairs, 50) ?? 0;
        const endDeg = getPropFloat(entityPairs, 51) ?? 360;

        entities.push({
          id: asId(createId('ent')),
          type: 'ARC',
          layer,
          color: hexColor,
          geometry: {
            type: 'ARC',
            center: { x: cx, y: cy },
            radius,
            startAngle: (startDeg * Math.PI) / 180,
            endAngle: (endDeg * Math.PI) / 180,
          },
        });
      } else if (entityType === 'TEXT' || entityType === 'MTEXT') {
        const px = getPropFloat(entityPairs, 10) ?? 0;
        const py = getPropFloat(entityPairs, 20) ?? 0;
        const text = getPropString(entityPairs, 1) ?? '';
        const height = getPropFloat(entityPairs, 40) ?? 1;
        const rotDeg = getPropFloat(entityPairs, 50) ?? 0;

        entities.push({
          id: asId(createId('ent')),
          type: entityType === 'TEXT' ? 'TEXT' : 'MTEXT',
          layer,
          color: hexColor,
          geometry: {
            type: 'TEXT',
            position: { x: px, y: py },
            text,
            height,
            rotation: (rotDeg * Math.PI) / 180,
          },
        });
      } else if (entityType === 'INSERT') {
        const px = getPropFloat(entityPairs, 10) ?? 0;
        const py = getPropFloat(entityPairs, 20) ?? 0;
        const blockName = getPropString(entityPairs, 2) ?? 'UNKNOWN';

        entities.push({
          id: asId(createId('ent')),
          type: 'INSERT',
          layer,
          color: hexColor,
          geometry: {
            type: 'INSERT',
            position: { x: px, y: py },
            blockName,
          },
        });
      } else if (entityType === 'ENDSEC') {
        currentSection = '';
        continue;
      } else {
        // Track unsupported entities for visible warnings
        unsupportedCounts.set(entityType, (unsupportedCounts.get(entityType) ?? 0) + 1);
      }

      continue;
    }

    i++;
  }

  // Determine units and scale factor to metres
  const detectedUnit: LengthUnit | 'unknown' =
    detectedInsunits !== null ? mapInsunitsToLengthUnit(detectedInsunits) : 'unknown';

  const finalUnit: LengthUnit | 'unknown' = overrideUnits ?? detectedUnit;

  let scaleFactor = 1.0;
  if (customScaleFactor !== undefined && customScaleFactor > 0) {
    scaleFactor = customScaleFactor;
  } else if (finalUnit !== 'unknown') {
    scaleFactor = METRES_PER_UNIT[finalUnit];
  }

  // Scale entities to authoritative metres and calculate extents
  let extents = emptyBoundingBox();
  const scaledEntities = entities.map((ent) => {
    const scaled = scaleEntity(ent, scaleFactor);
    updateExtentsForEntity(scaled, (pt) => {
      extents = expandBoundingBoxPoint(extents, pt);
    });
    return scaled;
  });

  // If no entities, set default bounding box
  if (scaledEntities.length === 0 || extents.min.x === Infinity) {
    extents = { min: { x: 0, y: 0 }, max: { x: 10, y: 10 } };
  }

  // Compute layer stats
  const layerStats = new Map<string, number>();
  for (const ent of scaledEntities) {
    layerStats.set(ent.layer, (layerStats.get(ent.layer) ?? 0) + 1);
  }

  const finalLayers: LayerInfo[] = [];
  for (const [name, info] of layersMap.entries()) {
    finalLayers.push({
      id: name,
      name,
      color: aciToHex(info.colorIndex),
      visible: info.visible,
      entityCount: layerStats.get(name) ?? 0,
    });
  }

  // Build visible warnings
  const warnings: ImportWarning[] = [];
  if (detectedUnit === 'unknown' && !overrideUnits && !customScaleFactor) {
    warnings.push({
      code: 'UNIT_UNSPECIFIED',
      message:
        'DXF has no $INSUNITS header variable. Units assumed as metres; please confirm or calibrate scale.',
    });
  }

  for (const [eType, count] of unsupportedCounts.entries()) {
    warnings.push({
      code: 'UNSUPPORTED_ENTITY',
      message: `Unsupported entity type "${eType}" was skipped (${count} occurrences).`,
      entityType: eType,
      count,
    });
  }

  return {
    units: finalUnit,
    layers: finalLayers,
    entities: scaledEntities,
    warnings,
    extents,
    scaleFactorToMetres: scaleFactor,
  };
}

function scaleEntity(entity: SourceEntity, factor: number): SourceEntity {
  if (Math.abs(factor - 1.0) < 1e-9) {
    return entity;
  }

  const geom = entity.geometry;
  if (geom.type === 'LINE') {
    return {
      ...entity,
      geometry: {
        ...geom,
        p1: { x: geom.p1.x * factor, y: geom.p1.y * factor },
        p2: { x: geom.p2.x * factor, y: geom.p2.y * factor },
      },
    };
  }

  if (geom.type === 'POLYLINE') {
    return {
      ...entity,
      geometry: {
        ...geom,
        points: geom.points.map((p) => ({ x: p.x * factor, y: p.y * factor })),
      },
    };
  }

  if (geom.type === 'CIRCLE') {
    return {
      ...entity,
      geometry: {
        ...geom,
        center: { x: geom.center.x * factor, y: geom.center.y * factor },
        radius: geom.radius * factor,
      },
    };
  }

  if (geom.type === 'ARC') {
    return {
      ...entity,
      geometry: {
        ...geom,
        center: { x: geom.center.x * factor, y: geom.center.y * factor },
        radius: geom.radius * factor,
      },
    };
  }

  if (geom.type === 'TEXT') {
    return {
      ...entity,
      geometry: {
        ...geom,
        position: { x: geom.position.x * factor, y: geom.position.y * factor },
        height: geom.height !== undefined ? geom.height * factor : undefined,
      },
    };
  }

  if (geom.type === 'INSERT') {
    return {
      ...entity,
      geometry: {
        ...geom,
        position: { x: geom.position.x * factor, y: geom.position.y * factor },
      },
    };
  }

  return entity;
}

function updateExtentsForEntity(entity: SourceEntity, addPoint: (pt: Vec2) => void): void {
  const g = entity.geometry;
  if (g.type === 'LINE') {
    addPoint(g.p1);
    addPoint(g.p2);
  } else if (g.type === 'POLYLINE') {
    for (const p of g.points) addPoint(p);
  } else if (g.type === 'CIRCLE' || g.type === 'ARC') {
    addPoint({ x: g.center.x - g.radius, y: g.center.y - g.radius });
    addPoint({ x: g.center.x + g.radius, y: g.center.y + g.radius });
  } else if (g.type === 'TEXT') {
    addPoint(g.position);
  } else if (g.type === 'INSERT') {
    addPoint(g.position);
  }
}

function getPropString(pairs: readonly RawDxfPair[], code: number): string | null {
  const p = pairs.find((x) => x.code === code);
  return p ? p.value : null;
}

function getPropInt(pairs: readonly RawDxfPair[], code: number): number | null {
  const s = getPropString(pairs, code);
  if (s === null) return null;
  const val = parseInt(s, 10);
  return isNaN(val) ? null : val;
}

function getPropFloat(pairs: readonly RawDxfPair[], code: number): number | null {
  const s = getPropString(pairs, code);
  if (s === null) return null;
  const val = parseFloat(s);
  return isNaN(val) ? null : val;
}
