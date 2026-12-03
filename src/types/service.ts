/**
 * types/service.ts
 *
 * Frontend-facing type layer.
 * Re-exports the canonical Service from types/index.ts so every component
 * imports from ONE place, and provides DB↔JSON transform helpers.
 *
 * AUDIT: presumes types/index.ts has been widened to allow:
 *   - price: number | null
 *   - originalPrice?: number | null
 *   - duration?: number | null
 *   - priceNote?: string
 *   - addOns[].price: number | null + addOns[].priceNote?: string
 *   - combo-specific optional fields (services, recommendedAddOns, etc.)
 */

// ─── Re-export canonical types ──────────────────────────────────────────────
export type {
  Service,
  CartItem,
  BookingItem,
  Stylist,
  TimeSlot,
  Appointment,
  Booking,
  BookingSlot,
  Address,
  Personalization,
  ServiceCategory,
  Profile,
  User,
} from './index';

export { getEffectivePrice } from './index';

import type { Service } from './index';

// ============================================
// Base DB service type (raw Supabase row)
// ============================================

export interface BaseService {
  id: string;
  name: string;
  title?: string;
  category: string;
  image: string;
  description: string;
  detailed_description?: string;
  base_price: number;
  price?: number;
  original_price?: number;
  discounted_price?: number;
  is_trending: boolean;
  is_popular?: boolean;
  is_signature?: boolean;
  duration_minutes: number;
  duration?: number;
  key_ingredients?: string[];
  benefits?: string[];
  precautions?: string;
  aftercare?: string;
  category_id?: string;
  category_name?: string;
  image_url?: string;
  requires_consultation?: boolean;
  suitable_for?: string[];
  tags?: string[];
  active: boolean;
  booking_count: number;
  rating_average: number;
  rating_count: number;
  faqs?: Array<{ question: string; answer: string }>;
  created_at: string;
  updated_at: string;
}

export interface MakeupService extends BaseService { service_type?: 'makeup'; }
export interface SkinService   extends BaseService { service_type?: 'skin'; }
export interface HairService   extends BaseService { service_type?: 'hair'; }
export interface NailService   extends BaseService { service_type?: 'nails'; }
export interface ViralService  extends BaseService { service_type?: 'viral'; }

export type DatabaseService =
  | MakeupService
  | SkinService
  | HairService
  | NailService
  | ViralService;

// ============================================
// Filter & sort types
// ============================================

export interface ServiceFilters {
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  duration?: number;
  trending?: boolean;
  search?: string;
  serviceType?: 'makeup' | 'skin' | 'hair' | 'nails' | 'viral';
  eventCategory?: string;
}

export type SortOption =
  | 'price_asc'
  | 'price_desc'
  | 'duration_asc'
  | 'duration_desc'
  | 'trending'
  | 'newest'
  | 'title_asc'
  | 'title_desc'
  | 'name_asc'
  | 'name_desc';

export interface ServiceResponse<T extends DatabaseService> {
  data: T[];
  error?: string;
  total?: number;
  page?: number;
  limit?: number;
}

export interface UseServiceReturn {
  services: Service[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

// ============================================
// Transform helpers
// ============================================

/**
 * Transforms a raw Supabase / DatabaseService row into the unified Service type.
 * DB rows always have numeric price/duration, so price is preserved as a number
 * (assignable to `number | null`).
 */
export const transformServiceForComponent = (
  service: DatabaseService | Record<string, unknown>,
  serviceType: 'makeup' | 'skin' | 'hair' | 'nails' | 'viral' = 'makeup',
): Service => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const s = service as any;

  const effectivePrice: number = s.price ?? s.base_price ?? 0;
  const effectiveOriginal: number = s.original_price ?? s.originalPrice ?? effectivePrice;

  return {
    // ── Identity ────────────────────────────────────────────
    id: s.id,
    name: s.name ?? s.title ?? 'Untitled',
    title: s.title ?? s.name ?? 'Untitled',
    slug: s.slug,

    // ── Category & routing ──────────────────────────────────
    category_id: s.category_id ?? null,
    category: s.category ?? null,
    category_name: s.category_name,
    categorySlug: s.categorySlug,
    service_type: s.service_type ?? serviceType,
    primaryCategory: s.primaryCategory ?? serviceType,
    eventCategory: s.eventCategory,
    url: s.url ?? `/${serviceType}/${s.slug ?? s.id}`,

    // ── Content ─────────────────────────────────────────────
    description: s.description ?? '',
    detailed_description: s.detailed_description ?? null,
    shortDescription: s.shortDescription,

    // ── Media ───────────────────────────────────────────────
    image: s.image ?? s.image_url ?? '',
    image_url: s.image_url ?? s.image ?? null,
    imageUrl: s.image ?? s.image_url ?? '',

    // ── Pricing ─────────────────────────────────────────────
    base_price: s.base_price ?? 0,
    price: effectivePrice,
    original_price: effectiveOriginal,
    originalPrice: effectiveOriginal,
    discounted_price: s.discounted_price ?? null,
    priceCurrency: s.priceCurrency,
    discountPercentage: s.discountPercentage,
    priceNote: s.priceNote,
    deal: s.deal ?? (effectiveOriginal > effectivePrice
      ? `Save ₹${effectiveOriginal - effectivePrice}`
      : undefined),

    // ── Duration ────────────────────────────────────────────
    duration_minutes: s.duration_minutes ?? s.duration ?? 60,
    duration: s.duration ?? s.duration_minutes ?? 60,
    durationText: s.durationText,

    // ── Ingredients & benefits ──────────────────────────────
    key_ingredients: s.key_ingredients ?? s.keyIngredients ?? null,
    keyIngredients: s.keyIngredients ?? s.key_ingredients,
    benefits: s.benefits ?? null,
    precautions: s.precautions ?? null,
    aftercare: s.aftercare ?? null,

    // ── Suitability ─────────────────────────────────────────
    suitable_for: s.suitable_for ?? s.suitableFor ?? null,
    suitableFor: s.suitableFor ?? s.suitable_for,
    tags: s.tags ?? null,

    // ── Popularity flags ────────────────────────────────────
    is_trending: s.is_trending ?? s.isTrending ?? s.trending ?? false,
    isTrending: s.isTrending ?? s.is_trending ?? s.trending ?? false,
    trending: s.trending ?? s.is_trending ?? s.isTrending ?? false,
    is_popular: s.is_popular ?? s.isPopular ?? false,
    isPopular: s.isPopular ?? s.is_popular ?? false,
    is_signature: s.is_signature ?? false,
    isBestSeller: s.isBestSeller ?? false,
    isHomepage: s.isHomepage ?? false,
    viral: s.viral,

    // ── Ratings & bookings ──────────────────────────────────
    booking_count: s.booking_count ?? s.bookingCount ?? 0,
    rating_average: s.rating_average ?? s.rating ?? 0,
    rating_count: s.rating_count ?? s.reviews ?? s.reviewCount ?? 0,
    bookingCount: s.bookingCount ?? s.booking_count ?? 0,
    rating: s.rating ?? s.rating_average ?? 0,
    reviews: s.reviews ?? s.rating_count ?? 0,
    reviewCount: s.reviewCount ?? s.rating_count ?? s.reviews ?? 0,
    reviewSource: s.reviewSource,

    // ── Operational ─────────────────────────────────────────
    requires_consultation: s.requires_consultation ?? false,
    active: s.active !== false,

    // ── FAQs ────────────────────────────────────────────────
    faqs: s.faqs ?? [],

    // ── SEO ─────────────────────────────────────────────────
    seoKeywords: s.seoKeywords,

    // ── Audience & intent ───────────────────────────────────
    idealFor: s.idealFor,
    targetAudience: s.targetAudience,

    // ── Inclusions ──────────────────────────────────────────
    whatsIncluded: s.whatsIncluded,
    whatsNotIncluded: s.whatsNotIncluded,

    // ── Availability ────────────────────────────────────────
    availability: s.availability,
    requirements: s.requirements,

    // ── Add-ons ─────────────────────────────────────────────
    addOns: s.addOns,

    // ── Geography ───────────────────────────────────────────
    serviceArea: s.serviceArea,
    provider: s.provider,
    geo: s.geo,
    nearbyLandmarks: s.nearbyLandmarks,

    // ── Meta / ops ──────────────────────────────────────────
    seasonalTags: s.seasonalTags,
    processingTime: s.processingTime,
    cancellationPolicy: s.cancellationPolicy,
    disclaimer: s.disclaimer,
    link: s.link ?? s.url ?? `/${serviceType}/service/${s.id}`,

    // ── Combo-only fields ───────────────────────────────────
    services: s.services,
    recommendedAddOns: s.recommendedAddOns,
    mustVisitHook: s.mustVisitHook,
    specialLocalPush: s.specialLocalPush,
    freebie: s.freebie,
    badge: s.badge,
    badgeColor: s.badgeColor,
    localAreas: s.localAreas,
    validityDays: s.validityDays,
    availableSlots: s.availableSlots,

    // ── Timestamps ──────────────────────────────────────────
    created_at: s.created_at ?? '',
    updated_at: s.updated_at ?? '',
  };
};

/**
 * Transforms a static JSON object (e.g. hardcoded data files) into the
 * unified Service type.
 *
 * AUDIT:
 *  - Preserves `null` price / duration (from audited JSON) — shows through to UI.
 *  - Preserves `priceNote` (e.g. "Confirm at booking").
 *  - Preserves `disclaimer` and combo-specific fields.
 *  - Falls back to `base_price` only when `price` is undefined (not when null).
 */
export const transformJSONToService = (data: Record<string, unknown>): Service => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = data as any;

  // Preserve explicit null (audit) but fall back when undefined.
  const effectivePrice: number | null =
    d.price !== undefined
      ? (d.price as number | null)
      : d.base_price !== undefined
        ? (d.base_price as number | null)
        : null;

  const effectiveOriginal: number | null =
    d.originalPrice !== undefined
      ? (d.originalPrice as number | null)
      : d.original_price !== undefined
        ? (d.original_price as number | null)
        : effectivePrice;

  // Duration: preserve explicit null; fall back to duration_minutes when undefined.
  const effectiveDuration: number | null =
    d.duration !== undefined
      ? (d.duration as number | null)
      : d.duration_minutes !== undefined
        ? (d.duration_minutes as number)
        : 60;

  const effectiveDurationMinutes: number =
    typeof d.duration_minutes === 'number'
      ? d.duration_minutes
      : typeof d.duration === 'number'
        ? d.duration
        : 60;

  return {
    id: d.id,
    name: d.name ?? d.title ?? 'Untitled',
    title: d.title ?? d.name ?? 'Untitled',
    slug: d.slug,
    description: d.description ?? '',
    detailed_description: d.detailed_description ?? null,
    shortDescription: d.shortDescription,

    category_id: d.category_id ?? null,
    category: d.category ?? null,
    category_name: d.category_name,
    categorySlug: d.categorySlug,
    service_type: d.serviceType ?? d.service_type ?? 'makeup',
    primaryCategory: d.primaryCategory,
    eventCategory: d.eventCategory,
    url: d.url,

    image: d.image ?? '',
    image_url: d.image ?? null,
    imageUrl: d.image ?? '',

    base_price: typeof effectivePrice === 'number' ? effectivePrice : 0,
    price: effectivePrice,
    original_price: effectiveOriginal,
    originalPrice: effectiveOriginal ?? undefined,
    discounted_price: d.discountedPrice ?? d.discounted_price ?? null,
    priceCurrency: d.priceCurrency,
    discountPercentage: d.discountPercentage,
    priceNote: d.priceNote,
    deal: d.deal,

    duration_minutes: effectiveDurationMinutes,
    duration: effectiveDuration,
    durationText: d.durationText,

    key_ingredients: d.keyIngredients ?? d.key_ingredients ?? null,
    keyIngredients: d.keyIngredients ?? d.key_ingredients,
    benefits: d.benefits ?? null,
    precautions: d.precautions ?? null,
    aftercare: d.aftercare ?? null,

    suitable_for: d.suitableFor ?? d.suitable_for ?? null,
    suitableFor: d.suitableFor ?? d.suitable_for,
    tags: d.tags ?? null,

    is_trending: d.isTrending ?? d.trending ?? false,
    isTrending: d.isTrending ?? d.trending ?? false,
    trending: d.trending ?? d.isTrending ?? false,
    is_popular: d.isPopular ?? false,
    isPopular: d.isPopular ?? false,
    is_signature: d.is_signature ?? false,
    isBestSeller: d.isBestSeller ?? false,
    isHomepage: d.isHomepage ?? false,
    viral: d.viral,

    // DB columns — 0 for static JSON sources unless explicitly provided
    booking_count: d.booking_count ?? d.bookingCount ?? 0,
    rating_average: d.rating_average ?? d.rating ?? 0,
    rating_count: d.rating_count ?? d.reviews ?? d.reviewCount ?? 0,
    bookingCount: d.bookingCount ?? d.booking_count ?? 0,
    rating: d.rating ?? d.rating_average ?? 0,
    reviews: d.reviews ?? d.rating_count ?? 0,
    reviewCount: d.reviewCount ?? d.reviews ?? 0,
    reviewSource: d.reviewSource,

    requires_consultation: d.requires_consultation ?? false,
    active: d.active !== false,
    faqs: d.faqs ?? [],

    seoKeywords: d.seoKeywords,
    idealFor: d.idealFor,
    targetAudience: d.targetAudience,
    whatsIncluded: d.whatsIncluded,
    whatsNotIncluded: d.whatsNotIncluded,

    availability: d.availability,
    requirements: d.requirements,
    addOns: d.addOns,
    serviceArea: d.serviceArea,
    provider: d.provider,
    geo: d.geo,
    nearbyLandmarks: d.nearbyLandmarks,

    seasonalTags: d.seasonalTags,
    processingTime: d.processingTime,
    cancellationPolicy: d.cancellationPolicy,
    disclaimer: d.disclaimer,
    link: d.link ?? d.url,

    // Combo-only fields
    services: d.services,
    recommendedAddOns: d.recommendedAddOns,
    mustVisitHook: d.mustVisitHook,
    specialLocalPush: d.specialLocalPush,
    freebie: d.freebie,
    badge: d.badge,
    badgeColor: d.badgeColor,
    localAreas: d.localAreas,
    validityDays: d.validityDays,
    availableSlots: d.availableSlots,

    created_at: d.created_at ?? '',
    updated_at: d.updated_at ?? '',
  };
};