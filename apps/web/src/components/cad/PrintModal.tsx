'use client';

import React, { useState, useEffect } from 'react';
import {
  type ComponentInstance,
  type ComponentDefinition,
  type Wall,
  type LengthUnit,
  type SurveySheetDetails,
  formatLength,
  getComponentDefinition,
  getWallMaterial,
  listWallMaterials,
} from '@siteplan/domain';
import { segmentLength } from '@siteplan/geometry';
import {
  Printer,
  Download,
  X,
  Layers,
  Wifi,
  Video,
  Router,
  Server,
  Network,
  Radio,
  BrickWall,
  Zap,
  Eye,
  EyeOff,
  Sun,
  Moon,
} from 'lucide-react';

export interface PrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  displayUnit: LengthUnit;
  sheet?: SurveySheetDetails;
  onUpdateSheet?: (sheet: SurveySheetDetails) => void;
  components: ComponentInstance[];
  customDefinitions?: readonly ComponentDefinition[];
  walls: Wall[];
  viewportImage: string;
  onRefreshImage?: (theme: 'light' | 'dark') => string;
}

export const PrintModal: React.FC<PrintModalProps> = ({
  isOpen,
  onClose,
  projectName,
  displayUnit,
  sheet,
  onUpdateSheet,
  components,
  customDefinitions = [],
  walls,
  viewportImage,
  onRefreshImage,
}) => {
  const [printTheme, setPrintTheme] = useState<'light' | 'dark'>('light');
  const [currentImage, setCurrentImage] = useState<string>(viewportImage);

  // Sheet metadata lives in the project so it is saved and restored with it.
  const sheetDetails = sheet ?? {};
  const sheetTitle = sheetDetails.title ?? 'Level 1 - Hardware Layout & Site Survey Plan';
  const sheetNotes =
    sheetDetails.notes ??
    'Scale-accurate CAD layout with RF attenuation and CCTV sightlines.';
  const surveyor = sheetDetails.surveyor ?? {};
  const updateSheet = (patch: SurveySheetDetails) => {
    onUpdateSheet?.({ ...sheetDetails, ...patch });
  };
  const updateSurveyor = (patch: NonNullable<SurveySheetDetails['surveyor']>) => {
    updateSheet({ surveyor: { ...surveyor, ...patch } });
  };

  const [currentDate] = useState(() => new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }));

  // Toggles
  const [showComponentLegend, setShowComponentLegend] = useState(true);
  const [showWallLegend, setShowWallLegend] = useState(true);
  const [showPowerSummary, setShowPowerSummary] = useState(true);

  // When opening or theme changes, update image
  useEffect(() => {
    if (isOpen) {
      if (onRefreshImage) {
        const fresh = onRefreshImage(printTheme);
        setCurrentImage(fresh || viewportImage);
      } else {
        setCurrentImage(viewportImage);
      }
    }
  }, [isOpen, printTheme, onRefreshImage, viewportImage]);

  if (!isOpen) return null;

  // Group components by definitionId
  const groupedComponents = components.reduce<Record<string, { def: ComponentDefinition | undefined; count: number; instances: ComponentInstance[] }>>(
    (acc, c) => {
      if (!acc[c.definitionId]) {
        acc[c.definitionId] = {
          def: getComponentDefinition(c.definitionId, customDefinitions),
          count: 0,
          instances: [],
        };
      }
      acc[c.definitionId]!.count++;
      acc[c.definitionId]!.instances.push(c);
      return acc;
    },
    {}
  );

  const componentGroups = Object.values(groupedComponents);

  // Total power consumption sum
  let totalWattage = 0;
  for (const g of componentGroups) {
    if (g.def?.power) {
      totalWattage += g.def.power.wattage * g.count;
    }
  }

  // Group walls by materialId
  const groupedWalls = walls.reduce<Record<string, { material: ReturnType<typeof getWallMaterial>; totalLengthMetres: number; count: number }>>(
    (acc, w) => {
      const mat = getWallMaterial(w.materialId);
      if (!acc[mat.id]) {
        acc[mat.id] = { material: mat, totalLengthMetres: 0, count: 0 };
      }
      acc[mat.id]!.count++;
      acc[mat.id]!.totalLengthMetres += segmentLength(w.segment);
      return acc;
    },
    {}
  );

  const wallGroups = Object.values(groupedWalls);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadSheet = () => {
    // Download the captured high-res image
    const a = document.createElement('a');
    a.href = currentImage;
    a.download = `${projectName.toLowerCase().replace(/\s+/g, '_')}_survey_sheet.png`;
    a.click();
  };

  return (
    <div className="print-modal-root fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 print:p-0 print:bg-white print:static animate-in fade-in duration-150">
      {/* Modal Container */}
      <div className="print-modal-container bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[95vh] flex flex-col overflow-hidden text-sm print:border-none print:shadow-none print:w-full print:max-w-none print:max-h-none print:bg-white print:rounded-none">
        {/* Modal Toolbar (hidden during physical print) */}
        <div className="p-3.5 border-b border-slate-800 bg-slate-950 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold">
              <Printer className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Print & Export Survey Sheet</h2>
              <p
                className={`text-[11px] ${
                  surveyor.name?.trim() ? 'text-slate-400' : 'text-amber-400/90'
                }`}
              >
                {surveyor.name?.trim()
                  ? 'Floor plan viewport with physical wall & hardware component legends'
                  : 'Add surveyor details below before printing'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Theme Toggle (Light vs Dark) */}
            <div className="flex items-center bg-slate-900 border border-slate-700/80 rounded-lg p-0.5 text-xs">
              <button
                onClick={() => setPrintTheme('light')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition ${
                  printTheme === 'light'
                    ? 'bg-blue-600 text-white font-medium shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Light Architectural Paper (Saves ink, clean white paper)"
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light Paper</span>
              </button>
              <button
                onClick={() => setPrintTheme('dark')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition ${
                  printTheme === 'dark'
                    ? 'bg-blue-600 text-white font-medium shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Dark Blueprint"
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark Blueprint</span>
              </button>
            </div>

            {/* Print Action */}
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-md shadow-emerald-900/30 transition"
              title="Print via system dialog or save as PDF (Ctrl+P)"
            >
              <Printer className="w-4 h-4" />
              <span>Print / PDF</span>
            </button>

            {/* Download PNG */}
            <button
              onClick={handleDownloadSheet}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium transition"
              title="Download high-resolution canvas image"
            >
              <Download className="w-4 h-4" />
              <span>Export PNG</span>
            </button>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Controls Sub-bar (hidden during print) */}
        <div className="p-2.5 border-b border-slate-800/80 bg-slate-900/80 flex flex-col gap-2.5 text-xs text-slate-300 print:hidden">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showComponentLegend}
                  onChange={(e) => setShowComponentLegend(e.target.checked)}
                  className="rounded bg-slate-800 border-slate-700 text-blue-600 focus:ring-0"
                />
                <span>Component Legend ({components.length})</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showWallLegend}
                  onChange={(e) => setShowWallLegend(e.target.checked)}
                  className="rounded bg-slate-800 border-slate-700 text-blue-600 focus:ring-0"
                />
                <span>Wall Legend ({walls.length})</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPowerSummary}
                  onChange={(e) => setShowPowerSummary(e.target.checked)}
                  className="rounded bg-slate-800 border-slate-700 text-blue-600 focus:ring-0"
                />
                <span>Power Summary</span>
              </label>
            </div>

            <label className="flex items-center gap-2">
              <span className="text-slate-500">Sheet Title:</span>
              <input
                type="text"
                value={sheetTitle}
                onChange={(e) => updateSheet({ title: e.target.value })}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white w-72 focus:outline-none focus:border-blue-500 font-sans"
              />
            </label>
          </div>

          {/* Surveyor / sheet preparation details */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2 border-t border-slate-800/80">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-slate-400">Surveyor name</span>
              <input
                type="text"
                value={surveyor.name ?? ''}
                onChange={(e) => updateSurveyor({ name: e.target.value })}
                placeholder="Full name"
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-slate-400">Company / organisation</span>
              <input
                type="text"
                value={surveyor.company ?? ''}
                onChange={(e) => updateSurveyor({ company: e.target.value })}
                placeholder="Company name"
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-slate-400">Registration / licence no.</span>
              <input
                type="text"
                value={surveyor.registration ?? ''}
                onChange={(e) => updateSurveyor({ registration: e.target.value })}
                placeholder="Optional"
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-slate-400">Contact (phone / email)</span>
              <input
                type="text"
                value={surveyor.contact ?? ''}
                onChange={(e) => updateSurveyor({ contact: e.target.value })}
                placeholder="Optional"
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </label>

            <label className="col-span-2 md:col-span-4 flex flex-col gap-1">
              <span className="text-[10px] text-slate-400">Sheet notes</span>
              <input
                type="text"
                value={sheetNotes}
                onChange={(e) => updateSheet({ notes: e.target.value })}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <p className="text-[10px] text-slate-500">
            These details are saved in the project and printed in the title block. Fill them in
            before printing or exporting.
          </p>
        </div>

        {/* Printable Sheet Viewport Preview */}
        <div className="print-scroll-area flex-1 overflow-y-auto p-6 bg-slate-950/80 flex justify-center print:p-0 print:bg-white print:overflow-visible">
          <div
            id="printable-survey-sheet"
            className={`w-full max-w-5xl rounded-xl border p-6 flex flex-col gap-4 shadow-xl print:border-none print:shadow-none print:p-0 print:w-full print:max-w-none ${
              printTheme === 'light'
                ? 'bg-white text-slate-900 border-slate-300'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            {/* 1. ARCHITECTURAL TITLE BLOCK HEADER */}
            <div
              className={`pb-3 border-b-2 flex items-start justify-between ${
                printTheme === 'light' ? 'border-slate-800' : 'border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                    SITEPLAN • INFRASTRUCTURE SURVEY
                  </span>
                </div>
                <h1 className="text-lg font-bold mt-0.5">{sheetTitle}</h1>
                <p className="text-xs opacity-75">{projectName}</p>
              </div>

              <div className="text-right text-xs flex flex-col gap-0.5">
                <div>
                  <span className="opacity-60">Date:</span>{' '}
                  <span className="font-semibold">{currentDate}</span>
                </div>
                <div>
                  <span className="opacity-60">Units:</span>{' '}
                  <span className="font-mono font-semibold uppercase">{displayUnit}</span>
                </div>
                <div>
                  <span className="opacity-60">Surveyor:</span>{' '}
                  <span className="font-semibold">
                    {surveyor.name?.trim() || 'Not specified'}
                  </span>
                </div>
                {surveyor.company?.trim() && (
                  <div>
                    <span className="opacity-60">Company:</span>{' '}
                    <span className="font-semibold">{surveyor.company.trim()}</span>
                  </div>
                )}
                {surveyor.registration?.trim() && (
                  <div>
                    <span className="opacity-60">Reg. No.:</span>{' '}
                    <span className="font-mono font-semibold">
                      {surveyor.registration.trim()}
                    </span>
                  </div>
                )}
                {surveyor.contact?.trim() && (
                  <div>
                    <span className="opacity-60">Contact:</span>{' '}
                    <span className="font-semibold">{surveyor.contact.trim()}</span>
                  </div>
                )}
              </div>
            </div>

            {/* 2. CAD VIEWPORT FLOOR PLAN IMAGE */}
            <div
              className={`relative rounded-lg overflow-hidden border flex items-center justify-center min-h-[360px] ${
                printTheme === 'light'
                  ? 'border-slate-300 bg-slate-50'
                  : 'border-slate-800 bg-slate-950'
              }`}
            >
              {currentImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentImage}
                  alt="CAD Floor Plan Viewport"
                  className="w-full h-auto max-h-[500px] object-contain block"
                />
              ) : (
                <div className="p-8 text-center text-xs opacity-50">
                  Capturing viewport plan...
                </div>
              )}

              {/* Watermark/Scale Indicator */}
              <div
                className={`absolute bottom-2 left-2 px-2.5 py-1 rounded text-[10px] font-mono border backdrop-blur ${
                  printTheme === 'light'
                    ? 'bg-white/90 text-slate-700 border-slate-300'
                    : 'bg-slate-900/90 text-slate-300 border-slate-800'
                }`}
              >
                North: +Y (Top) • Scale-Accurate CAD
              </div>
            </div>

            {/* 3. HARDWARE COMPONENT LEGEND */}
            {showComponentLegend && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex items-center justify-between border-b pb-1">
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    <Layers className="w-3.5 h-3.5 text-blue-500" />
                    <span>COMPONENT LEGEND & SPECIFICATIONS</span>
                  </div>
                  <span className="text-[11px] opacity-75 font-mono">
                    Total: {components.length} Placed Devices
                  </span>
                </div>

                {componentGroups.length === 0 ? (
                  <div className="p-3 text-center text-xs opacity-50 italic">
                    No components currently placed on this floor plan.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {componentGroups.map(({ def, count }) => {
                      if (!def) return null;
                      const spec = def.spec;
                      return (
                        <div
                          key={def.id}
                          className={`p-2.5 rounded-lg border flex flex-col gap-1.5 ${
                            printTheme === 'light'
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {/* Category Icon with category-specific color */}
                              <div
                                className={`h-6 w-6 rounded flex items-center justify-center shrink-0 text-white ${
                                  def.category === 'wifi_ap'
                                    ? 'bg-cyan-600'
                                    : def.category === 'cctv_camera'
                                    ? 'bg-amber-600'
                                    : def.category === 'network_router'
                                    ? 'bg-emerald-600'
                                    : def.category === 'network_switch'
                                    ? 'bg-indigo-600'
                                    : def.category === 'network_rack'
                                    ? 'bg-purple-600'
                                    : 'bg-pink-600'
                                }`}
                              >
                                {def.category === 'wifi_ap' && <Wifi className="w-3.5 h-3.5" />}
                                {def.category === 'cctv_camera' && <Video className="w-3.5 h-3.5" />}
                                {def.category === 'network_router' && <Router className="w-3.5 h-3.5" />}
                                {def.category === 'network_switch' && <Network className="w-3.5 h-3.5" />}
                                {def.category === 'network_rack' && <Server className="w-3.5 h-3.5" />}
                                {def.category === 'network_outlet' && <Radio className="w-3.5 h-3.5" />}
                              </div>

                              <div>
                                <div className="font-bold flex items-center gap-1.5">
                                  <span>{def.model}</span>
                                  <span className="text-[10px] font-mono opacity-60 uppercase">
                                    ({def.manufacturer})
                                  </span>
                                </div>
                                <div className="text-[10px] opacity-75 line-clamp-1">
                                  {def.description}
                                </div>
                              </div>
                            </div>

                            {/* Quantity badge */}
                            <div className="shrink-0 font-mono font-bold px-2 py-0.5 rounded bg-blue-600 text-white text-xs">
                              {count}x
                            </div>
                          </div>

                          {/* Technical Specifications Summary */}
                          <div className="flex items-center gap-2 text-[10px] opacity-80 flex-wrap font-mono pt-1 border-t border-slate-200/50">
                            {spec.type === 'wifi_ap' && (
                              <>
                                <span className="font-semibold text-cyan-600">
                                  {spec.wifiStandard.toUpperCase()}
                                </span>
                                <span>•</span>
                                <span>Coverage ~{spec.coverageRadiusMetres}m</span>
                                <span>•</span>
                                <span>TX {spec.txPowerDbm} dBm</span>
                                <span>•</span>
                                <span>Gain {spec.antennaGainDbi} dBi</span>
                              </>
                            )}

                            {spec.type === 'cctv_camera' && (
                              <>
                                <span className="font-semibold text-amber-600">
                                  {spec.resolutionMp} MP
                                </span>
                                <span>•</span>
                                <span>FOV {spec.fovHorizontalDeg}°</span>
                                <span>•</span>
                                <span>Range {spec.rangeMetres}m</span>
                                <span>•</span>
                                <span className="capitalize">{spec.lensType} Lens</span>
                              </>
                            )}

                            {spec.type === 'network_switch' && (
                              <>
                                <span className="font-semibold text-indigo-600">
                                  {spec.totalPorts} Ports
                                </span>
                                <span>•</span>
                                <span>{spec.poeBudgetWatts}W PoE Budget</span>
                              </>
                            )}

                            {spec.type === 'network_router' && (
                              <>
                                <span className="font-semibold text-emerald-600">
                                  {spec.throughputGbps} Gbps
                                </span>
                                <span>•</span>
                                <span>{spec.wanPorts} WAN / {spec.lanPorts} LAN</span>
                              </>
                            )}

                            {spec.type === 'network_rack' && (
                              <>
                                <span className="font-semibold text-purple-600">
                                  {spec.rackUnits}U Capacity
                                </span>
                                <span>•</span>
                                <span>{Math.round(spec.widthMetres * 1000)}×{Math.round(spec.depthMetres * 1000)} mm</span>
                              </>
                            )}

                            {def.power && (
                              <>
                                <span>•</span>
                                <span className="flex items-center gap-0.5 text-amber-500">
                                  <Zap className="w-2.5 h-2.5" />
                                  <span>{def.power.wattage}W each</span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 4. PHYSICAL WALL MATERIALS LEGEND */}
            {showWallLegend && wallGroups.length > 0 && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex items-center justify-between border-b pb-1">
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    <BrickWall className="w-3.5 h-3.5 text-emerald-500" />
                    <span>PHYSICAL WALLS & RF ATTENUATION LEGEND</span>
                  </div>
                  <span className="text-[11px] opacity-75 font-mono">
                    Total: {walls.length} Wall Segments
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {wallGroups.map(({ material, totalLengthMetres, count }) => (
                    <div
                      key={material.id}
                      className={`p-2 rounded-lg border flex items-center justify-between ${
                        printTheme === 'light'
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {/* Swatch */}
                        <div
                          className="w-4 h-4 rounded border shrink-0"
                          style={{ backgroundColor: material.color, borderColor: material.color }}
                        />
                        <div>
                          <div className="font-semibold">{material.name}</div>
                          <div className="text-[10px] opacity-75 font-mono flex items-center gap-2">
                            <span>2.4G: -{material.attenuation24GhzDb} dB</span>
                            <span>•</span>
                            <span>5G: -{material.attenuation5GhzDb} dB</span>
                            <span>•</span>
                            <span>{material.blocksLight ? 'Opaque (CCTV)' : 'Glass (Sightline)'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono text-[11px]">
                        <div className="font-semibold">
                          {formatLength(totalLengthMetres, displayUnit, 2)}
                        </div>
                        <div className="opacity-60 text-[10px]">({count} segs)</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. BILL OF MATERIALS & POWER BUDGET SUMMARY */}
            {showPowerSummary && totalWattage > 0 && (
              <div
                className={`p-3 rounded-lg border flex items-center justify-between text-xs ${
                  printTheme === 'light'
                    ? 'bg-blue-50/70 border-blue-200 text-slate-800'
                    : 'bg-blue-950/40 border-blue-800 text-blue-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className="h-6 w-6 rounded bg-amber-500/20 text-amber-500 flex items-center justify-center">
                    <Zap className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="font-bold">Total Power Budget Requirement:</span>
                    <span className="ml-2 font-mono font-bold text-sm text-amber-600">
                      ~{totalWattage.toFixed(1)} W
                    </span>
                  </div>
                </div>

                <div className="text-[11px] opacity-75 italic">
                  Sum of max draw across {components.length} surveyed devices
                </div>
              </div>
            )}

            {/* 6. SHEET FOOTER */}
            <div
              className={`pt-2 border-t text-[10px] opacity-60 flex items-center justify-between font-mono ${
                printTheme === 'light' ? 'border-slate-300' : 'border-slate-800'
              }`}
            >
              <div>{sheetNotes}</div>
              <div>Generated by SitePlan CAD Engine</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
