// src/lib/auth/admin-client.ts
// Client-side helper for the temporary admin API-secret gate.
// The secret is kept only in sessionStorage and is never placed in NEXT_PUBLIC_* env vars.

const STORAGE_KEY = 'kritika_admin_api_secret';

export function getAdminSecret(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(STORAGE_KEY);
}

export function clearAdminSecret(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(STORAGE_KEY);
}

export function getAdminHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};

  let secret = getAdminSecret();
  if (!secret) {
    secret = window.prompt('Enter ADMIN_API_SECRET:')?.trim() || '';
    if (secret) window.sessionStorage.setItem(STORAGE_KEY, secret);
  }

  return secret ? { Authorization: `Bearer ${secret}` } : {};
}
