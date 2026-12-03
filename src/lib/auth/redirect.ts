// lib/auth/redirect.ts
// Single source of truth for post-login redirect handling.
// Prevents open redirects (//evil.com, /\evil.com, https://...) and login loops.

const BLOCKED_PREFIXES = ['/login', '/signup', '/auth', '/forgot-password', '/forget-password'];

export function safeRedirectPath(value: string | null | undefined, fallback = '/'): string {
  if (!value) return fallback;
  if (!value.startsWith('/') || value.startsWith('//')) return fallback;
  if (value.includes('\\') || /[\u0000-\u001f]/.test(value)) return fallback;
  if (BLOCKED_PREFIXES.some(p => value === p || value.startsWith(`${p}/`) || value.startsWith(`${p}?`))) {
    return fallback;
  }
  return value;
}

/** Build /login URL that returns the visitor to `next` after signing in. */
export function loginPath(next?: string | null): string {
  const safe = safeRedirectPath(next);
  return safe === '/' ? '/login' : `/login?redirect=${encodeURIComponent(safe)}`;
}
