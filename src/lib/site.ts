// src/lib/site.ts
//
// Single source of truth for Kritika Ladies Beauty Parlour's
// public website identity, canonical URL, NAP and social profiles.
//
// IMPORTANT:
// Use SITE_URL / absoluteUrl() everywhere for canonical URLs,
// sitemap, robots, metadata, Open Graph and JSON-LD.
//
// Canonical production host:
// https://www.kritikasalonpatna.com

export const SITE_URL = 'https://www.kritikasalonpatna.com';

export const BUSINESS_NAME = 'Kritika Ladies Beauty Parlour';

export const BUSINESS = {
  name: BUSINESS_NAME,

  legalName: 'My Ladies Beauty Parlour (Kritika Salon)',

  tagline:
    'Patna’s Ladies Beauty Parlour for Hair, Nails, Skin, Makeup & Bridal Looks',

  description:
    'Ladies beauty parlour in Bhootnath Road, Patna offering hair styling, hair spa, nail art, facials, makeup, bridal makeup and beauty services for women.',

  address: {
    streetAddress: 'Bhootnath Road',
    locality: 'BH Colony',
    city: 'Patna',
    state: 'Bihar',
    postalCode: '800026',
    country: 'IN',
  },

  geo: {
    latitude: 25.5873981,
    longitude: 85.1757259,
  },

  contact: {
    phone: '+91-9650461390',
    whatsapp: '+919650461390',
    email: 'info@kritikasalonpatna.com',
  },

  hours: {
    weekdays: {
      opens: '09:00',
      closes: '20:00',
    },

    weekends: {
      opens: '09:00',
      closes: '21:00',
    },
  },

  social: {
    instagram: 'https://www.instagram.com/kritikasalonpatna/',
    facebook: 'https://www.facebook.com/KritikaSalonPatna/',
    youtube: 'https://www.youtube.com/@kritikasalon',
  },
} as const;

/**
 * Convert a relative site path into an absolute canonical URL.
 *
 * Examples:
 * absoluteUrl('/')
 *   => https://www.kritikasalonpatna.com/
 *
 * absoluteUrl('/hair')
 *   => https://www.kritikasalonpatna.com/hair
 *
 * absoluteUrl('hair')
 *   => https://www.kritikasalonpatna.com/hair
 */
export function absoluteUrl(path = '/'): string {
  if (!path) {
    return SITE_URL;
  }

  // Already absolute URL.
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  return `${SITE_URL}${normalizedPath}`;
}

/**
 * Return the canonical origin without a trailing slash.
 */
export function getSiteUrl(): string {
  return SITE_URL;
}

/**
 * Google/Schema.org stable entity identifier.
 */
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;

/**
 * Website entity identifier.
 */
export const WEBSITE_ID = `${SITE_URL}/#website`;

/**
 * Homepage WebPage entity identifier.
 */
export const HOMEPAGE_ID = `${SITE_URL}/#webpage`;

/**
 * Default logo URL.
 */
export const LOGO_URL = absoluteUrl('/logo.png');

/**
 * Default favicon URL.
 */
export const FAVICON_URL = absoluteUrl('/favicon.ico');

/**
 * Default Open Graph image.
 *
 * Keep this path only if the image actually exists in /public/images.
 */
export const DEFAULT_OG_IMAGE = absoluteUrl('/images/kritika-salon-patna.jpg');

/**
 * Default Twitter/X image.
 */
export const DEFAULT_TWITTER_IMAGE = absoluteUrl(
  '/images/twitter-card.jpg'
);

/**
 * Google Maps search URL for the physical salon location.
 *
 * This is intentionally a search URL rather than hard-coding
 * a Google Place ID.
 */
export const GOOGLE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=25.5873981,85.1757259';

/**
 * Useful local landmark information.
 *
 * These are descriptive/local-navigation facts used by the site.
 */
export const LOCAL_AREA = {
  primary: 'Bhootnath Road',
  locality: 'BH Colony',
  metro: 'Bhootnath Metro Station',
  city: 'Patna',
} as const;

/**
 * Business postal address in a compact display format.
 */
export const DISPLAY_ADDRESS =
  'Bhootnath Road, BH Colony, Patna, Bihar 800026, India';

/**
 * Business phone in display format.
 */
export const DISPLAY_PHONE = '+91 96504 61390';

/**
 * Business WhatsApp URL.
 */
export const WHATSAPP_URL =
  'https://wa.me/919650461390';

/**
 * Business email URL.
 */
export const EMAIL_URL =
  'mailto:info@kritikasalonpatna.com';