import { type LengthUnit, type SourceEntity, type LayerInfo, type Vec2, type BoundingBox2D } from '@siteplan/domain';

export type CadTool = 'select' | 'pan' | 'measure' | 'calibrate' | 'wall';

export interface ViewportState {
  camera: {
    x: number; // World X in metres
    y: number; // World Y in metres
    zoom: number; // pixels per metre
  };
  displayUnit: LengthUnit;
  activeTool: CadTool;
}

export interface MeasurementItem {
  id: string;
  p1: Vec2;
  p2: Vec2;
  distanceMetres: number;
}

export interface CalibrationState {
  active: boolean;
  p1?: Vec2;
  p2?: Vec2;
  measuredMetres?: number;
}

export interface ViewportAction {
  type: 'zoomIn' | 'zoomOut' | 'zoomExtents';
  timestamp: number;
}
