'use client';

import React, { useState } from 'react';
import {
  Wifi,
  Video,
  Router,
  Server,
  Network,
  Maximize,
  Search,
  Plus,
  Zap,
  Radio,
  X,
  Layers,
} from 'lucide-react';
import {
  type ComponentDefinition,
  type ComponentCategory,
  COMPONENT_CATALOG,
  formatLength,
  type LengthUnit,
} from '@siteplan/domain';

interface ComponentPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectComponentForPlacement: (def: ComponentDefinition) => void;
  displayUnit: LengthUnit;
}

const CATEGORIES: { id: ComponentCategory | 'all'; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'all', label: 'All', icon: Layers },
  { id: 'wifi_ap', label: 'Wi-Fi APs', icon: Wifi },
  { id: 'network_router', label: 'Routers', icon: Router },
  { id: 'cctv_camera', label: 'CCTV Cameras', icon: Video },
  { id: 'network_switch', label: 'Switches', icon: Network },
  { id: 'network_rack', label: 'Racks', icon: Server },
  { id: 'network_outlet', label: 'Outlets', icon: Radio },
];

export const ComponentPalette: React.FC<ComponentPaletteProps> = ({
  isOpen,
  onClose,
  onSelectComponentForPlacement,
  displayUnit,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<ComponentCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const filteredComponents = COMPONENT_CATALOG.filter((item) => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSearch =
      item.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.manufacturer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="absolute top-16 left-20 z-30 w-96 bg-slate-900/95 border border-slate-800 rounded-xl shadow-2xl backdrop-blur flex flex-col max-h-[80vh] overflow-hidden text-sm">
      {/* Header */}
      <div className="p-3 border-b border-slate-800 flex items-center justify-between bg-slate-900">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold text-xs">
            +
          </div>
          <span className="font-semibold text-white">Component Catalogue</span>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Search Input */}
      <div className="p-2.5 border-b border-slate-800 bg-slate-950/60">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search APs, cameras, routers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-sans"
          />
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1 p-2 border-b border-slate-800 overflow-x-auto text-[11px] no-scrollbar">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full whitespace-nowrap transition ${
                active
                  ? 'bg-blue-600 text-white font-medium'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Component List */}
      <div className="overflow-y-auto p-2 flex flex-col gap-2 divide-y divide-slate-800/40">
        {filteredComponents.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No components match your search filter.
          </div>
        ) : (
          filteredComponents.map((item) => (
            <div
              key={item.id}
              className="pt-2 first:pt-0 group flex flex-col gap-1.5 p-2 rounded-lg hover:bg-slate-800/50 transition border border-transparent hover:border-slate-700/60"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 uppercase">
                      {item.manufacturer}
                    </span>
                    <span className="font-semibold text-white text-xs">{item.model}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                    {item.description}
                  </p>
                </div>
                <button
                  onClick={() => {
                    onSelectComponentForPlacement(item);
                    onClose();
                  }}
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium shadow-sm transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Place</span>
                </button>
              </div>

              {/* Spec Tags */}
              <div className="flex items-center gap-2 text-[10px] text-slate-400 flex-wrap">
                {item.spec.type === 'wifi_ap' && (
                  <>
                    <span className="text-cyan-400 font-mono">
                      {item.spec.wifiStandard.toUpperCase()}
                    </span>
                    <span>Radius: ~{item.spec.coverageRadiusMetres}m</span>
                    <span>Gain: {item.spec.antennaGainDbi}dBi</span>
                  </>
                )}
                {item.spec.type === 'cctv_camera' && (
                  <>
                    <span className="text-amber-400 font-mono">
                      {item.spec.resolutionMp}MP
                    </span>
                    <span>FOV: {item.spec.fovHorizontalDeg}°</span>
                    <span>Range: {item.spec.rangeMetres}m</span>
                  </>
                )}
                {item.spec.type === 'network_router' && (
                  <>
                    <span className="text-emerald-400 font-mono">
                      {item.spec.throughputGbps} Gbps
                    </span>
                    <span>{item.spec.wanPorts} WAN / {item.spec.lanPorts} LAN</span>
                  </>
                )}
                {item.spec.type === 'network_switch' && (
                  <>
                    <span className="text-indigo-400 font-mono">
                      {item.spec.totalPorts} Ports
                    </span>
                    {item.spec.poeBudgetWatts > 0 && (
                      <span className="text-amber-300">
                        {item.spec.poeBudgetWatts}W PoE
                      </span>
                    )}
                  </>
                )}
                {item.spec.type === 'network_rack' && (
                  <>
                    <span className="text-purple-400 font-mono">
                      {item.spec.rackUnits}U
                    </span>
                    <span>{item.spec.widthMetres * 1000}×{item.spec.depthMetres * 1000}mm</span>
                  </>
                )}
                {item.power && (
                  <span className="flex items-center gap-0.5 text-slate-500">
                    <Zap className="w-2.5 h-2.5 text-amber-500" />
                    {item.power.wattage}W
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
