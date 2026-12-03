// src/lib/seo/config.ts
//
// SEO *content* config only (keywords, service areas, service-type styling).
// Business identity (name, NAP, hours, coordinates, social) lives in
// src/lib/site.ts and is NEVER duplicated here.
//
// Trust rule: no invented rating / review-count / client-count figures.
// Derive them from approved service_reviews data when they exist.

import {
  BUSINESS,
  DISPLAY_ADDRESS,
  DISPLAY_HOURS,
  OPENING_HOURS_SCHEMA,
  SAME_AS,
  SITE_URL,
} from '@/lib/site';

export const SERVICE_AREAS = [
  'Bhootnath Road',
  'Boring Road',
  'Bailey Road',
  'Kankarbagh',
  'Fraser Road',
  'Exhibition Road',
  'Rajendra Nagar',
  'Gandhi Maidan',
  'Patna Junction',
];

export const PRIMARY_KEYWORDS = [
  'beauty parlour in Patna',
  'ladies beauty parlour near me',
  'bridal makeup in Patna',
  'best beauty parlour Bhootnath Road',
  'makeup artist Patna',
  'beauty salon Bhootnath Road',
  'bridal makeup artist Patna',
  'party makeup Patna',
  'HD makeup Patna',
  'airbrush makeup Patna',
];

export const SECONDARY_KEYWORDS = [
  'engagement makeup Patna',
  'reception makeup Patna',
  'sangeet makeup artist',
  'haldi ceremony makeup',
  'pre wedding makeup',
  'waterproof makeup Patna',
  'hair spa Patna',
  'keratin treatment Patna',
  'nail art Patna',
  'facial services Patna',
];

/**
 * @deprecated Compatibility view for older imports. Every value is derived
 * from src/lib/site.ts - import from '@/lib/site' in new code.
 */
export const BUSINESS_CONFIG = {
  name: BUSINESS.name,
  shortName: 'Kritika Salon',
  tagline: BUSINESS.tagline,
  description: BUSINESS.description,
  phone: BUSINESS.contact.phone,
  whatsapp: BUSINESS.contact.whatsapp,
  email: BUSINESS.contact.email,
  website: `${SITE_URL}/`,
  coordinates: { ...BUSINESS.geo },
  address: {
    street: BUSINESS.address.streetAddress,
    locality: BUSINESS.address.locality,
    city: BUSINESS.address.city,
    state: BUSINESS.address.state,
    pincode: BUSINESS.address.postalCode,
    country: BUSINESS.address.country,
    full: DISPLAY_ADDRESS,
  },
  openingHours: OPENING_HOURS_SCHEMA,
  openingHoursDisplay: DISPLAY_HOURS,
  socialMedia: SAME_AS,
  serviceAreas: SERVICE_AREAS,
  primaryKeywords: PRIMARY_KEYWORDS,
  secondaryKeywords: SECONDARY_KEYWORDS,
};

// Service type presentation config
export const SERVICE_TYPE_CONFIG = {
  hair: {
    name: "Hair Services",
    description: "Professional hair styling, treatments, and care services",
    icon: "💇",
    color: "from-purple-500 to-pink-500",
  },
  makeup: {
    name: "Makeup Services",
    description: "Expert bridal, party, and special occasion makeup",
    icon: "💄",
    color: "from-pink-500 to-rose-500",
  },
  skin: {
    name: "Skin Services",
    description: "Skincare treatments and facials",
    icon: "✨",
    color: "from-rose-500 to-orange-500",
  },
  nail: {
    name: "Nail Services",
    description: "Creative nail art, manicure, and pedicure",
    icon: "💅",
    color: "from-pink-500 to-purple-500",
  },
};