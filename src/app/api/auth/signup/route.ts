// src/app/api/auth/signup/route.ts
// Same account the web signup form creates (Supabase Auth + a `profiles` row), with the
// optional profile fields the Flutter form collects. Field names and allowed values come
// from lib/profile-fields.ts, i.e. from the real `profiles` table.
import { NextRequest, NextResponse } from 'next/server';
import { AuthService, toSessionPayload } from '@/lib/auth/authService';
import { NO_STORE_HEADERS, isValidEmail, normalizeEmail, rateLimit } from '@/lib/api-helpers';
import { MARITAL_STATUSES } from '@/lib/profile-fields';
import {
  MIN_SIGNUP_AGE,
  ageFromDate,
  normalizeDate,
  normalizeEnum,
  normalizeName,
  normalizePhone,
  validatePassword,
} from '@/lib/profile-validation';

function bad(error: string, fields?: Record<string, string>) {
  return NextResponse.json({ error, ...(fields ? { fields } : {}) }, { status: 400 });
}

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'auth-signup', 10, 60 * 60_000);
  if (!limited.allowed) return limited.response;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return bad('Invalid request');

    const email = normalizeEmail(body.email);
    const firstNameRaw = body.firstName ?? body.first_name;
    if (!email || typeof body.password !== 'string' || !firstNameRaw) {
      return bad('Email, password, and first name are required');
    }
    if (!isValidEmail(email)) return bad('Invalid email format');

    const passwordError = validatePassword(body.password);
    if (passwordError) return bad(passwordError);

    // Only whitelisted fields ever reach the account.
    const errors: Record<string, string> = {};

    const first = normalizeName(firstNameRaw, 'First name');
    if (first.error !== null) errors.firstName = first.error;

    let lastName = '';
    const lastRaw = body.lastName ?? body.last_name;
    if (lastRaw) {
      const last = normalizeName(lastRaw, 'Last name');
      if (last.error !== null) errors.lastName = last.error;
      else lastName = last.value;
    }

    let phone: string | null = null;
    const phoneRaw = body.mobile ?? body.phone;
    if (phoneRaw) {
      const result = normalizePhone(phoneRaw);
      if (result.error !== null) errors.mobile = result.error;
      else phone = result.value;
    }

    let birthday: string | null = null;
    const dobRaw = body.dob ?? body.birthday;
    if (dobRaw) {
      const result = normalizeDate(dobRaw, 'Date of birth');
      if (result.error !== null) errors.dob = result.error;
      else if (ageFromDate(result.value) < MIN_SIGNUP_AGE) {
        errors.dob = `You must be at least ${MIN_SIGNUP_AGE} years old to create an account`;
      } else birthday = result.value;
    }

    let anniversary: string | null = null;
    const anniversaryRaw = body.anniversaryDate ?? body.anniversary_date;
    if (anniversaryRaw) {
      const result = normalizeDate(anniversaryRaw, 'Anniversary date', { allowFuture: true });
      if (result.error !== null) errors.anniversaryDate = result.error;
      else anniversary = result.value;
    }

    let maritalStatus: string = 'single';
    const maritalRaw = body.maritalStatus ?? body.marital_status;
    if (maritalRaw) {
      const result = normalizeEnum(maritalRaw, MARITAL_STATUSES, 'Marital status');
      if (result.error !== null) errors.maritalStatus = result.error;
      else maritalStatus = result.value;
    }

    if (Object.keys(errors).length > 0) return bad(Object.values(errors)[0], errors);

    const first_name = first.value!;
    const { user, session, needsVerification } = await AuthService.signupWithEmail(email, body.password, {
      full_name: `${first_name} ${lastName}`.trim(),
      first_name,
      last_name: lastName,
      ...(phone ? { phone } : {}),
      ...(birthday ? { birthday } : {}),
      ...(anniversary ? { anniversary_date: anniversary } : {}),
      marital_status: maritalStatus,
    });
    const profile = await AuthService.getProfile(user.id);

    return NextResponse.json(
      {
        success: true,
        needsVerification,
        user: { id: user.id, email: user.email, ...profile },
        session: toSessionPayload(session),
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error: any) {
    console.error('Signup error:', error);
    const message = String(error?.message ?? '');
    if (/already registered|already exists/i.test(message)) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please login instead.' },
        { status: 409 },
      );
    }
    if (/invalid.*email|email.*invalid/i.test(message)) return bad('Invalid email address.');
    if (/rate limit|too many/i.test(message)) {
      return NextResponse.json({ error: 'Too many attempts. Please wait a few minutes.' }, { status: 429 });
    }
    return NextResponse.json({ error: 'Signup failed. Please try again.' }, { status: 500 });
  }
}
