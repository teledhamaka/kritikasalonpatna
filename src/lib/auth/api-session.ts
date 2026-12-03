// src/lib/auth/api-session.ts
//
// "Who is calling this API route?" - one answer for browsers AND the Flutter app.
//   1. Authorization: Bearer <Supabase access token>   (mobile / any non-browser client)
//   2. The Supabase auth cookie set by the web app      (browser)
// Both are verified by Supabase (auth.getUser), never decoded locally.
import 'server-only';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { createStaticClient } from '@/lib/supabase/static-client';

export interface ApiUser {
  id: string;
  email: string;
}

export function getBearerToken(request: Request | NextRequest): string | null {
  const header = request.headers.get('authorization') || '';
  if (!/^Bearer\s+/i.test(header)) return null;
  const token = header.replace(/^Bearer\s+/i, '').trim();
  return token || null;
}

export async function getAuthUser(request: Request | NextRequest): Promise<ApiUser | null> {
  try {
    const token = getBearerToken(request);
    if (token) {
      const { data, error } = await createStaticClient().auth.getUser(token);
      if (error || !data.user) return null;
      return { id: data.user.id, email: data.user.email ?? '' };
    }

    const supabase = await createServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email ?? '' };
  } catch {
    return null;
  }
}
