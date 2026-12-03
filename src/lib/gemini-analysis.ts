// src/lib/gemini-analysis.ts
// Shared plumbing for /api/ai-{hair,makeup,nail,skin}-analysis.
// Each route keeps only its own prompt + preference/analysis cleaning; upload
// validation, model discovery, timeouts, retries and error mapping live here
// so a fix is made once instead of four times.
import { NextResponse } from 'next/server';
import { getAvailableGeminiModels, rankModels } from '@/lib/gemini-model-discovery';

/** Used only when model discovery fails. Override with GEMINI_FALLBACK_MODEL. */
export const GEMINI_FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL?.trim() || 'gemini-2.5-flash';

const PER_MODEL_TIMEOUT_MS = 12_000;
const TOTAL_BUDGET_MS = 30_000;
const MAX_NETWORK_FAILURES = 2;
const MAX_MODELS_TO_TRY = 3;
const MAX_OUTPUT_TOKENS = 2048;

/* -------------------------------------------------------------------------- */
/* Tiny helpers shared by every route's preference cleaning                    */
/* -------------------------------------------------------------------------- */

export function isValidString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

export function getValidId(value: unknown, validIds: readonly string[]): string | undefined {
  if (typeof value !== 'string') return undefined;
  return validIds.includes(value) ? value : undefined;
}

export function getIds(collection: readonly { id: string }[]): string[] {
  return collection.map((item) => item.id);
}

export function pickValidId(preferredId: string, collection: readonly { id: string }[]): string {
  if (collection.some((item) => item.id === preferredId)) return preferredId;
  return collection[0]?.id ?? preferredId;
}

/* -------------------------------------------------------------------------- */
/* Upload validation                                                          */
/* -------------------------------------------------------------------------- */

export type ImageUploadRules = {
  maxFileSizeMB: number;
  acceptedTypes: readonly string[];
  requiresConsent?: boolean;
};

export type ImageUploadResult =
  | { ok: true; mimeType: string; base64: string }
  | { ok: false; response: NextResponse };

function reject(message: string, status = 400) {
  return { ok: false as const, response: NextResponse.json({ success: false, message }, { status }) };
}

/** Checks the real file signature, not just the client-declared MIME type. */
function sniffImageType(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export async function parseImageUpload(
  formData: FormData,
  rules: ImageUploadRules,
  missingImageMessage: string,
): Promise<ImageUploadResult> {
  if (rules.requiresConsent === true && formData.get('consent') !== 'true') {
    return reject('Consent is required before photo analysis.');
  }

  const image = formData.get('image');
  if (!(image instanceof File)) return reject(missingImageMessage);

  if (!rules.acceptedTypes.includes(image.type)) {
    return reject('Only JPG, PNG and WebP images are supported.');
  }
  if (image.size > rules.maxFileSizeMB * 1024 * 1024) {
    return reject(`Image must be smaller than ${rules.maxFileSizeMB} MB.`);
  }

  const buffer = Buffer.from(await image.arrayBuffer());
  const sniffed = sniffImageType(buffer);
  if (['image/jpeg', 'image/png', 'image/webp'].includes(image.type) && sniffed !== image.type) {
    return reject('This file does not look like a valid image. Please upload a JPG, PNG or WebP photo.');
  }

  return { ok: true, mimeType: image.type, base64: buffer.toString('base64') };
}

/* -------------------------------------------------------------------------- */
/* Response parsing — returns null, never throws                              */
/* -------------------------------------------------------------------------- */

export function extractJson(text: string): Record<string, unknown> | null {
  if (!text) return null;
  const cleaned = text.trim().replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();
  const asObject = (value: unknown) =>
    value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

  try {
    return asObject(JSON.parse(cleaned));
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return asObject(JSON.parse(cleaned.slice(start, end + 1)));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function extractResponseText(data: any): string {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const text = parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('').trim();
    if (text) return text;
  }
  return typeof data?.text === 'string' ? data.text : '';
}

/* -------------------------------------------------------------------------- */
/* Gemini call                                                                */
/* -------------------------------------------------------------------------- */

function isNetworkFailure(err: any): boolean {
  const code = String(err?.cause?.code ?? err?.code ?? '');
  const msg = String(err?.message ?? '');
  return (
    ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EHOSTUNREACH',
      'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET', 'UND_ERR_HEADERS_TIMEOUT'].includes(code) ||
    /fetch failed|getaddrinfo|connect timeout|network/i.test(msg)
  );
}

async function callGemini(model: string, apiKey: string, mimeType: string, base64: string, prompt: string) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const payload = {
    contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: mimeType, data: base64 } }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.4, maxOutputTokens: MAX_OUTPUT_TOKENS },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
    ],
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PER_MODEL_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const err: any = new Error(`Gemini ${model} ${response.status}: ${data?.error?.message || response.statusText}`);
      err.status = response.status;
      throw err;
    }
    if (data?.promptFeedback?.blockReason) {
      const err: any = new Error(`Gemini blocked prompt: ${data.promptFeedback.blockReason}`);
      err.status = 422;
      err.blockReason = data.promptFeedback.blockReason;
      throw err;
    }

    const finishReason: string | null = data?.candidates?.[0]?.finishReason ?? null;
    if (finishReason && !['STOP', 'MAX_TOKENS'].includes(finishReason)) {
      const err: any = new Error(`Gemini finish reason: ${finishReason}`);
      err.status = 422;
      err.finishReason = finishReason;
      throw err;
    }
    return { data, finishReason };
  } catch (e: any) {
    if (e?.name === 'AbortError') {
      const err: any = new Error(`Gemini ${model} timed out after ${PER_MODEL_TIMEOUT_MS}ms`);
      err.status = 504;
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/* -------------------------------------------------------------------------- */
/* Orchestration: discover models -> try up to 3 -> map errors                */
/* -------------------------------------------------------------------------- */

export type GeminiRunResult =
  | { ok: true; parsed: Record<string, unknown> }
  | { ok: false; response: NextResponse };

export async function runGeminiAnalysis(opts: {
  tag: string;          // log prefix, e.g. 'ai-skin-analysis'
  label: string;        // user-facing, e.g. 'Skin'
  prompt: string;
  mimeType: string;
  base64: string;
}): Promise<GeminiRunResult> {
  const { tag, label, prompt, mimeType, base64 } = opts;
  const fail = (status: number, message: string, retryable = false) => ({
    ok: false as const,
    response: NextResponse.json({ success: false, ...(retryable ? { retryable: true } : {}), message }, { status }),
  });

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return fail(503, `AI ${label} Analysis is temporarily unavailable. Please try again later.`);

  let models: string[];
  try {
    const available = await getAvailableGeminiModels(apiKey);
    models = rankModels(available, process.env.GEMINI_MODEL?.trim()).slice(0, MAX_MODELS_TO_TRY);
    if (models.length === 0) throw new Error('No compatible Gemini models found.');
  } catch (err) {
    console.warn(`[${tag}] Model discovery failed, using fallback:`, err);
    models = [GEMINI_FALLBACK_MODEL];
  }

  const startedAt = Date.now();
  let lastError: unknown = null;
  let lastFinishReason: string | null = null;
  let lastPreview = '';
  let networkFailures = 0;
  let unreachable = false;

  for (const model of models) {
    if (Date.now() - startedAt > TOTAL_BUDGET_MS) {
      console.warn(`[${tag}] Total time budget exceeded — aborting retries.`);
      break;
    }
    try {
      const { data, finishReason } = await callGemini(model, apiKey, mimeType, base64, prompt);
      lastFinishReason = finishReason;

      const text = extractResponseText(data);
      if (!text) {
        console.warn(`[${tag}] ${model} empty response (finish=${finishReason}), trying next.`);
        continue;
      }
      lastPreview = text.slice(0, 120);

      const parsed = extractJson(text);
      if (!parsed) {
        console.warn(`[${tag}] ${model} unparseable JSON (finish=${finishReason}), trying next.`);
        continue;
      }
      return { ok: true, parsed };
    } catch (err: any) {
      lastError = err;

      if (err?.status === 422 && (err?.blockReason || err?.finishReason === 'SAFETY')) {
        return fail(422, 'This photo was flagged by the AI safety filter. Please try a different, well-lit photo.', true);
      }
      if (isNetworkFailure(err)) {
        networkFailures += 1;
        console.warn(`[${tag}] ${model} network failure #${networkFailures}`);
        if (networkFailures >= MAX_NETWORK_FAILURES) {
          unreachable = true;
          break;
        }
        continue;
      }
      if ([404, 429, 503, 504].includes(err?.status)) {
        console.warn(`[${tag}] ${model} status ${err.status}, trying next.`);
        continue;
      }
      console.error(`[${tag}] ${model} failed:`, err);
    }
  }

  if (unreachable) {
    console.error(`[${tag}] Gemini unreachable (network/DNS failure).`);
    return fail(503, 'We could not reach the AI service. Please check your internet connection and try again in a moment.', true);
  }

  console.error(`[${tag}] All models failed.`, { lastFinishReason, lastPreview, lastError: String(lastError) });
  return fail(
    503,
    lastFinishReason === 'MAX_TOKENS'
      ? 'The AI response was too long. Please try again — usually works on the second attempt.'
      : 'The AI is busy right now. Please tap "Try again" in a moment.',
    true,
  );
}
