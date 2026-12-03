// src/lib/supabase/config.ts
// Shared by the browser client (client.ts) and the cookie-reading server client
// (server.ts). Both MUST use the same cookie name, otherwise API routes and
// server components never see the session the browser created.
// 'kritika-salon-auth' is the name the browser client already used (as storageKey),
// so existing logged-in visitors keep their session.
export const AUTH_COOKIE_NAME = 'kritika-salon-auth';
