// kritika/src/app/skin/page.tsx - SYNCHRONIZED WITH HOMEPAGE, NAILS, HAIR & MAKEUP PATTERNS
import { Metadata } from 'next';
import ClientSkinPage from './ClientSkinPage';
import { Service } from '../../types/service';
import skinServices from '../../../public/skin_services.json';
import seoData from '../../../public/seo.json';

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

const RATING_STATS = computeRatingStats(skinServices as Service[]);

// ─── Keywords ──────────────────────────────────────────────────────────────────
const generateSkinKeywords = (): string[] => {
  const skinSeoKeywords = seoData.seo.serviceSpecificKeywords.skinServices || [];
  const locationKeywords = seoData.seo.locationBasedKeywords.ultraLocal || [];
  const serviceKeywords = skinServices.flatMap((service: any) => service.seoKeywords || []);
  
  return [...new Set([...skinSeoKeywords, ...locationKeywords, ...serviceKeywords])].slice(0, 60);
};

const SKIN_KEYWORDS = generateSkinKeywords();

// ─── Description ───────────────────────────────────────────────────────────────
const generateDescription = (): string => {
  const serviceCount = skinServices.length;
  if (serviceCount === 0) {
    return `⭐${RATING_STATS.averageRating} Rated Expert Skin & Body Care Services in ${seoData.business.address.city} at ${seoData.business.name}.`;
  }
  const categories = [...new Set(skinServices.map((s: any) => s.category))];
  const prices = skinServices.map((s: any) => s.price).filter((p) => typeof p === 'number');
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  
  return `⭐${RATING_STATS.averageRating} Rated Expert Skin & Body Care Services in ${seoData.business.address.city}. ${serviceCount}+ Services including ${categories.slice(0, 3).join(', ')}. Prices from ₹${minPrice} to ₹${maxPrice}. ${RATING_STATS.totalReviews}+ Happy Clients. Book: ${seoData.business.contact.phone}`;
};

const PAGE_TITLE = `Best Skin Treatment & Facial Services in ${seoData.business.address.city} | Hydrafacial, D-Tan & Body Care | ${seoData.business.name}`;

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: generateDescription(),
  keywords: SKIN_KEYWORDS.join(', '),
  openGraph: {
    title: `Expert Skin Treatment & Facial Services ${seoData.business.address.city} | ${seoData.business.name}`,
    description: generateDescription(),
    images: [
      {
        url: `${seoData.business.contact.website}/images/skin/skin-treatment-patna-kritika.jpg`,
        width: 1200,
        height: 630,
        alt: `Best Skin Treatment & Facial Services in ${seoData.business.address.city} - ${seoData.business.name}`
      }
    ],
    type: "website",
    locale: "en_IN",
    siteName: seoData.business.name,
    url: `${seoData.business.contact.website}/skin`
  },
  twitter: {
    card: "summary_large_image",
    title: `Best Skin Treatment & Facial Services ${seoData.business.address.city} | ${seoData.business.name}`,
    description: generateDescription(),
    images: [`${seoData.business.contact.website}/images/skin/skin-twitter-card.jpg`],
    creator: `@${seoData.business.socialMedia.instagram.replace('@', '')}`
  },
  alternates: {
    canonical: `${seoData.business.contact.website}/skin`,
    languages: {
      'en-IN': `${seoData.business.contact.website}/skin`,
      'hi-IN': `${seoData.business.contact.website}/hi/skin`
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
    'geo.region': `IN-${seoData.business.address.state}`,
    'geo.placename': `${seoData.business.address.city}, ${seoData.business.address.state}`,
    'geo.position': `${seoData.business.coordinates.latitude};${seoData.business.coordinates.longitude}`,
    'ICBM': `${seoData.business.coordinates.latitude}, ${seoData.business.coordinates.longitude}`,
    'rating': RATING_STATS.averageRating.toString(),
    'service-category': 'Skin Treatment & Facial Services',
    'business-hours': seoData.business.workingHours.weekdays,
    'price-range': '₹₹-₹₹₹'
  },
  verification: {
    google: 'Uj54YUbFFcOLdeffGXlZMH35yYC-N6HyO9Wdoxj_DXA',
  }
};

const generateServiceOffers = () => {
  return [...skinServices]
    .sort((a: any, b: any) => (b.bookingCount || 0) - (a.bookingCount || 0))
    .slice(0, 20)
    .map((service: any) => ({
      "@type": "Offer",
      "itemOffered": {
        "@type": "Service",
        "name": service.title,
        "description": service.shortDescription || service.description,
        "image": `${seoData.business.contact.website}${service.image}`,
        "provider": {
          "@type": "BeautySalon",
          "name": seoData.business.name
        },
        "category": service.primaryCategory || service.category,
        "serviceType": service.eventCategory || service.primaryCategory || service.category,
        ...(service.rating && service.reviewCount && service.reviewCount >= 5 ? {
          "aggregateRating": {
            "@type": "AggregateRating",
            "ratingValue": service.rating.toString(),
            "reviewCount": service.reviewCount.toString()
          }
        } : {})
      },
      "price": service.price.toString(),
      "priceCurrency": "INR",
      "availability": "https://schema.org/InStock",
      "url": service.url 
        ? `${seoData.business.contact.website}${service.url}`
        : `${seoData.business.contact.website}/skin/${service.slug || service.id}`
    }));
};

const skinStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BeautySalon",
      "@id": `${seoData.business.contact.website}/#organization`,
      "name": seoData.business.name,
      "legalName": seoData.business.legalName,
      "description": seoData.business.description,
      "url": seoData.business.contact.website,
      "logo": `${seoData.business.contact.website}/logo.png`,
      "image": `${seoData.business.contact.website}/images/salon-exterior.jpg`,
      "telephone": seoData.business.contact.phone,
      "email": seoData.business.contact.email,
      "priceRange": "₹₹-₹₹₹",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": seoData.business.address.street,
        "addressLocality": seoData.business.address.city,
        "addressRegion": seoData.business.address.state,
        "postalCode": seoData.business.address.pincode,
        "addressCountry": seoData.business.address.country
      },
      "geo": {
        "@type": "GeoCoordinates",
        "latitude": seoData.business.coordinates.latitude,
        "longitude": seoData.business.coordinates.longitude
      },
      "openingHoursSpecification": [
        {
          "@type": "OpeningHoursSpecification",
          "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
          "opens": seoData.business.workingHours.weekdays.split(' - ')[0],
          "closes": seoData.business.workingHours.weekdays.split(' - ')[1]
        },
        {
          "@type": "OpeningHoursSpecification",
          "dayOfWeek": ["Saturday", "Sunday"],
          "opens": seoData.business.workingHours.weekends.split(' - ')[0],
          "closes": seoData.business.workingHours.weekends.split(' - ')[1]
        }
      ],
      "aggregateRating": {
        "@type": "AggregateRating",
        "ratingValue": RATING_STATS.averageRating.toString(),
        "reviewCount": RATING_STATS.totalReviews.toString(),
        "bestRating": "5",
        "worstRating": "1"
      },
      "makesOffer": generateServiceOffers(),
      "areaServed": {
        "@type": "City",
        "name": seoData.business.address.city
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
      "@id": `${seoData.business.contact.website}/skin/#webpage`,
      "url": `${seoData.business.contact.website}/skin`,
      "name": PAGE_TITLE,
      "description": generateDescription(),
      "isPartOf": {
        "@id": `${seoData.business.contact.website}/#website`
      },
      "about": {
        "@id": `${seoData.business.contact.website}/#organization`
      },
      "primaryImageOfPage": {
        "@type": "ImageObject",
        "url": `${seoData.business.contact.website}/images/skin/skin-treatment-hero.jpg`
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
          "item": seoData.business.contact.website
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Skin & Body Care Services",
          "item": `${seoData.business.contact.website}/skin`
        }
      ]
    }
  ]
};

const generateFAQSchema = () => {
  const serviceFAQs = skinServices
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

  const prices = skinServices.map((s: any) => s.price).filter((p) => typeof p === 'number');
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;

  const generalFAQs = [
    {
      "@type": "Question",
      "name": `Where is ${seoData.business.name} located?`,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": `We are located at ${seoData.business.address.street}, ${seoData.business.address.city} - ${seoData.business.address.pincode}.`
      }
    },
    {
      "@type": "Question",
      "name": "What skin services do you offer?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": `We offer ${skinServices.length}+ skin services including Hydrafacial, Diamond Facial, D-Tan, Bleach, Waxing, Body Polishing, and more. Prices range from ₹${minPrice} to ₹${maxPrice}.`
      }
    }
  ];

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [...serviceFAQs, ...generalFAQs]
  };
};

export default function SkinPage() {
  const allServices = skinServices as Service[];
  const trendingServices = allServices
    .filter(service => service.isBestSeller === true)
    .sort((a, b) => (b.bookingCount || 0) - (a.bookingCount || 0))
    .slice(0, 15);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(skinStructuredData)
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

      <ClientSkinPage 
        allServices={allServices}
        trendingServices={trendingServices}
        averageRating={RATING_STATS.averageRating}
        totalReviews={RATING_STATS.totalReviews}
      />
    </>
  );
}

export const dynamic = 'force-static';
export const revalidate = 3600;