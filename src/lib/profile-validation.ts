// src/lib/profile-validation.ts
// One set of rules for signup AND profile update, so the two can never drift.

// Shared with the web forms (SignupClient / ResetPasswordClient) so the browser,
// the API and the Flutter app all enforce the same minimum. Also set
// Supabase Dashboard -> Authentication -> Password -> minimum length to the same value.
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MIN_SIGNUP_AGE = 13;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const fail = (error: string) => ({ value: null, error }) as const;

export type Result<T> = { value: T; error: null } | { value: null; error: string };

export function normalizeName(raw: unknown, label = 'Name'): Result<string> {
  if (typeof raw !== 'string') return fail(`${label} must be a string`);
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 1 || cleaned.length > 120) {
    return fail(`${label} must be between 1 and 120 characters`);
  }
  return { value: cleaned, error: null };
}

/** Value must be one of `allowed` (case-insensitive); returns the canonical lower-case form. */
export function normalizeEnum<T extends string>(
  raw: unknown,
  allowed: readonly T[],
  label: string,
): Result<T> {
  if (typeof raw !== 'string') return fail(`${label} must be a string`);
  const cleaned = raw.trim().toLowerCase();
  const match = allowed.find(value => value === cleaned);
  if (!match) return fail(`${label} must be one of: ${allowed.join(', ')}`);
  return { value: match, error: null };
}

export function normalizePhone(raw: unknown): Result<string> {
  if (typeof raw !== 'string') return fail('Phone must be a string');
  const trimmed = raw.trim();
  if (!trimmed) return fail('Phone cannot be empty');

  const hasPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return fail('Phone must contain 7 to 15 digits');
  }
  return { value: hasPlus ? `+${digitsOnly}` : digitsOnly, error: null };
}

/**
 * Strict YYYY-MM-DD calendar date. A full ISO timestamp is accepted and cut
 * down to its date part. Birthdays can't be in the future.
 */
export function normalizeDate(
  raw: unknown,
  label = 'Date',
  options: { allowFuture?: boolean } = {},
): Result<string> {
  if (typeof raw !== 'string') return fail(`${label} must be a YYYY-MM-DD string`);

  const trimmed = raw.trim().slice(0, 10);
  if (!DATE_REGEX.test(trimmed)) return fail(`${label} must be in YYYY-MM-DD format`);

  const [year, month, day] = trimmed.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isRealDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!isRealDate) return fail(`${label} is not a valid calendar date`);
  if (year < 1900) return fail(`${label} year must be 1900 or later`);

  if (!options.allowFuture) {
    const now = new Date();
    const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    if (date.getTime() > todayUtc) return fail(`${label} cannot be in the future`);
  }
  return { value: trimmed, error: null };
}

export function ageFromDate(isoDate: string): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  const now = new Date();
  let age = now.getUTCFullYear() - year;
  const beforeBirthday =
    now.getUTCMonth() + 1 < month || (now.getUTCMonth() + 1 === month && now.getUTCDate() < day);
  if (beforeBirthday) age -= 1;
  return age;
}

export function validatePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'Password is required';
  if (raw.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (raw.length > MAX_PASSWORD_LENGTH) {
    return `Password must be at most ${MAX_PASSWORD_LENGTH} characters`;
  }
  return null;
}
