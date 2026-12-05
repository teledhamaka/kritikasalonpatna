import CategoryEngagement from '@/components/CategoryEngagement';
// app/hair/page.tsx - SYNCHRONIZED WITH HOMEPAGE & NAILS PATTERNS
import { Metadata } from 'next';
import ClientHairPage from './ClientHairPage';
import { Service } from '../../types/service';
import hairServices from '../../../public/hair_services.json';
import { SITE_URL, BUSINESS, DISPLAY_HOURS } from '@/lib/site';
import seoData from '../../../public/seo.json';


// ─── Keywords ──────────────────────────────────────────────────────────────────
const generateHairKeywords = () => {
  const seoKeywords = seoData.seo.serviceSpecificKeywords.hairServices || [];
  const locationKeywords = seoData.seo.locationBasedKeywords.ultraLocal || [];
  const serviceKeywords = hairServices.flatMap((service: any) => service.seoKeywords || []);
  
  return [...new Set([...seoKeywords, ...locationKeywords, ...serviceKeywords])].slice(0, 60);
};

const HAIR_KEYWORDS = generateHairKeywords();

// ─── Description ───────────────────────────────────────────────────────────────
const generateDescription = () => {
  const serviceCount = hairServices.length;
  const categories = [...new Set(hairServices.map((s: any) => s.category))];
  const minPrice = Math.min(...hairServices.map((s: any) => s.price).filter((price: number) => price > 0));
  const maxPrice = Math.max(...hairServices.map((s: any) => s.price));
  return `${serviceCount}+ Hair services in ${BUSINESS.address.city} including ${categories.slice(0, 3).join(', ')}. Prices from ₹${minPrice} to ₹${maxPrice}. Book: ${BUSINESS.contact.phone}`;
};

const PAGE_TITLE = `Best Hair Salon & Treatment in ${BUSINESS.address.city} | Keratin, Hair Spa, Coloring | ${BUSINESS.name}`;

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE }, // already contains the brand; skip the layout template
  description: generateDescription(),
  keywords: HAIR_KEYWORDS.join(', '),

  openGraph: {
    title: `Expert Hair Services ${BUSINESS.address.city} | ${BUSINESS.name}`,
    description: generateDescription(),
    images: [
      {
        url: `${SITE_URL}/images/hair/hair-transformation-patna-kritika.jpg`,
        width: 1200,
        height: 630,
        alt: `Best Hair Salon in ${BUSINESS.address.city} - ${BUSINESS.name}`
      }
    ],
    type: "website",
    locale: "en_IN",
    siteName: BUSINESS.name,
    url: `${SITE_URL}/hair`
  },

  twitter: {
    card: "summary_large_image",
    title: `Best Hair Salon ${BUSINESS.address.city} | ${BUSINESS.name}`,
    description: generateDescription(),
    images: [`${SITE_URL}/images/hair/hair-twitter-card.jpg`],
    creator: `@${seoData.business.socialMedia.instagram.replace('@', '')}`
  },

  alternates: {
    canonical: `${SITE_URL}/hair`,
    languages: {
      'en-IN': `${SITE_URL}/hair`,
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
    'service-category': 'Hair Care, Treatment, Styling, Coloring, Keratin',
    'business-hours': DISPLAY_HOURS,
    'price-range': '₹₹-₹₹₹'
  },

  verification: {
    google: 'Uj54YUbFFcOLdeffGXlZMH35yYC-N6HyO9Wdoxj_DXA',
  }
};

const generateServiceOffers = () => {
  return hairServices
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
      "url": `${SITE_URL}/hair/${service.slug || service.id}`
    }));
};

const hairStructuredData = {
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
      "@id": `${SITE_URL}/hair/#webpage`,
      "url": `${SITE_URL}/hair`,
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
        "url": `${SITE_URL}/images/hair/hair-hero-banner.jpg`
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
          "name": "Hair Services",
          "item": `${SITE_URL}/hair`
        }
      ]
    }
  ]
};

const generateFAQSchema = () => {
  const serviceFAQs = hairServices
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
      "name": "What hair services do you offer?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": `We offer ${hairServices.length}+ hair services including Keratin Treatment, Hair Spa, Hair Coloring, Smoothening, Haircuts, and more. Prices range from ₹${Math.min(...hairServices.map((s: any) => s.price).filter((price: number) => price > 0))} to ₹${Math.max(...hairServices.map((s: any) => s.price))}.`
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
  return hairServices as Service[];
};

const getTrendingServices = (allServices: Service[]): Service[] => {
  return allServices
    .filter(service => service.isBestSeller === true)
    .sort((a, b) => (b.bookingCount || 0) - (a.bookingCount || 0))
    .slice(0, 15);
};

export default function HairPage() {
  const allServices = getAllServices();
  const trendingServices = getTrendingServices(allServices);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(hairStructuredData)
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
        <CategoryEngagement categoryId="hair" title="Like or save this category" />
      </div>
      <ClientHairPage 
        allServices={allServices}
        trendingServices={trendingServices}
      />
    </>
  );
}

export const dynamic = 'force-static';
export const revalidate = 3600;
