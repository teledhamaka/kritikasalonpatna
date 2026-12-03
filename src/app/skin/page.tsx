// kritika/src/app/skin/page.tsx
// SYNCHRONIZED with skin_services_audit_review_v2.json
import CategoryEngagement from '@/components/CategoryEngagement';
import { Metadata } from 'next';
import ClientSkinPage from './ClientSkinPage';
import { Service } from '../../types/service';
import skinServices from '../../../public/skin_services.json';
import { SITE_URL, BUSINESS } from '@/lib/site';
import seoData from '../../../public/seo.json';

// ─── Keywords ────────────────────────────────────────────────────────────────
const generateSkinKeywords = (): string[] => {
  const skinSeoKeywords = seoData.seo.serviceSpecificKeywords.skinServices || [];
  const locationKeywords = seoData.seo.locationBasedKeywords.ultraLocal || [];
  const serviceKeywords = skinServices.flatMap((service: any) => service.seoKeywords || []);

  return [...new Set([...skinSeoKeywords, ...locationKeywords, ...serviceKeywords])].slice(0, 60);
};

const SKIN_KEYWORDS = generateSkinKeywords();

// ─── Description ─────────────────────────────────────────────────────────────
const generateDescription = (): string => {
  const serviceCount = skinServices.length;
  if (serviceCount === 0) return 'Skin care and beauty services in Patna.';

  const categories = [...new Set(skinServices.map((s: any) => s.category))];
  // FIXED: filter prices > 0 so AI-skin-analysis (free) doesn't skew the range
  const prices = skinServices
    .map((s: any) => s.price)
    .filter((p): p is number => typeof p === 'number' && p > 0);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;

  return `${serviceCount}+ services including ${categories.slice(0, 3).join(', ')}. Prices from ₹${minPrice} to ₹${maxPrice}. Book: ${BUSINESS.contact.phone}`;
};

// FIXED: "Skin Treatment" → "Skin Care" (banned word in audit)
const PAGE_TITLE = `Skin Care & Facial Services in ${BUSINESS.address.city} | Hydrafacial, D-Tan & Body Care | ${BUSINESS.name}`;

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: generateDescription(),
  keywords: SKIN_KEYWORDS.join(', '),
  openGraph: {
    title: `Skin Care & Facial Services ${BUSINESS.address.city} | ${BUSINESS.name}`,
    description: generateDescription(),
    images: [
      {
        // FIXED: renamed from skin-treatment-* to skin-care-*
        url: `${SITE_URL}/images/skin/skin-care-patna-kritika.jpg`,
        width: 1200,
        height: 630,
        alt: `Skin Care & Facial Services in ${BUSINESS.address.city} - ${BUSINESS.name}`,
      },
    ],
    type: 'website',
    locale: 'en_IN',
    siteName: BUSINESS.name,
    url: `${SITE_URL}/skin`,
  },
  twitter: {
    card: 'summary_large_image',
    title: `Skin Care & Facial Services ${BUSINESS.address.city} | ${BUSINESS.name}`,
    description: generateDescription(),
    images: [`${SITE_URL}/images/skin/skin-twitter-card.jpg`],
    creator: `@${seoData.business.socialMedia.instagram.replace('@', '')}`,
  },
  alternates: {
    canonical: `${SITE_URL}/skin`,
    languages: { 'en-IN': `${SITE_URL}/skin` },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  other: {
    'geo.region': `IN-${BUSINESS.address.state}`,
    'geo.placename': `${BUSINESS.address.city}, ${BUSINESS.address.state}`,
    'geo.position': `${BUSINESS.geo.latitude};${BUSINESS.geo.longitude}`,
    ICBM: `${BUSINESS.geo.latitude}, ${BUSINESS.geo.longitude}`,
    'service-category': 'Skin Care & Facial Services',
    'business-hours': seoData.business.workingHours.weekdays,
    'price-range': '₹₹-₹₹₹',
  },
  verification: {
    google: 'Uj54YUbFFcOLdeffGXlZMH35yYC-N6HyO9Wdoxj_DXA',
  },
};

// FIXED: no bookingCount sort (removed from JSON); no JSON mutation; schema uses service.url
const generateServiceOffers = () => {
  return [...skinServices]
    .filter((service: any) => service.url) // safety: skip malformed
    .slice(0, 20)
    .map((service: any) => ({
      '@type': 'Offer',
      itemOffered: {
        '@type': 'Service',
        name: service.title,
        description: service.shortDescription || service.description,
        image: `${SITE_URL}${service.image}`,
        provider: { '@type': 'BeautySalon', name: BUSINESS.name },
        category: service.category,
        serviceType: service.eventCategory || service.category,
      },
      price: service.price.toString(),
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      // FIXED: use service.url (e.g. /facial-spa/hydra-facial-patna), not /skin/{slug}
      url: `${SITE_URL}${service.url}`,
    }));
};

// FIXED: strip `@` from Instagram/Facebook handles; keep YouTube as-is (@-prefixed is required)
const instagramHandle = seoData.business.socialMedia.instagram.replace('@', '');
const facebookHandle = seoData.business.socialMedia.facebook.replace('@', '');
const youtubeHandle = seoData.business.socialMedia.youtube.startsWith('@')
  ? seoData.business.socialMedia.youtube
  : `@${seoData.business.socialMedia.youtube}`;

const skinStructuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'BeautySalon',
      '@id': `${SITE_URL}/#organization`,
      name: BUSINESS.name,
      legalName: BUSINESS.legalName,
      description: seoData.business.description,
      url: SITE_URL,
      logo: `${SITE_URL}/logo.png`,
      image: `${SITE_URL}/images/salon-exterior.jpg`,
      telephone: BUSINESS.contact.phone,
      email: BUSINESS.contact.email,
      priceRange: '₹₹-₹₹₹',
      address: {
        '@type': 'PostalAddress',
        streetAddress: BUSINESS.address.streetAddress,
        addressLocality: BUSINESS.address.city,
        addressRegion: BUSINESS.address.state,
        postalCode: BUSINESS.address.postalCode,
        addressCountry: seoData.business.address.country,
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: BUSINESS.geo.latitude,
        longitude: BUSINESS.geo.longitude,
      },
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          opens: seoData.business.workingHours.weekdays.split(' - ')[0],
          closes: seoData.business.workingHours.weekdays.split(' - ')[1],
        },
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Saturday', 'Sunday'],
          opens: seoData.business.workingHours.weekends.split(' - ')[0],
          closes: seoData.business.workingHours.weekends.split(' - ')[1],
        },
      ],
      makesOffer: generateServiceOffers(),
      areaServed: { '@type': 'City', name: BUSINESS.address.city },
      // FIXED: filter(Boolean) drops any undefined citation URLs
      sameAs: [
        `https://instagram.com/${instagramHandle}`,
        `https://facebook.com/${facebookHandle}`,
        `https://youtube.com/${youtubeHandle}`,
        seoData.localSEOOptimization.localCitations.justdial,
        seoData.localSEOOptimization.localCitations.googleMaps,
      ].filter(Boolean),
      hasMap: seoData.localSEOOptimization.localCitations.googleMaps,
      paymentAccepted: 'Cash, Credit Card, Debit Card, UPI, Net Banking',
      amenityFeature: (seoData.localSEOOptimization.googleMyBusiness.attributes || []).map(
        (attr: string) => ({ '@type': 'LocationFeatureSpecification', name: attr })
      ),
    },
    {
      '@type': 'WebPage',
      '@id': `${SITE_URL}/skin/#webpage`,
      url: `${SITE_URL}/skin`,
      name: PAGE_TITLE,
      description: generateDescription(),
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@id': `${SITE_URL}/#organization` },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        // FIXED: renamed from skin-treatment-hero to skin-care-hero
        url: `${SITE_URL}/images/skin/skin-care-hero.jpg`,
      },
      datePublished: '2024-01-01T00:00:00+05:30',
      dateModified: new Date().toISOString(),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: SITE_URL,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Skin Care & Body Services',
          item: `${SITE_URL}/skin`,
        },
      ],
    },
  ],
};

const generateFAQSchema = () => {
  const serviceFAQs = skinServices
    .flatMap((service: any) => service.faqs || [])
    .slice(0, 5)
    .map((faq: any) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        // FIXED: JSON.stringify handles escaping — no manual .replace() needed
        text: faq.answer,
      },
    }));

  // FIXED: prices > 0 filter
  const prices = skinServices
    .map((s: any) => s.price)
    .filter((p): p is number => typeof p === 'number' && p > 0);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;

  const generalFAQs = [
    {
      '@type': 'Question',
      name: `Where is ${BUSINESS.name} located?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `We are located at ${BUSINESS.address.streetAddress}, ${BUSINESS.address.city} - ${BUSINESS.address.postalCode}.`,
      },
    },
    {
      '@type': 'Question',
      name: 'What skin care services do you offer?',
      acceptedAnswer: {
        '@type': 'Answer',
        // FIXED: removed "Bleach" (not offered); "skin services" → "skin care services"
        text: `We offer ${skinServices.length}+ skin care services including Hydrafacial, Diamond Facial, D-Tan, Waxing, Body Polishing and more. Prices range from ₹${minPrice} to ₹${maxPrice}.`,
      },
    },
  ];

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [...serviceFAQs, ...generalFAQs],
  };
};

export default function SkinPage() {
  const allServices = skinServices as  unknown as Service[];
  // FIXED: bookingCount sort removed; preserve JSON order of bestsellers
  const trendingServices = allServices
    .filter((service) => service.isBestSeller === true)
    .slice(0, 15);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(skinStructuredData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(generateFAQSchema()) }}
      />

      {/* FIXED: visible H1 (was sr-only + aria-hidden — no accessible H1 before) */}
      <header className="max-w-7xl mx-auto px-4 pt-6 pb-2">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 text-center md:text-left">
          Skin Care &amp; Facial Services in {BUSINESS.address.city}
        </h1>
        <p className="text-sm text-gray-600 mt-2 text-center md:text-left">
          {allServices.length}+ professional services · Book:{' '}
          <a href="tel:+919650461390" className="font-semibold text-rose-600 hover:underline">
            {BUSINESS.contact.phone}
          </a>
        </p>
      </header>

      <div className="px-4 md:px-6 lg:px-8 mb-4 flex justify-center">
        <CategoryEngagement categoryId="skin" title="Like or save this category" />
      </div>

      <ClientSkinPage allServices={allServices} trendingServices={trendingServices} />
    </>
  );
}

export const dynamic = 'force-static';
export const revalidate = 3600;