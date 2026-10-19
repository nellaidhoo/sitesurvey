'use client';

import React, { useState, useCallback } from 'react';
import {
  type Project,
  type SourceEntity,
  type LayerInfo,
  type LengthUnit,
  type CadImportResult,
  type Vec2,
  type BoundingBox2D,
  type ComponentInstance,
  type ComponentDefinition,
  createId,
  asId,
  toMetres,
} from '@siteplan/domain';
import { serializeProject, deserializeProject } from '@siteplan/persistence';
import { ProjectHeader } from '@/components/cad/ProjectHeader';
import { ToolBar } from '@/components/cad/ToolBar';
import { CadViewport } from '@/components/cad/CadViewport';
import { LayerPanel } from '@/components/cad/LayerPanel';
import { OverlayPanel, type OverlayOptions } from '@/components/cad/OverlayPanel';
import { PropertiesPanel } from '@/components/cad/PropertiesPanel';
import { ComponentPalette } from '@/components/cad/ComponentPalette';
import { ComponentPropertiesPanel } from '@/components/cad/ComponentPropertiesPanel';
import { DxfImportModal } from '@/components/cad/DxfImportModal';
import { ScaleCalibrationModal } from '@/components/cad/ScaleCalibrationModal';
import { type CadTool, type ViewportAction } from '@/components/cad/types';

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

  // Components state (Wi-Fi APs, Cameras, Routers, Switches, Racks, Outlets)
  const [components, setComponents] = useState<ComponentInstance[]>([]);
  const [selectedComponent, setSelectedComponent] = useState<ComponentInstance | null>(null);
  const [placingDefinition, setPlacingDefinition] = useState<ComponentDefinition | null>(null);
  const [isComponentPaletteOpen, setIsComponentPaletteOpen] = useState(false);

  // Overlays
  const [overlays, setOverlays] = useState<OverlayOptions>({
    showSourceDrawing: true,
    showInterpretedGeometry: true,
    showMeasurements: true,
    showGrid: true,
  });

  // Modals
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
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
        return ent;
      })
    );

    if (extents) {
      setExtents({
        min: { x: extents.min.x * ratio, y: extents.min.y * ratio },
        max: { x: extents.max.x * ratio, y: extents.max.y * ratio },
      });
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
    const updatedFloor = {
      ...(floor || {
        id: asId(createId('flr')),
        name: 'Level 1',
        elevation: toMetres(0, 'm'),
        height: toMetres(3.5, 'm'),
        sourceDrawings: [],
        walls: [],
        openings: [],
        rooms: [],
      }),
      components,
    };

    const updatedBuildings = project.sites[0]!.buildings.map((b, i) =>
      i === 0 ? { ...b, floors: [updatedFloor] } : b
    );
    const updatedSites = project.sites.map((s, i) =>
      i === 0 ? { ...s, buildings: updatedBuildings } : s
    );

    const projectToSave = { ...project, sites: updatedSites };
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

      // Restore drawings
      const firstDrawing = loaded.sites[0]?.buildings[0]?.floors[0]?.sourceDrawings[0];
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

      // Restore components
      const loadedComponents = loaded.sites[0]?.buildings[0]?.floors[0]?.components || [];
      setComponents([...loadedComponents]);
      setSelectedComponent(null);
    } catch (err: any) {
      alert(`Failed to load project: ${err.message}`);
    }
  };

  const handleNewProject = () => {
    if (confirm('Create new project? Any unsaved changes will be lost.')) {
      setProject(createDefaultProject());
      setEntities([]);
      setLayers([]);
      setExtents(undefined);
      setSelectedEntity(null);
      setComponents([]);
      setSelectedComponent(null);
      setPlacingDefinition(null);
    }
  };

  const [viewportAction, setViewportAction] = useState<ViewportAction | null>(null);

  const handleZoomIn = () => setViewportAction({ type: 'zoomIn', timestamp: Date.now() });
  const handleZoomOut = () => setViewportAction({ type: 'zoomOut', timestamp: Date.now() });
  const handleZoomExtents = () => setViewportAction({ type: 'zoomExtents', timestamp: Date.now() });

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 select-none">
      <ProjectHeader
        projectName={project.metadata.name}
        displayUnit={displayUnit}
        onDisplayUnitChange={setDisplayUnit}
        onNewProject={handleNewProject}
        onOpenProject={handleOpenProject}
        onSaveProject={handleSaveProject}
        onOpenImportModal={() => setIsImportModalOpen(true)}
        hasDrawings={entities.length > 0}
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
        />

        {/* Viewport Canvas */}
        <CadViewport
          entities={entities}
          layers={layers}
          hiddenLayerIds={hiddenLayerIds}
          overlays={overlays}
          activeTool={activeTool}
          displayUnit={displayUnit}
          extents={extents}
          selectedEntityId={selectedEntity?.id}
          viewportAction={viewportAction}
          components={components}
          selectedComponentId={selectedComponent?.id}
          placingDefinition={placingDefinition}
          onSelectComponent={setSelectedComponent}
          onPlaceComponent={handlePlaceComponent}
          onUpdateComponent={handleUpdateComponent}
          onDeleteComponent={handleDeleteComponent}
          onCancelPlacing={() => setPlacingDefinition(null)}
          onSelectEntity={setSelectedEntity}
          onCalibrationPointsReady={handleCalibrationPointsReady}
        />

        {/* Right Dock: Panels */}
        <div className="absolute top-4 right-4 z-20 flex flex-col gap-3">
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
          {selectedComponent && (
            <ComponentPropertiesPanel
              instance={selectedComponent}
              displayUnit={displayUnit}
              onUpdate={handleUpdateComponent}
              onDelete={handleDeleteComponent}
              onClose={() => setSelectedComponent(null)}
            />
          )}
          {selectedEntity && !selectedComponent && (
            <PropertiesPanel
              selectedEntity={selectedEntity}
              displayUnit={displayUnit}
              onClose={() => setSelectedEntity(null)}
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

      <ScaleCalibrationModal
        isOpen={calibrationModalData.isOpen}
        measuredMetres={calibrationModalData.measuredMetres}
        currentDisplayUnit={displayUnit}
        onClose={() =>
          setCalibrationModalData((prev) => ({ ...prev, isOpen: false }))
        }
        onApplyCalibration={handleApplyCalibration}
      />
    </div>
  );
}
