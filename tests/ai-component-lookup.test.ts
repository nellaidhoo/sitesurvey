import { describe, it, expect } from 'vitest';
import {
  type ComponentDefinition,
  type Project,
  asId,
  createId,
  toMetres,
} from '@siteplan/domain';
import { serializeProject, deserializeProject } from '@siteplan/persistence';
import {
  parseAiSpecJson,
  PROMPT_VERSION,
} from '../apps/web/src/lib/ai/component-spec-schema';
import {
  extractSources,
  normalizeLookupResult,
} from '../apps/web/src/lib/ai/normalize-lookup';
import { buildLookupCacheKey } from '../apps/web/src/lib/ai/cache';
import {
  DEFAULT_GEMINI_MODEL,
  isDeprecatedGeminiModel,
  normalizeGeminiModelId,
} from '../apps/web/src/lib/ai/models';
import {
  isGroundingUnavailable,
  sanitizeGeminiDetail,
  toSafeGeminiError,
} from '../apps/web/src/lib/ai/gemini-errors';

const BASE_CAMERA_PAYLOAD = {
  status: 'found' as const,
  manufacturer: 'Axis',
  model: 'P3268-LV',
  formFactor: 'dome' as const,
  resolutionMp: 8,
  lensType: 'varifocal' as const,
  fovHorizontalDeg: 100.5,
  fovVerticalDeg: 53,
  rangeMetres: 40,
  powerType: 'poe_802_3at' as const,
  powerWattage: 12.9,
  fieldMeta: {
    fovHorizontalDeg: { confidence: 'high' as const },
    rangeMetres: { confidence: 'medium' as const },
  },
};

function normalize(
  payload: Record<string, unknown>,
  grounding?: Parameters<typeof normalizeLookupResult>[0]['grounding']
) {
  const parsed = parseAiSpecJson(JSON.stringify(payload));
  const rawText = JSON.stringify(parsed);
  return {
    rawText,
    result: normalizeLookupResult({
      payload: parsed,
      rawText,
      grounding,
      category: 'cctv_camera',
      requestedManufacturer: 'Axis',
      requestedModel: 'P3268-LV',
      modelId: DEFAULT_GEMINI_MODEL,
      promptVersion: PROMPT_VERSION,
      lookedUpAt: '2026-12-02T00:00:00.000Z',
      cacheHit: false,
    }),
  };
}

describe('AI component specification lookup', () => {
  it('parses Gemini JSON wrapped in a code fence', () => {
    const parsed = parseAiSpecJson(
      '```json\n{"status":"found","model":"P3268-LV","fovHorizontalDeg":100.5}\n```'
    );
    expect(parsed.status).toBe('found');
    expect(parsed.fovHorizontalDeg).toBe(100.5);
  });

  it('rejects malformed or non-object responses', () => {
    expect(() => parseAiSpecJson('no json here')).toThrow();
    expect(() => parseAiSpecJson('{"status":')).toThrow();
  });

  it('maps grounded camera values and provenance', () => {
    const { result } = normalize(BASE_CAMERA_PAYLOAD, {
      groundingChunks: [{ web: { uri: 'https://example.com/p3268', title: 'P3268 datasheet' } }],
      groundingSupports: [
        {
          segment: {
            startIndex: 0,
            endIndex: 10_000,
          },
          groundingChunkIndices: [0],
        },
      ],
    });

    expect(result.status).toBe('found');
    expect(result.values.fovHorizontalDeg).toBe(100.5);
    expect(result.values.rangeMetres).toBe(40);
    expect(result.values.powerWattage).toBe(12.9);
    expect(result.sources).toEqual([
      { title: 'P3268 datasheet', url: 'https://example.com/p3268' },
    ]);
    expect(result.fieldMeta.fovHorizontalDeg?.origin).toBe('ai');
    expect(result.fieldMeta.fovHorizontalDeg?.confidence).toBe('high');
    expect(result.fieldMeta.fovHorizontalDeg?.sourceIndices).toEqual([0]);
    expect(result.specProvenance.provider).toBe('gemini');
    expect(result.specProvenance.sources).toHaveLength(1);
    expect(result.specProvenance.lookedUpAt).toBe('2026-12-02T00:00:00.000Z');
  });

  it('rejects implausible values and requires manual entry', () => {
    const { result } = normalize({
      ...BASE_CAMERA_PAYLOAD,
      fovHorizontalDeg: 720,
      rangeMetres: -10,
      txPowerDbm: 999,
    });

    expect(result.values.fovHorizontalDeg).toBeUndefined();
    expect(result.values.rangeMetres).toBeUndefined();
    expect(result.values.txPowerDbm).toBeUndefined();
    expect(result.needsManualFields).toContain('fovHorizontalDeg');
    expect(result.needsManualFields).toContain('rangeMetres');
    expect(result.status).toBe('partial');
  });

  it('keeps conflicting or unsupported values as manual fields', () => {
    const { result } = normalize({
      ...BASE_CAMERA_PAYLOAD,
      fovHorizontalDeg: null,
      fovVerticalDeg: null,
      needsManualFields: ['fovHorizontalDeg', 'fovVerticalDeg'],
      warnings: ['Horizontal FOV depends on the selected lens.'],
    });

    expect(result.values.fovHorizontalDeg).toBeUndefined();
    expect(result.values.fovVerticalDeg).toBeUndefined();
    expect(result.fieldMeta.fovHorizontalDeg?.origin).toBe('manual');
    expect(result.status).toBe('partial');
    expect(result.warnings).toContain('Horizontal FOV depends on the selected lens.');
  });

  it('reports not_found when no specification values are available', () => {
    const { result } = normalize({
      status: 'not_found',
      manufacturer: 'Unknown',
      model: 'XYZ-000',
      needsManualFields: [],
      warnings: [],
    });

    expect(result.status).toBe('not_found');
    expect(result.values.fovHorizontalDeg).toBeUndefined();
  });

  it('only accepts HTTP(S) grounding sources and removes duplicates', () => {
    const sources = extractSources({
      groundingChunks: [
        { web: { uri: 'https://example.com/spec', title: 'Spec' } },
        { web: { uri: 'javascript:alert(1)', title: 'Rejected' } },
        { web: { uri: 'https://example.com/spec', title: 'Duplicate' } },
        { web: {} },
      ],
    });

    expect(sources).toEqual([{ title: 'Spec', url: 'https://example.com/spec' }]);
  });

  it('normalizes cache keys case and whitespace-insensitively', () => {
    const a = buildLookupCacheKey({
      manufacturer: ' Axis ',
      model: 'P3268  LV',
      category: 'cctv_camera',
      modelId: DEFAULT_GEMINI_MODEL,
      promptVersion: PROMPT_VERSION,
    });
    const b = buildLookupCacheKey({
      manufacturer: 'axis',
      model: 'p3268 lv',
      category: 'cctv_camera',
      modelId: DEFAULT_GEMINI_MODEL,
      promptVersion: PROMPT_VERSION,
    });

    expect(a).toBe(b);
  });
});

describe('Gemini model migration and error handling', () => {
  it('migrates retired 2.5 model IDs to current defaults', () => {
    expect(normalizeGeminiModelId('gemini-2.5-flash')).toBe('gemini-3.5-flash-lite');
    expect(normalizeGeminiModelId('  GEMINI-2.5-FLASH  ')).toBe('gemini-3.5-flash-lite');
    expect(normalizeGeminiModelId('gemini-2.5-pro')).toBe('gemini-3.8-flash');
    expect(isDeprecatedGeminiModel('gemini-2.5-flash')).toBe(true);
  });

  it('keeps current and custom model IDs unchanged', () => {
    expect(normalizeGeminiModelId('gemini-3.8-flash')).toBe('gemini-3.8-flash');
    expect(normalizeGeminiModelId('my-tuned-model')).toBe('my-tuned-model');
    expect(isDeprecatedGeminiModel('gemini-3.8-flash')).toBe(false);
  });

  it('falls back to the default when no model is configured', () => {
    expect(normalizeGeminiModelId('')).toBe(DEFAULT_GEMINI_MODEL);
    expect(normalizeGeminiModelId(undefined)).toBe(DEFAULT_GEMINI_MODEL);
  });

  it('detects free-tier grounding failures', () => {
    expect(
      isGroundingUnavailable({
        status: 429,
        message: 'RESOURCE_EXHAUSTED: Google Search grounding is not available on the free tier.',
      })
    ).toBe(true);
    expect(
      isGroundingUnavailable({ status: 400, message: 'google_search tool is not supported' })
    ).toBe(true);
    expect(isGroundingUnavailable({ status: 404, message: 'model not found' })).toBe(false);
  });

  it('maps an invalid key to an actionable authentication error', () => {
    const safe = toSafeGeminiError({
      status: 400,
      message: 'API key not valid. Please pass a valid API key.',
    });
    expect(safe.status).toBe(401);
    expect(safe.message).toContain('Gemini rejected the API key');
  });

  it('explains retired model errors and includes the current default', () => {
    const safe = toSafeGeminiError({
      status: 404,
      message: 'models/gemini-2.5-flash is not found for API version v1beta',
    });
    expect(safe.status).toBe(400);
    expect(safe.message).toContain(DEFAULT_GEMINI_MODEL);
  });

  it('redacts API keys from upstream error details', () => {
    const key = 'AIzaSyExampleKey1234567890abcdefghijkl';
    const detail = sanitizeGeminiDetail(`Request failed for key ${key}`, key);
    expect(detail).not.toContain(key);
    expect(detail).toContain('[redacted]');
  });

  it('reports timeouts separately from upstream outages', () => {
    const safe = toSafeGeminiError({ name: 'TimeoutError', message: 'The operation was aborted' });
    expect(safe.status).toBe(504);
    expect(safe.message).toContain('took too long');
  });

  it('extracts the nested message from JSON API errors', () => {
    const detail = sanitizeGeminiDetail(
      JSON.stringify({
        error: {
          code: 400,
          message: 'API key not valid. Please pass a valid API key.',
          status: 'INVALID_ARGUMENT',
        },
      })
    );
    expect(detail).toBe('API key not valid. Please pass a valid API key.');
  });
});

describe('AI provenance persistence', () => {
  function projectWithDefinition(def: ComponentDefinition): Project {
    return {
      schemaVersion: 1,
      id: asId(createId('prj')),
      metadata: {
        name: 'AI Provenance Test',
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
        defaultUnit: 'm',
      },
      sites: [],
      customComponentDefinitions: [def],
    };
  }

  const definition: ComponentDefinition = {
    id: 'custom_ai_camera',
    category: 'cctv_camera',
    manufacturer: 'Axis',
    model: 'P3268-LV',
    description: 'AI-assisted import',
    defaultMountingHeight: toMetres(2.7, 'm'),
    isCustom: true,
    spec: {
      type: 'cctv_camera',
      formFactor: 'dome',
      resolutionMp: 8,
      lensType: 'varifocal',
      fovHorizontalDeg: 100.5,
      fovVerticalDeg: 53,
      rangeMetres: 40,
    },
    specProvenance: {
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      lookupQuery: 'Axis P3268-LV',
      lookedUpAt: '2026-12-02T00:00:00.000Z',
      promptVersion: PROMPT_VERSION,
      sources: [{ title: 'Spec', url: 'https://example.com/spec' }],
      fields: {
        fovHorizontalDeg: { origin: 'ai', confidence: 'high', sourceIndices: [0] },
      },
      warnings: [],
      needsManualFields: [],
    },
  };

  it('round-trips specProvenance through project save/open', () => {
    const loaded = deserializeProject(serializeProject(projectWithDefinition(definition)));
    const restored = loaded.customComponentDefinitions?.[0];

    expect(restored?.specProvenance?.sources[0]?.url).toBe('https://example.com/spec');
    expect(restored?.specProvenance?.fields.fovHorizontalDeg?.origin).toBe('ai');
    expect(restored?.spec.formFactor).toBe('dome');
  });

  it('loads older definitions that have no specProvenance', () => {
    const { specProvenance: _omitted, ...legacy } = definition;
    const loaded = deserializeProject(serializeProject(projectWithDefinition(legacy)));

    expect(loaded.customComponentDefinitions?.[0]?.specProvenance).toBeUndefined();
    expect(loaded.customComponentDefinitions?.[0]?.model).toBe('P3268-LV');
  });
});
