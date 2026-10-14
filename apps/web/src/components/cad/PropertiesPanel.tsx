'use client';

import React from 'react';
import { Info, X } from 'lucide-react';
import { type SourceEntity, type LengthUnit, formatLength } from '@siteplan/domain';
import { distance } from '@siteplan/geometry';

interface PropertiesPanelProps {
  selectedEntity: SourceEntity | null;
  displayUnit: LengthUnit;
  onClose: () => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  selectedEntity,
  displayUnit,
  onClose,
}) => {
  if (!selectedEntity) return null;

  const g = selectedEntity.geometry;

  let lengthInfo: string | null = null;
  if (g.type === 'LINE') {
    const len = distance(g.p1, g.p2);
    lengthInfo = formatLength(len, displayUnit, 3);
  }

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-lg shadow-xl backdrop-blur p-3 w-64 text-xs flex flex-col gap-2">
      <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 font-medium text-slate-200">
        <div className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-blue-400" />
          <span>Entity Properties</span>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white p-0.5 rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex flex-col gap-1.5 text-slate-300">
        <div className="flex justify-between">
          <span className="text-slate-500">Type:</span>
          <span className="font-mono text-white">{selectedEntity.type}</span>
        </div>

        <div className="flex justify-between">
          <span className="text-slate-500">Layer:</span>
          <span className="font-mono text-blue-400">{selectedEntity.layer}</span>
        </div>

        {lengthInfo && (
          <div className="flex justify-between">
            <span className="text-slate-500">Length:</span>
            <span className="font-mono text-amber-400 font-semibold">{lengthInfo}</span>
          </div>
        )}

        {g.type === 'CIRCLE' && (
          <div className="flex justify-between">
            <span className="text-slate-500">Radius:</span>
            <span className="font-mono text-amber-400">
              {formatLength(g.radius, displayUnit, 3)}
            </span>
          </div>
        )}

        {g.type === 'TEXT' && (
          <div className="flex flex-col gap-1">
            <span className="text-slate-500">Text Content:</span>
            <span className="font-mono bg-slate-950 p-1.5 rounded text-white break-words">
              {g.text}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
