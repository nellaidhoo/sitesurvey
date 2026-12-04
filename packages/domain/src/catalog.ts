import { toMetres } from './units.js';
import { type ComponentDefinition } from './components.js';

export const COMPONENT_CATALOG: readonly ComponentDefinition[] = [
  // --- WIRELESS ACCESS POINTS & ROUTERS ---
  {
    id: 'ubnt-u6-pro',
    category: 'wifi_ap',
    manufacturer: 'Ubiquiti',
    model: 'UniFi U6-Pro',
    description: 'Indoor high-performance dual-band Wi-Fi 6 access point with 4x4 MIMO.',
    defaultMountingHeight: toMetres(2.7, 'm'),
    physicalDimensions: {
      widthMetres: 0.197,
      heightMetres: 0.197,
      depthMetres: 0.035,
    },
    power: {
      type: 'poe_802_3at',
      wattage: 13.0,
    },
    ports: [
      { id: 'eth0', name: 'GbE RJ45', type: 'rj45', speedMbps: 1000 },
    ],
    spec: {
      type: 'wifi_ap',
      frequencyBands: ['2.4ghz', '5ghz'],
      wifiStandard: 'wifi6',
      mimo: '4x4:4 (5GHz) + 2x2 (2.4GHz)',
      txPowerDbm: 26,
      antennaGainDbi: 6.0,
      coverageRadiusMetres: 25.0,
      outdoorRated: false,
    },
  },
  {
    id: 'ubnt-u7-pro-outdoor',
    category: 'wifi_ap',
    manufacturer: 'Ubiquiti',
    model: 'UniFi U7-Pro Outdoor',
    description: 'Weatherproof high-capacity outdoor Wi-Fi 7 AP with internal directional/omni antennas.',
    defaultMountingHeight: toMetres(4.0, 'm'),
    physicalDimensions: {
      widthMetres: 0.206,
      heightMetres: 0.206,
      depthMetres: 0.046,
    },
    power: {
      type: 'poe_802_3at',
      wattage: 21.0,
    },
    ports: [
      { id: 'eth0', name: '2.5 GbE RJ45', type: 'rj45', speedMbps: 2500 },
    ],
    spec: {
      type: 'wifi_ap',
      frequencyBands: ['2.4ghz', '5ghz', '6ghz'],
      wifiStandard: 'wifi7',
      mimo: '2x2:2 Tri-Band',
      txPowerDbm: 29,
      antennaGainDbi: 8.0,
      coverageRadiusMetres: 60.0,
      outdoorRated: true,
    },
  },
  {
    id: 'cisco-c9130ax',
    category: 'wifi_ap',
    manufacturer: 'Cisco',
    model: 'Catalyst 9130AX',
    description: 'Enterprise ultra-high-density Wi-Fi 6 access point with 8x8 radio architecture.',
    defaultMountingHeight: toMetres(3.0, 'm'),
    physicalDimensions: {
      widthMetres: 0.23,
      heightMetres: 0.23,
      depthMetres: 0.048,
    },
    power: {
      type: 'poe_802_3bt',
      wattage: 30.0,
    },
    ports: [
      { id: 'eth0', name: '5 GbE mGig', type: 'rj45', speedMbps: 5000 },
    ],
    spec: {
      type: 'wifi_ap',
      frequencyBands: ['2.4ghz', '5ghz'],
      wifiStandard: 'wifi6',
      mimo: '8x8:8 (5GHz) + 4x4 (2.4GHz)',
      txPowerDbm: 23,
      antennaGainDbi: 6.0,
      coverageRadiusMetres: 30.0,
      outdoorRated: false,
    },
  },
  {
    id: 'ubnt-udm-pro',
    category: 'network_router',
    manufacturer: 'Ubiquiti',
    model: 'UniFi Dream Machine Pro',
    description: 'All-in-one 10G enterprise gateway router with 8-port switch and SFP+ WAN/LAN.',
    defaultMountingHeight: toMetres(1.2, 'm'),
    physicalDimensions: {
      widthMetres: 0.442,
      heightMetres: 0.044, // 1U
      depthMetres: 0.286,
    },
    power: {
      type: 'ac_mains',
      wattage: 33.0,
    },
    ports: [
      { id: 'wan1', name: 'WAN 1 GbE', type: 'rj45', speedMbps: 1000 },
      { id: 'wan2', name: 'WAN 10G SFP+', type: 'sfp_plus', speedMbps: 10000 },
      { id: 'lan_sfp', name: 'LAN 10G SFP+', type: 'sfp_plus', speedMbps: 10000 },
      { id: 'lan1', name: 'LAN 1', type: 'rj45', speedMbps: 1000 },
      { id: 'lan2', name: 'LAN 2', type: 'rj45', speedMbps: 1000 },
    ],
    spec: {
      type: 'network_router',
      throughputGbps: 3.5,
      wanPorts: 2,
      lanPorts: 9,
      hasIntegratedWifi: false,
      rackMountable: true,
    },
  },
  {
    id: 'mikrotik-rb4011',
    category: 'network_router',
    manufacturer: 'MikroTik',
    model: 'RB4011iGS+5HacQ2HnD-IN',
    description: 'Powerful 10x Gigabit router with 10Gbps SFP+ and integrated dual-band wireless.',
    defaultMountingHeight: toMetres(1.0, 'm'),
    physicalDimensions: {
      widthMetres: 0.228,
      heightMetres: 0.12,
      depthMetres: 0.03,
    },
    power: {
      type: 'dc_barrel',
      wattage: 23.0,
    },
    ports: [
      { id: 'sfp0', name: '10G SFP+', type: 'sfp_plus', speedMbps: 10000 },
      { id: 'eth1', name: 'PoE-In Eth1', type: 'rj45', speedMbps: 1000 },
      { id: 'eth2', name: 'Eth2', type: 'rj45', speedMbps: 1000 },
    ],
    spec: {
      type: 'network_router',
      throughputGbps: 10.0,
      wanPorts: 1,
      lanPorts: 10,
      hasIntegratedWifi: true,
      rackMountable: true,
    },
  },

  // --- CCTV CAMERAS ---
  {
    id: 'axis-p3268-lv',
    category: 'cctv_camera',
    manufacturer: 'Axis',
    model: 'P3268-LV Dome',
    description: 'Outdoor 4K fixed dome camera with OptimizedIR and deep learning analytics.',
    defaultMountingHeight: toMetres(3.5, 'm'),
    physicalDimensions: {
      widthMetres: 0.149,
      heightMetres: 0.149,
      depthMetres: 0.104,
    },
    power: {
      type: 'poe_802_3af',
      wattage: 8.5,
    },
    ports: [
      { id: 'eth0', name: 'PoE RJ45', type: 'rj45', speedMbps: 100 },
    ],
    spec: {
      type: 'cctv_camera',
      formFactor: 'dome',
      resolutionMp: 8.0, // 4K UHD
      lensType: 'fixed',
      fovHorizontalDeg: 100.0,
      fovVerticalDeg: 53.0,
      rangeMetres: 25.0,
      outdoorRated: true,
    },
  },
  {
    id: 'hanwha-xno-8080r',
    category: 'cctv_camera',
    manufacturer: 'Hanwha Vision',
    model: 'XNO-8080R Bullet',
    description: '4K outdoor bullet camera with motorized varifocal lens and 50m IR distance.',
    defaultMountingHeight: toMetres(4.0, 'm'),
    physicalDimensions: {
      widthMetres: 0.091,
      heightMetres: 0.091,
      depthMetres: 0.368,
    },
    power: {
      type: 'poe_802_3at',
      wattage: 19.0,
    },
    ports: [
      { id: 'eth0', name: 'PoE RJ45', type: 'rj45', speedMbps: 100 },
    ],
    spec: {
      type: 'cctv_camera',
      formFactor: 'bullet',
      resolutionMp: 8.0,
      lensType: 'varifocal',
      fovHorizontalDeg: 65.0, // Mid-zoom nominal
      fovVerticalDeg: 36.0,
      rangeMetres: 45.0,
      opticalZoomFactor: 3.2,
      outdoorRated: true,
    },
  },
  {
    id: 'axis-q6075-e',
    category: 'cctv_camera',
    manufacturer: 'Axis',
    model: 'Q6075-E PTZ',
    description: 'High-speed 1080p outdoor PTZ camera with 40x optical zoom and 360° pan.',
    defaultMountingHeight: toMetres(6.0, 'm'),
    physicalDimensions: {
      widthMetres: 0.232,
      heightMetres: 0.232,
      depthMetres: 0.269,
    },
    power: {
      type: 'poe_802_3bt',
      wattage: 51.0,
    },
    ports: [
      { id: 'eth0', name: 'High PoE RJ45', type: 'rj45', speedMbps: 100 },
    ],
    spec: {
      type: 'cctv_camera',
      formFactor: 'ptz',
      resolutionMp: 2.1,
      lensType: 'ptz',
      fovHorizontalDeg: 65.0,
      fovVerticalDeg: 38.0,
      rangeMetres: 120.0,
      opticalZoomFactor: 40.0,
      outdoorRated: true,
    },
  },
  {
    id: 'hik-ds2cd2143',
    category: 'cctv_camera',
    manufacturer: 'Hikvision',
    model: 'DS-2CD2143G2-I',
    description: '4MP vandal-resistant compact dome camera with 103° wide-angle view.',
    defaultMountingHeight: toMetres(2.8, 'm'),
    physicalDimensions: {
      widthMetres: 0.111,
      heightMetres: 0.111,
      depthMetres: 0.082,
    },
    power: {
      type: 'poe_802_3af',
      wattage: 6.5,
    },
    ports: [
      { id: 'eth0', name: 'PoE RJ45', type: 'rj45', speedMbps: 100 },
    ],
    spec: {
      type: 'cctv_camera',
      formFactor: 'dome',
      resolutionMp: 4.0,
      lensType: 'fixed',
      fovHorizontalDeg: 103.0,
      fovVerticalDeg: 55.0,
      rangeMetres: 18.0,
      outdoorRated: true,
    },
  },

  // --- NETWORK SWITCHES ---
  {
    id: 'cisco-c9300-48p',
    category: 'network_switch',
    manufacturer: 'Cisco',
    model: 'Catalyst 9300-48P',
    description: 'Enterprise 48-Port Gigabit PoE+ switch with 740W power budget and modular uplinks.',
    defaultMountingHeight: toMetres(1.0, 'm'),
    physicalDimensions: {
      widthMetres: 0.445,
      heightMetres: 0.044,
      depthMetres: 0.445,
    },
    power: {
      type: 'ac_mains',
      wattage: 80.0,
    },
    spec: {
      type: 'network_switch',
      totalPorts: 48,
      poePorts: 48,
      poeBudgetWatts: 740,
      uplinkType: 'sfp_plus',
      rackUnits: 1,
    },
  },
  {
    id: 'ubnt-promax-24-poe',
    category: 'network_switch',
    manufacturer: 'Ubiquiti',
    model: 'Pro Max 24 PoE',
    description: '24-port switch with 8x 2.5G PoE++, 16x 1G PoE+, and 2x 10G SFP+ uplinks.',
    defaultMountingHeight: toMetres(1.0, 'm'),
    physicalDimensions: {
      widthMetres: 0.442,
      heightMetres: 0.044,
      depthMetres: 0.325,
    },
    power: {
      type: 'ac_mains',
      wattage: 50.0,
    },
    spec: {
      type: 'network_switch',
      totalPorts: 24,
      poePorts: 24,
      poeBudgetWatts: 400,
      uplinkType: 'sfp_plus',
      rackUnits: 1,
    },
  },

  // --- EQUIPMENT RACKS & ENCLOSURES ---
  {
    id: 'apc-netshelter-42u',
    category: 'network_rack',
    manufacturer: 'APC',
    model: 'NetShelter SX 42U',
    description: 'Standard 42U free-standing server and network enclosure (600mm x 1070mm).',
    defaultMountingHeight: toMetres(0, 'm'),
    physicalDimensions: {
      widthMetres: 0.60,
      heightMetres: 1.99,
      depthMetres: 1.07,
    },
    spec: {
      type: 'network_rack',
      rackUnits: 42,
      widthMetres: 0.60,
      depthMetres: 1.07,
      wallMounted: false,
    },
  },
  {
    id: 'tripplite-12u-wall',
    category: 'network_rack',
    manufacturer: 'Tripp Lite',
    model: 'SRW12US 12U Wall-Mount',
    description: '12U hinged wall-mount network rack cabinet for edge switches and patch panels.',
    defaultMountingHeight: toMetres(1.2, 'm'),
    physicalDimensions: {
      widthMetres: 0.60,
      heightMetres: 0.64,
      depthMetres: 0.55,
    },
    spec: {
      type: 'network_rack',
      rackUnits: 12,
      widthMetres: 0.60,
      depthMetres: 0.55,
      wallMounted: true,
    },
  },

  // --- NETWORK OUTLETS ---
  {
    id: 'outlet-dual-cat6a',
    category: 'network_outlet',
    manufacturer: 'Generic',
    model: 'Dual RJ45 Cat6A',
    description: 'Standard dual-gang RJ45 10Gbps shielded network wall outlet.',
    defaultMountingHeight: toMetres(0.35, 'm'),
    physicalDimensions: {
      widthMetres: 0.086,
      heightMetres: 0.086,
      depthMetres: 0.035,
    },
    spec: {
      type: 'network_outlet',
      gangCount: 2,
      portTypes: ['rj45', 'rj45'],
      categoryRating: 'Cat6A',
    },
  },
  {
    id: 'outlet-quad-cat6a',
    category: 'network_outlet',
    manufacturer: 'Generic',
    model: 'Quad RJ45 Cat6A',
    description: 'Quad-port RJ45 faceplate for workstations and high-density drops.',
    defaultMountingHeight: toMetres(0.35, 'm'),
    physicalDimensions: {
      widthMetres: 0.146,
      heightMetres: 0.086,
      depthMetres: 0.035,
    },
    spec: {
      type: 'network_outlet',
      gangCount: 4,
      portTypes: ['rj45', 'rj45', 'rj45', 'rj45'],
      categoryRating: 'Cat6A',
    },
  },
];

/** Lookup helper by definition ID (checks custom definitions first if provided) */
export function getComponentDefinition(
  id: string,
  customDefinitions?: readonly ComponentDefinition[]
): ComponentDefinition | undefined {
  if (customDefinitions) {
    const custom = customDefinitions.find((c) => c.id === id);
    if (custom) return custom;
  }
  return COMPONENT_CATALOG.find((c) => c.id === id);
}

/** Get all components combined (custom definitions + standard catalog) */
export function getAllComponentDefinitions(
  customDefinitions?: readonly ComponentDefinition[]
): readonly ComponentDefinition[] {
  return [...(customDefinitions ?? []), ...COMPONENT_CATALOG];
}

/** Filter helpers */
export function getComponentsByCategory(
  category: string,
  customDefinitions?: readonly ComponentDefinition[]
): ComponentDefinition[] {
  const all = getAllComponentDefinitions(customDefinitions);
  return all.filter((c) => c.category === category);
}
