// src/lib/seo/schema.ts
// JSON-LD builders. All business facts come from src/lib/site.ts.
// No AggregateRating / Review markup until verified review data exists.

import { Service } from '@/types/service';
import {
  BUSINESS,
  GOOGLE_MAPS_URL,
  LOGO_URL,
  ORGANIZATION_ID,
  SAME_AS,
  SITE_URL,
  WEBSITE_ID,
  absoluteUrl,
} from '@/lib/site';
import { SERVICE_AREAS } from '@/lib/seo/config';

const ALL_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function postalAddress() {
  return {
    '@type': 'PostalAddress',
    streetAddress: `${BUSINESS.address.streetAddress}, ${BUSINESS.address.locality}`,
    addressLocality: BUSINESS.address.city,
    addressRegion: BUSINESS.address.state,
    postalCode: BUSINESS.address.postalCode,
    addressCountry: BUSINESS.address.country,
  };
}

function slugifyCategory(category?: string | null): string {
  return String(category || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Conservative Schema.org Service markup using only supplied facts. */
export function generateServiceSchema(service: Service) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.title,
    description: service.description,
    provider: {
      '@type': 'BeautySalon',
      name: BUSINESS.name,
      address: postalAddress(),
      telephone: BUSINESS.contact.phone,
      url: SITE_URL,
    },
    offers: {
      '@type': 'Offer',
      price: service.price,
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      url: absoluteUrl(`/${slugifyCategory(service.category)}/${service.slug}`),
    },
    duration:
      typeof service.duration === 'number' && service.duration > 0
        ? `PT${service.duration}M`
        : undefined,
  };
}

export function generateBreadcrumbSchema(
  items: Array<{ name: string; url: string }>,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  };
}

export function generateLocalBusinessSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    '@id': ORGANIZATION_ID,
    name: BUSINESS.name,
    image: LOGO_URL,
    logo: LOGO_URL,
    description: BUSINESS.description,
    url: SITE_URL,
    telephone: BUSINESS.contact.phone,
    email: BUSINESS.contact.email,
    address: postalAddress(),
    geo: {
      '@type': 'GeoCoordinates',
      latitude: BUSINESS.geo.latitude,
      longitude: BUSINESS.geo.longitude,
    },
    hasMap: GOOGLE_MAPS_URL,
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ALL_DAYS,
        opens: BUSINESS.hours.weekdays.opens,
        closes: BUSINESS.hours.weekdays.closes,
      },
    ],
    areaServed: SERVICE_AREAS.map((name) => ({ '@type': 'Place', name })),
    priceRange: '₹₹',
    sameAs: SAME_AS,
  };
}

export function generateWebsiteSchema() {
  // No SearchAction: the blog search is an API-backed widget, not a
  // crawlable ?search= URL.
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: SITE_URL,
    name: BUSINESS.name,
    inLanguage: 'en-IN',
    publisher: { '@id': ORGANIZATION_ID },
  };
}

export function generateFAQSchema(
  faqs: Array<{ question: string; answer: string }>,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };
}
