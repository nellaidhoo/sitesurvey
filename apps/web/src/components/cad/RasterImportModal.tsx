'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  Upload,
  X,
} from 'lucide-react';
import {
  type ImportWarning,
  type RasterSource,
  type RasterSourceType,
  asId,
  createId,
} from '@siteplan/domain';
import { createRasterPlacement } from '@/lib/raster/placement';
import {
  prepareRasterImage,
  type PreparedRasterImage,
} from '@/lib/raster/image-file';

interface RasterImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportRaster: (raster: RasterSource) => void;
}

const SOURCE_TYPE_OPTIONS: Array<{
  value: RasterSourceType;
  label: string;
  hint: string;
}> = [
  {
    value: 'plan',
    label: 'Scanned floor / site plan',
    hint: 'Orthographic plan — two-point calibration is accurate.',
  },
  {
    value: 'orthomosaic',
    label: 'Drone orthomosaic',
    hint: 'Rectified top-down map — two-point calibration is accurate.',
  },
  {
    value: 'oblique-photo',
    label: 'Oblique drone photo',
    hint: 'Perspective distortion present — distances will be approximate.',
  },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const RasterImportModal: React.FC<RasterImportModalProps> = ({
  isOpen,
  onClose,
  onImportRaster,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [prepared, setPrepared] = useState<PreparedRasterImage | null>(null);
  const [sourceType, setSourceType] = useState<RasterSourceType>('plan');
  const [initialWidth, setInitialWidth] = useState('20');
  const [centerX, setCenterX] = useState('0');
  const [centerY, setCenterY] = useState('0');
  const [rotationDegrees, setRotationDegrees] = useState('0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const reset = () => {
    setSelectedFile(null);
    setPrepared(null);
    setSourceType('plan');
    setInitialWidth('20');
    setCenterX('0');
    setCenterY('0');
    setRotationDegrees('0');
    setLoading(false);
    setError(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setPrepared(null);
    setError(null);
    setLoading(true);

    try {
      const result = await prepareRasterImage(file);
      setPrepared(result);
      setInitialWidth(
        String(Math.max(1, Math.round(result.pixelWidth * 0.01 * 10) / 10))
      );
    } catch (err: any) {
      setError(`Failed to read image: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    if (!prepared || !selectedFile) return;

    const widthMetres = Number.parseFloat(initialWidth);
    if (!Number.isFinite(widthMetres) || widthMetres <= 0) {
      setError('Enter a positive initial image width in metres.');
      return;
    }

    const x = Number.parseFloat(centerX);
    const y = Number.parseFloat(centerY);
    const rotation = Number.parseFloat(rotationDegrees);

    const warnings: ImportWarning[] = [...prepared.warnings];
    if (sourceType === 'oblique-photo') {
      warnings.push({
        code: 'RASTER_OBLIQUE_PHOTO',
        message:
          'This is an oblique photo, not an orthophoto. Two-point calibration cannot remove perspective distortion; use distances as an estimate only.',
      });
    }

    const placement = createRasterPlacement(prepared.pixelWidth, prepared.pixelHeight, {
      approxWidthMetres: widthMetres,
      center: {
        x: Number.isFinite(x) ? x : 0,
        y: Number.isFinite(y) ? y : 0,
      },
      rotationDegrees: Number.isFinite(rotation) ? rotation : 0,
    });

    onImportRaster({
      id: asId(createId('dwg')),
      filename: selectedFile.name,
      fileHash: prepared.fileHash,
      mimeType: prepared.mimeType,
      dataUrl: prepared.dataUrl,
      pixelWidth: prepared.pixelWidth,
      pixelHeight: prepared.pixelHeight,
      placement,
      opacity: 1,
      visible: true,
      sourceType,
      warnings,
      importedAt: new Date().toISOString(),
    });

    reset();
    onClose();
  };

  const selectedType = SOURCE_TYPE_OPTIONS.find((o) => o.value === sourceType);
  const widthValue = Number.parseFloat(initialWidth);
  const previewHeight =
    prepared && Number.isFinite(widthValue) && widthValue > 0
      ? widthValue * (prepared.pixelHeight / prepared.pixelWidth)
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-hidden flex flex-col text-sm text-slate-200">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-cyan-400" />
            <h2 className="font-semibold text-white">Import Plan Image / Drone Map</h2>
          </div>
          <button
            onClick={() => {
              reset();
              onClose();
            }}
            className="text-slate-400 hover:text-white rounded-lg p-1 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4 overflow-y-auto">
          {!selectedFile ? (
            <label className="border-2 border-dashed border-slate-700 hover:border-cyan-500 rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer bg-slate-950/50 hover:bg-slate-800/20 transition">
              <Upload className="w-8 h-8 text-slate-400 mb-2" />
              <span className="font-medium text-slate-200">Choose image file</span>
              <span className="text-xs text-slate-500 mt-1">
                PNG, JPEG or WebP · plans and drone orthomosaics
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)_220px] gap-4 items-start">
              <div className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-2 flex items-center justify-center min-h-36 max-h-56 overflow-hidden">
                {prepared ? (
                  <img
                    src={prepared.dataUrl}
                    alt="Plan preview"
                    className="max-h-52 max-w-full object-contain"
                  />
                ) : (
                  <div className="text-xs text-slate-500">
                    {loading ? 'Decoding image…' : 'No preview'}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <div>
                  <div className="font-medium text-white break-all">{selectedFile.name}</div>
                  <div className="text-xs text-slate-400">
                    {formatFileSize(selectedFile.size)}
                  </div>
                </div>
                {prepared && (
                  <div className="text-xs text-slate-400 space-y-1">
                    <div>
                      Stored:{' '}
                      <span className="font-mono text-slate-200">
                        {prepared.pixelWidth}×{prepared.pixelHeight} px
                      </span>
                    </div>
                    <div>
                      Original:{' '}
                      <span className="font-mono text-slate-300">
                        {prepared.originalPixelWidth}×{prepared.originalPixelHeight} px
                      </span>
                    </div>
                  </div>
                )}
                <button
                  onClick={() => {
                    setSelectedFile(null);
                    setPrepared(null);
                    setError(null);
                  }}
                  className="self-start text-xs text-slate-400 hover:text-white px-2 py-1 rounded hover:bg-slate-800 border border-slate-700"
                >
                  Change image
                </button>
              </div>
            </div>
          )}

          {loading && (
            <div className="py-2 text-center text-xs text-slate-400">
              Compressing image for embedding…
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-950/50 border border-red-800/50 rounded text-red-300 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {prepared && (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-slate-300">Image source</label>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as RasterSourceType)}
                  className="bg-slate-800 border border-slate-700 text-slate-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-cyan-500"
                >
                  {SOURCE_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p
                  className={`text-[11px] ${
                    sourceType === 'oblique-photo' ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  {selectedType?.hint}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs text-slate-400">
                  <span className="font-medium text-slate-300">Initial width (m)</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.1"
                    value={initialWidth}
                    onChange={(e) => setInitialWidth(e.target.value)}
                    className="bg-slate-800 border border-slate-700 text-slate-200 rounded px-2.5 py-1.5 font-mono focus:outline-none focus:border-cyan-500"
                  />
                  <span className="text-[11px] text-slate-500">
                    ≈ {previewHeight > 0 ? `${previewHeight.toFixed(2)} m high` : '—'}
                  </span>
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-400">
                  <span className="font-medium text-slate-300">Center X (m)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={centerX}
                    onChange={(e) => setCenterX(e.target.value)}
                    className="bg-slate-800 border border-slate-700 text-slate-200 rounded px-2.5 py-1.5 font-mono focus:outline-none focus:border-cyan-500"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-400">
                  <span className="font-medium text-slate-300">Center Y (m)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={centerY}
                    onChange={(e) => setCenterY(e.target.value)}
                    className="bg-slate-800 border border-slate-700 text-slate-200 rounded px-2.5 py-1.5 font-mono focus:outline-none focus:border-cyan-500"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-xs text-slate-400 max-w-[180px]">
                <span className="font-medium text-slate-300">Rotation (degrees)</span>
                <input
                  type="number"
                  step="0.5"
                  value={rotationDegrees}
                  onChange={(e) => setRotationDegrees(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-slate-200 rounded px-2.5 py-1.5 font-mono focus:outline-none focus:border-cyan-500"
                />
              </label>

              <div className="rounded-lg border border-cyan-800/40 bg-cyan-950/20 p-3 text-xs text-cyan-100/80 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-cyan-300">Next: calibrate the scale</p>
                  <p className="mt-0.5 leading-relaxed">
                    After loading, the Calibrate tool is selected. Click two points whose
                    real-world distance you know, then enter that distance. This sets the
                    image scale precisely and is saved with the project.
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/40 flex justify-end gap-2">
          <button
            onClick={() => {
              reset();
              onClose();
            }}
            className="px-3 py-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!prepared || loading}
            className="px-4 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition"
          >
            Add Image to Plan
          </button>
        </div>
      </div>
    </div>
  );
};
