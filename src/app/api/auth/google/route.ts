// src/app/api/auth/google/route.ts
// POST { idToken, nonce? } - exchange a Google ID token (from native Google Sign-In in the
// Flutter app) for a Supabase session. The web site signs in with Google through
// GoogleSignInButton (Google Identity Services) -> AuthContext.signInWithGoogleIdToken, the same
// ID-token exchange this route does for mobile; the old server-side
// redirect flow that lived here (GET + /callback) duplicated that and was removed.
import { NextRequest, NextResponse } from 'next/server';
import { AuthService, toSessionPayload } from '@/lib/auth/authService';
import { NO_STORE_HEADERS, rateLimit } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'auth-google', 20, 60_000);
  if (!limited.allowed) return limited.response;

  const body = await request.json().catch(() => null);
  const idToken = typeof body?.idToken === 'string' ? body.idToken.trim() : '';
  const nonce = typeof body?.nonce === 'string' ? body.nonce : undefined;
  if (!idToken || idToken.length > 4096) {
    return NextResponse.json({ error: 'idToken is required' }, { status: 400 });
  }

  try {
    const { user, session } = await AuthService.loginWithGoogleIdToken(idToken, nonce);
    await AuthService.updateLoginStats(user.id);
    const profile = await AuthService.ensureProfile(user);
    return NextResponse.json(
      { success: true, user: { id: user.id, email: user.email, ...profile }, session: toSessionPayload(session) },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error('Google sign-in error:', error);
    return NextResponse.json({ error: 'Google sign-in failed.' }, { status: 401 });
  }
}
