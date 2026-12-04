import { NextResponse, type NextRequest } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { PROMPT_VERSION, parseAiSpecJson } from '@/lib/ai/component-spec-schema';
import { normalizeLookupResult, type GeminiGroundingLike } from '@/lib/ai/normalize-lookup';
import { buildComponentSpecPrompt } from '@/lib/ai/prompt';
import { isGroundingUnavailable, toSafeGeminiError } from '@/lib/ai/gemini-errors';
import { normalizeGeminiModelId } from '@/lib/ai/models';

export const runtime = 'nodejs';

const CATEGORIES = [
  'cctv_camera',
  'wifi_ap',
  'network_router',
  'network_switch',
  'network_rack',
  'network_outlet',
] as const;

const requestSchema = z.object({
  manufacturer: z.string().max(120).trim().default(''),
  model: z.string().min(1).max(160).trim(),
  category: z.enum(CATEGORIES),
  sessionId: z.string().max(100).trim().default('anonymous'),
});

const modelIdSchema = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .regex(/^[A-Za-z0-9._-]+$/);

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 10;
const rateBuckets = new Map<string, number[]>();

const GROUNDING_FALLBACK_WARNING =
  "Google Search grounding is not available for this API key (often because the project is on the free tier). Values come from the model's training knowledge without live sources - verify every field manually.";

function isRateLimited(sessionId: string): boolean {
  const now = Date.now();
  const recent = (rateBuckets.get(sessionId) ?? []).filter(
    (timestamp) => now - timestamp < RATE_WINDOW_MS
  );

  if (recent.length >= RATE_LIMIT) {
    rateBuckets.set(sessionId, recent);
    return true;
  }

  recent.push(now);
  rateBuckets.set(sessionId, recent);
  return false;
}

function jsonError(message: string, status: number): NextResponse {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const apiKey = request.headers.get('x-gemini-api-key')?.trim();
  if (!apiKey) {
    return jsonError('A Gemini API key is required. Add one in AI Settings.', 400);
  }

  const modelIdResult = modelIdSchema.safeParse(
    normalizeGeminiModelId(request.headers.get('x-gemini-model'))
  );
  if (!modelIdResult.success) {
    return jsonError('Invalid Gemini model name.', 400);
  }
  const modelId = modelIdResult.data;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid request body.', 400);
  }

  const parsedBody = requestSchema.safeParse(body);
  if (!parsedBody.success) {
    return jsonError('Manufacturer, model, and category are required.', 400);
  }

  const input = parsedBody.data;
  if (!input.model) {
    return jsonError('A model number is required.', 400);
  }

  if (isRateLimited(input.sessionId)) {
    return jsonError('Too many AI lookups. Wait a minute before trying again.', 429);
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt = buildComponentSpecPrompt(input);
  const lookedUpAt = new Date().toISOString();

  let useGrounding = true;
  let groundingFallback = false;

  const generate = (contents: string, withGrounding: boolean) =>
    ai.models.generateContent({
      model: modelId,
      contents,
      config: {
        ...(withGrounding ? { tools: [{ googleSearch: {} }] } : {}),
        // Grounding plus a reasoning model can take a while on the first call.
        abortSignal: AbortSignal.timeout(45_000),
      },
    });

  for (let attempt = 0; attempt < 2; attempt++) {
    const effectivePrompt =
      attempt === 0
        ? prompt
        : `${prompt}\n\nThe previous response was not valid JSON. Return only a valid JSON object.`;

    let response;
    try {
      response = await generate(effectivePrompt, useGrounding);
    } catch (error) {
      // Gemini 3+ refuses Google Search grounding on the free tier (429).
      // Retry without the tool so the lookup still returns model knowledge.
      if (useGrounding && isGroundingUnavailable(error)) {
        useGrounding = false;
        groundingFallback = true;
        try {
          response = await generate(effectivePrompt, false);
        } catch (retryError) {
          const safe = toSafeGeminiError(retryError, apiKey);
          return jsonError(safe.message, safe.status);
        }
      } else {
        const safe = toSafeGeminiError(error, apiKey);
        return jsonError(safe.message, safe.status);
      }
    }

    try {
      const rawText = typeof response.text === 'string' ? response.text : '';
      const grounding = (
        response.candidates?.[0] as { groundingMetadata?: GeminiGroundingLike } | undefined
      )?.groundingMetadata;

      const payload = parseAiSpecJson(rawText);
      const result = normalizeLookupResult({
        payload,
        rawText,
        grounding,
        category: input.category,
        requestedManufacturer: input.manufacturer,
        requestedModel: input.model,
        modelId,
        promptVersion: PROMPT_VERSION,
        lookedUpAt,
        cacheHit: false,
      });

      const finalResult = groundingFallback
        ? {
            ...result,
            warnings: [GROUNDING_FALLBACK_WARNING, ...result.warnings].filter(Boolean).slice(0, 20),
            specProvenance: {
              ...result.specProvenance,
              warnings: [GROUNDING_FALLBACK_WARNING, ...result.specProvenance.warnings]
                .filter(Boolean)
                .slice(0, 20),
            },
          }
        : result;

      return NextResponse.json(finalResult, { headers: { 'Cache-Control': 'no-store' } });
    } catch {
      if (attempt === 1) {
        return jsonError('Gemini returned an unusable specification result. Try again.', 502);
      }
    }
  }

  return jsonError('Gemini specification lookup failed.', 502);
}
