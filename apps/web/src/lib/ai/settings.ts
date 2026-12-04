import { DEFAULT_GEMINI_MODEL, normalizeGeminiModelId } from './models';

export interface AiSettings {
  apiKey: string;
  modelId: string;
  remember: boolean;
}

const SETTINGS_KEY = 'siteplan.ai-settings.v1';

let memorySettings: AiSettings | null = null;

export function defaultAiSettings(): AiSettings {
  return { apiKey: '', modelId: DEFAULT_GEMINI_MODEL, remember: false };
}

export function loadAiSettings(): AiSettings {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AiSettings>;
        const loaded: AiSettings = {
          apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
          modelId: normalizeGeminiModelId(parsed.modelId),
          remember: parsed.remember === true,
        };
        memorySettings = loaded;
        return loaded;
      }
    } catch {
      // Ignore malformed settings.
    }
  }

  return memorySettings ? { ...memorySettings } : defaultAiSettings();
}

export function saveAiSettings(settings: AiSettings): AiSettings {
  const normalized: AiSettings = {
    apiKey: settings.apiKey.trim(),
    modelId: normalizeGeminiModelId(settings.modelId),
    remember: settings.remember,
  };

  memorySettings = { ...normalized };

  if (typeof window !== 'undefined') {
    try {
      if (normalized.remember && normalized.apiKey) {
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(normalized));
      } else {
        window.localStorage.removeItem(SETTINGS_KEY);
      }
    } catch {
      // Ignore storage errors; in-memory settings still work for this tab.
    }
  }

  return normalized;
}

export function clearAiSettings(): AiSettings {
  memorySettings = defaultAiSettings();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(SETTINGS_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
  return { ...memorySettings };
}

export function getSessionId(): string {
  if (typeof window === 'undefined') return 'server';
  const existing = window.sessionStorage.getItem('siteplan.ai-session-id');
  if (existing) return existing;

  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `session_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  window.sessionStorage.setItem('siteplan.ai-session-id', id);
  return id;
}
