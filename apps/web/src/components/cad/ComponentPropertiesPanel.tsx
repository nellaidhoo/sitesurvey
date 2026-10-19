'use client';

import React from 'react';
import {
  type ComponentInstance,
  type ComponentDefinition,
  getComponentDefinition,
  type LengthUnit,
  formatLength,
  fromMetres,
  toMetres,
} from '@siteplan/domain';
import {
  RotateCw,
  RotateCcw,
  Trash2,
  X,
  Cpu,
  Layers,
  ArrowUp,
  Sliders,
  Zap,
} from 'lucide-react';

interface ComponentPropertiesPanelProps {
  instance: ComponentInstance;
  displayUnit: LengthUnit;
  onUpdate: (updated: ComponentInstance) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const ComponentPropertiesPanel: React.FC<ComponentPropertiesPanelProps> = ({
  instance,
  displayUnit,
  onUpdate,
  onDelete,
  onClose,
}) => {
  const definition = getComponentDefinition(instance.definitionId);
  const rotDeg = Math.round(((instance.rotation * 180) / Math.PI) % 360);

  const handleRotate = (deltaDeg: number) => {
    let newDeg = (rotDeg + deltaDeg) % 360;
    if (newDeg < 0) newDeg += 360;
    onUpdate({
      ...instance,
      rotation: (newDeg * Math.PI) / 180,
    });
  };

  const handleElevationChange = (valStr: string) => {
    const val = parseFloat(valStr);
    if (!isNaN(val)) {
      onUpdate({
        ...instance,
        elevation: toMetres(val, displayUnit),
      });
    }
  };

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-xl shadow-2xl backdrop-blur p-3.5 w-72 text-xs flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded bg-blue-600/20 text-blue-400 flex items-center justify-center">
            <Cpu className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="font-semibold text-white truncate max-w-[170px]">
              {instance.label}
            </div>
            <div className="text-[10px] text-slate-400">
              {definition?.manufacturer} {definition?.model}
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Label Edit */}
      <div className="flex flex-col gap-1">
        <label className="text-[11px] font-medium text-slate-400">Component Label:</label>
        <input
          type="text"
          value={instance.label}
          onChange={(e) => onUpdate({ ...instance, label: e.target.value })}
          className="bg-slate-950 border border-slate-700/80 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-blue-500"
        />
      </div>

      {/* Elevation (Mounting Height) */}
      <div className="flex flex-col gap-1">
        <label className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
          <span>Mounting Height:</span>
          <span className="text-[10px] text-slate-500 font-mono">above floor</span>
        </label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            step="0.1"
            value={Number(fromMetres(instance.elevation, displayUnit).toFixed(2))}
            onChange={(e) => handleElevationChange(e.target.value)}
            className="flex-1 bg-slate-950 border border-slate-700/80 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-blue-500"
          />
          <span className="text-xs text-slate-400 font-mono">{displayUnit}</span>
        </div>
      </div>

      {/* Rotation & Orientation */}
      <div className="flex flex-col gap-1">
        <label className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
          <span>Orientation:</span>
          <span className="font-mono text-cyan-400">{rotDeg}°</span>
        </label>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => handleRotate(-45)}
            className="flex-1 flex items-center justify-center gap-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
            title="Rotate 45° CCW"
          >
            <RotateCcw className="w-3 h-3" />
            <span>-45°</span>
          </button>
          <button
            onClick={() => handleRotate(45)}
            className="flex-1 flex items-center justify-center gap-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
            title="Rotate 45° CW"
          >
            <RotateCw className="w-3 h-3" />
            <span>+45°</span>
          </button>
        </div>
      </div>

      {/* Status */}
      <div className="flex flex-col gap-1">
        <label className="text-[11px] font-medium text-slate-400">Installation Status:</label>
        <select
          value={instance.status}
          onChange={(e) =>
            onUpdate({ ...instance, status: e.target.value as ComponentInstance['status'] })
          }
          className="bg-slate-950 border border-slate-700/80 rounded px-2 py-1 text-white text-xs focus:outline-none focus:border-blue-500"
        >
          <option value="planned">Planned</option>
          <option value="surveyed">Surveyed</option>
          <option value="installed">Installed</option>
        </select>
      </div>

      {/* Position Coordinates */}
      <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800/80 text-[11px] flex flex-col gap-1 font-mono">
        <div className="flex justify-between">
          <span className="text-slate-500">Coord X:</span>
          <span className="text-red-400">{formatLength(instance.position.x, displayUnit, 3)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Coord Y:</span>
          <span className="text-green-400">{formatLength(instance.position.y, displayUnit, 3)}</span>
        </div>
      </div>

      {/* Hardware Spec Quick Summary */}
      {definition && (
        <div className="border-t border-slate-800 pt-2 text-[10px] text-slate-400 flex flex-col gap-1">
          {definition.spec.type === 'wifi_ap' && (
            <div className="flex justify-between">
              <span>Coverage Radius:</span>
              <span className="font-mono text-cyan-400">~{definition.spec.coverageRadiusMetres} m</span>
            </div>
          )}
          {definition.spec.type === 'cctv_camera' && (
            <>
              <div className="flex justify-between">
                <span>Field of View:</span>
                <span className="font-mono text-amber-400">{definition.spec.fovHorizontalDeg}°</span>
              </div>
              <div className="flex justify-between">
                <span>Observation Range:</span>
                <span className="font-mono text-amber-400">{definition.spec.rangeMetres} m</span>
              </div>
            </>
          )}
          {definition.power && (
            <div className="flex justify-between">
              <span>Power:</span>
              <span className="text-slate-300">{definition.power.type.replace('_', ' ')} ({definition.power.wattage}W)</span>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="border-t border-slate-800 pt-2 flex justify-end">
        <button
          onClick={() => onDelete(instance.id)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-600/20 hover:bg-red-600/30 text-red-400 hover:text-red-300 transition text-[11px]"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Remove Component</span>
        </button>
      </div>
    </div>
  );
};
