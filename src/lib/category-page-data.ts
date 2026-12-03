import type { Metadata } from 'next';
import { absoluteUrl, BUSINESS } from '@/lib/site';
import { calculateRatingStats } from '@/lib/business-stats';

export interface CategoryPageConfig {
  slug: string;
  name: string;
  shortName: string;
  description: string;
  keywords: string[];
  image: string;
  services: any[];
}

/**
 * Same maths as the homepage/business stats (lib/business-stats.ts) - this used to be a second,
 * slightly different implementation. Also accepts the rating_average / rating_count column names.
 */
export function calculateCategoryStats(services: any[]) {
  return calculateRatingStats(
    services.map(service => ({
      ...service,
      rating: service.rating ?? service.rating_average,
      reviewCount: service.reviewCount ?? service.rating_count,
    })),
  );
}

export function buildCategoryMetadata(config: CategoryPageConfig): Metadata {
  const serviceCount = config.services.length;
  const prices = config.services.map(s => Number(s.price) || 0).filter(Boolean);
  const min = prices.length ? Math.min(...prices) : 0;
  return {
    title: `${config.name} in Patna | ${BUSINESS.name}`,
    description: `${config.description} ${serviceCount}+ services${min ? ` from ₹${min}` : ''}.`,
    keywords: config.keywords,
    alternates: { canonical: absoluteUrl(`/${config.slug}`) },
    openGraph: { title: `${config.name} in Patna | ${BUSINESS.name}`, description: config.description, url: absoluteUrl(`/${config.slug}`), images: [{ url: absoluteUrl(config.image), width: 1200, height: 630, alt: `${config.name} in Patna` }] },
    robots: { index: true, follow: true },
  };
}

// NOTE: no AggregateRating here on purpose. The per-service rating/reviewCount
// values in public/*_services.json are hand-entered, not collected from
// customers, and Google requires structured-data ratings to reflect real,
// verifiable reviews. Re-add it only once reviews are captured on the site.
export function buildCategoryStructuredData(config: CategoryPageConfig) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'BreadcrumbList', '@id': `${absoluteUrl(`/${config.slug}`)}#breadcrumb`, itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: config.name, item: absoluteUrl(`/${config.slug}`) },
      ] },
      { '@type': 'ItemList', '@id': `${absoluteUrl(`/${config.slug}`)}#itemlist`, name: `${config.name} in Patna`, numberOfItems: config.services.length, itemListElement: config.services.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.title, url: absoluteUrl(s.url || `/${config.slug}/${s.slug || s.id}`) })) },
    ],
  };
}
