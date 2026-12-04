import { type ComponentId, type FloorId } from './ids.js';
import { type Metre } from './units.js';
import { type Vec2 } from './primitives.js';

export type ComponentCategory =
  | 'wifi_ap'
  | 'cctv_camera'
  | 'network_router'
  | 'network_switch'
  | 'network_rack'
  | 'network_outlet';

export type PortType = 'rj45' | 'sfp' | 'sfp_plus' | 'fiber' | 'coax' | 'terminal';

export interface ComponentPort {
  readonly id: string;
  readonly name: string;
  readonly type: PortType;
  readonly speedMbps?: number;
  readonly poeOut?: boolean;
}

export type PowerType =
  | 'poe_802_3af' // 15.4W
  | 'poe_802_3at' // 30W (PoE+)
  | 'poe_802_3bt' // 60W-90W (PoE++)
  | 'passive_poe_24v'
  | 'passive_poe_48v'
  | 'ac_mains'
  | 'dc_barrel'
  | 'solar_battery';

export interface ComponentPower {
  readonly type: PowerType;
  readonly wattage: number;
}

export interface WifiApSpec {
  readonly type: 'wifi_ap';
  readonly frequencyBands: readonly ('2.4ghz' | '5ghz' | '6ghz')[];
  readonly wifiStandard: 'wifi4' | 'wifi5' | 'wifi6' | 'wifi6e' | 'wifi7';
  readonly mimo: string; // e.g. '4x4:4'
  readonly txPowerDbm: number;
  readonly antennaGainDbi: number;
  readonly coverageRadiusMetres: number; // typical planning radius
  readonly outdoorRated?: boolean;
}

export interface CctvCameraSpec {
  readonly type: 'cctv_camera';
  readonly formFactor: 'dome' | 'bullet' | 'turret' | 'ptz' | 'fisheye';
  readonly resolutionMp: number; // Megapixels (e.g. 4, 8)
  readonly lensType: 'fixed' | 'varifocal' | 'ptz';
  readonly fovHorizontalDeg: number; // Horizontal field of view in degrees
  readonly fovVerticalDeg: number;   // Vertical field of view in degrees
  readonly rangeMetres: number;      // Effective IR / observation range in metres
  readonly opticalZoomFactor?: number;
  readonly outdoorRated?: boolean;
}

export interface NetworkRouterSpec {
  readonly type: 'network_router';
  readonly throughputGbps: number;
  readonly wanPorts: number;
  readonly lanPorts: number;
  readonly hasIntegratedWifi?: boolean;
  readonly rackMountable?: boolean;
}

export interface NetworkSwitchSpec {
  readonly type: 'network_switch';
  readonly totalPorts: number;
  readonly poePorts: number;
  readonly poeBudgetWatts: number;
  readonly uplinkType: 'sfp' | 'sfp_plus' | 'sfp28' | 'rj45';
  readonly rackUnits?: number;
}

export interface NetworkRackSpec {
  readonly type: 'network_rack';
  readonly rackUnits: number; // e.g. 42U, 24U, 12U
  readonly widthMetres: number;  // e.g. 0.60 m (19" standard frame)
  readonly depthMetres: number;  // e.g. 1.07 m
  readonly wallMounted?: boolean;
}

export interface NetworkOutletSpec {
  readonly type: 'network_outlet';
  readonly gangCount: number; // 1, 2, 4
  readonly portTypes: readonly PortType[];
  readonly categoryRating: 'Cat5e' | 'Cat6' | 'Cat6A' | 'Fiber';
}

export type ComponentSpec =
  | WifiApSpec
  | CctvCameraSpec
  | NetworkRouterSpec
  | NetworkSwitchSpec
  | NetworkRackSpec
  | NetworkOutletSpec;

export type SpecProvenanceOrigin = 'ai' | 'manual' | 'default';

export type SpecConfidence = 'high' | 'medium' | 'low';

export interface ComponentSpecSource {
  readonly title: string;
  readonly url: string;
}

export interface ComponentSpecFieldProvenance {
  readonly origin: SpecProvenanceOrigin;
  readonly confidence?: SpecConfidence;
  readonly sourceIndices?: readonly number[];
  readonly note?: string;
}

export interface ComponentSpecProvenance {
  readonly provider: 'gemini';
  readonly model: string;
  readonly lookupQuery: string;
  readonly lookedUpAt: string;
  readonly promptVersion: string;
  readonly cacheHit?: boolean;
  readonly sources: readonly ComponentSpecSource[];
  readonly fields: Readonly<Record<string, ComponentSpecFieldProvenance>>;
  readonly warnings: readonly string[];
  readonly needsManualFields: readonly string[];
}

export interface ComponentDefinition {
  readonly id: string;
  readonly category: ComponentCategory;
  readonly manufacturer: string;
  readonly model: string;
  readonly description: string;
  readonly defaultMountingHeight: Metre; // in metres above floor
  readonly physicalDimensions?: {
    readonly widthMetres: number;
    readonly heightMetres: number;
    readonly depthMetres: number;
  };
  readonly power?: ComponentPower;
  readonly ports?: readonly ComponentPort[];
  readonly spec: ComponentSpec;
  readonly isCustom?: boolean;
  readonly specProvenance?: ComponentSpecProvenance;
}

export interface ComponentInstance {
  readonly id: ComponentId;
  readonly definitionId: string;
  readonly floorId: FloorId;
  readonly position: Vec2; // world coordinates in metres
  readonly elevation: Metre; // mounting height in metres above floor
  readonly rotation: number; // orientation in radians (0 = facing East, PI/2 = facing North)
  readonly label: string;
  readonly status: 'planned' | 'surveyed' | 'installed';
  readonly customProps?: Record<string, any>;
  readonly customSpec?: Record<string, any>; // Instance-specific overrides (FOV, range, coverage radius, wattage, etc.)
}
