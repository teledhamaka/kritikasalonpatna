import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';

const COOKIE_NAME = 'beauty_visitor_id';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const TYPES = new Set(['service', 'blog', 'category']);

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function actorSecret() {
  return process.env.ENGAGEMENT_HASH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'change-me';
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const contentType = typeof body?.contentType === 'string' ? body.contentType.trim() : '';
    const contentId = typeof body?.contentId === 'string' ? body.contentId.trim().slice(0, 200) : '';
    if (!TYPES.has(contentType) || !contentId) {
      return NextResponse.json({ error: 'Invalid share request' }, { status: 400 });
    }

    const supabase = getAdminClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Share tracking is not configured' }, { status: 503 });
    }

    const cookieStore = await cookies();
    let visitorId = cookieStore.get(COOKIE_NAME)?.value;
    const shouldSetCookie = !visitorId;
    if (!visitorId) visitorId = randomUUID();
    const visitorHash = createHash('sha256').update(`${actorSecret()}:visitor:${visitorId}`).digest('hex');

    // One counted share per visitor/content in a rolling 24-hour window.
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: recent, error: recentError } = await supabase
      .from('content_share_events')
      .select('id')
      .eq('content_type', contentType)
      .eq('content_id', contentId)
      .eq('visitor_hash', visitorHash)
      .gte('created_at', since)
      .limit(1);

    if (recentError) throw recentError;

    if (!recent || recent.length === 0) {
      const { error } = await supabase.from('content_share_events').insert({
        content_type: contentType,
        content_id: contentId,
        visitor_hash: visitorHash,
      });
      if (error) throw error;
    }

    const { count, error: countError } = await supabase
      .from('content_share_events')
      .select('id', { count: 'exact', head: true })
      .eq('content_type', contentType)
      .eq('content_id', contentId);
    if (countError) throw countError;

    const response = NextResponse.json({ success: true, shareCount: count || 0 });
    if (shouldSetCookie) {
      response.cookies.set(COOKIE_NAME, visitorId, {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: COOKIE_MAX_AGE,
      });
    }
    return response;
  } catch (error) {
    console.error('Share tracking failed', error);
    return NextResponse.json({ error: 'Unable to record share' }, { status: 500 });
  }
}
