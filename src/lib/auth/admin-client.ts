'use client';

// src/lib/auth/admin-client.ts
// Browser helper for the admin API-secret gate (matches lib/auth/admin.ts,
// which expects `Authorization: Bearer <ADMIN_API_SECRET>`).
// The secret lives only in sessionStorage - never in a NEXT_PUBLIC_* var.
// Replaces the duplicate lib/admin-client.ts (different storage key, no prompt).

const STORAGE_KEY = 'kritika_admin_api_secret';

export function getAdminSecret(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminSecret(value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* storage unavailable */
  }
}

export function clearAdminSecret(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}

/**
 * Authorization header for admin API calls. Asks for the secret once per
 * browser session if it is not stored yet.
 */
export function adminAuthHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  if (typeof window === 'undefined') return { ...extra };

  let secret = getAdminSecret();
  if (!secret) {
    secret = window.prompt('Enter ADMIN_API_SECRET:')?.trim() || '';
    if (secret) setAdminSecret(secret);
  }

  return secret ? { ...extra, Authorization: `Bearer ${secret}` } : { ...extra };
}
