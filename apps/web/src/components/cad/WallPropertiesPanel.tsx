'use client';

import React from 'react';
import {
  type Wall,
  type LengthUnit,
  formatLength,
  fromMetres,
  toMetres,
  getWallMaterial,
  listWallMaterials,
} from '@siteplan/domain';
import { segmentLength } from '@siteplan/geometry';
import {
  BrickWall,
  Trash2,
  X,
  Layers,
  Radio,
  Eye,
  EyeOff,
  Shield,
  Maximize2,
} from 'lucide-react';

interface WallPropertiesPanelProps {
  wall: Wall;
  displayUnit: LengthUnit;
  onUpdate: (updated: Wall) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const WallPropertiesPanel: React.FC<WallPropertiesPanelProps> = ({
  wall,
  displayUnit,
  onUpdate,
  onDelete,
  onClose,
}) => {
  const materials = listWallMaterials();
  const currentMaterial = getWallMaterial(wall.materialId);
  const lengthMetres = segmentLength(wall.segment);

  const handleMaterialChange = (materialId: string) => {
    const mat = getWallMaterial(materialId);
    onUpdate({
      ...wall,
      materialId: mat.id,
      thickness: mat.defaultThicknessMetres,
    });
  };

  const handleThicknessChange = (valStr: string) => {
    const val = parseFloat(valStr);
    if (!isNaN(val) && val > 0) {
      onUpdate({
        ...wall,
        thickness: toMetres(val, displayUnit),
      });
    }
  };

  const handleHeightChange = (valStr: string) => {
    const val = parseFloat(valStr);
    if (!isNaN(val) && val > 0) {
      onUpdate({
        ...wall,
        height: toMetres(val, displayUnit),
      });
    }
  };

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-xl shadow-2xl backdrop-blur p-3.5 w-76 text-xs flex flex-col gap-3 max-h-[70vh] overflow-y-auto cad-scrollbar animate-in fade-in zoom-in-95 duration-150">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div
            className="h-6 w-6 rounded flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: `${currentMaterial.color}25`,
              borderColor: currentMaterial.color,
              color: currentMaterial.color,
            }}
          >
            <BrickWall className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="font-semibold text-white">Physical Wall</div>
            <div className="text-[10px] text-slate-400 font-mono">
              ID: {wall.id.slice(0, 10)}
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Wall Length Summary */}
      <div className="bg-slate-950/70 p-2.5 rounded-lg border border-slate-800/80 flex items-center justify-between">
        <span className="text-slate-400 font-medium">Wall Length:</span>
        <span className="font-mono text-white font-semibold text-sm">
          {formatLength(lengthMetres, displayUnit, 3)}
        </span>
      </div>

      {/* Material Selection */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[11px] font-medium text-slate-300">Wall Material & RF Specs:</label>
        <select
          value={currentMaterial.id}
          onChange={(e) => handleMaterialChange(e.target.value)}
          className="bg-slate-950 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-blue-500 font-medium"
        >
          {materials.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} ({m.attenuation24GhzDb} dB @ 2.4G)
            </option>
          ))}
        </select>
        <p className="text-[10px] text-slate-400 italic mt-0.5">
          {currentMaterial.description}
        </p>
      </div>

      {/* RF & Optical Properties Card */}
      <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800 flex flex-col gap-1.5 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <Radio className="w-3 h-3 text-cyan-400" />
            <span>2.4 GHz RF Absorption:</span>
          </span>
          <span className="font-mono text-cyan-400 font-semibold">
            -{currentMaterial.attenuation24GhzDb} dB
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <Radio className="w-3 h-3 text-cyan-400" />
            <span>5 / 6 GHz RF Absorption:</span>
          </span>
          <span className="font-mono text-cyan-400 font-semibold">
            -{currentMaterial.attenuation5GhzDb} dB
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800/80 pt-1 mt-0.5">
          <span className="text-slate-400 flex items-center gap-1">
            {currentMaterial.blocksLight ? (
              <EyeOff className="w-3 h-3 text-amber-400" />
            ) : (
              <Eye className="w-3 h-3 text-emerald-400" />
            )}
            <span>CCTV Line-of-Sight:</span>
          </span>
          <span
            className={`font-semibold ${
              currentMaterial.blocksLight ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {currentMaterial.blocksLight ? 'Blocks View (Opaque)' : 'Transparent (Glass)'}
          </span>
        </div>
      </div>

      {/* Dimensions: Thickness & Height */}
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-400">Thickness:</label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              step="0.01"
              min="0.01"
              max="2.0"
              value={Number(fromMetres(wall.thickness, displayUnit).toFixed(3))}
              onChange={(e) => handleThicknessChange(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white text-xs font-mono focus:outline-none focus:border-blue-500"
            />
            <span className="text-slate-500 font-mono text-[10px]">{displayUnit}</span>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-400">Height:</label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              step="0.1"
              min="0.5"
              max="20.0"
              value={Number(fromMetres(wall.height, displayUnit).toFixed(2))}
              onChange={(e) => handleHeightChange(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white text-xs font-mono focus:outline-none focus:border-blue-500"
            />
            <span className="text-slate-500 font-mono text-[10px]">{displayUnit}</span>
          </div>
        </div>
      </div>

      {/* Delete Action */}
      <div className="border-t border-slate-800 pt-2 flex justify-end">
        <button
          onClick={() => onDelete(wall.id)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-600/20 hover:bg-red-600/30 text-red-400 hover:text-red-300 transition text-[11px]"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete Wall</span>
        </button>
      </div>
    </div>
  );
};
