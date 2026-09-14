// src/data/hair/hairLookData.ts

import config from '../../../public/hair_look_config.json';

export type HairLookConfig = typeof config;

export type HairLookPreferences = {
  colourId: string;
  occasionId: string;
  outfitId: string;
  vibeId: string;
  lengthId: string;
  finishId: string;
  shapeId: string;
  harmonyId: string;
};

export const hairLookConfig = config as HairLookConfig;

export const DEFAULT_HAIR_LOOK: HairLookPreferences = {
  colourId:   hairLookConfig.colours[1]?.id    ?? 'chocolate-brown',
  occasionId: hairLookConfig.occasions[0]?.id  ?? 'everyday',
  outfitId:   hairLookConfig.outfits[4]?.id    ?? 'casual',
  vibeId:     hairLookConfig.vibes[2]?.id      ?? 'elegant',
  lengthId:   hairLookConfig.lengths[1]?.id    ?? 'medium',
  finishId:   hairLookConfig.finishes[0]?.id   ?? 'straight',
  shapeId:    hairLookConfig.shapes[1]?.id     ?? 'layers',
  harmonyId:  hairLookConfig.harmonies[0]?.id  ?? 'global',
};

export function normalizeLookText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function addArrayValue(values: string[], value: unknown): void {
  if (typeof value === 'string') { values.push(value); return; }
  if (Array.isArray(value)) {
    value.forEach(item => {
      if (typeof item === 'string') values.push(item);
    });
  }
}

export function getServiceSearchText(service: unknown): string {
  if (!service || typeof service !== 'object') return '';
  const record = service as Record<string, unknown>;
  const values: string[] = [];

  const fields = [
    'id','title','slug','category','categorySlug','primaryCategory',
    'secondaryCategories','eventCategory','description','shortDescription',
    'tags','features','suitableFor','notSuitableFor','hairType','hairTexture',
    'hairLength','hairConcern','colorFamily','finish','style',
    'maintenanceLevel','targetAudience','idealFor','benefits','keyIngredients',
    'whatsIncluded','whatsNotIncluded','seasonalTags','seoKeywords',
  ];

  fields.forEach(field => addArrayValue(values, record[field]));

  return normalizeLookText(values.join(' '));
}

function containsAny(text: string, keywords: readonly string[]): boolean {
  return keywords.some(keyword =>
    text.includes(normalizeLookText(keyword))
  );
}

function getOptionKeywords(
  collection: readonly { id: string; keywords?: readonly string[] }[],
  id: string,
): readonly string[] {
  const option = collection.find(item => item.id === id);
  return option?.keywords ?? [];
}

function getColour(colourId: string) {
  return hairLookConfig.colours.find(colour => colour.id === colourId);
}

export function getSelectedColour(preferences: HairLookPreferences) {
  return getColour(preferences.colourId);
}

export function getSelectedOptionLabel(
  collection: readonly { id: string; label: string }[],
  id: string,
): string {
  return collection.find(item => item.id === id)?.label ?? id;
}

export function getColourScore(
  serviceText: string,
  preferences: HairLookPreferences,
): number {
  const colour = getColour(preferences.colourId);
  if (!colour) return 0;

  let score = 0;
  const family = normalizeLookText(colour.family);
  const colourName = normalizeLookText(colour.name);

  if (serviceText.includes(colourName)) score += hairLookConfig.scoring.exactColour;
  if (serviceText.includes(family))     score += hairLookConfig.scoring.colourFamily;

  if (containsAny(serviceText, colour.keywords ?? [])) {
    score += hairLookConfig.scoring.exactColour;
  }

  const harmonyFamilies =
    hairLookConfig.colourHarmonyFamilies as Record<string, readonly string[]>;

  const compatibleFamilies = harmonyFamilies[colour.family] ?? [];

  if (compatibleFamilies.some(familyName =>
    serviceText.includes(normalizeLookText(familyName))
  )) {
    score += hairLookConfig.scoring.compatibleColour;
  }

  return score;
}

export function scoreServiceForLook(
  service: unknown,
  preferences: HairLookPreferences,
): number {
  if (!service || typeof service !== 'object') return -999;
  const record = service as Record<string, unknown>;

  const category     = typeof record.category     === 'string' ? record.category     : '';
  const categorySlug = typeof record.categorySlug === 'string' ? record.categorySlug : '';
  const id           = typeof record.id           === 'string' ? record.id           : '';

  const recommendationConfig = hairLookConfig.recommendation;

  if (
    recommendationConfig.excludeCategories.some(excluded =>
      normalizeLookText(category) === normalizeLookText(excluded) ||
      normalizeLookText(categorySlug) === normalizeLookText(excluded)
    )
  ) return -999;

  if (recommendationConfig.excludeServiceIds.includes(id)) return -999;

  const text = getServiceSearchText(service);
  if (!text) return -999;

  let score = 0;

  if (containsAny(text, getOptionKeywords(hairLookConfig.occasions, preferences.occasionId)))
    score += hairLookConfig.scoring.occasion;

  if (containsAny(text, getOptionKeywords(hairLookConfig.outfits, preferences.outfitId)))
    score += hairLookConfig.scoring.outfit;

  if (containsAny(text, getOptionKeywords(hairLookConfig.vibes, preferences.vibeId)))
    score += hairLookConfig.scoring.vibe;

  if (containsAny(text, getOptionKeywords(hairLookConfig.finishes, preferences.finishId)))
    score += hairLookConfig.scoring.finish;

  if (containsAny(text, getOptionKeywords(hairLookConfig.lengths, preferences.lengthId)))
    score += hairLookConfig.scoring.length;

  if (containsAny(text, getOptionKeywords(hairLookConfig.shapes, preferences.shapeId)))
    score += hairLookConfig.scoring.shape;

  score += getColourScore(text, preferences);

  if (record.isBestSeller === true) score += hairLookConfig.scoring.bestSeller;
  if (record.isTrending   === true) score += hairLookConfig.scoring.trending;
  if (record.isPopular    === true) score += hairLookConfig.scoring.popular;

  const rating = typeof record.rating === 'number' ? record.rating : 0;
  if (rating >= 4.8) score += hairLookConfig.scoring.rating;

  const bookingCount =
    typeof record.bookingCount === 'number' ? record.bookingCount : 0;
  if (bookingCount >= 100) score += hairLookConfig.scoring.bookingCount;

  return score;
}

export function getRecommendedServices<T>(
  services: T[],
  preferences: HairLookPreferences,
): T[] {
  const scored = services
    .map(service => ({
      service,
      score: scoreServiceForLook(service, preferences),
    }))
    .filter(item => item.score >= hairLookConfig.recommendation.minimumScore)
    .sort((a, b) => b.score - a.score);

  const unique: T[] = [];
  const seen = new Set<string>();

  for (const item of scored) {
    const record = item.service as Record<string, unknown>;
    const key =
      typeof record.id   === 'string' ? record.id   :
      typeof record.slug === 'string' ? record.slug : String(unique.length);

    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item.service);

    if (unique.length >= hairLookConfig.recommendation.maximumResults) break;
  }

  return unique;
}

export function getLookTitle(preferences: HairLookPreferences): string {
  const colour   = getSelectedColour(preferences);
  const vibe     = getSelectedOptionLabel(hairLookConfig.vibes,     preferences.vibeId);
  const occasion = getSelectedOptionLabel(hairLookConfig.occasions, preferences.occasionId);

  if (!colour) return 'Your Personalised Hair Look';

  if (preferences.occasionId === 'bridal')
    return `${colour.name} Bridal Elegance`;

  if (preferences.finishId === 'curly')
    return `${colour.name} Glam Curls`;

  if (preferences.finishId === 'straight')
    return `${colour.name} Sleek ${vibe}`;

  return `${colour.name} ${occasion} ${vibe}`;
}

export function getHarmonyDescription(preferences: HairLookPreferences): string {
  return (
    hairLookConfig.harmonies.find(h => h.id === preferences.harmonyId)?.description ?? ''
  );
}