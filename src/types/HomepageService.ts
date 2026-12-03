// src/types/HomepageService.ts — AUDIT-SYNCED
//
// DTO used by the homepage cards and category pages.
// Nullable price/duration to support "confirm at booking" services.
// Rating/reviewCount kept optional but should not render after the audit.

export type HomepageService = {
  id: string;
  title: string;
  slug?: string;

  image?: string;
  shortDescription?: string;

  /** Nullable: some services display "Confirm at booking". */
  price: number | null;
  originalPrice?: number | null;
  priceNote?: string;

  /** Nullable: some services confirm duration at booking. */
  durationText?: string;
  duration?: number | null;

  primaryCategory?: string;
  eventCategory?: string;

  /** Stable URL for this service. */
  url?: string;

  // ── Legacy fields retained for compatibility.
  //    Do not render rating/reviewCount after audit. ──
  rating?: number;
  reviewCount?: number;
  isBestSeller?: boolean;
  isHomepage?: boolean;
  isPopular?: boolean;
};