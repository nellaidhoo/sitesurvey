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
import { expandBoundingBoxPoint } from '@siteplan/geometry';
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

interface BlockDefinition {
  name: string;
  basePoint: Vec2;
  entities: SourceEntity[];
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
  const blocksMap = new Map<string, BlockDefinition>();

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

    // 3. BLOCKS section parsing
    if (currentSection === 'BLOCKS' && pair.code === 0 && pair.value === 'BLOCK') {
      i++;
      let blockName = '';
      let baseX = 0;
      let baseY = 0;

      while (i < total && pairs[i]!.code !== 0) {
        if (pairs[i]!.code === 2) blockName = pairs[i]!.value;
        else if (pairs[i]!.code === 10) baseX = parseFloat(pairs[i]!.value) || 0;
        else if (pairs[i]!.code === 20) baseY = parseFloat(pairs[i]!.value) || 0;
        i++;
      }

      const blockEntities: SourceEntity[] = [];

      while (i < total && !(pairs[i]!.code === 0 && pairs[i]!.value === 'ENDBLK')) {
        if (pairs[i]!.code === 0) {
          const bEntType = pairs[i]!.value.toUpperCase();
          i++;
          const bPairs: RawDxfPair[] = [];
          while (i < total && pairs[i]!.code !== 0) {
            bPairs.push(pairs[i]!);
            i++;
          }
          const parsedEnt = parseSingleEntity(bEntType, bPairs, layersMap);
          if (parsedEnt) {
            blockEntities.push(parsedEnt);
          }
        } else {
          i++;
        }
      }

      if (blockName) {
        blocksMap.set(blockName, {
          name: blockName,
          basePoint: { x: baseX, y: baseY },
          entities: blockEntities,
        });
      }
      continue;
    }

    // 4. ENTITIES section parsing
    if (currentSection === 'ENTITIES' && pair.code === 0) {
      const entityType = pair.value.toUpperCase();
      i++;

      // Special handling for old-style POLYLINE followed by VERTEX ... SEQEND
      if (entityType === 'POLYLINE') {
        const polyPairs: RawDxfPair[] = [];
        while (i < total && pairs[i]!.code !== 0) {
          polyPairs.push(pairs[i]!);
          i++;
        }

        const layer = getPropString(polyPairs, 8) || '0';
        const colorCode = getPropInt(polyPairs, 62);
        const hexColor = getEntityColor(colorCode, layer, layersMap);
        const flags = getPropInt(polyPairs, 70) ?? 0;
        const closed = (flags & 1) === 1;

        const points: Vec2[] = [];
        const bulges: number[] = [];

        // Read VERTEX entities until SEQEND
        while (i < total) {
          if (pairs[i]!.code === 0 && pairs[i]!.value.toUpperCase() === 'VERTEX') {
            i++;
            const vPairs: RawDxfPair[] = [];
            while (i < total && pairs[i]!.code !== 0) {
              vPairs.push(pairs[i]!);
              i++;
            }
            const vx = getPropFloat(vPairs, 10);
            const vy = getPropFloat(vPairs, 20);
            const vBulge = getPropFloat(vPairs, 42);
            if (vx !== null && vy !== null) {
              points.push({ x: vx, y: vy });
              if (vBulge !== null) bulges.push(vBulge);
            }
          } else if (pairs[i]!.code === 0 && pairs[i]!.value.toUpperCase() === 'SEQEND') {
            i++;
            while (i < total && pairs[i]!.code !== 0) i++;
            break;
          } else if (pairs[i]!.code === 0) {
            // Next entity started without explicit SEQEND
            break;
          } else {
            i++;
          }
        }

        if (points.length >= 2) {
          entities.push({
            id: asId(createId('ent')),
            type: 'POLYLINE',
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
        continue;
      }

      // Collect entity properties until next entity (code 0)
      const entityPairs: RawDxfPair[] = [];
      while (i < total && pairs[i]!.code !== 0) {
        entityPairs.push(pairs[i]!);
        i++;
      }

      const layer = getPropString(entityPairs, 8) || '0';
      const colorCode = getPropInt(entityPairs, 62);
      const hexColor = getEntityColor(colorCode, layer, layersMap);

      if (!layersMap.has(layer)) {
        layersMap.set(layer, { name: layer, colorIndex: 7, visible: true });
      }

      // Parse standard entity
      const parsed = parseSingleEntity(entityType, entityPairs, layersMap);
      if (parsed) {
        // If INSERT, expand block definition if available
        if (parsed.type === 'INSERT' && parsed.geometry.type === 'INSERT') {
          const blk = blocksMap.get(parsed.geometry.blockName);
          if (blk && blk.entities.length > 0) {
            const pos = parsed.geometry.position;
            const sx = parsed.geometry.scale?.x ?? 1;
            const sy = parsed.geometry.scale?.y ?? 1;
            const rot = parsed.geometry.rotation ?? 0;
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);

            for (const bEnt of blk.entities) {
              const transformed = transformEntity(bEnt, pos, sx, sy, cos, sin, layer);
              if (transformed) {
                entities.push(transformed);
              }
            }
          }
        }
        entities.push(parsed);
      } else if (entityType === 'ENDSEC') {
        currentSection = '';
        continue;
      } else {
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

function getEntityColor(
  colorCode: number | null,
  layerName: string,
  layersMap: Map<string, { name: string; colorIndex: number; visible: boolean }>
): string {
  // If color is ByLayer (256 or null), look up layer color
  if (colorCode === null || colorCode === 256 || colorCode === 0) {
    const layer = layersMap.get(layerName);
    const code = layer?.colorIndex ?? 7;
    return aciToHex(code);
  }
  return aciToHex(colorCode);
}

function parseSingleEntity(
  entityType: string,
  pairs: readonly RawDxfPair[],
  layersMap: Map<string, { name: string; colorIndex: number; visible: boolean }>
): SourceEntity | null {
  const layer = getPropString(pairs, 8) || '0';
  const colorCode = getPropInt(pairs, 62);
  const hexColor = getEntityColor(colorCode, layer, layersMap);

  if (entityType === 'LINE') {
    const x1 = getPropFloat(pairs, 10) ?? 0;
    const y1 = getPropFloat(pairs, 20) ?? 0;
    const x2 = getPropFloat(pairs, 11) ?? 0;
    const y2 = getPropFloat(pairs, 21) ?? 0;
    return {
      id: asId(createId('ent')),
      type: 'LINE',
      layer,
      color: hexColor,
      geometry: {
        type: 'LINE',
        p1: { x: x1, y: y1 },
        p2: { x: x2, y: y2 },
      },
    };
  }

  if (entityType === 'LWPOLYLINE') {
    const flags = getPropInt(pairs, 70) ?? 0;
    const closed = (flags & 1) === 1;
    const points: Vec2[] = [];
    const bulges: number[] = [];

    let currentX: number | null = null;
    for (const ep of pairs) {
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
      return {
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
      };
    }
  }

  // SPLINE entity
  if (entityType === 'SPLINE') {
    const flags = getPropInt(pairs, 70) ?? 0;
    const closed = (flags & 1) === 1;
    const controlPoints: Vec2[] = [];
    const fitPoints: Vec2[] = [];

    let curX: number | null = null;
    let curFitX: number | null = null;

    for (const p of pairs) {
      if (p.code === 10) curX = parseFloat(p.value);
      else if (p.code === 20 && curX !== null) {
        controlPoints.push({ x: curX, y: parseFloat(p.value) });
        curX = null;
      } else if (p.code === 11) curFitX = parseFloat(p.value);
      else if (p.code === 21 && curFitX !== null) {
        fitPoints.push({ x: curFitX, y: parseFloat(p.value) });
        curFitX = null;
      }
    }

    const pts = fitPoints.length >= 2 ? fitPoints : controlPoints;
    if (pts.length >= 2) {
      return {
        id: asId(createId('ent')),
        type: 'POLYLINE',
        layer,
        color: hexColor,
        geometry: {
          type: 'POLYLINE',
          points: pts,
          closed,
        },
      };
    }
  }

  // HATCH boundary paths
  if (entityType === 'HATCH') {
    const points: Vec2[] = [];
    let curX: number | null = null;

    for (const p of pairs) {
      if (p.code === 10) curX = parseFloat(p.value);
      else if (p.code === 20 && curX !== null) {
        points.push({ x: curX, y: parseFloat(p.value) });
        curX = null;
      }
    }

    if (points.length >= 3) {
      return {
        id: asId(createId('ent')),
        type: 'POLYLINE',
        layer,
        color: hexColor,
        geometry: {
          type: 'POLYLINE',
          points,
          closed: true,
        },
      };
    }
  }

  // 3DFACE / SOLID / TRACE
  if (entityType === '3DFACE' || entityType === 'SOLID' || entityType === 'TRACE') {
    const x1 = getPropFloat(pairs, 10) ?? 0;
    const y1 = getPropFloat(pairs, 20) ?? 0;
    const x2 = getPropFloat(pairs, 11) ?? 0;
    const y2 = getPropFloat(pairs, 21) ?? 0;
    const x3 = getPropFloat(pairs, 12) ?? 0;
    const y3 = getPropFloat(pairs, 22) ?? 0;
    const x4 = getPropFloat(pairs, 13);
    const y4 = getPropFloat(pairs, 23);

    const points: Vec2[] = [
      { x: x1, y: y1 },
      { x: x2, y: y2 },
      { x: x3, y: y3 },
    ];
    if (x4 !== null && y4 !== null && (x4 !== x3 || y4 !== y3)) {
      points.push({ x: x4, y: y4 });
    }

    return {
      id: asId(createId('ent')),
      type: 'POLYLINE',
      layer,
      color: hexColor,
      geometry: {
        type: 'POLYLINE',
        points,
        closed: true,
      },
    };
  }

  // ELLIPSE
  if (entityType === 'ELLIPSE') {
    const cx = getPropFloat(pairs, 10) ?? 0;
    const cy = getPropFloat(pairs, 20) ?? 0;
    const mx = getPropFloat(pairs, 11) ?? 1;
    const my = getPropFloat(pairs, 21) ?? 0;
    const ratio = getPropFloat(pairs, 40) ?? 1;

    const majorLen = Math.hypot(mx, my);
    const majorAngle = Math.atan2(my, mx);
    const minorLen = majorLen * ratio;

    const points: Vec2[] = [];
    const segments = 36;
    for (let k = 0; k <= segments; k++) {
      const theta = (k / segments) * Math.PI * 2;
      const ex = majorLen * Math.cos(theta);
      const ey = minorLen * Math.sin(theta);
      const rx = ex * Math.cos(majorAngle) - ey * Math.sin(majorAngle);
      const ry = ex * Math.sin(majorAngle) + ey * Math.cos(majorAngle);
      points.push({ x: cx + rx, y: cy + ry });
    }

    return {
      id: asId(createId('ent')),
      type: 'POLYLINE',
      layer,
      color: hexColor,
      geometry: {
        type: 'POLYLINE',
        points,
        closed: true,
      },
    };
  }

  if (entityType === 'CIRCLE') {
    const cx = getPropFloat(pairs, 10) ?? 0;
    const cy = getPropFloat(pairs, 20) ?? 0;
    const radius = getPropFloat(pairs, 40) ?? 1;
    return {
      id: asId(createId('ent')),
      type: 'CIRCLE',
      layer,
      color: hexColor,
      geometry: {
        type: 'CIRCLE',
        center: { x: cx, y: cy },
        radius,
      },
    };
  }

  if (entityType === 'ARC') {
    const cx = getPropFloat(pairs, 10) ?? 0;
    const cy = getPropFloat(pairs, 20) ?? 0;
    const radius = getPropFloat(pairs, 40) ?? 1;
    const startDeg = getPropFloat(pairs, 50) ?? 0;
    const endDeg = getPropFloat(pairs, 51) ?? 360;
    return {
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
    };
  }

  if (entityType === 'TEXT' || entityType === 'MTEXT') {
    const px = getPropFloat(pairs, 10) ?? 0;
    const py = getPropFloat(pairs, 20) ?? 0;
    const text = getPropString(pairs, 1) ?? '';
    const height = getPropFloat(pairs, 40) ?? 1;
    const rotDeg = getPropFloat(pairs, 50) ?? 0;
    return {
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
    };
  }

  if (entityType === 'INSERT') {
    const px = getPropFloat(pairs, 10) ?? 0;
    const py = getPropFloat(pairs, 20) ?? 0;
    const blockName = getPropString(pairs, 2) ?? 'UNKNOWN';
    const sx = getPropFloat(pairs, 41) ?? 1;
    const sy = getPropFloat(pairs, 42) ?? 1;
    const rotDeg = getPropFloat(pairs, 50) ?? 0;
    return {
      id: asId(createId('ent')),
      type: 'INSERT',
      layer,
      color: hexColor,
      geometry: {
        type: 'INSERT',
        position: { x: px, y: py },
        blockName,
        scale: { x: sx, y: sy },
        rotation: (rotDeg * Math.PI) / 180,
      },
    };
  }

  return null;
}

function transformEntity(
  ent: SourceEntity,
  offset: Vec2,
  sx: number,
  sy: number,
  cos: number,
  sin: number,
  layerOverride?: string
): SourceEntity | null {
  const layer = layerOverride || ent.layer;
  const geom = ent.geometry;

  const tf = (p: Vec2): Vec2 => {
    const x = p.x * sx;
    const y = p.y * sy;
    return {
      x: x * cos - y * sin + offset.x,
      y: x * sin + y * cos + offset.y,
    };
  };

  if (geom.type === 'LINE') {
    return {
      id: asId(createId('ent')),
      type: 'LINE',
      layer,
      color: ent.color,
      geometry: {
        type: 'LINE',
        p1: tf(geom.p1),
        p2: tf(geom.p2),
      },
    };
  }

  if (geom.type === 'POLYLINE') {
    return {
      id: asId(createId('ent')),
      type: 'POLYLINE',
      layer,
      color: ent.color,
      geometry: {
        type: 'POLYLINE',
        points: geom.points.map(tf),
        closed: geom.closed,
      },
    };
  }

  if (geom.type === 'CIRCLE') {
    return {
      id: asId(createId('ent')),
      type: 'CIRCLE',
      layer,
      color: ent.color,
      geometry: {
        type: 'CIRCLE',
        center: tf(geom.center),
        radius: geom.radius * Math.max(Math.abs(sx), Math.abs(sy)),
      },
    };
  }

  if (geom.type === 'TEXT') {
    return {
      id: asId(createId('ent')),
      type: 'TEXT',
      layer,
      color: ent.color,
      geometry: {
        type: 'TEXT',
        position: tf(geom.position),
        text: geom.text,
        height: geom.height,
      },
    };
  }

  return null;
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
