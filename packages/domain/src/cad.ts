import { type LengthUnit } from './units.js';
import { type Vec2, type BoundingBox2D } from './primitives.js';
import { type EntityId, type SourceDrawingId } from './ids.js';

export type SourceEntityType =
  | 'LINE'
  | 'LWPOLYLINE'
  | 'POLYLINE'
  | 'CIRCLE'
  | 'ARC'
  | 'TEXT'
  | 'MTEXT'
  | 'DIMENSION'
  | 'INSERT'
  | 'OTHER';

export interface LayerInfo {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly visible: boolean;
  readonly frozen?: boolean;
  readonly entityCount: number;
}

export interface LineGeometry {
  readonly type: 'LINE';
  readonly p1: Vec2;
  readonly p2: Vec2;
}

export interface PolylineGeometry {
  readonly type: 'POLYLINE';
  readonly points: readonly Vec2[];
  readonly closed: boolean;
  readonly bulges?: readonly number[];
}

export interface CircleGeometry {
  readonly type: 'CIRCLE';
  readonly center: Vec2;
  readonly radius: number;
}

export interface ArcGeometry {
  readonly type: 'ARC';
  readonly center: Vec2;
  readonly radius: number;
  readonly startAngle: number; // in radians
  readonly endAngle: number;   // in radians
}

export interface TextGeometry {
  readonly type: 'TEXT';
  readonly position: Vec2;
  readonly text: string;
  readonly height?: number;
  readonly rotation?: number; // in radians
}

export interface InsertGeometry {
  readonly type: 'INSERT';
  readonly position: Vec2;
  readonly blockName: string;
  readonly scale?: Vec2;
  readonly rotation?: number;
}

export interface GenericGeometry {
  readonly type: 'OTHER';
  readonly rawType: string;
  readonly position?: Vec2;
}

export type SourceGeometry =
  | LineGeometry
  | PolylineGeometry
  | CircleGeometry
  | ArcGeometry
  | TextGeometry
  | InsertGeometry
  | GenericGeometry;

export interface SourceEntity {
  readonly id: EntityId;
  readonly type: SourceEntityType;
  readonly layer: string;
  readonly color?: string;
  readonly geometry: SourceGeometry;
}

export interface ImportWarning {
  readonly code: string;
  readonly message: string;
  readonly entityType?: string;
  readonly count?: number;
}

export interface CadImportResult {
  readonly units: LengthUnit | 'unknown';
  readonly extents: BoundingBox2D;
  readonly layers: readonly LayerInfo[];
  readonly entities: readonly SourceEntity[];
  readonly warnings: readonly ImportWarning[];
  readonly sourceRef: string; // Hash or content identifier of original immutable file
  readonly scaleFactorToMetres: number; // Factor applied from drawing units to metres
}

/**
 * How a raster was captured. A single oblique drone photo contains perspective
 * distortion, so a uniform two-point scale is only an approximation. Plans and
 * orthomosaics are treated as orthographic.
 */
export type RasterSourceType = 'plan' | 'orthomosaic' | 'oblique-photo';

/** World-space placement of an embedded raster image (all dimensions in metres). */
export interface RasterPlacement {
  readonly center: Vec2;
  readonly widthMetres: number;
  readonly heightMetres: number;
  /** Rotation in radians, counter-clockwise in world space. */
  readonly rotation: number;
}

export interface RasterCalibration {
  readonly method: 'two-point';
  readonly p1: Vec2;
  readonly p2: Vec2;
  readonly measuredDistanceMetres: number;
  readonly knownDistanceMetres: number;
  readonly appliedScaleFactor: number;
  readonly calibratedAt: string; // ISO 8601
}

/**
 * An imported plan scan or drone orthomosaic embedded in the project file.
 * The image is stored as a data URL so a saved project remains portable without
 * a separate asset server.
 */
export interface RasterSource {
  readonly id: SourceDrawingId;
  readonly filename: string;
  readonly fileHash: string; // SHA-256 of the original file
  readonly mimeType: string;
  readonly dataUrl: string;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  readonly placement: RasterPlacement;
  readonly opacity: number;
  readonly visible?: boolean;
  readonly sourceType: RasterSourceType;
  readonly warnings: readonly ImportWarning[];
  readonly calibration?: RasterCalibration;
  readonly importedAt: string; // ISO 8601
}
