'use client';

import React from 'react';
import { SlidersHorizontal, Check } from 'lucide-react';

export interface OverlayOptions {
  showSourceDrawing: boolean;
  showRasterImage?: boolean;
  showInterpretedGeometry: boolean;
  showMeasurements: boolean;
  showGrid: boolean;
  showWalls?: boolean;
  showCctvOcclusion?: boolean;
  showSignalAbsorption?: boolean;
}

interface OverlayPanelProps {
  overlays: OverlayOptions;
  onChange: (key: keyof OverlayOptions, value: boolean) => void;
}

export const OverlayPanel: React.FC<OverlayPanelProps> = ({ overlays, onChange }) => {
  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-lg shadow-xl backdrop-blur p-2.5 w-56 text-xs">
      <div className="flex items-center gap-1.5 font-medium text-slate-200 mb-2 pb-1.5 border-b border-slate-800">
        <SlidersHorizontal className="w-3.5 h-3.5 text-blue-400" />
        <span>Overlays & View</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/50 p-1 rounded">
          <span className="text-slate-300">Source Drawing</span>
          <input
            type="checkbox"
            checked={overlays.showSourceDrawing}
            onChange={(e) => onChange('showSourceDrawing', e.target.checked)}
            className="rounded bg-slate-800 border-slate-700 text-blue-600 focus:ring-0"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/50 p-1 rounded">
          <span className="text-cyan-300">Plan Image</span>
          <input
            type="checkbox"
            checked={overlays.showRasterImage ?? true}
            onChange={(e) => onChange('showRasterImage', e.target.checked)}
            className="rounded bg-slate-800 border-slate-700 text-cyan-600 focus:ring-0"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/50 p-1 rounded">
          <span className="text-slate-300">Interpreted Model</span>
          <input
            type="checkbox"
            checked={overlays.showInterpretedGeometry}
            onChange={(e) => onChange('showInterpretedGeometry', e.target.checked)}
            className="rounded bg-slate-800 border-slate-700 text-blue-600 focus:ring-0"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/50 p-1 rounded">
          <span className="text-slate-300">Measurements</span>
          <input
            type="checkbox"
            checked={overlays.showMeasurements}
            onChange={(e) => onChange('showMeasurements', e.target.checked)}
            className="rounded bg-slate-800 border-slate-700 text-blue-600 focus:ring-0"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/50 p-1 rounded">
          <span className="text-slate-300">Scale Grid</span>
          <input
            type="checkbox"
            checked={overlays.showGrid}
            onChange={(e) => onChange('showGrid', e.target.checked)}
            className="rounded bg-slate-800 border-slate-700 text-blue-600 focus:ring-0"
          />
        </label>

        <div className="h-px bg-slate-800 my-0.5" />

        <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/50 p-1 rounded">
          <span className="text-emerald-400 font-medium">Physical Walls</span>
          <input
            type="checkbox"
            checked={overlays.showWalls ?? true}
            onChange={(e) => onChange('showWalls', e.target.checked)}
            className="rounded bg-slate-800 border-slate-700 text-emerald-600 focus:ring-0"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/50 p-1 rounded">
          <span className="text-amber-400">CCTV Occlusion</span>
          <input
            type="checkbox"
            checked={overlays.showCctvOcclusion ?? true}
            onChange={(e) => onChange('showCctvOcclusion', e.target.checked)}
            className="rounded bg-slate-800 border-slate-700 text-amber-600 focus:ring-0"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer hover:bg-slate-800/50 p-1 rounded">
          <span className="text-cyan-400">RF Signal Absorption</span>
          <input
            type="checkbox"
            checked={overlays.showSignalAbsorption ?? true}
            onChange={(e) => onChange('showSignalAbsorption', e.target.checked)}
            className="rounded bg-slate-800 border-slate-700 text-cyan-600 focus:ring-0"
          />
        </label>
      </div>
    </div>
  );
};
