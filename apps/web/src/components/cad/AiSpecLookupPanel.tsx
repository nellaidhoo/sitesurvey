'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
  Settings2,
  Sparkles,
} from 'lucide-react';
import type { ComponentCategory } from '@siteplan/domain';
import { lookupComponentSpecs } from '@/lib/ai/component-lookup-client';
import { getSessionId, type AiSettings } from '@/lib/ai/settings';
import type { ComponentSpecLookupResult } from '@/lib/ai/types';

interface AiSpecLookupPanelProps {
  category: ComponentCategory;
  manufacturer: string;
  model: string;
  settings: AiSettings;
  onApply: (result: ComponentSpecLookupResult) => void;
  onOpenSettings: () => void;
}

const CATEGORY_LABELS: Record<ComponentCategory, string> = {
  cctv_camera: 'CCTV camera',
  wifi_ap: 'Wi-Fi access point',
  network_router: 'router',
  network_switch: 'network switch',
  network_rack: 'network rack',
  network_outlet: 'network outlet',
};

const FIELD_LABELS: Record<string, string> = {
  description: 'Description',
  manufacturer: 'Manufacturer',
  model: 'Model',
  powerType: 'Power type',
  powerWattage: 'Power (W)',
  physicalWidthMetres: 'Width (m)',
  physicalHeightMetres: 'Height (m)',
  physicalDepthMetres: 'Depth (m)',
  formFactor: 'Form factor',
  resolutionMp: 'Resolution (MP)',
  lensType: 'Lens type',
  fovHorizontalDeg: 'Horizontal FOV (°)',
  fovVerticalDeg: 'Vertical FOV (°)',
  rangeMetres: 'Observation range (m)',
  opticalZoomFactor: 'Optical zoom (×)',
  outdoorRated: 'Outdoor rated',
  frequencyBands: 'Frequency bands',
  wifiStandard: 'Wi-Fi standard',
  mimo: 'MIMO',
  txPowerDbm: 'TX power (dBm)',
  antennaGainDbi: 'Antenna gain (dBi)',
  coverageRadiusMetres: 'Planning radius (m)',
  rackUnits: 'Rack units (U)',
  widthMetres: 'Rack width (m)',
  depthMetres: 'Rack depth (m)',
  wallMounted: 'Wall mounted',
  totalPorts: 'Total ports',
  poePorts: 'PoE ports',
  poeBudgetWatts: 'PoE budget (W)',
  uplinkType: 'Uplink',
  throughputGbps: 'Throughput (Gbps)',
  wanPorts: 'WAN ports',
  lanPorts: 'LAN ports',
  hasIntegratedWifi: 'Integrated Wi-Fi',
  rackMountable: 'Rack mountable',
  gangCount: 'Gang count',
  portTypes: 'Port types',
  categoryRating: 'Cable category',
};

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : String(value);
  return String(value);
}

export const AiSpecLookupPanel: React.FC<AiSpecLookupPanelProps> = ({
  category,
  manufacturer,
  model,
  settings,
  onApply,
  onOpenSettings,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ComponentSpecLookupResult | null>(null);

  const hasKey = settings.apiKey.trim().length > 0;
  const canLookup = model.trim().length > 0;

  const handleLookup = async (refresh: boolean) => {
    if (!hasKey || !canLookup) return;
    setLoading(true);
    setError(null);
    try {
      const next = await lookupComponentSpecs({
        manufacturer,
        model,
        category,
        settings,
        sessionId: getSessionId(),
        refresh,
      });
      setResult(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-violet-500/25 bg-violet-500/5 flex flex-col gap-2.5 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-md bg-violet-600/20 text-violet-400 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-white">AI Specification Lookup</div>
            <div className="text-[10px] text-slate-400">
              Search the web for {CATEGORY_LABELS[category]} data by brand and model
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          title="AI Settings"
        >
          <Settings2 className="w-4 h-4" />
        </button>
      </div>

      {!hasKey && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-2">
          <span className="text-[11px] text-amber-100/85">
            Add your Gemini API key in AI Settings to enable lookup.
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="shrink-0 text-[11px] font-medium text-amber-300 hover:text-amber-200 underline"
          >
            Open settings
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleLookup(false)}
          disabled={!hasKey || !canLookup || loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[11px] font-semibold transition"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {loading ? 'Looking up…' : result ? 'Look up again' : 'Lookup specifications'}
        </button>
        {result && (
          <button
            type="button"
            onClick={() => handleLookup(true)}
            disabled={!hasKey || !canLookup || loading}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:opacity-40 text-[11px] transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        )}
        {!canLookup && (
          <span className="text-[10px] text-slate-500">Enter a model number above first.</span>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-1.5 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-2 text-[11px] text-red-300">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="flex flex-col gap-2.5 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase border ${
                  result.status === 'found'
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : result.status === 'partial'
                      ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                      : 'bg-slate-700/40 text-slate-400 border-slate-600'
                }`}
              >
                {result.status}
              </span>
              <span className="text-[10px] text-slate-500">
                {result.cacheHit ? 'Cached result' : `Gemini · ${result.modelId}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onApply(result)}
              disabled={Object.keys(result.values).length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-[11px] font-semibold transition"
            >
              <Check className="w-3.5 h-3.5" />
              Apply to form
            </button>
          </div>

          {Object.keys(result.values).length > 0 && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              {Object.entries(result.values).map(([field, value]) => {
                const meta = result.fieldMeta[field];
                const needsManual = result.needsManualFields.includes(field);
                return (
                  <div key={field} className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[10px] text-slate-400 truncate" title={FIELD_LABELS[field] ?? field}>
                      {FIELD_LABELS[field] ?? field}
                    </span>
                    <span className="flex items-center gap-1 min-w-0">
                      <span className="text-[10px] font-mono text-white truncate max-w-[110px]">
                        {formatValue(value)}
                      </span>
                      {meta?.confidence && (
                        <span
                          className={`text-[9px] font-mono ${
                            meta.confidence === 'high'
                              ? 'text-emerald-400'
                              : meta.confidence === 'medium'
                                ? 'text-amber-400'
                                : 'text-slate-500'
                          }`}
                          title={`Confidence: ${meta.confidence}`}
                        >
                          {meta.confidence[0]!.toUpperCase()}
                        </span>
                      )}
                      {needsManual && (
                        <span className="text-[9px] font-mono text-red-400" title="Needs manual entry">
                          !
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {result.needsManualFields.length > 0 && (
            <div className="flex items-start gap-1.5 text-[10px] text-red-300/90">
              <Info className="w-3 h-3 shrink-0 mt-0.5" />
              <span>
                Needs manual entry:{' '}
                {result.needsManualFields
                  .map((field) => FIELD_LABELS[field] ?? field)
                  .join(', ')}
              </span>
            </div>
          )}

          {result.warnings.length > 0 && (
            <div className="flex flex-col gap-1">
              {result.warnings.map((warning, index) => (
                <div key={index} className="flex items-start gap-1.5 text-[10px] text-amber-300/90">
                  <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                  <span>{warning}</span>
                </div>
              ))}
            </div>
          )}

          {result.sources.length > 0 && (
            <div className="border-t border-slate-800 pt-2 flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                Grounded sources
              </div>
              <div className="flex flex-col gap-0.5 max-h-24 overflow-y-auto">
                {result.sources.map((source, index) => (
                  <a
                    key={`${source.url}-${index}`}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300 hover:underline truncate"
                    title={source.url}
                  >
                    <span className="font-mono text-slate-500 shrink-0">[{index}]</span>
                    <span className="truncate">{source.title}</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="text-[9px] text-slate-500 leading-relaxed">
            AI-derived values are unverified planning estimates. Review every field against the
            manufacturer datasheet before creating the component.
          </div>
        </div>
      )}
    </div>
  );
};
