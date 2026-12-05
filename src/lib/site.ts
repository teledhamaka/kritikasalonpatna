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

import { Twitter } from "lucide-react";

export const SITE_URL = 'https://www.kritikasalonpatna.com';

export const BUSINESS_NAME = 'Kritika Ladies Beauty Parlour';

export const BUSINESS = {
  name: BUSINESS_NAME,

  legalName: 'Kritika Ladies Beauty Parlour (Kritika Salon)',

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
    email: 'kritikasalonpatna@gmail.com',
  },

  // Daily 09:00-21:00 (matches Footer, Google Business Profile note in the
  // old seo/config.ts and the generated local content). CONFIRM with the owner.
  hours: {
    weekdays: {
      opens: '09:00',
      closes: '21:00',
    },

    weekends: {
      opens: '09:00',
      closes: '21:00',
    },
  },

  social: {
    instagram: 'https://www.instagram.com/kritikasalonpatna/',
    twitter: 'https://www.X.com/kritikasalonpat/',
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
export const FAVICON_URL = absoluteUrl('/icon.png');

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
  'Bhootnath Road, Maurya Path, Patna, Bihar 800026, India';

/**
 * Business phone in display format.
 */
export const DISPLAY_PHONE = '+91 96504 61390';

/**
 * Business WhatsApp URL.
 */
export const WHATSAPP_URL = `https://wa.me/${BUSINESS.contact.whatsapp.replace(/\D/g, '')}`;

/**
 * Business email URL.
 */
export const EMAIL_URL =
  'mailto:info@kritikasalonpatna.com';

/**
 * Opening hours, one definition for every surface.
 */
const to12h = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};
/** "9:00 AM - 9:00 PM" built from BUSINESS.hours, so text and schema can never disagree. */
export const WEEKDAY_HOURS_TEXT = `${to12h(BUSINESS.hours.weekdays.opens)} - ${to12h(BUSINESS.hours.weekdays.closes)}`;
export const WEEKEND_HOURS_TEXT = `${to12h(BUSINESS.hours.weekends.opens)} - ${to12h(BUSINESS.hours.weekends.closes)}`;
export const DISPLAY_HOURS = '9:00 AM - 9:00 PM (Daily)';
export const OPENING_HOURS_SCHEMA = 'Mo-Su 09:00-21:00';

/**
 * Click-to-call link (single place for the phone number).
 */
export const TEL_URL = `tel:${BUSINESS.contact.whatsapp}`;

/**
 * WhatsApp number in wa.me format (digits only).
 */
export const WHATSAPP_NUMBER = BUSINESS.contact.whatsapp.replace(/\D/g, '');

/**
 * Build a WhatsApp deep link with a pre-filled message.
 */
export function whatsappLink(message?: string): string {
  return message
    ? `${WHATSAPP_URL}?text=${encodeURIComponent(message)}`
    : WHATSAPP_URL;
}

/**
 * Social profiles that are safe to publish in JSON-LD `sameAs`.
 * Only Instagram is linked from the live Footer today; add Facebook/YouTube
 * here once the owner confirms the exact URLs.
 */
export const SAME_AS: string[] = [BUSINESS.social.instagram];
