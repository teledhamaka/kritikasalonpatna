// src/app/page.tsx

import type { Metadata } from 'next';

import ClientHomePage from './ClientHomePage';

import { Service } from '../types/service';
import { HomepageService } from '../types/HomepageService';

import makeupServices from '../../public/makeup_services.json';
import hairServices from '../../public/hair_services.json';
import nailServices from '../../public/nail_services.json';
import skinServices from '../../public/skin_services.json';
import comboServices from '../../public/combo_services.json';
import seoData from '../../public/seo.json';

import {
  SITE_URL,
  BUSINESS,
  BUSINESS_NAME,
  absoluteUrl,
  GOOGLE_MAPS_URL,
} from '@/lib/site';


// ─── Constants ───────────────────────────────────────────────────────────────

const BASE_URL = SITE_URL;

const BUILD_DATE = new Date().toISOString();


// ─── All services ─────────────────────────────────────────────────────────────

const ALL_SERVICES: Service[] = [
  ...makeupServices,
  ...hairServices,
  ...nailServices,
  ...skinServices,
  ...comboServices,
] as Service[];


// Real unique service count across all category JSON files.
const TOTAL_SERVICE_COUNT = new Set(
  ALL_SERVICES.map((service) => service.id)
).size;


const HOMEPAGE_SERVICES = ALL_SERVICES.filter(
  (service) => service.isHomepage === true
);

const TOTAL_HOMEPAGE_SERVICES = HOMEPAGE_SERVICES.length;


// ─── Rating aggregation ──────────────────────────────────────────────────────
//
// Kept for the existing homepage UI only.
// IMPORTANT:
// This data is NOT used in Organization/BeautySalon structured data.
//
// We should not publish an aggregate rating unless the underlying
// reviews are genuinely attributable to the business/service and
// appropriately represented on the page.

interface RatingStats {
  averageRating: number;
  totalReviews: number;
  totalRatedServices: number;
}


const computeRatingStats = (
  services: Service[]
): RatingStats => {
  let weightedSum = 0;
  let totalReviews = 0;
  let simpleSum = 0;
  let ratedCount = 0;

  for (const service of services) {
    const rating = Number(service.rating) || 0;
    const reviews = Number(service.reviewCount) || 0;

    if (rating <= 0) continue;

    weightedSum += rating * reviews;
    totalReviews += reviews;
    simpleSum += rating;
    ratedCount += 1;
  }

  const averageRating =
    totalReviews > 0
      ? weightedSum / totalReviews
      : ratedCount > 0
        ? simpleSum / ratedCount
        : 0;

  return {
    averageRating:
      Math.round(averageRating * 10) / 10,

    totalReviews,

    totalRatedServices: ratedCount,
  };
};


const RATING_STATS = computeRatingStats(
  ALL_SERVICES
);


// ─── Homepage DTO ────────────────────────────────────────────────────────────

const toHomepageDTO = (
  service: Service
): HomepageService => ({
  id: service.id,
  title: service.title,
  slug: service.slug,
  image: service.image,
  shortDescription: service.shortDescription,
  price: service.price,
  originalPrice: service.originalPrice,
  rating: service.rating,
  reviewCount: service.reviewCount,
  durationText: service.durationText,
  isBestSeller: service.isBestSeller,
  primaryCategory: service.primaryCategory,
  eventCategory: service.eventCategory,
  url: service.url,
});


// ─── Trending calculation ────────────────────────────────────────────────────

const getTrendScore = (service: Service) =>
  (service.bookingCount || 0) * 1 +
  (service.rating || 0) * 20 +
  (service.reviewCount || 0) * 0.5 +
  (service.price || 0) * 0.02 +
  (service.isBestSeller ? 40 : 0);


const getTrendingServices = (
  services: Service[]
): Service[] => {
  const LIMIT = 4;

  const buckets = {
    combo: [] as Service[],
    makeup: [] as Service[],
    skin: [] as Service[],
    hair: [] as Service[],
    nails: [] as Service[],
  };

  for (const service of services) {
    if (!service.isBestSeller) continue;

    const primaryCategory =
      (service.primaryCategory || '').toLowerCase();

    const category =
      (service.category || '').toLowerCase();

    if (
      primaryCategory.includes('combo') ||
      category.includes('combo')
    ) {
      buckets.combo.push(service);
      continue;
    }

    if (
      [
        'makeup',
        'bridal',
        'party',
        'engagement',
        'reception',
      ].some((keyword) =>
        primaryCategory.includes(keyword)
      )
    ) {
      buckets.makeup.push(service);
      continue;
    }

    if (
      [
        'skin',
        'facial',
        'hydrafacial',
        'cleanup',
        'detan',
        'bleach',
        'glow',
        'peel',
        'polish',
      ].some((keyword) =>
        primaryCategory.includes(keyword)
      )
    ) {
      buckets.skin.push(service);
      continue;
    }

    if (
      [
        'hair',
        'keratin',
        'smoothening',
        'botox',
        'color',
        'styling',
        'rebonding',
      ].some((keyword) =>
        primaryCategory.includes(keyword)
      )
    ) {
      buckets.hair.push(service);
      continue;
    }

    if (
      ['nail', 'manicure', 'pedicure'].some((keyword) =>
        primaryCategory.includes(keyword)
      )
    ) {
      buckets.nails.push(service);
    }
  }

  Object.values(buckets).forEach((bucket) => {
    bucket.sort(
      (a, b) => getTrendScore(b) - getTrendScore(a)
    );
  });

  return [
    ...buckets.combo.slice(0, LIMIT),
    ...buckets.makeup.slice(0, LIMIT),
    ...buckets.skin.slice(0, LIMIT),
    ...buckets.hair.slice(0, LIMIT),
    ...buckets.nails.slice(0, LIMIT),
  ];
};


// ─── Category bestsellers ────────────────────────────────────────────────────

const getOneBestsellerPerSubCategory = (
  services: Service[],
  primaryCategory: string,
  limit = 8
): Service[] => {
  const bestsellers = services.filter(
    (service) =>
      service.primaryCategory?.toLowerCase() ===
        primaryCategory.toLowerCase() &&
      service.isBestSeller === true
  );

  const grouped = new Map<string, Service>();

  for (const service of bestsellers) {
    const subCategory = service.category || 'Other';

    const existing = grouped.get(subCategory);

    if (
      !existing ||
      (service.bookingCount || 0) >
        (existing.bookingCount || 0)
    ) {
      grouped.set(subCategory, service);
    }
  }

  return Array.from(grouped.values())
    .sort(
      (a, b) =>
        (b.bookingCount || 0) -
        (a.bookingCount || 0)
    )
    .slice(0, limit);
};


// ─── Pre-computed homepage arrays ────────────────────────────────────────────

const trendingFull =
  getTrendingServices(HOMEPAGE_SERVICES);


const combosFull =
  HOMEPAGE_SERVICES.filter(
    (service) =>
      service.primaryCategory?.toLowerCase() ===
      'combo'
  );


const bridalFull = HOMEPAGE_SERVICES
  .filter(
    (service) =>
      service.isBestSeller === true &&
      (
        service.primaryCategory?.toLowerCase() ===
          'bridal' ||
        service.eventCategory?.toLowerCase() ===
          'bridal'
      )
  )
  .sort(
    (a, b) =>
      (b.bookingCount || 0) -
      (a.bookingCount || 0)
  )
  .slice(0, 4);


const topServicesFull = {
  makeup: getOneBestsellerPerSubCategory(
    HOMEPAGE_SERVICES,
    'makeup',
    8
  ),

  hair: getOneBestsellerPerSubCategory(
    HOMEPAGE_SERVICES,
    'hair',
    8
  ),

  skin: getOneBestsellerPerSubCategory(
    HOMEPAGE_SERVICES,
    'skin',
    8
  ),

  nails: getOneBestsellerPerSubCategory(
    HOMEPAGE_SERVICES,
    'nails',
    8
  ),
};


// ─── DTO conversion ──────────────────────────────────────────────────────────

const trendingServicesDTO =
  trendingFull.map(toHomepageDTO);

const comboServicesDTO =
  combosFull.map(toHomepageDTO);

const bridalServicesDTO =
  bridalFull.map(toHomepageDTO);

const topServicesDTO = {
  makeup:
    topServicesFull.makeup.map(toHomepageDTO),

  hair:
    topServicesFull.hair.map(toHomepageDTO),

  skin:
    topServicesFull.skin.map(toHomepageDTO),

  nails:
    topServicesFull.nails.map(toHomepageDTO),
};


// ─── SEO link data ────────────────────────────────────────────────────────────
//
// Keep the existing JSON-driven local SEO paths for now.
// The business/domain identity itself comes from site.ts.

const LOCAL_SEO_PATHS: string[] =
  seoData.dynamicPageGeneration
    ?.combinedPages
    ?.examples || [];


const CATEGORY_SEO_PATHS: string[] = [
  '/makeup',
  '/skin',
  '/hair',
  '/nails',
  '/combo',
];


// ─── Metadata ────────────────────────────────────────────────────────────────

const HOME_KEYWORDS = [
  'ladies beauty parlour Patna',
  'bridal makeup Patna',
  'beauty salon Bhootnath Metro Patna',
  'Lakme Academy trained cosmetologist Patna',
  'hair spa Patna',
  'hydrafacial Patna',
  'nail art Patna',
  'keratin treatment Patna',
  'makeup artist Patna',
  'skin care parlour Patna',
  'Kritika beauty parlour Patna',
  'beauty parlour near me Patna',
].join(', ');


const PAGE_TITLE =
  `Ladies Beauty Parlour in Patna | ${BUSINESS_NAME}`;


const PAGE_DESCRIPTION =
  `Kritika Ladies Beauty Parlour in Bhootnath Road, Patna offers hair styling, hair spa, nail art, facials, makeup, bridal makeup and beauty services for women. Explore services and booking options.`;


// IMPORTANT:
// No /hi hreflang because there is currently no real /hi route.

export const metadata: Metadata = {
  title: PAGE_TITLE,

  description: PAGE_DESCRIPTION,

  keywords: HOME_KEYWORDS,

  alternates: {
    canonical: BASE_URL,
  },

  robots: {
    index: true,
    follow: true,

    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
      'max-video-preview': -1,
    },
  },

  openGraph: {
    title: PAGE_TITLE,

    description: PAGE_DESCRIPTION,

    url: BASE_URL,

    siteName: BUSINESS_NAME,

    locale: 'en_IN',

    type: 'website',

    images: [
      {
        url: absoluteUrl(
          '/images/kritika-salon-patna.jpg'
        ),

        width: 1200,

        height: 630,

        alt:
          'Kritika Ladies Beauty Parlour Patna',
      },
    ],
  },

  twitter: {
    card: 'summary_large_image',

    title: PAGE_TITLE,

    description: PAGE_DESCRIPTION,

    images: [
      absoluteUrl(
        '/images/twitter-card.jpg'
      ),
    ],

    creator: '@kritikasalonpatna',
  },

  other: {
    'geo.region': 'IN-BR',

    'geo.placename':
      'Patna, Bihar',

    'geo.position':
      `${BUSINESS.geo.latitude};${BUSINESS.geo.longitude}`,

    ICBM:
      `${BUSINESS.geo.latitude}, ${BUSINESS.geo.longitude}`,

    // Retained only as ordinary metadata.
    // This is NOT used as Schema.org AggregateRating.
    'service-category':
      'Beauty Salon, Bridal Makeup, Hair Care, Nail Services',

    'price-range':
      '₹₹-₹₹₹',
  },
};


// ─── Schema: service offers ──────────────────────────────────────────────────

const generateRichServiceOffer = (
  service: Service
) => {
  const servicePath =
    service.url ??
    `/${service.primaryCategory}/${service.slug ?? service.id}`;

  const finalUrl = absoluteUrl(servicePath);

  return {
    '@type': 'Offer',

    url: finalUrl,

    price:
      service.price?.toString(),

    priceCurrency: 'INR',

    availability:
      'https://schema.org/InStock',

    itemOffered: {
      '@type': 'Service',

      '@id': `${finalUrl}#service`,

      name: service.title,

      description:
        service.description ??
        service.shortDescription,

      serviceType:
        service.eventCategory ??
        service.primaryCategory,

      category:
        service.category,

      areaServed: {
        '@type': 'City',
        name:
          service.serviceArea?.city ??
          'Patna',
      },

      provider: {
        '@type': 'BeautySalon',

        '@id':
          `${BASE_URL}/#organization`,

        name: BUSINESS_NAME,

        telephone:
          BUSINESS.contact.phone,
      },

      image: service.image
        ? absoluteUrl(service.image)
        : undefined,

      offers: {
        '@type': 'Offer',

        price:
          service.price?.toString(),

        priceCurrency: 'INR',

        availability:
          'https://schema.org/InStock',
      },
    },
  };
};


// ─── Schema: Offer catalog ───────────────────────────────────────────────────

const generateOfferCatalog = () => ({
  '@type': 'OfferCatalog',

  name: 'Beauty Services',

  itemListElement:
    HOMEPAGE_SERVICES
      .slice(0, 20)
      .map((service) => ({
        '@type': 'Offer',

        name: service.title,

        price:
          service.price?.toString(),

        priceCurrency: 'INR',

        itemOffered: {
          '@type': 'Service',

          name: service.title,
        },
      })),
});


// ─── Schema: knowledge areas ────────────────────────────────────────────────

const KNOWS_ABOUT = [
  'Lakme Academy Delhi Trained Cosmetology',
  'Bridal Makeup',
  'HD Makeup',
  'Airbrush Makeup',
  'Hair Spa',
  'Keratin Treatment',
  'Hydrafacial',
  'Nail Extensions',
  'Party Makeup',
  'Pre Bridal Packages',
  'Glass Skin Makeup',
  'Waterproof Makeup',
  'Matte HD Makeup',
  'Mature Skin Makeup',
  'Saree Draping',
];


// ─── Schema: Service areas ───────────────────────────────────────────────────

const SERVICE_AREAS = [
  {
    '@type': 'City',
    name: 'Patna',
  },

  {
    '@type': 'Place',
    name: 'Bhootnath',
  },

  {
    '@type': 'Place',
    name: 'Kankarbagh',
  },

  {
    '@type': 'Place',
    name: 'Rajendra Nagar',
  },

  {
    '@type': 'Place',
    name: 'Boring Road',
  },

  {
    '@type': 'Place',
    name: 'Fraser Road',
  },
];


// ─── Homepage structured data ────────────────────────────────────────────────
//
// IMPORTANT P0 changes:
//
// 1. No fabricated Review objects.
// 2. No AggregateRating on the homepage organization.
// 3. No fake reviewCount.
// 4. No incorrect homepage BreadcrumbList.
// 5. URLs all use SITE_URL.
// 6. Real business identity comes from site.ts.

const homeStructuredData = {
  '@context': 'https://schema.org',

  '@graph': [
    {
      '@type': 'BeautySalon',

      '@id':
        `${BASE_URL}/#organization`,

      name: BUSINESS.name,

      legalName:
        BUSINESS.legalName,

      description:
        BUSINESS.description,

      url:
        BASE_URL,

      logo:
        absoluteUrl('/logo.png'),

      image:
        absoluteUrl(
          '/images/salon-exterior.jpg'
        ),

      telephone:
        BUSINESS.contact.phone,

      email:
        BUSINESS.contact.email,

      priceRange:
        '₹₹-₹₹₹',

      address: {
        '@type': 'PostalAddress',

        streetAddress:
          BUSINESS.address.streetAddress,

        addressLocality:
          BUSINESS.address.locality,

        addressRegion:
          BUSINESS.address.state,

        postalCode:
          BUSINESS.address.postalCode,

        addressCountry:
          BUSINESS.address.country,
      },

      geo: {
        '@type': 'GeoCoordinates',

        latitude:
          BUSINESS.geo.latitude,

        longitude:
          BUSINESS.geo.longitude,
      },

      openingHoursSpecification: [
        {
          '@type':
            'OpeningHoursSpecification',

          dayOfWeek: [
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
          ],

          opens:
            BUSINESS.hours.weekdays.opens,

          closes:
            BUSINESS.hours.weekdays.closes,
        },

        {
          '@type':
            'OpeningHoursSpecification',

          dayOfWeek: [
            'Saturday',
            'Sunday',
          ],

          opens:
            BUSINESS.hours.weekends.opens,

          closes:
            BUSINESS.hours.weekends.closes,
        },
      ],

      makesOffer:
        HOMEPAGE_SERVICES
          .slice(0, 8)
          .map(generateRichServiceOffer),

      hasOfferCatalog:
        generateOfferCatalog(),

      knowsAbout:
        KNOWS_ABOUT,

      areaServed:
        SERVICE_AREAS,

      sameAs: [
        BUSINESS.social.instagram,
        BUSINESS.social.facebook,
        BUSINESS.social.youtube,
      ],

      hasMap:
        GOOGLE_MAPS_URL,
    },

    {
      '@type': 'WebSite',

      '@id':
        `${BASE_URL}/#website`,

      url:
        BASE_URL,

      name:
        BUSINESS_NAME,

      publisher: {
        '@id':
          `${BASE_URL}/#organization`,
      },
    },

    {
      '@type': 'WebPage',

      '@id':
        `${BASE_URL}/#webpage`,

      url:
        BASE_URL,

      name:
        PAGE_TITLE,

      description:
        PAGE_DESCRIPTION,

      isPartOf: {
        '@id':
          `${BASE_URL}/#website`,
      },

      about: {
        '@id':
          `${BASE_URL}/#organization`,
      },

      primaryImageOfPage: {
        '@type': 'ImageObject',

        url:
          absoluteUrl(
            '/images/hero-banner.jpg'
          ),
      },

      dateModified:
        BUILD_DATE,
    },
  ],
};


// ─── FAQ schema ──────────────────────────────────────────────────────────────
//
// Retained from your existing implementation because these questions
// originate from the actual service data.
//
// We are NOT creating artificial questions/reviews here.

const generateCategoryFAQ = (
  label: string,
  services: Service[]
) => {
  void label;

  const faqs = services
    .flatMap(
      (service) => service.faqs || []
    )
    .slice(0, 4);

  if (faqs.length === 0) {
    return null;
  }

  return {
    '@context':
      'https://schema.org',

    '@type':
      'FAQPage',

    mainEntity:
      faqs.map((faq: any) => ({
        '@type': 'Question',

        name:
          faq.question,

        acceptedAnswer: {
          '@type': 'Answer',

          text:
            faq.answer,
        },
      })),
  };
};


const categoryFAQScripts = () =>
  [
    {
      label: 'Makeup',
      services:
        topServicesFull.makeup,
    },

    {
      label: 'Skin',
      services:
        topServicesFull.skin,
    },

    {
      label: 'Hair',
      services:
        topServicesFull.hair,
    },

    {
      label: 'Bridal',
      services:
        bridalFull,
    },
  ]

    .map((category) =>
      generateCategoryFAQ(
        category.label,
        category.services
      )
    )

    .filter(Boolean);


// ─── Page ────────────────────────────────────────────────────────────────────

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html:
            JSON.stringify(
              homeStructuredData
            ),
        }}
      />

      {categoryFAQScripts().map(
        (script, index) => (
          <script
            key={`faq-${index}`}
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html:
                JSON.stringify(script),
            }}
          />
        )
      )}

      <ClientHomePage
        trendingServices={
          trendingServicesDTO
        }

        comboServices={
          comboServicesDTO
        }

        bridalServices={
          bridalServicesDTO
        }

        topServices={
          topServicesDTO
        }

        totalServiceCount={
          TOTAL_SERVICE_COUNT
        }

        averageRating={
          RATING_STATS.averageRating
        }

        totalReviews={
          RATING_STATS.totalReviews
        }

        localSeoPaths={
          LOCAL_SEO_PATHS
        }

        categorySeoPaths={
          CATEGORY_SEO_PATHS
        }
      />
    </>
  );
}


export const dynamic =
  'force-static';

export const revalidate = false;