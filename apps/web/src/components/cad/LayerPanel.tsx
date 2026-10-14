'use client';

import React from 'react';
import { Layers, Eye, EyeOff, CheckSquare, Square } from 'lucide-react';
import { type LayerInfo } from '@siteplan/domain';

interface LayerPanelProps {
  layers: LayerInfo[];
  hiddenLayerIds: Set<string>;
  onToggleLayer: (layerId: string) => void;
  onToggleAllLayers: (visible: boolean) => void;
}

export const LayerPanel: React.FC<LayerPanelProps> = ({
  layers,
  hiddenLayerIds,
  onToggleLayer,
  onToggleAllLayers,
}) => {
  if (layers.length === 0) {
    return (
      <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3 text-xs text-slate-400">
        <div className="flex items-center gap-1.5 font-medium text-slate-300 mb-1">
          <Layers className="w-3.5 h-3.5" />
          <span>Layers</span>
        </div>
        <p>No CAD layers loaded.</p>
      </div>
    );
  }

  const allVisible = hiddenLayerIds.size === 0;

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-lg shadow-xl backdrop-blur overflow-hidden flex flex-col max-h-72 w-64 text-xs">
      <div className="p-2.5 border-b border-slate-800 flex items-center justify-between bg-slate-900 font-medium text-slate-200">
        <div className="flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-blue-400" />
          <span>CAD Layers ({layers.length})</span>
        </div>

        <button
          onClick={() => onToggleAllLayers(!allVisible)}
          className="text-slate-400 hover:text-white text-[11px] px-1.5 py-0.5 rounded hover:bg-slate-800"
        >
          {allVisible ? 'Hide All' : 'Show All'}
        </button>
      </div>

      <div className="overflow-y-auto p-1 divide-y divide-slate-800/50">
        {layers.map((layer) => {
          const isHidden = hiddenLayerIds.has(layer.id);
          return (
            <div
              key={layer.id}
              className={`flex items-center justify-between px-2 py-1.5 rounded transition ${
                isHidden ? 'opacity-40 hover:opacity-75' : 'hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <button
                  onClick={() => onToggleLayer(layer.id)}
                  className="text-slate-400 hover:text-white"
                  title={isHidden ? 'Show Layer' : 'Hide Layer'}
                >
                  {isHidden ? (
                    <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 text-blue-400" />
                  )}
                </button>

                <span
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: layer.color || '#94A3B8' }}
                />

                <span className="font-mono text-[11px] truncate text-slate-200" title={layer.name}>
                  {layer.name}
                </span>
              </div>

              <span className="text-[10px] text-slate-500 font-mono ml-2">
                {layer.entityCount}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
