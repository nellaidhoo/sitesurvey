'use client';

import React from 'react';
import {
  MousePointer,
  Hand,
  Ruler,
  Scale,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import { type CadTool } from './types';

interface ToolBarProps {
  activeTool: CadTool;
  onSelectTool: (tool: CadTool) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomExtents: () => void;
}

export const ToolBar: React.FC<ToolBarProps> = ({
  activeTool,
  onSelectTool,
  onZoomIn,
  onZoomOut,
  onZoomExtents,
}) => {
  return (
    <div className="absolute top-4 left-4 z-20 flex flex-col gap-1 bg-slate-900/95 border border-slate-800 p-1 rounded-lg shadow-xl backdrop-blur">
      <button
        onClick={() => onSelectTool('select')}
        className={`p-2 rounded flex items-center justify-center transition ${
          activeTool === 'select'
            ? 'bg-blue-600 text-white'
            : 'text-slate-400 hover:text-white hover:bg-slate-800'
        }`}
        title="Select Tool (V)"
      >
        <MousePointer className="w-4 h-4" />
      </button>

      <button
        onClick={() => onSelectTool('pan')}
        className={`p-2 rounded flex items-center justify-center transition ${
          activeTool === 'pan'
            ? 'bg-blue-600 text-white'
            : 'text-slate-400 hover:text-white hover:bg-slate-800'
        }`}
        title="Pan Tool (H or Middle Drag)"
      >
        <Hand className="w-4 h-4" />
      </button>

      <button
        onClick={() => onSelectTool('measure')}
        className={`p-2 rounded flex items-center justify-center transition ${
          activeTool === 'measure'
            ? 'bg-blue-600 text-white'
            : 'text-slate-400 hover:text-white hover:bg-slate-800'
        }`}
        title="Measure Distance (M)"
      >
        <Ruler className="w-4 h-4" />
      </button>

      <button
        onClick={() => onSelectTool('calibrate')}
        className={`p-2 rounded flex items-center justify-center transition ${
          activeTool === 'calibrate'
            ? 'bg-amber-600 text-white'
            : 'text-slate-400 hover:text-white hover:bg-slate-800'
        }`}
        title="Scale Calibration (Click 2 known points)"
      >
        <Scale className="w-4 h-4" />
      </button>

      <div className="h-px bg-slate-800 my-1" />

      <button
        onClick={onZoomIn}
        className="p-2 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
        title="Zoom In (+)"
      >
        <ZoomIn className="w-4 h-4" />
      </button>

      <button
        onClick={onZoomOut}
        className="p-2 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
        title="Zoom Out (-)"
      >
        <ZoomOut className="w-4 h-4" />
      </button>

      <button
        onClick={onZoomExtents}
        className="p-2 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
        title="Zoom Extents (Z)"
      >
        <Maximize2 className="w-4 h-4" />
      </button>
    </div>
  );
};
