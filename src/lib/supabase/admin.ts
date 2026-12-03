// src/lib/supabase/admin.ts
//
// The ONE place a service-role Supabase client is created.
// Server-only: it bypasses RLS, so it must never be imported by a Client
// Component. Replaces lib/supabase-server.ts, lib/auth-server.ts and the
// duplicate service-role clients in lib/supabase.ts and lib/db/client.ts.

import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function createAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for the server-side Supabase client',
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: { headers: { 'X-Client-Info': 'kritika-salon-server' } },
  });
}
