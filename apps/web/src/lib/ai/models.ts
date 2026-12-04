/**
 * Gemini model configuration.
 *
 * Gemini 2.5 Flash was deprecated on 1 December 2026. New API keys can no
 * longer reach the 2.5 family, so the app must default to a current model.
 * Keep this list in sync with https://ai.google.dev/gemini-api/docs/models
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export interface SuggestedGeminiModel {
  id: string;
  label: string;
  note: string;
}

export const SUGGESTED_GEMINI_MODELS: readonly SuggestedGeminiModel[] = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    note: 'Default. Fast, low cost, well suited to structured extraction.',
  },
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    note: 'Most capable Flash model. Higher cost, best for difficult lookups.',
  },
  {
    id: 'gemini-3.6-flash',
    label: 'Gemini 3.6 Flash',
    note: 'Previous-generation Flash model.',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash-Lite',
    note: 'Older Flash-Lite model.',
  },
];

/**
 * Saved settings from older app versions may still point at retired models.
 * Map those to a current equivalent so returning users are not stuck.
 */
const DEPRECATED_MODEL_REPLACEMENTS: Record<string, string> = {
  'gemini-2.5-flash': 'gemini-3.5-flash-lite',
  'gemini-2.5-pro': 'gemini-3.8-flash',
  'gemini-2.0-flash': 'gemini-3.5-flash-lite',
  'gemini-2.0-flash-lite': 'gemini-3.5-flash-lite',
  'gemini-2.0-flash-exp': 'gemini-3.5-flash-lite',
  'gemini-1.5-flash': 'gemini-3.5-flash-lite',
  'gemini-1.5-flash-8b': 'gemini-3.5-flash-lite',
  'gemini-1.5-pro': 'gemini-3.8-flash',
  'gemini-3.5-flash': 'gemini-3.6-flash',
};

export function normalizeGeminiModelId(modelId?: string | null): string {
  const trimmed = (modelId ?? '').trim();
  if (!trimmed) return DEFAULT_GEMINI_MODEL;
  return DEPRECATED_MODEL_REPLACEMENTS[trimmed.toLowerCase()] ?? trimmed;
}

export function isDeprecatedGeminiModel(modelId: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    DEPRECATED_MODEL_REPLACEMENTS,
    modelId.trim().toLowerCase()
  );
}
