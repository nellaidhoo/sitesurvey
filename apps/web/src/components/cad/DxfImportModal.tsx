'use client';

import React, { useState } from 'react';
import { Upload, AlertTriangle, CheckCircle, FileText, X } from 'lucide-react';
import { type LengthUnit, type CadImportResult, UNIT_LABELS } from '@siteplan/domain';
import { DxfAdapter } from '@siteplan/cad-import';

interface DxfImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (result: CadImportResult, filename: string) => void;
}

export const DxfImportModal: React.FC<DxfImportModalProps> = ({
  isOpen,
  onClose,
  onImportComplete,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [overrideUnit, setOverrideUnit] = useState<LengthUnit | 'auto'>('auto');
  const [customScale, setCustomScale] = useState<string>('1.0');
  const [loading, setLoading] = useState(false);
  const [importResult, setImportResult] = useState<CadImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setError(null);
    setLoading(true);

    try {
      const text = await file.text();
      const adapter = new DxfAdapter();
      const result = await adapter.import(text, {
        filename: file.name,
        overrideUnits: overrideUnit === 'auto' ? undefined : overrideUnit,
        customScaleFactor: parseFloat(customScale) || undefined,
      });
      setImportResult(result);
    } catch (err: any) {
      setError(`Failed to read DXF: ${err.message}`);
      setImportResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    if (importResult && selectedFile) {
      onImportComplete(importResult, selectedFile.name);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col text-sm text-slate-200">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-blue-500" />
            <h2 className="font-semibold text-white">Import CAD Floor Plan (DXF)</h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white rounded-lg p-1 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {/* File Picker */}
          {!selectedFile ? (
            <label className="border-2 border-dashed border-slate-700 hover:border-blue-500 rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer bg-slate-950/50 hover:bg-slate-800/20 transition">
              <Upload className="w-8 h-8 text-slate-400 mb-2" />
              <span className="font-medium text-slate-200">Choose DXF file</span>
              <span className="text-xs text-slate-500 mt-1">Standard AutoCAD ASCII DXF</span>
              <input
                type="file"
                accept=".dxf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          ) : (
            <div className="flex items-center justify-between bg-slate-800/50 border border-slate-700/50 p-3 rounded-lg">
              <div className="flex items-center gap-3">
                <FileText className="w-6 h-6 text-blue-400" />
                <div>
                  <div className="font-medium text-white">{selectedFile.name}</div>
                  <div className="text-xs text-slate-400">
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setSelectedFile(null);
                  setImportResult(null);
                }}
                className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded hover:bg-slate-800"
              >
                Change
              </button>
            </div>
          )}

          {loading && (
            <div className="py-4 text-center text-xs text-slate-400">
              Parsing DXF entities and calculating extents...
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-950/50 border border-red-800/50 rounded text-red-300 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Unit Confirmation */}
          {importResult && (
            <div className="flex flex-col gap-3">
              <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 text-xs flex flex-col gap-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Detected Drawing Units:</span>
                  <span className="font-semibold text-blue-400 uppercase">
                    {importResult.units}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Entities Extracted:</span>
                  <span className="text-slate-200">{importResult.entities.length} items</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Layers Found:</span>
                  <span className="text-slate-200">{importResult.layers.length} layers</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Extents (metres):</span>
                  <span className="font-mono text-slate-300">
                    {(importResult.extents.max.x - importResult.extents.min.x).toFixed(2)}m ×{' '}
                    {(importResult.extents.max.y - importResult.extents.min.y).toFixed(2)}m
                  </span>
                </div>
              </div>

              {/* Warnings List */}
              {importResult.warnings.length > 0 && (
                <div className="border border-amber-800/40 bg-amber-950/20 p-3 rounded-lg text-xs flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5 text-amber-400 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Import Warnings ({importResult.warnings.length})</span>
                  </div>
                  <ul className="list-disc list-inside text-amber-200/80 space-y-1">
                    {importResult.warnings.map((w, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {w.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/40 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!importResult}
            className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition"
          >
            Load into Model
          </button>
        </div>
      </div>
    </div>
  );
};
