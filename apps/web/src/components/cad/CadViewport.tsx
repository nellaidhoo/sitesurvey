'use client';

import React, {
  useRef,
  useEffect,
  useState,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from 'react';
import {
  type Vec2,
  type SourceEntity,
  type LayerInfo,
  type LengthUnit,
  type BoundingBox2D,
  type ComponentInstance,
  type ComponentDefinition,
  type Wall,
  type Metre,
  type RasterSource,
  getComponentDefinition,
  getWallMaterial,
  listWallMaterials,
  formatLength,
  createId,
  asId,
  toMetres,
  fromMetres,
} from '@siteplan/domain';
import {
  worldToScreen,
  screenToWorld,
  distance,
  pointToSegmentDistance,
  computeCctvVisibilityPolygon,
  computeWifiAttenuationPolygon,
  type Camera2D,
  type ViewportSize,
} from '@siteplan/geometry';
import { type CadTool, type MeasurementItem, type ViewportAction } from './types';
import { type OverlayOptions } from './OverlayPanel';
import {
  constrainToRightAngle,
  endpointAtDistance,
} from '../../lib/cad/wall-drawing';
import { Maximize2, RotateCw } from 'lucide-react';

/** Endpoints closer than this (metres) are treated as a shared wall corner. */
const WALL_CORNER_TOLERANCE = 1e-3;

interface CadViewportProps {
  entities: SourceEntity[];
  layers: LayerInfo[];
  hiddenLayerIds: Set<string>;
  overlays: OverlayOptions;
  activeTool: CadTool;
  displayUnit: LengthUnit;
  extents?: BoundingBox2D;
  selectedEntityId?: string | null;
  viewportAction?: ViewportAction | null;

  // Components support
  components?: ComponentInstance[];
  customDefinitions?: readonly ComponentDefinition[];
  selectedComponentId?: string | null;
  placingDefinition?: ComponentDefinition | null;
  onSelectComponent?: (instance: ComponentInstance | null) => void;
  onPlaceComponent?: (instance: ComponentInstance) => void;
  onUpdateComponent?: (instance: ComponentInstance) => void;
  onDeleteComponent?: (id: string) => void;
  onCancelPlacing?: () => void;

  // Walls support
  walls?: Wall[];
  selectedWallId?: string | null;
  onSelectWall?: (wall: Wall | null) => void;
  onAddWall?: (wall: Wall) => void;
  onUpdateWall?: (wall: Wall) => void;
  onDeleteWall?: (id: string) => void;
  activeWallMaterialId?: string;
  onActiveWallMaterialChange?: (materialId: string) => void;
  activeWallHeightMetres?: Metre;
  onActiveWallHeightChange?: (heightMetres: Metre) => void;

  onSelectEntity?: (entity: SourceEntity | null) => void;
  onCalibrationPointsReady?: (p1: Vec2, p2: Vec2, measuredMetres: number) => void;

  // Measure tool annotations (controlled by the parent so undo/redo covers them)
  measurements?: MeasurementItem[];
  onMeasurementsChange?: (measurements: MeasurementItem[]) => void;

  // Imported plan images / drone orthomosaics
  rasters?: readonly RasterSource[];
}

export interface CadViewportHandle {
  captureCanvasImage: (theme?: 'light' | 'dark') => string;
}

export const CadViewport = forwardRef<CadViewportHandle, CadViewportProps>(({
  entities,
  layers,
  hiddenLayerIds,
  overlays,
  activeTool,
  displayUnit,
  extents,
  selectedEntityId,
  viewportAction,
  components = [],
  customDefinitions = [],
  selectedComponentId = null,
  placingDefinition = null,
  onSelectComponent,
  onPlaceComponent,
  onUpdateComponent,
  onDeleteComponent,
  onCancelPlacing,
  walls = [],
  selectedWallId = null,
  onSelectWall,
  onAddWall,
  onUpdateWall,
  onDeleteWall,
  activeWallMaterialId = 'drywall',
  onActiveWallMaterialChange,
  activeWallHeightMetres = toMetres(3.0, 'm'),
  onActiveWallHeightChange,
  onSelectEntity,
  onCalibrationPointsReady,
  measurements: controlledMeasurements,
  onMeasurementsChange,
  rasters = [],
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Camera state
  const [camera, setCamera] = useState<Camera2D>({ x: 0, y: 0, zoom: 10 });
  const [cursorWorld, setCursorWorld] = useState<Vec2>({ x: 0, y: 0 });

  // Imported raster images are decoded once and cached by drawing id
  const rasterImageCache = useRef(
    new Map<string, { dataUrl: string; image: HTMLImageElement }>()
  );
  const [rasterImageRevision, setRasterImageRevision] = useState(0);

  useEffect(() => {
    const seen = new Set<string>();

    for (const raster of rasters) {
      seen.add(raster.id);
      const cached = rasterImageCache.current.get(raster.id);
      if (cached?.dataUrl === raster.dataUrl) continue;

      const image = new Image();
      image.decoding = 'async';
      image.onload = () => setRasterImageRevision((revision) => revision + 1);
      image.onerror = () =>
        console.warn(`[SitePlan] Could not decode raster "${raster.filename}".`);
      image.src = raster.dataUrl;

      rasterImageCache.current.set(raster.id, {
        dataUrl: raster.dataUrl,
        image,
      });
    }

    for (const key of Array.from(rasterImageCache.current.keys())) {
      if (!seen.has(key)) rasterImageCache.current.delete(key);
    }
  }, [rasters]);

  // Mouse interaction state
  const isDragging = useRef(false);
  const dragMode = useRef<
    'pan' | 'move_component' | 'rotate_component' | 'move_wall_node' | null
  >(null);
  const draggedComponentId = useRef<string | null>(null);
  const draggedWallNode = useRef<{
    wallId: string;
    endpoint: 'p1' | 'p2';
    joined: Array<{ wallId: string; endpoint: 'p1' | 'p2' }>;
  } | null>(null);
  const lastMousePos = useRef<Vec2>({ x: 0, y: 0 });
  const isSpacePressed = useRef(false);

  // Placement orientation rotation in radians
  const [placementRotation, setPlacementRotation] = useState<number>(0);

  // Measurements & active tool points
  const [activePoints, setActivePoints] = useState<Vec2[]>([]);
  const [internalMeasurements, setInternalMeasurements] = useState<MeasurementItem[]>([]);
  const measurements = controlledMeasurements ?? internalMeasurements;
  const updateMeasurements = useCallback(
    (updater: (prev: MeasurementItem[]) => MeasurementItem[]) => {
      if (onMeasurementsChange) {
        onMeasurementsChange(updater(measurements));
      } else {
        setInternalMeasurements(updater);
      }
    },
    [measurements, onMeasurementsChange]
  );
  const [hoveredMeasurementId, setHoveredMeasurementId] = useState<string | null>(null);
  const [hoveredSnapPoint, setHoveredSnapPoint] = useState<Vec2 | null>(null);

  // Wall drawing state
  const [wallStartPoint, setWallStartPoint] = useState<Vec2 | null>(null);
  const [orthoMode, setOrthoMode] = useState(false);
  const [wallLengthInput, setWallLengthInput] = useState('');
  const wallTargetRef = useRef<Vec2>({ x: 0, y: 0 });
  const [internalWallMaterialId, setInternalWallMaterialId] = useState<string>('drywall');
  const activeMatId = activeWallMaterialId || internalWallMaterialId;

  useEffect(() => {
    if (activeTool !== 'wall') {
      setWallStartPoint(null);
      setWallLengthInput('');
    }
    if (activeTool !== 'measure') {
      setHoveredMeasurementId(null);
    }
  }, [activeTool]);

  // Wall drawing helpers
  const resolveWallTarget = useCallback(
    (rawTarget: Vec2): Vec2 => {
      if (!wallStartPoint || !orthoMode) return rawTarget;
      return constrainToRightAngle(wallStartPoint, rawTarget);
    },
    [wallStartPoint, orthoMode]
  );

  const addWallAt = useCallback(
    (start: Vec2, end: Vec2): boolean => {
      if (distance(start, end) <= 0.05) return false;

      const mat = getWallMaterial(activeMatId);
      const newWall: Wall = {
        id: asId(createId('wal')),
        segment: { p1: start, p2: end },
        thickness: mat.defaultThicknessMetres,
        height: activeWallHeightMetres,
        materialId: mat.id,
        provenance: 'manual',
      };

      onAddWall?.(newWall);
      // Continuous wall chaining
      setWallStartPoint(end);
      wallTargetRef.current = end;
      return true;
    },
    [activeMatId, activeWallHeightMetres, onAddWall]
  );

  const commitWallLength = useCallback((): boolean => {
    if (!wallStartPoint) return false;

    const value = Number.parseFloat(wallLengthInput.replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) return false;

    const lengthMetres = toMetres(value, displayUnit);
    const target = resolveWallTarget(wallTargetRef.current);
    const end = endpointAtDistance(wallStartPoint, target, lengthMetres);
    const added = addWallAt(wallStartPoint, end);
    if (added) {
      setWallLengthInput('');
    }
    return added;
  }, [wallStartPoint, wallLengthInput, displayUnit, resolveWallTarget, addWallAt]);

  // Fit to extents
  const fitToExtents = useCallback(
    (targetExtents?: BoundingBox2D) => {
      const box = targetExtents ?? extents;
      if (!box || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const w = Math.max(0.0001, box.max.x - box.min.x);
      const h = Math.max(0.0001, box.max.y - box.min.y);

      const padding = 50;
      const availWidth = Math.max(100, rect.width - padding * 2);
      const availHeight = Math.max(100, rect.height - padding * 2);

      const zoomX = availWidth / w;
      const zoomY = availHeight / h;
      const fitZoom = Math.min(zoomX, zoomY);

      setCamera({
        x: (box.min.x + box.max.x) / 2,
        y: (box.min.y + box.max.y) / 2,
        zoom: Math.max(1e-7, Math.min(1e6, fitZoom)),
      });
    },
    [extents]
  );

  // Fit on extents update
  useEffect(() => {
    if (extents && (extents.max.x !== extents.min.x || extents.max.y !== extents.min.y)) {
      fitToExtents(extents);
    }
  }, [extents, fitToExtents]);

  // Viewport action triggers (toolbar buttons)
  useEffect(() => {
    if (!viewportAction) return;

    if (viewportAction.type === 'zoomExtents') {
      fitToExtents();
    } else if (viewportAction.type === 'zoomIn') {
      setCamera((prev) => ({
        ...prev,
        zoom: Math.min(1e6, prev.zoom * 1.3),
      }));
    } else if (viewportAction.type === 'zoomOut') {
      setCamera((prev) => ({
        ...prev,
        zoom: Math.max(1e-7, prev.zoom * 0.77),
      }));
    }
  }, [viewportAction, fitToExtents]);

  // Keyboard shortcut listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActivePoints([]);
        setHoveredSnapPoint(null);
        setWallStartPoint(null);
        setWallLengthInput('');
        if (placingDefinition) {
          onCancelPlacing?.();
        }
        return;
      }

      // Never hijack shortcuts while the user is typing in a form field.
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      // Modified keys belong to browser/app shortcuts such as undo and redo.
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      // Typed wall lengths: digits build a value, Backspace edits it, Enter draws.
      if (activeTool === 'wall' && wallStartPoint) {
        if (e.key === 'Enter') {
          if (wallLengthInput.trim()) {
            e.preventDefault();
            commitWallLength();
          }
          return;
        }
        if (e.key === 'Backspace') {
          e.preventDefault();
          setWallLengthInput((prev) => prev.slice(0, -1));
          return;
        }
        if (/^[0-9.]$/.test(e.key)) {
          e.preventDefault();
          setWallLengthInput((prev) => prev + e.key);
          return;
        }
        if (e.key === ',') {
          e.preventDefault();
          setWallLengthInput((prev) => prev + '.');
          return;
        }
      }

      if (e.code === 'Space') {
        isSpacePressed.current = true;
      } else if (e.key === 'z' || e.key === 'Z') {
        fitToExtents();
      } else if (e.key === '+' || e.key === '=') {
        setCamera((prev) => ({ ...prev, zoom: Math.min(1e6, prev.zoom * 1.3) }));
      } else if (e.key === '-' || e.key === '_') {
        setCamera((prev) => ({ ...prev, zoom: Math.max(1e-7, prev.zoom * 0.77) }));
      } else if (e.key === 'r' || e.key === 'R') {
        // Rotate placement or selected component by 45 degrees
        const delta = e.shiftKey ? Math.PI / 12 : Math.PI / 4; // 15 deg if shift, else 45 deg
        if (placingDefinition) {
          setPlacementRotation((prev) => (prev + delta) % (Math.PI * 2));
        } else if (selectedComponentId) {
          const comp = components.find((c) => c.id === selectedComponentId);
          if (comp && onUpdateComponent) {
            onUpdateComponent({
              ...comp,
              rotation: (comp.rotation + delta) % (Math.PI * 2),
            });
          }
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedComponentId && onDeleteComponent) {
          onDeleteComponent(selectedComponentId);
        } else if (selectedWallId && onDeleteWall) {
          onDeleteWall(selectedWallId);
        } else if (hoveredMeasurementId) {
          updateMeasurements((prev) =>
            prev.filter((m) => m.id !== hoveredMeasurementId)
          );
          setHoveredMeasurementId(null);
        } else if (
          activeTool === 'measure' &&
          activePoints.length === 0 &&
          measurements.length > 0
        ) {
          updateMeasurements((prev) => prev.slice(0, -1));
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePressed.current = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    fitToExtents,
    placingDefinition,
    selectedComponentId,
    selectedWallId,
    components,
    walls,
    onUpdateComponent,
    onDeleteComponent,
    onDeleteWall,
    onCancelPlacing,
    activeTool,
    wallStartPoint,
    wallLengthInput,
    commitWallLength,
    activePoints,
    hoveredMeasurementId,
    measurements,
    updateMeasurements,
  ]);

  // Snapping: Find closest vertex within snap radius in physical space
  const findSnapPoint = useCallback(
    (
      worldPt: Vec2,
      currentZoom: number,
      excludeWallIds?: ReadonlySet<string>
    ): Vec2 | null => {
      const snapRadiusMetres = 15 / currentZoom;
      let closestPt: Vec2 | null = null;
      let minD = snapRadiusMetres;

      for (const ent of entities) {
        if (hiddenLayerIds.has(ent.layer)) continue;
        const g = ent.geometry;
        if (g.type === 'LINE') {
          const d1 = distance(worldPt, g.p1);
          if (d1 < minD) {
            minD = d1;
            closestPt = g.p1;
          }
          const d2 = distance(worldPt, g.p2);
          if (d2 < minD) {
            minD = d2;
            closestPt = g.p2;
          }
        } else if (g.type === 'POLYLINE') {
          for (const p of g.points) {
            const d = distance(worldPt, p);
            if (d < minD) {
              minD = d;
              closestPt = p;
            }
          }
        }
      }

      // Also snap to existing physical wall endpoints
      for (const w of walls) {
        if (excludeWallIds?.has(w.id)) continue;
        const d1 = distance(worldPt, w.segment.p1);
        if (d1 < minD) {
          minD = d1;
          closestPt = w.segment.p1;
        }
        const d2 = distance(worldPt, w.segment.p2);
        if (d2 < minD) {
          minD = d2;
          closestPt = w.segment.p2;
        }
      }

      return closestPt;
    },
    [entities, hiddenLayerIds, walls]
  );

  // Mouse Wheel Zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseScreen: Vec2 = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    const viewport: ViewportSize = { width: rect.width, height: rect.height };

    const worldBefore = screenToWorld(mouseScreen, camera, viewport);
    const zoomFactor = e.deltaY < 0 ? 1.15 : 0.85;
    const newZoom = Math.max(1e-7, Math.min(1e6, camera.zoom * zoomFactor));

    const cx = viewport.width / 2;
    const cy = viewport.height / 2;
    const newCamX = worldBefore.x - (mouseScreen.x - cx) / newZoom;
    const newCamY = worldBefore.y + (mouseScreen.y - cy) / newZoom;

    setCamera({ x: newCamX, y: newCamY, zoom: newZoom });
  };

  // Find component at screen position
  const findComponentAt = (
    screenPt: Vec2,
    viewport: ViewportSize
  ): { component: ComponentInstance; isRotationHandle: boolean } | null => {
    for (let i = components.length - 1; i >= 0; i--) {
      const comp = components[i]!;
      const compScreen = worldToScreen(comp.position, camera, viewport);

      // Check rotation handle (handle is 32px away in comp.rotation direction)
      if (selectedComponentId === comp.id) {
        const handleScreen: Vec2 = {
          x: compScreen.x + Math.cos(comp.rotation) * 32,
          y: compScreen.y - Math.sin(comp.rotation) * 32,
        };
        if (Math.hypot(screenPt.x - handleScreen.x, screenPt.y - handleScreen.y) <= 10) {
          return { component: comp, isRotationHandle: true };
        }
      }

      // Check component body radius (16px)
      if (Math.hypot(screenPt.x - compScreen.x, screenPt.y - compScreen.y) <= 18) {
        return { component: comp, isRotationHandle: false };
      }
    }
    return null;
  };

  // Find physical wall at world coordinate
  const findWallAt = (worldPt: Vec2, currentZoom: number): Wall | null => {
    const screenTolerancePx = 8;
    const worldTolerance = screenTolerancePx / currentZoom;
    for (let i = walls.length - 1; i >= 0; i--) {
      const w = walls[i]!;
      const d = pointToSegmentDistance(worldPt, w.segment);
      const halfThick = Math.max(w.thickness / 2, worldTolerance);
      if (d <= halfThick) {
        return w;
      }
    }
    return null;
  };

  // Find an endpoint handle of the currently selected wall
  const findWallNodeAt = (
    screenPt: Vec2,
    viewport: ViewportSize
  ): { wall: Wall; endpoint: 'p1' | 'p2' } | null => {
    if (!selectedWallId) return null;
    const wall = walls.find((w) => w.id === selectedWallId);
    if (!wall) return null;

    const p1 = worldToScreen(wall.segment.p1, camera, viewport);
    const p2 = worldToScreen(wall.segment.p2, camera, viewport);

    if (Math.hypot(screenPt.x - p1.x, screenPt.y - p1.y) <= 9) {
      return { wall, endpoint: 'p1' };
    }
    if (Math.hypot(screenPt.x - p2.x, screenPt.y - p2.y) <= 9) {
      return { wall, endpoint: 'p2' };
    }
    return null;
  };

  // Find a measurement line at a screen position (used for hover + removal)
  const findMeasurementAt = (
    screenPt: Vec2,
    viewport: ViewportSize
  ): MeasurementItem | null => {
    let closest: MeasurementItem | null = null;
    let closestPx = 8;
    for (const m of measurements) {
      const seg = {
        p1: worldToScreen(m.p1, camera, viewport),
        p2: worldToScreen(m.p2, camera, viewport),
      };
      const d = pointToSegmentDistance(screenPt, seg);
      if (d <= closestPx) {
        closestPx = d;
        closest = m;
      }
    }
    return closest;
  };

  // Mouse Move
  const handleMouseMove = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseScreen: Vec2 = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    const viewport: ViewportSize = { width: rect.width, height: rect.height };

    // Pan handling
    if (isDragging.current && dragMode.current === 'pan') {
      const dx = mouseScreen.x - lastMousePos.current.x;
      const dy = mouseScreen.y - lastMousePos.current.y;

      setCamera((prev) => ({
        ...prev,
        x: prev.x - dx / prev.zoom,
        y: prev.y + dy / prev.zoom,
      }));
    } else if (
      isDragging.current &&
      dragMode.current === 'move_wall_node' &&
      draggedWallNode.current
    ) {
      const node = draggedWallNode.current;
      const raw = screenToWorld(mouseScreen, camera, viewport);

      // Never snap to walls that are moving with this corner.
      const affected = new Set<string>([
        node.wallId,
        ...node.joined.map((j) => j.wallId),
      ]);

      const snap = findSnapPoint(raw, camera.zoom, affected);
      const next = snap || raw;

      // Move joined neighbours first so the dragged wall stays selected.
      for (const joined of node.joined) {
        const wall = walls.find((w) => w.id === joined.wallId);
        if (!wall) continue;
        onUpdateWall?.({
          ...wall,
          segment:
            joined.endpoint === 'p1'
              ? { ...wall.segment, p1: next }
              : { ...wall.segment, p2: next },
        });
      }

      const dragged = walls.find((w) => w.id === node.wallId);
      if (dragged) {
        onUpdateWall?.({
          ...dragged,
          segment:
            node.endpoint === 'p1'
              ? { ...dragged.segment, p1: next }
              : { ...dragged.segment, p2: next },
        });
      }
    } else if (
      isDragging.current &&
      dragMode.current === 'move_component' &&
      draggedComponentId.current
    ) {
      // Dragging component position
      const worldPos = screenToWorld(mouseScreen, camera, viewport);
      const comp = components.find((c) => c.id === draggedComponentId.current);
      if (comp && onUpdateComponent) {
        onUpdateComponent({
          ...comp,
          position: worldPos,
        });
      }
    } else if (
      isDragging.current &&
      dragMode.current === 'rotate_component' &&
      draggedComponentId.current
    ) {
      // Rotating component with handle
      const comp = components.find((c) => c.id === draggedComponentId.current);
      if (comp && onUpdateComponent) {
        const compScreen = worldToScreen(comp.position, camera, viewport);
        const dx = mouseScreen.x - compScreen.x;
        const dy = -(mouseScreen.y - compScreen.y); // invert Y
        const angle = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2);
        onUpdateComponent({
          ...comp,
          rotation: angle,
        });
      }
    }

    lastMousePos.current = mouseScreen;

    const rawWorld = screenToWorld(mouseScreen, camera, viewport);

    if (activeTool === 'wall') {
      const snap = findSnapPoint(rawWorld, camera.zoom);
      const target = resolveWallTarget(snap || rawWorld);
      // Hide the snap marker when the right-angle constraint overrides the snap.
      setHoveredSnapPoint(snap && distance(snap, target) < 1e-6 ? snap : null);
      setCursorWorld(target);
      wallTargetRef.current = target;
    } else if (activeTool === 'measure' || activeTool === 'calibrate') {
      const snap = findSnapPoint(rawWorld, camera.zoom);
      const measurementHit =
        activeTool === 'measure' &&
        activePoints.length === 0 &&
        overlays.showMeasurements
          ? findMeasurementAt(mouseScreen, viewport)
          : null;
      setHoveredMeasurementId(measurementHit?.id ?? null);
      setHoveredSnapPoint(measurementHit ? null : snap);
      setCursorWorld(measurementHit ? rawWorld : snap || rawWorld);
    } else {
      setHoveredMeasurementId(null);
      setHoveredSnapPoint(null);
      setCursorWorld(rawWorld);
    }
  };

  // Mouse Down
  const handleMouseDown = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseScreen: Vec2 = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    const viewport: ViewportSize = { width: rect.width, height: rect.height };

    // Pan with middle button, space+click, or pan tool
    if (e.button === 1 || activeTool === 'pan' || isSpacePressed.current) {
      isDragging.current = true;
      dragMode.current = 'pan';
      lastMousePos.current = mouseScreen;
      return;
    }

    // Right-click cancels placement or wall drawing
    if (e.button === 2) {
      if (placingDefinition) {
        onCancelPlacing?.();
      }
      if (wallStartPoint) {
        setWallStartPoint(null);
        setWallLengthInput('');
      }
      return;
    }

    if (e.button === 0) {
      // If currently placing a component
      if (placingDefinition) {
        const targetWorld = hoveredSnapPoint || cursorWorld;
        const newInstance: ComponentInstance = {
          id: asId(createId('cmp')),
          definitionId: placingDefinition.id,
          floorId: asId('flr_default'),
          position: targetWorld,
          elevation: placingDefinition.defaultMountingHeight,
          rotation: placementRotation,
          label: `${placingDefinition.model.split(' ')[0]}-${components.length + 1}`,
          status: 'planned',
        };
        onPlaceComponent?.(newInstance);
        return;
      }

      // Wall node editing: drag an endpoint handle of the selected wall.
      if (activeTool === 'select') {
        const nodeHit = findWallNodeAt(mouseScreen, viewport);
        if (nodeHit) {
          const origin = nodeHit.wall.segment[nodeHit.endpoint];
          const joined: Array<{ wallId: string; endpoint: 'p1' | 'p2' }> = [];
          for (const w of walls) {
            if (w.id === nodeHit.wall.id) continue;
            if (distance(origin, w.segment.p1) <= WALL_CORNER_TOLERANCE) {
              joined.push({ wallId: w.id, endpoint: 'p1' });
            }
            if (distance(origin, w.segment.p2) <= WALL_CORNER_TOLERANCE) {
              joined.push({ wallId: w.id, endpoint: 'p2' });
            }
          }

          isDragging.current = true;
          dragMode.current = 'move_wall_node';
          draggedWallNode.current = {
            wallId: nodeHit.wall.id,
            endpoint: nodeHit.endpoint,
            joined,
          };
          return;
        }
      }

      // Check if clicked on a component or its rotation handle
      const hit = findComponentAt(mouseScreen, viewport);
      if (hit) {
        onSelectComponent?.(hit.component);
        onSelectWall?.(null);
        isDragging.current = true;
        draggedComponentId.current = hit.component.id;
        dragMode.current = hit.isRotationHandle ? 'rotate_component' : 'move_component';
        return;
      }

      // Deselect component if clicked empty area
      if (selectedComponentId) {
        onSelectComponent?.(null);
      }

      const targetPoint = hoveredSnapPoint || cursorWorld;

      if (activeTool === 'wall') {
        const targetPoint = resolveWallTarget(hoveredSnapPoint || cursorWorld);
        if (!wallStartPoint) {
          setWallStartPoint(targetPoint);
          wallTargetRef.current = targetPoint;
          setWallLengthInput('');
        } else {
          addWallAt(wallStartPoint, targetPoint);
        }
        return;
      }

      if (activeTool === 'select') {
        // 1. Check if clicked on a physical wall
        const hitWall = findWallAt(targetPoint, camera.zoom);
        if (hitWall) {
          onSelectWall?.(hitWall);
          onSelectEntity?.(null);
          return;
        }

        // 2. Check if clicked on a DXF entity
        let selected: SourceEntity | null = null;
        let minD = 12 / camera.zoom;
        for (const ent of entities) {
          if (hiddenLayerIds.has(ent.layer)) continue;
          if (ent.geometry.type === 'LINE') {
            const d = distance(targetPoint, ent.geometry.p1);
            if (d < minD) {
              minD = d;
              selected = ent;
            }
          }
        }
        onSelectEntity?.(selected);
        onSelectWall?.(null);
      } else if (activeTool === 'measure') {
        if (activePoints.length === 0) {
          // Clicking an existing measurement removes it instead of starting a new one.
          const measurementHit = overlays.showMeasurements
            ? findMeasurementAt(mouseScreen, viewport)
            : null;
          if (measurementHit) {
            updateMeasurements((prev) =>
              prev.filter((m) => m.id !== measurementHit.id)
            );
            setHoveredMeasurementId(null);
            return;
          }
          setActivePoints([targetPoint]);
        } else if (activePoints.length === 1) {
          const p1 = activePoints[0]!;
          const p2 = targetPoint;
          const dist = distance(p1, p2);
          updateMeasurements((prev) => [
            ...prev,
            { id: `m_${Date.now()}`, p1, p2, distanceMetres: dist },
          ]);
          setActivePoints([]);
        }
      } else if (activeTool === 'calibrate') {
        if (activePoints.length === 0) {
          setActivePoints([targetPoint]);
        } else if (activePoints.length === 1) {
          const p1 = activePoints[0]!;
          const p2 = targetPoint;
          const dist = distance(p1, p2);
          setActivePoints([]);
          onCalibrationPointsReady?.(p1, p2, dist);
        }
      }
    }
  };

  const handleMouseUp = () => {
    isDragging.current = false;
    dragMode.current = null;
    draggedComponentId.current = null;
    draggedWallNode.current = null;
  };

  // Scene Drawing Routine (supports dark CAD interactive mode and crisp light print mode)
  const drawScene = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      theme: 'light' | 'dark' = 'dark'
    ) => {
      const isLight = theme === 'light';
      const viewport: ViewportSize = { width, height };

      // 1. Background
      ctx.fillStyle = isLight ? '#FFFFFF' : '#0F172A';
      ctx.fillRect(0, 0, width, height);

      // 1.5. Imported plan images / orthomosaics (beneath grid and vectors)
      if (overlays.showRasterImage !== false && rasters.length > 0) {
        for (const raster of rasters) {
          if (raster.visible === false) continue;
          const image = rasterImageCache.current.get(raster.id)?.image;
          if (!image || !image.complete || image.naturalWidth === 0) continue;

          const rasterWidthPx = raster.placement.widthMetres * camera.zoom;
          const rasterHeightPx = raster.placement.heightMetres * camera.zoom;
          if (
            !Number.isFinite(rasterWidthPx) ||
            !Number.isFinite(rasterHeightPx) ||
            rasterWidthPx < 0.5 ||
            rasterHeightPx < 0.5
          ) {
            continue;
          }

          const centerScreen = worldToScreen(raster.placement.center, camera, viewport);

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, raster.opacity ?? 1));
          ctx.translate(centerScreen.x, centerScreen.y);
          ctx.rotate(-raster.placement.rotation);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(
            image,
            -rasterWidthPx / 2,
            -rasterHeightPx / 2,
            rasterWidthPx,
            rasterHeightPx
          );
          ctx.restore();
        }
      }

      // 2. Adaptive Scale Grid
      if (overlays.showGrid) {
        renderAdaptiveGrid(ctx, camera, viewport, isLight);
      }

      // 3. Origin axes (Red East +X, Green North +Y)
      const originScreen = worldToScreen({ x: 0, y: 0 }, camera, viewport);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(originScreen.x, originScreen.y);
      ctx.lineTo(originScreen.x + 40, originScreen.y);
      ctx.stroke();

      ctx.strokeStyle = '#22C55E';
      ctx.beginPath();
      ctx.moveTo(originScreen.x, originScreen.y);
      ctx.lineTo(originScreen.x, originScreen.y - 40);
      ctx.stroke();

      ctx.font = '10px monospace';
      ctx.fillStyle = '#EF4444';
      ctx.fillText('+X (E)', originScreen.x + 45, originScreen.y + 4);
      ctx.fillStyle = '#22C55E';
      ctx.fillText('+Y (N)', originScreen.x - 14, originScreen.y - 45);

      // 4. Source Drawing Entities
      if (overlays.showSourceDrawing) {
        for (const ent of entities) {
          if (hiddenLayerIds.has(ent.layer)) continue;

          const isSelected = selectedEntityId === ent.id;
          let color = ent.color || (isLight ? '#334155' : '#CBD5E1');
          if (isLight) {
            if (
              color.toLowerCase() === '#ffffff' ||
              color.toLowerCase() === '#fff' ||
              color.toLowerCase() === '#e2e8f0' ||
              color.toLowerCase() === '#f8fafc' ||
              color.toLowerCase() === '#cbd5e1'
            ) {
              color = '#334155';
            }
          } else {
            if (
              color.toLowerCase() === '#000000' ||
              color.toLowerCase() === '#000' ||
              color.toLowerCase() === '#0f172a'
            ) {
              color = '#E2E8F0';
            }
          }

          ctx.strokeStyle = isSelected ? (isLight ? '#0284C7' : '#38BDF8') : color;
          ctx.fillStyle = ctx.strokeStyle;
          ctx.lineWidth = Math.max(1.2, isSelected ? 2.5 : 1.2);

          const g = ent.geometry;
          if (g.type === 'LINE') {
            const s1 = worldToScreen(g.p1, camera, viewport);
            const s2 = worldToScreen(g.p2, camera, viewport);
            ctx.beginPath();
            ctx.moveTo(s1.x, s1.y);
            ctx.lineTo(s2.x, s2.y);
            ctx.stroke();
          } else if (g.type === 'POLYLINE') {
            if (g.points.length > 1) {
              ctx.beginPath();
              const start = worldToScreen(g.points[0]!, camera, viewport);
              ctx.moveTo(start.x, start.y);
              for (let i = 1; i < g.points.length; i++) {
                const pt = worldToScreen(g.points[i]!, camera, viewport);
                ctx.lineTo(pt.x, pt.y);
              }
              if (g.closed) ctx.closePath();
              ctx.stroke();
            }
          } else if (g.type === 'CIRCLE') {
            const centerScreen = worldToScreen(g.center, camera, viewport);
            const radiusScreen = Math.max(1, g.radius * camera.zoom);
            ctx.beginPath();
            ctx.arc(centerScreen.x, centerScreen.y, radiusScreen, 0, Math.PI * 2);
            ctx.stroke();
          } else if (g.type === 'ARC') {
            const centerScreen = worldToScreen(g.center, camera, viewport);
            const radiusScreen = Math.max(1, g.radius * camera.zoom);
            ctx.beginPath();
            ctx.arc(
              centerScreen.x,
              centerScreen.y,
              radiusScreen,
              -g.endAngle,
              -g.startAngle
            );
            ctx.stroke();
          } else if (g.type === 'TEXT') {
            const pos = worldToScreen(g.position, camera, viewport);
            const fontSize = Math.max(9, Math.min(48, (g.height || 0.3) * camera.zoom));
            ctx.font = `${fontSize}px sans-serif`;
            ctx.fillText(g.text, pos.x, pos.y);
          } else if (g.type === 'INSERT') {
            const pos = worldToScreen(g.position, camera, viewport);
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 4, 0, Math.PI * 2);
            ctx.stroke();
            ctx.moveTo(pos.x - 6, pos.y);
            ctx.lineTo(pos.x + 6, pos.y);
            ctx.moveTo(pos.x, pos.y - 6);
            ctx.lineTo(pos.x + 6, pos.y);
            ctx.stroke();
            if (g.blockName) {
              ctx.font = '10px monospace';
              ctx.fillText(g.blockName, pos.x + 8, pos.y - 4);
            }
          }
        }
      }

      // 4.5. Render Physical Walls
      if (overlays.showWalls !== false) {
        for (const wall of walls) {
          const isSelected = selectedWallId === wall.id;
          const mat = getWallMaterial(wall.materialId);
          const p1Screen = worldToScreen(wall.segment.p1, camera, viewport);
          const p2Screen = worldToScreen(wall.segment.p2, camera, viewport);

          const thicknessPx = Math.max(3, wall.thickness * camera.zoom);

          ctx.save();
          ctx.lineWidth = thicknessPx;
          ctx.lineCap = 'round';
          ctx.strokeStyle = isSelected ? (isLight ? '#0284C7' : '#38BDF8') : mat.color;

          ctx.beginPath();
          ctx.moveTo(p1Screen.x, p1Screen.y);
          ctx.lineTo(p2Screen.x, p2Screen.y);
          ctx.stroke();

          // If glass, draw translucent core & reflection line
          if (mat.id === 'glass') {
            ctx.lineWidth = Math.max(1, thicknessPx * 0.4);
            ctx.strokeStyle = isLight ? 'rgba(56, 189, 248, 0.8)' : 'rgba(255, 255, 255, 0.8)';
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.moveTo(p1Screen.x, p1Screen.y);
            ctx.lineTo(p2Screen.x, p2Screen.y);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Selection endpoint handles
          if (isSelected) {
            ctx.fillStyle = isLight ? '#0284C7' : '#38BDF8';
            ctx.beginPath();
            ctx.arc(p1Screen.x, p1Screen.y, 4, 0, Math.PI * 2);
            ctx.arc(p2Screen.x, p2Screen.y, 4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Wall Drawing Rubber-band Preview (interactive mode only)
      if (activeTool === 'wall' && wallStartPoint && !isLight) {
        const p1Screen = worldToScreen(wallStartPoint, camera, viewport);
        const targetWorld = resolveWallTarget(hoveredSnapPoint || cursorWorld);
        const p2Screen = worldToScreen(targetWorld, camera, viewport);
        const currentMat = getWallMaterial(activeMatId);
        const liveDist = distance(wallStartPoint, targetWorld);

        ctx.save();
        ctx.lineWidth = Math.max(3, currentMat.defaultThicknessMetres * camera.zoom);
        ctx.lineCap = 'round';
        ctx.strokeStyle = currentMat.color;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(p1Screen.x, p1Screen.y);
        ctx.lineTo(p2Screen.x, p2Screen.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = currentMat.color;
        ctx.beginPath();
        ctx.arc(p1Screen.x, p1Screen.y, 4, 0, Math.PI * 2);
        ctx.fill();

        renderDimension(ctx, wallStartPoint, targetWorld, liveDist, camera, viewport, displayUnit, true, isLight);
        ctx.restore();
      }

      // 5. Render Placed Components
      for (const comp of components) {
        const isSelected = selectedComponentId === comp.id;
        const def = getComponentDefinition(comp.definitionId, customDefinitions);
        renderComponentSymbol(ctx, comp, def, isSelected, camera, viewport, false, walls, overlays, isLight);
      }

      // 6. Render Placement Ghost (cursor preview when adding component, interactive only)
      if (placingDefinition && !isLight) {
        const ghostPos = hoveredSnapPoint || cursorWorld;
        const ghostInstance: ComponentInstance = {
          id: asId('ghost'),
          definitionId: placingDefinition.id,
          floorId: asId('flr'),
          position: ghostPos,
          elevation: placingDefinition.defaultMountingHeight,
          rotation: placementRotation,
          label: placingDefinition.model,
          status: 'planned',
        };
        ctx.save();
        ctx.globalAlpha = 0.75;
        renderComponentSymbol(ctx, ghostInstance, placingDefinition, true, camera, viewport, true, walls, overlays, isLight);
        ctx.restore();
      }

      // 7. Measurements & Active tool lines
      if (overlays.showMeasurements) {
        for (const m of measurements) {
          renderDimension(
            ctx,
            m.p1,
            m.p2,
            m.distanceMetres,
            camera,
            viewport,
            displayUnit,
            false,
            isLight,
            m.id === hoveredMeasurementId
          );
        }
      }

      // Active tool preview line (interactive only)
      if (activePoints.length === 1 && !isLight) {
        const p1 = activePoints[0]!;
        const p2 = hoveredSnapPoint || cursorWorld;
        const d = distance(p1, p2);
        renderDimension(ctx, p1, p2, d, camera, viewport, displayUnit, true, isLight);
      }

      // 8. Snap Box indicator (interactive only)
      if (hoveredSnapPoint && !isLight) {
        const snapScreen = worldToScreen(hoveredSnapPoint, camera, viewport);
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(snapScreen.x - 5, snapScreen.y - 5, 10, 10);
      }

      // 9. Dynamic Scale Bar
      renderScaleBar(ctx, camera.zoom, viewport, displayUnit, isLight);
    },
    [
      camera,
      overlays,
      entities,
      hiddenLayerIds,
      selectedEntityId,
      walls,
      selectedWallId,
      activeTool,
      wallStartPoint,
      hoveredSnapPoint,
      cursorWorld,
      resolveWallTarget,
      activeMatId,
      components,
      customDefinitions,
      selectedComponentId,
      placingDefinition,
      placementRotation,
      measurements,
      hoveredMeasurementId,
      activePoints,
      displayUnit,
      rasters,
      rasterImageRevision,
    ]
  );

  // Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    drawScene(ctx, width, height, 'dark');
    ctx.restore();
  }, [drawScene]);

  // Imperative Handle for High-Res Canvas Snapshot Export / Print
  useImperativeHandle(
    ref,
    () => ({
      captureCanvasImage: (theme: 'light' | 'dark' = 'dark') => {
        const canvas = canvasRef.current;
        if (!canvas) return '';

        const exportCanvas = document.createElement('canvas');
        const scale = 2; // 2x for sharp print output
        const width = canvas.clientWidth || 1200;
        const height = canvas.clientHeight || 800;
        exportCanvas.width = width * scale;
        exportCanvas.height = height * scale;

        const ctx = exportCanvas.getContext('2d');
        if (!ctx) return canvas.toDataURL('image/png');

        ctx.save();
        ctx.scale(scale, scale);
        drawScene(ctx, width, height, theme);
        ctx.restore();

        return exportCanvas.toDataURL('image/png');
      },
    }),
    [drawScene]
  );

  const extentsWidth = extents ? Math.max(0, extents.max.x - extents.min.x) : 0;
  const extentsHeight = extents ? Math.max(0, extents.max.y - extents.min.y) : 0;

  return (
    <div
      ref={containerRef}
      className={`relative flex-1 h-full w-full bg-slate-900 overflow-hidden select-none ${
        hoveredMeasurementId
          ? 'cursor-pointer'
          : placingDefinition
            ? 'cursor-crosshair'
            : 'cursor-default'
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      <canvas
        ref={canvasRef}
        onWheel={handleWheel}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        className="w-full h-full block"
      />

      {/* Placing Component Banner */}
      {placingDefinition && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-blue-600/90 border border-blue-400 text-white px-4 py-2 rounded-xl shadow-2xl backdrop-blur flex items-center gap-4 text-xs animate-in fade-in slide-in-from-top duration-200">
          <div>
            <span className="font-semibold mr-1.5">Placing:</span>
            <span>{placingDefinition.manufacturer} {placingDefinition.model}</span>
          </div>
          <div className="flex items-center gap-1.5 text-blue-200 text-[11px] border-l border-blue-400/50 pl-3">
            <span>Press <kbd className="px-1.5 py-0.5 rounded bg-blue-800 font-mono text-[10px]">R</kbd> to rotate</span>
            <span>•</span>
            <span>Click to place</span>
            <span>•</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-blue-800 font-mono text-[10px]">Esc</kbd> to cancel</span>
          </div>
        </div>
      )}

      {/* Scale Calibration Banner */}
      {activeTool === 'calibrate' && !placingDefinition && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-slate-900/95 border border-amber-500/50 text-white px-4 py-2 rounded-xl shadow-2xl backdrop-blur flex items-center gap-3 text-xs animate-in fade-in slide-in-from-top duration-200">
          <span className="font-semibold text-amber-400">Calibrate scale</span>
          <span className="text-slate-300">
            Click two points with a known real-world distance, then enter that distance.
          </span>
        </div>
      )}

      {/* Measure Distance Banner */}
      {activeTool === 'measure' && !placingDefinition && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-2rem)] bg-slate-900/95 border border-sky-500/50 text-white px-4 py-2 rounded-xl shadow-2xl backdrop-blur flex flex-wrap items-center justify-center gap-3 text-xs animate-in fade-in slide-in-from-top duration-200">
          <span className="font-semibold text-sky-400">Measure distance</span>
          <span className="text-slate-300">
            Click two points. Click a measurement line to remove it.
          </span>
          {measurements.length > 0 && (
            <button
              type="button"
              onClick={() => {
                updateMeasurements(() => []);
                setHoveredMeasurementId(null);
                setActivePoints([]);
              }}
              className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-600/20 border border-rose-500/50 text-rose-300 hover:bg-rose-600/30 hover:text-rose-200 transition"
            >
              Clear all ({measurements.length})
            </button>
          )}
          <span className="text-slate-400 text-[11px] border-l border-slate-700/80 pl-3">
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 font-mono text-[10px]">
              Del
            </kbd>{' '}
            removes last
          </span>
        </div>
      )}

      {/* Wall Drawing Active Banner */}
      {activeTool === 'wall' && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-2rem)] bg-slate-900/95 border border-emerald-500/50 text-white px-4 py-2 rounded-xl shadow-2xl backdrop-blur flex flex-wrap items-center justify-center gap-3 text-xs animate-in fade-in slide-in-from-top duration-200">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-emerald-400">Material:</span>
            <div className="flex items-center gap-1">
              {listWallMaterials().map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setInternalWallMaterialId(m.id);
                    onActiveWallMaterialChange?.(m.id);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                    activeMatId === m.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                  style={{
                    borderLeft: `3px solid ${m.color}`,
                  }}
                >
                  {m.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-slate-400 text-[11px] border-l border-slate-700/80 pl-3">
            <span className="font-semibold text-emerald-400">Height:</span>
            <input
              type="number"
              min="0.5"
              max="20"
              step="0.1"
              value={Number(fromMetres(activeWallHeightMetres, displayUnit).toFixed(2))}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val) && val > 0) {
                  onActiveWallHeightChange?.(toMetres(val, displayUnit));
                }
              }}
              title="Height for newly drawn walls"
              className="w-16 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-white text-[11px] font-mono focus:outline-none focus:border-emerald-500"
            />
            <span className="text-slate-500 font-mono text-[10px]">{displayUnit}</span>
          </div>
          <button
            type="button"
            onClick={() => setOrthoMode((prev) => !prev)}
            title="Constrain new walls to horizontal or vertical (right angle)"
            className={`px-2 py-0.5 rounded text-[11px] font-semibold transition border ${
              orthoMode
                ? 'bg-emerald-600 border-emerald-400 text-white'
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            90° {orthoMode ? 'On' : 'Off'}
          </button>
          {wallStartPoint && (
            <div className="flex items-center gap-1.5 text-slate-400 text-[11px] border-l border-slate-700/80 pl-3">
              <span className="font-semibold text-emerald-400">Length:</span>
              <input
                type="text"
                inputMode="decimal"
                value={wallLengthInput}
                onChange={(e) =>
                  setWallLengthInput(e.target.value.replace(/[^0-9.]/g, ''))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitWallLength();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setWallLengthInput('');
                  }
                }}
                placeholder="type + Enter"
                aria-label="Wall length"
                className="w-24 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-white text-[11px] font-mono focus:outline-none focus:border-emerald-500"
              />
              <span className="text-slate-500 font-mono text-[10px]">{displayUnit}</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 text-slate-400 text-[11px] border-l border-slate-700/80 pl-3">
            <span>
              {wallStartPoint ? 'Click endpoint or type length' : 'Click start point'}
            </span>
            <span>•</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 font-mono text-[10px]">Esc</kbd> to finish</span>
          </div>
        </div>
      )}

      {/* Extents Quick-Fit Badge */}
      {extents && (entities.length > 0 || rasters.length > 0) && !placingDefinition && (
        <div className="absolute top-4 left-20 z-10 bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded-lg shadow-lg text-xs backdrop-blur flex items-center gap-3">
          <div className="text-slate-300">
            <span className="text-slate-400 mr-1.5">Drawing Size:</span>
            <span className="font-mono text-white font-medium">
              {formatLength(extentsWidth, displayUnit, 2)} × {formatLength(extentsHeight, displayUnit, 2)}
            </span>
            <span className="text-slate-500 ml-2">
              ({entities.length} items, {rasters.length} images, {components.length} components)
            </span>
          </div>
          <button
            onClick={() => fitToExtents()}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium transition text-[11px]"
            title="Fit Drawing to Viewport (Z)"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Fit View</span>
          </button>
        </div>
      )}

      {/* Coordinate HUD (Bottom Right) */}
      <div className="absolute bottom-3 right-3 z-10 bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded shadow text-xs font-mono text-slate-300 flex items-center gap-3 backdrop-blur pointer-events-none">
        <div>
          <span className="text-red-400 font-semibold mr-1">X:</span>
          {formatLength(cursorWorld.x, displayUnit, 3)}
        </div>
        <div>
          <span className="text-green-400 font-semibold mr-1">Y:</span>
          {formatLength(cursorWorld.y, displayUnit, 3)}
        </div>
        <div className="text-slate-500 border-l border-slate-800 pl-2">
          Scale: {formatZoom(camera.zoom)}
        </div>
      </div>
    </div>
  );
});

CadViewport.displayName = 'CadViewport';

// Helper: Render Vector Component Symbol & Visual Footprint / Coverage
function renderComponentSymbol(
  ctx: CanvasRenderingContext2D,
  instance: ComponentInstance,
  def: ComponentDefinition | undefined,
  isSelected: boolean,
  camera: Camera2D,
  viewport: ViewportSize,
  isGhost: boolean = false,
  walls: readonly Wall[] = [],
  overlays?: OverlayOptions,
  isLight: boolean = false
) {
  const pos = worldToScreen(instance.position, camera, viewport);
  const rot = instance.rotation; // radians
  const category = def?.category || (instance.customSpec as any)?.type || 'wifi_ap';
  const effectiveSpec = { ...def?.spec, ...instance.customSpec } as any;

  // 1. Coverage / Field of View (visual aids)
  if (category === 'wifi_ap' || effectiveSpec?.type === 'wifi_ap') {
    const radiusMetres = Number(effectiveSpec?.coverageRadiusMetres) || 20.0;
    const showAbsorption = (overlays?.showSignalAbsorption ?? true) && !isGhost;

    const wallsWithAtten = showAbsorption
      ? walls.map((w) => ({
          segment: w.segment,
          attenuationDb: getWallMaterial(w.materialId).attenuation5GhzDb,
        }))
      : [];

    if (showAbsorption && wallsWithAtten.length > 0) {
      // Attenuated multi-wall contour
      const attenPoly = computeWifiAttenuationPolygon(
        instance.position,
        radiusMetres,
        wallsWithAtten,
        2.8
      );

      ctx.save();
      ctx.beginPath();
      const s0 = worldToScreen(attenPoly[0]!, camera, viewport);
      ctx.moveTo(s0.x, s0.y);
      for (let i = 1; i < attenPoly.length; i++) {
        const s = worldToScreen(attenPoly[i]!, camera, viewport);
        ctx.lineTo(s.x, s.y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(6, 182, 212, 0.08)'; // Cyan 500 tint
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.5)';
      ctx.stroke();
      ctx.restore();
    } else {
      const radiusPx = radiusMetres * camera.zoom;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(6, 182, 212, 0.08)'; // Cyan 500 tint
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.4)';
      ctx.stroke();
      ctx.restore();
    }
  } else if (category === 'cctv_camera' || effectiveSpec?.type === 'cctv_camera') {
    const rangeMetres = Number(effectiveSpec?.rangeMetres) || 30.0;
    const fovDeg = Number(effectiveSpec?.fovHorizontalDeg) || 90.0;
    const showOcclusion = (overlays?.showCctvOcclusion ?? true) && !isGhost;

    const blockingWalls = showOcclusion
      ? walls.filter((w) => getWallMaterial(w.materialId).blocksLight).map((w) => w.segment)
      : [];

    if (showOcclusion && blockingWalls.length > 0) {
      // 2D Ray-Casting & Line-of-sight visibility polygon
      const visPoly = computeCctvVisibilityPolygon(
        instance.position,
        rot,
        fovDeg,
        rangeMetres,
        blockingWalls
      );

      ctx.save();
      ctx.beginPath();
      const s0 = worldToScreen(visPoly[0]!, camera, viewport);
      ctx.moveTo(s0.x, s0.y);
      for (let i = 1; i < visPoly.length; i++) {
        const s = worldToScreen(visPoly[i]!, camera, viewport);
        ctx.lineTo(s.x, s.y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)'; // Amber 500 tint
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
      ctx.stroke();

      // Central sightline
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(s0.x, s0.y);
      const sightEndWorld: Vec2 = {
        x: instance.position.x + Math.cos(rot) * rangeMetres,
        y: instance.position.y + Math.sin(rot) * rangeMetres,
      };
      const sightEndScreen = worldToScreen(sightEndWorld, camera, viewport);
      ctx.lineTo(sightEndScreen.x, sightEndScreen.y);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
      ctx.stroke();
      ctx.restore();
    } else {
      const rangePx = rangeMetres * camera.zoom;
      const fovRad = (fovDeg * Math.PI) / 180;
      const halfFov = fovRad / 2;

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(-rot); // screen Y is inverted
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rangePx, -halfFov, halfFov);
      ctx.closePath();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.12)'; // Amber 500 tint
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
      ctx.stroke();

      // Central sightline
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rangePx, 0);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
      ctx.stroke();
      ctx.restore();
    }
  } else if (category === 'network_rack' || effectiveSpec?.type === 'network_rack') {
    // Exact physical rack footprint
    const wMetres = Number(effectiveSpec?.widthMetres) || 0.6;
    const dMetres = Number(effectiveSpec?.depthMetres) || 1.0;
    const wPx = wMetres * camera.zoom;
    const dPx = dMetres * camera.zoom;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(-rot);
    ctx.beginPath();
    ctx.rect(-wPx / 2, -dPx / 2, wPx, dPx);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.15)'; // Purple
    ctx.fill();
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rack mounting rails
    ctx.strokeRect(-wPx / 2 + 2, -dPx / 2 + 4, wPx - 4, dPx - 8);
    ctx.restore();
  }

  // 2. Component Hardware Symbol
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(-rot);

  if (category === 'wifi_ap') {
    // Wi-Fi AP Symbol (concentric radiating rings)
    ctx.fillStyle = '#06B6D4'; // Cyan
    ctx.strokeStyle = '#06B6D4';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 9, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 14, -Math.PI * 0.6, Math.PI * 0.6);
    ctx.stroke();
  } else if (category === 'cctv_camera') {
    // CCTV Camera body symbol
    ctx.fillStyle = '#F59E0B'; // Amber
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.5;

    // Body rectangle
    ctx.fillRect(-8, -5, 12, 10);
    // Lens cone
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.lineTo(10, -8);
    ctx.lineTo(10, 8);
    ctx.lineTo(4, 5);
    ctx.closePath();
    ctx.fill();
  } else if (category === 'network_router') {
    // Router chassis with antennae
    ctx.fillStyle = '#10B981'; // Emerald
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 1.5;

    ctx.fillRect(-10, -7, 20, 14);
    // Dual antennas
    ctx.beginPath();
    ctx.moveTo(-6, -7);
    ctx.lineTo(-9, -13);
    ctx.moveTo(6, -7);
    ctx.lineTo(9, -13);
    ctx.stroke();
  } else if (category === 'network_switch') {
    // Switch chassis with port rows
    ctx.fillStyle = '#6366F1'; // Indigo
    ctx.strokeStyle = '#6366F1';
    ctx.lineWidth = 1.5;

    ctx.fillRect(-12, -6, 24, 12);
    ctx.fillStyle = '#FFFFFF';
    for (let p = -8; p <= 8; p += 4) {
      ctx.fillRect(p - 1, -2, 2, 4);
    }
  } else if (category === 'network_rack') {
    // Center icon for rack
    ctx.fillStyle = '#A855F7';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Outlet / Generic
    ctx.fillStyle = '#EC4899'; // Pink
    ctx.strokeStyle = '#EC4899';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.moveTo(-4, 0);
    ctx.lineTo(4, 0);
    ctx.stroke();
  }

  ctx.restore();

  // Selection rings and the label are anchored to the component, not to the
  // scene origin. The matching restore is at the end of this helper; without
  // it the caller's transform (for example the 2x print capture) leaks away
  // after the first component and every later component drifts.
  ctx.save();
  ctx.translate(pos.x, pos.y);

  // 3. Selection Rings & Rotation Handle
  if (isSelected && !isGhost) {
    // Bounding selection circle
    ctx.strokeStyle = '#38BDF8'; // Sky blue
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rotation Handle (32px along orientation)
    const handleX = Math.cos(rot) * 32;
    const handleY = -Math.sin(rot) * 32;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(handleX, handleY);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(handleX, handleY, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Label Pill Tag
  if (!isGhost) {
    const label = instance.label;
    ctx.font = 'bold 10px monospace';
    const textWidth = ctx.measureText(label).width;
    const pillY = 18;

    ctx.fillStyle = isLight ? '#FFFFFF' : '#0F172A';
    ctx.fillRect(-textWidth / 2 - 3, pillY - 7, textWidth + 6, 14);
    ctx.strokeStyle = isSelected ? '#38BDF8' : (isLight ? '#94A3B8' : '#334155');
    ctx.lineWidth = 1;
    ctx.strokeRect(-textWidth / 2 - 3, pillY - 7, textWidth + 6, 14);

    ctx.fillStyle = isSelected ? '#38BDF8' : (isLight ? '#0F172A' : '#F8FAFC');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, pillY);
  }

  ctx.restore();
}

function formatZoom(zoom: number): string {
  if (zoom >= 1) {
    return `${zoom.toFixed(1)} px/m`;
  }
  const mPerPx = 1 / zoom;
  if (mPerPx >= 1000) {
    return `1 px = ${(mPerPx / 1000).toFixed(1)} km`;
  }
  return `1 px = ${mPerPx.toFixed(1)} m`;
}

// Helper: Render Adaptive Grid
function renderAdaptiveGrid(
  ctx: CanvasRenderingContext2D,
  camera: Camera2D,
  viewport: ViewportSize,
  isLight: boolean = false
) {
  const targetPx = 80;
  const rawWorldStep = targetPx / camera.zoom;

  const power = Math.floor(Math.log10(rawWorldStep));
  const base = Math.pow(10, power);
  const factor = rawWorldStep / base;

  let step = base;
  if (factor >= 5) step = base * 5;
  else if (factor >= 2) step = base * 2;

  const minX = camera.x - viewport.width / (2 * camera.zoom);
  const maxX = camera.x + viewport.width / (2 * camera.zoom);
  const minY = camera.y - viewport.height / (2 * camera.zoom);
  const maxY = camera.y + viewport.height / (2 * camera.zoom);

  const startX = Math.floor(minX / step) * step;
  const startY = Math.floor(minY / step) * step;

  ctx.strokeStyle = isLight ? '#E2E8F0' : '#1E293B';
  ctx.lineWidth = 0.8;
  ctx.beginPath();

  let lines = 0;
  for (let x = startX; x <= maxX && lines < 200; x += step, lines++) {
    const s = worldToScreen({ x, y: 0 }, camera, viewport);
    ctx.moveTo(s.x, 0);
    ctx.lineTo(s.x, viewport.height);
  }

  lines = 0;
  for (let y = startY; y <= maxY && lines < 200; y += step, lines++) {
    const s = worldToScreen({ x: 0, y }, camera, viewport);
    ctx.moveTo(0, s.y);
    ctx.lineTo(viewport.width, s.y);
  }

  ctx.stroke();
}

// Helper: Dimension line with text
function renderDimension(
  ctx: CanvasRenderingContext2D,
  p1: Vec2,
  p2: Vec2,
  distanceMetres: number,
  camera: Camera2D,
  viewport: ViewportSize,
  displayUnit: LengthUnit,
  isActive: boolean = false,
  isLight: boolean = false,
  isHighlighted: boolean = false
) {
  const s1 = worldToScreen(p1, camera, viewport);
  const s2 = worldToScreen(p2, camera, viewport);

  const strokeColor = isHighlighted
    ? '#F43F5E'
    : isActive
      ? '#F59E0B'
      : isLight
        ? '#0284C7'
        : '#38BDF8';

  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = isHighlighted ? 2.5 : 1.5;
  if (isActive) ctx.setLineDash([4, 4]);

  ctx.beginPath();
  ctx.moveTo(s1.x, s1.y);
  ctx.lineTo(s2.x, s2.y);
  ctx.stroke();

  ctx.setLineDash([]);
  const dx = s2.x - s1.x;
  const dy = s2.y - s1.y;
  const len = Math.hypot(dx, dy);

  if (len > 5) {
    const nx = -dy / len;
    const ny = dx / len;
    const tick = 6;
    ctx.beginPath();
    ctx.moveTo(s1.x - nx * tick, s1.y - ny * tick);
    ctx.lineTo(s1.x + nx * tick, s1.y + ny * tick);
    ctx.moveTo(s2.x - nx * tick, s2.y - ny * tick);
    ctx.lineTo(s2.x + nx * tick, s2.y + ny * tick);
    ctx.stroke();
  }

  const mx = (s1.x + s2.x) / 2;
  const my = (s1.y + s2.y) / 2;
  const label = formatLength(distanceMetres, displayUnit, 3);

  ctx.font = '11px monospace';
  const textWidth = ctx.measureText(label).width;

  ctx.fillStyle = isLight ? '#FFFFFF' : '#0F172A';
  ctx.fillRect(mx - textWidth / 2 - 4, my - 8, textWidth + 8, 16);
  ctx.strokeStyle = strokeColor;
  ctx.strokeRect(mx - textWidth / 2 - 4, my - 8, textWidth + 8, 16);

  ctx.fillStyle = isLight ? '#0F172A' : '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, mx, my);

  ctx.restore();
}

// Helper: Dynamic Scale Bar
function renderScaleBar(
  ctx: CanvasRenderingContext2D,
  zoom: number,
  viewport: ViewportSize,
  displayUnit: LengthUnit,
  isLight: boolean = false
) {
  const targetPx = 120;
  const targetMetres = targetPx / zoom;

  const power = Math.floor(Math.log10(targetMetres));
  const base = Math.pow(10, power);
  const factor = targetMetres / base;

  let nice = 1;
  if (factor >= 5) nice = 5;
  else if (factor >= 2) nice = 2;

  const barMetres = nice * base;
  const barPx = Math.max(30, Math.min(250, barMetres * zoom));
  const x = 20;
  const y = viewport.height - 24;

  ctx.save();
  ctx.strokeStyle = isLight ? '#0F172A' : '#F8FAFC';
  ctx.fillStyle = isLight ? '#0F172A' : '#F8FAFC';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + barPx, y);
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x, y + 5);
  ctx.moveTo(x + barPx, y - 5);
  ctx.lineTo(x + barPx, y + 5);
  ctx.stroke();

  ctx.font = '10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(formatLength(barMetres, displayUnit, 2), x + barPx / 2, y - 8);

  ctx.restore();
}
