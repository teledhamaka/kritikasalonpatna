// src/app/api/auth/profile/route.ts
// GET  -> the signed-in customer's profile
// PATCH-> update it. Writable columns are PROFILE_WRITABLE_FIELDS (lib/profile-fields.ts) - the
//         same list the web app's AuthContext uses - and values are validated against the
//         CHECK constraints in supabase/profiles.sql.
import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/lib/auth/authService';
import { getAuthUser } from '@/lib/auth/api-session';
import { NO_STORE_HEADERS, normalizeEmail } from '@/lib/api-helpers';
import {
  HAIR_TYPES,
  MARITAL_STATUSES,
  PROFILE_FIELD_ALIASES,
  PROFILE_WRITABLE_FIELDS,
  SKIN_TYPES,
  type ProfileWritableField,
} from '@/lib/profile-fields';
import { normalizeDate, normalizeEnum, normalizeName, normalizePhone } from '@/lib/profile-validation';

const WRITABLE = new Set<string>(PROFILE_WRITABLE_FIELDS);

/** Accept real column names and the legacy aliases (name, date_of_birth, avatar_url, ...). */
function pickEditable(body: unknown): Partial<Record<ProfileWritableField, unknown>> {
  const out: Partial<Record<ProfileWritableField, unknown>> = {};
  if (!body || typeof body !== 'object') return out;
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    const field = WRITABLE.has(key) ? (key as ProfileWritableField) : PROFILE_FIELD_ALIASES[key];
    if (field) out[field] = value;
  }
  return out;
}

const isClear = (value: unknown) => value === null || value === '';

export async function GET(request: NextRequest) {
  const user = await getAuthUser(request);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS });
  try {
    const profile = await AuthService.getProfile(user.id);
    return NextResponse.json({ success: true, user: { id: user.id, email: user.email, ...profile } }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Profile read error:', error);
    return NextResponse.json({ error: 'Profile unavailable' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS });

    const raw = await request.json().catch(() => null);

    // `email` is not editable here: it belongs to the auth account and changes only through
    // Supabase's confirm-by-mail flow. Re-sending the current value is fine.
    if (raw && typeof raw === 'object' && 'email' in raw) {
      if (normalizeEmail((raw as { email: unknown }).email) !== normalizeEmail(user.email)) {
        return NextResponse.json(
          { error: 'Validation failed', fields: { email: 'Email cannot be changed here' } },
          { status: 400 },
        );
      }
    }

    const updates = pickEditable(raw);
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No editable fields provided' }, { status: 400 });
    }

    const out: Record<string, unknown> = {};
    const errors: Record<string, string> = {};

    for (const field of ['first_name', 'full_name'] as const) {
      if (!(field in updates)) continue;
      const result = normalizeName(updates[field], field);
      if (result.error !== null) errors[field] = result.error;
      else out[field] = result.value;
    }
    if ('last_name' in updates) {
      if (isClear(updates.last_name)) out.last_name = null;
      else {
        const result = normalizeName(updates.last_name, 'last_name');
        if (result.error !== null) errors.last_name = result.error;
        else out.last_name = result.value;
      }
    }
    if ('phone' in updates) {
      if (isClear(updates.phone)) out.phone = null;
      else {
        const result = normalizePhone(updates.phone);
        if (result.error !== null) errors.phone = result.error;
        else out.phone = result.value;
      }
    }
    if ('birthday' in updates) {
      if (isClear(updates.birthday)) out.birthday = null;
      else {
        const result = normalizeDate(updates.birthday, 'Date of birth');
        if (result.error !== null) errors.birthday = result.error;
        else out.birthday = result.value;
      }
    }
    if ('anniversary_date' in updates) {
      if (isClear(updates.anniversary_date)) out.anniversary_date = null;
      else {
        const result = normalizeDate(updates.anniversary_date, 'Anniversary date', { allowFuture: true });
        if (result.error !== null) errors.anniversary_date = result.error;
        else out.anniversary_date = result.value;
      }
    }
    if ('marital_status' in updates) {
      const result = normalizeEnum(updates.marital_status, MARITAL_STATUSES, 'marital_status');
      if (result.error !== null) errors.marital_status = result.error;
      else out.marital_status = result.value;
    }
    for (const [field, allowed] of [['skin_type', SKIN_TYPES], ['hair_type', HAIR_TYPES]] as const) {
      if (!(field in updates)) continue;
      if (isClear(updates[field])) out[field] = null;
      else {
        const result = normalizeEnum(updates[field], allowed, field);
        if (result.error !== null) errors[field] = result.error;
        else out[field] = result.value;
      }
    }
    if ('profile_image_url' in updates) {
      const value = updates.profile_image_url;
      if (isClear(value)) out.profile_image_url = null;
      else if (typeof value === 'string' && value.length <= 500 && /^https:\/\//i.test(value)) {
        out.profile_image_url = value;
      } else errors.profile_image_url = 'profile_image_url must be an https URL (max 500 characters)';
    }
    for (const field of ['preferred_stylist', 'preferred_category'] as const) {
      if (!(field in updates)) continue;
      const value = updates[field];
      if (isClear(value)) out[field] = null;
      else if (typeof value === 'string' && value.trim().length <= 100) out[field] = value.trim();
      else errors[field] = `${field} must be text up to 100 characters`;
    }

    if (Object.keys(errors).length > 0) {
      return NextResponse.json({ error: 'Validation failed', fields: errors }, { status: 400 });
    }

    // Keep full_name in step with first/last (the column is NOT NULL and must not be blank),
    // exactly like AuthContext.updateProfile does.
    if (('first_name' in out || 'last_name' in out) && !('full_name' in out)) {
      const current = await AuthService.getProfile(user.id);
      const first = String(out.first_name ?? current?.first_name ?? '');
      const last = String(('last_name' in out ? out.last_name : current?.last_name) ?? '');
      const full = `${first} ${last}`.trim();
      if (full) out.full_name = full;
    }

    const profile = await AuthService.updateProfile(user.id, out);
    return NextResponse.json({ success: true, user: { id: user.id, email: user.email, ...profile } }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Profile update error:', error);
    return NextResponse.json({ error: 'Profile update failed' }, { status: 500 });
  }
}
