// src/data/makeup/makeupLookData.ts
import makeupLookConfigJson from '../../../public/makeup_look_config.json';

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export interface MakeupLookPreferences {
  occasionId: string;   // anchor
  skinToneId: string;
  faceShapeId: string;
  finishId: string;
  coverageId: string;
  vibeId: string;
  durationId: string;
  budgetId: string;
  categoryId: string;
}

export type MakeupOption = {
  id: string;
  name?: string;
  label?: string;
  hex?: string;
  family?: string;
  emoji?: string;
  description?: string;
  keywords?: string[];
};

export type AIAnalysisConfig = {
  enabled: boolean;
  endpoint: string;
  maxFileSizeMB: number;
  acceptedTypes: string[];
  maxRecommendations: number;
  disclaimer: string;
  requiresConsent?: boolean;
  consentText?: string;
  clientVision?: {
    enabled: boolean;
    required: boolean;
    provider: string;
    sendRawLandmarks: boolean;
    sendDerivedMetrics: boolean;
  };
  privacy?: {
    photoSentToGemini: boolean;
    rawPhotoStoredInSupabase: boolean;
    consentRequiredBeforeUpload: boolean;
  };
};

export const makeupLookConfig = makeupLookConfigJson as {
  version: number;
  enabled: boolean;
  branding: {
    title: string; subtitle: string; badge: string;
    resultTitle: string; resultSubtitle: string;
  };
  tools: Record<string, { enabled: boolean; title: string; subtitle: string; icon: string }>;
  occasions: MakeupOption[];
  skinTones: MakeupOption[];
  faceShapes: MakeupOption[];
  finishes: MakeupOption[];
  coverages: MakeupOption[];
  vibes: MakeupOption[];
  durations: MakeupOption[];
  budgets: MakeupOption[];
  categories: MakeupOption[];
  scoring: Record<string, number>;
  recommendation: {
    minimumScore: number;
    maximumResults: number;
    excludeServiceSlugs: string[];
  };
  aiAnalysis: AIAnalysisConfig;
};

/* -------------------------------------------------------------------------- */
/* Defaults                                                                   */
/* -------------------------------------------------------------------------- */

export const DEFAULT_MAKEUP_LOOK: MakeupLookPreferences = {
  occasionId: 'party',
  skinToneId: 'medium',
  faceShapeId: 'oval',
  finishId: 'hd',
  coverageId: 'medium',
  vibeId: 'elegant',
  durationId: 'all-day',
  budgetId: 'mid',
  categoryId: 'special-occassions',
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

export function getSelectedOccasion(
  prefs: MakeupLookPreferences,
): MakeupOption | undefined {
  return makeupLookConfig.occasions.find(o => o.id === prefs.occasionId);
}

export function getLabel(options: readonly MakeupOption[], id: string): string {
  const o = options.find(x => x.id === id);
  return o?.label ?? o?.name ?? id;
}

export function getLookTitle(prefs: MakeupLookPreferences): string {
  const occ = getSelectedOccasion(prefs);
  const occName = occ?.name ?? 'Custom';
  const vibe = getLabel(makeupLookConfig.vibes, prefs.vibeId);
  return `${occName} • ${vibe}`;
}

export function getLookDescription(prefs: MakeupLookPreferences): string {
  const occ = getSelectedOccasion(prefs);
  const finish = makeupLookConfig.finishes.find(f => f.id === prefs.finishId);
  const coverage = makeupLookConfig.coverages.find(c => c.id === prefs.coverageId);
  const duration = makeupLookConfig.durations.find(d => d.id === prefs.durationId);

  const parts: string[] = [];
  if (occ?.name)         parts.push(`${occ.name.toLowerCase()} look`);
  if (finish?.label)     parts.push(`${finish.label.toLowerCase()} finish`);
  if (coverage?.label)   parts.push(`${coverage.label.toLowerCase()} coverage`);
  if (duration?.label)   parts.push(`${duration.label.toLowerCase()} wear`);

  if (parts.length === 0) return 'Your look will be personalised by our artists.';
  return parts.join(' • ') + '.';
}

/* -------------------------------------------------------------------------- */
/* Recommender                                                                */
/* -------------------------------------------------------------------------- */

function haystack(service: any): string {
  const parts = [
    service?.title,
    service?.shortDescription,
    service?.description,
    service?.category,
    service?.categorySlug,
    service?.eventCategory,
    ...(service?.benefits || []),
    ...(service?.idealFor || []),
    ...(service?.targetAudience || []),
    ...(service?.seoKeywords || []),
    ...(service?.keyIngredients || []),
    ...(service?.seasonalTags || []),
    ...(service?.whatsIncluded || []),
  ];
  return parts.filter(Boolean).join(' ').toLowerCase();
}

function keywordHit(hay: string, keywords: string[] | undefined): boolean {
  if (!keywords || keywords.length === 0) return false;
  return keywords.some(k => hay.includes(k.toLowerCase()));
}

function priceToBudgetTier(price: number): 'budget' | 'mid' | 'premium' | 'luxury' {
  if (price < 1500) return 'budget';
  if (price < 3000) return 'mid';
  if (price < 6000) return 'premium';
  return 'luxury';
}

export function getRecommendedServices(
  services: any[],
  prefs: MakeupLookPreferences,
): any[] {
  if (!Array.isArray(services) || services.length === 0) return [];

  const score = makeupLookConfig.scoring;
  const excl = new Set(makeupLookConfig.recommendation.excludeServiceSlugs);
  const minScore = makeupLookConfig.recommendation.minimumScore;
  const maxResults = makeupLookConfig.recommendation.maximumResults;

  const occasion = makeupLookConfig.occasions.find(o => o.id === prefs.occasionId);
  const skinTone = makeupLookConfig.skinTones.find(s => s.id === prefs.skinToneId);
  const faceShape = makeupLookConfig.faceShapes.find(f => f.id === prefs.faceShapeId);
  const finish = makeupLookConfig.finishes.find(f => f.id === prefs.finishId);
  const coverage = makeupLookConfig.coverages.find(c => c.id === prefs.coverageId);
  const vibe = makeupLookConfig.vibes.find(v => v.id === prefs.vibeId);
  const duration = makeupLookConfig.durations.find(d => d.id === prefs.durationId);
  const budget = makeupLookConfig.budgets.find(b => b.id === prefs.budgetId);
  const category = makeupLookConfig.categories.find(c => c.id === prefs.categoryId);

  const scored = services
    .filter(s => s && s.slug && !excl.has(s.slug))
    .map(service => {
      const hay = haystack(service);
      let s = 0;

      if (keywordHit(hay, occasion?.keywords))  s += score.occasion ?? 12;
      if (keywordHit(hay, skinTone?.keywords))  s += score.skinTone ?? 5;
      if (keywordHit(hay, faceShape?.keywords)) s += score.faceShape ?? 4;
      if (keywordHit(hay, finish?.keywords))    s += score.finish ?? 10;
      if (keywordHit(hay, coverage?.keywords))  s += score.coverage ?? 7;
      if (keywordHit(hay, vibe?.keywords))      s += score.vibe ?? 9;
      if (keywordHit(hay, duration?.keywords))  s += score.duration ?? 6;
      if (keywordHit(hay, budget?.keywords))    s += score.budget ?? 6;
      if (keywordHit(hay, category?.keywords))  s += score.category ?? 8;

      if (category) {
        const catLabel = (category.label ?? '').toLowerCase();
        const jsonCat = (service.category ?? '').toLowerCase();
        if (jsonCat === catLabel) s += 5;
      }

      if (typeof service.price === 'number') {
        const tier = priceToBudgetTier(service.price);
        if (tier === prefs.budgetId) s += 4;
      }

      if (service.isBestSeller) s += score.bestSeller ?? 4;
      if (service.isTrending)   s += score.trending   ?? 3;
      if (service.isHomepage)   s += score.homepage   ?? 2;
      if (service.isPopular)    s += score.popular    ?? 2;

      if (typeof service.rating === 'number') {
        s += Math.round((service.rating - 4) * (score.rating ?? 2));
      }
      if (typeof service.reviewCount === 'number') {
        s += Math.min(Math.round(service.reviewCount / 60), score.reviewCount ?? 3);
      }
      if (typeof service.bookingCount === 'number') {
        s += Math.min(Math.round(service.bookingCount / 60), score.bookingCount ?? 3);
      }

      return { service, s };
    })
    .filter(x => x.s >= minScore)
    .sort((a, b) => b.s - a.s)
    .slice(0, maxResults)
    .map(x => x.service);

  if (scored.length === 0) {
    return services
      .filter(s => s && s.slug && !excl.has(s.slug))
      .sort((a, b) => (b.bookingCount || 0) - (a.bookingCount || 0))
      .slice(0, maxResults);
  }

  return scored;
}

/* -------------------------------------------------------------------------- */
/* Compatibility helpers                                                      */
/* -------------------------------------------------------------------------- */

export function mergeWithDefaults(
  partial?: Partial<MakeupLookPreferences>,
): MakeupLookPreferences {
  return { ...DEFAULT_MAKEUP_LOOK, ...(partial ?? {}) };
}

export const MAKEUP_MAPPING = {
  occasionToId: (event: string): string => {
    const needle = event.toLowerCase();
    return (
      makeupLookConfig.occasions.find(o => o.id === needle || (o.keywords ?? []).includes(needle))?.id ??
      DEFAULT_MAKEUP_LOOK.occasionId
    );
  },
};
