// src/app/api/ai-makeup-analysis/route.ts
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
import makeupLookConfig from '../../../../public/makeup_look_config.json';

export const runtime = 'nodejs';

type MakeupLookPreferences = {
  occasionId: string; skinToneId: string; faceShapeId: string;
  finishId: string;   coverageId: string; vibeId: string;
  durationId: string; budgetId: string;   categoryId: string;
};

type AIAnalysisResult = {
  preferences: MakeupLookPreferences;
  analysis: {
    skinTone?: string; undertone?: string; faceShape?: string;
    currentLook?: string; visibleFeatures?: string[];
    suggestedColors?: string[]; suggestedStyles?: string[];
    suggestedFinish?: string; confidence?: number;
  };
};

type NormalizedMediaPipeData = {
  version?: number;
  faceShape: {
    id: string;
    confidence?: number;
    scores?: Record<string, number>;
    metrics?: Record<string, number>;
  };
  skinTone: {
    id: string;
    confidence?: number;
    hex?: string;
    lab?: [number, number, number];
    ita?: number;
  };
  undertone: {
    id: 'warm' | 'cool' | 'neutral';
    confidence?: number;
    hueAngle?: number;
  };
  quality?: {
    score?: number;
    issues?: string[];
    yaw?: number;
    faceWidthRatio?: number;
    skinLightness?: number;
    lightImbalance?: number;
  };
};

type VisionTrust = {
  trustFaceShape: boolean;
  trustSkinTone: boolean;
  trustUndertone: boolean;
};

const PREFERENCE_DEFAULTS: MakeupLookPreferences = {
  occasionId: 'party', skinToneId: 'medium', faceShapeId: 'oval',
  finishId: 'hd', coverageId: 'medium', vibeId: 'elegant',
  durationId: 'all-day', budgetId: 'mid', categoryId: 'special-occassions',
};

const clamp01 = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;

function cleanPreferences(raw: Record<string, unknown>): Partial<MakeupLookPreferences> {
  const prefs: Partial<MakeupLookPreferences> = {};
  const occasionId = getValidId(raw.occasionId, getIds(makeupLookConfig.occasions));
  const skinToneId = getValidId(raw.skinToneId, getIds(makeupLookConfig.skinTones));
  const faceShapeId = getValidId(raw.faceShapeId, getIds(makeupLookConfig.faceShapes));
  const finishId   = getValidId(raw.finishId,   getIds(makeupLookConfig.finishes));
  const coverageId = getValidId(raw.coverageId, getIds(makeupLookConfig.coverages));
  const vibeId     = getValidId(raw.vibeId,     getIds(makeupLookConfig.vibes));
  const durationId = getValidId(raw.durationId, getIds(makeupLookConfig.durations));
  const budgetId   = getValidId(raw.budgetId,   getIds(makeupLookConfig.budgets));
  const categoryId = getValidId(raw.categoryId, getIds(makeupLookConfig.categories));

  if (occasionId) prefs.occasionId = occasionId;
  if (skinToneId) prefs.skinToneId = skinToneId;
  if (faceShapeId) prefs.faceShapeId = faceShapeId;
  if (finishId)   prefs.finishId   = finishId;
  if (coverageId) prefs.coverageId = coverageId;
  if (vibeId)     prefs.vibeId     = vibeId;
  if (durationId) prefs.durationId = durationId;
  if (budgetId)   prefs.budgetId   = budgetId;
  if (categoryId) prefs.categoryId = categoryId;
  return prefs;
}

function ensureCompletePreferences(p: Partial<MakeupLookPreferences>): MakeupLookPreferences {
  return {
    occasionId: p.occasionId ?? pickValidId(PREFERENCE_DEFAULTS.occasionId, makeupLookConfig.occasions),
    skinToneId: p.skinToneId ?? pickValidId(PREFERENCE_DEFAULTS.skinToneId, makeupLookConfig.skinTones),
    faceShapeId: p.faceShapeId ?? pickValidId(PREFERENCE_DEFAULTS.faceShapeId, makeupLookConfig.faceShapes),
    finishId:   p.finishId   ?? pickValidId(PREFERENCE_DEFAULTS.finishId,   makeupLookConfig.finishes),
    coverageId: p.coverageId ?? pickValidId(PREFERENCE_DEFAULTS.coverageId, makeupLookConfig.coverages),
    vibeId:     p.vibeId     ?? pickValidId(PREFERENCE_DEFAULTS.vibeId,     makeupLookConfig.vibes),
    durationId: p.durationId ?? pickValidId(PREFERENCE_DEFAULTS.durationId, makeupLookConfig.durations),
    budgetId:   p.budgetId   ?? pickValidId(PREFERENCE_DEFAULTS.budgetId,   makeupLookConfig.budgets),
    categoryId: p.categoryId ?? pickValidId(PREFERENCE_DEFAULTS.categoryId, makeupLookConfig.categories),
  };
}

function buildSuggestionsFromPreferences(prefs: MakeupLookPreferences) {
  const occasion = makeupLookConfig.occasions.find(o => o.id === prefs.occasionId);
  const finish   = makeupLookConfig.finishes.find(f => f.id === prefs.finishId);
  const vibe     = makeupLookConfig.vibes.find(v => v.id === prefs.vibeId);
  const category = makeupLookConfig.categories.find(c => c.id === prefs.categoryId);

  const styles: string[] = [];
  if (occasion) styles.push(`${occasion.name} look`);
  if (vibe)     styles.push(`${vibe.label} style`);
  if (category) styles.push(category.label);
  if (finish)   styles.push(`${finish.label} finish`);

  const colors: string[] = [];
  if (prefs.occasionId === 'bridal')       colors.push('Deep Red', 'Gold', 'Rose Gold');
  else if (prefs.occasionId === 'haldi')   colors.push('Yellow', 'Coral', 'Peach');
  else if (prefs.occasionId === 'mehendi') colors.push('Green', 'Orange', 'Turquoise');
  else if (prefs.occasionId === 'sangeet') colors.push('Burgundy', 'Shimmer Gold', 'Emerald');
  else if (prefs.vibeId === 'natural')     colors.push('Nude', 'Soft Pink', 'Peach');
  else                                     colors.push('Rose', 'Berry', 'Champagne');

  return { suggestedStyles: styles.slice(0, 4), suggestedColors: colors.slice(0, 4) };
}

/* -------------------------------------------------------------------------- */
/* Vision parsing & trust                                                     */
/* -------------------------------------------------------------------------- */

function parseVisionPayload(formData: FormData): NormalizedMediaPipeData | null {
  const raw = formData.get('mediaPipeData');
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 8192) return null;

  let p: any;
  try { p = JSON.parse(raw); } catch { return null; }
  if (!p || typeof p !== 'object') return null;

  if (!p.faceShape || typeof p.faceShape.id !== 'string') return null;
  if (!p.skinTone  || typeof p.skinTone.id  !== 'string') return null;
  if (!p.undertone || !['warm', 'cool', 'neutral'].includes(p.undertone.id)) return null;

  if (!getIds(makeupLookConfig.faceShapes).includes(p.faceShape.id)) return null;
  if (!getIds(makeupLookConfig.skinTones).includes(p.skinTone.id))   return null;

  const issuesRaw = p.quality?.issues;
  const issues: string[] = Array.isArray(issuesRaw)
    ? issuesRaw.filter((x: unknown): x is string => typeof x === 'string').slice(0, 8)
    : [];

  const skinLab = p.skinTone.lab;
  const lab: [number, number, number] | undefined =
    Array.isArray(skinLab) && skinLab.length === 3 &&
    skinLab.every((n: unknown) => typeof n === 'number' && Number.isFinite(n))
      ? [skinLab[0], skinLab[1], skinLab[2]]
      : undefined;

  return {
    version: typeof p.version === 'number' ? p.version : undefined,
    faceShape: {
      id: p.faceShape.id,
      confidence: clamp01(p.faceShape.confidence),
      scores: p.faceShape.scores,
      metrics: p.faceShape.metrics,
    },
    skinTone: {
      id: p.skinTone.id,
      confidence: clamp01(p.skinTone.confidence),
      hex: typeof p.skinTone.hex === 'string' ? p.skinTone.hex : undefined,
      lab,
      ita: typeof p.skinTone.ita === 'number' ? p.skinTone.ita : undefined,
    },
    undertone: {
      id: p.undertone.id,
      confidence: clamp01(p.undertone.confidence),
      hueAngle: typeof p.undertone.hueAngle === 'number' ? p.undertone.hueAngle : undefined,
    },
    quality: p.quality
      ? {
          score: clamp01(p.quality.score),
          issues,
          yaw: typeof p.quality.yaw === 'number' ? p.quality.yaw : undefined,
          faceWidthRatio: typeof p.quality.faceWidthRatio === 'number' ? p.quality.faceWidthRatio : undefined,
          skinLightness: typeof p.quality.skinLightness === 'number' ? p.quality.skinLightness : undefined,
          lightImbalance: typeof p.quality.lightImbalance === 'number' ? p.quality.lightImbalance : undefined,
        }
      : { score: 0, issues: [] },
  };
}

/**
 * Tightened trust thresholds:
 *   - Face shape: quality ≥ 0.65 AND conf ≥ 0.50 AND NOT turned AND |yaw| < 0.15
 *     (a face that's 4× past the turn threshold can't have a reliable shape)
 *   - Skin tone:  quality ≥ 0.65 AND no bad light (dark/overexposed/uneven) AND conf ≥ 0.50
 *     (uneven_light now disqualifies — a 30 L* imbalance is a shadow, not skin colour)
 *   - Undertone:  quality ≥ 0.65 AND NOT turned AND conf ≥ 0.55
 */
function computeVisionTrust(v: NormalizedMediaPipeData | null): VisionTrust {
  if (!v) return { trustFaceShape: false, trustSkinTone: false, trustUndertone: false };
  const q = v.quality?.score ?? 0;
  const issues = v.quality?.issues ?? [];
  const badLight = issues.includes('too_dark')
                || issues.includes('overexposed')
                || issues.includes('uneven_light');
  const turned = issues.includes('face_turned');
  const yaw = v.quality?.yaw;

  return {
    trustFaceShape:
      q >= 0.65 &&
      (v.faceShape.confidence ?? 0) >= 0.50 &&
      !turned &&
      (typeof yaw !== 'number' || Math.abs(yaw) < 0.15),
    trustSkinTone:
      q >= 0.65 &&
      !badLight &&
      (v.skinTone.confidence ?? 0) >= 0.50,
    trustUndertone:
      q >= 0.65 &&
      !turned &&
      (v.undertone.confidence ?? 0) >= 0.55,
  };
}

function formatVisionBlock(v: NormalizedMediaPipeData | null, trust: VisionTrust): string {
  if (!v) {
    return `No pre-measured data available. Infer skin tone, undertone and face shape from the photo using Indian skin-tone heuristics (warm/golden and olive undertones dominate; never recommend cool/pink/ash bases unless the photo clearly shows cool undertones).`;
  }
  const pct = (x?: number) => `${Math.round((x ?? 0) * 100)}%`;
  const issues = (v.quality?.issues ?? []).length ? v.quality!.issues!.join(', ') : 'none';
  const qScore = Math.round((v.quality?.score ?? 0) * 100);

  let shapeDetail = '';
  if (!trust.trustFaceShape && v.faceShape.scores) {
    const top = Object.entries(v.faceShape.scores)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, s]) => `${k} ${(s * 100).toFixed(0)}%`)
      .join(', ');
    shapeDetail += `\n  Ambiguous between: ${top}`;
    const m = v.faceShape.metrics;
    if (m && typeof m.lengthToWidth === 'number' && typeof m.jawToCheek === 'number') {
      shapeDetail += `\n  Ratios: length/width=${m.lengthToWidth}, jaw/cheek=${m.jawToCheek}, forehead/cheek=${m.foreheadToCheek}, chin/jaw=${m.chinToJaw}`;
    }
  }

  return `Measured on-device (MediaPipe Face Landmarker) BEFORE this request. These are measurements, NOT guesses.

- Face shape:   ${v.faceShape.id}     (confidence ${pct(v.faceShape.confidence)})${shapeDetail}
- Skin tone:    ${v.skinTone.id}     (confidence ${pct(v.skinTone.confidence)})${v.skinTone.hex ? `  measured hex ${v.skinTone.hex}` : ''}${typeof v.skinTone.ita === 'number' ? `  ITA ${v.skinTone.ita}` : ''}
- Undertone:    ${v.undertone.id}     (confidence ${pct(v.undertone.confidence)})${typeof v.undertone.hueAngle === 'number' ? `  hue ${v.undertone.hueAngle}°` : ''}
- Photo quality: ${qScore}/100 — issues: ${issues}

TRUST FLAGS (server-computed):
- Face shape: ${trust.trustFaceShape  ? 'TRUSTED — copy into preferences.faceShapeId AND analysis.faceShape exactly; do NOT override.' : 'LOW CONFIDENCE — use the ratios above as a guide but choose the shape that best matches the visible photo.'}
- Skin tone:  ${trust.trustSkinTone   ? 'TRUSTED — copy into preferences.skinToneId AND analysis.skinTone exactly.' : 'LOW CONFIDENCE — you may override if the photo disagrees.'}
- Undertone:  ${trust.trustUndertone  ? 'TRUSTED — use as basis for foundation / lip / blush shade reasoning.' : 'LOW CONFIDENCE — confirm visually.'}`;
}

/* -------------------------------------------------------------------------- */
/* Prompt                                                                     */
/* -------------------------------------------------------------------------- */

function buildAnalysisPrompt(vision: NormalizedMediaPipeData | null, trust: VisionTrust): string {
  const list = (arr: readonly any[], fn: (x: any) => string) => arr.map(fn).join('\n');

  const occasions  = list(makeupLookConfig.occasions,  (o: any) => `- ${o.id}: ${o.name} (${o.description ?? ''})`);
  const skinTones  = list(makeupLookConfig.skinTones,  (s: any) => `- ${s.id}: ${s.label}`);
  const faceShapes = list(makeupLookConfig.faceShapes, (f: any) => `- ${f.id}: ${f.label}`);
  const finishes   = list(makeupLookConfig.finishes,   (f: any) => `- ${f.id}: ${f.label} (keywords: ${(f.keywords || []).join(', ')})`);
  const coverages  = list(makeupLookConfig.coverages,  (c: any) => `- ${c.id}: ${c.label}`);
  const vibes      = list(makeupLookConfig.vibes,      (v: any) => `- ${v.id}: ${v.label} (keywords: ${(v.keywords || []).join(', ')})`);
  const durations  = list(makeupLookConfig.durations,  (d: any) => `- ${d.id}: ${d.label}`);
  const budgets    = list(makeupLookConfig.budgets,    (b: any) => `- ${b.id}: ${b.label}`);
  const categories = list(makeupLookConfig.categories, (c: any) => `- ${c.id}: ${c.label} — ${c.description ?? ''}`);

  return `
You are a makeup-look recommendation assistant for a beauty salon in Patna, Bihar (India).

Your task is STYLE DISCOVERY ONLY.
Analyse the visible features in the uploaded selfie.
Do NOT diagnose skin conditions, pigmentation disorders or medical problems.
Do NOT make medical claims.

====================================================================
NON-FACE PHOTO HANDLING
====================================================================
If the photograph does NOT clearly show a human face, return:

{ "preferences": {}, "analysis": { "confidence": 0 } }

and nothing else. Do not guess.

====================================================================
PRE-MEASURED FACE DATA (from on-device MediaPipe, before this call)
====================================================================
${formatVisionBlock(vision, trust)}

====================================================================
BIHAR / NORTH-INDIA STYLING RULES (MANDATORY)
====================================================================
- Patna summers are hot & humid (Apr–Sep). Prefer HD or matte finishes
  for outdoor / non-AC occasions; dewy finishes only for AC indoor
  evening events.
- Indian skin typically carries warm / golden or olive undertones.
  NEVER recommend cool / pink / ash bases unless undertone is marked
  TRUSTED cool above.
- Recommend foundations & primers that resist oxidation — "turning
  grey" is the #1 client complaint in Patna.
- For dusky / deep skin tones, recommend gold / bronze / copper
  highlighters — never silver / iridescent-white.
- Bridal / Haldi / Mehendi / Sangeet references assume traditional
  Indian wear (saree, lehenga, salwar).

====================================================================
REQUIRED OUTPUT FIELDS (always populate)
====================================================================
- "analysis.suggestedStyles" → 2–4 human-readable style names
- "analysis.suggestedColors" → 2–4 makeup colour names that flatter the
                               measured skin tone and warm/olive undertone

These are DIFFERENT from "preferences":
  - preferences describe what the photo / measurement says
  - suggested* describe what COULD suit them (be helpful)

====================================================================
HOW TO INFER EACH FIELD
====================================================================
- If a field above is marked TRUSTED, copy that exact value into both
  "preferences.<field>" and "analysis.<field>". Do not second-guess.
- If a field is LOW CONFIDENCE, you may override with your own visual
  read; the server will respect a well-reasoned override.
- Always return richer descriptive fields even when the geometry is
  TRUSTED: currentLook, visibleFeatures, suggestedColors, suggestedStyles.

Visible in the photo — infer with HIGH confidence:
  - currentLook     (bare / light / full — short description)
  - visibleFeatures (array of 1–4 short visual observations)

Reasonable inference — infer with MEDIUM confidence:
  - finishId   (oily→matte, dry→dewy, normal→hd, humid outdoor→hd)
  - coverageId (bare→light, light→medium, full→full)
  - vibeId     (based on current look)

Do NOT guess unless strongly implied:
  - occasionId, durationId, budgetId, categoryId
The server fills any omitted preference with a safe default.

====================================================================
CONTROLLED LISTS — CHOOSE IDs ONLY FROM THESE
====================================================================
OCCASIONS:
${occasions}

SKIN TONES:
${skinTones}

FACE SHAPES:
${faceShapes}

FINISHES:
${finishes}

COVERAGES:
${coverages}

VIBES:
${vibes}

DURATIONS:
${durations}

BUDGETS:
${budgets}

CATEGORIES:
${categories}

====================================================================
OUTPUT FORMAT (return ONLY valid JSON, no markdown fences, no commentary)
====================================================================
{
  "preferences": {
    "occasionId": "...", "skinToneId": "...", "faceShapeId": "...",
    "finishId": "...", "coverageId": "...", "vibeId": "...",
    "durationId": "...", "budgetId": "...", "categoryId": "..."
  },
  "analysis": {
    "skinTone": "medium", "undertone": "warm", "faceShape": "oval",
    "currentLook": "...", "visibleFeatures": ["...", "..."],
    "suggestedColors": ["...", "..."], "suggestedStyles": ["...", "..."],
    "suggestedFinish": "...", "confidence": 0
  }
}

Rules:
1. Never invent an ID — use the controlled lists above.
2. Omit any PREFERENCE you cannot infer (server fills defaults).
3. NEVER omit "suggestedStyles" or "suggestedColors".
4. confidence: 0–100. Use 0 only for non-face photos.
5. visibleFeatures / currentLook: short, positive, non-medical.
6. Do not mention dermatology or skin disorders.
7. Do not recommend a specific service by name or price.
8. Return ONLY the JSON object. No prose, no markdown, no backticks.
`;
}

/* -------------------------------------------------------------------------- */
/* Analysis cleaning                                                          */
/* -------------------------------------------------------------------------- */

function cleanAnalysis(raw: Record<string, unknown>): AIAnalysisResult['analysis'] {
  const out: AIAnalysisResult['analysis'] = {};
  if (isValidString(raw.skinTone))        out.skinTone = raw.skinTone;
  if (isValidString(raw.undertone))       out.undertone = raw.undertone;
  if (isValidString(raw.faceShape))       out.faceShape = raw.faceShape;
  if (isValidString(raw.currentLook))     out.currentLook = raw.currentLook;
  if (isValidString(raw.suggestedFinish)) out.suggestedFinish = raw.suggestedFinish;
  if (typeof raw.confidence === 'number') {
    out.confidence = Math.max(0, Math.min(100, Math.round(raw.confidence)));
  }
  const arr = (v: unknown, max: number) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max) : undefined;
  const vf = arr(raw.visibleFeatures, 6); if (vf) out.visibleFeatures = vf;
  const sc = arr(raw.suggestedColors, 4); if (sc) out.suggestedColors = sc;
  const ss = arr(raw.suggestedStyles, 4); if (ss) out.suggestedStyles = ss;
  return out;
}

/* -------------------------------------------------------------------------- */
/* Route handler                                                              */
/* -------------------------------------------------------------------------- */

export async function POST(request: NextRequest) {
  try {
    const rateLimit = checkAIRateLimit(request);
    if (!rateLimit.allowed) return rateLimit.response!;

    const formData = await request.formData();
    const upload = await parseImageUpload(formData, makeupLookConfig.aiAnalysis, 'Please upload a selfie.');
    if (!upload.ok) return upload.response;
    const vision = parseVisionPayload(formData);
    const trust = computeVisionTrust(vision);

    const run = await runGeminiAnalysis({
      tag: 'ai-makeup-analysis',
      label: 'Makeup',
      prompt: buildAnalysisPrompt(vision, trust),
      mimeType: upload.mimeType,
      base64: upload.base64,
    });
    if (!run.ok) return run.response;
    const parsed = run.parsed;

    const rawPreferences = parsed.preferences;
    const rawAnalysis = parsed.analysis;

    const analysis = rawAnalysis && typeof rawAnalysis === 'object'
      ? cleanAnalysis(rawAnalysis as Record<string, unknown>) : {};

    const looksLikeNonFacePhoto =
      analysis.confidence === 0 &&
      !analysis.skinTone && !analysis.faceShape && !analysis.currentLook &&
      (!analysis.suggestedColors || analysis.suggestedColors.length === 0) &&
      (!analysis.suggestedStyles || analysis.suggestedStyles.length === 0);

    if (looksLikeNonFacePhoto) {
      return NextResponse.json(
        { success: false, message: 'We could not see your face clearly. Please upload a well-lit, front-facing selfie.' },
        { status: 422 },
      );
    }

    const partialPreferences =
      rawPreferences && typeof rawPreferences === 'object'
        ? cleanPreferences(rawPreferences as Record<string, unknown>) : {};

    /* Server-authoritative vision override */
    if (vision) {
      if (trust.trustSkinTone)  partialPreferences.skinToneId  = vision.skinTone.id;
      if (trust.trustFaceShape) partialPreferences.faceShapeId = vision.faceShape.id;

      if (trust.trustSkinTone)  analysis.skinTone  = vision.skinTone.id;
      if (trust.trustFaceShape) analysis.faceShape = vision.faceShape.id;
      if (trust.trustUndertone) analysis.undertone = vision.undertone.id;
    }

    const preferences = ensureCompletePreferences(partialPreferences);

    if (!analysis.suggestedStyles?.length || !analysis.suggestedColors?.length) {
      const derived = buildSuggestionsFromPreferences(preferences);
      if (!analysis.suggestedStyles?.length) analysis.suggestedStyles = derived.suggestedStyles;
      if (!analysis.suggestedColors?.length) analysis.suggestedColors = derived.suggestedColors;
    }

    if (process.env.NODE_ENV !== 'production') {
      console.info('[ai-makeup-analysis] vision →', vision
        ? {
            face: { id: vision.faceShape.id, conf: vision.faceShape.confidence },
            skin: { id: vision.skinTone.id,  conf: vision.skinTone.confidence },
            undertone: { id: vision.undertone.id, conf: vision.undertone.confidence },
            quality: vision.quality,
            trust,
          }
        : 'none');
    }

    const response: AIAnalysisResult = { preferences, analysis };
    return NextResponse.json({ success: true, ...response });
  } catch (error) {
    console.error('[ai-makeup-analysis] Unhandled error:', error);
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
