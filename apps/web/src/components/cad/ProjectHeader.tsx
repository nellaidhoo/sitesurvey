'use client';

import React, { useRef } from 'react';
import {
  FolderOpen,
  Save,
  FilePlus,
  Upload,
  ImagePlus,
  Ruler,
  Layers,
  HelpCircle,
  Printer,
  Undo2,
  Redo2,
} from 'lucide-react';
import { type LengthUnit, UNIT_LABELS } from '@siteplan/domain';

interface ProjectHeaderProps {
  projectName: string;
  displayUnit: LengthUnit;
  onDisplayUnitChange: (unit: LengthUnit) => void;
  onNewProject: () => void;
  onOpenProject: (file: File) => void;
  onSaveProject: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onOpenImportModal: () => void;
  onOpenRasterImportModal: () => void;
  onOpenPrintModal?: () => void;
  hasDrawings: boolean;
}

export const ProjectHeader: React.FC<ProjectHeaderProps> = ({
  projectName,
  displayUnit,
  onDisplayUnitChange,
  onNewProject,
  onOpenProject,
  onSaveProject,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onOpenImportModal,
  onOpenRasterImportModal,
  onOpenPrintModal,
  hasDrawings,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onOpenProject(file);
      e.target.value = '';
    }
  };

  return (
    <header className="h-14 border-b border-slate-800 bg-slate-900/90 px-4 flex items-center justify-between text-sm backdrop-blur">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded bg-blue-600 flex items-center justify-center font-bold text-xs text-white">
            SP
          </div>
          <span className="font-semibold text-white tracking-wide">SitePlan</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
            CAD Foundation
          </span>
        </div>

        <div className="h-4 w-px bg-slate-800" />

        <span className="text-slate-300 font-medium truncate max-w-xs">
          {projectName}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {/* Hidden project loader */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept=".json,.siteplan"
          className="hidden"
        />

        <button
          onClick={onNewProject}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition"
          title="New Project"
        >
          <FilePlus className="w-4 h-4" />
          <span>New</span>
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition"
          title="Open Project (.siteplan.json)"
        >
          <FolderOpen className="w-4 h-4" />
          <span>Open</span>
        </button>

        <button
          onClick={onSaveProject}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition"
          title="Save Project"
        >
          <Save className="w-4 h-4" />
          <span>Save</span>
        </button>

        <div className="h-4 w-px bg-slate-800" />

        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-300"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
          <span>Undo</span>
        </button>

        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-300"
          title="Redo (Ctrl+Shift+Z or Ctrl+Y)"
        >
          <Redo2 className="w-4 h-4" />
          <span>Redo</span>
        </button>

        <button
          onClick={onOpenPrintModal}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition"
          title="Print Survey Plan & Legend (Ctrl+P)"
        >
          <Printer className="w-4 h-4" />
          <span>Print</span>
        </button>

        <div className="h-4 w-px bg-slate-800" />

        <button
          onClick={onOpenImportModal}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium shadow-sm transition"
        >
          <Upload className="w-4 h-4" />
          <span>Import DXF</span>
        </button>

        <button
          onClick={onOpenRasterImportModal}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-cyan-700 hover:bg-cyan-600 text-white font-medium shadow-sm transition"
          title="Import a plan scan or drone orthomosaic (PNG/JPEG/WebP)"
        >
          <ImagePlus className="w-4 h-4" />
          <span>Import Image</span>
        </button>

        <div className="h-4 w-px bg-slate-800" />

        {/* Display Unit Selector */}
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <Ruler className="w-3.5 h-3.5" />
          <span>Display:</span>
          <select
            value={displayUnit}
            onChange={(e) => onDisplayUnitChange(e.target.value as LengthUnit)}
            className="bg-slate-800 border border-slate-700 text-slate-200 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500"
          >
            {(Object.keys(UNIT_LABELS) as LengthUnit[]).map((u) => (
              <option key={u} value={u}>
                {UNIT_LABELS[u]}
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
};
