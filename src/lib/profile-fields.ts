// src/lib/profile-fields.ts
//
// ONE description of the `profiles` table's user-editable surface.
// Shared by:
//   - context/AuthContext.tsx        (browser writes via Supabase + RLS)
//   - /api/auth/signup, /api/auth/profile   (server / Flutter writes)
// Ground truth for the allowed values is supabase/profiles.sql (CHECK constraints).
// Pure constants - safe to import from Client and Server Components.

export const MARITAL_STATUSES = ['single', 'married', 'engaged', 'other'] as const;
export const SKIN_TYPES = ['dry', 'oily', 'combination', 'normal', 'sensitive'] as const;
export const HAIR_TYPES = ['straight', 'wavy', 'curly', 'coily'] as const;
export const SIGNUP_METHODS = ['email', 'mobile', 'google', 'facebook'] as const;

/** Columns a customer may change. Points, wallet, tier, totals are server-managed. */
export const PROFILE_WRITABLE_FIELDS = [
  'first_name',
  'last_name',
  'full_name',
  'phone',
  'birthday',
  'anniversary_date',
  'marital_status',
  'skin_type',
  'hair_type',
  'profile_image_url',
  'preferred_stylist',
  'preferred_category',
] as const;

export type ProfileWritableField = (typeof PROFILE_WRITABLE_FIELDS)[number];

/** Old API field names -> real column. Accepted on input only. */
export const PROFILE_FIELD_ALIASES: Record<string, ProfileWritableField> = {
  name: 'full_name',
  date_of_birth: 'birthday',
  dob: 'birthday',
  avatar_url: 'profile_image_url',
  anniversary: 'anniversary_date',
};

/**
 * Columns that may be sent back to a client. Anything else on the row
 * (legacy password_hash, google_id, password_reset_otp*, ...) is dropped,
 * so a not-yet-cleaned database can never leak credentials through the API.
 */
export const PROFILE_PUBLIC_FIELDS = [
  'id', 'email', 'full_name', 'first_name', 'last_name', 'phone', 'birthday', 'age',
  'anniversary_date', 'marital_status', 'skin_type', 'hair_type', 'profile_image_url',
  'loyalty_points', 'total_bookings', 'total_spent', 'theme_style', 'enable_period_tracker',
  'notification_preferences', 'login_count', 'last_login_at', 'is_premium', 'wallet_balance',
  'total_referrals', 'signup_method', 'membership_tier', 'preferred_stylist',
  'preferred_category', 'created_at', 'updated_at',
] as const;

export function pickPublicProfile(row: Record<string, unknown> | null | undefined) {
  if (!row) return null;
  const out: Record<string, unknown> = {};
  for (const key of PROFILE_PUBLIC_FIELDS) {
    if (key in row) out[key] = row[key];
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Seeding a profile row from an auth user (browser + server share this)       */
/* -------------------------------------------------------------------------- */

export interface AuthUserLike {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
  app_metadata?: Record<string, unknown> | null;
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | null =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : null;

/**
 * The row to create the first time a user is seen. `profiles.full_name` is
 * NOT NULL with a non-empty CHECK, so it always has a value. Tier, points and
 * wallet are left to the column defaults on purpose.
 */
export function profileSeedFromAuthUser(user: AuthUserLike) {
  const md = user.user_metadata ?? {};
  const email = user.email ?? '';
  const emailName = email.split('@')[0];

  const first = text(md.first_name) || text(md.given_name);
  const last = text(md.last_name) || text(md.family_name);
  const fullName =
    text(md.full_name) || text(md.name) || [first, last].filter(Boolean).join(' ') || emailName || 'Guest';

  const provider = text(user.app_metadata?.provider);
  const maritalStatus = oneOf(md.marital_status, MARITAL_STATUSES);
  const birthday = /^\d{4}-\d{2}-\d{2}$/.test(text(md.birthday)) ? text(md.birthday) : null;
  const anniversary = /^\d{4}-\d{2}-\d{2}$/.test(text(md.anniversary_date)) ? text(md.anniversary_date) : null;

  return {
    id: user.id,
    email,
    full_name: fullName,
    first_name: first || fullName.split(' ')[0],
    last_name: last || fullName.split(' ').slice(1).join(' '),
    profile_image_url: text(md.avatar_url) || text(md.picture) || null,
    // app_metadata is server-controlled; user_metadata is not.
    signup_method: provider === 'google' ? 'google' : 'email',
    ...(text(md.phone) ? { phone: text(md.phone) } : {}),
    ...(birthday ? { birthday } : {}),
    ...(anniversary ? { anniversary_date: anniversary } : {}),
    ...(maritalStatus ? { marital_status: maritalStatus } : {}),
  };
}
