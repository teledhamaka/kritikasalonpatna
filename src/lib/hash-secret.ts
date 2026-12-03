// src/lib/hash-secret.ts
// Shared secret for hashing visitor/IP identities (engagement + AI rate limit).
// Set ENGAGEMENT_HASH_SECRET (16+ chars) in the server environment.
// The service-role key remains a fallback so existing deployments keep
// working, but a hard-coded literal is never used in production.

export function getHashSecret(): string {
  const explicit = process.env.ENGAGEMENT_HASH_SECRET;
  if (explicit && explicit.length >= 16) return explicit;

  const fallback = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (fallback) return fallback;

  if (process.env.NODE_ENV === 'production') {
    throw new Error('ENGAGEMENT_HASH_SECRET is not configured');
  }
  return 'dev-only-hash-secret';
}
