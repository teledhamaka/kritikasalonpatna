
// src/app/api/views/[slug]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isValidSlug } from '@/lib/api-helpers';
import { isPublishedPost } from '@/lib/blog-source';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const DEDUP_WINDOW_MS = 24 * 60 * 60 * 1000;
const COOKIE_NAME = 'kritika_viewed_posts';
const MAX_COOKIE_ENTRIES = 20;

const BOT_PATTERN =
  /(bot|crawler|spider|crawl|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|preview|monitor|pingdom|uptimerobot|lighthouse|headlesschrome|phantomjs|curl|wget|python-requests|python-urllib|go-http-client|node-fetch|axios)/i;

function isBot(request: NextRequest): boolean {
  const ua = request.headers.get('user-agent') || '';

  if (!ua || BOT_PATTERN.test(ua)) return true;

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

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }

    const out: Record<string, number> = {};

    for (const [key, value] of Object.entries(
      parsed as Record<string, unknown>
    )) {
      if (typeof value === 'number' && Number.isFinite(value)) {
        out[key] = value;
      }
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
    .filter(([, timestamp]) => now - timestamp < DEDUP_WINDOW_MS)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_COOKIE_ENTRIES);

  const out: Record<string, number> = {};

  for (const [key, value] of entries) {
    out[key] = value;
  }

  return out;
}

/**
 * Normalizes PostgreSQL numeric values.
 */
function coerceCount(value: unknown): number | null {
  if (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0
  ) {
    return Math.floor(value);
  }

  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const number = Number(value);

    if (
      Number.isSafeInteger(number) &&
      number >= 0
    ) {
      return number;
    }
  }

  return null;
}

/**
 * Public read of persistent blog views.
 * Requires the public SELECT RLS policy.
 */
async function readViews(slug: string): Promise<number | null> {
  try {
    const supabase = await createServerClient();

    const { data, error } = await supabase
      .from('post_analytics')
      .select('views')
      .eq('slug', slug)
      .maybeSingle();

    if (error) {
      console.error('[views] Read failed:', error.message);
      return null;
    }

    if (!data) return 0;

    return coerceCount(data.views) ?? 0;
  } catch (error) {
    console.error('[views] Read exception:', error);
    return null;
  }
}

/* --------------------------------------------------------- */
/* GET: Read-only view counter                               */
/* --------------------------------------------------------- */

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

  return NextResponse.json(
    { views: views ?? 0 },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    }
  );
}

/* --------------------------------------------------------- */
/* POST: Increment views atomically                          */
/* --------------------------------------------------------- */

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

  // Ignore bots and prefetch requests.
  if (isBot(request)) {
    const views = await readViews(slug);

    return NextResponse.json({
      views: views ?? 0,
      counted: false,
      reason: 'Bot or prefetch request',
    });
  }

  // Do not count the same visitor again within 24 hours.
  if (
    seen[slug] &&
    now - seen[slug] < DEDUP_WINDOW_MS
  ) {
    const views = await readViews(slug);

    return NextResponse.json({
      views: views ?? 0,
      counted: false,
      reason: 'Already counted within 24 hours',
    });
  }

  // Confirm that this is a genuine published blog post.
  try {
    const published = await isPublishedPost(slug);

    if (!published) {
      return NextResponse.json(
        {
          views: 0,
          counted: false,
          error: 'Post not found',
        },
        { status: 404 }
      );
    }
  } catch (error) {
    console.error('[views] Published-post validation failed:', error);

    return NextResponse.json(
      {
        views: (await readViews(slug)) ?? 0,
        counted: false,
        error: 'Unable to validate published post',
      },
      { status: 503 }
    );
  }

  let newViews: number | null = null;
  let rpcError: string | null = null;

  // Increment through the trusted server-side service-role client.
  try {
    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc(
      'increment_post_metric',
      {
        post_slug: slug,
        metric_name: 'views',
      }
    );

    if (error) {
      rpcError = error.message;
    } else {
      // The SQL function returns a complete post_analytics row.
      const result = Array.isArray(data) ? data[0] : data;

      newViews = coerceCount(
        result && typeof result === 'object'
          ? (result as { views?: unknown }).views
          : null
      );

      if (newViews === null) {
        rpcError = 'Unexpected RPC return value';
      }
    }
  } catch (error) {
    rpcError =
      error instanceof Error ? error.message : 'Unknown RPC error';
  }

  if (rpcError !== null || newViews === null) {
    console.error('[views] increment_post_metric failed:', rpcError);

    // Do not set the deduplication cookie on failure.
    // The visitor can retry on a subsequent request.
    const currentViews = await readViews(slug);

    return NextResponse.json(
      {
        views: currentViews ?? 0,
        counted: false,
        error: 'View increment failed',
      },
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  // Record the visitor only after a successful database increment.
  seen[slug] = now;

  const freshSeen = pruneSeen(seen, now);

  const response = NextResponse.json(
    {
      views: newViews,
      counted: true,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );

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
