import type {
  ComponentCategory,
  ComponentSpecFieldProvenance,
  ComponentSpecProvenance,
  PowerType,
} from '@siteplan/domain';

/**
 * Flat, UI-friendly field names. These intentionally match the form state in
 * CreateCustomComponentModal so lookup results can be reviewed before apply.
 */
export interface ComponentSpecLookupValues {
  description?: string;
  manufacturer?: string;
  model?: string;

  powerType?: PowerType;
  powerWattage?: number;

  physicalWidthMetres?: number;
  physicalHeightMetres?: number;
  physicalDepthMetres?: number;

  formFactor?: 'dome' | 'bullet' | 'turret' | 'ptz' | 'fisheye';
  resolutionMp?: number;
  lensType?: 'fixed' | 'varifocal' | 'ptz';
  fovHorizontalDeg?: number;
  fovVerticalDeg?: number;
  rangeMetres?: number;
  opticalZoomFactor?: number;
  outdoorRated?: boolean;

  frequencyBands?: ('2.4ghz' | '5ghz' | '6ghz')[];
  wifiStandard?: 'wifi4' | 'wifi5' | 'wifi6' | 'wifi6e' | 'wifi7';
  mimo?: string;
  txPowerDbm?: number;
  antennaGainDbi?: number;
  coverageRadiusMetres?: number;

  rackUnits?: number;
  widthMetres?: number;
  depthMetres?: number;
  wallMounted?: boolean;

  totalPorts?: number;
  poePorts?: number;
  poeBudgetWatts?: number;
  uplinkType?: 'sfp' | 'sfp_plus' | 'sfp28' | 'rj45';

  throughputGbps?: number;
  wanPorts?: number;
  lanPorts?: number;
  hasIntegratedWifi?: boolean;
  rackMountable?: boolean;

  gangCount?: 1 | 2 | 4;
  portTypes?: ('rj45' | 'sfp' | 'sfp_plus' | 'fiber' | 'coax' | 'terminal')[];
  categoryRating?: 'Cat5e' | 'Cat6' | 'Cat6A' | 'Fiber';
}

export interface ComponentSpecLookupResult {
  readonly category: ComponentCategory;
  readonly manufacturer: string;
  readonly model: string;
  readonly status: 'found' | 'partial' | 'not_found';
  readonly values: ComponentSpecLookupValues;
  readonly fieldMeta: Readonly<Record<string, ComponentSpecFieldProvenance>>;
  readonly sources: readonly { title: string; url: string }[];
  readonly warnings: readonly string[];
  readonly needsManualFields: readonly string[];
  readonly modelId: string;
  readonly lookedUpAt: string;
  readonly promptVersion: string;
  readonly cacheHit: boolean;
  readonly specProvenance: ComponentSpecProvenance;
}
