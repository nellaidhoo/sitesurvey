import { type ProjectId, type SiteId, type BuildingId, type FloorId, type WallId, type RoomId, type OpeningId, type SourceDrawingId } from './ids.js';
import { type LengthUnit, type Metre } from './units.js';
import { type Vec2, type Segment, type Polygon, type BoundingBox2D } from './primitives.js';
import { type LayerInfo, type SourceEntity, type ImportWarning, type RasterSource } from './cad.js';
import { type ComponentInstance, type ComponentDefinition } from './components.js';

export interface SourceDrawing {
  readonly id: SourceDrawingId;
  readonly filename: string;
  readonly fileHash: string; // SHA-256
  readonly originalUnits: LengthUnit | 'unknown';
  readonly scaleFactorToMetres: number;
  readonly extents: BoundingBox2D;
  readonly layers: readonly LayerInfo[];
  readonly entities: readonly SourceEntity[];
  readonly warnings: readonly ImportWarning[];
  readonly importedAt: string; // ISO 8601
}

export interface Wall {
  readonly id: WallId;
  readonly segment: Segment; // start & end in metres
  readonly thickness: Metre; // in metres
  readonly height: Metre;    // in metres
  readonly materialId?: string;
  readonly provenance?: 'cad_import' | 'manual' | 'detected';
  readonly layer?: string;
}

export interface Opening {
  readonly id: OpeningId;
  readonly wallId: WallId;
  readonly type: 'door' | 'window' | 'opening';
  readonly positionOnWall: number; // 0..1 parameter along wall segment
  readonly width: Metre;
  readonly height: Metre;
}

export interface Room {
  readonly id: RoomId;
  readonly name: string;
  readonly boundary: Polygon; // vertices in metres
  readonly areaSquareMetres: number;
  readonly ceilingHeight?: Metre;
}

export interface Floor {
  readonly id: FloorId;
  readonly name: string;
  readonly elevation: Metre; // base elevation Z in metres
  readonly height: Metre;    // floor-to-ceiling height in metres
  readonly sourceDrawings: readonly SourceDrawing[];
  /** Embedded plan scans / orthomosaics drawn beneath vector geometry. */
  readonly rasters?: readonly RasterSource[];
  readonly walls: readonly Wall[];
  readonly openings: readonly Opening[];
  readonly rooms: readonly Room[];
  readonly components?: readonly ComponentInstance[];
}

export interface Building {
  readonly id: BuildingId;
  readonly name: string;
  readonly floors: readonly Floor[];
}

export interface Site {
  readonly id: SiteId;
  readonly name: string;
  readonly buildings: readonly Building[];
}

export interface SurveyorDetails {
  /** Name shown in the printed title block. */
  readonly name?: string;
  readonly company?: string;
  readonly registration?: string;
  readonly contact?: string;
}

export interface SurveySheetDetails {
  readonly title?: string;
  readonly notes?: string;
  readonly surveyor?: SurveyorDetails;
}

export interface ProjectMetadata {
  readonly name: string;
  readonly description?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly defaultUnit: LengthUnit;
  /** Editable print-sheet fields, saved with the project. */
  readonly sheet?: SurveySheetDetails;
}

export interface Project {
  readonly schemaVersion: number;
  readonly id: ProjectId;
  readonly metadata: ProjectMetadata;
  readonly sites: readonly Site[];
  readonly customComponentDefinitions?: readonly ComponentDefinition[];
}
