// src/app/api/auth/login/route.ts
// Email + password sign-in. Browser callers get the Supabase cookie; mobile callers read
// `session` from the body and send `Authorization: Bearer <access_token>` afterwards.
import { NextRequest, NextResponse } from 'next/server';
import { AuthService, toSessionPayload } from '@/lib/auth/authService';
import { NO_STORE_HEADERS, isValidEmail, normalizeEmail, rateLimit } from '@/lib/api-helpers';

export async function POST(request: NextRequest) {
  // 10 attempts / minute / IP slows password guessing.
  const limited = rateLimit(request, 'auth-login', 10, 60_000);
  if (!limited.allowed) return limited.response;

  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!isValidEmail(email) || !password) {
    return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
  }

  try {
    const { user, session } = await AuthService.loginWithEmail(email, password);
    await AuthService.updateLoginStats(user.id);
    const profile = await AuthService.ensureProfile(user);

    return NextResponse.json(
      { success: true, user: { id: user.id, email: user.email, ...profile }, session: toSessionPayload(session) },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error: any) {
    const message = String(error?.message ?? '');
    if (/email not confirmed/i.test(message)) {
      return NextResponse.json(
        { error: 'Please verify your email first, then try again.', code: 'email_not_confirmed' },
        { status: 403 },
      );
    }
    if (/invalid login credentials/i.test(message)) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Login failed. Please try again.' }, { status: 500 });
  }
}
