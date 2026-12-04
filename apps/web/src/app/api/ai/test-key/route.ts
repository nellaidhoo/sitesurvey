import { NextResponse, type NextRequest } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { toSafeGeminiError } from '@/lib/ai/gemini-errors';
import { normalizeGeminiModelId } from '@/lib/ai/models';

export const runtime = 'nodejs';

function jsonError(message: string, status: number): NextResponse {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const apiKey = request.headers.get('x-gemini-api-key')?.trim();
  if (!apiKey) return jsonError('A Gemini API key is required.', 400);

  const modelId = normalizeGeminiModelId(request.headers.get('x-gemini-model'));
  if (!/^[A-Za-z0-9._-]{3,80}$/.test(modelId)) {
    return jsonError('Invalid Gemini model name.', 400);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: modelId,
      contents: 'Reply with exactly OK.',
      config: {
        maxOutputTokens: 16,
        abortSignal: AbortSignal.timeout(20_000),
      },
    });

    const text = typeof response.text === 'string' ? response.text.trim() : '';
    if (!text) return jsonError('Gemini returned an empty response.', 502);

    return NextResponse.json(
      { ok: true, model: modelId, preview: text.slice(0, 40) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    const safe = toSafeGeminiError(error, apiKey);
    return jsonError(safe.message, safe.status);
  }
}
