'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  type Vec2,
  type SourceEntity,
  type LayerInfo,
  type LengthUnit,
  type BoundingBox2D,
  formatLength,
  fromMetres,
  TOLERANCES,
} from '@siteplan/domain';
import {
  worldToScreen,
  screenToWorld,
  distance,
  type Camera2D,
  type ViewportSize,
} from '@siteplan/geometry';
import { type CadTool, type MeasurementItem } from './types';
import { type OverlayOptions } from './OverlayPanel';

interface CadViewportProps {
  entities: SourceEntity[];
  layers: LayerInfo[];
  hiddenLayerIds: Set<string>;
  overlays: OverlayOptions;
  activeTool: CadTool;
  displayUnit: LengthUnit;
  extents?: BoundingBox2D;
  selectedEntityId?: string | null;
  onSelectEntity?: (entity: SourceEntity | null) => void;
  onCalibrationPointsReady?: (p1: Vec2, p2: Vec2, measuredMetres: number) => void;
}

export const CadViewport: React.FC<CadViewportProps> = ({
  entities,
  layers,
  hiddenLayerIds,
  overlays,
  activeTool,
  displayUnit,
  extents,
  selectedEntityId,
  onSelectEntity,
  onCalibrationPointsReady,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Camera state (metres, zoom = pixels / metre)
  const [camera, setCamera] = useState<Camera2D>({ x: 5, y: 5, zoom: 40 });
  const [cursorWorld, setCursorWorld] = useState<Vec2>({ x: 0, y: 0 });

  // Interactive interaction states
  const isDragging = useRef(false);
  const lastMousePos = useRef<Vec2>({ x: 0, y: 0 });
  const isSpacePressed = useRef(false);

  // Tool active points (for measurement / calibration)
  const [activePoints, setActivePoints] = useState<Vec2[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementItem[]>([]);
  const [hoveredSnapPoint, setHoveredSnapPoint] = useState<Vec2 | null>(null);

  // Fit view to extents when loaded
  const fitToExtents = useCallback(
    (targetExtents?: BoundingBox2D) => {
      const box = targetExtents ?? extents;
      if (!box || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const w = Math.max(0.1, box.max.x - box.min.x);
      const h = Math.max(0.1, box.max.y - box.min.y);

      const padding = 60;
      const zoomX = (rect.width - padding * 2) / w;
      const zoomY = (rect.height - padding * 2) / h;
      const fitZoom = Math.min(zoomX, zoomY, 200);

      setCamera({
        x: (box.min.x + box.max.x) / 2,
        y: (box.min.y + box.max.y) / 2,
        zoom: Math.max(5, fitZoom),
      });
    },
    [extents]
  );

  // Initial fit when extents change
  useEffect(() => {
    if (extents && extents.max.x > extents.min.x) {
      fitToExtents(extents);
    }
  }, [extents, fitToExtents]);

  // Keyboard shortcut listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePressed.current = true;
      } else if (e.key === 'Escape') {
        setActivePoints([]);
        setHoveredSnapPoint(null);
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
  }, []);

  // Snapping: Find closest vertex within snap radius in physical space
  const findSnapPoint = useCallback(
    (worldPt: Vec2, currentZoom: number): Vec2 | null => {
      // 15 screen pixels in world metres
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

      return closestPt;
    },
    [entities, hiddenLayerIds]
  );

  // Mouse Wheel Zoom centered at cursor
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

    // Point in world under cursor before zoom
    const worldBefore = screenToWorld(mouseScreen, camera, viewport);

    const zoomFactor = e.deltaY < 0 ? 1.15 : 0.85;
    const newZoom = Math.max(0.5, Math.min(2000, camera.zoom * zoomFactor));

    // Shift camera so worldBefore remains under cursor
    const cx = viewport.width / 2;
    const cy = viewport.height / 2;
    const newCamX = worldBefore.x - (mouseScreen.x - cx) / newZoom;
    const newCamY = worldBefore.y + (mouseScreen.y - cy) / newZoom;

    setCamera({ x: newCamX, y: newCamY, zoom: newZoom });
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
    if (
      isDragging.current &&
      (activeTool === 'pan' || isSpacePressed.current || e.buttons === 4)
    ) {
      const dx = mouseScreen.x - lastMousePos.current.x;
      const dy = mouseScreen.y - lastMousePos.current.y;

      setCamera((prev) => ({
        ...prev,
        x: prev.x - dx / prev.zoom,
        y: prev.y + dy / prev.zoom,
      }));
    }

    lastMousePos.current = mouseScreen;

    // World coordinate at cursor
    const rawWorld = screenToWorld(mouseScreen, camera, viewport);

    // Vertex snap calculation if measuring or calibrating
    if (activeTool === 'measure' || activeTool === 'calibrate') {
      const snap = findSnapPoint(rawWorld, camera.zoom);
      setHoveredSnapPoint(snap);
      setCursorWorld(snap || rawWorld);
    } else {
      setHoveredSnapPoint(null);
      setCursorWorld(rawWorld);
    }
  };

  // Mouse Down
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 1 || activeTool === 'pan' || isSpacePressed.current) {
      isDragging.current = true;
      const rect = canvasRef.current!.getBoundingClientRect();
      lastMousePos.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      return;
    }

    if (e.button === 0) {
      const targetPoint = hoveredSnapPoint || cursorWorld;

      if (activeTool === 'select') {
        // Selection: find entity closest to click
        let selected: SourceEntity | null = null;
        let minD = 10 / camera.zoom;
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
      } else if (activeTool === 'measure') {
        if (activePoints.length === 0) {
          setActivePoints([targetPoint]);
        } else if (activePoints.length === 1) {
          const p1 = activePoints[0]!;
          const p2 = targetPoint;
          const dist = distance(p1, p2);
          setMeasurements((prev) => [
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
  };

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

    const viewport: ViewportSize = { width, height };

    // 1. Clear background (Slate 900)
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, width, height);

    // 2. Adaptive Scale Grid
    if (overlays.showGrid) {
      renderAdaptiveGrid(ctx, camera, viewport);
    }

    // 3. Origin axes (Red East +X, Green North +Y)
    const originScreen = worldToScreen({ x: 0, y: 0 }, camera, viewport);
    ctx.lineWidth = 1.5;
    // X Axis (Red)
    ctx.strokeStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(originScreen.x, originScreen.y);
    ctx.lineTo(originScreen.x + 40, originScreen.y);
    ctx.stroke();

    // Y Axis (Green)
    ctx.strokeStyle = '#22C55E';
    ctx.beginPath();
    ctx.moveTo(originScreen.x, originScreen.y);
    ctx.lineTo(originScreen.x, originScreen.y - 40);
    ctx.stroke();

    // Axis labels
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
        ctx.strokeStyle = isSelected ? '#38BDF8' : ent.color || '#CBD5E1';
        ctx.fillStyle = ctx.strokeStyle;
        ctx.lineWidth = isSelected ? 2.5 : 1.2;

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
          const radiusScreen = g.radius * camera.zoom;
          ctx.beginPath();
          ctx.arc(centerScreen.x, centerScreen.y, radiusScreen, 0, Math.PI * 2);
          ctx.stroke();
        } else if (g.type === 'ARC') {
          const centerScreen = worldToScreen(g.center, camera, viewport);
          const radiusScreen = g.radius * camera.zoom;
          ctx.beginPath();
          // Adjust for canvas Y-down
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
          ctx.font = `${Math.max(10, (g.height || 0.3) * camera.zoom)}px sans-serif`;
          ctx.fillText(g.text, pos.x, pos.y);
        }
      }
    }

    // 5. Measurements & Active tool lines
    if (overlays.showMeasurements) {
      for (const m of measurements) {
        renderDimension(ctx, m.p1, m.p2, m.distanceMetres, camera, viewport, displayUnit);
      }
    }

    // Active tool preview line
    if (activePoints.length === 1) {
      const p1 = activePoints[0]!;
      const p2 = hoveredSnapPoint || cursorWorld;
      const d = distance(p1, p2);
      renderDimension(ctx, p1, p2, d, camera, viewport, displayUnit, true);
    }

    // 6. Snap Box indicator
    if (hoveredSnapPoint) {
      const snapScreen = worldToScreen(hoveredSnapPoint, camera, viewport);
      ctx.strokeStyle = '#22D3EE'; // Cyan 400
      ctx.lineWidth = 1.5;
      ctx.strokeRect(snapScreen.x - 5, snapScreen.y - 5, 10, 10);
    }

    // 7. Dynamic Scale Bar (Bottom Left)
    renderScaleBar(ctx, camera.zoom, viewport, displayUnit);

    ctx.restore();
  }, [
    camera,
    entities,
    hiddenLayerIds,
    overlays,
    selectedEntityId,
    measurements,
    activePoints,
    hoveredSnapPoint,
    cursorWorld,
    displayUnit,
  ]);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-full w-full bg-slate-900 overflow-hidden cursor-crosshair select-none"
    >
      <canvas
        ref={canvasRef}
        onWheel={handleWheel}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        className="w-full h-full block"
      />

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
          Zoom: {(camera.zoom).toFixed(1)} px/m
        </div>
      </div>
    </div>
  );
};

// Helper: Render Adaptive Grid
function renderAdaptiveGrid(
  ctx: CanvasRenderingContext2D,
  camera: Camera2D,
  viewport: ViewportSize
) {
  // Desired grid line spacing between 40px and 120px
  const targetPx = 80;
  const rawWorldStep = targetPx / camera.zoom;

  // Nice intervals: 0.01, 0.05, 0.1, 0.5, 1, 5, 10, 50, 100, 500, etc.
  const power = Math.pow(10, Math.floor(Math.log10(rawWorldStep)));
  let step = power;
  if (rawWorldStep / power > 5) step = power * 5;
  else if (rawWorldStep / power > 2) step = power * 2;

  const minX = camera.x - viewport.width / (2 * camera.zoom);
  const maxX = camera.x + viewport.width / (2 * camera.zoom);
  const minY = camera.y - viewport.height / (2 * camera.zoom);
  const maxY = camera.y + viewport.height / (2 * camera.zoom);

  const startX = Math.floor(minX / step) * step;
  const startY = Math.floor(minY / step) * step;

  ctx.strokeStyle = '#1E293B'; // Grid Slate 800
  ctx.lineWidth = 0.8;
  ctx.beginPath();

  for (let x = startX; x <= maxX; x += step) {
    const s = worldToScreen({ x, y: 0 }, camera, viewport);
    ctx.moveTo(s.x, 0);
    ctx.lineTo(s.x, viewport.height);
  }

  for (let y = startY; y <= maxY; y += step) {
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
  isActive: boolean = false
) {
  const s1 = worldToScreen(p1, camera, viewport);
  const s2 = worldToScreen(p2, camera, viewport);

  ctx.save();
  ctx.strokeStyle = isActive ? '#F59E0B' : '#38BDF8';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 1.5;
  if (isActive) ctx.setLineDash([4, 4]);

  // Main line
  ctx.beginPath();
  ctx.moveTo(s1.x, s1.y);
  ctx.lineTo(s2.x, s2.y);
  ctx.stroke();

  // End ticks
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

  // Dimension Text
  const mx = (s1.x + s2.x) / 2;
  const my = (s1.y + s2.y) / 2;
  const label = formatLength(distanceMetres, displayUnit, 3);

  ctx.font = '11px monospace';
  const textWidth = ctx.measureText(label).width;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(mx - textWidth / 2 - 4, my - 8, textWidth + 8, 16);
  ctx.strokeStyle = isActive ? '#F59E0B' : '#38BDF8';
  ctx.strokeRect(mx - textWidth / 2 - 4, my - 8, textWidth + 8, 16);

  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, mx, my);

  ctx.restore();
}

// Helper: Scale Bar
function renderScaleBar(
  ctx: CanvasRenderingContext2D,
  zoom: number,
  viewport: ViewportSize,
  displayUnit: LengthUnit
) {
  // Desired scale bar pixel width around 100-150px
  const targetPx = 120;
  const targetMetres = targetPx / zoom;

  // Nice physical lengths: 0.1, 0.5, 1, 2, 5, 10, 20, 50, 100
  const intervals = [0.01, 0.05, 0.1, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
  let barMetres = 1;
  for (const step of intervals) {
    if (step * zoom <= 180) {
      barMetres = step;
    }
  }

  const barPx = barMetres * zoom;
  const x = 20;
  const y = viewport.height - 24;

  ctx.save();
  ctx.strokeStyle = '#F8FAFC';
  ctx.fillStyle = '#F8FAFC';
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
