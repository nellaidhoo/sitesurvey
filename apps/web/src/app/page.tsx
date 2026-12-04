'use client';

import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import {
  type Project,
  type SourceEntity,
  type LayerInfo,
  type LengthUnit,
  type CadImportResult,
  type RasterSource,
  type Vec2,
  type BoundingBox2D,
  type ComponentInstance,
  type ComponentDefinition,
  type Wall,
  type Metre,
  type SurveySheetDetails,
  getWallMaterial,
  createId,
  asId,
  toMetres,
} from '@siteplan/domain';
import { serializeProject, deserializeProject } from '@siteplan/persistence';
import { ProjectHeader } from '@/components/cad/ProjectHeader';
import { ToolBar } from '@/components/cad/ToolBar';
import { CadViewport, type CadViewportHandle } from '@/components/cad/CadViewport';
import { LayerPanel } from '@/components/cad/LayerPanel';
import { OverlayPanel, type OverlayOptions } from '@/components/cad/OverlayPanel';
import { PropertiesPanel } from '@/components/cad/PropertiesPanel';
import { ComponentPalette } from '@/components/cad/ComponentPalette';
import { ComponentPropertiesPanel } from '@/components/cad/ComponentPropertiesPanel';
import { WallPropertiesPanel } from '@/components/cad/WallPropertiesPanel';
import { DxfImportModal } from '@/components/cad/DxfImportModal';
import { RasterImportModal } from '@/components/cad/RasterImportModal';
import { RasterPanel } from '@/components/cad/RasterPanel';
import { ScaleCalibrationModal } from '@/components/cad/ScaleCalibrationModal';
import { PrintModal } from '@/components/cad/PrintModal';
import { AiSettingsModal } from '@/components/cad/AiSettingsModal';
import {
  clearAiSettings,
  loadAiSettings,
  saveAiSettings,
  type AiSettings,
} from '@/lib/ai/settings';
import { type CadTool, type ViewportAction, type MeasurementItem } from '@/components/cad/types';
import { useUndoRedo } from '@/lib/history/use-undo-redo';
import {
  calibrateRaster,
  combineExtents,
  createRasterCalibration,
  getRasterDrawingExtents,
} from '@/lib/raster/placement';

interface DocumentSnapshot {
  project: Project;
  entities: SourceEntity[];
  layers: LayerInfo[];
  extents?: BoundingBox2D;
  rasters: RasterSource[];
  walls: Wall[];
  components: ComponentInstance[];
  customDefinitions: ComponentDefinition[];
  measurements: MeasurementItem[];
}

function createDefaultProject(): Project {
  return {
    schemaVersion: 1,
    id: asId(createId('prj')),
    metadata: {
      name: 'Untitled Infrastructure Survey',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      defaultUnit: 'm',
    },
    sites: [
      {
        id: asId(createId('ste')),
        name: 'Main Campus',
        buildings: [
          {
            id: asId(createId('bld')),
            name: 'Building 1',
            floors: [
              {
                id: asId(createId('flr')),
                name: 'Level 1',
                elevation: toMetres(0, 'm'),
                height: toMetres(3.5, 'm'),
                sourceDrawings: [],
                rasters: [],
                walls: [],
                openings: [],
                rooms: [],
                components: [],
              },
            ],
          },
        ],
      },
    ],
  };
}

export default function Home() {
  const [project, setProject] = useState<Project>(createDefaultProject);
  const [displayUnit, setDisplayUnit] = useState<LengthUnit>('m');
  const [activeTool, setActiveTool] = useState<CadTool>('select');

  // Drawing state
  const [entities, setEntities] = useState<SourceEntity[]>([]);
  const [layers, setLayers] = useState<LayerInfo[]>([]);
  const [hiddenLayerIds, setHiddenLayerIds] = useState<Set<string>>(new Set());
  const [extents, setExtents] = useState<BoundingBox2D | undefined>(undefined);
  const [selectedEntity, setSelectedEntity] = useState<SourceEntity | null>(null);

  // Imported plan scans / drone orthomosaics
  const [rasters, setRasters] = useState<RasterSource[]>([]);

  const combinedExtents = useMemo(
    () => combineExtents([extents, getRasterDrawingExtents(rasters)]),
    [extents, rasters]
  );

  // Physical Walls state
  const [walls, setWalls] = useState<Wall[]>([]);
  const [selectedWall, setSelectedWall] = useState<Wall | null>(null);
  const [activeWallMaterialId, setActiveWallMaterialId] = useState<string>('drywall');
  const [activeWallHeightMetres, setActiveWallHeightMetres] = useState<Metre>(toMetres(3.0, 'm'));

  const handleAddWall = (newWall: Wall) => {
    setWalls((prev) => [...prev, newWall]);
    setSelectedWall(newWall);
  };

  const handleUpdateWall = (updated: Wall) => {
    setWalls((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
    setSelectedWall(updated);
  };

  const handleDeleteWall = (id: string) => {
    setWalls((prev) => prev.filter((w) => w.id !== id));
    if (selectedWall?.id === id) {
      setSelectedWall(null);
    }
  };

  const handleConvertToWall = (entity: SourceEntity, materialId: string) => {
    const mat = getWallMaterial(materialId);
    const g = entity.geometry;
    const newWalls: Wall[] = [];

    if (g.type === 'LINE') {
      newWalls.push({
        id: asId(createId('wal')),
        segment: { p1: g.p1, p2: g.p2 },
        thickness: mat.defaultThicknessMetres,
        height: activeWallHeightMetres,
        materialId: mat.id,
        provenance: 'cad_import',
        layer: entity.layer,
      });
    } else if (g.type === 'POLYLINE') {
      for (let i = 0; i < g.points.length - 1; i++) {
        newWalls.push({
          id: asId(createId('wal')),
          segment: { p1: g.points[i]!, p2: g.points[i + 1]! },
          thickness: mat.defaultThicknessMetres,
          height: activeWallHeightMetres,
          materialId: mat.id,
          provenance: 'cad_import',
          layer: entity.layer,
        });
      }
      if (g.closed && g.points.length > 2) {
        newWalls.push({
          id: asId(createId('wal')),
          segment: { p1: g.points[g.points.length - 1]!, p2: g.points[0]! },
          thickness: mat.defaultThicknessMetres,
          height: activeWallHeightMetres,
          materialId: mat.id,
          provenance: 'cad_import',
          layer: entity.layer,
        });
      }
    }

    if (newWalls.length > 0) {
      setWalls((prev) => [...prev, ...newWalls]);
      setSelectedWall(newWalls[0]!);
      setSelectedEntity(null);
    }
  };

  // Components state (Wi-Fi APs, Cameras, Routers, Switches, Racks, Outlets)
  const [components, setComponents] = useState<ComponentInstance[]>([]);
  const [customDefinitions, setCustomDefinitions] = useState<ComponentDefinition[]>([]);
  const [selectedComponent, setSelectedComponent] = useState<ComponentInstance | null>(null);
  const [placingDefinition, setPlacingDefinition] = useState<ComponentDefinition | null>(null);
  const [isComponentPaletteOpen, setIsComponentPaletteOpen] = useState(false);

  // Transient survey measurements (drawn with the Measure tool)
  const [measurements, setMeasurements] = useState<MeasurementItem[]>([]);

  // Undo/redo: one snapshot covers every editable document slice.
  const documentSnapshot = useMemo<DocumentSnapshot>(
    () => ({
      project,
      entities,
      layers,
      extents,
      rasters,
      walls,
      components,
      customDefinitions,
      measurements,
    }),
    [
      project,
      entities,
      layers,
      extents,
      rasters,
      walls,
      components,
      customDefinitions,
      measurements,
    ]
  );

  const restoreDocumentSnapshot = useCallback((snapshot: DocumentSnapshot) => {
    setProject(snapshot.project);
    setEntities(snapshot.entities);
    setLayers(snapshot.layers);
    setExtents(snapshot.extents);
    setRasters(snapshot.rasters);
    setWalls(snapshot.walls);
    setComponents(snapshot.components);
    setCustomDefinitions(snapshot.customDefinitions);
    setMeasurements(snapshot.measurements);

    // Keep selections pointing at restored objects where possible.
    setSelectedEntity((prev) =>
      prev ? snapshot.entities.find((entity) => entity.id === prev.id) ?? null : null
    );
    setSelectedWall((prev) =>
      prev ? snapshot.walls.find((wall) => wall.id === prev.id) ?? null : null
    );
    setSelectedComponent((prev) =>
      prev ? snapshot.components.find((component) => component.id === prev.id) ?? null : null
    );
  }, []);

  const isSameDocumentSnapshot = useCallback(
    (a: DocumentSnapshot, b: DocumentSnapshot) =>
      a.project === b.project &&
      a.entities === b.entities &&
      a.layers === b.layers &&
      a.extents === b.extents &&
      a.rasters === b.rasters &&
      a.walls === b.walls &&
      a.components === b.components &&
      a.customDefinitions === b.customDefinitions &&
      a.measurements === b.measurements,
    []
  );

  const history = useUndoRedo(
    documentSnapshot,
    restoreDocumentSnapshot,
    isSameDocumentSnapshot
  );

  // Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y redoes.
  useEffect(() => {
    const handleHistoryShortcut = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;

      // Leave native text-field undo untouched.
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          history.redo();
        } else {
          history.undo();
        }
      } else if (e.key.toLowerCase() === 'y') {
        e.preventDefault();
        history.redo();
      }
    };

    window.addEventListener('keydown', handleHistoryShortcut);
    return () => window.removeEventListener('keydown', handleHistoryShortcut);
  }, [history.undo, history.redo]);

  const handleCreateCustomDefinition = (newDef: ComponentDefinition) => {
    setCustomDefinitions((prev) => [...prev, newDef]);
  };

  const handleDeleteCustomDefinition = (id: string) => {
    setCustomDefinitions((prev) => prev.filter((d) => d.id !== id));
  };

  // Overlays
  const [overlays, setOverlays] = useState<OverlayOptions>({
    showSourceDrawing: true,
    showRasterImage: true,
    showInterpretedGeometry: true,
    showMeasurements: true,
    showGrid: true,
    showWalls: true,
    showCctvOcclusion: true,
    showSignalAbsorption: true,
  });

  // Modals & Viewport Ref
  const cadViewportRef = useRef<CadViewportHandle>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isRasterImportModalOpen, setIsRasterImportModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isAiSettingsOpen, setIsAiSettingsOpen] = useState(false);
  const [aiSettings, setAiSettings] = useState<AiSettings>(() => loadAiSettings());
  const [calibrationModalData, setCalibrationModalData] = useState<{
    isOpen: boolean;
    measuredMetres: number;
    p1?: Vec2;
    p2?: Vec2;
  }>({ isOpen: false, measuredMetres: 0 });

  // Handle DXF import
  const handleImportComplete = useCallback(
    (result: CadImportResult, filename: string) => {
      setEntities(result.entities as SourceEntity[]);
      setLayers(result.layers as LayerInfo[]);
      setExtents(result.extents);
      setHiddenLayerIds(new Set());

      // Update project with source drawing
      setProject((prev) => {
        const floor = prev.sites[0]?.buildings[0]?.floors[0];
        if (!floor) return prev;

        const updatedFloor = {
          ...floor,
          sourceDrawings: [
            ...floor.sourceDrawings,
            {
              id: asId(createId('dwg')),
              filename,
              fileHash: result.sourceRef,
              originalUnits: result.units,
              scaleFactorToMetres: result.scaleFactorToMetres,
              extents: result.extents,
              layers: result.layers,
              entities: result.entities,
              warnings: result.warnings,
              importedAt: new Date().toISOString(),
            },
          ],
        };

        const updatedBuildings = prev.sites[0]!.buildings.map((b, i) =>
          i === 0 ? { ...b, floors: [updatedFloor] } : b
        );
        const updatedSites = prev.sites.map((s, i) =>
          i === 0 ? { ...s, buildings: updatedBuildings } : s
        );

        return { ...prev, sites: updatedSites };
      });
    },
    []
  );

  // Handle raster plan image / drone orthomosaic import
  const handleRasterImport = useCallback((raster: RasterSource) => {
    setRasters((prev) => [...prev, raster]);
    // Imported images use an approximate starting width; guide the user into
    // two-point calibration immediately.
    setActiveTool('calibrate');
  }, []);

  const handleUpdateRaster = useCallback((updated: RasterSource) => {
    setRasters((prev) => prev.map((raster) => (raster.id === updated.id ? updated : raster)));
  }, []);

  const handleRemoveRaster = useCallback((id: string) => {
    setRasters((prev) => prev.filter((raster) => raster.id !== id));
  }, []);

  // Handle Layer Toggle
  const handleToggleLayer = (layerId: string) => {
    setHiddenLayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(layerId)) {
        next.delete(layerId);
      } else {
        next.add(layerId);
      }
      return next;
    });
  };

  const handleToggleAllLayers = (visible: boolean) => {
    if (visible) {
      setHiddenLayerIds(new Set());
    } else {
      setHiddenLayerIds(new Set(layers.map((l) => l.id)));
    }
  };

  // Calibration trigger
  const handleCalibrationPointsReady = (p1: Vec2, p2: Vec2, measuredMetres: number) => {
    setCalibrationModalData({
      isOpen: true,
      measuredMetres,
      p1,
      p2,
    });
  };

  // Apply calibration scale factor
  const handleApplyCalibration = (ratio: number) => {
    setEntities((prev) =>
      prev.map((ent) => {
        const g = ent.geometry;
        if (g.type === 'LINE') {
          return {
            ...ent,
            geometry: {
              ...g,
              p1: { x: g.p1.x * ratio, y: g.p1.y * ratio },
              p2: { x: g.p2.x * ratio, y: g.p2.y * ratio },
            },
          };
        }
        if (g.type === 'POLYLINE') {
          return {
            ...ent,
            geometry: {
              ...g,
              points: g.points.map((p) => ({ x: p.x * ratio, y: p.y * ratio })),
            },
          };
        }
        if (g.type === 'CIRCLE') {
          return {
            ...ent,
            geometry: {
              ...g,
              center: { x: g.center.x * ratio, y: g.center.y * ratio },
              radius: g.radius * ratio,
            },
          };
        }
        if (g.type === 'ARC') {
          return {
            ...ent,
            geometry: {
              ...g,
              center: { x: g.center.x * ratio, y: g.center.y * ratio },
              radius: g.radius * ratio,
            },
          };
        }
        if (g.type === 'TEXT') {
          return {
            ...ent,
            geometry: {
              ...g,
              position: { x: g.position.x * ratio, y: g.position.y * ratio },
              height: g.height === undefined ? undefined : g.height * ratio,
            },
          };
        }
        if (g.type === 'INSERT') {
          return {
            ...ent,
            geometry: {
              ...g,
              position: { x: g.position.x * ratio, y: g.position.y * ratio },
              scale: g.scale
                ? { x: g.scale.x * ratio, y: g.scale.y * ratio }
                : undefined,
            },
          };
        }
        if (g.type === 'OTHER' && g.position) {
          return {
            ...ent,
            geometry: {
              ...g,
              position: { x: g.position.x * ratio, y: g.position.y * ratio },
            },
          };
        }
        return ent;
      })
    );

    if (extents) {
      setExtents({
        min: { x: extents.min.x * ratio, y: extents.min.y * ratio },
        max: { x: extents.max.x * ratio, y: extents.max.y * ratio },
      });
    }

    if (rasters.length > 0) {
      const p1 = calibrationModalData.p1 ?? { x: 0, y: 0 };
      const p2 = calibrationModalData.p2 ?? { x: 0, y: 0 };
      const calibration = createRasterCalibration({
        p1,
        p2,
        measuredDistanceMetres: calibrationModalData.measuredMetres,
        knownDistanceMetres: calibrationModalData.measuredMetres * ratio,
        ratio,
      });
      setRasters((prev) => prev.map((raster) => calibrateRaster(raster, calibration)));
    }

    setActiveTool('select');
  };

  // Component Actions
  const handleStartPlacing = (def: ComponentDefinition) => {
    setPlacingDefinition(def);
    setSelectedComponent(null);
  };

  const handlePlaceComponent = (instance: ComponentInstance) => {
    setComponents((prev) => [...prev, instance]);
    setSelectedComponent(instance);
    // Keep placing or cancel
    setPlacingDefinition(null);
  };

  const handleUpdateComponent = (updated: ComponentInstance) => {
    setComponents((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    setSelectedComponent(updated);
  };

  const handleDeleteComponent = (id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
    if (selectedComponent?.id === id) {
      setSelectedComponent(null);
    }
  };

  // Project file save
  const handleSaveProject = () => {
    const floor = project.sites[0]?.buildings[0]?.floors[0];
    const updatedSourceDrawings = (floor?.sourceDrawings ?? []).map((drawing, index) =>
      index === 0
        ? {
            ...drawing,
            entities,
            layers,
            extents: extents ?? drawing.extents,
          }
        : drawing
    );

    const updatedFloor = {
      ...(floor || {
        id: asId(createId('flr')),
        name: 'Level 1',
        elevation: toMetres(0, 'm'),
        height: toMetres(3.5, 'm'),
        sourceDrawings: [],
        rasters: [],
        walls: [],
        openings: [],
        rooms: [],
      }),
      sourceDrawings: updatedSourceDrawings,
      rasters,
      walls,
      components,
    };

    const updatedBuildings = project.sites[0]!.buildings.map((b, i) =>
      i === 0 ? { ...b, floors: [updatedFloor] } : b
    );
    const updatedSites = project.sites.map((s, i) =>
      i === 0 ? { ...s, buildings: updatedBuildings } : s
    );

    const projectToSave: Project = {
      ...project,
      metadata: {
        ...project.metadata,
        updatedAt: new Date().toISOString(),
      },
      sites: updatedSites,
      customComponentDefinitions: customDefinitions,
    };
    const jsonStr = serializeProject(projectToSave);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.metadata.name.toLowerCase().replace(/\s+/g, '_')}.siteplan.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Project file open
  const handleOpenProject = async (file: File) => {
    try {
      const text = await file.text();
      const loaded = deserializeProject(text);
      setProject(loaded);

      const loadedFloor = loaded.sites[0]?.buildings[0]?.floors[0];

      // Restore drawings
      const firstDrawing = loadedFloor?.sourceDrawings[0];
      if (firstDrawing) {
        setEntities(firstDrawing.entities as SourceEntity[]);
        setLayers(firstDrawing.layers as LayerInfo[]);
        setExtents(firstDrawing.extents);
        setHiddenLayerIds(new Set());
      } else {
        setEntities([]);
        setLayers([]);
        setExtents(undefined);
      }

      // Restore imported plan images / orthomosaics
      setRasters([...(loadedFloor?.rasters || [])]);

      // Restore custom component definitions
      setCustomDefinitions([...(loaded.customComponentDefinitions || [])]);

      // Restore physical walls
      const loadedWalls = loadedFloor?.walls || [];
      setWalls([...loadedWalls]);
      setSelectedWall(null);

      // Restore components
      const loadedComponents = loadedFloor?.components || [];
      setComponents([...loadedComponents]);
      setSelectedComponent(null);

      // Measurements are session-only and do not belong to the loaded project.
      setMeasurements([]);
      // Start a fresh undo history for the newly opened document.
      history.reset();
    } catch (err: any) {
      alert(`Failed to load project: ${err.message}`);
    }
  };

  const handleNewProject = () => {
    if (confirm('Create new project? Any unsaved changes will be lost.')) {
      setProject(createDefaultProject());
      setEntities([]);
      setLayers([]);
      setHiddenLayerIds(new Set());
      setExtents(undefined);
      setSelectedEntity(null);
      setRasters([]);
      setWalls([]);
      setSelectedWall(null);
      setComponents([]);
      setCustomDefinitions([]);
      setSelectedComponent(null);
      setPlacingDefinition(null);
      setMeasurements([]);
      history.reset();
    }
  };

  const handleSaveAiSettings = (settings: AiSettings) => {
    setAiSettings(saveAiSettings(settings));
  };

  const handleClearAiSettings = () => {
    setAiSettings(clearAiSettings());
  };

  // Print-sheet details are part of the project so they survive save/reopen.
  const handleUpdateSheet = (sheet: SurveySheetDetails) => {
    setProject((prev) => ({
      ...prev,
      metadata: {
        ...prev.metadata,
        sheet,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const [viewportAction, setViewportAction] = useState<ViewportAction | null>(null);

  const handleZoomIn = () => setViewportAction({ type: 'zoomIn', timestamp: Date.now() });
  const handleZoomOut = () => setViewportAction({ type: 'zoomOut', timestamp: Date.now() });
  const handleZoomExtents = () => setViewportAction({ type: 'zoomExtents', timestamp: Date.now() });
  const handleRefreshPrintImage = useCallback(
    (theme: 'light' | 'dark') =>
      cadViewportRef.current?.captureCanvasImage(theme) || '',
    []
  );

  return (
    <div
      className={`app-shell ${
        isPrintModalOpen ? 'print-sheet-open' : ''
      } flex flex-col h-screen w-screen overflow-hidden bg-slate-950 select-none`}
    >
      <ProjectHeader
        projectName={project.metadata.name}
        displayUnit={displayUnit}
        onDisplayUnitChange={setDisplayUnit}
        onNewProject={handleNewProject}
        onOpenProject={handleOpenProject}
        onSaveProject={handleSaveProject}
        onUndo={history.undo}
        onRedo={history.redo}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onOpenImportModal={() => setIsImportModalOpen(true)}
        onOpenRasterImportModal={() => setIsRasterImportModalOpen(true)}
        onOpenPrintModal={() => setIsPrintModalOpen(true)}
        hasDrawings={entities.length > 0 || rasters.length > 0}
      />

      <div className="relative flex-1 flex overflow-hidden">
        {/* ToolBar */}
        <ToolBar
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomExtents={handleZoomExtents}
          onOpenComponentPalette={() => setIsComponentPaletteOpen((prev) => !prev)}
          isComponentPaletteOpen={isComponentPaletteOpen}
          placedComponentCount={components.length}
        />

        {/* Component Catalogue Palette */}
        <ComponentPalette
          isOpen={isComponentPaletteOpen}
          onClose={() => setIsComponentPaletteOpen(false)}
          onSelectComponentForPlacement={handleStartPlacing}
          displayUnit={displayUnit}
          customDefinitions={customDefinitions}
          onCreateCustomDefinition={handleCreateCustomDefinition}
          onDeleteCustomDefinition={handleDeleteCustomDefinition}
          aiSettings={aiSettings}
          onOpenAiSettings={() => setIsAiSettingsOpen(true)}
        />

        {/* Viewport Canvas */}
        <CadViewport
          ref={cadViewportRef}
          entities={entities}
          layers={layers}
          hiddenLayerIds={hiddenLayerIds}
          overlays={overlays}
          activeTool={activeTool}
          displayUnit={displayUnit}
          extents={combinedExtents}
          selectedEntityId={selectedEntity?.id}
          viewportAction={viewportAction}
          rasters={rasters}
          components={components}
          customDefinitions={customDefinitions}
          selectedComponentId={selectedComponent?.id}
          placingDefinition={placingDefinition}
          onSelectComponent={setSelectedComponent}
          onPlaceComponent={handlePlaceComponent}
          onUpdateComponent={handleUpdateComponent}
          onDeleteComponent={handleDeleteComponent}
          onCancelPlacing={() => setPlacingDefinition(null)}
          walls={walls}
          selectedWallId={selectedWall?.id}
          onSelectWall={setSelectedWall}
          onAddWall={handleAddWall}
          onUpdateWall={handleUpdateWall}
          onDeleteWall={handleDeleteWall}
          measurements={measurements}
          onMeasurementsChange={setMeasurements}
          activeWallMaterialId={activeWallMaterialId}
          onActiveWallMaterialChange={setActiveWallMaterialId}
          activeWallHeightMetres={activeWallHeightMetres}
          onActiveWallHeightChange={setActiveWallHeightMetres}
          onSelectEntity={setSelectedEntity}
          onCalibrationPointsReady={handleCalibrationPointsReady}
        />

        {/* Right Dock: Panels */}
        <div className="absolute top-4 right-4 z-20 flex max-h-[calc(100%-2rem)] flex-col gap-3 overflow-y-auto overscroll-contain cad-scrollbar [&>*]:shrink-0 pr-1 -mr-1">
          <OverlayPanel
            overlays={overlays}
            onChange={(key, val) =>
              setOverlays((prev) => ({ ...prev, [key]: val }))
            }
          />
          <LayerPanel
            layers={layers}
            hiddenLayerIds={hiddenLayerIds}
            onToggleLayer={handleToggleLayer}
            onToggleAllLayers={handleToggleAllLayers}
          />
          <RasterPanel
            rasters={rasters}
            displayUnit={displayUnit}
            onUpdate={handleUpdateRaster}
            onRemove={handleRemoveRaster}
          />
          {selectedWall && (
            <WallPropertiesPanel
              wall={selectedWall}
              displayUnit={displayUnit}
              onUpdate={handleUpdateWall}
              onDelete={handleDeleteWall}
              onClose={() => setSelectedWall(null)}
            />
          )}
          {selectedComponent && !selectedWall && (
            <ComponentPropertiesPanel
              instance={selectedComponent}
              displayUnit={displayUnit}
              customDefinitions={customDefinitions}
              onUpdate={handleUpdateComponent}
              onDelete={handleDeleteComponent}
              onClose={() => setSelectedComponent(null)}
            />
          )}
          {selectedEntity && !selectedComponent && !selectedWall && (
            <PropertiesPanel
              selectedEntity={selectedEntity}
              displayUnit={displayUnit}
              onClose={() => setSelectedEntity(null)}
              onConvertToWall={handleConvertToWall}
            />
          )}
        </div>
      </div>

      {/* Modals */}
      <DxfImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportComplete={handleImportComplete}
      />

      <RasterImportModal
        isOpen={isRasterImportModalOpen}
        onClose={() => setIsRasterImportModalOpen(false)}
        onImportRaster={handleRasterImport}
      />

      <ScaleCalibrationModal
        isOpen={calibrationModalData.isOpen}
        measuredMetres={calibrationModalData.measuredMetres}
        currentDisplayUnit={displayUnit}
        onClose={() =>
          setCalibrationModalData((prev) => ({ ...prev, isOpen: false }))
        }
        onApplyCalibration={handleApplyCalibration}
      />

      <AiSettingsModal
        isOpen={isAiSettingsOpen}
        settings={aiSettings}
        onClose={() => setIsAiSettingsOpen(false)}
        onSave={handleSaveAiSettings}
        onClear={handleClearAiSettings}
      />

      <PrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        projectName={project.metadata.name}
        displayUnit={displayUnit}
        sheet={project.metadata.sheet}
        onUpdateSheet={handleUpdateSheet}
        components={components}
        customDefinitions={customDefinitions}
        walls={walls}
        viewportImage=""
        onRefreshImage={handleRefreshPrintImage}
      />
    </div>
  );
}
