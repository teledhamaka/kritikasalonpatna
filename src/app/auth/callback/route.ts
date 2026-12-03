// app/auth/callback/route.ts
// The ONLY auth landing route (OAuth/PKCE code, email confirmation, password recovery).
// Errors are returned as /login?msg=<key>; LoginClient maps keys to friendly text.
import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { EmailOtpType } from '@supabase/supabase-js';
import { safeRedirectPath } from '@/lib/auth/redirect';

const OTP_TYPES: EmailOtpType[] = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email'];

export async function GET(request: Request) {
  const { origin, searchParams } = new URL(request.url);
  const code          = searchParams.get('code');
  const tokenHash     = searchParams.get('token_hash');
  const type          = searchParams.get('type') as EmailOtpType | null;
  const providerError = searchParams.get('error');
  const next          = safeRedirectPath(searchParams.get('next'));

  const toLogin = (msg: string) => NextResponse.redirect(`${origin}/login?msg=${msg}`);

  // User pressed "cancel" on Google, or provider refused
  if (providerError) return toLogin(providerError === 'access_denied' ? 'cancelled' : 'google_failed');

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        },
      },
    }
  );

  // Email links using the token_hash template (works even if opened in another browser)
  if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) return toLogin('link_expired');
    return NextResponse.redirect(`${origin}${type === 'recovery' ? '/reset-password' : next}`);
  }

  // OAuth / PKCE code exchange
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error('[auth/callback] exchangeCodeForSession:', error.message);
      return toLogin(next.startsWith('/reset-password') ? 'link_expired' : 'auth_failed');
    }
    // Profile row is created by AuthContext.fetchProfile (single source of truth).
    return NextResponse.redirect(`${origin}${next}`);
  }

  return NextResponse.redirect(`${origin}/login`);
}
