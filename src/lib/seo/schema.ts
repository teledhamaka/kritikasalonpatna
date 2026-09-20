import { Service } from '@/types/service';
import { SITE_URL, absoluteUrl, BUSINESS_NAME } from '@/lib/site';

/** Generate conservative Schema.org Service markup using only supplied facts. */
export function generateServiceSchema(service: Service) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.title,
    description: service.description,
    provider: {
      '@type': 'BeautySalon',
      name: BUSINESS_NAME,
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Bhootnath Road, BH Colony',
        addressLocality: 'Patna',
        addressRegion: 'Bihar',
        postalCode: '800026',
        addressCountry: 'IN',
      },
      telephone: '+91-9650461390',
      url: SITE_URL,
    },
    offers: {
      '@type': 'Offer',
      price: service.price,
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      url: absoluteUrl(`/${String(service.category || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}/${service.slug}`),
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

/** LocalBusiness schema intentionally omits AggregateRating until verified review data is available. */
export function generateLocalBusinessSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    '@id': `${SITE_URL}/#organization`,
    name: BUSINESS_NAME,
    image: absoluteUrl('/logo.png'),
    description:
      'Ladies beauty parlour in Bhootnath Road, Patna offering hair, skin, nail, makeup and bridal beauty services.',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Bhootnath Road, BH Colony',
      addressLocality: 'Patna',
      addressRegion: 'Bihar',
      postalCode: '800026',
      addressCountry: 'IN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: 25.5873981,
      longitude: 85.1757259,
    },
    url: SITE_URL,
    telephone: '+91-9650461390',
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        opens: '09:00',
        closes: '20:00',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Saturday', 'Sunday'],
        opens: '09:00',
        closes: '21:00',
      },
    ],
    priceRange: '₹₹',
  };
}
