// src/app/api/auth/password-reset/route.ts
// THE password-reset entry point. POST { email } -> AuthService.resetPassword (e-mail link).
// The old OTP flow (/request + /reset) was removed: it never sent the OTP (it only
// console.log'd it), allowed unlimited OTP guesses, and wrote profiles.password_hash —
// which is not the password that /api/auth/login checks.
import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/lib/auth/authService';
import { isValidEmail, normalizeEmail, rateLimit } from '@/lib/api-helpers';

const GENERIC_OK = {
  success: true,
  message: 'If an account exists for this email, a password reset link has been sent.',
};

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'auth-password-reset', 5, 15 * 60_000);
  if (!limited.allowed) return limited.response;

  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: 'A valid email is required' }, { status: 400 });
  }

  try {
    await AuthService.resetPassword(email);
  } catch (error) {
    // Logged, but never shown: the response must not reveal whether the account exists.
    console.error('Password reset error:', error);
  }

  return NextResponse.json(GENERIC_OK);
}
