// src/lib/api-helpers.ts
// Small shared helpers for the /api route handlers. Keeps the routes free of
// copy-pasted IP parsing, rate limiting, e-mail checks and slug rules.
import { NextRequest, NextResponse } from 'next/server';
import { SITE_URL } from '@/lib/site';

/* -------------------------------------------------------------------------- */
/* Site / URL                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Canonical origin (www) - always lib/site.ts. In production an env override is
 * ignored on purpose: a stale NEXT_PUBLIC_APP_URL (non-www) used to leak into
 * e-mail links and OAuth redirects. Local development may still override it.
 */
export function siteUrl(): string {
  if (process.env.NODE_ENV !== 'production') {
    const override = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL;
    if (override) return override.replace(/\/+$/, '');
  }
  return SITE_URL;
}

export const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;

/* -------------------------------------------------------------------------- */
/* Request helpers                                                            */
/* -------------------------------------------------------------------------- */

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown';
  return request.headers.get('x-real-ip') || 'unknown';
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

/* -------------------------------------------------------------------------- */
/* Rate limiting (in-memory, per server instance)                             */
/* -------------------------------------------------------------------------- */
/* Good enough to stop casual abuse. On serverless every instance has its own */
/* counters, so for hard guarantees move this to Upstash/Redis or Supabase.   */

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(
  request: NextRequest,
  scope: string,
  limit: number,
  windowMs: number,
): { allowed: true } | { allowed: false; response: NextResponse } {
  const now = Date.now();

  if (buckets.size > 5000) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }

  const key = `${scope}:${getClientIp(request)}`;
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  bucket.count += 1;
  if (bucket.count <= limit) return { allowed: true };

  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return {
    allowed: false,
    response: NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } },
    ),
  };
}

/* -------------------------------------------------------------------------- */
/* E-mail                                                                     */
/* -------------------------------------------------------------------------- */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function isValidEmail(email: string): boolean {
  return email.length > 0 && email.length <= 254 && EMAIL_REGEX.test(email);
}

/* -------------------------------------------------------------------------- */
/* Slugs — one rule for blog create, views, likes, bookmarks, comments        */
/* -------------------------------------------------------------------------- */

export const MAX_SLUG_LENGTH = 120;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

export function isValidSlug(slug: unknown): slug is string {
  return (
    typeof slug === 'string' &&
    slug.length > 0 &&
    slug.length <= MAX_SLUG_LENGTH &&
    SLUG_PATTERN.test(slug)
  );
}

/** ASCII-only slug. Returns '' for titles with no latin letters/digits (e.g. Hindi). */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-$/, '');
}
