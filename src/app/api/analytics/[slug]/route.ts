// src/app/api/analytics/[slug]/route.ts
// READ-ONLY roll-up of everything known about one blog post.
// Each number comes from the table that owns it, so there is no second copy to drift:
//   views    -> post_analytics (written only by POST /api/views/[slug])
//   likes / saves -> engagement store (POST /api/blog/[slug]/like, /api/bookmarks/[slug])
//   shares   -> content_share_events (POST /api/engagement/share)
//   comments -> comments table (POST /api/comments)
// The old POST here incremented its own views/likes/shares columns with a racy
// read-modify-write and no auth/dedupe, which contradicted all of the above.
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { getEngagementState } from '@/lib/engagement-server';
import { getEngagementAdminClient } from '@/lib/engagement-content';
import { isValidSlug } from '@/lib/api-helpers';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    if (!isValidSlug(slug)) return NextResponse.json({ error: 'Invalid slug' }, { status: 400 });

    const supabase = await createServerClient();
    const admin = getEngagementAdminClient();

    const [viewsRes, commentsRes, state, sharesRes] = await Promise.all([
      supabase.from('post_analytics').select('views').eq('slug', slug).maybeSingle(),
      supabase.from('comments').select('id', { count: 'exact', head: true }).eq('slug', slug),
      getEngagementState('blog', slug),
      admin
        ? admin
            .from('content_share_events')
            .select('id', { count: 'exact', head: true })
            .eq('content_type', 'blog')
            .eq('content_id', slug)
        : Promise.resolve({ count: 0, error: null }),
    ]);

    return NextResponse.json({
      analytics: {
        views: Number(viewsRes.data?.views) || 0,
        likes: state.counts.like || 0,
        saves: state.counts.save || 0,
        shares: sharesRes.count || 0,
        comments: commentsRes.count || 0,
      },
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST() {
  return NextResponse.json(
    {
      error: 'Gone',
      message:
        'This endpoint no longer records anything. Use POST /api/views/{slug}, POST /api/blog/{slug}/like, or POST /api/engagement/share.',
    },
    { status: 410 },
  );
}
