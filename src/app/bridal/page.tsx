import CategoryEngagement from '@/components/CategoryEngagement';
// app/bridal/page.tsx - SYNCHRONIZED WITH HOMEPAGE & CATEGORY PAGES
import { Metadata } from 'next';
import ClientBridalPage from './ClientBridalPage';
import { Service } from '../../types';

// Multi-Source Catalog Ingestion
import comboServices from '../../../public/combo_services.json';
import makeupServices from '../../../public/makeup_services.json';
import skinServices from '../../../public/skin_services.json';
import hairServices from '../../../public/hair_services.json';
import nailServices from '../../../public/nail_services.json';
import seoData from '../../../public/seo.json';

const WEBSITE_URL = seoData.business.contact.website;

// ─── Rating Aggregation ────────────────────────────────────────────────────────
// Weighted average: Σ(rating × reviewCount) / Σ(reviewCount)
interface RatingStats {
  averageRating:      number;
  totalReviews:       number;
  totalRatedServices: number;
}

const computeRatingStats = (services: Service[]): RatingStats => {
  let weightedSum = 0;
  let totalReviews = 0;
  let simpleSum = 0;
  let ratedCount = 0;

  for (const s of services) {
    const rating  = Number(s.rating) || 0;
    const reviews = Number(s.reviewCount) || 0;
    if (rating <= 0) continue;

    weightedSum  += rating * reviews;
    totalReviews += reviews;
    simpleSum    += rating;
    ratedCount   += 1;
  }

  const averageRating =
    totalReviews > 0
      ? weightedSum / totalReviews
      : ratedCount > 0
        ? simpleSum / ratedCount
        : 0;

  return {
    averageRating: Math.round(averageRating * 10) / 10,
    totalReviews,
    totalRatedServices: ratedCount,
  };
};

// ─── Bridal Service Extraction ─────────────────────────────────────────────────
function extractBridalServices(services: any[], sourceCategory: string): Service[] {
  if (!Array.isArray(services)) return [];
  
  return services
    .filter((s: any) => {
      const titleMatch = s.title?.toLowerCase().includes('bridal');
      const nameMatch = s.name?.toLowerCase().includes('bridal');
      const idMatch = s.id?.toLowerCase().includes('bridal');
      const tagMatch = s.tags?.some((t: string) => t.toLowerCase().includes('bridal'));
      const catMatch = s.category?.toLowerCase().includes('bridal');

      return !!(titleMatch || nameMatch || idMatch || tagMatch || catMatch);
    })
    .map((s: any) => ({
      ...s,
      category: s.category || sourceCategory,
    })) as Service[];
}

// ─── Hoisted bridal service list ───────────────────────────────────────────────
// Extracted at module scope so both `generateMetadata` and the page component
// can reference the same computed arrays — including the rating stats.
const allBridalServices: Service[] = [
  ...extractBridalServices(comboServices, 'combo'),
  ...extractBridalServices(makeupServices, 'makeup'),
  ...extractBridalServices(skinServices, 'skin'),
  ...extractBridalServices(hairServices, 'hair'),
  ...extractBridalServices(nailServices, 'nail'),
];

// De-duplicate any intersecting object keys across files safely
const uniqueBridalMap = new Map<string, Service>();
allBridalServices.forEach(service => {
  if (service.id) uniqueBridalMap.set(service.id, service);
});

const BRIDAL_SERVICES = Array.from(uniqueBridalMap.values());

const RATING_STATS = computeRatingStats(BRIDAL_SERVICES);

// ─── Metadata ──────────────────────────────────────────────────────────────────
export async function generateMetadata(): Promise<Metadata> {
  const avgRatingText =
    RATING_STATS.averageRating > 0
      ? `⭐${RATING_STATS.averageRating} Rated `
      : '';

  return {
    title: `Premium Bridal Makeup Packages in ${seoData.business.address.city} | Wedding Makeovers | ${seoData.business.name}`,
    description: `${avgRatingText}Discover premium pre-bridal grooming and luxury wedding makeover packages at ${seoData.business.name} ${seoData.business.address.city}. ${BRIDAL_SERVICES.length}+ curated bridal suites crafted by certified experts using high-definition & airbrush configurations.`,
    alternates: {
      canonical: `${WEBSITE_URL}/bridal`,
    },
    openGraph: {
      title: `Exquisite Bridal Makeover & Pre-Bridal Packages – ${seoData.business.name}`,
      description: `Complete bridal transformations combining high-definition makeup, global hair styling, and premium skin facials.`,
      url: `${WEBSITE_URL}/bridal`,
      siteName: seoData.business.name,
      type: 'website',
    },
    other: {
      'rating': RATING_STATS.averageRating > 0
        ? RATING_STATS.averageRating.toString()
        : seoData.business.rating.toString(),
    },
  };
}

export default function BridalPage() {
  return (
    <>
      <div className="px-4 md:px-6 lg:px-8 mb-4 flex justify-center">
        <CategoryEngagement categoryId="bridal" title="Like or save this category" />
      </div>
      <ClientBridalPage
        bridalServices={BRIDAL_SERVICES}
        averageRating={RATING_STATS.averageRating}
        totalReviews={RATING_STATS.totalReviews}
      />
    </>
  );
}

export const dynamic = 'force-static';
export const revalidate = 3600;
