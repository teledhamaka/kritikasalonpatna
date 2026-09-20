'use client';

/**
 * Browser-only helper for the temporary blog-admin shared-secret gate.
 * The secret is kept in sessionStorage for the current browser session.
 */
export const BLOG_ADMIN_SECRET_KEY = 'blogAdminSecret';

export function getBlogAdminSecret(): string {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem(BLOG_ADMIN_SECRET_KEY) || '';
}

export function setBlogAdminSecret(value: string): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(BLOG_ADMIN_SECRET_KEY, value);
}

export function adminAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const secret = getBlogAdminSecret();
  return {
    ...extra,
    ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
  };
}
