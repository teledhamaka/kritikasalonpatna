// src/app/robots.ts
import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { PROTECTED_ROUTES, ROUTES } from '@/constants/Routes';

// Host must match metadataBase (layout.tsx) and sitemap.ts: https://www.kritikasalonpatna.com
// Disallowed = API, CMS, signed-in pages (PROTECTED_ROUTES - same list useRequireAuth pages use),
// auth/utility pages and the cart. Pages blocked here also carry noindex in their own metadata.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        disallow: [
          '/api/',
          '/admin/',
          '/blog/admin/',
          '/private/',
          '/auth/',
          ROUTES.CART,
          ROUTES.LOGIN,
          ROUTES.SIGNUP,
          ROUTES.FORGOT_PASSWORD,
          ROUTES.RESET_PASSWORD,
          ROUTES.BOOKING_SUCCESS,
          '/offline',
          ...PROTECTED_ROUTES,
          '/*?_rsc=', // Next.js internal data prefetch
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
