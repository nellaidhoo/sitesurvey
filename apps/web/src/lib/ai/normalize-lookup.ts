import type {
  ComponentCategory,
  ComponentSpecFieldProvenance,
  SpecConfidence,
} from '@siteplan/domain';
import type { AiSpecLookupPayload } from './component-spec-schema';
import type {
  ComponentSpecLookupResult,
  ComponentSpecLookupValues,
} from './types';

interface GroundingChunkLike {
  web?: { uri?: string; title?: string };
}

interface GroundingSupportLike {
  segment?: { startIndex?: number; endIndex?: number; text?: string };
  groundingChunkIndices?: number[];
}

export interface GeminiGroundingLike {
  groundingChunks?: GroundingChunkLike[];
  groundingSupports?: GroundingSupportLike[];
  webSearchQueries?: string[];
}

interface NormalizeArgs {
  payload: AiSpecLookupPayload;
  rawText: string;
  grounding?: GeminiGroundingLike;
  category: ComponentCategory;
  requestedManufacturer: string;
  requestedModel: string;
  modelId: string;
  promptVersion: string;
  lookedUpAt: string;
  cacheHit: boolean;
}

const REQUIRED_FIELDS: Record<ComponentCategory, string[]> = {
  cctv_camera: [
    'formFactor',
    'resolutionMp',
    'lensType',
    'fovHorizontalDeg',
    'fovVerticalDeg',
    'rangeMetres',
  ],
  wifi_ap: [
    'wifiStandard',
    'txPowerDbm',
    'antennaGainDbi',
    'coverageRadiusMetres',
  ],
  network_router: ['throughputGbps', 'wanPorts', 'lanPorts'],
  network_switch: ['totalPorts', 'poePorts', 'poeBudgetWatts', 'uplinkType'],
  network_rack: ['rackUnits', 'widthMetres', 'depthMetres'],
  network_outlet: ['gangCount', 'portTypes', 'categoryRating'],
};

const ALL_FIELDS: Record<ComponentCategory, string[]> = {
  cctv_camera: [
    ...REQUIRED_FIELDS.cctv_camera,
    'opticalZoomFactor',
    'outdoorRated',
  ],
  wifi_ap: [
    ...REQUIRED_FIELDS.wifi_ap,
    'frequencyBands',
    'mimo',
    'outdoorRated',
  ],
  network_router: [...REQUIRED_FIELDS.network_router, 'hasIntegratedWifi', 'rackMountable'],
  network_switch: [...REQUIRED_FIELDS.network_switch],
  network_rack: [...REQUIRED_FIELDS.network_rack, 'wallMounted'],
  network_outlet: [...REQUIRED_FIELDS.network_outlet],
};

const COMMON_FIELDS = [
  'description',
  'manufacturer',
  'model',
  'powerType',
  'powerWattage',
  'physicalWidthMetres',
  'physicalHeightMetres',
  'physicalDepthMetres',
];

export function extractSources(grounding?: GeminiGroundingLike): { title: string; url: string }[] {
  const sources: { title: string; url: string }[] = [];
  const seen = new Set<string>();

  for (const chunk of grounding?.groundingChunks ?? []) {
    const rawUrl = chunk.web?.uri;
    if (!rawUrl) continue;

    let url: string;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      url = parsed.toString();
    } catch {
      continue;
    }

    if (seen.has(url)) continue;
    seen.add(url);
    sources.push({
      title: cleanText(chunk.web?.title ?? parsedHost(url) ?? 'Web source', 200),
      url,
    });
  }

  return sources;
}

function parsedHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

function cleanText(value: string, maxLength: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function sourceIndicesForField(
  rawText: string,
  field: string,
  supports: readonly GroundingSupportLike[],
  sourceCount: number
): number[] | undefined {
  if (sourceCount === 0 || supports.length === 0) return undefined;

  const fieldPos = rawText.indexOf(`"${field}"`);
  if (fieldPos < 0) return undefined;

  const indices = new Set<number>();
  for (const support of supports) {
    const start = support.segment?.startIndex;
    const end = support.segment?.endIndex;
    if (typeof start !== 'number' || typeof end !== 'number') continue;

    // Use the citation covering the field name, or the closest citation within
    // a short window. JSON field order can differ from generated prose order.
    const covers = fieldPos >= start && fieldPos <= end;
    const near = fieldPos >= start - 400 && fieldPos <= end + 400;
    if (!covers && !near) continue;

    for (const chunkIndex of support.groundingChunkIndices ?? []) {
      if (chunkIndex >= 0 && chunkIndex < sourceCount) indices.add(chunkIndex);
    }
  }

  return indices.size > 0 ? [...indices] : undefined;
}

function validNumber(
  value: unknown,
  min: number,
  max: number,
  integer = false
): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  if (value < min || value > max) return undefined;
  if (integer && !Number.isInteger(value)) return undefined;
  return value;
}

function validString(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = cleanText(value, maxLength);
  return cleaned.length > 0 ? cleaned : undefined;
}

function validBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function validEnum<T extends string | number>(value: unknown, allowed: readonly T[]): T | undefined {
  if ((typeof value === 'string' || typeof value === 'number') && allowed.includes(value as T)) {
    return value as T;
  }
  return undefined;
}

function validStringArray<T extends string>(
  value: unknown,
  allowed: readonly T[],
  maxItems: number
): T[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const unique: T[] = [];
  for (const item of value) {
    if (typeof item === 'string' && allowed.includes(item as T) && !unique.includes(item as T)) {
      unique.push(item as T);
    }
  }
  return unique.length > 0 ? unique.slice(0, maxItems) : undefined;
}

export function normalizeLookupResult(args: NormalizeArgs): ComponentSpecLookupResult {
  const {
    payload,
    rawText,
    grounding,
    category,
    requestedManufacturer,
    requestedModel,
    modelId,
    promptVersion,
    lookedUpAt,
    cacheHit,
  } = args;

  const values: ComponentSpecLookupValues = {};
  const fieldMeta: Record<string, ComponentSpecFieldProvenance> = {};
  const warnings = new Set<string>(payload.warnings ?? []);
  const needsManualFields = new Set<string>(payload.needsManualFields ?? []);
  const sources = extractSources(grounding);
  const allFields = [...COMMON_FIELDS, ...ALL_FIELDS[category]];

  const baseConfidence = (field: string): SpecConfidence =>
    sources.length === 0 ? 'low' : payload.fieldMeta?.[field]?.confidence ?? 'medium';

  const record = (field: string, value: unknown, note?: string): boolean => {
    if (value === undefined || value === null) return false;
    values[field as keyof ComponentSpecLookupValues] = value as never;
    fieldMeta[field] = {
      origin: 'ai',
      confidence: baseConfidence(field),
      sourceIndices: sourceIndicesForField(
        rawText,
        field,
        grounding?.groundingSupports ?? [],
        sources.length
      ),
      ...(note ? { note } : {}),
    };
    return true;
  };

  const manual = (field: string, reason: string): void => {
    needsManualFields.add(field);
    fieldMeta[field] = {
      origin: 'manual',
      confidence: 'low',
      note: reason,
    };
  };

  if (sources.length === 0) {
    warnings.add('No grounded web sources were returned. Verify all values manually.');
  }

  const description = validString(payload.description, 400);
  if (description) record('description', description);

  const manufacturer = validString(payload.manufacturer, 120) ?? cleanText(requestedManufacturer, 120);
  const model = validString(payload.model, 160) ?? cleanText(requestedModel, 160);
  if (manufacturer) record('manufacturer', manufacturer);
  if (model) record('model', model);

  const powerType = validEnum(payload.powerType, [
    'poe_802_3af',
    'poe_802_3at',
    'poe_802_3bt',
    'passive_poe_24v',
    'passive_poe_48v',
    'ac_mains',
    'dc_barrel',
    'solar_battery',
  ] as const);
  if (powerType) record('powerType', powerType);

  const powerWattage = validNumber(payload.powerWattage, 0, 2000);
  if (powerWattage !== undefined) record('powerWattage', powerWattage);

  const width = validNumber(payload.physicalWidthMetres, 0.001, 10);
  const height = validNumber(payload.physicalHeightMetres, 0.001, 10);
  const depth = validNumber(payload.physicalDepthMetres, 0.001, 10);
  if (width !== undefined) record('physicalWidthMetres', width);
  if (height !== undefined) record('physicalHeightMetres', height);
  if (depth !== undefined) record('physicalDepthMetres', depth);

  if (category === 'cctv_camera') {
    const formFactor = validEnum(payload.formFactor, [
      'dome',
      'bullet',
      'turret',
      'ptz',
      'fisheye',
    ] as const);
    if (formFactor) record('formFactor', formFactor);

    const resolutionMp = validNumber(payload.resolutionMp, 0.1, 100);
    if (resolutionMp !== undefined) record('resolutionMp', resolutionMp);

    const lensType = validEnum(payload.lensType, ['fixed', 'varifocal', 'ptz'] as const);
    if (lensType) record('lensType', lensType);

    const fovH = validNumber(payload.fovHorizontalDeg, 1, 360);
    if (fovH !== undefined) record('fovHorizontalDeg', fovH);

    const fovV = validNumber(payload.fovVerticalDeg, 1, 180);
    if (fovV !== undefined) record('fovVerticalDeg', fovV);

    const range = validNumber(payload.rangeMetres, 0, 2000);
    if (range !== undefined) {
      record(
        'rangeMetres',
        range,
        range > 100 ? 'Long range may be an IR/marketing maximum; verify against datasheet.' : undefined
      );
    }

    const zoom = validNumber(payload.opticalZoomFactor, 1, 200);
    if (zoom !== undefined) record('opticalZoomFactor', zoom);

    const outdoor = validBoolean(payload.outdoorRated);
    if (outdoor !== undefined) record('outdoorRated', outdoor);
  } else if (category === 'wifi_ap') {
    const bands = validStringArray(payload.frequencyBands, ['2.4ghz', '5ghz', '6ghz'] as const, 3);
    if (bands) record('frequencyBands', bands);

    const wifiStandard = validEnum(payload.wifiStandard, [
      'wifi4',
      'wifi5',
      'wifi6',
      'wifi6e',
      'wifi7',
    ] as const);
    if (wifiStandard) record('wifiStandard', wifiStandard);

    const mimo = validString(payload.mimo, 120);
    if (mimo) record('mimo', mimo);

    const txPower = validNumber(payload.txPowerDbm, 0, 40);
    if (txPower !== undefined) record('txPowerDbm', txPower);

    const gain = validNumber(payload.antennaGainDbi, 0, 30);
    if (gain !== undefined) record('antennaGainDbi', gain);

    const radius = validNumber(payload.coverageRadiusMetres, 0, 1000);
    if (radius !== undefined) {
      record(
        'coverageRadiusMetres',
        radius,
        'Planning radius is an estimate, not a measured coverage guarantee.'
      );
    }

    const outdoor = validBoolean(payload.outdoorRated);
    if (outdoor !== undefined) record('outdoorRated', outdoor);
  } else if (category === 'network_router') {
    const throughput = validNumber(payload.throughputGbps, 0, 500);
    if (throughput !== undefined) record('throughputGbps', throughput);

    const wan = validNumber(payload.wanPorts, 0, 32, true);
    if (wan !== undefined) record('wanPorts', wan);

    const lan = validNumber(payload.lanPorts, 0, 128, true);
    if (lan !== undefined) record('lanPorts', lan);

    const integratedWifi = validBoolean(payload.hasIntegratedWifi);
    if (integratedWifi !== undefined) record('hasIntegratedWifi', integratedWifi);

    const rackMountable = validBoolean(payload.rackMountable);
    if (rackMountable !== undefined) record('rackMountable', rackMountable);
  } else if (category === 'network_switch') {
    const totalPorts = validNumber(payload.totalPorts, 1, 256, true);
    if (totalPorts !== undefined) record('totalPorts', totalPorts);

    const poePorts = validNumber(payload.poePorts, 0, 256, true);
    if (
      poePorts !== undefined &&
      (totalPorts === undefined || poePorts <= totalPorts)
    ) {
      record('poePorts', poePorts);
    }

    const poeBudget = validNumber(payload.poeBudgetWatts, 0, 5000);
    if (poeBudget !== undefined) record('poeBudgetWatts', poeBudget);

    const uplink = validEnum(payload.uplinkType, ['sfp', 'sfp_plus', 'sfp28', 'rj45'] as const);
    if (uplink) record('uplinkType', uplink);
  } else if (category === 'network_rack') {
    const rackUnits = validNumber(payload.rackUnits, 1, 100, true);
    if (rackUnits !== undefined) record('rackUnits', rackUnits);

    const rackWidth = validNumber(payload.widthMetres, 0.1, 3);
    if (rackWidth !== undefined) record('widthMetres', rackWidth);

    const rackDepth = validNumber(payload.depthMetres, 0.1, 3);
    if (rackDepth !== undefined) record('depthMetres', rackDepth);

    const wallMounted = validBoolean(payload.wallMounted);
    if (wallMounted !== undefined) record('wallMounted', wallMounted);
  } else if (category === 'network_outlet') {
    const gangCount = validEnum(payload.gangCount, [1, 2, 4] as const);
    if (gangCount !== undefined) record('gangCount', gangCount);

    const portTypes = validStringArray(
      payload.portTypes,
      ['rj45', 'sfp', 'sfp_plus', 'fiber', 'coax', 'terminal'] as const,
      16
    );
    if (portTypes) record('portTypes', portTypes);

    const categoryRating = validEnum(payload.categoryRating, [
      'Cat5e',
      'Cat6',
      'Cat6A',
      'Fiber',
    ] as const);
    if (categoryRating) record('categoryRating', categoryRating);
  }

  for (const field of allFields) {
    if (fieldMeta[field]) continue;
    if (needsManualFields.has(field)) {
      manual(field, 'AI identified conflicting or insufficient source evidence.');
    } else if (REQUIRED_FIELDS[category].includes(field)) {
      manual(field, 'No reliable value was extracted. Enter this manually.');
    }
  }

  // Identity/description fields alone do not mean the lookup found useful specs.
  const hasSpecValues = Object.keys(values).some(
    (field) => field !== 'description' && field !== 'manufacturer' && field !== 'model'
  );
  let status: ComponentSpecLookupResult['status'] = 'not_found';
  if (!hasSpecValues && payload.status === 'not_found') {
    status = 'not_found';
  } else if (hasSpecValues && needsManualFields.size === 0) {
    status = 'found';
  } else if (hasSpecValues || needsManualFields.size > 0) {
    status = 'partial';
  }

  const lookupQuery = `${manufacturer} ${model}`.trim();

  return {
    category,
    manufacturer,
    model,
    status,
    values,
    fieldMeta,
    sources,
    warnings: [...warnings].filter(Boolean).slice(0, 20),
    needsManualFields: [...needsManualFields],
    modelId,
    lookedUpAt,
    promptVersion,
    cacheHit,
    specProvenance: {
      provider: 'gemini',
      model: modelId,
      lookupQuery,
      lookedUpAt,
      promptVersion,
      cacheHit,
      sources,
      fields: fieldMeta,
      warnings: [...warnings].filter(Boolean).slice(0, 20),
      needsManualFields: [...needsManualFields],
    },
  };
}
