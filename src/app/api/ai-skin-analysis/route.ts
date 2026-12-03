// src/app/api/ai-skin-analysis/route.ts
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
import skinLookConfig from '../../../../public/skin_look_config.json';

export const runtime = 'nodejs';

type SkinLookPreferences = {
  skinTypeId: string; concernId: string; ageGroupId: string; goalId: string;
  areaId: string; intensityId: string; frequencyId: string; categoryId: string;
};

type AIAnalysisResult = {
  preferences: SkinLookPreferences;
  analysis: {
    skinType?: string; hydrationLevel?: number; glowScore?: number;
    visibleConcerns?: string[]; currentCondition?: string;
    suggestedTreatments?: string[]; suggestedIngredients?: string[];
    suggestedCategory?: string; confidence?: number;
  };
};

const PREFERENCE_DEFAULTS: SkinLookPreferences = {
  skinTypeId: 'combination',
  concernId: 'dullness',
  ageGroupId: 'late20s',
  goalId: 'glow',
  areaId: 'face',
  intensityId: 'moderate',
  frequencyId: 'monthly',
  categoryId: 'facial-spa',
};

function cleanPreferences(raw: Record<string, unknown>): Partial<SkinLookPreferences> {
  const prefs: Partial<SkinLookPreferences> = {};
  const skinTypeId  = getValidId(raw.skinTypeId,  getIds(skinLookConfig.skinTypes));
  const concernId   = getValidId(raw.concernId,   getIds(skinLookConfig.concerns));
  const ageGroupId  = getValidId(raw.ageGroupId,  getIds(skinLookConfig.ageGroups));
  const goalId      = getValidId(raw.goalId,      getIds(skinLookConfig.goals));
  const areaId      = getValidId(raw.areaId,      getIds(skinLookConfig.areas));
  const intensityId = getValidId(raw.intensityId, getIds(skinLookConfig.intensities));
  const frequencyId = getValidId(raw.frequencyId, getIds(skinLookConfig.frequencies));
  const categoryId  = getValidId(raw.categoryId,  getIds(skinLookConfig.categories));

  if (skinTypeId)  prefs.skinTypeId  = skinTypeId;
  if (concernId)   prefs.concernId   = concernId;
  if (ageGroupId)  prefs.ageGroupId  = ageGroupId;
  if (goalId)      prefs.goalId      = goalId;
  if (areaId)      prefs.areaId      = areaId;
  if (intensityId) prefs.intensityId = intensityId;
  if (frequencyId) prefs.frequencyId = frequencyId;
  if (categoryId)  prefs.categoryId  = categoryId;
  return prefs;
}

function ensureCompletePreferences(partial: Partial<SkinLookPreferences>): SkinLookPreferences {
  return {
    skinTypeId:  partial.skinTypeId  ?? pickValidId(PREFERENCE_DEFAULTS.skinTypeId,  skinLookConfig.skinTypes),
    concernId:   partial.concernId   ?? pickValidId(PREFERENCE_DEFAULTS.concernId,   skinLookConfig.concerns),
    ageGroupId:  partial.ageGroupId  ?? pickValidId(PREFERENCE_DEFAULTS.ageGroupId,  skinLookConfig.ageGroups),
    goalId:      partial.goalId      ?? pickValidId(PREFERENCE_DEFAULTS.goalId,      skinLookConfig.goals),
    areaId:      partial.areaId      ?? pickValidId(PREFERENCE_DEFAULTS.areaId,      skinLookConfig.areas),
    intensityId: partial.intensityId ?? pickValidId(PREFERENCE_DEFAULTS.intensityId, skinLookConfig.intensities),
    frequencyId: partial.frequencyId ?? pickValidId(PREFERENCE_DEFAULTS.frequencyId, skinLookConfig.frequencies),
    categoryId:  partial.categoryId  ?? pickValidId(PREFERENCE_DEFAULTS.categoryId,  skinLookConfig.categories),
  };
}

function buildSuggestionsFromPreferences(prefs: SkinLookPreferences) {
  const concern  = skinLookConfig.concerns.find(c => c.id === prefs.concernId);
  const goal     = skinLookConfig.goals.find(g => g.id === prefs.goalId);
  const category = skinLookConfig.categories.find(c => c.id === prefs.categoryId);

  const treatments: string[] = [];
  if (goal)     treatments.push(goal.label ?? '');
  if (concern)  treatments.push(`${concern.label} care`);
  if (category) treatments.push(category.label ?? '');

  const ingredients: string[] = [];
  if (prefs.concernId === 'dryness')       ingredients.push('Hyaluronic Acid', 'Ceramides');
  else if (prefs.concernId === 'acne')     ingredients.push('Niacinamide', 'Salicylic Acid');
  else if (prefs.concernId === 'dullness') ingredients.push('Vitamin C', 'Glycolic Acid');
  else if (prefs.concernId === 'tanning')  ingredients.push('Kojic Acid', 'Licorice Extract');
  else if (prefs.concernId === 'redness')  ingredients.push('Centella Asiatica', 'Panthenol');
  else if (prefs.concernId === 'oiliness') ingredients.push('Niacinamide', 'Zinc PCA');
  else                                     ingredients.push('Niacinamide', 'Vitamin C');

  if (prefs.skinTypeId === 'oily')      ingredients.push('Zinc PCA');
  if (prefs.skinTypeId === 'sensitive') ingredients.push('Centella Asiatica');
  if (prefs.skinTypeId === 'dry')       ingredients.push('Squalane');

  return {
    suggestedTreatments:  treatments.filter(Boolean).slice(0, 4),
    suggestedIngredients: Array.from(new Set(ingredients)).slice(0, 4),
  };
}

/* -------------------------------------------------------------------------- */
/* Prompt                                                                     */
/* -------------------------------------------------------------------------- */

function buildAnalysisPrompt(visionContext = ''): string {
  const list = (arr: readonly any[], fn: (x: any) => string) => arr.map(fn).join('\n');

  const skinTypes = list(skinLookConfig.skinTypes, (s: any) => `- ${s.id}: ${s.name} (${s.description ?? ''})`);
  const concerns  = list(skinLookConfig.concerns,  (c: any) => `- ${c.id}: ${c.label} (keywords: ${(c.keywords || []).join(', ')})`);
  const ageGroups = list(skinLookConfig.ageGroups, (a: any) => `- ${a.id}: ${a.label}`);
  const goals     = list(skinLookConfig.goals,     (g: any) => `- ${g.id}: ${g.label} (keywords: ${(g.keywords || []).join(', ')})`);
  const areas     = list(skinLookConfig.areas,     (a: any) => `- ${a.id}: ${a.label}`);
  const intensities = list(skinLookConfig.intensities, (i: any) => `- ${i.id}: ${i.label} (keywords: ${(i.keywords || []).join(', ')})`);
  const frequencies = list(skinLookConfig.frequencies, (f: any) => `- ${f.id}: ${f.label}`);
  const categories = list(skinLookConfig.categories, (c: any) => `- ${c.id}: ${c.label} — ${c.description ?? ''}`);

  return `
You are a skin-style recommendation assistant for a beauty salon.

Your task is STYLE DISCOVERY ONLY.

Analyse the visible skin appearance in the uploaded selfie.
${visionContext ? `\nON-DEVICE VISUAL ESTIMATES (camera/light dependent; not diagnostic):\n${visionContext}\nTreat these as supporting evidence only; do not claim hydration is directly measured.` : ''}

Do NOT diagnose dermatological conditions, skin diseases or medical problems.
Do NOT prescribe medication.
Do NOT make medical claims.

====================================================================
NON-FACE PHOTO HANDLING
====================================================================
If the photograph does NOT clearly show a human face, return:
{ "preferences": {}, "analysis": { "confidence": 0 } }
and nothing else. Do not guess.

====================================================================
REQUIRED OUTPUT FIELDS (always populate)
====================================================================
  - "analysis.suggestedTreatments"  →  2–4 human-readable treatment names
  - "analysis.suggestedIngredients" →  2–4 skincare ingredient names
  - "analysis.glowScore"            →  0–10, visual only
  - "analysis.hydrationLevel"       →  0–10, visual only

====================================================================
CONTROLLED LISTS — CHOOSE IDs ONLY FROM THESE
====================================================================
SKIN TYPES:
${skinTypes}

CONCERNS:
${concerns}

AGE GROUPS:
${ageGroups}

GOALS:
${goals}

AREAS:
${areas}

INTENSITIES:
${intensities}

FREQUENCIES:
${frequencies}

TREATMENT FAMILIES:
${categories}

====================================================================
OUTPUT FORMAT (return ONLY valid JSON, no markdown fences)
====================================================================
{
  "preferences": {
    "skinTypeId": "...", "concernId": "...", "ageGroupId": "...",
    "goalId": "...", "areaId": "...", "intensityId": "...",
    "frequencyId": "...", "categoryId": "..."
  },
  "analysis": {
    "skinType": "oily",
    "hydrationLevel": 0,
    "glowScore": 0,
    "visibleConcerns": ["...", "..."],
    "currentCondition": "...",
    "suggestedTreatments": ["...", "..."],
    "suggestedIngredients": ["...", "..."],
    "suggestedCategory": "...",
    "confidence": 0
  }
}

Rules:
1. Never invent an ID — use the controlled lists above.
2. Omit any PREFERENCE you cannot infer (server fills defaults).
3. NEVER omit "suggestedTreatments" or "suggestedIngredients".
4. confidence: 0–100. Use 0 only for non-face photos.
5. visibleConcerns / currentCondition: short, positive, non-medical.
6. Do not mention dermatology, infections, or medications.
7. Do not recommend a specific service by name or price.
8. Return ONLY the JSON object. No prose, no markdown, no backticks.
`;
}

/* -------------------------------------------------------------------------- */
/* Cleaning                                                                   */
/* -------------------------------------------------------------------------- */

function cleanAnalysis(raw: Record<string, unknown>): AIAnalysisResult['analysis'] {
  const out: AIAnalysisResult['analysis'] = {};
  if (isValidString(raw.skinType))          out.skinType = raw.skinType;
  if (isValidString(raw.currentCondition))  out.currentCondition = raw.currentCondition;
  if (isValidString(raw.suggestedCategory)) out.suggestedCategory = raw.suggestedCategory;

  const num = (v: unknown, max: number) =>
    typeof v === 'number' ? Math.max(0, Math.min(max, Math.round(v))) : undefined;
  const hyd  = num(raw.hydrationLevel, 10);  if (hyd  != null) out.hydrationLevel = hyd;
  const glow = num(raw.glowScore, 10);       if (glow != null) out.glowScore = glow;
  const conf = num(raw.confidence, 100);     if (conf != null) out.confidence = conf;

  const arr = (v: unknown, max: number) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max) : undefined;

  const vc = arr(raw.visibleConcerns, 6);      if (vc) out.visibleConcerns = vc;
  const st = arr(raw.suggestedTreatments, 4);  if (st) out.suggestedTreatments = st;
  const si = arr(raw.suggestedIngredients, 4); if (si) out.suggestedIngredients = si;
  return out;
}

/* -------------------------------------------------------------------------- */
/* Optional on-device vision metrics (MediaPipe) -> compact prompt context     */
/* -------------------------------------------------------------------------- */

function buildVisionContext(rawVision: FormDataEntryValue | null): string {
  if (typeof rawVision !== 'string' || rawVision.length === 0 || rawVision.length > 8192) return '';
  try {
    const v = JSON.parse(rawVision);
    const m = v?.metrics;
    if (!m || typeof m !== 'object') return '';
    const safe = (x: unknown) =>
      typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : null;
    return JSON.stringify({
      skinType: typeof v?.skinType?.id === 'string' ? v.skinType.id : undefined,
      skinToneId: typeof v?.skinTone?.id === 'string' ? v.skinTone.id : undefined,
      undertone: ['warm', 'cool', 'neutral'].includes(v?.undertone?.id) ? v.undertone.id : undefined,
      qualityScore: safe(v?.quality?.score),
      qualityIssues: Array.isArray(v?.quality?.issues)
        ? v.quality.issues.filter((x: unknown) => typeof x === 'string').slice(0, 8)
        : [],
      metrics: {
        redness: safe(m.redness),
        tanLevel: safe(m.tanLevel),
        oiliness: safe(m.oiliness),
        textureVariance: safe(m.textureVariance),
        glow: safe(m.glow),
      },
    });
  } catch {
    return ''; // optional data malformed — Gemini still analyses the image
  }
}

/* -------------------------------------------------------------------------- */
/* Route handler                                                              */
/* -------------------------------------------------------------------------- */

export async function POST(request: NextRequest) {
  try {
    const rateLimit = checkAIRateLimit(request);
    if (!rateLimit.allowed) return rateLimit.response!;

    const formData = await request.formData();
    const upload = await parseImageUpload(formData, skinLookConfig.aiAnalysis, 'Please upload a selfie.');
    if (!upload.ok) return upload.response;
    const visionContext = buildVisionContext(formData.get('mediaPipeData'));

    const run = await runGeminiAnalysis({
      tag: 'ai-skin-analysis',
      label: 'Skin',
      prompt: buildAnalysisPrompt(visionContext),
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

    const looksLikeNonFacePhoto =
      analysis.confidence === 0 &&
      !analysis.skinType &&
      !analysis.currentCondition &&
      (!analysis.visibleConcerns || analysis.visibleConcerns.length === 0) &&
      (!analysis.suggestedTreatments || analysis.suggestedTreatments.length === 0);

    if (looksLikeNonFacePhoto) {
      return NextResponse.json(
        {
          success: false,
          message: 'We could not see your face clearly. Please upload a well-lit, front-facing selfie.',
        },
        { status: 422 },
      );
    }

    const partialPreferences =
      rawPreferences && typeof rawPreferences === 'object'
        ? cleanPreferences(rawPreferences as Record<string, unknown>)
        : {};

    const preferences = ensureCompletePreferences(partialPreferences);

    if (!analysis.suggestedTreatments?.length || !analysis.suggestedIngredients?.length) {
      const derived = buildSuggestionsFromPreferences(preferences);
      if (!analysis.suggestedTreatments?.length)  analysis.suggestedTreatments  = derived.suggestedTreatments;
      if (!analysis.suggestedIngredients?.length) analysis.suggestedIngredients = derived.suggestedIngredients;
    }

    const response: AIAnalysisResult = { preferences, analysis };
    return NextResponse.json({ success: true, ...response });
  } catch (error) {
    console.error('[ai-skin-analysis] Unhandled error:', error);
    return NextResponse.json(
      {
        success: false,
        retryable: true,
        message: 'We could not analyse this photo right now. Please try again.',
      },
      { status: 503 },
    );
  }
}
