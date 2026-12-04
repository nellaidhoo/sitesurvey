import type { ComponentCategory } from '@siteplan/domain';
import { buildLookupCacheKey, clearCachedLookup, getCachedLookup, setCachedLookup } from './cache';
import { PROMPT_VERSION } from './component-spec-schema';
import { normalizeGeminiModelId } from './models';
import type { AiSettings } from './settings';
import type { ComponentSpecLookupResult } from './types';

export interface LookupComponentSpecsInput {
  manufacturer: string;
  model: string;
  category: ComponentCategory;
  settings: AiSettings;
  sessionId: string;
  refresh?: boolean;
}

export async function lookupComponentSpecs(
  input: LookupComponentSpecsInput
): Promise<ComponentSpecLookupResult> {
  const apiKey = input.settings.apiKey.trim();
  if (!apiKey) {
    throw new Error('Add a Gemini API key in AI Settings first.');
  }

  const modelId = normalizeGeminiModelId(input.settings.modelId);
  const key = buildLookupCacheKey({
    manufacturer: input.manufacturer,
    model: input.model,
    category: input.category,
    modelId,
    promptVersion: PROMPT_VERSION,
  });

  if (!input.refresh) {
    const cached = getCachedLookup(key);
    if (cached) return cached;
  } else {
    clearCachedLookup(key);
  }

  const response = await fetch('/api/ai/component-specs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': apiKey,
      'x-gemini-model': modelId,
    },
    body: JSON.stringify({
      manufacturer: input.manufacturer,
      model: input.model,
      category: input.category,
      sessionId: input.sessionId,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'AI lookup failed.');
  }

  const result = data as ComponentSpecLookupResult;
  setCachedLookup(key, result);
  return result;
}

export async function testGeminiKey(settings: AiSettings): Promise<void> {
  const apiKey = settings.apiKey.trim();
  if (!apiKey) throw new Error('Add a Gemini API key first.');

  const response = await fetch('/api/ai/test-key', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': apiKey,
      'x-gemini-model': normalizeGeminiModelId(settings.modelId),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Key verification failed.');
  }
}
