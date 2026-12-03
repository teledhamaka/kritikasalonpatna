// src/constants/Routes.ts
// Internal URLs that exist on www.kritikasalonpatna.com. Every entry is a real page
// (app/**/page.tsx) or a category hub; the old file pointed CONTACT at /terms and listed
// /account, /settings, /checkout, /service-detail and /confirmation, none of which exist.
export const ROUTES = {
  HOME: '/',
  HAIR: '/hair',
  MAKEUP: '/makeup',
  SKIN: '/skin',
  NAIL: '/nails',
  COMBO: '/combo',
  BRIDAL: '/bridal',
  BLOG: '/blog',
  GALLERY: '/gallery',
  ABOUT: '/about',
  CONTACT: '/contact',
  PRIVACY: '/privacy',
  TERMS: '/terms',
  CANCELLATION: '/cancellation',

  LOGIN: '/login',
  SIGNUP: '/signup',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',

  BOOKING: '/booking',
  BOOKING_SUCCESS: '/booking/success',
  CART: '/cart',
  PROFILE: '/profile',
  APPOINTMENTS: '/appointments',
  FAVORITES: '/favorites',
  LOYALTY: '/loyalty',
} as const;

/** Pages that need a signed-in customer (they call useRequireAuth). Keep noindex + robots in sync. */
export const PROTECTED_ROUTES = [
  ROUTES.PROFILE,
  ROUTES.APPOINTMENTS,
  ROUTES.FAVORITES,
  ROUTES.LOYALTY,
] as const;

export const PUBLIC_ROUTES = [
  ROUTES.HOME, ROUTES.HAIR, ROUTES.MAKEUP, ROUTES.SKIN, ROUTES.NAIL, ROUTES.COMBO, ROUTES.BRIDAL,
  ROUTES.BLOG, ROUTES.GALLERY, ROUTES.ABOUT, ROUTES.CONTACT, ROUTES.PRIVACY, ROUTES.TERMS,
  ROUTES.CANCELLATION, ROUTES.LOGIN, ROUTES.SIGNUP, ROUTES.BOOKING, ROUTES.CART,
] as const;
