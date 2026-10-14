import { type LengthUnit } from './units.js';
import { type Vec2, type BoundingBox2D } from './primitives.js';
import { type EntityId } from './ids.js';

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
