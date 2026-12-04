'use client';

import React, { useState } from 'react';
import { Info, X, BrickWall, Check } from 'lucide-react';
import {
  type SourceEntity,
  type LengthUnit,
  formatLength,
  listWallMaterials,
} from '@siteplan/domain';
import { distance } from '@siteplan/geometry';

interface PropertiesPanelProps {
  selectedEntity: SourceEntity | null;
  displayUnit: LengthUnit;
  onClose: () => void;
  onConvertToWall?: (entity: SourceEntity, materialId: string) => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  selectedEntity,
  displayUnit,
  onClose,
  onConvertToWall,
}) => {
  const [selectedMaterialId, setSelectedMaterialId] = useState('drywall');

  if (!selectedEntity) return null;

  const g = selectedEntity.geometry;
  const isLineOrPolyline = g.type === 'LINE' || g.type === 'POLYLINE';
  const materials = listWallMaterials();

  let lengthInfo: string | null = null;
  if (g.type === 'LINE') {
    const len = distance(g.p1, g.p2);
    lengthInfo = formatLength(len, displayUnit, 3);
  } else if (g.type === 'POLYLINE' && g.points.length > 1) {
    let totalLen = 0;
    for (let i = 0; i < g.points.length - 1; i++) {
      totalLen += distance(g.points[i]!, g.points[i + 1]!);
    }
    lengthInfo = formatLength(totalLen, displayUnit, 3);
  }

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-xl shadow-xl backdrop-blur p-3 w-72 text-xs flex flex-col gap-2.5 max-h-[70vh] overflow-y-auto cad-scrollbar animate-in fade-in zoom-in-95 duration-150">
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
          <span className="text-slate-500">DXF Entity:</span>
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

      {/* 1-Click Convert to Physical Wall */}
      {isLineOrPolyline && onConvertToWall && (
        <div className="border-t border-slate-800 pt-2.5 flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
            <BrickWall className="w-3.5 h-3.5 text-emerald-400" />
            <span>Mark / Convert as Physical Wall</span>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-slate-400">Wall Material:</label>
            <select
              value={selectedMaterialId}
              onChange={(e) => setSelectedMaterialId(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white text-xs focus:outline-none focus:border-emerald-500"
            >
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} (-{m.attenuation24GhzDb} dB)
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => onConvertToWall(selectedEntity, selectedMaterialId)}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow-md shadow-emerald-900/30 transition"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Convert to Wall</span>
          </button>
        </div>
      )}
    </div>
  );
};
