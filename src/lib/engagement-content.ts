// src/lib/engagement-content.ts
// Single source of truth for "what can be liked / saved / shared".
// Used by /api/engagement, /api/engagement/share, /api/engagement/summary,
// /api/analytics/[slug] so they always agree on categories and service ids.
import { createAdminClient } from '@/lib/supabase/admin';
import { isPublishedPost } from '@/lib/blog-source';
import { isValidSlug } from '@/lib/api-helpers';

import makeupServices from '../../public/makeup_services.json';
import hairServices from '../../public/hair_services.json';
import nailServices from '../../public/nail_services.json';
import skinServices from '../../public/skin_services.json';
import comboServices from '../../public/combo_services.json';

export const ENGAGEMENT_CATEGORIES = ['makeup', 'hair', 'nails', 'skin', 'combo', 'bridal'] as const;
export type EngagementCategory = (typeof ENGAGEMENT_CATEGORIES)[number];

export const CONTENT_TYPES = ['service', 'blog', 'category'] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

const ids = (list: unknown): string[] =>
  (Array.isArray(list) ? list : []).map((s: { id?: unknown }) => String(s?.id)).filter(Boolean);

// 'bridal' has no JSON file wired in yet. Add its import here once it exists,
// otherwise its services are not rolled up in the summary.
const SERVICE_IDS: Record<EngagementCategory, string[]> = {
  makeup: ids(makeupServices),
  hair: ids(hairServices),
  nails: ids(nailServices),
  skin: ids(skinServices),
  combo: ids(comboServices),
  bridal: [],
};

const ALL_SERVICE_IDS = new Set(Object.values(SERVICE_IDS).flat());
const CONTENT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$/;

export function serviceIdsForCategory(category: EngagementCategory): string[] {
  return SERVICE_IDS[category];
}

export function isContentType(value: unknown): value is ContentType {
  return typeof value === 'string' && (CONTENT_TYPES as readonly string[]).includes(value);
}

export function isCategory(value: unknown): value is EngagementCategory {
  return typeof value === 'string' && (ENGAGEMENT_CATEGORIES as readonly string[]).includes(value);
}

export function cleanContentId(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, 200) : '';
}

/**
 * Validates that a (type, id) pair is something we actually serve.
 *  - category: must be in ENGAGEMENT_CATEGORIES
 *  - blog:     must be a published post (blogData.json or `blog_posts`, see lib/blog-source.ts)
 *  - service:  id format is always checked; membership in the JSON files is
 *              only enforced when ENGAGEMENT_STRICT_IDS=1 (so a service that
 *              lives outside the 5 JSON files never gets silently rejected).
 */
export async function isKnownContent(type: ContentType, id: string): Promise<boolean> {
  if (!id) return false;
  if (type === 'category') return isCategory(id);

  if (type === 'blog') {
    if (!isValidSlug(id)) return false;
    return isPublishedPost(id);
  }

  if (!CONTENT_ID_PATTERN.test(id)) return false;
  if (process.env.ENGAGEMENT_STRICT_IDS === '1') return ALL_SERVICE_IDS.has(id);
  return true;
}

/** Service-role client for the engagement tables (server only); null when env is missing. */
export function getEngagementAdminClient() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}
