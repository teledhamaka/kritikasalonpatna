// src/app/api/views/[slug]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { isValidSlug } from '@/lib/api-helpers';
import { isPublishedPost } from '@/lib/blog-source';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const DEDUP_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const COOKIE_NAME = 'kritika_viewed_posts';
const MAX_COOKIE_ENTRIES = 20;

const BOT_PATTERN =
  /(bot|crawler|spider|crawl|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|preview|monitor|pingdom|uptimerobot|lighthouse|headlesschrome|phantomjs|curl|wget|python-requests|python-urllib|go-http-client|node-fetch|axios)/i;

function isBot(request: NextRequest): boolean {
  const ua = request.headers.get('user-agent') || '';
  if (!ua) return true;
  if (BOT_PATTERN.test(ua)) return true;

  const purpose =
    request.headers.get('purpose') ||
    request.headers.get('sec-purpose') ||
    '';
  if (purpose.toLowerCase().includes('prefetch')) return true;

  return false;
}

function parseSeen(raw: string | undefined): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function pruneSeen(
  seen: Record<string, number>,
  now: number
): Record<string, number> {
  const entries = Object.entries(seen)
    .filter(([, ts]) => now - ts < DEDUP_WINDOW_MS)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_COOKIE_ENTRIES);

  const out: Record<string, number> = {};
  for (const [k, v] of entries) out[k] = v;
  return out;
}

/**
 * Postgres bigint from PostgREST arrives as number or string.
 * Normalize to a non-negative integer, or null if unusable.
 */
function coerceCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const n = Number(value);
    if (Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER) {
      return n;
    }
  }
  return null;
}

/**
 * Reads the persistent count from public.post_analytics.
 * Returns null only when the query failed; returns 0 for absent rows.
 * RLS policy "Public can read blog counters" allows this with the anon key.
 */
async function readViews(slug: string): Promise<number | null> {
  try {
    const supabase = await createServerClient();
    const { data, error } = await supabase
      .from('post_analytics')
      .select('views')
      .eq('slug', slug)
      .maybeSingle();

    if (error) return null;
    const v = coerceCount(data?.views);
    return v ?? 0;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* GET — read-only lookup. Never increments.                          */
/* ------------------------------------------------------------------ */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  if (!isValidSlug(slug)) {
    return NextResponse.json(
      { views: 0, error: 'Invalid slug' },
      { status: 400 }
    );
  }

  const views = await readViews(slug);
  return NextResponse.json({ views: views ?? 0 });
}

/* ------------------------------------------------------------------ */
/* POST — atomically increment via increment_post_views RPC.          */
/* Deduplicated per slug for 24h; bots and prefetches are ignored.    */
/* ------------------------------------------------------------------ */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  if (!isValidSlug(slug)) {
    return NextResponse.json(
      { views: 0, counted: false, error: 'Invalid slug' },
      { status: 400 }
    );
  }

  const now = Date.now();
  const seen = pruneSeen(
    parseSeen(request.cookies.get(COOKIE_NAME)?.value),
    now
  );

  // Bots and same-visitor re-requests: read-only response, no increment.
  if (isBot(request) || (seen[slug] && now - seen[slug] < DEDUP_WINDOW_MS)) {
    const views = await readViews(slug);
    return NextResponse.json({ views: views ?? 0, counted: false });
  }

  // Only count views for posts that exist and are live — otherwise anyone could
  // create junk rows in post_analytics by POSTing arbitrary slugs.
  try {
    if (!(await isPublishedPost(slug))) {
      return NextResponse.json({ views: 0, counted: false, error: 'Post not found' }, { status: 404 });
    }
  } catch {
    // If the lookup itself fails, fall through to the read-only path below.
    return NextResponse.json({ views: (await readViews(slug)) ?? 0, counted: false });
  }

  // Counted path. increment_post_views returns the new total directly,
  // so no follow-up read is needed (and no race window between the two).
  let newViews: number | null = null;
  let rpcError: string | null = null;

  try {
    const supabase = await createServerClient();
    const { data, error } = await supabase.rpc('increment_post_views', {
      post_slug: slug,
    });
    if (error) {
      rpcError = error.message;
    } else {
      newViews = coerceCount(data);
      if (newViews === null) {
        rpcError = 'Unexpected RPC return value';
      }
    }
  } catch (err) {
    rpcError = err instanceof Error ? err.message : 'Unknown error';
  }

  // Fallback: if the RPC failed we still want to return a sensible number.
  if (rpcError) console.error('increment_post_views failed:', rpcError);

  if (newViews === null) {
    newViews = (await readViews(slug)) ?? 0;
  }

  // Record this visit in the cookie regardless of RPC outcome so a flaky
  // network cannot let a single visitor inflate on retry.
  seen[slug] = now;
  const freshSeen = pruneSeen(seen, now);

  const response = NextResponse.json({
    views: newViews,
    counted: rpcError === null,
  });

  response.cookies.set({
    name: COOKIE_NAME,
    value: JSON.stringify(freshSeen),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(DEDUP_WINDOW_MS / 1000),
  });

  return response;
}