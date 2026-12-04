'use client';

import React, { useState } from 'react';
import {
  type ComponentDefinition,
  type ComponentCategory,
  type ComponentSpecFieldProvenance,
  type ComponentSpecProvenance,
  type LengthUnit,
  type PortType,
  type PowerType,
  toMetres,
  fromMetres,
} from '@siteplan/domain';
import {
  X,
  Plus,
  Wifi,
  Video,
  Router,
  Server,
  Network,
  Radio,
  Sliders,
  Zap,
  Eye,
  Shield,
  Layers,
} from 'lucide-react';
import { AiSpecLookupPanel } from './AiSpecLookupPanel';
import type { AiSettings } from '@/lib/ai/settings';
import type { ComponentSpecLookupResult, ComponentSpecLookupValues } from '@/lib/ai/types';

interface CreateCustomComponentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (newDef: ComponentDefinition) => void;
  displayUnit: LengthUnit;
  aiSettings: AiSettings;
  onOpenAiSettings: () => void;
}

const CATEGORY_OPTIONS: { id: ComponentCategory; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'cctv_camera', label: 'CCTV Camera', icon: Video },
  { id: 'wifi_ap', label: 'Wi-Fi AP', icon: Wifi },
  { id: 'network_rack', label: 'Network Rack', icon: Server },
  { id: 'network_switch', label: 'Network Switch', icon: Network },
  { id: 'network_router', label: 'Router / Gateway', icon: Router },
  { id: 'network_outlet', label: 'Wall Outlet', icon: Radio },
];

export const CreateCustomComponentModal: React.FC<CreateCustomComponentModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  displayUnit,
  aiSettings,
  onOpenAiSettings,
}) => {
  const [category, setCategory] = useState<ComponentCategory>('cctv_camera');
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');
  const [description, setDescription] = useState('');
  const [mountingHeight, setMountingHeight] = useState(2.7);

  // Power
  const [powerType, setPowerType] = useState<PowerType>('poe_802_3at');
  const [powerWattage, setPowerWattage] = useState(15.0);

  // Physical dimensions (optional, always stored in metres)
  const [physicalWidthMetres, setPhysicalWidthMetres] = useState<number | undefined>(undefined);
  const [physicalHeightMetres, setPhysicalHeightMetres] = useState<number | undefined>(undefined);
  const [physicalDepthMetres, setPhysicalDepthMetres] = useState<number | undefined>(undefined);

  // Camera specs
  const [camFovHorizontal, setCamFovHorizontal] = useState(90);
  const [camFovVertical, setCamFovVertical] = useState(50);
  const [camRangeMetres, setCamRangeMetres] = useState(30);
  const [camResolutionMp, setCamResolutionMp] = useState(4);
  const [camFormFactor, setCamFormFactor] = useState<'dome' | 'bullet' | 'turret' | 'ptz' | 'fisheye'>('dome');
  const [camLensType, setCamLensType] = useState<'fixed' | 'varifocal' | 'ptz'>('fixed');
  const [camOpticalZoomFactor, setCamOpticalZoomFactor] = useState<number | undefined>(undefined);
  const [camOutdoor, setCamOutdoor] = useState(false);

  // Wi-Fi specs
  const [wifiRadiusMetres, setWifiRadiusMetres] = useState(25);
  const [wifiStandard, setWifiStandard] = useState<'wifi4' | 'wifi5' | 'wifi6' | 'wifi6e' | 'wifi7'>('wifi6');
  const [wifiBands, setWifiBands] = useState<('2.4ghz' | '5ghz' | '6ghz')[]>(['2.4ghz', '5ghz']);
  const [wifiTxPowerDbm, setWifiTxPowerDbm] = useState(26);
  const [wifiAntennaGainDbi, setWifiAntennaGainDbi] = useState(6.0);
  const [wifiMimo, setWifiMimo] = useState('4x4:4');
  const [wifiOutdoor, setWifiOutdoor] = useState(false);

  // Rack specs
  const [rackUnits, setRackUnits] = useState(42);
  const [rackWidthMetres, setRackWidthMetres] = useState(0.60);
  const [rackDepthMetres, setRackDepthMetres] = useState(1.07);
  const [rackWallMounted, setRackWallMounted] = useState(false);

  // Switch specs
  const [switchTotalPorts, setSwitchTotalPorts] = useState(24);
  const [switchPoePorts, setSwitchPoePorts] = useState(24);
  const [switchPoeBudgetWatts, setSwitchPoeBudgetWatts] = useState(370);
  const [switchUplink, setSwitchUplink] = useState<'rj45' | 'sfp' | 'sfp_plus' | 'sfp28'>('sfp_plus');

  // Router specs
  const [routerThroughputGbps, setRouterThroughputGbps] = useState(10);
  const [routerWanPorts, setRouterWanPorts] = useState(2);
  const [routerLanPorts, setRouterLanPorts] = useState(8);

  // Outlet specs
  const [outletGangCount, setOutletGangCount] = useState<1 | 2 | 4>(2);
  const [outletCategoryRating, setOutletCategoryRating] = useState<'Cat5e' | 'Cat6' | 'Cat6A' | 'Fiber'>('Cat6A');
  const [outletPortTypes, setOutletPortTypes] = useState<PortType[] | undefined>(undefined);

  // AI lookup state
  const [appliedLookup, setAppliedLookup] = useState<ComponentSpecLookupResult | null>(null);

  if (!isOpen) return null;

  const applyLookupResult = (result: ComponentSpecLookupResult) => {
    const v = result.values;
    if (v.description !== undefined) setDescription(v.description);
    if (v.manufacturer !== undefined) setManufacturer(v.manufacturer);
    if (v.model !== undefined) setModel(v.model);
    if (v.powerType !== undefined) setPowerType(v.powerType);
    if (v.powerWattage !== undefined) setPowerWattage(v.powerWattage);
    if (v.physicalWidthMetres !== undefined) setPhysicalWidthMetres(v.physicalWidthMetres);
    if (v.physicalHeightMetres !== undefined) setPhysicalHeightMetres(v.physicalHeightMetres);
    if (v.physicalDepthMetres !== undefined) setPhysicalDepthMetres(v.physicalDepthMetres);

    if (category === 'cctv_camera') {
      if (v.formFactor !== undefined) setCamFormFactor(v.formFactor);
      if (v.resolutionMp !== undefined) setCamResolutionMp(v.resolutionMp);
      if (v.lensType !== undefined) setCamLensType(v.lensType);
      if (v.fovHorizontalDeg !== undefined) setCamFovHorizontal(v.fovHorizontalDeg);
      if (v.fovVerticalDeg !== undefined) setCamFovVertical(v.fovVerticalDeg);
      if (v.rangeMetres !== undefined) setCamRangeMetres(v.rangeMetres);
      if (v.opticalZoomFactor !== undefined) setCamOpticalZoomFactor(v.opticalZoomFactor);
      if (v.outdoorRated !== undefined) setCamOutdoor(v.outdoorRated);
    } else if (category === 'wifi_ap') {
      if (v.frequencyBands !== undefined) setWifiBands(v.frequencyBands);
      if (v.wifiStandard !== undefined) setWifiStandard(v.wifiStandard);
      if (v.mimo !== undefined) setWifiMimo(v.mimo);
      if (v.txPowerDbm !== undefined) setWifiTxPowerDbm(v.txPowerDbm);
      if (v.antennaGainDbi !== undefined) setWifiAntennaGainDbi(v.antennaGainDbi);
      if (v.coverageRadiusMetres !== undefined) setWifiRadiusMetres(v.coverageRadiusMetres);
      if (v.outdoorRated !== undefined) setWifiOutdoor(v.outdoorRated);
    } else if (category === 'network_rack') {
      if (v.rackUnits !== undefined) setRackUnits(v.rackUnits);
      if (v.widthMetres !== undefined) setRackWidthMetres(v.widthMetres);
      if (v.depthMetres !== undefined) setRackDepthMetres(v.depthMetres);
      if (v.wallMounted !== undefined) setRackWallMounted(v.wallMounted);
    } else if (category === 'network_switch') {
      if (v.totalPorts !== undefined) setSwitchTotalPorts(v.totalPorts);
      if (v.poePorts !== undefined) setSwitchPoePorts(v.poePorts);
      if (v.poeBudgetWatts !== undefined) setSwitchPoeBudgetWatts(v.poeBudgetWatts);
      if (v.uplinkType !== undefined) setSwitchUplink(v.uplinkType);
    } else if (category === 'network_router') {
      if (v.throughputGbps !== undefined) setRouterThroughputGbps(v.throughputGbps);
      if (v.wanPorts !== undefined) setRouterWanPorts(v.wanPorts);
      if (v.lanPorts !== undefined) setRouterLanPorts(v.lanPorts);
    } else if (category === 'network_outlet') {
      if (v.gangCount !== undefined) setOutletGangCount(v.gangCount);
      if (v.categoryRating !== undefined) setOutletCategoryRating(v.categoryRating);
      if (v.portTypes !== undefined) setOutletPortTypes(v.portTypes);
    }

    setAppliedLookup(result);
  };

  /** Current form values keyed by the same names used in lookup results. */
  const currentFieldValues = (): Record<string, unknown> => {
    const common: Record<string, unknown> = {
      description,
      manufacturer,
      model,
      powerType,
      powerWattage,
      physicalWidthMetres,
      physicalHeightMetres,
      physicalDepthMetres,
    };

    if (category === 'cctv_camera') {
      return {
        ...common,
        formFactor: camFormFactor,
        resolutionMp: camResolutionMp,
        lensType: camLensType,
        fovHorizontalDeg: camFovHorizontal,
        fovVerticalDeg: camFovVertical,
        rangeMetres: camRangeMetres,
        opticalZoomFactor: camOpticalZoomFactor,
        outdoorRated: camOutdoor,
      };
    }
    if (category === 'wifi_ap') {
      return {
        ...common,
        frequencyBands: wifiBands,
        wifiStandard,
        mimo: wifiMimo,
        txPowerDbm: wifiTxPowerDbm,
        antennaGainDbi: wifiAntennaGainDbi,
        coverageRadiusMetres: wifiRadiusMetres,
        outdoorRated: wifiOutdoor,
      };
    }
    if (category === 'network_rack') {
      return {
        ...common,
        rackUnits,
        widthMetres: rackWidthMetres,
        depthMetres: rackDepthMetres,
        wallMounted: rackWallMounted,
      };
    }
    if (category === 'network_switch') {
      return {
        ...common,
        totalPorts: switchTotalPorts,
        poePorts: switchPoePorts,
        poeBudgetWatts: switchPoeBudgetWatts,
        uplinkType: switchUplink,
      };
    }
    if (category === 'network_router') {
      return {
        ...common,
        throughputGbps: routerThroughputGbps,
        wanPorts: routerWanPorts,
        lanPorts: routerLanPorts,
      };
    }
    return {
      ...common,
      gangCount: outletGangCount,
      categoryRating: outletCategoryRating,
      portTypes: outletPortTypes ?? Array(outletGangCount).fill('rj45'),
    };
  };

  /** Preserve AI provenance, but mark any field the user changed as manual. */
  const buildProvenance = (): ComponentSpecProvenance | undefined => {
    if (!appliedLookup) return undefined;

    const current = currentFieldValues();
    const applied = appliedLookup.values as unknown as Record<string, unknown>;
    const fields: Record<string, ComponentSpecFieldProvenance> = {};
    for (const [name, meta] of Object.entries(appliedLookup.specProvenance.fields)) {
      const edited = JSON.stringify(current[name]) !== JSON.stringify(applied[name]);
      fields[name] = edited ? { ...meta, origin: 'manual' } : meta;
    }

    return { ...appliedLookup.specProvenance, fields };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let spec: any;
    if (category === 'cctv_camera') {
      spec = {
        type: 'cctv_camera',
        formFactor: camFormFactor,
        resolutionMp: camResolutionMp,
        lensType: camLensType,
        fovHorizontalDeg: camFovHorizontal,
        fovVerticalDeg: camFovVertical,
        rangeMetres: camRangeMetres,
        ...(camOpticalZoomFactor !== undefined
          ? { opticalZoomFactor: camOpticalZoomFactor }
          : {}),
        outdoorRated: camOutdoor,
      };
    } else if (category === 'wifi_ap') {
      spec = {
        type: 'wifi_ap',
        frequencyBands: wifiBands.length > 0 ? wifiBands : ['2.4ghz', '5ghz'],
        wifiStandard,
        mimo: wifiMimo,
        txPowerDbm: wifiTxPowerDbm,
        antennaGainDbi: wifiAntennaGainDbi,
        coverageRadiusMetres: wifiRadiusMetres,
        outdoorRated: wifiOutdoor,
      };
    } else if (category === 'network_rack') {
      spec = {
        type: 'network_rack',
        rackUnits,
        widthMetres: rackWidthMetres,
        depthMetres: rackDepthMetres,
        wallMounted: rackWallMounted,
      };
    } else if (category === 'network_switch') {
      spec = {
        type: 'network_switch',
        totalPorts: switchTotalPorts,
        poePorts: switchPoePorts,
        poeBudgetWatts: switchPoeBudgetWatts,
        uplinkType: switchUplink,
      };
    } else if (category === 'network_router') {
      spec = {
        type: 'network_router',
        throughputGbps: routerThroughputGbps,
        wanPorts: routerWanPorts,
        lanPorts: routerLanPorts,
        hasIntegratedWifi: false,
        rackMountable: true,
      };
    } else {
      spec = {
        type: 'network_outlet',
        gangCount: outletGangCount,
        portTypes: outletPortTypes ?? Array(outletGangCount).fill('rj45'),
        categoryRating: outletCategoryRating,
      };
    }

    const hasPhysicalDimensions =
      physicalWidthMetres !== undefined &&
      physicalHeightMetres !== undefined &&
      physicalDepthMetres !== undefined;

    const specProvenance = buildProvenance();
    const uniqueId = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newDef: ComponentDefinition = {
      id: uniqueId,
      category,
      manufacturer: manufacturer.trim() || 'Custom',
      model: model.trim() || `Custom ${category.replace('_', ' ').toUpperCase()}`,
      description: description.trim() || `User-defined custom ${category} component`,
      defaultMountingHeight: toMetres(mountingHeight, displayUnit),
      isCustom: true,
      ...(hasPhysicalDimensions
        ? {
            physicalDimensions: {
              widthMetres: physicalWidthMetres ?? 0,
              heightMetres: physicalHeightMetres ?? 0,
              depthMetres: physicalDepthMetres ?? 0,
            },
          }
        : {}),
      power: {
        type: powerType,
        wattage: powerWattage,
      },
      spec,
      ...(specProvenance ? { specProvenance } : {}),
    };

    onCreate(newDef);
    setAppliedLookup(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden text-sm">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/40">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Create Custom Component</h2>
              <p className="text-xs text-slate-400">
                Design custom hardware with tailored FOV, coverage, and electrical specifications
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {/* Category Picker */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-300">Component Category:</label>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isSelected = category === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setCategory(opt.id);
                      setAppliedLookup(null);
                      setOutletPortTypes(undefined);
                    }}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-xs text-left transition ${
                      isSelected
                        ? 'bg-blue-600/20 border-blue-500 text-white font-medium shadow-sm'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-blue-400' : 'text-slate-500'}`} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* General Properties */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-300">Manufacturer / Brand:</label>
              <input
                type="text"
                placeholder="e.g. Ubiquiti, Axis, Custom"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                className="bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-1.5 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-300">Model Name / Number: *</label>
              <input
                type="text"
                required
                placeholder="e.g. Pro-PTZ-4K"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-1.5 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-300">Description:</label>
            <input
              type="text"
              placeholder="e.g. High resolution perimeter camera with adaptive IR"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-1.5 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* AI specification lookup */}
          <AiSpecLookupPanel
            category={category}
            manufacturer={manufacturer}
            model={model}
            settings={aiSettings}
            onApply={applyLookupResult}
            onOpenSettings={onOpenAiSettings}
          />

          {/* Optional physical dimensions */}
          <div className="grid grid-cols-3 gap-3 bg-slate-950/40 p-3 rounded-xl border border-slate-800">
            <div className="col-span-3 text-[11px] font-medium text-slate-400">
              Physical Size (optional, metres)
            </div>
            {[
              { label: 'Width', value: physicalWidthMetres, set: setPhysicalWidthMetres },
              { label: 'Height', value: physicalHeightMetres, set: setPhysicalHeightMetres },
              { label: 'Depth', value: physicalDepthMetres, set: setPhysicalDepthMetres },
            ].map((dim) => (
              <div key={dim.label} className="flex flex-col gap-1">
                <label className="text-[10px] text-slate-500">{dim.label}</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={dim.value ?? ''}
                  placeholder="—"
                  onChange={(e) =>
                    dim.set(e.target.value === '' ? undefined : Number(e.target.value))
                  }
                  className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono placeholder-slate-600 focus:outline-none focus:border-blue-500"
                />
              </div>
            ))}
          </div>

          {/* Mounting Height & Power */}
          <div className="grid grid-cols-3 gap-3 bg-slate-950/40 p-3 rounded-xl border border-slate-800">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-slate-400">Default Height:</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.1"
                  value={mountingHeight}
                  onChange={(e) => setMountingHeight(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-blue-500"
                />
                <span className="text-xs text-slate-400 font-mono">{displayUnit}</span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-slate-400">Power Delivery:</label>
              <select
                value={powerType}
                onChange={(e) => setPowerType(e.target.value as PowerType)}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs focus:outline-none focus:border-blue-500"
              >
                <option value="poe_802_3af">PoE (802.3af 15W)</option>
                <option value="poe_802_3at">PoE+ (802.3at 30W)</option>
                <option value="poe_802_3bt">PoE++ (802.3bt 60W+)</option>
                <option value="passive_poe_24v">Passive 24V PoE</option>
                <option value="passive_poe_48v">Passive 48V PoE</option>
                <option value="ac_mains">AC Mains (110-240V)</option>
                <option value="dc_barrel">DC Barrel Jack</option>
                <option value="solar_battery">Solar / Battery</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-slate-400">Max Wattage:</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.5"
                  value={powerWattage}
                  onChange={(e) => setPowerWattage(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-blue-500"
                />
                <span className="text-xs text-slate-400 font-mono">W</span>
              </div>
            </div>
          </div>

          {/* CATEGORY-SPECIFIC SPECIFICATIONS */}
          <div className="border-t border-slate-800 pt-3 flex flex-col gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <Sliders className="w-3.5 h-3.5 text-blue-400" />
              <span>Technical & Optical Specifications</span>
            </div>

            {/* CCTV Camera Details */}
            {category === 'cctv_camera' && (
              <div className="grid grid-cols-2 gap-3 bg-amber-500/5 p-3 rounded-xl border border-amber-500/20">
                {/* Horizontal FOV */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-amber-400 font-medium flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      <span>Horizontal FOV:</span>
                    </span>
                    <span className="font-mono text-white font-semibold">{camFovHorizontal}°</span>
                  </div>
                  <input
                    type="range"
                    min="15"
                    max="180"
                    step="1"
                    value={camFovHorizontal}
                    onChange={(e) => setCamFovHorizontal(Number(e.target.value))}
                    className="w-full accent-amber-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                    <span>15° (Narrow)</span>
                    <span>90°</span>
                    <span>180° (Wide)</span>
                  </div>
                </div>

                {/* Range */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-300">Observation Range:</span>
                    <span className="font-mono text-amber-400 font-semibold">{camRangeMetres} m</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="150"
                    step="1"
                    value={camRangeMetres}
                    onChange={(e) => setCamRangeMetres(Number(e.target.value))}
                    className="w-full accent-amber-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                    <span>5m</span>
                    <span>50m</span>
                    <span>150m</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Vertical FOV:</label>
                  <input
                    type="number"
                    min="10"
                    max="120"
                    value={camFovVertical}
                    onChange={(e) => setCamFovVertical(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Resolution:</label>
                  <select
                    value={camResolutionMp}
                    onChange={(e) => setCamResolutionMp(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs focus:outline-none focus:border-amber-500"
                  >
                    <option value="2">2 MP (1080p FHD)</option>
                    <option value="4">4 MP (2K Quad HD)</option>
                    <option value="8">8 MP (4K Ultra HD)</option>
                    <option value="12">12 MP (Panoramic / Fisheye)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Form Factor:</label>
                  <select
                    value={camFormFactor}
                    onChange={(e) => setCamFormFactor(e.target.value as any)}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs focus:outline-none focus:border-amber-500"
                  >
                    <option value="dome">Dome Camera</option>
                    <option value="bullet">Bullet Camera</option>
                    <option value="turret">Turret Camera</option>
                    <option value="ptz">PTZ Speed Dome</option>
                    <option value="fisheye">Fisheye 360°</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Lens Mechanism:</label>
                  <select
                    value={camLensType}
                    onChange={(e) => setCamLensType(e.target.value as any)}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs focus:outline-none focus:border-amber-500"
                  >
                    <option value="fixed">Fixed Focal Length</option>
                    <option value="varifocal">Motorized Varifocal</option>
                    <option value="ptz">Pan-Tilt-Zoom (PTZ)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Optical Zoom (×):</label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    value={camOpticalZoomFactor ?? ''}
                    placeholder="—"
                    onChange={(e) =>
                      setCamOpticalZoomFactor(
                        e.target.value === '' ? undefined : Number(e.target.value)
                      )
                    }
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono placeholder-slate-600 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <label className="flex items-center gap-2 pt-5 text-[11px] text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={camOutdoor}
                    onChange={(e) => setCamOutdoor(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Outdoor rated
                </label>
              </div>
            )}

            {/* Wi-Fi AP Details */}
            {category === 'wifi_ap' && (
              <div className="grid grid-cols-2 gap-3 bg-cyan-500/5 p-3 rounded-xl border border-cyan-500/20">
                <div className="flex flex-col gap-1.5 col-span-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-cyan-400 font-medium flex items-center gap-1">
                      <Wifi className="w-3 h-3" />
                      <span>Planning Coverage Radius:</span>
                    </span>
                    <span className="font-mono text-white font-semibold">~{wifiRadiusMetres} m</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="80"
                    step="1"
                    value={wifiRadiusMetres}
                    onChange={(e) => setWifiRadiusMetres(Number(e.target.value))}
                    className="w-full accent-cyan-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Wi-Fi Standard:</label>
                  <select
                    value={wifiStandard}
                    onChange={(e) => setWifiStandard(e.target.value as any)}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs focus:outline-none focus:border-cyan-500"
                  >
                    <option value="wifi4">Wi-Fi 4 (802.11n)</option>
                    <option value="wifi5">Wi-Fi 5 (802.11ac)</option>
                    <option value="wifi6">Wi-Fi 6 (802.11ax)</option>
                    <option value="wifi6e">Wi-Fi 6E (6 GHz band)</option>
                    <option value="wifi7">Wi-Fi 7 (802.11be Extreme)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">TX Power (dBm):</label>
                  <input
                    type="number"
                    min="10"
                    max="35"
                    value={wifiTxPowerDbm}
                    onChange={(e) => setWifiTxPowerDbm(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Antenna Gain (dBi):</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="20"
                    value={wifiAntennaGainDbi}
                    onChange={(e) => setWifiAntennaGainDbi(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">MIMO Configuration:</label>
                  <input
                    type="text"
                    value={wifiMimo}
                    onChange={(e) => setWifiMimo(e.target.value)}
                    placeholder="e.g. 4x4:4"
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="col-span-2 flex flex-wrap items-center gap-4">
                  <span className="text-[11px] text-slate-400">Frequency bands:</span>
                  {(['2.4ghz', '5ghz', '6ghz'] as const).map((band) => (
                    <label
                      key={band}
                      className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={wifiBands.includes(band)}
                        onChange={(e) =>
                          setWifiBands((prev) =>
                            e.target.checked
                              ? [...prev, band]
                              : prev.filter((item) => item !== band)
                          )
                        }
                        className="accent-cyan-500"
                      />
                      {band === '2.4ghz' ? '2.4 GHz' : band === '5ghz' ? '5 GHz' : '6 GHz'}
                    </label>
                  ))}
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wifiOutdoor}
                      onChange={(e) => setWifiOutdoor(e.target.checked)}
                      className="accent-cyan-500"
                    />
                    Outdoor rated
                  </label>
                </div>
              </div>
            )}

            {/* Network Rack Details */}
            {category === 'network_rack' && (
              <div className="grid grid-cols-3 gap-3 bg-purple-500/5 p-3 rounded-xl border border-purple-500/20">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Rack Units (U):</label>
                  <input
                    type="number"
                    min="1"
                    max="52"
                    value={rackUnits}
                    onChange={(e) => setRackUnits(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Width (m):</label>
                  <input
                    type="number"
                    step="0.05"
                    value={rackWidthMetres}
                    onChange={(e) => setRackWidthMetres(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Depth (m):</label>
                  <input
                    type="number"
                    step="0.05"
                    value={rackDepthMetres}
                    onChange={(e) => setRackDepthMetres(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-purple-500"
                  />
                </div>
                <label className="col-span-3 flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rackWallMounted}
                    onChange={(e) => setRackWallMounted(e.target.checked)}
                    className="accent-purple-500"
                  />
                  Wall mounted rack
                </label>
              </div>
            )}

            {/* Network Switch Details */}
            {category === 'network_switch' && (
              <div className="grid grid-cols-2 gap-3 bg-indigo-500/5 p-3 rounded-xl border border-indigo-500/20">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Total Ports:</label>
                  <input
                    type="number"
                    min="4"
                    max="96"
                    value={switchTotalPorts}
                    onChange={(e) => setSwitchTotalPorts(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">PoE Ports:</label>
                  <input
                    type="number"
                    min="0"
                    max={switchTotalPorts}
                    value={switchPoePorts}
                    onChange={(e) => setSwitchPoePorts(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">PoE Budget (Watts):</label>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={switchPoeBudgetWatts}
                    onChange={(e) => setSwitchPoeBudgetWatts(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Uplink Interface:</label>
                  <select
                    value={switchUplink}
                    onChange={(e) => setSwitchUplink(e.target.value as any)}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs focus:outline-none focus:border-indigo-500"
                  >
                    <option value="sfp_plus">10G SFP+</option>
                    <option value="sfp">1G SFP</option>
                    <option value="sfp28">25G SFP28</option>
                    <option value="rj45">1G/2.5G RJ45</option>
                  </select>
                </div>
              </div>
            )}

            {/* Network Router Details */}
            {category === 'network_router' && (
              <div className="grid grid-cols-3 gap-3 bg-emerald-500/5 p-3 rounded-xl border border-emerald-500/20">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Throughput (Gbps):</label>
                  <input
                    type="number"
                    step="0.5"
                    value={routerThroughputGbps}
                    onChange={(e) => setRouterThroughputGbps(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">WAN Ports:</label>
                  <input
                    type="number"
                    min="1"
                    max="8"
                    value={routerWanPorts}
                    onChange={(e) => setRouterWanPorts(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">LAN Ports:</label>
                  <input
                    type="number"
                    min="1"
                    max="48"
                    value={routerLanPorts}
                    onChange={(e) => setRouterLanPorts(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            {/* Network Outlet Details */}
            {category === 'network_outlet' && (
              <div className="grid grid-cols-2 gap-3 bg-pink-500/5 p-3 rounded-xl border border-pink-500/20">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Port Gang Count:</label>
                  <select
                    value={outletGangCount}
                    onChange={(e) => setOutletGangCount(Number(e.target.value) as any)}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs focus:outline-none focus:border-pink-500"
                  >
                    <option value="1">1-Port Single Gang</option>
                    <option value="2">2-Port Dual Gang</option>
                    <option value="4">4-Port Quad Gang</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-slate-400">Cable Category:</label>
                  <select
                    value={outletCategoryRating}
                    onChange={(e) => setOutletCategoryRating(e.target.value as any)}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-xs focus:outline-none focus:border-pink-500"
                  >
                    <option value="Cat6">Cat6</option>
                    <option value="Cat6A">Cat6A (10 GbE)</option>
                    <option value="Cat5e">Cat5e</option>
                    <option value="Fiber">Fiber Optic (LC)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="border-t border-slate-800 pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-600/30 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Create & Save Component</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
