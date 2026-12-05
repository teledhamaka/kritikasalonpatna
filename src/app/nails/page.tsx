import CategoryEngagement from '@/components/CategoryEngagement';
// kritika/src/app/nails/page.tsx - SYNCHRONIZED WITH HAIR & MAKEUP MASTER PATTERNS
import { Metadata } from 'next';
import ClientNailsPage from './ClientNailPage';
import { Service } from '../../types/service';
import nailServices from '../../../public/nail_services.json';
import { SITE_URL, BUSINESS, DISPLAY_HOURS } from '@/lib/site';
import seoData from '../../../public/seo.json';


// ─── Keywords ──────────────────────────────────────────────────────────────────
const generateNailKeywords = () => {
  const nailSeoKeywords = seoData.seo.serviceSpecificKeywords.nailServices || [];
  const locationKeywords = seoData.seo.locationBasedKeywords.ultraLocal || [];
  const serviceKeywords = nailServices.flatMap((service: any) => service.seoKeywords || []);
  
  return [...new Set([...nailSeoKeywords, ...locationKeywords, ...serviceKeywords])].slice(0, 60);
};

const NAIL_KEYWORDS = generateNailKeywords();

// ─── Description ───────────────────────────────────────────────────────────────
const generateDescription = () => {
  const serviceCount = nailServices.length;
  const categories = [...new Set(nailServices.map((s: any) => s.category))];
  const minPrice = Math.min(...nailServices.map((s: any) => s.price).filter((price: number) => price > 0));
  const maxPrice = Math.max(...nailServices.map((s: any) => s.price));
  return `${serviceCount}+ Nail Art & Extension services in ${BUSINESS.address.city} including ${categories.slice(0, 3).join(', ')}. Prices from ₹${minPrice} to ₹${maxPrice}. Book: ${BUSINESS.contact.phone}`;
};

const PAGE_TITLE = `Best Nail Art, Extension & Manicure Salon in ${BUSINESS.address.city} | ${BUSINESS.name}`;

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE }, // already contains the brand; skip the layout template
  description: generateDescription(),
  keywords: NAIL_KEYWORDS.join(', '),

  openGraph: {
    title: `Expert Nail Art & Extension Studio in ${BUSINESS.address.city} | ${BUSINESS.name}`,
    description: generateDescription(),
    images: [
      {
        url: `${SITE_URL}/images/nails/nail-salon-patna-kritika.jpg`,
        width: 1200,
        height: 630,
        alt: `Best Nail Art & Extension Services in ${BUSINESS.address.city} - ${BUSINESS.name}`
      }
    ],
    type: "website",
    locale: "en_IN",
    siteName: BUSINESS.name,
    url: `${SITE_URL}/nails`
  },

  twitter: {
    card: "summary_large_image",
    title: `Best Nail Art & Salon Services ${BUSINESS.address.city} | ${BUSINESS.name}`,
    description: generateDescription(),
    images: [`${SITE_URL}/images/nails/nail-twitter-card.jpg`],
    creator: `@${seoData.business.socialMedia.instagram.replace('@', '')}`
  },

  alternates: {
    canonical: `${SITE_URL}/nails`,
    languages: {
      'en-IN': `${SITE_URL}/nails`,
    }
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
    }
  },

  other: {
    'geo.region': `IN-${BUSINESS.address.state}`,
    'geo.placename': `${BUSINESS.address.city}, ${BUSINESS.address.state}`,
    'geo.position': `${BUSINESS.geo.latitude};${BUSINESS.geo.longitude}`,
    'ICBM': `${BUSINESS.geo.latitude}, ${BUSINESS.geo.longitude}`,
    'service-category': 'Nail Art & Salon Services',
    'business-hours': DISPLAY_HOURS,
    'price-range': '₹₹-₹₹₹'
  },

  verification: {
    google: 'Uj54YUbFFcOLdeffGXlZMH35yYC-N6HyO9Wdoxj_DXA',
  }
};

const generateServiceOffers = () => {
  return nailServices
    .sort((a: any, b: any) => (b.bookingCount || 0) - (a.bookingCount || 0))
    .slice(0, 20)
    .map((service: any) => ({
      "@type": "Offer",
      "itemOffered": {
        "@type": "Service",
        "name": service.title,
        "description": service.shortDescription || service.description,
        "image": `${SITE_URL}${service.image}`,
        "provider": {
          "@type": "BeautySalon",
          "name": BUSINESS.name
        },
        "category": service.primaryCategory || service.category,
        "serviceType": service.eventCategory || service.primaryCategory || service.category
      },
      "price": service.price.toString(),
      "priceCurrency": "INR",
      "availability": "https://schema.org/InStock",
      "url": `${SITE_URL}/nails/${service.slug || service.id}`
    }));
};

const nailStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BeautySalon",
      "@id": `${SITE_URL}/#organization`,
      "name": BUSINESS.name,
      "legalName": BUSINESS.legalName,
      "description": seoData.business.description,
      "url": SITE_URL,
      "logo": `${SITE_URL}/logo.png`,
      "image": `${SITE_URL}/images/salon-exterior.jpg`,
      "telephone": BUSINESS.contact.phone,
      "email": BUSINESS.contact.email,
      "priceRange": "₹₹-₹₹₹",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": BUSINESS.address.streetAddress,
        "addressLocality": BUSINESS.address.city,
        "addressRegion": BUSINESS.address.state,
        "postalCode": BUSINESS.address.postalCode,
        "addressCountry": seoData.business.address.country
      },
      "geo": {
        "@type": "GeoCoordinates",
        "latitude": BUSINESS.geo.latitude,
        "longitude": BUSINESS.geo.longitude
      },
      "openingHoursSpecification": [
        {
          "@type": "OpeningHoursSpecification",
          "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
          "opens": BUSINESS.hours.weekdays.opens,
          "closes": BUSINESS.hours.weekdays.closes
        },
        {
          "@type": "OpeningHoursSpecification",
          "dayOfWeek": ["Saturday", "Sunday"],
          "opens": BUSINESS.hours.weekends.opens,
          "closes": BUSINESS.hours.weekends.closes
        }
      ],
      "makesOffer": generateServiceOffers(),
      "areaServed": {
        "@type": "City",
        "name": BUSINESS.address.city
      },
      "sameAs": [
        `https://instagram.com/${seoData.business.socialMedia.instagram}`,
        `https://facebook.com/${seoData.business.socialMedia.facebook}`,
        `https://youtube.com/${seoData.business.socialMedia.youtube}`,
        seoData.localSEOOptimization.localCitations.justdial,
        seoData.localSEOOptimization.localCitations.googleMaps
      ],
      "hasMap": seoData.localSEOOptimization.localCitations.googleMaps,
      "paymentAccepted": "Cash, Credit Card, Debit Card, UPI, Net Banking",
      "amenityFeature": seoData.localSEOOptimization.googleMyBusiness.attributes.map((attr: string) => ({
        "@type": "LocationFeatureSpecification",
        "name": attr
      }))
    },
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/nails/#webpage`,
      "url": `${SITE_URL}/nails`,
      "name": PAGE_TITLE,
      "description": generateDescription(),
      "isPartOf": {
        "@id": `${SITE_URL}/#website`
      },
      "about": {
        "@id": `${SITE_URL}/#organization`
      },
      "primaryImageOfPage": {
        "@type": "ImageObject",
        "url": `${SITE_URL}/images/nails/nail-treatment-hero.jpg`
      },
      "datePublished": "2024-01-01T00:00:00+05:30",
      "dateModified": new Date().toISOString()
    },
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": SITE_URL
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Nail Services",
          "item": `${SITE_URL}/nails`
        }
      ]
    }
  ]
};

const generateFAQSchema = () => {
  const serviceFAQs = nailServices
    .flatMap((service: any) => service.faqs || [])
    .slice(0, 5)
    .map((faq: any) => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer.replace(/"/g, '\\"')
      }
    }));

  const generalFAQs = [
    {
      "@type": "Question",
      "name": `Where is ${BUSINESS.name} located?`,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": `We are located at ${BUSINESS.address.streetAddress}, ${BUSINESS.address.city} - ${BUSINESS.address.postalCode}.`
      }
    },
    {
      "@type": "Question",
      "name": "What nail extension and art services do you offer?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": `We offer ${nailServices.length}+ specialized nail choices including Gel Extensions, Acrylic Overlays, Chrome Nail Art, Luxury Manicures & Pedicures. Prices range from ₹${Math.min(...nailServices.map((s: any) => s.price).filter((price: number) => price > 0))} to ₹${Math.max(...nailServices.map((s: any) => s.price))}.`
      }
    }
  ];

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [...serviceFAQs, ...generalFAQs]
  };
};

const getAllServices = (): Service[] => {
  return nailServices as Service[];
};

const getTrendingServices = (allServices: Service[]): Service[] => {
  return allServices
    .filter(service => service.isBestSeller === true)
    .sort((a, b) => (b.bookingCount || 0) - (a.bookingCount || 0))
    .slice(0, 15);
};

export default function NailPage() {
  const allServices = getAllServices();
  const trendingServices = getTrendingServices(allServices);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(nailStructuredData)
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(generateFAQSchema())
        }}
      />

      <div className="sr-only" aria-hidden="true">
        <h1>{PAGE_TITLE}</h1>
        <p>{generateDescription()}</p>
      </div>

      <div className="px-4 md:px-6 lg:px-8 mb-4 flex justify-center">
        <CategoryEngagement categoryId="nails" title="Like or save this category" />
      </div>
      <ClientNailsPage 
        allServices={allServices}
        trendingServices={trendingServices}
      />
    </>
  );
}

export const dynamic = 'force-static';
export const revalidate = 3600;
