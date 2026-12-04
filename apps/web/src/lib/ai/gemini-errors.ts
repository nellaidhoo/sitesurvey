import { DEFAULT_GEMINI_MODEL } from './models';

export interface SafeGeminiError {
  message: string;
  status: number;
}

interface GeminiErrorLike {
  status?: unknown;
  message?: unknown;
}

export function getGeminiStatus(error: unknown): number {
  const status = (error as GeminiErrorLike | null)?.status;
  return typeof status === 'number' && Number.isFinite(status) ? status : 502;
}

export function getGeminiMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  const message = (error as GeminiErrorLike | null)?.message;
  return typeof message === 'string' ? message : '';
}

function extractErrorMessage(message: string): string {
  const trimmed = message.trim();
  if (!trimmed.startsWith('{')) return message;

  try {
    const parsed = JSON.parse(trimmed) as {
      error?: { message?: unknown };
      message?: unknown;
    };
    const nested = parsed.error?.message ?? parsed.message;
    if (typeof nested === 'string' && nested.trim()) return nested;
  } catch {
    // Not JSON - use the original text.
  }
  return message;
}

/** Remove control characters, collapse whitespace, and redact API keys. */
export function sanitizeGeminiDetail(message: string, apiKey?: string): string {
  let detail = extractErrorMessage(message)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (apiKey && apiKey.length >= 8) {
    detail = detail.split(apiKey).join('[redacted]');
  }
  detail = detail.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted]');

  return detail.slice(0, 240);
}

/**
 * Google Search grounding is unavailable on the free tier of Gemini 3+ and
 * returns 429. Tool/model errors can also surface as 400. Detect the cases
 * where retrying without the search tool is likely to succeed.
 */
export function isGroundingUnavailable(error: unknown): boolean {
  const status = getGeminiStatus(error);
  const message = getGeminiMessage(error).toLowerCase();

  if (/search|ground|google_search|tool|billing|free tier/.test(message)) {
    return true;
  }
  return status === 429;
}

function withDetail(base: string, detail: string): string {
  return detail ? `${base} (Gemini: ${detail})` : base;
}

export function isTimeoutError(error: unknown): boolean {
  const name = (error as { name?: unknown } | null)?.name;
  return name === 'TimeoutError' || name === 'AbortError';
}

export function toSafeGeminiError(error: unknown, apiKey?: string): SafeGeminiError {
  const status = getGeminiStatus(error);
  const detail = sanitizeGeminiDetail(getGeminiMessage(error), apiKey);

  if (status === 400) {
    if (/api[\s_-]*key|invalid.*key|key.*invalid/i.test(detail)) {
      return {
        message: withDetail(
          'Gemini rejected the API key. Check that the key is valid and has the Generative Language API enabled.',
          detail
        ),
        status: 401,
      };
    }
    return {
      message: withDetail(
        'Gemini rejected the request. Check the selected model and API key in AI Settings.',
        detail
      ),
      status: 400,
    };
  }

  if (status === 401 || status === 403) {
    return {
      message: withDetail(
        'Gemini API key was rejected or lacks permission. Check the key, its restrictions, and project billing.',
        detail
      ),
      status: 401,
    };
  }

  if (status === 404) {
    return {
      message: withDetail(
        `The selected Gemini model is not available for this API key. Choose a current model such as ${DEFAULT_GEMINI_MODEL} in AI Settings.`,
        detail
      ),
      status: 400,
    };
  }

  if (status === 429) {
    return {
      message: withDetail(
        'Gemini quota or rate limit reached. Wait and try again, or add billing to your Gemini project to use Google Search grounding.',
        detail
      ),
      status: 429,
    };
  }

  if (isTimeoutError(error)) {
    return {
      message: withDetail(
        'Gemini took too long to respond. Try again, or choose a faster model in AI Settings.',
        detail
      ),
      status: 504,
    };
  }

  if (status >= 500) {
    return {
      message: withDetail('Gemini is temporarily unavailable. Try again shortly.', detail),
      status: 502,
    };
  }

  return {
    message: withDetail(
      'Gemini specification lookup failed. Try again or enter the values manually.',
      detail
    ),
    status: 502,
  };
}
