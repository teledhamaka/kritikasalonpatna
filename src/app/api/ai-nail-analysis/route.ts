// src/app/api/ai-nail-analysis/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { checkAIRateLimit } from '@/lib/ai-rate-limit';
import {
  getIds,
  getValidId,
  isValidString,
  parseImageUpload,
  pickValidId,
  runGeminiAnalysis,
} from '@/lib/gemini-analysis';
import nailLookConfig from '../../../../public/nail_look_config.json';

export const runtime = 'nodejs';

type NailLookPreferences = {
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
  preferences: NailLookPreferences;   // now ALWAYS complete
  analysis: {
    nailLength?: string;
    nailShape?: string;
    currentStyle?: string;
    suggestedColours?: string[];
    suggestedStyles?: string[];
    suggestedFinish?: string;
    confidence?: number;
  };
};

/* -------------------------------------------------------------------------- */
/* Defaults used to fill missing preference fields.                           */
/* These MUST exist as valid IDs inside nail_look_config.json.                */
/* pickValidId() below also validates them at runtime, so a config rename    */
/* will silently fall back to the first available ID instead of breaking.    */
/* -------------------------------------------------------------------------- */

const PREFERENCE_DEFAULTS: NailLookPreferences = {
  colourId: 'nude',
  occasionId: 'everyday',
  outfitId: 'casual',
  vibeId: 'classic',
  lengthId: 'medium',
  finishId: 'glossy',
  shapeId: 'oval',
  harmonyId: 'monochromatic',
};

function cleanPreferences(raw: Record<string, unknown>): Partial<NailLookPreferences> {
  const validColourIds = getIds(nailLookConfig.colours);
  const validOccasionIds = getIds(nailLookConfig.occasions);
  const validOutfitIds = getIds(nailLookConfig.outfits);
  const validVibeIds = getIds(nailLookConfig.vibes);
  const validLengthIds = getIds(nailLookConfig.lengths);
  const validFinishIds = getIds(nailLookConfig.finishes);
  const validShapeIds = getIds(nailLookConfig.shapes);
  const validHarmonyIds = getIds(nailLookConfig.harmonies);

  const preferences: Partial<NailLookPreferences> = {};

  const colourId = getValidId(raw.colourId, validColourIds);
  const occasionId = getValidId(raw.occasionId, validOccasionIds);
  const outfitId = getValidId(raw.outfitId, validOutfitIds);
  const vibeId = getValidId(raw.vibeId, validVibeIds);
  const lengthId = getValidId(raw.lengthId, validLengthIds);
  const finishId = getValidId(raw.finishId, validFinishIds);
  const shapeId = getValidId(raw.shapeId, validShapeIds);
  const harmonyId = getValidId(raw.harmonyId, validHarmonyIds);

  if (colourId) preferences.colourId = colourId;
  if (occasionId) preferences.occasionId = occasionId;
  if (outfitId) preferences.outfitId = outfitId;
  if (vibeId) preferences.vibeId = vibeId;
  if (lengthId) preferences.lengthId = lengthId;
  if (finishId) preferences.finishId = finishId;
  if (shapeId) preferences.shapeId = shapeId;
  if (harmonyId) preferences.harmonyId = harmonyId;

  return preferences;
}

/**
 * FIX: guarantees that EVERY preference field is present. Missing fields
 * are filled with validated defaults, so the frontend's type guard always
 * passes and `getRecommendedServices` runs.
 */
function ensureCompletePreferences(
  partial: Partial<NailLookPreferences>,
): NailLookPreferences {
  return {
    colourId:
      partial.colourId ??
      pickValidId(PREFERENCE_DEFAULTS.colourId, nailLookConfig.colours),
    occasionId:
      partial.occasionId ??
      pickValidId(PREFERENCE_DEFAULTS.occasionId, nailLookConfig.occasions),
    outfitId:
      partial.outfitId ??
      pickValidId(PREFERENCE_DEFAULTS.outfitId, nailLookConfig.outfits),
    vibeId:
      partial.vibeId ??
      pickValidId(PREFERENCE_DEFAULTS.vibeId, nailLookConfig.vibes),
    lengthId:
      partial.lengthId ??
      pickValidId(PREFERENCE_DEFAULTS.lengthId, nailLookConfig.lengths),
    finishId:
      partial.finishId ??
      pickValidId(PREFERENCE_DEFAULTS.finishId, nailLookConfig.finishes),
    shapeId:
      partial.shapeId ??
      pickValidId(PREFERENCE_DEFAULTS.shapeId, nailLookConfig.shapes),
    harmonyId:
      partial.harmonyId ??
      pickValidId(PREFERENCE_DEFAULTS.harmonyId, nailLookConfig.harmonies),
  };
}

/**
 * Derive suggestedColours + suggestedStyles from preferences when the AI
 * returns empty arrays.
 */
function buildSuggestionsFromPreferences(
  preferences: NailLookPreferences,
): { suggestedColours: string[]; suggestedStyles: string[] } {
  const colours: string[] = [];
  const styles: string[] = [];

  const primary = nailLookConfig.colours.find(c => c.id === preferences.colourId);
  if (primary) {
    colours.push(primary.name);

    const familyMap = nailLookConfig.colourHarmonyFamilies as Record<string, string[]>;
    const relatedFamilies = familyMap[primary.family] || [];
    for (const fam of relatedFamilies) {
      if (colours.length >= 3) break;
      const alt = nailLookConfig.colours.find(
        c => c.family === fam && c.id !== primary.id && !colours.includes(c.name),
      );
      if (alt) colours.push(alt.name);
    }
  }

  if (colours.length === 0) {
    colours.push('Nude', 'Burgundy', 'Blush Pink');
  }

  const f = nailLookConfig.finishes.find(x => x.id === preferences.finishId);
  if (f) styles.push(`${f.label} finish`);

  const s = nailLookConfig.shapes.find(x => x.id === preferences.shapeId);
  if (s) styles.push(`${s.label} shape`);

  const v = nailLookConfig.vibes.find(x => x.id === preferences.vibeId);
  if (v) styles.push(`${v.label} look`);

  const h = nailLookConfig.harmonies.find(x => x.id === preferences.harmonyId);
  if (h) styles.push(`${h.label} design`);

  if (styles.length === 0) {
    styles.push('Classic French', 'Glossy Nude', 'Soft Almond');
  }

  return {
    suggestedColours: colours.slice(0, 4),
    suggestedStyles: styles.slice(0, 4),
  };
}

/* -------------------------------------------------------------------------- */
/* Prompt builder                                                             */
/* -------------------------------------------------------------------------- */

function buildAnalysisPrompt(): string {
  const colours = nailLookConfig.colours
    .map(
      (c: any) =>
        `- ${c.id}: ${c.name} (family: ${c.family}; ` +
        `keywords: ${(c.keywords || []).join(', ') || 'none'}; ` +
        `note: ${c.description || ''})`,
    )
    .join('\n');

  const occasions = nailLookConfig.occasions
    .map((o: any) => `- ${o.id}: ${o.label} (keywords: ${(o.keywords || []).join(', ') || 'none'})`)
    .join('\n');

  const outfits = nailLookConfig.outfits
    .map((o: any) => `- ${o.id}: ${o.label} (keywords: ${(o.keywords || []).join(', ') || 'none'})`)
    .join('\n');

  const vibes = nailLookConfig.vibes
    .map((v: any) => `- ${v.id}: ${v.label} (keywords: ${(v.keywords || []).join(', ') || 'none'})`)
    .join('\n');

  const lengths = nailLookConfig.lengths
    .map((l: any) => `- ${l.id}: ${l.label} (keywords: ${(l.keywords || []).join(', ') || 'none'})`)
    .join('\n');

  const finishes = nailLookConfig.finishes
    .map((f: any) => `- ${f.id}: ${f.label} (keywords: ${(f.keywords || []).join(', ') || 'none'})`)
    .join('\n');

  const shapes = nailLookConfig.shapes
    .map((s: any) => `- ${s.id}: ${s.label} (keywords: ${(s.keywords || []).join(', ') || 'none'})`)
    .join('\n');

  const harmonies = nailLookConfig.harmonies
    .map((h: any) => `- ${h.id}: ${h.label} — ${h.description || ''}`)
    .join('\n');

  return `
You are a nail-style recommendation assistant for a beauty salon.

Your task is STYLE DISCOVERY ONLY.

Analyse the visible nail appearance in the uploaded photograph.

Do NOT diagnose nail diseases, infections, or medical conditions.
Do NOT make medical claims.

====================================================================
NON-NAIL PHOTO HANDLING
====================================================================
If the photograph does NOT clearly show nails, return:

{
  "preferences": {},
  "analysis": { "confidence": 0 }
}

and nothing else. Do not guess.

====================================================================
REQUIRED OUTPUT FIELDS (always populate)
====================================================================

The following fields are REQUIRED even when confidence is low, because
they are SUGGESTIONS the user expects to see:

  - "analysis.suggestedColours"  →  2–4 human-readable colour names
  - "analysis.suggestedStyles"   →  2–4 human-readable style names

These are DIFFERENT from "preferences":
  - preferences describe what is CURRENTLY visible (be conservative)
  - suggestedColours / suggestedStyles describe what COULD suit them
    (be helpful — always offer 2+ items even if unsure)

====================================================================
HOW TO INFER EACH FIELD
====================================================================

Directly visible in the photo — infer with HIGH confidence:
  - nailLength        (short / medium / long)
  - nailShape         (round / oval / almond / square / coffin)
  - currentStyle      (short, positive, human-readable)
  - finishId          (glossy, matte, chrome, shimmer, french, natural)
  - suggestedFinish   (human-readable match to the above)

Reasonable style inference — infer with MEDIUM confidence:
  - colourId          (a colour that suits the visible skin and nail tone)
  - vibeId            (based on the current style)
  - lengthId, shapeId (match or improve the current state)

If you can infer ANY of the following, include them; otherwise OMIT:
  - occasionId
  - outfitId
  - harmonyId

The server will fill any omitted field with a safe default — you do NOT
need to invent values just to make the object complete.

====================================================================
CONTROLLED LISTS — CHOOSE IDs ONLY FROM THESE
====================================================================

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

HARMONIES:
${harmonies}

====================================================================
OUTPUT FORMAT (return ONLY valid JSON)
====================================================================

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
    "nailLength": "...",
    "nailShape": "...",
    "currentStyle": "...",
    "suggestedColours": ["...", "..."],
    "suggestedStyles": ["...", "..."],
    "suggestedFinish": "...",
    "confidence": 0
  }
}

Rules:
1.  Never invent an ID — use the controlled lists above.
2.  Omit any PREFERENCE you cannot infer (server fills defaults).
3.  NEVER omit "suggestedColours" or "suggestedStyles".
4.  confidence: 0–100. Use 0 only for non-nail photos.
5.  suggestedColours: 2–4 human-readable colour names.
6.  suggestedStyles: 2–4 human-readable style names.
7.  currentStyle: short, positive, non-medical.
8.  Do not mention medical conditions or treatments.
9.  Do not recommend a specific service or price.
10. Do not wrap output in markdown fences.
`;
}

/* -------------------------------------------------------------------------- */
/* Cleaning                                                                   */
/* -------------------------------------------------------------------------- */

function cleanAnalysis(raw: Record<string, unknown>) {
  const result: {
    nailLength?: string;
    nailShape?: string;
    currentStyle?: string;
    suggestedColours?: string[];
    suggestedStyles?: string[];
    suggestedFinish?: string;
    confidence?: number;
  } = {};

  if (isValidString(raw.nailLength)) result.nailLength = raw.nailLength;
  if (isValidString(raw.nailShape)) result.nailShape = raw.nailShape;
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

/* -------------------------------------------------------------------------- */
/* Route handler                                                              */
/* -------------------------------------------------------------------------- */

export async function POST(request: NextRequest) {
  try {
    const rateLimit = checkAIRateLimit(request);
    if (!rateLimit.allowed) return rateLimit.response!;

    const formData = await request.formData();
    const upload = await parseImageUpload(formData, nailLookConfig.aiAnalysis, 'Please upload a nail photo.');
    if (!upload.ok) return upload.response;

    const run = await runGeminiAnalysis({
      tag: 'ai-nail-analysis',
      label: 'Nail',
      prompt: buildAnalysisPrompt(),
      mimeType: upload.mimeType,
      base64: upload.base64,
    });
    if (!run.ok) return run.response;
    const parsed = run.parsed;

    const rawPreferences = parsed.preferences;
    const rawAnalysis = parsed.analysis;

    const analysis =
      rawAnalysis && typeof rawAnalysis === 'object'
        ? cleanAnalysis(rawAnalysis as Record<string, unknown>)
        : {};

    const looksLikeNonNailPhoto =
      analysis.confidence === 0 &&
      !analysis.nailLength &&
      !analysis.nailShape &&
      !analysis.currentStyle &&
      (!analysis.suggestedColours || analysis.suggestedColours.length === 0) &&
      (!analysis.suggestedStyles || analysis.suggestedStyles.length === 0);

    if (looksLikeNonNailPhoto) {
      return NextResponse.json(
        {
          success: false,
          message:
            'We could not see nails clearly in this photo. Please upload a close-up of your hand in good lighting.',
        },
        { status: 422 },
      );
    }

    /* ---------------------------------------------------------------- */
    /* FIX: always produce a COMPLETE preferences object                  */
    /* ---------------------------------------------------------------- */

    const partialPreferences =
      rawPreferences && typeof rawPreferences === 'object'
        ? cleanPreferences(rawPreferences as Record<string, unknown>)
        : {};

    const preferences = ensureCompletePreferences(partialPreferences);

    // Fill missing suggestions from the (now complete) preferences so
    // the UI always has content even when the AI returns empty arrays.
    if (!analysis.suggestedColours?.length || !analysis.suggestedStyles?.length) {
      const derived = buildSuggestionsFromPreferences(preferences);
      if (!analysis.suggestedColours?.length) analysis.suggestedColours = derived.suggestedColours;
      if (!analysis.suggestedStyles?.length) analysis.suggestedStyles = derived.suggestedStyles;
    }

    const response: AIAnalysisResult = { preferences, analysis };

    return NextResponse.json({ success: true, ...response });
  } catch (error) {
    console.error('[ai-nail-analysis] Unhandled error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'We could not analyse this photo right now. Please try again.',
      },
      { status: 500 },
    );
  }
}
