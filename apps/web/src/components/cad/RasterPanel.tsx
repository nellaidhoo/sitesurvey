'use client';

import React from 'react';
import { AlertTriangle, Eye, EyeOff, Layers, Trash2 } from 'lucide-react';
import { type LengthUnit, type RasterSource, formatLength } from '@siteplan/domain';

interface RasterPanelProps {
  rasters: readonly RasterSource[];
  displayUnit: LengthUnit;
  onUpdate: (raster: RasterSource) => void;
  onRemove: (id: string) => void;
}

const SOURCE_TYPE_LABELS: Record<RasterSource['sourceType'], string> = {
  plan: 'Plan scan',
  orthomosaic: 'Orthomosaic',
  'oblique-photo': 'Oblique photo',
};

export const RasterPanel: React.FC<RasterPanelProps> = ({
  rasters,
  displayUnit,
  onUpdate,
  onRemove,
}) => {
  if (rasters.length === 0) return null;

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-lg shadow-xl backdrop-blur p-2.5 w-64 text-xs">
      <div className="flex items-center gap-1.5 font-medium text-slate-200 mb-2 pb-1.5 border-b border-slate-800">
        <Layers className="w-3.5 h-3.5 text-cyan-400" />
        <span>Plan Images ({rasters.length})</span>
      </div>

      <div className="flex flex-col gap-2.5">
        {rasters.map((raster) => {
          const visible = raster.visible !== false;
          const warnings = raster.warnings?.length ?? 0;

          return (
            <div
              key={raster.id}
              className="rounded-md border border-slate-800 bg-slate-950/50 p-2 flex flex-col gap-2"
            >
              <div className="flex items-start gap-2">
                <img
                  src={raster.dataUrl}
                  alt=""
                  loading="lazy"
                  className="w-10 h-10 rounded object-cover border border-slate-700 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="font-medium text-slate-200 truncate" title={raster.filename}>
                      {raster.filename}
                    </span>
                    {warnings > 0 && (
                      <AlertTriangle
                        className="w-3.5 h-3.5 text-amber-400 shrink-0"
                        aria-label={`${warnings} import warning(s)`}
                      />
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {SOURCE_TYPE_LABELS[raster.sourceType] ?? 'Image'} ·{' '}
                    {raster.pixelWidth}×{raster.pixelHeight} px
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {formatLength(raster.placement.widthMetres, displayUnit, 2)} ×{' '}
                    {formatLength(raster.placement.heightMetres, displayUnit, 2)}
                  </div>
                </div>
                <button
                  onClick={() => onUpdate({ ...raster, visible: !visible })}
                  className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800"
                  title={visible ? 'Hide image' : 'Show image'}
                >
                  {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => onRemove(raster.id)}
                  className="text-slate-500 hover:text-red-400 p-1 rounded hover:bg-slate-800"
                  title="Remove image"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <label className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="w-12 shrink-0">Opacity</span>
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={raster.opacity ?? 1}
                  onChange={(e) =>
                    onUpdate({
                      ...raster,
                      opacity: Number.parseFloat(e.target.value),
                    })
                  }
                  className="flex-1 accent-cyan-500"
                />
                <span className="w-8 text-right font-mono text-slate-300">
                  {Math.round((raster.opacity ?? 1) * 100)}%
                </span>
              </label>

              <div className="flex items-center justify-between text-[10px]">
                <span className={raster.calibration ? 'text-emerald-400' : 'text-amber-400'}>
                  {raster.calibration ? 'Scale calibrated' : 'Not calibrated'}
                </span>
                {raster.calibration && (
                  <span className="font-mono text-slate-500">
                    ×{raster.calibration.appliedScaleFactor.toFixed(4)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
