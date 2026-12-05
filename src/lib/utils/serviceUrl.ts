/**
 * Single source of truth for building service page URLs.
 * Used by ServiceCard, ClientHomePage, ClientSkinPage, etc.
 */

/**
 * "Bridal Combo" -> "bridal-combo". THE category-to-URL rule: the service page, the sitemap
 * and every link builder use this, so a link can never differ from the canonical URL.
 */
export function slugifyCategory(category?: string | null): string {
  if (!category) return '';
  return category.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Canonical path of a service from its category + slug: /{category-slug}/{slug}. */
export function canonicalServicePath(category: string | null | undefined, slug: string | null | undefined): string {
  const base = slugifyCategory(category);
  const tail = slug ?? '';
  return base ? `/${base}/${tail}` : `/${tail}`;
}

export interface ServiceUrlable {
  url?:             string | null;
  category?:        string | null;
  primaryCategory?: string;
  slug?:            string;
  id:               string;
}

/**
 * Returns the canonical URL for a service.
 * Priority: /{category}/{slug} → service.url → /{primaryCategory}/{slug|id}
 */
export function getServiceUrl(service: ServiceUrlable): string {
  // Category + slug first: it is exactly the page's canonical URL. The `url` field in the JSON
  // catalogs disagreed with it for 36 services, and each of those links cost a 308 redirect.
  if (service.category && (service.slug || service.id)) {
    return canonicalServicePath(service.category, service.slug || service.id);
  }
  if (service.url) return service.url;
  const category = (service.primaryCategory || 'service').toLowerCase();
  const slug = service.slug || service.id;
  return `/${category}/${slug}`;
}