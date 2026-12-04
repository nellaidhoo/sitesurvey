import { z } from 'zod';

export const PROMPT_VERSION = '1.0.0';

const confidenceSchema = z.enum(['high', 'medium', 'low']);
const optionalString = z.string().max(500).nullable().optional();
const optionalNumber = z.number().finite().nullable().optional();
const optionalBoolean = z.boolean().nullable().optional();

const fieldMetaSchema = z
  .object({
    confidence: confidenceSchema.optional(),
    note: z.string().max(300).optional(),
  })
  .passthrough();

export const aiSpecLookupSchema = z
  .object({
    status: z.enum(['found', 'partial', 'not_found']),
    description: optionalString,
    manufacturer: optionalString,
    model: optionalString,

    powerType: z
      .enum([
        'poe_802_3af',
        'poe_802_3at',
        'poe_802_3bt',
        'passive_poe_24v',
        'passive_poe_48v',
        'ac_mains',
        'dc_barrel',
        'solar_battery',
      ])
      .nullable()
      .optional(),
    powerWattage: optionalNumber,

    physicalWidthMetres: optionalNumber,
    physicalHeightMetres: optionalNumber,
    physicalDepthMetres: optionalNumber,

    formFactor: z
      .enum(['dome', 'bullet', 'turret', 'ptz', 'fisheye'])
      .nullable()
      .optional(),
    resolutionMp: optionalNumber,
    lensType: z.enum(['fixed', 'varifocal', 'ptz']).nullable().optional(),
    fovHorizontalDeg: optionalNumber,
    fovVerticalDeg: optionalNumber,
    rangeMetres: optionalNumber,
    opticalZoomFactor: optionalNumber,
    outdoorRated: optionalBoolean,

    frequencyBands: z
      .array(z.enum(['2.4ghz', '5ghz', '6ghz']))
      .max(3)
      .nullable()
      .optional(),
    wifiStandard: z
      .enum(['wifi4', 'wifi5', 'wifi6', 'wifi6e', 'wifi7'])
      .nullable()
      .optional(),
    mimo: optionalString,
    txPowerDbm: optionalNumber,
    antennaGainDbi: optionalNumber,
    coverageRadiusMetres: optionalNumber,

    rackUnits: optionalNumber,
    widthMetres: optionalNumber,
    depthMetres: optionalNumber,
    wallMounted: optionalBoolean,

    totalPorts: optionalNumber,
    poePorts: optionalNumber,
    poeBudgetWatts: optionalNumber,
    uplinkType: z.enum(['sfp', 'sfp_plus', 'sfp28', 'rj45']).nullable().optional(),

    throughputGbps: optionalNumber,
    wanPorts: optionalNumber,
    lanPorts: optionalNumber,
    hasIntegratedWifi: optionalBoolean,
    rackMountable: optionalBoolean,

    gangCount: z.union([z.literal(1), z.literal(2), z.literal(4)]).nullable().optional(),
    portTypes: z
      .array(z.enum(['rj45', 'sfp', 'sfp_plus', 'fiber', 'coax', 'terminal']))
      .max(16)
      .nullable()
      .optional(),
    categoryRating: z.enum(['Cat5e', 'Cat6', 'Cat6A', 'Fiber']).nullable().optional(),

    fieldMeta: z.record(z.string(), fieldMetaSchema).optional(),
    warnings: z.array(z.string().max(300)).max(20).optional(),
    needsManualFields: z.array(z.string().max(80)).max(40).optional(),
  })
  .passthrough();

export type AiSpecLookupPayload = z.infer<typeof aiSpecLookupSchema>;

export function parseAiSpecJson(text: string): AiSpecLookupPayload {
  const cleaned = stripCodeFence(text);
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('Gemini did not return a JSON object');
  }

  const jsonText = cleaned.slice(start, end + 1);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Gemini returned malformed JSON');
  }

  return aiSpecLookupSchema.parse(parsed);
}

function stripCodeFence(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/, '')
    .trim();
}
