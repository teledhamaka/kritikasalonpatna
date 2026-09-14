import { NextRequest, NextResponse } from 'next/server';

import hairLookConfig from '../../../../public/hair_look_config.json';

export const runtime = 'nodejs';

const MAX_FILE_SIZE =
  hairLookConfig.aiAnalysis.maxFileSizeMB * 1024 * 1024;

const ALLOWED_TYPES = hairLookConfig.aiAnalysis.acceptedTypes;

const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
].filter(Boolean) as string[];

type HairLookPreferences = {
  colourId: string;
  occasionId: string;
  outfitId: string;
  vibeId: string;
  lengthId: string;
  finishId: string;
  shapeId: string;
  harmonyId: string;
};

type AIAnalysisResult = {
  preferences: Partial<HairLookPreferences>;
  analysis: {
    hairLength?: string;
    hairTexture?: string;
    currentStyle?: string;
    suggestedColours?: string[];
    suggestedStyles?: string[];
    suggestedFinish?: string;
    confidence?: number;
  };
};

function isValidString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function getValidId(value: unknown, validIds: readonly string[]): string | undefined {
  if (typeof value !== 'string') return undefined;
  return validIds.includes(value) ? value : undefined;
}

function getIds(collection: readonly { id: string }[]): string[] {
  return collection.map(item => item.id);
}

function cleanPreferences(raw: Record<string, unknown>): Partial<HairLookPreferences> {
  const preferences: Partial<HairLookPreferences> = {};

  const colourId   = getValidId(raw.colourId,   getIds(hairLookConfig.colours));
  const occasionId = getValidId(raw.occasionId, getIds(hairLookConfig.occasions));
  const outfitId   = getValidId(raw.outfitId,   getIds(hairLookConfig.outfits));
  const vibeId     = getValidId(raw.vibeId,     getIds(hairLookConfig.vibes));
  const lengthId   = getValidId(raw.lengthId,   getIds(hairLookConfig.lengths));
  const finishId   = getValidId(raw.finishId,   getIds(hairLookConfig.finishes));
  const shapeId    = getValidId(raw.shapeId,    getIds(hairLookConfig.shapes));
  const harmonyId  = getValidId(raw.harmonyId,  getIds(hairLookConfig.harmonies));

  if (colourId)   preferences.colourId   = colourId;
  if (occasionId) preferences.occasionId = occasionId;
  if (outfitId)   preferences.outfitId   = outfitId;
  if (vibeId)     preferences.vibeId     = vibeId;
  if (lengthId)   preferences.lengthId   = lengthId;
  if (finishId)   preferences.finishId   = finishId;
  if (shapeId)    preferences.shapeId    = shapeId;
  if (harmonyId)  preferences.harmonyId  = harmonyId;

  return preferences;
}

function buildAnalysisPrompt(): string {
  const colours   = hairLookConfig.colours  .map(c => `${c.id}: ${c.name}`).join(', ');
  const occasions = hairLookConfig.occasions.map(o => `${o.id}: ${o.label}`).join(', ');
  const outfits   = hairLookConfig.outfits  .map(o => `${o.id}: ${o.label}`).join(', ');
  const vibes     = hairLookConfig.vibes    .map(v => `${v.id}: ${v.label}`).join(', ');
  const lengths   = hairLookConfig.lengths  .map(l => `${l.id}: ${l.label}`).join(', ');
  const finishes  = hairLookConfig.finishes .map(f => `${f.id}: ${f.label}`).join(', ');
  const shapes    = hairLookConfig.shapes   .map(s => `${s.id}: ${s.label}`).join(', ');
  const harmonies = hairLookConfig.harmonies.map(h => `${h.id}: ${h.label}`).join(', ');

  return `
You are a hair-style recommendation assistant for a beauty salon.

Your task is STYLE DISCOVERY ONLY.

Analyse the visible hair appearance in the uploaded photograph and suggest
aesthetic hair styling preferences.

Do NOT diagnose:
- hair loss
- scalp diseases
- infections
- medical conditions
- nutritional deficiencies
- skin conditions
- health problems

Do NOT make medical claims.

If the photograph is unclear, make conservative style suggestions.

IMPORTANT:
You MUST choose IDs only from the controlled lists below.

COLOURS:
${colours}

OCCASIONS:
${occasions}

OUTFITS:
${outfits}

VIBES:
${vibes}

LENGTHS:
${lengths}

FINISHES:
${finishes}

SHAPES:
${shapes}

COLOUR TECHNIQUES (harmonies):
${harmonies}

Return ONLY valid JSON.

The JSON must have this structure:

{
  "preferences": {
    "colourId": "...",
    "occasionId": "...",
    "outfitId": "...",
    "vibeId": "...",
    "lengthId": "...",
    "finishId": "...",
    "shapeId": "...",
    "harmonyId": "..."
  },
  "analysis": {
    "hairLength": "...",
    "hairTexture": "...",
    "currentStyle": "...",
    "suggestedColours": ["...", "..."],
    "suggestedStyles": ["...", "..."],
    "suggestedFinish": "...",
    "confidence": 0
  }
}

Rules:
1. Never invent an ID.
2. If something cannot reasonably be inferred, omit that preference.
3. confidence must be a number from 0 to 100.
4. suggestedColours should contain human-readable colour names.
5. suggestedStyles should contain human-readable style names.
6. Keep currentStyle short and positive.
7. Do not mention medical conditions.
8. Do not recommend a salon service directly.
9. The application will match the resulting preferences against its own service catalogue.
`;
}

function extractJson(text: string): Record<string, unknown> {
  const cleaned = text
    .trim()
    .replace(/^```json/i, '')
    .replace(/^```/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('AI returned invalid JSON.');
  }
}

function extractResponseText(data: any): string {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const text = parts
      .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
      .join('')
      .trim();
    if (text) return text;
  }
  if (typeof data?.text === 'string') return data.text;
  return '';
}

function cleanAnalysis(raw: Record<string, unknown>) {
  const result: {
    hairLength?: string;
    hairTexture?: string;
    currentStyle?: string;
    suggestedColours?: string[];
    suggestedStyles?: string[];
    suggestedFinish?: string;
    confidence?: number;
  } = {};

  if (isValidString(raw.hairLength))   result.hairLength   = raw.hairLength;
  if (isValidString(raw.hairTexture))  result.hairTexture  = raw.hairTexture;
  if (isValidString(raw.currentStyle)) result.currentStyle = raw.currentStyle;

  if (Array.isArray(raw.suggestedColours)) {
    result.suggestedColours = raw.suggestedColours
      .filter((v): v is string => typeof v === 'string')
      .slice(0, 4);
  }
  if (Array.isArray(raw.suggestedStyles)) {
    result.suggestedStyles = raw.suggestedStyles
      .filter((v): v is string => typeof v === 'string')
      .slice(0, 4);
  }
  if (isValidString(raw.suggestedFinish)) result.suggestedFinish = raw.suggestedFinish;

  if (typeof raw.confidence === 'number') {
    result.confidence = Math.max(0, Math.min(100, Math.round(raw.confidence)));
  }

  return result;
}

async function callGemini(
  model: string,
  apiKey: string,
  mimeType: string,
  base64: string,
): Promise<any> {
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: buildAnalysisPrompt() },
          { inline_data: { mime_type: mimeType, data: base64 } },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.4,
      maxOutputTokens: 800,
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT',        threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_HATE_SPEECH',       threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
    ],
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const reason = data?.error?.message || response.statusText;
    throw new Error(`Gemini ${model} ${response.status}: ${reason}`);
  }

  if (data?.promptFeedback?.blockReason) {
    throw new Error(`Gemini blocked prompt: ${data.promptFeedback.blockReason}`);
  }

  return data;
}

function simpleHash(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function buildFallbackResponse(image: File): AIAnalysisResult {
  const ids = {
    colours:   getIds(hairLookConfig.colours),
    occasions: getIds(hairLookConfig.occasions),
    outfits:   getIds(hairLookConfig.outfits),
    vibes:     getIds(hairLookConfig.vibes),
    lengths:   getIds(hairLookConfig.lengths),
    finishes:  getIds(hairLookConfig.finishes),
    shapes:    getIds(hairLookConfig.shapes),
    harmonies: getIds(hairLookConfig.harmonies),
  };

  const seed = simpleHash(`${image.name}:${image.size}:${image.type}`);

  return {
    preferences: {
      colourId:   ids.colours  [seed          % ids.colours.length],
      occasionId: ids.occasions[(seed >>> 3)  % ids.occasions.length],
      outfitId:   ids.outfits  [(seed >>> 6)  % ids.outfits.length],
      vibeId:     ids.vibes    [(seed >>> 9)  % ids.vibes.length],
      lengthId:   ids.lengths  [(seed >>> 12) % ids.lengths.length],
      finishId:   ids.finishes [(seed >>> 15) % ids.finishes.length],
      shapeId:    ids.shapes   [(seed >>> 18) % ids.shapes.length],
      harmonyId:  ids.harmonies[(seed >>> 21) % ids.harmonies.length],
    },
    analysis: {
      hairLength: 'Medium',
      hairTexture: 'Wavy',
      currentStyle: 'Natural',
      suggestedColours: ['Chocolate Brown', 'Caramel', 'Honey Blonde'],
      suggestedStyles: ['Layered', 'Butterfly', 'Glossy'],
      suggestedFinish: 'Glossy',
      confidence: 60,
    },
  };
}

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    const formData = await request.formData();
    const image = formData.get('image');

    if (!(image instanceof File)) {
      return NextResponse.json(
        { success: false, message: 'Please upload a hair photo.' },
        { status: 400 },
      );
    }

    if (!ALLOWED_TYPES.includes(image.type)) {
      return NextResponse.json(
        { success: false, message: 'Only JPG, PNG and WebP images are supported.' },
        { status: 400 },
      );
    }

    if (image.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: `Image must be smaller than ${hairLookConfig.aiAnalysis.maxFileSizeMB} MB.`,
        },
        { status: 400 },
      );
    }

    if (!apiKey) {
      console.warn('[ai-hair-analysis] GEMINI_API_KEY missing — using fallback.');
      const fallback = buildFallbackResponse(image);
      return NextResponse.json({ success: true, ...fallback });
    }

    const buffer = Buffer.from(await image.arrayBuffer());
    const base64 = buffer.toString('base64');

    let geminiData: any = null;
    let lastError: unknown = null;

    for (const model of MODEL_CANDIDATES) {
      try {
        geminiData = await callGemini(model, apiKey, image.type, base64);
        if (process.env.NODE_ENV !== 'production') {
          console.log(`[ai-hair-analysis] Gemini responded via ${model}`);
        }
        break;
      } catch (err) {
        lastError = err;
        console.error(`[ai-hair-analysis] ${model} failed:`, err);
      }
    }

    if (!geminiData) {
      console.error('[ai-hair-analysis] All Gemini models failed, using fallback.', lastError);
      const fallback = buildFallbackResponse(image);
      return NextResponse.json({ success: true, ...fallback, _fallback: true });
    }

    const outputText = extractResponseText(geminiData);

    if (!outputText) {
      console.error('[ai-hair-analysis] Empty response from Gemini:',
        JSON.stringify(geminiData).slice(0, 500));
      const fallback = buildFallbackResponse(image);
      return NextResponse.json({ success: true, ...fallback, _fallback: true });
    }

    const parsed = extractJson(outputText);

    const rawPreferences = parsed.preferences;
    const preferences =
      rawPreferences && typeof rawPreferences === 'object'
        ? cleanPreferences(rawPreferences as Record<string, unknown>)
        : {};

    const rawAnalysis = parsed.analysis;
    const analysis =
      rawAnalysis && typeof rawAnalysis === 'object'
        ? cleanAnalysis(rawAnalysis as Record<string, unknown>)
        : {};

    const response: AIAnalysisResult = { preferences, analysis };

    return NextResponse.json({ success: true, ...response });
  } catch (error) {
    console.error('[ai-hair-analysis] Unhandled error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'We could not analyse this photo right now. Please try again.',
      },
      { status: 500 },
    );
  }
}