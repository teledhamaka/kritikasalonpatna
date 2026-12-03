// src/data/skin/skinLookData.ts
import skinLookConfigJson from '../../../public/skin_look_config.json';

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export interface SkinLookPreferences {
  skinTypeId: string;
  concernId: string;
  ageGroupId: string;
  goalId: string;
  areaId: string;
  intensityId: string;
  frequencyId: string;
  categoryId: string;
}

export type SkinOption = {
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
  requiresConsent: boolean;
  consentText: string;
  clientVision: {
    enabled: boolean;
    required: boolean;
    provider: string;
    sendRawLandmarks: boolean;
    sendDerivedMetrics: boolean;
  };
  privacy: {
    photoSentToGemini: boolean;
    rawPhotoStoredInSupabase: boolean;
    consentRequiredBeforeUpload: boolean;
  };
};

export const skinLookConfig = skinLookConfigJson as {
  version: number;
  enabled: boolean;
  branding: {
    title: string; subtitle: string; badge: string;
    resultTitle: string; resultSubtitle: string;
  };
  tools: Record<string, { enabled: boolean; title: string; subtitle: string; icon: string }>;
  skinTypes: SkinOption[];
  concerns: SkinOption[];
  ageGroups: SkinOption[];
  goals: SkinOption[];
  areas: SkinOption[];
  intensities: SkinOption[];
  frequencies: SkinOption[];
  categories: SkinOption[];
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

export const DEFAULT_SKIN_LOOK: SkinLookPreferences = {
  skinTypeId: 'combination',
  concernId: 'dullness',
  ageGroupId: 'late20s',
  goalId: 'glow',
  areaId: 'face',
  intensityId: 'moderate',
  frequencyId: 'monthly',
  categoryId: 'facial-spa',
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

export function getSelectedSkinType(prefs: SkinLookPreferences): SkinOption | undefined {
  return skinLookConfig.skinTypes.find(s => s.id === prefs.skinTypeId);
}

export function getLabel(options: readonly SkinOption[], id: string): string {
  const o = options.find(x => x.id === id);
  return o?.label ?? o?.name ?? id;
}

export function getLookTitle(prefs: SkinLookPreferences): string {
  const type = getSelectedSkinType(prefs);
  const typeName = type?.name ?? 'Balanced';
  const goal = getLabel(skinLookConfig.goals, prefs.goalId);
  return `${typeName} • ${goal}`;
}

/**
 * Concatenates a readable description of the resolved preferences.
 * Every optional field is guarded so TypeScript is satisfied and the
 * output is always a non-empty string.
 */
export function getProtocolDescription(prefs: SkinLookPreferences): string {
  const type      = getSelectedSkinType(prefs);
  const concern   = skinLookConfig.concerns.find(c => c.id === prefs.concernId);
  const goal      = skinLookConfig.goals.find(g => g.id === prefs.goalId);
  const intensity = skinLookConfig.intensities.find(i => i.id === prefs.intensityId);
  const freq      = skinLookConfig.frequencies.find(f => f.id === prefs.frequencyId);

  const typeName       = type?.name ?? '';
  const typeDesc       = type?.description ?? '';
  const concernLabel   = concern?.label ?? '';
  const goalLabel      = goal?.label ?? '';
  const intensityLabel = intensity?.label ?? '';
  const freqLabel      = freq?.label ?? '';

  const parts: string[] = [];

  if (typeName)       parts.push(`your ${typeName.toLowerCase()} skin`);
  if (typeDesc)       parts.push(typeDesc.toLowerCase());
  if (concernLabel)   parts.push(`main concern: ${concernLabel.toLowerCase()}`);
  if (goalLabel)      parts.push(`goal: ${goalLabel.toLowerCase()}`);
  if (intensityLabel) parts.push(`${intensityLabel.toLowerCase()} intensity protocol`);
  if (freqLabel)      parts.push(`scheduled ${freqLabel.toLowerCase()}`);

  if (parts.length === 0) return 'Your protocol will be personalised by our experts.';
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
  ];
  return parts.filter(Boolean).join(' ').toLowerCase();
}

function keywordHit(hay: string, keywords: string[] | undefined): boolean {
  if (!keywords || keywords.length === 0) return false;
  return keywords.some(k => hay.includes(k.toLowerCase()));
}

/**
 * Returns the top-N services matching the preferences, drawn from the passed
 * service array (usually `skin_services.json`).
 * Never returns an empty array if the source has at least one eligible service.
 */
export function getRecommendedServices(
  services: any[],
  prefs: SkinLookPreferences,
): any[] {
  if (!Array.isArray(services) || services.length === 0) return [];

  const score     = skinLookConfig.scoring;
  const excl      = new Set(skinLookConfig.recommendation.excludeServiceSlugs);
  const minScore  = skinLookConfig.recommendation.minimumScore;
  const maxResults = skinLookConfig.recommendation.maximumResults;

  const skinType  = skinLookConfig.skinTypes.find(s => s.id === prefs.skinTypeId);
  const concern   = skinLookConfig.concerns.find(c => c.id === prefs.concernId);
  const goal      = skinLookConfig.goals.find(g => g.id === prefs.goalId);
  const ageGroup  = skinLookConfig.ageGroups.find(a => a.id === prefs.ageGroupId);
  const area      = skinLookConfig.areas.find(a => a.id === prefs.areaId);
  const intensity = skinLookConfig.intensities.find(i => i.id === prefs.intensityId);
  const frequency = skinLookConfig.frequencies.find(f => f.id === prefs.frequencyId);
  const category  = skinLookConfig.categories.find(c => c.id === prefs.categoryId);

  const scored = services
    .filter(s => s && s.slug && !excl.has(s.slug))
    .map(service => {
      const hay = haystack(service);
      let s = 0;

      if (keywordHit(hay, skinType?.keywords))  s += score.skinType  ?? 10;
      if (keywordHit(hay, concern?.keywords))   s += score.concern   ?? 10;
      if (keywordHit(hay, goal?.keywords))      s += score.goal      ?? 8;
      if (keywordHit(hay, ageGroup?.keywords))  s += score.ageGroup  ?? 5;
      if (keywordHit(hay, area?.keywords))      s += score.area      ?? 6;
      if (keywordHit(hay, intensity?.keywords)) s += score.intensity ?? 6;
      if (keywordHit(hay, frequency?.keywords)) s += score.frequency ?? 5;
      if (keywordHit(hay, category?.keywords))  s += score.category  ?? 6;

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

export function mergeWithDefaults(partial?: Partial<SkinLookPreferences>): SkinLookPreferences {
  return { ...DEFAULT_SKIN_LOOK, ...(partial ?? {}) };
}

export const SKIN_MAPPING = {
  skinTypeToId: (skinType: string): string =>
    skinLookConfig.skinTypes.find(s => s.id === skinType)?.id ?? DEFAULT_SKIN_LOOK.skinTypeId,

  concernToId: (concern: string): string => {
    const needle = concern.toLowerCase();
    return (
      skinLookConfig.concerns.find(c => (c.label ?? '').toLowerCase().includes(needle))?.id ??
      DEFAULT_SKIN_LOOK.concernId
    );
  },

  ageToId: (age: number | null): string => {
    if (age == null) return DEFAULT_SKIN_LOOK.ageGroupId;
    if (age < 20) return 'teen';
    if (age <= 25) return 'early20s';
    if (age <= 30) return 'late20s';
    if (age <= 35) return 'early30s';
    if (age <= 40) return 'late30s';
    return '40plus';
  },
};
