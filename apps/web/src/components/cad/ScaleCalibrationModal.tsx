'use client';

import React, { useState } from 'react';
import { Scale, X, Check } from 'lucide-react';
import { type LengthUnit, toMetres, formatLength, UNIT_LABELS } from '@siteplan/domain';

interface ScaleCalibrationModalProps {
  isOpen: boolean;
  measuredMetres: number;
  currentDisplayUnit: LengthUnit;
  onClose: () => void;
  onApplyCalibration: (newScaleFactorRatio: number) => void;
}

export const ScaleCalibrationModal: React.FC<ScaleCalibrationModalProps> = ({
  isOpen,
  measuredMetres,
  currentDisplayUnit,
  onClose,
  onApplyCalibration,
}) => {
  const [targetValue, setTargetValue] = useState<string>('');
  const [targetUnit, setTargetUnit] = useState<LengthUnit>(currentDisplayUnit);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleApply = () => {
    const parsed = parseFloat(targetValue);
    if (isNaN(parsed) || parsed <= 0) {
      setError('Please enter a valid positive number for real-world distance.');
      return;
    }

    const targetMetres = toMetres(parsed, targetUnit);
    if (measuredMetres <= 0) {
      setError('Invalid reference points measured.');
      return;
    }

    const ratio = targetMetres / measuredMetres;
    onApplyCalibration(ratio);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col text-sm text-slate-200">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-amber-500" />
            <h2 className="font-semibold text-white">Scale Calibration</h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white rounded-lg p-1 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <p className="text-xs text-slate-400 leading-relaxed">
            You selected 2 reference points on the drawing. Calibrate the entire model
            by providing the true physical distance between these points.
          </p>

          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 text-xs flex justify-between">
            <span className="text-slate-400">Current Measured Distance:</span>
            <span className="font-mono font-semibold text-amber-400">
              {formatLength(measuredMetres, currentDisplayUnit, 4)}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-300">
              True Physical Distance:
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                step="any"
                value={targetValue}
                onChange={(e) => {
                  setTargetValue(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. 10.0"
                className="flex-1 bg-slate-950 border border-slate-700 rounded px-3 py-1.5 text-white focus:outline-none focus:border-blue-500 font-mono text-sm"
                autoFocus
              />
              <select
                value={targetUnit}
                onChange={(e) => setTargetUnit(e.target.value as LengthUnit)}
                className="bg-slate-800 border border-slate-700 text-slate-200 rounded px-3 py-1.5 text-xs focus:outline-none focus:border-blue-500"
              >
                {(Object.keys(UNIT_LABELS) as LengthUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && <div className="text-xs text-red-400">{error}</div>}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/40 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            className="px-4 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-medium transition flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>Apply Scale</span>
          </button>
        </div>
      </div>
    </div>
  );
};
