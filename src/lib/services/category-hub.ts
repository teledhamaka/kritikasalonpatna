// src/lib/services/category-hub.ts
//
// Service pages live at /{category-slug}/{service-slug} (for example
// /hair-treatment/hair-spa-patna), but there is NO page at /hair-treatment.
// Breadcrumbs used to link to it, so every category-URL service page had a
// visible breadcrumb link AND a BreadcrumbList item pointing at a 404.
//
// The real listing pages are the top-level hubs (/hair, /nails, /makeup,
// /skin, /combo, /bridal). This maps a category slug to the hub that lists it.
//
// Generated from public/*_services.json. When you add a new category, add a
// line here — unknown categories fall back to "no middle breadcrumb" rather
// than a broken link.

export interface CategoryHub {
  href: string;
  label: string;
}

const HUBS: Record<string, CategoryHub> = {
  hair: { href: '/hair', label: 'Hair' },
  nails: { href: '/nails', label: 'Nails' },
  makeup: { href: '/makeup', label: 'Makeup' },
  skin: { href: '/skin', label: 'Skin' },
  combo: { href: '/combo', label: 'Combo Packages' },
  bridal: { href: '/bridal', label: 'Bridal' },
};

const CATEGORY_TO_HUB: Record<string, string> = {
  'bridal-makeup': 'bridal',
  'bridal-packages': 'bridal',
  'bridal-combo': 'combo',
  'combo-offers': 'combo',
  'hair-combo': 'combo',
  'party-combo': 'combo',
  'premium-facial-combo': 'combo',
  'seasonal-combo': 'combo',
  'skin-repair-combo': 'combo',
  'student-combo': 'combo',
  'hair-color': 'hair',
  'hair-cut': 'hair',
  'hair-styling': 'hair',
  'hair-treatment': 'hair',
  'camera-ready-makeup': 'makeup',
  'quick-makeup': 'makeup',
  'special-occassions': 'makeup',
  'bridal-nails': 'nails',
  'manicure': 'nails',
  'nail-art': 'nails',
  'nail-salon': 'nails',
  'pedicure': 'nails',
  'body-care-wellness': 'skin',
  'eye-brow-lip-care': 'skin',
  'facial-spa': 'skin',
  'hair-removal-services': 'skin',
  'skin-care-clinic': 'skin',
};

export function getCategoryHub(categorySlug: string): CategoryHub | null {
  const hubKey = CATEGORY_TO_HUB[categorySlug];
  return hubKey ? HUBS[hubKey] : null;
}
