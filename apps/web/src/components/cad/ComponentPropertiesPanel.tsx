'use client';

import React, { useEffect, useState } from 'react';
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
  RotateCcw as ResetIcon,
  Eye,
  Radio,
  Server,
  Network,
} from 'lucide-react';

interface ComponentPropertiesPanelProps {
  instance: ComponentInstance;
  displayUnit: LengthUnit;
  customDefinitions?: readonly ComponentDefinition[];
  onUpdate: (updated: ComponentInstance) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const ComponentPropertiesPanel: React.FC<ComponentPropertiesPanelProps> = ({
  instance,
  displayUnit,
  customDefinitions,
  onUpdate,
  onDelete,
  onClose,
}) => {
  const definition = getComponentDefinition(instance.definitionId, customDefinitions);
  const normalizeDegrees = (deg: number) => ((deg % 360) + 360) % 360;
  const rotDeg = Math.round(normalizeDegrees((instance.rotation * 180) / Math.PI));
  const [rotationInput, setRotationInput] = useState(String(rotDeg));

  useEffect(() => {
    setRotationInput(String(rotDeg));
  }, [rotDeg]);

  const effectiveSpec = { ...definition?.spec, ...instance.customSpec } as any;
  const hasOverrides = !!instance.customSpec && Object.keys(instance.customSpec).length > 0;

  const handleRotate = (deltaDeg: number) => {
    const newDeg = normalizeDegrees(rotDeg + deltaDeg);
    onUpdate({
      ...instance,
      rotation: (newDeg * Math.PI) / 180,
    });
  };

  const commitRotation = (raw: string) => {
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed)) {
      setRotationInput(String(rotDeg));
      return;
    }
    const normalized = normalizeDegrees(parsed);
    setRotationInput(String(Math.round(normalized)));
    onUpdate({
      ...instance,
      rotation: (normalized * Math.PI) / 180,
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

  const updateSpecField = (key: string, value: any) => {
    onUpdate({
      ...instance,
      customSpec: {
        ...(instance.customSpec || {}),
        [key]: value,
      },
    });
  };

  const handleResetSpec = () => {
    const updated = { ...instance };
    delete updated.customSpec;
    onUpdate(updated);
  };

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-xl shadow-2xl backdrop-blur p-3.5 w-80 text-xs flex flex-col gap-3 max-h-[70vh] overflow-y-auto cad-scrollbar">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded bg-blue-600/20 text-blue-400 flex items-center justify-center shrink-0">
            <Cpu className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="font-semibold text-white truncate max-w-[180px]">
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
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-500 whitespace-nowrap">Manual</span>
          <input
            type="number"
            step="1"
            value={rotationInput}
            onChange={(e) => setRotationInput(e.target.value)}
            onBlur={(e) => commitRotation(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitRotation(e.currentTarget.value);
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                setRotationInput(String(rotDeg));
                e.currentTarget.blur();
              }
            }}
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 bg-slate-950 border border-slate-700/80 rounded px-2 py-1 text-white text-xs font-mono focus:outline-none focus:border-cyan-500"
            title="Enter any rotation in degrees (0-360)"
          />
          <span className="text-[10px] text-slate-500 font-mono">°</span>
          <button
            onClick={() =>
              onUpdate({
                ...instance,
                rotation: 0,
              })
            }
            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-[10px] font-mono transition"
            title="Reset rotation to 0°"
          >
            0°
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

      {/* EDITABLE HARDWARE SPECIFICATIONS SECTION */}
      <div className="border-t border-slate-800 pt-2 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-300 text-[11px] flex items-center gap-1">
            <Sliders className="w-3 h-3 text-blue-400" />
            <span>Hardware Specs</span>
            {hasOverrides && (
              <span className="ml-1 text-[9px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1 py-0.2 rounded font-mono">
                Customized
              </span>
            )}
          </span>
          {hasOverrides && (
            <button
              onClick={handleResetSpec}
              className="text-[10px] text-slate-400 hover:text-amber-400 flex items-center gap-0.5 transition"
              title="Reset specs to catalog definition"
            >
              <ResetIcon className="w-2.5 h-2.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* 1. CCTV Camera Specs: Horizontal FOV, Vertical FOV, Range, Lens */}
        {(definition?.category === 'cctv_camera' || effectiveSpec?.type === 'cctv_camera') && (
          <div className="flex flex-col gap-2 bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
            {/* Horizontal FOV Angle */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-amber-400 font-medium flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  <span>Field of View (H):</span>
                </span>
                <span className="font-mono text-white font-semibold">
                  {effectiveSpec?.fovHorizontalDeg ?? 90}°
                </span>
              </div>
              <input
                type="range"
                min="15"
                max="180"
                step="1"
                value={effectiveSpec?.fovHorizontalDeg ?? 90}
                onChange={(e) => updateSpecField('fovHorizontalDeg', Number(e.target.value))}
                className="w-full accent-amber-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                <span>15° (Tele)</span>
                <span>90° (Std)</span>
                <span>180° (Wide)</span>
              </div>
            </div>

            {/* Observation Range */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-slate-400">Observation Range:</span>
                <span className="font-mono text-amber-400">
                  {effectiveSpec?.rangeMetres ?? 30} m
                </span>
              </div>
              <input
                type="range"
                min="5"
                max="150"
                step="1"
                value={effectiveSpec?.rangeMetres ?? 30}
                onChange={(e) => updateSpecField('rangeMetres', Number(e.target.value))}
                className="w-full accent-amber-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                <span>5m</span>
                <span>50m</span>
                <span>150m</span>
              </div>
            </div>

            {/* Vertical FOV */}
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">Vertical FOV:</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="10"
                  max="120"
                  value={effectiveSpec?.fovVerticalDeg ?? 50}
                  onChange={(e) => updateSpecField('fovVerticalDeg', Number(e.target.value))}
                  className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-amber-500"
                />
                <span className="text-slate-500 font-mono">°</span>
              </div>
            </div>

            {/* Resolution */}
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">Resolution:</span>
              <select
                value={effectiveSpec?.resolutionMp ?? 4}
                onChange={(e) => updateSpecField('resolutionMp', Number(e.target.value))}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-white text-[11px] focus:outline-none focus:border-amber-500"
              >
                <option value="2">2 MP (1080p)</option>
                <option value="4">4 MP (2K)</option>
                <option value="8">8 MP (4K UHD)</option>
                <option value="12">12 MP (Panoramic)</option>
              </select>
            </div>

            {/* Lens Type */}
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">Lens Type:</span>
              <select
                value={effectiveSpec?.lensType ?? 'fixed'}
                onChange={(e) => updateSpecField('lensType', e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-white text-[11px] focus:outline-none focus:border-amber-500"
              >
                <option value="fixed">Fixed</option>
                <option value="varifocal">Varifocal</option>
                <option value="ptz">PTZ</option>
              </select>
            </div>
          </div>
        )}

        {/* 2. Wi-Fi AP Specs: Coverage Radius, TX Power, Antenna Gain */}
        {(definition?.category === 'wifi_ap' || effectiveSpec?.type === 'wifi_ap') && (
          <div className="flex flex-col gap-2 bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
            {/* Coverage Radius */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-cyan-400 font-medium flex items-center gap-1">
                  <Radio className="w-3 h-3" />
                  <span>Coverage Radius:</span>
                </span>
                <span className="font-mono text-white font-semibold">
                  ~{effectiveSpec?.coverageRadiusMetres ?? 25} m
                </span>
              </div>
              <input
                type="range"
                min="5"
                max="80"
                step="1"
                value={effectiveSpec?.coverageRadiusMetres ?? 25}
                onChange={(e) => updateSpecField('coverageRadiusMetres', Number(e.target.value))}
                className="w-full accent-cyan-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                <span>5m (Spot)</span>
                <span>25m (Office)</span>
                <span>80m (Open)</span>
              </div>
            </div>

            {/* TX Power */}
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">TX Power:</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="10"
                  max="35"
                  value={effectiveSpec?.txPowerDbm ?? 26}
                  onChange={(e) => updateSpecField('txPowerDbm', Number(e.target.value))}
                  className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-cyan-500"
                />
                <span className="text-slate-500 font-mono">dBm</span>
              </div>
            </div>

            {/* Antenna Gain */}
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">Antenna Gain:</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="20"
                  value={effectiveSpec?.antennaGainDbi ?? 6.0}
                  onChange={(e) => updateSpecField('antennaGainDbi', Number(e.target.value))}
                  className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-cyan-500"
                />
                <span className="text-slate-500 font-mono">dBi</span>
              </div>
            </div>

            {/* Wi-Fi Standard */}
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">Standard:</span>
              <select
                value={effectiveSpec?.wifiStandard ?? 'wifi6'}
                onChange={(e) => updateSpecField('wifiStandard', e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-white text-[11px] focus:outline-none focus:border-cyan-500 uppercase"
              >
                <option value="wifi5">Wi-Fi 5 (ac)</option>
                <option value="wifi6">Wi-Fi 6 (ax)</option>
                <option value="wifi6e">Wi-Fi 6E (6GHz)</option>
                <option value="wifi7">Wi-Fi 7 (be)</option>
              </select>
            </div>
          </div>
        )}

        {/* 3. Network Rack Specs: Rack Units, Width, Depth */}
        {(definition?.category === 'network_rack' || effectiveSpec?.type === 'network_rack') && (
          <div className="flex flex-col gap-2 bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-purple-400 font-medium flex items-center gap-1">
                <Server className="w-3 h-3" />
                <span>Rack Capacity:</span>
              </span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="1"
                  max="52"
                  value={effectiveSpec?.rackUnits ?? 42}
                  onChange={(e) => updateSpecField('rackUnits', Number(e.target.value))}
                  className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-purple-500"
                />
                <span className="text-slate-500 font-mono">U</span>
              </div>
            </div>

            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">Width:</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.05"
                  min="0.3"
                  max="2.0"
                  value={effectiveSpec?.widthMetres ?? 0.6}
                  onChange={(e) => updateSpecField('widthMetres', Number(e.target.value))}
                  className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-purple-500"
                />
                <span className="text-slate-500 font-mono">m</span>
              </div>
            </div>

            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">Depth:</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.05"
                  min="0.3"
                  max="2.0"
                  value={effectiveSpec?.depthMetres ?? 1.0}
                  onChange={(e) => updateSpecField('depthMetres', Number(e.target.value))}
                  className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-purple-500"
                />
                <span className="text-slate-500 font-mono">m</span>
              </div>
            </div>
          </div>
        )}

        {/* 4. Network Switch Specs */}
        {(definition?.category === 'network_switch' || effectiveSpec?.type === 'network_switch') && (
          <div className="flex flex-col gap-2 bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-indigo-400 font-medium flex items-center gap-1">
                <Network className="w-3 h-3" />
                <span>Total Ports:</span>
              </span>
              <input
                type="number"
                min="4"
                max="96"
                value={effectiveSpec?.totalPorts ?? 24}
                onChange={(e) => updateSpecField('totalPorts', Number(e.target.value))}
                className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">PoE Ports:</span>
              <input
                type="number"
                min="0"
                max={effectiveSpec?.totalPorts ?? 24}
                value={effectiveSpec?.poePorts ?? 24}
                onChange={(e) => updateSpecField('poePorts', Number(e.target.value))}
                className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">PoE Budget:</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="1500"
                  step="10"
                  value={effectiveSpec?.poeBudgetWatts ?? 370}
                  onChange={(e) => updateSpecField('poeBudgetWatts', Number(e.target.value))}
                  className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-indigo-500"
                />
                <span className="text-slate-500 font-mono">W</span>
              </div>
            </div>
          </div>
        )}

        {/* 5. Network Router Specs */}
        {(definition?.category === 'network_router' || effectiveSpec?.type === 'network_router') && (
          <div className="flex flex-col gap-2 bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-emerald-400 font-medium">Throughput:</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.5"
                  min="0.1"
                  max="100"
                  value={effectiveSpec?.throughputGbps ?? 10}
                  onChange={(e) => updateSpecField('throughputGbps', Number(e.target.value))}
                  className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-emerald-500"
                />
                <span className="text-slate-500 font-mono">Gbps</span>
              </div>
            </div>

            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">LAN Ports:</span>
              <input
                type="number"
                min="1"
                max="48"
                value={effectiveSpec?.lanPorts ?? 8}
                onChange={(e) => updateSpecField('lanPorts', Number(e.target.value))}
                className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-right font-mono text-white text-[11px] focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        )}

        {/* Power Info */}
        {definition?.power && (
          <div className="flex justify-between items-center text-[11px] px-1 text-slate-400">
            <span className="flex items-center gap-1">
              <Zap className="w-3 h-3 text-amber-400" />
              <span>Base Power:</span>
            </span>
            <span className="font-mono text-slate-300">
              {definition.power.type.replace(/_/g, ' ')} ({definition.power.wattage}W)
            </span>
          </div>
        )}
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
